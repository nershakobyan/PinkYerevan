// Fuel: every car has a tank that empties as you drive, and petrol stations around the city fill it.
// Most stations stand near real ones (Overture Maps), without their names; a few more fill the gaps between them.
import * as T from 'three';
import {mergeGeometries} from './merge.js';
import {terrain,addPost,addWall,clamp} from './core.js';
import {U} from './env.js';
import {S} from './sim.js';
import {J,pay,persist,setWay,dist,am} from './missions.js';
import {map,toast} from './hud.js';
import {fx} from './audio.js';
import {PLOTS,plotAt,outline} from './plots.js';
// x, z and the way to the road
const AT=[[-4501.3,2307.5,-2.842],[-2291.9,5863.5,.814],[-1804.2,27.5,-1.929],[-1110.5,-3411.8,-1.081],[-764.5,2978.8,-.332],[126.7,1022.1,-1.216],[4332.3,-1986.2,-1.987],[1078.5,-1305.3,.853],[-1644,1733.1,2.116],[-3349.7,-2401.5,3.026],[366.9,4802.3,1.482],[-378.9,-430.6,.83],[-718.1,-2608,2.052],[2066.1,922.7,1.215],[3839.1,-5695.9,-1.585],[3511.4,-2573.3,-2.284],[1904.2,3952.9,-3.036],[2267.9,-2452.7,.38],[-6415.8,1378.8,1.878],[-2686.8,71.5,1.964]];
export const STATIONS=AT.map(([x,z,a])=>({x,z,a}));
// nothing else grows or stands on a forecourt, or on land that is for sale
export const forecourt=(x,z,m=0)=>!!plotAt(x,z,m)||AT.some(([X,Z,a])=>{const dx=x-X,dz=z-Z;if(Math.abs(dx)>18||Math.abs(dz)>18)return false;const c=Math.cos(a),s=Math.sin(a),p=dx*c-dz*s,q=dx*s+dz*c;return Math.abs(p)<11.5+m&&q>-8.5-m&&q<8.6+m});
export const forecourts=AT.map(([x,z,a])=>[[-12,-9],[12,-9],[12,9],[-12,9]].map(([p,q])=>[x+p*Math.cos(a)+q*Math.sin(a),z-p*Math.sin(a)+q*Math.cos(a)])).concat(PLOTS.map(q=>outline(q)));
// litres in the tank and how many metres of calm driving they last
const TANK={sevan:[43,15e3],gyumri:[39,14e3],vanadzor:[55,17e3],khustup:[70,13e3],kond:[40,17e3],garni:[90,16e3],hrazdan:[40,25e3],aragats:[90,14e3],nairi:[70,14e3],lori:[75,16e3],arpa:[75,12e3],zvart:[90,1e4],masis:[65,14e3],syunik:[76,14e3],dilijan:[50,14e3],kayts:[17,14e3]};
const PRICE=10,CALL=300,LOW=.15,tank=c=>(TANK[c.type]||[55,14e3])[0];
const load=c=>{if(c.fuel>=0)return c.fuel;const t=tank(c),f=c.rg?c.rg.f:t*(.35+Math.random()*.5);return c.fuel=typeof f==='number'&&f>=0&&f<=t?f:t};
export const level=c=>clamp(load(c)/tank(c));
const store=c=>{if(c.rg)c.rg.f=+c.fuel.toFixed(2)};
export {dist};
export const nearest=(p=S.player)=>STATIONS.reduce((a,b)=>dist(b,p)<dist(a,p)?b:a);
export const metres=p=>{const d=dist(p);return d<995?`${Math.max(10,Math.round(d/10)*10)} m`:`${(d/1000).toFixed(1)} km`};
S.burn=(c,dt)=>{const t=TANK[c.type]||[55,14e3],b=load(c);if(!b)return;const v=Math.abs(c.spd),use=v*dt*(.55+.75*(c.thr||0))*(S.boosting?1.7:1)*t[0]/t[1];
  // a job can always be finished: the last drops stay in the tank until it is over
  c.fuel=Math.max(J.cur?Math.min(b,t[0]*.04):0,b-use)};
