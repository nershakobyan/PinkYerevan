// Your own home: buy a place in Yerevan, walk in, see all your cars in the garage, sleep, and let friends visit.
// The hall stands high above its real address, where nothing else is, so visitors share the same coordinates and see each other.
// On the server: home/<player> {n name, h which home, c JSON {c:[[type,colour,parts,plate]],p:[spare plates],q:headquarters taken,j:jobs known}}. Only friends can read it.
import * as T from 'three';
import {clamp,ROOM} from './core.js';
import {S,newCar} from './sim.js';
import {TYPES} from './cars.js';
import {save,persist,pay,J,SPOTS,onRoad,setWay} from './missions.js';
import {N,hooks} from './net.js';
import {fill,home as contacts,am} from './phone.js';
import {friendsAll} from './social.js';
import {toast,$,map} from './hud.js';
import {fx} from './audio.js';
import {env} from './env.js';
import {mergeG,tint,cv} from './ground.js';
import * as GR from './garage.js';
import * as PL from './plates.js';
export const HOMES=[
 {n:'Flat in Nor Nork',d:'Old block, honest price, fast lift on good days',p:20000,at:[4100,-2900],pic:'square',w:'#cdbf9f',b:'#8d7a57',f:'wood',a:'#8a5a36',s:'#5d6b4a'},
 {n:'Flat in Davtashen',d:'High floor above the gorge',p:60000,at:[-1700,-4700],pic:'night',w:'#c9cfd2',b:'#5f6e78',f:'wood',a:'#3f5868',s:'#35536b'},
 {n:'House in Kond',d:'Thick stone walls and a vine on the roof',p:150000,at:[-760,-300],pic:'opera',w:'#c99a86',b:'#7a4a3c',f:'tile',a:'#7b3a2c',s:'#7d3240'},
 {n:'House in Erebuni',d:'A quiet yard and a very large garage',p:350000,at:[900,3560],pic:'square',w:'#d9c7a8',b:'#6e5a3e',f:'wood',a:'#6a4326',s:'#4d5a2e'},
 {n:'Flat on Northern Avenue',d:'Glass, marble and neighbours who whisper',p:900000,at:[60,-620],pic:'opera',w:'#d5d3cf',b:'#3d4046',f:'marble',a:'#2c2e33',s:'#a07b34'},
 {n:'Cascade penthouse',d:'The whole city under your window',p:2500000,at:[330,-1330],pic:'cascade',w:'#575a63',b:'#b08a4c',f:'dark',a:'#c49a55',s:'#7a1f2e'}];
const HX=10,HZ=10,CH=4.6,STEP=3.4;let scene,api,io=null,R=null,busy=false,floors={},sent='';
const me=()=>N.uid,clip=s=>String(s??'?').slice(0,16)||'?',ref=p=>io.ref(p),mine=()=>HOMES[save.home];
export const inside=()=>!!R;
const hash=s=>{let h=7;for(const c of s)h=h*31+c.charCodeAt(0)>>>0;return h};
export function initHome(s,a){scene=s;api=a;HOMES.forEach((h,i)=>{Object.assign(h,onRoad(...h.at,4));SPOTS.push({x:h.x,z:h.z,c:'#a37bff',t:'H',b:'#6a4fc0',see:()=>save.home===i||save.home<0,f:()=>save.home===i?{t:'Enter your home',f:()=>enter()}:{t:`Look at the home: ${am(h.p)}`,f:()=>{offer(i);api.sheet()}}})})}
hooks.push(x=>{io=x;sent='';setTimeout(share,4000)});
// ---- what friends see
const mineNow=()=>({c:save.cars.map(t=>{const c=GR.own(newCar(t,0,0));return[t,c.color,GR.code(c),c.num]}),p:save.plates.slice(0,8),q:save.hq.length,j:Object.keys(save.done).length});
function share(){if(!io||!N.on||save.home<0)return;const v={n:(S.name||'Player').slice(0,16),h:save.home,c:JSON.stringify(mineNow()).slice(0,3000)},k=JSON.stringify(v);if(k===sent)return;sent=k;io.F.set(ref('home/'+me()),v).catch(e=>{sent='';console.warn('home',e.message)})}
export async function visit(f,name){if(R&&R.f===f)return;if(J.cur)return toast('Finish your job first');if(S.heat>0)return toast('Lose the patrol first');let v=null;try{v=(await io.F.get(ref('home/'+f))).val()}catch{return toast('Visits are not switched on yet')}
  if(!v||!HOMES[v.h])return toast(clip(name),'has no home yet',3);let c;try{c=JSON.parse(v.c)}catch{return}const l=(Array.isArray(c.c)?c.c:[]).filter(q=>Array.isArray(q)&&TYPES[q[0]]).slice(0,TYPES_N());enter({f,n:clip(v.n),h:v.h,c:l,p:(Array.isArray(c.p)?c.p:[]).filter(PL.valid).slice(0,8),q:c.q|0,j:c.j|0})}
