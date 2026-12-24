// Online world on a Firebase Realtime Database: shared businesses, players near you, hits between players.
// Every player simulates their own traffic, police and guards. Only ownership, damage, positions and hits are shared.
import {valid} from './plateart.js';
import * as GR from './garage.js';
import {releaseAll,settle as settlePlates} from './plates.js';
import * as T from 'three';
import {CONFIG} from './online.js';
import {S,newCar,settle,addHeat} from './sim.js';
import {TYPES} from './cars.js';
import {person,O,wear,packLook} from './people.js';
import {packDmg,readDmg,wearDmg} from './damage.js';
import {drop as getUp,stepRag} from './ragdoll.js';
import {clamp,damp,lerp,wrap,ground} from './core.js';
import {save,pay,persist,pack,adopt,forget} from './missions.js';
import {toast,say} from './hud.js';
import * as BZ from './biz.js';
import * as WP from './weapons.js';
import {cv} from './ground.js';
import {fx} from './audio.js';
export const ticks=[],hooks=[]; // called once with database access when the player is online
export const N={on:false,uid:null,names:new Map(),players:new Map(),state:CONFIG?'off':'none',attack:null,ready:false,google:false,paused:false};
const V=window.DESK?'/vendor/':'https://www.gstatic.com/firebasejs/13.5.1/',CELL=500,SHIELD=600000,cell=(x,z)=>Math.floor(x/CELL)+50+'_'+(Math.floor(z/CELL)+50);
let F,db,off=0,scene,FX,cellNow=null,subs=new Map(),sendT=0,last='',idle=0,shots=0,boom=null,tries=0,alertT=-99,beat=0,hitT=new Map();
const now=()=>Date.now()+off,ref=p=>F.ref(db,p),me=()=>N.uid;
export function initNet(s,fxs){scene=s;FX=fxs}
let AU,au,loading=null;
// Firebase loads early, so the Google button works on the name screen. Nobody is signed in by this.
export function prepare(){return loading??=(async()=>{const[app,auth,d]=await Promise.all(['app','auth','database'].map(k=>import(V+`firebase-${k}.js`)));F=d;AU=auth;const a=app.initializeApp(CONFIG);au=auth.getAuth(a);db=d.getDatabase(a);if(CONFIG.test){auth.connectAuthEmulator(au,'http://127.0.0.1:9099',{disableWarnings:true});d.connectDatabaseEmulator(db,'127.0.0.1',9000)}await au.authStateReady();N.google=!!au.currentUser&&!au.currentUser.isAnonymous;N.ready=true})().catch(e=>{loading=null;throw e})}
const why=e=>{const c=e.code||'';if(/popup-closed|cancelled-popup/.test(c))return;toast('Could not sign in',/operation-not-allowed|unauthorized-domain/.test(c)?'Google sign-in is not set up yet':/popup-blocked/.test(c)?'Allow pop-ups and try again':'Try again later',5);console.warn('sign in',c||e.message)};
const popup=link=>{const p=new AU.GoogleAuthProvider();if(CONFIG.test){const c=AU.GoogleAuthProvider.credential(window.TESTID);return link?AU.linkWithCredential(au.currentUser,c):AU.signInWithCredential(au,c)}if(window.DESK)return DESK.signIn(document.documentElement.lang).then(t=>{if(!t)throw Object.assign(Error('closed'),{code:'auth/popup-closed'});const c=AU.GoogleAuthProvider.credential(t.idToken,t.accessToken);return link?AU.linkWithCredential(au.currentUser,c):AU.signInWithCredential(au,c)});p.setCustomParameters({prompt:'select_account'});return link?AU.linkWithPopup(au.currentUser,p):AU.signInWithPopup(au,p)};
const fetchSave=async uid=>{const s=await F.get(ref('save/'+uid));return s.val()};
// open an online save here. A new time stamp makes any other open device pause
async function take(uid,r){N.paused=true;const t=Math.round(now());await F.set(ref('save/'+uid),{v:r.v,t});adopt(r.v,uid,t);location.reload()}
// name screen: true = a saved game was found and the page reloads with it
export async function resume(){try{const u=(await popup(false)).user;N.google=true;const r=await fetchSave(u.uid);if(!r)return false;await take(u.uid,r);return true}catch(e){why(e);return null}}
// in the game: 'ok', 'other' = this Google account already has a game, or null
let other=null;export async function link(){try{await popup(true);N.google=true;await upload();toast('Progress saved to Google','Sign in on any device to continue',5);return'ok'}catch(e){if(/credential-already-in-use|email-already-in-use/.test(e.code||'')){other=AU.GoogleAuthProvider.credentialFromError(e);return'other'}why(e);return null}}
// the game left behind gives its numbers back
export async function loadOther(){try{if(other)await releaseAll();const u=(await(other?AU.signInWithCredential(au,other):popup(false))).user,r=await fetchSave(u.uid);if(r)await take(u.uid,r);else location.reload()}catch(e){why(e);settlePlates(true)}}
export async function signOut(){try{await upload();N.paused=true;await AU.signOut(au);forget();location.reload()}catch(e){why(e)}}
// the save goes up when something changed, at most every few seconds. save.sv is the online copy this device has seen, save.pt the last one it sent
let sent='',saveT=5,busy=false;
export async function upload(){if(!N.on||N.paused||busy)return;const v=pack();if(v===sent)return;busy=true;try{const t=Math.round(now());pending=save.pt=t;save.uid=me();persist();await F.set(ref('save/'+me()),{v,t});sent=v;save.sv=t;save.uid=me();persist()}catch(e){console.warn('save',e.message)}finally{busy=false}}
let pending=0;
async function sync(){const r=await fetchSave(me());
  // a copy older than the one this device has already seen (the server came back from a backup) must not replace newer progress
  const older=r&&save.uid===me()&&save.sv>r.t;if(older)sent='';if(r&&!older&&(save.uid!==me()||save.sv!==r.t&&save.pt!==r.t)){N.paused=true;await take(me(),r);return false}
  F.onValue(ref('save/'+me()),s=>{const r=s.val();if(!r||N.paused||r.t<=save.sv||r.t===pending)return;N.paused=true;toast('Your game is open on another device','Reload this page to play here',9)});return true}
