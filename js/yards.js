// The low city outside the big streets: private houses with porches, verandas, tin roofs, gas pipes, street walls and gates,
// rows of garages and workshops, schools and shops, and the entrances of the apartment blocks.
import * as T from 'three';
import {W,rng,terrain,buildingAt,nearestRoad,onRoad,noting} from './core.js';
import {trim,KIND as TK} from './trim.js';
const C=v=>v.map(c=>new T.Color(c)),pick=(a,r)=>a[r()*a.length|0],mixC=new T.Color();
// what a wall is made of (photo layer): 0 rough blocks, 1 smooth tuff, 2 split stone, 3 concrete, 4 plaster
const TUFF=C(['#dba48e','#d3947a','#cf8f68','#b98474','#8d817c','#a3948b','#dcb493','#c79a82']),PLASTER=C(['#ded8cc','#d8cbb2','#cfb698','#cfc4b6','#c2c8bf','#d8bfae','#c5bfb6','#d3cab0']),GREY=C(['#bdb6ad','#a9a39c','#c9c0b2']);
const TIN=C(['#7c3b30','#8f4a3a','#9d9f9e','#878b8b','#4f6b58','#6d5145','#a4553f','#5d7383','#8b8780','#a19a90']),GATE=C(['#4c6b57','#3f5c78','#6d3b30','#5b5f63','#7f8f94','#2f4a3e','#8a6a48','#6a7d5b']),DOOR=C(['#6b4530','#54382a','#7c5a40','#4a4f54','#e8e4da','#5f3a2c']),PALE=C(['#f3ece0','#e9dfd0','#d9cabb','#f6f1e8']);
const DARK=new T.Color('#6f6965'),PIPE=new T.Color('#d2a93c'),IRON=new T.Color('#34383a'),STEP=new T.Color('#a9a29a'),EAVE=new T.Color('#fff6e8'),BRICK=new T.Color('#a5654d'),ROOFG=new T.Color('#8e8b88');
const HOUSE=10,SHED=11; // facade families; slots are described in facades.js
// ---- apartment blocks: each district was built in its own years from its own panels, whole neighbourhoods at a time
export const GLAZE=C(['#e9e4d8','#d6cdbd','#b9c6c4','#8fa3a8','#c79a7c','#a9785a','#d9c08a','#93a58c','#efece4','#c4bdb2']);
const SC=(k,c,t,end)=>({k,c,t:'#'+new T.Color(t).lerp(new T.Color('#b9ada0'),.42).getHexString(),end}); // sun-faded: design, wall, accent, what is on the blind end wall (0: windows)
const PLAN=[ // Nor Nork, Avan, Kanaker-Zeytun, Davtashen, Ajapnyak, Malatia-Sebastia, Shengavit, Erebuni are matched by name
  ['Nor Nork',[SC(12,'#d9d2c6','#b5674a',3),SC(12,'#d6d3cd','#5f8a92',3),SC(14,'#e0d4c0','#c98f55',1),SC(12,'#dcc9b4','#8c5a48',1)]],
  ['Avan',[SC(14,'#e2dacd','#c07a5c',1),SC(14,'#d8cfc4','#7f9a86',1),SC(13,'#e6dcc8','#b98a5e',0)]],
  ['Kanaker-Zeytun',[SC(13,'#dcae98','#a86450',0),SC(12,'#dfc3ae','#94604e',3),SC(14,'#d8d0c6','#b7825f',1)]],
  ['Davtashen',[SC(13,'#e8dcc6','#c08250',0),SC(13,'#dfd8cd','#a45f4c',0),SC(13,'#e4d2b8','#6f8f94',0),SC(14,'#ddd2c2','#d09a5a',1)]],
  ['Ajapnyak',[SC(13,'#dfb8a2','#b5705a',0),SC(12,'#dad4ca','#c79452',3),SC(12,'#d8c4b2','#7a8f9a',3),SC(14,'#e0d6c8','#ad6a56',1)]],
  ['Malatia-Sebastia',[SC(12,'#dcd5c8','#6d93a6',3),SC(12,'#e2d6bf','#cf9f4e',3),SC(14,'#d8cabb','#a8604c',1)]],
  ['Shengavit',[SC(14,'#d6d0c8','#8a9c8a',1),SC(12,'#dccfc0','#b4694f',3),SC(13,'#dcb6a0','#9a5f50',0)]],
  ['Erebuni',[SC(14,'#e0cfba','#c17f56',1),SC(12,'#d6cec4','#7d8f86',3)]]];
let zones=null;const zoneAt=(x,z)=>{if(!zones){zones=[];const H=W.biz?.[0];if(!H?.zones)return null;const s=H.zones.map(()=>[]);for(let i=1;i<W.biz.length;i+=3)s[W.biz[i][11]].push(W.biz[i]);zones=new Map;s.forEach((l,k)=>{for(const q of l){const c=Math.floor(q[2]/400)*999+Math.floor(q[3]/400),m=zones.get(c)||{};m[k]=(m[k]||0)+1;zones.set(c,m)}});for(const[c,m]of zones)zones.set(c,+Object.keys(m).sort((a,b)=>m[b]-m[a])[0]);zones.names=H.zones}
  if(!zones.names)return null;const i=Math.floor(x/400),j=Math.floor(z/400);for(let r=0;r<5;r++)for(let a=-r;a<=r;a++)for(let b=-r;b<=r;b++){if(Math.max(Math.abs(a),Math.abs(b))!==r)continue;const v=zones.get((i+a)*999+j+b);if(v!==undefined)return zones.names[v]}return null};