const TYPES_N=()=>Object.keys(TYPES).length;
// ---- the hall
const box=(w,h,d,x,y,z,c,ry=0)=>{const g=new T.BoxGeometry(w,h,d);if(ry)g.rotateY(ry);return tint(g.translate(x,y+h/2,z),c)},cyl=(a,b,h,x,y,z,c,n=20)=>tint(new T.CylinderGeometry(a,b,h,n).translate(x,y+h/2,z),c);
function floorTex(k){if(floors[k])return floors[k];const c=cv(512),x=c.getContext('2d'),r=(a,b)=>a+Math.random()*(b-a);if(k==='wood'||k==='dark'){for(let i=0;i<8;i++)for(let j=-1;j<3;j++){const v=r(-9,9),b=k==='dark'?[92,68,52]:[150,108,70];x.fillStyle=`rgb(${b.map(q=>q+v).join()})`;const y=j*256+(i%2)*128;x.fillRect(i*64,y,63,255);for(let n=0;n<14;n++){x.fillStyle=`rgba(30,15,5,${r(.03,.1)})`;x.fillRect(i*64+r(0,60),y,r(.5,2),255)}}}
  else if(k==='concrete'){x.fillStyle='#8b8d8e';x.fillRect(0,0,512,512);for(let i=0;i<900;i++){x.fillStyle=`rgba(${Math.random()<.5?'255,255,255':'40,42,45'},${r(.01,.05)})`;x.beginPath();x.arc(r(0,512),r(0,512),r(2,40),0,7);x.fill()}x.strokeStyle='#5f6162';x.lineWidth=2;x.strokeRect(0,0,512,512)}
  else for(let i=0;i<4;i++)for(let j=0;j<4;j++){const m=k==='marble',v=r(-6,6);x.fillStyle=m?`rgb(${224+v},${221+v},${216+v})`:(i+j)%2?'#b06a4a':'#c9a37f';x.fillRect(i*128,j*128,127,127);if(m)for(let n=0;n<3;n++){x.strokeStyle=`rgba(120,115,110,${r(.08,.25)})`;x.lineWidth=r(.6,2);x.beginPath();x.moveTo(i*128+r(0,120),j*128);x.bezierCurveTo(i*128+r(0,128),j*128+40,i*128+r(0,128),j*128+80,i*128+r(0,120),j*128+127);x.stroke()}}
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4;return floors[k]=t}
function build(o){const h=HOMES[o.h],g=new T.Group(),P=[],E=[],n=o.c.length,rows=Math.max(3,Math.ceil(n/2)),L=HZ+rows*STEP+3,own=[],tex=(t,w,hh,x,y,z,ry,em)=>{const m=em?new T.MeshBasicMaterial({map:t}):new T.MeshStandardMaterial({map:t,roughness:.5}),q=new T.Mesh(new T.PlaneGeometry(w,hh),m);q.position.set(x,y,z);q.rotation.y=ry;g.add(q);own.push(t);return q};
  const fl=(k,z0,z1,rep,rough)=>{const t=floorTex(k).clone();t.needsUpdate=true;t.repeat.set(HX*2/rep,(z1-z0)/rep);own.push(t);const q=new T.Mesh(new T.PlaneGeometry(HX*2,z1-z0),new T.MeshStandardMaterial({map:t,roughness:rough,metalness:.02}));q.rotation.x=-Math.PI/2;q.position.set(0,.004,(z0+z1)/2);q.receiveShadow=true;g.add(q)};fl(h.f,0,HZ,h.f==='wood'||h.f==='dark'?2.6:4,h.f==='wood'?.55:.28);fl('concrete',HZ,L,5,.32);
  // walls, skirting, ceiling with lights
  const W='#a9acae',wall=(w,d,x,z,c)=>P.push(box(w,CH,d,x,0,z,c));wall(.2,HZ,HX+.1,HZ/2,h.w);wall(.2,L-HZ,HX+.1,(L+HZ)/2,W);wall(.2,L-HZ,-HX-.1,(L+HZ)/2,W);wall(HX*2,.2,0,L+.1,W);P.push(box(HX*2,.2,L,0,CH,L/2,'#d9d7d2'));
  wall(HX-1.1,.2,-(HX+1.1)/2,-.1,h.w);wall(HX-1.1,.2,(HX+1.1)/2,-.1,h.w);P.push(box(2.2,CH-2.4,.2,0,2.4,-.1,h.w),box(2,2.35,.1,0,0,-.06,h.a),box(.05,.16,.12,.75,1.05,.02,'#c9a24e'),box(2.4,.12,.3,0,2.38,-.02,h.b),box(.14,2.4,.3,-1.12,0,-.02,h.b),box(.14,2.4,.3,1.12,0,-.02,h.b));
  P.push(box(.2,.7,HZ,-HX-.1,0,HZ/2,h.w),box(.2,.6,HZ,-HX-.1,CH-.6,HZ/2,h.w));for(const z of[.2,3.4,6.6,9.8])P.push(box(.26,CH,.36,-HX-.08,0,z,h.b));P.push(box(.5,.06,HZ,-HX+.2,.7,HZ/2,h.b));for(const[x,z0,z1,c]of[[HX-.02,0,HZ,h.b],[HX-.02,HZ,L,'#c33a2e'],[-HX+.02,HZ,L,'#c33a2e']])P.push(box(.04,z0?1.1:.16,z1-z0,x,z0?.0:0,(z0+z1)/2,z0?'#6f7476':c),box(.05,.07,z1-z0,x,z0?1.1:.16,(z0+z1)/2,c));
  P.push(box(HX*2,.35,.5,0,CH-.35,HZ,h.b),box(.5,CH,.5,-HX+.25,0,HZ,h.b),box(.5,CH,.5,HX-.25,0,HZ,h.b));for(const x of[-6.2,0,6.2])for(let z=HZ+2.2;z<L;z+=4.4)E.push(box(.22,.06,2.8,x,CH-.1,z,'#f4f8ff'));for(const x of[-6,-2,2,6])for(const z of[2.5,7])E.push(cyl(.16,.16,.05,x,CH-.06,z,'#ffe9c4'));
  // the shutter at the far end, floor marks, a tool bench
  for(let i=0;i<11;i++)P.push(box(7,.3,.07,0,i*.32,L-.04-(i%2)*.012,'#8f9498'));for(const x of[-3.6,3.6])P.push(box(.2,3.7,.2,x,0,L-.1,'#3a3d40'));for(let i=0;i<=rows;i++)for(const s of[-1,1])P.push(box(5.6,.012,.09,s*6.4,.004,HZ+1.1+i*STEP,'#f0c23a'));
  P.push(box(3.4,.08,.75,-7.2,.92,L-.5,'#7a5534'),box(3.2,.85,.6,-7.2,.05,L-.45,'#b3322a'),box(3.4,1.2,.06,-7.2,1.3,L-.06,'#4a4e52'));for(let i=0;i<9;i++)P.push(box(.06,.3+(i%3)*.12,.05,-8.6+i*.35,1.6,L-.12,i%2?'#d0d4d6':'#e0862c'));for(let i=0;i<4;i++)P.push(tint(new T.TorusGeometry(.3,.12,10,24).rotateX(Math.PI/2).translate(7.8,.13+i*.25,L-.8),'#17181a'));
  // living room
  P.push(box(5.2,.03,3.6,-5,.004,5.2,h.s),box(4.7,.034,3.1,-5,.004,5.2,h.w),box(4.5,.037,2.9,-5,.004,5.2,h.s));const so=h.s;P.push(box(3.4,.42,1,-5,.06,7.4,so),box(3.4,.55,.28,-5,.42,7.78,so),box(.28,.66,1,-6.75,.06,7.4,so),box(.28,.66,1,-3.25,.06,7.4,so));for(const x of[-5.8,-4.2])P.push(box(1.45,.16,.78,x,.46,7.28,h.w));P.push(box(1.5,.07,.8,-5,.4,5.2,h.a));for(const[x,z]of[[-5.65,4.9],[-4.35,4.9],[-5.65,5.5],[-4.35,5.5]])P.push(box(.06,.4,.06,x,0,z,'#2a2a2a'));P.push(cyl(.05,.035,.1,-4.8,.47,5.1,'#e9e4da'),cyl(.14,.1,.07,-5.3,.47,5.25,'#b3322a'));for(let i=0;i<5;i++)P.push(tint(new T.SphereGeometry(.05,10,8).translate(-5.3+Math.cos(i*1.3)*.06,.56,5.25+Math.sin(i*1.3)*.06),'#e8862c'));
  P.push(box(2.6,.45,.45,-5,.05,.55,h.a),box(2.3,1.3,.06,-5,.75,.42,'#0c0d0f'));
  P.push(box(1.9,.3,2.3,8.6,.08,6.4,h.a),box(1.8,.24,2.2,8.6,.38,6.4,'#eeeae2'),box(1.82,.09,1.5,8.62,.58,6.75,h.s,0),box(1.95,1.1,.12,8.6,0,5.2,h.a));for(const x of[8.15,9.05])P.push(box(.68,.14,.42,x,.62,5.65,'#ffffff'));P.push(box(.5,.5,.45,7.3,0,5.5,h.a),cyl(.03,.03,.3,7.3,.5,5.5,'#c9a24e'));E.push(cyl(.1,.17,.22,7.3,.78,5.5,'#ffe2ae'));
  P.push(box(.65,.9,3.4,HX-.35,0,2.1,h.b),box(.7,.06,3.5,HX-.35,.9,2.1,'#e3e0da'),box(.38,.75,3.4,HX-.2,1.75,2.1,h.b),box(.72,2.1,.75,HX-.38,0,4.2,'#c4c8ca'));for(let i=0;i<4;i++)P.push(cyl(.07,.07,.02,HX-.45+(i%2)*.24-.05,.965,1.3+(i>>1)*.3,'#1b1c1e'));
  for(const[x,z]of[[-9.2,9],[3,.7]]){P.push(cyl(.26,.2,.45,x,0,z,'#c98f6c'));for(let i=0;i<11;i++){const a=i*2.4,q=new T.ConeGeometry(.1,1.1+(i%3)*.25,5);q.scale(1,1,.3);q.translate(0,.55,0);q.rotateZ(-.35-(i%4)*.13);q.rotateY(a);P.push(tint(q.translate(x,.42,z),i%2?'#3f6b35':'#527f40'))}}
  // cups: one for every headquarters, a shelf for spare numbers
  P.push(box(4.4,.06,.35,4.4,1.45,.2,h.a),box(4.4,.06,.35,4.4,2.05,.2,h.a));for(let i=0;i<8;i++){const x=2.6+i*.52,on=i<o.q,c=on?'#e0b040':'#55575a';if(on||i<8)P.push(cyl(on?.1:.07,on?.04:.07,on?.2:.03,x,on?1.62:1.51,.2,c,14),cyl(.08,.1,.05,x,1.51,.2,on?'#2a2320':c,14));if(on)P.push(cyl(.02,.02,.08,x,1.56,.2,c,8))}
  o.p.slice(0,8).forEach((q,i)=>{const t=new T.CanvasTexture(PL.picture(PL.spaced(q)));t.colorSpace=T.SRGBColorSpace;tex(t,.95,.21,2.9+(i%4)*1.02,2.24+(i>>2)*.3,.2,0)});
  const vm=new T.MeshStandardMaterial({vertexColors:true,roughness:.78,envMapIntensity:.5}),em=new T.MeshBasicMaterial({vertexColors:true}),a=new T.Mesh(mergeG(P),vm),b=new T.Mesh(mergeG(E),em);a.receiveShadow=true;g.add(a,b);
  // the view outside and the television show the city itself
  const ld=new T.TextureLoader(),im=k=>{const t=ld.load(`data/film-${k}.jpg`);t.colorSpace=T.SRGBColorSpace;return t};const v=tex(im(h.pic),HZ*1.3,(CH-.4)*1.55,-HX-.9,2.3,HZ/2,Math.PI/2,1);v.material.color.setScalar(1.05);const tv=tex(im(h.pic==='night'?'square':'night'),2.2,1.2,-5,1.4,.456,0,1);tv.material.color.setScalar(.95);
  g.traverse(q=>{q.layers.enable(3);q.layers.enable(4)});return{g,L,own}}
