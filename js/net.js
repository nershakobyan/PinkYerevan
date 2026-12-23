// Online world on a Firebase Realtime Database: shared businesses, players near you, hits between players.
// Every player simulates their own traffic, police and guards. Only ownership, damage, positions and hits are shared.
import {valid} from './plateart.js';
import * as GR from './garage.js';
import {releaseAll,settle as settlePlates} from './plates.js';
import * as T from 'three';
import {CONFIG} from './online.js';
import {S,newCar,settle,addHeat} from './sim.js';
import {TYPES} from './cars.js';
import {person,O,wear,LOOKS} from './people.js';
import {clamp,damp,wrap,ground} from './core.js';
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
async function sync(){const r=await fetchSave(me());if(r&&(save.uid!==me()||save.sv!==r.t&&save.pt!==r.t)){N.paused=true;await take(me(),r);return false}
  F.onValue(ref('save/'+me()),s=>{const r=s.val();if(!r||N.paused||r.t===save.sv||r.t===pending)return;N.paused=true;toast('Your game is open on another device','Reload this page to play here',9)});return true}
async function start(){N.state='wait';try{await prepare();N.uid=(au.currentUser||(await AU.signInAnonymously(au)).user).uid;let ok=true;try{ok=await sync()}catch(e){console.warn('save',e.message)}if(!ok)return;const d=F;F.onValue(ref('.info/serverTimeOffset'),s=>off=s.val()||0);
    F.onValue(ref('.info/connected'),s=>{const c=s.val()===true;if(c){F.onDisconnect(ref('on/'+me())).remove();F.set(ref('on/'+me()),S.name||'Player');cellNow=null}else if(N.on)toast('Connection lost','Trying again');N.link=c});
    F.onValue(ref('on'),s=>{N.names=new Map(Object.entries(s.val()||{}))});F.onChildAdded(ref('hits/'+me()),s=>{const h=s.val();F.remove(s.ref);gotHit(h)});
    F.onValue(ref('biz'),s=>{const v=s.val()||{};if(!N.on){BZ.useNet({write,pull:local(v)});N.on=true;N.state='on';for(const h of hooks)h({F,ref:p=>p?ref(p):F.ref(db),now,me});toast('You are online','Other players share this city with you',4)}else merge(v)});
    setTimeout(()=>{if(!N.on)toast('Could not connect','You play alone for now',4)},12000)
  }catch(e){console.warn('online',e.message);N.state='off';if(++tries>3)N.state='failed';else wait=20;if(tries===1)toast('Could not connect','You play alone for now',4)}}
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
function send(dt){sendT-=dt;idle+=dt;if(sendT>0)return;const p=S.player,c=S.car,k=cell(p.x,p.z);if(k!==cellNow){if(cellNow){const o=ref(`pos/${cellNow}/${me()}`);F.onDisconnect(o).cancel();F.remove(o)}cellNow=k;last='';const o=ref(`pos/${k}/${me()}`);F.onDisconnect(o).remove();around(p)}
  const near=[...N.players.values()].some(q=>Math.hypot(q.x-p.x,q.z-p.z)<350);sendT=N.fast?.1:near?.2:1.2;const m=JSON.stringify([cap(),r1(p.x),r1(p.y),r1(p.z),Math.round(p.yaw*100)/100,c?c.type:0,c?String(c.color).slice(0,9):0,c?r1(c.spd):r1(p.v||0),(p.held||0)|(save.look&1023)<<18,p.down>0?9:p.mode>13?0:p.mode||0,shots,boom||0,c?GR.code(c):0,c&&c.num||0]);if(m===last&&idle<4)return;last=m;idle=0;beat=(beat+1)%100;F.set(ref(`pos/${k}/${me()}`),m.slice(0,-1)+','+beat+']').catch(()=>{})}
