// Races: against the clock, or against other players for money. Everybody drives the same routes.
// On the server: race/<host> {n name, r route, s stake, t made, g start time, p:{uid:{n,i place on the grid,d progress 0-1,f finish ms,x left}}},
// ask/<to>/<host> is an invitation, best/<route>/<uid> the best time of a player. The first to finish takes every stake.
import {S} from './sim.js';
import {TYPES} from './cars.js';
import {clamp,route} from './core.js';
import {save,persist,pay,J,run,go,at,onRoad} from './missions.js';
import {N,hooks} from './net.js';
import {fill,home,am} from './phone.js';
import {friendsOn} from './social.js';
import {toast,objective,$} from './hud.js';
import {fx} from './audio.js';
export const ROUTES=[
 {n:'Kentron ring',at:[[330,-880],[620,-560],[560,-60],[330,330],[-130,250],[-420,-120],[-280,-640],[30,-960],[330,-880]]},
 {n:'Square to Cascade',at:[[60,330],[60,-90],[150,-420],[212,-1010],[330,-1330]]},
 {n:'Run to Erebuni',at:[[60,330],[560,-60],[815,3680]]},
 {n:'Davtashen bridge',at:[[-280,-640],[-1568,-4887]]},
 {n:'Nork climb',at:[[330,-880],[4580,-2490]]},
 {n:'Malatia straight',at:[[-420,-120],[-4686,1214]]},
 {n:'Grand tour',at:[[60,330],[815,3680],[-904,2952],[-4686,1214],[-1568,-4887],[330,-880]]}];
const STAKES=[0,1000,5000,25000,100000,500000],GAP=420;let io=null,api,pick=1,lob=null,asks=new Map(),live=null,out=null,seenAsk=0,dead=false;
const ref=p=>io.ref(p),me=()=>N.uid,nick=()=>(S.name||'Player').slice(0,16),now=()=>io?io.now():Date.now(),clip=s=>String(s??'?').slice(0,16)||'?',TS=()=>io.F.serverTimestamp();
export const clock=ms=>{const t=Math.max(0,Math.round(ms/10));return`${t/6000|0}:${String((t/100|0)%60).padStart(2,'0')}.${String(t%100).padStart(2,'0')}`};
// the same line on every device: all points, their distance from the start, and a checkpoint about every 400 metres
export function track(r){const R=ROUTES[r];if(R.full)return R;const p=R.at.map(q=>onRoad(...q,2)),f=[];for(let i=1;i<p.length;i++)f.push(...route(p[i-1].x,p[i-1].z,p[i].x,p[i].z,true));
  R.full=f.filter((q,i)=>!i||Math.hypot(q[0]-f[i-1][0],q[1]-f[i-1][1])>.5);R.len=[0];for(let i=1;i<R.full.length;i++)R.len.push(R.len[i-1]+Math.hypot(R.full[i][0]-R.full[i-1][0],R.full[i][1]-R.full[i-1][1]));R.L=R.len.at(-1);R.cp=[];const n=Math.max(2,Math.round(R.L/GAP));let k=0;for(let i=1;i<=n;i++){const d=R.L*i/n;while(k<R.len.length-1&&R.len[k]<d-1)k++;R.cp.push({x:R.full[k][0],z:R.full[k][1],k})}return R}