export function scheme(b){if(b.kk!==undefined)return b.kk;b.kk=null;const s=b.lk?.s,C0=W.C;if(b.sp||s!==5&&s!==4||b.x>C0.x0&&b.x<C0.x1&&b.z>C0.z0&&b.z<C0.z1)return null;const r=rng(Math.floor(b.x/260)*7919+Math.floor(b.z/260)*104729);r();const n=zoneAt(b.x,b.z),P=PLAN.find(p=>p[0]===n)?.[1];if(!P||s===4&&(b.fl!==5||r()>.34))return null;if(s===4)r();return b.kk=P[r()*P.length|0]}
// a box standing on the wall frame: a along the wall, o out from it
function frame(p,tx,tz,nx,nz,sd){const P=(a,o)=>[p[0]+tx*a+nx*o,p[1]+tz*a+nz*o];
  const quad=(Q,A,y0,y1,E,y2,y3,n,c,S,us,vb=2)=>{const vt=vb+(y1-y0)/3;Q.q(Q.v(A[0],y0,A[1],n[0],n[1],n[2],0,vb,S,1,sd,0,c),Q.v(A[0],y1,A[1],n[0],n[1],n[2],0,vt,S,1,sd,0,c),Q.v(E[0],y3,E[1],n[0],n[1],n[2],us,vt,S,1,sd,0,c),Q.v(E[0],y2,E[1],n[0],n[1],n[2],us,vb,S,1,sd,0,c))};
  const box=(Q,a0,a1,o0,o1,y0,y1,c,S=6.2,under,vb)=>{const A=P(a0,o1),B=P(a1,o1),D=P(a1,o0),E=P(a0,o0),L=a1-a0,d=o1-o0;quad(Q,A,y0,y1,B,y0,y1,[nx,0,nz],c,S,L/3,vb);quad(Q,E,y0,y1,A,y0,y1,[-tx,0,-tz],c,S,d/3,vb);quad(Q,B,y0,y1,D,y0,y1,[tx,0,tz],c,S,d/3,vb);
    const f=(y,u)=>{const v=[E,D,B,A].map((q,k)=>Q.v(q[0],y,q[1],0,u,0,k%3?L/3:0,2+(k>1?d/3:0),S,1,sd,0,c));u<0?Q.q(v[0],v[1],v[2],v[3]):Q.q(v[0],v[3],v[2],v[1])};f(y1,1);if(under)f(y0,-1)};
  // small parts are copies of one block, drawn only close by; a strip shows its face and top
  const bit=(a0,a1,o0,o1,y0,y1,c)=>{const q=P((a0+a1)/2,(o0+o1)/2);trim(TK.cube,q[0],y0,q[1],nx,nz,a1-a0,y1-y0,o1-o0,c)},strip=(Q,a0,a1,o1,y0,y1,c,S=6.2,vb,o0=0)=>{const A=P(a0,o1),B=P(a1,o1),L=(a1-a0)/3;quad(Q,A,y0,y1,B,y0,y1,[nx,0,nz],c,S,L,vb);const v=[P(a1,o0),B,A,P(a0,o0)].map((q,k)=>Q.v(q[0],y1,q[1],0,1,0,k<2?L:0,2,S,1,sd,0,c));Q.q(v[3],v[2],v[1],v[0])};
  return{P,box,bit,strip}}
