// The yards between the apartment blocks: playgrounds, pavilions, clothes lines, metal garages, bins, trees, benches and parked cars.
// Nothing here is taken from a map: it is laid out on the free ground on the entrance side of every block.
import {rng,terrain,buildingAt,onRoad,edgesNear} from './core.js';
import {yardSide,walkCells,cell} from './yards.js';
import {plotAt} from './plots.js';
const TAU=Math.PI*2;
// models face +z; helpers come from street.js
export const YARD=(T,bx,cy,tint)=>{const IR='#5a6166',WD='#8a5e3c',torus=(R,r,x,y,z,c,rx=0,ry=0)=>tint(new T.TorusGeometry(R,r,5,16).rotateX(rx).rotateY(ry).translate(x,y,z),c);
  const cloth=(seed,cs)=>{const g=[];let x=-2.7;const r=rng(seed);while(x<2.5){const w=.35+r()*.9,h=.45+r()*.85;if(r()<.88)g.push(bx(w,h,.02,x+w/2,1.86-h/2,r()<.5?0:-.5,cs[r()*cs.length|0]));x+=w+.08}return g},line=(seed,cs)=>[bx(.07,2,.07,-3,1,-.25,IR),bx(.07,2,.07,3,1,-.25,IR),bx(.06,.06,.9,-3,1.95,-.25,IR),bx(.06,.06,.9,3,1.95,-.25,IR),bx(6,.015,.015,0,1.88,0,'#d9d9d4'),bx(6,.015,.015,0,1.88,-.5,'#d9d9d4'),...cloth(seed,cs)];
  const box=(c,d)=>[bx(3,2.15,5.4,0,1.07,-2.7,c),bx(3.14,.1,5.55,0,2.2,-2.7,d),bx(2.6,1.95,.05,0,1,.02,d),bx(.04,1.95,.03,0,1,.055,'#33312f'),bx(.12,.16,.06,.18,1,.06,'#2c2c2c'),bx(2.7,.07,.07,0,.55,.05,c),bx(2.7,.07,.07,0,1.5,.05,c)];
  return{
  swing:()=>[...[-1.7,1.7].flatMap(x=>[bx(.08,2.5,.08,x,1.2,.55,'#b8483c',-.42),bx(.08,2.5,.08,x,1.2,-.55,'#b8483c',.42)]),bx(3.6,.08,.08,0,2.33,0,'#d8b23f'),...[-.75,.75].flatMap(x=>[bx(.02,1.7,.02,x-.22,1.45,0,IR),bx(.02,1.7,.02,x+.22,1.45,0,IR),bx(.52,.05,.24,x,.58,0,WD)])],
  slide:()=>[bx(.9,.06,1,0,1.6,-1.2,'#d8b23f'),...[-.42,.42].flatMap(x=>[bx(.07,2.6,.07,x,1.3,-1.65,'#3f7fa8'),bx(.07,2.6,.07,x,1.3,-.75,'#3f7fa8')]),tint(new T.ConeGeometry(.95,.6,4).rotateY(.785).translate(0,2.85,-1.2),'#b8483c'),bx(.62,.05,2.75,0,.95,.35,'#c9cfd2',.6),bx(.05,.2,2.75,-.33,1.03,.35,'#b8483c',.6),bx(.05,.2,2.75,.33,1.03,.35,'#b8483c',.6),...[0,1,2,3].map(i=>bx(.8,.05,.1,0,.35+i*.36,-1.95+i*.06,IR))],
  carousel:()=>[cy(1.15,1.15,.08,0,.38,0,'#3f7fa8',16),cy(.08,.08,1.1,0,.55,0,IR),torus(.75,.03,0,1.02,0,'#d8b23f',Math.PI/2),...[0,1,2,3].flatMap(i=>{const a=i*Math.PI/2,x=Math.cos(a)*.75,z=Math.sin(a)*.75;return[bx(.04,.66,.04,x,.7,z,'#d8b23f'),bx(.42,.05,.3,x*.95,.5,z*.95,i%2?'#b8483c':'#4f9a62',0,-a+1.57)]})],
  sand:()=>[bx(2.8,.06,2.8,0,.05,0,'#d9c18c'),bx(3,.26,.2,0,.13,1.5,'#b8483c'),bx(3,.26,.2,0,.13,-1.5,'#4f9a62'),bx(.2,.26,3,1.5,.13,0,'#d8b23f'),bx(.2,.26,3,-1.5,.13,0,'#3f7fa8'),tint(new T.ConeGeometry(.5,.3,8).translate(.4,.2,-.3),'#cdb47c')],
  climb:()=>[...[-.9,-.3,.3,.9].map(z=>torus(1.35,.035,0,.05,z,['#b8483c','#d8b23f','#3f7fa8','#4f9a62'][Math.round(z/.6+1.5)])),...[.3,.8,1.35,1.8,2.35,2.85].map(a=>bx(.05,.05,1.85,Math.cos(a)*1.35,.05+Math.sin(a)*1.35,0,IR))],
  arbor:()=>[...[0,1,2,3,4,5].flatMap(i=>{const a=i/6*TAU+.52,x=Math.cos(a)*2,z=Math.sin(a)*2;return[bx(.12,2.4,.12,x,1.2,z,WD)]}),...[0,1,2,3,4].map(i=>{const a=i/6*TAU+1.05+.52*2;return bx(1.8,.75,.05,Math.cos(a)*1.78,.55,Math.sin(a)*1.78,'#6f8f6a',0,-a+Math.PI/2)}),...[0,1,2,3,4].map(i=>{const a=i/6*TAU+1.05+.52*2;return bx(1.6,.06,.4,Math.cos(a)*1.48,.47,Math.sin(a)*1.48,WD,0,-a+Math.PI/2)}),tint(new T.ConeGeometry(2.6,.95,6).translate(0,2.85,0),'#7d3f34'),cy(.5,.5,.05,0,.76,0,WD,12),cy(.06,.08,.74,0,.37,0,IR),bx(.44,.05,.44,0,.81,0,'#5a3522',0,.4),bx(.36,.02,.36,0,.84,0,'#d9b98a',0,.4),cy(2.2,2.3,.1,0,.03,0,'#9d968c',6)],
  wash:()=>line(5,['#f4f2ec','#dfe6ec','#c14f55','#5d86b0','#e8c35a','#f4f2ec','#8aa36c','#3c4250']),wash2:()=>line(17,['#f4f2ec','#e9d9c6','#7a5a8a','#2f4a5e','#f4f2ec','#d98a94','#b5bcc0']),
  rug:()=>[bx(.08,1.7,.08,-1.3,.85,0,IR),bx(.08,1.7,.08,1.3,.85,0,IR),bx(2.7,.08,.08,0,1.68,0,IR),bx(1.5,1.15,.04,-.2,1.12,.06,'#8f2f34'),bx(1.2,.85,.045,-.2,1.12,.06,'#d9b98a'),bx(.9,.6,.05,-.2,1.12,.06,'#33455e'),bx(1.5,.7,.04,-.2,1.34,-.06,'#8f2f34')],
  bins:()=>[bx(4.2,.08,1.7,0,.04,0,'#97918a'),bx(4.2,1.5,.12,0,.78,-.85,'#a89f94'),bx(.12,1.5,1.7,-2.1,.78,0,'#a89f94'),...[-1.25,0,1.25].flatMap((x,i)=>[bx(1.05,.95,.85,x,.7,-.15,i===1?'#3d6b4a':'#4f7f5c'),bx(1.12,.1,.92,x,1.22,-.15,'#2f4a3a'),bx(.9,.12,.1,x,.16,.2,'#26282b')])],
  gar:()=>box('#6d7f72','#566b5d'),gar2:()=>box('#8b8078','#7d5a44'),gar3:()=>box('#6e7f8c','#586a79')}};
