// people-lod.mjs <work dir> <out dir> [model ...]: three levels of detail for every person, packed small. Needs `npm i meshoptimizer` next to the work dir.
import fs from 'fs';import path from 'path';import zlib from 'zlib';import {createRequire} from 'module';
const [W,O,...L]=process.argv.slice(2),{MeshoptSimplifier:MS}=await import(createRequire(path.resolve(W,'..','x.js')).resolve('meshoptimizer').replace(/\.cjs$/,'.js').replace(/index\.js$/,'index.js'));await MS.ready;fs.mkdirSync(O,{recursive:true});
const rd=(f,T)=>{const b=fs.readFileSync(f);return new T(b.buffer.slice(b.byteOffset,b.byteOffset+b.length))};
const names=L.length?L:fs.readdirSync(W).filter(f=>f.endsWith('.json')).map(f=>f.slice(0,-5));
for(const n of names){const j=JSON.parse(fs.readFileSync(`${W}/${n}.json`)),F=rd(`${W}/${n}.f32`,Float32Array),I=rd(`${W}/${n}.u32`,Uint32Array),k=19,nv=j.v;
  const pos=new Float32Array(nv*3),at=new Float32Array(nv*5);for(let i=0;i<nv;i++){for(let q=0;q<3;q++){pos[i*3+q]=F[i*k+q];at[i*5+q]=F[i*k+3+q]}at[i*5+3]=F[i*k+6];at[i*5+4]=F[i*k+7]}
  const kind=i=>F[i*k+16],head=j.joints[j.bones.indexOf('head')][1];
  // triangles are thinned out per material, so faces and hair keep their share
  const G={};for(let t=0;t<I.length;t+=3){const K=kind(I[t]),y=pos[I[t]*3+1],g=K===0?(y>head-.06?'face':'skin'):K===1?'hair'+F[I[t]*k+17]:K===5||K===6?'eye':K===4?'shoe':'cloth';(G[g]??=[]).push(I[t],I[t+1],I[t+2])}
  const want=[{face:7200,skin:4200,hair:4200,eye:900,shoe:1500,cloth:9500},{face:1500,skin:700,hair:900,eye:170,shoe:260,cloth:2300},{face:260,skin:140,hair:230,eye:0,shoe:70,cloth:520}],lods=[],bufs=[];
  // one box for the whole person
  const lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9];for(let i=0;i<nv*3;i++){lo[i%3]=Math.min(lo[i%3],pos[i]);hi[i%3]=Math.max(hi[i%3],pos[i])}
  want.forEach((w,l)=>{const out=[];for(const g in G){const key=g.startsWith('hair')?'hair':g;let q=new Uint32Array(G[g]);const T=w[key]*3;if(T===0)continue;if(q.length>T){const r=MS.simplifyWithAttributes(q,pos,3,at,5,[.35,.35,.35,.6,.6],null,T,l===2?.5:.12,[]);q=r[0];if(q.length>T*1.5&&l){q=MS.simplifySloppy(q,pos,3,null,T,.5)[0]}}for(const v of q)out.push(v)}
    const map=new Map(),ix=new Uint16Array(out.length);out.forEach((v,i)=>{let m=map.get(v);if(m===undefined)map.set(v,m=map.size);ix[i]=m});const N=map.size;if(N>65535)throw n;const V=[...map.keys()],b=Buffer.alloc(N*24+ix.length*2+(ix.length%2)*2);let o=0;
    // one kind of number after the other: packs better
    for(let q=0;q<3;q++)for(const v of V){b.writeUInt16LE(Math.round((pos[v*3+q]-lo[q])/(hi[q]-lo[q])*65535),o);o+=2}
    for(let q=0;q<2;q++)for(const v of V){b.writeUInt16LE(Math.max(0,Math.min(65535,Math.round(F[v*k+6+q]*65535))),o);o+=2}
    for(let q=0;q<3;q++)for(const v of V){b.writeInt8(Math.max(-127,Math.min(127,Math.round(F[v*k+3+q]*127))),o++)}
    for(const v of V)b.writeUInt8(F[v*k+16]+F[v*k+17]*16,o++);
    for(let q=0;q<4;q++)for(const v of V)b.writeUInt8(F[v*k+8+q],o++);
    for(let q=0;q<4;q++)for(const v of V){let w=Math.round(F[v*k+12+q]*255);if(q===0){let r=0;for(let z=1;z<4;z++)r+=Math.round(F[v*k+12+z]*255);w=255-r}b.writeUInt8(Math.max(0,w),o++)}
    for(const v of V)b.writeUInt8(Math.round(F[v*k+18]*255),o++);
    if(o%2)o++;for(const v of ix){b.writeUInt16LE(v,o);o+=2}bufs.push(b.subarray(0,o));lods.push([N,ix.length,o])});
  const h=Buffer.from(JSON.stringify({name:n,female:j.female,age:j.age,h:j.h,lo,hi,joints:j.joints,mean:j.mean,hair:j.hair,lods}));const H=Buffer.alloc(4);H.writeUInt32LE(h.length);const z=zlib.gzipSync(Buffer.concat([H,h,...bufs]),{level:9});fs.writeFileSync(`${O}/${n}.bin.gz`,z);console.log(n,lods.map(l=>l[0]+'v/'+l[1]/3+'t').join(' '),(z.length/1024|0)+' KB')}
