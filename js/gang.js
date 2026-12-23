// Your crew, rival crews, guards, raids and attacks on your businesses.
import {clamp,damp,wrap,ground,terrain,collide,blocked,posts,buildingAt} from './core.js';
import {S,addHeat} from './sim.js';
import {TYPES} from './cars.js';
import {person,O} from './people.js';
import {save,persist,pay,J} from './missions.js';
import {toast,banner,objective,say} from './hud.js';
import {npcShot} from './weapons.js';
import * as BZ from './biz.js';
import {fx} from './audio.js';
export const HIRE=700,MAXMEN=30,FOLLOW=4;const hit={},P=()=>S.player,D2=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export const placed=()=>BZ.mine().reduce((a,q)=>a+BZ.get(q).g,0),free=()=>save.men-placed();
const alive=f=>S.peds.filter(q=>q.team&&!(q.down>0)&&(!f||f(q)));
export function man(team,x,z,o={}){const crew=o.crew??0,c=team==='me'?BZ.MINE:BZ.CREWS[crew].c,big=Math.random()<.35,q=person({female:false,team,keep:true,shirt:c,coat:c,pants:'#1b1d22',opt:(Math.random()<.5?O.jacket:0)|(Math.random()<.5?O.beard:0)|(Math.random()<.3?O.cap:0)|(Math.random()<.3?O.glasses:0),held:big?O.smg:O.pistol,big,hp:team==='me'?130:100,x,z,post:[x,z],yaw:Math.random()*6,...o});q.y=terrain(x,z);S.peds.push(q);return q}
// one brain for everyone who fights: find a target, keep a distance, shoot, go back to the post
export function fighter(q,dt){const p=P();q.rec=Math.max(0,(q.rec||0)-dt*7);q.stun=Math.max(0,(q.stun||0)-dt);
  if(q.hide)return;q.lt=(q.lt??Math.random()*.4)-dt;if(q.lt<0){q.lt=.45;let b=null,bd=48;const hot=q.team==='me'?alive(o=>o.team==='foe'&&o.angry):q.angry?alive(o=>o.team==='me'):[];for(const o of hot){const d=D2(o,q);if(d<bd&&!o.hide){bd=d;b=o}}if(q.team==='foe'&&q.angry&&S.hp>0&&!(p.down>0)){const d=D2(p,q);if(d<bd+8&&d<60){bd=d;b=p}}q.tg=b;q.see=!!b&&blocked(q.x,q.z,b.x,b.z,q.y+1.4)>=1}
  let t=q.tg;if(t&&(t.down>0||t.gone))t=q.tg=null;let gx,gz,stop,run=false;if(t){gx=t.x;gz=t.z;stop=q.see?17:2;run=true}else if(q.follow){const s=Math.sin(p.yaw),k=Math.cos(p.yaw),i=q.slot||0,o=(i%2?1:-1)*(1.3+(i>>1)*.8),b=1.8+(i>>1)*1.4;gx=p.x-s*b+k*o;gz=p.z-k*b-s*o;stop=.8;run=D2(q,p)>7}else{[gx,gz]=q.post;stop=.9}
  const dx=gx-q.x,dz=gz-q.z,d=Math.hypot(dx,dz)||.01;let v=0;if(d>stop&&q.stun<=0){v=run?(q.follow?6:4.8):2;v=Math.min(v,d*3);let mx=dx/d,mz=dz/d;if(q.side0>0){q.side0-=dt;[mx,mz]=[mz*q.sg,-mx*q.sg]}const ox=q.x,oz=q.z;q.x+=mx*v*dt;q.z+=mz*v*dt;collide(q.x,q.z,.36,q.y+.4,hit);q.x=hit.x;q.z=hit.z;posts(q.x,q.z,.6,o=>{if(!o.on)return;const X=q.x-o.x,Z=q.z-o.z,l=Math.hypot(X,Z)||1;if(l<o.r+.3){q.x=o.x+X/l*(o.r+.3);q.z=o.z+Z/l*(o.r+.3)}});
    for(const c of S.cars){const C=TYPES[c.type],X=q.x-c.x,Z=q.z-c.z;if(X*X+Z*Z>12)continue;const s=Math.sin(c.yaw),k=Math.cos(c.yaw),f=X*s+Z*k,l=X*k-Z*s;if(Math.abs(f)<C.L/2+.3&&Math.abs(l)<C.W/2+.3){const e=(Math.sign(l)||1)*(C.W/2+.3)-l;q.x+=k*e;q.z-=s*e}}
    if(Math.hypot(q.x-ox,q.z-oz)<v*dt*.4&&!(q.side0>0)){q.side0=1;q.sg=Math.random()<.5?1:-1}}
  for(const o of S.peds)if(o!==q&&o.team&&!(o.down>0)){const X=q.x-o.x,Z=q.z-o.z,l=Math.hypot(X,Z);if(l<.7&&l>.01){q.x+=X/l*(.7-l)*.5;q.z+=Z/l*(.7-l)*.5}}
  const face=t&&q.see?Math.atan2(t.x-q.x,t.z-q.z):v>.3?Math.atan2(dx,dz):q.face??q.yaw;q.yaw+=wrap(face-q.yaw)*Math.min(1,dt*9);q.y=ground(q.x,q.z,q.y+.5);q.amp=damp(q.amp,v>3?1.2:v>.3?.66:0,8,dt);q.phase+=dt*(v>3?11:v*2.6);const aim=t&&q.see&&D2(q,t)<46;q.mode=aim?5:0;q.pitch=aim?clamp((t.y-q.y)/D2(q,t),-.5,.5):0;
  if(aim&&q.stun<=0&&(q.st=(q.st??.4+Math.random()*.6)-dt)<0){q.st=q.big?.32+Math.random()*.3:.7+Math.random()*.6;npcShot(q,t,q.big?11:19)}}
