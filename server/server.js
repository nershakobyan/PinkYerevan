// The online server of "Yerevan: The Return". It speaks the protocol of the Firebase Realtime Database,
// so the game keeps its database code and only the address changes. The rules are the same database.rules.json.
import http from 'node:http';import fs from 'node:fs';import path from 'node:path';import {randomBytes,timingSafeEqual} from 'node:crypto';
import {WebSocketServer} from 'ws';
import {get,put,split,clean,pick,hash} from './tree.js';
import {Rules} from './rules.js';import {Store,LIVE} from './store.js';import {verify} from './auth.js';
const E=process.env,PORT=+E.PORT||8080,DIR=E.DATA||'./data',PROJECT=E.PROJECT||'pink-stone-yerevan',TEST=E.YEREVAN_TEST==='1',HERE=import.meta.dirname;
const RULES=JSON.parse(fs.readFileSync(E.RULES||path.join(HERE,'../database.rules.json'),'utf8')),rules=new Rules(RULES);
const store=new Store(DIR);let root=await store.load();store.backup();let moving=false;
const MAXMSG=400000,MAXBUF=6e6,PERIP=TEST?1000:30,ALL=1500;

// ---- who listens where
const top={kids:new Map(),set:new Set()};
const spot=p=>{let n=top;for(const k of p){let c=n.kids.get(k);if(!c)n.kids.set(k,c={kids:new Map(),set:new Set(),up:n,key:k});n=c}return n};
const leave=l=>{let n=l.spot;n.set.delete(l);while(n.up&&!n.set.size&&!n.kids.size){n.up.kids.delete(n.key);n=n.up}};
const val=v=>v===undefined?null:v;
function window_(l,before){const o=pick(get(root,l.path),l.q),was=l.cur;l.cur=o;if(before)return;const p=l.p?l.p+'/':'';for(const k in was)if(!o||!Object.hasOwn(o,k))l.c.data(p+k,null,l.t);for(const k in o)if(!was||!Object.hasOwn(was,k)||was[k]!==o[k])l.c.data(p+k,o[k],l.t)}
// tell everyone who listens to one of these paths, above or below it
function notify(old,paths){const once=new Set();
  for(const path of paths){let n=top;const p=path.join('/'),v=get(root,path);if(v===get(old,path))continue;let text=null;
    const hear=l=>{if(l.q){if(!once.has(l)){once.add(l);window_(l)}}else l.c.raw(text??=JSON.stringify({t:'d',d:{a:'d',b:{p,d:val(v)}}}))};
    let i=0;for(;;){n.set.forEach(hear);if(i===path.length)break;n=n.kids.get(path[i++]);if(!n)break}
    if(!n)continue;
    const down=n=>{for(const c of n.kids.values()){for(const l of c.set){if(once.has(l))continue;once.add(l);if(get(old,l.path)===get(root,l.path))continue;if(l.q)window_(l);else l.c.data(l.p,val(get(root,l.path)))}down(c)}};down(n)}}
function commit(changes,auth,free){ // changes: [path, clean value]. True when it was allowed and done
  let next=root;for(const[p,v]of changes)next=put(next,p,v);
  if(!free&&!rules.write(root,next,changes.map(c=>c[0]),auth,commit.now))return false;
  if(moving)return false;const old=root;store.add(changes,next);root=next;notify(old,changes.map(c=>c[0]));return true}

