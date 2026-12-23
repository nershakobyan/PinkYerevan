// The motorbike: lofted tank, cowl and seat, a real engine and forks, and a rider in riding clothes. Same material names as the cars.
import * as T from 'three';
import {lerp,TAU} from './core.js';
import {mergeG,tint} from './ground.js';
const tube=(a,b,r,r2=r,n=10)=>{const A=new T.Vector3(...a),B=new T.Vector3(...b),d=B.clone().sub(A),g=new T.CylinderGeometry(r2,r,d.length(),n);g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),d.normalize()));g.translate(...A.add(B).multiplyScalar(.5).toArray());return g};
// rows: [z, centre y, half width, half height, squareness, x]. Closed at both ends
const loft=(R,n=20,m=4)=>{const rows=[];for(let i=0;i<R.length-1;i++)for(let k=0;k<m;k++){const t=k/m,a=R[Math.max(0,i-1)],b=R[i],c=R[i+1],d=R[Math.min(R.length-1,i+2)];rows.push([0,1,2,3,4,5].map(q=>{const g=v=>v[q]??(q===4?.8:0);return .5*(2*g(b)+(g(c)-g(a))*t+(2*g(a)-5*g(b)+4*g(c)-g(d))*t*t+(3*g(b)-g(a)-3*g(c)+g(d))*t*t*t)}))}rows.push([0,1,2,3,4,5].map(q=>R.at(-1)[q]??(q===4?.8:0)));
  const p=[],ix=[];for(const[z,y,w,h,e,x]of rows)for(let j=0;j<=n;j++){const a=j/n*TAU,c=Math.cos(a),s=Math.sin(a);p.push(x+Math.max(.001,w)*Math.sign(c)*Math.abs(c)**e,y+Math.max(.001,h)*Math.sign(s)*Math.abs(s)**e,z)}
  for(let i=0;i<rows.length-1;i++)for(let j=0;j<n;j++){const a=i*(n+1)+j,d=a+n+1;ix.push(a,a+1,d,a+1,d+1,d)}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));if(rows[0][0]>rows.at(-1)[0])for(let i=0;i<ix.length;i+=3)[ix[i+1],ix[i+2]]=[ix[i+2],ix[i+1]];g.setIndex(ix);g.computeVertexNormals();
  const N=g.attributes.normal;for(let i=0;i<rows.length;i++){const a=i*(n+1),b=a+n,x=N.getX(a)+N.getX(b),y=N.getY(a)+N.getY(b),z=N.getZ(a)+N.getZ(b),l=Math.hypot(x,y,z)||1;for(const q of[a,b])N.setXYZ(q,x/l,y/l,z/l)}return g};
const box=(w,h,d,x,y,z,rx=0)=>{const g=new T.BoxGeometry(w,h,d);if(rx)g.rotateX(rx);return g.translate(x,y,z)};
// one wheel, unit radius and width, the same from both sides: [tyre, metal]
export function bikeWheel(){const L=(p,c,n=40)=>{const g=new T.LatheGeometry(p.map(q=>new T.Vector2(...q)),n);g.rotateZ(-Math.PI/2);return tint(g,c)},cy=(r,w,x,c,n=28)=>{const g=new T.CylinderGeometry(r,r,w,n);g.rotateZ(Math.PI/2);return tint(g.translate(x,0,0),c)};
  const t=[];for(let i=0;i<=12;i++){const a=(i/12-.5)*Math.PI*1.16;t.push([.80+.20*Math.cos(a),.5*Math.sin(a)/Math.sin(Math.PI*.58)*Math.min(1,1.0)])}const d=[L(t,'#17181a')],m=[L([[.8,-.36],[.74,-.33],[.7,-.2],[.7,.2],[.74,.33],[.8,.36]],'#26282b'),cy(.15,.9,0,'#3a3d41')];
  for(let i=0;i<5;i++)for(const o of[-.11,.11]){const g=new T.BoxGeometry(.2,.6,.055);g.rotateX(o);g.translate(0,.43,0);g.rotateX(i/5*TAU);m.push(tint(g,'#2e3135'))}
  for(const s of[-1,1]){m.push(L([[.2,s*.62],[.5,s*.62],[.5,s*.66],[.2,s*.66],[.2,s*.62]],'#b9bec2'));m.push(cy(.21,.05,s*.62,'#c9a15a',18))}return[mergeG(d),mergeG(m)]}