// ---- your men on the street
export function call(){const n=Math.min(FOLLOW,free())-alive(q=>q.follow).length;if(free()<1)return toast('No free men','Hire more on your phone');if(n<1)return toast('They are already with you');const p=P(),b=alive(q=>q.follow).length;for(let i=0;i<n;i++){const s=b+i;man('me',p.x-Math.sin(p.yaw)*(3+s)+(s%2?1:-1)*1.2,p.z-Math.cos(p.yaw)*(3+s),{follow:true,slot:s,hide:!!S.car})}fx.phone();toast(`${n} ${n>1?'men':'man'} with you`,'They ride in your car and shoot back')}
export function dismiss(){S.peds=S.peds.filter(q=>!q.follow);toast('Your men went home')}
export function guard(q,n){const g=BZ.get(q);if(n>0&&(free()<1||g.g>=6))return toast(g.g>=6?'Six guards is the limit':'No free men','Hire more on your phone');if(n<0&&!g.g)return;BZ.set(q,{g:g.g+n});posted.delete(q)}
// ---- guards stand at the doors near you
const posted=new Map(),ours=q=>BZ.get(q).o===0||BZ.mateAt(q);
function post(q){const g=BZ.get(q);if(!g.g||g.hp<=0||g.o<0)return;const D=BZ.door(q),l=[];for(let i=0;i<g.g;i++){const o=(i%2?1:-1)*(1.6+(i>>1)*1.5);l.push(man(ours(q)?'me':'foe',D.x-D.nz*o+D.nx*.5,D.z+D.nx*o+D.nz*.5,{crew:g.o,...(BZ.mateAt(q)?{ally:true,shirt:BZ.color(5,g.u),coat:BZ.color(5,g.u)}:{}),biz:q.id,face:Math.atan2(D.nx,D.nz),yaw:Math.atan2(D.nx,D.nz)}))}posted.set(q,l)}
export function provoke(q){for(const o of S.peds)if(o.team==='foe'&&!o.net&&(!q||o.biz===q.id)&&D2(o,P())<90)o.angry=true}
export const clear=q=>{const D=BZ.door(q);return!alive(o=>o.team==='foe'&&!o.net&&Math.hypot(o.x-D.x,o.z-D.z)<45).length};
S.fighter=fighter;
export function fallen(q,byMe){if(q.ally)return;if(q.team==='me'){save.men=Math.max(0,save.men-1);if(q.biz!=null){const b=BZ.all.get(q.biz),g=BZ.get(b);if(g.o===0)BZ.set(b,{g:Math.max(0,g.g-1)})}toast('One of your men is down',`${save.men} left in your crew`)}else{if(q.biz!=null){const b=BZ.all.get(q.biz),g=BZ.get(b);if(g.o>0)BZ.set(b,{g:Math.max(0,g.g-1)})}if(byMe)pay(60+Math.round(Math.random()*90),'Dropped cash')}persist()}
// ---- buying and taking over
const late=(r,n)=>r&&r.catch&&r.catch(()=>{S.money+=n;persist();fx.fail();toast('Somebody was faster','You got your money back',4)});
export function buy(q){if(S.money<q.price)return toast('Not enough money','Jobs pay. Check your phone.');S.money-=q.price;late(BZ.set(q,{o:0,l:1,g:0,hp:1,t:0}),q.price);fx.win();banner('It is yours',`${q.name}. ${BZ.am(BZ.rate(q))} a minute.`,true)}
export function claim(q){const n=BZ.fixCost(q),old=BZ.get(q).o;if(BZ.mateAt(q))return toast('This belongs to your gang');if(!clear(q))return toast('Guards are still standing','Deal with them first');if(S.money<n)return toast('Not enough money for repairs',BZ.am(n)+' needed');S.money-=n;late(BZ.set(q,{o:0,g:0,hp:1,t:0}),n);save.taken++;persist();if(old!==0)S.on.paid&&S.on.paid(q.hq?10000:q.price*.15);fx.win();banner('Taken over',old===0?`${q.name} is open again.`:`${q.name} belongs to you now.`,true);nextA=Math.min(nextA,150);if(q.hq&&!save.hq.includes(q.zn)){save.hq.push(q.zn);persist();setTimeout(()=>{pay(10000,'Headquarters taken');banner(`${q.zone} is yours`,`${save.hq.length} of 8 headquarters taken`,true)},4500)}}
// ---- rivals come for what is yours
export let raid=null;let nextA=300;
export function startRaid(q){const o=q.zone&&BZ.HQ[q.zn].d.o||1+(Math.random()*4|0),g=BZ.get(q);raid={q,o,t:120,n:Math.min(8,3+g.l),out:null};fx.phone();say('aram',`{n}, ${BZ.CREWS[o].n} are at your ${q.name}. ${g.g?`${g.g} of ours ${g.g>1?'are':'is'} at the door.`:'Nobody is guarding it.'} Go!`,8);S.on.raid&&S.on.raid(q)}
function endRaid(won,l){const q=raid.q;for(const o of raid.out||[])o.raider=false;raid=null;objective(null);nextA=360+Math.random()*200;if(won){pay(400+Math.round(q.price*.05),'Defended');banner('Business defended',l,true)}else{BZ.ruin(q);banner('Business wrecked',l+' Repair it at the door.',false);fx.fail()}}
// a place in front of the door with a clear walk to it
function spot(D,side,far){for(let f=far;f>1.5;f-=2)for(const k of[1,.6,.25,-.4]){const x=D.x+D.nx*f+D.nz*side*k,z=D.z+D.nz*f-D.nx*side*k;if(!buildingAt(x,z)&&blocked(D.x,D.z,x,z)>=1)return[x+Math.random()-.5,z+Math.random()-.5]}return[D.x+Math.random()-.5,D.z+Math.random()-.5]}
function stepRaid(dt){const r=raid,D=BZ.door(r.q),d=Math.hypot(D.x-P().x,D.z-P().z);if(BZ.get(r.q).o!==0){raid=null;return objective(null)}
  if(!r.out&&d<130){r.out=[];for(let i=0;i<r.n;i++){const a=i/r.n*3-1.5,[x,z]=spot(D,a*7,13+i%3*2);r.out.push(man('foe',x,z,{crew:r.o,angry:true,raider:true,post:[D.x+a,D.z]}))}r.h=1;r.c=150}
  if(r.out){const n=r.out.filter(q=>!q.ko&&!q.gone&&S.peds.includes(q)).length,at=r.out.filter(q=>!q.ko&&Math.hypot(q.x-D.x,q.z-D.z)<7).length;r.h-=at*dt*.011;if(!J.cur)objective(`Defend your ${r.q.name}`,`${n} of ${r.n} attackers left`,r.h);if(!n)return endRaid(true,'Every attacker is down.');if((r.c-=dt)<0){r.out.forEach(q=>q.gone=!q.ko);return endRaid(true,'They gave up and ran.')}if(r.h<=0)return endRaid(false,`${BZ.CREWS[r.o].n} burned it.`);if(d>190){r.out.forEach(q=>q.gone=true);r.out=null;r.t=Math.min(r.t,30)}return}
  r.t-=dt;if(!J.cur)objective(`Defend your ${r.q.name}`,'Marked in red on your map',null,r.t);if(r.t<=0){const g=BZ.get(r.q).g,odds=1-Math.pow(.62,g);if(Math.random()<odds){const lost=Math.random()<.5?1:0;if(lost){save.men--;BZ.set(r.q,{g:g-1})}endRaid(true,`Your guards held the door${lost?', but one man is out':''}.`)}else endRaid(false,g?`${g} ${g>1?'guards were':'guard was'} not enough.`:'Nobody was guarding it.')}}
