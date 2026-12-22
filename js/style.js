// Points for driving with style: drifts, near misses, speed, jumps. Keep going to raise the multiplier; a crash loses it all.
import {S} from './sim.js';
import {TYPES} from './cars.js';
import {tr} from './lang.js';
import {clamp} from './core.js';
const $=i=>document.getElementById(i);
export const ST2={sum:0,mul:1,t:0,best:0};
let part=0,kind='',seen=new WeakMap(),clean=0,kd=0;
const shown={};const put=(i,v)=>{if(shown[i]!==v)$(i).textContent=shown[i]=v};
const add=(k,v,step)=>{ST2.t=3;if(k!==kind){if(kind&&part>20)ST2.mul=Math.min(5,ST2.mul+1);kind=k;part=0}part+=v;ST2.sum+=v*ST2.mul;kd=1.2;if(step)ST2.mul=Math.min(5,ST2.mul+1)};
export function crash(dv){if(dv>5&&ST2.sum>0){ST2.sum=0;ST2.t=0;ST2.mul=1;kind='';part=0;$('styl').classList.add('lost');put('stylk',tr('Crash! Points lost'));put('styln','0');put('stylm','');setTimeout(()=>{if(!ST2.sum){$('styl').hidden=true}$('styl').classList.remove('lost')},1200)}}
export function style(dt,pay){const c=S.car;if(!c){if(ST2.sum)end(pay);return}const v=Math.abs(c.spd),sp=Math.hypot(c.vx,c.vz);
  const a=Math.abs(Math.atan2(c.lat||0,Math.max(1,v)));if(c.ground&&sp>8&&a>.2)add('Drift',dt*sp*a*13);
  if(!c.ground&&(c.airT||0)>.3)add('Jump',dt*160);
  if(sp>30.5){clean+=dt;if(clean>1)add('Speed',dt*(sp-28)*3.2)}else clean=0;
  if(sp>13)for(const o of S.cars){if(o===c||o.ai==='parked'||o.still)continue;const dx=o.x-c.x,dz=o.z-c.z;if(dx*dx+dz*dz>42)continue;const rv=Math.hypot(o.vx-c.vx,o.vz-c.vz);if(rv<11)continue;const sy=Math.sin(c.yaw),cy=Math.cos(c.yaw),l=Math.abs(dx*cy-dz*sy),f=Math.abs(dx*sy+dz*cy),g=l-(TYPES[o.type].W+TYPES[c.type].W)/2;if(f<2.4&&g>.02&&g<1.25&&S.time-(seen.get(o)??-9)>4){seen.set(o,S.time);add('Near miss',60+rv*2,true)}}
  if(ST2.t>0){ST2.t-=dt;kd-=dt;$('styl').hidden=false;put('stylk',tr(kd>0?kind:'Keep going'));put('styln',Math.round(ST2.sum).toLocaleString('en'));put('stylm','×'+ST2.mul);$('stylb').style.width=clamp(ST2.t/3)*100+'%';if(ST2.t<=0)end(pay)}}
function end(pay){const n=Math.round(ST2.sum);ST2.best=Math.max(ST2.best,n);ST2.sum=0;ST2.mul=1;ST2.t=0;kind='';part=0;$('styl').hidden=true;if(n>=300)pay(Math.min(900,Math.round(n/12)))}