function grid(r,i){const f=track(r).full;let k=1;while(k<f.length-1&&track(r).len[k]<14)k++;const a=Math.atan2(f[k][0]-f[0][0],f[k][1]-f[0][1]),s=Math.sin(a),c=Math.cos(a),b=2+(i>>1)*7.5+(i%2)*3,o=i%2?1.75:-1.75;return[f[0][0]-s*b+c*o,f[0][1]-c*b-s*o,a]}
// how far along the line the player is, looked for only between the last checkpoint and the next
function along(R,i){const a=i?R.cp[i-1].k:0,b=R.cp[i].k,p=S.player;let m=1e9,d=R.len[a];for(let k=a;k<b;k++){const[x,z]=R.full[k],X=R.full[k+1][0]-x,Z=R.full[k+1][1]-z,L=X*X+Z*Z||1,t=clamp(((p.x-x)*X+(p.z-z)*Z)/L),e=Math.hypot(x+X*t-p.x,z+Z*t-p.z);if(e<m){m=e;d=R.len[k]+Math.sqrt(L)*t}}return d}
const board=()=>Object.entries(live&&live.p||{}).map(([u,p])=>({u,...p})).sort((a,b)=>(a.f||1e9)-(b.f||1e9)||(!!a.x)-(!!b.x)||(b.d||0)-(a.d||0));
const RACE={id:'race',tick(j,dt){const R=j.R;if(j.wait)return objective('Get ready',ROUTES[j.r].n);
    const left=j.solo?j.cd:(j.g-now())/1000;if(left>0&&!j.off){j.cd-=dt;const o=Math.ceil(left);if(S.car)S.car.vx=S.car.vz=0;if(o!==j.o){j.o=o;if(o<4){fx.tick();toast(String(o),'',.8)}}return objective('Get ready',j.solo?ROUTES[j.r].n:`The winner takes ${am(j.pot)}`)}
    if(!j.off){j.off=true;fx.check();toast('Go!','',.8)}
    if(j.fin)return finish(j,dt);j.t+=dt;if(!S.car){if((j.foot=(j.foot||0)+dt)>25)return j.fail('You left your car.');return objective('Get back in your car',`${Math.ceil(25-j.foot)} s`)}j.foot=0;
    const d=along(R,j.i)/R.L;if(j.solo)objective(clock(j.t*1000),`Checkpoint ${j.i+1} of ${R.cp.length}`+(save.best[j.r]?`. Best ${clock(save.best[j.r])}`:''),d);
    else{const b=board(),k=b.findIndex(q=>q.u===me()),n=b[k?k-1:1],gap=n?Math.round(Math.abs((n.d||0)-d)*R.L):0;objective(`Position ${k+1} of ${b.length}`,!n?`Checkpoint ${j.i+1} of ${R.cp.length}`:k?`${clip(n.n)} is ${gap} m ahead`:n.x?`Checkpoint ${j.i+1} of ${R.cp.length}`:`${clip(n.n)} is ${gap} m behind`,d);
      if(b.every(q=>q.u===me()||q.x))return won(j,'Everybody else left the race');const f=b[0].f;if(f&&now()-j.g>f+120000)return j.fail(`${clip(b[0].n)} won the race.`);
      if((j.send-=dt)<0){j.send=.5;const v=Math.round(d*1e4)/1e4;if(v!==j.d){j.d=v;io.F.set(ref(`race/${j.h}/p/${me()}/d`),v).catch(()=>{})}}}
    if(at()){fx.check();if(++j.i>=R.cp.length){j.fin=1;go(null);j.ms=Math.round(j.t*1000);if(j.solo){const v=record(j);return j.done(v.first||v.up?'New best time':'Finished',`${ROUTES[j.r].n}: ${clock(j.ms)}`,true)}j.w=3;const f=Math.max(1,Math.round(now()-j.g));live&&live.p&&live.p[me()]&&(live.p[me()].f=f);io.F.update(ref(`race/${j.h}/p/${me()}`),{d:1,f}).catch(()=>{});record(j);return}
      const c=R.cp[j.i];go(c,17,j.i===R.cp.length-1?'#e8475d':'#f0b429')}},
  end(j){N.fast=false;if(j.solo)return;const h=j.h;io.F.onDisconnect(ref(`race/${h}/p/${me()}`)).cancel();if(!j.fin&&!j.over)io.F.set(ref(`race/${h}/p/${me()}/x`),true).catch(()=>{});
    // the host clears the table when everybody is home, or later when the next race opens
    if(h===me()){let n=0;const t=setInterval(()=>{const l=board();if(lob||l.every(q=>q.f||q.x||q.u===me())||++n>40){clearInterval(t);if(!lob){stop();io.F.remove(ref('race/'+h)).catch(()=>{})}}},4000)}else stop()}};
