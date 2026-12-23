// 13,700 real footprints dressed with drawn facades: tuff blocks, arches, balconies, shops, glass.
import {PH} from './photo.js';
import * as T from 'three';
import {W,rng,lerp,clamp,terrain} from './core.js';
import {U,noise,snowFn,wxU} from './env.js';
import {cv} from './ground.js';
import {AT,sheet,EXTRA,drawFacade,table,dress,Rails,railTex} from './facades.js';
import {trim,KIND,makeTrim,trimLayer} from './trim.js';
import {low,entrances,newYard} from './yards.js';
import {grandFloors,isGrand,BAY} from './square.js';
// ---- facade atlas. Each tile is one window bay x one floor. Two canvases: colour (alpha = takes stone tint) and relief/glass.
const N=256;
const STY=6; // tuff classic, tuff plain, panel, glass, house, public. Then 8 = modern stone, 9 = carved tuff
const VAR=4; // ground, shop, middle, top
function drawTile(st,va){
  const a=sheet(),h=sheet(),r=rng(st*17+va*5+3); // relief canvas: R height, G glass, B tinted
  const R=(x,y,w,ht,col,hh,gl=0,ti=0)=>{a.fillStyle=col;a.fillRect(x,y,w,ht);h.fillStyle=`rgb(${hh},${gl},${ti})`;h.fillRect(x,y,w,ht)};
  const arch=(x,y,w,ht,col,hh,gl=0,ti=0)=>{for(const[c,s]of[[a,col],[h,`rgb(${hh},${gl},${ti})`]]){c.fillStyle=s;c.beginPath();c.moveTo(x,y+ht);c.lineTo(x,y+w/2);c.arc(x+w/2,y+w/2,w/2,Math.PI,0);c.lineTo(x+w,y+ht);c.fill()}};
  const g=v=>`rgb(${v},${v},${v})`;
  const blocks=(bh,bw,dep=10)=>{R(0,0,N,N,g(178),110,0,255);for(let y=0,j=0;y<N;y+=bh,j++)for(let x=-bw*(j%2)/2;x<N;x+=bw){{const v=188+r()*56,t=(r()-.5)*26;R(x+1,y+1,bw-2,bh-2,`rgb(${v+t|0},${v|0},${v-t|0})`,128+r()*dep,0,255)}}};
  const glass=(x,y,w,ht,fr='#e9e4da',mul=1,ar=false)=>{const f=ar?arch:R;f(x-7,y-7,w+14,ht+10,fr,96,0,0);f(x,y,w,ht,'#2a3440',40,255,0);
    const y0=ar?y+w*.28:y;if(r()<.75){a.globalAlpha=.6;a.fillStyle=['#d8cdbb','#c9b7a4','#e2ddd2'][r()*3|0];a.fillRect(x+2,y0+4,w*.17,ht-(y0-y)-6);a.fillRect(x+w*.83,y0+4,w*.17-2,ht-(y0-y)-6);a.globalAlpha=1}
    for(let i=1;i<=mul;i++)R(x+w*i/(mul+1)-3,y,6,ht,fr,96,0,0);R(x,y+ht*.3-2,w,5,fr,96,0,0);if(ar){h.fillStyle='rgb(40,255,0)'}};
  const sill=(x,y,w,c=232)=>{R(x,y,w,11,g(c),215,0,255);a.fillStyle='rgba(40,20,20,.38)';a.fillRect(x,y+11,w,9)};
  const shade=(x,y,w,ht,al)=>{const l=a.createLinearGradient(0,y,0,y+ht);l.addColorStop(0,`rgba(30,14,14,${al})`);l.addColorStop(1,'rgba(30,14,14,0)');a.fillStyle=l;a.fillRect(x,y,w,ht)};
  const shop=(fr)=>{R(8,16,240,240,fr,120);R(16,64,224,176,'#33302c',30,200);for(let i=0;i<7;i++){a.fillStyle=['#c9824f','#8a4a4a','#d8c08a','#5b7a72','#a65a6a','#dfd3bd'][r()*6|0];const w=14+r()*22,q=30+r()*70;a.fillRect(22+i*30,238-q,w,q)}
      a.globalAlpha=.35;a.fillStyle='#ffd9a0';a.fillRect(16,64,224,30);a.globalAlpha=1;R(124,64,7,176,fr,110);R(16,240,224,16,'#6b625c',150);const s=['#8f1f33','#1f4a57','#7a4a1c','#26402d','#49305c'][r()*5|0];R(4,18,248,40,s,220);a.fillStyle='rgba(255,240,215,.92)';for(let i=0;i<7;i++){const x=40+i*25;a.fillRect(x,30,4,16);a.fillRect(x+10,30,4,16);a.fillRect(x,i%2?30:42,14,4);if(i%3===0)a.fillRect(x+4,36,8,4)}shade(4,58,248,22,.5)};
  if(st===0){blocks(va<2?40:26,va<2?86:64,va<2?40:12);
    if(va===0){arch(50,34,156,222,g(236),200,0,255);arch(64,48,128,208,g(170),120,0,255);glass(76,70,104,186,'#4a2f25',1,true)}
    if(va===1){arch(18,14,220,242,g(236),205,0,255);arch(32,28,192,228,'#2f2a27',30,200,0);a.fillStyle='rgba(255,214,150,.30)';a.fillRect(40,120,176,60);for(let i=0;i<6;i++){a.fillStyle=['#c98f5f','#7d4650','#d9c493','#4f6e6a'][i%4];a.fillRect(44+i*28,250-40-r()*50,18,90)}R(123,60,8,196,'#3c2a22',100);R(30,112,196,10,'#7f1f30',180);}
    if(va>=2){R(0,0,14,N,g(222),190,0,255);R(N-14,0,14,N,g(222),190,0,255);if(va===3){arch(62,18,132,190,g(238),200,0,255);glass(78,38,100,166,'#efe6d8',1,true)}else{R(64,26,128,186,g(236),190,0,255);glass(80,46,96,158,'#efe6d8',1);R(54,16,148,16,g(246),235,0,255);shade(64,32,128,16,.4)}sill(56,208,144);R(92,222,72,20,g(210),170,0,255)}}
  if(st===1){blocks(32,72,8);if(va===1)shop('#5a4038');else{glass(66,54,124,136,'#efece6',va===3?1:2);sill(56,192,144,215);if(va===0)for(let i=0;i<9;i++)R(68+i*14,54,3,136,'#4c4a4a',170);R(0,246,N,10,g(214),160,0,255);if(r()<.6){R(206,170,42,34,'#d8d6d0',210);a.fillStyle='#8d8c88';a.beginPath();a.arc(227,187,11,0,7);a.fill()}}}
  if(st===2){R(0,0,N,N,g(210),128,0,255);const d=a.getImageData(0,0,AT.n,AT.n);for(let i=0;i<d.data.length;i+=4){const v=(r()-.5)*26;d.data[i]+=v;d.data[i+1]+=v;d.data[i+2]+=v}a.putImageData(d,0,0);R(0,0,N,5,g(120),60,0,255);R(0,0,5,N,g(120),60,0,255);shade(0,5,N,40,.12);if(va===1)shop('#4c4c50');else{glass(50,62,156,124,'#f0eee9',2);sill(44,188,168,190);if(va===2){R(212,150,36,30,'#cfcdc8',210);R(218,156,24,18,'#8f8e8a',190)}if(va===0)for(let i=0;i<11;i++)R(52+i*14,62,3,124,'#55504c',170)}}
  if(st===3){R(0,0,N,N,'#5e6970',110);for(let i=0;i<2;i++)R(i*128+5,10,118,190,va===1||va===0?'#2a3036':'#2c3c4a',60,255);R(0,204,N,46,'#46535e',100,150);R(0,250,N,6,'#cfd4d6',210);for(let i=0;i<2;i++)R(i*128-2,0,7,N,'#c3c9cc',220);if(va<2){a.fillStyle='rgba(255,220,170,.25)';a.fillRect(5,20,246,40)}}
  if(st===4){R(0,0,N,N,g(214),128,0,255);for(let i=0;i<260;i++){a.fillStyle=`rgba(${r()<.5?'90,70,60':'255,250,240'},.09)`;a.fillRect(r()*N,r()*N,8+r()*40,4+r()*12)}if(va===1){R(70,60,116,196,'#5b3a2a',90);for(let i=0;i<4;i++)R(80+i%2*52,74+(i>>1)*88,44,76,'#6f4933',130)}else{glass(76,70,104,112,'#f3efe6',1);sill(68,184,120);}R(0,236,N,20,g(150),150,0,255)}
  if(st===5){blocks(48,128,14);if(va===1)shop('#3c3a3c');else{R(52,14,152,228,g(230),200,0,255);glass(70,34,116,190,'#5a4a40',1);R(24,0,10,N,g(236),220,0,255);R(222,0,10,N,g(236),220,0,255)}}
  if(st===8){blocks(64,128,5);if(va===1)shop('#33343a');else{R(34,20,188,222,g(228),150,0,255);glass(46,30,164,206,'#3a3d42',2);R(46,150,164,4,'#3a3d42',120);if(va>1){R(40,168,176,74,'#8fa3a8',150,120);R(36,162,184,7,'#2c2f33',225);for(let i=0;i<4;i++)R(40+i*57,168,4,74,'#2c2f33',200)}shade(46,30,164,26,.45);R(0,N-14,N,14,g(240),200,0,255)}}
  if(st===9){blocks(va<2?42:28,va<2?92:58,va<2?46:16);
    if(va===0){glass(80,66,96,170,'#4a2f25',1);R(62,46,132,16,g(240),225,0,255);sill(62,236,132)}
    if(va===1){arch(20,20,216,236,g(240),205,0,255);arch(36,36,184,220,'#2f2a27',30,200,0);a.fillStyle='rgba(255,214,150,.3)';a.fillRect(44,120,168,60);for(let i=0;i<6;i++){a.fillStyle=['#c98f5f','#7d4650','#d9c493','#4f6e6a'][i%4];a.fillRect(46+i*27,212-r()*50,18,90)}R(124,64,8,192,'#3c2a22',100);R(36,112,184,12,'#234a40',180)}
    if(va>=2){for(const X of[0,N-20]){R(X,0,20,N,g(232),205,0,255);R(X+7,10,6,N-20,g(200),150,0,255)}
      if(va===3){for(const X of[58,136]){arch(X-8,34,78,170,g(242),205,0,255);glass(X,44,62,150,'#efe6d8',0,true)}sill(46,204,164)}
      else{R(62,44,132,170,g(240),200,0,255);glass(80,58,96,146,'#efe6d8',1);for(const[c2,s]of[[a,g(246)],[h,'rgb(228,0,255)']]){c2.fillStyle=s;c2.beginPath();c2.moveTo(50,44);c2.lineTo(128,14);c2.lineTo(206,44);c2.fill()}sill(54,206,148)}
      for(let i=0;i<5;i++){const x=52+i*38;for(const[c2,s]of[[a,g(212)],[h,'rgb(196,0,255)']]){c2.fillStyle=s;c2.beginPath();c2.arc(x,238,11,0,7);c2.fill()}for(const[c2,s]of[[a,g(168)],[h,'rgb(110,0,255)']]){c2.fillStyle=s;c2.beginPath();for(let k=0;k<6;k++){const t=k/6*6.283;c2.moveTo(x+Math.cos(t)*6,238+Math.sin(t)*6);c2.arc(x+Math.cos(t)*5,238+Math.sin(t)*5,2.4,0,7)}c2.fill()}}}}
  if(st!==3&&va===0){const l=a.createLinearGradient(0,N-70,0,N);l.addColorStop(0,'rgba(60,45,40,0)');l.addColorStop(1,'rgba(60,45,40,.4)');a.fillStyle=l;a.fillRect(0,N-70,N,70)}
  return[a.getImageData(0,0,AT.n,AT.n).data,h.getImageData(0,0,AT.n,AT.n).data]}
