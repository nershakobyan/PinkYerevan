// World data: terrain heights, bridges, collision walls, road graph, routing.
import {applyLooks} from './facades.js';
export const clamp=(v,a=0,b=1)=>v<a?a:v>b?b:v, lerp=(a,b,t)=>a+(b-a)*t, sstep=(a,b,v)=>{v=clamp((v-a)/(b-a));return v*v*(3-2*v)};
export const TAU=Math.PI*2, wrap=a=>{a=(a+Math.PI)%TAU;return a<0?a+Math.PI:a-Math.PI}, damp=(a,b,k,dt)=>lerp(a,b,1-Math.exp(-k*dt));
export const rng=s=>()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
export const pick=(a,r=Math.random)=>a[r()*a.length|0];
export const W={buildings:[],nodes:[],edges:[],names:[],decks:[],landmarks:{}};
const undelta=a=>{const o=[];let x=0,z=0;for(let i=0;i<a.length;i+=2){x+=a[i];z+=a[i+1];o.push([x/10,z/10])}return o};

export async function load(progress){
  const files={terrain:491,horizon:80,roads:2065,buildings:880,looks:79,land:75,trees:393,paths:138,ground:763,far:426,biz:250},tot=Object.values(files).reduce((a,b)=>a+b)*1024;let got=0;
  const out={};
  await Promise.all(Object.keys(files).map(async k=>{
    const r=await fetch(`data/${k}.json`);if(!r.ok)throw Error(`Could not load data/${k}.json`);
    if(!r.body){out[k]=await r.json();return}
    const rd=r.body.getReader(),parts=[];for(;;){const{done,value}=await rd.read();if(done)break;parts.push(value);got+=value.length;progress(Math.min(1,got/tot))}
    out[k]=JSON.parse(await new Blob(parts).text());
  }));
  // terrain
  const [t,...rows]=out.terrain,[g,...gr]=out.ground;
  // W is the whole city on a 24 m grid; W.C is the centre, which has its own 12 m grid and is always loaded
  Object.assign(W,{x0:g.x0,z0:g.z0,step:g.step,nx:g.nx,nz:g.nz,base:t.base,tile:g.tile,far:out.far,biz:out.biz});W.x1=W.x0+(W.nx-1)*W.step;W.z1=W.z0+(W.nz-1)*W.step;
  W.H=new Float32Array(W.nx*W.nz);gr.forEach((r,j)=>{let v=0;r.forEach((d,i)=>W.H[j*W.nx+i]=(v+=d)/10)});
  const cn=(g.core[2]-g.core[0])/t.step+1,C=W.C={x0:t.x0,z0:t.z0,step:t.step,nx:cn,nz:t.nz,x1:g.core[2],z1:g.core[3],H:new Float32Array(cn*t.nz)};rows.forEach((r,j)=>{for(let i=0;i<cn;i++)C.H[j*cn+i]=r[i]/10});
  {const h=C.H,m=(a,b,c)=>h[b]=(h[a]+h[c])/2,e=(C.nz-1)*cn;for(let i=1;i<cn-1;i+=2){m(i-1,i,i+1);m(e+i-1,e+i,e+i+1)}for(let j=1;j<C.nz-1;j+=2)for(const k of[0,cn-1])m((j-1)*cn+k,j*cn+k,(j+1)*cn+k)} // no gap along the seam
  W.horizon=out.horizon;W.land=out.land.map(([t,...r])=>({t,rings:r.map(undelta)}));
  W.trees=out.trees.flat();W.paths=out.paths.map(([t,p])=>({t,p:undelta(p)}));
  W.trees=W.trees.filter(([x,z])=>Math.hypot(x/10,z/10-5)>76); // the real square is open stone, without trees
  // roads
  const [n,no,...ed]=out.roads;W.names=n.names;W.nodes=no.nodes.map(([x,z,h])=>({x:x/10,z:z/10,h:h/10,e:[]}));
  W.edges=ed.map(([a,b,c,o,w,nm,f,p],id)=>{
    const pts=undelta(p),cum=[0];for(let i=1;i<pts.length;i++)cum.push(cum[i-1]+Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]));
    const e={id,a,b,c,o,w,nm,f,p:pts,cum,len:cum.at(-1)};return e}).filter(e=>e.len>.3);
  W.edges.forEach((e,i)=>{e.id=i;W.nodes[e.a].e.push(e);W.nodes[e.b].e.push(e)});
  // biggest connected component, for spawns and routes
  const seen=new Map();let best=0,bi=-1;
  W.nodes.forEach((n,i)=>{if(seen.has(i))return;let c=0,st=[i];seen.set(i,i);while(st.length){const k=st.pop();c++;for(const e of W.nodes[k].e){const o=e.a===k?e.b:e.a;if(!seen.has(o)){seen.set(o,i);st.push(o)}}}if(c>best){best=c;bi=i}});
  W.nodes.forEach((n,i)=>n.main=seen.get(i)===bi);
  W.nodes.forEach(n=>n.tk=tileKey(n.x,n.z));W.edges.forEach(e=>{e.main=W.nodes[e.a].main;const m=edgeAt(e,e.len/2);e.tk=tileKey(m.x,m.z);hashLine(eGrid,40,e,e.p)});
  for(const e of W.edges)if(e.f&1)addBridge(e);
  for(const e of W.edges)if(e.f&1)addRails(e);
  W.trees=W.trees.filter(([x,z])=>!onRoad(x/10,z/10,.4));
  // buildings
  const look=applyLooks(out.looks);W.buildings=out.buildings.map((r,id)=>makeB(r,id,look)).filter(b=>b.st>=0&&(b.sp||Math.hypot(b.x+4,b.z-6)>30)); // the middle of Republic Square is open
  W.solid=b=>{for(const r of b.rings)for(let i=0;i<r.length;i++){const p=r[i],q=r[(i+1)%r.length];addWall(p[0],p[1],q[0],q[1],b.lo-8,b.top)}};
  for(const b of W.buildings)if(b.sp!=='memorial')hashB(b);
}


