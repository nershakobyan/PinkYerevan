// Yerevan: The Return as a Windows program. The whole game is inside; at start only files that changed are downloaded.
// The game page has no access to the computer: it can only ask for a Google sign-in, which opens in the normal browser.
const {app,BrowserWindow,protocol,net,ipcMain,shell,session,Menu}=require('electron');
const fs=require('fs'),fsp=fs.promises,path=require('path'),http=require('http'),crypto=require('crypto');
const SHELL=1,SITE=!app.isPackaged&&process.env.YER_SITE||'https://nershakobyan.github.io/PinkYerevan/',ORIGIN='yerevan://game',HERE=path.join(__dirname,'game');
const TYPES={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.json':'application/json','.css':'text/css','.jpg':'image/jpeg','.png':'image/png','.webp':'image/webp','.mp3':'audio/mpeg','.bin':'application/octet-stream','.woff2':'font/woff2','.svg':'image/svg+xml'};
const CSP="default-src 'self'; script-src 'self' 'unsafe-inline' https://*.firebasedatabase.app; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' data: blob:; font-src 'self'; worker-src 'self' blob:; connect-src 'self' data: blob: https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://*.firebasedatabase.app wss://*.firebasedatabase.app https://91-190-155-190.sslip.io wss://91-190-155-190.sslip.io https://api.open-meteo.com; frame-src https://*.firebasedatabase.app; object-src 'none'; base-uri 'none'; form-action 'none'";
// notebooks have two graphics chips: ask for the strong one
app.commandLine.appendSwitch('force_high_performance_gpu');
protocol.registerSchemesAsPrivileged([{scheme:'yerevan',privileges:{standard:true,secure:true,supportFetchAPI:true,stream:true,codeCache:true}}]);
const sha=b=>crypto.createHash('sha256').update(b).digest('hex'),read=f=>{try{return JSON.parse(fs.readFileSync(f,'utf8'))}catch{return null}};
const okList=m=>m&&Number.isInteger(m.n)&&m.files&&Object.entries(m.files).every(([p,v])=>/^[\w-]+(\/[\w-]+)*(\.[\w-]+)+$/.test(p)&&Array.isArray(v)&&/^[0-9a-f]{64}$/.test(v[0])&&v[1]>=0&&v[1]<6e7);
let win,STORE,LIST,inside=new Map();
const where=h=>inside.has(h)?path.join(HERE,inside.get(h)):path.join(STORE,h);
function choose(){const own=read(path.join(HERE,'files.json'));for(const[p,v]of Object.entries(own.files))inside.set(v[0],p);const got=read(path.join(STORE,'files.json'));LIST=okList(got)&&got.n>own.n&&Object.values(got.files).every(v=>fs.existsSync(where(v[0])))?got:own}
const get=async(u,ms)=>{const r=await net.fetch(u,{cache:'no-store',signal:AbortSignal.timeout(ms)});if(!r.ok)throw Error('HTTP '+r.status);return Buffer.from(await r.arrayBuffer())};
async function refresh(say){const m=JSON.parse(await get(SITE+'files.json?t='+Date.now(),8000));if(!okList(m)||m.n<=LIST.n)return;if(m.shell>SHELL)return say({old:true});
  const need=new Map();for(const[p,v]of Object.entries(m.files))if(!fs.existsSync(where(v[0])))need.set(v[0],[p,v[1]]);const all=[...need],total=all.reduce((a,[,v])=>a+v[1],0);let done=0;
  const one=async()=>{for(let e;e=all.pop();){const[h,[p,size]]=e;const b=await get(SITE+p+'?h='+h.slice(0,12),60000);if(b.length!==size||sha(b)!==h)throw Error('wrong file '+p);const f=path.join(STORE,h);await fsp.writeFile(f+'.part',b);await fsp.rename(f+'.part',f);done+=size;say({done,total})}};
  await Promise.all(Array.from({length:6},one));const f=path.join(STORE,'files.json');await fsp.writeFile(f+'.part',JSON.stringify(m));await fsp.rename(f+'.part',f);LIST=m;
  const keep=new Set(Object.values(m.files).map(v=>v[0]));for(const x of await fsp.readdir(STORE))if(/^[0-9a-f]{64}(\.part)?$/.test(x)&&!keep.has(x))fsp.unlink(path.join(STORE,x)).catch(()=>{})}
async function serve(q){const p=decodeURIComponent(new URL(q.url).pathname).slice(1)||'index.html',v=LIST.files[p],lib=/^vendor\/[\w.-]+$/.test(p);if(q.method!=='GET'||!v&&!lib)return new Response('',{status:404});
  let b;try{b=await fsp.readFile(v?where(v[0]):path.join(HERE,p))}catch{return new Response('',{status:404})}const H={'content-type':TYPES[path.extname(p)]||'application/octet-stream','cache-control':'no-cache'};
  if(p==='index.html'){b=b.toString().replace(/https:\/\/cdn\.jsdelivr\.net\/npm\/three@[\d.]+\/build\/three\.module\.js/,'/vendor/three.module.js').replace(/<link rel="preconnect"[^>]*>/,'').replace(/https:\/\/fonts\.googleapis\.com\/css2[^"]*/,'/vendor/fonts.css');H['content-security-policy']=CSP}
  return new Response(b,{headers:H})}
// Google sign-in: a page of the game opens in the normal browser and hands the answer to this program on this computer only
let asking=null;
function signIn(lang){if(asking)asking();return new Promise((yes,no)=>{const state=crypto.randomBytes(24).toString('hex');let port;const srv=http.createServer((q,r)=>{const end=(c,t)=>{r.writeHead(c,{'content-type':'text/html; charset=utf-8','cache-control':'no-store',connection:'close'});r.end(t)};if(q.method!=='POST'||q.url!=='/done'||q.headers.host!=='127.0.0.1:'+port)return end(404,'');let s='';q.on('data',d=>{s+=d;if(s.length>2e4)q.destroy()});q.on('end',()=>{const a=new URLSearchParams(s),k=Buffer.from(a.get('state')||'');if(k.length!==state.length||!crypto.timingSafeEqual(k,Buffer.from(state)))return end(403,'');
      end(200,'<!DOCTYPE html><meta charset="utf-8"><title>Yerevan: The Return</title><body style="background:#04090e;color:#f4fbff;font:20px system-ui;display:grid;place-items:center;height:90vh;text-align:center"><p>OK<br><br>You can close this page and go back to the game.<br>Կարող ես փակել այս էջը և վերադառնալ խաղ։<br>Можно закрыть эту страницу и вернуться в игру.');finish(a.get('id_token')?{idToken:a.get('id_token'),accessToken:a.get('access_token')}:null);if(win){win.show();win.focus()}})});
    const T=setTimeout(()=>finish(null),3e5),finish=v=>{clearTimeout(T);asking=null;srv.close();yes(v)};asking=()=>finish(null);srv.on('error',no);srv.listen(0,'127.0.0.1',()=>{port=srv.address().port;const u=`${SITE}signin.html#port=${port}&state=${state}&lang=${/^(hy|ru)$/.test(lang)?lang:'en'}`;if(!app.isPackaged&&process.env.YER_SITE)console.log('OPEN',u);else shell.openExternal(u)})})}
if(!app.requestSingleInstanceLock())app.quit();else{app.on('second-instance',()=>{if(win){if(win.isMinimized())win.restore();win.focus()}});
app.whenReady().then(async()=>{STORE=path.join(app.getPath('userData'),'files');fs.mkdirSync(STORE,{recursive:true});choose();protocol.handle('yerevan',serve);Menu.setApplicationMenu(null);
  const fine=new Set(['pointerLock','fullscreen','keyboardLock']),ses=session.defaultSession;ses.setPermissionRequestHandler((w,p,f)=>f(fine.has(p)));ses.setPermissionCheckHandler((w,p)=>fine.has(p));
  ipcMain.handle('sign-in',(e,lang)=>e.senderFrame&&e.senderFrame.url.startsWith(ORIGIN+'/')?signIn(lang):null);
  win=new BrowserWindow({width:1280,height:760,minWidth:640,minHeight:400,backgroundColor:'#04090e',show:false,title:'Yerevan: The Return',webPreferences:{preload:path.join(__dirname,'preload.js'),contextIsolation:true,sandbox:true,nodeIntegration:false,spellcheck:false}});
  const wc=win.webContents;wc.setWindowOpenHandler(({url})=>{if(/^https:\/\//.test(url))shell.openExternal(url);return{action:'deny'}});wc.on('will-navigate',(e,u)=>{if(!u.startsWith(ORIGIN+'/')){e.preventDefault();if(/^https:\/\//.test(u))shell.openExternal(u)}});
  wc.on('before-input-event',(e,k)=>{if(k.type==='keyDown'&&(k.key==='F11'||k.key==='Enter'&&k.alt)){win.setFullScreen(!win.isFullScreen());e.preventDefault()}});win.on('page-title-updated',e=>e.preventDefault());win.on('closed',()=>{win=null;if(asking)asking()});
  await win.loadFile(path.join(__dirname,'launch.html'),{query:{lang:app.getLocale().slice(0,2)}});win.maximize();win.show();let old=false;
  try{await refresh(o=>{if(o.old)old=true;if(win)win.webContents.send('progress',o)})}catch(e){console.warn('update:',e.message)}
  if(old)await new Promise(r=>setTimeout(r,5000));if(win)win.loadURL(ORIGIN+'/index.html'+(!app.isPackaged&&process.env.YER_HASH||''))});
app.on('window-all-closed',()=>app.quit())}
