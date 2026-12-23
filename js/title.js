// The opening: while you type your name or press Continue, the camera films the living city.
// Places are seen from the air, your own car drives itself through the streets, and the hour changes from shot to shot.
import {S,step,populate} from './sim.js';
import {nearestRoad,ground} from './core.js';
import {env} from './env.js';
import * as FILM from './film.js';
// at: where the city is awake, a and b: where the camera starts and ends, l and m: what it looks at at the start and the end
const SHOTS=[
 {n:'Republic Square',h:18.5,d:9,at:[0,10],a:[78,40,100],b:[44,27,104],l:[-10,8,-20],m:[-16,10,-24],v:46},
 {car:1,h:18.7,d:10,at:[-250,120]},
 {n:'Cascade',h:18.1,d:9,at:[256,-1230],a:[206,36,-1196],b:[236,50,-1236],l:[262,18,-1400],m:[260,24,-1420],v:52},
 {car:1,h:21,d:10,at:[100,-300]},
 {n:'Opera',h:18.7,d:9,at:[212,-850],a:[306,38,-790],b:[276,24,-786],l:[205,8,-925],m:[208,10,-925],v:45},
 {n:'Republic Square',h:20.9,d:9,at:[0,10],a:[82,34,-62],b:[56,26,-70],l:[-30,12,30],m:[-30,14,36],v:46}];
export function makeTitle({place,cam,post,render,dark,name}){
  const c0=S.car,home=[c0.x,c0.z,c0.yaw],hour=env.hour,hp=c0.hp;let k=-1,t=0,acc=0,q=null,wait=0;const lp=(a,b,u)=>a+(b-a)*u;
  const crowd=()=>{S.cars=[c0];S.peds=[];S.heat=0;populate()};
  const next=()=>{k=(k+1)%SHOTS.length;q=SHOTS[k];t=0;FILM.end();FILM.F.mode=false;FILM.step(0,c0,S.input,false);const N=nearestRoad(q.at[0],q.at[1],2)||nearestRoad(...q.at);place(c0,N.x,N.z,Math.atan2(N.dx,N.dz));S.player.x=N.x;S.player.z=N.z;env.hour=q.h;c0.lights=q.h>19.4;crowd();name(q.n||'')};
  return{frame(dt){S.immune=99;S.heat=0;if(!q){next();post.cut=true}t+=dt;
      if(wait>0){wait-=dt;if(wait<=0){next();post.cut=true;dark(false)}}else if(t>q.d){wait=.75;dark(true)}
      const I=S.input;I.th=I.br=I.st=I.mx=I.mz=0;I.run=0;I.hb=q.car?0:1;FILM.F.mode=!!q.car;FILM.step(q.car&&t<.2?2:dt,c0,I,!!q.car);acc=Math.min(.1,acc+dt);while(acc>=1/60){step(1/60);acc-=1/60}
      post.lens=0;
      if(q.car){cam.position.set(c0.x-Math.sin(c0.yaw)*7,c0.y+2,c0.z-Math.cos(c0.yaw)*7);cam.lookAt(c0.x,c0.y+1,c0.z);cam.fov=50;FILM.camera(dt,cam,c0,post);post.lens=post.on?FILM.F.lens:0;post.at=FILM.F.at}
      else{const u=Math.min(1.1,t/(q.d+.75)),tall=cam.aspect<1,p=[0,1,2].map(i=>lp(q.a[i],q.b[i],u)),l=[0,1,2].map(i=>lp(q.l[i],q.m[i],u));cam.position.set(p[0],ground(q.at[0],q.at[1])+p[1],p[2]);cam.lookAt(l[0],ground(l[0],l[2])+l[1],l[2]);cam.fov=tall?q.v*1.25:q.v}
      cam.updateProjectionMatrix();render(dt)},
    // everything back as it was before the film
    end(){FILM.end();FILM.F.mode=false;FILM.F.lens=post.lens=0;FILM.step(0,c0,S.input,false);S.input.hb=0;c0.path=null;c0.hp=hp;c0.lights=false;place(c0,...home);S.car=c0;S.player.x=home[0];S.player.z=home[1];env.hour=hour;S.immune=0;crowd()}}}