export function bikeBuild(s,hi){const o={paint:[],glass:[],dark:[],chrome:[],front:[],rear:[],plate:[]},n=hi?24:10,q=hi?5:2,add=(m,g,c)=>{o[m].push(c?tint(g,c):g);return g},both=f=>{f(1);f(-1)},zf=s.wb/2,zr=-s.wb/2,r=s.wr;
  // painted parts: tank, tail, cowl, front mudguard, belly
  add('paint',loft([[.36,.83,.02,.02],[.33,.865,.105,.085,.8],[.2,.9,.165,.115,.75],[.02,.89,.17,.115,.8],[-.13,.85,.115,.085,.85],[-.2,.825,.07,.05]],n,q));
  add('paint',loft([[-.26,.84,.03,.02],[-.36,.85,.115,.045,.7],[-.58,.905,.105,.05,.7],[-.78,.955,.06,.035,.75],[-.86,.965,.012,.01]],n,q));
  add('paint',loft([[.66,.86,.015,.02],[.635,.87,.1,.07,.8],[.55,.905,.155,.125,.8],[.42,.93,.17,.13,.75],[.33,.91,.16,.08,.7]],n,q));
  both(x=>add('paint',loft([[.42,.72,.012,.02,.8,x*.13],[.36,.7,.022,.12,.7,x*.165],[.2,.64,.022,.16,.7,x*.185],[.02,.56,.02,.12,.7,x*.175],[-.1,.5,.008,.03,.8,x*.16]],n,q)));
  add('paint',loft([[.3,.36,.03,.03],[.22,.31,.12,.08,.6],[.0,.27,.125,.075,.6],[-.2,.28,.08,.05,.7],[-.27,.3,.02,.02]],n,q));
  {for(const f of[1,-1]){const N=hi?20:7,p=[],ix=[];for(let i=0;i<=N;i++){const a=lerp(.62,2.75,i/N),R=r+.028+f*.002;for(let j=0;j<=4;j++){const u=j/2-1;p.push(u*.068,r+Math.sin(a)*(R-.028*u*u),zf+Math.cos(a)*(R-.028*u*u))}}for(let i=0;i<N;i++)for(let j=0;j<4;j++){const a=i*5+j,d=a+5;f>0?ix.push(a,a+1,d,a+1,d+1,d):ix.push(a,d,a+1,a+1,d,d+1)}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(ix);g.computeVertexNormals();add('paint',g)}both(x=>add('dark',tube([x*.07,r+.02,zf-.02],[x*.066,r*2+.02,zf-.06],.008),'#1d1f22'))}
  // screen, lamps
  add('glass',loft([[.55,1.0,.05,.012],[.5,1.045,.125,.02,.8],[.42,1.1,.135,.016,.8],[.36,1.15,.09,.008,.8]],n,q));
  both(x=>{add('front',loft([[.655,.862,.012,.012,.8,x*.035],[.645,.866,.032,.022,.7,x*.06],[.6,.885,.028,.024,.7,x*.115],[.575,.895,.006,.008,.8,x*.14]],12,2));add('dark',loft([[.45,.95,.012,.02,.8,x*.36],[.43,.95,.035,.012,.8,x*.4],[.41,.95,.012,.01,.8,x*.44]],8,1),'#c96a10')});
  add('rear',box(.13,.028,.02,0,.945,-.845));add('rear',box(.04,.02,.03,0,.97,-.86));
  // seat, frame, swing arm
  add('dark',loft([[-.08,.85,.06,.02],[-.18,.855,.13,.035,.7],[-.34,.865,.145,.04,.7],[-.42,.9,.12,.05,.7],[-.62,.95,.1,.035,.7],[-.72,.965,.04,.015]],n,q),'#141416');
  both(x=>{add('dark',tube([x*.1,.88,.33],[x*.155,.55,-.12],.026),'#2b2e32');add('dark',tube([x*.155,.55,-.12],[x*.12,.42,-.18],.03),'#2b2e32');add('dark',tube([x*.1,.8,-.16],[x*.07,.9,-.7],.014),'#2b2e32');add('dark',tube([x*.12,.42,-.16],[x*.115,r,zr],.03,.024),'#54585d');
    // forks, bars, grips, mirrors, pegs
    add('chrome',tube([x*.105,.98,.42],[x*.105,.55,.60],.026),'#c9a15a');add('dark',tube([x*.105,.6,.578],[x*.105,r-.02,zf],.034,.03),'#1d1f22');add('dark',tube([x*.09,1.0,.43],[x*.35,1.0,.33],.013),'#1b1c1e');add('dark',tube([x*.25,1.0,.368],[x*.37,1.0,.322],.02),'#0c0c0d');add('chrome',tube([x*.25,.995,.41],[x*.36,.99,.385],.006),'#9ea3a7');
    add('dark',tube([x*.2,1.0,.4],[x*.32,1.13,.46],.007),'#17181a');add('dark',loft([[.485,1.14,.02,.012,.8,x*.33],[.47,1.145,.075,.04,.7,x*.345],[.452,1.145,.075,.04,.7,x*.345]],10,1),'#141517');add('chrome',box(.13,.066,.004,x*.345,1.145,.447),'#8fa4b2');add('dark',tube([x*.14,.4,-.2],[x*.25,.38,-.2],.013),'#3a3d41');
    add('chrome',new T.CylinderGeometry(.075,.075,.05,hi?22:10).rotateZ(Math.PI/2).translate(x*.165,.42,.02),'#7e8488');add('dark',new T.CylinderGeometry(.05,.05,.055,hi?18:8).rotateZ(Math.PI/2).translate(x*.167,.42,.02),'#2a2c2f')});
  // engine with fins, radiator, exhaust on the right, chain on the left
  add('dark',box(.25,.2,.36,0,.42,0),'#3d4145');add('dark',box(.22,.24,.18,0,.6,.1,.35),'#4a4e53');for(let i=0;i<(hi?7:3);i++)add('chrome',box(.245,.008,.2,0,.52+i*(hi?.028:.07),.07+i*(hi?.01:.025),.35),'#8b9094');add('dark',box(.3,.26,.035,0,.6,.33,-.15),'#0c0d0e');
  for(let i=0;i<(hi?4:2);i++){const x=(i-(hi?1.5:.5))*(hi?.06:.12);add('chrome',tube([x,.6,.21],[x,.4,.3],.017),'#8d7a62');add('chrome',tube([x,.4,.3],[x*.6,.27,.16],.017),'#8d7a62')}
  add('chrome',tube([-.08,.27,.1],[-.16,.33,-.3],.024),'#8b8f93');add('chrome',tube([-.17,.35,-.32],[-.2,.5,-.8],.052,.06,hi?20:9),'#a4a9ad');add('dark',tube([-.2,.497,-.79],[-.201,.503,-.812],.046,.046,hi?18:8),'#08080a');add('dark',tube([.13,.47,-.14],[.125,r+.06,zr],.008),'#0d0d0e');add('dark',tube([.13,.36,-.14],[.125,r-.06,zr],.008),'#0d0d0e');
  add('chrome',tube([0,.8,-.3],[0,.5,-.24],.032),'#c0342c');add('dark',tube([0,.93,-.78],[0,.74,-.915],.016),'#141517');
  if(hi){const g=new T.PlaneGeometry(.26,.085);g.rotateY(Math.PI);g.rotateX(.35);o.plate.push(g.translate(0,.74,-.925));add('dark',box(.27,.095,.008,0,.74,-.918,.35),'#101112');add('dark',box(.16,.09,.02,0,1.03,.42,-.7),'#0c1418')}
  else for(const z of[zf,zr]){add('dark',new T.CylinderGeometry(r,r,s.ww*.8,16).rotateZ(Math.PI/2).translate(0,r,z),'#17181a');add('chrome',new T.CylinderGeometry(r*.55,r*.55,s.ww*.84,12).rotateZ(Math.PI/2).translate(0,r,z),'#3a3d41')}
  const out={axles:[zf,zr],lf:[.06,.875,.63],lr:[.03,.945,-.85]};for(const k in o)if(o[k].length){if(k==='front'||k==='rear')for(const g of o[k]){g.computeBoundingBox();const a=g.boundingBox,cx=(a.min.x+a.max.x)/2,cy=(a.min.y+a.max.y)/2,H=Math.max(.01,(a.max.y-a.min.y)/2),p=g.attributes.position,u=new Float32Array(p.count*2);for(let i=0;i<p.count;i++){u[i*2]=(p.getX(i)-cx)/H;u[i*2+1]=(p.getY(i)-cy)/H}g.setAttribute('uv',new T.BufferAttribute(u,2))}
    if(k==='dark'||k==='chrome')for(const g of o[k])if(!g.attributes.color)tint(g,'#1a1b1d');out[k]=mergeG(o[k])}
  // no doors, bonnet or sills for the paint shader to draw
  const F=99;out.U={pA:new T.Vector4(F,-F,F,1),pB:new T.Vector4(F,F,.1,-1),pD:new T.Vector4(F,F,F,0),pE:new T.Vector4(0,0,0,0)};return out}
