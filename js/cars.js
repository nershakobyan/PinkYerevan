// Original car designs, lofted from side profiles, drawn as instances.
import * as T from 'three';
import {clamp,lerp,sstep,TAU} from './core.js';
import {U,env} from './env.js';
import {mergeG,tint,cv,tex} from './ground.js';
import {proBuild,driverGeo} from './carkit.js';
const curve=(pts,z)=>{if(z<=pts[0][0])return pts[0][1];for(let i=1;i<pts.length;i++)if(z<=pts[i][0]){const a=pts[i-1],b=pts[i],t=(z-a[0])/(b[0]-a[0]);const m=k=>{const p=pts[k-1]||pts[k],q=pts[k+1]||pts[k];return(q[1]-p[1])/((q[0]-p[0])||1)};const h=b[0]-a[0],t2=t*t,t3=t2*t;const lim=(m1,s)=>Math.sign(m1)===Math.sign(s)?Math.sign(s)*Math.min(Math.abs(m1),Math.abs(s)*2.2):0,s=(b[1]-a[1])/h;return(2*t3-3*t2+1)*a[1]+(t3-2*t2+t)*h*lim(m(i-1),s)+(-2*t3+3*t2)*b[1]+(t3-t2)*h*lim(m(i),s)}return pts.at(-1)[1]};
// z: rear negative, front positive. deck = hood/belt/boot line, roof = cabin line.
export const TYPES={
  sevan:{pro:'sov',tint:1,bow:.03,rake:.015,name:'Sevan 21',cls:'City classic',L:4.12,W:1.64,wb:2.43,wr:.3,ww:.19,sill:.205,ef:.965,round:.035,arch:1.1,deck:[[-2.06,.865],[-1.2,.885],[.6,.875],[1.5,.85],[2.06,.815]],roof:[[-1.5,.9],[-1.0,1.35],[-.6,1.39],[.1,1.39],[.42,1.36],[.95,.9]],pil:[-.02],rim:2,face:'sov',mass:1000,top:39,acc:7.2,grip:9.2,colors:['#f1f0ea','#f1f0ea','#8d1f22','#1b1d20','#5b7d94','#c8b48a','#2f4a3a'],price:0,
    cab:{by:.875,hh:1.35,crown:.04,bw:.745,tw:.6,zc:.98,cb:.1,zh:.44,hb:.03,zb:-1.5,zr:-1.03,rb:.05,win:[[.74,-.12,.35,-.12],[-.2,-1.13,-.2,-.93]],back:[.045,.06,.06]}},
  kond:{bow:.17,rake:.09,fen:.025,cre:.5,name:'Kond Mini',cls:'Hatchback',L:3.75,W:1.7,wb:2.5,wr:.31,ww:.19,sill:.24,ef:.84,round:.2,box:.35,tum:.76,deck:[[-1.87,.92],[-1.2,.98],[.5,.94],[1.4,.84],[1.87,.66]],roof:[[-1.82,.94],[-1.5,1.38],[-1,1.5],[-.1,1.52],[.35,1.44],[1.15,.92]],pil:[-.25],rim:1,face:'pod',mass:1050,top:43,acc:8,grip:10.2,colors:['#c9322e','#f0f0ee','#3f6fa8','#e08a2c','#2d3338','#8fb5a6'],price:1500},
  garni:{pro:'lux',tint:1,bow:.13,rake:.05,fen:.012,name:'Garni E',cls:'Executive saloon',L:5.16,W:1.91,wb:3.12,wr:.36,ww:.245,sill:.21,ef:.92,round:.1,arch:1.1,deck:[[-2.58,.95],[-1.8,1.0],[-.4,.985],[1.1,.965],[1.9,.92],[2.58,.8]],roof:[[-1.8,1.0],[-1.1,1.4],[-.6,1.46],[.1,1.46],[.35,1.42],[1.25,.97]],pil:[-.16],rim:2,face:'lux',mass:1950,top:58,acc:10,grip:11,colors:['#0c0d0f','#0c0d0f','#0c0d0f','#e9e9e6','#5d6369','#1b2438'],price:6500,
    cab:{by:.975,hh:1.415,crown:.05,bw:.835,tw:.63,zc:1.26,cb:.24,zh:.36,hb:.08,zb:-1.9,zr:-1.16,rb:.14,win:[[.9,-.14,.13,-.16],[-.23,-1.34,-.245,-1.02]],back:[.05,.06,.05]}},
  hrazdan:{pro:'hyb',bow:.2,rake:.07,fen:.02,name:'Hrazdan Hybrid',cls:'City hybrid',L:4.56,W:1.78,wb:2.7,wr:.325,ww:.215,sill:.2,ef:.9,round:.13,arch:1.1,deck:[[-2.28,1.0],[-1.9,1.04],[-.7,.98],[.9,.94],[1.6,.86],[2.28,.67]],roof:[[-2.0,1.05],[-1.0,1.4],[-.4,1.47],[.1,1.47],[.4,1.42],[1.4,.92]],pil:[-.16],rim:1,face:'hyb',mass:1390,top:47,acc:8.4,grip:10.4,colors:['#f1f1ef','#f1f1ef','#b9bdc0','#3a4650','#7a1f27','#0f1113'],price:3400,
    cab:{by:.95,hh:1.42,crown:.05,bw:.775,tw:.575,zc:1.44,cb:.24,zh:.36,hb:.07,zb:-2.08,zr:-.98,rb:.13,win:[[1.0,-.1,.16,-.12],[-.19,-1.3,-.21,-.94]],back:[.05,.06,.05]}},
  aragats:{pro:'forte',bow:.05,rake:.02,fen:0,cre:0,name:'Aragats 4x4',cls:'Luxury off-roader',L:4.62,W:1.9,wb:2.86,wr:.41,ww:.28,sill:.42,ef:.965,round:.05,box:1,tum:.86,arch:1.13,deck:[[-2.31,1.17],[-1.2,1.18],[.75,1.175],[1.7,1.15],[2.31,1.11]],roof:[[-2.3,1.2],[-2.2,1.94],[-1.8,1.97],[.2,1.97],[.42,1.94],[.86,1.2]],pil:[-1.02,-.08],rim:3,face:'forte',mass:2300,top:52,acc:9.4,grip:10,colors:['#101214','#101214','#e9e6df','#59624a','#6d7379','#1f2f45'],price:9500,
    cab:{by:1.165,hh:1.93,crown:.035,bw:.905,tw:.8,zc:.92,cb:.05,zh:.5,hb:.03,zb:-2.2,zr:-2.1,rb:.02,win:[[.72,-.08,.36,-.08],[-.18,-1.05,-.18,-1.03],[-1.2,-2.06,-1.18,-1.98]],back:[.1,.1,.14]}},
  nairi:{pro:'nova',bow:.09,rake:.03,fen:0,cre:0,name:'Nairi 90',cls:'Sports saloon',L:4.52,W:1.74,wb:2.72,wr:.32,ww:.225,sill:.21,ef:.93,round:.05,box:1,tum:.78,arch:1.13,deck:[[-2.26,.925],[-1.7,.945],[-.4,.905],[.95,.885],[1.7,.83],[2.26,.755]],roof:[[-1.62,.95],[-1.02,1.34],[-.6,1.39],[.05,1.39],[.3,1.36],[1.08,.9]],pil:[-.2],rim:5,face:'nova',mass:1420,top:62,acc:11,grip:11.6,colors:['#0f1113','#0f1113','#c9ccce','#8d1f22','#1b2a4a','#f1f1ef','#24433a'],price:4800,
    cab:{by:.9,hh:1.335,crown:.05,bw:.79,tw:.585,zc:1.12,cb:.2,zh:.34,hb:.07,zb:-1.58,zr:-1.0,rb:.12,win:[[.78,-.16,.13,-.18],[-.25,-1.08,-.265,-.84]],back:[.05,.05,.05]}},
  lori:{pro:'van',bow:.1,rake:.04,name:'Lori Van',cls:'Minibus',L:5.5,W:1.99,wb:3.36,wr:.345,ww:.215,sill:.34,ef:.95,round:.12,arch:1.12,deck:[[-2.75,1.2],[1.4,1.2],[2.1,1.1],[2.75,.86]],roof:[[-2.72,1.2],[-2.64,2.38],[-2,2.46],[.8,2.46],[1.1,2.4],[2.0,1.2]],pil:[-1.5,-.4,.55],rim:0,face:'van',mass:2300,top:36,acc:5.4,grip:8.6,colors:['#f3f2ed','#f3f2ed','#f3f2ed','#e6b32f','#d9d6cf'],price:3000,
    cab:{by:1.19,hh:2.38,crown:.08,bw:.935,tw:.82,zc:2.02,cb:.14,zh:1.14,hb:.06,zb:-2.68,zr:-2.6,rb:.02,fy:.62,seat:.95,mz:.3,win:[[1.6,.62,1.0,.62],[.5,-.5,.5,-.5],[-.61,-1.6,-.61,-1.6],[-1.71,-2.56,-1.71,-2.5]],back:[.07,.08,.24]}},
  arpa:{bow:.27,rake:.12,fen:.06,cre:.7,name:'Arpa GT',cls:'Sports coupe',L:4.42,W:1.89,wb:2.62,wr:.345,ww:.27,sill:.19,ef:.8,round:.2,box:.25,tum:.68,deck:[[-2.21,.9],[-1.65,.95],[-.9,.9],[.5,.84],[1.5,.79],[2.21,.55]],roof:[[-1.98,.93],[-1.1,1.18],[-.45,1.29],[-.05,1.29],[.25,1.24],[1.12,.84]],pil:[-.6],rim:4,face:'slim',mass:1400,top:68,acc:13.2,grip:12.6,colors:['#d8452b','#f0b429','#1c3f6e','#e8e8e8','#1b1d20'],price:14000,spoiler:1},
  zvart:{pro:'low',bow:.3,rake:.05,fen:.03,hip:[.15,.05],name:'Zvart V12',cls:'Hypercar',L:4.66,W:2.02,wb:2.7,wr:.352,ww:.31,sill:.135,ef:.9,round:.07,arch:1.08,deck:[[-2.33,.83],[-1.6,.86],[-.7,.8],[.5,.735],[1.4,.62],[2.33,.415]],roof:[[-1.8,.86],[-.75,1.13],[-.4,1.17],[-.05,1.17],[.2,1.1],[1.3,.68]],pil:[-.42],rim:4,face:'low',mass:1350,top:84,acc:17,grip:14.4,colors:['#e4572e','#e4572e','#d9b01c','#f4f1ea','#1d1f22','#3f7d3a'],price:38000,
    cab:{by:.77,hh:1.14,crown:.035,bw:.79,tw:.52,zc:1.32,cb:.3,zh:.06,hb:.1,zb:-1.8,zr:-.62,rb:.12,dash:.3,seat:-.3,win:[[.86,-.42,-.12,-.44]],back:[.09,.07,.05]}}
};
const GOLD='#c9a15a';
function build(s,hi){
  if(s.pro)return proBuild(s,hi,curve);
  const out={paint:[],glass:[],dark:[],chrome:[],front:[],rear:[],plate:[]};
  const {L,W,wb,wr,sill}=s,h=L/2,NZ=hi?84:26,za=wb/2,zr=-wb/2+(-s.L/2+wb/2)*.06;const zf=za+.02;
  const ax=[zf,zr],ar=wr*1.16;
  const zs=[];for(let i=0;i<=NZ;i++){const t=i/NZ*2-1;zs.push(h*Math.sign(t)*(1-Math.pow(1-Math.abs(t),1.35)))}
  const hwAt=z=>{const t=Math.abs(z)/h,c=s.bow>.1?.1:.045,e=clamp((Math.abs(z)-(h-c))/c);return W/2*(1-(1-s.ef)*Math.pow(t,z>0?4.2:5.5))*(1-.02*Math.cos(z/h*Math.PI))-c*.8*(1-Math.sqrt(Math.max(0,1-e*e)))};
  // everything on the nose and tail is bent by the same curve, so lamps, grilles and bumpers stay on the body
  const yb=sill+.36,def=(x,y,z)=>{const k=sstep(h-.62,h,Math.abs(z));if(!k)return z;const u=x/(W/2);return z-Math.sign(z)*k*(s.bow*u*u+s.rake*sstep(yb-.04,yb+.3,y)*(z>0?1:.7)+.05*sstep(sill+.14,sill-.02,y))};
  const bend=(g,re)=>{const p=g.attributes.position;for(let i=0;i<p.count;i++)p.setZ(i,def(p.getX(i),p.getY(i),p.getZ(i)));if(re)g.computeVertexNormals()};
  const topAt=z=>{let y=curve(s.deck,z);const k=(Math.abs(z)-(h-s.round))/s.round;if(k>0)y-=s.round*.9*(1-Math.sqrt(Math.max(0,1-k*k)));return y};
  const botAt=z=>{let y=sill+sstep(.86,1,Math.abs(z)/h)*.08;for(const a of ax){const d=Math.abs(z-a);if(d<ar)y=Math.max(y,wr+Math.sqrt(ar*ar-d*d)*.97)}return y};
  const b=s.box;
  const sect=z=>{const w=hwAt(z),t=topAt(z),y0=sill,H=t-y0,bo=botAt(z),nearA=Math.max(...ax.map(a=>1-clamp((Math.abs(z-a)-ar)/.16)));const fl=.022*nearA;
    const P=[[.945,0],[.985,.1],[1,.28],[1.003,.5],[.992,.72],[lerp(.955,.985,b),.86],[lerp(.89,.965,b),.955],[lerp(.8,.93,b),.992],[.55,1.0],[.28,1.0],[0,1.0]];const cr=lerp(.045,.018,b)*W/2,fb=s.fen*Math.max(...ax.map((a,i)=>Math.exp(-(((z-a)/(i?.46:.4))**2))));
    return P.map(([x,y],i)=>{let yy=y0+H*y+fb*[0,0,0,0,.25,.65,.95,1,.35,.05,0][i];if(yy<bo)yy=Math.min(bo+i*.004,t+fb*.8-.02);if(i>6)yy+=cr*(1-x*x);return[x*w+(i<5?fl:0),yy]})};
  const loft=(rows,f,to)=>{ // rows: [ [x,y,z]... ] smooth normals, faces sorted into materials by f
    const n=rows[0].length,p=[],ix=[];for(const r of rows)for(const v of r)p.push(v[0],v[1],def(...v));for(let i=0;i<rows.length-1;i++)for(let j=0;j<n-1;j++){const a=i*n+j,b=a+1,c=a+n,d=c+1;ix.push(a,c,b,b,c,d)}
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(ix);g.computeVertexNormals();
    const by={};for(let i=0;i<rows.length-1;i++)for(let j=0;j<n-1;j++){const m=f(i,j);if(!m)continue;const a=i*n+j;(by[m]??=[]).push(a,a+n,a+1,a+1,a+n,a+n+1)}
    for(const m in by){const u=[...new Set(by[m])],mp=new Map(u.map((v,i)=>[v,i])),g2=new T.BufferGeometry(),q=[],nn=[];const A=g.attributes.position.array,B=g.attributes.normal.array;for(const v of u){q.push(A[v*3],A[v*3+1],A[v*3+2]);nn.push(B[v*3],B[v*3+1],B[v*3+2])}g2.setAttribute('position',new T.Float32BufferAttribute(q,3));g2.setAttribute('normal',new T.Float32BufferAttribute(nn,3));g2.setIndex(by[m].map(v=>mp.get(v)));to[m].push(g2)}};
  const mir=(r,z)=>[...r.map(([x,y])=>[-x,y,z]),...r.slice(0,-1).reverse().map(([x,y])=>[x,y,z])];
  const body=zs.map(z=>mir(sect(z),z));loft(body,()=>'paint',out);
  for(const e of[0,NZ]){const r=body[e],n=11,C=hi?14:5,p=[],ix=[];for(let j=0;j<n;j++)for(let c=0;c<=C;c++)p.push(-r[j][0]*(c/C*2-1)*(e?-1:1)*-1,r[j][1],r[j][2]);for(let j=0;j<n-1;j++)for(let c=0;c<C;c++){const a=j*(C+1)+c,d=a+C+1;ix.push(a,a+1,d,a+1,d+1,d)}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(ix);bend(g,true);if(g.attributes.normal.getZ((n>>1)*(C+1)+(C>>1))*(e?1:-1)<0){for(let i=0;i<ix.length;i+=3)[ix[i+1],ix[i+2]]=[ix[i+2],ix[i+1]];g.setIndex(ix);g.computeVertexNormals()}out.paint.push(g)}
  // cabin
  const R=s.roof,z0=R[0][0],z1=R.at(-1)[0],GN=hi?40:14,pk=Math.max(...R.map(r=>r[1])),gr=[],gz=[];
  for(let i=0;i<=GN;i++){const z=lerp(z0,z1,i/GN);gz.push(z)}
  const cab=gz.map(z=>{const w=hwAt(z)*lerp(.9,.965,b),d=topAt(z)-.015,t=Math.max(d+.012,curve(R,z)),H=t-d,k=clamp(H/(pk-d)),tw=lerp(w,hwAt(z)*s.tum,k);const e=.07*k;const r=[[w,d],[lerp(w,tw,.07),d+H*.07],[lerp(w,tw,.86),d+H*.84],[tw*.985,d+H*.955],[tw*.93,t-.004],[tw*.8,t+.012*k],[tw*.42,t+.03*k],[0,t+.036*k]];return mir(r,z)});
  const slope=i=>{const z=(gz[i]+gz[i+1])/2,e=.04;return(curve(R,z+e)-curve(R,z-e))/(2*e)};
  loft(cab,(i,j)=>{const jj=j<7?j:13-j,z=(gz[i]+gz[i+1])/2,H=curve(R,z)-topAt(z),sl=Math.abs(slope(i));
    if(jj>=4)return sl>.26&&H>.03?(jj===4?'paint':'glass'):'paint';if(jj===1){if(H<.17)return'paint';for(const p of s.pil)if(Math.abs(z-p)<.055)return'dark';if(s.L>5&&z<-.5&&z>-9)return'glass';return'glass'}return jj===0?'dark':'paint'},out);
  // helpers
  const bx=(m,w,hh,d,x,y,z,c,rx=0,ry=0)=>{const g=new T.BoxGeometry(w,hh,d,w>.5&&d<.4?(hi?12:4):1,1,1);if(rx)g.rotateX(rx);if(ry)g.rotateY(ry);g.translate(x,y,z);bend(g);out[m].push(c?tint(g,c):g)};
  const cy=(m,r,d,x,y,z,c,seg=18)=>{const g=new T.CylinderGeometry(r,r,d,seg);g.rotateX(Math.PI/2);g.translate(x,y,z);const dz=def(x,y,z)-z;if(Math.abs(z)>h-.5)g.translate(0,0,dz);out[m].push(c?tint(g,c):g)};
  const rb=(m,w,hh,d,x,y,z,c,r=.03,ry=0)=>{ // rounded slab facing z
    r=Math.min(r,hh/2-.001,w/2-.001);const xs=[],k=hi?4:1,n=Math.max(1,Math.ceil(w/(hi?.09:.3)));for(let i=0;i<=k;i++)xs.push(-w/2+r*(1-Math.cos(i/k*Math.PI/2)));for(let i=1;i<n;i++)xs.push(lerp(-w/2+r,w/2-r,i/n));for(let i=k;i>=0;i--)xs.push(w/2-r*(1-Math.cos(i/k*Math.PI/2)));
    const p=[],Y=q=>{const e=Math.max(0,Math.abs(q)-(w/2-r));return hh/2-r+Math.sqrt(Math.max(0,r*r-e*e))},Q=(...v)=>{for(const i of[0,1,2,0,2,3])p.push(...v[i])};
    for(let i=1;i<xs.length;i++){const a=xs[i-1],b2=xs[i],A=Y(a),B=Y(b2),f=d/2;if(b2-a<1e-5)continue;Q([a,-A,f],[b2,-B,f],[b2,B,f],[a,A,f]);Q([b2,-B,-f],[a,-A,-f],[a,A,-f],[b2,B,-f]);Q([a,A,f],[b2,B,f],[b2,B,-f],[a,A,-f]);Q([a,-A,-f],[b2,-B,-f],[b2,-B,f],[a,-A,f])}
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));if(ry&&Math.abs(z)<h-.4)g.rotateY(ry);g.translate(x,y,z);bend(g,true);out[m].push(c?tint(g,c):g)};
  const plate=(y,z,e)=>{const g=new T.PlaneGeometry(.52,.112);if(e<0)g.rotateY(Math.PI);g.translate(0,y,z);const dz=def(0,y,z)-z;g.translate(0,0,dz);out.plate.push(g)};
  const fw=hwAt(h-.1)-.03,ty=topAt(h-.05),ry=topAt(-h+.05),D='#17181a',K='#2b2d30',SEAT=s.chrome?'#7a5a42':s.spoiler?'#7d2a26':'#4d4a48';
  // underside, wells, bumpers, plates
  bx('dark',W*.84,.12,L*.93,0,sill+.03,0,'#0d0e0f');for(const a of ax){const g=new T.CylinderGeometry(ar*.985,ar*.985,W*.93,hi?24:10,1,false);g.rotateZ(Math.PI/2);g.translate(0,wr+.0,a);const p=g.attributes.position;for(let i=0;i<p.count;i++){if(p.getY(i)<wr*.9)p.setY(i,wr*.9);p.setY(i,Math.min(p.getY(i),topAt(p.getZ(i))+s.fen*.5-.07))}out.dark.push(tint(g,'#0b0b0c'))}
  const fz=h,face=s.face;
  if(face==='round'){rb('dark',fw*1.86,.24,.03,0,ty-.2,fz+.005,D,.03);for(const x of[-1,1]){cy('chrome',.108,.05,x*fw*.74,ty-.2,fz+.012,'#ddd');cy('front',.088,.05,x*fw*.74,ty-.2,fz+.024);bx('rear',.16,.17,.03,x*fw*.8,ry-.2,-fz-.006);bx('front',.1,.05,.03,x*fw*.78,ty-.37,fz+.012)}for(let i=0;i<5;i++)bx('chrome',fw*1.2,.012,.02,0,ty-.28+i*.04,fz+.022,'#cfd2d4');bx('chrome',W*.97,.1,.13,0,sill+.17,fz+.05,'#c9ccce');bx('chrome',W*.97,.1,.13,0,sill+.17,-fz-.05,'#c9ccce')}
  if(face==='pod'){const van=L>5;for(const x of[-1,1]){rb('dark',.38,.2,.05,x*fw*.74,ty-.17,fz-.012,'#101112',.08);rb('front',.31,.125,.03,x*fw*.73,ty-.155,fz+.004,null,.058);rb('front',.29,.02,.03,x*fw*.73,ty-.243,fz+.004,null,.009);rb('dark',.2,van?.5:.4,.05,x*fw*.88,ry-(van?.34:.25),-fz+.012,'#101112',.05);rb('rear',.15,van?.44:.34,.03,x*fw*.88,ry-(van?.34:.25),-fz-.004,null,.045);rb('dark',.22,.12,.05,x*fw*.76,sill+.17,fz-.008,D,.045);cy('front',.036,.03,x*fw*.76,sill+.17,fz+.02)}
    rb('dark',fw*1.05,.17,.05,0,sill+.2,fz-.0,'#0c0d0e',.06);for(let i=0;i<4;i++)rb('dark',fw*.98,.013,.03,0,sill+.145+i*.037,fz+.018,'#2f3235',.006);rb('dark',fw*.84,.05,.04,0,ty-.17,fz-.004,'#101112',.02);rb('chrome',fw*.8,.013,.03,0,ty-.17,fz+.012,'#dfe2e4',.006);rb('dark',fw*1.78,.17,.05,0,sill+.1,-fz+.002,K,.05);rb('chrome',.2,.02,.03,0,ry-.1,-fz-.01,'#d5d9dc',.008)}
  if(face==='slim'){for(const x of[-1,1]){rb('dark',.52,.135,.05,x*fw*.7,ty-.125,fz-.012,'#0c0d0e',.05);rb('front',.42,.06,.03,x*fw*.7,ty-.105,fz+.004,null,.028);rb('front',.42,.016,.03,x*fw*.7,ty-.165,fz+.004,null,.007);rb('dark',.56,.13,.05,x*fw*.72,ry-.16,-fz+.012,'#0c0d0e',.05);rb('rear',.5,.085,.03,x*fw*.72,ry-.155,-fz-.004,null,.035);rb('dark',.34,.16,.05,x*fw*.72,sill+.19,fz-.008,D,.05);rb('chrome',.24,.018,.03,x*fw*.72,sill+.12,fz+.008,'#aeb3b6',.006);rb('chrome',.17,.07,.1,x*fw*.62,sill+.12,-fz+.0,'#c4c8cb',.034);rb('dark',.14,.05,.11,x*fw*.62,sill+.12,-fz-.002,'#0a0a0a',.024)}
    const gh=s.chrome?.3:.2,gy=s.chrome?ty-.29:sill+.2,gw=fw*(s.chrome?.82:.86);if(s.chrome)rb('chrome',gw+.05,gh+.05,.04,0,gy,fz-.004,'#d5d9dc',.09);rb('dark',gw,gh,.05,0,gy,fz+.004,'#0b0c0d',.07);for(let i=0;i<(s.chrome?7:4);i++)rb(s.chrome?'chrome':'dark',gw*.94,s.chrome?.011:.014,.03,0,gy-gh*.4+i*gh*(s.chrome?.133:.26),fz+.022,s.chrome?'#c3c8cb':'#2c2f32',.005);
    rb('rear',fw*.9,.022,.03,0,ry-.14,-fz-.006,null,.01);rb('dark',fw*1.75,.17,.05,0,sill+.1,-fz+.004,K,.05);rb('dark',fw*1.86,.05,.26,0,sill+.055,fz-.12,'#0e0f10',.015)}
  if(face==='box'){rb('dark',fw*1.84,.3,.04,0,ty-.24,fz+.005,D,.04);for(const x of[-1,1]){cy('chrome',.135,.05,x*fw*.72,ty-.24,fz+.02,'#777b7e');cy('front',.11,.05,x*fw*.72,ty-.24,fz+.03);rb('rear',.13,.34,.05,x*fw*.88,ry-.28,-fz-.005,null,.03)}for(let i=0;i<7;i++)bx('dark',.035,.24,.05,(i-3)*.13,ty-.24,fz+.014,'#3b3e41');bx('dark',W*.98,.2,.2,0,sill+.13,fz+.06,K);bx('dark',W*.98,.2,.2,0,sill+.13,-fz-.06,K);for(const a of ax)for(const x of[-1,1]){const g=new T.TorusGeometry(ar*1.03,.05,6,hi?18:8,Math.PI);g.rotateY(Math.PI/2);g.translate(x*(W/2+.005),wr,a);out.dark.push(tint(g,K))}const g=new T.CylinderGeometry(wr*.96,wr*.96,.22,20);g.rotateX(Math.PI/2);g.translate(.12,1.08,-fz-.14);out.dark.push(tint(g,'#1a1b1c'))}
  if(face==='blade'){for(const x of[-1,1]){rb('dark',.5,.1,.06,x*fw*.7,ty-.05,fz-.03,'#0a0b0c',.03);rb('front',.44,.03,.05,x*fw*.7,ty-.035,fz-.012,null,.013);rb('dark',.5,.17,.06,x*fw*.66,sill+.13,fz-.006,'#0b0c0d',.05);for(let i=0;i<3;i++)rb('dark',.44,.012,.03,x*fw*.66,sill+.09+i*.04,fz+.022,'#2a2d30',.005);cy('chrome',.085,.16,x*.17,.5,-fz-.02,'#a5abaf',22);cy('dark',.068,.165,x*.17,.5,-fz-.025,'#08080a',20)}
    rb('dark',fw*1.86,.3,.05,0,ry-.32,-fz+.006,'#0c0d0e',.07);rb('rear',fw*1.8,.034,.03,0,ry-.2,-fz-.012,null,.015);for(let i=0;i<9;i++)bx('dark',.012,.2,.03,(i-4)*.19,ry-.36,-fz-.012,'#24272a');for(let i=0;i<6;i++)bx('dark',.022,.16,.34,(i-2.5)*.24,sill+.06,-fz+.08,'#0e0f10');rb('dark',fw*1.95,.035,.4,0,sill+.035,fz-.15,'#0e0f10',.01);rb('dark',fw*.5,.09,.05,0,sill+.13,fz-.0,'#0b0c0d',.03)}
  // plates, mirrors, handles, door seams, wipers, seats
  if(hi){for(const e of[1,-1]){const bump=face==='round'||face==='box',y=sill+(e>0?face==='blade'?.13:.17:bump?.4:face==='slim'?.36:.38);rb('dark',.55,.14,.02,0,y,e*(fz+(bump&&e>0?face==='box'?.165:.12:.034)),'#121314',.02);plate(y,e*(fz+(bump&&e>0?face==='box'?.18:.135:.052)),e)}
    const dz=[R.at(-1)[0]-.28,...s.pil.filter(p=>p>-1.2)];
    for(const p of dz.slice(0,2))for(const x of[-1,1])bx(s.chrome?'chrome':'dark',.02,.026,.15,x*(hwAt(p)*.996),topAt(p)-.19,p-.0+(p===dz[0]?-.72:-.62),s.chrome?'#cfd3d6':'#222');
    for(const x of[-1,1]){const mz=R.at(-1)[0]-.42,my=topAt(mz)+.09,g=new T.SphereGeometry(.1,12,8);g.scale(1.05,.68,.62);g.translate(x*(hwAt(mz)+.09),my,mz);out.paint.push(g);bx('chrome',.15,.085,.01,x*(hwAt(mz)+.09),my,mz-.058,'#9fb2bf')}
    for(const x of[-.36,.36])for(const z of s.L>5?[.55,-.5,-1.5]:R[0][0]<-1.4&&s.wb>2.6?[-.08,-.95]:[-.12]){const y=sill+.18,k=Math.min(1,(Math.min(curve(R,z-.42),curve(R,z-.2))-.1-y)/.95);if(k<.5)continue;bx('dark',.46,.14,.5,x,y+.18*k,z,SEAT);bx('dark',.46,.56*k,.12,x,y+.5*k,z-.27,SEAT,-.16);bx('dark',.26,.16*k,.09,x,y+.86*k,z-.33,SEAT)}
    const wz=R.at(-1)[0]-.52,g=new T.TorusGeometry(.17,.02,6,20);g.rotateX(-.4);g.translate(.36,topAt(wz)+.02,wz-.05);out.dark.push(tint(g,'#111'));bx('dark',W*.8,.1,.3,0,topAt(wz)-.02,wz+.25,'#1c1b1b');
    bx('dark',.6,.012,.02,-.3,topAt(z1-.06)+.03,z1-.05,'#0a0a0a',0,.12);bx('dark',.6,.012,.02,.32,topAt(z1-.06)+.03,z1-.05,'#0a0a0a',0,.12)}
  else for(const a of ax)for(const x of[-1,1]){const g=new T.CylinderGeometry(wr,wr,s.ww,14);g.rotateZ(Math.PI/2);g.translate(x*(W/2-s.ww/2),wr,a);out.dark.push(tint(g,'#1b1b1c'));const q=new T.CylinderGeometry(wr*.62,wr*.62,s.ww+.01,10);q.rotateZ(Math.PI/2);q.translate(x*(W/2-s.ww/2),wr,a);out.chrome.push(tint(q,'#9a9ea1'))}
  if(s.chrome)for(const x of[-1,1])bx('chrome',.012,.02,L*.56,x*(W/2*.998),sill+(topAt(0)-sill)*.5,-.05,'#d5d8da');
  if(s.rack){for(const x of[-.72,.72])bx('dark',.05,.05,2.3,x,1.99,-.75,K);for(let i=0;i<5;i++)bx('dark',1.5,.03,.05,0,1.99,-1.8+i*.52,K);for(const x of[-.45,-.15,.15,.45])cy('front',.075,.07,x,2.01,.45)}
  if(s.spoiler){const y=ry+(s.spoiler>1?.24:.12);const g=new T.BoxGeometry(W*.86,.03,.3,8,1,1),p=g.attributes.position;for(let i=0;i<p.count;i++)p.setY(i,p.getY(i)-Math.pow(p.getX(i)/W,2)*.12);g.rotateX(.12);g.translate(0,y,-h+.18+s.bow*.25);(s.spoiler>1?out.dark:out.paint).push(s.spoiler>1?tint(g,D):g);for(const x of[-.5,.5])bx('dark',.04,y-ry+.08,.16,x,(y+ry)/2-.02,-h+.2,D)}
  for(const k of['front','rear'])for(const g of out[k]){g.computeBoundingBox();const a=g.boundingBox,cx=(a.min.x+a.max.x)/2,cy2=(a.min.y+a.max.y)/2,H=(a.max.y-a.min.y)/2,p=g.attributes.position,u=new Float32Array(p.count*2);for(let i=0;i<p.count;i++){u[i*2]=(p.getX(i)-cx)/H;u[i*2+1]=(p.getY(i)-cy2)/H}g.setAttribute('uv',new T.BufferAttribute(u,2))}
  const o={};for(const k in out)if(out[k].length){if(k==='dark'||k==='chrome')for(const g of out[k])if(!g.attributes.color)tint(g,k==='dark'?'#1a1b1d':'#c9cdd0');o[k]=mergeG(out[k])}
  // where the lamp glow sits
  const at=l=>{let n=0,X=0,Y=0,Z=0;for(const g of l){g.computeBoundingBox();const a=g.boundingBox,x=(a.min.x+a.max.x)/2,y=(a.min.y+a.max.y)/2;if(x<.2||y>1.3||y<sill+.22)continue;n++;X+=x;Y+=y;Z+=(a.min.z+a.max.z)/2}return n?[X/n,Y/n,Z/n]:[W*.38,.65,0]};o.lf=at(out.front);o.lr=at(out.rear);
  o.axles=ax;const zd=R.at(-1)[0]-.28,four=s.L>3.9&&!s.spoiler,mid=s.pil.filter(p=>p>-1.2).sort((a,b)=>b-a);
  o.U={pA:new T.Vector4(R.at(-1)[0]+.03,R[0][0]-.03,h,W/2),pB:new T.Vector4(ax[0],ax[1],ar,sill),pD:new T.Vector4(zd,mid[0]??-.2,four?(L>5?mid[1]??-.4:ax[1]+ar*.72):mid[0]??-.2,s.L>5||s.pil.includes(-1.02)||s.name[0]==='K'?1:0),pE:new T.Vector4(sill+(topAt(0)-sill)*.74,s.cre,s.spoiler===2?1:0,face==='round'||face==='box'?0:1)};return o}