function atlas(an){const n=AT.n;
  const L=STY*VAR+11+EXTRA,C=new Uint8Array(n*n*4*L),D=new Uint8Array(n*n*4*L);
  for(let l=0;l<L;l++){let a,h;if(l<STY*VAR)[a,h]=drawTile(l/VAR|0,l%VAR);else if(l>=26&&l<34)[a,h]=drawTile(8+((l-26)>>2),(l-26)%VAR);else if(l>34)[a,h]=drawFacade(l-35);else if(l===34){const x=sheet(),r=rng(l);x.fillStyle='#a9a6a2';x.fillRect(0,0,N,N);for(let i=0;i<4;i++){const v=164+r()*14;x.fillStyle=`rgb(${v},${v-2},${v-5})`;x.fillRect(i*64,0,62,N);x.fillStyle='rgba(30,28,28,.22)';x.fillRect(i*64+62,0,2,N)}for(let i=0;i<9;i++){x.fillStyle=`rgba(${r()<.6?'60,56,54':'215,208,198'},.22)`;x.fillRect(r()*N,r()*N,20+r()*60,14+r()*50)}a=x.getImageData(0,0,n,n).data;for(let i=0;i<n*n*4;i+=4){const v=(r()-.5)*26;a[i]+=v;a[i+1]+=v;a[i+2]+=v}h=new Uint8Array(n*n*4);for(let i=0;i<n*n;i++){h[i*4]=a[i*4]*.6;h[i*4+2]=255}}else{const x=sheet(),r=rng(l),rf=l%2;x.fillStyle=rf?'#b4b0aa':'#cfcfcf';x.fillRect(0,0,N,N);if(rf){for(let i=0;i<8;i++){x.fillStyle='rgba(40,30,30,.35)';x.fillRect(i*32,0,3,N);x.fillStyle='rgba(255,255,255,.25)';x.fillRect(i*32+3,0,3,N)}}else for(let j=0;j<8;j++)for(let i=-1;i<5;i++){const v=190+r()*50;x.fillStyle=`rgb(${v},${v},${v})`;x.fillRect(i*64+(j%2)*32+1,j*32+1,62,30)}a=x.getImageData(0,0,n,n).data;h=new Uint8Array(n*n*4);for(let i=0;i<n*n;i++){h[i*4]=rf?a[i*4]:128+(a[i*4]-200)*.4;h[i*4+2]=255}}
    const o=l*n*n*4,e=n/256*.62;for(let y=0;y<n;y++){const R=(n-1-y)*n,Ru=Math.max(0,n-2-y)*n,Rd=Math.min(n-1,n-y)*n;for(let x=0;x<n;x++){const s=(R+x)*4,d=o+(y*n+x)*4;C[d]=a[s];C[d+1]=a[s+1];C[d+2]=a[s+2];C[d+3]=h[s+2];
      D[d]=clamp(128+(h[(R+Math.max(0,x-1))*4]-h[(R+Math.min(n-1,x+1))*4])*e,0,255);D[d+1]=clamp(128+(h[(Rd+x)*4]-h[(Ru+x)*4])*e,0,255);D[d+2]=h[s+1];D[d+3]=h[s]}}}
  const mk=(d,s)=>{const t=new T.DataArrayTexture(d,n,n,L);t.format=T.RGBAFormat;t.wrapS=t.wrapT=T.RepeatWrapping;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.generateMipmaps=true;t.anisotropy=an;if(s)t.colorSpace=T.SRGBColorSpace;t.needsUpdate=true;return t};
  return[mk(C,true),mk(D,false)]}
