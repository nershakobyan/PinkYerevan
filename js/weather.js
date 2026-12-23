// The real weather over Yerevan, from Open-Meteo (free, no key). Every player sees the same sky.
import * as T from 'three';
import {clamp,damp,lerp,sstep} from './core.js';
import {U,env} from './env.js';
import {S} from './sim.js';
import {fx,rainSound} from './audio.js';
const URL_='https://api.open-meteo.com/v1/forecast?latitude=40.18&longitude=44.51&current=temperature_2m,precipitation,rain,showers,snowfall,snow_depth,weather_code,cloud_cover,wind_speed_10m,visibility&timezone=Asia%2FYerevan',KEY='pink-stone-yerevan-weather';
// cloud 0..1, rain 0..1, snow (falling) 0..1, fog 0..1, wet and white: the ground
export const PRE={clear:{n:'Clear',cloud:.12,rain:0,snow:0,fog:0,wet:0,white:0,wind:2,storm:0,t:null},cloudy:{n:'Cloudy',cloud:.95,rain:0,snow:0,fog:.04,wet:0,white:0,wind:4,storm:0,t:null},rain:{n:'Rain',cloud:1,rain:.7,snow:0,fog:.14,wet:1,white:0,wind:5,storm:0,t:null},storm:{n:'Thunderstorm',cloud:1,rain:1,snow:0,fog:.2,wet:1,white:0,wind:11,storm:1,t:null},snow:{n:'Snow',cloud:.96,rain:0,snow:.75,fog:.2,wet:.2,white:1,wind:3,storm:0,t:null},fog:{n:'Fog',cloud:.8,rain:0,snow:0,fog:.85,wet:.25,white:0,wind:1,storm:0,t:null}};
export const MODES=['live',...Object.keys(PRE)];
// the usual sky until the service answers, or if it cannot be reached
const usual={n:'',cloud:.35,rain:0,snow:0,fog:0,wet:0,white:0,wind:3,storm:0,t:null};
export const wx={mode:'live',real:null,now:{...usual},set:false};
export function decode(c){const num=(v,d=0)=>Number.isFinite(v)?v:d,k=num(c.weather_code,-1);if(k<0||k>99)return null;
  const drizzle=k>=51&&k<=57,rainy=k>=61&&k<=67||k>=80&&k<=82||k>=95,snowy=k>=71&&k<=77||k===85||k===86,foggy=k===45||k===48,heavy=[65,67,75,82,86,99].includes(k)?1:[63,73,81,96,95].includes(k)?.65:.4;
  const mm=num(c.precipitation),vis=num(c.visibility,24000),o={cloud:clamp(num(c.cloud_cover,35)/100),rain:drizzle?.22:rainy?Math.max(heavy,clamp(mm/2)):0,snow:snowy?heavy:0,fog:foggy?clamp(1.05-vis/2500,.55,.95):clamp((9000-vis)/9000)*.4,wet:0,white:clamp(num(c.snow_depth)/.05),wind:clamp(num(c.wind_speed_10m)/3.6,0,20),storm:k>=95?1:0,t:Number.isFinite(c.temperature_2m)?Math.round(c.temperature_2m):null};
  if(rainy||drizzle||snowy)o.cloud=Math.max(o.cloud,.85);o.wet=o.rain?1:snowy?.35:o.white>.1&&o.t>0?.5:foggy?.25:0;if(snowy)o.white=Math.max(o.white,.35+heavy*.4);
  o.n=k>=95?'Thunderstorm':snowy?'Snow':drizzle?'Drizzle':rainy?'Rain':foggy?'Fog':o.cloud>.8?'Cloudy':o.cloud>.3?'Some clouds':'Clear';return o}
let why='';
async function ask(){why='';try{const a=new AbortController(),h=setTimeout(()=>a.abort(),30000),r=await fetch(URL_,{signal:a.signal,referrerPolicy:'no-referrer',credentials:'omit'});clearTimeout(h);if(!r.ok)throw Error(r.status);const o=decode((await r.json()).current||{});if(!o)throw Error('no data');{wx.real=o;try{localStorage.setItem(KEY,JSON.stringify({at:Date.now(),o}))}catch{}}}catch(e){why=String(e);at=Date.now()-78e4}} // try again in two minutes
let at=0;export const problem=()=>why;
export function live(){ // the last answer is good for 15 minutes, and better than nothing for three hours
  let age=1e12;if(!wx.real)try{const c=JSON.parse(localStorage.getItem(KEY));age=Date.now()-c.at;if(age>=0&&age<108e5&&c.o&&typeof c.o==='object'&&['cloud','rain','snow','fog','wet','white','wind','storm'].every(k=>Number.isFinite(c.o[k])))wx.real=c.o}catch{}
  if(wx.mode==='live'&&Date.now()-at>9e5&&!document.hidden){at=age<9e5?Date.now()-age:Date.now();if(age>=9e5)ask()}}