const makeB=(row,id,look)=>{const[st,h,fl,seed,sp,name,...r]=row;
    const rings=r.map(undelta);let lo=1e9,hi=-1e9,x=0,z=0;for(const p of rings[0]){const g=terrain(p[0],p[1]);lo=Math.min(lo,g);hi=Math.max(hi,g);x+=p[0];z+=p[1]}
    const k=rings[0].length,b={id,st,h:h/10,fl,seed,sp,name,rings,x:x/k,z:z/k,lo,y0:lerp(lo,hi,.6)};look(id,b);b.top=b.y0+b.h;if(sp)W.landmarks[sp]=b;return b};
function hashB(b){let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;for(const p of b.rings[0]){x0=Math.min(x0,p[0]);x1=Math.max(x1,p[0]);z0=Math.min(z0,p[1]);z1=Math.max(z1,p[1])}
  for(let i=Math.floor(x0/40);i<=Math.floor(x1/40);i++)for(let j=Math.floor(z0/40);j<=Math.floor(z1/40);j++)push(bGrid,i,j,b)}
// ---- tiles around the centre. A tile's walls, posts and houses are noted down, so they can be taken out again
export const tileKey=(x,z)=>{const C=W.C;return x>C.x0&&x<C.x1&&z>C.z0&&z<C.z1?'c':Math.floor((x-C.x0)/W.tile)+'_'+Math.floor((z-C.z0)/W.tile)};
let REC=null;export const noting=(list,fn)=>{const o=REC;REC=list;try{return fn()}finally{REC=o}};
export function forget(list){for(let i=0;i<list.length;i+=3){const m=list[i],k=list[i+1],a=m.get(k);if(!a)continue;const n=a.indexOf(list[i+2]);if(n>=0)a.splice(n,1);if(!a.length)m.delete(k)}list.length=0}
export const undeltas=undelta;
export function* tileHouses(D,id0,note){const look=applyLooks([{names:[],colours:[]}]),lk=new Map(D.l.map(r=>[r[0],r]));const out=[];for(let i=0;i<D.b.length;i++){const b=makeB(D.b[i],id0+i,(id,b)=>look.row(lk.get(i),b));out.push(b);noting(note,()=>{hashB(b);W.solid(b)});if(i%60===59)yield}return out}
// ---- spatial hashes
const wGrid=new Map(),eGrid=new Map(),bGrid=new Map(),dGrid=new Map(),cGrid=new Map();
const key=(i,j)=>i*10007+j, push=(m,i,j,v)=>{const k=key(i,j);let a=m.get(k);if(!a)m.set(k,a=[]);if(a.at(-1)!==v){a.push(v);REC&&REC.push(m,k,v)}};
function hashLine(g,s,v,pts){for(let i=1;i<pts.length;i++){const[a,b]=pts[i-1],[c,d]=pts[i],n=Math.ceil(Math.hypot(c-a,d-b)/(s*.4))||1;for(let k=0;k<=n;k++){const ii=Math.floor(lerp(a,c,k/n)/s),jj=Math.floor(lerp(b,d,k/n)/s);const kk=key(ii,jj);let l=g.get(kk);if(!l)g.set(kk,l=[]);if(!l.includes(v)){l.push(v);REC&&REC.push(g,kk,v)}}}}
export function addWall(ax,az,bx,bz,y0,y1){hashLine(wGrid,16,{ax,az,bx,bz,y0,y1},[[ax,az],[bx,bz]])}
export function addPost(x,z,r,ref){const p={x,z,r,ref,on:true};push(cGrid,Math.floor(x/16),Math.floor(z/16),p);return p}
export function near(g,s,x,z,r,f){const a=Math.floor((x-r)/s),b=Math.floor((x+r)/s),c=Math.floor((z-r)/s),d=Math.floor((z+r)/s);for(let i=a;i<=b;i++)for(let j=c;j<=d;j++){const l=g.get(key(i,j));if(l)for(const v of l)f(v)}}
// zebra crossings, by place
export const zebras=new Map();export function hashZebra(p){const a=p.p[0],b=p.p.at(-1),z={p:[a,b]};for(const q of z.p)push(zebras,Math.floor(q[0]/16),Math.floor(q[1]/16),z)}
export const posts=(x,z,r,f)=>near(cGrid,16,x,z,r,f);

