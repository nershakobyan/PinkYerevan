// The phone, business doors and shops. All of them fill the same simple sheets.
import {S} from './sim.js';
import {TYPES} from './cars.js';
import {save,persist,pay,JOBS,SHOPS,J,setWay,taxi,onShift} from './missions.js';
import {map,toast,say,face,$} from './hud.js';
import * as BZ from './biz.js';
import * as GG from './gang.js';
import {STEPS,current} from './story.js';
import {fx} from './audio.js';
import {tr} from './lang.js';
const am=BZ.am,el=(t,x)=>Object.assign(document.createElement(t),{textContent:tr(x)||''});let api;export const initPhone=a=>api=a;
// fill(ids, title, build): build gets row(title, detail, button, action, disabled). An action that returns 'x' closes the sheet.
export function fill(k,title,build){const b=$(k+'body');$(k+'title').textContent=title===S.name?title:tr(title);const draw=()=>{$(k+'cash').textContent=am(S.money);b.replaceChildren();build(row,p=>b.append(Object.assign(el('p',p),{className:'note'})))};
  const row=(t,s,btn,f,off)=>{const d=el('div'),x=el('p'),q=el('button',btn);x.append(el('b',t),el('span',s));q.type='button';q.disabled=!!off;q.onclick=()=>{const r=f();if(r==='x')api.shut();else if(r!=='keep')draw()};d.append(x,q);b.append(d);return d};draw()}
const routeTo=(x,z)=>()=>{if(J.goal){toast('Finish your job first');return'x'}map.way=null;setWay(x,z);return'x'};
const back=row=>row('Back','','Contacts',()=>{home();return'keep'});
export function home(){fill('p',S.name||'Phone',(row,note)=>{const st=current();
  const d=row('Aram',st?`Next: ${st.t[0].toLowerCase()+st.t.slice(1)}`:'Everything done. Enjoy the view.','Call',()=>{fx.phone();advice();return'x'});const f=el('i');f.innerHTML=face('aram');d.prepend(f);
  const t=BZ.till(),n=BZ.mine().length;row('Businesses',n?`${n} owned, ${am(BZ.total())} a minute`:'You own none yet','Open',()=>{list();return'keep'});
  row('Collect income',t>=1?`${am(t)} waiting`:'Nothing waiting',t>=1?am(t):'Empty',()=>{BZ.collect()},t<1);
  row('Crew',`${save.men} men, ${GG.free()} free`,'Open',()=>{crew();return'keep'});row('Jobs','Same jobs for everyone, paid every time','Open',()=>{jobs();return'keep'});row('Shops','Cars, weapons, garage','Open',()=>{shops();return'keep'});row('Bring my car',`Aram parks it next to you for ${am(100)}`,'Choose',()=>{cars();return'keep'},!!J.cur);row('Taxi shift','Drive passengers for money',onShift()?'End':'Start',()=>{taxi();return'x'})})}
function advice(){const s=current();if(!s)return say('aram','You own the place, {n}. I should be calling you for advice.',7);const q=s.f&&s.f();if(q&&!J.goal){map.way=null;const D=BZ.door(q);setWay(D.x,D.z)}else if(save.step===2){const g=near('gun');if(!J.goal){map.way=null;setWay(g.x,g.z)}}
  say('aram',['Pick any numbered light on your map and do the job. Tatik Shushan pays in money and bread.','I marked a door you can afford. Stop there and buy it.','I marked the closest gun shop. Tell them Aram sent you. Or do not, I owe them.','Open Crew on this phone. One man is enough to start.','Go to your door and add a guard. Or do it here, under Businesses.','I marked a crew place with few guards. You need blasting charges or the launcher. Bring men.','More doors, {n}. Look for the For sale signs, or let the income pile up first.','Pick your best place and upgrade it at the door. Level three.','Keep buying. Keep guards on the doors. Fifteen, and nobody in this city will ask your name again.'][save.step],9)}
