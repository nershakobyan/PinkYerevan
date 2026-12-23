// Loose things for the jobs: furniture and a bell on the pickup, newspapers thrown from the motorbike, barricades of crates and barrels.
import * as T from 'three';
import {ground} from './core.js';
import {S} from './sim.js';
import {tint,mergeG} from './ground.js';
const box=(w,h,d,x,y,z,c)=>tint(new T.BoxGeometry(w,h,d).translate(x,y,z),c),cyl=(r,h,x,y,z,c,r2=r,n=16)=>tint(new T.CylinderGeometry(r2,r,h,n).translate(x,y,z),c);
// every shape stands on its own floor, y = 0
const MAKE={
  fridge:()=>[box(.62,1.45,.6,0,.75,0,'#e4e6e4'),box(.6,.02,.02,0,.98,.305,'#5a5e60'),box(.03,.3,.04,-.24,1.2,.32,'#9ca1a4'),box(.03,.4,.04,-.24,.68,.32,'#9ca1a4'),box(.56,.05,.5,0,.025,0,'#2a2c2d')],
  cupboard:()=>[box(.78,1.15,.48,0,.6,0,'#7a4a2b'),box(.84,.05,.54,0,1.19,0,'#5f371e'),...[-.19,.19].flatMap(x=>[box(.34,.98,.02,x,.6,.245,'#8d5936'),cyl(.018,.05,x*.25,.62,.27,'#d3aa52')]),box(.72,.05,.42,0,.02,0,'#43260f')],
  chair:()=>[box(.74,.22,.66,0,.28,0,'#8f2f36'),box(.74,.62,.16,0,.62,-.26,'#9b363d'),...[-.33,.33].map(x=>box(.13,.36,.66,x,.4,0,'#832a31')),box(.46,.1,.46,0,.42,.05,'#a8444b'),...[-.3,.3].flatMap(x=>[-.26,.26].map(z=>cyl(.03,.17,x,.085,z,'#3a2412')))],
  tv:()=>[box(.62,.5,.42,0,.29,0,'#5b3a22'),box(.42,.36,.02,-.06,.3,.215,'#1a2226'),box(.1,.36,.02,.23,.3,.215,'#b9b0a0'),cyl(.02,.03,.23,.4,.235,'#222'),...[-.12,.12].map(x=>tint(new T.CylinderGeometry(.006,.006,.5,5).rotateZ(x*4).translate(x*1.9,.75,0),'#a9adb0'))],
  carpet:()=>[tint(new T.CylinderGeometry(.13,.13,1.5,14).rotateZ(Math.PI/2).translate(0,.13,0),'#8a1f2b'),...[-.55,-.2,.2,.55].map(x=>tint(new T.CylinderGeometry(.134,.134,.07,14).rotateZ(Math.PI/2).translate(x,.13,0),'#d9b36a'))],
  bell:()=>[tint(new T.LatheGeometry([[.5,0],[.53,.03],[.5,.09],[.41,.24],[.35,.45],[.32,.62],[.24,.74],[.09,.79],[0,.8]].map(p=>new T.Vector2(...p)),30).translate(0,.16,0),'#86602a'),tint(new T.TorusGeometry(.505,.014,6,30).rotateX(Math.PI/2).translate(0,.27,0),'#a87d3a'),tint(new T.TorusGeometry(.09,.03,8,14).translate(0,1.03,0),'#8b6226'),box(1.25,.16,.16,0,.08,-.3,'#6a4626'),box(1.25,.16,.16,0,.08,.3,'#6a4626')],
  crate:()=>[box(.7,.7,.7,0,.36,0,'#8a6238'),...[.06,.35,.64].flatMap(y=>[box(.74,.09,.74,0,y+.01,0,'#a87c4b')]),...[-.33,.33].flatMap(x=>[-.33,.33].map(z=>box(.1,.72,.1,x,.36,z,'#73502c')))],
  barrel:()=>[cyl(.29,.86,0,.43,0,'#2f5f86',.29,18),...[.02,.29,.57,.85].map(y=>cyl(.305,.035,0,y,0,'#24496a',.305,18)),cyl(.27,.01,0,.868,0,'#1c3a55',.27,18)],
  tyre:()=>[tint(new T.TorusGeometry(.26,.1,8,18).rotateX(Math.PI/2).translate(0,.1,0),'#1a1b1c')],
  paper:()=>[tint(new T.CylinderGeometry(.045,.045,.34,8).rotateZ(Math.PI/2),'#e9e6dc'),tint(new T.CylinderGeometry(.047,.047,.04,8).rotateZ(Math.PI/2),'#b3322b')]};
