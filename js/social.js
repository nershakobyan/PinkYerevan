// Friends and private chat, inside the phone.
// On the server: req/<to>/<from> asks, friends/<owner>/<friend> is one side of a friendship (n name, t since, m and x last
// message from that friend, r read until), chat/<a>/<b>/m holds the messages of one pair, block/<owner>/<player> stops requests.
import {S} from './sim.js';
import {N,hooks} from './net.js';
import {fill,home} from './phone.js';
import {toast,$} from './hud.js';
import {fx} from './audio.js';
import {tr} from './lang.js';
const FR=new Map(),RQ=new Map(),BL=new Map(),SENT=new Set(),MAX=100,LEN=200;let io,st='wait',first=true,fresh=null,talk=null,lastSend=0,filter='';
const ref=p=>io.ref(p),me=()=>N.uid,name=()=>(S.name||'Player').slice(0,16),clip=(s,n)=>String(s??'').slice(0,n),TS=()=>io.F.serverTimestamp();
const pair=f=>me()<f?`chat/${me()}/${f}`:`chat/${f}/${me()}`,isOn=f=>N.names.has(f),nm=(f,q)=>clip(N.names.get(f)||q.n,16)||'?',unread=q=>(q.m||0)>(q.r||0);
export const more={count:()=>0};
const count=()=>{let c=RQ.size+more.count();for(const q of FR.values())if(unread(q))c++;return c};
export const shown=()=>$('phone').hidden?'':$('pbody').dataset.v||'';
export function badge(){const c=count(),b=$('phoneb');b.classList.toggle('new',c>0);b.dataset.n=c>9?'9+':c}
const change=()=>{badge();const v=shown();if(v==='friends')friends();else if(v==='add')adder();else if(v==='home')home();else if(v==='chat'&&talk&&talk.f&&!FR.has(talk.f)){leave();friends()}else if(v==='chat')head()};
hooks.push(x=>{io=x;const F=io.F,on=(p,f)=>F.onValue(ref(p),s=>f(s.val()||{}),e=>{console.warn('friends',e.message);st='off';change()});
  on('friends/'+me(),v=>{st='on';const was=new Map(FR);FR.clear();for(const f in v)FR.set(f,v[f]);
    if(first){first=false;let c=0;for(const q of FR.values())if(unread(q))c++;if(c)setTimeout(()=>toast('You have new messages','Open Friends on your phone',4),4500)}
    else for(const[f,q]of FR){const o=was.get(f);if(!o){SENT.delete(f);toast(nm(f,q),tr('is now your friend'),4,true);fx.coin()}else if((q.m||0)>(o.m||0)){if(shown()==='chat'&&talk&&talk.f===f)continue;fresh={f,t:Date.now()};toast(nm(f,q),clip(q.x,90),5,true);fx.phone()}}
    if(talk&&shown()==='chat')seen(talk.f);change()});
  let r0=true;on('req/'+me(),v=>{const was=new Set(RQ.keys());RQ.clear();for(const f in v)if(!BL.has(f)&&!FR.has(f))RQ.set(f,v[f]);for(const[f,q]of RQ)if(!was.has(f)){if(SENT.has(f)){accept(f);continue}if(!r0||RQ.size===1){toast(nm(f,q),tr('wants to be your friend'),5,true);fx.phone()}}r0=false;change()});
  on('block/'+me(),v=>{BL.clear();for(const f in v){BL.set(f,v[f]);RQ.delete(f)}change()})});
export const friendsAll=()=>[...FR].map(([f,q])=>[f,nm(f,q)]);
export const friendsOn=()=>[...FR].filter(([f])=>isOn(f)).map(([f,q])=>[f,nm(f,q)]);
// ---- actions
const fail=e=>{console.warn('friends',e.message);toast('That did not work','Try again later')};
function ask(f){if(FR.size>=MAX)return toast('Your friends list is full');if(RQ.has(f))return accept(f);SENT.add(f);io.F.set(ref(`req/${f}/${me()}`),{n:name(),t:TS()}).catch(e=>{
  // refused: they may have asked first, or an older request is still waiting
  io.F.get(ref(`req/${f}/${me()}`)).then(s=>{if(!s.exists()){SENT.delete(f);change();fail(e)}}).catch(()=>{SENT.delete(f);change();fail(e)})});change()}
