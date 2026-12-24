// Vehicles, traffic, patrols, pedestrians and the player.
import {light,W,clamp,lerp,damp,wrap,sstep,TAU,pick,rng,ground,terrain,collide,posts,blocked,edgeAt,nearestRoad,route,edgesNear,near} from './core.js';
import {TYPES} from './cars.js';
import {person,O} from './people.js';
import {fx} from './audio.js';
import {RG,stepRag,drop} from './ragdoll.js';
import {wound,power,toughness} from './damage.js';
export const S={cars:[],peds:[],parked:[],player:null,car:null,heat:0,heatT:0,bust:0,hidden:0,money:0,slick:0,snow:0,input:{th:0,br:0,st:0,hb:0,run:0,mx:0,mz:0,jump:0},time:0,shake:0,air:0,drift:0,driftT:0,on:{},debris:[],maxTraffic:26,maxPeds:46,slow:1,siren:1e3,immune:0,hp:100,targets:[],benches:[],aiming:null,shotT:-99};
const emit=(e,...a)=>S.on[e]&&S.on[e](...a);let cid=1;const hit={};
export function newCar(type,x,z,yaw=0,o={}){const t=TYPES[type],y=ground(x,z,o.y??1e8>0?terrain(x,z)+3:0);return{id:cid++,type,color:pick(t.colors),x,z,y:ground(x,z,(o.y??terrain(x,z))+1),yaw,vx:0,vz:0,vy:0,w:0,steer:0,spin:0,spd:0,hp:100,bp:0,br:0,bpv:0,brv:0,ground:true,gy:0,lights:true,ai:'free',wreck:0,...o}}
export function impact(c,nx,nz,px,pz,dv){ // damage + feel
  if(c.chauffeur&&c===S.car)dv=Math.min(dv,1.2); // a ride that drives itself never wrecks the car
  const p=clamp(dv/18);if(c===S.car){S.shake=Math.max(S.shake,p*1.1);emit('crash',dv)}if(dv>2.5){const d=Math.hypot(c.x-S.player.x,c.z-S.player.z);if(d<80)fx.hit(p*(1-d/90));emit('spark',px,c.y+.55,pz,p)}
  if(dv>7&&TYPES[c.type].bike&&!c.fell&&!c.net){c.fell=(nx*Math.cos(c.yaw)-nz*Math.sin(c.yaw))>0?-1:1;c.fallT=1.7}
  if(dv>4){const k=toughness(c);c.hp=Math.max(0,c.hp-(dv*.85+Math.max(0,dv-9)*.7)*k);wound(c,px,pz,p*k);emit('dent',c,nx,nz,px,pz,p*k)}}