// ---- one player's connection
const all=new Set(),ips=new Map();
class Client{
  constructor(ws,ip,host){this.ws=ws;this.ip=ip;this.auth=null;this.exp=0;this.listens=new Map();this.bye=[];this.parts=null;this.alive=true;this.tokens=400;this.last=Date.now();this.work=Promise.resolve();this.born=Date.now();all.add(this);
    this.send({t:'c',d:{t:'h',d:{ts:Date.now(),v:'5',h:host,s:randomBytes(16).toString('hex')}}});
    ws.on('message',(m,bin)=>{if(bin)return ws.close(1003);this.read(m.toString())});ws.on('pong',()=>this.alive=true);ws.on('error',()=>{});ws.on('close',()=>this.close())}
  raw(s){if(this.ws.readyState!==1)return;if(this.ws.bufferedAmount>MAXBUF)return this.ws.terminate();
    if(s.length<=16384)return this.ws.send(s);const n=Math.ceil(s.length/16384);this.ws.send(String(n));for(let i=0;i<n;i++)this.ws.send(s.slice(i*16384,(i+1)*16384))}
  send(o){this.raw(JSON.stringify(o))}
  data(p,d,t){this.send({t:'d',d:{a:'d',b:t===undefined?{p,d}:{p,d,t}}})}
  read(s){this.alive=true;
    // about 100 messages a second is far more than the game sends. Faster than that has to wait
    const now=Date.now();this.tokens=Math.min(400,this.tokens+(now-this.last)*.1)-1;this.last=now;if(this.tokens<0&&!this.held){this.held=true;this.ws.pause();setTimeout(()=>{this.held=false;this.ws.resume()},500)}
    if(this.parts){this.parts.text+=s;if(this.parts.text.length>MAXMSG)return this.ws.close(1009);if(--this.parts.n)return;s=this.parts.text;this.parts=null}
    else if(s.length<=6&&/^\d+$/.test(s)){const n=+s;if(n>MAXMSG/1000)return this.ws.close(1009);if(n)this.parts={n,text:''};return}
    let m;try{m=JSON.parse(s)}catch{return this.ws.close(1007)}
    if(m&&m.t==='c'){if(m.d&&m.d.t==='p')this.send({t:'c',d:{t:'o',d:null}});return}
    if(!m||m.t!=='d'||!m.d||typeof m.d.a!=='string')return;
    // strictly one after the other: checking a sign-in takes a moment and what follows needs it
    this.work=this.work.then(()=>this.act(m.d.r,m.d.a,m.d.b||{})).catch(e=>console.error('request',e))}
  done(r,s,d){this.send({t:'d',d:{r,b:{s,d:d===undefined?{}:d}}})}
  async act(r,a,b){
    if(this.ws.readyState!==1)return;const deny=()=>this.done(r,'permission_denied','Permission denied');commit.now=Date.now();
    if(a==='auth'||a==='gauth'){try{const u=await verify(b.cred,PROJECT,TEST);this.auth={uid:u.uid,token:u.token,provider:u.token.firebase?.sign_in_provider||null};this.exp=u.exp;this.done(r,'ok',{auth:{uid:u.uid},expires:Math.floor(u.exp/1000)})}catch(e){this.auth=null;this.done(r,e.message.startsWith('token')?'invalid_token':'unavailable',e.message)}return}
    if(a==='unauth'){this.auth=null;this.exp=0;return this.done(r,'ok')}
    if('oc om o p m q n g'.split(' ').indexOf(a)<0)return this.done(r,'ok');
    let p;try{p=split(b.p??'')}catch{return this.done(r,'invalid_path','Invalid path')}
    const text=p.join('/');
    if(a==='q'||a==='g'){if(!rules.read(root,p,this.auth,commit.now))return deny();
      const q=b.q&&typeof b.q==='object'&&Object.keys(b.q).length?b.q:null;let v;try{v=val(q?pick(get(root,p),q):get(root,p))}catch{return this.done(r,'invalid_query','Invalid query')}
      if(a==='g')return this.done(r,'ok',v);
      if(this.listens.size>=400)return this.done(r,'too_many','Too many listeners');
      const id=text+' '+(q?b.t:''),l={c:this,path:p,p:text,q,t:q?b.t:undefined,spot:spot(p)};if(this.listens.has(id))leave(this.listens.get(id));this.listens.set(id,l);l.spot.set.add(l);if(q)window_(l,true);this.data(text,v,l.t);return this.done(r,'ok')}
    if(a==='n'){const id=text+' '+(b.q?b.t:''),l=this.listens.get(id);if(l){leave(l);this.listens.delete(id)}return this.done(r,'ok')}
    if(a==='oc'){this.bye=this.bye.filter(o=>!(o.p.length>=p.length&&p.every((k,i)=>o.p[i]===k)));return this.done(r,'ok')}
    if(a==='o'||a==='om'){if(!this.auth)return deny();if(this.bye.length>=60)return this.done(r,'too_many','Too many');try{this.changes(p,b.d,a==='om',commit.now)}catch{return this.done(r,'invalid_data','Invalid data')}this.bye=this.bye.filter(o=>o.p.join('/')!==text||a==='om');this.bye.push({p,d:b.d,m:a==='om'});return this.done(r,'ok')}
    // p = set, m = change several places at once
    if(a==='p'&&typeof b.h==='string'&&b.h!==hash(get(root,p)))return this.done(r,'datastale','Transaction hash does not match');
    let c;try{c=this.changes(p,b.d,a==='m',commit.now)}catch{return this.done(r,'invalid_data','Invalid data')}
    if(!commit(c,this.auth))return deny();this.done(r,'ok')}
  changes(p,d,many,now){if(!many)return[[p,clean(d,now,get(root,p))]];if(!d||typeof d!=='object'||Object.keys(d).length>200)throw Error('data');const c=Object.keys(d).map(k=>{const q=p.concat(split(k));if(q.length===p.length)throw Error('path');return[q,clean(d[k],now,get(root,q))]});
    const t=c.map(x=>x[0].join('/')+'/').sort();for(let i=1;i<t.length;i++)if(t[i].startsWith(t[i-1]))throw Error('overlap');return c}
  close(){if(!all.delete(this))return;const n=ips.get(this.ip)-1;n>0?ips.set(this.ip,n):ips.delete(this.ip);for(const l of this.listens.values())leave(l);this.listens.clear();
    // what the player asked to happen when they leave
    this.work.then(()=>{commit.now=Date.now();for(const o of this.bye){try{commit(this.changes(o.p,o.d,o.m,commit.now),this.auth)}catch(e){console.warn('goodbye',e.message)}}this.bye=[]})}
}
const tick=setInterval(()=>{const now=Date.now();for(const c of all){
  if(!c.alive){c.ws.terminate();continue}c.alive=false;c.ws.ping();
  if(!c.auth&&now-c.born>9e4&&!TEST){c.ws.close(1008);continue}
  if(c.exp&&now>c.exp+6e4){c.exp=0;c.auth=null;c.send({t:'d',d:{a:'ac',b:{s:'expired_token',d:'Sign-in has expired'}}});continue}
  // someone put out of a gang stops hearing its chat
  if(c.auth)for(const[id,l]of c.listens)if(!rules.read(root,l.path,c.auth,now)){leave(l);c.listens.delete(id);c.send({t:'d',d:{a:'c',b:l.q?{p:l.p,q:[l.q]}:{p:l.p}}})}}},25000);