let mats=[],fil=null,help=null,sT=0,told=null;
const inside=(q,p)=>{const dx=p.x-q.x,dz=p.z-q.z,c=Math.cos(q.a),s=Math.sin(q.a),x=dx*c-dz*s,z=dx*s+dz*c;return Math.abs(x)<8&&z>-4.6&&z<7.6};
const stop=full=>{store(fil.c);persist();fil=null;if(full){fx.check();toast('Full tank','Drive safely')}};
export function tick(dt){const c=S.car;
  if(help&&(help.t-=dt)<0){const h=help;help=null;h.c.fuel=Math.min(tank(h.c),load(h.c)+tank(h.c)*h.q);store(h.c);persist();fx.door();toast('Aram brought fuel','Fill up at the nearest station')}
  if(!c){if(fil)stop();return}
  const t=tank(c),f=load(c),slow=Math.abs(c.spd)<1.5;
  if((sT-=dt)<0){sT=1;store(c);
    if(f>t*LOW)told=told===c?null:told;else if(told!==c&&f>0&&!fil){told=c;const n=nearest();fx.tick();toast('Low fuel',`Nearest station: ${metres(n)}`,4);if(!J.goal&&!map.way)setWay(n.x,n.z)}
    if(!f&&c.dry!==1){c.dry=1;toast('Out of fuel','Stop and call for help',4)}else if(f)c.dry=0}
  if(fil){if(fil.c!==c||!slow||!fil.q||!inside(fil.q,c))stop();else{const l=Math.min(t-f,t/5*dt,S.money/PRICE);c.fuel=f+l;S.money-=l*PRICE;c.vx=c.vz=0;J.prompt={t:`Filling: ${Math.round(c.fuel/t*100)}%`,f:()=>fil&&stop()};if(c.fuel>=t-.01){c.fuel=t;stop(true)}else if(S.money<.5){S.money=0;stop();toast('Not enough money','Aram has work for you')}return}}
  if(J.prompt||!slow)return;
  const q=STATIONS.find(q=>Math.abs(q.x-c.x)<12&&Math.abs(q.z-c.z)<12&&inside(q,c));
  if(q){if(f<t*.97){const l=t-f;J.prompt={t:`Fill up: ${Math.ceil(l)} L, ${am(l*PRICE)}`,f:()=>{if(S.money<1)return toast('Not enough money','Aram has work for you');fil={c,q};fx.door()}}}return}
  if(!f&&!help&&S.heat<=0){const free=S.money<CALL;J.prompt={t:free?'Ask Aram for a little fuel':`Call for fuel: ${am(CALL)}`,f:()=>{if(help)return;help={c,t:6,q:free?.1:.25};if(!free)pay(-CALL);fx.phone();toast('Fuel is on its way','Wait by the car')}}}}