// Tyres: side force grows with slip angle, peaks, then lets go gently.
// share of the engine that goes to the back wheels: 1 slides its tail, 0 pulls from the front, between is four-wheel drive
const REAR={sevan:1,garni:1,nairi:1,lori:1,arpa:1,kond:0,hrazdan:0,aragats:.5,zvart:.62,masis:1,syunik:.55,dilijan:1,kayts:.45};
const WET={aragats:.55,syunik:.6,kayts:1.3};
// snow on the road, 0 to 1: how much each car feels it. Four driven wheels help, a motorbike suffers
const snowOf=c=>S.snow*({aragats:.68,syunik:.7,zvart:.95,kayts:1.08}[c.type]||1);
const tyre=(a,B)=>Math.sin(1.35*Math.atan(B*a)),GEARS=[0,.13,.24,.37,.53,.73,1.02];
export function stepCar(c,i,DT){
  // a rider who hits something hard goes down with the bike for a moment
  if(c.fell){c.fallT-=DT;if(c.fallT<=0&&Math.abs(c.spd)<3||c.fallT<-3)c.fell=0;i={th:0,br:c.spd>.6?.55:0,st:0,hb:0}}
  const t=TYPES[c.type];if(t.bike&&i.hb)i={...i,hb:0,th:0,br:c.spd>.6?Math.max(i.br||0,.75):0};const boost=c.boost||1,rg=c.rg,sn=snowOf(c),flat=c.flat>0?.62:1,dead=power(c),BK=1.12*(1+.1*(rg?rg.b:0)),G=t.grip*1.12*flat*(1+.045*(rg?rg.t:0))*(sn>0?1-.52*sn:1-S.slick*(WET[c.type]||1)),top=t.top*(1+(boost-1)*.55)*(flat<1?.6:1),L=t.wb,a=L*.5,rs=REAR[c.type]??1,gr=c.ground,hb=i.hb&&gr,mine=c===S.car;
  // cornering grip is higher than braking grip, most of all at town speeds, so corners can be taken tight
  const GL=G*(1.3+.35*(1-sstep(10,30,Math.abs(c.spd))));
  // an empty tank: the car only rolls and brakes
  if(c.fuel===0&&(i.th>0&&c.spd>-.6||i.br>0&&c.spd<=.5))i={...i,th:0,br:c.spd>.5?i.br:0};
  if(mine){c.thr=i.th>(c.thr||0)?Math.min(i.th,(c.thr||0)+DT*5.5):i.th;if(i.th>0&&i.th!==c.thr)i={...i,th:c.thr}}
  // gearbox: a short lift on each change up, and the revs for the engine sound
  const v0=Math.abs(c.spd),q=v0/top;c.gear??=1;c.shift=Math.max(0,(c.shift||0)-DT);if(c.gear<6&&q>GEARS[c.gear]){c.gear++;c.shift=.13}else if(c.gear>1&&q<GEARS[c.gear-1]*.82)c.gear--;const g0=GEARS[c.gear-1]*.55,rv=clamp((q-g0)/(GEARS[c.gear]-g0));c.rpm=damp(c.rpm||0,Math.max(rv,i.th&&q<.05?.45:0,hb&&i.th?.8:0),c.shift>0?16:9,DT);
  // steering: full lock when slow, just enough to reach the tyres' limit when fast, and help holding a slide
  {const v=Math.hypot(c.vx,c.vz),sl=v>4&&c.spd>0?Math.atan2(c.lat||0,c.spd):0,lim=Math.min(.74,L*GL/(v*v+1)*(.95+.45*sn)+.085+.07*(1-clamp(v/40)));let w=i.st*lim;if(c.dr>.05)w=lerp(w,clamp(sl*.8+i.st*.12,-.7,.7),Math.min(1,c.dr*1.6));else if(Math.abs(sl)>.09)w+=clamp((sl-Math.sign(sl)*.09)*.95,-.6,.6);if(flat<1)w+=Math.sin(S.time*5.3)*.035*clamp(v/12);if(mine&&c.pull)w+=c.pull*.05*clamp(v/14)*Math.min(1,lim*4);c.steer=damp(c.steer,clamp(w,-.78,.78),i.st?lerp(13,8,clamp(v/35)):12,DT)}
  // slides: the handbrake throws the tail out, and strong rear-driven cars step out on power. Throttle and steering then hold the angle:
  // steer in for more, straighten the wheel or lift off to come back
  {const st=i.st||0,D=c.dd||0,into=st*D,pw=t.acc*boost*i.th*rs/t.grip;
    if(hb&&v0>5){if(!(c.dr>.3))c.dd=Math.abs(st)>.2?Math.sign(st):Math.sign(c.w)||1;c.dr=1;c.po=0}
    else if(mine&&!(c.dr>.05)&&rs>.6&&i.th>.9&&Math.abs(st)>.85&&v0>7&&v0<25&&pw>(sn>.3?.42:S.slick>.2?.6:.8)){c.po=(c.po||0)+DT;if(c.po>.5-.25*sn){c.dd=Math.sign(st);c.dr=.42}}
    else if(c.dr>0){c.po=0;if(v0<4.5)c.dr=0;else if(i.th<.15)c.dr-=DT*1.9*(1-.45*sn);else if(into<-.35)c.dr-=DT*2.6;else if(into<.12)c.dr-=DT*(mine?1.1:2.4);else c.dr=Math.min(Math.max(c.dr,.42),c.dr+DT*.25*(into>.8?1:0));if(c.dr<.06)c.dr=0}
    else{c.dr=0;c.po=0}}
  const n0=4;let dt=DT/n0;let vf=0,vl=0,sy=0,cy=0,slip=0,spin=0;
  for(let k=0;k<n0;k++){sy=Math.sin(c.yaw);cy=Math.cos(c.yaw);vf=c.vx*sy+c.vz*cy;vl=c.vx*cy-c.vz*sy;if(!gr){c.w*=1-.5*dt;c.yaw+=c.w*dt;continue}
    const sp=Math.abs(vf),v=Math.hypot(vf,vl);let ax=0;
    // engine, brakes, rolling and air drag
    if(i.th>0)ax+=vf<-.6?G*1.05:t.acc*(1-S.slick*.35)*boost*dead*i.th*(c.shift>0?.35:1)*.86*Math.max(0,1-Math.pow(Math.max(0,vf)/top,1.45));
    // on snow the driven wheels spin before the engine is done, so gentle throttle is as quick as full throttle
    if(sn>0&&ax>0){const m=G*(rs>.3&&rs<.7?.95:.68);if(ax>m*1.25)spin=1;ax=Math.min(ax,m)}
    const pull=ax;if(i.br>0)ax-=vf>.5?G*BK*i.br:i.br*Math.max(0,1+vf/11)*7;
    if(!i.th&&!i.br)ax-=Math.sign(vf)*Math.min(sp/dt,1+sp*.03);if(hb)ax-=Math.sign(vf)*Math.min(sp/dt,G*(i.th>.2?.2:.5));ax-=clamp(c.slope||0,-.5,.5)*8.5;
    // weight moves to the back under power and to the front under braking
    const tr=clamp((c.axs||0)*.0085,-.13,.13);c.axs=damp(c.axs||0,ax,10,dt);
    const real=vf>0?sstep(2.5,6,v):0,A=Math.max(2,sp);let aw=0,al=0;
    if(real>0){const af=Math.atan2(vl+a*c.w,A)-c.steer,ar=Math.atan2(vl-a*c.w,A),pow=clamp(pull/G,0,1.2);
      const muF=1-(i.br>0?.16*i.br:0)-.2*pow*(1-rs)*(1-clamp(v/40)),muR=(hb?.5:1.1-.16*pow*rs*(1-clamp(v/34)))*(1-.14*c.dr*(hb?0:1))*(i.br>0?.9:1);
      const Ff=-GL*(.5-tr)*muF*tyre(af,13),Fr=-GL*(.5+tr)*muR*tyre(ar,hb?11:15),cs=Math.cos(c.steer),ss=Math.sin(c.steer);
      al=Ff*cs+Fr;ax-=Ff*ss*.6;aw=(a*Ff*cs-a*Fr)/(a*a*.98);
      // stability help: stops spins, gives way when a drift is asked for
      const sl=Math.atan2(vl,A),as=1-c.dr,wm=GL/Math.max(v,4)*1.3+c.dr*1.2;aw+=(sl*7-c.w*(i.st?.25:2.2))*as*(1-.45*sn)-(Math.abs(c.w)>wm?(c.w-Math.sign(c.w)*wm)*9:0);
      if(c.dr>0){const into=clamp((i.st||0)*c.dd,-.4,1),tg=-c.dd*c.dr*(.66+.34*rs)*(1+.75*sn)*(hb?.62:Math.max(0,.2+.38*into+.1*i.th)),pr=(vf*al-vl*ax)/(v*v),k=Math.min(1,c.dr*1.7);
        aw=aw*(1-k)+clamp((pr+(sl-tg)*(hb?3.4:2.7)-c.w)*(hb?7:8.5),-16,16)*k;if(i.th>.2&&!hb)ax+=Math.abs(vl)*(.32+.2*pow)}
      if(Math.abs(sl)>.95)aw+=(sl-Math.sign(sl)*.95)*26-c.w*3;slip=Math.max(slip,Math.abs(ar)-.13,(Math.abs(af)-.17)*.7)}
    // walking pace and reverse: the wheels simply roll where they point
    if(real<1){const r=1-real,wk=vf*Math.tan(c.steer)/L,cap=GL*1.1/Math.max(2,sp);aw=aw*real+(clamp(wk,-cap,cap)-c.w)*18*r;al=al*real-clamp(vl*14,-G*1.3,G*1.3)*r}
    let nf=vf+ax*dt;if(i.br>0&&vf>.5&&nf<0)nf=0;let nl=vl+al*dt;if(!i.th&&!i.br&&Math.abs(nf)<.5){nf*=1-8*dt;nl*=1-8*dt}
    c.vx=sy*nf+cy*nl;c.vz=cy*nf-sy*nl;c.w+=aw*dt;c.yaw+=c.w*dt}
  sy=Math.sin(c.yaw);cy=Math.cos(c.yaw);vf=c.vx*sy+c.vz*cy;vl=c.vx*cy-c.vz*sy;const sp=Math.abs(vf);dt=DT;
  // body motion
  const la=c.w*vf,ax=(vf-(c.pvf??vf))/Math.max(dt,.001);c.pvf=vf;c.brv+=((clamp(la,-14,14)*.0092-c.br)*78-c.brv*9.5)*dt;c.br+=c.brv*dt;c.bpv+=((clamp(-ax,-16,16)*.0056-c.bp)*78-c.bpv*9.5)*dt;c.bp+=c.bpv*dt;
  c.spin+=vf/t.wr*dt;c.spd=vf;c.lat=vl;c.brake=i.br>0&&vf>.5||i.hb;c.slide=slip>.1;c.slipAmt=gr?clamp(slip*2.6*clamp(sp/9)+(hb&&sp>4?.35:0)+(i.br>.8&&sp>9?.25:0)+(mine&&i.th&&sp>.5&&sp<6&&t.acc*boost>11?.4:0)+(spin&&i.th>.5&&sp<14?.3*sn:0)):0;
  const n=Math.ceil(Math.hypot(c.vx,c.vz)*dt/.8)||1;for(let k=0;k<n;k++){c.x+=c.vx*dt/n;c.z+=c.vz*dt/n;walls(c,t)}settle(c,t,dt);if(mine)springs(c,t,dt)}
function springs(c,t,dt){const sy=Math.sin(c.yaw),cy=Math.cos(c.yaw),y=c.y+.35,w=c.wy??=[0,0,0,0],r=c.gr||0,p=c.gp||0,v=Math.abs(c.spd),hx=t.W/2-t.ww/2;c.rn=(c.rn||0)+v*dt;for(let k=0;k<4;k++){const z=(k<2?1:-1)*t.wb/2,x=(k%2?1:-1)*hx;let d;if(c.ground){const g=ground(c.x+sy*z+cy*x,c.z+cy*z-sy*x,y),pl=c.gy+x*Math.sin(r)-z*Math.sin(p);d=clamp(g-pl,-.06,.06)+Math.sin(c.rn*(2.1+k*.37)+k*2)*.005*clamp(v/12)-x*c.br+z*c.bp}else d=-.07;w[k]=damp(w[k],clamp(d,-.09,.09),c.ground?26:7,dt)}}
function walls(c,t){const sy=Math.sin(c.yaw),cy=Math.cos(c.yaw),r=t.W*.52;for(const o of[t.L*.5-r,0,-t.L*.5+r]){const px=c.x+sy*o,pz=c.z+cy*o;collide(px,pz,r,c.y,hit);let nx=hit.nx,nz=hit.nz,ddx=hit.x-px,ddz=hit.z-pz,hh=hit.hit;
    if(!hh)posts(px,pz,r+.5,p=>{if(!p.on||hh)return;const dx=px-p.x,dz=pz-p.z,d=Math.hypot(dx,dz);if(d<r+p.r){const v=Math.hypot(c.vx,c.vz);if(p.ref&&v>5){p.on=false;emit('knock',p.ref,c.vx,c.vz);c.vx*=.9;c.vz*=.9;impact(c,dx/d,dz/d,p.x,p.z,v*.25);return}nx=dx/(d||1);nz=dz/(d||1);const k=r+p.r-d;ddx=nx*k;ddz=nz*k;hh=true}});
    if(!hh)continue;c.x+=ddx;c.z+=ddz;const vn=c.vx*nx+c.vz*nz;if(vn<0){const tx=-nz,tz=nx,vt=c.vx*tx+c.vz*tz,f=1-clamp(-vn*.016,0,.35);c.vx=tx*vt*f-nx*vn*.22;c.vz=tz*vt*f-nz*vn*.22;const lev=(sy*o)*nz-(cy*o)*nx;c.w+=clamp(lev*vn*.055,-2.2,2.2);impact(c,nx,nz,px-nx*r,pz-nz*r,-vn)}}
  const m=9;if(c.x<W.x0+m||c.x>W.x1-m||c.z<W.z0+m||c.z>W.z1-m){c.x=clamp(c.x,W.x0+m,W.x1-m);c.z=clamp(c.z,W.z0+m,W.z1-m);c.vx*=.6;c.vz*=.6;if(c===S.car)emit('edge')}}