// one picture of a facade family, stretched over a piece of wall
export const tile=(Q,A,B2,y0,y1,n,fam,slot,m,fl,FL,sd,kind,c,t,up=1)=>{const u=slot+8*m,k=Q.tr;Q.tr=t;const V=(P,y,U,v)=>Q.v(P[0],y,P[1],n[0],0,n[1],U,v,9+fam,FL,sd,kind,c);Q.q(V(A,y0,u+.003,fl+.003),V(A,y1,u+.003,fl+up-.003),V(B2,y1,u+.997,fl+up-.003),V(B2,y0,u+.997,fl+.003));Q.tr=k};
const lerp2=(p,q,t)=>[p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t];
// ---- roofs. A roof is one or two rectangles in the house's own axes, each hipped or gabled, with eaves
function rectRoof(B,O,u0,u1,v0,v1,y,kind,rc,wc,sd,rise,ov){ // O: local -> world
  const long=u1-u0>=v1-v0,at=(l,s)=>long?O(l,s):O(s,l),l0=long?u0:v0,l1=long?u1:v1,s0=long?v0:u0,s1=long?v1:u1,m=(s0+s1)/2,w=s1-s0,h=w*rise,Y=y+h,e=ov*rise*2,ye=y-e,g=kind==='gable',i=g?-ov:Math.min(w/2,(l1-l0)*.48),L0=l0-ov,L1=l1+ov,S0=s0-ov,S1=s1+ov;
  const face=(ps,uv)=>{const A=new T.Vector3(...ps[0]),n=new T.Vector3(...ps[2]).sub(A).cross(new T.Vector3(...ps[1]).sub(A)).normalize();const flip=n.y<0;if(flip)n.negate();const v=ps.map((p,k)=>B.v(p[0],p[1],p[2],n.x,n.y,n.z,uv[k][0],uv[k][1],7,1,sd,0,rc));for(let k=2;k<v.length;k++)flip?B.i.push(v[0],v[k-1],v[k]):B.i.push(v[0],v[k],v[k-1])};
  const X=(l,s,yy)=>{const p=at(l,s);return[p[0],yy,p[1]]},U=(l1-l0)/3,sl=Math.hypot(w/2+ov,h+e)/3,a=l0+i,b=l1-i;
  for(const S of[S0,S1])face([X(L0,S,ye),X(L1,S,ye),X(b,m,Y),X(a,m,Y)],[[0,0],[U,0],[(b-l0)/3,sl],[(a-l0)/3,sl]]);
  if(!g)for(const[E,t]of[[L0,a],[L1,b]])face([X(E,S0,ye),X(E,S1,ye),X(t,m,Y)],[[0,0],[w/3,0],[w/6,sl]]);
  // boards under the eaves, seen from the street, and the edge of the tin
  const edge=(p,q,n)=>{const c=mixC.copy(rc).multiplyScalar(1.15),v=[[p,ye-.14],[p,ye+.02],[q,ye+.02],[q,ye-.14]].map(([t,yy])=>B.v(t[0],yy,t[1],n[0],0,n[1],0,2,6.2,1,sd,0,c));B.q(v[0],v[1],v[2],v[3])},n2=(p,q)=>{const d=Math.hypot(q[0]-p[0],q[1]-p[1])||1;return[(q[1]-p[1])/d,-(q[0]-p[0])/d]};
  const c=[at(L0,S0),at(L1,S0),at(L1,S1),at(L0,S1)];let ar=0;for(let k=0;k<4;k++){const p=c[k],q=c[(k+1)%4];ar+=p[0]*q[1]-q[0]*p[1]}if(ar<0)c.reverse();
  if(!g)for(let k=0;k<4;k++)edge(c[k],c[(k+1)%4],n2(c[k],c[(k+1)%4]));else for(let k=0;k<4;k++){const p=c[k],q=c[(k+1)%4];if(Math.abs(Math.hypot(q[0]-p[0],q[1]-p[1])-(L1-L0))<.05)edge(p,q,n2(p,q))}
  {const v=c.map(p=>B.v(p[0],ye-.14,p[1],0,-1,0,0,2,6.2,1,sd,0,EAVE));B.q(v[0],v[1],v[2],v[3])}
  if(g)for(const E of[l0,l1]){const p=at(E,s0),q=at(E,s1),o=at((l0+l1)/2,m),t=at(E,m);let nn=n2(p,q);if(nn[0]*(t[0]-o[0])+nn[1]*(t[1]-o[1])<0)nn=[-nn[0],-nn[1]];const v=[[p,y-.05],[q,y-.05],[t,Y-.04]].map(([r,yy],k)=>B.v(r[0],yy,r[1],nn[0],0,nn[1],k*.5,k>1?3:2,6.2,1,sd,0,wc));const cr=(q[0]-p[0])*nn[1]-(q[1]-p[1])*nn[0];cr<0?B.i.push(v[0],v[2],v[1]):B.i.push(v[0],v[1],v[2])}
  return Y}