function finish(j,dt){objective('Finished',clock(j.ms));if((j.w-=dt)>0)return;const k=board().findIndex(q=>q.u===me());if(k<=0)return won(j,`${ROUTES[j.r].n}: ${clock(j.ms)}`);j.over=1;fx.fail();j.done(`You finished in place ${k+1}`,`${clip(board()[0].n)} won the race.`,false)}
function won(j,l){j.over=1;if(j.pot)pay(j.pot,'You won the race');j.done('You won the race',l,true)}
// a time is kept on this device, and in the city table when online
function record(j){const o=save.best[j.r],first=!o,up=!first&&j.ms<o;if(first||up){save.best[j.r]=j.ms;save.best['c'+j.r]=S.car?S.car.type:'sevan';pay(first?Math.round(500+j.R.L*.25):1000,'New best time')}else persist();
  if(N.on&&!dead)io.F.set(ref(`best/${j.r}/${me()}`),{n:nick(),t:save.best[j.r],c:save.best['c'+j.r]||'sevan'}).catch(()=>{});return{first,up}}
const ok=()=>{if(J.cur){toast('Finish your job first');return false}if(S.heat>0){toast('Lose the patrol first');return false}return true};
function begin(r,o){const R=track(r),j=run(RACE,{r,R,i:0,t:0,cd:3.6,send:0,...o},'Race over');j.wait=true;const[x,z,a]=grid(r,o.slot||0);api.shut();api.grid(x,z,a,()=>{if(J.cur!==j)return;j.wait=false;go(R.cp[0],17,'#f0b429')});return j}
export const solo=r=>{if(ok())begin(r,{solo:true})};
// ---- a race with other players
hooks.push(x=>{io=x;const F=io.F;F.onValue(ref('ask/'+me()),s=>{const v=s.val()||{},old=asks;asks=new Map();for(const h in v)if(now()-v[h].t<240000&&ROUTES[v[h].r])asks.set(h,v[h]);else F.remove(ref(`ask/${me()}/${h}`)).catch(()=>{});
    for(const[h,q]of asks)if(!old.has(h)||old.get(h).t!==q.t){seenAsk=S.time;fx.phone();toast(clip(q.n),q.s?`wants to race you for ${am(q.s)}`:'wants to race you',5,true)}redraw()},e=>{dead=true;console.warn('races',e.message);redraw()})});
const stop=()=>{if(out){out();out=null}live=null};
function watch(h){stop();const u=io.F.onValue(ref('race/'+h),s=>{const v=s.val(),j=J.cur&&J.cur.def===RACE&&!J.cur.solo?J.cur:null;
    if(!v){if(j&&j.h===h&&!j.over){const l=board().filter(q=>q.u!==me()&&q.u!==h&&!q.x);if(j.fin)return;if(!l.length)won(j,'Everybody else left the race');else{j.over=1;pay(j.s,'The race was cancelled');j.fail('The race was cancelled.')}return}if(lob&&lob.h===h){lob=null;stop();toast('The race was cancelled');redraw()}return}
    const mine=v.p&&v.p[me()];live=v;if(j&&j.h===h&&mine&&j.fin&&!mine.f)mine.f=j.ms;
    if(lob&&lob.h===h){if(!mine){if(h!==me()&&lob.in){lob=null;stop();redraw()}return}lob.in=1;if(v.g){const l=lob;lob=null;launch(l,v)}else redraw()}},()=>{});out=u}
