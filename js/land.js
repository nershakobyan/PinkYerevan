// Land: buy an empty plot, build on it, earn from the building, add floors, or sell it all to another player.
// The plots are in plots.js. On the server: land/p<number> {o owner, n name, k what stands there, l how many times it grew, b when the builders finish,
// c income counted from, p price if it is offered, t last sign of life}. A sale leaves lmail/<seller>/p<number>_<buyer> {n plot, p price, f buyer}.
import * as T from 'three';
import {terrain,noting,forget,addWall,addPost,tileHouses,rng,clamp} from './core.js';
import {PLOTS,SIZE} from './plots.js';
import {S} from './sim.js';
import {save,persist,pay,J,dist,setWay,am} from './missions.js';
import {N,hooks} from './net.js';
import {fill,home as contacts} from './phone.js';
import {toast,banner,map,$} from './hud.js';
import {fx} from './audio.js';
import {tr,lang} from './lang.js';
import {cv,mergeG,tint,TX} from './ground.js';
import {newLayer,dropLayer} from './trim.js';
const MIN=6e4,CAP=60,MOST=12,LIM=5e7,AWAY=90*864e5,TOP=3,UP=[0,.6,1.1],EARN=[0,1,1.7,2.6],BIG=[1,1.7,2.9];
// what can be built: smallest plot, price and income on that plot, minutes of work, floors as it grows, face and colours of the walls
export const KINDS=[null,
  {n:'Shops',d:'Shop windows on the street',s:0,cost:15e4,min:3,pay:1200,fl:[1,2,3],face:6,col:['#cdb79e','#d9c9b4'],w:52,q:13},
  {n:'Restaurant',d:'Arches of pink tuff',s:0,cost:25e4,min:4,pay:1900,fl:[2,3,4],face:2,col:['#c08a78','#b5694a'],w:32,q:15},
  {n:'Offices',d:'Glass and steel',s:1,cost:12e5,min:8,pay:8000,fl:[5,8,12],face:8,col:['#9fb0ba','#8fa3a8'],w:34,q:20},
  {n:'Hotel',d:'Rooms with a view of the city',s:1,cost:2e6,min:10,pay:12500,fl:[6,9,12],face:9,col:['#c9a890','#d9c4a8'],w:44,q:18},
  {n:'Living complex',d:'Two towers with shops below',s:2,cost:6e6,min:15,pay:32000,fl:[9,13,17],face:7,col:['#d9c9b4','#cdb79e'],w:50,q:18}];
const FH={2:[3.75,.9],6:[3.75,1],7:[3.35,1.2],8:[3.6,.6],9:[4.3,1.1]};
let io=null,st='solo',store=null,busy=false,A,scene,lite,far=null,sites=new Map(),clock=0,slow=0;
const all=()=>store||(save.land||={}),me=()=>store?N.uid:'me',now=()=>io?io.now():Date.now(),nick=()=>(S.name||'Player').slice(0,16),key=q=>'p'+q.id;
const raw=q=>all()[key(q)];
export const get=q=>{const g=raw(q);return g&&typeof g.t==='number'&&now()-g.t<AWAY?g:null};
export const own=q=>{const g=get(q);return !!g&&g.o===me()},built=g=>g.k>0&&now()>=g.b,busyAt=g=>g.k>0&&now()<g.b;
export const mine=()=>PLOTS.filter(own),free=()=>PLOTS.filter(q=>!get(q)),offers=()=>PLOTS.filter(q=>{const g=get(q);return g&&g.p&&g.o!==me()});
const mul=(q,k)=>BIG[q.s]/BIG[KINDS[k].s],r100=n=>Math.round(n/100)*100;
export const cost=(q,k,l=1)=>r100(KINDS[k].cost*mul(q,k)*(l>1?UP[l-1]:1)),span=(k,l)=>KINDS[k].min*(l>1?.6:1)*MIN,rateOf=(q,k,l)=>Math.round(KINDS[k].pay*mul(q,k)*EARN[l]/10)*10;
export const rate=q=>{const g=get(q);return g&&built(g)?rateOf(q,g.k,g.l):0};
export const waiting=q=>{const g=get(q);return g&&built(g)?rate(q)*clamp((now()-Math.max(g.c,g.b))/MIN,0,CAP):0};
export const till=()=>mine().reduce((a,q)=>a+waiting(q),0),total=()=>mine().reduce((a,q)=>a+rate(q),0);
const area=q=>q.w*q.d,zone=q=>['Nor Nork','Avan','Kanaker-Zeytun','Davtashen','Ajapnyak','Malatia-Sebastia','Shengavit','Erebuni','Vardashen','Kentron'][q.zn];
const spent=q=>{const g=get(q);let s=0;if(g&&g.k)for(let l=1;l<=g.l;l++)s+=cost(q,g.k,l);return s},worth=q=>r100(q.price*.8+spent(q)*.6);
// ---- owning
const row=(g,o)=>{const r={o:me(),n:nick(),k:g?.k||0,l:g?.l||0,b:g?.b||0,c:g?.c??0,...(g?.p?{p:g.p}:{}),...o};for(const k in r)if(r[k]==null)delete r[k];return r};
async function put(q,r){if(store){const T0=io.F.serverTimestamp();await io.F.set(io.ref('land/'+key(q)),r&&{...r,t:T0});if(r)store[key(q)]={...r,t:now()};else delete store[key(q)]}else{const s=save.land||={};if(r)s[key(q)]={...r,t:now()};else delete s[key(q)]}persist();touch()}
const once=async f=>{if(busy)return;busy=true;try{await f()}catch(e){console.warn('land',e.message);/perm/i.test(e.message)?toast('Somebody was faster'):toast('That did not work','Try again later')}finally{busy=false;redraw()}};
const ready=()=>{if(N.state!=='none'&&N.on&&st!=='on'){toast(st==='off'?'The land office is not open yet':'Connecting');return false}return true},room=()=>mine().length<MOST||(toast(`You can own ${MOST} plots`),false),cash=n=>S.money>=n||(toast('Not enough money'),false);
const buy=q=>once(async()=>{const g=get(q),p=g?g.p:q.price;if(!ready()||!room()||!cash(p)||g&&(!p||g.o===me()))return;
  if(!g)await put(q,row(null,{c:Math.round(now())}));
  else{const r=row(g,{p:null,c:Math.round(now())});await io.F.update(io.ref(''),{[`land/${key(q)}`]:{...r,t:io.F.serverTimestamp()},[`lmail/${g.o}/${key(q)}_${me()}`]:{n:key(q),p,f:nick()}});store[key(q)]={...r,t:now()}}
  pay(-p);fx.win();banner(g&&g.k?KINDS[g.k].n:'Your own land',g&&g.k?'It is yours now, with everything that stands on it.':'Choose what to build on it.',true);touch()});
