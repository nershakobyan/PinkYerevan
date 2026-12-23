// Film shots of your car: a camera that cuts by itself while you drive (or while the car drives itself),
// a short reveal for a new car, and slow motion for big crashes and long jumps.
import {S,follow} from './sim.js';
import {TYPES} from './cars.js';
import {blocked,ground,clamp,lerp,wrap,nearestRoad,route} from './core.js';
import {map} from './hud.js';
export const F={mode:false,slow:1,lens:0,at:10,on:true};
try{F.on=(localStorage.getItem('psy-film')??(matchMedia('(prefers-reduced-motion: reduce)').matches?'0':'1'))!=='0'}catch{}
export const toggle=()=>{F.on=!F.on;try{localStorage.setItem('psy-film',F.on?1:0)}catch{}if(!F.on)end();return F.on};
const ease=u=>u*u*(3-2*u);let yaw=null,shot=null,last=-1,t=0,lost=0,moment=null,cool=0,rest=9,busy=false;
// p: where the camera stands, l: what it looks at, both from the car as [ahead, left, up]; v: lens angle; b: blur behind the car
const DRIVE=[
 {d:5,b:.7,f:(u,s)=>({p:[s.L/2+4-u*.9,2.5-u*1.1,.55],l:[.2,0,.6],v:44})},
 {d:4,b:.35,f:(u,s)=>({p:[-s.L/2-1.7,s.W/2+.85-u*.2,.5],l:[s.L/2+3,s.W/2-.3,.7],v:58})},
 {d:7,b:1,min:7,fixed:true},
 {d:5.5,b:.15,f:(u,s)=>({p:[-s.L/2-4.5-ease(u)*4,1.4*(1-u),1.1+ease(u)*6.5],l:[7,0,.8],v:50})},
 {d:4.5,b:.9,f:(u,s)=>({p:[.6-u*1.6,-5.4,.8],l:[.4-u*1.1,0,.62],v:38})},
 {d:5,b:.1,f:(u,s)=>({p:[-15+u*7,6-u*5,14-u*2],l:[7,0,0],v:42})},
 {d:4.5,b:.6,f:(u,s)=>({p:[-s.L/2-3.6+u*.6,-2.3+u*.8,.5],l:[.5,0,.75],v:46})}];
const REVEAL=[
 {d:1.7,b:1,f:(u,s)=>({p:[s.L/2+1.5,lerp(-1.7,1.1,ease(u)),.62],l:[s.L/2-.5,lerp(-.45,.3,u),.58],v:40})},
 {d:1.6,b:1,f:(u,s)=>({p:[lerp(-1.9,1.3,ease(u)),s.W/2+1.9,.48],l:[lerp(-1.3,1.6,ease(u)),0,.5],v:42})},
 {d:2.6,b:.6,f:(u,s)=>{const a=lerp(.95,.45,ease(u)),r=Math.max(s.L,3.1)*lerp(1.15,1.55,ease(u));return{p:[Math.cos(a)*r,-Math.sin(a)*r,lerp(.6,1.35,ease(u))],l:[0,0,s.bike?.86:.6],v:44}}}];