// a group waiting around a place, for jobs
export function ambush(c,n,crew){const o=[];for(let i=0;i<n;i++)for(let k=0;k<40;k++){const a=i/n*6.283+Math.random()*.9,r=17+Math.random()*20,x=c.x+Math.cos(a)*r,z=c.z+Math.sin(a)*r;if(buildingAt(x,z)||o.some(q=>Math.hypot(q.x-x,q.z-z)<4)||k<30&&blocked(c.x,c.z,x,z)<1)continue;const q=man('foe',x,z,{crew,raider:true,angry:false});o.push(q);break}setTimeout(()=>{for(const q of o)q.angry=true},2600);return o}
let sc=0;
export function update(dt){const p=P(),car=S.car;for(const q of S.peds)if(q.follow){if(car&&!q.hide&&D2(q,p)<14)q.hide=true;if(q.hide){q.x=p.x;q.z=p.z;if(!car){q.hide=false;q.x+=Math.cos(p.yaw)*(q.slot%2?2.4:-2.4);q.z-=Math.sin(p.yaw)*(q.slot%2?2.4:-2.4)-q.slot*.5;q.y=ground(q.x,q.z,p.y+1)}}else if(D2(q,p)>60){q.x=p.x-Math.sin(p.yaw)*5;q.z=p.z-Math.cos(p.yaw)*5}}
  if(raid)stepRaid(dt);else if(!J.cur&&S.heat<=0&&BZ.mine().filter(q=>BZ.get(q).hp>0).length>1&&(nextA-=dt)<0){const l=BZ.mine().filter(q=>BZ.get(q).hp>0);startRaid(l[Math.random()*l.length|0])}
  if((sc-=dt)>0)return;sc=.6;const near=BZ.around(p.x,p.z,75);let n=alive(q=>!q.net).length;for(const[,q]of near)if(!posted.has(q)&&n<16){const g=BZ.get(q);if(g.g&&g.hp>0&&g.o>=0){post(q);n+=g.g}}
  for(const[q,l]of posted){const D=BZ.door(q),far=Math.hypot(D.x-p.x,D.z-p.z)>125,g=BZ.get(q),up=l.filter(o=>!(o.down>0)&&!o.gone).length;if(far||up!==g.g||l[0]&&(l[0].team==='me')!==ours(q)){for(const o of l)if(!(o.down>0))o.gone=true;posted.delete(q)}}
  for(const q of S.peds)if(q.team&&!q.net&&!q.follow&&!q.raider&&q.biz==null&&D2(q,p)>90)q.gone=true}