function wheel(kind){ // unit radius, unit width, +x is the outer side
  const lathe=(p,c,n=36)=>{const g=new T.LatheGeometry(p.map(p=>new T.Vector2(...p)),n);g.rotateZ(-Math.PI/2);return tint(g,c)};
  const d=[lathe([[.64,-.5],[.9,-.5],[.97,-.45],[1,-.32],[1,-.2],[.975,-.19],[.975,-.15],[1,-.14],[1,-.03],[.975,-.02],[.975,.02],[1,.03],[1,.14],[.975,.15],[.975,.19],[1,.2],[1,.32],[.97,.45],[.93,.49],[.88,.5],[.87,.515],[.8,.52],[.79,.505],[.7,.5],[.67,.46]],'#19191a')];
  const cyl=(r,w,x,c,n=26)=>{const g=new T.CylinderGeometry(r,r,w,n);g.rotateZ(Math.PI/2);g.translate(x,0,0);return tint(g,c)};d.push(cyl(.62,.2,-.32,'#1b1c1e'));
  const m=[],col=['#cfd3d5','#b7bcc0','#d3d6d8','#75797c','#c3c6c8','#d9dcde'][kind],dk=['#8d9194','#6f7478','#7d8286','#3a3d40','#54575a','#6f7376'][kind];
  m.push(cyl(.47,.05,-.08,'#8e9396'),cyl(.2,.1,-.03,'#5b5f62'));for(let i=0;i<10;i++){const a=i/10*TAU,g=cyl(.022,.055,-.078,'#3a3c3e',6);g.translate(0,Math.cos(a)*.36,Math.sin(a)*.36);m.push(g)}
  m.push(lathe([[.6,-.45],[.62,.28],[.655,.44],[.68,.505],[.715,.525],[.725,.49]],col));m.push(lathe([[.715,.525],[.735,.5],[.73,.44]],'#e6e9ea'));
  if(kind===0){const c=new T.SphereGeometry(.62,28,10,0,TAU,0,.9);c.scale(1,.4,1);c.rotateZ(-Math.PI/2);c.translate(.18,0,0);m.push(tint(c,col));m.push(cyl(.16,.06,.44,'#e9ecee'));for(let i=0;i<12;i++){const a=i/12*TAU,g=cyl(.035,.02,.35,'#2a2c2e',8);g.translate(0,Math.cos(a)*.5,Math.sin(a)*.5);m.push(g)}}
  else{const n=[0,6,10,8,5,7][kind],w0=[0,.13,.06,.1,.055,.105][kind],w1=[0,.1,.045,.13,.05,.085][kind]; // tapered spokes that dish inwards
    const spoke=(rot)=>{const p=[],Q=(...v)=>{for(const i of[0,1,2,0,2,3])p.push(...v[i])},S=[[.1,.3,w0*1.25],[.3,.36,w0],[.5,.4,w1],[.66,.47,w1*1.25]];for(let i=1;i<S.length;i++){const[a,x,u]=S[i-1],[b,y,v]=S[i],D=.13,e=.72;Q([x,a,-u*e],[y,b,-v*e],[y,b,v*e],[x,a,u*e]);for(const s of[-1,1]){const A=[x,a,s*u*e],B=[y,b,s*v*e],C=[y-D,b,s*v],E=[x-D,a,s*u];s>0?Q(A,B,C,E):Q(E,C,B,A)}}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.computeVertexNormals();if(g.attributes.normal.getX(0)<0){const q=g.attributes.position;for(let i=0;i<q.count;i+=3){const t=[q.getX(i),q.getY(i),q.getZ(i)];q.setXYZ(i,q.getX(i+1),q.getY(i+1),q.getZ(i+1));q.setXYZ(i+1,...t)}g.computeVertexNormals()}g.rotateX(rot);return g};
    for(let i=0;i<n;i++)for(const o of kind===4?[-.17,.17]:[0]){const g=spoke(i/n*TAU+o),c=new T.Color(col),e=new T.Color(dk),p=g.attributes.normal,a=new Float32Array(p.count*3);for(let k=0;k<p.count;k++){const q=p.getX(k)>.6?c:e;a.set([q.r,q.g,q.b],k*3)}g.setAttribute('color',new T.BufferAttribute(a,3));m.push(g)}
    m.push(cyl(.15,.14,.28,col,18),cyl(.085,.03,.36,dk,16));for(let i=0;i<5;i++){const a=i/5*TAU,g=cyl(.02,.03,.355,'#2a2c2e',6);g.translate(0,Math.cos(a)*.115,Math.sin(a)*.115);m.push(g)}}
  return[mergeG(d),mergeG(m)]}