export function settle(c,t,dt){const sy=Math.sin(c.yaw),cy=Math.cos(c.yaw),a=t.wb*.5,b=t.W*.42,y=c.y+.35;const gF=ground(c.x+sy*a,c.z+cy*a,y),gB=ground(c.x-sy*a,c.z-cy*a,y),gL=ground(c.x+cy*b,c.z-sy*b,y),gR=ground(c.x-cy*b,c.z+sy*b,y);
  let g=(gF+gB)/2;g=Math.max(g,(gL+gR)/2-.1);const sf=(gF-gB)/t.wb,sl=(gL-gR)/(2*b);c.gp=-Math.atan(clamp(sf,-1.2,1.2));c.gr=Math.atan(clamp(sl,-1.2,1.2));c.slope=sf;c.gy=g;
  c.vy-=17*dt;let ny=c.y+c.vy*dt;const was=c.ground;const vg=sf*(c.vx*sy+c.vz*cy)+sl*(c.vx*cy-c.vz*sy);
  if(ny<=g+(was?.07:0)){if(!was&&c.vy-vg<-6){const p=-(c.vy-vg);c.bpv+=p*.05;c.sus=-Math.min(.16,p*.012);if(c===S.car){S.shake=Math.max(S.shake,clamp(p/22));fx.hit(clamp(p/45));emit('land',c.airT)}if(p>19)c.hp=Math.max(0,c.hp-(p-19)*2.4*toughness(c))}ny=g;if(was){const st=g-c.y-vg*dt;if(Math.abs(st)>.02&&Math.abs(st)<.4)c.sus=clamp((c.sus||0)-st,-.17,.17)}c.vy=clamp(vg,-14,13);c.ground=true;c.airT=0}else{c.ground=false;c.airT=(c.airT||0)+dt}
  c.y=ny;c.sus=damp(c.sus||0,0,9,dt);const k=c.ground?14:1.2;c.pt=damp(c.pt||0,c.ground?c.gp:c.gp*.3+clamp(-c.vy*.018,-.3,.3),k,dt);c.rt=damp(c.rt||0,c.ground?c.gr:0,k,dt);c.pitch=c.pt+c.bp;c.roll=c.rt+c.br}
function pairs(list){const n=list.length;for(let i=0;i<n;i++){const a=list[i];for(let j=i+1;j<n;j++){const b=list[j];if(a.still&&b.still)continue;const dx=b.x-a.x,dz=b.z-a.z;if(dx*dx+dz*dz>42||Math.abs(a.y-b.y)>1.7)continue;const A=TYPES[a.type],B=TYPES[b.type];
      for(const oa of[A.L*.27,-A.L*.27])for(const ob of[B.L*.27,-B.L*.27]){const ax=a.x+Math.sin(a.yaw)*oa,az=a.z+Math.cos(a.yaw)*oa,bx=b.x+Math.sin(b.yaw)*ob,bz=b.z+Math.cos(b.yaw)*ob;let nx=bx-ax,nz=bz-az;const d=Math.hypot(nx,nz)||.01,r=(A.W+B.W)*.52+.12;if(d>=r)continue;nx/=d;nz/=d;const ma=1/A.mass,mb=1/B.mass,ms=ma+mb,pen=r-d;a.x-=nx*pen*ma/ms;a.z-=nz*pen*ma/ms;b.x+=nx*pen*mb/ms;b.z+=nz*pen*mb/ms;
        const rv=(b.vx-a.vx)*nx+(b.vz-a.vz)*nz;if(rv<0){const J=-1.3*rv/ms;a.vx-=nx*J*ma;a.vz-=nz*J*ma;b.vx+=nx*J*mb;b.vz+=nz*J*mb;a.w+=clamp((Math.sin(a.yaw)*oa*nz-Math.cos(a.yaw)*oa*nx)*J*ma*.28,-2.5,2.5);b.w-=clamp((Math.sin(b.yaw)*ob*nz-Math.cos(b.yaw)*ob*nx)*J*mb*.28,-2.5,2.5);
          const dv=-rv;if(dv>1.2)for(const c of[a,b]){if(c.ai==='lane'||c.still){c.wreck=2.4+dv*.12;c.still=false;if(c.ai==='parked')c.ai='free'}}
          impact(a,-nx,-nz,ax+nx*A.W/2,az+nz*A.W/2,dv*.7);impact(b,nx,nz,bx-nx*B.W/2,bz-nz*B.W/2,dv*.7);if((a===S.car||b===S.car)&&dv>3)emit('ram',a===S.car?b:a,dv)}}}}}
// ---- traffic on lanes
const P={},Pn={};
const lane=(e,dir,ln)=>e.o?(ln?1:-1)*(e.w>7?e.w*.22:0):Math.max(1.5,e.w*.25);
function lanePt(c,s,o){let e=c.e,dir=c.dir;if(s>e.len&&c.next){s-=e.len;e=c.next.e;dir=c.next.dir;s=Math.min(s,e.len)}edgeAt(e,dir>0?s:e.len-s,o);const k=lane(e,dir,c.ln);const dx=o.dx*dir,dz=o.dz*dir;o.x+=-dz*k;o.z+=dx*k;o.dx=dx;o.dz=dz;o.e=e;return o}
function chooseNext(c){const n=c.dir>0?c.e.b:c.e.a,N=W.nodes[n],op=[];edgeAt(c.e,c.dir>0?c.e.len:0,P);const dx=P.dx*c.dir,dz=P.dz*c.dir;for(const e of N.e){if(e===c.e||e.c>4||e.f&2&&e.len>60)continue;const dir=e.a===n?1:-1;if(e.o&&dir<0)continue;edgeAt(e,dir>0?0:e.len,Pn);const dt=dx*Pn.dx*dir+dz*Pn.dz*dir;if(dt<-.75)continue;op.push([{e,dir},(1.3+dt)*[3,3,2.4,1.6,.7][e.c]])}
  if(!op.length)return c.next=null;let s=0;for(const o of op)s+=o[1];let r=Math.random()*s;for(const o of op)if((r-=o[1])<=0)return c.next=o[0];return c.next=op[0][0]}