const build=(q,k)=>once(async()=>{const g=get(q),l=g.k?g.l+1:1,c=cost(q,k,l);if(!ready()||!own(q)||busyAt(g)||g.k&&g.k!==k||l>TOP||!cash(c))return;const w=waiting(q),b=Math.round(now()+span(k,l));await put(q,row(g,{k,l,b,c:b}));pay(Math.floor(w)-c);fx.door();toast('The builders are here',`${tr(KINDS[k].n)}: ${tr(`ready in ${Math.ceil(span(k,l)/MIN)} min`)}`,5,true)});
const offer=(q,p)=>once(async()=>{const g=get(q);if(!ready()||!own(q))return;await put(q,row(g,{p:p||null}));if(p){fx.coin();toast('For sale now','Every player can see your price at the gate and on the map',5)}});
const back=q=>once(async()=>{if(!ready()||!own(q))return;const n=worth(q)+Math.floor(waiting(q));await put(q,null);pay(n,'Sold to the city')});
const clearIt=q=>once(async()=>{const g=get(q);if(!ready()||!own(q)||!g.k)return;await put(q,row(g,{k:0,l:0,b:0,c:Math.round(now()),p:null}));fx.boom(.6);S.shake=Math.max(S.shake,.5);toast('The land is empty again','Choose what to build on it.')});
// the money that waits in all buildings; the phone adds it to the income of the businesses
export async function harvest(){let s=0;if(!store||st==='on')for(const q of mine()){const w=Math.floor(waiting(q));if(w<1)continue;try{await put(q,row(get(q),{c:Math.round(now())}));s+=w}catch(e){console.warn('land',e.message)}}return s}
hooks.push(x=>{io=x;st='wait';store={};touch();const F=io.F;
  F.onValue(io.ref('land'),s=>{const v=s.val()||{},was=store;st='on';store={};for(const q of PLOTS){const g=v[key(q)];if(g&&typeof g==='object'&&(!g.k||KINDS[g.k]&&g.l>=1&&g.l<=TOP))store[key(q)]=g}
      // say hello once a day, so the city knows the owner is still here
      for(const q of PLOTS){const g=raw(q);if(g&&g.o===me()&&!was[key(q)]&&now()-g.t>864e5)F.set(io.ref('land/'+key(q)),{...g,t:F.serverTimestamp()}).catch(()=>{})}
      touch();redraw()},e=>{st='off';console.warn('land',e.message);touch();redraw()});
  F.onChildAdded(io.ref('lmail/'+me()),s=>{const q=s.val();F.remove(s.ref).then(()=>{pay(q.p,'Your land was sold');fx.win();toast('Your land was sold',`${String(q.f||'?').slice(0,16)}: +${am(q.p)}`,6,true)}).catch(()=>{})},()=>{})});
// ---- phone and gate
const shown=()=>{for(const k of['p','g']){const v=$(k==='p'?'phone':'garage').hidden?'':$(k+'body').dataset.v||'';if(v.startsWith('land'))return[k,v]}return null},page=(k,v,t,f)=>{const s=$(k==='p'?'phone':'garage').querySelector('.sheet'),y=$(k+'body').dataset.v===v&&s?s.scrollTop:0;fill(k,t,f);$(k+'body').dataset.v=v;if(s)s.scrollTop=y};
const redraw=()=>{const s=shown();if(!s||document.activeElement&&document.activeElement.id==='lprice')return;const[k,v]=s,id=v.split(':')[1];id===undefined?sheet():k==='p'||id?view(PLOTS[+id],k):0};
const left=g=>`ready in ${Math.max(1,Math.ceil((g.b-now())/MIN))} min`,cap=s=>s[0].toUpperCase()+s.slice(1),go=q=>()=>{if(J.goal){toast('Finish your job first');return'x'}map.way=null;const p=q.P(0,q.d/2+6);setWay(...p);return'x'};
const metres=q=>{const m=dist(q);return m<950?`${Math.max(10,Math.round(m/10)*10)} ${tr('m')}`:`${(m/1000).toFixed(1)} ${tr('km')}`},info=q=>`${tr(zone(q))}, ${area(q).toLocaleString('en-US')} ${tr('m²')}, ${metres(q)}`;
export const title=q=>{const g=get(q);return g&&g.k?KINDS[g.k].n:'Building land'};
export const summary=()=>{const l=mine(),w=l.filter(q=>busyAt(get(q))).length;const n=l.length===1?'One plot':`${l.length} plots`;return l.length?w?`${n}, builders at work on ${w}`:`${n}, ${am(total())} a minute`:'Buy land, build on it or sell it'};
const pageOff=note=>{if(N.state!=='none'&&N.on&&st!=='on'){note(st==='off'?'The land office is not open yet. Try again later.':'Connecting');return true}};
export function sheet(){page('p','land','Land and building',(row,note)=>{row('Back','','Contacts',()=>{contacts();return'keep'});if(pageOff(note))return;
  const by=l=>l.sort((a,b)=>dist(a)-dist(b)),l=by(mine());for(const q of l){const g=get(q);row(title(q),`${tr(zone(q))}. ${tr(!g.k?'Empty. Choose what to build on it.':busyAt(g)?cap(left(g)):`${am(rate(q))} a minute, ${am(waiting(q))} waiting`)}${g.p?`. ${tr('For sale')}: ${am(g.p)}`:''}`,'Manage',()=>{view(q,'p');return'keep'})}
  const o=by(offers());if(o.length)note('Sold by other players');for(const q of o.slice(0,20)){const g=get(q);row(title(q),`${g.n}. ${info(q)}`,am(g.p),()=>{view(q,'p');return'keep'})}
  note(l.length?'More land near you':'Free land near you. Buy a plot, build on it, and it earns money while you drive.');for(const q of by(free()).slice(0,10))row(['Small plot','Medium plot','Large plot'][q.s],info(q),am(q.price),()=>{view(q,'p');return'keep'})})}