function roof(b,B,rn,kind,rc,wc,rise,ov){const r=b.rings[0],n=r.length;if(b.rings.length>1||n>8||b.fl>3)return 0;
  let best=null;for(let i=0;i<n;i++){const p=r[i],q=r[(i+1)%n],L=Math.hypot(q[0]-p[0],q[1]-p[1]);if(L<1.5)continue;const ux=(q[0]-p[0])/L,uz=(q[1]-p[1])/L;let u0=1e9,u1=-1e9,v0=1e9,v1=-1e9;for(const c of r){const u=(c[0]-p[0])*ux+(c[1]-p[1])*uz,v=-(c[0]-p[0])*uz+(c[1]-p[1])*ux;u0=Math.min(u0,u);u1=Math.max(u1,u);v0=Math.min(v0,v);v1=Math.max(v1,v)}const A=(u1-u0)*(v1-v0);if(!best||A<best.A)best={A,u0,u1,v0,v1,p,ux,uz}}
  if(!best)return 0;const{A,u0,u1,v0,v1,p,ux,uz}=best;let ar=0;for(let i=0;i<n;i++){const a=r[i],c=r[(i+1)%n];ar+=a[0]*c[1]-c[0]*a[1]}ar=Math.abs(ar/2);const O=(u,v)=>[p[0]+u*ux-v*uz,p[1]+u*uz+v*ux],y=b.top;
  if(Math.min(u1-u0,v1-v0)>19||Math.min(u1-u0,v1-v0)<2.2)return 0;
  if(ar/A>.84)return rectRoof(B,O,u0,u1,v0,v1,y,kind,rc,wc,b.seed,rise,ov);
  if(n!==6)return 0;
  // an L: the inner corner splits it into two wings, whose roofs run into each other
  const loc=r.map(c=>[(c[0]-p[0])*ux+(c[1]-p[1])*uz,-(c[0]-p[0])*uz+(c[1]-p[1])*ux]);let I=null;for(const[u,v]of loc){const d=Math.min(u-u0,u1-u,v-v0,v1-v);if(d>.8&&(!I||d>I.d))I={u,v,d}}if(!I)return 0;
  const has=(u,v)=>loc.some(q=>Math.hypot(q[0]-u,q[1]-v)<.9),cu=!has(u0,v0)||!has(u0,v1)?-1:1,cv=!has(u0,v0)||!has(u1,v0)?-1:1; // the missing corner
  const a=rectRoof(B,O,u0,u1,cv<0?I.v:v0,cv<0?v1:I.v,y,kind,rc,wc,b.seed,rise,ov),c=rectRoof(B,O,cu<0?I.u:u0,cu<0?u1:I.u,v0,v1,y+.012,kind,rc,wc,b.seed+1,rise,ov);return Math.max(a,c)}
function flat(b,B,rc){const all=b.rings.flat(),v2=r=>r.map(p=>new T.Vector2(p[0],p[1]));let tri=[];try{tri=T.ShapeUtils.triangulateShape(v2(b.rings[0]),b.rings.slice(1).map(v2))}catch{}const o=B.k;for(const p of all)B.v(p[0],b.top-.25,p[1],0,1,0,p[0]*.11,p[1]*.11,6.2,1,b.seed,0,rc);
  for(const[a,c,d]of tri){const A=all[a],C2=all[c],D2=all[d];(C2[0]-A[0])*(D2[1]-A[1])-(C2[1]-A[1])*(D2[0]-A[0])>0?B.i.push(o+a,o+d,o+c):B.i.push(o+a,o+c,o+d)}}
// ---- street walls between neighbours
const near1=(set,x,z)=>{const i=Math.floor(x/3),j=Math.floor(z/3);for(let a=-1;a<2;a++)for(let c=-1;c<2;c++)if(set.has((i+a)*70001+j+c))return true;return false},mark=(set,x,z)=>set.add(Math.floor(x/3)*70001+Math.floor(z/3));
// nothing is built in front of a business door
let doors=null;export const cell=(x,z)=>Math.floor(x/2)*70001+Math.floor(z/2),clear=()=>{if(doors)return doors;doors=new Set();for(const q of W.biz?.rows||W.biz||[]){if(!Array.isArray(q))continue;const x=q[6]/10,z=q[7]/10,nx=q[8]/100,nz=q[9]/100;for(const o of[.6,1.8,3])for(const a of[-1.4,0,1.4])doors.add(cell(x+nx*o-nz*a,z+nz*o+nx*a))}return doors};
export const walkCells=(paths=[])=>{const walks=new Set(clear());for(const w of paths){const p=w.p;for(let i=1;i<p.length;i++){const l=Math.hypot(p[i][0]-p[i-1][0],p[i][1]-p[i-1][1]),n=Math.ceil(l/2)||1;for(let k=0;k<=n;k++){const q=lerp2(p[i-1],p[i],k/n);walks.add(cell(q[0],q[1]))}}}return walks};
export const newYard=(note,paths)=>({note,walks:walkCells(paths),done:new Set()});
function wallRun(lite,D,a,q,n,sd,style,gate,r,Y){ // a -> q, facing n
  const L=Math.hypot(q[0]-a[0],q[1]-a[1]),tx=(q[0]-a[0])/L,tz=(q[1]-a[1])/L,F=frame(a,tx,tz,n[0],n[1],sd),{c,S,kind,h}=style,gw=gate?Math.min(3.3,L-.7):0,g0=gate?(L-gw)*(.2+r()*.6):L,G=x=>{const p=F.P(x,0);return terrain(p[0],p[1])};
  const piece=(x0,x1)=>{const V0=S===6?-81:2,m=Math.max(1,Math.ceil((x1-x0)/(lite?9:6)));for(let i=0;i<m;i++){const s=x0+(x1-x0)*i/m,e=x0+(x1-x0)*(i+1)/m,y=Math.min(G(s),G(e)),t=Math.max(G(s),G(e))+h,A=F.P(s,.12),B=F.P(e,.12),A2=F.P(s,-.12),B2=F.P(e,-.12);
      const side=(P,Q,nn)=>{const v=(R,yy,u,vv)=>D.v(R[0],yy,R[1],nn[0],0,nn[1],u,vv,S,1,sd,0,c);D.q(v(P,y-.6,0,V0),v(P,t,0,V0+1),v(Q,t,(e-s)/3,V0+1),v(Q,y-.6,(e-s)/3,V0))};side(A,B,n);side(B2,A2,[-n[0],-n[1]]);
      F.strip(D,s-.02,e+.02,.16,t,t+.09,style.top,6.2,2,-.16);if(S===7)F.bit(s-.05,s+.05,-.1,.16,y-.3,t+.02,IRON)}};
  if(g0>.05)piece(0,gate?g0:L);if(gate){if(L-g0-gw>.05)piece(g0+gw,L);const y=Math.min(G(g0),G(g0+gw)),t=y+Math.max(2.15,h+.15);tile(D,F.P(g0,.05),F.P(g0+gw,.05),y-.05,t,n,HOUSE,3,sd%9,0,1,sd,3,c,style.gate);tile(D,F.P(g0+gw,-.02),F.P(g0,-.02),y-.05,t,[-n[0],-n[1]],HOUSE,3,sd%9,0,1,sd,3,c,style.gate);for(const x of[g0-.16,g0+gw+.16])F.bit(x-.2,x+.2,-.22,.22,y-.6,t+.18,style.post)}
  const w=[F.P(0,.1),F.P(0,-.1),F.P(L,-.1),F.P(L,.1)];noting(Y.note,()=>W.solid({rings:[w],lo:G(L/2),top:G(L/2)+h}))}
