// The real faces of Yerevan's streets. Eight families of facade, drawn from the periods the city was built in:
// 1 black tuff mansions (1880-1915), 2 pink and brown tuff blocks (1935-57), 3 constructivist (1927-36), 4 plain tuff blocks (1957-75),
// 5 tall Soviet housing (1965-90), 6 Northern Avenue travertine (2005-10), 7 new towers, 9 public buildings. Style 8 is plain glass.
import * as T from 'three';
import {W,rng,clamp,nearestRoad,edgesNear,buildingAt} from './core.js';
import {cv} from './ground.js';
import {trim,KIND as TK} from './trim.js';
import {ICON,church} from './icons.js';
import {tile,scheme,GLAZE} from './yards.js';
const N=256;
export const AT={n:256}; // pixels per drawn tile; everything is drawn in units of 256
export const sheet=()=>{const c=cv(AT.n),x=c.getContext('2d',{willReadFrequently:true});x.scale(AT.n/N,AT.n/N);return x};
// slots per family: ground, shop, middle, top, accent middle, accent top, gate, first floor
export const SETS={1:[0,1,2,3,4,4,5,2],2:[0,1,2,3,4,5,7,6],3:[0,1,2,3,4,4,0,2],4:[0,1,2,2,3,3,4,2],5:[0,1,2,2,3,3,0,2],6:[0,1,2,4,3,3,0,5],7:[0,1,2,3,4,4,0,2],9:[0,1,2,3,4,3,5,2],10:[0,1,2,3,4,5,6,7],11:[0,1,2,3,4,5,6,7],12:[0,1,2,2,3,3,0,2],13:[0,1,2,2,3,3,0,2],14:[0,1,2,2,3,3,0,2],15:[0,1,2,3,4,5,6,7]};
const COUNT={1:6,2:8,3:5,4:5,5:4,6:6,7:5,9:6,10:8,11:8,12:4,13:4,14:4,15:8},BASE={};let nT=0;for(const k in COUNT){BASE[k]=nT;nT+=COUNT[k]}
export const EXTRA=nT;
export const table=first=>{const a=new Float32Array(128);for(const k in SETS)SETS[k].forEach((v,i)=>a[k*8+i]=first+BASE[k]+v);return a};
export function drawFacade(l){let st=1;for(const k in BASE)if(l>=BASE[k])st=+k;return draw(st,l-BASE[st])}
function draw(st,va){
  const a=sheet(),h=sheet(),r=rng(st*31+va*7+5);
  const WALL=255,TRIM=128,OWN=0,g=v=>`rgb(${v},${v},${v})`;
  const both=(f,col,hh,gl,ti)=>{for(const[c,s]of[[a,col],[h,`rgb(${hh},${gl},${ti})`]]){c.fillStyle=s;c.beginPath();f(c);c.fill()}};
  const R=(x,y,w,ht,col,hh,ti=WALL,gl=0)=>both(c=>c.rect(x,y,w,ht),col,hh,gl,ti);
  const arch=(x,y,w,ht,col,hh,ti=WALL,gl=0)=>both(c=>{c.moveTo(x,y+ht);c.lineTo(x,y+w/2);c.arc(x+w/2,y+w/2,w/2,Math.PI,0);c.lineTo(x+w,y+ht)},col,hh,gl,ti);
  const dark=(x,y,w,ht,al,up)=>{const q=a.createLinearGradient(0,y,0,y+ht);q.addColorStop(up?1:0,`rgba(24,12,12,${al})`);q.addColorStop(up?0:1,'rgba(24,12,12,0)');a.fillStyle=q;a.fillRect(x,y,w,ht)};
  // tuff: every stone has its own shade, which is what makes these walls look like Yerevan
  const stone=(bh,bw,jit=44,hue=20,dep=8,joint=172)=>{R(0,0,N,N,g(joint),112);for(let y=0,j=0;y<N;y+=bh,j++)for(let x=-bw*(j%2)/2;x<N;x+=bw){const v=246-r()*jit,t=(r()-.5)*hue,b=128+r()*dep;R(x+1,y+1,bw-2,bh-2,`rgb(${Math.min(255,v+t)|0},${v|0},${v-t|0})`,b)}
    for(let i=0;i<260;i++){a.fillStyle=`rgba(${r()<.5?'40,26,24':'255,246,236'},.07)`;a.fillRect(r()*N,r()*N,2+r()*7,1+r()*4)}};
  // strong horizontal bands of the old mansions
  const bands=(n,dep=1)=>{R(0,0,N,N,g(214),128);const b=N/n;for(let i=0;i<n;i++){const v=226+r()*20|0;R(0,i*b,N,b-7,g(v),128+44*dep);a.fillStyle='rgba(255,250,240,.12)';a.fillRect(0,i*b,N,3);a.fillStyle='rgba(14,8,8,.3)';a.fillRect(0,(i+1)*b-7,N,7);R(0,0,0,0,'#000',0)}for(let i=0;i<200;i++){a.fillStyle=`rgba(${r()<.6?'30,20,18':'255,240,226'},.08)`;a.fillRect(r()*N,r()*N,4+r()*16,1+r()*4)}};
  const pane=(x,y,w,ht,fr,{ar=0,mul=1,tr=.28,cur=.7,f=6}={})=>{const S=ar?arch:R;S(x,y,w,ht,fr,96,OWN);S(x+f,y+f,w-2*f,ht-2*f,'#28323c',40,OWN,255);const X=x+f,Wd=w-2*f,y0=ar?y+w*.42:y+f;
    if(r()<cur){a.globalAlpha=.55;a.fillStyle=['#dcd2c1','#cbb9a6','#e6e1d6'][r()*3|0];a.fillRect(X+1,y0+3,Wd*.18,y+ht-f-y0-5);a.fillRect(X+Wd*.82,y0+3,Wd*.18-1,y+ht-f-y0-5);a.globalAlpha=1}
    for(let i=1;i<=mul;i++)R(X+Wd*i/(mul+1)-2.5,ar?y+w*.5:y+f,5,ht-f-(ar?w*.5:f),fr,96,OWN);if(tr)R(X,y+(ar?w*.5:ht*tr)-2,Wd,5,fr,96,OWN);dark(X,y+f,Wd,24,.4)};
  const sill=(x,y,w,ti=TRIM)=>{R(x,y,w,10,g(248),214,ti);a.fillStyle='rgba(20,8,8,.4)';a.fillRect(x+3,y+10,w-6,7)};
  const goods=(x,y,w,ht)=>{for(let i=0;i<w/26;i++){a.fillStyle=['#c98f5f','#7d4650','#d9c493','#4f6e6a','#e0d6c2','#a5503f'][r()*6|0];const q=16+r()*ht*.45;a.fillRect(x+4+i*26,y+ht-q,18,q)}a.fillStyle='rgba(255,214,150,.26)';a.fillRect(x,y,w,ht*.3)};
  const shop=(fr,x0=12)=>{R(x0-6,12,N-2*x0+12,244,fr,110,OWN);R(x0,62,N-2*x0,184,'#2f2c29',30,OWN,200);goods(x0,62,N-2*x0,184);R(120,62,7,184,fr,110,OWN);R(4,16,248,44,'#7a2c30',214,OWN);dark(4,60,248,20,.5);R(x0,244,N-2*x0,12,'#5e5751',150,OWN)};
  const balus=(x,y,w,ht,col=g(250),ti=TRIM)=>{R(x,y,w,8,col,220,ti);R(x,y+ht-7,w,7,col,210,ti);const n=w/13|0;for(let i=0;i<n;i++){const X=x+(i+.5)*w/n;R(X-2.5,y+8,5,ht-15,col,190,ti);R(X-4,y+ht*.42,8,ht*.3,col,205,ti)}};
  const flower=(x,y,R0,ti=TRIM)=>{both(c=>c.arc(x,y,R0,0,7),g(214),200,0,ti);both(c=>{for(let k=0;k<6;k++){const t=k/6*6.283;c.moveTo(x+Math.cos(t)*R0*.8,y+Math.sin(t)*R0*.5);c.arc(x+Math.cos(t)*R0*.5,y+Math.sin(t)*R0*.5,R0*.27,0,7)}},g(150),120,0,ti)};
  const tri=(x,y,w,ht,ti=TRIM)=>{both(c=>{c.moveTo(x,y);c.lineTo(x+w/2,y-ht);c.lineTo(x+w,y)},g(250),226,0,ti);both(c=>{c.moveTo(x+16,y-5);c.lineTo(x+w/2,y-ht+9);c.lineTo(x+w-16,y-5)},g(196),150,0,ti)};
  const mud=()=>dark(0,N-80,N,80,.42,1);
  if(st===1){const fr='#5a3a28',wh='#e8e2d6';
    if(va===0){bands(7);R(66,38,124,196,g(246),200,TRIM);pane(80,54,96,164,fr,{});R(116,34,24,26,g(255),226,TRIM);sill(60,220,136);R(0,236,N,20,g(150),170);mud()}
    if(va===1){bands(7);arch(28,14,200,242,g(248),206,TRIM);arch(44,30,168,226,'#3a271d',96,OWN);arch(52,38,152,218,'#2f2a27',30,OWN,200);goods(56,130,144,112);R(124,60,8,196,'#3a271d',100,OWN);R(52,112,152,10,'#3a271d',110,OWN);R(114,8,28,34,g(255),226,TRIM);mud()}
    if(va===2){bands(12,.5);R(62,48,132,158,g(240),194,TRIM);pane(78,58,100,146,wh,{});R(54,34,148,14,g(255),232,TRIM);dark(62,48,132,14,.45);R(118,26,20,24,g(255),236,TRIM);sill(56,206,144);for(let i=0;i<4;i++)R(66+i*34,222,22,18,g(206),160,TRIM);R(0,248,N,8,g(238),196,TRIM)}
    if(va===3){bands(12,.5);arch(54,20,148,188,g(248),206,TRIM);arch(66,32,124,176,g(196),150,TRIM);pane(76,42,104,164,wh,{ar:1});R(116,10,24,32,g(255),232,TRIM);R(40,112,26,12,g(250),214,TRIM);R(190,112,26,12,g(250),214,TRIM);sill(50,206,156);R(0,248,N,8,g(238),196,TRIM)}
    if(va===4){bands(12,.5);R(50,30,156,226,g(244),200,TRIM);pane(68,42,120,214,wh,{mul:2,tr:.24});R(40,14,176,16,g(255),236,TRIM);tri(48,14,160,14);dark(50,30,156,16,.5)}
    if(va===5){bands(7);arch(30,10,196,246,g(250),210,TRIM);arch(50,30,156,226,'#40291d',60,OWN);for(const x of[58,132]){R(x,112,66,60,'#54372a',96,OWN);R(x,182,66,64,'#54372a',96,OWN)}arch(58,38,140,70,'#28323c',40,OWN,255);for(let i=0;i<5;i++)R(66+i*28,50,4,58,'#1c1a1a',130,OWN);R(126,108,5,148,'#22160f',40,OWN);mud()}}
  if(st===2){const wh='#e9e2d4';
    if(va===0){stone(36,80,50,18,14);arch(66,52,124,204,g(236),196,TRIM);pane(82,68,92,172,'#5b4030',{ar:1});sill(70,238,116);R(0,0,N,10,g(236),200,TRIM);mud()}
    if(va===1){stone(36,80,50,18,14);arch(16,10,224,246,g(242),206,TRIM);for(let i=0;i<11;i++){const t=Math.PI*(1+i/10),x=128+Math.cos(t)*106,y=122+Math.sin(t)*106;a.strokeStyle='rgba(30,14,12,.4)';a.lineWidth=2;a.beginPath();a.moveTo(x,y);a.lineTo(128+Math.cos(t)*94,122+Math.sin(t)*94);a.stroke()}arch(34,28,188,228,'#3c2d25',90,OWN);arch(42,36,172,220,'#2f2a27',30,OWN,200);goods(46,128,164,112);R(94,60,6,196,'#3c2d25',100,OWN);R(156,60,6,196,'#3c2d25',100,OWN);R(42,116,172,12,'#3c2d25',120,OWN);mud()}
    if(va===2){stone(28,62);R(72,44,112,166,g(226),160,TRIM);pane(82,52,92,152,wh,{});sill(64,206,128)}
    if(va===3){stone(28,62);for(const x of[50,134]){arch(x-7,34,86,176,g(232),186,TRIM);pane(x,42,72,162,wh,{ar:1,mul:1})}R(121,90,14,118,g(246),220,TRIM);R(117,82,22,12,g(255),232,TRIM);sill(38,206,180);R(0,0,N,14,g(230),190,TRIM)}
    if(va===4){stone(28,62);R(22,0,212,N,g(238),190,TRIM);R(42,14,172,230,g(92),30,WALL);dark(42,14,172,110,.75);pane(84,52,88,176,wh,{cur:1});for(const x of[22,210]){R(x,0,24,N,g(250),222,TRIM);R(x+8,8,7,N-16,g(205),190,TRIM)}balus(42,184,172,60);R(16,244,224,12,g(246),216,TRIM)}
    if(va===5){stone(28,62);arch(14,18,228,238,g(244),210,TRIM);both(c=>{for(let i=0;i<13;i++){const t=Math.PI*(1+i/12);c.moveTo(134+Math.cos(t)*104,132+Math.sin(t)*104);c.arc(128+Math.cos(t)*104,132+Math.sin(t)*104,6,0,7)}},g(180),150,0,TRIM);arch(36,40,184,216,g(92),30,WALL);dark(36,60,184,120,.7);for(const x of[50,106,162])pane(x,104,44,130,wh,{ar:1,mul:0,f:5});for(const x of[97,153]){R(x,120,8,72,g(250),200,TRIM);R(x-4,112,16,9,g(255),216,TRIM)}balus(38,186,180,58);R(10,244,236,12,g(246),216,TRIM)}
    if(va===6){stone(28,62);R(68,54,120,158,g(236),182,TRIM);pane(80,64,96,142,wh,{});tri(54,52,148,30);R(56,50,144,9,g(255),234,TRIM);sill(60,208,136);R(78,220,100,22,g(216),150,TRIM);for(let i=0;i<4;i++)flower(92+i*24,231,8);R(0,248,N,8,g(240),200,TRIM)}
    if(va===7){stone(36,80,50,18,14);arch(14,4,228,252,g(246),212,TRIM);arch(36,26,184,230,'#1c1614',20,OWN);dark(36,120,184,136,.5,1);R(36,196,184,60,'#4a413b',26,OWN);a.fillStyle='rgba(190,200,190,.28)';a.fillRect(72,120,112,80);mud()}}
  if(st===3){const fr='#ded8cc';const pl=()=>{stone(43,86,24,8,3,212);a.fillStyle='rgba(255,250,240,.05)';a.fillRect(0,0,N,N)};
    if(va===0){stone(32,86,44,12,20);pane(28,74,200,120,fr,{mul:3,tr:.35});R(20,194,216,9,g(240),200,TRIM);R(0,0,N,12,g(246),200,TRIM);mud()}
    if(va===1){stone(32,86,44,12,20);shop('#4a4644',10);mud()}
    if(va===2||va===3){pl();R(0,60,N,128,g(208),104,TRIM);pane(-6,70,136,108,fr,{mul:1,tr:.32});pane(126,70,136,108,fr,{mul:1,tr:.32});R(0,186,N,10,g(255),222,TRIM);R(0,50,N,10,g(250),214,TRIM);if(va===3)R(0,8,N,8,g(240),190,TRIM)}
    if(va===4){pl();R(70,0,116,N,g(196),90,TRIM);for(let j=0;j<4;j++)for(let i=0;i<3;i++){R(80+i*34,j*64+3,29,57,'#33424c',44,OWN,255)}for(const x of[58,186])R(x,0,12,N,g(250),224,TRIM)}}
  if(st===4){const fr='#efece4';
    if(va===0){stone(32,58,66,28,8);pane(70,60,116,126,'#7b6a5c',{mul:2,tr:0});for(let i=0;i<8;i++)R(76+i*15,64,3,118,'#3c3a3a',150,OWN);sill(64,186,128);R(0,238,N,18,g(150),170);mud()}
    if(va===1){stone(32,58,66,28,8);shop('#8f9496');mud()}
    if(va===2){stone(32,58,66,28,6);pane(62,58,132,128,fr,{mul:2,tr:0,cur:.9});sill(56,186,144);if(r()<2){R(204,168,40,32,'#d6d4ce',206,OWN);both(c=>c.arc(224,184,11,0,7),'#8d8c88',150,0,OWN)}}
    if(va===3){stone(32,58,66,28,6);R(18,14,220,242,g(120),50);dark(18,14,220,120,.6);pane(36,40,96,216,fr,{mul:1,tr:.2});pane(142,40,80,132,fr,{mul:1,tr:0});dark(18,14,220,60,.45)}
    if(va===4){stone(32,58,66,28,8);R(56,40,144,216,g(240),196,TRIM);R(72,56,112,200,'#4b3a30',60,OWN);R(80,64,46,192,'#5d483b',90,OWN);R(130,64,46,192,'#5d483b',90,OWN);R(80,64,96,40,'#28323c',40,OWN,255);R(36,24,184,18,g(255),240,TRIM);dark(56,42,144,22,.5);mud()}}
  if(st===5){const fr='#eceae4',slab=()=>{stone(64,64,40,16,4,150)};
    if(va===0){slab();R(40,20,176,216,g(214),120);pane(56,64,144,120,'#6b6660',{mul:2,tr:0});for(let i=0;i<9;i++)R(62+i*16,68,3,112,'#4c4a4a',150,OWN);R(0,0,N,16,g(250),214,TRIM);mud()}
    if(va===1){slab();shop('#5b5f63',6);mud()}
    if(va===2){slab();pane(58,60,140,126,fr,{mul:2,tr:0,cur:.9});R(52,186,152,8,g(244),200,TRIM);R(0,0,N,6,g(226),160,TRIM)}
    if(va===3){slab();R(0,8,N,248,g(110),44);dark(0,8,N,130,.65);pane(22,48,100,208,fr,{mul:1,tr:0});pane(136,48,96,130,fr,{mul:1,tr:0});dark(0,8,N,60,.4);R(0,0,N,9,g(255),224,TRIM);for(const x of[0,246])R(x,0,10,N,g(250),220,TRIM)}}
  if(st===6){const fr='#4d4238',tv=()=>{stone(43,86,26,10,3,190);for(let i=0;i<70;i++){a.fillStyle=`rgba(${r()<.5?'120,88,62':'255,250,238'},.12)`;a.fillRect(r()*N,r()*N,20+r()*70,1+r()*3)}};
    if(va===0||va===1){tv();for(const x of[0,222]){R(x,0,34,N,g(250),216,TRIM);R(x,214,34,42,'#5d5652',226,OWN)}R(34,14,188,242,'#352c26',70,OWN);R(42,72,172,184,'#2f2c29',30,OWN,200);goods(42,72,172,172);R(42,20,172,42,va?'#2b2624':'#6b2230',120,OWN);R(125,72,6,184,'#352c26',100,OWN);R(0,0,N,8,g(255),226,TRIM)}
    if(va===2){tv();R(54,20,148,222,g(244),186,TRIM);pane(66,30,124,206,fr,{mul:1,tr:.22,cur:.6});for(let i=0;i<9;i++)R(64+i*16,176,3,60,'#26221f',190,OWN);R(58,172,140,6,'#26221f',210,OWN);R(46,240,164,10,g(255),224,TRIM)}
    if(va===3){R(0,0,N,N,'#4b423a',110,OWN);for(let i=0;i<3;i++){R(6+i*84,8,77,170,'#2a3945',40,OWN,255);R(6+i*84,186,77,62,'#33434c',60,OWN,200)}R(0,0,N,6,g(240),200,TRIM)}
    if(va===4){tv();for(const x of[38,142]){R(x-8,52,92,124,g(246),190,TRIM);pane(x,60,76,108,fr,{mul:0,tr:0})}R(0,0,N,16,g(255),226,TRIM);R(0,200,N,10,g(250),214,TRIM)}
    if(va===5){tv();for(const x of[0,222]){R(x,0,34,N,g(250),216,TRIM)}arch(20,10,216,246,g(250),214,TRIM);arch(38,28,180,228,fr,90,OWN);arch(46,36,164,220,'#2a343c',40,OWN,255);for(const x of[98,152])R(x,44,6,212,fr,96,OWN);R(46,118,164,7,fr,96,OWN);R(0,248,N,8,g(255),226,TRIM)}}
  if(st===7){const fr='#33363b',cl=()=>{stone(51,102,20,8,3,178)};
    if(va===0){cl();R(30,20,196,236,g(226),150,TRIM);pane(44,34,168,222,fr,{mul:2,tr:.25});mud()}
    if(va===1){cl();shop('#2f3338',8)}
    if(va===2||va===3){cl();pane(52,36,152,204,fr,{mul:1,tr:0,cur:.8});R(52,166,152,72,'#9fb1b6',150,OWN,110);R(48,160,160,6,'#d9dcdc',224,OWN);R(44,240,168,10,g(252),214,TRIM);if(va===3)R(0,0,N,14,g(255),224,TRIM)}
    if(va===4){R(0,0,N,N,'#3a4046',110,OWN);for(let i=0;i<2;i++)R(6+i*126,6,118,196,'#2c4050',40,OWN,255);R(6,208,244,40,'#4c5c66',90,OWN,160);R(0,250,N,6,g(255),220,TRIM);for(const x of[0,246])R(x,0,10,N,g(252),224,TRIM)}}
  if(st===9){const wh='#e7e1d4';
    if(va===0){stone(43,100,56,10,40);R(68,64,120,152,g(220),180,TRIM);pane(80,74,96,136,'#5b4a3c',{});sill(62,212,132);R(110,48,36,28,g(250),220,TRIM);R(0,0,N,14,g(250),214,TRIM);mud()}
    if(va===1||va===5){stone(43,100,56,10,40);arch(38,18,180,238,g(248),212,TRIM);arch(58,38,140,218,'#33251c',50,OWN);arch(66,46,124,100,'#28323c',40,OWN,255);R(62,118,64,138,'#5a3c2a',86,OWN);R(130,118,64,138,'#5a3c2a',86,OWN);mud()}
    if(va===2||va===3){stone(30,70,46,16,8);for(const x of[0,228]){R(x,0,28,N,g(246),214,TRIM);R(x+(x?8:4),10,14,N-20,g(222),188,TRIM)}R(62,34,132,184,g(238),190,TRIM);if(va===3)pane(76,30,104,184,wh,{ar:1});else{pane(76,46,104,168,wh,{});R(52,24,152,14,g(255),236,TRIM)}sill(56,214,144);if(va===3)R(0,0,N,12,g(255),226,TRIM)}
    if(va===4){stone(30,70,46,16,8);arch(24,12,208,244,g(250),214,TRIM);arch(44,32,168,224,wh,96,OWN);arch(52,40,152,216,'#28323c',40,OWN,255);for(const x of[98,150])R(x,48,6,208,wh,96,OWN);R(52,120,152,7,wh,96,OWN)}}
  // private houses: 0 white window in a stone frame, 1 wooden window behind a grille, 2 front door, 3 metal gate, 4 glazed veranda, 5 arched window, 6 small window, 7 bare wall
  const coat=()=>{R(0,0,N,N,g(232),128);for(let i=0;i<420;i++){a.fillStyle=`rgba(${r()<.55?'70,56,46':'255,250,240'},.05)`;a.fillRect(r()*N,r()*N,6+r()*44,2+r()*10)}for(let i=0;i<5;i++){const x=r()*N;a.fillStyle='rgba(60,48,40,.07)';a.fillRect(x,r()*90,2+r()*7,60+r()*110)}for(let i=0;i<3;i++){let x=r()*N,y=r()*N;a.strokeStyle='rgba(50,38,32,.28)';a.lineWidth=1;a.beginPath();a.moveTo(x,y);for(let k=0;k<6;k++)a.lineTo(x+=(r()-.5)*26,y+=8+r()*10);a.stroke()}};
  if(st===10){coat();const wh='#ece9e1';
    if(va===0){R(40,56,176,146,g(246),188,TRIM);pane(54,68,148,118,wh,{mul:2,tr:0,cur:.95});sill(36,190,184);dark(54,68,148,20,.35)}
    if(va===1){R(62,52,132,156,g(238),182,TRIM);pane(74,64,108,132,'#6a4a34',{mul:1,tr:.3,cur:.9});for(let i=0;i<9;i++)R(78+i*12.4,66,2.5,128,'#2c2f31',170,OWN);for(const y of[98,130,162])R(76,y,104,2.5,'#2c2f31',176,OWN);sill(56,198,144)}
    if(va===2){R(56,38,144,218,g(250),196,TRIM);R(66,48,124,208,g(150),90,TRIM);R(74,92,108,164,g(236),140,TRIM);R(74,54,108,32,'#28323c',40,OWN,255);for(const y of[104,176])for(const x of[84,134]){R(x,y,40,60,g(190),112,TRIM);R(x+5,y+5,30,50,g(240),150,TRIM)}R(126,92,4,164,g(110),90,TRIM);R(118,170,6,18,'#c9b27a',210,OWN);dark(66,48,124,26,.5)}
    if(va===3){R(10,30,236,226,g(120),70,TRIM);R(16,36,224,220,g(226),136,TRIM);for(let i=0;i<14;i++){R(16+i*16,36,3,220,g(168),108,TRIM);R(19+i*16,36,3,220,g(250),156,TRIM)}for(const y of[40,140,240])R(16,y,224,8,g(205),176,TRIM);R(126,36,5,220,g(70),60,TRIM);for(const x of[72,184]){R(x-20,70,40,50,g(200),170,TRIM);both(c=>{c.moveTo(x,74);c.lineTo(x+15,95);c.lineTo(x,116);c.lineTo(x-15,95)},g(246),200,0,TRIM)}R(112,150,8,22,'#2c2d2e',214,OWN);a.fillStyle='rgba(90,50,26,.16)';for(let i=0;i<26;i++)a.fillRect(16+r()*220,200+r()*50,3+r()*12,3+r()*20)}
    if(va===4){R(0,24,N,232,g(236),170,TRIM);R(4,150,248,102,g(168),130,TRIM);for(let i=0;i<8;i++)R(8+i*31,156,26,90,g(200+r()*16),152,TRIM);for(let i=0;i<6;i++){R(6+i*41.5,34,36,54,'#2b3640',44,OWN,255);R(6+i*41.5,94,36,50,'#2b3640',44,OWN,255);if(r()<.6){a.fillStyle='rgba(226,214,196,.75)';a.fillRect(8+i*41.5,60+r()*30,32,80-r()*30)}}R(0,144,N,8,g(252),206,TRIM);dark(0,24,N,20,.4)}
    if(va===5){arch(58,40,140,168,g(246),190,TRIM);R(116,30,24,24,g(255),220,TRIM);pane(72,54,112,144,wh,{ar:1,mul:1,cur:.9});sill(50,198,156)}
    if(va===6){R(94,78,68,72,g(240),180,TRIM);pane(101,85,54,58,wh,{mul:0,tr:0,cur:1});sill(90,146,76)}
    if(va===7){R(60,30,14,10,'#4a4644',60,OWN)}}
  // garages, workshops and public buildings: 0 bare wall, 1 garage gate, 2 strip of high windows, 3 roller shutter, 4 office window, 5 double glass door, 6 steel door, 7 shop window
  if(st===11){coat();const wh='#e6e4de';
    if(va===0){for(let i=0;i<4;i++){a.fillStyle='rgba(60,46,36,.08)';a.fillRect(r()*N,0,8+r()*26,80+r()*150)}}
    if(va===1){R(18,34,220,222,g(206),180,WALL);R(26,42,204,214,g(228),110,TRIM);R(26,42,102,214,g(236),122,TRIM);for(const x of[26,130]){R(x+4,46,92,5,g(180),160,TRIM);R(x+4,148,92,6,g(180),160,TRIM);R(x+4,246,92,6,g(180),160,TRIM);for(let i=0;i<2;i++){a.strokeStyle='rgba(20,20,20,.18)';a.lineWidth=3;a.beginPath();a.moveTo(x+6,i?154:52);a.lineTo(x+94,i?244:146);a.stroke()}}R(126,42,4,214,g(60),50,TRIM);R(110,140,12,20,'#2b2c2d',210,OWN);for(let i=0;i<40;i++){a.fillStyle='rgba(120,62,28,.2)';a.fillRect(28+r()*200,200+r()*54,2+r()*10,3+r()*22)}dark(26,42,204,22,.45)}
    if(va===2){R(8,52,240,82,g(214),160,TRIM);for(let i=0;i<6;i++)for(let j=0;j<2;j++)R(14+i*39,58+j*37,34,33,r()<.15?'#8d9087':'#2f3a42',46,OWN,r()<.85?255:0);sill(4,134,248);for(let i=0;i<5;i++){a.fillStyle='rgba(70,52,40,.12)';a.fillRect(20+r()*210,144,4+r()*10,40+r()*60)}}
    if(va===3){R(14,30,228,226,g(206),176,WALL);for(let y=40;y<256;y+=9){R(24,y,208,5,g(232),140,TRIM);R(24,y+5,208,4,g(150),104,TRIM)}R(20,28,216,16,g(196),206,TRIM);R(122,236,12,8,'#26282a',210,OWN);dark(24,44,208,20,.5)}
    if(va===4){R(30,54,196,150,g(246),186,TRIM);pane(42,66,172,126,wh,{mul:2,tr:.3,cur:.7});sill(28,194,200)}
    if(va===5){R(20,30,216,226,g(248),196,TRIM);R(32,44,192,212,'#4a4f53',100,OWN);for(let i=0;i<4;i++)R(38+i*47,90,40,160,'#2b3640',44,OWN,255);R(38,52,180,32,'#2b3640',44,OWN,255);for(const x of[122,132])R(x,150,4,36,'#d5d7d6',214,OWN)}
    if(va===6){R(82,58,92,198,g(196),150,TRIM);R(90,66,76,190,g(230),128,TRIM);R(150,160,8,14,'#2b2c2d',210,OWN);dark(90,66,76,20,.4)}
    if(va===7){R(10,40,236,196,g(246),180,TRIM);R(20,50,216,176,'#3c4044',100,OWN);for(let i=0;i<3;i++)R(26+i*70,56,64,164,'#2b3640',44,OWN,255);sill(8,226,240)}}
  // apartment blocks by district: 12 panels with a coloured apron, 13 ribs and coloured strips, 14 pebble panels with a relief. Slots: ground, shop, middle, loggia
  if(st>=12&&st<=14){const fr='#eceae4',seam=()=>{stone(st===13?64:128,st===13?128:256,26,10,3,150);for(let i=0;i<(st===14?900:260);i++){const q=r();a.fillStyle=`rgba(${q<.5?'60,50,46':'255,250,242'},${st===14?.16:.07})`;a.fillRect(r()*N,r()*N,st===14?2:3+r()*8,st===14?2:1+r()*4)}for(let i=0;i<4;i++){a.fillStyle='rgba(50,42,38,.06)';a.fillRect(r()*N,190,3+r()*8,66)}};seam();
    if(va===0){pane(58,70,140,104,'#77726b',{mul:2,tr:0});for(let i=0;i<9;i++)R(64+i*15.5,74,3,96,'#3f4143',160,OWN);sill(50,174,156);R(0,0,N,14,g(248),208,TRIM);mud()}
    if(va===1){shop('#54585c',6);mud()}
    if(va===2){if(st===12){R(30,40,196,206,g(246),158,WALL);R(38,176,180,62,g(236),130,TRIM);for(let i=1;i<6;i++)R(38+i*30,176,2,62,g(196),110,TRIM);pane(44,50,168,116,fr,{mul:2,tr:0,cur:.85});R(34,166,188,9,g(252),204,WALL)}
      if(st===13){R(34,0,188,N,g(228),104,TRIM);for(const x of[0,222])R(x,0,34,N,g(250),206,WALL);pane(48,54,160,122,fr,{mul:1,tr:.3,cur:.85});R(42,176,172,9,g(255),196,WALL);for(let i=0;i<5;i++)R(56+i*31,196,20,48,g(206),134,TRIM)}
      if(st===14){R(36,34,184,152,g(250),186,WALL);pane(50,48,156,126,fr,{mul:2,tr:0,cur:.85});R(20,196,216,48,g(224),146,TRIM);for(let i=0;i<5;i++)both(c=>{const X=42+i*43;c.moveTo(X,200);c.lineTo(X+18,220);c.lineTo(X,240);c.lineTo(X-18,220)},g(250),190,0,TRIM)}}
    if(va===3){R(0,8,N,248,g(118),46);dark(0,8,N,130,.55);pane(20,46,104,210,fr,{mul:1,tr:0});pane(136,46,98,132,fr,{mul:1,tr:0});dark(0,8,N,60,.35);R(0,0,N,9,g(252),220,TRIM);for(const x of[0,244])R(x,0,12,N,g(250),220,st===13?TRIM:WALL)}}
  // parts of blocks: 0 blind panel, 1 relief rosette, 2 stair window of glass blocks, 3 coloured panel, 4 bathroom window, 5 white glazed balcony, 6 wooden glazed balcony, 7 pierced screen
  if(st===15){stone(128,256,20,8,3,150);for(let i=0;i<300;i++){a.fillStyle=`rgba(${r()<.5?'60,50,46':'255,250,242'},.07)`;a.fillRect(r()*N,r()*N,3+r()*8,1+r()*4)}
    if(va===1){R(16,16,224,224,g(232),146,TRIM);both(c=>c.arc(128,128,96,0,7),g(248),196,0,TRIM);both(c=>c.arc(128,128,84,0,7),g(206),134,0,TRIM);for(let k=0;k<8;k++){const t=k/8*6.283;both(c=>{c.moveTo(128,128);c.quadraticCurveTo(128+Math.cos(t+.5)*62,128+Math.sin(t+.5)*62,128+Math.cos(t+.1)*82,128+Math.sin(t+.1)*82);c.quadraticCurveTo(128+Math.cos(t)*44,128+Math.sin(t)*44,128,128)},g(252),204,0,TRIM)}}
    if(va===2){R(20,0,216,N,g(236),180,TRIM);for(let y=0;y<8;y++)for(let x=0;x<6;x++){const v=120+r()*60|0;R(30+x*33,y*32+2,31,28,`rgb(${v*.72|0},${v*.82|0},${v*.83|0})`,96+r()*20,OWN,120)}R(20,116,216,14,g(252),206,TRIM)}
    if(va===3){R(6,4,244,248,g(236),140,TRIM);for(let i=1;i<4;i++)R(6+i*61,4,3,248,g(196),116,TRIM)}
    if(va===4){R(92,64,72,72,g(246),178,TRIM);pane(98,70,60,60,'#eceae4',{mul:0,tr:0,cur:1})}
    if(va===5||va===6){const f=va===5?'#f1f0ec':'#8a6a4a';R(0,0,N,N,f,130,va===5?OWN:TRIM);R(0,150,N,98,g(226),118,TRIM);for(let i=1;i<9;i++)R(i*28.4,150,2,98,g(186),100,TRIM);const n=va===5?4:6,w=N/n;for(let i=0;i<n;i++){R(i*w+4,12,w-8,va===5?128:86,'#33414c',50,OWN,255);if(va===6)R(i*w+4,104,w-8,38,'#33414c',50,OWN,255);if(r()<.65){a.fillStyle=`rgba(${['232,224,208','206,190,170','190,204,206'][r()*3|0]},.72)`;const q=20+r()*70;a.fillRect(i*w+6,14,w-12,q)}}R(0,142,N,9,f,196,va===5?OWN:TRIM);R(0,246,N,10,g(250),190,TRIM)}
    if(va===7){R(0,0,N,N,'#2f2c2b',30,OWN);for(let y=0;y<4;y++)for(let x=0;x<4;x++){const X=x*64+32,Y=y*64+32;both(c=>{c.rect(X-32,Y-32,64,8);c.rect(X-32,Y-32,8,64)},g(244),190,0,TRIM);both(c=>{c.moveTo(X+4,Y-20);c.lineTo(X+28,Y+4);c.lineTo(X+4,Y+28);c.lineTo(X-20,Y+4)},g(236),176,0,TRIM)}}}
  return[a.getImageData(0,0,AT.n,AT.n).data,h.getImageData(0,0,AT.n,AT.n).data]}