// the same page on the phone and at the gate
export function view(q,k){const g=get(q),at=k==='g'||dist(q)<70;page(k,`land:${q.id}`,title(q),(row,note)=>{const g=get(q);if(k==='p'){row('Back','','Land and building',()=>{sheet();return'keep'});row('Go there',info(q),'Route',go(q))}if(pageOff(note))return;const can=KINDS.map((x,i)=>x&&x.s<=q.s?i:0).filter(Boolean);
  const pays=i=>`${KINDS[i].fl[0]===1?tr('One floor'):`${KINDS[i].fl[0]} ${tr('floors')}`}. ${tr(`Ready in ${KINDS[i].min} min, earns ${am(rateOf(q,i,1))} a minute`)}`;
  if(!g){note(`${['Small plot','Medium plot','Large plot'][q.s]}: ${q.w} x ${q.d} metres.`);row('Buy this land','You can build on it or sell it later',am(q.price),()=>{buy(q);return'keep'},S.money<q.price);note('What you can build here');for(const i of can)row(KINDS[i].n,pays(i),am(cost(q,i)),()=>'keep',true);return}
  if(g.o!==me()){note(`Owned by ${g.n}.`);if(g.k)note(busyAt(g)?cap(left(g)):`It earns ${am(rateOf(q,g.k,g.l))} a minute.`);if(g.p)row(g.k?'Buy it with the land':'Buy this land',info(q),am(g.p),()=>{buy(q);return'keep'},S.money<g.p);else note('It is not for sale.');return}
  if(!g.k){note(`${q.w} x ${q.d} metres. Choose what to build on it.`);for(const i of can)row(KINDS[i].n,pays(i),am(cost(q,i)),()=>{build(q,i);return'keep'},S.money<cost(q,i))}
  else if(busyAt(g))row('The builders are at work','They also work while you are away',cap(left(g)),()=>'keep',true);
  else{row('Income',`${am(rate(q))} a minute. ${am(waiting(q))} waiting.`,'Collect',()=>{once(async()=>{const w=Math.floor(waiting(q));if(w<1)return;await put(q,row2(q));pay(w,'Income collected')});return'keep'},waiting(q)<1);
    if(g.l<TOP){const c=cost(q,g.k,g.l+1);row(`Build up to ${KINDS[g.k].fl[g.l]} floors`,`Then it earns ${am(rateOf(q,g.k,g.l+1))} a minute. It is closed for ${Math.ceil(span(g.k,g.l+1)/MIN)} min.`,am(c),()=>{build(q,g.k);return'keep'},S.money<c)}else note('It cannot grow any higher.')}
  if(N.on&&store){if(g.p)row('For sale',`Your price: ${am(g.p)}`,'Take back',()=>{offer(q,0);return'keep'});else row('Sell to a player','You choose the price','Sell',()=>{price(q,k);return'keep'})}
  row('Sell to the city','You get the money at once',am(worth(q)),()=>{sure(q,k,'Sell to the city',`You get ${am(worth(q))} and lose the land with everything on it.`,'Sell',()=>back(q));return'keep'});
  if(g.k&&!busyAt(g))row('Clear the land','Pull the building down and build something else','Pull down',()=>{sure(q,k,'Clear the land','The building is gone for good. You keep the land.','Pull down',()=>clearIt(q));return'keep'})})}
const row2=q=>row(get(q),{c:Math.round(now())});
function sure(q,k,t,s,b,f){page(k,`landask`,t,(row,note)=>{note(s);row('Back','','Keep it',()=>{view(q,k);return'keep'});row(title(q),'',b,()=>{f().then(()=>view(q,k));return'keep'})})}
function price(q,k){let v=r100((q.price+spent(q))*1.2);page(k,`landask`,'Sell to a player',(row,note)=>{const b=$(k+'body');row('Back','','Keep it',()=>{view(q,k);return'keep'});note('The first player who pays your price gets the land and everything on it. You get the money even if you are away.');const l=document.createElement('label'),i=document.createElement('input');l.className='note';l.htmlFor=i.id='lprice';l.textContent=tr('Price');Object.assign(i,{type:'text',inputMode:'numeric',value:v.toLocaleString('en-US'),maxLength:11,autocomplete:'off'});i.oninput=()=>{const d=+i.value.replace(/\D/g,'')||0;v=Math.min(LIM,d);i.value=d?v.toLocaleString('en-US'):''};i.onkeydown=i.onkeyup=e=>{if(e.key!=='Escape')e.stopPropagation()};b.append(l,i);
  row('Put it up for sale','You can take it back at any time','Sell',()=>{if(v<100)toast('The lowest price is 100');else{i.blur();offer(q,v).then(()=>view(q,k))}return'keep'})})}