function fences(lite,b,D,Y,r,wall,sd,front){const{p,z,nx,nz,L,tx,tz}=front;
  for(const s of[1,-1]){const o=s>0?z:p,dx=tx*s,dz=tz*s,P=(a,q)=>[o[0]+dx*a-nx*q,o[1]+dz*a-nz*q];let g=.4,hit=null,road=false;
    for(;g<17;g+=.5){const q=P(g,.35);hit=buildingAt(q[0],q[1]);if(hit)break;if(onRoad(q[0],q[1],1,0)||Y.walks.has(Math.floor(q[0]/2)*70001+Math.floor(q[1]/2))){road=true;break}}
    if(hit===b||g<1.1)continue;let len=hit?g+.1:Math.min(5.5,g-1.4);if(len<.9)continue;const m=P(len/2,.35);if(near1(Y.done,m[0],m[1]))continue;for(let a=1.5;a<len;a+=3){const q=P(a,.35);mark(Y.done,q[0],q[1])}
    const R=rng(Math.floor(o[0]/90)*31+Math.floor(o[1]/90)*17+sd%3),k=R(),st={h:1.7+R()*.5,gate:pick(GATE,r),top:k<.7?STEP:IRON,post:k<.7?STEP:IRON,...(k<.4?{S:6,c:pick(TUFF,R)}:k<.7?{S:6.2,c:pick(PLASTER,R)}:{S:7,c:pick(TIN,R)})};
    const A=P(-.05,.35),B=P(len,.35);s>0?wallRun(lite,D,A,B,[nx,nz],sd,st,len>2.6,r,Y):wallRun(lite,D,B,A,[nx,nz],sd,st,len>2.6,r,Y);
    if(!hit){let d=0;for(;d<9;d+=.5){const q=P(len,.85+d);if(buildingAt(q[0],q[1])||onRoad(q[0],q[1],.6,0)||Y.walks.has(Math.floor(q[0]/2)*70001+Math.floor(q[1]/2)))break}if(d>1.5){const c=P(len,.35),e=P(len,.35+d);s>0?wallRun(lite,D,e,c,[dx,dz],sd,st,false,r,Y):wallRun(lite,D,c,e,[dx,dz],sd,st,false,r,Y)}}
    if(len>4&&r()<.62){const q=P(len/2,3),y=terrain(q[0],q[1]);if(!buildingAt(q[0],q[1])&&!buildingAt(...P(len/2,4.6)))trim(TK.vine,q[0],y,q[1],nx,nz,Math.min(1.5,len/4),1,1,'#ffffff')}}}