function pick(c){const v=Math.abs(c.spd),n=DRIVE.length;for(let i=0;i<n*3;i++){const k=Math.random()*n|0,q=DRIVE[k];if(k===last||q.min&&v<q.min)continue;last=k;return use(q,c)}return use(DRIVE[0],c)}
// a fixed camera waits by the road ahead and follows the car with a long lens as it goes past
function use(q,c){shot={...q};t=0;lost=0;if(q.fixed){const v=Math.hypot(c.vx,c.vz),d=clamp(v*2,16,46),a=c.yaw+(c.w||0)*.8,side=Math.random()<.5?1:-1,N=nearestRoad(c.x+Math.sin(a)*d,c.z+Math.cos(a)*d,5,30);if(!N){last=2;return use(DRIVE[0],c)}const o=N.e.w/2+1.1,x=N.x-N.dz*o*side,z=N.z+N.dx*o*side;shot.w=[x,ground(x,z,c.y+3)+1.05,z]}return shot}
// ---- moments
export function reveal(c){if(F.on)moment={k:'new',car:c,i:0,wait:true}}
export function crash(dv,c,net){if(!F.on||dv<12||cool>0||moment||net)return;cool=14;const s=Math.random()<.5?1:-1;for(const[a,b,h]of[[4.6,3.6*s,.9],[4.6,-3.6*s,.9],[-4.2,4*s,1.2],[-4.2,-4*s,1.2],[1,6*s,1.6],[1,-6*s,1.6]]){const w=P(c,a,b,h,c.yaw);if(blocked(c.x,c.z,w[0],w[2],w[1])<1)continue;moment={k:'hit',d:1.25,slow:.2,w,b:.8,v:46};t=0;return}}
function jump(c){if(!F.on||cool>0||moment)return;const v=Math.hypot(c.vx,c.vz)||1,x=c.x+c.vx*.75-c.vz/v*5.5,z=c.z+c.vz*.75+c.vx/v*5.5,y=ground(x,z,c.y+2)+.5;if(blocked(c.x,c.z,x,z,y)<1)return;cool=14;moment={k:'jump',d:2,slow:.32,w:[x,y,z],b:.6,v:46};t=0}
export function end(){moment=null;F.slow=1;shot=null}
const P=(c,a,b,h,y)=>{const s=Math.sin(y),k=Math.cos(y),x=c.x+s*a+k*b,z=c.z+k*a-s*b;return[x,Math.max(c.y+h,ground(x,z,c.y+h+1.5)+.28),z]};
// ---- the car drives itself while you watch. It keeps right, follows your route if there is one, and brakes for whatever is ahead
const lane=r=>r.map((q,i)=>{const a=r[Math.max(0,i-1)],b=r[Math.min(r.length-1,i+1)],L=Math.hypot(b[0]-a[0],b[1]-a[1])||1,N=nearestRoad(q[0],q[1],5,14),o=!N||N.e.o&&N.e.w<6.5?0:Math.min(3.1,N.e.w*.24);return[q[0]-(b[1]-a[1])/L*o,q[1]+(b[0]-a[0])/L*o]});
function trip(c){const w=map.way;if(w&&Math.hypot(w.x-c.x,w.z-c.z)>30)c.path=lane(route(c.x,c.z,w.x,w.z));else{let r=null;for(let i=0;i<4&&(!r||r.length<6);i++){const a=c.yaw+(Math.random()-.5)*1.6;r=route(c.x,c.z,c.x+Math.sin(a)*900,c.z+Math.cos(a)*900)}c.path=lane(r)}c.pi=Math.min(1,c.path.length-1)}
let wait=0;const auto=dt=>{const c=S.car;if(!c)return;let top=15;const s=Math.sin(c.yaw),k=Math.cos(c.yaw),look=9+Math.abs(c.spd)*1.5,see=(o,r)=>{const x=o.x-c.x,z=o.z-c.z,a=x*s+z*k,b=Math.abs(x*k-z*s);if(a>2.6&&a<look&&b<r+a*.02)top=Math.min(top,Math.max(0,(a-7)*.9))};for(const o of S.cars)if(o!==c)see(o,1.75);for(const o of S.peds)if(!(o.down>0))see(o,1.3);wait=Math.abs(c.spd)<.8?wait+dt:Math.max(0,wait-dt*2);if(wait>4)top=Math.max(top,3.6);if(wait>9){wait=0;trip(c)}if(follow(c,dt,top))trip(c)};
export function step(dt,c,I,free){cool-=dt;const busyI=I.th||I.br||I.hb||Math.abs(I.st)>.05;rest=busyI?0:rest+dt;
  if(moment&&moment.k==='new'){if(moment.car!==c)end();else{if(busyI&&moment.i>0){end()}else{I.th=I.br=I.st=0;I.hb=1}}}
  if(c&&c.airT>.38&&Math.hypot(c.vx,c.vz)>13)jump(c);
  const want=F.mode&&c&&free&&rest>1.4&&!moment;if(want&&!busy){busy=true;trip(c);c.chauffeur=auto}else if(!want&&busy)stop(c)}