function accept(f){const q=RQ.get(f);if(!q)return;const t=TS();io.F.update(io.ref(''),{[`friends/${me()}/${f}`]:{n:clip(q.n,16),t},[`friends/${f}/${me()}`]:{n:name(),t},[`req/${me()}/${f}`]:null}).catch(fail)}
const decline=f=>io.F.remove(ref(`req/${me()}/${f}`)).catch(fail),drop=f=>({[`friends/${me()}/${f}`]:null,[`friends/${f}/${me()}`]:null});
const unfriend=f=>io.F.update(io.ref(''),drop(f)).catch(fail),block=(f,n)=>io.F.update(io.ref(''),{...drop(f),[`req/${me()}/${f}`]:null,[`block/${me()}/${f}`]:clip(n,16)||'?'}).catch(fail);
const seen=f=>{const q=FR.get(f);if(q&&unread(q))io.F.set(ref(`friends/${me()}/${f}/r`),q.m).catch(()=>{})};
// ---- small pieces. Names and messages are written by players: always plain text, never translated
export const el=(t,x,c)=>{const e=document.createElement(t);if(x!=null)e.textContent=x;if(c)e.className=c;return e};
const face=(f,n)=>{const e=el('i',(n||'?')[0].toUpperCase(),'ava'+(isOn(f)?' on':''));let h=0;for(const c of f)h=h*31+c.charCodeAt(0)|0;e.style.background=['#8f1f33','#2f6f73','#6b3fa0','#b06a1f','#3d4f9e','#5c6b4a'][Math.abs(h)%6];return e};
export const blocked=f=>BL.has(f),talking=()=>shown()==='chat'&&talk?talk.g:null;
export const line=(f,n,sub,btns,hot)=>{const d=el('div'),p=el('p'),w=el('div',null,'two');p.append(el('b',n),el('span',sub,hot?'hot':''));for(const[t,fn,off,soft]of btns){const b=el('button',tr(t),soft?'soft':'');b.type='button';b.disabled=!!off;b.onclick=fn;w.append(b)}d.append(face(f,n),p,w);if(btns.length>1||btns[0]&&btns[0][3])d.className='tall';$('pbody').append(d)};
export const sheet=(v,title,build)=>{const old=$('phone').querySelector('.sheet').scrollTop,same=shown()===v;fill('p',title,build);$('pbody').dataset.v=v;if(same)$('phone').querySelector('.sheet').scrollTop=old};
const off=note=>{if(!N.on){note('You play alone for now. The game keeps trying to connect.');return true}if(st==='off'){note('Friends and chat are not switched on yet.');return true}if(st==='wait'){note('Connecting');return true}};
// ---- sheets
export const summary=()=>{const c=[...FR.values()].filter(unread).length;return RQ.size?`${RQ.size} friend requests`:c?`${c} new messages`:FR.size?`${FR.size} friends, ${[...FR.keys()].filter(isOn).length} online`:'Add players and chat with them'};
export function friends(){leave();sheet('friends','Friends',(row,note)=>{row('Back','','Contacts',()=>{home();return'keep'});if(off(note))return;
  row('Add a friend',`${Math.max(0,N.names.size-(N.names.has(me())?1:0))} other players online`,'Find',()=>{filter='';adder();return'keep'});
  for(const[f,q]of RQ)line(f,nm(f,q),tr('wants to be your friend'),[['Accept',()=>accept(f)],['Decline',()=>decline(f),0,1],['Block',()=>block(f,nm(f,q)),0,1]],1);
  const l=[...FR].sort((a,b)=>unread(b[1])-unread(a[1])||isOn(b[0])-isOn(a[0])||(b[1].m||0)-(a[1].m||0));if(!l.length&&!RQ.size)note('No friends yet. Find a player who is online and send a request.');
  for(const[f,q]of l)line(f,nm(f,q),unread(q)?clip(q.x,60):tr(isOn(f)?'Online now':'Offline'),[['Chat',()=>chat(f)]],unread(q));
  if(BL.size){note('Blocked players');for(const[f,n]of BL)line(f,clip(n,16),tr('Cannot write to you'),[['Unblock',()=>io.F.remove(ref(`block/${me()}/${f}`)).catch(fail),0,1]])}
  if(!N.google)note('Tip: save your progress with Google, and your friends stay with you on every device.')})}
export function adder(){leave();const act=document.activeElement,typing=act&&act.id==='ffind';sheet('add','Add a friend',(row,note)=>{row('Back','','Friends',()=>{friends();return'keep'});if(off(note))return;
  const near=N.players,l=[...N.names].filter(([f])=>f!==me()&&!FR.has(f)&&!BL.has(f)),key=filter.trim().toLowerCase();if(!l.length){note('Nobody else is online right now. Send your friend the game link and try again.');return}
  if(l.length>6||filter){const i=el('input');i.id='ffind';i.type='search';i.placeholder=tr('Find by name');i.setAttribute('aria-label',i.placeholder);i.value=filter;i.maxLength=16;i.autocomplete='off';i.oninput=()=>{filter=i.value;adder()};$('pbody').append(i);if(typing){i.focus();i.setSelectionRange(99,99)}}
  l.filter(([,n])=>!key||String(n).toLowerCase().includes(key)).sort((a,b)=>near.has(b[0])-near.has(a[0])||String(a[1]).localeCompare(String(b[1]))).slice(0,50).forEach(([f,n])=>line(f,clip(n,16),tr(RQ.has(f)?'wants to be your friend':near.has(f)?'Close to you':'Online now'),[RQ.has(f)?['Accept',()=>accept(f)]:[SENT.has(f)?'Sent':'Add',()=>ask(f),SENT.has(f)]]))})}
