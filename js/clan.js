// Gangs made by players: a name, a colour, a shared bank, a private chat, and friends who are paid when they ride along.
// On the server: gang/<id> {n name, c colour, b leader, t made, l level, m bank, u:{<player>:{n,t}}} everybody can read;
// gof/<player> the gang of a player, ginv/<player>/<id> an invitation. Only members read gtalk/<id> (chat), gpos/<id> (places) and gev/<id> (calls and shared pay).
import {S} from './sim.js';
import {clamp,damp} from './core.js';
import {N,hooks,ticks,relabel} from './net.js';
import {save,persist,pay,J,setWay} from './missions.js';
import {toast,banner,map} from './hud.js';
import {home} from './phone.js';
import * as SOC from './social.js';
import * as BZ from './biz.js';
import {fx} from './audio.js';
import {tr} from './lang.js';
export const COL=['#d81b60','#7b3fe4','#0a86ad','#b87800','#2f8a3a','#c8501e','#66707c','#232936'],COST=5000,UP=[0,20000,60000,150000,400000],ROOM=[0,4,6,8,10,12],SHARE=[0,.5,.6,.7,.8,1],NEAR=200;
const L=new Map(),M=new Map(),INV=new Map(),P=new Map();let io,st='wait',gid=null,subs=[],last=null,sendT=0,put='',callT=-99,draft={n:'',c:0},sure='',busy=false;
const me=()=>N.uid,my=()=>gid?L.get(gid):null,ref=p=>io.ref(p),TS=()=>io.F.serverTimestamp(),cap=()=>(S.name||'Player').slice(0,16),clip=(s,n)=>String(s??'').slice(0,n),boss=()=>my()?.b===me(),am=BZ.am;
const lv=g=>clamp(g.l|0,1,5),size=g=>Object.keys(g.u||{}).length,shown=()=>SOC.shown(),up=o=>io.F.update(io.ref(''),o),fail=e=>{console.warn('gang',e&&e.message);toast('That did not work','Try again later')};
export const mates=()=>{const g=my();return g?Object.keys(g.u).filter(u=>u!==me()):[]},isMate=u=>!!gid&&u!==me()&&M.get(u)===gid,of=u=>L.get(M.get(u)),color=g=>COL[g.c]||COL[0];
S.mate=isMate;S.gang=u=>{const g=of(u);return g?{n:clip(g.n,20),c:color(g)}:null};
const unread=()=>!!(gid&&last&&last.f!==me()&&last.t>(save.gseen||0));
SOC.more.count=()=>INV.size*(gid?0:1)+(unread()?1:0);
const redraw=()=>{SOC.badge();const v=shown();if(v==='gang')sheet();else if(v==='ginv')inviter();else if(v==='home')home();else if(v==='chat')SOC.head()};
hooks.push(x=>{io=x;const F=io.F,on=(p,f)=>F.onValue(ref(p),s=>f(s.val()||{}),e=>{console.warn('gang',e.message);st='off';redraw()});let ptr=null,ready=false;
  const settle=()=>{if(!ready)return;const g=ptr&&L.get(ptr),inn=!!(g&&g.u&&g.u[me()]),was=gid;
    if(inn&&gid!==ptr){gid=ptr;listen()}else if(!inn&&gid){mute();gid=null;if(ptr&&!leaving)toast('You are no longer in the gang','',4)}
    if(ptr&&!inn){const k=ptr;ptr=null;F.remove(ref('gof/'+me())).catch(()=>{ptr=k})}
    if(gid){const q=my().u[me()];if(q.n!==cap())F.set(ref(`gang/${gid}/u/${me()}/n`),cap()).catch(()=>{})}if(was!==gid)sure=''};
  on('gang',v=>{const old=my()?{...my().u}:null,look=k=>{const g=L.get(k);return g?g.n+g.c+Object.keys(g.u||{}).sort():''},was=new Map([...L.keys()].map(k=>[k,look(k)]));L.clear();M.clear();for(const k in v){const g=v[k];if(!g||!g.u)continue;L.set(k,g);for(const u in g.u)M.set(u,k)}
    ready=true;st='on';settle();if(old&&my())for(const u in my().u)if(!old[u]&&u!==me()){toast(clip(my().u[u].n,16),tr('joined your gang'),4,true);fx.coin()}
    if([...L.keys()].some(k=>look(k)!==was.get(k))||[...was.keys()].some(k=>!L.has(k))){BZ.repaint();relabel()}redraw()});
  F.onValue(ref('gof/'+me()),s=>{ptr=s.val();settle();redraw()},()=>{st='off';redraw()});
  let first=true;on('ginv/'+me(),v=>{const was=new Set(INV.keys());INV.clear();for(const k in v)if(!SOC.blocked(v[k].f))INV.set(k,v[k]);for(const[k,q]of INV)if(!was.has(k)&&!gid){if(!first||INV.size===1){toast(clip(q.w,16),tr('invites you to a gang')+': '+clip(q.n,20),5,true);fx.phone()}}first=false;redraw()})});
