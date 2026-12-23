// How people move: captured walk and run cycles, arms and legs that reach for a point, and smooth changes between them.
// Every pose is worked out as one turn per bone in the person's own space (x left, y up, z forward).
import {fall,JN} from './ragdoll.js';
export const BONES=['hips','sp1','sp2','chest','neck','head','jaw'];for(const s of'LR')for(const b of['eye','lid','clav','uarm','farm','ftw','hand','fa','fb','t1','t2','thigh','shin','foot','toe'])BONES.push(b+s);
export const NB=BONES.length,B=Object.fromEntries(BONES.map((b,i)=>[b,i]));
const PA={hips:null,sp1:'hips',sp2:'sp1',chest:'sp2',neck:'chest',head:'neck',jaw:'head'};for(const s of'LR'){for(const[a,b]of[['uarm','clav'],['farm','uarm'],['ftw','farm'],['hand','ftw'],['fa','hand'],['fb','fa'],['t1','hand'],['t2','t1'],['shin','thigh'],['foot','shin'],['toe','foot']])PA[a+s]=b+s;PA['eye'+s]=PA['lid'+s]='head';PA['clav'+s]='chest';PA['thigh'+s]='hips'}
export const PAR=BONES.map(b=>PA[b]?B[PA[b]]:-1);
// parents always come first
const ORDER=[];{const done=new Set([-1]);while(ORDER.length<NB)for(let i=0;i<NB;i++)if(!done.has(i)&&done.has(PAR[i])){ORDER.push(i);done.add(i)}}
const clamp=(v,a=0,b=1)=>v<a?a:v>b?b:v,ss=(a,b,x)=>{x=clamp((x-a)/(b-a));return x*x*(3-2*x)},lerp=(a,b,t)=>a+(b-a)*t;
// ---- small quaternion and vector sums on flat arrays
const mul=(o,i,a,j,b,k)=>{const ax=a[j],ay=a[j+1],az=a[j+2],aw=a[j+3],bx=b[k],by=b[k+1],bz=b[k+2],bw=b[k+3];o[i]=aw*bx+ax*bw+ay*bz-az*by;o[i+1]=aw*by-ax*bz+ay*bw+az*bx;o[i+2]=aw*bz+ax*by-ay*bx+az*bw;o[i+3]=aw*bw-ax*bx-ay*by-az*bz};
const mix=(o,i,a,j,b,k,t)=>{let d=a[j]*b[k]+a[j+1]*b[k+1]+a[j+2]*b[k+2]+a[j+3]*b[k+3];const s=d<0?-t:t,u=1-t;let x=a[j]*u+b[k]*s,y=a[j+1]*u+b[k+1]*s,z=a[j+2]*u+b[k+2]*s,w=a[j+3]*u+b[k+3]*s;const l=1/(Math.hypot(x,y,z,w)||1);o[i]=x*l;o[i+1]=y*l;o[i+2]=z*l;o[i+3]=w*l};
export const turn=(q,i,x,y,z)=>{const a=q[i],b=q[i+1],c=q[i+2],w=q[i+3],tx=2*(b*z-c*y),ty=2*(c*x-a*z),tz=2*(a*y-b*x);return[x+w*tx+b*tz-c*ty,y+w*ty+c*tx-a*tz,z+w*tz+a*ty-b*tx]};
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],nrm=a=>{const l=Math.hypot(a[0],a[1],a[2])||1;return[a[0]/l,a[1]/l,a[2]/l]},sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const axis=(x,y,z,a)=>{const s=Math.sin(a/2);return[x*s,y*s,z*s,Math.cos(a/2)]};
// the turn whose x axis is d and whose y axis lies towards n
const basis=(d,n)=>{const x=nrm(d),k=dot(x,n),y=nrm([n[0]-x[0]*k,n[1]-x[1]*k,n[2]-x[2]*k]),z=cross(x,y),t=x[0]+y[1]+z[2];let q;if(t>0){const s=Math.sqrt(t+1)*2;q=[(y[2]-z[1])/s,(z[0]-x[2])/s,(x[1]-y[0])/s,s/4]}else if(x[0]>y[1]&&x[0]>z[2]){const s=Math.sqrt(1+x[0]-y[1]-z[2])*2;q=[s/4,(y[0]+x[1])/s,(z[0]+x[2])/s,(y[2]-z[1])/s]}else if(y[1]>z[2]){const s=Math.sqrt(1+y[1]-x[0]-z[2])*2;q=[(y[0]+x[1])/s,s/4,(z[1]+y[2])/s,(z[0]-x[2])/s]}else{const s=Math.sqrt(1+z[2]-x[0]-y[1])*2;q=[(z[0]+x[2])/s,(z[1]+y[2])/s,s/4,(x[1]-y[0])/s]}return q};
const conj=q=>[-q[0],-q[1],-q[2],q[3]],qq=(a,b)=>{const o=[0,0,0,1];mul(o,0,a,0,b,0);return o};
let MO=null;
export function setMotion(m){MO={};for(const k of['walk','run']){const c=m[k];MO[k]={...c,q:c.q.map(v=>v&&Float32Array.from(v)),n:m.n}}MO.map=BONES.map(b=>m.bones.indexOf(b))}
// ---- what has to be known about one body
export function rig(J){const J0=J.map(v=>[...v]),D=J0.map((v,i)=>PAR[i]<0?[...v]:sub(v,J0[PAR[i]])),r={J:J0,D};
  r.leg=Math.hypot(...D[B.shinL])+Math.hypot(...D[B.footL]);r.side={};
  for(const s of'LR'){const at=n=>J0[B[n+s]],sg=s==='L'?1:-1,u=sub(at('farm'),at('uarm')),f=sub(at('hand'),at('farm')),h=sub(at('shin'),at('thigh')),k=sub(at('foot'),at('shin')),fd=nrm(sub(at('fa'),at('hand')));let th=sub(at('t2'),at('hand'));const d=dot(th,fd);th=nrm([th[0]-fd[0]*d,th[1]-fd[1]*d,th[2]-fd[2]*d]);let pn=cross(fd,th);if(pn[1]>0)pn=pn.map(v=>-v);
    r.side[s]={sg,lu:Math.hypot(...u),lf:Math.hypot(...f),lt:Math.hypot(...h),ls:Math.hypot(...k),bu:conj(basis(u,cross(u,[0,0,1]))),bf:conj(basis(f,cross(f,[0,0,1]))),bt:conj(basis(h,cross(h,[0,0,-1]))),bs:conj(basis(k,cross(k,[0,0,-1]))),bh:conj(basis(fd,th)),fd,th,pn,cu:cross(fd,pn),ank:at('foot')[1],toe:at('toe')}}
  // standing at ease
  const st=r.stand=new Float32Array(NB*4);for(let i=0;i<NB;i++)st[i*4+3]=1;const put=(b,q)=>st.set(q,B[b]*4);
  for(const s of'LR'){const o=r.side[s],g=o.sg,du=nrm([g*.17,-1,-.03]),df=nrm([g*.06,-1,.2]),n=cross(du,df);put('uarm'+s,qq(basis(du,n),o.bu));const qf=qq(basis(df,n),o.bf);for(const b of['farm','ftw','hand','fa','fb','t1','t2'])put(b+s,qf);
    const dt=nrm([g*.035,-1,.012]),ds=nrm([g*.02,-1,-.03]),m=[1,0,g*-.12];put('thigh'+s,qq(basis(dt,m),o.bt));put('shin'+s,qq(basis(ds,m),o.bs));const y=axis(0,1,0,g*.16);put('foot'+s,y);put('toe'+s,y)}
  return r}
