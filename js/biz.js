// Businesses: who owns which building, income, upgrades, damage and ruins.
// All ownership goes through get() and set(), so a shared online world can replace the local save later.
import * as T from 'three';
import {W,clamp,near,nearestRoad,terrain,blocked,buildingAt,rng} from './core.js';
import {S} from './sim.js';
import {save,persist,pay} from './missions.js';
import {paintB,unpaintB,toast,banner} from './hud.js';
import {PLACES} from './landmarks.js';
import {cv} from './ground.js';
import {fx} from './audio.js';
import {tr,lang} from './lang.js';
export const CREWS=[null,{n:'Copper Crew',c:'#b06a1f'},{n:'Night Shift',c:'#3d4f9e'},{n:'The Anvils',c:'#4c5a5e'},{n:'River Lot',c:'#1f7a63'},{n:'Another player',c:'#6b3fa0'}],MINE='#b3122f';
const DEAR=5;
const SMALL=['Bakery','Coffee bar','Pharmacy','Bookshop','Flower shop','Wine cellar','Fruit shop','Barber','Barbecue house','Sweet shop','Shoe repair','Souvenir shop'],MID=['Restaurant','Night club','Print house','Dance school','Billiard hall','Guest house','Car wash','Carpet house'],BIG=['Apartment block','Hotel','Office block','Market hall','Cinema','Textile works','Cognac cellars'],FIRST=['Masis','Arev','Garun','Sipan','Lusin','Tsiran','Shirak','Aragil','Karmir','Hin Tun','Nur','Vardavar'];
export const LV=[0,1,1.7,2.6,3.7,5],MAXL=5,CAP=60; // income is kept for up to 60 minutes
const B=new Map(),LT=new Map(),TB=new Map(),grid=new Map(),hash=n=>{let t=Math.imul(n^0x9e3779b9,0x85ebca6b);t^=t>>>13;t=Math.imul(t,0xc2b2ae35);return((t^t>>>16)>>>0)/4294967296};
export const all=B,am=n=>Math.round(n).toLocaleString('en-US')+'\u00a0֏';
export function initBiz(scene,fxs,touch){const Q=[['memorial',230],['cathedral',100],['mosque',70]];for(const b of W.buildings){if(b.sp||b.name)continue;const r=b.rings[0];let a=0;for(let i=0;i<r.length;i++){const p=r[i],q=r[(i+1)%r.length];a+=p[0]*q[1]-q[0]*p[1]}a=Math.abs(a)/2;if(a<110||Q.some(([k,d])=>Math.hypot(PLACES[k][0]-b.x,PLACES[k][1]-b.z)<d))continue;
    const fa=a*Math.max(1,b.fl),k=fa<700?SMALL:fa<3200?MID:BIG,h=hash(b.id),base=Math.round((1200+Math.min(fa,60000)*1.6)/100)*100;
    const crew=h<.075?1+(b.x>-300?1:0)+(b.z>-500?2:0):-1;
    B.set(b.id,{b,id:b.id,x:b.x,z:b.z,fa,base,price:base*DEAR,name:FIRST[hash(b.id*3+1)*FIRST.length|0]+' '+k[hash(b.id*7+5)*k.length|0].toLowerCase(),max:Math.round(60+Math.min(240,fa/12)),d:{o:crew,l:crew>0?1+(h*400|0)%3:1,g:crew>0?1+Math.min(4,(fa/900|0)+((h*900|0)%2)):0,hp:1,t:0}});
    const g=Math.floor(b.x/60)*9999+Math.floor(b.z/60);let l=grid.get(g);if(!l)grid.set(g,l=[]);l.push(B.get(b.id))}
  outside();
  for(const id in save.biz)if(!B.has(+id))delete save.biz[id];
  const away=clamp((Date.now()-(save.seen||Date.now()))/6e4,0,CAP);let got=0;for(const q of mine()){const g=get(q),o=g.t;g.t=Math.min(rate(q)*CAP,g.t+rate(q)*away);got+=g.t-o}away>2&&got>1&&setTimeout(()=>toast('Your businesses earned '+am(got),'Collect it on your phone',5),4000);
  for(const q of B.values())if(get(q).o>=0)paint(q);
  visuals(scene,fxs,touch)}
