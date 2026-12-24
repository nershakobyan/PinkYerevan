// The street mirrored in the cars: one side of a small cube picture is redrawn each frame from where the player is.
import * as T from 'three';
export const SH={cube:{value:null},on:{value:0}};
const L=3;
export function makeShine(R,scene,lite,objs){
  const rt=new T.WebGLCubeRenderTarget(lite?96:256,{type:T.HalfFloatType,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter}),cc=new T.CubeCamera(.4,lite?170:380,rt);SH.cube.value=rt.texture;
  cc.coordinateSystem=R.coordinateSystem;cc.updateCoordinateSystem();for(const c of cc.children)c.layers.set(L);
  // only the big things are mirrored: sky, ground, streets, buildings and the lights
  for(const o of objs)o.traverse(q=>{const g=q.geometry;if(g&&!q.isInstancedMesh&&!q.frustumCulled&&(g.index?g.index.count:g.attributes.position.count)>150000)return;q.layers.enable(L)});
  // the real ground is far too fine for a mirror: a plain disc does the same job
  const fl=new T.Mesh(new T.CircleGeometry(500,24),new T.MeshStandardMaterial({color:'#4b4744',roughness:.95}));fl.rotation.x=-Math.PI/2;fl.frustumCulled=false;fl.layers.set(L);scene.add(fl);scene.traverse(o=>{if(o.isLight)o.layers.enable(L)});
  const order=[0,4,1,5,2,0,4,1,5,3];let i=0,n=0,first=true;
  return{objs,every:lite?4:1,update(p){if(++n%this.every&&!first)return;cc.position.set(p.x,p.y+1.1,p.z);fl.position.set(p.x,p.y-.15,p.z);fl.updateMatrixWorld();cc.updateMatrixWorld(true);const s=R.shadowMap.autoUpdate,t=R.getRenderTarget();R.shadowMap.autoUpdate=false;const l=first?[0,1,2,3,4,5]:[order[i=(i+1)%order.length]];for(const f of l){R.setRenderTarget(rt,f);R.render(scene,cc.children[f])}R.setRenderTarget(t);R.shadowMap.autoUpdate=s;first=false;SH.on.value=1}}}
// put into a material's shader: swaps the plain sky reflection for the street, sharp or soft with the surface.
// Paint takes five nearby samples: a flat bonnet magnifies the picture so much that single points of it would show as squares
export const shineU=sh=>{sh.uniforms.shC=SH.cube;sh.uniforms.shOn=SH.on;sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform samplerCube shC;uniform float shOn;float shL(vec3 r){vec3 a=dFdx(r),b=dFdy(r);return clamp(.5*log2(max(max(dot(a,a),dot(b,b)),1e-9))+7.2,.6,5.);}').replace('#include <lights_fragment_maps>',`#include <lights_fragment_maps>
  if(shOn>.5){float fd=smoothstep(110.,60.,vViewPosition.z);vec3 rv=inverseTransformDirection(reflect(-geometryViewDir,geometryNormal),viewMatrix);
#ifdef USE_CLEARCOAT
    vec3 r2=inverseTransformDirection(reflect(-geometryViewDir,geometryClearcoatNormal),viewMatrix);{float sl=shL(r2)+.35,sw=.0075*exp2(sl);vec3 t1=normalize(cross(r2,vec3(.31,.87,.38))),t2=cross(r2,t1);vec3 sc=(textureLod(shC,r2,sl).rgb*2.+textureLod(shC,r2+t1*sw,sl).rgb+textureLod(shC,r2-t1*sw,sl).rgb+textureLod(shC,r2+t2*sw,sl).rgb+textureLod(shC,r2-t2*sw,sl).rgb)/6.;clearcoatRadiance=mix(clearcoatRadiance,sc*1.12,fd);}
#else
    radiance=mix(radiance,textureLod(shC,rv,material.roughness*7.).rgb*1.25,fd*step(material.roughness,.3));
#endif
  }`)};