const PITCH=9;
export function*courts(t,houses,paths){
  const walks=walkCells(paths),R=rng((t.i+60)*811+t.j*37+5),taken=new Map(),items=[],trees=[],benches=[],cars=[],solids=[],land=[],keep=[],plays=[],out={items,trees,benches,cars,solids,land,keep};
  const near=(x,z,r)=>{const i=Math.floor(x/PITCH),j=Math.floor(z/PITCH);for(let a=-2;a<3;a++)for(let b=-2;b<3;b++)for(const q of taken.get((i+a)*9999+j+b)||[])if((q[0]-x)**2+(q[1]-z)**2<(q[2]+r)**2)return true;return false};
  const take=(x,z,r)=>{const k=Math.floor(x/PITCH)*9999+Math.floor(z/PITCH);let l=taken.get(k);if(!l)taken.set(k,l=[]);l.push([x,z,r]);if(r>1.4)for(let o=-r;o<=r;o+=2){const w=Math.sqrt(Math.max(0,r*r-o*o));keep.push({p:[[x-w,z+o],[x+w,z+o]]})}};
  const bad=(x,z,m)=>x<t.x+11||z<t.z+11||x>t.x+949||z>t.z+949||buildingAt(x,z)||plotAt(x,z,2)||walks.has(cell(x,z))||onRoad(x,z,m,0);
  const free=(x,z,r,m=3)=>{if(near(x,z,r)||bad(x,z,m))return false;for(const k of r>4?[1,.55]:[1])for(let i=0;i<8;i++){const a=i*TAU/8;if(bad(x+Math.cos(a)*r*k,z+Math.sin(a)*r*k,m))return false}if(r>2){const y=terrain(x,z);for(let i=0;i<4;i++){const a=i*TAU/4;if(Math.abs(terrain(x+Math.cos(a)*r,z+Math.sin(a)*r)-y)>r*.13)return false}}return true};
  // trees that really stand there keep their place
  for(let i=0;i<t.D.t.length;i+=3)take(t.D.t[i]/10,t.D.t[i+1]/10,.5);
  const pad=(ty,x,z,a,w,d)=>{const s=Math.sin(a),c=Math.cos(a);land.push({t:ty,rings:[[[-w,-d],[w,-d],[w,d],[-w,d]].map(([p,q])=>[x+p*c+q*s,z-p*s+q*c])]})};
  let n=0;for(const b of houses){if(b.fl<4||b.sp)continue;const s=yardSide(b);if(!s)continue;if(++n%2===0)yield;
    const L=s.L,ang=Math.atan2(s.nx,s.nz),P=(a,o)=>[s.p[0]+s.tx*a+s.nx*o,s.p[1]+s.tz*a+s.nz*o],r=rng(b.seed*17+3),put=(k,x,z,a,q=.3)=>items.push([k,x,z,a,q]);
    // the way in stays open
    for(let i=0,m=Math.max(1,Math.min(8,Math.round(L/19)));i<m;i++)for(const o of[2,4.5]){const q=P((i+.5)*L/m,o),k=Math.floor(q[0]/PITCH)*9999+Math.floor(q[1]/PITCH);let l=taken.get(k);if(!l)taken.set(k,l=[]);l.push([q[0],q[1],2.4])}
    // a playground for every few blocks
    if(!plays.some(q=>Math.hypot(q[0]-b.x,q[1]-b.z)<85))for(let k=0;k<9;k++){const[x,z]=P(L*(.15+r()*.7),12+r()*16);if(!free(x,z,8.2))continue;take(x,z,8.2);plays.push([x,z]);pad(2,x,z,ang,7,5.4);const w=(p,q)=>[x+s.tx*p+s.nx*q,z+s.tz*p+s.nz*q],kit=['slide','swing','sand','carousel','climb'];for(let i=4;i;i--){const j=r()*(i+1)|0;[kit[i],kit[j]]=[kit[j],kit[i]]}
      [[-4.6,-2.4],[0,-2.6],[4.6,-2.4],[-3,2.6],[3,2.4]].forEach(([p,q],i)=>{if(i>3&&r()<.4)return;const e=w(p,q);put(kit[i],e[0],e[1],ang+(r()<.5?0:Math.PI)+(r()-.5)*.3,.7)});
      for(const[p,q,f]of[[-7.6,0,1],[7.6,0,3],[0,6,2]]){const e=w(p,q);benches.push({x:e[0],z:e[1],a:ang+(f===1?Math.PI/2:f===3?-Math.PI/2:Math.PI)})}break}
    const spot=(r0,o0,o1,tries,m)=>{for(let k=0;k<tries;k++){const q=P(L*(.04+r()*.92),o0+r()*(o1-o0));if(free(q[0],q[1],r0,m)){take(q[0],q[1],r0);return q}}return null};
    if(r()<.42){const q=spot(2.9,9,24,5);if(q){put('arbor',q[0],q[1],ang+Math.PI,0);for(let i=0;i<3;i++){const a=r()*TAU;items.push([null,q[0]+Math.cos(a)*1.9,q[1]+Math.sin(a)*1.9,0,.15])}}}
    for(let i=0;i<1+L/40;i++)if(r()<.6){const q=spot(3.1,6,13,4);if(q){put(r()<.5?'wash':'wash2',q[0],q[1],ang,0);for(const d of[-3,3])items.push([null,q[0]+s.tx*d,q[1]+s.tz*d,0,.12])}}
    if(r()<.3){const q=spot(1.6,6,14,3);if(q)put('rug',q[0],q[1],ang+(r()-.5)*.6,.3)}
    if(r()<.45){const q=spot(2.5,10,26,6,1);if(q)put('bins',q[0],q[1],ang+Math.PI*(r()<.5),1.3)}
    // a row of metal garages
    if(r()<.36){const m=3+r()*4|0,W2=m*3.16,o=17+r()*9,a0=r()*Math.max(0,L-W2);let ok=true;for(let i=0;i<m&&ok;i++)for(const d of[-1.4,1.4])if(!free(...P(a0+(i+.5)*3.16,o+d),1.9,1)){ok=false;break}if(ok)for(let i=0;i<m;i++){const c=P(a0+(i+.5)*3.16,o),f=P(a0+(i+.5)*3.16,o-2.7);take(c[0],c[1],2.9);put(['gar','gar2','gar3'][r()*3|0],f[0],f[1],ang+Math.PI,0);const e=[[-1.5,-2.75],[1.5,-2.75],[1.5,2.75],[-1.5,2.75]].map(([p,q])=>[c[0]+s.tx*p+s.nx*q,c[1]+s.tz*p+s.nz*q]);solids.push({rings:[e],lo:terrain(c[0],c[1]),top:terrain(c[0],c[1])+2.2})}}
    for(let i=0;i<1+L/45;i++){const q=spot(1.3,5,16,4);if(q)benches.push({x:q[0],z:q[1],a:ang+Math.PI*(r()<.5)})}
    // cars left along the wall and nose first at the edge of the yard
    for(let i=0;i<2+L/14;i++){const along=r()<.5,o=along?6.2:9+r()*12,q=P(r()*L,o);if(!free(q[0],q[1],along?2.5:2.6,1))continue;take(q[0],q[1],2.3);cars.push([q[0],q[1],along?ang+Math.PI/2*(r()<.5?1:-1):ang+(r()<.5?0:Math.PI)+(r()-.5)*.12])}
    for(let i=0;i<3+L/9;i++){const q=spot(1.5,4.8,26,2);if(q)trees.push(Math.round(q[0]*10),Math.round(q[1]*10),(k=>k<.55?0:k<.91?1:2)(r()))}}
  return out}
