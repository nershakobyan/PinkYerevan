// Number plates: 23 AS 758. Two digits, two Latin letters, three digits. Every owned car has one; plates taken off a car stay with the player.
import {RX,valid,spaced,paint} from './plateart.js';
import {S} from './sim.js';
import {save,persist} from './missions.js';
import {fx} from './audio.js';
import {tr} from './lang.js';
import {toast} from './hud.js';
import {am} from './biz.js';
export const RANDOM=500,BASE=3000,BEST='00XX000',TOP=1e7,KEEP=24;
const AZ='ABCDEFGHIJKLMNOPQRSTUVWXYZ',LIKE={А:'A',В:'B',Е:'E',К:'K',М:'M',Н:'H',О:'O',Р:'P',С:'C',Т:'T',У:'Y',Х:'X'};
export {valid,spaced};
export const clean=t=>[...String(t).toUpperCase()].map(c=>LIKE[c]||c).join('').replace(/[^A-Z0-9]/g,'').slice(0,7);
// what a plate is worth: plain ones cost the base price, the best one ten million
export function price(n){if(n===BEST)return TOP;const a=n.slice(0,2),l=n.slice(2,4),d=n.slice(4),[x,y,z]=d,s=+d;
  const D=d==='000'?100:x===y&&y===z?40:x==='0'&&y==='0'?15:y==='0'&&z==='0'?8:y-x===1&&z-y===1||x-y===1&&y-z===1?5:x===z?2.5:y===z||x===y?1.6:1;
  const A=a==='00'?8:a[0]===a[1]?3:a==='01'?3:1,L=l==='XX'?4:l[0]===l[1]?3:1,P=a[0]===a[1]&&s%111===0&&s&&a[0]===x?2:1;return Math.min(TOP*.8,Math.round(BASE*D*A*L*P/100)*100)}
const rnd=n=>Math.floor(Math.random()*n);
const owned=()=>[...save.plates,...save.cars.map(t=>save.rig[t]&&save.rig[t].num).filter(Boolean)];
export function random(plain){for(;;){const n=String(rnd(100)).padStart(2,'0')+AZ[rnd(26)]+AZ[rnd(26)]+String(rnd(1000)).padStart(3,'0');if(valid(n)&&!owned().includes(n)&&n!==BEST&&(!plain||price(n)===BASE))return n}}
export const tidy=()=>{save.plates=[...new Set(Array.isArray(save.plates)?save.plates.filter(valid):[])].slice(0,KEEP)};
// ---- one owner per number. On the server: plates/23AS758 = {o: owner, t: last seen}. A number is free again when its owner has not played for 90 days.
const DAY=864e5,STALE=90*DAY,held=new Set();let net=null,running=false,again=false;
const soon=p=>Promise.race([p,new Promise((_,no)=>setTimeout(()=>no(Error('slow')),7000))]),denied=e=>/permission/i.test((e.code||'')+e.message);
const look=async n=>{const r=(await soon(net.F.get(net.ref('plates/'+n)))).val();return!r||net.now()-r.t>STALE?null:r};
// 'free', 'taken', 'mine', 'none' (no shared list: playing alone, or the database rules are older than the game), 'slow'
export async function state(n){if(!net)return'none';try{const r=await look(n);return!r?'free':r.o===net.me()?'mine':'taken'}catch(e){return denied(e)?'none':'slow'}}
// take a number: 'ok', 'taken', 'none', 'slow'
async function claim(n){if(!net)return'none';let r;try{r=await look(n)}catch(e){return denied(e)?'none':'slow'}
  if(r&&r.o!==net.me())return'taken';if(r&&net.now()-r.t<7*DAY){held.add(n);return'ok'}
  let late=false;const w=net.F.set(net.ref('plates/'+n),{o:net.me(),t:net.F.serverTimestamp()});w.then(()=>{if(late&&!owned().includes(n))drop(n)},()=>{});
  try{await soon(w);held.add(n);return'ok'}catch(e){if(denied(e))return'taken';late=true;return'slow'}}
function drop(n){held.delete(n);if(net)return net.F.remove(net.ref('plates/'+n)).catch(()=>{})}
export const releaseAll=()=>soon(Promise.all(owned().map(drop))).catch(()=>{});
async function fresh(plain){for(let i=0;i<12;i++){const n=random(plain),s=await claim(n);if(s!=='taken')return[s,n]}return['slow']}
// register every number the player has. One that somebody else owns is swapped for a new one and paid back
export async function settle(quiet){if(!net)return;if(running){again=true;return}running=true;try{for(const n of owned()){if(held.has(n))continue;const s=await claim(n);if(s==='none'||s==='slow')break;if(s!=='taken')continue;
      const t=save.cars.find(t=>save.rig[t]&&save.rig[t].num===n);if(t){const[f,m]=await fresh(true);if(f!=='ok')break;if(save.rig[t].num!==n)continue;save.rig[t].num=m;if(S.car&&S.car.rg===save.rig[t]){S.car.num=m;net.show(S.car)}}else save.plates=save.plates.filter(q=>q!==n);
      if(!quiet){const p=price(n);S.money+=p;toast(`Another player already has ${spaced(n)}`,`You got ${am(p)} back`,6)}persist()}}finally{running=false}if(again){again=false;return settle(quiet)}}
