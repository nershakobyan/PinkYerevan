// Keeps the data in PostgreSQL. The game works from memory. Every change goes to a journal file at once and to the
// database a moment later, so neither a crash nor a pause of the database loses anything.
import fs from 'node:fs';import path from 'node:path';import zlib from 'node:zlib';import pg from 'pg';
import {get,put} from './tree.js';
// these say who is here right now. They are never stored
export const LIVE=new Set(['pos','cars','on','gpos','race','ask']);
// how many steps of a path make one row; 2 = kind and id, as in save/<player>
const DEEP={chat:5,gtalk:3,gev:3,mail:3,hits:3,friends:3,req:3,best:3,ginv:3,block:3,lmail:3};
const deep=k=>DEEP[k]||2,wait=t=>new Promise(r=>setTimeout(r,t));
// the rows that make up one part of the tree
function*rows(node,p){if(node===undefined)return;if(p.length>=2&&(p.length>=deep(p[0])||typeof node!=='object')){yield[p[0],p.slice(1).join('/'),node];return}if(typeof node!=='object')return;for(const k in node)yield*rows(node[k],p.concat(k))}
export class Store{
  constructor(dir){this.dir=dir;this.dirty=new Map();this.busy=null;this.down=false;fs.mkdirSync(path.join(dir,'backups'),{recursive:true,mode:0o700});
    this.pool=new pg.Pool({max:2,connectionTimeoutMillis:5000,statement_timeout:60000});this.pool.on('error',e=>console.error('database',e.message))}
  logs(){return fs.readdirSync(this.dir).filter(f=>/^journal-\d+\.txt$/.test(f)).sort((a,b)=>+a.match(/\d+/)-+b.match(/\d+/)).map(f=>path.join(this.dir,f))}
  open(){const n=Math.max(0,...this.logs().map(f=>+path.basename(f).match(/\d+/)))+1;this.fd=fs.openSync(path.join(this.dir,`journal-${n}.txt`),'a',0o600)}
  replay(root,file){const l=fs.readFileSync(file,'utf8').split('\n');l.forEach((s,i)=>{if(!s)return;let r;try{r=JSON.parse(s)}catch{if(i===l.length-1){console.warn('last journal line was cut off, skipped');return}throw Error(`${file} line ${i+1} cannot be read`)}root=put(root,r[0],r[1]===null?undefined:r[1]);this.mark(r[0])});return root}
  // never start with an empty city because the database is not there: wait for it, then give up loudly
  async load(){for(let i=0;;i++){try{await this.pool.query(fs.readFileSync(path.join(import.meta.dirname,'schema.sql'),'utf8'));break}catch(e){if(i>=30)throw e;if(!i)console.warn('waiting for the database:',e.message);await wait(2000)}}
    let root;for(const r of(await this.pool.query('select kind,id,value from data')).rows)root=put(root,[r.kind,...r.id.split('/')],r.value);
    // the first version of the server kept one big file
    const old=path.join(this.dir,'db.json'),oldlog=path.join(this.dir,'journal.txt');
    if(fs.existsSync(old)){if(root===undefined){const o=JSON.parse(fs.readFileSync(old,'utf8'));root=Object.keys(o).length?o:undefined;if(fs.existsSync(oldlog))root=this.replay(root,oldlog);await this.replace(root);console.log('moved the old data file into the database')}
      fs.renameSync(old,old+'.moved');if(fs.existsSync(oldlog))fs.renameSync(oldlog,oldlog+'.moved')}
    for(const f of this.logs())root=this.replay(root,f);this.root=root;this.open();await this.flush();return root}
  mark(p){this.dirty.set(p.join('/'),p)}
  // all lines of one change go to the disk in a single write. root = the tree after the change
  add(changes,root){this.root=root;let s='';for(const[p,v]of changes)if(!LIVE.has(p[0])){s+=JSON.stringify([p,v===undefined?null:v])+'\n';this.mark(p)}if(s){fs.writeSync(this.fd,s)}}
  tick(){return this.flush()}
  flush(){return this.busy??=this.#flush().finally(()=>this.busy=null)}
  async #flush(){if(!this.dirty.size)return true;const todo=this.dirty,root=this.root,done=this.logs();this.dirty=new Map();fs.fsyncSync(this.fd);fs.closeSync(this.fd);this.open();
    // each row once, with its newest value
    const gone=[],set=new Map();for(const p of todo.values()){const n=deep(p[0]),q=p.slice(0,n);if(!q.length)continue;gone.push(q);for(const r of rows(get(root,q),q))set.set(r[0]+'/'+r[1],r)}
    try{await this.write(gone,[...set.values()]);if(this.down){this.down=false;console.log('database is back')}for(const f of done)fs.unlinkSync(f);return true}
    catch(e){if(!this.down)console.error('database',e.message,'- keeping changes in the journal');this.down=true;for(const[k,p]of todo)this.dirty.set(k,p);return false}}
  async write(gone,list){const c=await this.pool.connect();let bad;try{await c.query('begin');
      const one=gone.filter(q=>q.length>=deep(q[0])),many=gone.filter(q=>q.length<deep(q[0]));
      if(one.length)await c.query('delete from data d using unnest($1::text[],$2::text[]) as x(k,i) where d.kind=x.k and d.id=x.i',[one.map(q=>q[0]),one.map(q=>q.slice(1).join('/'))]);
      for(const q of many){const i=q.slice(1).join('/');if(i)await c.query('delete from data where kind=$1 and (id=$2 or left(id,length($2)+1)=$2||\'/\')',[q[0],i]);else await c.query('delete from data where kind=$1',[q[0]])}
      for(let i=0;i<list.length;i+=500){const l=list.slice(i,i+500);await c.query('insert into data(kind,id,value) select * from unnest($1::text[],$2::text[],$3::jsonb[]) on conflict(kind,id) do update set value=excluded.value,changed=now()',[l.map(r=>r[0]),l.map(r=>r[1]),l.map(r=>JSON.stringify(r[2]))])}
      await c.query('commit')}catch(e){bad=e;await c.query('rollback').catch(()=>{});throw e}finally{c.release(bad)}}
  // the whole city at once
  async replace(root){const kinds=(await this.pool.query('select distinct kind from data')).rows.map(r=>[r.kind]);const o=typeof root==='object'?Object.keys(root).filter(k=>!LIVE.has(k)):[];await this.write(kinds,o.flatMap(k=>[...rows(root[k],[k])]))}
  async swap(root){while(this.busy)await this.busy;const run=(async()=>{const done=this.logs();await this.replace(root);this.root=root;this.dirty=new Map();fs.closeSync(this.fd);for(const f of done)fs.unlinkSync(f);this.open()})();this.busy=run;try{await run}finally{this.busy=null}}
  // one file a day, the last 14 stay. It has the same form as an export from Firebase, so the import page reads it
  backup(force){const d=path.join(this.dir,'backups'),n=new Date().toISOString().slice(0,force?19:10).replace(/:/g,'-')+'.json.gz',f=path.join(d,n);if(fs.existsSync(f))return;const o={...this.root};for(const k of LIVE)delete o[k];fs.writeFileSync(f+'.part',zlib.gzipSync(JSON.stringify(o)),{mode:0o600});fs.renameSync(f+'.part',f);const all=fs.readdirSync(d).filter(x=>x.endsWith('.json.gz')).sort();for(const x of all.slice(0,-14))fs.unlinkSync(path.join(d,x))}
  async close(){await this.tick();await this.flush();await this.pool.end()}
}
