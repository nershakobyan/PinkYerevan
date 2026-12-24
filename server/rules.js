// Reads database.rules.json and decides what a player may read and write.
// Same language and same answers as Firebase: a rule that hits a type error counts as "no".
import {get} from './tree.js';

const TOK=/\s*(?:(\d+(?:\.\d+)?)|'((?:[^'\\]|\\.)*)'|"((?:[^"\\]|\\.)*)"|([$A-Za-z_][\w$]*)|(===|!==|==|!=|<=|>=|&&|\|\||[-+*/%<>!?:.,()[\]]))/y;
const REG=/\s*\/((?:[^/\\\n[]|\\.|\[(?:[^\]\\\n]|\\.)*\])+)\/(i?)/y;
class Bad extends Error{}
const no=m=>{throw new Bad(m)};

// a place in the tree: `data`, `newData` or `root`
class Snap{
  constructor(root,path){this.root=root;this.path=path}
  get node(){return get(this.root,this.path)}
  child(k){if(typeof k!=='string'||!k)no('child');return new Snap(this.root,this.path.concat(k.split('/').filter(Boolean)))}
  parent(){if(!this.path.length)no('parent');return new Snap(this.root,this.path.slice(0,-1))}
  exists(){return this.node!==undefined}
  val(){const n=this.node;return n===undefined?null:n}
  isString(){return typeof this.node==='string'}
  isNumber(){return typeof this.node==='number'}
  isBoolean(){return typeof this.node==='boolean'}
  hasChild(k){return this.child(k).exists()}
  hasChildren(a){const n=this.node;if(a===undefined)return typeof n==='object';if(!Array.isArray(a)||!a.length)no('hasChildren');return a.every(k=>this.child(k).exists())}
}
const SNAP=new Set(['child','parent','exists','val','isString','isNumber','isBoolean','hasChild','hasChildren']);
const TEXT={
  matches:(s,r)=>r instanceof RegExp?r.test(s):no('matches'),
  contains:(s,x)=>s.includes(str(x)),beginsWith:(s,x)=>s.startsWith(str(x)),endsWith:(s,x)=>s.endsWith(str(x)),
  replace:(s,a,b)=>s.split(str(a)).join(str(b)),toLowerCase:s=>s.toLowerCase(),toUpperCase:s=>s.toUpperCase()
};
const str=x=>typeof x==='string'?x:no('string'),num=x=>typeof x==='number'?x:no('number'),bool=x=>typeof x==='boolean'?x:no('boolean');
const same=(a,b)=>{if(a&&typeof a==='object'||b&&typeof b==='object')return a===null||b===null?false:no('compare');return a===b};
const cmp=f=>(a,b)=>typeof a===typeof b&&(typeof a==='number'||typeof a==='string')?f(a,b):no('order');
const OPS={
  '===':same,'==':same,'!==':(a,b)=>!same(a,b),'!=':(a,b)=>!same(a,b),
  '<':cmp((a,b)=>a<b),'>':cmp((a,b)=>a>b),'<=':cmp((a,b)=>a<=b),'>=':cmp((a,b)=>a>=b),
  '+':(a,b)=>typeof a==='string'||typeof b==='string'?(a===null||b===null||typeof a==='object'||typeof b==='object'?no('add'):String(a)+b):num(a)+num(b),
  '-':(a,b)=>num(a)-num(b),'*':(a,b)=>num(a)*num(b),'/':(a,b)=>num(a)/num(b),'%':(a,b)=>num(a)%num(b)
};
const LEVELS=[['===','!==','==','!='],['<','>','<=','>='],['+','-'],['*','/','%']];