export const state=()=>({ph:Math.random(),v:0,x:null,z:0,yaw:0,m:-1,tr:0,G:new Float32Array(NB*4),y:0,last:0,rel:0,tw:0,bl:Math.random()*4,lk:0,lt:0,gl:0,first:true});
const G=new Float32Array(NB*4),X=new Float32Array(NB*3),La=new Float32Array(NB*4),Lb=new Float32Array(NB*4),A4=[0,0,0,1];
function cycle(c,ph,out){const f=((ph%1)+1)%1*c.n,i=f|0,k=(i+1)%c.n,t=f-i;for(const b of ORDER){const src=c.q[MO.map[b]],p=PAR[b];if(!src){if(p<0)out.set([0,0,0,1],b*4);else out.copyWithin(b*4,p*4,p*4+4);continue}mix(A4,0,src,i*4,src,k*4,t);if(p<0)out.set(A4,b*4);else mul(out,b*4,out,p*4,A4,0)}return lerp(c.y[i],c.y[k],t)}
const spin=(b,q)=>mul(G,b*4,q,0,G,b*4);
const UP=['sp2','chest','neck','head','jaw','eyeL','eyeR','lidL','lidR'].map(b=>B[b]),ARM={L:['clavL','uarmL','farmL','ftwL','handL','faL','fbL','t1L','t2L'].map(b=>B[b]),R:['clavR','uarmR','farmR','ftwR','handR','faR','fbR','t1R','t2R'].map(b=>B[b])},LEG=['thighL','shinL','footL','toeL','thighR','shinR','footR','toeR'].map(b=>B[b]);
function lean(x,y,z,a){spin(B.sp1,axis(x,y,z,a*.4));const f=axis(x,y,z,a);for(const b of UP)spin(b,f);for(const s of'LR')for(const b of ARM[s])spin(b,f)}
function place(r,hy,hx){for(const b of ORDER){const p=PAR[b],d=r.D[b],o=b*3;if(p<0){X[o]=d[0]+hx;X[o+1]=d[1]+hy;X[o+2]=d[2];continue}const v=turn(G,p*4,d[0],d[1],d[2]),q=p*3;X[o]=X[q]+v[0];X[o+1]=X[q+1]+v[1];X[o+2]=X[q+2]+v[2]}}
const pos=b=>[X[b*3],X[b*3+1],X[b*3+2]];
// two bones reach for a point; the joint between them bends towards the pole
function reach(S,T,l1,l2,pole){let d=sub(T,S),L=Math.hypot(...d);const m=(l1+l2)*.997;if(L>m){d=d.map(v=>v*m/L);L=m}L=Math.max(L,Math.abs(l1-l2)+.02);const n=nrm(d),a=(l1*l1-l2*l2+L*L)/(2*L),h=Math.sqrt(Math.max(0,l1*l1-a*a)),k=dot(pole,n),p=nrm([pole[0]-n[0]*k,pole[1]-n[1]*k,pole[2]-n[2]*k]),e=[n[0]*a+p[0]*h,n[1]*a+p[1]*h,n[2]*a+p[2]*h];return[e,sub([n[0]*L,n[1]*L,n[2]*L],e)]}
function arm(r,s,T,pole,f,th,w=1){const o=r.side[s],u=B['uarm'+s],S=pos(u),[a,b]=reach(S,T,o.lu,o.lf,pole),n=cross(a,b);if(Math.hypot(...n)<1e-5)return;const qu=qq(basis(a,n),o.bu),qf=qq(basis(b,n),o.bf),qh=f?qq(basis(f,th),o.bh):qf;
  // the forearm takes half of the twist of the hand
  const rl=qq(conj(qf),qh),ax=nrm(sub(r.J[B['hand'+s]],r.J[B['farm'+s]])),pr=rl[0]*ax[0]+rl[1]*ax[1]+rl[2]*ax[2],tl=Math.hypot(pr,rl[3])||1,tw=2*Math.atan2(pr/tl,rl[3]/tl),tt=tw>Math.PI?tw-6.283:tw<-Math.PI?tw+6.283:tw,qt=qq(qf,axis(...ax,tt*.55));
  const set=(n,q)=>{const i=B[n+s]*4;w>=1?G.set(q,i):mix(G,i,G,i,q,0,w)};set('uarm',qu);set('farm',qf);set('ftw',qt);for(const n of['hand','fa','fb','t1','t2'])set(n,qh)}