// the on-screen keyboard: keep the phone inside the part of the screen that is still visible
const vv=window.visualViewport,fit=()=>{const s=$('phone').style;if(talk&&vv&&vv.scale<1.05){s.top=vv.offsetTop+'px';s.bottom='auto';s.height=vv.height+'px';$('phone').style.setProperty('--vh',vv.height+'px')}else{s.top=s.bottom=s.height='';s.removeProperty('--vh')}};if(vv)for(const e of['resize','scroll'])vv.addEventListener(e,()=>talk&&fit());
const leave=()=>{if(talk){talk.stop();talk=null;fit()}};
export function head(){if(!talk||!talk.se)return;talk.se.textContent=talk.sub();talk.ava.classList.toggle('on',talk.on());talk.ne.textContent=talk.name()}
export function chat(f){const q=FR.get(f);if(!q)return friends();const o=`friends/${f}/${me()}/`;room({f,path:pair(f)+'/m',name:()=>nm(f,FR.get(f)||q),ava:face(f,nm(f,q)),sub:()=>tr(isOn(f)?'Online now':'Offline'),on:()=>isOn(f),back:friends,more:()=>moreOf(f),seen:()=>seen(f),send:(k,x)=>({[`${pair(f)}/m/${k}`]:{f:me(),x,t:TS()},[o+'m']:TS(),[o+'x']:x,[o+'n']:name()})})}
// one chat window, for a friend or for the gang
export function room(r){leave();const T=talk={...r,stop(){}};sheet('chat','Chat',()=>{});const b=$('pbody'),top=el('div',null,'chead'),p=el('p'),bk=el('button',tr('Back'),'soft'),mo=el('button',tr('More'),'soft'),log=el('div',null,'clog'),form=el('form',null,'csend'),inp=el('input'),go=el('button',tr('Send'));
  T.ne=el('b',r.name());T.se=el('span','');p.append(T.ne,T.se);bk.type=mo.type='button';bk.onclick=r.back;mo.onclick=r.more;mo.hidden=!r.more;fit();const ro=new ResizeObserver(()=>{T.h=log.clientHeight;if(T.low!==false)log.scrollTop=log.scrollHeight});ro.observe(log);log.onscroll=()=>T.low=log.scrollHeight-log.scrollTop-log.clientHeight<60||T.h!==log.clientHeight&&T.low;top.append(bk,T.ava,p,mo);log.setAttribute('role','log');inp.type='text';inp.maxLength=LEN;inp.autocomplete='off';inp.enterKeyHint='send';inp.placeholder=tr('Write a message');inp.setAttribute('aria-label',inp.placeholder);
  inp.onkeydown=inp.onkeyup=e=>{if(e.key!=='Escape')e.stopPropagation()};form.append(inp,go);b.replaceChildren(top,log,form);head();
  const draw=v=>{const low=log.scrollHeight-log.scrollTop-log.clientHeight<60||!log.childElementCount;log.replaceChildren();let day='';for(const m of v){if(r.hide&&r.hide(m))continue;const d=new Date(m.t||Date.now()),k=d.toDateString();if(k!==day){day=k;log.append(el('small',d.toLocaleDateString([],{day:'numeric',month:'short'})))}const w=el('div',null,m.f===me()?'mine':'');if(r.who&&m.f!==me())w.append(el('em',clip(m.n,16)));w.append(el('span',clip(m.x,LEN)),el('time',d.toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})));log.append(w)}
    if(!v.length)log.append(el('small',tr('Say hello! Do not share passwords, your address or your phone number.')));if(low)log.scrollTop=log.scrollHeight};
  draw([]);const un=io.F.onValue(io.F.query(ref(r.path),io.F.limitToLast(60)),s=>{const v=[];s.forEach(c=>{v.push(c.val())});draw(v);if(shown()==='chat'&&talk===T)r.seen()},e=>{console.warn('chat',e.message)});T.stop=()=>{un();ro.disconnect()};
  form.onsubmit=e=>{e.preventDefault();const x=inp.value.replace(/\s+/g,' ').trim().slice(0,LEN);if(!x)return;if(Date.now()-lastSend<600)return;lastSend=Date.now();inp.value='';log.scrollTop=log.scrollHeight;const k=io.F.push(ref(r.path)).key;
    io.F.update(io.ref(''),r.send(k,x)).catch(err=>{console.warn('chat',err.message);if(!inp.value)inp.value=x;toast('Message not sent','Try again')});log.scrollTop=log.scrollHeight;inp.focus()};
  r.seen();if(!document.body.classList.contains('touch'))setTimeout(()=>inp.focus(),30)}
function moreOf(f){leave();const q=FR.get(f);if(!q)return friends();const n=nm(f,q);sheet('more','Friend',(row,note)=>{row('Back','','Chat',()=>{chat(f);return'keep'});line(f,n,tr(isOn(f)?'Online now':'Offline'),[]);row('Remove friend','You both stop seeing this chat','Remove',()=>{unfriend(f);friends();return'keep'});row('Block','They cannot write to you or ask again','Block',()=>{block(f,n);friends();return'keep'})})}
// phone opened right after a message arrived: go straight to that chat
export function quick(){if(fresh&&Date.now()-fresh.t<15000&&FR.has(fresh.f)){const f=fresh.f;fresh=null;setTimeout(()=>chat(f),0);return true}return false}
export const closed=leave;