async function start(){N.state='wait';try{await prepare();N.uid=(au.currentUser||(await AU.signInAnonymously(au)).user).uid;let ok=true;try{ok=await sync()}catch(e){console.warn('save',e.message)}if(!ok)return;const d=F;F.onValue(ref('.info/serverTimeOffset'),s=>off=s.val()||0);
    F.onValue(ref('.info/connected'),s=>{const c=s.val()===true;if(c){F.onDisconnect(ref('on/'+me())).remove();F.set(ref('on/'+me()),S.name||'Player');cellNow=null;dir='';dirT=0;leftKey=leftSig=''}else if(N.on&&!away)toast('Connection lost','Trying again');N.link=c});
    F.onValue(ref('on'),s=>{N.names=new Map(Object.entries(s.val()||{}))});F.onChildAdded(ref('hits/'+me()),s=>{const h=s.val();F.remove(s.ref);gotHit(h)});
    F.onValue(ref('biz'),s=>{const v=s.val()||{};if(!N.on){BZ.useNet({write,pull:local(v)});N.on=true;N.state='on';for(const h of hooks)h({F,ref:p=>p?ref(p):F.ref(db),now,me});toast('You are online','Other players share this city with you',4)}else merge(v)});
    setTimeout(()=>{if(!N.on)toast('Could not connect','You play alone for now',4)},12000)
  }catch(e){console.warn('online',e.message);N.state='off';if(++tries>3)N.state='failed';else wait=tries===1?3:20;if(tries===2)toast('Could not connect','You play alone for now',4)}}
