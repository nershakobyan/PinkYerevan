// Who is this player? Checks the sign-in token that Google issued, with Google's public keys.
import {createVerify,X509Certificate} from 'node:crypto';
const URL_='https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';
let keys={},until=0,busy=null;
const load=()=>busy??=(async()=>{const r=await fetch(URL_,{signal:AbortSignal.timeout(8000)});if(!r.ok)throw Error('keys '+r.status);const j=await r.json(),k={};for(const i in j)k[i]=new X509Certificate(j[i]).publicKey;keys=k;const age=+(/max-age=(\d+)/.exec(r.headers.get('cache-control')||'')||[])[1]||3600;until=Date.now()+age*1000})().finally(()=>busy=null);
const part=s=>JSON.parse(Buffer.from(s,'base64url').toString());
export async function verify(token,project,test=false){
  if(typeof token!=='string'||token.length>5000)throw Error('token');const[h,p,s]=token.split('.');const head=part(h),b=part(p),now=Date.now()/1000;
  if(!(test&&head.alg==='none')){
    if(head.alg!=='RS256'||typeof head.kid!=='string')throw Error('token');
    if(Date.now()>until)await load().catch(e=>{if(!Object.keys(keys).length)throw e;console.warn('google keys',e.message)});
    if(!Object.hasOwn(keys,head.kid))throw Error('token key');
    if(!createVerify('RSA-SHA256').update(h+'.'+p).verify(keys[head.kid],s,'base64url'))throw Error('token signature')}
  if(b.aud!==project||b.iss!=='https://securetoken.google.com/'+project||typeof b.sub!=='string'||!b.sub||b.sub.length>128||!(b.exp>now)||!(b.iat<now+300))throw Error('token');
  return{uid:b.sub,exp:b.exp*1000,token:b}}
