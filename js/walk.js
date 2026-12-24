// How people get about on foot: along the pavement, round the corner on the same side, and over the road only at a zebra,
// when the light or the traffic lets them.
import {W,edgesNear,edgeAt,buildingAt,near,zebras,redLeft,terrain,wrap,damp} from './core.js';
const P={},R=Math.random;
// a street with a pavement
const street=e=>e.c<5&&!(e.f&3);
// is this spot on asphalt meant for cars? Courtyard lanes do not count: the pavement runs across them
export function carRoad(x,z,g=.15){for(const e of edgesNear(x,z,26)){if(e.c===5||e.f&2)continue;for(let i=1;i<e.p.length;i++){const a=e.p[i-1],b=e.p[i],dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1)));if(Math.hypot(a[0]+dx*t-x,a[1]+dz*t-z)<e.w/2+g)return true}}return false}
const clear=(ax,az,bx,bz)=>{const n=Math.ceil(Math.hypot(bx-ax,bz-az)/.6);for(let i=1;i<=n;i++)if(carRoad(ax+(bx-ax)*i/n,az+(bz-az)*i/n))return false;return true};
const offset=(q,e)=>e.w/2+(e.c<4?.8+q.o*1.7:.6+q.o*.9);
const spot=(e,s,side,off)=>{edgeAt(e,s,P);return[P.x-P.dz*side*off,P.z+P.dx*side*off]};
// the pavement point at s: nearer the kerb if a house is in the way, nothing if there is no room
function pave(q,e,s,side){for(const o of[offset(q,e),e.w/2+.5]){const p=spot(e,s,side,o);if(!buildingAt(p[0],p[1])&&!carRoad(p[0],p[1]))return p}return null}
// put someone on the nearest pavement
export function join(q,max=60){let best=null,bd=max;for(const e of edgesNear(q.x,q.z,max)){if(!street(e)||e.len<4)continue;for(let i=1;i<e.p.length;i++){const a=e.p[i-1],b=e.p[i],dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((q.x-a[0])*dx+(q.z-a[1])*dz)/(dx*dx+dz*dz||1))),s=e.cum[i-1]+t*(e.cum[i]-e.cum[i-1]);if(Math.hypot(a[0]+dx*t-q.x,a[1]+dz*t-q.z)>bd+e.w/2+4)continue;for(const side of[1,-1]){const c=spot(e,s,side,offset(q,e));if(Math.hypot(c[0]-q.x,c[1]-q.z)>bd+3)continue;const p=pave(q,e,s,side),d=p?Math.hypot(p[0]-q.x,p[1]-q.z):1e9;if(d<bd){bd=d;best={e,s,side,p}}}}}
  if(!best)return false;Object.assign(q,{e:best.e,s:best.s,side:best.side,dir:q.dir||(R()<.5?1:-1),v:q.v||1.3,path:[{x:best.p[0],z:best.p[1]}]});return true}
// a zebra whose near end is here. The far end is where the asphalt stops; over a dual road it may take two zebras in a row
function over(z,i){const a=z.p[i],b=z.p[1-i],L=Math.hypot(b[0]-a[0],b[1]-a[1]),dx=(b[0]-a[0])/L,dz=(b[1]-a[1])/L,out=(p,s)=>{for(let k=.2;k<7;k+=.4){const x=p[0]+dx*s*k,y=p[1]+dz*s*k;if(!carRoad(x,y))return buildingAt(x,y)?null:[x,y]}return null},A=out(a,-1),B=out(b,1);return A&&B?{A,B,dx,dz,L:Math.hypot(B[0]-A[0],B[1]-A[1])}:null}
// the light that stops the cars here, if there is one: [junction, street]
function lamps(z){if(z.sig!==undefined)return z.sig;z.sig=null;const x=(z.p[0][0]+z.p[1][0])/2,y=(z.p[0][1]+z.p[1][1])/2;let bd=8;for(const e of edgesNear(x,y,20)){if(e.c>4||e.f&2)continue;for(const i of[e.a,e.b]){const n=W.nodes[i];if(!n.sig||Math.hypot(n.x-x,n.z-y)>28)continue;for(let s=0;s<=Math.min(30,e.len);s+=1.5){edgeAt(e,i===e.a?s:e.len-s,P);const d=Math.hypot(P.x-x,P.z-y);if(d<bd){bd=d;z.sig=[n,e]}}}}return z.sig}
function zebra(q,x,z,must){let hit=null,bd=must?6:7;near(zebras,16,x,z,8,c=>{if(c===q.lz||hit&&hit.c===c)return;for(const i of[0,1]){const d=Math.hypot(c.p[i][0]-x,c.p[i][1]-z);if(d<bd){bd=d;hit={c,i}}}});if(!hit)return false;const o=over(hit.c,hit.i);if(!o||must&&o.dx*must.dx+o.dz*must.dz<.7)return false;
  q.lz=hit.c;if(!must&&R()>.45)return false;if(!clear(x,z,o.A[0],o.A[1]))return false;
  const a=(R()-.5)*2,mx=-o.dz*a,mz=o.dx*a,sx=carRoad(o.A[0]+mx,o.A[1]+mz)||carRoad(o.B[0]+mx,o.B[1]+mz)?0:1;q.path.push({x:o.A[0]+mx*sx,z:o.A[1]+mz*sx,go:hit.c,L:o.L},{x:o.B[0]+mx*sx,z:o.B[1]+mz*sx,on:hit.c,o});return true}