const word=q=>{const g=get(q);return!g?`Buy this land: ${am(q.price)}`:g.o===me()?!g.k?'Build on your land':`Manage ${KINDS[g.k].n}`:g.p?`Buy from ${g.n}: ${am(g.p)}`:null};
// ---- what stands on a plot. Everything is drawn in the plot's own space: x along the street, z towards it
const bx=(w,h,d,x,y,z,c,ry=0)=>{const g=new T.BoxGeometry(w,h,d);if(ry)g.rotateY(ry);return tint(g.translate(x,y,z),c)},cy=(r,h,x,y,z,c,n=10,r2=r)=>tint(new T.CylinderGeometry(r2,r,h,n).translate(x,y,z),c);
// the houses of a building: middle, size, floors at every step of growth
const houses=(q,k,l)=>{const K=KINDS[k],W=Math.min(K.w,q.w-5),D=Math.min(K.q,q.d-(q.s?10.5:8)),z=q.d/2-4-D/2,fl=K.fl[l-1];if(k!==5)return[{x:0,z,w:W,d:D,fl,f:K.face,c:0}];
  return[{x:-W/2+9.5,z:z-1,w:19,d:D-2,fl,f:7,c:0},{x:W/2-9.5,z:z-1,w:19,d:D-2,fl:fl-2,f:7,c:1},{x:0,z:z+2,w:W-38.6,d:D-6,fl:2,f:6,c:0}]};
const tall=h=>h.fl*FH[h.f][0]+FH[h.f][1];
const ring=(q,h)=>[[1,1],[-1,1],[-1,-1],[1,-1]].map(([u,v])=>q.P(h.x+u*h.w/2,h.z+v*h.d/2));
let body,glass,doors,pads,mats2;
function materials(){body=new T.MeshStandardMaterial({vertexColors:true,roughness:.85});glass=new T.MeshStandardMaterial({color:'#fffbe8',emissive:'#ffe9b8',emissiveIntensity:0,roughness:.4});doors=new T.MeshStandardMaterial({color:'#2b3a44',emissive:'#ffcf8a',emissiveIntensity:0,roughness:.08,metalness:.5});
  const pad=(t,c,k)=>{const m=new T.MeshStandardMaterial({map:t,color:c,roughness:.95,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});m.k=k;return m};pads={dirt:pad(TX.dirt,'#fff3e0',7),pave:pad(TX.pave,'#d8cfc6',4)}}
// ground that follows the slope
function groundOf(q,m){const g=new T.PlaneGeometry(q.w+1,q.d+2,Math.round(q.w/3),Math.round(q.d/3)).rotateX(-Math.PI/2),p=g.attributes.position,u=g.attributes.uv;for(let i=0;i<p.count;i++){const a=p.getX(i),b=p.getZ(i)+.5,[X,Z]=q.P(a,b);u.setXY(i,a/m.k,b/m.k);p.setXYZ(i,X,terrain(X,Z)+.05,Z)}g.computeVertexNormals();const o=new T.Mesh(g,m);o.receiveShadow=true;return o}
const F='"Noto Sans Armenian","Noto Sans",system-ui,sans-serif';
function board(){const c=cv(512,320),t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return{c,t,k:'',m:new T.MeshStandardMaterial({map:t,emissiveMap:t,emissive:'#fff',emissiveIntensity:.2,roughness:.6})}}
function write(b,q){const g=get(q),mineIs=g&&g.o===me(),L=!g?['For sale',`${tr('Building land')}, ${area(q).toLocaleString('en-US')} ${tr('m²')}`,am(q.price)]:[title(q),`${tr('Owner')}: ${g.n}`,g.p?`${tr('For sale')}: ${am(g.p)}`:busyAt(g)?tr(cap(left(g))):g.k?`${KINDS[g.k].fl[g.l-1]===1?tr('One floor'):`${KINDS[g.k].fl[g.l-1]} ${tr('floors')}`}`:`${area(q).toLocaleString('en-US')} ${tr('m²')}`],col=!g?'#2f6b4a':mineIs?'#b3122f':g.p?'#8a5a10':'#33475c',k=L.join('|')+col+lang();if(b.k===k)return;b.k=k;
  const x=b.c.getContext('2d'),txt=(s,f,y,c)=>{do x.font=`700 ${f}px ${F}`;while(x.measureText(s).width>464&&(f-=3)>16);x.fillStyle=c;x.fillText(s,256,y)};x.fillStyle='#f6efe2';x.fillRect(0,0,512,320);x.fillStyle=col;x.fillRect(0,0,512,124);x.textAlign='center';x.textBaseline='middle';txt(tr(L[0]),64,64,'#fff8ee');txt(L[1],36,174,'#2a2624');txt(L[2],52,250,col);b.t.needsUpdate=true}
