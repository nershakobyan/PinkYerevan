// The dashboard: rev counter, speedometer, fuel gauge, and the warning lights every real car has.
import {TYPES} from './cars.js';
import {clamp} from './core.js';
import {U} from './env.js';
import {S} from './sim.js';
import {level} from './fuel.js';
// the standard signs, on a 24 by 24 grid: [filled, lines]
export const SIGN={fuel:['M5 2.500h8a1 1 0 0 1 1 1V12h1.500a2 2 0 0 1 2 2v3.500a1 1 0 0 0 2 0V9.700l-2.900-2.900 1.100-1.100 3.300 3.300v8.500a2.500 2.500 0 0 1-5 0V13.700H14V20h1v1.500H3V20h1V3.500a1 1 0 0 1 1-1zM6.300 5v5h5.400V5z',''],
 engine:['','M4.500 10.500H6.500V8.500H10V6.500M7 6.500h6.500M10.500 6.500v2H15l2 2.500h1.500V9.500H21.500v8h-3V16H17l-2 2.500H9L6.500 16h-2M2.500 9.500v8M4.500 10.500V16M2.500 13.200h2'],
 beam:['','M12 5c5.500 0 9.500 3 9.500 7s-4 7-9.500 7c-1.500-4-1.500-10 0-14zM8.500 6l-6 2M7.800 10l-6 2M7.800 14l-6 2M8.500 18l-6 2'],
 brake:['','M12 5.500a6.500 6.500 0 1 0 0 13a6.500 6.500 0 1 0 0-13M12 8.300v4.700M12 15.300v.6M4.800 4.500a10.500 10.500 0 0 0 0 15M19.200 4.500a10.500 10.500 0 0 1 0 15'],
 slip:['','M5.500 9.500L7.200 4h9.600l1.700 5.500v4h-13zM5.500 9.500h13M7.500 13.500V15M16.500 13.500V15M8 17c2.500 1-2 2.500 0 5M16 17c2.500 1-2 2.500 0 5'],
 tyre:['','M6.500 20h11M6.500 20C2.500 15 3 8 6.500 4M17.500 20C21.500 15 21 8 17.500 4M8.500 20v2M12 20v2M15.500 20v2M12 7v6M12 15.700v.6'],
 bolt:['M13.500 2L5 13.500h5.500L9 22l9-12.500h-5.500z','']};
const $=i=>document.getElementById(i),svg=k=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path class="sf" fill-rule="evenodd" d="${SIGN[k][0]}"/><path class="sl" d="${SIGN[k][1]}"/></svg>`;
const pt=(a,r,c=100)=>{const t=a*Math.PI/180;return(c+Math.sin(t)*r).toFixed(1)+' '+(c-Math.cos(t)*r).toFixed(1)},sweep=(a,b,r,c)=>`M${pt(a,r,c)}A${r} ${r} 0 ${b-a>180?1:0} 1 ${pt(b,r,c)}`;
// a round scale from -135 to 135 degrees: n big steps, k small ones in each
function scale(n,k,label,red){let big='',small='',t='';for(let i=0;i<=n*k;i++){const a=-135+270*i/n/k,m=i%k===0;if(m)big+=`M${pt(a,92)}L${pt(a,78)}`;else small+=`M${pt(a,92)}L${pt(a,85)}`;if(m){const[x,y]=pt(a,63).split(' ');t+=`<text class="${i/k%2?'odd':''}" x="${x}" y="${+y+6}">${label(i/k)}</text>`}}
  return`<circle class="rim" cx="100" cy="100" r="98.500"/>${red<1?`<path class="rz" d="${sweep(-135+270*red,135,88)}"/>`:''}<path class="ts" d="${small}"/><path class="tb" d="${big}"/>${t}`}
const needle=id=>`<g id="${id}"><path class="nd" d="M97.600 116L99 16h2l1.400 100z"/></g><circle class="hub" cx="100" cy="100" r="11"/>`;
let max=0,on={};
const turn=(id,a)=>{const e=$(id),v=a.toFixed(1);if(e.v!==v)e.setAttribute('transform',`rotate(${e.v=v} 100 100)`)},bar=(id,v)=>{const w=(clamp(v)*100).toFixed(0)+'%',e=$(id);if(e.v!==w)e.style.width=e.v=w},lamp=(k,c)=>{if(on[k]!==c){on[k]=c;$('l-'+k).className=c}};
export function initDash(){$('tach').innerHTML=`<svg viewBox="0 0 200 200" aria-hidden="true">${scale(8,2,i=>i,.8)}<text class="cap" x="100" y="66">×1000</text>${needle('nrev')}</svg><span id="gear">N</span><div class="lvl" id="boostl">${svg('bolt')}<i><b id="nit"></b></i></div>`;
  let f='';for(let i=0;i<=8;i++){const a=-60+15*i;f+=`M${pt(a,88)}L${pt(a,i%4?80:72)}`}
  $('fuel').innerHTML=`<svg viewBox="0 0 200 200" aria-hidden="true"><circle class="rim" cx="100" cy="100" r="98.500"/><path class="rz" d="${sweep(-60,-42,84)}"/><path class="tb" d="${f}"/><text class="ef" x="44" y="87">E</text><text class="ef" x="100" y="50">½</text><text class="ef" x="156" y="87">F</text><g id="nful"><path class="nd" d="M97.600 100L99 22h2l1.400 78z"/></g><circle class="hub" cx="100" cy="100" r="9"/></svg><span id="pump">${svg('fuel')}</span><div class="lvl" id="hpl">${svg('engine')}<i><b id="hp"></b></i></div>`;
  $('tells').innerHTML=['beam','brake','slip','tyre','engine','fuel'].map(k=>`<span id="l-${k}">${svg(k)}</span>`).join('')}
function face(c){max=Math.ceil(TYPES[c.type].top*3.6*1.12/20)*20;const st=max>220?40:20;max=Math.ceil(max/st)*st;$('speedo').innerHTML=`<svg viewBox="0 0 200 200" aria-hidden="true">${scale(max/st,st/10,i=>i*st,1)}${needle('nspd')}</svg>`;face.t=c.type}
export function dash(c){if(face.t!==c.type)face(c);const v=Math.abs(c.spd)*3.6,g=c.spd<-.6?'R':Math.abs(c.spd)<.4?'N':String(c.gear||1),f=level(c),low=f<.15,dry=c.fuel===0,k=$('kmh'),n=String(Math.round(v));
  if(k.textContent!==n)k.textContent=n;if($('gear').textContent!==g)$('gear').textContent=g;turn('nspd',-135+270*clamp(v/max));turn('nrev',dry?-135:-135+270*clamp(.08+(c.rpm||0)*.9));turn('nful',-60+120*f);bar('nit',S.nitro??1);bar('hp',c.hp/100);
  lamp('beam',U.uNight.value>.35?'green':'');lamp('brake',S.input.hb?'red':'');lamp('slip',c.slipAmt>.35?'amber':'');lamp('tyre',c.flat>0||c.flat?.length?'amber':'');lamp('engine',c.hp<35||dry?'red':c.hp<60?'amber':'');lamp('fuel',low?'amber blink':'');
  const s=$('spd').classList;s.toggle('dry',low);s.toggle('weak',c.hp<35);s.toggle('boost',!!S.boosting);s.toggle('lit',U.uNight.value>.35);const b=$('t-boost');if(b){const q=(S.nitro??1).toFixed(2);if(b.v!==q)b.style.setProperty('--n',b.v=q)}}
