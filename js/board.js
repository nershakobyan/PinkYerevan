// Getting in and out: walk to the driver's door, open it, step in, sit down, pull it shut. On a motorbike a leg goes over the seat.
import * as T from 'three';
import {S,nearestCar,useParked} from './sim.js';
import {TYPES} from './cars.js';
import {clamp,ground,wrap,blocked} from './core.js';
import {fx} from './audio.js';
let api={};export const initBoard=a=>api=a;
const ss=x=>{x=clamp(x);return x*x*(3-2*x)},mix=(a,b,t)=>a+(b-a)*t,H=1.02;
const A=new T.Matrix4(),C=new T.Matrix4(),Q=new T.Quaternion(),E=new T.Euler(),V=new T.Vector3(),W=new T.Vector3();
let shut=null; // a door still swinging closed after the player is done with it
const local=(c,x,z)=>{const s=Math.sin(c.yaw),k=Math.cos(c.yaw);return[c.x+k*x+s*z,c.z-s*x+k*z]},inv=(c,X,Z)=>{const s=Math.sin(c.yaw),k=Math.cos(c.yaw),a=X-c.x,b=Z-c.z;return[a*k-b*s,a*s+b*k]};
// where things are on this car, in its own space
function plan(c){const s=TYPES[c.type],w=s.W/2;if(s.bike)return{bike:1,spot:[.62,-.3],near:[.24,-.3],end:s.L/2+.45,w:.4};const d=api.cars.doorOf(c.type);return{spot:[w+.42,Math.max(d.z0-.05,-1.4)],near:[w+.1,(d.z0+d.z1)/2-.22],end:s.L/2+.5,w,d}}
const seat=c=>api.cars.seatOf(c);
// put the player somewhere in the car's space: k goes from standing on the ground to sitting in the seat
function pose(p,c,x,z,yaw,k,ks=k){const g=ground(...local(c,x,z),c.y+1);api.cars.matOf(c,C);seat(c).decompose(V,Q,W);const y=mix(g,V.y,k),q=new T.Quaternion().setFromEuler(E.set(0,c.yaw+yaw,0,'YXZ')).slerp(Q,ks),[X,Z]=local(c,x,z),sc=mix(p.scale||1,W.x,k);
  (p.mat??=new T.Matrix4()).compose(V.set(mix(X,V.x,k),y,mix(Z,V.z,k)),q,W.set(sc,sc,sc));p.x=V.x;p.z=V.z;p.y=g;p.yaw=c.yaw+yaw*(1-ks)}
const free=p=>{p.mat=null;p.mode=0;p.board=null;p.v=0;p.an&&(p.an.x=null)};
function sit(p,b){const c=b.c;free(p);c.driven=0;Object.assign(c,{ai:'free',siren:false,still:false,wreck:0,keep:true,lights:true});if(c.dp)c.dp.an=null;S.car=c;if(b.door>0)shut={c,a:b.door,t:0}}
function chase(b){const c=b.c;if(b.was!=='lane'&&b.was!=='police')return;if(b.was==='lane'){const[x,z]=local(c,TYPES[c.type].W/2+1.1,-1.3);api.thrown(c,x,z)}c.driven=0;api.offence(b.was==='police'?1:.55);b.was=''}
// the door key: get in, get out, or skip the rest of the move
export function toggle(){const p=S.player,b=p.board;if(b){if(b.out)stand(p,b);else{chase(b);sit(p,b)}return}
  if(S.car){const c=S.car;if(Math.abs(c.spd)>5)return;if(c.fell||c.hp<=0||!c.ground)return api.swap();const L=plan(c),[x,z]=local(c,...L.spot);if(blocked(c.x,c.z,x,z,c.y+.6)<1)return api.swap();
    c.ai='free';c.keep=false;c.still=false;S.car=null;p.an&&(p.an.first=true);p.v=0;p.mode=L.bike?15:14;p.board={c,L,t:0,out:1,door:0};if(L.bike)fx.click();else fx.door();step(0);return}
  const c=nearestCar();if(!c)return;if(c.fell||c.hp<=0)return api.swap();useParked(c);const was=c.ai,L=plan(c),[lx,lz]=inv(c,p.x,p.z),way=[];
  if(lx<L.w){const e=(lz<-.3||L.bike?-1:1)*L.end;if(lx<L.w-.1&&Math.abs(lz)<L.end)way.push([lx<0?Math.min(lx,-L.w-.35):lx,e]);way.push([L.spot[0]+.1,e])}way.push(L.spot);
  c.driven=was==='lane'||was==='police'?1:0;c.ai='free';c.still=false;c.siren=false;c.keep=true;api.body(c);p.board={c,L,was,t:0,way,go:1,door:0,run:0}}