// the walls of a building with where each one looks
function sides(b,min){const r=b.rings[0],n=r.length,out=[];let f=null,fs=0;for(let i=0;i<n;i++){const p=r[i],z=r[(i+1)%n],L=Math.hypot(z[0]-p[0],z[1]-p[1])||.01,tx=(z[0]-p[0])/L,tz=(z[1]-p[1])/L,nx=tz,nz=-tx,mx=(p[0]+z[0])/2,mz=(p[1]+z[1])/2,g=buildingAt(mx+nx*1.1,mz+nz*1.1),s={p,z,L,tx,tz,nx,nz,shut:!!g&&g!==b};out.push(s);if(L>=min&&!s.shut){const e=nearestRoad(mx+nx*5,mz+nz*5,5,60,false),d=e?Math.max(1,e.d):60,k=(L+4)/(5+d);if(k>fs){fs=k;f=s;s.d=d}}}return{all:out,front:f}}
const holes=(b,B,S,FL,sd,c)=>{for(const r of b.rings.slice(1))for(let i=0;i<r.length;i++){const p=r[i],z=r[(i+1)%r.length],L=Math.hypot(z[0]-p[0],z[1]-p[1])||1,n=[(z[1]-p[1])/L,-(z[0]-p[0])/L];tile(B,p,z,b.lo-.4,b.top,n,SHED,0,i,0,FL,sd,4,c,c)}};
const base=(D,s,b,h,c,sd)=>{const F=frame(s.p,s.tx,s.tz,s.nx,s.nz,sd);F.strip(D,-.09,s.L+.09,.09,b.lo-1,b.y0+h,c,6,-81)};
function house(b,B,D,E,lite,Y){
  const sd=b.seed,r=rng(sd*13+7),FL=b.fl,top=b.top,y0=b.y0,fh=(top-y0)/FL,q=r(),kind=q<.34?1:q<.5?0:q<.62?2:4,wc=(kind===4?pick(PLASTER,r):pick(TUFF,r)).clone().offsetHSL(0,0,(r()-.5)*.05),tr=pick(PALE,r),wt=r(),win=wt<.42?0:wt<.72?1:5,{all,front}=sides(b,3),door=pick(DOOR,r),gate=pick(GATE,r),veranda=r()<.24,low=y0-b.lo;
  B.tr=tr;let isB=false;
  for(const s of all){const n=[s.nx,s.nz],isF=s===front,F=frame(s.p,s.tx,s.tz,s.nx,s.nz,sd),blank=s.shut||s.L<1.9,nb=blank?1:Math.max(1,Math.round(s.L/3)),w=s.L/nb,dj=isF&&nb>1?(sd>>2)%nb:-1,gj=isF&&nb>3&&s.d<16&&r()<.4?(dj+(dj<nb/2?nb-1:1))%nb:-1;
    if(s.shut||s.L<=1.2)tile(B,s.p,s.z,b.lo-1,y0+.01,n,HOUSE,7,0,0,FL,sd,kind,wc,tr);
    for(let y=0;y<FL;y++){const Y0=y0+y*fh,Y1=y===FL-1?top:Y0+fh;if(blank){tile(B,s.p,s.z,Y0,Y1,n,HOUSE,7,1,y,FL,sd,kind,wc,tr);continue}
      let run=-1;const flush=j=>{if(run>=0){tile(B,F.P(run*w,0),F.P(j*w,0),Y0,Y1,n,HOUSE,7,1,y,FL,sd,kind,wc,tr);run=-1}};
      for(let j=0;j<nb;j++){let k=y===0&&j===dj?2:y===0&&j===gj?3:veranda&&isF&&(FL>1?y===FL-1:j!==dj&&j!==gj)&&w>2.2?4:isF||r()<.62?win:r()<.3?6:7;if(k===7){if(run<0)run=j;continue}flush(j);tile(B,F.P(j*w,0),F.P((j+1)*w,0),Y0,Y1,n,HOUSE,k,j+1,y,FL,sd,kind,wc,k===2?door:k===3?gate:k===4?PALE[2]:tr)}flush(nb)}
    if(s.shut)continue;if(s.L>1.2)base(D,s,b,.42,DARK,sd);if(FL>1&&kind!==4&&s.L>2)F.strip(D,-.07,s.L+.07,.07,y0+fh-.1,y0+fh+.1,tr);
    if(!isF)continue;
    if(dj>=0){const m=(dj+.5)*w,dep=low>.9?1.3:.9;for(let k=0;k<2;k++)F.bit(m-.95-k*.0,m+.95,0,dep+.32-k*.32,b.lo-.6,y0-.12+k*.13,STEP);const t=y0+Math.min(fh-.25,2.75);F.bit(m-1.05,m+1.05,0,1.05,t,t+.07,pick(TIN,r));for(const a of[m-.98,m+.93])sd%4?F.bit(a,a+.05,0,.8,t-.12,t-.07,IRON):F.bit(a,a+.05,.98,1.03,y0-.1,t,IRON)}
    if(FL>1&&s.L>7&&!veranda&&r()<.42&&s.d>4){const a0=Math.max(.1,(dj<nb/2?nb-2:0)*w+.1),a1=Math.min(s.L-.1,a0+w*2-.2),Y0=y0+fh;F.box(D,a0,a1,0,1.35,Y0-.16,Y0+.03,STEP,6.2,true);for(const a of[a0+.05,a1-.2])F.bit(a,a+.15,1.15,1.3,b.lo-.5,Y0-.1,kind===4?wc:tr);const c=IRON;E.add(F.P(a0,1.3),F.P(a1,1.3),Y0,1,0,c,n);E.add(F.P(a0,0),F.P(a0,1.3),Y0,1,0,c,[-s.tx,-s.tz]);E.add(F.P(a1,1.3),F.P(a1,0),Y0,1,0,c,[s.tx,s.tz])}
    // the yellow gas pipe that runs along almost every street house
    if(r()<.6){const g=y0+fh-.42;F.bit(0,s.L,.1,.16,g,g+.06,PIPE);const a=r()<.5?.3:s.L-.36;F.bit(a,a+.06,.1,.16,b.lo-.3,g,PIPE);F.bit(a-.14,a+.22,.04,.26,y0+1.1,y0+1.55,PIPE)}
    if(r()<.4)trim(TK.ac,...(([x,z])=>[x,Math.min(top-.7,y0+fh*(FL-1)+2.35),z])(F.P(Math.max(.6,s.L-.8),.02)),s.nx,s.nz,1,1,1,'#ffffff');if(r()<.4)trim(TK.dish,...(([x,z])=>[x,top-.35,z])(F.P(.6,.02)),s.nx,s.nz,1,1,1,'#ffffff')}
  holes(b,B,0,FL,sd,wc);B.tr=null;
  const rc=pick(TIN,r).clone().offsetHSL(0,0,(r()-.5)*.05),rk=r()<.36?'gable':'hip',Yr=roof(b,B,r,rk,rc,kind===4?wc:tr,.2+r()*.09,.42);
  if(Yr){if(r()<.55){const F=frame([b.x,b.z],1,0,0,1,sd),a=r()*1.6-.8,hh=Yr-top;F.box(D,a-.28,a+.28,.6,1.16,top+hh*.35,Yr+.75,BRICK,6,false);F.bit(a-.36,a+.36,.52,1.24,Yr+.75,Yr+.86,STEP)}}
  else{flat(b,B,ROOFG);if(front)for(const s of all)frame(s.p,s.tx,s.tz,s.nx,s.nz,sd).strip(D,-.1,s.L+.1,.1,top-.25,top+.09,tr,6.2,2,-.2);const k=r();if(front&&k<.75)trim(k<.35?TK.tank:TK.sun,b.x,top-.25,b.z,front.nx,front.nz,1,1,1,'#ffffff')}
  if(front&&Y&&front.d<30)fences(lite,b,D,Y,r,wc,sd,front)}
