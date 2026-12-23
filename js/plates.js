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
// the old plate goes to the player's own shelf
function put(r,n){const old=r.num;save.plates=save.plates.filter(q=>q!==n);if(old&&old!==n)save.plates.push(old);if(save.plates.length>KEEP){let k=0;save.plates.forEach((q,i)=>{if(price(q)<price(save.plates[k]))k=i});save.plates.splice(k,1)}r.num=n;persist()}
export function picture(n,cls=''){const c=document.createElement('canvas');c.width=512;c.height=112;c.className='plate '+cls;c.setAttribute('role','img');c.setAttribute('aria-label',n);paint(c.getContext('2d'),512,112,n);return c}
// the plate counter, used by the garage and the salon. r is the car's record, change() is called after every new plate
export function counter(host,r,change){const box=Object.assign(document.createElement('div'),{className:'plates'});host.append(box);
  const el=(t,o={},...ch)=>{const e=Object.assign(document.createElement(t),o);e.append(...ch);return e},pay=n=>{if(S.money<n){toast('Not enough money');return false}S.money-=n;fx.coin();return true};
  const draw=(typed='')=>{box.replaceChildren(picture(spaced(r.num),'big'));
    const row=(t,s,b,f)=>{const d=el('div',{className:'prow'},el('p',{},el('b',{textContent:tr(t)}),el('span',{textContent:tr(s)})),el('button',{type:'button',textContent:b,onclick:f}));box.append(d)};
    row('Next random number','You may get lucky',am(RANDOM),()=>{if(!pay(RANDOM))return;const n=random();put(r,n);const p=price(n);if(p>=BASE*4){fx.win();toast('A rare number!',`It is worth ${am(p)}`,3)}change();draw()});
    const inp=el('input',{type:'text',maxLength:9,value:typed,placeholder:'23 AS 758',autocomplete:'off',spellcheck:false,id:'pnum'}),buy=el('button',{type:'button'}),note=el('p',{className:'note'});inp.setAttribute('autocapitalize','characters');
    const check=()=>{const n=clean(inp.value),ok=valid(n),mine=owned().includes(n);buy.disabled=!ok||mine;buy.textContent=ok&&!mine?tr('Buy for '+am(price(n))):tr('Buy');note.textContent=tr(mine?'You already have this number':n.length===7&&!ok?RX.test(n)?'This number is not available':'Two digits, two Latin letters, three digits':ok?price(n)>=TOP?'The best number in the city':'This number is free':'Two digits, two Latin letters, three digits');return n};
    inp.oninput=check;buy.onclick=()=>{const n=check();if(buy.disabled||!pay(price(n)))return;put(r,n);fx.win();toast('New number',spaced(n),2.4);change();draw()};inp.onkeydown=e=>{e.stopPropagation();if(e.key==='Enter')buy.click();if(e.key==='Escape')inp.blur()};
    box.append(el('label',{className:'cap',htmlFor:'pnum'},el('b',{textContent:tr('Choose your number')}),' ',el('span',{textContent:tr('from '+am(BASE))})),el('div',{className:'pline'},inp,buy),note);
    const chips=el('div',{className:'pchips'});for(const n of[BEST,'77AM777','01AA001','10YR010']){if(owned().includes(n))continue;chips.append(el('button',{type:'button',onclick:()=>{inp.value=spaced(n);check()}},el('b',{textContent:spaced(n)}),el('span',{textContent:am(price(n))})))}box.append(chips);
    if(save.plates.length){box.append(el('p',{className:'cap'},el('b',{textContent:tr('Your other numbers')}),' ',el('span',{textContent:tr('Free to put on')})));const l=el('div',{className:'pchips'});for(const n of save.plates)l.append(el('button',{type:'button',onclick:()=>{put(r,n);fx.door();change();draw()}},el('b',{textContent:spaced(n)}),el('span',{textContent:am(price(n))})));box.append(l)}
    check()};draw()}