// ---- the stations themselves. Local space: x along the street, z towards it
function board(){const c=document.createElement('canvas');c.width=1024;c.height=512;const x=c.getContext('2d'),F='"Noto Sans Armenian",system-ui,sans-serif',txt=(s,f,X,Y,k)=>{x.fillStyle=k;x.font=`700 ${f}px ${F}`;x.fillText(s,X,Y)};
  x.textBaseline='middle';x.textAlign='center';x.fillStyle='#f4b13c';x.fillRect(0,0,1024,96);txt('ՎԱՌԵԼԻՔ',66,512,51,'#1c2430');x.fillStyle='#f4b13c';x.fillRect(0,96,320,416);x.fillStyle='#1c2430';x.fillRect(18,262,284,232);txt('ՎԱՌԵԼԻՔ',50,160,440,'#f4b13c');txt('10 ֏',92,160,340,'#fff');
  // a pump, drawn
  x.fillStyle='#1c2430';x.fillRect(100,122,86,120);x.fillRect(88,234,110,14);x.fillStyle='#f4b13c';x.fillRect(114,136,58,38);x.strokeStyle='#1c2430';x.lineWidth=10;x.beginPath();x.moveTo(186,170);x.lineTo(206,170);x.lineTo(206,222);x.lineTo(226,222);x.lineTo(226,150);x.lineTo(206,132);x.stroke();
  // the shop window
  x.fillStyle='#fdf0d2';x.fillRect(340,110,684,402);for(let r=0;r<3;r++){x.fillStyle='#8d7a62';x.fillRect(360,220+r*95,420,8);for(let i=0;i<21;i++){x.fillStyle=['#b8483c','#3f7fa8','#4f9a62','#d8b23f','#f7f3ea','#7a4a8a'][(i*7+r*5)%6];const h=30+(i*13+r*7)%34;x.fillRect(364+i*20,220+r*95-h,15,h)}}x.fillStyle='#39424d';for(const X of[340,560,788,900,1012])x.fillRect(X,110,12,402);x.fillRect(340,110,684,10);x.fillRect(340,500,684,12);
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;return t}
const plane=(w,h,x,y,z,u0,v0,u1,v1,ry=0)=>{const g=new T.PlaneGeometry(w,h),u=g.attributes.uv;for(let i=0;i<4;i++)u.setXY(i,u0+(u1-u0)*u.getX(i),v0+(v1-v0)*u.getY(i));if(ry)g.rotateY(ry);return g.translate(x,y,z)};
export function init(scene,lite){
  const tint=(g,k)=>{g=g.index?g.toNonIndexed():g;const c=new T.Color(k),n=g.attributes.position.count,a=new Float32Array(n*3);for(let i=0;i<n;i++)a.set([c.r,c.g,c.b],i*3);g.setAttribute('color',new T.BufferAttribute(a,3));return g};
  const bx=(w,h,d,x,y,z,k)=>tint(new T.BoxGeometry(w,h,d).translate(x,y,z),k),cy=(r,h,x,y,z,k)=>tint(new T.CylinderGeometry(r,r,h,12).translate(x,y,z),k);
  const WH='#ece8de',AM='#f0a92e',DK='#2a3038',ST='#9aa1a6',parts=[bx(15,.5,8.4,0,5.15,1.5,WH),bx(15.1,.1,8.5,0,4.93,1.5,AM),bx(9.4,4.4,3,0,1.3,-6.5,WH),bx(9.8,.35,3.5,0,3.6,-6.4,AM),bx(.35,5.9,.3,8.7,2.65,6.6,DK),bx(.35,5.9,.3,10.6,2.65,6.6,DK),bx(2.3,3,.24,9.65,4.4,6.6,DK)];
  const posts=[];for(const z of[-.7,3.7]){parts.push(bx(8.4,.9,1.05,0,-.27,z,ST));for(const x of[-3.7,3.7]){parts.push(cy(.17,6.2,x,2,z,WH));posts.push([x,z,.22])}
    for(const x of[-1.7,1.7]){parts.push(bx(.95,1.75,.55,x,1.02,z,WH),bx(.97,.35,.57,x,1.98,z,AM),bx(.6,.34,.6,x,1.5,z,DK),bx(.97,.16,.57,x,.3,z,DK));for(const s of[-1,1])parts.push(bx(.1,.34,.16,x+.5*s,1.15,z+.1,DK),bx(.03,.9,.03,x+.56*s,.75,z+.1,DK));posts.push([x,z,.5])}}
  for(const[x,k]of[[-6,'#b8483c'],[6,'#3f7fa8']])parts.push(cy(.3,1,x,.5,-4.6,k));
  const n=STATIONS.length,q=new T.Quaternion(),up=new T.Vector3(0,1,0),v=new T.Vector3(),one=new T.Vector3(1,1,1),M=[];
  for(const s of STATIONS){s.y=terrain(s.x,s.z);const c=Math.cos(s.a),i=Math.sin(s.a),P=s.P=(x,z)=>[s.x+x*c+z*i,s.z-x*i+z*c];for(const[x,z,r]of posts)addPost(...P(x,z),r);addPost(...P(8.7,6.6),.25);addPost(...P(10.6,6.6),.25);
    const k=[[-4.7,-8],[4.7,-8],[4.7,-5],[-4.7,-5]].map(p=>P(...p));k.forEach((a,j)=>addWall(...a,...k[(j+1)%4],s.y-1.5,s.y+3.7));M.push(new T.Matrix4().compose(v.set(s.x,s.y+.05,s.z),q.setFromAxisAngle(up,s.a),one))}
  const put=(g,m,shade)=>{const o=new T.InstancedMesh(g,m,n);M.forEach((x,i)=>o.setMatrixAt(i,x));o.castShadow=shade&&!lite;o.receiveShadow=true;o.computeBoundingSphere();scene.add(o);return o};
  const body=new T.MeshStandardMaterial({vertexColors:true,roughness:.6,emissive:'#ffdfae',emissiveIntensity:0});put(mergeGeometries(parts),body,true);
  const tex=board(),sign=new T.MeshStandardMaterial({map:tex,roughness:.5,emissive:'#fff',emissiveMap:tex,emissiveIntensity:0}),y=.8125,f=[0,y,1,1];
  put(mergeGeometries([plane(6,.5,0,5.15,5.72,...f),plane(6,.5,0,5.15,-2.72,...f,Math.PI),plane(4.6,.4,7.53,5.15,1.5,...f,Math.PI/2),plane(4.6,.4,-7.53,5.15,1.5,...f,-Math.PI/2),plane(2.1,2.75,9.65,4.4,6.74,0,0,.3125,y),plane(2.1,2.75,9.65,4.4,6.46,0,0,.3125,y,Math.PI),plane(8.2,2.7,0,1.75,-4.98,.332,0,1,.786)]),sign,false);
  const lamp=new T.MeshStandardMaterial({color:'#fffaf0',emissive:'#fff1d6',emissiveIntensity:0});put(mergeGeometries([-4.6,0,4.6].flatMap(x=>[-.6,3.6].map(z=>new T.BoxGeometry(1.5,.05,.5).translate(x,4.86,z)))),lamp,false);
  // the forecourt follows the ground, and is lit from the roof at night
  const gs=STATIONS.map(s=>{const g=new T.PlaneGeometry(23,16.4,12,8).rotateX(-Math.PI/2).translate(0,0,.2),p=g.attributes.position;for(let i=0;i<p.count;i++){const[X,Z]=s.P(p.getX(i),p.getZ(i));p.setXYZ(i,X,terrain(X,Z)+.045,Z)}g.computeVertexNormals();return g});
  const gc=document.createElement('canvas');gc.width=gc.height=256;{const x=gc.getContext('2d'),r=x.createRadialGradient(128,118,8,128,118,128);r.addColorStop(0,'#fff');r.addColorStop(.45,'#9a9a9a');r.addColorStop(1,'#000');x.fillStyle=r;x.fillRect(0,0,256,256)}
  const pc=document.createElement('canvas');pc.width=1024;pc.height=730;{const x=pc.getContext('2d');x.fillStyle='#55575a';x.fillRect(0,0,1024,730);for(let i=0;i<5200;i++){x.fillStyle=i%2?'rgba(0,0,0,.09)':'rgba(255,255,255,.055)';x.fillRect(Math.random()*1024,Math.random()*730,3,3)}for(let i=0;i<14;i++){x.fillStyle='rgba(15,15,18,.16)';x.beginPath();x.ellipse(280+Math.random()*460,240+Math.random()*330,8+Math.random()*26,6+Math.random()*14,0,0,7);x.fill()}x.strokeStyle='rgba(0,0,0,.25)';x.lineWidth=2;for(let i=1;i<6;i++){x.beginPath();x.moveTo(i*171,0);x.lineTo(i*171,730);x.stroke()}x.fillStyle='#e8e2d2';for(const Y of[425,625]){x.fillRect(330,Y,364,6)}}
  const pt=new T.CanvasTexture(pc);pt.colorSpace=T.SRGBColorSpace;pt.anisotropy=8;const pad=new T.MeshStandardMaterial({map:pt,roughness:.85,emissive:'#ffe2b0',emissiveMap:new T.CanvasTexture(gc),emissiveIntensity:0,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}),ground=new T.Mesh(mergeGeometries(gs),pad);ground.receiveShadow=true;scene.add(ground);
  mats=[[body,.1],[sign,.8],[lamp,3],[pad,.3]];S.pumps=STATIONS.map(s=>({x:s.x,z:s.z,c:'#d98a12',t:'F'}))}
export const glow=()=>{for(const[m,k]of mats)m.emissiveIntensity=U.uNight.value*k};