function curl(r,s,a,b,t=.2){const o=r.side[s],h=B['hand'+s]*4,q=qq([G[h],G[h+1],G[h+2],G[h+3]],axis(...nrm(o.cu),a));G.set(q,B['fa'+s]*4);G.set(qq(q,axis(...nrm(o.cu),b)),B['fb'+s]*4);const k=qq([G[h],G[h+1],G[h+2],G[h+3]],axis(...nrm(o.cu),t));G.set(k,B['t1'+s]*4);G.set(qq(k,axis(...nrm(o.cu),t*.8)),B['t2'+s]*4)}
function leg(r,s,T,pole,yaw=0){const o=r.side[s],t=B['thigh'+s],[a,b]=reach(pos(t),T,o.lt,o.ls,pole),n=cross(a,b);G.set(qq(basis(a,n),o.bt),t*4);G.set(qq(basis(b,n),o.bs),B['shin'+s]*4);const y=axis(0,1,0,yaw);G.set(y,B['foot'+s]*4);G.set(y,B['toe'+s]*4)}
// a falling body: every bone follows the points of the fall
function limp(r,p,sc){const x=p.rag.x,c=Math.cos(p.yaw),s=Math.sin(p.yaw),P=i=>{const X=(x[i*3]-p.x)/sc,Y=(x[i*3+1]-p.y)/sc,Z=(x[i*3+2]-p.z)/sc;return[X*c-Z*s,Y,X*s+Z*c]},v=(a,b)=>sub(P(b),P(a)),J=n=>r.J[B[n]],R=(a,b)=>conj(basis(sub(J(b),J(a)),sub(J('thighL'),J('thighR'))));
  const up=v(0,1),q0=r.lq??=R('hips','neck'),qh=qq(basis(up,v(10,9)),q0),qc=qq(basis(up,v(4,3)),q0);G.set(qh,B.hips*4);mix(G,B.sp1*4,qh,0,qc,0,.33);mix(G,B.sp2*4,qh,0,qc,0,.66);G.set(qc,B.chest*4);
  const hd=qq(basis(v(1,2),v(4,3)),r.lh??=R('neck','head'));mix(G,B.neck*4,qc,0,hd,0,.6);G.set(hd,B.head*4);
  const fw=cross(v(10,9),up);for(const s2 of'LR'){const o=r.side[s2],i=s2==='L'?0:1,a=v(3+i,5+i),b=v(5+i,7+i),t=v(9+i,11+i),k=v(11+i,13+i);G.set(qc,B['clav'+s2]*4);
    let n=cross(a,b);if(Math.hypot(...n)<.012)n=cross(a,nrm(fw));G.set(qq(basis(a,n),o.bu),B['uarm'+s2]*4);const qf=qq(basis(b,n),o.bf);for(const m of['farm','ftw','hand','fa','fb','t1','t2'])G.set(qf,B[m+s2]*4);curl(r,s2,.4,.5,.2);
    n=cross(t,k);if(Math.hypot(...n)<.02)n=cross(nrm(fw),t);G.set(qq(basis(t,n),o.bt),B['thigh'+s2]*4);const qs=qq(basis(k,n),o.bs),ft=qq(qs,axis(1,0,0,.45));G.set(qs,B['shin'+s2]*4);G.set(ft,B['foot'+s2]*4);G.set(ft,B['toe'+s2]*4)}
  return(x[1]-p.y)/sc-r.D[0][1]}