const disk=setInterval(()=>store.tick().catch(e=>console.error('store',e.message)),1000),full=setInterval(()=>store.backup(),18e5);

// ---- web: a health check, and one page that takes the export from Firebase
const KEY=path.join(DIR,'import.key'),PAGE=path.join(HERE,'import.html');
const keyOk=k=>{try{const s=fs.statSync(KEY),w=fs.readFileSync(KEY,'utf8').trim();if(Date.now()-s.mtimeMs>864e5||w.length<32)return false;const a=Buffer.from(String(k)),b=Buffer.from(w);return a.length===b.length&&timingSafeEqual(a,b)}catch{return false}};
const body=(q,max)=>new Promise((ok,bad)=>{let n=0;const c=[];q.on('data',d=>{n+=d.length;if(n>max){bad(Error('too big'));q.destroy()}else c.push(d)});q.on('end',()=>ok(Buffer.concat(c).toString('utf8')));q.on('error',bad)});
const server=http.createServer(async(q,r)=>{const u=q.url.split('?')[0],say=(c,o)=>{r.writeHead(c,{'content-type':'application/json','cache-control':'no-store'});r.end(JSON.stringify(o))};
  try{
    if(u==='/health'&&q.method==='GET')return say(200,{ok:true,game:'yerevan',connections:all.size,online:Object.keys(get(root,['on'])||{}).length,saves:Object.keys(get(root,['save'])||{}).length,database:!store.down,up:Math.round(process.uptime())});
    if(u==='/import'&&q.method==='GET'){r.writeHead(200,{'content-type':'text/html; charset=utf-8','cache-control':'no-store','referrer-policy':'no-referrer','x-frame-options':'DENY'});return r.end(fs.readFileSync(PAGE))}
    if(u==='/import'&&q.method==='POST'){if(!keyOk(q.headers['x-key']))return say(403,{error:'key'});let d;try{d=JSON.parse(await body(q,6e8/2))}catch{return say(400,{error:'file'})}
      if(!d||typeof d!=='object'||Array.isArray(d))return say(400,{error:'file'});const known=Object.keys(d).filter(k=>Object.hasOwn(RULES.rules,k));if(!known.length)return say(400,{error:'other'});
      let tree;try{tree=Object.fromEntries(known.filter(k=>!LIVE.has(k)).map(k=>[k,clean(d[k],Date.now())]).filter(x=>x[1]!==undefined))}catch{return say(400,{error:'file'})}
      store.backup(true); // keep what was here before
      const n={...tree};let old;moving=true;try{await store.swap(Object.keys(tree).length?tree:undefined);old=root;for(const k of LIVE)if(root&&root[k])n[k]=root[k];root=store.root=n}finally{moving=false}
      fs.unlinkSync(KEY);
      notify(old,Object.keys({...old,...n}).map(k=>[k]));console.log('imported',known.join(' '));
      return say(200,{ok:true,saves:Object.keys(tree.save||{}).length,plates:Object.keys(tree.plates||{}).length,gangs:Object.keys(tree.gang||{}).length,places:Object.keys(tree.biz||{}).length})}
    if(TEST&&q.method==='PUT'){const p=split(u.replace(/\.json$/,''));commit([[p,clean(JSON.parse(await body(q,1e6)),Date.now())]],null,true);return say(200,{})}
    if(TEST&&q.method==='GET'&&u.endsWith('.json'))return say(200,val(get(root,split(u.replace(/\.json$/,'')))));
    say(404,{error:'nothing here'})
  }catch(e){console.error('web',e.message);if(!r.headersSent)say(500,{error:'server'})}});