const PAL={8:['#dcbfa4','#cfa890','#e6d5bf','#c2b2a4','#d9ab94','#e2c6a6','#b8aaa0'],9:['#dba089','#c98e7c','#e2b397','#b98474','#d8a888','#8f8683','#e6bd9d'],0:['#e0a28c','#d9937c','#e6b093','#d8a07a','#cf8d7c','#e3b7a0','#c98a78','#dcae8c'],1:['#dba48e','#c9a28e','#d7b79c','#c48f7d','#b9a79a','#dcb493','#a89a94','#cf9b80'],2:['#cfc4b6','#bfb8b0','#d6c6ae','#c9b4a2','#b4b2ae','#d9cfc0'],3:['#ffffff','#e8eef0','#f0e4d6'],4:['#d8c6ae','#c9a48c','#e4d8c4','#b79c88','#d4b092','#bdb3a6','#e0bca0'],5:['#9a8d84','#a86f55','#8e8a86','#b59a80','#6f7f86'],6:['#c9a896','#b7a79c','#d8b69c','#8f8682','#d0a48c']};
const ROOF=['#7d3f34','#8c4a3a','#6e5a52','#9a5a44','#5f5a5a','#7b6f68','#a0684e'];
const grow=(a,n)=>{if(n<=a.length)return a;const b=new a.constructor(Math.max(n,a.length*2));b.set(a);return b};
const freed=function(){this.array=new this.array.constructor(0)}; // the graphics card has it now
class Buf{constructor(){this.P=new Float32Array(3072);this.N=new Int8Array(3072);this.U=new Float32Array(2048);this.S=new Float32Array(4096);this.C=new Uint8Array(3072);this.T=new Uint8Array(3072);this.i=[];this.k=0;this.tr=null}
  v(x,y,z,nx,ny,nz,u,v,a,b,c,d,col){const k=this.k++,j=k*3;if(j+3>this.P.length)for(const[n,m]of[['P',3],['N',3],['U',2],['S',4],['C',3],['T',3]])this[n]=grow(this[n],(k+1)*m);const{P,N,U,S,C,T}=this,t=this.tr||col,f=v=>v<0?0:v>1?255:v*255;
    P[j]=x;P[j+1]=y;P[j+2]=z;N[j]=nx*127;N[j+1]=ny*127;N[j+2]=nz*127;U[k*2]=u;U[k*2+1]=v;S[k*4]=a;S[k*4+1]=b;S[k*4+2]=c;S[k*4+3]=d;C[j]=f(col.r);C[j+1]=f(col.g);C[j+2]=f(col.b);T[j]=f(t.r);T[j+1]=f(t.g);T[j+2]=f(t.b);return k}
  q(a,b,c,d){this.i.push(a,b,c,a,c,d)}
  geo(){const g=new T.BufferGeometry(),n=this.k,f=(nm,a,m,no)=>g.setAttribute(nm,new T.BufferAttribute(a.slice(0,n*m),m,no));f('position',this.P,3);f('normal',this.N,3,true);f('uv',this.U,2);f('bs',this.S,4);f('tn',this.C,3,true);f('tt',this.T,3,true);g.setIndex(new T.BufferAttribute(n<65536?new Uint16Array(this.i):new Uint32Array(this.i),1));g.computeBoundingSphere();for(const k in g.attributes)g.attributes[k].onUpload(freed);g.index.onUpload(freed);this.P=this.N=this.U=this.S=this.C=this.T=null;this.i={length:this.i.length};return g}}