// origin on the ground under the middle of the bike, facing +z
export function riderGeo(){const g=[],J='#1f2226',P='#23303f',H='#d9dcde',limb=(a,b,r,r2,c)=>{g.push(tint(tube(a,b,r,r2,10),c));for(const[q,k]of[[a,r],[b,r2]])g.push(tint(new T.SphereGeometry(k,10,8).translate(...q),c))};
  g.push(tint(loft([[-.36,.96,.11,.05],[-.32,1.0,.165,.12,.85],[-.2,1.13,.165,.13,.85],[-.06,1.28,.2,.12,.8],[.04,1.36,.17,.08,.85],[.09,1.4,.07,.05]],16,3),J));g.push(tint(loft([[-.3,1.24,.02,.04],[-.26,1.27,.09,.1,.7],[-.13,1.37,.09,.05,.7],[-.08,1.42,.02,.02]],12,2),'#b3322b'));
  g.push(tint(new T.SphereGeometry(.142,20,16).scale(.92,1.02,1.1).translate(0,1.53,.13),H));g.push(tint(new T.SphereGeometry(.143,18,10,Math.PI*1.18,Math.PI*.64,1.05,.72).scale(.95,1.02,1.12).rotateY(Math.PI*1.0).translate(0,1.54,.137),'#0a0d10'));g.push(tint(loft([[.04,1.44,.09,.04],[.16,1.445,.112,.05,.8],[.27,1.45,.085,.042,.8],[.315,1.455,.04,.022]],16,3),H));
  for(const x of[-1,1]){limb([x*.19,1.33,.0],[x*.3,1.13,.13],.062,.05,J);limb([x*.3,1.13,.13],[x*.31,1.02,.33],.048,.036,J);g.push(tint(new T.SphereGeometry(.044,10,8).scale(1.1,.9,1.2).translate(x*.31,1.015,.35),'#0d0e10'));limb([x*.1,.95,-.26],[x*.235,.8,.1],.088,.066,P);limb([x*.235,.8,.1],[x*.2,.44,-.17],.062,.046,P);g.push(tint(loft([[-.27,.4,.03,.045],[-.2,.41,.045,.06,.8],[-.06,.385,.042,.04,.8],[.03,.375,.02,.02]],10,2).translate(x*.2,0,0),'#111214'))}return mergeG(g)}
