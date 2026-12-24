// 25,000 trees in three steps of detail: full crowns of photographed leaf sprays close by, lighter ones further, baked pictures beyond.
import * as T from 'three';
import {W,terrain,rng,TAU,addPost} from './core.js';
import {forecourt} from './fuel.js';
import {U} from './env.js';
import {PH} from './photo.js';
import {cv,tex,mergeG,tint} from './ground.js';
const wind=`{vec3 ip=vec3(instanceMatrix[3]);float w=sin(uTime*1.1+ip.x*.13+ip.z*.17)*.5+sin(uTime*2.3+ip.x*.4+position.y)*.25;transformed.x+=w*.002*position.y*position.y;transformed.z+=w*.0013*position.y*position.y;
#ifdef USE_MAP
  float fl=sin(uTime*5.3+position.x*3.1+position.z*2.3+ip.x)*.035*uv.y;transformed+=vec3(fl,fl*.6,-fl);
#endif
}`;
// plain drawn leaves, only for when the pictures cannot be loaded
function drawnLeaves(){const n=512,c=cv(n),x=c.getContext('2d'),r=rng(3);
  for(let i=0;i<150;i++){const v=96+r()*110,a=(r()-.5)*2.4,d=60+r()*r()*400,X=n/2+Math.sin(a)*d*.55,Y=n-Math.cos(a)*d;if(Y<14||X<14||X>n-14)continue;x.save();x.translate(X,Y);x.rotate(a+(r()-.5)*2);x.fillStyle=`rgb(${v*.95|0},${v|0},${v*.7|0})`;x.beginPath();x.moveTo(0,17);x.quadraticCurveTo(-13,0,0,-17);x.quadraticCurveTo(13,0,0,17);x.fill();x.restore()}
  const o=cv(1024),y=o.getContext('2d');for(const[a,b]of[[0,0],[512,0],[0,512],[512,512]])y.drawImage(c,a,b);return o}
