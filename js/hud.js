// HUD, minimap, full map and dialogue portraits.
import {tr,street,onLang} from './lang.js';
import {W,clamp,nearestRoad,TAU} from './core.js';
import {S} from './sim.js';
import {PLACES} from './landmarks.js';
import {env} from './env.js';
onLang(()=>last=null);
export const $=i=>document.getElementById(i);
const COL={land:'#e9d2c0',park:'#a9b57c',water:'#5f9fa6',bld:'#cf9f8c',tall:'#b9857a',road:'#fff6ea',major:'#ffdfa6'},FONT='"Noto Sans Armenian",system-ui,sans-serif';
export const map={blips:[],route:null,way:null};let base;const bs=.5;
export function paintMap(){base=document.createElement('canvas');base.width=(W.x1-W.x0)*bs;base.height=(W.z1-W.z0)*bs;const x=base.getContext('2d');x.fillStyle=COL.land;x.fillRect(0,0,base.width,base.height);x.setTransform(bs,0,0,bs,-W.x0*bs,-W.z0*bs);
  const line=p=>p.forEach((q,i)=>i?x.lineTo(q[0],q[1]):x.moveTo(q[0],q[1])),poly=(rs,c)=>{x.fillStyle=c;x.beginPath();for(const r of rs){line(r);x.closePath()}x.fill('evenodd')};
  for(const l of W.land)if(l.t<2||l.t===4)poly(l.rings,l.t===4?COL.water:COL.park);for(const b of W.buildings)poly(b.rings,b.sp?'#8f3b46':b.fl>4?COL.tall:COL.bld);
  x.lineCap=x.lineJoin='round';for(let c=5;c>=0;c--){x.strokeStyle=c<2?COL.major:COL.road;for(const e of W.edges)if(e.c===c){x.lineWidth=Math.max(e.w,c<5?9:4);x.beginPath();line(e.p);x.stroke()}}}
export function paintB(b,c){const x=base.getContext('2d');x.fillStyle=c;x.beginPath();for(const r of b.rings){r.forEach((q,i)=>i?x.lineTo(q[0],q[1]):x.moveTo(q[0],q[1]));x.closePath()}x.fill('evenodd')}
const drawBase=x=>x.drawImage(base,W.x0,W.z0,W.x1-W.x0,W.z1-W.z0);
const arrow=(x,s)=>{x.fillStyle='#1d1a1d';x.strokeStyle='#fff8ee';x.lineWidth=3*s;x.beginPath();x.moveTo(0,-13*s);x.lineTo(10*s,11*s);x.lineTo(0,5*s);x.lineTo(-10*s,11*s);x.closePath();x.stroke();x.fill()};
function overlay(x,k,rot,s){if(map.route){x.strokeStyle='#b3122f';x.lineWidth=5.5*s/k;x.lineCap=x.lineJoin='round';x.beginPath();map.route.forEach((p,i)=>i?x.lineTo(p[0],p[1]):x.moveTo(p[0],p[1]));x.stroke()}
  const dot=(px,pz,c,r,t)=>{x.save();x.translate(px,pz);x.rotate(-rot);x.scale(s/k,s/k);x.fillStyle=c;x.strokeStyle='#fff8ee';x.lineWidth=2;x.beginPath();if(t)x.arc(0,0,r,0,TAU);else{x.moveTo(0,-r);x.lineTo(r,0);x.lineTo(0,r);x.lineTo(-r,0);x.closePath()}x.fill();x.stroke();if(t){x.fillStyle='#fff8ee';x.font='700 13px '+FONT;x.textAlign='center';x.textBaseline='middle';x.fillText(t,0,1)}x.restore()};
  for(const c of S.cars)if(c.ai==='police')dot(c.x,c.z,S.heat>0&&Math.floor(S.time*4)%2?'#d6263c':'#2456c8',7);else if(c.blip)dot(c.x,c.z,c.blip,8);return dot}