// how each family is built: bay width, storey height, extra height on top, cornice depth and height
const F={1:{bw:2.9,fh:4.3,ex:.9,co:.7,ch:.6,sh:.3,per:4},2:{bw:3.3,fh:3.75,ex:.9,co:.85,ch:.75,sh:.8,per:4},3:{bw:3.8,fh:3.6,ex:.8,co:.25,ch:.4,sh:.35,per:0},4:{bw:3.2,fh:3.15,ex:.5,co:.45,ch:.3,sh:.5,per:4},5:{bw:3.4,fh:3,ex:1.1,co:.2,ch:.7,sh:.4,per:3},6:{bw:3.5,fh:3.75,ex:1,co:.8,ch:.5,sh:1,per:5},7:{bw:3.6,fh:3.35,ex:1.2,co:.35,ch:.5,sh:.6,per:4},8:{bw:3,fh:3.6,ex:.6,co:.2,ch:.4,sh:.5,per:0},9:{bw:3.7,fh:4.3,ex:1.1,co:.9,ch:.8,sh:0,per:0}};
export function applyLooks(rows){ // called while loading, before walls are made: gives buildings their real floors
  const{names,colours}=rows[0],m=new Map;for(let i=1;i<rows.length;i++)m.set(rows[i][0],rows[i]);
  const set=(id,b)=>{const q=m.get(id);if(!q||b.sp)return;b.str=names[q[6]];if(q[4])b.fl=q[4];if(!q[1]){b.h=b.fl*3.1+.3;return}const f=F[q[1]];b.lk={s:q[1],c:colours[q[2]],t:colours[q[3]],f:q[5]};b.h=b.fl*f.fh+f.ex};
  set.row=(q,b)=>{if(!q)return;const f=F[q[1]];b.str=q[6];b.fl=q[4];b.lk={s:q[1],c:q[2],t:q[3],f:q[5]};b.h=b.fl*f.fh+f.ex};return set}