// ---- businesses. On the server: o owner, n owner name, l level, g guards, h walls 0-100, c income counted from, s safe until
const conv=(id,r)=>{const q=BZ.all.get(+id);if(!q)return null;const crew=/^crew(\d)$/.exec(r.o),o=r.o===me()?0:crew?+crew[1]:5,g={o,l:r.l,g:r.g,hp:r.h/100,t:0,n:r.n,u:r.o,s:r.s,c:r.c,by:r.by};g.t=o===0&&g.hp>0?BZ.rateOf(q,g)*clamp((now()-r.c)/6e4,0,BZ.CAP):0;return g};
const local=v=>{const o={};for(const id in v){const g=conv(id,v[id]);if(g)o[id]=g}return o};let raw={};
function merge(v){for(const id in v){const r=v[id],k=JSON.stringify(r);if(raw[id]===k)continue;raw[id]=k;const q=BZ.all.get(+id);if(!q)continue;const was=BZ.get(q),g=conv(id,r);if(was.o===0&&g.o===0&&was.c===g.c)g.t=g.hp>0?was.t:0;BZ.take(q,g);if(was.o===0)news(q,was,g)}
  for(const id in raw)if(!v[id]){delete raw[id];const q=BZ.all.get(+id);q&&BZ.take(q,null)}}
function news(q,was,g){if(g.o===5){toast(`${g.n} took your business`,q.name,5);fx.fail();return}if(g.o!==0||!g.by||g.by===S.name&&g.hp>=was.hp)return;if(g.hp<=0&&was.hp>0){toast(`${g.by} wrecked your business`,q.name,5);fx.fail();N.attack=null}else if(g.hp<was.hp-.001||g.g<was.g){N.attack={q,t:S.time};for(const p of N.players.values())if(p.n===g.by)p.hostile=S.time;if(S.time-alertT>60){alertT=S.time;fx.phone();say('aram',`{n}, ${g.by} is attacking your ${q.name}! Go!`,8);S.on.attacked&&S.on.attacked(q)}}}
function write(q,was,g,o){const p='biz/'+q.id,rate=BZ.rateOf(q,g),c=Math.round(now()-(rate>0?Math.min(BZ.CAP,(g.t||0)/rate):0)*6e4),h=Math.round(g.hp*1000)/10,fresh=was.o!==0&&g.o===0||was.o===0&&was.hp<=0&&g.hp>0;
  if(g.o===0){const s=fresh?Math.round(now()+SHIELD):was.s||0;Object.assign(g,{c,s,n:S.name||'Player'});return F.set(ref(p),{o:me(),n:g.n,l:g.l,g:g.g,h,c,s})}
  if(raw[q.id])return F.update(ref(p),{h,g:g.g,by:S.name||'Player'}).catch(()=>{});
  if(g.o>0&&g.o<5)return F.set(ref(p),{o:'crew'+g.o,n:'crew',l:g.l,g:g.g,h,c:Math.round(now()),s:0}).catch(()=>{})}
