// The city centre in squares of 384 m. The few around the player are raised before play starts, the others ahead of the player, nearest first;
// squares left behind are taken down. Its map, walls and houses as data stay known everywhere, so routes, police and jobs never wait for a square.
import {W,edgeAt} from './core.js';
import {centreGround} from './ground.js';
import {newLayer,dropLayer} from './trim.js';
export const SQM=384;
export const cellOf=(x,z)=>{const C=W.C;return Math.max(0,Math.min(Math.ceil((C.x1-C.x0)/SQM)-1,Math.floor((x-C.x0)/SQM)))+'c'+Math.max(0,Math.min(Math.ceil((C.z1-C.z0)/SQM)-1,Math.floor((z-C.z0)/SQM)))};
export function makeCentre(scene,q,A,changed){
  const C=W.C,cells=new Map(),nx=Math.ceil((C.x1-C.x0)/SQM),nz=Math.ceil((C.z1-C.z0)/SQM),live=new Map();
  for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){const x=C.x0+i*SQM,z=C.z0+j*SQM;cells.set(i+'c'+j,{k:i+'c'+j,x,z,w:Math.min(SQM,C.x1-x),h:Math.min(SQM,C.z1-z),B:[],E:[],N:[],P:[],near:[],land:[],paths:[],round:[]})}
  // a thing that crosses a border is known to every square it touches
  const box=ps=>{let a=1e9,b=-1e9,c=1e9,d=-1e9;for(const p of ps){a=Math.min(a,p[0]);b=Math.max(b,p[0]);c=Math.min(c,p[1]);d=Math.max(d,p[1])}return[a,b,c,d]},touch=(ps,m,f)=>{const[a,b,c,d]=box(ps);for(let i=Math.max(0,Math.floor((a-m-C.x0)/SQM));i<=Math.min(nx-1,Math.floor((b+m-C.x0)/SQM));i++)for(let j=Math.max(0,Math.floor((c-m-C.z0)/SQM));j<=Math.min(nz-1,Math.floor((d+m-C.z0)/SQM));j++)f(cells.get(i+'c'+j))};
  const own=(x,z)=>cells.get(cellOf(x,z));
  for(const b of W.buildings){own(b.x,b.z).B.push(b);touch(b.rings[0],10,c=>c.round.push(b))}
  for(const e of W.edges){if(e.tk==='c'){const m=edgeAt(e,e.len/2);own(m.x,m.z).E.push(e)}touch(e.p,30,c=>c.near.push(e))}
  for(const n of W.nodes)if(n.tk==='c')own(n.x,n.z).N.push(n);
  for(const p of W.paths){if(p.t===1){const a=p.p[0],b=p.p.at(-1);own((a[0]+b[0])/2,(a[1]+b[1])/2).P.push(p)}touch(p.p,12,c=>c.paths.push(p))}
  for(const l of W.land)touch(l.rings[0],4,c=>c.land.push(l));
  const away=(t,x,z)=>Math.hypot(Math.max(t.x-x,0,x-t.x-t.w),Math.max(t.z-z,0,z-t.z-t.h));
  function*raise(o,c){
    const g=o.ground=centreGround(c,{land:c.land,paths:c.paths,edges:c.near.filter(e=>e.tk==='c'),buildings:c.round},q);g.visible=false;scene.add(g);yield;
    if(c.E.length||c.N.length){const nn=new Set();for(const e of c.near){nn.add(W.nodes[e.a]);nn.add(W.nodes[e.b])}o.roads=A.roads.add(c.E,c.N,c.P,c.near,[...nn],A.roads.kb,c.paths);for(const _ of o.roads.make){for(const m of o.roads.all)m.visible=false;yield}}
    o.trim=newLayer();for(const _ of A.bl.raise(c.B,o.houses,o.trim,null,null,true))yield;for(const m of o.houses){m.layers.enable(3);m.layers.enable(4)}
    g.visible=true;if(o.roads)for(const m of o.roads.all)m.visible=true;o.done=true;A.bl.trim.again()}
  const down=o=>{live.delete(o.k);A.bl.drop(o.houses);if(o.trim)dropLayer(o.trim);scene.remove(o.ground);o.ground.geometry.dispose();o.ground.material.userData.free();if(o.roads)A.roads.drop(o.roads)};
  const start=c=>{const o={k:c.k,c,houses:[]};live.set(c.k,o);o.gen=raise(o,c);return o};let job=null,look=0,lx=1e9,lz=1e9;const worst={ms:0};
  const finish=o=>{while(!o.gen.next().done);o.gen=null;if(job===o)job=null};
  function pick(x,z,vx,vz){const IN=q.core||450,OUT=IN+190;let b=null,bd=1e9,gone=false;for(const c of cells.values()){const d=away(c,x,z),o=live.get(c.k);if(o){if(d>OUT&&o!==job){down(o);gone=true}}else{const e=Math.min(d,away(c,x+vx*6,z+vz*6)+60);if(e<IN&&e<bd){bd=e;b=c}}}if(gone)changed();return b}
  return{cells,live,worst,done:k=>!!live.get(k)?.done,get busy(){return!!job},
    // everything within r metres, now: for the start and for jumps across the city
    *open(x,z,r){const l=[...cells.values()].filter(c=>away(c,x,z)<r&&!live.get(c.k)?.done).sort((a,b)=>away(a,x,z)-away(b,x,z));for(let i=0;i<l.length;i++){finish(live.get(l[i].k)||start(l[i]));yield(i+1)/l.length}lx=x;lz=z;if(l.length)changed(true)},
    update(p,ms){const now=performance.now(),x=p.x,z=p.z;if(Math.hypot(x-lx,z-lz)>150){for(const _ of this.open(x,z,150));look=0}lx=x;lz=z;
      if(!job&&now>=look){look=now+200;const c=pick(x,z,p.vx||0,p.vz||0);if(c)job=start(c)}
      if(!job)return;const d=away(job.c,x,z),lim=d<120?ms*4:d<260?ms*2:ms;let a=performance.now();const t0=a;for(;;){const r=job.gen.next(),b=performance.now();if(b-a>worst.ms)worst.ms=Math.round(b-a);a=b;if(r.done){job.gen=null;job=null;look=0;changed();break}if(a-t0>lim)break}}}}
