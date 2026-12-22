// One-of-a-kind Yerevan buildings, modelled by hand. Local space: x along the street front, y up from the ground floor, z out to the street.
import * as T from 'three';
const C=c=>new T.Color(c);
const prism=(pts,d)=>{const q=new T.Shape();pts.forEach((p,i)=>i?q.lineTo(...p):q.moveTo(...p));q.closePath();return new T.ExtrudeGeometry(q,{depth:d,bevelEnabled:false})};
// add(geometry, colour, kind): kind 6 stone, 7 ribbed metal, 3 glass. box(x,y,z,w,h,d,colour)
export const ICON={
  M(a){ // Moscow cinema: two pale towers, a dark screen of pillars, diamonds along the top
    const w=Math.min(a.L*.72,40),x0=a.L/2,h=a.h,pale=C('#d3c8b4'),dk=C('#6d6762');
    for(const e of[-1,1])a.box(x0+e*w/2,a.gr,1.2,5,h+1.6-a.gr,4.4,pale),a.box(x0+e*w/2,h+1.6,1.2,5.6,.5,5,dk);
    a.box(x0,3.6,2.2,w-5,.7,4.6,dk);a.box(x0,h-3,1,w-5,3.3,1.4,dk);const n=9;for(let i=0;i<=n;i++){const x=x0-(w-6)/2+(w-6)*i/n;a.box(x,4.3,1.3,.7,h-7.2,.9,dk);a.box(x,a.gr,3.9,.6,3.6-a.gr,.6,dk)}
    for(let i=0;i<9;i++){const g=new T.BoxGeometry(1.1,1.1,.3);g.rotateZ(Math.PI/4);g.translate(x0-(w-9)/2+(w-9)*i/8,h-1.3,1.8);a.add(g,pale)}for(const e of[-1,1])for(let i=0;i<3&&w/2+6+i*2.4<a.L/2;i++){const g=new T.BoxGeometry(.9,.9,.3);g.rotateZ(Math.PI/4);g.translate(x0+e*(w/2+4+i*2.4),h-1.6,.2);a.add(g,dk)}},
  S(a){ // Rossiya cinema: two hanging concrete roofs sweeping up to a tall ridge
    const c=C('#f1ebdf'),d=C('#b5afa6'),W=Math.min(a.L,92)/2,D=Math.min(a.dep*.62,64),x=a.L/2;a.box(x,a.h-.5,-a.dep/2,a.L+5,.9,a.dep+7,c);
    for(const e of[-1,1]){const p=[[e*.8,a.h],[e*(W-15),a.h],[e*(W+1),14.5],[e*(W+1),16.2]];for(let i=1;i<=14;i++){const t=i/14;p.push([e*(W+1-(W+.2)*t),16.2+15*Math.pow(t,2.3)])}if(e<0)p.reverse();
      const g=prism(p,D);g.translate(x,0,-a.dep/2-D/2+e*4);a.add(g,c);for(let k=0;k<13;k++){const f=prism(e>0?[[W-15.3,a.h],[W-14.6,a.h],[W+1.6,14.5],[W+1.2,15.4]]:[[-W-1.2,15.4],[-W-1.6,14.5],[-W+14.6,a.h],[-W+15.3,a.h]],.5);f.translate(x,0,-a.dep/2-D/2+e*4+2+k*(D-4.5)/12);a.add(f,d)}}},
  Q(a){ // covered market: a giant carved portal with a stone vault behind it
    const c=a.col,t=a.tr,x=a.L/2,R=Math.min(9.5,a.L*.2),pw=R*2+8,H=R+13,q=new T.Shape();q.moveTo(-pw/2,a.gr);q.lineTo(-R,a.gr);q.lineTo(-R,9);q.absarc(0,9,R,Math.PI,0,true);q.lineTo(R,a.gr);q.lineTo(pw/2,a.gr);q.lineTo(pw/2,H);q.lineTo(-pw/2,H);q.closePath();
    let g=new T.ExtrudeGeometry(q,{depth:4,bevelEnabled:false,curveSegments:20});g.translate(x,0,-1.4);a.add(g,c);for(let i=0;i<3;i++){g=new T.TorusGeometry(R+.3+i*.9,.3,5,26,Math.PI);g.translate(x,9,2.7);a.add(g,t)}
    for(let i=0;i<=16;i++){const k=Math.PI*i/16;g=new T.BoxGeometry(.75,.75,.4);g.rotateZ(k+Math.PI/4);g.translate(x+Math.cos(k)*(R+3),9+Math.sin(k)*(R+3)*.98,2.65);if(9+Math.sin(k)*(R+3)<H-.4)a.add(g,t)}
    for(let i=0;i<9;i++)a.box(x-pw/2+1.2+i*(pw-2.4)/8,H-1.2,2.7,.8,.8,.3,t);a.box(x,H,.6,pw+1.4,.8,5,t);a.box(x,a.gr,-.9,R*2,9+R-a.gr,.3,C('#7fa0a8'),3);for(let i=-3;i<=3;i++)a.box(x+i*R/3.5,a.gr,-.6,.28,9-a.gr+Math.sqrt(Math.max(0,R*R-(i*R/3.5)**2)),.3,C('#4a4038'));for(const y of[4,7,10,13])a.box(x,y,-.6,y>9?2*Math.sqrt(R*R-(y-9)**2):R*2,.25,.3,C('#4a4038'));
    g=new T.CylinderGeometry(R+2,R+2,a.dep-3,22,1,false,Math.PI/2,Math.PI);g.rotateX(Math.PI/2);g.translate(x,a.h,-a.dep/2-1);a.add(g,C('#a9a29b'),7)},
  H(a){ // town hall: a tall clock tower over the river side
    const c=a.col,t=a.tr,x=a.L*.86,z=-5,w=9,H=50;a.box(x,a.gr,z,w,H-a.gr,w,c);for(const e of[-3.1,-1.05,1.05,3.1]){a.box(x+e,8,z,.7,H-19,w+1,t);a.box(x,8,z+e,w+1,H-19,.7,t)}a.box(x,H-9,z,w+1.6,.8,w+1.6,t);a.box(x,H,z,w+1.2,.7,w+1.2,t);for(const e of[-3.4,-1.2,1.2,3.4])for(const s of[-1,1]){a.box(x+e,H+.7,z+s*4,1.2,2.4,1.2,c);a.box(x+s*4,H+.7,z+e,1.2,2.4,1.2,c)}a.box(x,H+3.1,z,w+.8,.7,w+.8,t);
    for(let k=0;k<4;k++){const f=new T.CylinderGeometry(2.7,2.7,.35,24);f.rotateX(Math.PI/2);f.translate(0,H-4.4,w/2+.2);const h1=new T.BoxGeometry(.28,2,.2);h1.translate(0,H-3.5,w/2+.5);const h2=new T.BoxGeometry(1.5,.28,.2);h2.translate(.7,H-4.4,w/2+.5);for(const[g,cc]of[[f,'#f2ead8'],[h1,'#2d2a28'],[h2,'#2d2a28']]){g.rotateY(k*Math.PI/2);g.translate(x,0,z);a.add(g,C(cc))}}},
  K(a){ // Komitas chamber music house: a tall leaning frame of orange tuff around glass, with a carved slab
    const c=a.col,x=a.L/2,H=22,g=(p,d,z,cc,k)=>{const q=prism(p,d);q.translate(x,0,z);a.add(q,cc,k)},z=-Math.min(10,a.dep*.35);
    g([[-9,a.h-.2],[-6.6,a.h-.2],[-4.8,H-2.2],[-6.6,H]],9,z,c);g([[6.6,a.h-.2],[9,a.h-.2],[6.6,H],[4.8,H-2.2]],9,z,c);g([[-6.6,H],[-4.8,H-2.2],[4.8,H-2.2],[6.6,H]],9,z,c);g([[-6.7,a.h-.2],[6.7,a.h-.2],[4.9,H-2.1],[-4.9,H-2.1]],7,z+1,C('#7f9aa8'),3);g([[-2.6,a.gr],[2.6,a.gr],[2.4,H-5],[-2.4,H-5]],1.2,z+8.2,a.tr);for(let i=0;i<9;i++)a.box(x+(i%3-1)*1.4,a.h+1+(i/3|0)*3.6,z+9.5,.9,2.4,.35,c);for(let y=a.h+2;y<H-3;y+=2.6)a.box(x,y,z+8.1,11.6-(y-a.h)*.13,.22,.25,C('#4a4038'))},
  Y(a){ // Yeritasardakan metro: a ribbed concrete tube looking up at the sky
    const c=C('#cbc5bb'),x=a.L/2,p=[],L=24,add=(g,cc,k)=>{g.rotateX(Math.PI/2-.62);g.translate(x,a.h+4.5,-a.dep*.42);a.add(g,cc,k)};add(new T.CylinderGeometry(5.6,5.2,L,28,1,true),c);add(new T.CylinderGeometry(5,4.8,L-.6,28,1,false),C('#54666e'),3);for(let i=0;i<=11;i++){const g=new T.TorusGeometry(5.75,.34,5,28);g.rotateX(Math.PI/2);g.translate(0,-L/2+i*L/11,0);add(g,C('#e2dcd1'))}a.box(x,a.gr,-a.dep*.62,9,a.h+3-a.gr,7,c)},
  G(a){ // Actors' House: one great arched loggia under a gable
    const x=a.L/2,R=3.6,q=new T.Shape(),H=a.h+1;q.moveTo(-6,a.gr);q.lineTo(-R,a.gr);q.lineTo(-R,H-6);q.absarc(0,H-6,R,Math.PI,0,true);q.lineTo(R,a.gr);q.lineTo(6,a.gr);q.lineTo(6,H);q.lineTo(0,H+3.4);q.lineTo(-6,H);q.closePath();let g=new T.ExtrudeGeometry(q,{depth:2,bevelEnabled:false,curveSegments:16});g.translate(x,0,0);a.add(g,a.col);for(const r of[.25,.8]){g=new T.TorusGeometry(R+r,.2,5,20,Math.PI);g.translate(x,H-6,2);a.add(g,a.tr)}for(const e of[-1,1]){g=new T.BoxGeometry(7.4,.4,2.8);g.rotateZ(-e*Math.atan2(3.4,6));g.translate(x+e*3,H+1.95,1.1);a.add(g,a.tr)}a.box(x,a.fh*2,1,R*2,.3,1.8,a.tr);a.box(x,a.fh*2+.3,1.7,R*2,1,.2,a.tr);a.box(x,a.fh,1,R*2,.3,1.8,a.tr)},
  V(a){ // National Assembly: gables over both wings
    for(const e of[.09,.91]){const w=Math.min(15,a.L*.17),g=prism([[-w/2,0],[w/2,0],[0,w*.2]],3);g.translate(a.L*e,a.h,-1.4);a.add(g,a.col);a.box(a.L*e,a.gr,.6,w,a.h-a.gr,1.2,a.col);for(let i=0;i<4;i++)a.box(a.L*e-w/2+.7+i*(w-1.4)/3,a.fh,1.4,.8,a.h-a.fh-.6,.5,a.tr);a.box(a.L*e,a.h-.6,.8,w+.8,.7,2,a.tr)}},
};
// Armenian church: cross of steep roofs, a many-sided drum with slit windows and a pointed stone cap
export function church(b,put,tall,C2){const r=b.rings[0];let best=0,ang=0;for(let i=0;i<r.length;i++){const p=r[i],q=r[(i+1)%r.length],L=Math.hypot(q[0]-p[0],q[1]-p[1]);if(L>best){best=L;ang=Math.atan2(q[1]-p[1],q[0]-p[0])}}
  const co=Math.cos(ang),si=Math.sin(ang);let u0=1e9,u1=-1e9,v0=1e9,v1=-1e9;for(const p of r){const u=p[0]*co+p[1]*si,v=-p[0]*si+p[1]*co;u0=Math.min(u0,u);u1=Math.max(u1,u);v0=Math.min(v0,v);v1=Math.max(v1,v)}let L=u1-u0,W=v1-v0,a=ang;const u=(u0+u1)/2,v=(v0+v1)/2;if(W>L){[L,W]=[W,L];a+=Math.PI/2}
  const M=new T.Matrix4().makeRotationY(-a).setPosition(u*co-v*si,b.y0,u*si+v*co),col=C2(b.lk.c),tr=C2(b.lk.t),roof=C('#8b7d74'),add=(g,c,k)=>put(g,M,c,k),box=(x,y,z,w,h,d,c)=>{const g=new T.BoxGeometry(w,h,d);g.translate(x,y+h/2,z);add(g,c)},lo=b.lo-1-b.y0,H=W*.62*tall,rs=W*.24;
  const gable=(w,d,h,rx)=>{for(const k of[0,1]){const e=k?.35:0,g=prism(k?[[-w/2-e,h-.1],[w/2+e,h-.1],[0,h+w*.3+.35]]:[[-w/2,lo],[w/2,lo],[w/2,h],[0,h+w*.3],[-w/2,h]],k?d+.1:d);g.translate(0,0,-d/2-(k?.05:0));if(rx)g.rotateY(Math.PI/2);if(k){const s=prism([[-w/2-e,h-.12],[-w/2-e,h+.18],[0,h+w*.3+.5],[w/2+e,h+.18],[w/2+e,h-.12],[0,h+w*.3+.1]],d+.7);s.translate(0,0,-d/2-.35);if(rx)s.rotateY(Math.PI/2);add(s,roof);g.dispose()}else add(g,col)}};
  gable(W*.8,L,H,true);gable(W*.62,W+.6,H*.98,false);box(0,lo,0,L*1.04,1.2-lo,W*1.02,tr);
  const R=W*.27,y=H+W*.12,dh=W*.42*tall;let g=new T.CylinderGeometry(R,R,dh+2,12,1,true);g.translate(0,y+dh/2,0);add(g,col);g=new T.CylinderGeometry(R+.35,R+.35,.4,12);g.translate(0,y+dh+1,0);add(g,tr);g=new T.ConeGeometry(R+.4,W*.46*tall,12);g.translate(0,y+dh+1.2+W*.23*tall,0);add(g,roof);
  for(let i=0;i<12;i++){const q=(i+.5)/12*Math.PI*2,s=new T.BoxGeometry(i%3?.16:.45,dh*(i%3?.9:.62),.2);s.translate(0,y+dh*.52+.6,R*.985);s.rotateY(q);add(s,i%3?tr:C('#2b2c30'))}
  const top=y+dh+1.2+W*.46*tall;box(0,top-.2,0,.14,1.7,.14,C('#d6a94e'));box(0,top+.7,0,.8,.14,.14,C('#d6a94e'));
  for(const s of[-1,1]){box(s*(L/2+.03),H*.42,0,.12,H*.34,.6,C('#2b2c30'));for(const x of[-.3,.3])box(x*L,H*.35,s*(W*.4+.02),.55,H*.34,.12,C('#2b2c30'));const d=new T.BoxGeometry(1.5,2.8,.2);d.translate(0,1.4,s*(W/2+.36));add(d,C('#4a3022'));const ar=new T.TorusGeometry(1,.2,5,12,Math.PI);ar.translate(0,2.8,s*(W/2+.4));add(ar,tr)}}