function mute(){for(const f of subs)f();subs=[];P.clear();last=null;S.mateBlips=[];put=''}
function listen(){mute();const F=io.F,g=gid,bad=()=>{};
  subs.push(F.onValue(F.query(ref('gtalk/'+g),F.limitToLast(1)),s=>{s.forEach(c=>{const m=c.val(),neu=!last||m.t>last.t;last=m;if(SOC.blocked(m.f))last=null;else if(SOC.talking()===g)seen();else if(neu&&unread()){toast(clip(m.n,16),clip(m.x,90),4,true);fx.phone()}});redraw()},bad),
    F.onValue(ref('gpos/'+g),s=>{const v=s.val()||{};for(const u of[...P.keys()])if(!v[u])P.delete(u);for(const u in v){if(u===me())continue;try{const[x,z]=JSON.parse(v[u]);if(!Number.isFinite(x+z))continue;const q=P.get(u);if(q&&Math.hypot(q.tx-x,q.tz-z)<400){q.tx=x;q.tz=z}else P.set(u,{x,z,tx:x,tz:z})}catch{}}},bad),
    F.onChildAdded(F.query(ref('gev/'+g),F.orderByChild('t'),F.startAt(Math.round(io.now()))),s=>got(s.val()),bad))}
const seen=()=>{if(last&&last.t>(save.gseen||0)){save.gseen=last.t;persist();SOC.badge()}};
// ---- calls and shared pay
const send=(k,o)=>{if(!gid||!N.on||!mates().some(u=>N.names.has(u)))return false;const p=S.player,r=io.F.push(ref('gev/'+gid),{f:me(),n:cap(),k,x:Math.round(p.x),z:Math.round(p.z),t:TS(),...o});r.then(()=>setTimeout(()=>io.F.remove(r).catch(()=>{}),20000),()=>{});return true};
const way=(x,z)=>{if(J.goal)return false;map.way=null;setWay(x,z);return true};
function got(e){if(!e||e.f===me()||!isMate(e.f)||SOC.blocked(e.f))return;const n=clip(e.n,16);
  if(e.k==='job'){if(Math.hypot(S.player.x-e.x,S.player.z-e.z)>NEAR||S.hp<=0)return;const s=Math.round(clamp(e.a||0,0,60000)*SHARE[lv(my())]);if(s>0){pay(s);toast('+'+am(s),tr('Your share from')+' '+n,5,true)}return}
  fx.phone();const w=way(e.x,e.z);toast(n+' '+tr(e.k==='biz'?'is losing a business':'needs help'),tr(w?'The route is on your map':'Finish your job first'),6,true)}