const HS={},SR=T.SRGBColorSpace,pale=c=>{new T.Color(c).getHSL(HS,SR);const l=HS.l;return new T.Color().setHSL(HS.h,Math.min(1,HS.s*(l<.42?1:l>.7?1.05:1)),l+(1-l)*(l<.42?.09:l<.62?.13:.05),SR)};
const stoneC=new T.Color(),m1=new T.Color(),dk=new T.Color('#8f8883'),wt=new T.Color('#f3efe6');
export const railTex=()=>{const c=cv(256,128),x=c.getContext('2d');x.clearRect(0,0,256,128);x.strokeStyle='#fff';x.fillStyle='#fff'; // left: wrought iron, right: stone balusters
  x.fillRect(0,4,128,9);x.fillRect(0,112,128,9);x.lineWidth=7;for(let i=0;i<8;i++)x.fillRect(4+i*16,8,5,110);x.lineWidth=5;for(let i=0;i<4;i++){x.beginPath();x.arc(16+i*32,62,13,0,7);x.stroke()}
  x.fillRect(128,0,128,18);x.fillRect(128,108,128,20);for(let i=0;i<4;i++){const X=144+i*32;x.fillRect(X-4,10,8,104);x.beginPath();x.ellipse(X,74,11,24,0,0,7);x.fill()}
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.wrapS=T.ClampToEdgeWrapping;t.anisotropy=4;return t};
export class Rails{constructor(){this.p=[];this.n=[];this.u=[];this.c=[];this.i=[];this.k=0} // see-through railings, drawn only close by
  add(a,b,y,h,kind,col,n){const L=Math.hypot(b[0]-a[0],b[1]-a[1]),m=Math.max(1,Math.round(L/1.5)),u0=kind*.5+.004,u1=kind*.5+.496;for(let i=0;i<m;i++){const s=i/m,e=(i+1)/m,q=[[s,0],[e,0],[e,1],[s,1]];for(const[t,v]of q){this.p.push(a[0]+(b[0]-a[0])*t,y+v*h,a[1]+(b[1]-a[1])*t);this.n.push(n[0],0,n[1]);this.u.push(t===s?u0:u1,v);this.c.push(col.r,col.g,col.b)}const k=this.k;this.i.push(k,k+1,k+2,k,k+2,k+3);this.k+=4}}
  geo(){const g=new T.BufferGeometry(),f=(n,a,s)=>g.setAttribute(n,new T.BufferAttribute(new Float32Array(a),s));f('position',this.p,3);f('normal',this.n,3);f('uv',this.u,2);f('color',this.c,3);g.setIndex(new T.BufferAttribute(new Uint32Array(this.i),1));g.computeBoundingSphere();return g}}