// posts and boards for one plot
function signOf(q,s){const b=board(),z=q.d/2-.9,x=-q.w/2+3.2,[X,Z]=q.P(x,z),y=terrain(X,Z),g=mergeG([bx(.14,5.6,.14,-1.7,.9,0,'#6f757a'),bx(.14,5.6,.14,1.7,.9,0,'#6f757a'),bx(3.9,2.5,.08,0,2.5,0,'#5a6066')]),o=new T.Mesh(g,body),f=new T.Mesh(new T.PlaneGeometry(3.74,2.34).translate(0,2.5,.05),b.m),r=f.clone();r.rotation.y=Math.PI;const G=new T.Group();G.add(o,f,r);G.position.set(X,y+(s.k[0]==='b'?1.5:0),Z);G.rotation.y=q.a;o.castShadow=!lite;s.g.add(G);s.sign=b;for(const u of[-1.7,1.7])addPost(...q.P(x+u,z),.12);write(b,q)}
const along=(q,step,f,gap=0)=>{const W=q.w/2-.3,D=q.d/2-.3;for(const[ax,az,ex,ez]of[[-W,-D,W,-D],[W,-D,W,D],[W,D,-W,D],[-W,D,-W,-D]]){const L=Math.hypot(ex-ax,ez-az),n=Math.max(1,Math.round(L/step));for(let i=0;i<n;i++){const u=ax+(ex-ax)*(i+.5)/n,v=az+(ez-az)*(i+.5)/n;if(gap&&az===D&&ez===D&&Math.abs(u)<gap)continue;f(u,v,Math.atan2(-(ez-az),ex-ax),L/n)}}};
const lay=(q,s,l,m=body)=>{if(!l.length)return;const o=new T.Mesh(mergeG(l),m);o.castShadow=!lite;o.receiveShadow=true;s.g.add(o);return o};
// a point of the plot in the city, with its height
const spot=(q,x,z)=>{const[X,Z]=q.P(x,z);return[X,terrain(X,Z),Z]},setAt=(g,q,x,z,ry=0)=>{const p=spot(q,x,z);return g.rotateY(ry+q.a).translate(...p)};
function empty(q,s){const r=rng(q.id*7+3),l=[];along(q,4,(u,v,a,L)=>{l.push(setAt(bx(.09,1.1,.09,0,.45,0,'#b08a5a'),q,u,v),setAt(bx(L,.035,.035,0,.85,0,'#d9482f'),q,u,v,a))},3);
  for(let i=0;i<q.w*q.d/60;i++){const u=(r()-.5)*(q.w-4),v=(r()-.5)*(q.d-5);if(r()<.45){const g=new T.IcosahedronGeometry(.14+r()*.3,0).scale(1,.6,1.2);l.push(setAt(tint(g,['#8d847a','#a39788','#777069'][r()*3|0]),q,u,v,r()*6))}else for(let k=0;k<4;k++)l.push(setAt(tint(new T.ConeGeometry(.05,.3+r()*.45,3).rotateZ((r()-.5)*.9).translate((r()-.5)*.4,.15,(r()-.5)*.4),['#a3985a','#8a8a4c','#6f7f42'][r()*3|0]),q,u,v))}lay(q,s,l)}
// ---- the site: tin fence, cabin, bricks, sand, a mixer, the frame that rises floor by floor, and a crane
function lattice(h,w,c){const l=[],t=.09;for(const x of[-1,1])for(const z of[-1,1])l.push(bx(t,h,t,x*w/2,h/2,z*w/2,c));const n=Math.max(2,Math.round(h/1.6)),s=h/n,L=Math.hypot(s,w),a=Math.atan2(s,w);for(let i=0;i<n;i++)for(const k of[0,1,2,3]){const g=new T.BoxGeometry(L,.05,.05).rotateZ(i%2?a:-a).translate(0,(i+.5)*s,w/2).rotateY(k*Math.PI/2);l.push(tint(g,c));if(!i)continue;l.push(tint(new T.BoxGeometry(w,.05,.05).translate(0,i*s,w/2).rotateY(k*Math.PI/2),c))}return l}
function crane(q,s,top,H){const x=-q.w/2+3.4,z=-q.d/2+3.2,p=spot(q,x,z),R=Math.min(34,Math.hypot(H.x-x,H.z-z)+H.w*.55),c='#e2ab1f',h=top+9,l=[bx(3.4,.7,3.4,0,.2,0,'#a7a39b'),...lattice(h,1.5,c)],o=new T.Mesh(mergeG(l),body),j=[];
  j.push(...lattice(R,1.1,c).map(g=>g.rotateX(Math.PI/2)),...lattice(9,1.1,c).map(g=>g.rotateX(-Math.PI/2)),bx(1.9,2.1,1.7,1.5,-.6,.6,'#ece6d8'),bx(1.94,.9,1.4,1.5,-.35,.8,'#33414c'),bx(1.6,1.9,2,0,-.9,-7.6,'#8f8b84'),bx(.16,5,.16,0,2.5,0,c));for(const[e,y]of[[R*.72,5],[-8,5]]){const L=Math.hypot(e,y-.6);j.push(tint(new T.BoxGeometry(.05,.05,L).rotateX(Math.atan2(y-.6,Math.abs(e))*(e>0?1:-1)).translate(0,(y+.6)/2,e/2),'#55585a'))}
  const a=new T.Mesh(mergeG(j),body),hook=new T.Mesh(mergeG([bx(.05,1,.05,0,-.5,0,'#3a3d40')]),body),load=new T.Mesh(mergeG([bx(.5,.7,.3,0,.3,0,'#d24a2a'),bx(2.6,.5,1.3,0,-1.7,0,'#a5553c'),bx(.04,1.7,.04,-.9,-.7,0,'#444'),bx(.04,1.7,.04,.9,-.7,0,'#444')]),body);
  o.position.set(...p);a.position.set(p[0],p[1]+h+.6,p[2]);a.add(hook,load);o.castShadow=a.castShadow=!lite;s.g.add(o,a);s.arm={a,hook,load,R,h,top,t:q.id*3,q0:q.a+Math.atan2(H.x-x,H.z-z)};addPost(p[0],p[2],1.3)}
