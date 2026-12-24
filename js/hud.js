// HUD, minimap, full map and dialogue portraits.
import {tr,street,onLang} from './lang.js';
import {W,clamp,nearestRoad,TAU,undeltas} from './core.js';
import {S} from './sim.js';
import {PLACES} from './landmarks.js';
import {env} from './env.js';
onLang(()=>last=null);
import {level} from './fuel.js';
export const $=i=>document.getElementById(i);
const COL={park:'#1f4a45',water:'#1d5f86',bld:'#2c3c49',tall:'#3a4d5c',road:'#9fb4c2',major:'#f4fbff'},FONT='"Noto Sans Armenian",system-ui,sans-serif';
export const map={blips:[],route:null,way:null};const bs=.5,HW=1150,own=new Map();let base,spare,at=null,job=null;map.tiles=new Map();
const poly=(x,rs)=>{x.beginPath();for(const r of rs){r.forEach((q,i)=>i?x.lineTo(q[0],q[1]):x.moveTo(q[0],q[1]));x.closePath()}x.fill('evenodd')};
function*draw0(cx,cz){const c=spare||document.createElement('canvas');spare=null;c.width=c.height=HW*2*bs;const x=c.getContext('2d'),x0=cx-HW,z0=cz-HW;x.setTransform(bs,0,0,bs,-x0*bs,-z0*bs);
  const box=r=>{const p=r[0],q=r[r.length>>1];return Math.max(Math.min(Math.abs(p[0]-cx),Math.abs(q[0]-cx)),Math.min(Math.abs(p[1]-cz),Math.abs(q[1]-cz)))<HW+260},line=p=>p.forEach((q,i)=>i?x.lineTo(q[0],q[1]):x.moveTo(q[0],q[1]));
  const T=[...map.tiles.values()];for(const l of W.farLand)if(l.x1>x0&&l.x0<x0+2*HW&&l.z1>z0&&l.z0<z0+2*HW){x.fillStyle=l.t===4?COL.water:COL.park;poly(x,l.rings)}yield;
  for(const L of[W.land,...T.map(t=>t.land)])for(const l of L)if(l.t<2||l.t===4){x.fillStyle=l.t===4?COL.water:COL.park;poly(x,l.rings)}yield;
  let n=0;for(const B of[W.buildings,...T.map(t=>t.buildings)])for(const b of B){if(++n%2500===0)yield;if(!box(b.rings[0]))continue;x.fillStyle=own.get(b)||(b.sp?'#8f3b46':b.fl>4?COL.tall:COL.bld);poly(x,b.rings)}yield;
  const E=W.edges.filter(e=>box(e.p));yield;x.lineCap=x.lineJoin='round';for(let c=5;c>=0;c--){x.strokeStyle=c<2?COL.major:COL.road;for(const e of E)if(e.c===c){x.lineWidth=Math.max(e.w,c<5?9:4);x.beginPath();line(e.p);x.stroke()}}
  spare=base;base=c;at=[cx,cz]}