export function call(){if(S.time-callT<20)return toast('You called just now','Give them a moment');if(send('help')){callT=S.time;fx.phone();toast('Your gang is called','They see the way to you')}else toast('Nobody from your gang is online')}
S.on.paid=a=>{a=Math.round(a);if(a>0&&gid)send('job',{a:Math.min(60000,a)})};S.on.attacked=q=>{const D=BZ.door(q);send('biz',{x:Math.round(D.x),z:Math.round(D.z),q:q.name.slice(0,60)})};
// ---- where the others are, on both maps
ticks.push(dt=>{const o=[],g=my();if(g){const c=color(g);for(const u of mates()){if(!N.names.has(u))continue;const near=N.players.get(u);let q=near;if(!q){q=P.get(u);if(!q)continue;q.x=damp(q.x,q.tx,1.2,dt);q.z=damp(q.z,q.tz,1.2,dt)}const n=clip(g.u[u].n,16);o.push({x:q.x,z:q.z,c,t:(n||'?')[0].toUpperCase(),n,u,pin:true})}
    if(N.link&&!N.paused&&(sendT-=dt)<0){sendT=2.5;if(mates().some(u=>N.names.has(u))){const p=S.player,v=JSON.stringify([Math.round(p.x),Math.round(p.z)]);if(v!==put){const r=ref(`gpos/${gid}/${me()}`);if(!put)io.F.onDisconnect(r).remove();put=v;io.F.set(r,v).catch(()=>{})}}}}else if(!N.link)put='';S.mateBlips=o});
// ---- actions
let leaving=false;const once=async f=>{if(busy)return;busy=true;try{await f()}catch(e){fail(e)}finally{busy=false;redraw()}};
const make=()=>once(async()=>{const n=draft.n.replace(/\s+/g,' ').trim().slice(0,20);if(n.length<2)return toast('Write a name first','Two letters or more');if([...L.values()].some(g=>g.n.toLowerCase()===n.toLowerCase()))return toast('This name is taken','Choose another one');if(S.money<COST)return toast('Not enough money',am(COST)+' needed');
  const k=io.F.push(ref('gang')).key;await up({['gang/'+k]:{n,c:draft.c,b:me(),t:TS(),l:1,m:0,u:{[me()]:{n:cap(),t:TS()}}},['gof/'+me()]:k});S.money-=COST;persist();fx.win();draft.n='';banner('Your gang is ready','Now invite your friends',true);sheet()});
const join=k=>once(async()=>{const g=L.get(k);if(!g){INV.delete(k);io.F.remove(ref(`ginv/${me()}/${k}`)).catch(()=>{});return toast('This gang does not exist any more')}if(size(g)>=ROOM[lv(g)])return toast('This gang is full','The leader can raise its level');await up({[`gang/${k}/u/${me()}`]:{n:cap(),t:TS()},['gof/'+me()]:k,[`ginv/${me()}/${k}`]:null});fx.win();banner('You are in',clip(g.n,20),true)});
const refuse=k=>io.F.remove(ref(`ginv/${me()}/${k}`)).catch(fail);
const SENT=new Set(),invite=f=>once(async()=>{const g=my();await io.F.set(ref(`ginv/${f}/${gid}`),{n:g.n,c:g.c,f:me(),w:cap(),t:TS()});SENT.add(f);fx.check()});
const give=a=>once(async()=>{if(S.money<a)return toast('Not enough money');S.money-=a;persist();try{const r=await io.F.runTransaction(ref(`gang/${gid}/m`),m=>m==null?m:m+a);if(!r.committed||r.snapshot.val()==null)throw Error('bank')}catch(e){S.money+=a;persist();throw e}fx.coin()});
const draw=()=>once(async()=>{let had=0;const r=await io.F.runTransaction(ref(`gang/${gid}/m`),m=>{had=m||0;return m?0:m});if(r.committed&&had>0)pay(had,'From the gang bank')});
const raise=()=>once(async()=>{const g=my(),l=lv(g);await up({[`gang/${gid}/l`]:l+1,[`gang/${gid}/m`]:g.m-UP[l]});fx.win();banner('Gang level '+(l+1),'',true)});
const out=()=>once(async()=>{const g=my(),k=gid,m=me(),rest=Object.entries(g.u).filter(([u])=>u!==m).sort((a,b)=>a[1].t-b[1].t);leaving=true;try{if(!rest.length){const had=g.m||0;await up({['gang/'+k]:null,['gof/'+m]:null,['gtalk/'+k]:null,['gpos/'+k]:null,['gev/'+k]:null});if(had)pay(had,'From the gang bank')}
    else await up({...(g.b===m?{[`gang/${k}/b`]:rest[0][0]}:{}),[`gang/${k}/u/${m}`]:null,['gof/'+m]:null,[`gpos/${k}/${m}`]:null});toast('You left the gang')}finally{leaving=false}});
