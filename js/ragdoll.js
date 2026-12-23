// Bodies that really fall: fifteen points joined at the length of the bones, with weight, friction, stiff joints and cars to land on.
import {ground,collide,clamp} from './core.js';
// the cars and their sizes, handed over at the start
export const RG={S:{cars:[],on:{}},T:{}};
// 0 hips 1 neck 2 head 3/4 shoulders 5/6 elbows 7/8 hands 9/10 hip joints 11/12 knees 13/14 ankles
export const JN=['hips','neck','head','uarmL','uarmR','farmL','farmR','handL','handR','thighL','thighR','shinL','shinR','footL','footR'];
const N=15,RAD=[.14,.12,.12,.13,.13,.055,.055,.045,.045,.11,.11,.07,.07,.06,.06],INV=[.55,.6,1,.8,.8,1.5,1.5,2.2,2.2,.7,.7,1.1,1.1,1.7,1.7];
// joined pairs: a, b, stiffness
const LINK=[[0,1,1],[0,9,1],[0,10,1],[9,10,1],[3,4,1],[1,3,1],[1,4,1],[9,3,.5],[10,4,.5],[9,4,.35],[10,3,.35],[1,2,1],[3,5,1],[4,6,1],[5,7,1],[6,8,1],[9,11,1],[10,12,1],[11,13,1],[12,14,1]];
// pairs that may never come closer than this share of their length at rest, or this many metres
const KEEP=[[2,0,.93],[2,3,.8],[2,4,.8],[3,7,.35],[4,8,.35],[9,13,.42],[10,14,.42],[1,11,.62],[1,12,.62]],APART=[[11,12,.17],[13,14,.15],[7,0,.2],[8,0,.2],[5,0,.24],[6,0,.24],[7,2,.17],[8,2,.17]];
const live=new Set(),hit={};
// begin from the pose of this moment. at(i) gives a point in the world
export function fall(p,at){if(live.size>9){const o=live.values().next().value;o.rag.sleep=true;live.delete(o)}
  const x=new Float64Array(N*3),o=new Float64Array(N*3),d=(a,b)=>Math.hypot(x[a*3]-x[b*3],x[a*3+1]-x[b*3+1],x[a*3+2]-x[b*3+2]);for(let i=0;i<N;i++){const v=at(i);x[i*3]=v[0];x[i*3+1]=v[1];x[i*3+2]=v[2]}
  const h=1/120,low=p.low,sp=Math.hypot(p.vx||0,p.vz||0),tw=(Math.random()-.5)*Math.min(3,sp*.35),sn=Math.sin(p.yaw),cs=Math.cos(p.yaw);
  // a car takes the legs away first, a punch or a shot pushes the chest
  for(let i=0;i<N;i++){const y=x[i*3+1]-p.y,k=low?clamp(1.5-y*.75,.25,1.35):clamp(.25+y*.62,.25,1.25),sd=(x[i*3]-p.x)*cs-(x[i*3+2]-p.z)*sn;
    const vx=(p.vx||0)*k+cs*0+sn*sd*tw,vz=(p.vz||0)*k+cs*sd*tw,vy=(p.vy||0)*(low?.55+.5*(y<1?1:.5):.45);o[i*3]=x[i*3]-vx*h;o[i*3+1]=x[i*3+1]-vy*h;o[i*3+2]=x[i*3+2]-vz*h}
  p.rag={x,o,t:0,q:0,sleep:false,L:LINK.map(([a,b])=>d(a,b)),K:KEEP.map(([a,b,k])=>k*(b===a+4?d(a,a+2)+d(a+2,b):a===1?d(1,0)+d(0,b-2)*.9:d(a,b)))};
  p.tumble=0;p.lean=0;p.low=0;live.add(p)}
