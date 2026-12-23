// The number plate market: players sell their spare numbers to each other, for a fixed price or by auction.
// On the server: market/<number> {o seller, n name, p price or highest bid, t listed, e auction ends, w highest bidder, wn name}.
// mail/<player> brings money and numbers to players who were away: sold, back (somebody bid more), won.
import {S} from './sim.js';
import {save,pay,persist} from './missions.js';
import {N,hooks} from './net.js';
import {fill,home,am} from './phone.js';
import {toast,$} from './hud.js';
import {fx} from './audio.js';
import {tr} from './lang.js';
import * as PL from './plates.js';
const LIM=5e7,HOURS=[0,1,6,24];let io=null,all=new Map(),st='wait',busy=false,how=0;
const ref=p=>io.ref(p),me=()=>N.uid,nick=()=>(S.name||'Player').slice(0,16),clip=s=>String(s??'?').slice(0,16)||'?',TS=()=>io.F.serverTimestamp(),sp=n=>PL.spaced(n);
const shown=()=>$('phone').hidden?'':$('pbody').dataset.v||'',sheet=(v,t,f)=>{const same=shown()===v,s=$('phone').querySelector('.sheet'),y=s.scrollTop;fill('p',t,f);$('pbody').dataset.v=v;s.scrollTop=same?y:0},redraw=()=>{const v=shown();if(v==='market')market();else if(v==='home')home();else if(v.startsWith('lot'))lot(v.slice(3))};
const left=q=>{const m=Math.max(0,Math.ceil((q.e-io.now())/6e4));return m>=60?`${Math.floor(m/60)} h ${m%60} min left`:`${m} min left`},over=q=>q.e&&q.e<=io.now(),floor=q=>q.w?Math.ceil(q.p*1.05):q.p;
hooks.push(x=>{io=x;const F=io.F;
  F.onValue(F.query(ref('market'),F.orderByChild('t'),F.limitToLast(80)),s=>{st='on';const v=s.val()||{};all=new Map(Object.entries(v).filter(([n])=>PL.valid(n)));let c=false;for(const[n,q]of all)if(q.o===me()&&save.plates.includes(n)){PL.off(n);c=true}sweep();redraw()},e=>{st='off';console.warn('market',e.message);redraw()});
  F.onChildAdded(ref('mail/'+me()),s=>{const q=s.val(),n=q.n;F.remove(s.ref).then(()=>{if(q.k==='sold'){PL.lost(n);pay(q.p,'Your number was sold');toast(sp(n),`${tr('Sold for {0}').replace('{0}',am(q.p))}`,5,true);fx.win()}else if(q.k==='back'){pay(q.p,'Somebody bid more than you');toast(sp(n),'Somebody bid more than you',5)}else if(q.k==='won'){PL.give(n);fx.win();toast(sp(n),'You won the auction',5)}}).catch(()=>{})},()=>{});
  setInterval(sweep,15000)});
// auctions that ended are closed by the winner or the seller, whoever is online first
async function sweep(){if(st!=='on'||busy)return;for(const[n,q]of all){if(!over(q))continue;const mine=q.o===me(),won=q.w===me();if(!mine&&!won)continue;busy=true;try{
      if(mine&&!q.w){await io.F.remove(ref('market/'+n));PL.give(n);toast(sp(n),'Nobody bid on your number',5)}
      else{const u={[`plates/${n}`]:{o:q.w,t:TS()},[`market/${n}`]:null,[`mail/${q.o}/${n}_sold`]:{n,p:q.p,k:'sold',f:clip(q.wn)}};if(!won)u[`mail/${q.w}/${n}_won`]={n,p:q.p,k:'won'};await io.F.update(io.ref(''),u);if(won){PL.give(n);fx.win();toast(sp(n),'You won the auction',5)}}}
      catch(e){console.warn('market',e.message)}finally{busy=false}}}