export const safe=g=>g.o===5&&g.s>now()?Math.ceil((g.s-now())/6e4):0;
// ---- hits
const cap=()=>(S.name||'Player').slice(0,16);
export function hit(q,d){const p=q.net;if(!N.on||!p||d<=0||S.mate&&S.mate(p.uid))return;p.owe=(p.owe||0)+d;p.hostile=S.time}
function flush(p){const d=Math.min(200,Math.round(p.owe));p.owe=0;F.push(ref('hits/'+p.uid),{f:me(),n:cap(),d}).catch(()=>{})}
function gotHit(h){if(h.d===0){pay(300,`You knocked out ${h.n}`);return}if(S.mate&&S.mate(h.f))return;const p=N.players.get(h.f);if(p)p.hostile=S.time;if(WP.zone()||S.immune>0||S.hp<=0)return;const c=S.car,n=h.d*(c?.22:.42);if(c)c.hp=Math.max(8,c.hp-h.d*.2);S.lastHit={f:h.f,n:h.n,t:S.time};WP.hurt(n);if(S.hp<=0){toast(`${h.n} knocked you out`,'',3);F.push(ref('hits/'+h.f),{f:me(),n:cap(),d:0}).catch(()=>{})}}
export const shot=()=>shots++,boomed=(x,y,z)=>{boom=[Math.round(x),Math.round(y),Math.round(z),(boom?boom[3]:0)+1]};
// ---- players near you: one short text per player, only for the 3 by 3 blocks around
const r1=n=>Math.round(n*10)/10;
// tell the block of streets we are in now, and listen to the blocks around it
function enter(){const p=S.player,k=cell(p.x,p.z);if(k!==cellNow){if(cellNow){const o=ref(`pos/${cellNow}/${me()}`);F.onDisconnect(o).cancel();F.remove(o)}cellNow=k;last='';F.onDisconnect(ref(`pos/${k}/${me()}`)).remove();around(p)}return k}
function send(dt){sendT-=dt;idle+=dt;if(sendT>0)return;const p=S.player,k=enter();
  // the closer the others are, the more often they hear from us
  let far=1e9;for(const q of N.players.values())far=Math.min(far,Math.hypot(q.x-p.x,q.z-p.z));sendT=N.fast||far<160?.1:far<420?.2:far<1e8?.6:1.5;put(k,false)}
const msg=()=>{const p=S.player,c=S.car;return JSON.stringify([cap(),r1(p.x),r1(p.y),r1(p.z),Math.round(p.yaw*100)/100,c?c.type:0,c?String(c.color).slice(0,9):0,c?r1(c.spd):r1(p.v||0),(p.held||0)|(save.look&1023)<<18,p.down>0?9:p.mode>13?0:p.mode||0,shots,boom||0,c?GR.code(c):0,c&&c.num||0])};
// the rest of the message: damage of the car, health, horn
const more=c=>`,"${c?packDmg(c):''}",${Math.round(clamp(S.hp,0,100))},${S.horned?1:0}`;
function put(k,still){const c=S.car,p=S.player,x=more(c),m0=msg(),m=m0+x;S.horned=S.horning;if(m===last&&idle<4&&!still)return;const walk=p.v&&p.ma!=null?p.v:0;last=m;idle=0;beat=(beat+1)%100;
  const v=still?[0,0]:c?[r1(c.vx),r1(c.vz)]:[r1(Math.sin(p.ma||0)*walk),r1(Math.cos(p.ma||0)*walk)];const o=m0.slice(0,-1)+`,${beat},${Math.round(now())%1e8},${v}`;F.set(ref(`pos/${k}/${me()}`),o+(o.length+x.length<240?x:'')+']').catch(()=>{})}
// ---- the car you got out of stays where it is, for everyone: cars/<block>/<player>
let mine=null,leftKey='',leftSig='',leftT=0;const CARS=new Map();
function unleave(){if(leftKey){const o=ref(`cars/${leftKey}/${me()}`);F.onDisconnect(o).cancel().catch(()=>{});F.remove(o).catch(()=>{})}leftKey=leftSig=''}
function leave(dt){const c=S.car;if(c){if(mine&&mine!==c&&S.cars.includes(mine))mine.keep=false;mine=c;if(leftKey)unleave();leftT=0;return}
  if(!mine)return;if(!S.cars.includes(mine)||mine.burnt||mine.chauffeur){mine=null;unleave();return}mine.keep=true;if((leftT-=dt)>0)return;leftT=.5;const q=mine,k=cell(q.x,q.z),s=JSON.stringify([q.type,String(q.color).slice(0,9),r1(q.x),r1(q.y),r1(q.z),Math.round(q.yaw*100)/100,GR.code(q),q.num||0,packDmg(q)]);if(s===leftSig&&k===leftKey)return;
  if(k!==leftKey){unleave();F.onDisconnect(ref(`cars/${k}/${me()}`)).remove().catch(()=>{})}leftKey=k;leftSig=s;F.set(ref(`cars/${k}/${me()}`),s).catch(()=>{})}
