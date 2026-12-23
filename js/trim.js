// Small solid things on buildings, drawn only close to the player: cornice blocks, balcony brackets,
// air conditioners, satellite dishes, water tanks, aerials and flower boxes.
import * as T from 'three';
import {mergeG,tint} from './ground.js';
import {cutStone} from './photo.js';
const CELL=32,F=9,base=new Map(),layers=new Set([base]);let grid=base,total=0; // x,y,z,yaw,width,height,depth,colour,kind
export const KIND={block:0,ac:1,dish:2,tank:3,mast:4,box:5,vine:6,sun:7,cube:8};
// origin is on the wall; the thing grows out along (nx,nz) and hangs or stands from y
// things on a tile's houses go in a layer of their own, which leaves with the tile
export const trimLayer=g=>{grid=g||base};export const newLayer=()=>{const g=new Map();layers.add(g);return g};export const dropLayer=g=>layers.delete(g);
export function trim(kind,x,y,z,nx,nz,w,h,d,col){const k=Math.floor(x/CELL)*9999+Math.floor(z/CELL);let a=grid.get(k);if(!a)grid.set(k,a=[]);a.push(x,y,z,Math.atan2(nx,nz),w,h,d,col.isColor?col.getHex():new T.Color(col).getHex(),kind);total++}
const bx=(w,h,d,x,y,z,c)=>{const g=new T.BoxGeometry(w,h,d);g.translate(x,y,z);return tint(g,c)},cy=(r,r2,h,s,c,f)=>{const g=new T.CylinderGeometry(r,r2,h,s);f?.(g);return tint(g,c)};
function shapes(lite){
  // stone bracket: deep at the top, curling back to the wall
  const s=new T.Shape();s.moveTo(0,0);s.lineTo(1,0);s.lineTo(1,-.3);s.quadraticCurveTo(.92,-.55,.55,-.62);s.quadraticCurveTo(.2,-.7,0,-1);s.closePath();
  const b=new T.ExtrudeGeometry(s,{depth:1,bevelEnabled:false,curveSegments:lite?1:3});b.rotateY(-Math.PI/2);b.translate(.5,0,0);b.deleteAttribute('uv');
  const ac=[bx(.86,.56,.3,0,0,.24,'#e9e8e3'),bx(.04,.1,.3,-.3,-.33,.14,'#5a5c5e'),bx(.04,.1,.3,.3,-.33,.14,'#5a5c5e'),cy(.22,.22,.02,14,'#3a3d40',g=>{g.rotateX(Math.PI/2);g.translate(-.13,0,.395)}),cy(.05,.05,.03,8,'#c9cbc9',g=>{g.rotateX(Math.PI/2);g.translate(-.13,0,.405)}),bx(.012,.44,.02,-.13,0,.41,'#c9cbc9'),bx(.44,.012,.02,-.13,0,.41,'#c9cbc9'),bx(.16,.4,.012,.28,0,.395,'#cfcec8'),bx(.03,1.1,.03,.36,-.8,.05,'#d8d6d0')];
  const dp=new T.SphereGeometry(.62,lite?10:16,4,0,6.283,0,.62);dp.scale(1,.8,1);dp.translate(0,-.5,0);dp.rotateX(-1.0);dp.translate(0,.05,.55);
  const dish=[tint(dp,'#dedcd6'),bx(.05,.05,.5,0,-.05,.2,'#8c8e90'),bx(.02,.02,.42,0,.12,.72,'#8c8e90'),bx(.07,.07,.1,0,.2,.92,'#4a4c4e')];
  const tank=[cy(.62,.62,2,lite?10:16,'#a9adad',g=>{g.rotateZ(Math.PI/2);g.translate(0,1.25,0)})];for(const x of[-.65,.65])for(const z of[-.4,.4])tank.push(bx(.07,.9,.07,x,.42,z,'#6d5a4c'));tank.push(bx(1.5,.07,.07,0,.6,-.4,'#6d5a4c'),bx(1.5,.07,.07,0,.6,.4,'#6d5a4c'),bx(.06,.7,.06,.5,1.9,0,'#7d8081'));
  const mast=[bx(.05,3.4,.05,0,1.7,0,'#75787a')];for(let i=0;i<6;i++)mast.push(bx(.02,.02,1-.1*i,-.5+i*.2,3.2,0,'#8d9092'));mast.push(bx(1.1,.025,.025,0,3.2,0,'#8d9092'),bx(.02,.02,.7,-.2,2.6,0,'#8d9092'),bx(.02,.02,.6,.2,2.6,0,'#8d9092'),bx(.6,.025,.025,0,2.6,0,'#8d9092'));
  const box=[bx(1,.18,.2,0,-.02,.12,'#9c5a3c')];const P=['#4f7a35','#5f8a3c','#c23a4e','#466e30','#e08aa0','#5a8438','#d8455a'];for(let i=0;i<(lite?5:9);i++){const g=new T.IcosahedronGeometry(.11+.035*(i%3),0);g.scale(1.1,.9,1);g.translate(-.42+i*.84/(lite?4:8),.12+.05*(i%2),.12+.04*((i%3)-1));box.push(tint(g,P[i%7]))}
  // grapes on an iron frame, as in every other yard
  const vine=[];for(const x of[-1.4,1.4])for(const z of[-1.4,1.4])vine.push(bx(.06,2.4,.06,x,1.2,z,'#4d5356'));for(const z of[-1.4,0,1.4])vine.push(bx(3,.05,.05,0,2.4,z,'#4d5356'));{const G=['#4c7030','#5d8238','#6f9443','#3f6129','#7da04c'],r=(i,k)=>{const v=Math.sin(i*12.9898+k*78.233)*43758.5453;return v-Math.floor(v)};for(let i=0;i<(lite?46:150);i++){const g=new T.CircleGeometry((lite?.34:.2)+r(i,1)*.13,5);g.rotateX(-Math.PI/2+(r(i,2)-.5)*1.5);g.rotateY(r(i,3)*6.28);const e=i%5===0;g.translate(e?(r(i,4)<.5?-1.45:1.45):(r(i,4)-.5)*3.2,e?1+r(i,5)*1.4:2.42+r(i,5)*.3,(r(i,6)-.5)*3.2);vine.push(tint(g.toNonIndexed(),G[i%5]))}if(!lite)for(let i=0;i<9;i++){const g=new T.ConeGeometry(.07,.26,5);g.rotateX(Math.PI);g.translate((r(i,7)-.5)*2.6,2.24,(r(i,8)-.5)*2.6);vine.push(tint(g,i%2?'#4b2d4f':'#a9b85c'))}}
  // solar water heater
  const sun=[];{const p=new T.BoxGeometry(1.9,.06,1.7);p.rotateX(.75);p.translate(0,.75,.35);sun.push(tint(p,'#1d2a3c'));sun.push(cy(.24,.24,2,lite?8:14,'#cfd3d4',g=>{g.rotateZ(Math.PI/2);g.translate(0,1.5,-.35)}));for(const x of[-.85,.85])sun.push(bx(.05,1.4,.05,x,.7,-.35,'#8b9092'))}
  const n=g=>{for(const q of g)q.deleteAttribute('uv');return mergeG(g)};return[tint(b,'#ffffff'),n(ac),n(dish),n(tank),n(mast),n(box),n(vine),n(sun),n([bx(1,1,1,0,.5,0,'#ffffff')])]}
