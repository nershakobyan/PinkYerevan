// How much the picture may cost. On computers there are four levels; the game picks one from the graphics chip, then follows the real speed.
// Expensive light effects go first, far detail second. Sharpness is given up last and only a little.
export const L=[
  {px:.9,samples:0,ao:false,vol:false,shadow:1024,shR:48,trees:110,treeR:42,lod:20,carFar:200,pLod:9,det:110,far:900,core:430,wall:.34,shine:8,grass:false,traffic:14,peds:22},
  {px:1,samples:2,ao:false,vol:false,shadow:1024,shR:62,trees:190,treeR:58,lod:28,carFar:260,pLod:12,det:170,far:1700,core:560,wall:.45,shine:4,grass:true,traffic:18,peds:30},
  {px:1.25,samples:2,ao:true,vol:false,shadow:2048,shR:95,trees:360,treeR:82,lod:40,carFar:330,pLod:18,det:240,far:4000,core:800,wall:.7,shine:2,grass:true,traffic:24,peds:40},
  {px:1.5,samples:4,ao:true,vol:true,shadow:2048,shR:120,trees:600,treeR:110,lod:55,carFar:380,pLod:24,det:320,far:1e9,core:1000,wall:1,shine:1,grass:true,traffic:26,peds:46}];
const KEY='pink-stone-yerevan-gfx',MODES=['auto','high','medium','low'],FIX={high:3,medium:2,low:1};
const read=()=>{try{return JSON.parse(localStorage.getItem(KEY))||{}}catch{return{}}},write=()=>{try{localStorage.setItem(KEY,JSON.stringify({mode:Q.mode,auto:Q.auto,chip:Q.chip}))}catch{}};
export const Q={mode:'auto',auto:2,level:3,res:1,chip:'',soft:false};
// the name the browser gives for the graphics chip tells roughly where to start
export const guess=n=>{n=n.toLowerCase();if(/swiftshader|llvmpipe|softpipe|basic render|software/.test(n))return 0;if(/rtx|radeon rx|radeon pro|arc\(?(tm)?\)? ?[ab]\d|apple m\d+ (pro|max|ultra)/.test(n))return 3;if(/gtx 1[06]|apple/.test(n))return 2;if(/intel|uhd|iris|mali|adreno|vega|radeon\(tm\) graphics|radeon graphics/.test(n))return 1;return 2};
export function makeQuality(R,{apply,phone,test}){
  try{const g=R.getContext(),e=g.getExtension('WEBGL_debug_renderer_info');Q.chip=String(g.getParameter(e?e.UNMASKED_RENDERER_WEBGL:g.RENDERER))}catch{}
  const s=read();if(MODES.includes(s.mode))Q.mode=s.mode;const g=guess(Q.chip);Q.soft=g===0;Q.auto=s.chip===Q.chip&&s.auto>=0&&s.auto<4?s.auto:g;
  const failed=new Set();let buf=[],good=0,wait=0;
  const set=(l,res=1)=>{Q.level=l;Q.res=res;buf=[];wait=performance.now()+2500;apply(L[l],res);write()};
  const start=()=>{if(phone)return;set(test?3:Q.mode==='auto'?Q.auto:FIX[Q.mode])};
  return{start,set,mode(){Q.mode=MODES[(MODES.indexOf(Q.mode)+1)%MODES.length];failed.clear();good=0;start();return Q.mode},
    // called every drawn frame with its real length in seconds
    tick(raw,now){if(phone||Q.mode!=='auto')return;if(document.hidden||raw>3){buf=[];wait=now+2000;return}if(now<wait)return;buf.push(raw);let sum=0;for(const v of buf)sum+=v;if(sum<2.5||buf.length<8)return;
      const m=buf.sort((a,b)=>a-b)[buf.length>>1];buf=[];
      if(m>1/42){good=0;if(Q.level>0){failed.add(Q.level);Q.auto=Math.max(0,Q.level-(m>1/22?2:1));set(Q.auto)}else if(Q.res>.76&&m>1/30)set(0,Math.max(.76,Q.res-.12))}
      else if(m<1/57){if(++good>=6){good=0;if(Q.res<1)set(Q.level,1);else if(Q.level<3&&!failed.has(Q.level+1)){Q.auto=Q.level+1;set(Q.auto)}}}else good=0}}}