// garages, workshops, warehouses
function shed(b,B,D,lite){const sd=b.seed,r=rng(sd*7+3),{all,front}=sides(b,2),top=b.top,h=top-b.y0,area=all.reduce((a,s)=>a+s.p[0]*s.z[1]-s.z[0]*s.p[1],0)/2,big=Math.abs(area)>140,kind=big?(r()<.5?3:4):[3,1,0,4][r()*4|0],wc=(kind===3?pick(GREY,r):kind===4?pick(PLASTER,r):pick(TUFF,r)).clone(),gc=pick(GATE,r);
  const long=all.reduce((a,s)=>s.L>a.L&&!s.shut?s:a,{L:0}),face=!big&&long.L>8?long:front;
  for(const s of all){const n=[s.nx,s.nz],F=frame(s.p,s.tx,s.tz,s.nx,s.nz,sd),isF=s===face,step=big?4.6:3.3,nb=s.shut||s.L<2.2?1:Math.max(1,Math.round(s.L/step)),w=s.L/nb;tile(B,s.p,s.z,b.lo-1,b.y0+.01,n,SHED,0,0,0,1,sd,kind,wc,gc);
    let run=0;const wall=(a,c)=>{if(c>a)tile(B,F.P(a*w,0),F.P(c*w,0),b.y0,top,n,SHED,0,1,0,1,sd,kind,wc,gc)};
    if(!s.shut&&s.L>=2.2)for(let j=0;j<nb;j++){const q=r(),k=big?(isF?(j%4===1?3:q<.7?2:0):q<.55?2:0):isF?(q<.9?1:6):q<.1?6:0;if(!k)continue;wall(run,j);run=j+1;tile(B,F.P(j*w,0),F.P((j+1)*w,0),b.y0,top,n,SHED,k,j+1,0,1,sd,kind,wc,big?gc:pick(GATE,r))}wall(run,nb);
    if(!s.shut&&big)base(D,s,b,.5,DARK,sd)}
  holes(b,B,0,1,sd,wc);const rc=(big||r()<.4?pick(TIN,r):ROOFG).clone();if(!(big||r()<.35)||!roof(b,B,r,'gable',rc,wc,big?.12:.1,.3)){flat(b,B,ROOFG);for(const s of all)frame(s.p,s.tx,s.tz,s.nx,s.nz,sd).strip(D,-.14,s.L+.14,.14,top-.25,top+.05,STEP,6.2,2,-.2)}}