const kick=u=>once(()=>io.F.remove(ref(`gang/${gid}/u/${u}`))),lead=u=>once(()=>io.F.set(ref(`gang/${gid}/b`),u));
// ---- sheets
const el=SOC.el,paints=(c,f)=>{const w=el('div',null,'gcol');COL.forEach((k,i)=>{const b=el('button');b.type='button';b.style.background=k;b.setAttribute('aria-label',`${tr('Colour')} ${i+1}`);b.setAttribute('aria-pressed',i===c);b.onclick=()=>f(i);w.append(b)});return w};
const crest=g=>{const i=el('i',(g.n||'?')[0].toUpperCase(),'ava crest');i.style.background=color(g);return i};
export const summary=()=>{const g=my();if(!g)return INV.size?'You have an invitation':'Make a gang with your friends';if(unread())return'New messages';return`${size(g)} members, ${mates().filter(u=>N.names.has(u)).length+1} online`};
const table=()=>{const c=new Map();for(const q of BZ.owned()){const g=BZ.get(q),u=g.o===0?me():g.o===5?g.u:0,k=u&&M.get(u);if(k)c.set(k,(c.get(k)||0)+1)}return[...L].map(([k,g])=>[k,g,c.get(k)||0]).sort((a,b)=>b[2]-a[2]||a[1].t-b[1].t)};
export function sheet(){SOC.closed();SOC.sheet('gang','Gang',(row,note)=>{row('Back','','Contacts',()=>{home();return'keep'});if(!N.on)return note('You play alone for now. The game keeps trying to connect.');if(st!=='on')return note(st==='off'?'Gangs are not switched on yet.':'Connecting');
  const g=my(),b=document.getElementById('pbody'),R=table();
  if(!g){for(const[k,q]of INV){SOC.line(q.f,clip(q.n,20),tr('Invitation from')+' '+clip(q.w,16),[['Join',()=>join(k)],['Decline',()=>refuse(k),0,1]],1)}
    note('Friends in one gang share a colour, a chat and a bank, see each other on the map and cannot hurt each other.');
    const f=el('form',null,'gnew'),i=el('input'),go=el('button',`${tr('Make a gang')}: ${am(COST)}`);i.id='gname';i.maxLength=20;i.autocomplete='off';i.placeholder=tr('Name of your gang');i.setAttribute('aria-label',i.placeholder);i.value=draft.n;i.oninput=()=>draft.n=i.value;i.onkeydown=i.onkeyup=e=>{if(e.key!=='Escape')e.stopPropagation()};const pick=()=>paints(draft.c,k=>{draft.c=k;w.replaceWith(w=pick())});let w=pick();f.append(i,w,go);f.onsubmit=e=>{e.preventDefault();make()};b.append(f)}
  else{const l=lv(g),n=size(g),on=mates().filter(u=>N.names.has(u)).length,d=row(clip(g.n,20),`Level ${l}, ${n} of ${ROOM[l]} members`,'Chat',()=>{talk();return'keep'});d.firstChild.firstChild.textContent=clip(g.n,20);d.prepend(crest(g));if(unread())d.children[1].lastChild.replaceWith(el('span',clip(last.x,60),'hot'));
    row('Call the gang','They get a route to you','Call',()=>{call();return'x'},!on);row('Invite a friend',n<ROOM[l]?'Friends from your phone can join':'The gang is full','Invite',()=>{inviter();return'keep'},n>=ROOM[l]);
    for(const[u,q]of Object.entries(g.u).sort((a,c)=>(c[0]===g.b)-(a[0]===g.b)||a[1].t-c[1].t)){const o=S.mateBlips?.find(m=>m.u===u),far=o&&Math.hypot(o.x-S.player.x,o.z-S.player.z),btn=[];if(o)btn.push(['Route',()=>{if(way(o.x,o.z))document.getElementById('px').click();else toast('Finish your job first')}]);if(boss()&&u!==me()){btn.push(['Make leader',()=>lead(u),0,1]);const s=sure===u;btn.push([s?'Press again':'Remove',()=>{if(s){sure='';kick(u)}else{sure=u;sheet()}},0,1])}
      SOC.line(u,clip(q.n,16),[u===me()?tr('You'):'',u===g.b?tr('Leader'):'',u===me()?'':far!=null?(far<950?`${Math.round(far/10)*10} ${tr('m')}`:`${(far/1000).toFixed(1)} ${tr('km')}`):tr(N.names.has(u)?'Online now':'Offline')].filter(Boolean).join(', '),btn)}
    note(`Mates within ${NEAR} metres get ${Math.round(SHARE[l]*100)}% of what you earn from a job or a takeover, and you get the same from them. Nobody loses money.`);
    row('Gang bank',am(g.m||0),boss()?'Take all':'',()=>{draw();return'keep'},!boss()||!g.m);if(!boss())b.lastChild.lastChild.remove();for(const a of[1000,10000])row('Put money in','',am(a),()=>{give(a);return'keep'},S.money<a);
    if(l<5)row(`Raise to level ${l+1}`,`${ROOM[l+1]} members, and mates get ${Math.round(SHARE[l+1]*100)}%`,am(UP[l]),()=>{raise();return'keep'},!boss()||(g.m||0)<UP[l]);if(l<5)note('The leader pays for levels from the gang bank.');
    if(boss()){note('Gang colour');b.append(paints(g.c,k=>once(()=>io.F.set(ref(`gang/${gid}/c`),k))))}
    row(n>1?'Leave the gang':'Close the gang',n>1?boss()?'The oldest member becomes the leader':'You can come back with a new invitation':'The bank goes back to you',sure==='out'?'Press again':'Leave',()=>{if(sure==='out'){sure='';out()}else{sure='out';sheet()}return'keep'})}
  if(R.length){note('Strongest gangs');R.slice(0,10).forEach(([k,q,c],i)=>{const d=el('div'),p=el('p');p.append(el('b',`${i+1}. ${clip(q.n,20)}`),el('span',tr(`${c} businesses, ${size(q)} members`)));if(k===gid)p.className='mine';d.append(crest(q),p);b.append(d)})}})}
function inviter(){SOC.closed();SOC.sheet('ginv','Invite a friend',(row,note)=>{row('Back','','Gang',()=>{sheet();return'keep'});if(!my())return note('You are no longer in the gang');const l=SOC.friendsAll().sort((a,b)=>N.names.has(b[0])-N.names.has(a[0]));if(!l.length){note('First add your friends: open Friends on the phone.');row('Friends','Add players and chat with them','Open',()=>{SOC.friends();return'keep'})}
  for(const[f,n]of l){const k=M.get(f);SOC.line(f,n,tr(k===gid?'Already in your gang':k?'In another gang':N.names.has(f)?'Online now':'Offline'),k?[]:[[SENT.has(f)?'Sent':'Invite',()=>invite(f),SENT.has(f)]])}})}
export function talk(){const g=my();if(!g)return sheet();SOC.room({g:gid,path:'gtalk/'+gid,name:()=>clip(my()?.n,20),ava:crest(g),sub:()=>tr(`${mates().filter(u=>N.names.has(u)).length+1} online`),on:()=>false,back:sheet,who:true,hide:m=>SOC.blocked(m.f),seen,send:(k,x)=>({[`gtalk/${gid}/${k}`]:{f:me(),n:cap(),x,t:TS()}})})}
