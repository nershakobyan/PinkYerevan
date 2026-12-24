// Keeps the data on disk: a full copy (db.json) and a journal of the changes since then.
import fs from 'node:fs';import path from 'node:path';import zlib from 'node:zlib';
import {put} from './tree.js';
// these say who is here right now. They start empty after a restart
export const LIVE=new Set(['pos','on','gpos','race','ask']);
export class Store{
  constructor(dir){this.dir=dir;this.file=path.join(dir,'db.json');this.log=path.join(dir,'journal.txt');this.dirty=false;this.lines=0;fs.mkdirSync(path.join(dir,'backups'),{recursive:true,mode:0o700})}
  load(){let root;if(fs.existsSync(this.file))root=JSON.parse(fs.readFileSync(this.file,'utf8'));
    if(fs.existsSync(this.log)){const l=fs.readFileSync(this.log,'utf8').split('\n');l.forEach((s,i)=>{if(!s)return;let r;try{r=JSON.parse(s)}catch(e){if(i>=l.length-2){console.warn('last journal line was cut off, skipped');return}throw Error(`journal line ${i+1} cannot be read`)}root=put(root,r[0],r[1]===null?undefined:r[1])})}
    if(root===null)root=undefined;this.fd=fs.openSync(this.log,'a',0o600);this.save(root);return root}
  // all lines of one change go to the disk in a single write
  add(changes){let s='';for(const[p,v]of changes)if(!LIVE.has(p[0]))s+=JSON.stringify([p,v===undefined?null:v])+'\n';if(s){fs.writeSync(this.fd,s);this.dirty=true;this.lines++}}
  sync(){if(!this.dirty)return;this.dirty=false;fs.fsync(this.fd,e=>e&&console.error('disk',e.message))}
  save(root){const o=typeof root==='object'?{...root}:{};for(const k of LIVE)delete o[k];const t=this.file+'.tmp',fd=fs.openSync(t,'w',0o600);fs.writeSync(fd,JSON.stringify(o));fs.fsyncSync(fd);fs.closeSync(fd);fs.renameSync(t,this.file);fs.ftruncateSync(this.fd,0);this.lines=0;this.backup()}
  backup(force){const d=path.join(this.dir,'backups'),n=new Date().toISOString().slice(0,force?19:10).replace(/:/g,'-')+'.json.gz',f=path.join(d,n);if(fs.existsSync(f))return;fs.writeFileSync(f,zlib.gzipSync(fs.readFileSync(this.file)),{mode:0o600});const all=fs.readdirSync(d).filter(x=>x.endsWith('.json.gz')).sort();for(const x of all.slice(0,-14))fs.unlinkSync(path.join(d,x))}
}