const grid=(G,x,z)=>{const s=G.step;let u=clamp((x-G.x0)/s,0,G.nx-1.001),v=clamp((z-G.z0)/s,0,G.nz-1.001);const i=u|0,j=v|0;u-=i;v-=j;const n=G.nx,k=j*n+i,H=G.H;
  return u+v<1?H[k]+(H[k+1]-H[k])*u+(H[k+n]-H[k])*v:H[k+n+1]+(H[k+n]-H[k+n+1])*(1-u)+(H[k+1]-H[k+n+1])*(1-v)};
export function terrain(x,z){const C=W.C;return C&&x>=C.x0&&x<=C.x1&&z>=C.z0&&z<=C.z1?grid(C,x,z):grid(W,x,z)}
// deck: a sloped strip you can drive on, above the terrain
export function addDeck(ax,az,ay,bx,bz,by,hw){const L=Math.hypot(bx-ax,bz-az),d={ax,az,ay,by,hw,L,dx:(bx-ax)/L,dz:(bz-az)/L};W.decks.push(d);
  const n=Math.ceil(L/12),m=Math.ceil(hw/12);for(let i=0;i<=n;i++)for(let k=-m;k<=m;k++){const t=i/n*L,o=k/m*hw;push(dGrid,Math.floor((ax+d.dx*t-d.dz*o)/24),Math.floor((az+d.dz*t+d.dx*o)/24),d)}return d}
