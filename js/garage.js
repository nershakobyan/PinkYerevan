// The garage: repairs, tuning parts and looks. Every car you own keeps its own set in save.rig.
import {TYPES} from './cars.js';
import {S} from './sim.js';
import {save,persist,J} from './missions.js';
import {am} from './biz.js';
import {fx} from './audio.js';
import {tr} from './lang.js';
import {toast} from './hud.js';
import {repairCost} from './damage.js';
import * as PL from './plates.js';
const $=i=>document.getElementById(i);
const PARTS=[['e','Engine','More power and a higher top speed',1500],['b','Brakes','Stops in a shorter distance',800],['t','Tyres','More grip in corners',1000],['n','Nitro tank','Lasts longer and refills faster',900],['a','Reinforced body','Takes less damage in a crash',1200]];
export const PAINT=['#d8452b','#7a1f35','#e9a99a','#f0b429','#e0762c','#59624a','#1f6b57','#2f7f9c','#1c3f6e','#5a3f86','#e8e8e8','#8d9296','#1b1d20'];
export const GLOW=[null,'#ff2a3c','#2f7bff','#2bff7a','#b03cff','#ff9a2a','#dfe9ff'];
// key, title, names, price
const LOOKS=[['fin','Finish',['Gloss','Matte','Metallic','Pearl'],500],['str','Stripes',['None','Twin','Side','Two-tone'],300],['rim','Wheels',['Standard','1','2','3','4','5','6'],700],['low','Ride height',['Standard','Low','Very low'],600],['wing','Rear wing',['None','Small','Large'],900],['glow','Lights under the car',null,800]];
const BLANK={e:0,b:0,t:0,n:0,a:0,rim:0,low:0,wing:0,glow:0,str:0,fin:0,c:'',hp:100},int=(v,m)=>Number.isInteger(v)&&v>=0&&v<=m?v:0,MAX={e:3,b:3,t:3,n:3,a:3,rim:6,low:2,wing:2,glow:6,str:3,fin:3};
export function rigOf(t){const r=save.rig[t]&&typeof save.rig[t]==='object'?save.rig[t]:save.rig[t]={...BLANK,o:[]};for(const k in MAX)r[k]=int(r[k],MAX[k]);if(!/^#[0-9a-f]{6}$/i.test(r.c||''))r.c='';if(!(r.hp>=0&&r.hp<=100))r.hp=100;if(!Array.isArray(r.o))r.o=[];if(!PL.valid(r.num))r.num=PL.random(true);return r}
// engine levels used to count for all cars
export function migrate(){PL.tidy();if(!save.rig||typeof save.rig!=='object'||Array.isArray(save.rig))save.rig={};if(save.tune>0){for(const t of save.cars){const r=rigOf(t);r.e=Math.max(r.e,Math.min(3,save.tune))}save.tune=0}}
export const KEYS=['rim','low','wing','glow','str','fin'];
export const code=c=>c.lk?KEYS.map(k=>c.lk[k]).join(''):'000000';
export const decode=s=>typeof s==='string'&&/^[0-6][0-2][0-2][0-6][0-3][0-3]$/.test(s)?Object.fromEntries(KEYS.map((k,i)=>[k,+s[i]])):null;
let api,tab='fix',trial={};
export const G={on:false};
export const init=a=>api=a;
// put a car's saved parts on it
export function own(c){const r=rigOf(c.type);c.rg=r;c.lk=Object.fromEntries(KEYS.map(k=>[k,r[k]]));if(r.c)c.color=r.c;c.num=r.num;c.hp=Math.max(5,r.hp);if(c.hp<90)c.wear=true;return c}
export const keep=()=>{const c=S.car;if(c&&c.rg)c.rg.hp=Math.round(Math.max(0,c.hp))};
const show=()=>{const c=S.car;if(!c)return;if(c.rg){c.lk=Object.fromEntries(KEYS.map(k=>[k,trial[k]??c.rg[k]]))}api.style(c,trial.c||(c.rg&&c.rg.c)||c.color0||c.color)};
export function close(){if(!G.on)return;G.on=false;trial={};show();document.body.classList.remove('tuning');api.view(false);keep();persist()}
export function open(){const c=S.car;trial={};tab=!c?'cars':c.hp<99.5?'fix':tab;if(c){c.vx=c.vz=c.w=c.spd=0;c.color0=c.color;G.on=true;document.body.classList.add('tuning');api.view(true)}draw()}
function draw(){const c=S.car,r=c&&c.rg,b=$('gbody'),top=b.parentNode.scrollTop;b.replaceChildren();$('gcash').textContent=am(S.money);
  const el=(t,o={},...ch)=>{const e=Object.assign(document.createElement(t),o);e.append(...ch);return e},btn=(t,f,o={})=>el('button',{type:'button',textContent:tr(t),onclick:f,...o});
  const row=(t,s,bt,f,off)=>{const d=el('div',{},el('p',{},el('b',{textContent:tr(t)}),el('span',{textContent:tr(s)})),btn(bt,f,{disabled:!!off}));b.append(d);return d};
  const pay=n=>{if(S.money<n){toast('Not enough money');return false}S.money-=n;fx.coin();return true},done=()=>{keep();persist();show();draw()};
  const tabs=el('div',{className:'tabs'});for(const[k,n]of[['fix','Repair'],['parts','Parts'],['look','Looks'],['num','Number'],['cars','My cars']]){if(!c&&k!=='cars')continue;const e=btn(n,()=>{trial={};tab=k;show();draw();b.parentNode.scrollTop=0;api.back(k==='num')});e.setAttribute('aria-pressed',tab===k);tabs.append(e)}b.append(tabs);
  if(tab==='fix'){const n=repairCost(c),low=n>S.money;row('Body and engine',n?`Condition ${Math.round(c.hp)}%`:'No damage',!n?'Done':low?'Fix for what you have':'Fix for '+am(n),()=>{S.money-=Math.min(n,S.money);fx.coin();api.fix(c);done()},!n);
    const l=[];if(c.lb)l.push('Broken lamps');if(c.bent)l.push('Bent wheels. The car pulls to one side.');if(c.hp<60)l.push('The engine has lost power.');for(const t of l)b.append(el('p',{className:'note',textContent:tr(t)}))}
  if((tab==='parts'||tab==='look'||tab==='num')&&!r)b.append(el('p',{className:'note',textContent:tr('This car is not yours. Come back in your own car to tune it.')}));
  if(tab==='parts'&&r)for(const[k,n,s,p]of PARTS){const v=r[k],q=p*(v+1),d=row(n,s,v>2?'Maximum':am(q),()=>{if(pay(q)){r[k]++;done()}},v>2),m=el('i',{className:'lv'});for(let i=0;i<3;i++)m.append(el('i',{className:i<v?'on':''}));m.setAttribute('role','img');m.setAttribute('aria-label',tr(`Level ${v} of 3`));d.firstChild.append(m)}
  if(tab==='look'&&r){const has=(k,v)=>!v||r.o.includes(k+v)||(k==='c'?r.c===v:r[k]===v);let sum=0;const pick=(k,v)=>{const now=k==='c'?r.c:r[k];if(now===v)delete trial[k];else trial[k]=v;if(k in trial&&has(k,v)){r[k]=v;if(v&&!r.o.includes(k+v)&&k!=='c')r.o.push(k+v);delete trial[k];persist()}show();draw()};
    const chips=(k,title,items,p)=>{const d=el('div',{className:'paints'}),cur=trial[k]??r[k];if(k in trial)sum+=p;for(const[v,t,col]of items){const e=btn(col?'':t,()=>pick(k,v));if(col){e.style.background=col;e.setAttribute('aria-label',tr(t))}else e.className='chip';e.setAttribute('aria-pressed',cur===v);d.append(e)}b.append(el('p',{className:'cap'},el('b',{textContent:tr(title)}),' ',el('span',{textContent:am(p)})),d)};
    chips('c','Paint',PAINT.map(p=>[p,'Paint '+p,p]),150);for(const[k,t,n,p]of LOOKS)if(k==='fin'||!TYPES[c.type].bike)chips(k,t,k==='glow'?GLOW.map((g,i)=>[i,g?'Light '+g:'None',g]):n.map((q,i)=>[i,q]),p);
    if(Object.keys(trial).length){const n=sum;b.append(el('div',{className:'buy'},btn('Take it off',()=>{trial={};show();draw()},{className:'soft'}),btn('Buy for '+am(n),()=>{if(!pay(n))return;for(const k in trial){r[k]=trial[k];if(k!=='c'&&trial[k]&&!r.o.includes(k+trial[k]))r.o.push(k+trial[k])}if(r.c)c.color0=r.c;trial={};done()})))}
    else b.append(el('p',{className:'note',textContent:tr('Tap a style to see it on your car. You pay only when you buy.')}))}
  if(tab==='num'&&r)PL.counter(b,r,()=>{c.num=r.num;api.plate(c);$('gcash').textContent=am(S.money)});
  if(tab==='cars')for(const t of save.cars){const q=TYPES[t],h=rigOf(t).hp,d=row(q.name,h<90?`Condition ${h}%`:`${q.cls}, ${Math.round(q.top*3.6)} km/h`,c&&c.rg&&c.type===t?'You are in it':'Take out',()=>{keep();api.take(t);api.closeGarage()},!!J.cur||c&&c.rg&&c.type===t);d.firstChild.append(PL.picture(PL.spaced(rigOf(t).num),'small'))}
  b.parentNode.scrollTop=top}