export const goal=()=>wx.mode==='live'?wx.real||usual:PRE[wx.mode];
export const label=()=>{const g=goal();return[g.n,g.t]};
export const next=()=>{wx.mode=MODES[(MODES.indexOf(wx.mode)+1)%MODES.length];return wx.mode};
export function makeWeather(scene,few){
  const N=few?1200:3400,box=new T.Vector3(few?22:28,14,few?22:28),r=()=>Math.random();
  const u={cam:{value:new T.Vector3()},box:{value:box},t:{value:0},dir:{value:new T.Vector3()},k:{value:0},len:{value:.035},lit:{value:new T.Color()},h:{value:innerHeight}};
  const wrap=`vec3 q=position*box+dir*t;vec3 o=mod(q-cam,box)-box*.5;`;
  const p=new Float32Array(N*6),e=new Float32Array(N*2);for(let i=0;i<N;i++){const a=[r(),r(),r()];p.set(a,i*6);p.set(a,i*6+3);e[i*2+1]=1}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(p,3));g.setAttribute('e',new T.BufferAttribute(e,1));
  const rain=new T.LineSegments(g,new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:u,vertexShader:`attribute float e;uniform vec3 cam,box,dir;uniform float t,len,k;varying float a;void main(){${wrap}float id=fract(position.x*91.7+position.z*37.3);a=step(id,k)*(.16+.38*e)*smoothstep(.6,2.5,length(o))*smoothstep(box.x*.5,box.x*.3,length(o.xz));gl_Position=projectionMatrix*viewMatrix*vec4(cam+o-dir*len*e,1.);}`,fragmentShader:`uniform vec3 lit;varying float a;void main(){if(a<.01)discard;gl_FragColor=vec4(lit,a);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}`}));
  const M=few?1100:3400,fp=new Float32Array(M*3).map(r),fg=new T.BufferGeometry();fg.setAttribute('position',new T.BufferAttribute(fp,3));
  const su={...u,k:{value:0},dir:{value:new T.Vector3()},time:U.uTime},flakes=new T.Points(fg,new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:su,vertexShader:`uniform vec3 cam,box,dir;uniform float t,k,h,time;varying float a;void main(){${wrap}float id=fract(position.x*91.7+position.z*37.3);o.x+=sin(time*1.3+id*60.)*.35;o.z+=cos(time*1.1+id*40.)*.35;a=step(id,k)*.85*smoothstep(.7,2.,length(o))*smoothstep(box.x*.5,box.x*.3,length(o.xz));vec4 m=viewMatrix*vec4(cam+o,1.);gl_Position=projectionMatrix*m;gl_PointSize=clamp(h*(.034+.034*id)/-m.z,1.8,16.);}`,fragmentShader:`uniform vec3 lit;varying float a;void main(){float d=length(gl_PointCoord-.5)*2.;float k=a*smoothstep(1.,.35,d);if(k<.01)discard;gl_FragColor=vec4(lit,k);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}`}));
  for(const m of[rain,flakes]){m.frustumCulled=false;m.renderOrder=50;m.visible=false;scene.add(m)}
  let bolt=0,wait=6,boom=0,tm=0;
  return{update(dt,cam){live();const g=goal(),n=wx.now,first=!wx.set&&(wx.real||wx.mode!=='live');for(const k of['cloud','rain','snow','fog','wind','storm'])n[k]=first?g[k]:damp(n[k],g[k],.35,dt);
      // streets get wet fast and dry slowly; snow settles and melts slowly
      n.wet=first?g.wet:damp(n.wet,g.wet,g.wet>n.wet?.12:.03,dt);n.white=first?g.white:damp(n.white,g.white,g.white>n.white?.05:.06,dt);if(first)wx.set=true;
      wait-=dt;if(n.storm>.5&&wait<0){wait=7+Math.random()*16;bolt=1;boom=.5+Math.random()*2.6}bolt=Math.max(0,bolt-dt*3.2);if(boom>0&&(boom-=dt)<=0)fx.thunder(.5+Math.random()*.5);
      env.cloud=n.cloud;env.fog=n.fog;env.bolt=bolt*(.55+.45*Math.sin(bolt*24));U.uWet.value=n.wet;U.uSnow.value=n.white;U.uRain.value=n.rain;env.gloom=clamp(sstep(.75,1,n.cloud)*.45+n.fog*.8+n.rain*.25);
      S.snow=S.indoor?0:sstep(.12,.7,n.white);S.slick=clamp(n.wet*.2+n.white*.24-n.wet*n.white*.12,0,.4);rainSound(n.rain,n.wind);
      if(S.indoor){env.cloud=.12;env.fog=env.bolt=env.gloom=0;U.uWet.value=U.uSnow.value=U.uRain.value=0}tm=(tm+dt)%600;u.cam.value.copy(cam.position);u.t.value=su.t.value=tm;const L=lerp(.75,.16,U.uNight.value)*(1-env.gloom*.25)+env.bolt;u.lit.value.setRGB(L*.92,L*.97,L*1.05);u.h.value=innerHeight;
      rain.visible=n.rain>.02&&!S.indoor;u.k.value=.25+n.rain*.75;u.dir.value.set(Math.round(n.wind)*.45,-17,Math.round(n.wind)*.2);flakes.visible=n.snow>.02&&!S.indoor;su.k.value=.25+n.snow*.75;su.dir.value.set(Math.round(n.wind)*.35,-1.5,Math.round(n.wind)*.16)}}}