function launch(l,v){const p=Object.entries(v.p).sort((a,b)=>a[1].i-b[1].i||(a[0]<b[0]?-1:1));if(J.cur||S.money<v.s||v.g-now()<-5000){io.F.set(ref(`race/${l.h}/p/${me()}/x`),true).catch(()=>{});stop();return toast('The race started without you')}
  S.heat=0;if(v.s)pay(-v.s,'Your stake');N.fast=true;const o=ref(`race/${l.h}/p/${me()}/x`);if(l.h===me())io.F.onDisconnect(ref('race/'+me())).cancel();io.F.onDisconnect(ref(`race/${l.h}/p/${me()}`)).cancel();io.F.onDisconnect(o).set(true);begin(v.r,{h:l.h,g:v.g,s:v.s,pot:v.s*p.length,slot:p.findIndex(q=>q[0]===me())})}
async function open(r){if(!ok())return;const s=STAKES[pick];if(S.money<s)return toast('Not enough money');stop();lob={h:me(),r,s,sent:new Set()};try{await io.F.set(ref('race/'+me()),{n:nick(),r,s,t:Math.round(now()-500),p:{[me()]:{n:nick(),i:0}}});io.F.onDisconnect(ref('race/'+me())).remove();watch(me())}catch(e){lob=null;console.warn('race',e.message);toast('Races with players are not switched on yet')}lobby()}
function invite(f){lob.sent.add(f);io.F.set(ref(`ask/${f}/${me()}`),{n:nick(),r:lob.r,s:lob.s,t:TS()}).catch(()=>{lob&&lob.sent.delete(f);toast('That did not work','Try again later');redraw()});lobby()}
const drop=h=>{asks.delete(h);io.F.remove(ref(`ask/${me()}/${h}`)).catch(()=>{})};
export async function accept(h){const q=asks.get(h);if(!q||!ok())return;if(S.money<q.s)return toast('Not enough money');drop(h);const v=(await io.F.get(ref('race/'+h))).val();if(!v||v.g)return toast('That race is already over');const p=v.p||{},u=new Set(Object.values(p).map(x=>x.i));if(Object.keys(p).length>=4)return toast('That race is full');if(lob)leave();let i=0;while(u.has(i))i++;lob={h,r:v.r,s:v.s,sent:new Set()};
  try{await io.F.set(ref(`race/${h}/p/${me()}`),{n:nick(),i:Math.min(3,i)});io.F.onDisconnect(ref(`race/${h}/p/${me()}`)).remove();watch(h);toast('You are in the race','Waiting for the start')}catch{lob=null;toast('That did not work','Try again later')}redraw()}
export function leave(){if(!lob)return;const h=lob.h,p=h===me()?'race/'+h:`race/${h}/p/${me()}`;lob=null;stop();io.F.onDisconnect(ref(p)).cancel();io.F.remove(ref(p)).catch(()=>{})}
const fire=()=>{if(!ok())return;io.F.set(ref(`race/${me()}/g`),Math.round(now()+9000)).catch(()=>toast('That did not work','Try again later'))};
// ---- the phone
const shown=()=>$('phone').hidden?'':$('pbody').dataset.v||'',sheet=(v,t,f)=>{fill('p',t,f);$('pbody').dataset.v=v},redraw=()=>{const v=shown();if(v==='races')races();else if(v==='lobby')lobby();else if(v==='home')home()};
export const summary=()=>{const q=[...asks.values()][0];return lob?'Waiting for the start':J.cur&&J.cur.def===RACE?'You are in a race':q?`${clip(q.n)} wants to race you`:'Against the clock or other players'};
export function races(){sheet('races','Races',(row,note)=>{row('Back','','Contacts',()=>{home();return'keep'});if(J.cur&&J.cur.def===RACE)row('You are in a race',ROUTES[J.cur.r].n,'Leave',()=>{J.cur.fail('You left the race.');return'x'});if(lob)row(ROUTES[lob.r].n,'Waiting for the start','Open',()=>{lobby();return'keep'});
  for(const[h,q]of asks){row(`${clip(q.n)} wants to race you`,`${ROUTES[q.r].n}. ${q.s?`Stake ${am(q.s)}`:'No money'}`,'Accept',()=>{accept(h).then(()=>lob&&lobby());return'keep'},S.money<q.s);row('Say no',clip(q.n),'Decline',()=>{drop(h)})}
  ROUTES.forEach((R,i)=>{track(i);row(R.n,`${(R.L/1000).toFixed(1)} km. ${save.best[i]?`Best ${clock(save.best[i])}`:'No time yet'}`,'Open',()=>{one(i);return'keep'})})})}