// shop signs: even bays in Armenian, odd bays in English
const SHOPS=[['ՀԱՑ','Fresh bread','#7a4a1c'],['ՍՈՒՐՃ','Coffee','#3b2a22'],['ԴԵՂԱՏՈՒՆ','Pharmacy','#0f5a3c'],['ԳՐՔԵՐ','Books','#1f3f57'],['ԾԱՂԻԿՆԵՐ','Flowers','#8a2f55'],['ԳԻՆԻ','Wine house','#5a1226'],['ՄՐԳԵՐ','Fruit','#8a5a10'],['ՎԱՐՍԱՎԻՐԱՆՈՑ','Barber','#23262b'],['ԽՈՐՈՎԱԾ','Barbecue','#8f2a16'],['ՔԱՂՑՐԱՎԵՆԻՔ','Sweets','#a3455c'],['ԿՈՇԻԿ','Shoes','#4a3a5c'],['ՀՈՒՇԱՆՎԵՐՆԵՐ','Souvenirs','#1f4a57']];
function signs(an){const c=cv(1024,960),x=c.getContext('2d');SHOPS.forEach(([a,b,col],i)=>[a,b].forEach((t,j)=>{const X=j*512,Y=i*80;x.fillStyle=col;x.fillRect(X,Y,512,80);x.fillStyle='rgba(255,255,255,.1)';x.fillRect(X,Y,512,6);x.fillStyle='rgba(0,0,0,.25)';x.fillRect(X,Y+72,512,8);x.fillStyle='#fff3dc';x.textAlign='center';x.textBaseline='middle';let f=50;do x.font=`700 ${f}px "Noto Sans Armenian",system-ui,sans-serif`;while(x.measureText(t).width>450&&(f-=3)>20);x.fillText(t,X+256,Y+41)}));const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=an;return t}
const pack=a=>{const o=[];for(let i=0;i<a.length;i+=4)o.push(new T.Vector4(a[i],a[i+1],a[i+2],a[i+3]));return o}; // four numbers to a slot: phones have few slots
export function facadeMaterial(q){
  AT.n=q.lite?256:384;const[tc,td]=atlas(q.an),NR=(q.room||60).toFixed(1),m=new T.MeshStandardMaterial({roughness:.9,metalness:0,envMapIntensity:1});
  m.onBeforeCompile=sh=>{wxU(sh);Object.assign(sh.uniforms,{pc:{value:PH.wall},pn:{value:PH.norm},ts:{value:signs(q.an)},tc:{value:tc},td:{value:td},uNight:U.uNight,uWq:U.uWq,uTime:U.uTime,sunW:U.uSun,lt:{value:pack(table(35))}});
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nattribute vec4 bs;attribute vec3 tn,tt;varying vec4 B;varying vec3 tnt,trm,wp,wn;varying vec2 fu;').replace('#include <begin_vertex>','#include <begin_vertex>\nB=bs;tnt=tn;trm=tt;fu=uv;wp=position;wn=normal;');
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>',`#include <common>
      precision highp sampler2DArray;uniform sampler2DArray tc,td,pc,pn;float pw=0.,pl=0.;vec2 pu,pgx,pgy;uniform sampler2D ts;float itr=0.,sgn=0.;uniform float uNight,uTime,uWq;uniform vec3 sunW;float psh=1.,pao=1.;varying vec4 B;varying vec3 tnt,trm,wp,wn;varying vec2 fu;uniform vec4 lt[32];vec4 BR;float gls,lit,rev=9.;vec4 rel;${noise}${snowFn}`).replace('#include <color_fragment>',`#include <color_fragment>
{float up=smoothstep(.45,.75,normalize(wn).y);diffuseColor.rgb*=1.-uWet*mix(.12,.35,up);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.8,.84,.9),up*cover(wp.xz)*.94);}`).replace('#include <map_fragment>',`
      BR=vec4(floor(B.xyz+.5),B.w);bool flat6=B.x>6.1&&B.x<6.3;float xs=0.,ns=0.,ar=0.,per=0.;if(flat6)BR.x=6.;if(BR.x>9.5){ns=BR.x-9.;float w=floor(B.w+.001);per=floor(w*.5);ar=w-per*2.;BR.w=B.w-w;BR.x=ns<2.5||ns>8.5&&(ns<11.5||ns>14.5)?0.:1.;}else if(BR.x>7.5){xs=BR.x<8.5?6.:30.;BR.x=BR.x<8.5?5.:0.;}
