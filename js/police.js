// What the patrol does when you do not stop: roadblocks from two stars, spike strips from three, a helicopter from four.
// And three ways out besides driving away: hide in a garage, a quick respray, other number plates.
import * as T from 'three';
import {W,clamp,damp,lerp,wrap,nearestRoad,edgeAt,ground,terrain,rayWall,TAU} from './core.js';
import {S,newCar} from './sim.js';
import {TYPES} from './cars.js';
import {person,O} from './people.js';
import {U} from './env.js';
import {mergeG,tint} from './ground.js';
import {toast} from './hud.js';
import {fx} from './audio.js';
let scene,heli,rotor,tail,cone,spot,hel=null,wait=6,blockT=9,helT=0;const blocks=[],P={},FLAT=32;
const box=(w,h,d,x,y,z,c,rx=0)=>{const g=new T.BoxGeometry(w,h,d);if(rx)g.rotateX(rx);return tint(g.translate(x,y,z),c)};
const ball=(sx,sy,sz,x,y,z,c)=>{const g=new T.SphereGeometry(1,20,14);g.scale(sx,sy,sz);return tint(g.translate(x,y,z),c)};
export function initPolice(s){scene=s;
  // nose towards +z
  heli=new T.Group();const w='#f1f3f5',b='#1d3f8f',k='#17191c',tl=new T.CylinderGeometry(.16,.42,5.4,12);tl.rotateX(-Math.PI/2);tl.translate(0,.35,-4.1);
  const m=new T.Mesh(mergeG([ball(1.05,1.02,2.1,0,0,0,w),ball(1,.9,1.5,0,.05,.85,'#10161c'),box(2.12,.24,2.6,0,-.28,-.2,b),ball(.62,.5,1.5,0,.95,-.6,w),tint(tl,w),box(.09,1.7,.9,0,1,-6.7,b,-.3),box(1.9,.07,.45,0,.4,-6.2,w),box(.14,.7,.14,0,1.5,-.4,k),
    ...[-.95,.95].flatMap(x=>[box(.09,.09,3.6,x,-1.5,.1,k),box(.07,.75,.07,x*.85,-1.12,1,k),box(.07,.75,.07,x*.85,-1.12,-.9,k)]),ball(.26,.26,.3,0,-1.02,1.15,'#fff6d8')]),new T.MeshStandardMaterial({vertexColors:true,roughness:.4,metalness:.15}));m.castShadow=true;heli.add(m);
  const blade=new T.MeshBasicMaterial({color:'#1a1c1f',transparent:true,opacity:.85}),disc=new T.MeshBasicMaterial({color:'#20242a',transparent:true,opacity:.16,depthWrite:false,side:T.DoubleSide});
  rotor=new T.Group();for(let i=0;i<4;i++){const q=new T.Mesh(new T.BoxGeometry(.2,.03,5),blade);q.position.set(Math.sin(i*Math.PI/2)*2.5,0,Math.cos(i*Math.PI/2)*2.5);q.rotation.y=i*Math.PI/2;rotor.add(q)}const d=new T.Mesh(new T.CircleGeometry(5,40).rotateX(-Math.PI/2),disc);rotor.add(d);rotor.position.set(0,1.88,-.4);
  tail=new T.Mesh(new T.CircleGeometry(.8,24).rotateY(Math.PI/2),disc);tail.position.set(.2,.9,-6.8);heli.add(rotor,tail);heli.visible=false;scene.add(heli);
  const cg=new T.CylinderGeometry(.18,1,1,36,1,true);cg.translate(0,-.5,0);
  cone=new T.Mesh(cg,new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,uniforms:{n:{value:1}},vertexShader:'varying float y;varying float f;void main(){y=uv.y;vec4 m=modelViewMatrix*vec4(position,1.);vec3 q=normalize(normalMatrix*normal);f=abs(dot(q,normalize(m.xyz)));gl_Position=projectionMatrix*m;}',fragmentShader:'varying float y;varying float f;uniform float n;void main(){gl_FragColor=vec4(vec3(1.,.96,.84)*pow(y,1.6)*f*f*n*.42,1.);}'}));cone.frustumCulled=false;
  spot=new T.Mesh(new T.CircleGeometry(1,40).rotateX(-Math.PI/2),new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,polygonOffset:true,polygonOffsetFactor:-6,polygonOffsetUnits:-6,uniforms:{n:{value:1}},vertexShader:'varying vec2 u;void main(){u=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec2 u;uniform float n;void main(){float r=length(u);gl_FragColor=vec4(vec3(1.,.95,.82)*smoothstep(1.,.55,r)*(.65+.35*r)*n*.5,1.);}'}));spot.frustumCulled=false;cone.visible=spot.visible=false;scene.add(cone,spot)}