function one(r){const R=track(r);sheet('route',R.n,(row,note)=>{row('Back','','Races',()=>{races();return'keep'});row('Against the clock',save.best[r]?`Best ${clock(save.best[r])}`:'Your first time pays a prize','Start',()=>{solo(r);return'keep'},!!J.cur);
  if(!N.on)note('Races with other players need a connection.');else if(dead)note('Races with players are not switched on yet');else{row('Stake','Everybody puts in the same. The winner takes it all.',STAKES[pick]?am(STAKES[pick]):'No money',()=>{pick=(pick+1)%STAKES.length});row('Race other players','Up to four drivers','Invite',()=>{open(r);return'keep'},!!J.cur||S.money<STAKES[pick]);table(r)}})}
function table(r){const b=$('pbody'),p=t=>{const d=document.createElement('p');d.className='note';d.textContent=t;b.append(d);return d};io.F.get(io.F.query(ref('best/'+r),io.F.orderByChild('t'),io.F.limitToFirst(10))).then(s=>{if(shown()!=='route'||$('ptitle').dataset.r!==String(r))return;b.querySelectorAll('.note.bt').forEach(e=>e.remove());const l=[];s.forEach(c=>{l.push([c.key,c.val()])});row0(b,l.length?'Best times in the city':'Nobody has a time here yet');l.forEach(([u,v],i)=>{const d=p(`${i+1}. ${clip(v.n)}  ${clock(v.t)}  ${TYPES[v.c]?TYPES[v.c].name:''}`);d.classList.add('bt');if(u===me())d.style.fontWeight=700})}).catch(()=>{});$('ptitle').dataset.r=r}
const row0=(b,t)=>{const d=document.createElement('p');d.className='note bt';d.textContent=api.tr(t);b.append(d)};
function lobby(){if(!lob)return races();sheet('lobby',ROUTES[lob.r].n,(row,note)=>{const p=Object.entries(live&&live.p||{}),host=lob.h===me();row(host?'Cancel the race':'Leave the race',lob.s?`Stake ${am(lob.s)}`:'No money','Leave',()=>{leave();races();return'keep'});
  if(host)row('Start the race',p.length>1?`${p.length} drivers are ready`:'Wait until somebody accepts','Start',()=>{fire();return'keep'},p.length<2);else note('The race starts when the host is ready.');note('Drivers');for(const[u,q]of p)row(clip(q.n),u===lob.h?'Host':'Ready','Ready',()=>'keep',true);
  if(!host)return;const l=new Map();for(const q of N.players.values())l.set(q.uid,[q.n,'Close to you']);for(const[f,n]of friendsOn())l.set(f,[n,'Friend, online now']);for(const[u]of p)l.delete(u);if(l.size)note('Invite');else note('No friends online and nobody close to you.');for(const[f,[n,s]]of l)row(clip(n),s,lob.sent.has(f)?'Sent':'Invite',()=>{invite(f);return'keep'},lob.sent.has(f))})}
export const initRaces=a=>api=a,racing=()=>!!J.cur&&J.cur.def===RACE&&!J.cur.solo;
// a fresh invitation can be answered without opening the phone
export function prompt(){if(J.cur||lob||J.prompt||S.time-seenAsk>25||!asks.size)return;const[h,q]=[...asks].at(-1);J.prompt={t:`Race ${clip(q.n)}: ${q.s?am(q.s):'No money'}`,f:()=>accept(h)}}