function stepLane(c,dt,all){const t=TYPES[c.type];c.t0=(c.t0||0)-dt;if(c.t0<0){c.t0=.12;let lim=[17,14.5,12.5,11,8][c.e.c]*c.mood*(1-S.slick*.6)*(1-S.snow*.25);const left=c.e.len-c.s;if(left<22&&W.nodes[c.dir>0?c.e.b:c.e.a].j)lim=Math.min(lim,5.5+left*.28);if(!c.next&&left<16)lim=Math.min(lim,left*.5);{const n=W.nodes[c.dir>0?c.e.b:c.e.a],d=left-(n.w||8)/2-3.5;if(n.sig&&d>-1.5&&d<30){const q=light(n,c.e);if(q===2||q===1&&d>c.v){lim=Math.min(lim,Math.max(0,d*.75));c.stuck=0}}}
    const sy=Math.sin(c.yaw),cy=Math.cos(c.yaw),look=7+c.v*1.25;const chk=(x,z,r,vx,vz,wd=r+1.05)=>{const dx=x-c.x,dz=z-c.z,f=dx*sy+dz*cy,l=Math.abs(dx*cy-dz*sy);if(f>0&&f<look+r&&l<wd){const vf=Math.max(0,vx*sy+vz*cy);lim=Math.min(lim,Math.max(0,vf+(f-r-3.4)*.75))}};
    for(const o of all)if(o!==c&&Math.abs(o.x-c.x)<34&&Math.abs(o.z-c.z)<34)chk(o.x,o.z,TYPES[o.type].L*.5,o.vx,o.vz,o.still&&Math.abs(Math.sin(o.yaw-c.yaw))<.35?1.8:undefined);if(!S.car)chk(S.player.x,S.player.z,.8,0,0);for(const p of S.peds)if(Math.abs(p.x-c.x)<16&&Math.abs(p.z-c.z)<16)chk(p.x,p.z,.45,0,0);c.lim=lim}
  c.brake=c.lim<c.v-1.2;c.v+=clamp(c.lim-c.v,-9*dt,3.4*dt);if(c.v<.6)c.stuck=(c.stuck||0)+dt;else c.stuck=0;if(c.stuck>3&&Math.random()<dt*.12&&Math.hypot(c.x-S.player.x,c.z-S.player.z)<40)fx.horn();
  const L=4.5+c.v*.42;lanePt(c,c.s+L,P);const d=Math.hypot(P.x-c.x,P.z-c.z),want=Math.atan2(P.x-c.x,P.z-c.z),df=wrap(want-c.yaw);const turn=clamp(df*3.4,-1.5,1.5)*clamp(c.v/4);c.w=0;c.yaw+=turn*dt;c.steer=damp(c.steer,clamp(df*1.1,-.55,.55),6,dt);c.s+=c.v*dt*clamp(2-d/L,.15,1.25);
  c.vx=Math.sin(c.yaw)*c.v;c.vz=Math.cos(c.yaw)*c.v;c.x+=c.vx*dt;c.z+=c.vz*dt;c.spin+=c.v/t.wr*dt;c.spd=c.v;settle(c,t,dt);
  if(c.s>=c.e.len){if(!c.next)chooseNext(c);if(!c.next){c.gone=true;return}c.s-=c.e.len;c.e=c.next.e;c.dir=c.next.dir;chooseNext(c)}}
function spawnTraffic(front){const p=S.player,a=Math.random()*TAU,r=front?30+Math.random()*150:125+Math.random()*110,N=nearestRoad(p.x+Math.cos(a)*r,p.z+Math.sin(a)*r,3,50);if(!N||N.e.len<14||N.e.f&2)return;const d=Math.hypot(N.x-p.x,N.z-p.z);if(d<(front?26:100))return;
  const type=pick(['sevan','sevan','sevan','kond','hrazdan','hrazdan','garni','nairi','nairi','aragats','lori','arpa','masis','masis','syunik','dilijan','kayts']),c=newCar(type,N.x,N.z,0,{ai:'lane',e:N.e,dir:N.e.o?1:Math.random()<.5?1:-1,ln:Math.random()<.5?0:1,mood:.8+Math.random()*.4,v:8,lim:8});if(type==='hrazdan'&&Math.random()<.65){c.taxi=true;c.color='#f0b429'}
  c.s=c.dir>0?N.s:N.e.len-N.s;chooseNext(c);lanePt(c,c.s,P);c.x=P.x;c.z=P.z;c.yaw=Math.atan2(P.dx,P.dz);c.y=ground(c.x,c.z,N.e.f&1?N.e.y(N.s)+1:terrain(c.x,c.z)+1);for(const o of S.cars)if(Math.hypot(o.x-c.x,o.z-c.z)<11)return;S.cars.push(c)}
// ---- drivers that chase or race with the same physics as the player
export function drive(c,tx,tz,top,dt){const dx=tx-c.x,dz=tz-c.z,df=wrap(Math.atan2(dx,dz)-c.yaw),sp=c.spd,i={th:0,br:0,st:clamp(df*2.1,-1,1),hb:0};
  if(c.rev>0){c.rev-=dt;i.br=1;i.st=-i.st}else{const want=top*(1-S.slick*.45)*(1-S.snow*.16)*(1-clamp(Math.abs(df)*(.95+.35*S.snow),0,.72+.08*S.snow));if(sp<want)i.th=1;else if(sp>want+3)i.br=.75;if(Math.abs(df)>1.2&&sp>13)i.hb=1;if(Math.abs(sp)<1.2&&top>3){c.st=(c.st||0)+dt;if(c.st>1.1){c.st=0;const same=Math.hypot(c.x-(c.jx??1e9),c.z-(c.jz??1e9))<9;c.jam=same?(c.jam||0)+1:1;c.jx=c.x;c.jz=c.z;c.rev=Math.min(2.6,.8+c.jam*.5);if(c.jam>3&&Math.hypot(c.x-S.player.x,c.z-S.player.z)>45){const N=nearestRoad(tx,tz,3,60)&&nearestRoad(c.x+dx*.3,c.z+dz*.3,3,60);if(N&&!S.cars.some(o=>o!==c&&Math.hypot(o.x-N.x,o.z-N.z)<8)){Object.assign(c,{x:N.x,z:N.z,y:ground(N.x,N.z,terrain(N.x,N.z)+1),vx:0,vz:0,w:0,rev:0,jam:0,yaw:Math.atan2(tx-N.x,tz-N.z)})}}}}else c.st=0}stepCar(c,i,dt)}
// a racing rider: looks ahead along the path and brakes only as late as each bend needs
export function dash(c,dt,top){const r=c.path;let bd=1e9,b=c.pi;for(let i=Math.max(0,c.pi-1);i<Math.min(r.length-1,c.pi+4);i++){const[ax,az]=r[i],dx=r[i+1][0]-ax,dz=r[i+1][1]-az,t=clamp(((c.x-ax)*dx+(c.z-az)*dz)/(dx*dx+dz*dz||1)),d=Math.hypot(ax+dx*t-c.x,az+dz*t-c.z);if(d<bd-.01){bd=d;b=i+t}}
  c.pi=Math.max(c.pi,Math.floor(b));const i0=Math.min(Math.floor(b),r.length-1),far=6+Math.abs(c.spd)*.42;let D=0,P=null,tp=top;for(let i=i0;i<r.length-1&&D<110;i++){const a=i===i0?[c.x,c.z]:r[i],e=r[i+1],L=Math.hypot(e[0]-a[0],e[1]-a[1]);if(!P&&D+L>=far){const u=(far-D)/L;P=[a[0]+(e[0]-a[0])*u,a[1]+(e[1]-a[1])*u]}D+=L;
    if(i<r.length-2){const n=Math.abs(wrap(Math.atan2(r[i+2][0]-e[0],r[i+2][1]-e[1])-Math.atan2(e[0]-r[i][0],e[1]-r[i][1])));if(n>.13){const v=Math.max(7.5-1.5*S.snow,26*(1-n*.6)*(1-.24*S.snow));tp=Math.min(tp,Math.sqrt(v*v+11*(1-.5*S.snow)*Math.max(0,D-6)))}}}
  P??=r.at(-1);drive(c,P[0],P[1],tp,dt);
  // stuck: back on the road
  c.jam=(c.jam||0)+dt;if(c.jam>3){if(Math.hypot(c.x-(c.jx??1e9),c.z-c.jz)<5){const q=r[c.pi],n=r[Math.min(c.pi+1,r.length-1)];c.x=q[0];c.z=q[1];c.yaw=Math.atan2(n[0]-q[0],n[1]-q[1]);c.vx=c.vz=c.w=0}c.jx=c.x;c.jz=c.z;c.jam=0}
  return c.pi>=r.length-2&&Math.hypot(r.at(-1)[0]-c.x,r.at(-1)[1]-c.z)<12}