// the districts: their houses come and go with the tiles, so a place there keeps its own door, size and height
const BASE=100000,CREWOF=[1,1,2,2,4,4,3,3];export const HQ=[];
function outside(){const[H,...rows]=W.biz;rows.forEach((r,i)=>{const[t,k,x,z,fa,h10,dx,dz,nx,nz,L,zn]=r,id=BASE+i,h=hash(id),hq=H.hq.indexOf(i),kd=fa<700?SMALL:fa<3200?MID:BIG,y=terrain(x,z),crew=hq>=0||h<.1?CREWOF[zn]:-1,D={wx:dx/10,wz:dz/10,nx:nx/100,nz:nz/100,L};D.x=D.wx+D.nx*1.7;D.z=D.wz+D.nz*1.7;D.y=terrain(D.x,D.z);
    const base=Math.round((1200+Math.min(fa,60000)*1.6)/100)*100*(hq>=0?2:1),q={id,b:{x,z,h:h10/10,top:y+h10/10,lo:y,rings:[]},x,z,fa,door:D,zone:H.zones[zn],zn,k,base,price:base*DEAR,name:hq>=0?H.zones[zn]+' headquarters':FIRST[hash(id*3+1)*FIRST.length|0]+' '+kd[hash(id*7+5)*kd.length|0].toLowerCase(),max:Math.round(60+Math.min(240,fa/12)),d:{o:crew,l:hq>=0?4:crew>0?1+(h*400|0)%3:1,g:hq>=0?6:crew>0?1+Math.min(4,(fa/900|0)+((h*900|0)%2)):0,hp:1,t:0}};q.far=q.b;if(hq>=0){q.hq=true;HQ[zn]=q}
    B.set(id,q);const g=Math.floor(x/60)*9999+Math.floor(z/60);let l=grid.get(g);if(!l)grid.set(g,l=[]);l.push(q);const tk=W.far.tiles[t].join('_');if(!(l=TB.get(tk)))TB.set(tk,l=[]);l.push(q)});for(const[k,h]of LT)link(k,h)}
export function link(tk,houses){LT.set(tk,houses);for(const q of TB.get(tk)||[]){const b=houses.at_(q.k);if(!b)continue;b.biz=q.id;q.b=b;if(get(q).o>=0)paint(q)}sig=''}
export function unlink(tk){LT.delete(tk);for(const q of TB.get(tk)||[]){unpaintB(q.b);q.b=q.far;const m=shells.get(q);if(m){m.removeFromParent();m.geometry.dispose();shells.delete(q)}}sig=''}
export const of=b=>B.get(b.biz??b.id);
// alone: the browser's save. online: a copy of the shared world, and every change is sent there
let store=null,net=null;const st=()=>store||save.biz;
export function useNet(n){net=n;store=n.pull;sig='';for(const q of B.values())paint(q)}
export const take=(q,g)=>{if(g)store[q.id]=g;else delete store[q.id];paint(q);sig=''},owned=()=>Object.keys(st()).map(i=>B.get(+i)).filter(Boolean),isNet=()=>!!net;
export const get=q=>st()[q.id]||q.d;
export function set(q,o){const was=get(q),g={...was,...o};st()[q.id]=g;paint(q);sig='';let r;if(net){r=net.write(q,was,g)}persist();S.on.biz&&S.on.biz(q,was);return r}
export const mine=()=>{const o=[];for(const id in st())if(st()[id].o===0&&B.has(+id))o.push(B.get(+id));return o};
export const color=(o,u)=>o===0?MINE:o===5&&u&&S.gang&&S.gang(u)?.c||(o>0?CREWS[o].c:'#2a1a1d'),mateAt=q=>{const g=get(q);return g.o===5&&!!S.mate&&S.mate(g.u)},owner=q=>{const g=get(q),o=g.o;return o===0?'Yours':o===5?g.n:o>0?CREWS[o].n:'For sale'};
const paint=q=>paintB(q.b,get(q).hp<=0?'#1d1a1d':color(get(q).o,get(q).u));
export const repaint=()=>{for(const q of owned())if(get(q).o===5)paint(q)};
// base sets income, repairs and rewards; buying and upgrades cost DEAR times more
export const WAGE=6,rate=q=>rateOf(q,get(q)),rateOf=(q,g)=>{return g.hp<=0?0:Math.max(0,q.base*.035*LV[g.l]-g.g*WAGE)};
export const total=()=>mine().reduce((a,q)=>a+rate(q),0),till=()=>mine().reduce((a,q)=>a+get(q).t,0);
export function collect(more=0){let s=more;for(const q of mine()){const g=get(q);const n=Math.floor(g.t);if(n<1)continue;s+=n;if(net)set(q,{t:0});else g.t=0}if(s>0)pay(s,'Income collected');return s}
export const upCost=q=>Math.round(q.price*.6*get(q).l/50)*50,fixCost=q=>Math.round(q.base*.35/50)*50;
// front door: the wall that looks at the street
export function door(q){if(q.door)return q.door;const r=q.b.rings[0],N=nearestRoad(q.x,q.z,5,60,false)||{x:q.x+9,z:q.z};let best=null,bd=1e9;for(let i=0;i<r.length;i++){const a=r[i],b=r[(i+1)%r.length],L=Math.hypot(b[0]-a[0],b[1]-a[1]);if(L<3)continue;const x=(a[0]+b[0])/2,z=(a[1]+b[1])/2;let nx=(b[1]-a[1])/L,nz=-(b[0]-a[0])/L;if(buildingAt(x+nx*.6,z+nz*.6)===q.b){nx=-nx;nz=-nz}const d=Math.hypot(N.x-x,N.z-z)-Math.min(L,12)*.4+(nx*(N.x-x)+nz*(N.z-z)<0?25:0)+(buildingAt(x+nx*.6,z+nz*.6)||buildingAt(x+nx*3,z+nz*3)||blocked(x+nx*.5,z+nz*.5,x+nx*6,z+nz*6)<1?60:0);if(d<bd){bd=d;best={wx:x,wz:z,nx,nz,L}}}
  best||={wx:q.x,wz:q.z,nx:1,nz:0,L:4};best.x=best.wx+best.nx*1.7;best.z=best.wz+best.nz*1.7;best.y=terrain(best.x,best.z);return q.door=best}
