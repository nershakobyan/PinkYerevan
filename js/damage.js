// What a crash does to a car: lamps break, wheels bend and pull, the engine loses power. How it looks is in cars.js (dent).
import {clamp} from './core.js';
import {TYPES} from './cars.js';
export const local=(c,px,pz)=>{const s=Math.sin(c.yaw),k=Math.cos(c.yaw),x=px-c.x,z=pz-c.z;return[x*k-z*s,x*s+z*k]};
// lb: broken lamps, bit 0/1 front, 2/3 rear, odd = +x side. bent: front -x, front +x, rear -x, rear +x
export function wound(c,px,pz,p){if(c.net)return;const t=TYPES[c.type],[x,z]=local(c,px,pz);
  if(p>.26&&Math.abs(z)>t.L*.34){const f=z>0?0:2;for(const s of[0,1])if(p>.55||(s?1:-1)*x>t.W*.1||(c.id+s)%2&&Math.abs(x)<=t.W*.1)c.lb=(c.lb||0)|1<<f+s}
  if(p>.36)for(let k=0;k<4;k++){const d=Math.hypot((k%2?1:-1)*t.W/2-x,(k<2?1:-1)*t.wb/2-z);if(d<1.15){c.bent??=[0,0,0,0];c.bent[k]=Math.min(1,c.bent[k]+(p-.24)*.75)}}
  if(c.bent)c.pull=c.bent[1]-c.bent[0]}
export const mend=c=>{c.hp=100;c.wreck=0;c.lb=0;c.bent=null;c.pull=0;c.flat=0;c.hurt=false};
// share of the engine that is left
export const power=c=>(c.hp>=60?1:c.hp>0?.6+.4*c.hp/60:.35)*(c.bent?1-.05*(c.bent[0]+c.bent[1]+c.bent[2]+c.bent[3]):1);
export const repairCost=c=>c.hp>99?0:Math.max(50,Math.round((100-c.hp)*.6)*10);
export const toughness=c=>1-.15*(c.rg?.a||0);