function stop(c){busy=false;for(const o of S.cars)if(o.chauffeur===auto)o.chauffeur=null;if(c&&c.chauffeur===auto)c.chauffeur=null}
export const self=()=>busy;
// somebody or another car between the lens and the car
const hidden=(c,p)=>{const x=c.x-p[0],z=c.z-p[2],L=Math.hypot(x,z)||1,no=(o,r)=>{const a=((o.x-p[0])*x+(o.z-p[2])*z)/L,b=Math.abs((o.x-p[0])*z-(o.z-p[2])*x)/L;return a>-1&&a<Math.min(L-2,14)&&b<r+a*.03};return S.peds.some(o=>no(o,.6))||S.cars.some(o=>o!==c&&no(o,1.5))};
export const cut=k=>use(DRIVE[k],S.car);
// ---- called last, after the normal camera has been set; returns true when it took over
export function camera(dt,cam,c,post){F.lens=0;if(!c){if(moment)end();shot=null;yaw=null;return false}yaw=yaw===null?c.yaw:yaw+wrap(c.yaw-yaw)*(1-Math.exp(-5*dt));const s=TYPES[c.type];let q=null;t+=dt;
  if(moment&&moment.k!=='new'){const m=moment;F.slow=m.slow;if(t>m.d||m.k==='jump'&&t>.5&&!(c.airT>0)&&(m.g=(m.g||0)+dt)>.45){end();post.cut=true;return false}if(!m.s){m.s=true;post.cut=true}q={p:m.w,l:[c.x,c.y+.6,c.z],v:Math.min(m.v,2*Math.atan(3.3/Math.hypot(c.x-m.w[0],c.z-m.w[2]))*57.3)-ease(clamp(t/m.d))*5,b:m.b}}
  else if(moment){if(moment.wait){moment.wait=false;shot={...REVEAL[0]};t=0;post.cut=true}if(t>shot.d){if(++moment.i>=REVEAL.length){end();post.cut=true;return false}shot={...REVEAL[moment.i]};t=0;post.cut=true}const r=shot.f(clamp(t/shot.d),s);q={p:P(c,...r.p,c.yaw),l:P(c,...r.l,c.yaw),v:r.v,b:shot.b};q.l[1]=c.y+r.l[2]}
  else if(F.mode){for(let n=0;n<4;n++){if(!shot||t>shot.d||lost>.35){pick(c);post.cut=true}if(shot.w){const w=shot.w,x=c.x-w[0],z=c.z-w[2],d=Math.hypot(x,z);if(d>26&&x*c.vx+z*c.vz>0||d>75){t=99;continue}q={p:w,l:[c.x,c.y+.7,c.z],v:clamp(2*Math.atan(3.4/d)*57.3,9,62),b:shot.b}}else{const r=shot.f(clamp(t/shot.d),s);q={p:P(c,...r.p,yaw),l:P(c,...r.l,yaw),v:r.v,b:shot.b};q.l[1]=c.y+r.l[2]}
      const f=q.p[1]>c.y+6?1:hidden(c,q.p)?0:blocked(c.x,c.z,q.p[0],q.p[2],q.p[1]);if(f<1){if(t<dt*1.5){t=99;q=null;continue}lost+=dt}else lost=0;break}if(!q)return false}
  else{shot=null;return false}
  cam.position.set(...q.p);cam.lookAt(...q.l);cam.fov=cam.aspect<1?Math.min(85,q.v*1.45):q.v;cam.updateProjectionMatrix();F.lens=q.b;F.at=Math.hypot(q.p[0]-c.x,q.p[1]-c.y-.6,q.p[2]-c.z);return true}
export const showing=()=>!!(moment&&moment.k==='new');
export const film=()=>F.mode||!!(moment&&moment.k==='new');