function site(q,s,g){const r=rng(q.id*13+1),l=[],H=houses(q,g.k,g.l),old=g.l>1?houses(q,g.k,g.l-1):null;
  along(q,2,(u,v,a,L)=>{l.push(setAt(bx(L*.98,2.1,.05,0,1,0,(Math.round(u+v)&3)?'#4f7391':'#5b80a0'),q,u,v,a),setAt(bx(.08,2.3,.08,-L/2,1.05,0,'#d7d9d8'),q,u,v,a))},4.2);
  const W=q.w/2-.3,D=q.d/2-.3,wall=(a,b)=>{const A=q.P(...a),B=q.P(...b),y=terrain(...A);addWall(...A,...B,y-1.5,y+2.1)};wall([-W,D],[-4.2,D]);wall([4.2,D],[W,D]);wall([W,D],[W,-D]);wall([W,-D],[-W,-D]);wall([-W,-D],[-W,D]);
  // the corner by the gate: a cabin, bricks on pallets, sand and a mixer. Small plots keep them behind the frame
  const at=(gs,x,z,ry=0)=>{for(const k of gs)l.push(setAt(k,q,x,z,ry))},y0=-q.d/2;if(q.s>0)at([bx(5.6,2.5,2.4,0,1.35,0,'#d9d4c6'),bx(5.8,.14,2.6,0,2.66,0,'#8f3a2c'),bx(.9,1.9,.05,-1.6,1.1,1.21,'#5d6a72'),bx(1.3,.8,.05,1,1.65,1.21,'#33414c')],q.w/2-4.4,y0+2.4);
  for(let i=0;i<2+q.s;i++)at([bx(1.2,.14,1,0,.07,0,'#9a7a50'),bx(1.1,.85,.9,0,.56,0,i%2?'#a5553c':'#b9b4ab')],q.w/2-9-i*1.7,y0+2+(i%2)*.5,r()*.3);
  at([tint(new T.ConeGeometry(1.7,1.1,14).translate(0,.5,0),'#c9ae78')],q.s?q.w/2-3:q.w/2-3.4,y0+(q.s?7.5:3));at([tint(new T.CylinderGeometry(.42,.55,1,12).rotateX(.7).translate(0,1.05,0),'#d2691e'),bx(.9,.08,.9,0,.4,0,'#4a4f54'),bx(.08,.8,.08,-.4,.4,.4,'#4a4f54'),bx(.08,.8,.08,.4,.4,.4,'#4a4f54'),bx(.08,.8,.08,0,.4,-.45,'#4a4f54')],q.s?q.w/2-6.4:q.w/2-6.6,y0+(q.s?7:2.6),r()*6);
  lay(q,s,l);s.rise=[];let top=0,best=H[0];
  H.forEach((h,i)=>{const[X,Z]=q.P(h.x,h.z);let lo=1e9,hi=-1e9;for(const p of ring(q,h)){const y=terrain(...p);lo=Math.min(lo,y);hi=Math.max(hi,y)}const y0=lo+(hi-lo)*.6,fh=FH[h.f][0],from=old?old[i].fl:0,n=h.fl-from;if(!old||n)top=Math.max(top,tall(h));if(h.fl>best.fl)best=h;
    const base=y0+(old?tall(old[i]):0),G=new T.Group();G.position.set(X,base,Z);G.rotation.y=q.a;s.g.add(G);
    if(!old){const f=new T.Mesh(mergeG([bx(h.w+.5,hi-lo+1.1,h.d+.5,0,-(hi-lo)/2-.35,0,'#9d9a94')]),body);f.receiveShadow=true;G.add(f);s.rise.push({f,y:.2})}if(!n)return;
    const nx=Math.max(1,Math.round(h.w/5)),nz=Math.max(1,Math.round(h.d/5)),px=k=>-h.w/2+.3+(h.w-.6)*k/nx,pz=k=>-h.d/2+.3+(h.d-.6)*k/nz,cols=[],bars=[],fill=[];
    for(let a=0;a<=nx;a++)for(let b=0;b<=nz;b++){cols.push(bx(.42,fh-.24,.42,px(a),(fh-.24)/2,pz(b),'#b5b1a9'));for(const o of[-.12,.12])bars.push(bx(.035,1.1,.035,px(a)+o,.5,pz(b)+o,'#7a4a33'))}cols.push(bx(3,fh-.24,2.6,0,(fh-.24)/2,0,'#a8a49c'));
    const blk=['#c9b59a','#b98a72','#bdb6aa'][q.id%3],wallOf=(n,X0,Z0,dx,dz,L)=>{for(let a=0;a<n;a++){const m=(a+.5)*L/n-L/2,w=L/n-.4,x=X0+dx*m,z=Z0+dz*m,ry=dx?0:Math.PI/2;fill.push(bx(w,1,.22,x,.5,z,blk,ry),bx(w,.55,.22,x,fh-.5,z,blk,ry));for(const e of[-1,1])fill.push(bx(w*.2,fh-1.6,.22,x+dx*e*w*.4,1+(fh-1.6)/2,z+dz*e*w*.4,blk,ry))}};
    wallOf(nx,0,h.d/2-.2,1,0,h.w-.6);wallOf(nx,0,-h.d/2+.2,1,0,h.w-.6);wallOf(nz,h.w/2-.2,0,0,1,h.d-.6);wallOf(nz,-h.w/2+.2,0,0,1,h.d-.6);
    const inst=l=>{const o=new T.InstancedMesh(mergeG(l),body,n+1),M=new T.Matrix4();for(let k=0;k<=n;k++)o.setMatrixAt(k,M.makeTranslation(0,k*fh,0));o.count=0;o.frustumCulled=false;o.castShadow=!lite;o.receiveShadow=true;G.add(o);return o};
    const net=new T.Mesh(new T.BoxGeometry(h.w+1.6,fh*2,h.d+1.6),mats2);net.renderOrder=2;G.add(net);
    s.rise.push({n,fh,net,cols:inst(cols),bars:inst(bars),slab:inst([bx(h.w+.3,.24,h.d+.3,0,fh-.12,0,'#aaa69e')]),fill:inst(fill)})
    const c=ring(q,h);c.forEach((a,k)=>addWall(...a,...c[(k+1)%4],lo-1,base+n*fh))});
  if(q.s&&top>9)crane(q,s,top,best);s.b=g.b;s.len=span(g.k,g.l)}
