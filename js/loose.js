// Street things that were knocked over: they fly, tumble, bounce, roll to rest and can be hit again.
import * as T from 'three';
import {ground} from './core.js';
import {S} from './sim.js';
import {TYPES} from './cars.js';
// half sizes and the middle of each thing, then its weight in kg
const SHAPE={lamp:[.14,3.9,.3,3.9,160],0:[.85,.42,.3,.42,70],1:[.3,.5,.3,.5,45],2:[.22,.45,.22,.45,40]};
const live=[],V=new T.Vector3(),R=new T.Vector3(),J=new T.Vector3(),A=new T.Vector3(),Q=new T.Quaternion(),one=new T.Vector3(1,1,1),Qi=new T.Quaternion();
export function launch(l,vx,vz,set){const s=SHAPE[l.kind==='lamp'?'lamp':l.k]||SHAPE[1],b={l,set,s,p:new T.Vector3(),q:new T.Quaternion(),v:new T.Vector3(),w:new T.Vector3(),t:0,rest:0};l.m.decompose(b.p,b.q,V);b.p.y+=s[3];
  const sp=Math.hypot(vx,vz),k=Math.min(1,150/(s[4]+60));b.v.set(vx*k*.95,1.2+Math.min(5,sp*.16*k),vz*k*.95);const lamp=l.kind==='lamp';b.w.set(vz,0,-vx).multiplyScalar(lamp?-.02:-.16).add(V.set(0,(Math.random()-.5)*(lamp?1:7),0));if(lamp){b.v.multiplyScalar(.45);b.v.y=.5}live.push(b);if(live.length>14)live.shift()}
const inv=(b,v)=>{const[a,h,c]=b.s;v.applyQuaternion(Qi.copy(b.q).invert());v.x*=3/(h*h+c*c);v.y*=3/(a*a+c*c);v.z*=3/(a*a+h*h);return v.applyQuaternion(b.q)};
// push at an offset from the middle, per unit of weight
const kick=(b,r,j)=>{b.v.add(j);A.crossVectors(r,j);b.w.add(inv(b,A))},velAt=(b,r,o)=>o.crossVectors(b.w,r).add(b.v),C=new T.Vector3(),VV=new T.Vector3();
const mass=(b,r,n)=>{A.crossVectors(r,n);const i=inv(b,A.clone());return 1/(1+i.cross(r).dot(n))},NN=new T.Vector3();
export function stepLoose(dt){for(const b of live){
    for(const c of S.cars){const cv=Math.hypot(c.vx,c.vz);if(cv<.6||Math.hypot(c.x-b.p.x,c.z-b.p.z)>6||Math.abs(c.y-b.p.y)>2.5||b.t<.12)continue;const t=TYPES[c.type],sy=Math.sin(c.yaw),cy=Math.cos(c.yaw);
      // the nearest part of the thing inside the car's outline
      for(let k=-1;k<2;k++){R.set(0,b.s[1]*k*.85,0);if(b.s[0]>b.s[1])R.set(b.s[0]*k*.8,0,0);R.applyQuaternion(b.q);const x=b.p.x+R.x-c.x,z=b.p.z+R.z-c.z,f=x*sy+z*cy,d=x*cy-z*sy,F=t.L/2+.2-Math.abs(f),D=t.W/2+.2-Math.abs(d);if(F<0||D<0||b.p.y+R.y>c.y+1.1)continue;b.rest=0;const side=D<F;NN.set(side?cy*Math.sign(d):sy*Math.sign(f),0,side?-sy*Math.sign(d):cy*Math.sign(f));velAt(b,R,VV);const rel=(VV.x-c.vx)*NN.x+(VV.z-c.vz)*NN.z;b.p.addScaledVector(NN,Math.min(F,D)*.5);if(rel<0){J.copy(NN).multiplyScalar(-rel*1.15*mass(b,R,NN));J.y+=-rel*.12;kick(b,R,J)}}}
    if(b.rest>.5)continue;b.t+=dt;
    for(let s=0;s<2;s++){const h=dt/2;b.v.y-=9.81*h;b.p.addScaledVector(b.v,h);const a=b.w.length();if(a>14)b.w.multiplyScalar(14/a);if(a>1e-5){Q.setFromAxisAngle(A.copy(b.w).multiplyScalar(1/a),Math.min(a,14)*h);b.q.premultiply(Q).normalize()}b.w.multiplyScalar(1-.35*h);let deep=0,n=0;
      for(let i=0;i<8;i++){R.set(i&1?b.s[0]:-b.s[0],i&2?b.s[1]:-b.s[1],i&4?b.s[2]:-b.s[2]).applyQuaternion(b.q);C.copy(b.p).add(R);const g=ground(C.x,C.z,C.y+.8),d=g-C.y;if(d<=0)continue;n++;deep=Math.max(deep,d);velAt(b,R,VV);if(VV.y>=0)continue;NN.set(0,1,0);const e=VV.y<-1.4?.28:0,jn=-VV.y*(1+e)*mass(b,R,NN)*.75;if(VV.y<-2.2&&!(b.snd>0)){b.snd=.18;S.on.clank&&S.on.clank(b.p,-VV.y,b.l.kind)}
        const tv=Math.hypot(VV.x,VV.z);J.set(0,jn,0);if(tv>.001){NN.set(VV.x/tv,0,VV.z/tv);const jt=Math.min(.55*jn,tv*mass(b,R,NN)*.7);J.x-=NN.x*jt;J.z-=NN.z*jt}kick(b,R,J)}
      if(deep>0){b.p.y+=deep*.6;if(n>1){b.w.multiplyScalar(1-2.6*h);b.v.x*=1-1.6*h;b.v.z*=1-1.6*h}}}
    b.snd=(b.snd||0)-dt;b.rest=b.v.length()<.3&&b.w.length()<.4?b.rest+dt:0;if(!(b.p.x===b.p.x)){b.rest=9;continue}
    b.dirty=true}}
const M=new T.Matrix4();
export function drawLoose(){for(const b of live)if(b.dirty){b.dirty=false;V.set(0,-b.s[3],0).applyQuaternion(b.q).add(b.p);b.set(b.l,M.compose(V,b.q,one))}}
export const loose=live;