// ---- roadblocks
// follow the street in the direction of travel, straight on at every corner
function ahead(x,z,yaw,dist){const N=nearestRoad(x,z,4,30);if(!N||N.d>18)return null;let e=N.e,s=N.s,dir=N.dx*Math.sin(yaw)+N.dz*Math.cos(yaw)>0?1:-1,left=dist;for(let k=0;k<24;k++){const room=dir>0?e.len-s:s;if(room>=left)return{e,s:s+dir*left,dir};left-=room;const n=dir>0?e.b:e.a;edgeAt(e,dir>0?e.len:0,P);const hx=P.dx*dir,hz=P.dz*dir;let best=null,bv=.3;for(const o of W.nodes[n].e){if(o===e||o.c>4||o.f)continue;const d=o.a===n?1:-1;if(o.o&&d<0)continue;edgeAt(o,d>0?0:o.len,P);const v=P.dx*d*hx+P.dz*d*hz;if(v>bv){bv=v;best=[o,d]}}if(!best)return null;[e,dir]=best;s=dir>0?0:e.len}return null}
function strip(w){const g=[box(w,.05,.34,0,.03,0,'#1b1c1e')];const n=Math.round(w/.22);for(let i=0;i<n;i++){const q=new T.ConeGeometry(.026,.11,5);q.translate((i+.5)/n*w-w/2,.1,(i%2-.5)*.17);g.push(tint(q,'#d3d8dc'))}for(const s of[-1,1])g.push(box(.3,.12,.42,s*(w/2+.12),.06,0,'#f0b429'));return new T.Mesh(mergeG(g),new T.MeshStandardMaterial({vertexColors:true,roughness:.5,metalness:.3}))}
export function block(at,heat){const{e,s,dir}=at;if(e.w<5||s<14||s>e.len-14)return null;edgeAt(e,s,P);const dx=P.dx*dir,dz=P.dz*dir,yaw=Math.atan2(dx,dz),x=P.x,z=P.z,y=ground(x,z),w=e.w,spikes=heat>=3,b={x,z,y,dx,dz,w,cars:[],m:null,t:S.time};
  // across the road, x to the right of travel. The gap is wide enough for one car, and that is where the spikes lie
  const gap=Math.min(4.6,w*.5),side=Math.random()<.5?1:-1,free=w-gap,n=Math.max(1,Math.min(3,Math.round(free/4.3)));S.cars=S.cars.filter(c=>c===S.car||c.keep||Math.hypot(c.x-x,c.z-z)>13);
  for(let i=0;i<n;i++){const o=side*(gap-w/2+free*(i+.5)/n+(n===1?.3:0)),X=x+dz*-o,Z=z-dx*-o,c=newCar(heat>=4&&i%2?'aragats':'garni',X,Z,yaw+Math.PI/2*(i%2?1:-1)+.16*(i-1),{ai:'block',police:true,siren:true,still:true,keep:true,color:'#f4f5f7',locked:true,y});S.cars.push(c);b.cars.push(c);
    if(i<2){const q=person({female:false,cop:true,car:c,opt:O.police,held:O.pistol,shirt:'#8fa6bd',pants:'#141a26',hp:80,seed:.07,x:X+dx*2.4,z:Z+dz*2.4,yaw:yaw+Math.PI});q.y=terrain(q.x,q.z);S.peds.push(q)}}
  if(spikes){b.m=strip(gap);b.gx=x+dz*side*(w/2-gap/2)*1;b.gz=z-dx*side*(w/2-gap/2)*1;b.gap=gap;b.m.position.set(b.gx-dx*5,0,b.gz-dz*5);b.sx=b.m.position.x;b.sz=b.m.position.z;b.m.position.y=ground(b.sx,b.sz)+.01;b.m.rotation.y=Math.atan2(dx,dz);b.m.castShadow=true;scene.add(b.m)}
  blocks.push(b);return b}
const lift=b=>{for(const c of b.cars){c.keep=false;c.gone=true;c.siren=false}if(b.m){b.m.removeFromParent();b.m.geometry.dispose();b.m.material.dispose()}blocks.splice(blocks.indexOf(b),1)};
export function burst(c){if(c.flat>0)return;c.flat=FLAT;fx.pop();fx.hit(.35);S.shake=.7;toast('Your tyres are gone!','A garage fixes them at once. Or wait, they fill up again slowly.',3.5)}
// ---- the helicopter
const call=()=>{const p=S.player,a=Math.random()*TAU;hel={x:p.x+Math.sin(a)*420,z:p.z+Math.cos(a)*420,y:p.y+90,yaw:a+Math.PI,vx:0,vz:0,fuel:75,lx:p.x,lz:p.z,see:0};toast('A helicopter is coming','It loses you under bridges and close to high walls',3.5)};
function fly(dt){const h=hel,p=S.player,v=S.car,away=S.heat<=0||(h.fuel-=dt)<0,tx=away?h.x+Math.sin(h.yaw)*200:p.x+(v?v.vx*.8:0)-Math.sin(S.time*.23)*20,tz=away?h.z+Math.cos(h.yaw)*200:p.z+(v?v.vz*.8:0)-Math.cos(S.time*.23)*20,dx=tx-h.x,dz=tz-h.z,d=Math.hypot(dx,dz)||1,sp=Math.min(47,d*.8);
  h.vx=damp(h.vx,dx/d*sp,1.1,dt);h.vz=damp(h.vz,dz/d*sp,1.1,dt);h.x+=h.vx*dt;h.z+=h.vz*dt;const V=Math.hypot(h.vx,h.vz);h.y=damp(h.y,Math.max(terrain(h.x,h.z),p.y)+(away?120:46),.7,dt);if(V>3)h.yaw+=wrap(Math.atan2(h.vx,h.vz)-h.yaw)*Math.min(1,dt*1.8);
  if((h.t=(h.t||0)-dt)<0){h.t=.25;const o={x:h.x,y:h.y-1.5,z:h.z},Y=p.y+1.2-o.y,X=p.x-o.x,Z=p.z-o.z,L=Math.hypot(X,Y,Z);let roof=false;for(let y=p.y+4;y<p.y+16&&!roof;y+=3)roof=ground(p.x,p.z,y)>p.y+3;h.clear=!away&&L<150&&!roof&&!rayWall(o.x,o.y,o.z,X/L,Y/L,Z/L,L-.6)}
  h.see=h.clear?Math.min(1,h.see+dt*1.5):Math.max(0,h.see-dt*.9);if(h.clear){h.lx=damp(h.lx,p.x,5,dt);h.lz=damp(h.lz,p.z,5,dt)}else{h.lx+=(p.x-h.lx+Math.sin(S.time*1.3)*34)*dt*.5;h.lz+=(p.z-h.lz+Math.cos(S.time*.9)*34)*dt*.5}
  if(away&&Math.hypot(h.x-p.x,h.z-p.z)>420){hel=null;helT=S.time+45;S.heli=null;heli.visible=cone.visible=spot.visible=false}}