// how far the builders are, 0 to 1
function raise(s){const p=clamp(1-(s.b-now())/s.len),f=clamp((p-.08)/.72),w=clamp((p-.35)/.6);for(const r of s.rise){if(r.f){r.f.visible=p>.02;continue}const n=f*r.n,k=Math.floor(n),part=n-k;r.cols.count=Math.min(r.n,k+(part>.15?1:0));r.slab.count=Math.min(r.n,k+(part>.75?1:0));r.bars.count=0;if(k<r.n){r.bars.count=1;const M=new T.Matrix4().makeTranslation(0,(k+(part>.15?1:0))*r.fh,0);r.bars.setMatrixAt(0,M);r.bars.instanceMatrix.needsUpdate=true}r.fill.count=Math.min(r.slab.count,Math.floor(w*r.n));r.net.visible=n>.5&&p<1;r.net.position.y=Math.max(r.fh,Math.min(r.n,k)*r.fh-r.fh*.6)}s.p=p}
// a finished building: hedges, lamps and a paved front
function yard(q,s,g){const l=[],lamps=[],r=rng(q.id+5),W=q.w/2-1,z=q.d/2-1;for(let u=-W+6;u<=W-1;u+=2.6){if(Math.abs(u)<3.2)continue;l.push(setAt(bx(2.2,.42,.8,0,.2,0,'#a89c90'),q,u,z));for(let k=0;k<5;k++)l.push(setAt(tint(new T.IcosahedronGeometry(.3+r()*.12,0).translate(-.8+k*.4,.6,(r()-.5)*.2),['#3a5427','#455f2c','#33491f','#8f2f3c'][r()*3.3|0]),q,u,z))}
  for(const u of[-3.2,3.2]){const p=spot(q,u,z);l.push(setAt(cy(.07,3.4,0,1.7,0,'#33383c',8),q,u,z),setAt(bx(.5,.06,.5,0,3.72,0,'#33383c'),q,u,z));lamps.push(setAt(new T.BoxGeometry(.34,.32,.34).translate(0,3.52,0),q,u,z));addPost(p[0],p[2],.15)}
  const u=q.w>30?2:1;for(let i=0;i<u*2;i++){const x=(i-(u*2-1)/2)*(q.w/(u*2)),v=-q.d/2+1.6;l.push(setAt(bx(1.7,.08,.5,0,.46,0,'#8a5a3a'),q,x,v),setAt(bx(1.7,.45,.06,0,.75,-.25,'#8a5a3a'),q,x,v),setAt(bx(.08,.45,.45,-.7,.22,0,'#33383c'),q,x,v),setAt(bx(.08,.45,.45,.7,.22,0,'#33383c'),q,x,v))}
  // the way in: glass doors, a roof over them and the name of the house
  const hs=houses(q,g.k,g.l),h=hs.at(-1);let lo=1e9,hi=-1e9;for(const p of ring(q,h)){const y=terrain(...p);lo=Math.min(lo,y);hi=Math.max(hi,y)}const y0=lo+(hi-lo)*.6,f=h.z+h.d/2,[X,Z]=q.P(h.x,f),put=k=>k.rotateY(q.a).translate(X,y0,Z);
  l.push(put(bx(3.1,2.95,.16,0,1.4,.06,'#33383c')),put(bx(5,.18,2.1,0,3.05,1,'#33383c')),put(bx(5,.05,.06,0,3.17,2.02,'#c9a45a')),put(bx(5.2,hi-lo+.5,2.4,0,-(hi-lo)/2-.17,1.1,'#a9a49c')));for(const e of[-2.2,2.2])l.push(put(cy(.07,3,e,1.5,1.8,'#33383c',8)));const gl=[];for(const e of[-.7,.7])gl.push(put(new T.BoxGeometry(1.25,2.5,.06).translate(e,1.35,.13)));
  const b=board(),x=b.c.getContext('2d'),t=tr(KINDS[g.k].n);b.c.height=112;x.fillStyle='#1d2429';x.fillRect(0,0,512,112);x.strokeStyle='#c9a45a';x.lineWidth=5;x.strokeRect(5,5,502,102);x.fillStyle='#ffe3ad';x.textAlign='center';x.textBaseline='middle';let z0=62;do x.font=`700 ${z0}px ${F}`;while(x.measureText(t).width>460&&(z0-=3)>16);x.fillText(t,256,58);b.m.emissiveIntensity=.75;const n=new T.Mesh(new T.PlaneGeometry(4.8,1.05).translate(0,3.75,2.0),b.m);n.position.set(X,y0,Z);n.rotation.y=q.a;s.g.add(n,new T.Mesh(mergeG(gl),doors));s.plate=b;
  lay(q,s,l);const o=new T.Mesh(mergeG(lamps),glass);s.g.add(o)}
const gone=s=>{if(s.g){s.g.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.isInstancedMesh)o.dispose()});s.g.removeFromParent();for(const b of[s.sign,s.plate])if(b){b.t.dispose();b.m.dispose()}s.g=null}forget(s.note);s.sign=s.plate=s.arm=s.rise=null};
const fell=s=>{if(!s.h)return;forget(s.h.note);A.bl.drop(s.h.out);dropLayer(s.h.layer);A.bl.trim.again();s.h=null;S.lotsDirty=true};
// the walls, drawn by the same hand as every other house of the city
function*stand(q,s,k,l){const H=houses(q,k,l),h={note:[],out:[],layer:newLayer(),k:k*10+l,done:false};s.h=h;const row=o=>{const r=ring(q,o).map(p=>p.map(v=>Math.round(v*10)));return r.flatMap((p,i)=>i?[p[0]-r[i-1][0],p[1]-r[i-1][1]]:p)},D={b:H.map((o,i)=>[o.f===8?3:2,1,o.fl,q.id*37+i*11+5,0,0,row(o)]),l:H.map((o,i)=>[i,o.f,KINDS[k].col[o.c],'',o.fl,'',''])};
  const L=yield*tileHouses(D,9e8+q.id*8,h.note);yield;yield*A.bl.raise(L,h.out,h.layer,h.note,[]);h.done=true;A.bl.trim.again();S.lotsDirty=true}
export function init(sc,a,phone){scene=sc;A=a;lite=phone;materials();mats2=new T.MeshStandardMaterial({color:'#3f7f5c',transparent:true,opacity:.34,side:T.DoubleSide,depthWrite:false,roughness:1});
  far=new T.InstancedMesh(new T.BoxGeometry(1,1,1).translate(0,.5,0),A.sky.material,PLOTS.length*3);far.setColorAt(0,new T.Color());far.frustumCulled=false;far.count=0;scene.add(far);touch()}