const once=async f=>{if(busy)return;busy=true;try{await f()}catch(e){console.warn('market',e.message);e.message==='fast'?toast('Somebody was faster'):toast('That did not work','Try again later')}finally{busy=false;redraw()}};
const buy=(n,q)=>once(async()=>{if(S.money<q.p)return toast('Not enough money');if(PL.full())return toast('Your shelf is full');await io.F.update(io.ref(''),{[`plates/${n}`]:{o:me(),t:TS()},[`market/${n}`]:null,[`mail/${q.o}/${n}_sold`]:{n,p:q.p,k:'sold',f:nick()}}).catch(e=>{throw Error(/perm/i.test(e.message)?'fast':e.message)});pay(-q.p);PL.give(n);fx.win();toast('New number',sp(n),4);all.delete(n);market()});
const bid=(n,q,p)=>once(async()=>{if(S.money<p)return toast('Not enough money');if(PL.full())return toast('Your shelf is full');const u={[`market/${n}`]:{o:q.o,n:q.n,t:q.t,e:q.e,p,w:me(),wn:nick()}};if(q.w)u[`mail/${q.w}/${n}_${q.p}`]={n,p:q.p,k:'back'};await io.F.update(io.ref(''),u);pay(-p);fx.coin();toast('You are the highest bidder','You get the money back if somebody bids more',5)});
const list=(n,p)=>once(async()=>{const s=await PL.state(n);if(s!=='mine')return toast('That did not work','Try again later');const q={o:me(),n:nick(),p,t:TS()};if(HOURS[how])q.e=Math.round(io.now()+HOURS[how]*36e5);await io.F.set(ref('market/'+n),q);PL.off(n);fx.coin();toast(sp(n),'Your number is on the market',4);market()});
const cancel=n=>once(async()=>{await io.F.remove(ref('market/'+n));PL.give(n);all.delete(n);market()});
export const summary=()=>{const c=[...all.values()].filter(q=>!over(q)).length;return st==='on'&&c?`${c} numbers for sale`:'Buy and sell rare numbers'};
const off=note=>{if(!N.on){note('You play alone for now. The game keeps trying to connect.');return true}if(st!=='on'){note(st==='off'?'The market is not switched on yet.':'Connecting');return true}};
const pic=(d,n)=>{d.firstChild.append(PL.picture(sp(n),'small'));return d};
export function market(){sheet('market','Number plate market',(row,note)=>{row('Back','','Contacts',()=>{home();return'keep'});if(off(note))return;row('Sell a number',save.plates.length?`Spare numbers: ${save.plates.length}`:'You have no spare number','Sell',()=>{shelf();return'keep'},!save.plates.length);
  const l=[...all].filter(([,q])=>!over(q)).sort((a,b)=>(b[1].o===me())-(a[1].o===me())||PL.price(b[0])-PL.price(a[0]));if(!l.length)note('Nothing for sale right now. Rare numbers go fast.');
  for(const[n,q]of l){const mine=q.o===me();pic(row(q.e?`${q.w?'Highest bid':'Starts at'} ${am(q.p)}`:am(q.p),mine?q.e?left(q):'Your offer':q.w===me()?'You are the highest bidder':q.e?left(q):`Worth ${am(PL.price(n))}`,mine?q.w?'Sold soon':'Take back':q.e?'Bid':'Buy',()=>{if(mine)cancel(n);else if(q.e)lot(n);else buy(n,q);return'keep'},mine?!!q.w:q.e?q.w===me():S.money<q.p),n)}})}
function lot(n){const q=all.get(n);if(!q||over(q))return market();sheet('lot'+n,'Auction',(row,note)=>{row('Back','','Number plate market',()=>{market();return'keep'});pic(row(`${q.w?'Highest bid':'Starts at'} ${am(q.p)}`,left(q),'Auction',()=>'keep',true),n);const d=document.createElement('p');d.className='note';d.textContent=`${tr('Seller')}: ${clip(q.n)}`+(q.w?`. ${tr('Highest bidder')}: ${clip(q.wn)}`:'');$('pbody').append(d);note(`This number is worth ${am(PL.price(n))}.`);
  if(q.w===me()){note('You are the highest bidder');return}const a=floor(q);for(const p of new Set([a,Math.ceil(a*1.25/100)*100,Math.ceil(a*2/100)*100]))if(p<=LIM)row('Your bid','You get the money back if somebody bids more',am(p),()=>{bid(n,q,p);return'keep'},S.money<p)})}
function shelf(){sheet('shelf','Sell a number',(row,note)=>{row('Back','','Number plate market',()=>{market();return'keep'});note('To sell the number on your car, put another one on first.');for(const n of save.plates)pic(row('Your number',`Worth ${am(PL.price(n))}`,'Sell',()=>{offer(n);return'keep'}),n)})}
function offer(n){let v=PL.price(n);sheet('offer','Sell a number',(row,note)=>{const b=$('pbody');row('Back','','Sell a number',()=>{shelf();return'keep'});pic(row('Your number',`Worth ${am(PL.price(n))}`,'Yours',()=>'keep',true),n);const l=document.createElement('label'),i=document.createElement('input');l.className='note';l.htmlFor=i.id='mprice';l.textContent=tr(HOURS[how]?'Starting price':'Price');Object.assign(i,{type:'text',inputMode:'numeric',value:v.toLocaleString('en-US'),maxLength:11,autocomplete:'off'});i.oninput=()=>{const d=+i.value.replace(/\D/g,'')||0;v=Math.min(LIM,d);i.value=d?v.toLocaleString('en-US'):''};i.onkeydown=i.onkeyup=e=>{if(e.key!=='Escape')e.stopPropagation()};b.append(l,i);
  row('How to sell',HOURS[how]?`Auction. The highest bid wins after ${HOURS[how]} h.`:'Fixed price. The first buyer gets it.',HOURS[how]?`Auction, ${HOURS[how]} h`:'Fixed price',()=>{how=(how+1)%HOURS.length});row('Put it on the market',HOURS[how]?'You cannot take it back after the first bid':'You can take it back at any time','Sell',()=>{if(v<100)toast('The lowest price is 100');else list(n,v);return'keep'})})}