// a solid lump of stone, given as a three.js geometry, copied into the building buffer
export function stoneGeo(B,g,M,col,sd,kind=6){const q=g.parameters||{},box=g.type==='BoxGeometry',ex=g.type==='ExtrudeGeometry',su=box?Math.max(q.width,q.depth)/3:ex?.33:g.type==='CylinderGeometry'?Math.max(1,Math.round(q.radiusTop*2)):1.2,sv=box?q.height/3:ex?.33:q.height?q.height/3:1.2,v0=kind===3?3:1.2;g.applyMatrix4(M);const p=g.attributes.position,n=g.attributes.normal,u=g.attributes.uv,o=B.k;for(let i=0;i<p.count;i++)B.v(p.getX(i),p.getY(i),p.getZ(i),n.getX(i),n.getY(i),n.getZ(i),(u?u.getX(i):0)*su,(u?u.getY(i):0)*sv+v0,kind,kind===3?60:1,sd,0,col);if(g.index)for(let i=0;i<g.index.count;i++)B.i.push(o+g.index.getX(i));else for(let i=0;i<p.count;i++)B.i.push(o+i);g.dispose()}
const M=new T.Matrix4(),X=new T.Vector3(),Y=new T.Vector3(0,1,0),Z=new T.Vector3();
export function dress(b,B,D,E,R,lite){
  const K=scheme(b),{s,f:ft}=b.lk,f=F[s],sd=b.seed,col=pale(K?K.c:b.lk.c).offsetHSL((sd%13-6)*.0012,0,(sd%17-8)*.004),tr=K?new T.Color(K.t):b.lk.t?pale(b.lk.t):new T.Color().copy(col).lerp(wt,s===1?.12:s===4?.1:s===5?.62:s===7?.4:.2),FL=b.fl,fh=(b.h-f.ex)/FL,top=b.top,arched=ft.includes('a')||(!ft&&(s===1?sd%3===0:s===2?sd%4<2:s===9&&sd%2)),plain=ft.includes('N');
  let per=plain?0:f.per;if(s===2)per=[4,5,4,6][sd%4];if(s===4)per=[3,4,3,5][sd%4];if(s===5)per=[2,3,3,4][sd%4];if(s===7)per=[3,4,5,0][sd%4];if(s===1&&FL<2)per=0;
  const st=s===8?3:9+(K?K.k:s),sh=s===8?.6:Math.min(.96,f.sh)+(arched?1:0)+2*per,y0=b.y0;B.tr=tr;
  if(ft.includes('X')){church(b,(g,m,c,k)=>stoneGeo(B,g,m,c,sd,k),ft.includes('t')?1.25:1,pale);return true}
  // which side looks at the street
  const r0=b.rings[0];let fi=-1,fs=-1;const own=b.str?edgesNear(b.x,b.z,90).filter(e=>e.nm>=0&&W.names[e.nm][0]===b.str):[],toOwn=(x,z)=>{let m=1e9;for(const e of own)for(let i=1;i<e.p.length;i++){const a=e.p[i-1],q=e.p[i],dx=q[0]-a[0],dz=q[1]-a[1],t=clamp(((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1));m=Math.min(m,Math.hypot(a[0]+dx*t-x,a[1]+dz*t-z))}return m};for(let i=0;i<r0.length;i++){const p=r0[i],q=r0[(i+1)%r0.length],L=Math.hypot(q[0]-p[0],q[1]-p[1]);if(L<7)continue;const mx=(p[0]+q[0])/2,mz=(p[1]+q[1])/2,nx=(q[1]-p[1])/L,nz=-(q[0]-p[0])/L,g=buildingAt(mx+nx*5,mz+nz*5);let k=L/(g&&g!==b?90:g?60:1);const e=nearestRoad(mx+nx*8,mz+nz*8,5,60);if(e){const c=e.e?.c??4;k/=(6+(e.d??30))*(c<4?1:c<5?1.6:2.6)}else k/=80;if(own.length){const d1=toOwn(mx,mz),d2=toOwn(mx+nx*4,mz+nz*4);if(d2<d1-1.5&&d1<90)k=Math.max(k,L*3/(4+d1))}if(k>fs){fs=k;fi=i;b.front=[mx,mz,nx,nz,L]}}
  const long=Math.max(...r0.map((p,i)=>{const q=r0[(i+1)%r0.length];return Math.hypot(q[0]-p[0],q[1]-p[1])}));
  for(const r of b.rings){const n=r.length,nr=r.map((p,i)=>{const z=r[(i+1)%n],L=Math.hypot(z[0]-p[0],z[1]-p[1])||1;return[(z[1]-p[1])/L,-(z[0]-p[0])/L,L]});
    const mit=(j,o)=>{const q=nr[(j-1+n)%n],w=nr[j%n],P=r[j%n],dd=1+q[0]*w[0]+q[1]*w[1],kk=dd>.35?1/dd:1;return[P[0]+(q[0]+w[0])*kk*o,P[1]+(q[1]+w[1])*kk*o]};
    for(let i=0;i<n;i++){const p=r[i],z=r[(i+1)%n],[nx,nz,L]=nr[i],win=L>2.2&&!ft.includes('B'),nb=win?Math.max(1,Math.round(L/f.bw)):L/3,S=win?st:6,c0=64-(nb>>1),u0=win&&s!==8?c0:0,v0=(b.lo-1-y0)/fh,v1=b.h/fh,tx=(z[0]-p[0])/L,tz=(z[1]-p[1])/L;
      const V=(P,y,u,v)=>B.v(P[0],y,P[1],nx,0,nz,u,v,S,FL,sd,sh,col);const end=K&&K.end&&FL>6&&r===r0&&i!==fi&&L>6&&L<17&&L<long*.62; // the blind end of a panel block, with a painted or carved strip
      if(end){const m=Math.max(3,Math.round(L/3.6)),pt=j=>[p[0]+tx*L*j/m,p[1]+tz*L*j/m];tile(B,p,z,b.lo-1,y0+.01,[nx,nz],15,0,0,0,FL,sd,3,col,tr);for(let j=0;j<m;j++)tile(B,pt(j),pt(j+1),y0,top,[nx,nz],15,j===m>>1||m%2===0&&j===(m>>1)-1?K.end:j===0||j===m-1?(sd%3?0:4):0,j+1,0,FL,sd,3,col,tr,FL)}
      else B.q(V(p,b.lo-1,u0,v0),V(p,top,u0,v1),V(z,top,u0+nb,v1),V(z,b.lo-1,u0+nb,v0));
      if(L>.6){const ring=(y0,y1,o,c=tr,low)=>{const A=mit(i,o),e=mit(i+1,o),U=nb,k=.35*Math.min(1,(y1-y0));m1.copy(c);const w=(P,y,a,b2,c2,u,v)=>B.v(P[0],y,P[1],a,b2,c2,b2?u:u*f.bw/3,b2?v:(y-y0)/3-40,6,1,sd,0,m1);
          if(!low)B.q(w(p,y0,0,-1,0,0,0),w(A,y0+k,0,-1,0,0,.2),w(e,y0+k,0,-1,0,U,.2),w(z,y0,0,-1,0,U,0));B.q(w(A,y0+k,nx,0,nz,0,-1),w(A,y1,nx,0,nz,0,-.9),w(e,y1,nx,0,nz,U,-.9),w(e,y0+k,nx,0,nz,U,-1));B.q(w(A,y1,0,1,0,0,.1),w(p,y1,0,1,0,0,.3),w(z,y1,0,1,0,U,.3),w(e,y1,0,1,0,U,.1))};
        ring(top-f.ch,top+.06,f.co);
        if(s===1){if(FL>1)ring(y0+fh-.2,y0+fh+.16,.26);ring(b.lo-1,y0+.75,.14,dk,1)}
        if(s===2){ring(y0+fh-.28,y0+fh+.14,.3);if(FL>3)ring(y0+fh*(FL-1)-.14,y0+fh*(FL-1)+.1,.2);ring(b.lo-1,y0+.7,.12,dk,1);ring(top-f.ch-.35,top-f.ch,.35)}
        if(s===9){ring(y0+fh-.3,y0+fh+.16,.34);ring(b.lo-1,y0+1,.2,dk,1)}
        if(s===6){if(FL>3)ring(y0+fh*2-.2,y0+fh*2+.16,.35);if(FL>6)ring(y0+fh*(FL-1)-.2,y0+fh*(FL-1)+.16,.45)}
        if(s===5&&FL>3){ring(y0+fh-.15,y0+fh+.35,1.1)}
        if(s===3)ring(y0+fh-.1,y0+fh+.14,.18)}
      if((s===1||s===2||s===4||s===9)&&L>9&&r===r0){m1.set(sd%3?'#8d8a86':'#6a4a3e');for(const a of L>30?[.35,L/2,L-.35]:[.35]){const X=p[0]+tx*a+nx*.1,Z2=p[1]+tz*a+nz*.1,c=(u,o2,y,n0,n1)=>D.v(X+tx*u+nx*o2,y,Z2+tz*u+nz*o2,n0,0,n1,0,0,6,1,sd,0,m1),bt=b.lo-.3,tp=top-f.ch;D.q(c(-.07,.09,bt,nx,nz),c(-.07,.09,tp,nx,nz),c(.07,.09,tp,nx,nz),c(.07,.09,bt,nx,nz));D.q(c(-.07,-.08,bt,-tx,-tz),c(-.07,-.08,tp,-tx,-tz),c(-.07,.09,tp,-tx,-tz),c(-.07,.09,bt,-tx,-tz));D.q(c(.07,.09,bt,tx,tz),c(.07,.09,tp,tx,tz),c(.07,-.08,tp,tx,tz),c(.07,-.08,bt,tx,tz))}}
      if(r!==r0||L<7||end)continue;
      // cornice blocks and the clutter of lived-in walls; kept apart and drawn only close by
      const rt=rng(sd*31+i),PT=(a,o)=>[p[0]+tx*a+nx*o,p[1]+tz*a+nz*o],bw0=L/nb;stoneC.copy(tr).lerp(col,.45).multiplyScalar(.86);
      if(s===1||s===2||s===9||(s===6&&sd%2)){const big=s!==1,gap=big?bw0/Math.max(2,Math.round(bw0/1.15)):bw0/Math.max(3,Math.round(bw0/.62)),yb=top-f.ch-(s===2?.3:0)+.02,k=Math.max(1,Math.round(L/gap));for(let j=0;j<=k;j++){const[x,zz]=PT(Math.min(L-.12,Math.max(.12,j*L/k)),0);trim(TK.block,x,yb,zz,nx,nz,big?.24:.2,big?.62:.34,f.co*.86,stoneC)}}
      if(s===2||s===4||s===5||s===7||s===8)for(let j=0;j<nb;j++)for(let y=1;y<FL;y++){const ac=per>0&&(((j-(nb>>1))%per)+per)%per===0;if(ac)continue;const q=rt(),fr=i===fi&&s===2?.4:1;const[x,zz]=PT(j*bw0+(j<nb-1?bw0:0),.02),Y0=y0+y*fh;if(q<.085*fr)trim(TK.ac,x,Y0+.75,zz,nx,nz,1,1,1,rt()<.3?'#d9cfbd':'#ffffff');else if(q<.105&&(s===4||s===5))trim(TK.dish,x,Y0+1.5,zz,nx,nz,1,1,1,'#ffffff')}
      // balconies and projecting bays, in the same bays the drawing makes special
      const bwid=L/nb,isF=i===fi,P=(a,o)=>[p[0]+tx*a+nx*o,p[1]+tz*a+nz*o],face=(Q,A,e,ya,yb,n0,S2,c,U=1,v0=0,v1=.4)=>{const w=(P2,y,u,v)=>Q.v(P2[0],y,P2[1],n0[0],0,n0[1],u,v,S2,S2===6?1:FL,sd,S2===6?0:sh,c);Q.q(w(A,ya,0,v0),w(A,yb,0,v1),w(e,yb,U,v1),w(e,ya,U,v0))},flat=(Q,a0,a1,o0,o1,y,up,c)=>{const v=[P(a0,o0),P(a1,o0),P(a1,o1),P(a0,o1)].map((q,k)=>Q.v(q[0],y,q[1],0,up,0,k%3?1:0,k>1?.4:0,6,1,sd,0,c));up<0?Q.q(v[0],v[1],v[2],v[3]):Q.q(v[0],v[3],v[2],v[1])};
      const slab=(a0,a1,d,y,c)=>{flat(D,a0,a1,0,d,y-.2,-1,c);flat(D,a0,a1,0,d,y,1,c);face(D,P(a0,d),P(a1,d),y-.2,y,[nx,nz],6,c,2,0,.1);face(D,P(a0,0),P(a0,d),y-.2,y,[-tx,-tz],6,c,.4,0,.1);face(D,P(a1,d),P(a1,0),y-.2,y,[tx,tz],6,c,.4,0,.1)};
      const rail=(a0,a1,d,y,k,c)=>{E.add(P(a0,d),P(a1,d),y,1.05,k,c,[nx,nz]);E.add(P(a0,0),P(a0,d),y,1.05,k,c,[-tx,-tz]);E.add(P(a1,d),P(a1,0),y,1.05,k,c,[tx,tz])};
      const pan=(a0,a1,d,y,h,c)=>{face(D,P(a0,d),P(a1,d),y-.2,y+h,[nx,nz],6,c,1.4,0,.45);face(D,P(a0,0),P(a0,d),y-.2,y+h,[-tx,-tz],6,c,.4,0,.45);face(D,P(a1,d),P(a1,0),y-.2,y+h,[tx,tz],6,c,.4,0,.45)};
      for(let j=0;j<nb;j++){const cx=c0+j,ac=per>0&&(((cx-64)%per)+per)%per===0;if(!ac)continue;const a0=j*bwid,a1=a0+bwid;
        if(s===1&&FL>1){for(let y=1;y<Math.min(FL,3);y++){const Y0=y0+y*fh+.05;slab(a0-.15,a1+.15,1.05,Y0,tr);for(const a of[a0+.2,a1-.2]){const[x,zz]=P(a,0);trim(TK.block,x,Y0-.18,zz,nx,nz,.24,.75,.85,stoneC)}if(rt()<.35){const[x,zz]=P((a0+a1)/2,1.02);trim(TK.box,x,Y0+.95,zz,nx,nz,bwid*.7,1,1,'#ffffff')}rail(a0-.1,a1+.1,1,Y0,0,m1.set('#2b2826'))}}
        else if(s===2){for(let y=1;y<FL;y++)if((y+sd+(j/per|0))%2||FL<5){const Y0=y0+y*fh+.04;slab(a0+.1,a1-.1,1.05,Y0,tr);for(const a of[a0+.45,a1-.45]){const[x,zz]=P(a,0);trim(TK.block,x,Y0-.18,zz,nx,nz,.26,.8,.85,stoneC)}if(rt()<.3){const[x,zz]=P((a0+a1)/2,1);trim(TK.box,x,Y0+.95,zz,nx,nz,bwid*.62,1,1,'#ffffff')}rail(a0+.15,a1-.15,.98,Y0,1,tr)}}
        else if(s===4||s===5){for(let y=1;y<FL;y++){const rr=R();if(rr<.06)continue;const Y0=y0+y*fh,d=s===5?1.35:1.15,w=s===5?0:.12;m1.copy(s===5?tr:col);if(s===4)m1.multiplyScalar(.96);if(rr>.86)m1.set(['#b7c4c2','#c98e74','#e2d9c8','#8fa6a4','#d3b48c'][R()*5|0]);const c=m1.clone();flat(D,a0+w,a1-w,0,d,Y0-.2,-1,c);flat(D,a0+w,a1-w,0,d,Y0,1,c);
            if(rr>.7){pan(a0+w,a1-w,d,Y0,1,c);const g=GLAZE[R()*GLAZE.length|0],sl=R()<.62?5:6,Y1=Y0+fh-.22;tile(D,P(a0+w,d+.02),P(a1-w,d+.02),Y0,Y1,[nx,nz],15,sl,j+1,y,FL,sd,4,c,g);tile(D,P(a0+w,0),P(a0+w,d+.02),Y0,Y1,[-tx,-tz],15,sl,j+2,y,FL,sd,4,c,g);tile(D,P(a1-w,d+.02),P(a1-w,0),Y0,Y1,[tx,tz],15,sl,j+3,y,FL,sd,4,c,g)}else if(s===4&&rr<.3){slab(a0+w,a1-w,d,Y0,c);rail(a0+w,a1-w,d-.05,Y0,0,m1.set('#4a4b4d'))}else pan(a0+w,a1-w,d,Y0,1.02,c);
            if(rr>.4&&rr<.5){let o=a0+.3;for(let l=0;l<4;l++){m1.set(['#fff','#c14f55','#5d86b0','#e8c35a','#8aa36c'][R()*5|0]);face(D,P(o,d+.2),P(o+.42,d+.2),Y0+.2+R()*.3,Y0+1,[nx,nz],6,m1);o+=.6}}}}
        else if((s===6||s===7)&&FL>4&&L>12){const Y0=y0+2*fh+.1,Y1=y0+(FL-1)*fh-.1,d=s===6?.75:1,q=(A,e,U,n0)=>{const u=c0+j,w=(P2,y,uu,v)=>B.v(P2[0],y,P2[1],n0[0],0,n0[1],uu,v,st,FL,sd,sh,col);B.q(w(A,Y0,u,2),w(A,Y1,u,FL-1),w(e,Y1,u+U,FL-1),w(e,Y0,u+U,2))};q(P(a0,d),P(a1,d),1,[nx,nz]);q(P(a0,0),P(a0,d),.3,[-tx,-tz]);q(P(a1,d),P(a1,0),.3,[tx,tz]);flat(B,a0,a1,0,d,Y0,-1,tr);flat(B,a0,a1,0,d,Y1,1,tr)}}
      if(!isF)continue;
      // what makes a known building itself: arches, columns, pediments, domes
      X.set(-tx,0,-tz);Z.set(nx,0,nz);M.makeBasis(X,Y,Z).setPosition(z[0],y0,z[1]);
      const add=(g,c,k)=>stoneGeo(B,g,M,c,sd,k),box=(x,y,zz,w,h,d,c,k)=>{const g=new T.BoxGeometry(w,h,d);g.translate(x,y+h/2,zz);add(g,c,k)},gr=b.lo-1-y0;let dep=0;for(const q of r0)dep=Math.max(dep,-((q[0]-z[0])*nx+(q[1]-z[1])*nz));for(const k of ft)ICON[k]?.({L,h:b.h,fh,dep,gr,col,tr,add,box});
      if(/[CW]/.test(ft)){const c=ft.includes('W')?wt:tr,w=Math.min(L*.62,34),n2=Math.max(4,Math.round(w/4)),y1=FL>2?fh+.16:.1,y2=b.h-f.ch-1.1,rad=Math.min(.62,(y2-y1)/17);if(FL>2){box(L/2,y1-.7,1.1,w+2.4,.7,2.2,ft.includes('W')?dk:tr)}else box(L/2,gr,1.1,w+2.4,y1-gr,2.2,dk);for(let j=0;j<=n2;j++){const x=L/2-w/2+w*j/n2;if(FL>2)box(x,gr,1.35,1.3,y1-.7-gr,1.5,ft.includes('W')?dk:col);const g=new T.CylinderGeometry(rad*.86,rad,y2-y1-.7,lite?9:14,1,true);g.translate(x,(y1+y2)/2,1.4);add(g,c);box(x,y1,1.4,rad*2.7,.35,rad*2.7,c);box(x,y2-.4,1.4,rad*2.5,.4,rad*2.5,c)}box(L/2,y2,1.1,w+2.4,b.h-y2+.1,2.2,ft.includes('W')?dk:tr)}
      if(ft.includes('A')){const w=Math.min(L*.6,30),n2=ft.includes('5')?5:Math.max(3,Math.round(w/4.6)),cw=w/n2,rr=cw*.38,H=fh*Math.min(2,FL-1)+.3,d=1.5,sp=H-rr-.7;if(ft.includes('O'))box(L/2,gr+.5,.12,w,H,.12,m1.set('#cf6236').clone());for(let j=0;j<n2;j++){const x=L/2-w/2+j*cw,m=x+cw/2,q=new T.Shape();q.moveTo(x,gr);q.lineTo(m-rr,gr);q.lineTo(m-rr,sp);q.absarc(m,sp,rr,Math.PI,0,true);q.lineTo(m+rr,gr);q.lineTo(x+cw,gr);q.lineTo(x+cw,H);q.lineTo(x,H);q.closePath();const g=new T.ExtrudeGeometry(q,{depth:.7,bevelEnabled:false,curveSegments:10});g.translate(0,0,d-.7);add(g,col);const t=new T.TorusGeometry(rr+.14,.16,4,14,Math.PI);t.translate(m,sp,d);add(t,tr)}box(L/2,H,d/2,w+.5,.35,d+.4,tr)}
      if(ft.includes('P')){const w=Math.min(L*.42,s===1?7:18),h=w*(s===1?.24:.2),q=new T.Shape();q.moveTo(-w/2,0);q.lineTo(w/2,0);q.lineTo(0,h);q.closePath();const g=new T.ExtrudeGeometry(q,{depth:f.co+.8,bevelEnabled:false});g.translate(L/2,b.h+.06,-.6);add(g,col);box(L/2,b.h-.1,.3,w+.6,.3,f.co+.9,tr);for(const e of[-1,1]){const g2=new T.BoxGeometry(Math.hypot(w/2,h)+.5,.24,f.co+1.1);g2.rotateZ(-e*Math.atan2(h,w/2));g2.translate(L/2+e*w/4,b.h+h/2+.2,-.1);add(g2,tr)}if(s===1)for(const x of[.6,L-.6]){box(x,b.h,.1,.8,1.1,.8,col);const u=new T.SphereGeometry(.36,8,6);u.translate(x,b.h+1.4,.1);add(u,tr)}}
      if(ft.includes('D')){const w=ft.includes('5')?5:Math.min(9,L*.24),g=new T.CylinderGeometry(w,w,3.4,20,1,true);g.translate(L/2,b.h+1.7,-w*.95);add(g,col);const t=new T.CylinderGeometry(w+.5,w+.5,.4,20);t.translate(L/2,b.h+3.5,-w*.95);add(t,tr);const e=new T.SphereGeometry(w*.96,20,7,0,6.283,0,Math.PI/2);e.scale(1,.62,1);e.translate(L/2,b.h+3.6,-w*.95);add(e,m1.set('#8d8f8c'))}
      if(ft.includes('T')){const H=b.h+fh*.9,w=3.4,g=new T.CylinderGeometry(w,w,H-gr,8,1);g.translate(L-w*.5,(H+gr)/2,-w*.4);add(g,col);const t=new T.ConeGeometry(w+.6,3,8);t.translate(L-w*.5,H+1.5,-w*.4);add(t,m1.set('#7b6f68'))}}}
}