const dirOf=(yaw,pit)=>[Math.sin(yaw)*Math.cos(pit),Math.sin(pit),Math.cos(yaw)*Math.cos(pit)];
// ---- the whole person for this moment. out: 3 rows of 4 numbers per bone
export function pose(r,p,a,t,out,at){
  const sc=p.scale||1;
  if(p.down>0&&!p.rag&&!p.net&&!p.mat&&!a.first&&a.x!==null&&p.tumble>-1){G.set(a.G);place(r,a.y,0);const c=Math.cos(p.yaw),s=Math.sin(p.yaw);fall(p,i=>{const o=B[JN[i]]*3,x=X[o]*sc,y=X[o+1]*sc,z=X[o+2]*sc;return[p.x+x*c+z*s,p.y+y,p.z-x*s+z*c]})}
  let dt=clamp(t-a.last,0,.1);a.last=t;const sn=Math.sin(p.yaw),cs=Math.cos(p.yaw);if(a.x===null){a.x=p.x;a.z=p.z;a.yaw=p.yaw}
  let dx=(p.x-a.x)/sc,dz=(p.z-a.z)/sc;const dl=Math.hypot(dx,dz);if(dl>1.5){dx=dz=0;a.v=0}a.x=p.x;a.z=p.z;const fw=dx*sn+dz*cs,lf=dx*cs-dz*sn,sp=dt>0?Math.min(9,Math.hypot(dx,dz)/dt):a.v;a.v+=(sp-a.v)*Math.min(1,dt*12);const v=p.down>0||p.tumble<-.1||p.mode>13?0:a.v;
  let dy=p.yaw-a.yaw;dy-=Math.round(dy/6.2832)*6.2832;a.yaw=p.yaw;if(dt>0)a.tw+=(clamp(dy/dt*v*.012,-.22,.22)-a.tw)*Math.min(1,dt*7);
  // sideways and backwards steps
  let rel=v>.25&&dl>1e-5?Math.atan2(lf,fw):0,back=1;if(Math.abs(rel)>1.75){rel-=Math.sign(rel)*Math.PI;back=-1}rel=clamp(rel,-1.2,1.2);a.rel+=(rel-a.rel)*Math.min(1,dt*10);
  const seed=(p.seed||0)*40+(p.id||0)*1.7,md=p.rag?98:p.rise>0?p.rise>.55?10:0:p.tumble<-.12?99:p.mode||0,wk=ss(.08,.9,v)*lerp(.8,1.12,ss(1,2.2,v)),run=ss(2.5,3.9,v),W=MO.walk,R=MO.run;
  if(dt>0)a.ph=(a.ph+back*Math.min(dl,1.5)/(lerp(W.stride*lerp(.62,1.12,ss(.5,2.3,v)),R.stride*lerp(.8,1.12,ss(3,7,v)),run)*r.leg))%1;
  // legs and body from the captured steps
  let hy=0,hx=0;G.set(r.stand);if(wk>0){const y=cycle(W,a.ph,La);let q=La;if(run>0){const y2=cycle(R,a.ph,Lb);for(let b=0;b<NB;b++)mix(La,b*4,La,b*4,Lb,b*4,run);hy=lerp(y,y2,run)*r.leg}else hy=y*r.leg;const w=Math.min(1,wk),fa=lerp(.75,1,w);for(let b=0;b<NB;b++)mix(G,b*4,G,b*4,La,b*4,b===B.head||b===B.neck||b===B.jaw?w*.55:w)}
  else{const s1=Math.sin(t*.55+seed),s2=Math.sin(t*1.55+seed);hx=s1*.012;lean(0,0,1,s1*.014);lean(1,0,0,s2*.009)}
  if(p.female&&wk>0&&run<.5){const k=Math.sin(a.ph*6.283)*.05*wk;spin(B.hips,axis(0,0,1,k))}
  if(Math.abs(a.rel)>.02){const q=axis(0,1,0,a.rel);spin(B.hips,q);for(const b of LEG)spin(b,q);spin(B.sp1,axis(0,1,0,a.rel*.55))}
  if(Math.abs(a.tw)>.004)lean(0,0,1,-a.tw);
  const still=v<.3,rec=p.rec||0,pit=p.pitch||0,held=p.held||0,aim=md===5||md===6;let ground=1;
  // looking around: head and eyes
  if((a.lt-=dt)<0){a.lt=1.2+Math.random()*3.5;a.lk=(md===0||md===1)&&!held&&Math.random()<.6?(Math.random()-.5)*1.1:0}a.gl+=(a.lk-a.gl)*Math.min(1,dt*3.5);
  // ---- legs that do something else
  const H0=r.J[B.hips][1];
  if(md===1){hy=.5-r.J[B.thighL][1];hx=0;G.set([0,0,0,1],0);place(r,hy,0);for(const s of'LR'){const g=r.side[s].sg,k=(p.id||0)%3===1&&s==='L'?.08:0;leg(r,s,[g*(.1+k*.3),r.side[s].ank,.41+k],[g*.12,.9,.5],g*.1)}lean(1,0,0,-.09);ground=0}
  else if(md===14){hy=.12-r.J[B.thighL][1];hx=0;G.set([0,0,0,1],0);place(r,hy,0);for(const s of'LR'){const g=r.side[s].sg;leg(r,s,[g*.12,.09,s==='R'?.7:.62],[g*.18,1,.25],g*.08);const q=axis(1,0,0,-.35);G.set(q,B['foot'+s]*4);G.set(q,B['toe'+s]*4)}lean(1,0,0,-.16);spin(B.head,axis(1,0,0,.1));ground=0}
  else if(md===15){hy=.985-r.J[B.thighL][1];hx=0;G.set([0,0,0,1],0);const q0=axis(1,0,0,.3);G.set(q0,0);place(r,hy,0);for(const s of'LR'){const g=r.side[s].sg;leg(r,s,[g*.2,.475,.035],[g*.42,.45,1],g*.06);const q=axis(1,0,0,.3);G.set(q,B['foot'+s]*4);G.set(q,B['toe'+s]*4)}lean(1,0,0,.62);const u=axis(1,0,0,-.34);spin(B.neck,u);for(const b of['head','jaw','eyeL','eyeR','lidL','lidR'])spin(B[b],axis(1,0,0,-.5));ground=0}
  else if(md===17){hy=-r.leg*.2;place(r,hy,0);leg(r,'L',[.2,r.side.L.ank,-.02],[.35,.1,1],.1);leg(r,'R',[-.3,r.side.R.ank+.24,.34],[-.05,.7,1],-.1);lean(1,0,0,.42);lean(0,0,1,.3);spin(B.head,axis(1,0,0,-.2));ground=0}
  else if(md===18){hy=-r.leg*.03;place(r,hy,0);leg(r,'L',[.06,r.side.L.ank,.02],[.15,.1,1],.05);const k=clamp((t-(a.sw??=t))/.5),u=Math.sin(k*Math.PI);leg(r,'R',[lerp(-.12,-.44,k),lerp(r.side.R.ank,.45,k)+u*.72,lerp(-.1,.03,k)-u*.62],[-1,.35,.35],-.2);lean(1,0,0,.5);lean(0,0,1,-.1);spin(B.head,axis(1,0,0,-.4));ground=0}
  else if(md===10){hy=-r.leg*.52;place(r,hy,0);for(const s of'LR'){const g=r.side[s].sg;leg(r,s,[g*.13,r.side[s].ank,g*.13-.02],[g*.3,.4,1],g*.2)}lean(1,0,0,.95);spin(B.head,axis(1,0,0,.35));ground=0}
  else if(md===99){for(const s of'LR'){const g=r.side[s].sg;place(r,0,0);const T=pos(B['foot'+s]);leg(r,s,[T[0]+g*.16,T[1]+(g>0?.2:.04),T[2]+(g>0?.1:.02)],[g*.6,.1,1],g*.5)}ground=0}
  else if((aim||md===11)&&still){hy=-.035;place(r,hy,0);leg(r,'L',[.12,r.side.L.ank,.17],[.1,0,1],.1);leg(r,'R',[-.14,r.side.R.ank,-.14],[-.35,0,1],-.5)}
  // ---- upper body
  if(aim){for(const b of UP)mix(G,b*4,G,b*4,r.stand,b*4,.75);mix(G,B.sp1*4,G,B.sp1*4,r.stand,B.sp1*4,.6);for(const s of'LR')for(const b of ARM[s])mix(G,b*4,G,b*4,r.stand,b*4,1);lean(0,1,0,md===6?-.5:-.12);lean(1,0,0,.05-pit*.25);if(md===6){const q=axis(0,1,0,.42);spin(B.head,q);spin(B.neck,axis(0,1,0,.2));for(const b of['eyeL','eyeR','lidL','lidR','jaw'])spin(B[b],q)}}
  if(md===13)lean(0,1,0,-.15);if(md===11&&rec>0)lean(0,1,0,rec*.55);if(md===12)lean(0,1,0,-rec*.6);
  place(r,hy,hx);const he=pos(B.head),shY=(X[B.uarmL*3+1]+X[B.uarmR*3+1])/2,CH=pos(B.chest);
  if(aim){const f=dirOf(0,pit),up=dirOf(0,pit+1.5708),k=1-rec*.09,e=[-.01,he[1]+.02,he[2]+.02],P=(d,u,x)=>[e[0]+f[0]*d+up[0]*u+x,e[1]+f[1]*d+up[1]*u,e[2]+f[2]*d+up[2]*u],fr=dirOf(0,pit+rec*.16);
    if(md===5){arm(r,'R',P(.47*k,-.115,-.03),[-.7,-.8,-.1],fr,nrm([.12,up[1],up[2]]));arm(r,'L',P(.44*k,-.155,.045),[.7,-.8,-.1],nrm([-.45,f[1],f[2]]),nrm([-.2,up[1],up[2]]));curl(r,'R',1.15,1.25,.45);curl(r,'L',1.0,1.1,.4)}
    else{const roc=(held&65536)>0;arm(r,'R',P(roc?.2:.17*k,roc?-.2:-.2,-.13),[-.9,-.7,-.2],fr,nrm([.1,up[1],up[2]]));arm(r,'L',P(roc?.42:.5*k,roc?-.19:-.185,-.1),[.6,-1,0],nrm([-.75,f[1]*.5+.25,f[2]*.6]),nrm([.1,up[1]*.4,.9]));curl(r,'R',1.1,1.2,.45);curl(r,'L',.75,.9,.3)}}
  else if(md===13){arm(r,'R',[-.17,shY-.36,CH[2]+.2],[-.9,-.5,-.4],nrm([.62,-.5,.6]),nrm([.3,.8,.35]));arm(r,'L',[.14,shY-.42,CH[2]+.33],[.8,-.8,-.2],nrm([-.7,-.1,.5]),nrm([.4,.3,.9]));curl(r,'R',1.1,1.2,.45);curl(r,'L',.8,.9,.3)}
  else if(md===1){for(const s of'LR'){const g=r.side[s].sg,k=(p.id||0)%3;k===2?arm(r,s,[g*.03,.72+(g>0?.03:0),.3],[g,-.4,-.4],nrm([-g*.8,-.2,.55]),nrm([0,.6,.6])):arm(r,s,[g*.13,.655,.27],[g*.8,-.3,-.8],nrm([-g*.15,-.35,1]),nrm([-g,.1,.1]));curl(r,s,.35,.4,.2)}}
  else if(md===14){const w=clamp((p.steer||0)*1.7,-1,1),c=Math.cos(w)*.165,n=Math.sin(w)*.165;for(const s of'LR'){const g=r.side[s].sg,f=nrm([-g*.25,.55,.8]);arm(r,s,[g*c-f[0]*.075+g*.012,.43-g*n-f[1]*.075,.37-f[2]*.075+g*n*.3],[g*.8,-1,-.2],f,nrm([-g*.75,.55,-.3]));curl(r,s,1.0,1.2,.5)}}
  else if(md===15){const w=clamp(p.steer||0,-.5,.5)*.4,c=Math.cos(w),n=Math.sin(w);for(const s of'LR'){const g=r.side[s].sg,f=nrm([-g*.12+n,-.3,1]),X0=g*.305,Z0=-.055,T=[X0*c+Z0*n,1.0,.7+Z0*c-X0*n];arm(r,s,[T[0]-f[0]*.08,T[1]-f[1]*.08+.028,T[2]-f[2]*.08],[g*1,-.55,-.2],f,nrm([-g,-.1,.25]));curl(r,s,1.05,1.25,.5)}}
  else if(md===16){arm(r,'R',[-.12,shY-.36,.44],[-.8,-.8,-.2],nrm([-.1,.05,1]),nrm([.2,1,0]));curl(r,'R',.9,1.1,.4);spin(B.head,axis(1,0,0,.22))}
  else if(md===17){arm(r,'R',[-.42,.98,.42],[-.7,-.7,-.2],nrm([-.2,-.1,1]),nrm([.6,.8,0]));arm(r,'L',[.4,1.0,.42],[.8,-.5,-.3],nrm([.1,.2,1]),nrm([-.5,.8,0]));curl(r,'R',.8,.9,.4);curl(r,'L',.8,.9,.4)}
  else if(md===18){for(const s of'LR'){const g=r.side[s].sg;arm(r,s,[g*.3-.24,1.05,.56],[g,-.5,-.2],nrm([-g*.1,-.3,1]),nrm([-g,-.1,.25]));curl(r,s,1.0,1.2,.5)}}
  else if(md===2){const w=Math.sin(t*8.5+seed)*.09;arm(r,'R',[-.33+w,shY+.4,.14],[-1,-.2,-.1],nrm([w*1.6-.05,1,.05]),nrm([1,0,.1]));curl(r,'R',.08,.1,.05)}
  else if(md===3){const T=[he[0]+.1,he[1]-.052,he[2]+.035];arm(r,'L',T,[.75,-.9,.25],nrm([-.12,.85,-.22]),nrm([-.35,.2,.9]));curl(r,'L',.7,.8,.3);spin(B.head,axis(0,0,1,-.09));spin(B.head,axis(1,0,0,.08))}
  else if(md===4){for(const s of'LR'){const g=r.side[s].sg,w=Math.sin(t*12+g*1.3+seed)*.14;arm(r,s,[g*.3+w*.5,shY+.38+w,.12],[g,-.2,-.2],nrm([g*.1,1,0]),nrm([-g,0,.2]));curl(r,s,.3,.4,.2)}}
  else if(md===7){for(const s of'LR'){const g=r.side[s].sg;arm(r,s,[g*.3,shY+.3,.1],[g,-.3,-.1],nrm([g*.08,1,0]),nrm([-g,0,.15]));curl(r,s,.12,.12,.05)}}
  else if(md===8){const w=t*1.9+seed,b=Math.max(0,Math.sin(w*.37+1)),c=Math.max(0,Math.sin(w*.29+4));arm(r,'R',[-.17+Math.sin(w)*.05,shY-.24+Math.sin(w*1.7)*.05,.27+Math.sin(w*1.2)*.04],[-.7,-.9,-.3],nrm([.35,.3+Math.sin(w*1.7)*.25,.9]),nrm([.3,.9,-.1]),.35+.65*b);curl(r,'R',.35,.45,.15);if(c>0){arm(r,'L',[.18+Math.sin(w*1.1)*.05,shY-.27,.26],[.7,-.9,-.3],nrm([-.3,.35,.9]),nrm([-.4,.8,0]),c);curl(r,'L',.35,.4,.15)}spin(B.head,axis(1,0,0,Math.sin(w*1.3)*.06));spin(B.jaw,axis(1,0,0,Math.max(0,Math.sin(t*11+seed)*Math.sin(t*3.1+seed))*.09))}
  else if(md===10){for(const s of'LR'){const g=r.side[s].sg,q=turn(G,B.head*4,g*.1,.12,-.02);arm(r,s,[he[0]+q[0],he[1]+q[1],he[2]+q[2]],[g*.9,-.4,.6],nrm([-g*.8,.3,-.4]),nrm([0,-.4,-.9]));curl(r,s,.5,.4,.2)}}
  else if(md===11){arm(r,'L',[.12,shY-.05,.31],[.7,-.9,-.1],nrm([-.25,.75,.6]),nrm([-.3,.6,-.7]));const T=[lerp(-.13,.0,rec),lerp(shY-.09,shY+.03,rec),lerp(.26,.6,rec)];arm(r,'R',T,[-.7,-.9+rec*.4,-.1],nrm([.25*(1-rec),.75*(1-rec),.6+rec*.4]),nrm([.3+rec*.5,.6,-.7*(1-rec)]));curl(r,'L',1.4,1.4,.7);curl(r,'R',1.4,1.4,.7)}
  else if(md===12){const u=rec;arm(r,'R',[-.24-.06*u,lerp(shY-.12,shY+.3,u),lerp(.45,-.16,u)],[-1,-.1,-.3],nrm([0,.6*u+.1,1-u*.6]),nrm([1,0,0]));curl(r,'R',.7,.8,.4)}
  else if(md===99){for(const s of'LR'){const g=r.side[s].sg;arm(r,s,[g*.5,shY-.05-(g>0?.0:.25),-.02],[g*.2,-1,-.1],nrm([g,.2,0]),nrm([0,1,.2]));curl(r,s,.4,.45,.2)}}
  else{for(const s of'LR')curl(r,s,s==='R'&&held?1.1:.28+run*.6,s==='R'&&held?1.2:.38+run*.7,s==='R'&&held?.4:.12+run*.3)}
  if(md===98)hy=limp(r,p,sc);
  if(md<2&&Math.abs(a.gl)>.01){spin(B.neck,axis(0,1,0,a.gl*.3));spin(B.head,axis(0,1,0,a.gl*.75));for(const b of['jaw','eyeL','eyeR','lidL','lidR'])spin(B[b],axis(0,1,0,a.gl*.75))}
  // face parts ride on the head
  {const h=B.head*4,j=B.jaw*4;for(const b of['eyeL','eyeR','lidL','lidR']){const i=B[b]*4;G[i]=G[h];G[i+1]=G[h+1];G[i+2]=G[h+2];G[i+3]=G[h+3]}if(md!==8){G[j]=G[h];G[j+1]=G[h+1];G[j+2]=G[h+2];G[j+3]=G[h+3]}
    if((a.bl-=dt)<-.16)a.bl=1.6+Math.random()*3.6;const c=md===99||md===98&&p.ko?1:a.bl<0?Math.sin(clamp(-a.bl/.16)*Math.PI):0,q=axis(1,0,0,c*.62);for(const b of['lidL','lidR'])mul(G,B[b]*4,G,h,q,0);const e=axis(0,1,0,clamp(a.lk-a.gl,-.45,.45)*.8);for(const b of['eyeL','eyeR'])mul(G,B[b]*4,G,h,e,0)}
  // changes of pose are never a jump
  if(md!==18)a.sw=undefined;if(a.m!==md){a.m=md;a.tr=a.first||md===98?0:p.rise>0?.6:.42}if(a.tr>0){a.tr-=dt;const k=1-Math.exp(-dt*(p.rise>0?6.5:a.tr>.0?13:30));for(let b=0;b<NB;b++)mix(G,b*4,a.G,b*4,G,b*4,k);hy=a.y+(hy-a.y)*k}a.first=false;a.G.set(G);a.y=hy;
  place(r,hy,hx);
  // the lower shoe stands on the ground, except in the air
  if(ground&&md!==98){let lo=9;for(const s of'LR'){const f=B['foot'+s],h=turn(G,f*4,0,-r.side[s].ank,-.055),tb=B['toe'+s],u=turn(G,tb*4,0,-r.side[s].toe[1],.03),w=turn(G,tb*4,0,-r.side[s].toe[1]+.01,.075);lo=Math.min(lo,X[f*3+1]+h[1],X[tb*3+1]+u[1],X[tb*3+1]+w[1])}const air=run*clamp(hy*0+lo,0,.09),d=-lo+air*.8;for(let b=0;b<NB;b++)X[b*3+1]+=d;a.dy=d}
  for(let b=0;b<NB;b++){const i=b*4,x=G[i],y=G[i+1],z=G[i+2],w=G[i+3],j=r.J[b],o=at+b*12,m0=1-2*(y*y+z*z),m1=2*(x*y-z*w),m2=2*(x*z+y*w),m4=2*(x*y+z*w),m5=1-2*(x*x+z*z),m6=2*(y*z-x*w),m8=2*(x*z-y*w),m9=2*(y*z+x*w),m10=1-2*(x*x+y*y);
    out[o]=m0;out[o+1]=m1;out[o+2]=m2;out[o+3]=X[b*3]-m0*j[0]-m1*j[1]-m2*j[2];out[o+4]=m4;out[o+5]=m5;out[o+6]=m6;out[o+7]=X[b*3+1]-m4*j[0]-m5*j[1]-m6*j[2];out[o+8]=m8;out[o+9]=m9;out[o+10]=m10;out[o+11]=X[b*3+2]-m8*j[0]-m9*j[1]-m10*j[2]}}
