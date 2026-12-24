// On-screen controls for phones and tablets. Every control tracks its own finger, so they all work together.
import {clamp} from './core.js';
import {tr,lang,onLang} from './lang.js';
const svg=p=>`<svg viewBox="0 0 24 24" aria-hidden="true">${p}</svg>`;
const B=[ // id, label, icon, shown when: c = in car, w = walking, a = always
  ['gas','Gas','<path d="M12 4l7 8h-4v8H9v-8H5z"/>','c'],['brake','Brake','<path d="M12 20l7-8h-4V4H9v8H5z"/>','c'],
  ['hand','Drift','<circle cx="12" cy="12" r="7" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="M11 8h2v5h-2zM11 14.4h2v2h-2z"/>','c'],['boost','Boost','<path d="M13 2L5 14h6l-1 8 9-13h-6z"/>','c'],
  ['run','Run','<path d="M5 5l7 7-7 7zM12 5l7 7-7 7z"/>','w'],['jump','Jump','<path d="M12 3l7 8h-5v5h-4v-5H5zM5 19h14v2.4H5z"/>','w'],
  ['fire','Fire','<path d="M11 2h2v4a6 6 0 0 1 5 5h4v2h-4a6 6 0 0 1-5 5v4h-2v-4a6 6 0 0 1-5-5H2v-2h4a6 6 0 0 1 5-5zM12 8.500a3.500 3.500 0 1 0 .01 0z"/>','a'],['gun','Weapon','<path d="M2 7h19v5h-8l-1 3H9l-1 5H3l2-8H2z"/>','w'],['door','Get in','<path d="M5 3h9v18H5zM16 11h3V7l4 5-4 5v-4h-3z"/>','a'],['horn','Horn','<path d="M3 9h5l8-5v16l-8-5H3zM18 9q2.4 3 0 6v3q5-6 0-12z"/>','c']];
export const isTouch=()=>matchMedia('(pointer:coarse)').matches||navigator.maxTouchPoints>0&&!matchMedia('(pointer:fine)').matches;
export function makeTouch({tap,look}){
  const el=document.createElement('div'),st={on:false,x:0,y:0,held:{}};el.id='touch';el.hidden=true;
  el.innerHTML='<div id="stick" role="group" aria-label="Steer or walk"><i id="knob"></i></div>'+B.map(([i,l,p])=>`<button type="button" id="t-${i}" aria-label="${l}">${svg(p)}<span>${l}</span></button>`).join('');document.body.append(el);
  const $=i=>document.getElementById(i),stick=$('stick'),knob=$('knob');let sid=null,cx=0,cy=0;
  const move=e=>{const r=stick.clientWidth*.36;let x=(e.clientX-cx)/r,y=(e.clientY-cy)/r;const d=Math.hypot(x,y);if(d>1){x/=d;y/=d}const dz=v=>Math.abs(v)<.08?0:(v-Math.sign(v)*.08)/.92;st.x=dz(x);st.y=dz(y);knob.style.transform=`translate(${x*r}px,${y*r}px)`};
  const drop=()=>{sid=null;st.x=st.y=0;knob.style.transform='';stick.classList.remove('on')};
  stick.addEventListener('pointerdown',e=>{if(sid!==null)return;e.preventDefault();sid=e.pointerId;stick.setPointerCapture(sid);const r=stick.getBoundingClientRect();cx=r.left+r.width/2;cy=r.top+r.height/2;stick.classList.add('on');move(e)});
  stick.addEventListener('pointermove',e=>{if(e.pointerId===sid)move(e)});for(const n of['pointerup','pointercancel','lostpointercapture'])stick.addEventListener(n,e=>{if(e.pointerId===sid)drop()});
  const hold=new Set(['horn','gas','brake','hand','boost','run','fire']);
  for(const[i]of B){const b=$('t-'+i);if(['door','horn','radio'].includes(i))b.classList.add('sm');let id=null,lx=0,ly=0;if(i==='fire')b.addEventListener('pointermove',e=>{if(e.pointerId!==id)return;look(e.clientX-lx,e.clientY-ly);lx=e.clientX;ly=e.clientY});const up=e=>{if(e.pointerId!==id)return;id=null;st.held[i]=0;b.classList.remove('on')};b.addEventListener('pointerdown',e=>{e.preventDefault();if(id!==null)return;id=e.pointerId;lx=e.clientX;ly=e.clientY;b.setPointerCapture(id);b.classList.add('on');if(hold.has(i))st.held[i]=1;else tap(i)});for(const n of['pointerup','pointercancel','lostpointercapture'])b.addEventListener(n,up);
    b.addEventListener('click',e=>{if(e.detail===0&&!hold.has(i))tap(i)})}
  el.addEventListener('contextmenu',e=>e.preventDefault());
  st.show=v=>{st.on=v;el.hidden=!v;document.body.classList.toggle('touch',v)};
  st.reset=()=>{drop();for(const k in st.held)st.held[k]=0;for(const b of el.querySelectorAll('.on'))b.classList.remove('on')};
  const names=()=>{for(const[i,l]of B){const b=$('t-'+i);if(i==='door'||!b)continue;b.querySelector('span').textContent=tr(l);b.setAttribute('aria-label',tr(l))}};names();onLang(names);let was=null;st.mode=(car,near,slow)=>{const k=car+'|'+near+'|'+slow+'|'+lang();if(k===was)return;const carWas=was&&was.startsWith('true');if(was!==null&&carWas!==car)st.reset();was=k;el.classList.toggle('incar',car);for(const[i,,,w]of B){const b=$('t-'+i);if(b)b.hidden=w==='c'&&!car||w==='w'&&car}const d=$('t-door');d.querySelector('span').textContent=tr(car?'Get out':'Get in');d.setAttribute('aria-label',tr(car?'Get out':'Get in'));d.classList.toggle('dim',car?!slow:!near)};
  st.steer=()=>-Math.sign(st.x)*Math.pow(Math.abs(clamp(st.x,-1,1)),1.35);
  return st}
