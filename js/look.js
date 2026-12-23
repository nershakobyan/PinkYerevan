// Who you play as: pick a person, then the colour of the shirt and the trousers. Friends online see the same.
import {S} from './sim.js';
import {save,persist} from './missions.js';
import {LOOKS,CAST,SHIRTS,PANTS,packLook,readLook,wear} from './people.js';
import {fill} from './phone.js';
import {tr} from './lang.js';
export const set=n=>{save.look=n;wear(S.player,n);persist()};
export function lookSheet(back){const body=document.getElementById('pbody');fill('p','Look',(row,note)=>{row('Back','','Contacts',()=>{back();return'keep'});const[w,a,b]=readLook(save.look),put=(...v)=>{const t=body.scrollTop;set(packLook(...v));lookSheet(back);body.scrollTop=t};
  const people=document.createElement('div');people.className='looks';for(const k of LOOKS){const o=document.createElement('button'),i=new Image(),n=document.createElement('b');o.type='button';o.setAttribute('aria-pressed',k===w);i.src=`data/people/${k}_f.webp`;i.alt='';i.width=i.height=88;n.textContent=tr(CAST[k].n);o.append(i,n);o.onclick=()=>put(k,a,b);people.append(o)}
  note('Person');body.append(people);
  const swatch=(t,l,v,f)=>{note(t);const d=document.createElement('div');d.className='swatch';l.forEach((c,i)=>{const o=document.createElement('button');o.type='button';o.style.background=c;o.setAttribute('aria-label',`${tr(t)} ${i+1}`);o.setAttribute('aria-pressed',i===v);o.onclick=()=>f(i);d.append(o)});body.append(d)};
  swatch('Shirt',SHIRTS,a,i=>put(w,i,b));swatch('Trousers',PANTS,b,i=>put(w,a,i));note('Friends online see you like this too.')})}
