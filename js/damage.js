// What a crash does to a car: lamps break, wheels bend and pull. It stays as fast as before. How it looks is in cars.js (dent).
import {clamp} from './core.js';
import {TYPES} from './cars.js';
export const local=(c,px,pz)=>{const s=Math.sin(c.yaw),k=Math.cos(c.yaw),x=px-c.x,z=pz-c.z;return[x*k-z*s,x*s+z*k]};
// dz: how deep each of eight places around the body is pushed in, from the front over +x to the back. Other players see these
const at8=(c,x,z)=>Math.round(Math.atan2(x/TYPES[c.type].W,z/TYPES[c.type].L)/(Math.PI/4))&7;
export function mark(c,x,z,p){if(p<.08)return;c.dz??=[0,0,0,0,0,0,0,0];const i=at8(c,x,z);c.dz[i]=Math.min(1.35,c.dz[i]+p)}
export const spot=(c,i)=>{const t=TYPES[c.type],a=i*Math.PI/4,s=Math.round(Math.sin(a)),k=Math.round(Math.cos(a)),L=Math.hypot(s,k);return[s*t.W/2,k*t.L/2,-s/L,-k/L]};
// the damage as sixteen letters for the other players, empty when there is none
const d9=v=>Math.min(9,Math.max(0,Math.round(v)));
export const packDmg=c=>{const s=(c.dz||[0,0,0,0,0,0,0,0]).map(v=>d9(v/.15)).join('');if(c.hp>99&&!c.lb&&!c.fell&&!c.bent&&!+s)return'';return Math.round(Math.max(0,Math.min(100,c.hp))).toString(36).padStart(2,'0')+(c.lb&15).toString(16)+(c.fell?c.fell<0?1:2:0)+s+(c.bent||[0,0,0,0]).map(v=>d9(v*9)).join('')};
export const readDmg=s=>/^[0-9a-z]{2}[0-9a-f][0-2][0-9]{12}$/.test(s)?{hp:Math.min(100,parseInt(s.slice(0,2),36)),lb:parseInt(s[2],16),fell:[0,-1,1][+s[3]],dz:[...s.slice(4,12)].map(Number),bent:+s.slice(12)?[...s.slice(12)].map(v=>v/9):null}:{hp:100,lb:0,fell:0,dz:[0,0,0,0,0,0,0,0],bent:null};
export const wearDmg=(c,s)=>{const d=readDmg(s);c.rd=s;c.rz=d.dz;c.hp=d.hp;c.lb=d.lb;c.bent=d.bent;c.fell=d.fell};
// lb: broken lamps, bit 0/1 front, 2/3 rear, odd = +x side. bent: front -x, front +x, rear -x, rear +x
export function wound(c,px,pz,p){if(c.net)return;const t=TYPES[c.type],[x,z]=local(c,px,pz);mark(c,x,z,p);
  if(p>.26&&Math.abs(z)>t.L*.34){const f=z>0?0:2;for(const s of[0,1])if(p>.55||(s?1:-1)*x>t.W*.1||(c.id+s)%2&&Math.abs(x)<=t.W*.1)c.lb=(c.lb||0)|1<<f+s}
  if(p>.36)for(let k=0;k<4;k++){const d=Math.hypot((k%2?1:-1)*t.W/2-x,(k<2?1:-1)*t.wb/2-z);if(d<1.15){c.bent??=[0,0,0,0];c.bent[k]=Math.min(1,c.bent[k]+(p-.24)*.75)}}
  if(c.bent)c.pull=c.bent[1]-c.bent[0]}
export const mend=c=>{c.hp=100;c.wreck=0;c.lb=0;c.dz=null;c.bent=null;c.pull=0;c.flat=0;c.hurt=false};
export const repairCost=c=>c.hp>99?0:Math.max(50,Math.round((100-c.hp)*.6)*10);
export const toughness=c=>1-.15*(c.rg?.a||0);
