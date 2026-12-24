// Shared uniforms, sky, sun, horizon mountains, time of day.
import * as T from 'three';
import {W,clamp,lerp,sstep,TAU,rng} from './core.js';
export const U={uWq:{value:1},uTime:{value:0},uNight:{value:0},uFocus:{value:new T.Vector3()},uSun:{value:new T.Vector3(0,1,0)},uHaze:{value:new T.Color()},uTreeR:{value:120},uWet:{value:0},uSnow:{value:0},uRain:{value:0},uMist:{value:0}};
export const env={hour:17.6,rate:1/55,night:0,cloud:.45,fog:0,bolt:0,gloom:0};      // game hours per second
const C=h=>new T.Color(h);
// hour, zenith, horizon, sun colour, sun power, ambient
const K=[[0,'#050a1c','#131c36','#7f9bd6',.5,.42],[4.6,'#0a1430','#2c2f4e','#7f9bd6',.45,.42],[6,'#35538c','#f0a07c','#ff9a5c',1.6,.55],[7.5,'#3d7cc4','#f2d3b4','#ffd2a0',3.2,.8],[11,'#2f74c8','#bcd8ea','#fff1dc',4.2,1],[14.5,'#2f72c4','#c2d8e6','#ffefd6',4.2,.92],[16.6,'#3d78ac','#dcdad0','#ffdcae',4.7,.66],[18.4,'#3f7099','#e8dcc6','#ffc488',4.9,.58],[19.6,'#36406f','#f2805a','#ff7a45',1.9,.6],[20.6,'#141c40','#5c4263','#8a86c8',.45,.45],[22,'#050a1c','#141d38','#7f9bd6',.5,.42],[24,'#050a1c','#131c36','#7f9bd6',.5,.42]].map(k=>[k[0],C(k[1]),C(k[2]),C(k[3]),k[4],k[5]]);
const noise=`float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*vn(p);p=p*2.03+17.1;a*=.5;}return s;}`;
export {noise};
// how much settled snow covers a spot (0..1), for materials that include the noise above
export const snowFn=`uniform float uSnow,uWet,uRain;float cover(vec2 p){float q=.2+.8*(vn(p*.35)*.65+vn(p*1.9)*.35);return smoothstep(q-.15,q+.15,uSnow*1.3);}`;
export const wxU=sh=>{sh.uniforms.uSnow=U.uSnow;sh.uniforms.uWet=U.uWet;sh.uniforms.uRain=U.uRain};
const warm=new T.Color('#ffc596');
export function makeSky(scene,renderer){
  const u={zen:{value:C('#fff')},hor:{value:C('#fff')},sunC:{value:C('#fff')},sun:U.uSun,night:U.uNight,t:U.uTime,soft:{value:0},cl:{value:.35},mist:U.uMist,moon:{value:new T.Vector3(-.4,.55,.6).normalize()}};
  const mat=new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:u,vertexShader:`varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.);gl_Position=p.xyww;}`,
    fragmentShader:`varying vec3 d;uniform vec3 zen,hor,sunC,sun,moon;uniform float night,t,soft,cl,mist;${noise}
    void main(){vec3 v=normalize(d);float y=max(v.y,0.);float s=max(dot(v,sun),0.);
      vec3 c=mix(hor,zen,pow(clamp(y*1.5,0.,1.),.52));
      float side=pow(max(dot(normalize(v.xz+1e-4),normalize(sun.xz+1e-4))*.5+.5,0.),2.);c=mix(c,hor*mix(vec3(.82,.86,1.05),vec3(1.1,1.02,.95),side),exp(-y*6.)*.7);
      c+=(1.-smoothstep(.5,1.,cl)*.85)*sunC*(pow(s,5.)*.2*smoothstep(.75,.25,sun.y)+pow(s,9.)*.2+pow(s,60.)*.7*(1.-soft))*(1.-night*.9);
      if(v.y>.015){vec2 q=v.xz/(v.y+.13);float a=fbm(q*1.05+t*.004),b=fbm(q*2.7-t*.006),b2=fbm(q*6.1+t*.008);a+=(b2-.5)*.16;float cv=(cl-.35)*.62;float m=smoothstep(.47-cv,.78-cv*1.15,a*.72+b*.32)*smoothstep(.015,.2,v.y);
        float lit=fbm(q*1.05+sun.xz*.16+t*.004);vec3 cc=mix(mix(hor,vec3(1.),.35)*1.12+sunC*.22*(s*.7+.3),mix(zen,hor,.55)*.78,smoothstep(.42,.8,lit));{float dens=smoothstep(.5-cv,.95-cv,a*.72+b*.32),low=smoothstep(.62,.2,sun.y)*(1.-night),rim=(1.-dens)*pow(s,2.5);cc=mix(cc,cc*mix(vec3(.5,.56,.68),vec3(1.12,1.04,.95),smoothstep(.75,.3,dens)*.7+.3*lit),.75*(1.-night));cc+=sunC*(rim*1.5+pow(s,14.)*.9*(1.-soft))*low;}cc=mix(cc,mix(hor,zen,.5)*(.72+.5*lit),smoothstep(.6,1.,cl)*(1.-night*.6));cc=mix(cc,zen*1.8+.012,night*.85);{float day=1.-night;vec3 belly=mix(zen,hor,.35)*vec3(.62,.66,.74);cc=mix(cc,belly,day*(1.-mist)*smoothstep(.5,.8,a*.55+lit*.5+b2*.12)*(1.-smoothstep(.55,1.,cl)*.7)*(1.-pow(s,12.)*.7)*.8);}c=mix(c,cc,m*.92);
        vec2 gp=v.xz/(v.y+.35)*165.,g=floor(gp);float hs=h21(g),pw=h21(g+7.7);vec2 so=fract(gp)-.5-(vec2(h21(g+1.3),h21(g+2.9))-.5)*.6;float st=step(.988,hs)*smoothstep(.10+.13*pw*pw,.0,length(so));vec3 tc=mix(vec3(1.,.82,.66),vec3(.74,.85,1.),h21(g+5.1));float way=exp(-pow(dot(v,normalize(vec3(.55,.35,-.75)))*3.4,2.))*fbm(v.xz*5.+v.y*3.);c+=(tc*st*(.25+1.6*pw*pw*pw)*(.75+.25*sin(t*2.+hs*900.))+vec3(.055,.06,.085)*way*way*2.)*night*(1.-m);}
      float dim=1.-smoothstep(.6,.95,cl)*.97;c=mix(c,hor,mist*exp(-y*2.5)*.98);float disk=dim*(1.-mist)*smoothstep(.99955,.99975,dot(v,sun));c+=sunC*disk*9.*(1.-night)*(1.-soft);
      float md=dot(v,moon);c+=dim*vec3(.85,.9,1.)*night*(smoothstep(.99982,.99988,md)*1.3+pow(max(md,0.),350.)*.16);
      if(soft>.5){float g=dot(c,vec3(.25,.6,.15));c=mix(vec3(g),c,.5)*1.3;}gl_FragColor=vec4(c,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`});
  const sky=new T.Mesh(new T.SphereGeometry(1,48,24),mat);sky.frustumCulled=false;sky.renderOrder=-100;scene.add(sky);
  const envScene=new T.Scene(),s2=new T.Mesh(sky.geometry,mat);envScene.add(s2);
  const gm=new T.MeshBasicMaterial({color:'#554a44',side:T.DoubleSide}),gnd=new T.Mesh(new T.CircleGeometry(40,32),gm);gnd.rotation.x=-Math.PI/2;gnd.position.y=-2;envScene.add(gnd);
  // what shiny things mirror: a street's worth of house fronts round the horizon, so paint and glass have something to reflect
  const km=(()=>{const c=document.createElement('canvas');c.width=1024;c.height=128;const g=c.getContext('2d');let x=0,k=7;const rnd=()=>(k=(k*16807)%2147483647)/2147483647,cols=['#c9a08c','#b98f7d','#d8b9a2','#a8a29c','#c7b8a6','#8f8a88','#b6846f'];
    while(x<1024){const w=Math.min(1024-x,28+rnd()*70|0),h=rnd()<.12?16+rnd()*14:44+rnd()*78|0,y=128-h;g.fillStyle=cols[rnd()*cols.length|0];g.fillRect(x,y,w,h);g.fillStyle='rgba(255,255,255,.1)';g.fillRect(x,y,w,3);
      g.fillStyle='rgba(22,28,36,.6)';for(let j=y+8;j<118;j+=11)for(let i=x+4;i<x+w-5;i+=8)g.fillRect(i,j,4,6);g.fillStyle='rgba(20,16,14,.5)';g.fillRect(x,116,w,12);x+=w+(rnd()<.2?10+rnd()*26|0:0)}
    const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.wrapS=T.RepeatWrapping;return new T.MeshBasicMaterial({map:t,transparent:true,alphaTest:.5,side:T.BackSide})})();
  {const r=new T.Mesh(new T.CylinderGeometry(34,34,13,48,1,true),km);r.position.y=4.5;envScene.add(r)}
  const pm=new T.PMREMGenerator(renderer);let rt=null,last=-9,lc=-1;const grey=new T.Color();
  const sun=new T.DirectionalLight('#fff',3);sun.castShadow=true;sun.shadow.bias=-.0004;sun.shadow.normalBias=.35;const sc=sun.shadow.camera;sc.near=1;sc.far=900;
  scene.add(sun,sun.target);const hemi=new T.HemisphereLight('#fff','#a58672',.5);scene.add(hemi);
  scene.fog=new T.FogExp2('#ccc',.00026);
  const S={sun,hemi,sky,setShadow(r,s){sc.left=sc.bottom=-r;sc.right=sc.top=r;sc.updateProjectionMatrix();sun.shadow.mapSize.set(s,s);if(sun.shadow.map){sun.shadow.map.dispose();sun.shadow.map=null}S.r=r;S.s=s},
    update(dt,focus){env.hour=(env.hour+dt*env.rate*(env.hour>16.4&&env.hour<19.3?.4:1))%24;U.uTime.value+=dt;const h=env.hour;let i=0;while(K[i+1][0]<h)i++;const a=K[i],b=K[i+1],t=(h-a[0])/(b[0]-a[0]);
      u.zen.value.lerpColors(a[1],b[1],t);u.hor.value.lerpColors(a[2],b[2],t);u.sunC.value.lerpColors(a[3],b[3],t);let pw=lerp(a[4],b[4],t);const ov=sstep(.5,1,env.cloud),fg=env.fog;u.cl.value=env.cloud;U.uMist.value=Math.min(1,fg*1.1);for(const[c,k]of[[u.zen.value,.8],[u.hor.value,.72]]){const l=c.r*.25+c.g*.6+c.b*.15;c.lerp(grey.setRGB(l*.93,l*.98,l*1.05),ov*k)}{const h=u.hor.value;u.zen.value.lerp(h,ov*.45+fg*.4*(1-ov*.45));h.multiplyScalar(1-ov*.22);u.zen.value.multiplyScalar(1-ov*.12)}if(env.bolt>.01){u.zen.value.addScalar(env.bolt*.5);u.hor.value.addScalar(env.bolt*.4)}pw*=(1-ov*.86)*(1-fg*.7);
      const n=env.night=U.uNight.value=h>12?sstep(18.9,20.5,h):1-sstep(4.9,6.3,h);
      const el=Math.sin((h-5.6)/14.4*Math.PI)*1.02,az=lerp(1.35,-1.75,clamp((h-5.6)/14.4))+Math.PI; // rises east, sets west
      const day=h>5.6&&h<20;if(day)U.uSun.value.set(-Math.sin(az)*Math.cos(el),Math.max(.055,Math.sin(el)),-Math.cos(az)*-Math.cos(el)).normalize();else U.uSun.value.copy(u.moon.value);
      sun.color.copy(u.sunC.value);sun.intensity=pw;hemi.color.copy(u.hor.value).lerp(u.zen.value,.45);hemi.groundColor.set('#a58672').lerp(warm,n);{const bo=(1-n)*(1-ov)*(1-fg);hemi.color.lerp(warm,.16*bo);hemi.groundColor.lerp(warm,.3*bo)}hemi.intensity=lerp(a[5],b[5],t)*(1+.34*(1-n))*(1+n*2.6)*(1+ov*.35*(1-n))+env.bolt*2.5;
      scene.fog.color.copy(u.hor.value).lerp(u.zen.value,.18);scene.fog.density=.00026+ov*.00025+Math.pow(fg,1.7)*.017;U.uHaze.value.copy(scene.fog.color);gm.color.copy(u.hor.value).multiplyScalar(.28+.14*(1-n));km.color.copy(u.sunC.value).lerp(u.hor.value,.5).multiplyScalar(lerp(.2,.78,(1-n)*(1-ov*.35)));
      const d=U.uSun.value,tx=S.r*2/S.s*4;sun.target.position.set(Math.round(focus.x/tx)*tx,focus.y,Math.round(focus.z/tx)*tx);sun.position.copy(sun.target.position).addScaledVector(d,420);
      if(Math.abs(h-last)>.22||Math.abs(env.cloud+env.fog-lc)>.12){last=h;lc=env.cloud+env.fog;u.soft.value=1;const o=pm.fromScene(envScene,0,.1,60);u.soft.value=0;if(rt)rt.dispose();rt=o;scene.environment=o.texture;scene.environmentIntensity=lerp(.8,.85,n)}}};
  return S;
}
// True elevations around Yerevan, squeezed toward the camera so bearing and angle stay right.
export function makeHorizon(scene){
  const [hd,...rows]=W.horizon,A=hd.az,D=hd.d,pos=[],col=[],idx=[],dist=d=>d<10000?d:10000+(d-10000)*.045,inCity=(x,z)=>x>W.x0+200&&x<W.x1-200&&z>W.z0+200&&z<W.z1-200,r=rng(4);
  const c=new T.Color(),rock=C('#8a6f5c'),green=C('#8b8a5e'),snow=C('#f4f7ff'),town=C('#b59a86');
  D.forEach((d,j)=>{for(let i=0;i<=A;i++){const a=i%A/A*TAU,h=rows[j][i%A],k=dist(d)/d,ex=d>30000?1.5:1.15;const y=h*k*ex;const X=Math.sin(a)*dist(d),Z=-Math.cos(a)*dist(d);pos.push(X,y-(inCity(X,Z)?70:4),Z);
    const e=h+996;c.copy(e<1250?town:green).lerp(rock,clamp((e-1300)/1400)).multiplyScalar(.85+r()*.22);c.lerp(snow,sstep(2900+r()*500,3900,e));col.push(c.r,c.g,c.b,clamp(d/90000))}});
  for(let j=0;j<D.length-1;j++)for(let i=0;i<A;i++){const a=j*(A+1)+i,b=a+A+1;idx.push(a,b,a+1,b,b+1,a+1)}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('col',new T.Float32BufferAttribute(col,4));g.setIndex(idx);g.computeVertexNormals();
  const m=new T.ShaderMaterial({side:T.DoubleSide,uniforms:{sun:U.uSun,haze:U.uHaze,night:U.uNight,mist:U.uMist},vertexShader:`attribute vec4 col;varying vec4 c;varying vec3 n,p;void main(){c=col;n=normal;p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec4 c;varying vec3 n,p;uniform vec3 sun,haze;uniform float night,mist;${noise}
    void main(){vec3 N=normalize(n);if(N.y<0.)N=-N;float l=max(dot(N,sun),0.);vec3 a=c.rgb*(.82+.36*vn(p.xz*.02));vec3 o=a*(haze*.55+l*mix(vec3(1.5,1.25,1.),vec3(.1,.13,.22),night));
      float w=1.-exp(-length(p.xz)*.00011);w=mix(w,.62,smoothstep(.2,.6,c.a));w*=1.-.28*smoothstep(900.,60.,abs(p.y-420.))*step(.4,c.a);o=mix(o,haze,max(w,min(1.,mist*2.6)));
      if(night>.05&&c.a<.12){vec2 g=floor(p.xz/16.);o+=step(.975,h21(g))*night*vec3(1.,.72,.4)*.75;}
      gl_FragColor=vec4(o,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`});
  const mesh=new T.Mesh(g,m);mesh.renderOrder=-50;mesh.frustumCulled=false;scene.add(mesh);return mesh;
}