export function compile(src){
  let at=0,tok=null;
  const next=()=>{if(!src.slice(at).trim()){tok={t:'end'};return}TOK.lastIndex=at;const m=TOK.exec(src);if(!m)throw Error('Cannot read rule: '+src.slice(at,at+40));at=TOK.lastIndex;
    tok=m[1]!==undefined?{t:'num',v:+m[1]}:m[2]!==undefined||m[3]!==undefined?{t:'str',v:(m[2]??m[3]).replace(/\\(.)/g,'$1')}:m[4]!==undefined?{t:'id',v:m[4]}:{t:'op',v:m[5]}};
  const is=v=>tok.t==='op'&&tok.v===v,eat=v=>{if(!is(v))throw Error(`Expected ${v} in rule: ${src}`);next()};
  const tern=()=>{const c=or();if(!is('?'))return c;next();const a=tern();eat(':');const b=tern();return x=>bool(c(x))?a(x):b(x)};
  const or=()=>{let l=and();while(is('||')){next();const a=l,b=and();l=x=>bool(a(x))||bool(b(x))}return l};
  const and=()=>{let l=bin(0);while(is('&&')){next();const a=l,b=bin(0);l=x=>bool(a(x))&&bool(b(x))}return l};
  const bin=n=>{if(n===LEVELS.length)return un();let l=bin(n+1);while(tok.t==='op'&&LEVELS[n].includes(tok.v)){const f=OPS[tok.v];next();const a=l,b=bin(n+1);l=x=>f(a(x),b(x))}return l};
  const un=()=>{if(is('!')){next();const a=un();return x=>!bool(a(x))}if(is('-')){next();const a=un();return x=>-num(a(x))}return post()};
  const post=()=>{let l=prim();while(is('.')||is('[')){if(is('[')){next();const a=l,k=tern();eat(']');l=x=>prop(a(x),k(x));continue}
    next();if(tok.t!=='id')throw Error('Expected a name in rule: '+src);const name=tok.v;next();const o=l;
    if(!is('(')){l=x=>prop(o(x),name);continue}
    const args=[];
    // a pattern may only stand as the first argument of matches()
    if(name==='matches'){REG.lastIndex=at;const m=REG.exec(src);if(!m)throw Error('Expected a pattern in rule: '+src);at=REG.lastIndex;const r=new RegExp(m[1],m[2]);args.push(()=>r);next()}
    else{next();while(!is(')')){args.push(tern());if(is(','))next();else break}}
    eat(')');l=x=>call(o(x),name,args.map(a=>a(x)))}return l};
  const prim=()=>{const k=tok;if(k.t==='num'||k.t==='str'){next();return()=>k.v}
    if(is('(')){next();const a=tern();eat(')');return a}
    if(is('[')){next();const a=[];while(!is(']')){a.push(tern());if(is(','))next();else break}eat(']');return x=>a.map(f=>f(x))}
    if(k.t==='id'){next();if(k.v==='true')return()=>true;if(k.v==='false')return()=>false;if(k.v==='null')return()=>null;if(['auth','now','root','data','newData'].includes(k.v))return x=>x[k.v];if(k.v[0]==='$')return x=>x.vars[k.v]??no('name');}
    throw Error('Cannot read rule: '+src)};
  next();const f=tern();if(tok.t!=='end')throw Error('Cannot read rule: '+src);
  return x=>{try{return f(x)===true}catch(e){if(e instanceof Bad)return false;throw e}};
}
const prop=(o,k)=>{if(o===null||o===undefined)return null;if(typeof o==='string'&&k==='length')return o.length;if(typeof o==='object'&&!(o instanceof Snap)&&!Array.isArray(o)&&Object.hasOwn(o,k))return o[k]??null;if(o instanceof Snap||typeof o!=='object')no('property');return null};
const call=(o,k,a)=>{if(o instanceof Snap&&SNAP.has(k))return o[k](...a);if(typeof o==='string'&&Object.hasOwn(TEXT,k))return TEXT[k](o,...a);return no('call')};

// one node of the rules file: r read, w write, v validate, kids by name, any = the $name child
function build(o){const n={kids:new Map(),any:null,name:null};for(const k in o){const v=o[k];if(k==='.read'||k==='.write'||k==='.validate')n[k[1]]=typeof v==='boolean'?()=>v:compile(v);else if(k==='.indexOn')continue;else if(k[0]==='.')throw Error('Unknown rule '+k);else if(k[0]==='$'){n.any=build(v);n.name=k}else n.kids.set(k,build(v))}return n}
const step=(n,k,vars)=>{if(!n)return null;const c=n.kids.get(k);if(c)return c;if(n.any){vars[n.name]=k;return n.any}return null};

export class Rules{
  constructor(json){this.top=build(json.rules)}
  // may this player listen here? A yes higher up counts for everything below it
  read(root,path,auth,now){let n=this.top;const vars={},x={auth,now,vars,root:new Snap(root,[])};for(let i=0;;i++){if(!n)return false;if(n.r){x.data=new Snap(root,path.slice(0,i));if(n.r(x))return true}if(i===path.length)return false;n=step(n,path[i],vars)}}
  // may this player change these paths, where `next` is the whole tree as it would be afterwards?
  write(root,next,paths,auth,now){return paths.every(p=>this.#one(root,next,p,auth,now))}
  #one(root,next,path,auth,now){
    let n=this.top,ok=false;const vars={},x={auth,now,vars,root:new Snap(root,[])},gone=get(next,path)===undefined;
    const valid=(n,p)=>{if(!n.v)return true;x.data=new Snap(root,p);x.newData=new Snap(next,p);return n.v(x)};
    for(let i=0;;i++){if(!n)break;const p=path.slice(0,i);if(!ok&&n.w){x.data=new Snap(root,p);x.newData=new Snap(next,p);ok=n.w(x)}
      if((!gone||get(next,p)!==undefined)&&!valid(n,p))return false; // also after a delete: what is left above must still be whole
      if(i===path.length)break;n=step(n,path[i],vars)}
    if(!ok)return false;if(gone||!n)return true;
    const down=(n,p,node)=>{if(typeof node!=='object')return true;for(const k in node){const v={...vars},c=step(n,k,vars);if(c){const q=p.concat(k);if(!valid(c,q)||!down(c,q,node[k]))return false}for(const z in vars)if(!(z in v))delete vars[z];Object.assign(vars,v)}return true};
    return down(n,path,get(next,path))}
}