export function around(x,z,r){const o=[];for(let i=Math.floor((x-r)/60);i<=Math.floor((x+r)/60);i++)for(let j=Math.floor((z-r)/60);j<=Math.floor((z+r)/60);j++){const l=grid.get(i*9999+j);if(l)for(const q of l){const D=door(q),d=Math.hypot(D.x-x,D.z-z);if(d<r)o.push([d,q])}}return o.sort((a,b)=>a[0]-b[0])}
// nearest building of a given owner, for the phone and the story
export function closest(f){const p=S.player;let b=null,bd=1e9;for(const q of B.values()){const d=Math.hypot(q.x-p.x,q.z-p.z);if(d<bd&&f(q,get(q))){bd=d;b=q}}return b}
export function damage(q,n){const g=get(q);if(g.o<=0||g.hp<=0||mateAt(q))return false;const hp=Math.max(0,g.hp-n/q.max);set(q,{hp});if(hp<=0)ruin(q);return true}
export function ruin(q){const g=get(q);set(q,{hp:0,t:0});const D=door(q);if(Math.hypot(D.x-S.player.x,D.z-S.player.z)<250){S.shake=1.2;fx.boom(1);for(let i=0;i<4;i++)setTimeout(()=>FX.boom(D.wx+(Math.random()-.5)*6,D.y+2+Math.random()*5,D.wz+(Math.random()-.5)*6),i*170)}if(g.o>0)banner('Building wrecked',`${q.name}. Clear the guards, then claim it at the door.`,true)}
// ---- what you see: door signs, soot and smoke
let FX,signs=[],sig='',vt=0,soot;const shells=new Map();
function visuals(scene,fxs,touch){FX=fxs;const N=touch?8:16,g=new T.PlaneGeometry(4.6,1.15);for(let i=0;i<N;i++){const c=cv(512,128),t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;const m=new T.Mesh(g,new T.MeshStandardMaterial({map:t,emissiveMap:t,emissive:'#fff',emissiveIntensity:.28,roughness:.6}));m.visible=false;scene.add(m);signs.push({m,c,t,k:''})}
  const c=cv(256),x=c.getContext('2d'),r=rng(4);x.clearRect(0,0,256,256);for(let i=0;i<85;i++){const X=r()*256,Y=r()*256,s=20+r()*62;for(const ox of[-256,0,256]){const G=x.createRadialGradient(X+ox,Y,1,X+ox,Y,s);G.addColorStop(0,'rgba(10,7,7,.36)');G.addColorStop(1,'rgba(10,7,7,0)');x.fillStyle=G;x.fillRect(0,0,256,256)}}for(let i=0;i<7;i++){const X=40+r()*176,Y=40+r()*176;for(let k=0;k<9;k++){const px=X+(r()-.5)*34,py=Y+(r()-.5)*40,s=9+r()*17,G=x.createRadialGradient(px,py,1,px,py,s);G.addColorStop(0,'rgba(5,3,3,.95)');G.addColorStop(.55,'rgba(5,3,3,.8)');G.addColorStop(1,'rgba(5,3,3,0)');x.fillStyle=G;x.fillRect(0,0,256,256)}}
  const t=new T.CanvasTexture(c);t.wrapS=t.wrapT=T.RepeatWrapping;t.colorSpace=T.SRGBColorSpace;soot=new T.MeshStandardMaterial({map:t,transparent:true,roughness:1,depthWrite:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-4});visuals.scene=scene}