export function follow(c,dt,top){const r=c.path;if(!r||!r.length)return true;while(c.pi<r.length-1&&Math.hypot(r[c.pi][0]-c.x,r[c.pi][1]-c.z)<7+Math.abs(c.spd)*.32)c.pi++;const q=r[c.pi],d=Math.hypot(q[0]-c.x,q[1]-c.z);let tp=top;const n=r[Math.min(r.length-1,c.pi+1)],m=r[Math.min(r.length-1,c.pi+3)];if(n!==m){const a=Math.abs(wrap(Math.atan2(m[0]-n[0],m[1]-n[1])-Math.atan2(q[0]-c.x,q[1]-c.z)));tp*=1-clamp(a*.55,0,.66)}drive(c,q[0],q[1],tp,dt);return c.pi>=r.length-1&&d<10}
function patrol(c,dt){const p=S.player,d=Math.hypot(p.x-c.x,p.z-c.z);c.siren=S.heat>0;if(S.heat<=0){c.out=false;c.leave=(c.leave||0)+dt;c.lt=(c.lt||0)-dt;if(c.lt<0){c.lt=99;const a=Math.random()*TAU;c.path=route(c.x,c.z,c.x+Math.cos(a)*600,c.z+Math.sin(a)*600,true);c.pi=0}follow(c,dt,13);return}c.leave=0;c.lt=-1;
  if(c.out){stepCar(c,{th:0,br:1,st:0,hb:1},dt);if(Math.abs(c.spd)<.4)c.vx=c.vz=0;if(d>48){S.peds=S.peds.filter(q=>q.car!==c||q.down>0);c.out=false}return}
  if(d<24&&Math.abs(c.spd)<7&&(!S.car||Math.abs(S.car.spd)<3)&&officers().length<6&&blocked(c.x,c.z,p.x,p.z,c.y+1)>=1){getOut(c);return}
  c.rt0=(c.rt0||0)-dt;const see=d<55&&blocked(c.x,c.z,p.x,p.z,c.y+1)>=1;if(c.rt0<0&&!see){c.rt0=1.6+Math.random();c.path=route(c.x,c.z,p.x,p.z,true);c.pi=0}
  const T=TYPES[c.type].top;if(see){const v=S.car,k=clamp(d/40,0,.9),slow=!v||Math.abs(v.spd)<3;drive(c,p.x+(v?v.vx*k:0),p.z+(v?v.vz*k:0),slow?clamp(d*.75-3.4,0,30):T*(.8+S.heat*.05),dt)}else follow(c,dt,T*.8)}
function spawnPolice(){const p=S.player,v=S.car,a=v&&v.spd>8?v.yaw+(Math.random()-.5)*2.4:Math.random()*TAU,r=105+Math.random()*70,N=nearestRoad(p.x+Math.sin(a)*r,p.z+Math.cos(a)*r,3,60);if(!N||Math.hypot(N.x-p.x,N.z-p.z)<75)return;S.cars.push(newCar(S.heat>=4?'aragats':'garni',N.x,N.z,Math.atan2(p.x-N.x,p.z-N.z),{ai:'police',police:true,color:'#f4f5f7',boost:1.04+S.heat*.03,siren:true}))}
// loud noises: some people run, some duck, drivers hurry away
export function panic(x,z,r){for(const q of S.peds){if(q.cop||q.down>0||q.keep)continue;const dx=q.x-x,dz=q.z-z,d=Math.hypot(dx,dz)||1;if(d>r)continue;q.sit=false;if(d<14&&!(q.flee>0)&&!(q.cower>0)&&Math.random()<.3)q.cower=4+Math.random()*3;else if(!(q.cower>0)&&!(q.flee>1)){q.flee=4+Math.random()*4;q.fx=dx/d+(Math.random()-.5)*.8;q.fz=dz/d+(Math.random()-.5)*.8;if(Math.random()<.15)fx.yell(q.female)}}for(const c of S.cars)if(c.ai==='lane'&&Math.hypot(c.x-x,c.z-z)<r)c.mood=1.7}
const officers=()=>S.peds.filter(q=>q.cop&&!(q.down>0));
function getOut(c){const n=S.heat>=3?2:1;for(let i=0;i<n;i++){const s=i?-1:1,q=person({female:false,cop:true,car:c,opt:O.police,held:O.pistol,shirt:'#8fa6bd',pants:'#141a26',hp:80,seed:.07,x:c.x+Math.cos(c.yaw)*1.7*s,z:c.z-Math.sin(c.yaw)*1.7*s,yaw:c.yaw});q.y=terrain(q.x,q.z);S.peds.push(q)}c.out=true;fx.door()}
function stepCop(q,dt){const p=S.player,dx=p.x-q.x,dz=p.z-q.z,d=Math.hypot(dx,dz)||1;q.rec=Math.max(0,(q.rec||0)-dt*7);if(S.heat<=0){q.cop=false;q.held=0;q.mode=0;return}q.stun=Math.max(0,(q.stun||0)-dt);
  q.lt=(q.lt||0)-dt;if(q.lt<0){q.lt=.3;q.see=blocked(q.x,q.z,p.x,p.z,q.y+1.4)>=1}const armed=S.heat>=3||S.heat>=2&&S.time-S.shotT<6,stop=armed?(q.see?13:4):1.4;let v=0;
  if(q.stun<=0&&d>stop){v=d>6?4.9:3;let mx=dx/d,mz=dz/d;if(q.side0>0){q.side0-=dt;[mx,mz]=[mz*q.sg,-mx*q.sg]}const ox=q.x,oz=q.z;q.x+=mx*v*dt;q.z+=mz*v*dt;collide(q.x,q.z,.36,q.y+.4,hit);q.x=hit.x;q.z=hit.z;for(const c of S.cars){const T=TYPES[c.type],X=q.x-c.x,Z=q.z-c.z;if(X*X+Z*Z>12)continue;const s=Math.sin(c.yaw),k=Math.cos(c.yaw),f=X*s+Z*k,l=X*k-Z*s;if(Math.abs(f)<T.L/2+.3&&Math.abs(l)<T.W/2+.3){const e=(Math.sign(l)||1)*(T.W/2+.3)-l;q.x+=k*e;q.z-=s*e}}if(Math.hypot(q.x-ox,q.z-oz)<v*dt*.4&&!(q.side0>0)){q.side0=1.1;q.sg=Math.random()<.5?1:-1}}
  const face=armed&&q.see?Math.atan2(dx,dz):Math.atan2(dx,dz);q.yaw+=wrap(face-q.yaw)*Math.min(1,dt*9);q.y=ground(q.x,q.z,q.y+.5);q.amp=damp(q.amp,v>4?1.2:v>0?.7:0,8,dt);q.phase+=dt*(v>4?11:v*2.6);q.mode=armed&&q.see&&d<45?5:0;q.pitch=clamp((p.y-q.y)/d,-.5,.5);
  if(armed&&q.see&&d<42&&q.stun<=0){q.st=(q.st??.9)-dt;if(q.st<0){q.st=.75+Math.random()*.7;emit('copshot',q)}}}
