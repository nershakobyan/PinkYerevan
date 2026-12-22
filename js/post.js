// Picture finishing: HDR render, soft contact shadows, glow, filmic colour. All passes are drawn with one triangle.
import * as T from 'three';
import {U} from './env.js';
const vs='varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}';
export function makePost(R,{ao,samples,mips}){
  const tri=new T.BufferGeometry();tri.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3));tri.setAttribute('uv',new T.Float32BufferAttribute([0,0,2,0,0,2],2));
  const sc=new T.Scene(),oc=new T.Camera(),mesh=new T.Mesh(tri);mesh.frustumCulled=false;sc.add(mesh);
  const mat=(u,f)=>new T.ShaderMaterial({uniforms:u,vertexShader:vs,fragmentShader:'varying vec2 v;\n'+f,depthTest:false,depthWrite:false,toneMapped:false});
  const rt=(w,h,o={})=>new T.WebGLRenderTarget(w,h,{type:T.HalfFloatType,depthBuffer:false,...o});
  const main=rt(4,4,{depthBuffer:true,samples});if(ao)main.depthTexture=new T.DepthTexture(4,4,T.UnsignedIntType);
  const A=rt(4,4,{type:T.UnsignedByteType}),B=rt(4,4,{type:T.UnsignedByteType}),M=Array.from({length:mips},()=>rt(4,4)),N=Array.from({length:mips-1},()=>rt(4,4));
  const px={value:new T.Vector2()},pi={value:new T.Matrix4()},pr={value:new T.Matrix4()};
  const aoM=mat({d:{value:main.depthTexture},pi,pr,px},`uniform sampler2D d;uniform mat4 pi,pr;uniform vec2 px;
    vec3 P(vec2 u){vec4 p=pi*vec4(vec3(u,texture2D(d,u).r)*2.-1.,1.);return p.xyz/p.w;}
    void main(){vec3 p=P(v);if(-p.z>110.){gl_FragColor=vec4(1.,1.,1.,1.);return;}
      vec3 l=p-P(v-vec2(px.x,0.)),r=P(v+vec2(px.x,0.))-p,b=p-P(v-vec2(0.,px.y)),t=P(v+vec2(0.,px.y))-p;vec3 n=normalize(cross(abs(l.z)<abs(r.z)?l:r,abs(b.z)<abs(t.z)?b:t));
      float a=fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))*6.283,o=0.;float R=.95;float s=min(R*pr[1][1]*.5/-p.z,.16);
      for(int i=0;i<12;i++){float k=(float(i)+.5)/12.;float q=a+float(i)*2.39996;vec2 u=v+vec2(cos(q)*px.x/px.y,sin(q))*s*sqrt(k);vec3 w=P(u)-p;float D=length(w);o+=max(dot(w,n)/max(D,.001)-.09,0.)*smoothstep(R*1.6,R*.3,D);}
      o=1.-clamp(o/12.*2.3,0.,.8);gl_FragColor=vec4(mix(o,1.,smoothstep(60.,110.,-p.z)),clamp(-p.z/110.,0.,1.),0.,1.);}`);
  const blM=mat({t:{value:null},dir:{value:new T.Vector2()}},`uniform sampler2D t;uniform vec2 dir;void main(){vec2 c=texture2D(t,v).rg;float s=c.r,w=1.;for(int i=1;i<4;i++)for(int k=-1;k<2;k+=2){vec2 q=texture2D(t,v+dir*float(i*k)).rg;float g=exp(-float(i*i)*.16)*exp(-abs(q.g-c.g)*220.);s+=q.r*g;w+=g;}gl_FragColor=vec4(s/w,c.g,0.,1.);}`);
  const dnM=mat({t:{value:null},p:{value:new T.Vector2()},first:{value:0}},`uniform sampler2D t;uniform vec2 p;uniform float first;vec3 s(vec2 o){vec3 c=min(texture2D(t,v+o*p).rgb,vec3(24.));if(first>.5){float l=max(c.r,max(c.g,c.b));c*=smoothstep(1.05,2.6,l)/(1.+l*.06);}return c;}
    void main(){gl_FragColor=vec4(s(vec2(0.))*.25+(s(vec2(1.,1.))+s(vec2(-1.,1.))+s(vec2(1.,-1.))+s(vec2(-1.,-1.)))*.125+(s(vec2(2.,0.))+s(vec2(-2.,0.))+s(vec2(0.,2.))+s(vec2(0.,-2.)))*.0625,1.);}`);
  const upM=mat({t:{value:null},b:{value:null},p:{value:new T.Vector2()}},`uniform sampler2D t,b;uniform vec2 p;void main(){vec3 c=texture2D(t,v).rgb*4.;for(int i=0;i<4;i++){vec2 o=vec2(i<2?1.:-1.,mod(float(i),2.)<.5?1.:-1.);c+=texture2D(t,v+o*p).rgb*2.;c+=texture2D(t,v+(i<2?vec2(o.y,0.):vec2(0.,o.y))*p*1.4).rgb;}gl_FragColor=vec4(texture2D(b,v).rgb+c/16.*.85,1.);}`);
  const ouM=mat({t:{value:main.texture},bl:{value:null},ao:{value:A.texture},useAo:{value:ao?1:0},ex:{value:1},n:U.uNight,time:U.uTime,sp:{value:0}},`uniform sampler2D t,bl,ao;uniform float useAo,ex,n,time,sp;
    vec3 rrt(vec3 v){vec3 a=v*(v+.0245786)-.000090537,b=v*(.983729*v+.4329510)+.238081;return a/b;}
    vec3 aces(vec3 c){mat3 I=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777),O=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);return clamp(O*rrt(I*c),0.,1.);}
    void main(){vec2 q=v-.5;vec3 c=texture2D(t,v).rgb;if(sp>.01){vec3 s=c;for(int i=1;i<5;i++)s+=texture2D(t,v-q*float(i)*.012*sp*smoothstep(.12,.7,length(q))).rgb;c=s/5.;}
      if(useAo>.5)c*=mix(1.,texture2D(ao,v).r,.85);c+=texture2D(bl,v).rgb*mix(.05,.12,n);c=aces(c*ex/.6);
      float l=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(l),c,1.07);c=mix(c,c*c*(3.-2.*c),.2);c*=mix(vec3(1.),mix(vec3(.96,.985,1.05),vec3(1.025,1.,.965),smoothstep(.05,.75,l)),.7);
      c*=1.-smoothstep(.42,.95,length(q*vec2(1.,.85)))*.3;c=mix(c*12.92,1.055*pow(max(c,vec3(.0031308)),vec3(1./2.4))-.055,step(.0031308,c));
      c+=(fract(sin(dot(gl_FragCoord.xy+fract(time)*61.,vec2(12.9898,78.233)))*43758.5453)-.5)/200.;gl_FragColor=vec4(c,1.);}`);
  const pass=(m,to)=>{mesh.material=m;R.setRenderTarget(to);R.render(sc,oc)};const dim=new T.Vector2();let W=0,H=0;
  return{on:true,speed:0,render(scene,cam){R.getDrawingBufferSize(dim);if(dim.x!==W||dim.y!==H){W=dim.x;H=dim.y;main.setSize(W,H);const h=(x,k)=>Math.max(2,x>>k);A.setSize(h(W,1),h(H,1));B.setSize(h(W,1),h(H,1));M.forEach((m,i)=>m.setSize(h(W,i+1),h(H,i+1)));N.forEach((m,i)=>m.setSize(h(W,i+1),h(H,i+1)))}
      const ac=R.autoClear;R.setRenderTarget(main);R.render(scene,cam);const info={calls:R.info.render.calls,tris:R.info.render.triangles};this.info=info;
      const sh=R.shadowMap.autoUpdate;R.shadowMap.autoUpdate=false;
      if(ao){px.value.set(1/W,1/H);pi.value.copy(cam.projectionMatrixInverse);pr.value.copy(cam.projectionMatrix);pass(aoM,A);blM.uniforms.t.value=A.texture;blM.uniforms.dir.value.set(2/W,0);pass(blM,B);blM.uniforms.t.value=B.texture;blM.uniforms.dir.value.set(0,2/H);pass(blM,A)}
      let s=main;for(let i=0;i<mips;i++){dnM.uniforms.t.value=s.texture;dnM.uniforms.p.value.set(1/s.width,1/s.height);dnM.uniforms.first.value=i?0:1;pass(dnM,M[i]);s=M[i]}
      for(let i=mips-2;i>=0;i--){upM.uniforms.t.value=s.texture;upM.uniforms.b.value=M[i].texture;upM.uniforms.p.value.set(1/s.width,1/s.height);pass(upM,N[i]);s=N[i]}
      ouM.uniforms.bl.value=s.texture;ouM.uniforms.ex.value=R.toneMappingExposure;ouM.uniforms.sp.value=this.speed;pass(ouM,null);R.shadowMap.autoUpdate=sh;R.autoClear=ac}}}
