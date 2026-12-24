// Billboards beside the road with sponsors' pictures. The list is data/ads.json: every advert has a picture (2:1) and the places it hangs at.
// A place is [x, z, direction of the street, which advert]. Both sides of a board show a picture, so it can be read from both lanes.
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {terrain,addPost} from './core.js';
import {U} from './env.js';
const WD=6.4,HT=3.2,UP=4.1;
export async function makeBillboards(scene,lite){
  let D;try{D=await(await fetch('data/ads.json')).json()}catch(e){console.warn('ads',e);return{update(){},list:[]}}
  const box=(w,h,d,x,y,z)=>new T.BoxGeometry(w,h,d).translate(x,y,z),pole=new T.CylinderGeometry(.2,.26,UP+.5,14).translate(0,(UP-.7)/2,0);
  const lampG=x=>[-1,1].flatMap(s=>[box(.05,.05,.8,x,UP-.22,s*.52),box(.42,.1,.16,x,UP-.22,s*.92)]);
  const frame=mergeGeometries([pole,box(1.1,.35,1.1,0,.1,0),box(WD+.24,HT+.24,.34,0,UP+HT/2,0),box(WD+.1,.06,.7,0,UP-.16,0),...[-2,0,2].flatMap(lampG)].map(g=>g.index?g.toNonIndexed():g));
  const list=D.places.map(([x,z,a,k])=>({x,z,k,y:terrain(x,z),m:new T.Matrix4()})),q=new T.Quaternion(),up=new T.Vector3(0,1,0),one=new T.Vector3(1,1,1),v=new T.Vector3();
  const steel=new T.InstancedMesh(frame,new T.MeshStandardMaterial({color:'#4a5056',roughness:.55,metalness:.5}),list.length);
  list.forEach((l,i)=>{l.m.compose(v.set(l.x,l.y,l.z),q.setFromAxisAngle(up,D.places[i][2]),one);steel.setMatrixAt(i,l.m);addPost(l.x,l.z,.34)});
  steel.castShadow=!lite;steel.receiveShadow=true;steel.computeBoundingSphere();scene.add(steel);
  const face=new T.PlaneGeometry(WD,HT).translate(0,UP+HT/2,.18),both=mergeGeometries([face,face.clone().rotateY(Math.PI)]),mats=[];
  D.adverts.forEach((ad,k)=>{const own=list.filter(l=>l.k===k);if(!own.length)return;const tex=new T.TextureLoader().load(ad.picture);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=lite?4:12;
    const mat=new T.MeshStandardMaterial({map:tex,roughness:.6,emissive:'#fff',emissiveMap:tex,emissiveIntensity:0}),m=new T.InstancedMesh(both,mat,own.length);own.forEach((l,i)=>m.setMatrixAt(i,l.m));m.computeBoundingSphere();scene.add(m);mats.push(mat)});
  return{list,update(){for(const m of mats)m.emissiveIntensity=.04+U.uNight.value*.62}};
}