const mc=$('mini'),mx=mc.getContext('2d');let zoom=.8;
export function drawMini(p,camYaw){const n=mc.width,h=n/2,v=S.car?Math.abs(S.car.spd):0;zoom+=(n/(230+v*7)-zoom)*.06;const rot=camYaw+Math.PI,x=mx,s=n/200;x.setTransform(1,0,0,1,0,0);x.clearRect(0,0,n,n);x.save();x.beginPath();x.arc(h,h,h*.88,0,TAU);x.clip();x.fillStyle=COL.land;x.fillRect(0,0,n,n);x.translate(h,h);x.scale(zoom,zoom);x.rotate(rot);x.translate(-p.x,-p.z);drawBase(x);
  if(env.night>.02){x.globalCompositeOperation='multiply';x.fillStyle=`rgba(98,84,140,${env.night*.6})`;x.fillRect(p.x-700,p.z-700,1400,1400);x.globalCompositeOperation='source-over'}
  const dot=overlay(x,zoom,rot,s),lim=h*.76/zoom;for(const b of map.blips){let dx=b.x-p.x,dz=b.z-p.z;const d=Math.hypot(dx,dz);if(d>lim){if(!b.pin)continue;dx*=lim/d;dz*=lim/d}dot(p.x+dx,p.z+dz,b.c,b.t?11:9,b.t)}x.restore();
  x.save();x.translate(h,h);x.rotate(rot-p.yaw+Math.PI);arrow(x,s);x.restore();
  x.save();x.translate(h,h);x.strokeStyle='#2a1a1d';x.lineWidth=h*.13;x.beginPath();x.arc(0,0,h*.925,0,TAU);x.stroke();x.rotate(rot);x.strokeStyle=S.heat>0?'#ff6b7e':'#e9a99a';x.lineWidth=2*s;for(let i=0;i<24;i++){x.save();x.rotate(i/24*TAU);x.beginPath();x.moveTo(0,-h*.875);x.quadraticCurveTo(h*.075,-h*.9,h*.02,-h*.975);x.stroke();x.restore()}
  x.translate(0,-h*.915);x.rotate(-rot);x.fillStyle='#b3122f';x.beginPath();x.arc(0,0,h*.085,0,TAU);x.fill();x.fillStyle='#fff8ee';x.font=`700 ${h*.13}px ${FONT}`;x.textAlign='center';x.textBaseline='middle';x.fillText('N',0,1);x.restore()}
