// A very large ground mesh whose triangles must keep their order (paint lies over asphalt): only the runs inside the view are drawn, still in order.
import * as T from 'three';
export function inView(R,mesh,n=240,wide=110){
  const g=mesh.geometry,ix=g.index.array,p=g.attributes.position.array,N=ix.length,B=ix.BYTES_PER_ELEMENT,st=[],ct=[],sp=[];
  for(let i=0;i<N;){let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9,z0=1e9,z1=-1e9,j=i;for(;j<N&&j-i<n*3;j+=3){let a0=x0,a1=x1,c0=z0,c1=z1,b0=y0,b1=y1;for(let k=0;k<3;k++){const v=ix[j+k]*3,x=p[v],y=p[v+1],z=p[v+2];a0=Math.min(a0,x);a1=Math.max(a1,x);b0=Math.min(b0,y);b1=Math.max(b1,y);c0=Math.min(c0,z);c1=Math.max(c1,z)}if(j>i&&(a1-a0>wide||c1-c0>wide))break;x0=a0;x1=a1;y0=b0;y1=b1;z0=c0;z1=c1}
    st.push(i);ct.push(j-i);sp.push((x0+x1)/2,(y0+y1)/2,(z0+z1)/2,Math.hypot(x1-x0,y1-y0,z1-z0)/2+1);i=j}
  const gl=R.getContext(),ext=gl.getExtension('WEBGL_multi_draw');if(!ext)return mesh;const type=B===4?gl.UNSIGNED_INT:gl.UNSIGNED_SHORT,off=new Int32Array(st.length),cnt=new Int32Array(st.length),F=new T.Frustum(),M=new T.Matrix4();let k=0;mesh.runs=st.length;
  mesh.onBeforeRender=(r,s,cam)=>{F.setFromProjectionMatrix(M.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse),r.coordinateSystem);k=0;let open=false;const P=F.planes;mesh.drawn=0;
    for(let i=0,q=0;i<st.length;i++,q+=4){let ok=true;for(let a=0;a<6;a++){const l=P[a],m=l.normal;if(m.x*sp[q]+m.y*sp[q+1]+m.z*sp[q+2]+l.constant<-sp[q+3]){ok=false;break}}
      if(!ok){open=false;continue}mesh.drawn+=ct[i]/3;if(open)cnt[k-1]+=ct[i];else{off[k]=st[i];cnt[k++]=ct[i];open=true}}
    g.setDrawRange(k?off[0]:0,k?cnt[0]:0);for(let i=0;i<k;i++)off[i]*=B};
  // the first run is drawn the usual way; everything is still bound afterwards, so the rest follow in one call
  mesh.onAfterRender=()=>{if(k>1)ext.multiDrawElementsWEBGL(gl.TRIANGLES,cnt,1,type,off,1,k-1);g.setDrawRange(0,Infinity)};return mesh}