const HALF={fridge:.35,cupboard:.4,chair:.36,tv:.27,carpet:.14,bell:.5,crate:.36,barrel:.3,tyre:.12,paper:.04};
let scene,geo={},mat;const all=new Set(),Q=new T.Quaternion(),E=new T.Euler(),M=new T.Matrix4(),L=new T.Matrix4(),V=new T.Vector3(),P=new T.Vector3(),one=new T.Vector3(1,1,1);
export const init=s=>{scene=s;mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.72})};
export function thing(kind,o={}){const m=new T.Mesh(geo[kind]??=mergeG(MAKE[kind]()),mat);m.castShadow=m.receiveShadow=true;scene.add(m);const t={kind,m,on:null,x:0,y:0,z:0,yaw:0,vx:0,vy:0,vz:0,rx:0,rz:0,sx:0,sz:0,sy:0,...o};all.add(t);return t}
export const drop=l=>{for(const t of l||[]){t.m.removeFromParent();all.delete(t)}};
// put it on a car at a place in the car's own axes
export const load=(t,c,x,y,z,yaw=0)=>{Object.assign(t,{on:c,lx:x,ly:y,lz:z,lyaw:yaw,fly:false})};
const carM=c=>{E.set(c.pitch||0,c.yaw,c.roll||0,'YXZ');return M.compose(P.set(c.x,c.y+(c.sus||0),c.z),Q.setFromEuler(E),one)};
// let go of it with the speed of the car, plus a push
export function toss(t,px=0,py=2,pz=0,spin=4){if(t.on){const c=t.on;V.set(t.lx,t.ly,t.lz).applyMatrix4(carM(c));Object.assign(t,{x:V.x,y:V.y,z:V.z,yaw:c.yaw+t.lyaw,vx:c.vx+px,vy:py,vz:c.vz+pz,on:null})}else Object.assign(t,{vx:px,vy:py,vz:pz});t.fly=true;t.sx=(Math.random()-.5)*spin;t.sz=(Math.random()-.5)*spin;t.sy=(Math.random()-.5)*spin}
export function step(dt){for(const t of all){if(!t.fly)continue;t.vy-=13*dt;t.x+=t.vx*dt;t.y+=t.vy*dt;t.z+=t.vz*dt;t.rx+=t.sx*dt;t.rz+=t.sz*dt;t.yaw+=t.sy*dt;const g=ground(t.x,t.z,t.y+.6);
    if(t.y<=g){t.y=g;if(t.vy<-2.2){t.vy*=-.3;t.vx*=.6;t.vz*=.6;t.sx*=.6;t.sz*=.6;t.hit&&t.hit(t)}else{t.vy=0;const k=Math.max(0,1-4.5*dt);t.vx*=k;t.vz*=k;t.sy*=k;const f=v=>Math.round(v/(Math.PI/2))*Math.PI/2;t.sx=t.sz=0;t.rx+=(f(t.rx)-t.rx)*Math.min(1,dt*9);t.rz+=(f(t.rz)-t.rz)*Math.min(1,dt*9);if(Math.hypot(t.vx,t.vz)<.15&&Math.abs(f(t.rx)-t.rx)<.02&&Math.abs(f(t.rz)-t.rz)<.02)t.fly=false}}}}
// cars push standing pieces out of the way. Calls back for each piece that a car starts moving
export function knock(l,cb){for(const c of S.cars){const v=Math.hypot(c.vx,c.vz);if(v<1.2)continue;const s=Math.sin(c.yaw),k=Math.cos(c.yaw);for(const t of l){if(t.cool>S.time)continue;const dx=t.x-c.x,dz=t.z-c.z;if(dx*dx+dz*dz>14||Math.abs(t.y-c.y)>1.7)continue;const f=dx*s+dz*k,x=dx*k-dz*s;if(Math.abs(f)>2.75||Math.abs(x)>1.25)continue;t.cool=S.time+.6;toss(t,c.vx*(.8+Math.random()*.45)+k*x*2.2,1.6+Math.random()*Math.min(6,v*.26),c.vz*(.8+Math.random()*.45)-s*x*2.2,Math.min(14,v*.7));cb(t,c,v)}}}
export function draw(){for(const t of all){const m=t.m;if(t.on){L.makeRotationY(t.lyaw).setPosition(t.lx,t.ly,t.lz);M.copy(carM(t.on)).multiply(L);M.decompose(m.position,m.quaternion,m.scale);continue}
    // it turns about its middle, so lift it when it lies on its side
    const h=HALF[t.kind];E.set(t.rx,t.yaw,t.rz,'YXZ');m.quaternion.setFromEuler(E);V.set(0,-h,0).applyQuaternion(m.quaternion);m.position.set(t.x+V.x,t.y+h+V.y,t.z+V.z)}}
