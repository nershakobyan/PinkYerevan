// Car bodies modelled in Blender (tools/cars): read from data/cars/<name>.bin.gz into the same parts the drawn cars are made of.
import * as T from 'three';
export const MODELS={};
const gunzip=async u=>{const r=await fetch(u);if(!r.ok)throw r.status;return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()};
export const loadModels=names=>Promise.all(names.map(async name=>{try{
  const b=await gunzip(`data/cars/${name}.bin.gz`),hl=new DataView(b).getUint32(0,true),H=JSON.parse(new TextDecoder().decode(new Uint8Array(b,4,hl))),at=4+hl,M={...H,lods:null},col=new T.Color();
  for(const l in H.lods){const o=M[l]={};for(const k in H.lods[l]){const e=H.lods[l][k],n=e.n*3,g=new T.BufferGeometry(),p=new Float32Array(n),nn=new Float32Array(n),P=new Uint16Array(b,at+e.p,n),N=new Int8Array(b,at+e.nm,n);
    for(let i=0;i<n;i++){p[i]=H.min[i%3]+P[i]/65535*H.size[i%3];nn[i]=N[i]/127}
    g.setAttribute('position',new T.BufferAttribute(p,3));g.setAttribute('normal',new T.BufferAttribute(nn,3));
    if(e.c!=null){const C=new Uint8Array(b,at+e.c,n),c=new Float32Array(n);for(let i=0;i<n;i+=3){col.setRGB(C[i]/255,C[i+1]/255,C[i+2]/255,T.SRGBColorSpace);c[i]=col.r;c[i+1]=col.g;c[i+2]=col.b}g.setAttribute('color',new T.BufferAttribute(c,3))}
    if(e.u!=null)g.setAttribute('uv',new T.BufferAttribute(new Float32Array(b,at+e.u,e.n*2).slice(),2));
    g.setIndex(new T.BufferAttribute(e.w===4?new Uint32Array(b,at+e.ix,e.k).slice():new Uint32Array(new Uint16Array(b,at+e.ix,e.k)),1));o[k]=g}}
  // a car painted with pictures: its colours, and what each spot is (red paint, green roughness, blue metal)
  if(H.skin)M.tex=(await Promise.all(['skin','mask'].map(k=>new T.TextureLoader().loadAsync(`data/cars/${name}-${k}.webp`)))).map((t,i)=>{if(!i)t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=8;return t});
  MODELS[name]=M}catch(e){console.warn('car model',name,e)}}));