const wss=new WebSocketServer({noServer:true,maxPayload:65536,perMessageDeflate:{threshold:1024,concurrencyLimit:2,zlibDeflateOptions:{level:3},serverNoContextTakeover:true,clientNoContextTakeover:true}});
server.on('upgrade',(q,s,h)=>{s.on('error',()=>{});const ip=String(q.headers['x-forwarded-for']||q.socket.remoteAddress).split(',').pop().trim(),n=ips.get(ip)||0;
  if(!q.url.startsWith('/.ws')||n>=PERIP||all.size>=ALL){s.end(`HTTP/1.1 ${q.url.startsWith('/.ws')?'503 Busy':'404 Not Found'}\r\nConnection: close\r\n\r\n`);return}
  wss.handleUpgrade(q,s,h,ws=>{ips.set(ip,(ips.get(ip)||0)+1);new Client(ws,ip,q.headers.host||'')})});
server.listen(PORT,E.HOST||'127.0.0.1',()=>console.log(`ready on ${PORT}${TEST?' TEST MODE':''}`));
let ending=false;const end=()=>{if(ending)return;ending=true;clearInterval(tick);clearInterval(disk);clearInterval(full);for(const c of all)c.ws.close(1001);server.close();setTimeout(()=>process.exit(1),9000).unref();setTimeout(()=>store.close().catch(e=>console.error('close',e.message)).finally(()=>process.exit(0)),300)};
process.on('SIGTERM',end);process.on('SIGINT',end);