export function paintMap(){W.farLand??=W.far.land.map(([t,...r])=>{const rings=r.map(undeltas);let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;for(const[a,b]of rings[0]){x0=Math.min(x0,a);x1=Math.max(x1,a);z0=Math.min(z0,b);z1=Math.max(z1,b)}return{t,rings,x0,x1,z0,z1}});for(const _ of draw0(S.player.x,S.player.z));job=null}
const tend=p=>{if(!job&&(map.dirty||Math.hypot(p.x-at[0],p.z-at[1])>330)){map.dirty=false;job=draw0(p.x,p.z)}if(Math.hypot(p.x-at[0],p.z-at[1])>HW-400){for(const _ of job||draw0(p.x,p.z));job=null}else if(job&&job.next().done)job=null};
export function paintB(b,c){own.set(b,c);if(!at)return;const x=base.getContext('2d');x.fillStyle=c;poly(x,b.rings)}
export const unpaintB=b=>own.delete(b);
const drawBase=x=>x.drawImage(base,at[0]-HW,at[1]-HW,2*HW,2*HW);
const arrow=(x,s)=>{x.fillStyle='#fff8ee';x.strokeStyle='#17131a';x.lineWidth=3*s;x.beginPath();x.moveTo(0,-13*s);x.lineTo(10*s,11*s);x.lineTo(0,5*s);x.lineTo(-10*s,11*s);x.closePath();x.stroke();x.fill()};
function overlay(x,k,rot,s){if(map.route){x.strokeStyle='#3fd4ff';x.lineWidth=6*s/k;x.lineCap=x.lineJoin='round';x.beginPath();map.route.forEach((p,i)=>i?x.lineTo(p[0],p[1]):x.moveTo(p[0],p[1]));x.stroke()}
  const dot=(px,pz,c,r,t)=>{x.save();x.translate(px,pz);x.rotate(-rot);x.scale(s/k,s/k);x.fillStyle=c;x.strokeStyle='#fff8ee';x.lineWidth=2;x.beginPath();if(t)x.arc(0,0,r,0,TAU);else{x.moveTo(0,-r);x.lineTo(r,0);x.lineTo(0,r);x.lineTo(-r,0);x.closePath()}x.fill();x.stroke();if(t){x.fillStyle='#fff8ee';x.font='700 13px '+FONT;x.textAlign='center';x.textBaseline='middle';x.fillText(t,0,1)}x.restore()};
  for(const c of S.cars)if(c.ai==='police')dot(c.x,c.z,S.heat>0&&Math.floor(S.time*4)%2?'#d6263c':'#2456c8',7);else if(c.blip)dot(c.x,c.z,c.blip,8);return dot}
const mc=$('mini'),mx=mc.getContext('2d');let zoom=.8;
// you stand below the middle, so most of the map shows what is ahead
const MW=mc.width,MC=MW/2,CY=MW*.62,FR=MC-12;
const inside=(u,v)=>u*u+(CY+v-MC)**2<=(FR-16)**2;
const edge=(u,v)=>{if(inside(u,v))return[u,v,0];let a=0,b=1;for(let i=0;i<9;i++){const m=(a+b)/2;inside(u*m,v*m)?a=m:b=m}return[u*a,v*a,1]};
export function drawMini(p,camYaw){tend(p);const v=S.car?Math.abs(S.car.spd):0;zoom+=(MW/(230+v*7)-zoom)*.06;const rot=camYaw+Math.PI,x=mx,s=MW/200,co=Math.cos(rot),si=Math.sin(rot);x.setTransform(1,0,0,1,0,0);x.clearRect(0,0,MW,MW);x.save();x.beginPath();x.arc(MC,MC,FR,0,TAU);x.clip();x.fillStyle='#070e15b8';x.fillRect(0,0,MW,MW);x.translate(MC,CY);x.scale(zoom,zoom);x.rotate(rot);x.translate(-p.x,-p.z);drawBase(x);
  const dot=overlay(x,zoom,rot,s);for(const b of map.blips){const dx=(b.x-p.x)*zoom,dz=(b.z-p.z)*zoom;if(Math.abs(dx)+Math.abs(dz)>MW*1.6&&!b.pin)continue;const[u,w,o]=edge(dx*co-dz*si,dx*si+dz*co);if(o&&!b.pin)continue;dot(p.x+(u*co+w*si)/zoom,p.z+(w*co-u*si)/zoom,b.c,b.t?11:9,b.t)}x.restore();
  x.save();x.translate(MC,CY);x.rotate(rot-p.yaw+Math.PI);arrow(x,s);x.restore();
  const g=x.createRadialGradient(MC,MC,FR*.72,MC,MC,FR);g.addColorStop(0,'#070e1500');g.addColorStop(1,'#070e15d9');x.fillStyle=g;x.beginPath();x.arc(MC,MC,FR,0,TAU);x.fill();
  const hot=S.heat>0,A=hot?Math.floor(S.time*3)%2?'#ff2f45':'#4b8dff':'#3fd4ff';x.lineWidth=2.5;x.strokeStyle='#f4fbff66';x.beginPath();x.arc(MC,MC,FR,0,TAU);x.stroke();
  // the bright part of the ring turns with the city: its middle is north
  const n=Math.atan2(-co,si),R=FR+3;x.lineWidth=6;x.strokeStyle=A;x.beginPath();x.arc(MC,MC,R,hot?0:n+.16,hot?TAU:n+.75);x.stroke();if(!hot){x.beginPath();x.arc(MC,MC,R,n-.75,n-.16);x.stroke()}
  x.fillStyle='#f4fbff';x.font='700 24px '+FONT;x.textAlign='center';x.textBaseline='middle';x.shadowColor='#04090e';x.shadowBlur=6;x.fillText('N',MC+Math.cos(n)*(FR-4),MC+Math.sin(n)*(FR-4)+1.5);x.shadowBlur=0}