function addBridge(e){const A=W.nodes[e.a],B=W.nodes[e.b],hw=e.w/2+1.7;e.y=s=>lerp(A.h,B.h,s/e.len);
  for(let i=1;i<e.p.length;i++){const p=e.p[i-1],q=e.p[i],a=e.y(e.cum[i-1]),b=e.y(e.cum[i]);addDeck(p[0],p[1],a,q[0],q[1],b,hw);}}
// railings in short pieces; none where another street at the same height joins or crosses
function addRails(e){const hw=e.w/2+1.7,N=Math.ceil(e.len/6),o={},t={};e.rail=[];const open=(x,z,y)=>{for(const f of edgesNear(x,z,30)){if(f===e||f.c>4||f.f&2)continue;for(let i=1;i<f.p.length;i++){const a=f.p[i-1],b=f.p[i],dx=b[0]-a[0],dz=b[1]-a[1],k=clamp(((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1));if(Math.hypot(a[0]+dx*k-x,a[1]+dz*k-z)<f.w/2+.7&&Math.abs((f.f&1?f.y(f.cum[i-1]+k*(f.cum[i]-f.cum[i-1])):terrain(x,z))-y)<2.4)return true}}return false};
  for(let i=0;i<N;i++){edgeAt(e,i/N*e.len,o);edgeAt(e,(i+1)/N*e.len,t);const a=e.y(i/N*e.len),b=e.y((i+1)/N*e.len);for(const s of[-1,1]){const x=o.x-o.dz*hw*s,z=o.z+o.dx*hw*s,u=t.x-t.dz*hw*s,v=t.z+t.dx*hw*s;if([0,.5,1].some(k=>open(lerp(x,u,k),lerp(z,v,k),lerp(a,b,k))))continue;e.rail[i*2+(s>0?1:0)]=1;addWall(x,z,u,v,Math.min(a,b)-1.2,Math.max(a,b)+1.1)}}}
const inPoly=(x,z,r)=>{let c=false;for(let i=0,j=r.length-1;i<r.length;j=i++){const a=r[i],b=r[j];if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])c=!c}return c};
export function buildingAt(x,z){const l=bGrid.get(key(Math.floor(x/40),Math.floor(z/40)));if(l)for(const b of l)if(inPoly(x,z,b.rings[0])){let h=false;for(let i=1;i<b.rings.length;i++)if(inPoly(x,z,b.rings[i]))h=true;if(!h)return b}return null}
// traffic lights: 0 go, 1 wait, 2 stop. The clock is shared, so all players see the same lights
export const light=(n,e)=>{if(!n.sig)return 0;const t=Date.now()/1000%26,g=n.sig(e)?(t+13)%26:t;return g<10.5?0:g<12.5?1:2};// seconds of red that are left for the cars of street e, 0 while they may drive
export const redLeft=(n,e)=>{const t=Date.now()/1000%26,g=n.sig(e)?(t+13)%26:t;return g<12.5?0:26-g};light.now=()=>{const t=Date.now()/1000%26;return[10.5,12.5,13,23.5,25.5].filter(q=>t>q).length+'x'};
// height of whatever is under a point at height y
// a room high above the city has its own floor
export const ROOM={on:false,y:0};
export function ground(x,z,y=1e9){if(ROOM.on&&y>ROOM.y-2&&y<ROOM.y+6.5)return ROOM.y;
  let g=terrain(x,z);const l=dGrid.get(key(Math.floor(x/24),Math.floor(z/24)));
  if(l)for(const d of l){const rx=x-d.ax,rz=z-d.az,t=rx*d.dx+rz*d.dz,o=-rx*d.dz+rz*d.dx;if(t>=-.6&&t<=d.L+.6&&Math.abs(o)<=d.hw){const h=lerp(d.ay,d.by,clamp(t/d.L));if(h>g&&h<=y+1.1)g=h}}
  if(y<1e8&&y>g+3){const b=buildingAt(x,z);if(b&&y>b.top-1.4&&b.top>g)g=b.top}
  return g}
