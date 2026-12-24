// The data: plain objects that are never changed in place. A write makes new objects along its path and shares the rest.
import {createHash} from 'node:crypto';
export const get=(n,path)=>{for(const k of path){if(typeof n!=='object'||!Object.hasOwn(n,k))return undefined;n=n[k]}return n};
// v undefined deletes. Objects left empty disappear, as in Firebase
export function put(n,path,v,i=0){
  if(i===path.length)return v;const k=path[i],o=typeof n==='object'?n:undefined,was=o&&Object.hasOwn(o,k)?o[k]:undefined,now=put(was,path,v,i+1);
  if(now===was)return n;const c={...o};if(now===undefined)delete c[k];else c[k]=now;for(const _ in c)return c;return undefined}
export const split=p=>{if(typeof p!=='string'||p.length>2000)throw Error('path');const a=p.split('/').filter(Boolean);if(a.length>32||!a.every(goodKey))throw Error('path');return a};
const goodKey=k=>k!=='__proto__'&&k.isWellFormed()&&k.length>0&&k.length<=768&&!/[.#$[\]\x00-\x1f\x7f]/.test(k);
// what a client sent -> a clean node. was = the value there now, for counters
export function clean(v,now,was,depth=0){
  if(v===null||v===undefined)return undefined;
  if(typeof v==='number'){if(!Number.isFinite(v))throw Error('number');return v}
  if(typeof v==='string')return v.toWellFormed().replaceAll('\0',''); // half characters and zero bytes cannot be stored
  if(typeof v==='boolean')return v;
  if(typeof v!=='object'||depth>32)throw Error('value');
  if(Object.hasOwn(v,'.sv')){if(v['.sv']==='timestamp')return now;const d=v['.sv']&&v['.sv'].increment;if(typeof d==='number'&&Number.isFinite(d))return(typeof was==='number'?was:0)+d;throw Error('value')}
  if(Object.hasOwn(v,'.value'))return clean(v['.value'],now,was,depth+1);
  const o={};let any=false;for(const k of Object.keys(v)){if(k==='.priority')continue;if(!goodKey(k))throw Error('key');const c=clean(v[k],now,was&&typeof was==='object'&&Object.hasOwn(was,k)?was[k]:undefined,depth+1);if(c!==undefined){o[k]=c;any=true}}
  return any?o:undefined}
// ---- order of children, as Firebase sorts them
const INT=/^(0|-?[1-9]\d{0,9})$/,int=k=>{if(!INT.test(k))return null;const n=+k;return n>=-2147483648&&n<=2147483647?n:null};
export const byKey=(a,b)=>{if(a===b)return 0;const x=int(a),y=int(b);return x!==null?y!==null?x-y:-1:y!==null?1:a<b?-1:1};
const rank=v=>v===undefined||v===null?0:v===false?1:v===true?2:typeof v==='number'?3:typeof v==='string'?4:5;
export const byVal=(a,b)=>{const x=rank(a),y=rank(b);return x!==y?x-y:x===3?a-b:x===4?a<b?-1:a>b?1:0:0};
// the part of a list that a query asks for
export function pick(node,q){
  if(typeof node!=='object')return q?undefined:node;const i=q.i||'.priority',path=i[0]==='.'?null:i.split('/').filter(Boolean),val=k=>i==='.value'?node[k]:path?get(node[k],path):undefined;
  const order=(a,b)=>i==='.key'?byKey(a.k,b.k):byVal(a.v,b.v)||byKey(a.k,b.k);
  let l=Object.keys(node).map(k=>({k,v:val(k)}));
  // .key queries carry the key itself as the value
  const edge=(v,n,name)=>i==='.key'?{k:String(v)}:{v:v===null?undefined:v,k:name?n:null},side=(e,z,at)=>i==='.key'?byKey(e.k,z.k):byVal(e.v,z.v)||(z.k===null||z.k==='[MIN_NAME]'||z.k==='[MAX_NAME]'?(z.k==='[MIN_NAME]'?1:z.k==='[MAX_NAME]'?-1:at):byKey(e.k,z.k));
  if('sp' in q){const z=edge(q.sp,q.sn,'sn' in q);l=l.filter(e=>{const c=side(e,z,0);return q.sin===false?c>0:c>=0})}
  if('ep' in q){const z=edge(q.ep,q.en,'en' in q);l=l.filter(e=>{const c=side(e,z,0);return q.ein===false?c<0:c<=0})}
  l.sort(order);if(q.l)l=q.vf==='r'?l.slice(-q.l):l.slice(0,q.l);
  const o={};for(const e of l)o[e.k]=node[e.k];return l.length?o:undefined}
// ---- the fingerprint a client sends with a transaction
const sha=s=>createHash('sha1').update(s,'utf8').digest('base64');
export function hash(n){if(n===undefined)return'';if(typeof n!=='object'){let t=typeof n+':';if(typeof n==='number'){const b=Buffer.alloc(8);b.writeDoubleBE(n);t+=b.toString('hex')}else t+=n;return sha(t)}
  let t='';for(const k of Object.keys(n).sort(byKey))t+=':'+k+':'+hash(n[k]);return t?sha(t):''}