const H=[9.6,14.5,11,9.2],CELL=[[0,.5],[0,0],[.5,0],[.5,.5]];
// one tree: 0 plane, 1 poplar, 2 conifer, 3 ash. Branches are grown first, then sprays of leaves are set along them
function treeGeo(kind,hi){
  const r=rng(kind*7+2),wood=[],P=[],N=[],UV=[],C=[],I=[],h=H[kind],up=new T.Vector3(0,1,0),V=(x,y,z)=>new T.Vector3(x,y,z),tips=[];
  // a bent, tapering limb through the given points
  const limb=(pts,ra,rb,seg)=>{const n=pts.length,p=[],nn=[],uv=[],ix=[],A=V(),B=V(),d=V();let len=0;for(let i=0;i<n;i++){d.subVectors(pts[Math.min(n-1,i+1)],pts[Math.max(0,i-1)]).normalize();if(i)len+=pts[i].distanceTo(pts[i-1]);A.set(1,0,0).addScaledVector(d,-d.x);if(A.lengthSq()<.05)A.set(0,0,1).addScaledVector(d,-d.z);A.normalize();B.crossVectors(d,A);const q=ra+(rb-ra)*i/(n-1);for(let j=0;j<=seg;j++){const a=j/seg*TAU,c=Math.cos(a),s=Math.sin(a);const X=A.x*c+B.x*s,Y=A.y*c+B.y*s,Z=A.z*c+B.z*s;p.push(pts[i].x+X*q,pts[i].y+Y*q,pts[i].z+Z*q);nn.push(X,Y,Z);uv.push(j/seg*Math.max(1,Math.round(ra*6)),len*.55)}}
    for(let i=0;i<n-1;i++)for(let j=0;j<seg;j++){const a=i*(seg+1)+j,b=a+seg+1;ix.push(a,a+1,b,b,a+1,b+1)}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('normal',new T.Float32BufferAttribute(nn,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(ix);wood.push(g)};
  const grow=(from,dir,len,ra,rb,n,bend,lift)=>{const pts=[from.clone()],d=dir.clone().normalize(),p=from.clone();for(let i=0;i<n;i++){d.x+=(r()-.5)*bend;d.z+=(r()-.5)*bend;d.y+=(r()-.5)*bend*.5+lift;d.normalize();p.addScaledVector(d,len/n);pts.push(p.clone())}limb(pts,ra,rb,ra>.12?(hi?10:6):ra>.05?(hi?6:4):3);return pts};
  const at=(pts,t)=>{const f=t*(pts.length-1),i=Math.min(pts.length-2,f|0);return pts[i].clone().lerp(pts[i+1],f-i)},dirAt=(pts,t)=>{const i=Math.min(pts.length-2,t*(pts.length-1)|0);return pts[i+1].clone().sub(pts[i]).normalize()};
  const side=(d,a,tilt)=>V(Math.cos(a),0,Math.sin(a)).multiplyScalar(Math.sin(tilt)).add(d.clone().multiplyScalar(Math.cos(tilt)));
  // roots flare a little where the trunk meets the ground
  limb([V(0,-.7,0),V(0,.02,0),V(.01,.35,0)],.36,.235,hi?10:6);
  if(kind===0||kind===3){const ash=kind===3,tr=grow(V(0,.3,0),V(.04,1,.03),h*(ash?.34:.3),.235,.17,hi?6:3,.09,.02),top=tr.at(-1),n=ash?5:6;
    for(let i=0;i<n;i++){const c=i===n-1,a=i/(n-1)*TAU+r()*.6,l=grow(c?top:at(tr,.8+.2*r()),side(up,a,c?.12:(ash?.5:.72)+r()*.22),h*(c?.44:.4+r()*.09),c?.13:.105,.03,hi?7:4,.3,ash?.05:.035);
      const m=ash?6:7;for(let k=0;k<m;k++){const t=.3+.7*k/(m-1),b=grow(at(l,t),side(dirAt(l,t),r()*TAU,.6+r()*.5),h*(.2-.07*t)*(.8+r()*.5),.035,.01,hi?4:2,.4,.06);tips.push([b,1])}tips.push([l.slice(-3),1.2])}}
  if(kind===1){const tr=grow(V(0,.3,0),V(0,1,0),h*.92,.22,.03,hi?10:5,.05,.03);for(let i=0;i<34;i++){const t=.13+.85*i/33,b=grow(at(tr,t),side(up,i*2.4+r(),.42+r()*.2),h*.2*(1-t*.62)*(.5+Math.min(1,t*4)*.6),.035,.01,hi?3:2,.12,.12);tips.push([b,1])}}
  if(kind===2){const tr=grow(V(0,.3,0),V(0,1,0),h*.95,.2,.02,hi?8:4,.03,.03);for(let i=0;i<46;i++){const t=.12+.86*i/45,b=grow(at(tr,t),side(up,i*2.4+r()*.4,1.5+r()*.2),h*.27*(1-t)*(.85+r()*.25)+.25,.03,.008,hi?3:2,.1,-.02);tips.push([b,1])}}
  // leaf sprays
  const cy=h*(kind===1?.55:kind===2?.4:.66),rx=kind===1?1.5:kind===2?2.2:3.3,ry=kind===1?6.4:kind===2?5:3,[u0,v0]=CELL[kind],q=new T.Quaternion(),q2=new T.Quaternion(),per=hi?[17,13,14,17][kind]:[2.6,2.4,2.3,2.8][kind],sz=[1.1,.95,1.05,1.25][kind]*(hi?.78:1.65);
  for(const[b,w]of tips){const n=Math.floor(per*w+r());for(let i=0;i<n;i++){const t=n<2?.6:.12+.88*i/(n-1),p=at(b,t),d=dirAt(b,t);let o=side(d,r()*TAU,kind===2?.75+r()*.4:.55+r()*.85);o.y+=kind===2?-.05:.16;o.normalize();const s=sz*(.75+r()*.5);q.setFromUnitVectors(up,o);q2.setFromAxisAngle(up,r()*TAU);q.multiply(q2);
      const k=P.length/3,fold=.16*s;for(const[a,c,z]of[[-1,0,0],[0,0,fold],[1,0,0],[-1,1,-fold*.6],[0,1,fold*.4],[1,1,-fold*.6]]){const e=V(a*s*.5,c*s,z).applyQuaternion(q).add(p);P.push(e.x,e.y,e.z);const f=V(e.x/rx,(e.y-cy)/ry,e.z/rx),ln=f.length();f.normalize();f.y+=.25;f.addScaledVector(o,.35).normalize();N.push(f.x,f.y,f.z);UV.push(u0+(a*.5+.5)*.492+.004,v0+c*.492+.004);const ao=(.42+.58*Math.min(1,Math.pow(ln,1.6)))*(.78+.22*Math.min(1,Math.max(0,(e.y-cy)/ry+1)))*(.86+.14*c);C.push(ao,ao,ao)}
      I.push(k,k+1,k+3,k+1,k+4,k+3,k+1,k+2,k+4,k+2,k+5,k+4)}}
  const l=new T.BufferGeometry();l.setAttribute('position',new T.Float32BufferAttribute(P,3));l.setAttribute('normal',new T.Float32BufferAttribute(N,3));l.setAttribute('uv',new T.Float32BufferAttribute(UV,2));l.setAttribute('color',new T.Float32BufferAttribute(C,3));l.setIndex(I);return{wood:mergeUV(wood),leaf:l,H:h}}
function mergeUV(gs){let n=0,k=0;for(const g of gs){n+=g.attributes.position.count;k+=g.index.count}const p=new Float32Array(n*3),m=new Float32Array(n*3),u=new Float32Array(n*2),ix=new Uint32Array(k);let a=0,b=0;for(const g of gs){p.set(g.attributes.position.array,a*3);m.set(g.attributes.normal.array,a*3);u.set(g.attributes.uv.array,a*2);for(let i=0;i<g.index.count;i++)ix[b+i]=g.index.array[i]+a;a+=g.attributes.position.count;b+=g.index.count}const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(p,3));g.setAttribute('normal',new T.BufferAttribute(m,3));g.setAttribute('uv',new T.BufferAttribute(u,2));g.setIndex(new T.BufferAttribute(ix,1));return g}
// sunlit leaves keep their green instead of bleaching to cream
const LEAF='{float l=dot(outgoingLight,vec3(.25,.65,.1)),k=l/(1.+l*2.7);vec3 h=outgoingLight/max(l,1e-4);outgoingLight=mix(h,vec3(.95,1.07,.42),smoothstep(.15,.9,l)*.8)*k+diffuseColor.rgb*vec3(.34,.27,.2)*uNi;}\n#include <opaque_fragment>';
// far leaves would thin out as the picture shrinks: thicken them again
const KEEP='{vec2 tx=vMapUv*TXS,dx=dFdx(tx),dy=dFdy(tx);diffuseColor.a*=1.+max(0.,.5*log2(max(max(dot(dx,dx),dot(dy,dy)),1e-6))-.8)*.09;}\n#include <alphatest_fragment>';
export function makeTrees(scene,renderer,q){
  const im=PH.leaf||drawnLeaves(),size=q.lite?512:1024,lc=cv(size),lx2=lc.getContext('2d');lx2.imageSmoothingQuality='high';lx2.drawImage(im,0,0,size,size);const lt=tex(lc,{rep:false,an:q.an}),r=rng(11),TINT=[['#8f9c5c','#99a45f','#819150','#a5a160','#8c9857'],['#8f9f5c','#9ba762','#839452'],['#7d9473','#869b72','#728a6c'],['#93a35a','#a0ab60','#869a50','#b0a95e']];
  const barkT=i=>{const c=cv(q.lite?256:512),x=c.getContext('2d');if(PH.bark)x.drawImage(PH.bark,0,i*512,512,512,0,0,c.width,c.width);else{x.fillStyle='#6e5c4c';x.fillRect(0,0,c.width,c.width);for(let k=0;k<400;k++){x.fillStyle=`rgba(${k%2?'30,22,18':'190,170,150'},.16)`;x.fillRect(r()*c.width,r()*c.width,3,20+r()*40)}}return tex(c,{an:q.an})},BK=[0,1,2].map(barkT),bark=[BK[0],BK[1],BK[2],BK[1]];
  const K=[0,1,2,3].map(k=>treeGeo(k,true)),Lo=[0,1,2,3].map(k=>treeGeo(k,false));
  const plant=([x,z,k])=>{x/=10;z/=10;const s=.7+r()*.5;if(k===0&&r()<.42)k=3;const t={x,z,y:terrain(x,z),k,s,a:r()*TAU,c:new T.Color(TINT[k][r()*TINT[k].length|0]).multiplyScalar(.85+r()*.3)};addPost(x,z,.28*s,null).tree=t;return t};
  // bake far pictures: colour in rgb, normal hint from uv
  const px=q.lite?256:512,imp=K.map((g,k)=>{const rt=new T.WebGLRenderTarget(px,px,{colorSpace:T.SRGBColorSpace,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter,samples:4}),sc=new T.Scene();sc.add(new T.Mesh(g.wood,new T.MeshBasicMaterial({map:bark[k]})),new T.Mesh(g.leaf,new T.MeshBasicMaterial({map:lt,alphaTest:.4,vertexColors:true,side:T.DoubleSide})));const w=g.H*.54,cam=new T.OrthographicCamera(-w,w,g.H*1.1,-.02*g.H,-30,30);const o=renderer.getClearColor(new T.Color()),oa=renderer.getClearAlpha();renderer.setClearColor('#5d6c38',0);renderer.setRenderTarget(rt);renderer.clear();renderer.render(sc,cam);renderer.setRenderTarget(null);renderer.setClearColor(o,oa);return{t:rt.texture,w,h:g.H}});
  const M=new T.Matrix4(),Q=new T.Quaternion(),up=new T.Vector3(0,1,0),V=new T.Vector3(),S=new T.Vector3();
  const far=imp.map((im,k)=>{const p=[],n=[],uv=[],ix=[];for(const a of[0,Math.PI/2]){const c=Math.cos(a),s=Math.sin(a),b=p.length/3;for(const[u,v]of[[0,0],[1,0],[1,1],[0,1]]){const X=(u*2-1)*im.w;p.push(X*c,v*im.h*1.12-.02*im.h,X*s);n.push((u-.5)*c*.8,.95+v*.3,(u-.5)*s*.8);uv.push(u,v)}ix.push(b,b+1,b+2,b,b+2,b+3)}
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('normal',new T.Float32BufferAttribute(n,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(ix);
    const m=new T.MeshStandardMaterial({map:im.t,color:'#b9c69c',alphaTest:.4,side:T.DoubleSide,roughness:.95,envMapIntensity:.6});m.onBeforeCompile=sh=>{sh.uniforms.uF=U.uFocus;sh.uniforms.uR=U.uTreeR;sh.uniforms.uSnow=U.uSnow;sh.uniforms.uNi=U.uNight;sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform float uSnow,uNi;').replace('#include <color_fragment>','#include <color_fragment>\ndiffuseColor.rgb=mix(diffuseColor.rgb,vec3(.7,.74,.8),uSnow*.5);').replace('#include <alphatest_fragment>',KEEP.replace('TXS',px.toFixed(1)));sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nuniform vec3 uF;uniform float uR;').replace('#include <begin_vertex>','vec3 transformed=position;if(distance(instanceMatrix[3].xz,uF.xz)<uR)transformed*=0.;');sh.fragmentShader=sh.fragmentShader.replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\nif(!gl_FrontFacing)normal=-normal;').replace('#include <opaque_fragment>',LEAF)};return{g,m}});
  const lm=new T.MeshStandardMaterial({map:lt,alphaTest:.45,alphaToCoverage:!q.lite,vertexColors:true,side:T.DoubleSide,roughness:.8,envMapIntensity:.85});
  lm.onBeforeCompile=sh=>{sh.uniforms.uTime=U.uTime;sh.uniforms.sunD=U.uSun;sh.uniforms.uNi=U.uNight;sh.uniforms.uSnow=U.uSnow;sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nuniform float uTime;').replace('#include <begin_vertex>','#include <begin_vertex>\n'+wind);sh.fragmentShader=sh.fragmentShader.replace('#include <alphatest_fragment>',KEEP.replace('TXS',size.toFixed(1))).replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\nif(!gl_FrontFacing)normal=normalize(mix(-normal,normal,.45));').replace('#include <opaque_fragment>',LEAF).replace('#include <common>','#include <common>\nuniform vec3 sunD;uniform float uNi,uSnow;')
    // light shining through the leaves when the sun is behind the crown
    .replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
{vec3 sv=normalize((viewMatrix*vec4(sunD,0.)).xyz);float th=pow(max(dot(-normalize(vViewPosition),sv),0.),2.5),bk=max(dot(-normal,sv),0.);reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(1.05,1.15,.42)*(.1+th*.85+bk*.35)*(.35+.65*vColor.g)*(1.-uNi*.96)*SUNC*.2;}`.replace('SUNC',`
#if NUM_DIR_LIGHTS>0
 directionalLights[0].color
#else
 vec3(1.)
#endif
`)).replace('#include <emissivemap_fragment>','{diffuseColor.rgb*=vec3(.86,.95,.62);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.7,.74,.8),uSnow*.55);}')};
  const wms=BK.map(b=>{const m=new T.MeshStandardMaterial({map:b,bumpMap:b,bumpScale:2.2,roughness:.95});m.onBeforeCompile=sh=>{sh.uniforms.uTime=U.uTime;sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nuniform float uTime;').replace('#include <begin_vertex>','#include <begin_vertex>\n'+wind.replace(/#ifdef[^]*#endif/,''))};return m}),wm=[wms[0],wms[1],wms[2],wms[1]];
  const dm=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,map:lt,alphaTest:.4});
  const mk=(G,cap,sh)=>G.map((g,k)=>{const l=new T.InstancedMesh(g.leaf,lm,cap),w=new T.InstancedMesh(g.wood,wm[k],cap);l.customDepthMaterial=dm;for(const m of[l,w]){m.castShadow=sh;m.receiveShadow=true;m.frustumCulled=false;m.count=0;scene.add(m)}l.setColorAt(0,new T.Color());return{l,w}}),hiN=q.lite?16:64,hiR=q.lite?19:42,near=mk(Lo,q.trees,true),full=mk(K,hiN,true);
  const cell=60,grid=new Map(),tileS=700,gk=t=>Math.floor(t.x/cell)*9999+Math.floor(t.z/cell);
  const add=rows=>{const list=rows.filter(q=>!forecourt(q[0]/10,q[1]/10,2)).map(plant),tiles=new Map(),out={list,m:[]};for(const t of list){const k=gk(t);let a=grid.get(k);if(!a)grid.set(k,a=[]);a.push(t);const q=t.k+','+Math.floor(t.x/tileS)+','+Math.floor(t.z/tileS);a=tiles.get(q);if(!a)tiles.set(q,a=[]);a.push(t)}
    for(const[k,a]of tiles){const f=far[+k[0]],i=new T.InstancedMesh(f.g,f.m,a.length);a.forEach((t,j)=>{Q.setFromAxisAngle(up,t.a);i.setMatrixAt(j,M.compose(V.set(t.x,t.y,t.z),Q,S.setScalar(t.s)));i.setColorAt(j,t.c)});i.computeBoundingSphere();i.receiveShadow=false;scene.add(i);out.m.push(i)}lx=1e9;return out};
  const drop=o=>{for(const t of o.list){const a=grid.get(gk(t)),n=a?a.indexOf(t):-1;if(n>=0)a.splice(n,1)}for(const m of o.m){scene.remove(m);m.dispose()}lx=1e9};
  let lx=1e9,lz=1e9;U.uTreeR.value=q.treeR;const core=add(W.trees);
  return{add,drop,redo(){lx=1e9},far:core.m,update(c){if(Math.hypot(c.x-lx,c.z-lz)<5)return;lx=c.x;lz=c.z;const R=q.treeR,cand=[];for(let i=Math.floor((lx-R)/cell);i<=Math.floor((lx+R)/cell);i++)for(let j=Math.floor((lz-R)/cell);j<=Math.floor((lz+R)/cell);j++){const a=grid.get(i*9999+j);if(a)for(const t of a){const d=Math.hypot(t.x-lx,t.z-lz);if(d<R)cand.push([d,t])}}
    let lim=R;cand.sort((a,b)=>a[0]-b[0]);if(cand.length>q.trees){cand.length=q.trees;lim=cand.at(-1)[0]}U.uFocus.value.set(lx,0,lz);U.uTreeR.value=lim;for(const n of[...near,...full])n.l.count=n.w.count=0;let h=0;
    for(const[d,t]of cand){const f=d<hiR&&h<hiN;if(f)h++;const n=(f?full:near)[t.k],i=n.l.count++;n.w.count++;Q.setFromAxisAngle(up,t.a);M.compose(V.set(t.x,t.y,t.z),Q,S.setScalar(t.s));n.l.setMatrixAt(i,M);n.w.setMatrixAt(i,M);n.l.setColorAt(i,t.c)}
    for(const n of[...near,...full]){n.l.visible=n.w.visible=n.l.count>0;n.l.instanceMatrix.needsUpdate=n.w.instanceMatrix.needsUpdate=true;n.l.instanceColor.needsUpdate=true}},stats:()=>[...K,...Lo].map(g=>[g.leaf.index.count/3,g.wood.index.count/3])}}
