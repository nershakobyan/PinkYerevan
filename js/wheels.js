// Road wheels. Unit radius and unit width, +x is the outer side: a tyre with real shoulders and tread,
// a deep rim with dished spokes, lug nuts, and a brake disc behind them. The caliper is separate, because it does not turn.
import * as T from 'three';
import {mergeG,tint} from './ground.js';
const TAU=Math.PI*2;
// rim radius, spokes, spoke width at hub and rim, how far the hub sits in, colours of face and flank
const KIND=[{R:.6},{R:.66,n:6,w0:.12,w1:.085,dish:.1,c:'#cfd3d5',k:'#8d9194'},{R:.68,n:10,w0:.05,w1:.036,dish:.13,c:'#c4c8cb',k:'#6f7478',y:1},{R:.7,n:8,w0:.08,w1:.085,dish:.2,c:'#d3d6d8',k:'#7d8286'},
  {R:.72,n:5,w0:.05,w1:.04,dish:.16,c:'#34373a',k:'#1b1d1f',twin:.2},{R:.7,n:5,w0:.1,w1:.06,dish:.22,c:'#c3c6c8',k:'#54575a',y:1},{R:.7,n:7,w0:.085,w1:.06,dish:.14,c:'#d9dcde',k:'#6f7376'}];
// phones get the same wheel turned from half as many slices
let LO=1;const lathe=(p,c,n=44)=>{const g=new T.LatheGeometry(p.map(q=>new T.Vector2(q[0],q[1])),Math.round(n*LO));g.rotateZ(-Math.PI/2);return tint(g,c)};
const cyl=(r,w,x,c,n=28,r2=r)=>{const g=new T.CylinderGeometry(r2,r,w,Math.round(n*LO));g.rotateZ(-Math.PI/2);g.translate(x,0,0);return tint(g,c)};
export function tyre(R,lite){if(lite!==undefined)LO=lite?.5:1; // from the inner bead, over the tread, to the outer bead
  const side=[[R-.015,.4],[R+.012,.455],[R+.05,.49],[R+.09,.5],[lerpN(R,1,.5),.535],[lerpN(R,1,.72),.54],[.945,.515],[.975,.47],[.992,.41],[1,.345]],tread=[];
  for(const a of[.23,0,-.23])tread.push([1,a+.105],[1,a+.045],[.968,a+.035],[.968,a-.035],[1,a-.045],[1,a-.105]);
  const p=[...side.map(q=>[q[0],-q[1]]),...tread.reverse(),...side.slice().reverse()];
  return lathe(p,'#17171a',32)}
function lerpN(a,b,t){return a+(b-a)*t}
// one spoke along +y, built from stations [r, x of the face, half width, depth, sideways shift]; the face is bright, the flanks darker
function spoke(S,c,k){const p=[],col=[],C=new T.Color(c),K=new T.Color(k),tri=(a,b,d,q)=>{for(const v of[a,d,b]){p.push(...v);col.push(q.r,q.g,q.b)}},quad=(a,b,d,e,q)=>{tri(a,b,d,q);tri(a,d,e,q)};
  for(let i=1;i<S.length;i++){const[r0,x0,w0,d0,z0=0]=S[i-1],[r1,x1,w1,d1,z1=0]=S[i],f=.62;
    quad([x0,r0,z0-w0*f],[x0,r0,z0+w0*f],[x1,r1,z1+w1*f],[x1,r1,z1-w1*f],C);
    quad([x0,r0,z0+w0*f],[x0-d0,r0,z0+w0],[x1-d1,r1,z1+w1],[x1,r1,z1+w1*f],K);quad([x0-d0,r0,z0-w0],[x0,r0,z0-w0*f],[x1,r1,z1-w1*f],[x1-d1,r1,z1-w1],K)}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('color',new T.Float32BufferAttribute(col,3));g.computeVertexNormals();return g}