export function addHeat(n,why){if(S.immune>0)return;const o=Math.ceil(S.heat);S.heat=clamp(S.heat+n,0,5);S.hidden=0;if(Math.ceil(S.heat)>o)emit('heat',Math.ceil(S.heat),why)}
// ---- pedestrians
function spawnSit(front){const p=S.player,B=S.benches.filter(b=>{const d=Math.hypot(b.x-p.x,b.z-p.z);return b.on!==false&&d<100&&d>(front?6:48)&&!S.peds.some(q=>Math.hypot(q.x-b.x,q.z-b.z)<1)});if(!B.length)return false;const b=pick(B),n=Math.random()<.45?2:1;for(let i=0;i<n;i++){const o=n>1?(i?.42:-.42):(Math.random()-.5)*.6,s=Math.sin(b.a),k=Math.cos(b.a),q=person({sit:true,idle:true,x:b.x+k*o+s*.06,z:b.z-s*o+k*.06,yaw:b.a,mode:1});q.opt&=~(O.pack|O.skirt|O.bag);q.hx=q.x+s*1.4;q.hz=q.z+k*1.4;q.y=terrain(b.x,b.z)+.06;S.peds.push(q)}return true}
function spawnPed(front){if(Math.random()<(S.benches.length>150?.36:.2)&&spawnSit(front))return;const p=S.player,a=Math.random()*TAU,r=front?8+Math.random()*70:55+Math.random()*45,N=nearestRoad(p.x+Math.cos(a)*r,p.z+Math.sin(a)*r,4,40);if(!N||N.e.f)return;const q=person({e:N.e,s:N.s,dir:Math.random()<.5?1:-1,side:Math.random()<.5?1:-1,v:1.1+Math.random()*.6,off:N.e.w/2+(N.e.c<4?1.4:.9)+Math.random()*(N.e.c<4?1.3:.6)});pedPos(q,1);if(Math.hypot(q.x-p.x,q.z-p.z)<(front?5:45))return;q.y=terrain(q.x,q.z);const r2=Math.random();
  if(r2<.13){const a=Math.random()*TAU;for(const s of[-1,1]){const t=s<0?q:person();Object.assign(t,{idle:true,talk:true,e:null,mode:8,x:q.x0??=q.x,z:q.z0??=q.z});t.x=q.x0+Math.cos(a)*.48*s;t.z=q.z0+Math.sin(a)*.48*s;t.hx=t.x;t.hz=t.z;t.yaw=Math.atan2(-Math.cos(a)*s,-Math.sin(a)*s);t.y=terrain(t.x,t.z);S.peds.push(t)}return}
  if(r2<.33){const m=person({e:q.e,s:q.s+.25,dir:q.dir,side:q.side,v:q.v,off:q.off+.72});pedPos(m,1);m.y=q.y;S.peds.push(m)}else if(r2<.42){q.v=3.1;q.jog=true;q.opt=q.opt&~(O.skirt|O.bag|O.pack|O.jacket)|O.tee}else if(r2<.56){q.phone=true;q.opt&=~O.bag}if(q.old)q.v*=.72;S.peds.push(q)}
function pedPos(q,k){edgeAt(q.e,q.s,P);const x=P.x-P.dz*q.side*q.off,z=P.z+P.dx*q.side*q.off;q.x=lerp(q.x,x,k);q.z=lerp(q.z,z,k);const w=Math.atan2(P.dx*q.dir,P.dz*q.dir);q.yaw+=wrap(w-q.yaw)*Math.min(1,k*3)}
export function crowd(x,z,n,r,mode=0){for(let i=0;i<n;i++){const a=Math.random()*TAU,d=r*Math.sqrt(Math.random()),q=person({x:x+Math.cos(a)*d,z:z+Math.sin(a)*d,yaw:Math.random()*TAU,idle:true,mode:Math.random()<.18?3:mode,hx:x,hz:z});q.y=terrain(q.x,q.z);S.peds.push(q)}}
function stepPed(q,dt){if(q.net)return;const p=S.player;if(q.gone||q.hide)return q.hide&&S.fighter(q,dt);
  if(q.rag){q.down-=dt;q.mode=0;q.amp=0;q.tumble=0;stepRag(q,dt);if(q.down<=0){if(q.ko){drop(q);q.gone=true;return}q.down=0;q.y=ground(q.x,q.z,q.y+1);drop(q);q.rise=1.15}return}
  if(q.rise>0){q.rise-=dt;q.mode=0;if(q.rise<=0){q.tumble=0;q.lean=0;q.flee=5;q.fx=q.x-p.x;q.fz=q.z-p.z}return}
  if(q.down>0){q.down-=dt;q.vy-=15*dt;q.x+=q.vx*dt;q.z+=q.vz*dt;q.y+=q.vy*dt;const g=terrain(q.x,q.z);if(q.y<=g){q.y=g;q.vy*=-.25;q.vx*=1-4*dt;q.vz*=1-4*dt}else q.lean=(q.lean||0)+dt*5;q.tumble=lerp(q.tumble,-1.5,Math.min(1,dt*9));q.mode=0;q.amp=0;if(q.down<=0){if(q.ko){q.gone=true;return}q.tumble=0;q.lean=0;q.flee=5;q.fx=q.x-p.x;q.fz=q.z-p.z}return}
  for(const c of S.cars){const dx=q.x-c.x,dz=q.z-c.z,d2=dx*dx+dz*dz;if(d2>200)continue;const v=Math.hypot(c.vx,c.vz);if(v<2.2)continue;const T=TYPES[c.type],sy=Math.sin(c.yaw),cy=Math.cos(c.yaw),f=dx*sy+dz*cy,l=dx*cy-dz*sy;
    if(Math.abs(f)<T.L*.5+.25&&Math.abs(l)<T.W*.5+.22&&Math.abs(c.y-q.y)<1.5){if(v>4.5){q.down=2.8+Math.min(2,v*.08);q.tumble=-.3;q.low=1;q.sit=q.talk=false;q.vx=c.vx*.75+dx;q.vz=c.vz*.75+dz;q.vy=.9+v*.075;fx.hit(.25);if(c===S.car){fx.yell(q.female);emit('knockdown',q)}return}}
    else if((v>7||c===S.car&&v>4.5)&&c.ai!=='lane'){const u=(dx*c.vx+dz*c.vz)/v;if(u>0&&u<4+v*.75&&Math.abs(dx*c.vz-dz*c.vx)/v<2.6&&!(q.flee>0)){q.flee=1.6+Math.random();const s=Math.sign(l)||1;q.fx=cy*s;q.fz=-sy*s;if(Math.random()<.4)fx.yell(q.female)}}}
  if(q.cop)return stepCop(q,dt);if(q.team)return S.fighter(q,dt);if(q.cower>0){q.cower-=dt;q.mode=10;q.amp=0;if(q.cower<=0){q.mode=0;q.flee=4;q.fx=q.x-p.x;q.fz=q.z-p.z}return}
  if(q.flee>0){q.flee-=dt;q.sit=q.talk=false;const L=Math.hypot(q.fx,q.fz)||1,s=4.6;q.x+=q.fx/L*s*dt;q.z+=q.fz/L*s*dt;collide(q.x,q.z,.35,q.y+.5,hit);q.x=hit.x;q.z=hit.z;q.yaw+=wrap(Math.atan2(q.fx,q.fz)-q.yaw)*Math.min(1,dt*12);q.amp=1.25;q.mode=4;q.phase+=dt*11.5;q.y=terrain(q.x,q.z);if(q.flee<=0)q.mode=0;return}
  if(q.sit){q.mode=1;q.amp=0;return}if(q.talk){q.mode=8;q.amp=0;return}
  if(q.idle){q.amp=damp(q.amp,0,5,dt);if(q.go){const dx=q.go[0]-q.x,dz=q.go[1]-q.z,d=Math.hypot(dx,dz);if(d<.6)q.go=null;else{q.x+=dx/d*1.2*dt;q.z+=dz/d*1.2*dt;q.yaw+=wrap(Math.atan2(dx,dz)-q.yaw)*dt*6;q.amp=.62;q.phase+=dt*5.4}}else if(Math.random()<dt*.04&&q.mode!==2)q.go=[q.hx+(Math.random()-.5)*24,q.hz+(Math.random()-.5)*24];q.y=ground(q.x,q.z,q.y+1);return}
  if(!q.e){const N=nearestRoad(q.x,q.z,4,60);if(!N)return;Object.assign(q,{e:N.e,s:N.s,dir:1,side:1,v:1.3,off:N.e.w/2+1.4})}
  q.s+=q.dir*q.v*dt;if(q.s<0||q.s>q.e.len){const n=q.s<0?q.e.a:q.e.b,op=W.nodes[n].e.filter(e=>e.c<5&&!e.f);const e=op.length?pick(op):q.e;q.dir=e.a===n?1:-1;q.s=q.dir>0?0:e.len;q.e=e;q.off=e.w/2+(e.c<4?1.4:.9)+Math.random()}
  const ox=q.x,oz=q.z;pedPos(q,Math.min(1,dt*1.6));const v=Math.hypot(q.x-ox,q.z-oz)/Math.max(dt,.001);if(v>3.4){const k=3.4/v;q.x=ox+(q.x-ox)*k;q.z=oz+(q.z-oz)*k}q.amp=damp(q.amp,v>2.4?1:.64,5,dt);q.mode=q.phone&&v>.1?3:0;q.phase+=dt*(3.2+Math.min(v,3.4)*1.75);q.y=terrain(q.x,q.z)}