// round the corner: the next street on the same hand
function corner(q,x,z){let e=q.e,n=q.dir>0?e.b:e.a,side=q.side;for(let hop=0;hop<5;hop++){const N=W.nodes[n],out=(f)=>{const d=f.a===n?1:-1;edgeAt(f,d>0?Math.min(1.5,f.len):Math.max(0,f.len-1.5),P);return[P.dx*d,P.dz*d,d]};
    const[ox,oz,d0]=out(e),sg=side*d0,t0=Math.atan2(oz,ox);let f=null,bt=9;for(const g of N.e){if(g===e||g.c>4||g.f&2)continue;const[gx,gz]=out(g);let t=(Math.atan2(gz,gx)-t0)*sg;t=((t%6.2832)+6.2832)%6.2832;if(t<bt){bt=t;f=g}}
    if(!f||f.f&1)return false;const d=f.a===n?1:-1,ns=-sg*d;for(let s=0;s<=Math.min(f.len,32);s++){const k=d>0?s:f.len-s,p=pave(q,f,k,ns);if(!p)continue;if(clear(x,z,p[0],p[1])){Object.assign(q,{e:f,s:k,dir:d,side:ns});q.path.push({x:p[0],z:p[1]});return true}if(s>24)break}
    if(f.len>32)return false;e=f;n=d>0?f.b:f.a;side=ns}return false}
// the next few steps
function plan(q,cars){const x=q.x,z=q.z;q.path=[];if(!q.e)return join(q);if(zebra(q,x,z))return true;const e=q.e,left=q.dir>0?e.len-q.s:q.s;let last=null;for(let k=1;k<=Math.min(5,left);k++){const s=q.s+q.dir*k,p=pave(q,e,s,q.side);if(!p||!clear(last?last.x:x,last?last.z:z,p[0],p[1]))break;last={x:p[0],z:p[1],s}}
  if(last&&(left>5||Math.abs(last.s-q.s)>1.5)){q.s=last.s;q.path.push(last);q.turns=0;return true}
  if(left<34&&corner(q,x,z)){q.turns=0;return true}q.dir*=-1;q.lz=null;q.turns=(q.turns||0)+1;return false}