export function makeCars(scene,q){
  const paint=new T.MeshPhysicalMaterial({color:'#fff',roughness:.36,metalness:.38,clearcoat:1,clearcoatRoughness:.03,envMapIntensity:1.35});
  const livery=(mt,own,UU)=>{mt.customProgramCacheKey=()=>'carpaint';mt.onBeforeCompile=sh=>{sh.uniforms.uPol=own;for(const k in UU)sh.uniforms[k]={value:UU[k]};sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 lp,ln;').replace('#include <begin_vertex>','#include <begin_vertex>\nlp=position;ln=normal;');sh.fragmentShader=sh.fragmentShader.replace('#include <common>',`#include <common>\nvarying vec3 lp,ln;uniform float uPol;uniform vec4 pA,pB,pD,pE;float trim;
    float cut(float d){float f=fwidth(d)+1e-4;return smoothstep(.0035+f,.0035,abs(d))*min(1.,.012/f);}`).replace('#include <color_fragment>',`
#ifdef USE_COLOR
    vec3 pcol=vColor.rgb;float pol=step(2.,pcol.r);pcol.r-=4.*pol;
#else
    vec3 pcol=vec3(1.);float pol=uPol;
#endif
    diffuseColor.rgb*=pcol;if(pol>.5){float b=(lp.y-.52)/.2;if(b>0.&&b<1.){float k=mod(floor(lp.z/.36)+floor(b*2.),2.);diffuseColor.rgb=mix(vec3(.012,.05,.32),vec3(.85),k);}else if(b>1.&&b<1.12)diffuseColor.rgb=vec3(.55,.02,.04);}
    {vec3 an=abs(ln);float az=abs(lp.z),ax=abs(lp.x),sd=step(.6,an.x),up=step(.62,ln.y),g=0.; // shut lines
    float da=min(length(vec2(lp.z-pB.x,lp.y-pB.z*.86)),length(vec2(lp.z-pB.y,lp.y-pB.z*.86)))-pB.z;
    float bot=pB.w+.1,ind=step(pD.z,lp.z)*step(lp.z,pD.x)*step(bot,lp.y);
    g=max(g,sd*step(bot,lp.y)*step(.05,da)*max(cut(lp.z-pD.x-(lp.y-.6)*.06),max(cut(lp.z-pD.y),cut(lp.z-pD.z))));g=max(g,sd*step(pD.z,lp.z)*step(lp.z,pD.x)*step(.02,da)*cut(lp.y-bot));
    float hx=pA.w*.8;float hood=step(pA.x,lp.z)*step(lp.z,pA.z-.17),boot=step(-pA.z+.1,lp.z)*step(lp.z,pA.y)*(1.-pD.w);
    g=max(g,up*(hood+boot)*cut(ax-hx+max(0.,lp.z-pA.x)*.05));g=max(g,up*step(ax,hx)*cut(lp.z-pA.z+.17-ax*ax*.12)*pE.w);
    g=max(g,step(.45,an.z)*pE.w*cut(lp.y-pB.w-.36));g=max(g,sd*step(.03,da)*step(pA.z-.5,az)*cut(lp.y-pB.w-.36)*pE.w);
    g=max(g,step(.5,-ln.z)*pD.w*step(pB.w+.4,lp.y)*cut(ax-pA.w*.72));
    float fc=length(vec2(lp.z-pB.y+.1,lp.y-pB.w-.57))-.07;if(lp.x>0.)g=max(g,sd*cut(fc)*step(pD.w,.5)); // fuel cap
    diffuseColor.rgb*=1.-.8*g;
    trim=max(step(lp.y,pB.w+.065)*step(ln.y,.5),smoothstep(.022,.012,da)*sd*step(lp.y,pB.z*2.)*.75);
    if(pE.z>.5&&sd>.5){vec2 q=vec2(lp.z+.62+(lp.y-.55)*.5,lp.y-.55);float r=max(abs(q.x)/.27,abs(q.y)/(.13+q.x*.12));if(r<1.){trim=1.;diffuseColor.rgb=vec3(.05)*step(.45,fract(q.y*22.));}else if(r<1.08)diffuseColor.rgb*=.35;}
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.016),trim);
    float dirt=smoothstep(.42,0.,lp.y-pB.w)*sd*.16;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.3,.26,.22),dirt*(1.-trim));}`)
    .replace('#include <roughnessmap_fragment>','float roughnessFactor=mix(roughness,.85,trim);').replace('#include <metalnessmap_fragment>','float metalnessFactor=metalness*(1.-trim);')
    .replace('#include <normal_fragment_begin>',`#include <normal_fragment_begin>
    {float sd=smoothstep(.5,.8,abs(ln.x));vec3 upv=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz);float s1=(lp.y-pE.x-lp.z*.022)/.045,s2=(lp.y-pB.w-.2-abs(lp.z)*.02)/.05;float bmp=(s1*exp(-s1*s1)*.42-s2*exp(-s2*s2)*.34)*pE.y*sd*smoothstep(pA.z-.1,pA.z-.7,abs(lp.z));
    normal=normalize(normal+upv*bmp);nonPerturbedNormal=normal;}`)
    .replace('#include <clearcoat_normal_fragment_begin>','vec3 clearcoatNormal=normal;').replace('#include <lights_physical_fragment>','#include <lights_physical_fragment>\nmaterial.clearcoat*=1.-trim;')}};
  const glass=new T.MeshStandardMaterial({color:'#070b0d',roughness:.03,metalness:.2,transparent:true,opacity:.8,envMapIntensity:1.7});
  glass.onBeforeCompile=sh=>{sh.fragmentShader=sh.fragmentShader.replace('#include <opaque_fragment>','{vec3 sp=totalSpecular;float f=pow(1.-max(dot(normal,normalize(vViewPosition)),0.),3.);diffuseColor.a=clamp(diffuseColor.a+max(sp.r,max(sp.g,sp.b))*.9+f*.4,0.,1.);}\n#include <opaque_fragment>')};
  // lamps: bowls and ribs behind a clear cover. Colour above 1 means switched on
  const lamp=red=>{const m=new T.MeshBasicMaterial();m.defines={USE_UV:''};m.onBeforeCompile=sh=>{sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 lu;varying vec3 lv,lN;').replace('#include <begin_vertex>','#include <begin_vertex>\nlu=uv;lN=normal;').replace('#include <project_vertex>','#include <project_vertex>\nlv=mvPosition.xyz;');
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 lu;varying vec3 lv,lN;').replace('#include <color_fragment>',`#include <color_fragment>
      {vec3 v=normalize(lv);vec2 q=vec2(mod(lu.x+1.,2.)-1.,lu.y);q+=v.xy*.18;float r=length(q),on=smoothstep(.9,1.7,max(diffuseColor.r,diffuseColor.g));float edge=smoothstep(1.02,.8,abs(lu.y));`+(red?`
      float rib=.72+.28*step(.35,fract(lu.x*2.2))*step(.3,fract(lu.y*2.2+.1));float k=mix(.55*rib+.5*smoothstep(.7,.0,r),1.,on*.7);diffuseColor.rgb*=k*mix(.35,1.,edge);diffuseColor.rgb+=vec3(.5,.5,.55)*smoothstep(.86,.97,lu.y)*.25*(1.-on);`:`
      vec3 off=mix(vec3(.95,.97,1.),vec3(.16,.17,.19),smoothstep(.3,.95,r));off*=.86+.16*sin(atan(q.y,q.x)*16.)*smoothstep(.3,.6,r);off+=vec3(1.)*smoothstep(.3,.16,length(q-vec2(-.25,.3)))*.7;off=mix(off,vec3(.75,.8,.88),smoothstep(.55,.95,lu.y)*.4);
      diffuseColor.rgb=mix(off*.62*mix(.4,1.,edge),diffuseColor.rgb*(.7+.6*smoothstep(1.,.1,r)),on);`)+`}`)};m.customProgramCacheKey=()=>red?'lampR':'lampF';return m};
  const pcv=cv(512,896),pq=pcv.getContext('2d'),NUM=['34 PS 021','01 AM 374','35 SV 808','61 LU 150','36 GR 777','34 KO 463','22 AR 219','99 ZV 001'];NUM.forEach((t,i)=>{const y=i*112;pq.fillStyle='#f3f3ee';pq.fillRect(0,y,512,112);pq.strokeStyle='#1b1c1e';pq.lineWidth=5;pq.strokeRect(5,y+5,502,102);pq.fillStyle='#1f3f96';pq.fillRect(8,y+8,54,96);for(const[k,c]of['#d22630','#1f49b6','#f2a01f'].entries()){pq.fillStyle=c;pq.fillRect(17,y+20+k*9,36,9)}pq.fillStyle='#fff';pq.font='700 26px Arial,sans-serif';pq.textAlign='center';pq.fillText('AM',35,y+88);pq.fillStyle='#17181a';pq.font='700 80px "Arial Narrow",Arial,sans-serif';pq.fillText(t,284,y+85,420)});
  const plate=new T.MeshStandardMaterial({map:tex(pcv,{rep:false}),roughness:.45});plate.onBeforeCompile=sh=>{sh.fragmentShader=sh.fragmentShader.replace('#include <map_fragment>',`