function recvCar(k,uid,t){let a;try{a=JSON.parse(t)}catch{return}if(!Array.isArray(a)||!TYPES[a[0]]||![2,3,4,5].every(i=>Number.isFinite(a[i])))return;const[type,col,x,y,z,yaw,lk,num0,dmg]=a,num=valid(num0)?num0:'',color=/^#[0-9a-f]{3,8}$/i.test(col)?col:'#e8e8e8',sig=[type,color,lk,num].join();let L=CARS.get(uid);
  if(!L||L.sig!==sig){if(L)gone(uid);CARS.set(uid,L={sig});L.car=newCar(type,x,z,yaw,{y:y+1,ai:'free',still:true,keep:true,locked:true,lights:false,left:uid,lk:GR.decode(lk),num,color})}
  const c=L.car;L.cell=k;if(c.burnt)return;Object.assign(c,{x,z,yaw,vx:0,vz:0,vy:0,w:0,spd:0,still:true,wreck:0});settle(c,TYPES[type],.016);c.y=Math.abs(c.gy-y)<2?c.gy:y;if((c.rd||'')!==(dmg||''))wearDmg(c,String(dmg||''))}
function gone(uid){const L=CARS.get(uid);if(!L)return;CARS.delete(uid);S.cars=S.cars.filter(c=>c!==L.car)}
function parked(){for(const[u,L]of CARS){const c=L.car,q=N.players.get(u),i=S.cars.includes(c);if(q&&q.car){if(i)S.cars=S.cars.filter(o=>o!==c)}else if(!i&&!c.burnt)S.cars.push(c)}}
// The game loop rests in the menu and in a hidden window. Say "still here, standing" meanwhile, or the others would see us vanish.
// After five hidden minutes we leave, so the list of players online stays true, and come back with the window.
let beatAt=0,hidAt=0,away=false;setInterval(()=>{const t=performance.now();if(!N.on||N.paused)return;hidAt=document.hidden?hidAt||t:0;if(away){if(!hidAt){away=false;F.goOnline(db)}return}if(hidAt&&t-hidAt>3e5){away=true;F.goOffline(db);return}
  if(N.link&&t-beatAt>2500){try{put(enter(),true);tell(4);last=''}catch(e){console.warn('beacon',e.message)}}},4000);