// may I go? At a light, only when the cars have red for long enough; otherwise when nobody is about to arrive
function free(q,w,cars){const l=lamps(w.go);if(l&&redLeft(...l)<w.L/(q.v*1.25)*.7)return false;const b=q.path[1],mx=(w.x+b.x)/2,mz=(w.z+b.z)/2;for(const c of cars){const dx=mx-c.x,dz=mz-c.z,d=Math.hypot(dx,dz);if(d>60)continue;const v=(c.vx*dx+c.vz*dz)/(d||1);if(v>1.5&&(d-w.L/2)/v<(l?1.5:3.5))return false;if(d<w.L/2+1&&Math.hypot(c.vx,c.vz)>.6)return false}return true}
export function stepWalk(q,dt,cars){q.o??=R();q.on=false;q.wait=q.wait||0;
  if(q.mate){const m=q.mate;if(m.gone||m.down>0||m.flee>0||m.cower>0||Math.hypot(m.x-q.x,m.z-q.z)>9){q.mate=null;q.path=null;join(q)}else{const h=m.hand||1,s=Math.sin(m.yaw),k=Math.cos(m.yaw);let x=m.x-k*.68*h,z=m.z+s*.68*h;if(!m.on&&carRoad(x,z)||buildingAt(x,z)){x=m.x-s*.75;z=m.z-k*.75}q.on=m.on;q.wait=m.wait;move(q,x,z,Math.min(m.on||m.wait?2.2:q.v*1.5,Math.hypot(x-q.x,z-q.z)*2.5),dt);if(q.amp<.12)q.yaw+=wrap(m.yaw-q.yaw)*Math.min(1,dt*4);return}}
  if(!q.path||!q.path.length){for(let i=0;i<2&&!plan(q,cars);i++);if(q.turns>5){q.turns=0;q.rest=4+R()*6;q.boxed=true}if(!q.path.length){q.amp=damp(q.amp,0,6,dt);if(!q.e)q.gone=true;return}}
  if(q.rest>0){q.rest-=dt;q.amp=damp(q.amp,0,6,dt);return}
  const w=q.path[0],d=Math.hypot(w.x-q.x,w.z-q.z);if(w.on)q.on=true;
  if(d<.3){if(w.go){const b=q.path[1];q.wait+=dt;if(free(q,w,cars)&&q.wait>.4+q.o*.5){q.wait=0;q.path.shift();q.on=true}else{q.amp=damp(q.amp,0,8,dt);q.yaw+=wrap(Math.atan2(b.x-q.x,b.z-q.z)-q.yaw)*Math.min(1,dt*5);q.zeb=w.go;if(q.wait>28){q.wait=0;q.path=[];q.zeb=null;join(q)}}return}
    q.path.shift();if(w.on){q.zeb=null;if(!q.path.length&&!zebra(q,q.x,q.z,w.o)){q.dir=0;join(q)}}return}
  q.wait=0;if(w.on)q.zeb=w.on;move(q,w.x,w.z,q.v*(w.on?1.25:1),dt)}
function move(q,x,z,v,dt){const dx=x-q.x,dz=z-q.z,d=Math.hypot(dx,dz);const s=Math.min(d,v*dt);if(d>.02&&v>.15){q.x+=dx/d*s;q.z+=dz/d*s;q.yaw+=wrap(Math.atan2(dx,dz)-q.yaw)*Math.min(1,dt*7);const u=s/dt;q.amp=damp(q.amp,u>2.4?1:.64,5,dt);q.phase+=dt*(3.2+Math.min(u,3.4)*1.75);q.mode=q.phone&&!q.on?3:0}else q.amp=damp(q.amp,0,8,dt)}
// someone new on the pavement near this spot, or nothing
export function place(q,x,z){q.o??=R();q.x=x;q.z=z;q.dir=R()<.5?1:-1;if(!join(q,45))return false;const p=q.path[0];q.x=p.x;q.z=p.z;q.path=[];edgeAt(q.e,q.s,P);q.yaw=Math.atan2(P.dx*q.dir,P.dz*q.dir);q.hand=-1*q.side*q.dir;return true}
// where a driver has to stop for people at a zebra: metres ahead, or nothing
export function giveWay(c,peds){let best=1e9;const s=Math.sin(c.yaw),k=Math.cos(c.yaw);for(const q of peds){const b=q.zeb;if(!b||q.gone||q.down>0||q.flee>0)continue;const[a,e]=b.p,ax=a[0]-c.x,az=a[1]-c.z;if(ax*ax+az*az>3600)continue;const dx=e[0]-a[0],dz=e[1]-a[1],D=s*dz-k*dx;if(Math.abs(D)<1e-3)continue;const f=(ax*dz-az*dx)/D,u=(ax*k-az*s)/D;if(f<1||f>38||u<-.12||u>1.12)continue;
    if(!q.on){if(lamps(b)||f<c.v*c.v/7+4)continue}else{const L=Math.hypot(dx,dz),t=((q.x-a[0])*dx+(q.z-a[1])*dz)/(L*L),to=q.path&&q.path[0]&&((q.path[0].x-q.x)*dx+(q.path[0].z-q.z)*dz)>0?1:-1;if((t-u)*to*L>2.4)continue}
    best=Math.min(best,f)}return best}