#ifdef USE_COLOR
      float row=floor(vColor.r*8.);
#else
      float row=0.;
#endif
      diffuseColor*=texture2D(map,vec2(vMapUv.x,1.-(row+1.-vMapUv.y)/8.));`).replace('#include <color_fragment>','')};
  const M={paint,glass,dark:new T.MeshStandardMaterial({vertexColors:true,roughness:.6,metalness:.12}),chrome:new T.MeshStandardMaterial({vertexColors:true,roughness:.16,metalness:.95,envMapIntensity:1.5}),front:lamp(false),rear:lamp(true),plate},own=(k,t)=>{const m=M[k].clone();m.onBeforeCompile=M[k].onBeforeCompile;m.customProgramCacheKey=M[k].customProgramCacheKey;return m};
  const CAP=q.cars,pool={},G={},zero=new T.Color();
  const im=(g,m,n,sh)=>{const i=new T.InstancedMesh(g,m,n);i.instanceMatrix.setUsage(T.DynamicDrawUsage);i.frustumCulled=false;i.castShadow=sh;i.receiveShadow=sh;i.count=0;scene.add(i);return i};
  for(const t in TYPES){const hi=build(TYPES[t],true),lo=build(TYPES[t],false);G[t]=hi;TYPES[t].ax=hi.axles;TYPES[t].lf=hi.lf;TYPES[t].lr=hi.lr;const pm=paint.clone();livery(pm,{value:0},hi.U);pool[t]={};for(const[l,g]of[['hi',hi],['lo',lo]]){const o=pool[t][l]={};for(const k in M)if(g[k]){const n=l==='hi'?CAP:CAP*2;o[k]=im(g[k],k==='paint'?pm:M[k],n,k==='paint'||k==='dark'&&l==='hi');if(k==='paint'||k==='front'||k==='rear'||k==='plate')o[k].instanceColor=new T.InstancedBufferAttribute(new Float32Array(n*3),3)}}}
  const wheels=[0,1,2,3,4,5].map(k=>wheel(k).map((g,i)=>im(g,i?M.chrome:M.dark,CAP*6,true)));
  // contact shadow + headlight pool on the road, flares
  const sg=new T.PlaneGeometry(1,1);sg.rotateX(-Math.PI/2);const sc=cv(128),sx=sc.getContext('2d'),si=sx.createImageData(128,128);for(let y=0;y<128;y++)for(let x=0;x<128;x++){const u=Math.abs(x-63.5)/128,v=Math.abs(y-63.5)/128,qx=(u-.29)*1.38,qy=(v-.36)*2.6,d=Math.hypot(Math.max(qx,0),Math.max(qy,0))+Math.min(Math.max(qx,qy),0);si.data[(y*128+x)*4+3]=255*(.62*sstep(.13,.0,d)+.33*sstep(.29,.0,d))}sx.putImageData(si,0,0);
  const blob=im(sg,new T.MeshBasicMaterial({map:tex(sc),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-6,polygonOffsetUnits:-30}),400,false);blob.renderOrder=-5;
  const pc=cv(128),px=pc.getContext('2d');px.fillStyle='#000';px.fillRect(0,0,128,128);px.globalCompositeOperation='lighter';for(const x of[46,82]){px.save();px.translate(x,118);px.scale(.42,1);const g=px.createRadialGradient(0,-40,0,0,-40,78);g.addColorStop(0,'rgba(255,240,210,.8)');g.addColorStop(1,'rgba(0,0,0,0)');px.fillStyle=g;px.fillRect(-160,-130,320,160);px.restore()}
  const beamM=new T.MeshBasicMaterial({map:tex(pc),transparent:true,blending:T.AdditiveBlending,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-6,polygonOffsetUnits:-30}),beam=im(sg,beamM,160,false);beam.renderOrder=-4;
  const FN=640,fp=new Float32Array(FN*3),fc=new Float32Array(FN*3),fg=new T.BufferGeometry();fg.setAttribute('position',new T.BufferAttribute(fp,3));fg.setAttribute('color',new T.BufferAttribute(fc,3));
  const flare=new T.Points(fg,new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{h:{value:innerHeight}},vertexShader:`attribute vec3 color;varying vec3 c;uniform float h;void main(){c=color;vec4 m=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;gl_PointSize=clamp(h*1.15/-m.z,2.,110.);}`,fragmentShader:`varying vec3 c;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(c*pow(max(1.-d,0.),3.),1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`}));flare.frustumCulled=false;scene.add(flare);
  const lens=(w,h,d,x,c)=>tint(new T.BoxGeometry(w,h,d).translate(x,.05,0),c),bar=im(mergeG([lens(.5,.1,.24,-.29,'#c0122a'),lens(.5,.1,.24,.29,'#1238c8'),lens(.1,.08,.22,0,'#dfe3e6')]),new T.MeshStandardMaterial({vertexColors:true,roughness:.15,metalness:.1}),24,true),cab=im(mergeG([lens(.46,.13,.16,0,'#f2b92b'),lens(.3,.07,.165,0,'#1a1a1a')]),new T.MeshStandardMaterial({vertexColors:true,roughness:.4}),40,true);
  const drv=im(driverGeo(),new T.MeshStandardMaterial({vertexColors:true,roughness:.85}),64,false);
  const m4=new T.Matrix4(),w4=new T.Matrix4(),l4=new T.Matrix4(),Q=new T.Quaternion(),E=new T.Euler(),V=new T.Vector3(),S=new T.Vector3(),c1=new T.Color(),c2=new T.Color(),one=new T.Vector3(1,1,1);let fi=0;
  const addFlare=(x,y,z,r,g,b)=>{if(fi>=FN)return;fp[fi*3]=x;fp[fi*3+1]=y;fp[fi*3+2]=z;fc[fi*3]=r;fc[fi*3+1]=g;fc[fi*3+2]=b;fi++};
  const solo=(t,color)=>{const g=new T.Group(),geo=G[t];for(const k in M)if(geo[k]){let mt=M[k];if(k==='front'||k==='rear')mt=own(k);if(k==='paint'){mt=paint.clone();g.pol={value:0};livery(mt,g.pol,geo.U)}const m=new T.Mesh(k==='paint'||k==='glass'||k==='chrome'?geo[k].clone():geo[k],mt);m.castShadow=k==='paint'||k==='dark';m.receiveShadow=true;g.add(m);g[k]=m}g.paint.material.color.set(color);scene.add(g);g.rest=G[t];return g};
  // push the bodywork in where it was hit (local space)
  const dent=(g,lx,ly,lz,dx,dz,amt)=>{for(const k of['paint','glass','chrome']){if(!g[k])continue;const p=g[k].geometry.attributes.position;for(let i=0;i<p.count;i++){const X=p.getX(i),Y=p.getY(i),Z=p.getZ(i),d=Math.hypot(X-lx,(Y-ly)*.7,Z-lz);if(d<1){const f=(1-d)*(1-d)*amt*(.65+.7*Math.abs(Math.sin(X*23+Y*31+Z*17)));const q=g.rest[k].attributes.position,m=.085,lim=(v,r)=>Math.max(r-m,Math.min(r+m,v));p.setXYZ(i,lim(X+dx*f,q.getX(i)),lim(Y-f*.1,q.getY(i)),lim(Z+dz*f,q.getZ(i)))}}p.needsUpdate=true;if(k==='paint')g[k].geometry.computeVertexNormals()}};
  const repair=g=>{for(const k of['paint','glass','chrome'])if(g[k]){g[k].geometry.dispose();g[k].geometry=g.rest[k].clone()}};
  const siren=(c,t)=>{const on=Math.floor(t*7+c.id)%2;return on};
  return{M,G,blob,solo,dent,repair,
    // cars: {type,color,x,y,z,yaw,pitch,roll,steer,spin,brake,lights,solo?}
    draw(cars,cam,t,mine){const n=Math.max(U.uNight.value,env.gloom>.3?.55:0);fi=0;let bi=0,be=0,nb=0,nc=0,nd=0;for(const k in pool)for(const l of['hi','lo'])for(const m in pool[k][l])pool[k][l][m].count=0;for(const w of wheels)for(const i of w)i.count=0;
      const lodD=q.lod;
      for(const c of cars){const dx=c.x-cam.x,dz=c.z-cam.z,d2=dx*dx+dz*dz;if(d2>q.carFar*q.carFar)continue;const s=TYPES[c.type];E.set(c.pitch||0,c.yaw,c.roll||0,'YXZ');Q.setFromEuler(E);m4.compose(V.set(c.x,c.y+(c.sus||0),c.z),Q,one);
        const near=d2<lodD*lodD,p=pool[c.type][near?'hi':'lo'],on=c.lights&&n>.25;const fr=on?1.6+n*3:.62,br=c.brake?3.4:on?.95:.22;
        c1.setRGB(fr,fr*.95,fr*.86);c2.setRGB(br,br*.06,br*.04);
        const ry=s.ry??=Math.max(...s.roof.map(r=>r[1])),rz=s.roof.reduce((a,r)=>a+(r[1]>ry-.06?r[0]:0),0)/s.roof.filter(r=>r[1]>ry-.06).length;if(c.police&&nb<24)bar.setMatrixAt(nb++,w4.multiplyMatrices(m4,l4.makeTranslation(0,ry-.01,rz)));if(c.taxi&&nc<40)cab.setMatrixAt(nc++,w4.multiplyMatrices(m4,l4.makeTranslation(0,ry-.02,rz)));
        if(c.solo){c.solo.pol.value=c.police?1:0;c.solo.position.copy(V);c.solo.quaternion.copy(Q);c.solo.front.material.color.copy(c1);c.solo.rear.material.color.copy(c2)}
        else{const i=p.paint.count;if(i>=p.paint.instanceMatrix.count)continue;for(const k in p){p[k].setMatrixAt(i,m4);p[k].count=i+1}p.paint.instanceColor.setXYZ(i,...(c.rgb||(c.rgb=(()=>{const q=new T.Color(c.color);return[q.r+(c.police?4:0),q.g,q.b]})())));p.front.instanceColor.setXYZ(i,c1.r,c1.g,c1.b);if(p.plate)p.plate.instanceColor.setXYZ(i,((c.id||0)*3%8+.5)/8,1,1);p.rear.instanceColor.setXYZ(i,c2.r,c2.g,c2.b)}
        if((near||c.solo)&&nd<64&&(c===mine||c.net||c.chauffeur||(c.ai==='lane'||c.ai==='police'||c.ai==='script'&&!c.shop)&&!c.out&&!c.still)&&!(c.hp<=0)){const z=s.cab?s.cab.dz??-.2:s.L>5?.55:s.spoiler?-.2:-.12,y=s.cab?.fy||s.sill+(s.cab?.1:.16),k=Math.min(1.04,(curve(s.roof,z)-.05-y)/.98);drv.setMatrixAt(nd++,w4.multiplyMatrices(m4,l4.makeScale(k,k,k).setPosition(s.cab?.35:.36,y,z)))}
        if(near||c.solo){const w=wheels[s.rim];if(w[0].count+4<w[0].instanceMatrix.count)for(let a=0;a<2;a++)for(const sd of[-1,1]){const wi=a*2+(sd>0?1:0);E.set((c.spin||0)*(sd),a===0?(c.steer||0):0,0,'YXZ');if(sd<0)E.y+=Math.PI;Q.setFromEuler(E);l4.compose(V.set(sd*(s.W/2-s.ww/2+.01),s.wr+(c.wy?c.wy[wi]:0)-(c.sus||0),s.ax[a]),Q,S.set(s.ww,s.wr,s.wr));w4.multiplyMatrices(m4,l4);for(const i of w)i.setMatrixAt(i.count++,w4)}}
        if(bi<400&&d2<14400){E.set(c.gp||0,c.yaw,c.gr||0,'YXZ');Q.setFromEuler(E);const h=Math.max(0,c.y-(c.gy??c.y));if(h<4){w4.compose(V.set(c.x,(c.gy??c.y)+.06,c.z),Q,S.set(s.W*1.38*Math.max(0,1-h*.75),1,s.L*1.2*Math.max(0,1-h*.75)));blob.setMatrixAt(bi++,w4)}}
        if(on){const sy=Math.sin(c.yaw),cy=Math.cos(c.yaw),fx=dx*sy+dz*cy;for(const sd of[-1,1]){const l=fx<0?s.lf:s.lr,hx=sd*l[0],hz=l[2]+(fx<0?.06:-.06),X=c.x+cy*hx+sy*hz,Z=c.z-sy*hx+cy*hz;if(fx<0)addFlare(X,c.y+l[1],Z,.95*n,.85*n,.65*n);else if(d2<40000)addFlare(X,c.y+l[1],Z,(c.brake?.9:.32)*n,.03,.02)}
          if(be<160&&d2<22500){E.set(c.gp||0,c.yaw+Math.PI,c.gr||0,'YXZ');Q.setFromEuler(E);w4.compose(V.set(c.x+sy*(s.L/2+6.2),(c.gy??c.y)+.12,c.z+cy*(s.L/2+6.2)),Q,S.set(9,1,13));beam.setMatrixAt(be++,w4)}}
        if(c.police){const o=siren(c,t),sy=Math.sin(c.yaw),cy=Math.cos(c.yaw),y=c.y+s.ry+.1;const a=c.siren?1.9:.0;if(a){addFlare(c.x+cy*.35,y,c.z-sy*.35,o?0:a,.05,o?a*.2:0);addFlare(c.x-cy*.35,y,c.z+sy*.35,.02,o?.12:0,o?a:.1)}}
        if(c.taxi)addFlare(c.x,c.y+1.62,c.z,.5*n,.4*n,.1*n)}
      for(const k in pool)for(const l of['hi','lo'])for(const m in pool[k][l]){const i=pool[k][l][m];i.visible=i.count>0;if(i.count){i.instanceMatrix.needsUpdate=true;if(i.instanceColor)i.instanceColor.needsUpdate=true}}
      for(const w of wheels)for(const i of w){i.visible=i.count>0;if(i.count)i.instanceMatrix.needsUpdate=true}
      drv.count=nd;drv.visible=nd>0;if(nd)drv.instanceMatrix.needsUpdate=true;bar.count=nb;bar.visible=nb>0;bar.instanceMatrix.needsUpdate=true;cab.count=nc;cab.visible=nc>0;cab.instanceMatrix.needsUpdate=true;blob.count=bi;blob.instanceMatrix.needsUpdate=true;beam.count=be;beam.visible=be>0;beam.instanceMatrix.needsUpdate=true;beamM.color.setScalar(n*.55);fg.setDrawRange(0,fi);fg.attributes.position.needsUpdate=fg.attributes.color.needsUpdate=true}}}