// where everyone online is, to the nearest 50 metres: written rarely, read only when the list of players is open
let dirT=0,dir='';N.where=async()=>{const v=(await F.get(ref('pos/all'))).val()||{},o=new Map();for(const u in v){try{const a=JSON.parse(v[u]);if(u!==me()&&N.names.has(u)&&a.every(Number.isFinite))o.set(u,{x:a[0],z:a[1]})}catch{}}return o};
function tell(dt){if((dirT-=dt)>0)return;dirT=10;const p=S.player,v=JSON.stringify([p.x,p.z].map(n=>Math.round(n/50)*50));if(v===dir)return;const o=ref('pos/all/'+me());if(!dir)F.onDisconnect(o).remove();dir=v;F.set(o,v).catch(()=>{})}
function around(p){const want=new Set();for(let i=-1;i<2;i++)for(let j=-1;j<2;j++)want.add(cell(p.x+i*CELL,p.z+j*CELL));for(const[k,u]of subs)if(!want.has(k)){u.forEach(f=>f());subs.delete(k);for(const q of N.players.values())if(q.cell===k)drop(q);for(const[u,L]of CARS)if(L.cell===k)gone(u)}for(const k of want)if(!subs.has(k)){const r=ref('pos/'+k),R=ref('cars/'+k),no=()=>{},h=s=>s.key!==me()&&recvCar(k,s.key,s.val()),f=s=>s.key!==me()&&recv(k,s.key,s.val());subs.set(k,[F.onChildAdded(r,f),F.onChildChanged(r,f),F.onChildRemoved(r,s=>{const q=N.players.get(s.key);if(q&&q.cell===k)q.bye=S.time+2.5}),F.onChildAdded(R,h,no),F.onChildChanged(R,h,no),F.onChildRemoved(R,s=>{const L=CARS.get(s.key);if(L&&L.cell===k)gone(s.key)},no)])}}
function recv(k,uid,t){let a;try{a=JSON.parse(t)}catch{return}if(!Array.isArray(a)||a.length<12||![1,2,3,4,7].every(i=>Number.isFinite(a[i])))return;const[n,x,y,z,yaw,type,color,spd,held,mode,sh,bm,lk0,num0]=a,num=valid(num0)?num0:'',lk=typeof lk0==='string'?lk0:'';let q=N.players.get(uid);if(!q){q={uid,x,y,z,vx:0,vz:0,yaw,shots:sh,boom:bm?bm[3]:0};q.ped=person({female:false,old:false,opt:O.jacket,seed:.1,scale:1,girth:1,keep:true,team:'foe',net:q,x,y,z,yaw});N.players.set(uid,q)}
  q.bye=0;snap(q,x,y,z,yaw,spd,a[15],a[16],a[17]);Object.assign(q,{at:S.time,held:held&262143,mode:mode|0,cell:k});q.rd=typeof a[18]==='string'?a[18]:'';
  {const h=Number.isFinite(a[19])?clamp(a[19],0,100):100,w=q.hp??h;q.hp=h;if(h<w-2&&!type)FX.puff(q.x,q.y+1.25,q.z,[.8,.75,.7],.5);if(a[20]&&!q.horn)fx.horn(clamp(1-Math.hypot(x-S.player.x,z-S.player.z)/160),type);q.horn=a[20]}
  {const n=held>>18&1023||packLook('m0',0,0); // who never chose a look is the first man
   if(q.ped.look!==n)wear(q.ped,n)}
  (n!==q.n||q.bar!==Math.ceil(q.hp/5))&&(q.n=String(n).slice(0,16),label(q));const ty=TYPES[type]?type:null;if(ty!==q.type||q.car&&(q.color!==color||q.look!==lk||q.num!==num)){uncar(q);q.type=ty;q.color=color;q.look=lk;q.num=num;if(ty){const c=q.car=newCar(ty,q.x,q.z,yaw,{y:y+1,ai:'script',keep:true,locked:true,net:q,lk:GR.decode(lk),num,color:/^#[0-9a-f]{3,8}$/i.test(color)?color:'#e8e8e8',update:drive});c.y=y}}
  if(sh>q.shots&&S.time-q.at<3){const s=Math.sin(yaw),c=Math.cos(yaw);FX.muzzle(q.x+s*.7,q.y+1.4,q.z+c*.7);WP.tracerTo({x:q.x+s,y:q.y+1.4,z:q.z+c},{x:q.x+s*40,y:q.y+1.3,z:q.z+c*40});fx.shot('pistol',clamp(1-Math.hypot(q.x-S.player.x,q.z-S.player.z)/90,.04)*.7)}q.shots=sh;if(Array.isArray(bm)&&bm[3]!==q.boom){q.boom=bm[3];if(bm.every(Number.isFinite)){FX.boom(bm[0],bm[1],bm[2]);fx.boom(clamp(1-Math.hypot(bm[0]-S.player.x,bm[2]-S.player.z)/160,.08))}}}
const uncar=q=>{if(q.car){S.cars=S.cars.filter(c=>c!==q.car);q.car=null}};
function drop(q){uncar(q);S.peds=S.peds.filter(p=>p!==q.ped);if(q.tag){q.tag.removeFromParent();q.tag.material.map.dispose();q.tag.material.dispose()}N.players.delete(q.uid)}
const readHp=q=>q.rd?readDmg(q.rd).hp:100;
function drive(c,dt){const q=c.net;move(q,dt);c.x=q.x;c.z=q.z;c.yaw=q.yaw;c.vx=q.vx;c.vz=q.vz;c.spd=q.spd;c.w=0;if((c.rd||'')!==q.rd)wearDmg(c,q.rd);else c.hp=readHp(q);c.spin+=q.spd/TYPES[c.type].wr*dt;if(Math.abs(c.y-q.ty)>4)c.y=q.ty;settle(c,TYPES[c.type],dt);q.y=c.y}
// Movement. Every message says when it was sent and how fast the player went. We show everyone a moment late, between two
// places they really were, so uneven delivery does not show. Only when messages are overdue do we guess ahead, for half a second.
const clock=()=>performance.now()/1e3;
function snap(q,x,y,z,yaw,v,ts,vx,vz){const t=clock(),old=!Number.isFinite(ts),L=q.log??=[],l=L.at(-1);let T0=t;if(!old){const d=t-ts/1e3;if(q.co===undefined||Math.abs(d-q.co)>20){q.co=d;L.length=0}else q.co=Math.min(d,q.co+.004);T0=ts/1e3+q.co;q.jit=Math.max((q.jit||0)*.95,t-T0)}
  const e=L.at(-1);if(e&&T0<=e.t)return;const gap=e?T0-e.t:.2;if(!(Number.isFinite(vx)&&Number.isFinite(vz)))[vx,vz]=e&&gap<3?[(x-e.x)/gap,(z-e.z)/gap]:[0,0];
  if(gap<1)q.gap=lerp(q.gap||gap,gap,.25);if(e&&Math.hypot(x-e.x,z-e.z)>60+80*Math.min(gap,2))L.length=0;L.push({t:T0,x,y,z,yaw,v,vx:clamp(vx,-110,110),vz:clamp(vz,-110,110)});if(L.length>24)L.shift();if(L.length===1)Object.assign(q,{x,y,z,yaw,ty:y,spd:v})}
function move(q,dt){const L=q.log;if(!L||!L.length)return;const want=clamp((q.gap||.2)*1.15+(q.jit||0)+.03,.12,1);q.lag=q.lag===undefined?want:q.lag+clamp(want-q.lag,-dt*.15,dt*.3);const t=clock()-q.lag;while(L.length>2&&L[1].t<=t)L.shift();const a=L[0],b=L[1];
  if(b&&t<b.t){const s=Math.max(a.t,b.t-1),h=b.t-s,u=clamp((t-s)/h),u2=u*u,u3=u2*u,A=2*u3-3*u2+1,B=u3-2*u2+u,C=3*u2-2*u3,D=u3-u2;q.x=A*a.x+B*h*a.vx+C*b.x+D*h*b.vx;q.z=A*a.z+B*h*a.vz+C*b.z+D*h*b.vz;q.ty=lerp(a.y,b.y,u);q.yaw=a.yaw+wrap(b.yaw-a.yaw)*u;q.spd=lerp(a.v,b.v,u);q.vx=lerp(a.vx,b.vx,u);q.vz=lerp(a.vz,b.vz,u);q.err=null}
  else{const n=b||a,over=t-n.t,e=clamp(over,0,.5),k=e-e*e;q.x=damp(q.x,n.x+n.vx*k*1.5,14,dt);q.z=damp(q.z,n.z+n.vz*k*1.5,14,dt);q.ty=n.y;q.yaw+=wrap(n.yaw-q.yaw)*Math.min(1,dt*10);const m=over>.5?0:1-over*2;q.spd=n.v*m;q.vx=n.vx*m;q.vz=n.vz*m}}
function label(q){if(!q.tag){const c=cv(256,64),t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;q.tag=new T.Sprite(new T.SpriteMaterial({map:t,transparent:true,depthWrite:false}));q.tag.canvas=c;scene.add(q.tag)}const x=q.tag.canvas.getContext('2d');x.clearRect(0,0,256,64);const G=S.gang&&S.gang(q.uid),F='"Noto Sans Armenian","Noto Sans",system-ui,sans-serif';x.textAlign='center';x.textBaseline='middle';x.font=`600 17px ${F}`;let w=G?x.measureText(G.n).width+24:0;x.font=`700 ${G?28:32}px ${F}`;w=Math.min(250,Math.max(w,x.measureText(q.n).width+26));x.fillStyle=G?G.c:'rgba(42,26,29,.8)';x.beginPath();x.roundRect(128-w/2,8,w,48,14);x.fill();x.fillStyle='#fff4e8';x.fillText(q.n,128,G?25:33,236);if(G){x.font=`600 17px ${F}`;x.fillText(G.n,128,46,236)}
  // health, once someone is hurt
  q.bar=Math.ceil((q.hp??100)/5);if(q.hp<100){const W=Math.max(130,w);x.fillStyle='rgba(20,10,12,.85)';x.fillRect(128-W/2,50,W,13);x.fillStyle=q.hp>55?'#58c46a':q.hp>25?'#f0a42c':'#ff3b4e';x.fillRect(130-W/2,52,(W-4)*q.hp/100,9)}q.tag.material.map.needsUpdate=true}
export const relabel=()=>{for(const q of N.players.values())label(q)};
let wait=1;
export function update(dt){beatAt=performance.now();if(N.state==='none')return;if(N.state==='off'){if((wait-=dt)<0)start();return}if(!N.on)return;if(N.link&&!N.paused){leave(dt);send(dt);tell(dt)}parked();if((saveT-=dt)<0){saveT=8;upload()}for(const f of ticks)f(dt);S.netBlips=[];if(N.attack&&S.time-N.attack.t>45)N.attack=null;
  for(const q of N.players.values()){if(S.time-q.at>12||q.bye&&S.time>q.bye){drop(q);continue}const p=q.ped;if(q.owe&&(q.oweT=(q.oweT||0)-dt)<0){q.oweT=.25;flush(q)}q.hot=S.time-(q.hostile??-999)<25;p.angry=q.hot;
    if(q.car){if(!S.cars.includes(q.car))S.cars.push(q.car);p.hide=true}else{move(q,dt);q.y=ground(q.x,q.z,q.ty+.6);if(Math.abs(q.y-q.ty)>3)q.y=q.ty;p.hide=false;const v=q.spd;p.amp=damp(p.amp,v>4?1.25:v>.3?.66:0,10,dt);p.phase+=dt*(v>4?11.5:v*2.5);if(q.mode===9){if(!p.down){p.low=1;p.tumble=0;p.vx=q.vx;p.vz=q.vz;p.vy=1.2;fx.hit(clamp(.4-Math.hypot(q.x-S.player.x,q.z-S.player.z)/200))}p.down=.5;if(p.rag)stepRag(p,dt)}else{if(p.rag){getUp(p);p.rise=1.15}if(p.down)p.tumble=0;p.down=0;if(p.rise>0)p.rise-=dt}}
    if(p.rag&&(q.car||Math.hypot(p.x-q.x,p.z-q.z)>5)){getUp(p);p.down=0;p.rise=0}if(q.car){p.down=0;p.tumble=0}
    p.held=q.car?0:q.held;p.mode=q.mode===9?0:q.mode;if(!p.rag){p.x=q.x;p.y=q.y;p.z=q.z;p.yaw=q.yaw}if(!S.peds.includes(p))S.peds.push(p);const d=Math.hypot(q.x-S.player.x,q.z-S.player.z),k=clamp(d/22,1,3.2);q.tag.visible=d<110;q.tag.position.set(q.x,q.y+(q.car?1.95:2.15)+k*.12,q.z);q.tag.scale.set(1.5*k,.375*k,1);if(!(S.mate&&S.mate(q.uid)))S.netBlips.push({x:q.x,z:q.z,c:q.hot?'#ff2d4d':'#6b3fa0',t:(q.n||'?')[0].toUpperCase()})}}
// the ten players with the most businesses
export function board(){const m=new Map();for(const q of BZ.owned()){const g=BZ.get(q);if(g.o!==0&&g.o!==5)continue;const k=g.o===0?me():g.u,v=m.get(k)||{n:g.o===0?S.name:g.n,c:0,me:g.o===0};v.c++;m.set(k,v)}return[...m.values()].sort((a,b)=>b.c-a.c).slice(0,10)}