// schools, clinics, shops, offices
function public_(b,B,D){const sd=b.seed,r=rng(sd*5+1),{all,front}=sides(b,4),FL=b.fl,fh=(b.top-b.y0)/FL,q=r(),kind=q<.5?1:q<.8?4:2,wc=(kind===4?pick(PLASTER,r):pick(TUFF,r)).clone(),tr=pick(PALE,r),alt=2+(sd%2),{y0,top}=b;
  for(const s of all){const n=[s.nx,s.nz],F=frame(s.p,s.tx,s.tz,s.nx,s.nz,sd),blank=s.shut||s.L<2,nb=blank?1:Math.max(1,Math.round(s.L/3.4)),w=s.L/nb,dj=s===front?nb>>1:-1;tile(B,s.p,s.z,b.lo-1,y0+.01,n,SHED,0,0,0,FL,sd,kind,wc,tr);
    for(let y=0;y<FL;y++){const Y0=y0+y*fh,Y1=y===FL-1?top:Y0+fh;if(blank){tile(B,s.p,s.z,Y0,Y1,n,SHED,0,1,y,FL,sd,kind,wc,tr);continue}for(let j=0;j<nb;j++){const k=y===0&&j===dj?5:s!==front&&j%alt===1?0:s===front&&FL<2?7:4;tile(B,F.P(j*w,0),F.P((j+1)*w,0),Y0,Y1,n,SHED,k,j+1,y,FL,sd,kind,wc,tr)}}
    if(s.shut)continue;base(D,s,b,.5,DARK,sd);F.box(D,-.25,s.L+.25,-.2,.28,top-.3,top+.12,tr,6.2,true);if(FL>1)F.strip(D,-.08,s.L+.08,.08,y0+fh-.1,y0+fh+.12,tr);
    if(dj>=0&&nb>1){const m=(dj+.5)*w;for(let k=0;k<3;k++)F.bit(m-2,m+2,0,2.2-k*.34,b.lo-.6,y0-.22+k*.11,STEP);const t=y0+Math.min(3,fh-.1);F.box(D,m-2.1,m+2.1,0,2,t,t+.25,tr,6.2,true);for(const a of[m-1.9,m+1.7])F.bit(a,a+.2,1.65,1.85,y0-.1,t,tr)}}
  holes(b,B,0,FL,sd,wc);flat(b,B,ROOFG)}
// the doors on the yard side of the apartment blocks, with a canopy, a bench and a coloured frame
// the side of a block with the doors: the long one away from the street
export function yardSide(b){if(b.yard!==undefined)return b.yard;let s=null;const a=sides(b,12),[fx,fz]=b.front?[b.front[2],b.front[3]]:a.front?[a.front.nx,a.front.nz]:[0,0];for(const q of a.all)if(!q.shut&&q.L>12&&(!s||q.L*(1.2-q.nx*fx-q.nz*fz)>s.L*(1.2-s.nx*fx-s.nz*fz)))s=q;return b.yard=s}
export function entrances(b,B,D){if(b.fl<4||!b.front)return;const K=scheme(b),sd=b.seed,r=rng(sd*3+11),[,,fx,fz]=b.front,c=K?new T.Color(K.t):pick(TIN,r),d=pick(GATE,r),wc=new T.Color('#cfc6b8');const s=yardSide(b);if(!s)return;
  const F=frame(s.p,s.tx,s.tz,s.nx,s.nz,sd),n=Math.max(1,Math.min(8,Math.round(s.L/19))),y0=b.y0,FL=b.fl,S=b.lk?.s,nb=Math.max(1,Math.round(s.L/(S===4?3.2:3.4))),w=s.L/nb,per=(S===4?[3,4,3,5]:[2,3,3,4])[sd%4],off=nb>>1,fh=(b.h-(S===4?.5:1.1))/FL,isF=s.nx*fx+s.nz*fz>.99,used=new Set();
  for(let i=0;i<n;i++){let j=Math.floor((i+.5)*nb/n);if((((j-off)%per)+per)%per===0)j=j+1<nb?j+1:j-1;if(j<0||used.has(j))continue;used.add(j);const m=(j+.5)*w,q=F.P(m,3);if(onRoad(q[0],q[1],.4,0)||buildingAt(q[0],q[1]))continue;
    F.box(D,m-1.5,m-1.3,0,1.7,b.lo-.5,y0+2.6,wc);F.box(D,m+1.3,m+1.5,0,1.7,b.lo-.5,y0+2.6,wc);F.box(D,m-1.8,m+1.8,0,2.1,y0+2.6,y0+2.8,c,6.2,true);F.box(D,m-1.3,m+1.3,0,2.2,b.lo-.5,y0+.08,STEP);tile(D,F.P(m-1.3,.06),F.P(m+1.3,.06),y0+.05,y0+2.6,[s.nx,s.nz],HOUSE,2,i+1,0,1,sd,4,wc,d);
    // stairs behind glass blocks all the way up, and the lift room above them
    if(K&&FL>4){tile(B,F.P(m-w/2+.02,.05),F.P(m+w/2-.02,.05),y0+fh,y0+fh*FL,[s.nx,s.nz],15,2,j,1,FL,sd,3,wc,c,FL-1);if(FL>6){const o=F.P(m,-4);if(buildingAt(o[0],o[1])===b)F.box(B,m-2.4,m+2.4,-6,-1.6,b.top-.3,b.top+2.7,i%2?wc:c,6.2)}}
    F.bit(m+1.9,m+3.6,.9,1.35,y0+.4,y0+.48,BRICK);for(const a of[m+2,m+3.4])F.bit(a,a+.1,.95,1.3,b.lo-.4,y0+.4,IRON)}}
export function low(b,B,D,E,lite,Y){if(b.sp||b.lk||b.fl>3)return false;const k=b.st;if(k===4)house(b,B,D,E,lite,Y);else if(k===5&&b.fl<3)shed(b,B,D,lite);else if(k===6&&b.fl<4)public_(b,B,D);else return false;return true}