let job=null,dirty=true;export const touch=()=>{dirty=true;clock=0};
// what should be seen on a plot now
const want=g=>!g?'0':!g.k?'e':busyAt(g)?`b${g.k}${g.l}`:`d${g.k}${g.l}`,floors=g=>!g||!g.k?0:busyAt(g)?g.l>1?g.k*10+g.l-1:0:g.k*10+g.l;
function skyline(){let n=0;const M=new T.Matrix4(),Q=new T.Quaternion(),up=new T.Vector3(0,1,0),V=new T.Vector3(),Z=new T.Vector3(),c=new T.Color();for(const q of PLOTS){const g=get(q),f=floors(g);if(!f||sites.get(q)?.h?.done)continue;const d=dist(q);if(d>(lite?2300:5600))continue;for(const h of houses(q,f/10|0,f%10)){const[X,z]=q.P(h.x,h.z);M.compose(V.set(X,terrain(X,z)-1,z),Q.setFromAxisAngle(up,q.a),Z.set(h.w,tall(h)+1,h.d));far.setMatrixAt(n,M);far.setColorAt(n++,c.set(KINDS[f/10|0].col[h.c]).multiplyScalar(.8))}}far.count=n;far.instanceMatrix.needsUpdate=true;if(far.instanceColor)far.instanceColor.needsUpdate=true}
const NEAR=()=>lite?170:330,WALLS=()=>lite?420:950;
export function update(dt,night){if(!far)return;glass.emissiveIntensity=.1+night*2.6;doors.emissiveIntensity=night*.55;
  if(job){const t=performance.now();while(performance.now()-t<(lite?2:4))if(job.next().done){job=null;break}}
  for(const s of sites.values()){const a=s.arm;if(!a||!s.g)continue;a.t+=dt;const p=s.p>=1?0:1;a.a.rotation.y=a.q0+Math.sin(a.t*.11)*1.1*p;const e=a.R*(.55+.35*Math.sin(a.t*.17)),d=a.h-a.top*s.p*.8-3+Math.sin(a.t*.23)*3;a.hook.position.set(0,0,e);a.hook.scale.y=Math.max(1,d);a.load.position.set(0,-Math.max(1,d),e)}
  if((clock-=dt)>0)return;clock=.5;const p=S.car||S.player;let ask=false;
  for(const q of PLOTS){const d=dist(q,p),g=get(q);let s=sites.get(q);if(d>WALLS()+60){if(s){gone(s);if(s.h&&s.h.done||s.h&&job!==s.job){fell(s);sites.delete(q)}else if(!s.h&&job!==s.job)sites.delete(q)}continue}
    if(!s)sites.set(q,s={note:[],k:'',g:null,h:null});const f=floors(g);
    if(s.h&&s.h.k!==f){if(s.h.done)fell(s);else if(job!==s.job)s.h=null}
    if(f&&!s.h&&!job&&d<WALLS()){eject(q,g);job=s.job=stand(q,s,f/10|0,f%10)}
    const w=want(g)+(g&&g.k?lang():'');if(d>NEAR()+30||s.g&&s.k!==w)gone(s);
    if(!s.g&&d<NEAR()){s.k=w;s.g=new T.Group();noting(s.note,()=>{s.g.add(groundOf(q,w[0]==='d'?pads.pave:pads.dirt));signOf(q,s);if(w==='0'||w==='e')empty(q,s);else if(w[0]==='b'){eject(q,g);site(q,s,g)}else yard(q,s,g)});scene.add(s.g)}
    if(s.g){if(s.rise)raise(s);write(s.sign,q)}
    if(g&&busyAt(g))ask=true}
  if(dirty||S.lotsDirty||(slow-=.5)<0){dirty=S.lotsDirty=false;slow=6;skyline();done();
    S.lots=PLOTS.filter(q=>dist(q)<1100||own(q)).map(q=>{const g=get(q);return{x:q.x,z:q.z,c:!g?'#2f6b4a':g.o===me()?'#b3122f':g.p?'#8a5a10':'',t:'L'}}).filter(b=>b.c)}}
// tell the owner when the builders have finished
const seen=new Map();function done(){for(const q of mine()){const g=get(q);if(!g.k){seen.delete(q.id);continue}const b=busyAt(g);if(seen.get(q.id)===true&&!b){fx.win();banner('Building finished',`${tr(KINDS[g.k].n)}, ${tr(zone(q))}: ${tr(`${am(rate(q))} a minute`)}`,true)}seen.set(q.id,b)}}
// nobody is walled in: whoever stands where a house goes is put in front of the gate
function eject(q,g){const c=S.car,o=c||S.player,[u,v]=q.L(o.x,o.z);if(!houses(q,g.k,g.l).some(h=>Math.abs(u-h.x)<h.w/2+2&&Math.abs(v-h.z)<h.d/2+2))return;const[x,z]=q.P(0,q.d/2+2.4),y=terrain(x,z)+.4;if(c){c.vx=c.vz=c.w=0;Object.assign(c,{x,z,y,yaw:q.a+Math.PI/2})}Object.assign(S.player,{x,z,y})}
export function tick(open){if(J.prompt||S.player.down>0||J.cur)return;const c=S.car,p=S.player;if(c&&Math.abs(c.spd)>1.5)return;for(const[q,s]of sites){if(!s.g)continue;const[u,v]=q.L(p.x,p.z);if(Math.abs(u)>q.w/2+1||v>q.d/2+(c?7.5:3.5)||v<-q.d/2-1)continue;const t=word(q);if(t)J.prompt={t,f:()=>{view(q,'g');open()}};return}}
export const dbg={sites,houses,force:(q,r)=>{all()[key(q)]={t:now(),...r};touch()}};