export function makeTrim(scene,lite){
  const R=lite?34:78,cap=lite?[700,40,24,16,12,40,14,14,420]:[6500,220,120,70,50,220,60,50,5000],m=new T.MeshStandardMaterial({vertexColors:true,roughness:.85,side:T.DoubleSide}),sm=lite?m:cutStone(m.clone()),M=shapes(lite).map((g,k)=>{const i=new T.InstancedMesh(g,k===0||k===8?sm:m,cap[k]);i.setColorAt(0,new T.Color());i.castShadow=k>0||!lite;i.receiveShadow=true;i.frustumCulled=false;i.count=0;scene.add(i);return i});
  for(const[k,a]of base)base.set(k,Float32Array.from(a));
  const X=new T.Matrix4(),Q=new T.Quaternion(),up=new T.Vector3(0,1,0),V=new T.Vector3(),S=new T.Vector3(),c=new T.Color();let lx=1e9,lz=1e9;
  return{total,meshes:M,again(){lx=1e9},update(p){if(Math.hypot(p.x-lx,p.z-lz)<6)return;lx=p.x;lz=p.z;for(const i of M)i.count=0;const cells=[];for(let i=Math.floor((lx-R*1.5)/CELL);i<=Math.floor((lx+R*1.5)/CELL);i++)for(let j=Math.floor((lz-R*1.5)/CELL);j<=Math.floor((lz+R*1.5)/CELL);j++){for(const g of layers){const a=g.get(i*9999+j);if(a)cells.push([Math.hypot((i+.5)*CELL-lx,(j+.5)*CELL-lz),a])}}cells.sort((a,b)=>a[0]-b[0]);
    for(const[,a]of cells)for(let o=0;o<a.length;o+=F){const k=a[o+8],i=M[k];if(i.count>=cap[k]||Math.hypot(a[o]-lx,a[o+2]-lz)>(k===3||k===4||k>5?R*1.5:R))continue;Q.setFromAxisAngle(up,a[o+3]);X.compose(V.set(a[o],a[o+1],a[o+2]),Q,S.set(a[o+4],a[o+5],a[o+6]));i.setMatrixAt(i.count,X);i.setColorAt(i.count++,c.setHex(a[o+7]))}
    for(const i of M){i.visible=i.count>0;i.instanceMatrix.needsUpdate=i.instanceColor.needsUpdate=true}}}}