export function wheel(kind,lite){LO=lite?.5:1;const q=KIND[kind],R=q.R,d=[tyre(R)],m=[];
  d.push(cyl(R-.09,.2,-.34,'#101112'));
  // barrel, seen from inside the rim, and the lip that holds the tyre
  m.push(lathe([[R+.012,.455],[R+.02,.475],[R+.005,.49],[R-.025,.47],[R-.05,.36],[R-.075,.1],[R-.08,-.3],[R-.03,-.44]],'#4a4d50'));
  m.push(lathe([[R+.012,.455],[R+.021,.476],[R+.005,.492],[R-.026,.472]],kind?q.c:'#c9cdd0'));
  // brake disc with its hat
  m.push(lathe([[.2,.085],[.3,.08],[.31,.045],[R*.85,.045],[R*.86,.02],[R*.86,-.02]].reverse(),'#63676b',36),cyl(R*.86,.01,-.03,'#2b2d30',30));
  for(let i=0;i<36;i++){const a=i/36*TAU,g=new T.BoxGeometry(.006,.012,R*.4);g.rotateX(.5);g.translate(.047,0,R*.6);g.rotateX(a);m.push(tint(g,'#3d4043'))}
  if(!kind){ // pressed steel wheel under a bright domed cap
    m.push(lathe([[.06,.46],[.16,.455],[.2,.42],[.3,.36],[.42,.34],[R-.1,.39],[R-.04,.4]].reverse(),'#d6dadc',40),cyl(.13,.04,.45,'#eef0f1',24,.1));
    for(let i=0;i<14;i++){const a=i/14*TAU,g=new T.BoxGeometry(.02,.1,.05);g.translate(.375,0,R-.17);g.rotateX(a);m.push(tint(g,'#17181a'))}return[mergeG(d),mergeG(m)]}
  const hx=.42-q.dish,st=u=>{const r=lerpN(.13,R-.04,u),e=u*u*(3-2*u);return[r,lerpN(hx,.42,Math.pow(u,1.5)),lerpN(q.w0*1.5,q.w1,Math.min(1,u*2.4))*(1+.5*Math.pow(u,6)),lerpN(.12,.09,e)]};
  const one=rot=>{const S=[],N=8;for(let i=0;i<=N;i++)S.push(st(i/N));let o;
    if(q.y){ // the spoke forks towards the rim
      const cut=4,g=[spoke(S.slice(0,cut+1),q.c,q.k)],sp=Math.tan(TAU/q.n*.27);for(const sg of[-1,1])g.push(spoke(S.slice(cut).map((t,i)=>{const u=i/(N-cut);return[t[0],t[1],t[2]*lerpN(1,.6,Math.min(1,u*2)),t[3],sg*sp*t[0]*u+sg*t[2]*.4*Math.min(1,u*2)]}),q.c,q.k));o=mergeG(g)}
    else o=spoke(S,q.c,q.k);o.rotateX(rot);return o};
  for(let i=0;i<q.n;i++)for(const o of q.twin?[-q.twin,q.twin]:[0])m.push(one(i/q.n*TAU+o));
  // hub, cap and nuts
  m.push(lathe([[.165,hx-.13],[.17,hx-.01],[.15,hx+.012],[.09,hx+.016],[.08,hx+.03],[0.001,hx+.034]],q.c,26),cyl(.062,.006,hx+.036,q.k,20));
  for(let i=0;i<5;i++){const a=i/5*TAU+.3,g=cyl(.021,.035,hx+.012,'#26282a',6);g.translate(0,Math.cos(a)*.122,Math.sin(a)*.122);m.push(g)}
  return[mergeG(d),mergeG(m)]}
// brake caliper: sits over the top of the disc and stays still while the wheel turns
export function caliper(){const g=[],R=.68;for(let i=0;i<6;i++){const a=-.5+i/5,b=new T.BoxGeometry(.27,.24,.15);b.translate(.03,R*.7,0);b.rotateX(a);g.push(b)}const o=mergeG(g.map(x=>tint(x,'#ffffff')));return o}