const near=k=>SHOPS.filter(s=>s.k===k).sort((a,b)=>Math.hypot(a.x-S.player.x,a.z-S.player.z)-Math.hypot(b.x-S.player.x,b.z-S.player.z))[0];
function list(){fill('p','Businesses',(row,note)=>{back(row);const l=BZ.mine().sort((a,b)=>BZ.rate(b)-BZ.rate(a));if(!l.length)note('Stop at any door with a For sale sign to buy it.');for(const q of l.slice(0,60)){const g=BZ.get(q);row(q.name,g.hp<=0?`Wrecked. Repair for ${am(BZ.fixCost(q))} at the door.`:`Level ${g.l}, ${g.g} guards, ${am(BZ.rate(q))} a minute`,'Manage',()=>{manage(q);return'keep'})}})}
function manage(q){fill('p',q.name,(row,note)=>{row('Back','','Businesses',()=>{list();return'keep'});const D=BZ.door(q);row('Go there','Sets a route on your map','Route',routeTo(D.x,D.z));own(q,row)})}
function own(q,row){const g=BZ.get(q);if(g.hp<=0){row('Repair','Closed until it is fixed',am(BZ.fixCost(q)),()=>{GG.claim(q)});return}
  row('Income',`${am(BZ.rate(q))} a minute after wages. ${am(g.t)} waiting.`,'Collect all',()=>{BZ.collect()},BZ.till()<1);const c=BZ.upCost(q);row('Upgrade',g.l<BZ.MAXL?`Level ${g.l} of ${BZ.MAXL}. Next level earns ${am(q.price*.035*BZ.LV[g.l+1])} a minute.`:'Top level',g.l<BZ.MAXL?am(c):'Done',()=>{if(S.money<c)return toast('Not enough money');S.money-=c;BZ.set(q,{l:g.l+1});fx.win()},g.l>=BZ.MAXL);
  row('Add a guard',`${g.g} of 6 at the door. ${GG.free()} free men. Wage ${am(BZ.WAGE)} a minute each.`,'Add',()=>{GG.guard(q,1)});if(g.g)row('Remove a guard','He goes back to your crew','Remove',()=>{GG.guard(q,-1)})}
function crew(){fill('p','Crew',(row,note)=>{back(row);row('Hire a man',`${save.men} of ${GG.MAXMEN} in your crew`,am(GG.HIRE),()=>{if(S.money<GG.HIRE)return toast('Not enough money');S.money-=GG.HIRE;save.men++;persist();fx.coin()},save.men>=GG.MAXMEN);row('Bring men with you',`Up to ${GG.FOLLOW} walk with you, ride along and fight`,'Call',()=>{GG.call();return'x'},!GG.free());row('Send them home','They stay in your crew','Send',()=>{GG.dismiss();return'x'});note('Men who fall are gone for good. Guards on duty cannot come with you.')})}
function jobs(){fill('p','Jobs',row=>{back(row);JOBS.forEach((j,i)=>row(`${i+1}. ${j.n}`,`Pays ${am(j.pay)} and up${save.done[j.id]?`. Done ${save.done[j.id]} times`:''}`,'Route',routeTo(j.x,j.z)))})}
function shops(){fill('p','Shops',row=>{back(row);const g=J.garage;row("Vardan's garage",'Repair, paint, tune, change car','Route',routeTo(g.x,g.z));for(const s of SHOPS)row(s.n,s.k==='gun'?'Weapons, ammo, explosives':'New cars','Route',routeTo(s.x,s.z))})}
function cars(){fill('p','Bring my car',row=>{back(row);for(const t of save.cars)row(TYPES[t].name,TYPES[t].cls,am(100),()=>{if(S.money<100){toast('Not enough money');return}if(S.car&&Math.abs(S.car.spd)>3){toast('Stop first');return}S.money-=100;api.bring(t);return'x'})})}
// ---- at a door
export function doorSheet(q){fill('g',q.name,(row,note)=>{const g=BZ.get(q);if(g.o===0)return own(q,row);if(g.o<0){note(`For sale. ${Math.round(q.fa).toLocaleString('en-US')} square metres.`);row('Buy this business',`Earns ${am(q.price*.035)} a minute`,am(q.price),()=>{GG.buy(q)},S.money<q.price);return}
  note(`Owned by ${BZ.CREWS[g.o].n}.`);if(g.hp<=0){const c=GG.clear(q);row('Repair and take over',c?'It opens again under your name':'Guards are still standing',am(BZ.fixCost(q)),()=>{GG.claim(q)},!c);row('Leave it in ruins','They earn nothing here','Leave',()=>'x')}else{note(`Level ${g.l}, ${g.g} guards, walls at ${Math.round(g.hp*100)}%. It is not for sale. Beat the guards, then wreck the building with blasting charges, a launcher or pomegranates.`);row('Take what they earn',`${am(q.price*.035*BZ.LV[g.l])} a minute once it is yours`,'Got it',()=>'x')}})}
export const doorText=q=>{const g=BZ.get(q);return g.o===0?g.hp<=0?`Repair ${q.name}`:`Manage ${q.name}`:g.o<0?`Buy ${q.name}: ${am(q.price)}`:g.hp<=0?`Claim ${q.name}`:`Look at ${q.name}`};
// ---- car salon
export function salon(s){fill('g',s.n,row=>{for(const t in TYPES){const q=TYPES[t],own=save.cars.includes(t),n=q.price||900;row(q.name,`${q.cls}, ${Math.round(q.top*3.6)} km/h`,own?'Drive it':am(n),()=>{if(own){api.bring(t);return'x'}if(S.money<n)return toast('Not enough money');S.money-=n;save.cars.push(t);persist();fx.win()},!!J.cur&&own)}})}