// ---- parked cars, streamed around the player
const pg=new Map(),PC=120;let act=new Set();
export function initParked(E=W.edges.filter(e=>e.tk==='c')){const r=rng(77),o={},out=[];for(const e of E){const pk=e.pk||0;if(e.c<3&&!(pk&3)||e.c>4||e.f||e.len<26||pk===4)continue;const wide=e.c<3?.55:-.75;const m0=W.nodes[e.a].w/2+10,m1=W.nodes[e.b].w/2+10;for(let s=m0;s<e.len-m1;s+=6)for(const sd of[1,-1]){if(e.c===4&&(e.w<6||e.w<7.6&&sd<0))continue;if(r()>(pk?(pk&(sd>0?2:1)?.72:0):.3))continue;edgeAt(e,s,o);const k=sd*(e.w/2+wide),t=pick(['sevan','sevan','hrazdan','nairi','kond','garni','nairi','aragats','lori','arpa','masis','masis','syunik','kayts'],()=>r()*(r()<.12?1:.9)),x=o.x-o.dz*k,z=o.z+o.dx*k,c={ai:'parked',type:t,x,z,yaw:Math.atan2(o.dx*sd,o.dz*sd),color:pick(TYPES[t].colors,r)};const q=Math.floor(x/PC)*9999+Math.floor(z/PC);let a=pg.get(q);if(!a)pg.set(q,a=[]);a.push(c);out.push([a,c])}}return out}
export const addParked=(l,seed)=>{const r=rng(seed),out=[];for(const[x,z,yaw]of l){const type=pick(['sevan','sevan','hrazdan','nairi','kond','garni','nairi','lori','masis','masis','syunik','kayts'],r),c={ai:'parked',type,x,z,yaw,color:pick(TYPES[type].colors,r)},q=Math.floor(x/PC)*9999+Math.floor(z/PC);let a=pg.get(q);if(!a)pg.set(q,a=[]);a.push(c);out.push([a,c])}return out};
export const dropParked=l=>{for(const[a,c]of l){const n=a.indexOf(c);if(n>=0)a.splice(n,1)}};
function streamParked(){const p=S.player,R=S.parkR||170;for(let i=Math.floor((p.x-R)/PC);i<=Math.floor((p.x+R)/PC);i++)for(let j=Math.floor((p.z-R)/PC);j<=Math.floor((p.z+R)/PC);j++){const a=pg.get(i*9999+j);if(a)for(const q of a)if(!q.used&&!act.has(q)&&Math.hypot(q.x-p.x,q.z-p.z)<R){if(S.cars.some(o=>Math.hypot(o.x-q.x,o.z-q.z)<5))continue;act.add(q);const c=newCar(q.type,q.x,q.z,q.yaw,{ai:'parked',still:true,lights:false,color:q.color,src:q});settle(c,TYPES[c.type],.016);c.y=c.gy;S.cars.push(c)}}}
// ---- main step
let tS=0,pS=0,kS=0,stepS=0;
export function populate(){for(let i=0;i<90;i++)if(S.cars.filter(c=>c.ai==='lane').length<S.maxTraffic)spawnTraffic(true);for(let i=0;i<120;i++)if(S.peds.length<S.maxPeds)spawnPed(true);streamParked()}
// The screen rarely refreshes in time with the 60 Hz physics: draw everything where it is right now, then put it back.
export function smooth(t,draw){const p=S.player,v=S.car,o=[p.x,p.y,p.z,p.yaw],L=S.cars.map(c=>[c,c.x,c.y,c.z,c.yaw,c.spin]);for(const c of S.cars){if(c.still)continue;c.x+=c.vx*t;c.z+=c.vz*t;if(c.ground)c.y+=clamp(c.vy,-14,14)*t;else c.y+=c.vy*t;c.yaw+=c.w*t;c.spin+=(c.spd||0)/TYPES[c.type].wr*t}
  if(v){p.x=v.x;p.y=v.y;p.z=v.z;p.yaw=v.yaw}else if(p.ma!=null){p.x+=Math.sin(p.ma)*(p.v||0)*t;p.z+=Math.cos(p.ma)*(p.v||0)*t}
  try{draw()}finally{[p.x,p.y,p.z,p.yaw]=o;for(const[c,x,y,z,a,s]of L){c.x=x;c.y=y;c.z=z;c.yaw=a;c.spin=s}}}