function around(p){const want=new Set();for(let i=-1;i<2;i++)for(let j=-1;j<2;j++)want.add(cell(p.x+i*CELL,p.z+j*CELL));for(const[k,u]of subs)if(!want.has(k)){u.forEach(f=>f());subs.delete(k);for(const q of N.players.values())if(q.cell===k)drop(q)}for(const k of want)if(!subs.has(k)){const r=ref('pos/'+k),f=s=>s.key!==me()&&recv(k,s.key,s.val());subs.set(k,[F.onChildAdded(r,f),F.onChildChanged(r,f),F.onChildRemoved(r,s=>{const q=N.players.get(s.key);if(q&&q.cell===k)drop(q)})])}}
function recv(k,uid,t){let a;try{a=JSON.parse(t)}catch{return}if(!Array.isArray(a)||a.length<12||![1,2,3,4,7].every(i=>Number.isFinite(a[i])))return;const[n,x,y,z,yaw,type,color,spd,held,mode,sh,bm,lk0,num0]=a,num=valid(num0)?num0:'',lk=typeof lk0==='string'?lk0:'';let q=N.players.get(uid);if(!q){q={uid,x,y,z,vx:0,vz:0,yaw,shots:sh,boom:bm?bm[3]:0};q.ped=person({female:false,old:false,opt:O.jacket,seed:uid.charCodeAt(0)%60/100,keep:true,team:'foe',net:q,x,y,z,yaw});N.players.set(uid,q)}
  const dt=clamp((S.time-(q.at??S.time-1)),.05,2),jump=Math.hypot(x-q.tx,z-q.tz)>60;q.vx=jump||q.at==null?0:clamp((x-q.tx)/dt,-70,70);q.vz=jump||q.at==null?0:clamp((z-q.tz)/dt,-70,70);if(jump||q.at==null)Object.assign(q,{x,y,z});Object.assign(q,{at:S.time,tx:x,ty:y,tz:z,tyaw:yaw,spd,held:held&262143,mode:mode|0,cell:k});
  {const l=held>>18&1023,n=l||1+(uid.charCodeAt(1)*7+uid.charCodeAt(2))%LOOKS.length+(uid.charCodeAt(3)%8)*16+(uid.charCodeAt(4)%8)*128;if(q.ped.look!==n)wear(q.ped,n)}
  n!==q.n&&(q.n=String(n).slice(0,16),label(q));const ty=TYPES[type]?type:null;if(ty!==q.type||q.car&&(q.color!==color||q.look!==lk||q.num!==num)){uncar(q);q.type=ty;q.color=color;q.look=lk;q.num=num;if(ty){const c=q.car=newCar(ty,q.x,q.z,yaw,{y:y+1,ai:'script',keep:true,locked:true,net:q,lk:GR.decode(lk),num,color:/^#[0-9a-f]{3,8}$/i.test(color)?color:'#e8e8e8',update:drive});c.y=y}}
  if(sh>q.shots&&S.time-q.at<3){const s=Math.sin(yaw),c=Math.cos(yaw);FX.muzzle(q.x+s*.7,q.y+1.4,q.z+c*.7);WP.tracerTo({x:q.x+s,y:q.y+1.4,z:q.z+c},{x:q.x+s*40,y:q.y+1.3,z:q.z+c*40});fx.shot('pistol',clamp(1-Math.hypot(q.x-S.player.x,q.z-S.player.z)/90,.04)*.7)}q.shots=sh;if(Array.isArray(bm)&&bm[3]!==q.boom){q.boom=bm[3];if(bm.every(Number.isFinite)){FX.boom(bm[0],bm[1],bm[2]);fx.boom(clamp(1-Math.hypot(bm[0]-S.player.x,bm[2]-S.player.z)/160,.08))}}}
const uncar=q=>{if(q.car){S.cars=S.cars.filter(c=>c!==q.car);q.car=null}};
function drop(q){uncar(q);S.peds=S.peds.filter(p=>p!==q.ped);if(q.tag){q.tag.removeFromParent();q.tag.material.map.dispose();q.tag.material.dispose()}N.players.delete(q.uid)}
function drive(c,dt){const q=c.net;move(q,dt);c.x=q.x;c.z=q.z;c.yaw=q.yaw;c.vx=q.vx;c.vz=q.vz;c.spd=q.spd;c.w=0;c.hp=100;c.spin+=q.spd/TYPES[c.type].wr*dt;if(Math.abs(c.y-q.ty)>4)c.y=q.ty;settle(c,TYPES[c.type],dt);q.y=c.y}
function move(q,dt){const lag=S.time-q.at;if(lag<.6){q.tx+=q.vx*dt;q.tz+=q.vz*dt}q.x=damp(q.x,q.tx,9,dt);q.z=damp(q.z,q.tz,9,dt);q.yaw+=wrap(q.tyaw-q.yaw)*Math.min(1,dt*10)}
function label(q){if(!q.tag){const c=cv(256,64),t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;q.tag=new T.Sprite(new T.SpriteMaterial({map:t,transparent:true,depthWrite:false}));q.tag.canvas=c;scene.add(q.tag)}const x=q.tag.canvas.getContext('2d');x.clearRect(0,0,256,64);const G=S.gang&&S.gang(q.uid),F='"Noto Sans Armenian","Noto Sans",system-ui,sans-serif';x.textAlign='center';x.textBaseline='middle';x.font=`600 17px ${F}`;let w=G?x.measureText(G.n).width+24:0;x.font=`700 ${G?28:32}px ${F}`;w=Math.min(250,Math.max(w,x.measureText(q.n).width+26));x.fillStyle=G?G.c:'rgba(42,26,29,.8)';x.beginPath();x.roundRect(128-w/2,8,w,48,14);x.fill();x.fillStyle='#fff4e8';x.fillText(q.n,128,G?25:33,236);if(G){x.font=`600 17px ${F}`;x.fillText(G.n,128,46,236)}q.tag.material.map.needsUpdate=true}
export const relabel=()=>{for(const q of N.players.values())label(q)};
let wait=1;
export function update(dt){if(N.state==='none')return;if(N.state==='off'){if((wait-=dt)<0)start();return}if(!N.on)return;if(N.link&&!N.paused)send(dt);if((saveT-=dt)<0){saveT=8;upload()}for(const f of ticks)f(dt);S.netBlips=[];if(N.attack&&S.time-N.attack.t>45)N.attack=null;
  for(const q of N.players.values()){if(S.time-q.at>12){drop(q);continue}const p=q.ped;if(q.owe&&(q.oweT=(q.oweT||0)-dt)<0){q.oweT=.25;flush(q)}q.hot=S.time-(q.hostile??-999)<25;p.angry=q.hot;
    if(q.car){if(!S.cars.includes(q.car))S.cars.push(q.car);p.hide=true}else{move(q,dt);q.y=ground(q.x,q.z,q.ty+.6);if(Math.abs(q.y-q.ty)>3)q.y=q.ty;p.hide=false;const v=q.spd;p.amp=damp(p.amp,v>4?1.25:v>.3?.66:0,10,dt);p.phase+=dt*(v>4?11.5:v*2.5);p.tumble=damp(p.tumble||0,q.mode===9?-1.5:0,8,dt)}
    p.held=q.car?0:q.held;p.mode=q.mode===9?0:q.mode;p.down=0;p.x=q.x;p.y=q.y;p.z=q.z;p.yaw=q.yaw;if(!S.peds.includes(p))S.peds.push(p);const d=Math.hypot(q.x-S.player.x,q.z-S.player.z),k=clamp(d/22,1,3.2);q.tag.visible=d<110;q.tag.position.set(q.x,q.y+(q.car?1.95:2.15)+k*.12,q.z);q.tag.scale.set(1.5*k,.375*k,1);if(!(S.mate&&S.mate(q.uid)))S.netBlips.push({x:q.x,z:q.z,c:q.hot?'#ff2d4d':'#6b3fa0',t:(q.n||'?')[0].toUpperCase()})}}
// the ten players with the most businesses
export function board(){const m=new Map();for(const q of BZ.owned()){const g=BZ.get(q);if(g.o!==0&&g.o!==5)continue;const k=g.o===0?me():g.u,v=m.get(k)||{n:g.o===0?S.name:g.n,c:0,me:g.o===0};v.c++;m.set(k,v)}return[...m.values()].sort((a,b)=>b.c-a.c).slice(0,10)}
