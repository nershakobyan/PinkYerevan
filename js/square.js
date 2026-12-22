// Republic Square: deep arcades, columns and cornices in front of the flat walls that face the square.
import * as T from 'three';
import {W} from './core.js';
import {tint} from './ground.js';
export const SQ={x:0,z:5,r:78};
const GRAND={gov:['#e8bb93',5],gov2:['#e8bb93',5],mfa:['#e6b492',5],hayp:['#e4b494',5],marriott:['#e2ae90',5],museum:['#f1e7d6',6]};
export const grandFloors=b=>GRAND[b.sp]?.[1]||b.fl, isGrand=b=>!!GRAND[b.sp], BAY=4.3;
const DARK='#6a615d';
export function makeSquare(out,lite){
  const M=new T.Matrix4(),X=new T.Vector3(),Y=new T.Vector3(0,1,0),Z=new T.Vector3();
  for(const k in GRAND){const b=W.landmarks[k];if(!b)continue;const[c,fl]=GRAND[k],light=new T.Color(c).lerp(new T.Color('#fff4e2'),.45),trim='#'+light.getHexString(),fh=b.h/fl,y0=b.y0,base=b.lo-.6,H1=fh*2,H2=fh*(fl-1),r=b.rings[0];
    for(let i=0;i<r.length;i++){const p=r[i],q=r[(i+1)%r.length],L=Math.hypot(q[0]-p[0],q[1]-p[1]);if(L<2.2)continue;const tx=(q[0]-p[0])/L,tz=(q[1]-p[1])/L,mx=(p[0]+q[0])/2,mz=(p[1]+q[1])/2,cx=SQ.x-mx,cz=SQ.z-mz,D=Math.hypot(cx,cz);if(D>200||(cx*tz-cz*tx)/D<.3)continue;
      X.set(-tx,0,-tz);Z.set(tz,0,-tx);M.makeBasis(X,Y,Z).setPosition(q[0],y0,q[1]);
      const add=(g,col)=>{g.applyMatrix4(M);out.push(tint(g,col))},box=(x,y,z,w,h,d,col)=>{const g=new T.BoxGeometry(w,h,d);g.translate(x,y+h/2,z);add(g,col)};
      const nb=Math.max(1,Math.round(L/BAY)),w=L/nb,R=w*.35,spring=H1-R-1.15,dep=.7;
      for(let j=0;j<nb;j++){const x=j*w,m=x+w/2,s=new T.Shape();
        s.moveTo(x,base-y0);s.lineTo(m-R,base-y0);s.lineTo(m-R,spring);s.absarc(m,spring,R,Math.PI,0,true);s.lineTo(m+R,base-y0);s.lineTo(x+w,base-y0);s.lineTo(x+w,H1);s.lineTo(x,H1);s.closePath();
        add(new T.ExtrudeGeometry(s,{depth:dep,bevelEnabled:false,curveSegments:lite?7:12}),c);
        const ring=new T.TorusGeometry(R+.13,.15,4,lite?8:14,Math.PI);ring.translate(m,spring,dep);add(ring,trim);box(m,spring+R-.1,dep+.06,.5,.85,.34,trim);
        for(const e of[-1,1]){box(m+e*(R+w/2)/2,base-y0,dep+.05,w/2-R+.03,y0-base+1.05,.16,DARK);box(m+e*(R+w/2)/2,spring-.32,dep+.05,w/2-R+.12,.32,.22,trim)}}
      box(L/2,H1-.1,.45,L+.1,.5,1.3,trim);box(L/2,H1+.4,.4,L+.1,.24,.95,c);
      const ch=H2-H1-2.1;for(let j=0;j<=nb;j++){const x=j*w;box(x,H1+.64,.4,1,.5,.9,trim);const g=new T.CylinderGeometry(.33,.4,ch,lite?8:12,1,true);g.translate(x,H1+1.14+ch/2,.42);add(g,trim);box(x,H1+1.14+ch,.42,.86,.16,.86,trim);box(x,H1+1.3+ch,.42,1.05,.3,1.02,trim);box(x,H2+.55,.1,.72,b.h-H2-.8,.26,trim)}
      box(L/2,H2-.36,.45,L+.1,.62,1.05,c);box(L/2,H2+.26,.5,L+.1,.26,1.4,trim);
      if(!lite)for(let x=.4;x<L;x+=.8)box(x,H2+.02,1.03,.34,.24,.22,trim);
      box(L/2,b.h-.35,.45,L+.1,.34,1.25,trim);for(let j=0;j<=nb;j++)box(j*w,b.h,.35,.6,1.25,.5,c);box(L/2,b.h+1,.35,L+.1,.2,.42,trim);for(let x=.6;x<L;x+=lite?1.1:.62)box(x,b.h,.35,.18,1,.18,trim)}}
}