// ---- messages
const timers={};const flash=(id,t)=>{$(id).classList.add('on');clearTimeout(timers[id]);timers[id]=setTimeout(()=>$(id).classList.remove('on'),t*1000)};
export function toast(a,b='',t=2.6,raw){$('toa').textContent=raw?a:tr(a);$('tob').textContent=raw?b:tr(b);flash('toast',t)}
export function banner(a,b,good){$('baa').textContent=tr(a);$('bab').textContent=tr(b);$('banner').classList.toggle('bad',!good);flash('banner',4.2)}
export function objective(t,sub='',bar=null,time=null){const o=$('obj');o.hidden=!t;if(!t)return;const set=(i,v)=>{if($(i).textContent!==v)$(i).textContent=v};set('ot',tr(t));set('os',tr(sub));$('ob').hidden=bar===null;if(bar!==null)$('obf').style.width=clamp(bar)*100+'%';const s=Math.max(0,Math.ceil(time||0));set('oc',time===null?'':`${s/60|0}:${String(s%60).padStart(2,'0')}`)}
const FACE={shushan:['Tatik Shushan','#e6b899','#d9d4cf','#8f1f33',1],lilit:['Lilit','#dcaa88','#3a221c','#2f6f73',2],vardan:['Vardan','#c9926d','#1d1614','#d98a2c',3],aram:['Aram','#c9926d','#241a16','#1f2d45',3],you:['You','#dcaa88','#17110f','#4a3226',3],gor:['Gor','#efc7aa','#6b4028','#4d5b45',4]};
export const face=k=>draw(FACE[k]);const draw=([,s,h,c,t])=>`<svg viewBox="0 0 96 96" aria-hidden="true"><rect width="96" height="96" fill="#e9a99a"/><path d="M0 70L26 48 40 58 58 38 96 66V96H0z" fill="#d38878"/><path d="M10 100c2-24 18-30 38-30s36 6 38 30z" fill="${c}"/><path d="M39 58h18v14c-4 7-14 7-18 0z" fill="${s}"/>${t===2?`<path d="M22 40c0-30 52-30 52 0 2 22 0 34-4 40H60V44H36v36H26c-4-6-6-20-4-40z" fill="${h}"/>`:''}<path d="M30 38c0-26 36-26 36 0 0 18-7 28-18 28S30 56 30 38z" fill="${s}"/>${t===1?`<path d="M26 44C22 8 74 8 70 44c-2-14-10-20-22-20S28 30 26 44z" fill="#8f1f33"/><path d="M29 42c0-12 8-17 19-17s19 5 19 17c-4-9-10-12-19-12s-15 3-19 12z" fill="${h}"/><g fill="none" stroke="#4a3a34" stroke-width="1.8"><circle cx="40" cy="42" r="6.5"/><circle cx="56" cy="42" r="6.5"/></g>`:`<path d="M28 40C24 8 72 8 68 40c-2-8-6-13-12-14-10 3-18 2-22 0-3 3-5 8-6 14z" fill="${h}"/>`}${t===3?`<path d="M31 46c2 24 32 24 34 0-3 6-8 7-10 6-4-2-10-2-14 0-3 1-8 0-10-6z" fill="${h}"/>`:''}${t===4?'<path d="M26 30c2-20 42-20 44 0l10 4H26z" fill="#4d5b45"/>':''}<path d="M36 35.5q4-3 8 0M52 35.5q4-3 8 0" stroke="${t===1?'#b5aca4':h}" stroke-width="2.4" fill="none" stroke-linecap="round"/><circle cx="40" cy="42" r="2.4" fill="#20140f"/><circle cx="56" cy="42" r="2.4" fill="#20140f"/><path d="M48 42l-2.5 8h4M42 56q6 4.5 12 0" fill="none" stroke="#7a3f30" stroke-width="2" stroke-linecap="round"/></svg>`;
export function say(k,t,d=6){$('sayf').innerHTML=face(k);$('sayn').textContent=k==='you'?S.name:tr(FACE[k][0]);$('sayt').textContent=tr(t).replaceAll('{n}',S.name||tr('Brother'));flash('say',d)}
$('heat').innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 6l1-4 3 2.4L15 2l1 4c4 1.6 6 4.6 6 8a10 9 0 0 1-20 0c0-3.4 2-6.4 6-8z"/></svg>'.repeat(5);
let last='',stT=0,shown=null;
export function hud(dt){const p=S.player,c=S.car;$('spd').hidden=!c;if(c){$('kmh').textContent=Math.round(Math.abs(c.spd)*3.6);$('nit').style.width=(S.nitro??1)*100+'%';$('hp').style.width=c.hp+'%';$('hp').classList.toggle('low',c.hp<35)}
  shown??=S.money;shown+=(S.money-shown)*Math.min(1,dt*7);if(Math.abs(S.money-shown)<1)shown=S.money;$('cash').textContent=Math.round(shown).toLocaleString('en-US')+'\u00a0֏';const h=env.hour;$('clock').textContent=`${String(h|0).padStart(2,'0')}:${String(h%1*60|0).padStart(2,'0')}`;
  const n=Math.ceil(S.heat),H=$('heat');[...H.children].forEach((e,i)=>e.classList.toggle('on',i<n));H.hidden=!n;H.setAttribute('aria-label',`Patrol heat ${n} of 5`);H.classList.toggle('blink',n>0&&!S.seen);$('bust').hidden=!(S.bust>.15);$('bustf').style.width=clamp(S.bust/2.6)*100+'%';
  stT-=dt;if(stT<0){stT=.5;const N=nearestRoad(p.x,p.z,4,30,false),nm=N&&N.d<40&&N.e.nm>=0?W.names[N.e.nm]:null;if(nm&&nm[0]!==last){last=nm[0];$('st1').textContent=street(nm);$('st2').textContent=street(nm)===nm[0]?'':nm[0]}}}