const dir=new T.Vector3(),dn=new T.Vector3(0,-1,0);
export function draw(dt){if(!hel){fx.chop(0);return}const h=hel,V=Math.hypot(h.vx,h.vz);heli.visible=true;heli.position.set(h.x,h.y,h.z);heli.rotation.set(clamp(V*.007,0,.3),h.yaw,0,'YXZ');rotor.rotation.y+=dt*34;tail.rotation.x+=dt*50;
  const gy=ground(h.lx,h.lz,h.y),n=U.uNight.value;dir.set(h.lx-h.x,gy-h.y+1,h.lz-h.z);const L=dir.length(),r=5.5+L*.03,on=S.heat>0;cone.visible=spot.visible=on;cone.position.set(h.x,h.y-1,h.z);cone.scale.set(r,L,r);cone.quaternion.setFromUnitVectors(dn,dir.normalize());cone.material.uniforms.n.value=lerp(.16,1,n);spot.position.set(h.lx,gy+.14,h.lz);spot.scale.set(r,1,r);spot.material.uniforms.n.value=lerp(.3,1,n);
  fx.chop(clamp(1-Math.hypot(h.x-S.player.x,h.y-S.player.y,h.z-S.player.z)/330))}
// true while the helicopter keeps you in its light
export const sees=()=>!!hel&&hel.see>.5;
export const state=()=>({blocks,hel});
export function update(dt){const p=S.player,c=S.car,n=Math.ceil(S.heat);
  for(const b of[...blocks]){const d=Math.hypot(b.x-p.x,b.z-p.z);if(d>330||S.heat<=0&&d>45||S.time-b.t>90&&d>120){lift(b);continue}
    if(b.m&&c&&c.ground&&!c.net&&d<30){const s=Math.sin(c.yaw),k=Math.cos(c.yaw),t=TYPES[c.type];for(const f of[t.wb/2,-t.wb/2]){const X=c.x+s*f-b.sx,Z=c.z+k*f-b.sz,a=X*b.dx+Z*b.dz,o=X*b.dz-Z*b.dx;if(Math.abs(a)<.3+Math.abs(c.spd)*dt&&Math.abs(o)<b.gap/2+t.W/2-.15&&Math.abs(c.y-b.m.position.y)<.8)burst(c)}}}
  if(c&&c.flat>0){c.flat-=dt;if(c.flat<=0)toast('Your tyres hold air again','',1.8);else if(Math.abs(c.spd)>6&&Math.random()<dt*22){const k=Math.random()<.5?1:-1,t=TYPES[c.type],e=Math.random()<.5?1:-1;S.on.spark&&S.on.spark(c.x+Math.cos(c.yaw)*k*t.W*.45+Math.sin(c.yaw)*e*t.wb/2,c.y+.08,c.z-Math.sin(c.yaw)*k*t.W*.45+Math.cos(c.yaw)*e*t.wb/2,.1)}}
  if(n>=2&&c&&Math.abs(c.spd)>9&&S.seen&&!blocks.length){if((blockT-=dt)<0){const at=ahead(c.x,c.z,Math.atan2(c.vx,c.vz),150+Math.abs(c.spd)*3.2);if(at&&block(at,S.heat)){blockT=26-n*3;if(!update.told){update.told=true;toast('Roadblock ahead',n>=3?'Keep away from the spikes in the gap':'There is a gap on one side',3)}}else blockT=1.2}}else if(n<2)blockT=Math.max(blockT,8);
  if(S.heat<=0)update.told=false;
  if(n>=4&&!hel&&S.time>helT&&(wait-=dt)<0){wait=6;call()}if(hel){fly(dt);S.heli=hel}}
