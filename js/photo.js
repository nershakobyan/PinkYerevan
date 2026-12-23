// Photographed stone, paving and asphalt (Poly Haven, CC0). Without the pictures the game still runs on its drawn textures.
import * as T from 'three';
export const PH={on:0};
const img=u=>new Promise(r=>{const i=new Image();i.onload=()=>r(i);i.onerror=()=>r(null);i.src=u;setTimeout(()=>r(null),15000)});
const px=(i,w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d',{willReadFrequently:true});x.imageSmoothingQuality='high';x.drawImage(i,0,0,w,h);return x.getImageData(0,0,w,h)};
// pictures stacked top to bottom become the layers of one texture array
const arr=(i,n,an,srgb)=>{const L=Math.round(i.naturalHeight/i.naturalWidth),d=px(i,n,n*L).data,o=new Uint8Array(d.length),R=n*4;for(let l=0;l<L;l++)for(let y=0;y<n;y++)o.set(d.subarray((l*n+n-1-y)*R,(l*n+n-y)*R),(l*n+y)*R);const t=new T.DataArrayTexture(o,n,n,L);t.format=T.RGBAFormat;t.wrapS=t.wrapT=T.RepeatWrapping;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.generateMipmaps=true;t.anisotropy=an;if(srgb)t.colorSpace=T.SRGBColorSpace;t.needsUpdate=true;return t};
export async function loadPhotos(lite,an){const[w,n,p,a,l,b]=await Promise.all(['wall','walln','pave','asph','leaf','bark'].map(k=>img(`img/${k}.webp`)));
  if(w&&n){PH.wall=arr(w,lite?512:1024,an,true);PH.norm=arr(n,lite?256:512,an,false);PH.on=1}else{const t=()=>{const q=new T.DataArrayTexture(new Uint8Array(20).fill(150),1,1,5);q.needsUpdate=true;return q};PH.wall=t();PH.norm=t()}
  PH.pave=p;PH.asph=a;PH.leaf=l;PH.bark=b}
// a ground picture in the average colour the drawn one had
export const ground=(i,col,n,draw)=>{if(!i)return draw();const c=document.createElement('canvas');c.width=c.height=n;const d=px(i,n,n),q=new T.Color(col),m=[q.r,q.g,q.b].map(v=>Math.pow(v,1/2.2)*255/150),a=d.data;for(let k=0;k<a.length;k+=4)for(let j=0;j<3;j++)a[k+j]*=m[j];c.getContext('2d').putImageData(d,0,0);return c};