function shell(q){const r=q.b.rings[0],p=[],uv=[],ix=[];let s=0;const cx=q.x,cz=q.z,y0=q.b.lo,y1=q.b.top;for(let i=0;i<r.length;i++){const a=r[i],b=r[(i+1)%r.length],L=Math.hypot(b[0]-a[0],b[1]-a[1]);if(L<.2)continue;const D=[(b[1]-a[1])/L,-(b[0]-a[0])/L],sg=D[0]*((a[0]+b[0])/2-cx)+D[1]*((a[1]+b[1])/2-cz)<0?-1:1,k=p.length/3,o=.14*sg;for(const[P,u]of[[a,s],[b,s+L]])for(const y of[y0,y1]){p.push(P[0]+D[0]*o,y,P[1]+D[1]*o);uv.push(u/10,(y-y0)/10)}ix.push(k,k+1,k+2,k+1,k+3,k+2);s+=L}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(ix);g.computeVertexNormals();const m=new T.Mesh(g,soot);visuals.scene.add(m);return m}
function drawSign(s,q){const g=get(q),G=g.o===5&&S.gang?S.gang(g.u):null,k=[q.id,g.o,g.l,g.hp<=0,g.n,lang(),G&&G.n+G.c].join();if(s.k===k)return;s.k=k;const x=s.c.getContext('2d'),F='"Noto Sans Armenian","Noto Sans",system-ui,sans-serif';x.fillStyle=g.hp<=0?'#1a1514':color(g.o,g.u);x.fillRect(0,0,512,128);x.strokeStyle='rgba(255,244,232,.55)';x.lineWidth=5;x.strokeRect(6,6,500,116);x.fillStyle='#fff4e8';x.textAlign='center';x.textBaseline='middle';let f=46;do x.font=`700 ${f}px ${F}`;while(x.measureText(tr(q.name)).width>470&&(f-=3)>18);x.fillText(tr(q.name),256,48);x.font=`600 27px ${F}`;x.fillStyle='#ffd9a8';x.fillText(tr(g.hp<=0?'Wrecked':g.o<0?'For sale '+am(q.price):G?`${G.n}, level ${g.l}`:`${owner(q)}, level ${g.l}`),256,95);s.t.needsUpdate=true}
export let close=[];
export function update(dt){const p=S.player;for(const q of mine()){const g=get(q);if(g.hp>0)g.t=Math.min(rate(q)*CAP,g.t+rate(q)*dt/60)}
  for(const[q]of shells)if(Math.random()<dt*7){const D=door(q);if(Math.hypot(D.x-p.x,D.z-p.z)<170)FX.fire(D.wx+(Math.random()-.5)*D.L*.6,q.b.top-Math.random()*q.b.h*.7,D.wz+(Math.random()-.5)*2)}
  if((vt-=dt)>0)return;vt=.45;close=around(p.x,p.z,75);const near=close.slice(0,signs.length);signs.forEach((s,i)=>{const e=near[i];if(!e){s.m.visible=false;return}const q=e[1],D=door(q);drawSign(s,q);s.m.visible=true;s.m.position.set(D.wx+D.nx*.32,D.y+Math.min(3.5,q.b.h*.8),D.wz+D.nz*.32);s.m.rotation.y=Math.atan2(D.nx,D.nz);const w=Math.min(1,D.L/5);s.m.scale.set(w,w,1)});
  const k=Object.keys(st()).filter(i=>st()[i].hp<=0).join();if(k!==sig){sig=k;const ids=new Set(k?k.split(',').map(Number):[]);for(const[q,m]of shells)if(!ids.has(q.id)){m.removeFromParent();m.geometry.dispose();shells.delete(q)}for(const i of ids){const q=B.get(i);if(q&&q.b.rings.length&&!shells.has(q))shells.set(q,shell(q))}}
  save.seen=Date.now()}