export const drop=p=>{live.delete(p);p.rag=null};
const push=(x,a,b,want,min,k)=>{const i=a*3,j=b*3,dx=x[j]-x[i],dy=x[j+1]-x[i+1],dz=x[j+2]-x[i+2],L=Math.hypot(dx,dy,dz)||1e-4;if(min&&L>=want)return;const m=INV[a]+INV[b],f=(L-want)/L/m*k,p=f*INV[a],q=f*INV[b];x[i]+=dx*p;x[i+1]+=dy*p;x[i+2]+=dz*p;x[j]-=dx*q;x[j+1]-=dy*q;x[j+2]-=dz*q};
export function stepRag(p,dt){const g=p.rag,x=g.x,o=g.o;g.t+=dt;
  // taken somewhere else meanwhile (the clinic, a mission)
  if(Math.hypot(p.x-x[0],p.z-x[2])>5){p.down=0;return}
  const S=RG.S,TYPES=RG.T;if(g.sleep){for(const c of S.cars)if(!c.still&&Math.hypot(c.vx,c.vz)>.8&&Math.hypot(c.x-x[0],c.z-x[2])<4.5){g.sleep=false;g.q=0;live.add(p);break}if(g.sleep)return}
  const n=2,h=dt/n,near=S.cars.filter(c=>Math.hypot(c.x-x[0],c.z-x[2])<6&&Math.abs(c.y-x[1])<3);let top=0;
  for(let s=0;s<n;s++){const tone=p.ko?0:Math.max(0,1-g.t*.8);
    for(let i=0;i<N;i++)for(let c=0,k=i*3;c<3;c++,k++){let v=(x[k]-o[k])*.9965;v=clamp(v,-.22,.22);o[k]=x[k];x[k]+=v-(c===1?9.81*h*h:0)}
    // someone awake still puts the hands out before the ground comes
    if(tone>0){const fx=x[3]-x[0],fz=x[5]-x[2];for(const k of[7,8]){x[k*3]+=fx*tone*h*h*14;x[k*3+2]+=fz*tone*h*h*14;x[k*3+1]-=tone*h*h*5}}
    for(let it=0;it<7;it++){
      for(let i=0;i<LINK.length;i++)push(x,LINK[i][0],LINK[i][1],g.L[i],0,LINK[i][2]);
      for(let i=0;i<KEEP.length;i++)push(x,KEEP[i][0],KEEP[i][1],g.K[i],1,.6);for(const[a,b,w]of APART)push(x,a,b,w,1,.7);
      // knees bend forwards, elbows backwards
      for(const[a,m,b,l,r,sg]of[[9,11,13,9,10,1],[10,12,14,9,10,1],[3,5,7,3,4,-1],[4,6,8,3,4,-1]]){const ux=x[3]-x[0],uy=x[4]-x[1],uz=x[5]-x[2],lx=x[l*3]-x[r*3],ly=x[l*3+1]-x[r*3+1],lz=x[l*3+2]-x[r*3+2];let fx=ly*uz-lz*uy,fy=lz*ux-lx*uz,fz=lx*uy-ly*ux;const L=(Math.hypot(fx,fy,fz)||1)*sg;fx/=L;fy/=L;fz/=L;
        const e=(x[m*3]-(x[a*3]+x[b*3])/2)*fx+(x[m*3+1]-(x[a*3+1]+x[b*3+1])/2)*fy+(x[m*3+2]-(x[a*3+2]+x[b*3+2])/2)*fz;if(e<.01){const k=(.01-e)*.3;x[m*3]+=fx*k;x[m*3+1]+=fy*k;x[m*3+2]+=fz*k;for(const j of[a,b]){x[j*3]-=fx*k*.5;x[j*3+1]-=fy*k*.5;x[j*3+2]-=fz*k*.5}}}
    }
    for(let i=0;i<N;i++){const k=i*3,r=RAD[i];
      for(const c of near){const T=TYPES[c.type],sy=Math.sin(c.yaw),cy=Math.cos(c.yaw),dx=x[k]-c.x,dz=x[k+2]-c.z,f=dx*sy+dz*cy,l=dx*cy-dz*sy,F=T.L/2+r-Math.abs(f),D=T.W/2+r-Math.abs(l),H=(T.bike?.7:Math.abs(f+.2)<T.L*.24?1.42:.92)+c.y+r-x[k+1];if(F<=0||D<=0||H<=0||x[k+1]<c.y-.2)continue;
        if(H<F&&H<D||H<.25){x[k+1]+=Math.min(H,.025);o[k]+=(x[k]-c.vx*h-o[k])*.12;o[k+1]=Math.max(o[k+1],x[k+1]-.004);o[k+2]+=(x[k+2]-c.vz*h-o[k+2])*.12}
        else{if(F<D){const q=(Math.sign(f)||1)*F;x[k]+=sy*q;x[k+2]+=cy*q}else{const q=(Math.sign(l)||1)*D;x[k]+=cy*q;x[k+2]-=sy*q}o[k]+=(x[k]-c.vx*h-o[k])*.5;o[k+2]+=(x[k+2]-c.vz*h-o[k+2])*.5}}
      if(i===0||i===2||i>12){collide(x[k],x[k+2],r,x[k+1],hit);if(hit.hit){x[k]=hit.x;x[k+2]=hit.z;o[k]=x[k]-(x[k]-o[k])*.4;o[k+2]=x[k+2]-(x[k+2]-o[k+2])*.4}}
      const G=ground(x[k],x[k+2],x[k+1]+.7)+r;if(x[k+1]<G){const vy=x[k+1]-o[k+1];x[k+1]=G;o[k+1]=G+Math.min(0,vy)*.12;const sl=i<3?.09:.13;o[k]+=(x[k]-o[k])*sl;o[k+2]+=(x[k+2]-o[k+2])*sl;const v=Math.hypot(x[k]-o[k],x[k+2]-o[k+2]);if(v<.0011){o[k]=x[k];o[k+2]=x[k+2]}if(i===0&&vy<-.028&&!g.thud){g.thud=1;S.on.thud&&S.on.thud(p,-vy/h)}}
      top=Math.max(top,Math.abs(x[k]-o[k])+Math.abs(x[k+1]-o[k+1])+Math.abs(x[k+2]-o[k+2]))}}
  for(let i=0;i<N*3;i++)if(x[i]!==x[i]){drop(p);p.tumble=-1.5;return}
  g.q=top/h<.22?g.q+dt:0;if(g.q>.6){g.sleep=true;live.delete(p);o.set(x)}
  p.x=x[0];p.z=x[2];p.y=Math.max(ground(x[0],x[2],x[1]+.7),x[1]-1)}