// ---- messages
const timers={};const flash=(id,t)=>{$(id).classList.add('on');clearTimeout(timers[id]);timers[id]=setTimeout(()=>$(id).classList.remove('on'),t*1000)};
export function toast(a,b='',t=2.6,raw){$('toa').textContent=raw?a:tr(a);$('tob').textContent=raw?b:tr(b);flash('toast',t)}
export function banner(a,b,good){$('baa').textContent=tr(a);$('bab').textContent=tr(b);$('banner').classList.toggle('bad',!good);flash('banner',4.2)}
export function objective(t,sub='',bar=null,time=null){const o=$('obj');o.hidden=!t;if(!t)return;const set=(i,v)=>{if($(i).textContent!==v)$(i).textContent=v};set('ot',tr(t));set('os',tr(sub));$('ob').hidden=bar===null;if(bar!==null)$('obf').style.width=clamp(bar)*100+'%';const s=Math.max(0,Math.ceil(time||0));set('oc',time===null?'':`${s/60|0}:${String(s%60).padStart(2,'0')}`)}
const FACE={shushan:['Tatik Shushan','#e6b899','#d9d4cf','#8f1f33',1],lilit:['Lilit','#dcaa88','#3a221c','#2f6f73',2],vardan:['Vardan','#c9926d','#1d1614','#d98a2c',3],aram:['Aram','#c9926d','#241a16','#1f2d45',3],you:['You','#dcaa88','#17110f','#4a3226',3],sero:['Uncle Sero','#d3a184','#c9c4bd','#5b4636',4],karo:['Karo','#c08a66','#17120f','#35506b',3],anahit:['Tatik Anahit','#dfae8f','#cfc8c1','#2f5d52',1],nare:['Nare','#e2b492','#5a2f1f','#8a4a2a',2],gor:['Gor','#efc7aa','#6b4028','#4d5b45',4],rafo:['Rafo','#c98f68','#2a1a14','#b06a1f',3],zara:['Zara','#e0ae90','#141318','#3d4f9e',2],hamo:['Hamo','#c48a66','#55504c','#4c5a5e',4],maro:['Maro','#e3b595','#6b2f1c','#1f7a63',2],lord:['The Landlord','#dcb69c','#dcd8d2','#15161a',4]};
export const face=k=>draw(FACE[k]);const draw=([,s,h,c,t])=>`<svg viewBox="0 0 96 96" aria-hidden="true"><rect width="96" height="96" fill="#e9a99a"/><path d="M0 70L26 48 40 58 58 38 96 66V96H0z" fill="#d38878"/><path d="M10 100c2-24 18-30 38-30s36 6 38 30z" fill="${c}"/><path d="M39 58h18v14c-4 7-14 7-18 0z" fill="${s}"/>${t===2?`<path d="M22 40c0-30 52-30 52 0 2 22 0 34-4 40H60V44H36v36H26c-4-6-6-20-4-40z" fill="${h}"/>`:''}<path d="M30 38c0-26 36-26 36 0 0 18-7 28-18 28S30 56 30 38z" fill="${s}"/>${t===1?`<path d="M26 44C22 8 74 8 70 44c-2-14-10-20-22-20S28 30 26 44z" fill="#8f1f33"/><path d="M29 42c0-12 8-17 19-17s19 5 19 17c-4-9-10-12-19-12s-15 3-19 12z" fill="${h}"/><g fill="none" stroke="#4a3a34" stroke-width="1.8"><circle cx="40" cy="42" r="6.5"/><circle cx="56" cy="42" r="6.5"/></g>`:`<path d="M28 40C24 8 72 8 68 40c-2-8-6-13-12-14-10 3-18 2-22 0-3 3-5 8-6 14z" fill="${h}"/>`}${t===3?`<path d="M31 46c2 24 32 24 34 0-3 6-8 7-10 6-4-2-10-2-14 0-3 1-8 0-10-6z" fill="${h}"/>`:''}${t===4?'<path d="M26 30c2-20 42-20 44 0l10 4H26z" fill="#4d5b45"/>':''}<path d="M36 35.5q4-3 8 0M52 35.5q4-3 8 0" stroke="${t===1?'#b5aca4':h}" stroke-width="2.4" fill="none" stroke-linecap="round"/><circle cx="40" cy="42" r="2.4" fill="#20140f"/><circle cx="56" cy="42" r="2.4" fill="#20140f"/><path d="M48 42l-2.5 8h4M42 56q6 4.5 12 0" fill="none" stroke="#7a3f30" stroke-width="2" stroke-linecap="round"/></svg>`;
export function say(k,t,d=6){$('sayf').innerHTML=face(k);$('sayn').textContent=k==='you'?S.name:tr(FACE[k][0]);$('sayt').textContent=tr(t).replaceAll('{n}',S.name||tr('Brother'));flash('say',d)}
$('heat').innerHTML='<svg viewBox="0 0 46 14" preserveAspectRatio="none" aria-hidden="true"><path d="M7 1h38l-6 12H1z"/></svg>'.repeat(5);
// a gauge is a line whose bright part is a dash as long as its value, 0 to 1
const arc=(id,v)=>{const e=$(id),d=(clamp(v)*100).toFixed(1);if(e.v!==d){e.v=d;e.style.strokeDasharray=d+' 200';e.style.opacity=+d?1:0}};
let last='',stT=0,shown=null;
export function hud(dt){const p=S.player,c=S.car;$('spd').hidden=!c;if(c){$('kmh').textContent=Math.round(Math.abs(c.spd)*3.6);{const g=c.spd<-.6?'R':Math.abs(c.spd)<.4?'N':c.gear||1,r=clamp(.08+(c.rpm||0)*.9);if($('gear').textContent!==String(g))$('gear').textContent=g;arc('rev',r);$('spd').classList.toggle('red',r>.84)}arc('nit',S.nitro??1);arc('hp',c.hp/100);{const f=level(c);arc('ful',f);$('spd').classList.toggle('dry',f<.15)}const sp=$('spd').classList;sp.toggle('weak',c.hp<35);sp.toggle('boost',!!S.boosting)}
  shown??=S.money;shown+=(S.money-shown)*Math.min(1,dt*7);if(Math.abs(S.money-shown)<1)shown=S.money;$('cash').textContent=Math.round(shown).toLocaleString('en-US')+'\u00a0֏';const h=env.hour;$('clock').textContent=`${String(h|0).padStart(2,'0')}:${String(h%1*60|0).padStart(2,'0')}`;
  const n=Math.ceil(S.heat),H=$('heat');[...H.children].forEach((e,i)=>e.classList.toggle('on',i<n));H.hidden=!n;$('hud').classList.toggle('hot',n>0);H.setAttribute('aria-label',`Patrol heat ${n} of 5`);H.classList.toggle('blink',n>0&&!S.seen);$('bust').hidden=!(S.bust>.15);$('bustf').style.width=clamp(S.bust/2.6)*100+'%';
  stT-=dt;if(stT<0){stT=.5;const N=nearestRoad(p.x,p.z,4,30,false),nm=N&&N.d<40&&N.e.nm>=0?W.names[N.e.nm]:null;if(nm&&nm[0]!==last){last=nm[0];$('st1').textContent=street(nm);$('st2').textContent=street(nm)===nm[0]?'':nm[0]}}}
