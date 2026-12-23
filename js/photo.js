// Photographed stone, paving and asphalt (Poly Haven, CC0). Without the pictures the game still runs on its drawn textures.
import * as T from 'three';
export const PH={on:0};
const img=u=>new Promise(r=>{const i=new Image();i.onload=()=>r(i);i.onerror=()=>r(null);i.src=u;setTimeout(()=>r(null),15000)});
const px=(i,w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d',{willReadFrequently:true});x.imageSmoothingQuality='high';x.drawImage(i,0,0,w,h);return x.getImageData(0,0,w,h)};
// pictures stacked top to bottom become the layers of one texture array
const arr=(i,n,an,srgb)=>{const L=Math.round(i.naturalHeight/i.naturalWidth),d=px(i,n,n*L).data,o=new Uint8Array(d.length),R=n*4;for(let l=0;l<L;l++)for(let y=0;y<n;y++)o.set(d.subarray((l*n+n-1-y)*R,(l*n+n-y)*R),(l*n+y)*R);const t=new T.DataArrayTexture(o,n,n,L);t.format=T.RGBAFormat;t.wrapS=t.wrapT=T.RepeatWrapping;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.generateMipmaps=true;t.anisotropy=an;if(srgb)t.colorSpace=T.SRGBColorSpace;t.needsUpdate=true;return t};
export async function loadPhotos(lite,an){const[w,n,p,a,l,b]=await Promise.all(['wall','walln','pave','asph','leaf','bark'].map(k=>img(`img/${k}.webp`)));
  if(w&&n){PH.wall=arr(w,lite?512:1024,an,true);PH.norm=arr(n,lite?256:512,an,false);PH.on=1}else{const t=()=>{const q=new T.DataArrayTexture(new Uint8Array(24).fill(150),1,1,6);q.needsUpdate=true;return q};PH.wall=t();PH.norm=t()}
  PH.pave=p;PH.asph=a;PH.leaf=l;PH.bark=b}
// a ground picture in the average colour the drawn one had
export const ground=(i,col,n,draw)=>{if(!i)return draw();const c=document.createElement('canvas');c.width=c.height=n;const d=px(i,n,n),q=new T.Color(col),m=[q.r,q.g,q.b].map(v=>Math.pow(v,1/2.2)*255/150),a=d.data;for(let k=0;k<a.length;k+=4)for(let j=0;j<3;j++)a[k+j]*=m[j];c.getContext('2d').putImageData(d,0,0);return c};
// cut stone for solid things with plain vertex colours: joints, pits, weathering and a real surface, set by position in the world
export const cutStone=(m,{layer=5,size=2.1,lift=1}={})=>{const o=m.onBeforeCompile;m.onBeforeCompile=(sh,r)=>{o&&o.call(m,sh,r);if(!PH.on)return;sh.uniforms.csC={value:PH.wall};sh.uniforms.csN={value:PH.norm};
  sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 csP,csW;').replace('#include <fog_vertex>',`#include <fog_vertex>
{vec4 q=vec4(transformed,1.);vec3 n=objectNormal;
#ifdef USE_INSTANCING
q=instanceMatrix*q;n=mat3(instanceMatrix)*n;
#endif
csP=(modelMatrix*q).xyz;csW=normalize(mat3(modelMatrix)*n);}`);
  sh.fragmentShader=sh.fragmentShader.replace('#include <common>',`#include <common>
precision highp sampler2DArray;uniform sampler2DArray csC,csN;varying vec3 csP,csW;vec2 csU;vec3 csT,csB;`).replace('#include <color_fragment>',`#include <color_fragment>
{vec3 a=abs(csW);if(a.y>.75){csU=csP.xz;csT=vec3(1.,0.,0.);csB=vec3(0.,0.,1.);}else if(a.x>a.z){csU=csP.zy;csT=vec3(0.,0.,1.);csB=vec3(0.,1.,0.);}else{csU=csP.xy;csT=vec3(1.,0.,0.);csB=vec3(0.,1.,0.);}csU/=${size.toFixed(2)};
vec3 p=texture(csC,vec3(csU,${layer}.)).rgb*3.28;float b=dot(texture(csC,vec3(csU*.13+.4,0.)).rgb,vec3(1.09)),st=dot(texture(csC,vec3(csU*vec2(.9,.07)+.2,4.)).rgb,vec3(1.09));p=mix(vec3(dot(p,vec3(.3333))),p,.7);p=mix(vec3(1.),p,mix(.8,.34,smoothstep(12.,60.,vViewPosition.z)));diffuseColor.rgb*=p*(.8+.2*b)*mix(1.,st,a.y>.75?0.:.35)*${lift.toFixed(2)};}`).replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
{vec2 n=texture(csN,vec3(csU,${layer}.)).rg*2.-1.;float k=1.-smoothstep(50.,200.,vViewPosition.z);normal=normalize(normal+((viewMatrix*vec4(csT*n.x+csB*n.y,0.)).xyz)*k*1.2);}`)};return m};