function stand(p,b){const c=b.c,[x,z]=local(c,b.L.spot[0]+.16,b.L.spot[1]);free(p);p.x=x;p.z=z;p.y=ground(x,z,c.y+1);p.yaw=c.yaw+.5;if(b.door>0)shut={c,a:b.door,t:0}}
export function step(dt){const p=S.player,b=p.board;
  if(shut){shut.t+=dt;const k=1-ss(shut.t/.34);api.cars.door(shut.c,shut.a*k);if(k<=0){api.cars.door(shut.c,0);fx.door();shut=null}}
  if(!b)return;const c=b.c,L=b.L;b.t+=dt;if(p.down>0||S.hp<=0||S.car||!S.cars.includes(c)){const on=S.car;p.mat=null;if(!on)free(p);p.board=null;c.driven=0;if(b.door>0)shut={c,a:b.door,t:0};return}
  c.keep=true;
  if(b.go){b.run+=dt;p.mode=0;const w=b.way[0],[x,z]=local(c,...w),dx=x-p.x,dz=z-p.z,d=Math.hypot(dx,dz),v=b.way.length>1||d>1.2?4.4:2.2;if(d>.06){const m=Math.min(d,v*dt);p.x+=dx/d*m;p.z+=dz/d*m;p.v=v;if(d>.2)p.yaw+=wrap(Math.atan2(dx,dz)-p.yaw)*Math.min(1,dt*14)}p.y=ground(p.x,p.z,p.y+1);if(Math.hypot(p.x-c.x,p.z-c.z)>12){free(p);c.driven=0;c.ai=b.was||'free';return}if(b.run>5){b.way=[];[p.x,p.z]=local(c,...L.spot)}
    if(!b.way.length||Math.hypot(x-p.x,z-p.z)<.09){b.way.shift();if(!b.way.length){b.go=0;b.t=0;p.v=0;}}return}
  const t=b.t;
  if(L.bike){if(!b.out){if(t<.62){p.mode=18;const k=ss(t/.3);pose(p,c,mix(L.spot[0],L.near[0],k),L.spot[1],0,0,0)}else if(t<1.0){if(b.was)chase(b);p.mode=15;const k=ss((t-.62)/.3);pose(p,c,L.near[0],L.near[1],0,k)}else sit(p,b)}
    else{if(t<.2){p.mode=15;pose(p,c,L.near[0],L.near[1],0,1)}else if(t<.8){p.mode=18;pose(p,c,L.near[0],L.near[1],0,1-ss((t-.2)/.25))}else if(t<1.1){p.mode=0;pose(p,c,mix(L.near[0],L.spot[0],ss((t-.8)/.3)),L.near[1],0,0,0)}else stand(p,b)}return}
  // a car: hand to the door, in backwards order when leaving
  if(!b.out){const o=ss((t-.14)/.38);b.door=o*H;api.cars.door(c,b.door);if(!b.snd&&t>.12){b.snd=1;fx.door()}
    if(t<.5){p.mode=16;pose(p,c,...L.spot,-.75,0,0)}
    else if(t<1){if(b.was)chase(b);p.mode=17;const k=ss((t-.5)/.42);pose(p,c,mix(L.spot[0],L.near[0],k),mix(L.spot[1],L.near[1],k),mix(-.75,0,k),0,0)}
    else if(t<1.5){p.mode=14;pose(p,c,L.near[0],L.near[1],0,ss((t-1)/.42))}else sit(p,b)}
  else{const o=ss(t/.36);b.door=o*H;api.cars.door(c,b.door);
    if(t<.34){p.mode=14;pose(p,c,...L.near,0,1)}else if(t<.86){p.mode=17;pose(p,c,...L.near,0,1-ss((t-.34)/.4))}else if(t<1.25){p.mode=0;const k=ss((t-.86)/.36);pose(p,c,mix(L.near[0],L.spot[0]+.16,k),mix(L.near[1],L.spot[1],k),.5*k,0,0)}else stand(p,b)}}
export const busy=()=>!!S.player.board;