#define B BR
      vec2 cell=floor(fu),f=fract(fu);float fi=cell.y,fl=B.y,rs=h21(cell+B.z*.137),va=fi<.5?(h21(vec2(floor(fu.x*.5),B.z))<B.w?1.:0.):fi>fl-1.5?3.:2.;
      float ly=B.x*4.+va+xs;if(B.x>5.5||fi<-.5||fi>fl-.5)ly=flat6?34.:B.x>6.5?25.:24.;if(ns>.5&&fi>-.5&&fi<fl-.5){float ac=per>.5&&mod(cell.x-64.+per*40.,per)<.5?1.:0.,k=fi<.5?(ac>.5&&(ns<2.5||ns==4.||ns==9.)&&h21(vec2(cell.x,B.z))<.45?6.:va):fi>fl-1.5&&fl>1.5?(ac>.5?5.:ar>.5||ns>2.5?3.:2.):ac>.5&&!(ns==6.&&fi<1.5)?4.:fi<1.5&&fl>3.5?7.:2.;if(ns<1.5&&fi<.5&&k<.5&&fl<1.5&&ar>.5)k=3.;bool dir=ns>9.5&&(ns<11.5||ns>14.5);if(dir)k=mod(cell.x,8.);{int q=int(ns*8.+k+.5);ly=lt[q>>2][q&3];}va=k==1.&&!dir?1.:0.;if(fi>.5)va=2.;}
      vec2 gx=dFdx(fu),gy=dFdy(fu);
      // the drawn relief (stone, sills, glass set back) is walked through step by step, so windows sit in the wall and cast shadows
      float pf=1.-smoothstep(${(q.lite?12:42).toFixed(1)},${(q.lite?20:62).toFixed(1)},vViewPosition.z);
      if(pf>.01&&abs(wn.y)<.5&&B.x<5.5&&fi>-.5&&fi<fl-.5){
#define DEP(h) (((h)<.5?.07+(.5-(h))*.75:(1.-(h))*.14)*pf)
        float ml=.5*log2(max(min(dot(gx,gx),dot(gy,gy))*4.,max(dot(gx,gx),dot(gy,gy))*.25))+${q.lite?'8.':'8.58'};vec3 tg=vec3(-wn.z,0.,wn.x),wv=normalize(cameraPosition-wp);vec2 dm=-vec2(dot(wv,tg),wv.y)/max(dot(wv,wn),.2)/3.4;float vn1=max(dot(wv,wn),0.),ns1=mix(${q.lite?'13.,5.':'34.,9.'},smoothstep(.05,.75,vn1))${q.lite?'':'*(1.+1.5*smoothstep(26.,9.,vViewPosition.z))*uWq'},st=.36*pf/ns1,t=0.,sd=0.;
        for(int i=0;i<${q.lite?13:86};i++){if(float(i)>ns1)break;sd=DEP(textureLod(td,vec3(f+dm*t,ly),ml).a);if(sd<=t)break;t+=st;}
        float lo=max(t-st,0.);for(int i=0;i<${q.lite?3:4};i++){float m=(lo+t)*.5;if(DEP(textureLod(td,vec3(f+dm*m,ly),ml).a)<=m)t=m;else lo=m;}f=fract(f+dm*t);rev=t;
        pao=1.-clamp((t-DEP(textureLod(td,vec3(f,ly),max(ml+1.5,5.)).a))*2.6,0.,.42);
        ${q.lite?'':`float lz=dot(sunW,wn);if(lz>.03&&t>.03){vec2 ls=vec2(dot(sunW,tg),sunW.y)/max(lz,.16)/3.4;float oc=0.;for(int i=1;i<6;i++){float k=float(i)/6.*t;oc=max(oc,(t-k-DEP(textureLod(td,vec3(f+ls*k,ly),ml).a)-.012)*30.);}psh=1.-clamp(oc,0.,1.);}`}
      }
      vec4 a=textureGrad(tc,vec3(f,ly),gx,gy);rel=textureGrad(td,vec3(f,ly),gx,gy);gls=rel.b;if(gls>.05&&rev<.25*pf)gls=0.; // the stone sides of a window are not glass
      // the wall itself is photographed stone in true metres; the drawing keeps windows, frames, ornaments and shadows
      if(${PH.on}.>.5&&abs(wn.y)<.5&&gls<.1){bool base=fu.y<-20.;float wl=smoothstep(.62,.95,a.a),h0=h21(vec2(B.z,3.7));
        if(base){pl=2.;pw=1.;}else if(ns>.5){pl=ns>9.5?(ns<11.5||ns>14.5?per*2.+ar:ns==13.?1.:3.):ns<1.5?0.:ns<2.5?4.:ns<3.5||ns==5.?3.:ns==7.||ns==8.?1.:ns==9.?4.:1.;pw=wl;}else if(flat6||B.x<2.5){pl=B.x>1.5&&!flat6?3.:h0<.6?4.:1.;pw=wl;}else if(B.x>5.5&&B.x<6.5){pl=5.;pw=1.;}
        float tw=B.x<5.5?smoothstep(.3,.42,a.a)*(1.-smoothstep(.6,.75,a.a)):0.;if(tw>pw&&(ns<9.5)){pl=5.;pw=tw;}bool cut=pl>4.5;
        float pz=pl<.5?2.:pl<1.5?2.6:pl<2.5?2.6:pl<4.5?2.7:1.9;pu=cut?(abs(wn.x)>abs(wn.z)?wp.zy:wp.xy)/pz:vec2(dot(wp.xz,vec2(-wn.z,wn.x)),wp.y)/pz+vec2(h0*7.,h0*3.);pgx=dFdx(pu);pgy=dFdy(pu);
        if(pw>.02){vec3 p=textureGrad(pc,vec3(pu,pl),pgx,pgy).rgb*3.28;if(ns>9.5&&pl>2.5)p=mix(vec3(dot(p,vec3(.333))),p,.3)*.3+.68;float big=dot(textureGrad(pc,vec3(pu*.137+.31,0.),pgx*.137,pgy*.137).rgb,vec3(1.09));p*=.72+.28*big;float d=dot(a.rgb,vec3(.333));a.rgb=mix(a.rgb,cut?p*a.rgb:pl>3.5?p*a.rgb*1.06:p*.74*min(1.,d/.4),pw);}}
      vec3 c=a.rgb*mix(vec3(1.),a.a<.5?mix(vec3(1.),trm*1.12,a.a*2.):mix(trm*1.12,tnt*1.12,a.a*2.-1.),1.);float grime=vn(vec2(fu.x*2.,fu.y*.35)+B.z);c*=.84+.26*grime;c*=.93+.14*vn(wp.xz*.35+wp.y*.4);if(B.x<5.5&&B.x!=3.&&gls<.1){float dr=smoothstep(.55,.95,vn(vec2(fu.x*7.,fu.y*.45)+B.z*.7))*smoothstep(1.,.35,abs(f.x-.5)*1.4);c*=1.-.2*dr;}
      if(B.x<6.5){float vv=fu.y<-60.?1.:max(fu.y,0.);c*=mix(.6,1.,smoothstep(-.1,1.,vv));c*=mix(1.,.72,smoothstep(fl-.28,fl,fu.y)*step(B.x,2.5));}
      lit=0.;float on=step(1.-(fi<.5?.72:.36),rs);if(gls>.1){float k=h21(cell*3.1+B.z);c=mix(c,c*(.5+.9*k),.5);lit=on*(.45+.75*k)*(fi<.5&&va>.5?1.5:1.)*(.65+.5*f.y);}
      bool sh=fi<.5&&fi>-.5&&va>.5&&va<1.5;float sid=floor(h21(vec2(floor(fu.x*.5)+floor(wn.x*5.+.5)*3.+floor(wn.z*5.+.5)*17.,B.z*1.7))*11.99);
      if(sh&&(B.x==1.||B.x==2.||B.x==5.)&&f.y>.773&&f.y<.93&&f.x>.015&&f.x<.985){float od=mod(cell.x,2.);vec2 su=vec2((1.-(f.x-.015)/.97)*.5+od*.5,1.-(sid+1.-(f.y-.773)/.157)/12.);c=textureGrad(ts,su,gx*vec2(-.5155,.531),gy*vec2(-.5155,.531)).rgb;sgn=1.;gls=0.;lit=1.;}
      if(gls>.5&&B.x!=3.&&B.x<5.5&&abs(wn.y)<.5&&vViewPosition.z<${NR}){ // a real room behind the glass
        vec3 v=normalize(wp-cameraPosition),tg=vec3(-wn.z,0.,wn.x),d=vec3(dot(v,tg)/3.4,v.y/3.3,max(-dot(v,wn),.02)/4.2),o=vec3(f,0.);vec3 s=(step(vec3(0.),d)-o)/(d+vec3(1e-5)*sign(d+1e-9));float tm=min(s.x,min(s.y,s.z));vec3 h=o+d*tm;float hs=sh?sid/12.+.03:h21(cell+B.z*.31);
        vec3 wall=.45+.3*cos(6.283*(hs*2.+vec3(0.,.18,.36)));wall=mix(wall,vec3(.72,.62,.5),.55);vec3 r;
        if(tm==s.y)r=d.y>0.?(vec3(.75)+.8*step(.3,h.x)*step(h.x,.7)*step(.2,fract(h.z*2.))*step(fract(h.z*2.),.5)):vec3(.3,.19,.12)*(.8+.2*step(.5,fract(h.x*5.)));
        else if(tm==s.x)r=wall*.8;else{r=wall;if(sh){float ry=h.y*5.,rw=floor(ry);vec2 it=vec2(floor(h.x*13.),rw);float k=h21(it+sid*7.);if(rw>.5&&rw<4.){r=vec3(.24,.14,.09);vec2 u=vec2(fract(h.x*13.),fract(ry));if(u.x>.1&&u.x<.9&&u.y>.1&&u.y<.35+k*.5)r=.4+.26*cos(6.283*(k*1.3+sid*.17+vec3(0.,.25,.45)));}}else if(abs(h.x-.5)<.16&&abs(h.y-.55)<.12)r=mix(vec3(.2,.13,.08),vec3(.5+.4*sin(hs*40.),.45,.35+.3*cos(hs*30.)),step(abs(h.x-.5),.13)*step(abs(h.y-.55),.09));}
        r*=1.-.45*h.z;if(sh){vec3 g=o+d*(.13/d.z);if(g.x>.06&&g.x<.94&&g.y<.5&&g.y>0.){float n=floor(g.x*6.),k=h21(vec2(n,sid)+cell);vec2 u=vec2(fract(g.x*6.)-.5,g.y-.17);float hgt=.08+k*.16;if(g.y<.17)r=vec3(.5,.42,.34)*(.7+.3*step(.03,.17-g.y));else if(abs(u.x)<.3-.22*smoothstep(hgt*.4,hgt,u.y)*step(.4,k)&&u.y<hgt)r=mix(vec3(.55,.42,.32),.45+.25*cos(6.283*(k+sid*.21+vec3(0.,.12,.24))),.6)*(.75+.5*(.3-abs(u.x)));}}
        float cur=sh?0.:smoothstep(.3,.42,dot(a.rgb,vec3(.33)));c=mix(r*(sh?.4:.3),c,cur);itr=1.-cur;}
      diffuseColor.rgb=c*pao;`)
      .replace('#include <lights_fragment_end>','#include <lights_fragment_end>\nreflectedLight.directDiffuse*=psh;reflectedLight.directSpecular*=psh;')
      .replace('#include <roughnessmap_fragment>','float roughnessFactor=mix(B.x>6.5?.62:.93,.07,smoothstep(.3,.8,gls));')
      .replace('#include <metalnessmap_fragment>','float metalnessFactor=B.x>2.5&&B.x<3.5?gls*.55:gls*.12;')
      .replace('#include <normal_fragment_maps>',`if(abs(wn.y)<.5){vec3 up=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz),tg=normalize((viewMatrix*vec4(-wn.z,0.,wn.x,0.)).xyz);vec2 b=(rel.rg-.502)*2.;float fd=1.-smoothstep(60.,260.,vViewPosition.z);if(pw>.02){if(pl<3.5&&pw>.02)b*=mix(1.,smoothstep(.3,.7,length(b)),pw);b+=(textureGrad(pn,vec3(pu,pl),pgx,pgy).rg*2.-1.)*pw*1.1;}if(gls>.5)b=(vec2(h21(cell+7.),h21(cell+9.))-.5)*.05;normal=normalize(normal-(tg*b.x*-1.-up*b.y)*fd*.9);}`)
      .replace('#include <emissivemap_fragment>',`{vec3 wc=mix(vec3(1.,.68,.36),vec3(.82,.9,1.),step(.86,h21(floor(fu)+B.z*.7)));if(fu.y<1.)wc=mix(wc,vec3(1.,.85,.62),.5);totalEmissiveRadiance+=mix(diffuseColor.rgb*.7+.3,diffuseColor.rgb*(fu.y<1.?.95:2.),itr)*wc*lit*gls*uNight*1.6+(itr*.16*step(fu.y,1.)*lit+sgn*uNight*.8)*diffuseColor.rgb;
        float low=exp(-max(wp.y*0.+fu.y,0.)*.95);if(B.x<6.5)totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.62,.32)*low*uNight*.42;}`)};
  return m}
export const roughTint=b=>{const st=b.st,wst=st===5?6:st===6?5:st===3&&(b.seed%7||b.h<16)?8:st===0&&b.seed%5<2?9:st,p=PAL[wst>7?wst:st]||PAL[4];return new T.Color(b.lk?b.lk.c:p[b.seed%p.length]).multiplyScalar(.8)};
export function makeBuildings(scene,q,progress){
  const mat=facadeMaterial(q),CH=310,col=new T.Color(),rc=new T.Color(),white=new T.Color('#fff'),bc=new T.Color();
  const skip=new Set(['opera','cathedral','mosque','mother','memorial']);
  const bal=['#d8cfc2','#b7c4c2','#c98e74','#e2d9c8','#8fa6a4','#d3b48c','#a7a19c','#c77f6c'];
  for(const b of W.buildings)if(b.sp!=='memorial')W.solid(b);
  const near=[],main=[],rm=new T.MeshStandardMaterial({map:railTex(),alphaTest:.45,vertexColors:true,side:T.DoubleSide,roughness:.8});let tris=0;
  // raises a list of houses in small steps; `out` gets the meshes
  function*raise(list,out,layer,note,paths,one){const YD=note&&newYard(note,paths),ch=new Map(),R=rng(21);let cnt=0;
  for(const b of list){
    if(skip.has(b.sp))continue;if(++cnt%(one?2:5)===0)yield;trimLayer(layer);
    const k=one?'':(Math.floor(b.x/CH))+','+Math.floor(b.z/CH);let c=ch.get(k);if(!c)ch.set(k,c=[new Buf,new Buf,new Rails]);const B=c[0],D=c[1];B.tr=D.tr=null;
    const st=b.st,sd=b.seed,wst=b.sp?(st===5?6:st===6?5:st):st===5?6:st===6?5:st===3&&(sd%7||b.h<16)?8:st===0&&sd%5<2?9:st,FL=grandFloors(b),grand=isGrand(b);const pal=PAL[wst>7?wst:st]||PAL[4];col.set(b.sp?({gov:'#e6b48c',gov2:'#e6b48c',museum:'#eedcc4',marriott:'#e2a78a',mfa:'#e6b08c',hayp:'#e3ae8e'}[b.sp]||'#8d8480'):pal[sd%pal.length]).offsetHSL((sd%13-6)*.0015,0,(sd%17-8)*.006);
    const top=b.top,fh=(b.h-(st===5||grand?0:st<2?1:.5))/FL,sh=b.sp==='gov'||b.sp==='gov2'||b.sp==='museum'||b.sp==='marriott'?.95:st<2&&b.fl>2?.55:st===3?.6:st===2?.22:.12,bw=grand?BAY:wst===8?3.8:st===0?3.3:st===3?3:st===2?3.5:3.4;
    const cen=st<=1||st===6||wst===8;
    let done=false;if(b.lk){done=dress(b,B,D,c[2],R,q.lite);B.tr=null;if(YD)entrances(b,B,D)}else if(low(b,B,D,c[2],q.lite,YD))continue;else for(const r of b.rings){const n=r.length;
      const nr=[];for(let i=0;i<n;i++){const p=r[i],z=r[(i+1)%n],L=Math.hypot(z[0]-p[0],z[1]-p[1])||1;nr.push([(z[1]-p[1])/L,-(z[0]-p[0])/L,L])}
      // footprints are counter-clockwise in x/z with z south, so outward normal is (dz,-dx)
      for(let i=0;i<n;i++){const p=r[i],z=r[(i+1)%n],[nx,nz,L]=nr[i],win=L>2&&wst!==6,nb=win?Math.max(1,Math.round(L/bw)):L/3,s=win?wst:6,v0=(b.lo-1-b.y0)/fh,v1=b.h/fh;
        const a=B.v(p[0],b.lo-1,p[1],nx,0,nz,0,v0,s,FL,sd,sh,col),e=B.v(z[0],b.lo-1,z[1],nx,0,nz,nb,v0,s,FL,sd,sh,col),f=B.v(z[0],top,z[1],nx,0,nz,nb,v1,s,FL,sd,sh,col),g=B.v(p[0],top,p[1],nx,0,nz,0,v1,s,FL,sd,sh,col);B.q(a,g,f,e);
        // cornices and string courses, mitred
        if((cen&&b.fl>1||st===2&&b.fl>3)&&L>.6){const m=(j,o)=>{const q=nr[(j-1+n)%n],w=nr[j%n],P=r[j%n],dd=1+q[0]*w[0]+q[1]*w[1],kk=dd>.35?1/dd:1;return[P[0]+(q[0]+w[0])*kk*o,P[1]+(q[1]+w[1])*kk*o]};
          const ring=(y0,y1,o)=>{const A=m(i,o),E=m(i+1,o);col.multiplyScalar(1.07);let q0=[B.v(p[0],y0,p[1],0,-1,0,0,0,6,1,sd,0,col),B.v(z[0],y0,z[1],0,-1,0,nb,0,6,1,sd,0,col),B.v(E[0],y0+.12,E[1],0,-1,0,nb,.2,6,1,sd,0,col),B.v(A[0],y0+.12,A[1],0,-1,0,0,.2,6,1,sd,0,col)];B.q(q0[0],q0[3],q0[2],q0[1]);
            q0=[B.v(A[0],y0+.12,A[1],nx,0,nz,0,-1,6,1,sd,0,col),B.v(E[0],y0+.12,E[1],nx,0,nz,nb,-1,6,1,sd,0,col),B.v(E[0],y1,E[1],nx,0,nz,nb,-.9,6,1,sd,0,col),B.v(A[0],y1,A[1],nx,0,nz,0,-.9,6,1,sd,0,col)];B.q(q0[0],q0[3],q0[2],q0[1]);
            q0=[B.v(A[0],y1,A[1],0,1,0,0,.1,6,1,sd,0,col),B.v(E[0],y1,E[1],0,1,0,nb,.1,6,1,sd,0,col),B.v(z[0],y1,z[1],0,1,0,nb,.3,6,1,sd,0,col),B.v(p[0],y1,p[1],0,1,0,0,.3,6,1,sd,0,col)];B.q(q0[0],q0[3],q0[2],q0[1]);col.multiplyScalar(1/1.07)};
          ring(top-.55,top+.05,st===0?.75:.4);if(st===0&&!grand){ring(b.y0+fh-.25,b.y0+fh+.12,.28);if(b.fl>4)ring(b.y0+fh*(b.fl-1)-.2,b.y0+fh*(b.fl-1)+.08,.22)}}
        // balconies: real depth close to the player
        if((st===1||st===2)&&b.fl>=3&&L>8&&r===b.rings[0]){const bwid=L/nb,tx=(z[0]-p[0])/L,tz=(z[1]-p[1])/L,off=sd%2;for(let j=0;j<nb;j++){if((j+off)%(st===2?2:3)!==1)continue;for(let y=1;y<b.fl;y++){const rr=R();if(rr<.1)continue;const cx0=p[0]+tx*(j+.06)*bwid,cz0=p[1]+tz*(j+.06)*bwid,w=bwid*.88,d=1.15,yb=b.y0+y*fh-.12,gl=rr>.72;bc.set(rr<.45?'#'+col.getHexString():bal[(R()*8)|0]);const hh=gl?fh*.93:1.12;
              const P=(a,o,y)=>[cx0+tx*a+nx*o,y,cz0+tz*a+nz*o],Q=(A,E,F,G,n0,s=6,v=0)=>{const i0=D.v(...A,...n0,0,v?1:0,s,v?9:1,sd,0,bc),i1=D.v(...E,...n0,v?1:w/3,v?1:0,s,v?9:1,sd,0,bc),i2=D.v(...F,...n0,v?1:w/3,v?2:.4,s,v?9:1,sd,0,bc),i3=D.v(...G,...n0,0,v?2:.4,s,v?9:1,sd,0,bc);D.q(i0,i3,i2,i1)};
              Q(P(0,d,yb),P(w,d,yb),P(w,d,yb+hh),P(0,d,yb+hh),[nx,0,nz],gl?2:6,gl);Q(P(0,0,yb),P(0,d,yb),P(0,d,yb+hh),P(0,0,yb+hh),[-tx,0,-tz]);Q(P(w,d,yb),P(w,0,yb),P(w,0,yb+hh),P(w,d,yb+hh),[tx,0,tz]);Q(P(0,0,yb),P(w,0,yb),P(w,d,yb),P(0,d,yb),[0,-1,0]);Q(P(0,d,yb+(gl?hh:.16)),P(w,d,yb+(gl?hh:.16)),P(w,0,yb+(gl?hh:.16)),P(0,0,yb+(gl?hh:.16)),[0,1,0]);
              if(rr>.5&&rr<.6){let o=.2;for(let l=0;l<4;l++){bc.set(['#fff','#c14f55','#5d86b0','#e8c35a','#8aa36c'][(R()*5)|0]);Q(P(o,d+.22,yb+.35+R()*.3),P(o+.4,d+.22,yb+.4),P(o+.4,d+.22,yb+1.1),P(o,d+.22,yb+1.1),[nx,0,nz]);o+=.55}}}}}
      }}
    if(done)continue;
    // roofs
    const r=b.rings[0];rc.set(ROOF[sd%7]).lerp(white,.06);let hip=false;
    if(r.length===4&&b.rings.length===1&&(st===4||st===0||st===1)&&b.fl<8){const d=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]),L1=d(r[0],r[1]),L2=d(r[1],r[2]);let o=L1>=L2?0:1;const P=i=>r[(i+o)%4],sw=Math.min(L1,L2),lw=Math.max(L1,L2);if(sw<18&&sw>2.5){hip=true;const rise=sw*.23,ov=.45,cx=(r[0][0]+r[1][0]+r[2][0]+r[3][0])/4,cz=(r[0][1]+r[1][1]+r[2][1]+r[3][1])/4;const e=[0,1,2,3].map(i=>{const p=P(i),l=Math.hypot(p[0]-cx,p[1]-cz)||1;return[p[0]+(p[0]-cx)/l*ov,p[1]+(p[1]-cz)/l*ov]});
        const m1=[(e[3][0]+e[0][0])/2,(e[3][1]+e[0][1])/2],m2=[(e[1][0]+e[2][0])/2,(e[1][1]+e[2][1])/2],t=Math.min(.48,sw*.5/lw),a=[lerp(m1[0],m2[0],t),lerp(m1[1],m2[1],t)],c2=[lerp(m2[0],m1[0],t),lerp(m2[1],m1[1],t)];
        const face=(ps,uu)=>{const A=new T.Vector3(...ps[0]),n=new T.Vector3(...ps[2]).sub(A).cross(new T.Vector3(...ps[1]).sub(A)).normalize();if(n.y<0)n.negate();const v=ps.map((p,i)=>B.v(...p,n.x,n.y,n.z,uu[i][0],uu[i][1],7,1,sd,0,rc));for(let i=2;i<v.length;i++)B.i.push(v[0],v[i],v[i-1])};
        const y=top+.02,Y=top+rise,E=i=>[e[i][0],y,e[i][1]];face([E(0),E(1),[c2[0],Y,c2[1]],[a[0],Y,a[1]]],[[0,0],[lw/3,0],[lw/3-t*lw/3,1],[t*lw/3,1]]);face([E(2),E(3),[a[0],Y,a[1]],[c2[0],Y,c2[1]]],[[0,0],[lw/3,0],[lw/3-t*lw/3,1],[t*lw/3,1]]);face([E(1),E(2),[c2[0],Y,c2[1]]],[[0,0],[sw/3,0],[sw/6,1]]);face([E(3),E(0),[a[0],Y,a[1]]],[[0,0],[sw/3,0],[sw/6,1]])}}
    if(!hip){const pts=r.map(p=>new T.Vector2(p[0],p[1])),ho=b.rings.slice(1).map(h=>h.map(p=>new T.Vector2(p[0],p[1])));let tri=[];try{tri=T.ShapeUtils.triangulateShape(pts,ho)}catch{}const all=[...r,...b.rings.slice(1).flat()],y=top-(st<4&&b.fl>2?.05:0);rc.lerp(bc.set('#b3b1ae'),st===5?.25:.94);const o=B.k;for(const p of all)B.v(p[0],y,p[1],0,1,0,p[0]*(st===5?.25:.11),p[1]*(st===5?.25:.11),st===5?7:6.2,1,sd,0,rc);
      for(const[a,c,d]of tri){const A=all[a],C2=all[c],D2=all[d],cr=(C2[0]-A[0])*(D2[1]-A[1])-(C2[1]-A[1])*(D2[0]-A[0]);cr>0?B.i.push(o+a,o+d,o+c):B.i.push(o+a,o+c,o+d)}
      if(b.fl>=3&&!grand&&b.rings.length===1&&st<4){const rt=rng(sd*7+1),yaw=Math.atan2(r[1][0]-r[0][0],r[1][1]-r[0][1]);for(let i=0;i<1+sd%4;i++){const p=r[(rt()*r.length)|0],t=.15+rt()*.5,x=lerp(b.x,p[0],t),z=lerp(b.z,p[1],t),k=rt();trim(k<.4?KIND.tank:k<.75?KIND.mast:KIND.dish,x,top+(k<.75?-.05:.5),z,Math.sin(yaw),Math.cos(yaw),1,1,1,k<.4&&rt()<.4?'#c9a08a':'#ffffff')}}
      if(b.fl>=4&&b.rings.length===1){const nn=1+sd%4;for(let i=0;i<nn;i++){const w=1+R()*1.6,h=.9+R()*1.7,t=R()*.5,p=r[(R()*r.length)|0],x=lerp(b.x,p[0],t),z=lerp(b.z,p[1],t);bc.set(['#b9b4ae','#8c5d4c','#d7d4ce','#6f7a80'][(R()*4)|0]);const V=(a,c,y)=>[x+a*w,top+y*h,z+c*w];const Q=(A,E,F,G,n)=>{const j=[A,E,F,G].map((q,u)=>B.v(...q,...n,u%3?1:0,u>1?.5:0,6,1,sd,0,bc));B.q(j[0],j[1],j[2],j[3])};
          Q(V(-1,1,0),V(1,1,0),V(1,1,1),V(-1,1,1),[0,0,1]);Q(V(1,-1,0),V(-1,-1,0),V(-1,-1,1),V(1,-1,1),[0,0,-1]);Q(V(1,1,0),V(1,-1,0),V(1,-1,1),V(1,1,1),[1,0,0]);Q(V(-1,-1,0),V(-1,1,0),V(-1,1,1),V(-1,-1,1),[-1,0,0]);Q(V(-1,1,1),V(1,1,1),V(1,-1,1),V(-1,-1,1),[0,1,0])}}}
  }
  trimLayer(null);yield;
  const put=(m,l,sh)=>{m.receiveShadow=true;m.castShadow=sh;m.matrixAutoUpdate=false;m.visible=false;scene.add(m);l.push(m);out.push(m)};
  for(const[k,c]of ch){const[B,D,E]=c;if(E.k){put(new T.Mesh(E.geo(),rm),near,false);tris+=E.i.length/3}const m=new T.Mesh(B.geo(),mat);put(m,main,true);tris+=B.i.length/3;yield;if(D.k){put(new T.Mesh(D.geo(),mat),near,true);tris+=D.i.length/3;yield}ch.set(k,null)}}
  const tm=makeTrim(scene,q.lite);return{mat,get tris(){return tris},main,near,trim:tm,raise,drop(out){for(const m of out){scene.remove(m);m.geometry.dispose();for(const l of[main,near]){const n=l.indexOf(m);if(n>=0)l.splice(n,1)}}},update(c,R,RB=1e9){tm.update(c);for(const d of main){const s=d.geometry.boundingSphere;d.visible=Math.hypot(s.center.x-c.x,s.center.z-c.z)<RB+s.radius}for(const d of near){const s=d.geometry.boundingSphere;d.visible=Math.hypot(s.center.x-c.x,s.center.z-c.z)<R+s.radius}}}}