// push a circle out of walls; returns contact normal and depth
export function collide(x,z,r,y,out){out.hit=false;out.x=x;out.z=z;out.nx=out.nz=0;
  for(let it=0;it<2;it++)near(wGrid,16,out.x,out.z,r,w=>{if(y>w.y1-.4||y+1.2<w.y0)return;const dx=w.bx-w.ax,dz=w.bz-w.az,t=clamp(((out.x-w.ax)*dx+(out.z-w.az)*dz)/(dx*dx+dz*dz||1)),px=out.x-w.ax-dx*t,pz=out.z-w.az-dz*t,d=Math.hypot(px,pz);
    if(d<r&&d>1e-5){const k=(r-d)/d;out.x+=px*k;out.z+=pz*k;out.nx=px/d;out.nz=pz/d;out.hit=true}});
  return out}
export function blocked(ax,az,bx,bz,y=null){const L=Math.hypot(bx-ax,bz-az),n=Math.ceil(L/8)||1;let best=1;const seen=new Set();
  for(let i=0;i<=n;i++)near(wGrid,16,lerp(ax,bx,i/n),lerp(az,bz,i/n),2,w=>{if(seen.has(w))return;seen.add(w);if(y!==null&&(y>w.y1||y<w.y0))return;const rx=bx-ax,rz=bz-az,sx=w.bx-w.ax,sz=w.bz-w.az,q=rx*sz-rz*sx;if(Math.abs(q)<1e-9)return;const t=((w.ax-ax)*sz-(w.az-az)*sx)/q,u=((w.ax-ax)*rz-(w.az-az)*rx)/q;if(t>0&&t<best&&u>=0&&u<=1)best=t});return best}

// first wall along a 3D ray
export function rayWall(ax,ay,az,dx,dy,dz,max){let best=null,bt=max;const seen=new Set(),n=Math.ceil(max/8);for(let i=0;i<=n;i++){const s=i*8;if(s-8>bt)break;near(wGrid,16,ax+dx*s,az+dz*s,5,w=>{if(seen.has(w))return;seen.add(w);const sx=w.bx-w.ax,sz=w.bz-w.az,q=dx*sz-dz*sx;if(Math.abs(q)<1e-9)return;const t=((w.ax-ax)*sz-(w.az-az)*sx)/q,u=((w.ax-ax)*dz-(w.az-az)*dx)/q;if(t<=0||t>=bt||u<0||u>1)return;const y=ay+dy*t;if(y<w.y0||y>w.y1)return;const l=Math.hypot(sx,sz)||1,k=q>0?-1:1;bt=t;best={t,nx:sz/l*k,nz:-sx/l*k}})}return best}