export function step(dt){S.time+=dt;S.immune-=dt;const p=S.player,I=S.input,v=S.car;
  if(v){const nitro=I.run&&S.nitro>0&&I.th>0&&v.fuel!==0;const rg=v.rg;v.boost=(1+.08*(rg?rg.e:0))*(nitro?1.55:1);S.nitro=clamp((S.nitro??1)+(nitro?-dt*.33/(1+.3*(rg?rg.n:0)):dt*.045*(1+.35*(rg?rg.n:0))));S.boosting=nitro;S.burn&&S.burn(v,dt);v.chauffeur?v.chauffeur(dt):stepCar(v,I,dt);p.x=v.x;p.z=v.z;p.y=v.y;p.yaw=v.yaw;
    if(!v.ground&&v.airT>.25)S.air=v.airT;const sl=Math.abs(v.lat)>4&&v.ground&&Math.abs(v.spd)>7;if(sl){S.drift+=Math.abs(v.lat)*dt*9;S.driftT=.7}else if(S.driftT>0){S.driftT-=dt;if(S.driftT<=0){emit('drift',S.drift);S.drift=0}}}
  else if(p.rag){p.v=0;p.amp=0;p.tumble=0;p.mode=0;I.jump=0;p.down-=dt;stepRag(p,dt);if(p.down<=0||S.hp>0&&p.rag&&p.rag.sleep){p.down=0;p.y=ground(p.x,p.z,p.y+1);p.vx=p.vz=p.vy=0;p.ong=true;drop(p);p.rise=.95}}
  else if(p.rise>0){p.rise-=dt;p.v=0;I.jump=0}
  else if(p.ctrl!==false&&!p.board){const m=Math.hypot(I.mx,I.mz),run=I.run,sp=m>.1?(run?6.6:2.5)*Math.min(1,m):0;const am=S.aiming!=null;if(sp){const a=Math.atan2(I.mx,I.mz);if(am)p.ma=a;else{p.yaw+=wrap(a-p.yaw)*Math.min(1,dt*(12-Math.min(5.5,(p.v||0)*.85)));p.ma=p.yaw}}if(am)p.yaw+=wrap(S.aiming-p.yaw)*Math.min(1,dt*18);p.ma??=p.yaw;p.v=damp(p.v||0,sp*(am?.72:1),sp>(p.v||0)?5.5:7.5,dt);p.x+=Math.sin(p.ma)*p.v*dt;p.z+=Math.cos(p.ma)*p.v*dt;collide(p.x,p.z,.36,p.y+.3,hit);p.x=hit.x;p.z=hit.z;if(!S.indoor)posts(p.x,p.z,.7,q=>{if(!q.on)return;const dx=p.x-q.x,dz=p.z-q.z,d=Math.hypot(dx,dz)||1,r=q.r+.34;if(d<r){p.x=q.x+dx/d*r;p.z=q.z+dz/d*r}});
    for(const c of S.cars){const T=TYPES[c.type],dx=p.x-c.x,dz=p.z-c.z;if(dx*dx+dz*dz>16||Math.abs(p.y-c.y)>1.3)continue;const sy=Math.sin(c.yaw),cy=Math.cos(c.yaw),f=dx*sy+dz*cy,l=dx*cy-dz*sy,hx=T.W/2+.3,hz=T.L/2+.3;if(Math.abs(f)<hz&&Math.abs(l)<hx){const cv=Math.hypot(c.vx,c.vz);if(cv>6&&!p.down){p.down=2.6;p.low=1;p.vx=c.vx*.8;p.vz=c.vz*.8;p.vy=1+cv*.07;emit('playerhit',cv)}if(hx-Math.abs(l)<hz-Math.abs(f)){const k=(Math.sign(l)||1)*hx-l;p.x+=cy*k;p.z-=sy*k}else{const k=(Math.sign(f)||1)*hz-f;p.x+=sy*k;p.z+=cy*k}}}
    p.x=clamp(p.x,W.x0+6,W.x1-6);p.z=clamp(p.z,W.z0+6,W.z1-6);p.vy=(p.vy||0)-16*dt;p.y+=p.vy*dt;const g=ground(p.x,p.z,p.y+.3);if(p.y<=g+.02||p.ong&&p.y<g+.35&&p.vy<=0){p.y=g;p.vy=0;p.ong=true}else p.ong=false;if(I.jump&&p.ong&&!p.down){p.vy=5.6;p.ong=false}I.jump=0;
    if(p.down>0){p.down-=dt;p.x+=p.vx*dt;p.z+=p.vz*dt;p.vx*=1-2.5*dt;p.vz*=1-2.5*dt;p.tumble=lerp(p.tumble||0,-1.5,Math.min(1,dt*8));p.amp=0;if(p.down<=0){p.down=0;p.tumble=0}}else{p.amp=damp(p.amp,p.v>4?1.25:p.v>.3?.66:0,10,dt);const o=p.phase;p.phase+=dt*(p.v>4?11.5:p.v*2.5);if(p.ong&&p.v>.5&&Math.floor(o/Math.PI)!==Math.floor(p.phase/Math.PI))fx.step();p.mode=0}}
  for(const c of S.cars){if(c===v)continue;c.t2=0;if(c.wreck>0){c.wreck-=dt;stepCar(c,{th:0,br:.25,st:0,hb:0},dt);if(c.wreck<=0){if(c.ai==='lane'){const N=nearestRoad(c.x,c.z,4,40);if(N&&c.hp>25){const f=N.dx*Math.sin(c.yaw)+N.dz*Math.cos(c.yaw);c.e=N.e;c.dir=N.e.o?1:f>0?1:-1;c.s=c.dir>0?N.s:N.e.len-N.s;c.v=0;chooseNext(c)}else c.ai='free'}c.vx=c.vz=0}}
    else if(c.ai==='lane'&&c.e)stepLane(c,dt,S.cars);else if(c.ai==='police')patrol(c,dt);else if(c.ai==='script')c.update&&c.update(c,dt);else if(!c.still){stepCar(c,{th:0,br:0,st:0,hb:1},dt);if(Math.hypot(c.vx,c.vz)<.25&&c.ground){c.still=true;c.vx=c.vz=c.w=0}}}
  // a car with a broken position must never touch the others
  if(S.cars.some(c=>c.x+c.z+c.y+c.yaw+c.vx+c.vz!==c.x+c.z+c.y+c.yaw+c.vx+c.vz))S.cars=S.cars.filter(c=>{const k=c.x+c.z+c.y+c.yaw+c.vx+c.vz;return k===k||c===v});
  pairs(S.cars);
  // patrol pressure
  const cops=S.cars.filter(c=>c.ai==='police');let nd=1e3,vis=!!(S.heliSees&&S.heliSees());for(const c of S.cars.filter(c=>c.ai==='police'||c.ai==='block')){const d=Math.hypot(c.x-p.x,c.z-p.z);if(d<nd)nd=d;if(d<95&&(d<38||blocked(c.x,c.z,p.x,p.z,c.y+1.2)>=1))vis=true}let od=1e3;for(const q of officers()){const d=Math.hypot(q.x-p.x,q.z-p.z);od=Math.min(od,d);if(d<60&&q.see)vis=true}S.siren=S.heat>0?nd:1e3;S.seen=vis;
  if(S.heat>0){const n=Math.ceil(S.heat);if(cops.length<Math.min(6,n+(n>2?1:0))&&(pS-=dt)<0){pS=1.3;spawnPolice()}if(vis)S.hidden=0;else{S.hidden+=dt;if(S.hidden>9+n*2){S.heat=0;S.hidden=0;emit('escaped')}}
    const sp=v?Math.abs(v.spd):p.v||0;if((nd<8.5&&S.heat<3||od<2.3)&&sp<2.2&&S.hp>0&&S.time-S.shotT>2.5){S.bust+=dt;if(S.bust>2.6){S.bust=0;emit('busted')}}else S.bust=Math.max(0,S.bust-dt*1.6)}else S.bust=0;
  for(const q of S.peds)stepPed(q,dt);
  // streaming
  tS-=dt;if(tS<0){tS=.22;const R=290;S.cars=S.cars.filter(c=>{if(c===v||c.keep)return true;const d=Math.hypot(c.x-p.x,c.z-p.z),k=c.gone&&d>40||d>(c.ai==='parked'?(S.parkR||170)+30:c.ai==='police'?(S.heat>0?330:200):R)||c.stuck>25&&d>60||c.leave>14&&d>90;if(k&&c.src)act.delete(c.src);return!k});S.peds=S.peds.filter(q=>!q.gone&&(q.keep||Math.hypot(q.x-p.x,q.z-p.z)<(q.idle&&!q.sit&&!q.talk?260:125)));
    if(S.cars.filter(c=>c.ai==='lane').length<S.maxTraffic){spawnTraffic();spawnTraffic()}if(S.peds.length<S.maxPeds){spawnPed();spawnPed()}if(!S.indoor)streamParked()}
  S.shake=Math.max(0,S.shake-dt*1.9)}
export function useParked(c){if(c.src){c.src.used=true;act.delete(c.src);c.src=null}}
export function nearestCar(r=4.4){const p=S.player;let b=null,bd=r;for(const c of S.cars){if(c.locked)continue;const T=TYPES[c.type],dx=p.x-c.x,dz=p.z-c.z,sy=Math.sin(c.yaw),cy=Math.cos(c.yaw),f=Math.max(0,Math.abs(dx*sy+dz*cy)-T.L/2),l=Math.max(0,Math.abs(dx*cy-dz*sy)-T.W/2),d=Math.hypot(f,l);if(d<bd&&Math.abs(c.y-p.y)<2){bd=d;b=c}}return b}

RG.S=S;RG.T=TYPES;