// plates that go to the market and come from it
export const full=()=>save.plates.length>=KEEP;
export function off(n){save.plates=save.plates.filter(q=>q!==n);persist()}
export function give(n){held.add(n);if(!owned().includes(n))save.plates.push(n);persist()}
export const lost=n=>held.delete(n);
export function online(h){net=h;settle()}
// the old plate goes to the player's own shelf
function put(r,n){const old=r.num;save.plates=save.plates.filter(q=>q!==n);if(old&&old!==n)save.plates.push(old);if(save.plates.length>KEEP){let k=0;save.plates.forEach((q,i)=>{if(price(q)<price(save.plates[k]))k=i});drop(save.plates.splice(k,1)[0])}r.num=n;persist()}
// other plates during a chase: one from the shelf, or a new random one
export async function swapOut(r){if(save.plates.length){put(r,save.plates[0]);return true}if(S.money<RANDOM){toast('Not enough money');return false}const[f,n]=await fresh(true);if(f==='slow'){toast('Not connected','Try again later');return false}S.money-=RANDOM;put(r,n);return true}
export function picture(n,cls=''){const c=document.createElement('canvas');c.width=512;c.height=112;c.className='plate '+cls;c.setAttribute('role','img');c.setAttribute('aria-label',n);paint(c.getContext('2d'),512,112,n);return c}
// the plate counter, used by the garage and the salon. r is the car's record, change() is called after every new plate
export function counter(host,r,change){const box=Object.assign(document.createElement('div'),{className:'plates'});host.append(box);
  const el=(t,o={},...ch)=>{const e=Object.assign(document.createElement(t),o);e.append(...ch);return e},pay=n=>{if(S.money<n){toast('Not enough money');return false}S.money-=n;fx.coin();return true};
  let busy=false,ask=0;const once=async f=>{if(busy)return;busy=true;box.classList.add('wait');try{await f()}finally{busy=false;box.classList.remove('wait')}},no=s=>s==='taken'?toast('Another player has this number'):toast('Not connected','Try again later');
  const draw=(typed='')=>{if(!box.isConnected)return;box.replaceChildren(picture(spaced(r.num),'big'));
    const row=(t,s,b,f)=>{const d=el('div',{className:'prow'},el('p',{},el('b',{textContent:tr(t)}),el('span',{textContent:tr(s)})),el('button',{type:'button',textContent:b,onclick:f}));box.append(d)};
    row('Next random number','You may get lucky',am(RANDOM),()=>once(async()=>{if(S.money<RANDOM){toast('Not enough money');return}const[f,n]=await fresh();if(f==='slow')return no(f);if(!pay(RANDOM)){drop(n);return}put(r,n);const p=price(n);if(p>=BASE*4){fx.win();toast('A rare number!',`It is worth ${am(p)}`,3)}change();draw()}));
    const inp=el('input',{type:'text',maxLength:9,value:typed,placeholder:'23 AS 758',autocomplete:'off',spellcheck:false,id:'pnum'}),buy=el('button',{type:'button'}),note=el('p',{className:'note'});inp.setAttribute('autocapitalize','characters');
    const check=()=>{const id=++ask,n=clean(inp.value),ok=valid(n),mine=owned().includes(n);buy.disabled=!ok||mine;buy.textContent=ok&&!mine?tr('Buy for '+am(price(n))):tr('Buy');note.textContent=tr(mine?'You already have this number':n.length===7&&!ok?RX.test(n)?'This number is not available':'Two digits, two Latin letters, three digits':ok?net?'Checking the number':'Not checked with other players yet':'Two digits, two Latin letters, three digits');if(ok&&!mine&&net)setTimeout(async()=>{if(id!==ask)return;const s=await state(n);if(id!==ask)return;if(s==='taken')buy.disabled=true;note.textContent=tr(s==='taken'?'Another player has this number':s==='none'?'Not checked with other players yet':s==='slow'?'Not connected':price(n)>=TOP?'The best number in the city, and it is free':'This number is free')},300);return n};
    inp.oninput=check;buy.onclick=()=>once(async()=>{const n=clean(inp.value);if(buy.disabled)return;if(S.money<price(n)){toast('Not enough money');return}const s=await claim(n);if(s==='taken'||s==='slow'){no(s);check();return}if(!pay(price(n))){drop(n);return}put(r,n);fx.win();toast('New number',spaced(n),2.4);change();draw()});inp.onkeydown=e=>{e.stopPropagation();if(e.key==='Enter')buy.click();if(e.key==='Escape')inp.blur()};
    box.append(el('label',{className:'cap',htmlFor:'pnum'},el('b',{textContent:tr('Choose your number')}),' ',el('span',{textContent:tr('from '+am(BASE))})),el('div',{className:'pline'},inp,buy),note);
    const chips=el('div',{className:'pchips'});for(const n of[BEST,'77AM777','01AA001','10YR010']){if(owned().includes(n))continue;chips.append(el('button',{type:'button',onclick:()=>{inp.value=spaced(n);check()}},el('b',{textContent:spaced(n)}),el('span',{textContent:am(price(n))})))}box.append(chips);
    if(save.plates.length){box.append(el('p',{className:'cap'},el('b',{textContent:tr('Your other numbers')}),' ',el('span',{textContent:tr('Free to put on')})));const l=el('div',{className:'pchips'});for(const n of save.plates)l.append(el('button',{type:'button',onclick:()=>{if(busy)return;put(r,n);fx.door();change();draw()}},el('b',{textContent:spaced(n)}),el('span',{textContent:am(price(n))})));box.append(l)}
    check()};box.redraw=()=>{if(!busy)draw()};draw()}