export function enter(o){if(busy)return;if(J.cur)return toast('Finish your job first');if(S.heat>0)return toast('Lose the patrol first');o??={f:null,h:save.home,...mineNow()};if(!HOMES[o.h])return;share();busy=true;api.shut();api.fade(()=>{busy=false;if(R)strike();const c0=S.car,h=HOMES[o.h],y=1500+hash(o.f||me()||'solo')%60*16,b=build(o);GR.keep();persist();
    R={o,f:o.f,h,x:h.x,y,z:h.z,L:b.L,g:b.g,own:b.own,back:o.f?{x:S.player.x,z:S.player.z}:h,car:c0&&c0.rg?c0.type:null,max:[S.maxTraffic,S.maxPeds],cars:[]};b.g.position.set(R.x,y,R.z);scene.add(b.g);ROOM.on=true;ROOM.y=y;S.indoor=true;S.maxTraffic=S.maxPeds=0;S.car=null;S.cars=[];S.peds=[];
    o.c.forEach(([t,color,code,num],i)=>{const s=i%2?1:-1,c=newCar(t,R.x+s*6.4,R.z+HZ+1.1+STEP/2+(i>>1)*STEP,-s*Math.PI/2,{y,ai:'free',still:true,keep:true,locked:true,lights:false,home:true});if(o.f){c.color=/^#[0-9a-f]{3,8}$/i.test(color)?color:'#e8e8e8';c.lk=GR.decode(code);c.num=PL.valid(num)?num:''}else GR.own(c);R.cars.push(c);S.cars.push(c)});
    const p=S.player;Object.assign(p,{x:R.x,y,z:R.z+1.3,yaw:0,v:0,vy:0,down:0,ong:true});api.look(0);map.route=null;toast(h.n,o.f?o.n:'Welcome home',3,!!o.f&&false)})}
function strike(){if(!R)return;const r=R;R=null;ROOM.on=false;S.indoor=false;[S.maxTraffic,S.maxPeds]=r.max;S.cars=S.cars.filter(c=>!c.home);scene.remove(r.g);r.g.traverse(q=>{q.geometry&&q.geometry.dispose();q.material&&q.material.dispose()});r.own.forEach(t=>t.dispose())}
function leave(type){if(busy||!R)return;busy=true;const b=R.back,t=type||R.car;api.fade(()=>{busy=false;strike();const n=onRoad(b.x,b.z,4);if(t)api.take(t,n);else{const k=n.N.e.w/2+1.8;Object.assign(S.player,{x:n.x-n.N.dz*k,z:n.z+n.N.dx*k,vy:0,v:0});S.player.y=api.gy(S.player.x,S.player.z);api.look(n.yaw)}api.populate()})}
function sleep(){if(busy)return;busy=true;api.fade(()=>{busy=false;env.hour=8;S.hp=100;toast('Good morning','You slept well and feel strong again',4)})}
// after the player moved: stay between the walls, and offer what is close
export function tick(){if(!R)return;const p=S.player;if(S.car||Math.abs(p.y-R.y)>30||Math.hypot(p.x-R.x,p.z-R.z)>90)return strike();const x=clamp(p.x-R.x,-HX+.75,HX-.75),z=clamp(p.z-R.z,.45,R.L-.5);let X=x,Z=z;
  for(const[a,b,c,d]of[[-7,-3,6.85,8.1],[-5.9,-4.1,4.7,5.7],[-6.5,-3.5,0,1.1],[7.4,10,5,7.7],[9,10,0,4.7],[-9.2,-5.2,R.L-1.2,R.L]]){const r=.32;if(X>a-r&&X<b+r&&Z>c-r&&Z<d+r){const m=[X-a+r,b+r-X,Z-c+r,d+r-Z],k=m.indexOf(Math.min(...m));if(k===0)X=a-r;else if(k===1)X=b+r;else if(k===2)Z=c-r;else Z=d+r}}
  p.x=R.x+X;p.z=R.z+Z;if(p.y<R.y)p.y=R.y;J.prompt=null;if(Z<2&&Math.abs(X)<1.6)J.prompt={t:'Go outside',f:()=>leave()};else if(!R.f&&X>6.2&&Z>4.6&&Z<8.4)J.prompt={t:'Sleep until morning',f:sleep};
  else if(!R.f){let b=null,d=3.5;for(const c of R.cars){const q=Math.hypot(c.x-p.x-Math.sin(c.yaw)*-1.5,c.z-p.z);if(q<d){d=q;b=c}}if(b)J.prompt={t:`Drive out: ${TYPES[b.type].name}`,f:()=>leave(b.type)}}}
// the camera stays in the room too
export function camera(cam){if(!R)return;const q=cam.position;q.x=clamp(q.x,R.x-HX+.35,R.x+HX-.35);q.z=clamp(q.z,R.z+.3,R.z+R.L-.4);q.y=clamp(q.y,R.y+.35,R.y+CH-.3)}
// ---- buying and the phone
export function offer(i){const h=HOMES[i],old=mine(),back=old?Math.round(old.p*.7):0,cost=h.p-back;fill('g',h.n,(row,note)=>{note(h.d);note('A garage for all your cars, a bed, and a wall for your cups. Friends can visit.');if(old)note(`You move out of your old home and get ${am(back)} for it.`);row(old?'Move here':'Buy this home',`Costs ${am(h.p)}`,am(Math.max(0,cost)),()=>{if(S.money<cost)return toast('Not enough money');pay(-cost);save.home=i;persist();share();fx.win();toast('Your new home',h.n,4);api.shut();enter();return'keep'},S.money<cost||save.home===i)})}
export const summary=()=>mine()?mine().n:'You have no home yet';
export function sheet(){fill('p','Homes',(row,note)=>{row('Back','','Contacts',()=>{contacts();return'keep'});const to=h=>()=>{if(J.goal){toast('Finish your job first');return'x'}map.way=null;setWay(h.x,h.z);return'x'},m=mine();if(m)row(m.n,'Your home','Route',to(m));const l=N.on?friendsAll():[];if(l.length){note('Visit friends');for(const[f,n]of l)row(n,'','Visit',()=>{api.shut();visit(f,n);return'keep'})}
  note(m?'Other homes':'Homes for sale');HOMES.forEach((h,i)=>{if(i!==save.home)row(h.n,`${h.d}. ${am(h.p)}`,'Route',to(h))})})}