// ---- road helpers
export function edgeAt(e,s,o={}){s=clamp(s,0,e.len);let i=1;while(i<e.cum.length-1&&e.cum[i]<s)i++;const a=e.p[i-1],b=e.p[i],L=e.cum[i]-e.cum[i-1]||1,t=(s-e.cum[i-1])/L;o.x=lerp(a[0],b[0],t);o.z=lerp(a[1],b[1],t);o.dx=(b[0]-a[0])/L;o.dz=(b[1]-a[1])/L;return o}
export function nearestRoad(x,z,maxC=4,rad=90,main=true){let best=null,bd=1e9;for(const R of[20,rad,rad*4]){near(eGrid,40,x,z,R,e=>{if(e.c>maxC||main&&!e.main)return;for(let i=1;i<e.p.length;i++){const a=e.p[i-1],b=e.p[i],dx=b[0]-a[0],dz=b[1]-a[1],t=clamp(((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1)),d=Math.hypot(a[0]+dx*t-x,a[1]+dz*t-z);if(d<bd){bd=d;best={e,d,s:e.cum[i-1]+t*(e.cum[i]-e.cum[i-1]),x:a[0]+dx*t,z:a[1]+dz*t,dx,dz}}}});if(best&&bd<R)break}
  if(best){const L=Math.hypot(best.dx,best.dz)||1;best.dx/=L;best.dz/=L}return best}
// is this spot on asphalt? g = extra room, skip = kinds of road that do not count (1 bridge, 2 tunnel)
export function onRoad(x,z,g=.3,skip=2){for(const e of edgesNear(x,z,26))if(!(e.f&skip))for(let i=1;i<e.p.length;i++){const a=e.p[i-1],b=e.p[i],dx=b[0]-a[0],dz=b[1]-a[1],t=clamp(((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1));if(Math.hypot(a[0]+dx*t-x,a[1]+dz*t-z)<e.w/2+(e.c===5?Math.min(g,.3):g))return true}return false}
export function edgesNear(x,z,r){const s=new Set();near(eGrid,40,x,z,r,e=>s.add(e));return[...s]}
const cost=e=>e.len*[.7,.75,.85,1,1.25,2.4][e.c]+(e.f&2&&e.c>2?900:0);
// the bends of a street between two places on it, in driving order
const part=(e,s,t)=>{const l=[];for(let i=0;i<e.p.length;i++)if(e.cum[i]>Math.min(s,t)+.5&&e.cum[i]<Math.max(s,t)-.5)l.push(e.p[i]);return s<=t?l:l.reverse()};
// A* over the street graph -> list of [x,z]; anyDir lets pursuers ignore one-ways
export function route(ax,az,bx,bz,anyDir=false){
  const A=nearestRoad(ax,az,5),B=nearestRoad(bx,bz,5);if(!A||!B)return[[ax,az],[bx,bz]];
  if(A.e===B.e)return[[A.x,A.z],...part(A.e,A.s,B.s),[B.x,B.z]];
  const N=W.nodes,g=new Map(),from=new Map(),heap=[],done=new Set(),h=i=>Math.hypot(N[i].x-B.x,N[i].z-B.z)*.68;
  const add=(i,c,f)=>{if(c<(g.get(i)??1e9)){g.set(i,c);from.set(i,f);heap.push([c+h(i),i]);let k=heap.length-1;while(k){const p=k-1>>1;if(heap[p][0]<=heap[k][0])break;[heap[p],heap[k]]=[heap[k],heap[p]];k=p}}};
  const pop=()=>{const r=heap[0],l=heap.pop();if(heap.length){heap[0]=l;let k=0;for(;;){let c=2*k+1;if(c>=heap.length)break;if(c+1<heap.length&&heap[c+1][0]<heap[c][0])c++;if(heap[k][0]<=heap[c][0])break;[heap[c],heap[k]]=[heap[k],heap[c]];k=c}}return r};
  add(A.e.b,cost(A.e)*(1-A.s/A.e.len),null);if(!A.e.o||anyDir)add(A.e.a,cost(A.e)*A.s/A.e.len,null);
  let end=-1;while(heap.length){const i=pop()[1];if(done.has(i))continue;done.add(i);if(i===B.e.a&&(true)||i===B.e.b&&(!B.e.o||anyDir)){end=i;break}
    for(const e of N[i].e){if(e.o&&e.a!==i&&!anyDir)continue;add(e.a===i?e.b:e.a,g.get(i)+cost(e)+3,{e,i})}}
  if(end<0)return anyDir?[[A.x,A.z],[B.x,B.z]]:route(ax,az,bx,bz,true);
  const legs=[];let st=end;for(let f;f=from.get(st);st=f.i)legs.push(f.e.b===st?f.e.p:[...f.e.p].reverse());
  legs.push(part(A.e,A.s,st===A.e.b?A.e.len:0));legs.unshift(part(B.e,end===B.e.a?0:B.e.len,B.s));
  const o=[[A.x,A.z]];for(const l of legs.reverse())for(const p of l){const q=o.at(-1);if(Math.hypot(p[0]-q[0],p[1]-q[1])>.5)o.push(p)}
  o.push([B.x,B.z]);return o}
export const routeLen=r=>{let s=0;for(let i=1;i<r.length;i++)s+=Math.hypot(r[i][0]-r[i-1][0],r[i][1]-r[i-1][1]);return s};
