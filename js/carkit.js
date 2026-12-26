// Detailed cars built the way real ones are: a creased body shell, a cabin with proper
// pillars and window frames, separate bumpers, lamps, trim and a furnished interior.
import * as T from 'three';
import {clamp,lerp,sstep,TAU} from './core.js';
import {mergeG,tint} from './ground.js';
// how each family of car is shaped: corner radius, crease depth, crowns, side section, glass and trim
const STY={
  nova:{cr:.14,crease:.13,crown:.035,nose:.012,lip:1,sect:0,tp:.075,bulge:.026,rc:.016,ws:.035,rs:.03,brt:1,T1:'#3b3431'},
  forte:{cr:.09,crease:.1,crown:.012,nose:.028,lip:0,sect:1,tp:.02,bulge:.006,rc:0,ws:.008,rs:.004,T1:'#5b3d2b'},
  sov:{cr:.08,crease:.15,crown:.02,nose:.008,lip:1,sect:0,tp:.045,bulge:.012,rc:.008,ws:.022,rs:.015,brt:1,T1:'#2b2422'},
  lux:{cr:.2,crease:.17,crown:.045,nose:.012,lip:1,sect:2,tp:.085,bulge:.03,rc:.018,ws:.045,rs:.03,brt:1,T1:'#33251c'},
  hyb:{cr:.24,crease:.2,crown:.05,nose:0,lip:1,sect:2,tp:.09,bulge:.03,rc:.03,ws:.055,rs:.03,T1:'#55575a'},
  van:{cr:.2,crease:.14,crown:.03,nose:0,lip:0,sect:1,tp:.025,bulge:.02,rc:0,ws:.035,rs:.006,v1:.8,T1:'#3d4a5c'},
  gt:{cr:.2,crease:.16,crown:.03,nose:.01,lip:1,sect:2,tp:.12,bulge:.03,rc:.018,ws:.05,rs:.02,T1:'#8a2f28'},
  pod:{cr:.26,crease:.17,crown:.045,nose:0,lip:1,sect:2,tp:.07,bulge:.03,rc:.02,ws:.05,rs:.025,T1:'#3a3f45'},
  low:{cr:.22,crease:.15,crown:.012,nose:0,lip:1,sect:2,tp:.13,bulge:.028,rc:.012,ws:.05,rs:-.01,T1:'#7d2a26'},
  era:{cr:.17,crease:.13,crown:.03,nose:.01,lip:1,sect:0,tp:.06,bulge:.022,rc:.014,ws:.035,rs:.03,brt:1,T1:'#5a5148'},
  pick:{cr:.12,crease:.11,crown:.02,nose:.024,lip:0,sect:1,tp:.025,bulge:.01,rc:.004,ws:.015,rs:.004,T1:'#3b3a38'},
  cab:{cr:.24,crease:.17,crown:.035,nose:.006,lip:1,sect:2,tp:.05,bulge:.02,rc:.01,ws:.045,rs:.01,brt:1,T1:'#b5814f'}};
export function proBuild(s,hi,curve){
  const out={paint:[],glass:[],dark:[],chrome:[],front:[],rear:[],plate:[]},{L,W,wb,wr,sill}=s,h=L/2,b=s.cab,f0=s.face,st=STY[f0],saloon=f0!=='forte'&&f0!=='van'&&f0!=='pick',open=s.open,fen=s.fen||0,hip=s.hip||[0,0];
  const ax=[wb/2+.02,-wb/2-.02],ar=wr*s.arch,LENS={'#d9740f':1,'#d8730e':1,'#c0342c':1,'#5c1016':1},add=(m,g,c)=>{if(LENS[c]&&m==='dark')m='chrome';out[m].push(c?tint(g,c):g);return g};
  // ---- plan and side shape
  const bell=(z,a,w)=>Math.exp(-(((z-a)/w)**2)),cr=st.cr,cl=cr*1.5+.09,cd=cr*.92+.035,hwAt=z=>{const t=Math.abs(z)/h,e=clamp((Math.abs(z)-(h-cl))/cl);return W/2*(1-(1-s.ef)*Math.pow(t,z>0?3.4:4.2))-cd*(1-Math.pow(Math.max(0,1-e*e),.56))+fen*(bell(z,ax[0],.46)+bell(z,ax[1],.5))};
  const yb=sill+.36,bw=s.bow*1.25+.05,rk0=s.rake*1.5+.02,back=clamp((h+b.zb-.1)/.4),def=(x,y,z)=>{const k=sstep(h-.6,h,Math.abs(z));if(!k)return z;const u=x/(W/2),t=topAt(z),e=clamp((y-(t-.2))/.2),rk=z>0?rk0:lerp(s.rake,rk0,back)*.8;return z-Math.sign(z)*k*(bw*u*u+rk*sstep(yb-.06,yb+.4,y)+rk0*.9*e*e*(z>0?1:back)+(.05+rk0*.6)*sstep(sill+.2,sill-.04,y)**1.5)};
  const rd0=s.round*1.5+.03,rdR=clamp((h+b.zb)*.9,.03,rd0),topAt=z=>{const rd=z>0?rd0:rdR,k=(Math.abs(z)-(h-rd))/rd;return curve(s.deck,z)-(k>0?rd*.72*(1-Math.pow(Math.max(0,1-k*k),.6)):0)};
  const crown=st.crown,hipAt=z=>hip[0]*bell(z,ax[0],.46)+hip[1]*bell(z,ax[1],.52),deckY=(x,z)=>{const w=hwAt(z)-.09,r=Math.min(1,Math.abs(x)/w);let y=topAt(z)+crown*(1-r*r)+hipAt(z)*sstep(.4,.86,r);if(z>b.zc-.1){const k=sstep(h,h-.4,z);y+=st.nose*k*sstep(saloon?.74:.68,saloon?.64:.6,r)}return y};
  // a patch of surface: fn(u,v) gives a point; it is turned to face dir
  const grid=(m,nu,nv,fn,dir,c,mask)=>{const p=[],ix=[];for(let i=0;i<=nu;i++)for(let j=0;j<=nv;j++){const q=fn(i/nu,j/nv,i,j);p.push(q[0],q[1],def(...q))}
    for(let i=0;i<nu;i++)for(let j=0;j<nv;j++){if(mask&&!mask(i,j))continue;const a=i*(nv+1)+j,d=a+nv+1;ix.push(a,d,a+1,a+1,d,d+1)}
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(ix);g.computeVertexNormals();let t=0;const n=g.attributes.normal;for(let i=0;i<n.count;i++)t+=n.getX(i)*dir[0]+n.getY(i)*dir[1]+n.getZ(i)*dir[2];
    if(t<0){for(let i=0;i<ix.length;i+=3)[ix[i+1],ix[i+2]]=[ix[i+2],ix[i+1]];g.setIndex(ix);g.computeVertexNormals()}return add(m,g,c)};
  const both=f=>{f(1);f(-1)};
  const box=(m,w,hh,d,x,y,z,c,rx=0,ry=0,rz=0)=>{const g=new T.BoxGeometry(w,hh,d,w>.5&&Math.abs(z)>h-.7?(hi?10:3):1,1,1);if(rx)g.rotateX(rx);if(ry)g.rotateY(ry);if(rz)g.rotateZ(rz);g.translate(x,y,z);const p=g.attributes.position;for(let i=0;i<p.count;i++)p.setZ(i,def(p.getX(i),p.getY(i),p.getZ(i)));return add(m,g,c)};
  const tube=(m,r,d,x,y,z,c,seg=hi?24:10,ax='z',r2=r)=>{const g=new T.CylinderGeometry(r,r2,d,seg);if(ax==='z')g.rotateX(Math.PI/2);if(ax==='x')g.rotateZ(Math.PI/2);g.translate(x,y,z+(ax==='z'?def(x,y,z)-z:0));return add(m,g,c)};
  const ring=(m,r,t,x,y,z,c)=>{const g=new T.TorusGeometry(r,t,hi?8:4,hi?28:10);g.translate(x,y,def(x,y,z));return add(m,g,c)};
  // how far forward the body reaches at this distance from the middle: flat across the nose, falling away round the corners
  const planZ=(x,e)=>{if(hwAt(h*e)>=x)return h;let a=h-cl-.02,c=h;if(hwAt(a*e)<x)return a;for(let i=0;i<14;i++){const m=(a+c)/2;hwAt(m*e)>=x?a=m:c=m}return a};
  // rounded tile on the nose or tail, with a bevelled edge. e = +1 front, -1 rear
  const tile=(m,w,hh,x,y,z,d,c,r=.03)=>{r=Math.min(r,hh/2-.001,w/2-.001);const e=z>0?1:-1,k=hi?5:2,bv=Math.min(.012,hh*.2,d*.6),p=[],off=Math.abs(z)-h,pt=(X,Y,Z)=>p.push(x+X,y+Y,def(x+X,y+Y,e*(planZ(Math.abs(x+X),e)+off))+e*Z);
    // columns across the tile, close together so a wide one follows the curve of the nose
    const N=Math.max(1,Math.ceil(w/(hi?.045:.4))),W2=w/2-bv,cols=(half,rr)=>{const xs=[];for(let i=0;i<=k;i++)xs.push(-half+rr*(1-Math.cos(i/k*Math.PI/2)));for(let i=1;i<N;i++)xs.push(lerp(-half+rr,half-rr,i/N));for(let i=k;i>=0;i--)xs.push(half-rr*(1-Math.cos(i/k*Math.PI/2)));return xs},
      top=(X,half,hv,rr)=>{const e2=Math.max(0,Math.abs(X)-(half-rr));return hv-rr+Math.sqrt(Math.max(0,rr*rr-e2*e2))},xo=cols(w/2,r),P=[...xo.slice().reverse().map(X=>[X,top(X,w/2,hh/2,r)]),...xo.map(X=>[X,-top(X,w/2,hh/2,r)])],n=P.length;
    for(let i=0;i<n;i++){const A=P[i],B=P[(i+1)%n];if(Math.hypot(A[0]-B[0],A[1]-B[1])<1e-6)continue;const o=[[A,-d,0],[B,-d,0],[B,-bv,0],[A,-bv,0],[A,-bv,0],[B,-bv,0],[B,0,bv],[A,0,bv]].map(([q,Z,s])=>[q[0]-Math.sign(q[0])*s,q[1]-Math.sign(q[1])*s,Z]);for(const q of[0,1,2,0,2,3,4,5,6,4,6,7]){pt(...o[q])}}
    const xs=cols(W2,r),H2=X=>top(X,W2,hh/2-bv,r);
    for(let i=1;i<xs.length;i++){const a=xs[i-1],c2=xs[i];if(c2-a<1e-5)continue;const A=H2(a),B=H2(c2);for(const[X,Y]of[[a,-A],[c2,-B],[c2,B],[a,-A],[c2,B],[a,A]])pt(X,Y,0)}
    if(e<0)for(let i=0;i<p.length;i+=9){for(let k2=0;k2<3;k2++){const t=p[i+3+k2];p[i+3+k2]=p[i+6+k2];p[i+6+k2]=t}}
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.computeVertexNormals();return add(m,g,c)};
  // trim that wraps round the nose or tail and runs back along the sides
  const wrapE=(m,prof,back,e,c)=>{const P=[],ns=hi?12:4;for(let i=0;i<=ns;i++){const z=lerp(h-back,h,1-Math.pow(1-i/ns,1.6));P.push([hwAt(z*e),z])}const x1=P.at(-1)[0],nx=hi?14:4;for(let i=1;i<nx;i++)P.push([lerp(x1,-x1,i/nx),h]);for(let i=ns;i>=0;i--)P.push([-P[i][0],P[i][1]]);const n=P.length;
    const N=P.map((q,i)=>{const a=P[Math.max(0,i-1)],d=P[Math.min(n-1,i+1)];let x=d[1]-a[1],z=-(d[0]-a[0]);const l=Math.hypot(x,z)||1;x/=l;z/=l;if(x*q[0]+z*q[1]<0){x=-x;z=-z}return[x,z]});
    grid(m,n-1,prof.length-1,(u,v,i,j)=>{const[o,y]=prof[j],k=o*sstep(0,.05,Math.min(i,n-1-i)/ns+(o<0?1:0))+(i===0||i===n-1?-.02:0);return[P[i][0]+N[i][0]*k,y,(P[i][1]+N[i][1]*k)*e]},[0,0,e],c)};
  // trim along the doors
  const strip=(m,z0,z1,prof,c)=>both(x=>grid(m,hi?16:3,prof.length-1,(u,v,i,j)=>{const z=lerp(z0,z1,u),end=u===0||u===1;return[x*(hwAt(z)+(end?-.01:prof[j][0])),prof[j][1],z]},[x,0,0],c));
  // ---- body shell
  const zs=new Set(),NZ=hi?(st.sect===2?112:84):16;for(let i=0;i<=NZ;i++){const t=i/NZ*2-1;zs.add(+(h*Math.sign(t)*(1-Math.pow(1-Math.abs(t),1.45))).toFixed(4))}for(const a of ax)for(let i=0,n=hi?18:6;i<=n;i++)zs.add(+(a+ar*Math.cos(i/n*Math.PI)).toFixed(4));for(const a of ax)for(const o of[-1,1])zs.add(+(a+o*(ar+.012)).toFixed(4));
  const Z=[...zs].filter(z=>Math.abs(z)<=h).sort((a,c)=>a-c).filter((z,i,a)=>!i||z-a[i-1]>.004||Math.abs(z)===h),crease=st.crease;
  const botAt=z=>{let y=sill+sstep(.84,1,Math.abs(z)/h)*.05;for(const a of ax){const d=Math.abs(z-a);if(d<ar)y=Math.max(y,wr+Math.sqrt(ar*ar-d*d)*.98)}return y};
  const sect=z=>{const w=hwAt(z),t=topAt(z)+hipAt(z),bo=botAt(z),lip=(.022+fen*.25)*Math.max(...ax.map(a=>sstep(.2,0,Math.abs(Math.hypot(z-a,Math.max(0,.1))-ar))))*(.45+.55*st.lip),c=t-crease,sr=Math.min(.11,(t-sill)*.3),ck=Math.max(.02,t-sr-Math.min(.05,(t-sill)*.14)-sill),lk=Math.min(1,ck/.36);
    // over a wheel the whole side is drawn up above the arch, so the wing swells there and the surface stays smooth
    const lo=Math.max(sill,bo),sz=clamp(Math.min(sr,(t-lo)*.6),.02,sr),yS=t-sz,bar=(u,l,up)=>-(u<.45?l*((.45-u)/.45)**2:up*((u-.45)/.55)**2);let S;
    if(st.sect===2){const kk=clamp((yS-lo)/.3,.25,1);S=[0,.05,.13,.25,.38,.52,.68,.84,1].map((u,i)=>[bar(u,.05*kk,.03*kk)-(i?0:.055),lerp(lo,yS,u)]);const o=S[8][0];for(let i=1;i<=4;i++){const a=i/4*Math.PI/2;S.push([o-sz*(1-Math.cos(a)),t-sz*(1-Math.sin(a))])}}
    else{S=st.sect===0?[[-.075,sill],[-.024,sill+.03],[-.014,sill+.13],[-.004,sill+.2],[.002,sill+.32],[-.002,c-.05],[.004,c-.012],[.002,c+.004],[-.016,c+.022],[-.03,t-.036],[-.042,t-.014],[-.062,t-.003],[-.09,t]]
      :[[-.05,sill],[-.012,sill+.02],[-.006,sill+.12],[0,sill+.25],[0,sill+.4],[0,c-.05],[.004,c-.014],[.004,c+.002],[-.012,c+.014],[-.014,t-.03],[-.022,t-.01],[-.036,t-.002],[-.06,t]];
      const B=st.sect?.016:.03,yc=c-.05;S=S.map(([o,y],i)=>{const Y=i<5&&lo>sill?lerp(lo,yc,(y-sill)/(yc-sill)):y;return[o+bar((Y-sill)/(t-sill),B*1.3,B),Y]})}
    const r=S.map(([o,y],i)=>{let Y=y;if(Y<bo)Y=Math.min(bo+i*.003,t-.02+i*.001);return[w+o+(i<6?lip:0),Y]}),X=r.at(-1)[0];for(const k of hi?[.93,.86,.8,.74,.7,.64,.6,.55,.5,.45,.4,.35,.3,.25,.2,.15,.1,.05,0]:[.93,.86,.74,.7,.64,.6,.4,.2,0])r.push([X*k,deckY(X*k,z)]);return r};
  const half=Z.map(z=>sect(z)),nS=half[0].length,row=i=>{const r=half[i];return[...r.map(q=>[-q[0],q[1],Z[i]]),...r.slice(0,-1).reverse().map(q=>[q[0],q[1],Z[i]])]},rows=Z.map((z,i)=>row(i)),nR=rows[0].length;
  const inCab=i=>{const z=(Z[i]+Z[i+1])/2;return z>b.zb+.1&&z<b.zc-b.cb-.06};
  const inBed=i=>{const z=(Z[i]+Z[i+1])/2;return s.bed&&z>s.bed[0]&&z<s.bed[1]};
  {const p=[],ix=[];for(const r of rows)for(const q of r)p.push(q[0],q[1],def(...q));for(let i=0;i<rows.length-1;i++)for(let j=0;j<nR-1;j++){if(inCab(i)&&j>=12&&j<nR-13||inBed(i)&&j>=14&&j<nR-15)continue;const a=i*nR+j,d=a+nR;ix.push(a,d,a+1,a+1,d,d+1)}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(ix);g.computeVertexNormals();
    // bonnet, roof line and boot are mirrors for the sun: even out their normals so the highlight runs clean across them
    {const N=g.attributes.normal.array,nr=rows.length,at=(i,j)=>(i*nR+j)*3;for(let it=0;it<(hi?7:1);it++){const M=N.slice();for(let i=0;i<nr;i++)for(let j=10;j<nR-10;j++){const o=at(i,j);if(!(M[o]||M[o+1]||M[o+2])||M[o+1]<.3)continue;let x=M[o]*2,y=M[o+1]*2,z=M[o+2]*2;
        for(const[a,c]of[[i-1,j],[i+1,j],[i,j-1],[i,j+1]]){if(a<0||a>=nr)continue;const q=at(a,c);if(M[q+1]<.3)continue;x+=M[q];y+=M[q+1];z+=M[q+2]}const l=Math.hypot(x,y,z)||1;N[o]=x/l;N[o+1]=y/l;N[o+2]=z/l}}}
    out.paint.push(g)}
  both(e=>{const r=rows[e>0?rows.length-1:0].slice(0,nS);grid('paint',nS-1,hi?14:5,(u,v,i)=>[r[i][0]*(1-2*v),r[i][1],h*e],[0,0,e])});
  // the load bed: walls, floor and wheel boxes inside, a rail round the edge, a hoop behind the cabin
  if(s.bed){let i0=0;while(!inBed(i0))i0++;let i1=i0;while(inBed(i1))i1++;const fy=.79,z0=Z[i0],z1=Z[i1],xw=half[(i0+i1)>>1][14][0],n=i1-i0,C='#26282b';
    both(x=>{grid('paint',n,2,(u,v,i,j)=>{const r=half[i0+i];return[x*r[14][0],lerp(r[14][1],fy,v),Z[i0+i]]},[-x,0,0]);grid('dark',n,3,(u,v,i,j)=>{const r=half[i0+i],a=[r[11],r[12],r[13],r[14]][j];return[x*a[0],a[1]+[.004,.012,.012,.004][j],Z[i0+i]]},[0,1,0],'#17181a');
      box('dark',.2,.17,.86,x*(xw-.1),fy+.075,ax[1],C)});
    for(const[z,d]of[[z0,1],[z1,-1]])grid('paint',2,2,(u,v)=>[(u*2-1)*xw,lerp(deckY(0,z)-.002,fy,v),z],[0,0,d]);box('dark',xw*2,.02,z1-z0,0,fy,(z0+z1)/2,C);if(hi)for(let i=0;i<9;i++)box('dark',.07,.014,z1-z0-.04,(i-4)*.155,fy+.014,(z0+z1)/2,'#33363a');
    const hz=z1-.1,hy=b.hh+.04;both(x=>{tube('dark',.032,hy-1.1,x*(xw-.02),(hy+1.1)/2,hz,'#111214',12,'y');add('dark',new T.CylinderGeometry(.026,.026,.86,10).rotateX(1.02).translate(x*(xw-.02),1.37,hz-.38),'#111214')});tube('dark',.032,xw*2-.0,0,hy,hz,'#111214',12,'x');for(const x of[-.42,-.14,.14,.42]){tube('dark',.075,.07,x,hy+.09,hz+.02,'#101112',16);tube('front',.062,.03,x,hy+.09,hz+.056)}}
  // inner wings
  for(const a of ax){const g=new T.CylinderGeometry(ar*.995,ar*.995,W*.95,hi?28:10,1,false);g.rotateZ(Math.PI/2);g.translate(0,wr,a);const p=g.attributes.position;for(let i=0;i<p.count;i++)p.setY(i,clamp(p.getY(i),wr*.8,topAt(p.getZ(i))-.05));add('dark',g,'#0a0a0b')}
  box('dark',W*.86,.1,L*.92,0,sill+.02,0,'#0d0e0f');
  // ---- cabin
  const zm=(b.zc+b.zb)/2,zl=(b.zc-b.zb)/2,taper=z=>1-st.tp*((z-zm)/zl)**2;
  const side=(zb,zt,v)=>{const z=lerp(zb,zt,v);return[lerp(Math.min(b.bw,hwAt(zb)-.07),b.tw,v)*taper(z)+st.bulge*Math.sin(v*Math.PI),lerp(Math.min(b.by,topAt(zb)+.0),b.hh,v),z]};
  const F=[b.zc-b.cb,b.zh-b.hb],B=[b.zb+b.rb,b.zr+b.rb*.6],E=[[...F]];for(const w of b.win)E.push([w[0],w[2]],[w[1],w[3]]);E.push([...B]);const v0=.05,v1=st.v1||.93,nv=hi?7:2;
  if(!open)both(x=>{const q=(A,C,m,vA,vB,o,c,n=hi?5:1)=>grid(m,n,nv,(u,v)=>{const V=lerp(vA,vB,v),p=side(lerp(A[0],C[0],u),lerp(A[1],C[1],u),V);return[x*(p[0]+o),p[1],p[2]]},[x,.2,0],c);
    for(let i=0;i<E.length-1;i++){const A=E[i],C=E[i+1];if(i%2===0){const mid=i>0&&i<E.length-2;q(A,C,mid?'dark':'paint',0,1,0,mid?'#0c0d0e':null)}
      else{const S=(d,t,V)=>[lerp(d[0],t[0],V),lerp(d[1],t[1],V)],k=.026/Math.abs(A[0]-C[0]||1),kt=.026/Math.max(.05,Math.abs(A[1]-C[1])),A2=[lerp(A[0],C[0],k),lerp(A[1],C[1],kt)],C2=[lerp(C[0],A[0],k),lerp(C[1],A[1],kt)],R='#0b0c0d';
        q(A,C,'paint',v1,1,0);q([lerp(A[0],A2[0],.4),lerp(A[1],A2[1],.4)],[lerp(C[0],C2[0],.4),lerp(C[1],C2[1],.4)],'glass',v0,v1,-.005);q(A,A2,'dark',v0,v1,.004,R,1);q(C2,C,'dark',v0,v1,.004,R,1);q(A,C,'dark',v1-.045,v1,.004,R);q(A,C,st.brt?'chrome':'dark',-.01,v0+.012,.007,st.brt?'#c9cdd0':R);if(f0==='lux')q(A,C,'chrome',v1-.004,v1+.018,.006,'#c9cdd0');if(s.tint&&i>1)q(A,C,'dark',v0,v1,-.03,'#050607')}}});
  const roofX=[1,.975,.93,.8,.5,0,-.5,-.8,-.93,-.975,-1],roofY=[0,.012,.022,.045,.8,1,.8,.045,.022,.012,0].map((v,i)=>[0,.013,.022,b.crown*.55,b.crown*.86,b.crown,b.crown*.86,b.crown*.55,.022,.013,0][i]);
  const front=x=>b.zh-b.hb*x*x+.012,rear=x=>b.zr+b.rb*.6*x*x-.012;
  if(!open)grid('paint',hi?18:4,10,(u,v,i,j)=>{const x=roofX[j],z=lerp(rear(x),front(x),u),k=2*u-1;return[x*b.tw*taper(z),b.hh+roofY[j]*(1-.55*k**6)+st.rc*(1-k*k),z]},[0,1,0]);
  const topY=x=>b.hh+[.45].map(k=>{const a=Math.abs(x);return(a>.8?lerp(b.crown*.55,0,(a-.8)/.2):lerp(b.crown,b.crown*.55,(a/.8)**2))*k})[0];
  const screen=(zb,cb,zt,ct,yB,mg,m2,c2,e,bul)=>{const nu=hi?20:6,nw=hi?12:4,U=[0,mg[0],...Array.from({length:nu-3},(_,i)=>lerp(mg[0],1-mg[0],(i+1)/(nu-2))),1-mg[0],1],V=[0,mg[1],...Array.from({length:nw-3},(_,i)=>lerp(mg[1],1-mg[2],(i+1)/(nw-2))),1-mg[2],1];
    const P=(u,v)=>{const x=u*2-1,E1=side(zb-e*cb,zt-e*ct,v),E0=side(zb-e*cb,zt-e*ct,0),k=x**6,y0=lerp(yB(x*E0[0],zb),E0[1],k),y=lerp(y0,topY(x),v),z=lerp(zb-e*cb*x*x,zt-e*ct*x*x,v)+e*bul*Math.sin(v*Math.PI)*(1-k);return[x*(E1[0]+.003),y,z]};
    const edge=(i,j)=>i===0||i===nu-1||j===0||j===nw-1;grid('glass',nu,nw,(u,v,i,j)=>P(U[i],V[j]),[0,.5,e],null,(i,j)=>!edge(i,j));grid(m2,nu,nw,(u,v,i,j)=>P(U[i],V[j]),[0,.5,e],c2,edge);return P};
  const wsP=screen(b.zc,b.cb,b.zh,b.hb,(x,z)=>deckY(x,z)-.004,[.022,.05,.045],'dark','#0b0c0d',1,st.ws);
  const rsP=!open&&screen(b.zb,b.rb,b.zr,b.rb*.6,(x,z)=>deckY(x,z)-.004,b.back,saloon?'dark':'paint',saloon?'#0b0c0d':null,-1,st.rs);
  if(open)openTop();
  if(s.tint){const n=hi?8:3;grid('dark',n,n,(u,v)=>{const p=rsP(.04+u*.92,.04+v*.9);return[p[0]*.98,p[1]-.02,p[2]+.03]},[0,.5,-1],'#050607')}
  function openTop(){const iw=b.bw-.07,z0=Z[Z.findIndex((z,i)=>inCab(i))],zz=Z.filter((z,i)=>i&&(inCab(i)||inCab(i-1))),z1=zz.at(-1);
    // padded rail along the doors, windscreen posts and header, stubs of the wound-down windows
    both(x=>{grid('dark',zz.length-1,4,(u,v,i,j)=>{const z=zz[i],r=half[Z.indexOf(z)],X=r[12][0],Y=r[12][1];return[x*[X+.004,X-.03,lerp(X,iw,.65),iw,iw][j],[Y+.002,Y+.02,Y+.022,Y+.004,Y-.3][j],z]},[-x*.2,1,0],st.T1);
      grid('paint',3,hi?7:3,(u,v,i)=>{const p=side(lerp(b.zc-b.cb,b.zc-b.cb-.075,u),lerp(b.zh-b.hb,b.zh-b.hb-.055,u),v);return[x*(p[0]+.012-Math.abs(u-.5)*.024),p[1],p[2]]},[x,.2,0]);
      grid('glass',4,2,(u,v)=>{const z=lerp(b.zc-b.cb-.1,-.52,u),k=.075*Math.sin(Math.min(1,u*1.15)*Math.PI);return[x*(iw+.03),b.by+.01+v*Math.max(0,k),z]},[x,0,0])});
    grid('paint',hi?18:6,4,(u,v,i,j)=>{const x=u*2-1,o=[[.012,-.02],[.0,.014],[-.035,.018],[-.05,-.004],[-.03,-.026]][j];return[x*(b.tw+.012)*taper(b.zh),topY(x)+o[1],b.zh-b.hb*x*x+o[0]]},[0,1,.1]);
    // folded roof behind the seats, two hoops
    grid('dark',hi?20:7,hi?10:4,(u,v)=>{const x=u*2-1,w=lerp(hwAt(b.zb)-.12,hwAt(b.zb-.4)-.2,v),e=1-Math.pow(Math.abs(x),6),z=b.zb+.17-v*.52;return[x*w,topAt(z)+crown-.02+(.095*Math.sin(Math.PI*Math.pow(v,.72))+(hi?.008*Math.sin(v*20):0))*e,z]},[0,1,0],'#20242a');box('dark',iw*2,.34,.03,0,b.by-.16,z0+.03,'#17181a');
    both(x=>{const g=new T.TorusGeometry(.17,.02,8,hi?20:8,Math.PI);g.translate(x*.35,b.by+.09,b.zb+.2);add('chrome',g,'#c9ced1');box('dark',.3,.2,.012,x*.35,b.by+.12,b.zb+.2,'#0e0f10')});
    if(!hi){box('dark',iw*2,.04,z1-z0,0,sill+.12,(z0+z1)/2,'#141314');both(x=>{box('dark',.48,.62,.14,x*.35,.72,-.6,st.T1,-.2);box('dark',.48,.16,.5,x*.35,.42,-.3,st.T1)});box('dark',iw*2,.2,.36,0,b.by-.11,z1-.1,'#1a1a1b')}}
  if(!hi){for(const a of ax)both(x=>{tube('dark',wr,s.ww,x*(W/2-s.ww/2),wr,a,'#19191a',14,'x');tube('chrome',wr*.62,s.ww+.01,x*(W/2-s.ww/2),wr,a,'#8f9396',10,'x')})}
  // ---- outside, shared
  const plate=(y,z)=>{const e=Math.sign(z),g=new T.PlaneGeometry(.52,.112);if(e<0)g.rotateY(Math.PI);g.translate(0,y,def(0,y,z));if(hi)out.plate.push(g)};
  const fz=h,K='#131415',ty=topAt(h-.05),fw=hwAt(h-.12);
  // lamps, grilles and intakes laid on the real surface: they wrap round the corners and up over the wings.
  // lo and up give the edges at t = 0..1 between x0 and x1
  const skin=(x,y,e)=>{const ok=z=>hwAt(z*e)-.004>=x&&deckY(x,z*e)>=y;if(ok(h))return h;let a=h-1.3,c=h;for(let i=0;i<15;i++){const m=(a+c)/2;ok(m)?a=m:c=m}return a};
  const band=(m,x0,x1,lo,up,e,off,d,c,n=hi?14:5)=>{const L0=typeof lo==='function'?lo:()=>lo,U0=typeof up==='function'?up:()=>up,ny=hi?3:1,p=[],uv=[],lit=m==='front'||m==='rear',hm=(U0(.5)-L0(.5))/2||.01,xm=(x0+x1)/2;
    const pt=(t,v,o)=>{const x=lerp(x0,x1,t),y=lerp(L0(t),U0(t),v),z=skin(Math.abs(x),y,e),k=clamp((h-z)/.16);const X=x+Math.sign(x)*o*k*.8,Y=y+o*clamp((y-topAt(h*e))/.06)*.8;return[X,Y,def(x,y,e*(z+o*(1-k*.45))),(x-xm)/hm,v*2-1]};
    const quad=(A,B,C,D,dir)=>{const u=[B[0]-A[0],B[1]-A[1],B[2]-A[2]],w=[D[0]-A[0],D[1]-A[1],D[2]-A[2]],nn=[u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]];const l=nn[0]*dir[0]+nn[1]*dir[1]+nn[2]*dir[2]<0?[A,D,C,A,C,B]:[A,B,C,A,C,D];for(const q of l){p.push(q[0],q[1],q[2]);uv.push(q[3],q[4])}};
    for(let i=0;i<n;i++){const a=i/n,q=(i+1)/n;for(let j=0;j<ny;j++)quad(pt(a,j/ny,off),pt(q,j/ny,off),pt(q,(j+1)/ny,off),pt(a,(j+1)/ny,off),[Math.sign(xm)*.6,.3,e]);quad(pt(a,1,off),pt(q,1,off),pt(q,1,off-d),pt(a,1,off-d),[0,1,0]);quad(pt(a,0,off),pt(q,0,off),pt(q,0,off-d),pt(a,0,off-d),[0,-1,0])}
    const o=Math.sign(x1-x0);for(const[t,dx]of[[0,-o],[1,o]])quad(pt(t,0,off),pt(t,1,off),pt(t,1,off-d),pt(t,0,off-d),[dx,0,0]);
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));if(lit){g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.userData.lit=true}g.computeVertexNormals();return add(m,g,c)};
  const li=(a,c)=>t=>lerp(a,c,t),lipB=(d,k2)=>grid('paint',hi?20:4,4,(u,v,i,j)=>{const x=(u*2-1)*(hwAt(-h+.12)-.05-cr*.75),o=[[.2,.0],[.11,.018],[.03,.034],[.005,.026],[.03,-.012]][j],k=1-Math.pow(Math.abs(u*2-1),8);return[x,deckY(x,-h+.12+o[0])+o[1]*k*k2-(j===4?.01:0),-h+o[0]+d]},[0,1,-.4]);
  const side1=(m,y,w,o,c,z0=ax[0]-ar-.03,z1=ax[1]+ar+.03)=>strip(m,z0,z1,[[-.004,y-w],[o*.8,y-w*.7],[o,y],[o*.8,y+w*.7],[-.004,y+w]],c);
  const skirt=c=>strip(c?'dark':'paint',ax[0]-ar-.01,ax[1]+ar+.01,[[-.06,sill-.03],[.0,sill-.028],[.016,sill+.0],[.01,sill+.05],[-.02,sill+.08]],c);
  if(f0==='sov'){
    const y0=sill,B=e=>{wrapE('chrome',[[-.03,y0+.17],[.05,y0+.172],[.078,y0+.19],[.084,y0+.225],[.078,y0+.26],[.05,y0+.278],[-.03,y0+.28]],.3,e,'#c4c9cc');wrapE('dark',[[.082,y0+.205],[.094,y0+.21],[.094,y0+.24],[.082,y0+.245]],.29,e,K);both(x=>tile('dark',.05,.13,x*.42,y0+.225,e*(fz+.1),.05,K,.015))};B(1);B(-1);
    const lo=y0+.31,hi1=ty-.03,gy=(lo+hi1)/2,gh=hi1-lo;tile('chrome',fw*2-.05,gh+.02,0,gy,fz+.006,.03,'#c4c9cc',.02);tile('dark',fw*2-.075,gh-.006,0,gy,fz+.011,.03,'#0b0c0d',.016);
    const gw=(fw-.44)*2;for(let i=0,n=hi?17:7;i<n;i++)tile('chrome',.012,gh-.03,(i/(n-1)-.5)*gw,gy,fz+.022,.016,'#aeb4b7',.004);tile('chrome',gw+.02,.02,0,gy,fz+.026,.016,'#c9ced1',.006);tile('chrome',.1,.075,0,gy,fz+.034,.016,'#d5d9db',.014);tile('dark',.082,.058,0,gy,fz+.037,.016,'#8f1f2c',.01);
    both(x=>{tile('chrome',.31,gh-.02,x*(fw-.255),gy,fz+.018,.02,'#c4c9cc',.022);tile('front',.285,gh-.045,x*(fw-.255),gy,fz+.024,.02,null,.016);tile('dark',.075,gh-.02,x*(fw-.055),gy,fz+.016,.02,'#d9740f',.012);tile('front',.12,.045,x*(fw-.3),y0+.09,fz+.02,.03,null,.012);
      const ry=topAt(-h+.05)-.14,rx=x*(fw-.2);tile('chrome',.36,.22,rx,ry,-fz-.006,.03,'#c4c9cc',.018);tile('rear',.2,.195,rx+x*.066,ry,-fz-.014,.02,null,.012);tile('dark',.13,.095,rx-x*.105,ry+.05,-fz-.014,.02,'#d8730e',.01);tile('chrome',.13,.09,rx-x*.105,ry-.052,-fz-.014,.02,'#d6d9db',.01)});
    const ry=topAt(-h+.05)-.13;tile('dark',.62,.16,0,ry,-fz-.004,.02,'#101112',.015);plate(ry-.012,-fz-.01);tile('chrome',.6,.016,0,ry+.075,-fz-.012,.02,'#c9cdd0',.006);plate(y0+.225,fz+.112);tube('chrome',.027,.12,.42,y0+.02,-fz-.02,'#b0b4b7',16);tube('dark',.02,.125,.42,y0+.02,-fz-.024,'#060606',14);
    side1('chrome',.63,.011,.014,'#c4c9cc');side1('chrome',.63,.011,.014,'#c4c9cc',h-.12,ax[0]+ar+.03);side1('chrome',.63,.011,.014,'#c4c9cc',ax[1]-ar-.03,-h+.12);skirt(K);
    // rain gutters
    if(hi)both(x=>box('chrome',.014,.014,b.zh-b.zr-.1,x*(b.tw*.985),b.hh+.004,(b.zh+b.zr)/2,'#b9bec1'));lipB(.012,.5);
  }else if(f0==='lux'){
    const y0=sill,g0=y0+.17,g1=ty-.085,wd=t=>.34,sh=(k,a)=>t=>lerp(g0-a,g0-a+.0,t)+(k?0:0);
    // upright grille in a heavy bright frame
    band('chrome',-.4,.4,t=>g0-.03+.05*Math.pow(Math.abs(t*2-1),3),t=>g1+.028-.02*Math.pow(Math.abs(t*2-1),4),1,.03,.06,'#cfd4d7',hi?26:8);band('dark',-.365,.365,t=>g0+.05*Math.pow(Math.abs(t*2-1),3),t=>g1-.02*Math.pow(Math.abs(t*2-1),4),1,.036,.05,'#060708',hi?26:8);
    for(let i=0,n=hi?8:3;i<n;i++){const y=lerp(g0+.05,g1-.035,i/(n-1));band('chrome',-.35,.35,y-.006,y+.006,1,.046,.012,'#b4babd',hi?18:6)}tube('chrome',.05,.014,0,(g0+g1)/2+.02,fz+.055,'#dfe3e5');tube('dark',.04,.016,0,(g0+g1)/2+.02,fz+.056,'#8f1f2c');
    both(x=>{const X=(a)=>x*a;band('dark',X(.45),X(.9),li(.565,.655),li(.69,.75),1,.006,.04,'#0a0b0c');band('front',X(.475),X(.86),li(.605,.672),li(.67,.728),1,.012,.02);band('front',X(.465),X(.875),li(.578,.658),li(.59,.666),1,.014,.02);band('chrome',X(.45),X(.9),li(.69,.75),li(.697,.756),1,.012,.02,'#c9ced1');
      band('dark',X(.44),X(.83),li(y0+.07,y0+.1),li(y0+.2,y0+.25),1,.008,.04,'#0a0b0c');band('chrome',X(.44),X(.84),li(y0+.105,y0+.135),li(y0+.12,y0+.15),1,.018,.02,'#c9ced1');
      const r0=topAt(-h)-.02;band('dark',X(.3),X(.9),li(r0-.115,r0-.085),li(r0+.0,r0+.045),-1,.004,.04,'#0b0708');band('rear',X(.32),X(.885),li(r0-.1,r0-.072),li(r0-.012,r0+.03),-1,.01,.02);band('chrome',X(.335),X(.6),li(r0-.068,r0-.058),li(r0-.052,r0-.042),-1,.015,.012,'#d6d9db');
      band('dark',X(.37),X(.72),y0+.05,y0+.15,-1,.03,.05,'#0a0a0b');band('chrome',X(.36),X(.73),y0+.14,y0+.16,-1,.036,.05,'#c9ced1');band('chrome',X(.36),X(.73),y0+.04,y0+.056,-1,.036,.05,'#c9ced1');band('dark',X(.72),X(.86),y0+.3,y0+.33,-1,.008,.02,'#8f1720')});
    band('dark',-.4,.4,y0+.05,y0+.13,1,.008,.04,'#0b0c0d');wrapE('chrome',[[-.01,y0+.012],[.026,y0+.016],[.028,y0+.028],[-.01,y0+.034]],.3,1,'#c9ced1');
    const r0=topAt(-h)-.02;band('chrome',-.32,.32,r0-.066,r0-.05,-1,.012,.02,'#d5d9db');tube('chrome',.045,.014,0,r0+.0,-fz-.01,'#dfe2e4');band('dark',-.36,.36,y0+.04,y0+.13,-1,.012,.04,K);tile('dark',.6,.14,0,.6,-fz-.004,.02,'#101112',.02);plate(.6,-fz-.012);plate(y0+.105,fz+.034);
    side1('chrome',y0+.1,.013,.02,'#c9ced1');skirt();lipB(.012,.7);
  }else if(f0==='hyb'){
    const y0=sill;both(x=>{const X=a=>x*a;band('dark',X(.33),X(.85),t=>lerp(.505,.655,t**1.3),t=>lerp(.555,.765,t**1.1),1,.005,.04,'#0a0b0c');band('front',X(.4),X(.8),t=>lerp(.534,.648,t**1.3),t=>lerp(.565,.725,t**1.1),1,.011,.02);band('front',X(.35),X(.835),t=>lerp(.512,.66,t**1.3),t=>lerp(.521,.672,t**1.3),1,.013,.02);
      band('dark',X(.6),X(.86),li(y0+.08,y0+.13),li(y0+.2,y0+.31),1,.006,.04,'#0b0c0d');band('front',X(.655),X(.76),li(y0+.13,y0+.15),li(y0+.165,y0+.185),1,.014,.02);
      const r0=topAt(-h);band('dark',X(.4),X(.86),t=>lerp(r0-.07,r0-.33,t**2),li(r0+.0,r0+.03),-1,.004,.04,'#0b0708');band('rear',X(.42),X(.85),t=>lerp(r0-.055,r0-.31,t**2),t=>lerp(r0-.02,r0+.015,t),-1,.01,.02);band('chrome',X(.5),X(.66),li(r0-.062,r0-.075),li(r0-.044,r0-.05),-1,.016,.012,'#d6d9db');band('dark',X(.62),X(.84),y0+.2,y0+.23,-1,.01,.02,'#a01a24')});
    band('dark',-.58,.58,t=>y0+.05+.05*Math.abs(t*2-1)**2,t=>y0+.225-.05*Math.abs(t*2-1)**3,1,.006,.05,'#090a0b',hi?24:8);for(let i=0;i<(hi?4:0);i++)band('dark',-.5,.5,y0+.085+i*.033,y0+.095+i*.033,1,.014,.012,'#2c2f32',18);
    band('dark',-.33,.33,.505,.53,1,.004,.03,'#0a0b0c');tube('chrome',.042,.014,0,.53,fz+.012,'#dfe3e5');tube('dark',.033,.016,0,.53,fz+.013,'#1f6f8b');wrapE('dark',[[-.02,y0+.0],[.03,y0-.002],[.036,y0+.016],[-.01,y0+.03]],.4,1,K);
    const r0=topAt(-h);band('dark',-.42,.42,r0-.05,r0-.024,-1,.006,.03,'#0b0c0d');band('chrome',-.4,.4,r0-.062,r0-.054,-1,.012,.02,'#cfd3d6');tube('chrome',.04,.014,0,r0-.005,-fz-.008,'#dfe2e4');tile('dark',.6,.14,0,.7,-fz-.004,.02,'#101112',.02);plate(.7,-fz-.012);plate(y0+.25,fz+.022);
    band('dark',-.62,.62,y0+.02,y0+.15,-1,.01,.05,K,hi?20:6);skirt(K);
    // glass-top spoiler
    const sp=(d,y)=>grid('paint',hi?16:4,3,(u,v,i,j)=>{const x=u*2-1,q=[[0,.012],[-.1,.02],[-.19,.0],[-.17,-.022]][j];return[x*(b.tw-.03),b.hh+q[1]+.01*(1-x*x)+y,b.zr+.05+q[0]+d*x*x]},[0,1,-.2]);sp(.1,.012);
  }else if(f0==='van'){
    const y0=sill;wrapE('dark',[[-.03,y0-.02],[.05,y0-.018],[.075,y0+.02],[.085,y0+.16],[.07,y0+.225],[-.02,y0+.24]],.5,1,'#26292b');wrapE('dark',[[-.03,y0-.02],[.06,y0-.018],[.1,y0+.02],[.1,y0+.17],[.08,y0+.19],[-.02,y0+.2]],.3,-1,'#26292b');
    band('dark',-.52,.52,.57,.735,1,.006,.04,'#0a0b0c',hi?18:6);for(let i=0;i<3;i++)band('chrome',-.5,.5,.598+i*.045,.61+i*.045,1,.016,.014,i===1?'#c9ced1':'#5e6366',hi?14:5);tube('chrome',.05,.014,0,.655,fz+.034,'#dfe3e5');tube('dark',.04,.016,0,.655,fz+.035,'#8f1f2c');
    tile('dark',.95,.1,0,y0+.07,fz+.09,.04,'#0b0c0d',.03);
    both(x=>{const X=a=>x*a;band('dark',X(.535),X(.955),li(.575,.68),t=>lerp(.745,1.0,t**1.2),1,.005,.04,'#0b0c0d');band('front',X(.55),X(.87),li(.59,.67),t=>lerp(.73,.9,t**1.1),1,.011,.02);band('dark',X(.88),X(.945),li(.675,.69),t=>lerp(.905,.97,t),1,.011,.02,'#d9740f');tile('front',.15,.05,x*(fw-.2),y0+.1,fz+.09,.03,null,.02);
      const R2=x*(fw-.04),ry=.93;tile('dark',.13,.56,R2,ry,-fz-.004,.04,'#0b0c0d',.03);tile('rear',.11,.3,R2,ry+.1,-fz-.014,.03,null,.02);tile('dark',.11,.1,R2,ry-.115,-fz-.014,.03,'#d8730e',.012);tile('chrome',.11,.07,R2,ry-.215,-fz-.014,.03,'#d6d9db',.012);tile('rear',.2,.03,x*(fw-.2),y0+.1,-fz-.098,.03,null,.01)});
    tile('dark',.014,.62,0,.83,-fz-.002,.02,'#0b0c0d',.004);box('dark',.045,.86,.02,0,1.7,b.zb+.015,'#0c0d0e');tile('dark',.6,.15,-.36,.75,-fz-.004,.02,'#101112',.02);{const g=new T.PlaneGeometry(.52,.112);g.rotateY(Math.PI);g.translate(-.36,.75,-fz-.012);if(hi)out.plate.push(g)}plate(y0+.13,fz+.1);
    // rubbing strip, painted stripe, sliding door rail
    for(const[a,c]of[[ax[0]-ar-.05,ax[1]+ar+.05],[ax[1]-ar-.05,-h+.2]]){side1('dark',.62,.045,.02,'#26292b',a,c);side1('dark',.94,.028,.006,'#b3122f',a,c);side1('dark',.89,.009,.006,'#b3122f',a,c)}side1('dark',1.1,.014,.012,'#1b1d1f',-.55,-h+.35);
    side1('dark',.94,.028,.006,'#b3122f',h-.62,ax[0]+ar+.05);strip('dark',ax[0]-ar-.05,ax[1]+ar+.05,[[-.06,sill-.05],[.0,sill-.045],[.012,sill+.02],[-.02,sill+.06]],K);
    if(hi){box('paint',.62,.05,.7,0,b.hh+b.crown+.015,-.7);box('dark',.5,.012,.56,0,b.hh+b.crown+.045,-.7,'#2b2e31');for(const z of[1.35,-.05,-1.2])box('paint',b.tw*1.1,.014,.03,0,b.hh+b.crown*.97,z-.3)}
  }else if(f0==='low'){
    const y0=sill;both(x=>{const X=a=>x*a;
      // slim lamps lying along the wings, deep intakes below
      band('dark',X(.4),X(.94),t=>lerp(.405,.585,t),t=>lerp(.425,.65,t**.9),1,.005,.03,'#08090a');band('front',X(.44),X(.92),t=>lerp(.422,.588,t),t=>lerp(.432,.604,t),1,.011,.015);for(let i=0;i<3;i++)band('front',X(.6+i*.095),X(.655+i*.095),li(.494+i*.034,.508+i*.034),li(.516+i*.038,.54+i*.038),1,.011,.015);
      band('dark',X(.24),X(.86),t=>lerp(y0+.075,y0+.095,t),t=>lerp(y0+.14,y0+.225,t**.8),1,.02,.05,'#07080a');if(hi)band('dark',X(.28),X(.83),t=>lerp(y0+.104,y0+.15,t),t=>lerp(y0+.112,y0+.16,t),1,.018,.012,'#3a3e42');
      const r0=topAt(-h);band('rear',X(.34),X(.87),t=>lerp(r0-.165,r0-.1,t),t=>lerp(r0-.148,r0-.076,t),-1,.016,.02);band('rear',X(.6),X(.85),t=>lerp(r0-.215,r0-.165,t),t=>lerp(r0-.2,r0-.145,t),-1,.016,.02);
      tube('chrome',.075,.16,x*.13,.575,-fz+.045,'#a9afb3',26);tube('dark',.062,.165,x*.13,.575,-fz+.041,'#070708',24);
      // side intake blade and sill wing
      strip('dark',ax[0]-ar-.02,ax[1]+ar+.02,[[-.09,y0-.02],[.03,y0-.02],[.045,y0-.004],[.03,y0+.012],[-.05,y0+.04]],'#101113')});
    band('dark',-.22,.22,y0+.035,y0+.075,1,.006,.03,'#07080a',6);wrapE('dark',[[-.06,y0-.012],[.035,y0-.014],[.05,y0-.004],[.03,y0+.012],[-.03,y0+.02]],.42,1,'#101113');
    const r0=topAt(-h);band('dark',-.86,.86,t=>r0-.36+.16*Math.abs(t*2-1)**4,t=>r0-.055,-1,.004,.05,'#0a0b0c',hi?28:8);for(let i=0;i<(hi?4:0);i++)band('dark',-.78,.78,r0-.1-i*.06-.004,r0-.1-i*.06+.004,-1,.01,.012,'#26292c',24);
    band('dark',-.72,.72,y0+.0,y0+.17,-1,.01,.05,'#0d0e0f',hi?24:8);for(let i=0;i<6;i++)box('dark',.018,.17,.36,(i-2.5)*.23,y0+.045,-fz+.1,'#0e0f10');tile('dark',.56,.13,0,y0+.265,-fz-.012,.02,'#101112',.02);plate(y0+.265,-fz-.022);
    // slats over the engine, and a wing on two posts
    for(let k=0;k<(hi?7:3);k++){const v=.1+k*(hi?.115:.26);grid('dark',hi?14:4,1,(u,w)=>{const p=rsP(.1+u*.8,v+w*.085);return[p[0],p[1]+.016+w*.02,p[2]]},[0,1,-.3],'#131416')}
    {const wy=r0+.2,g=new T.BoxGeometry(W*.88,.026,.27,10,1,1),p=g.attributes.position;for(let i=0;i<p.count;i++)p.setY(i,p.getY(i)-Math.pow(p.getX(i)/W,2)*.1);g.rotateX(.14);g.translate(0,wy,-h+.2);add('dark',g,'#0f1011');for(const x of[-.52,.52])box('dark',.025,.22,.16,x,wy-.12,-h+.24,'#0f1011')}
    if(hi)tile('chrome',.07,.05,0,.385,fz+.012,.02,'#d9b36a',.014);
  }else if(f0==='gt'){
    const y0=sill,r0=topAt(-h);
    // wide low mouth with a mesh, splitter, side ducts
    band('dark',-.62,.62,t=>y0+.07+.05*Math.abs(t*2-1)**3,t=>y0+.285-.07*Math.abs(t*2-1)**4,1,.006,.06,'#060708',hi?26:8);
    for(let i=0;i<(hi?5:2);i++){const y=y0+.105+i*(hi?.036:.08);band('dark',-.55+i*.01,.55-i*.01,y,y+.009,1,.012,.012,'#33373b',18)}if(hi)for(let i=0;i<15;i++){const x=(i-7)*.072;band('dark',x-.003,x+.003,y0+.085,y0+.265,1,.011,.012,'#26292c',2)}
    band('chrome',-.6,.6,t=>y0+.283-.07*Math.abs(t*2-1)**4,t=>y0+.294-.07*Math.abs(t*2-1)**4,1,.014,.02,'#3b3f43',hi?26:8);tile('chrome',.085,.055,0,y0+.345,fz+.012,.02,'#dfe3e5',.016);tile('dark',.066,.038,0,y0+.345,fz+.015,.02,'#b3122f',.01);
    wrapE('dark',[[-.06,y0-.02],[.045,y0-.022],[.075,y0-.008],[.055,y0+.008],[-.03,y0+.02]],.5,1,'#0d0e0f');
    both(x=>{const X=a=>x*a;
      // lamps: a blade of light over three small projectors
      band('dark',X(.42),X(.93),t=>lerp(.485,.585,t),t=>lerp(.545,.7,t**.85),1,.005,.03,'#07080a');band('front',X(.45),X(.915),t=>lerp(.533,.672,t**.85),t=>lerp(.541,.687,t**.85),1,.012,.015);for(let i=0;i<3;i++){const a=.52+i*.11;band('front',X(a),X(a+.075),li(.508+i*.021,.522+i*.021),li(.527+i*.03,.547+i*.03),1,.011,.015)}
      band('dark',X(.68),X(.93),t=>lerp(y0+.05,y0+.08,t),t=>lerp(y0+.17,y0+.26,t),1,.006,.05,'#07080a');band('front',X(.7),X(.9),t=>lerp(y0+.185,y0+.27,t),t=>lerp(y0+.193,y0+.28,t),1,.01,.012);
      // tail: thin hooked lamps joined by a bar
      band('dark',X(.02),X(.92),t=>lerp(r0-.155,r0-.13,t),t=>lerp(r0-.085,r0-.045,t),-1,.004,.04,'#0a0608');band('rear',X(.0),X(.9),t=>lerp(r0-.128,r0-.092,t),t=>lerp(r0-.112,r0-.07,t),-1,.012,.02);band('rear',X(.6),X(.87),t=>lerp(r0-.148,r0-.125,t),t=>lerp(r0-.137,r0-.111,t),-1,.012,.02);
      band('dark',X(.6),X(.88),y0+.2,y0+.3,-1,.008,.03,'#0b0c0d');band('rear',X(.64),X(.84),y0+.275,y0+.288,-1,.014,.02);
      for(const a of[.42,.55]){tube('chrome',.052,.14,X(a),y0+.115,-fz-.02,'#8f9599',24);tube('dark',.043,.145,X(a),y0+.115,-fz-.024,'#060607',22)}
      // vent behind the front wheel, sill blade
      strip('dark',ax[0]-ar-.02,ax[1]+ar+.02,[[-.09,y0-.02],[.03,y0-.02],[.05,y0-.006],[.032,y0+.012],[-.05,y0+.04]],'#0f1011');
      if(hi){for(let i=0;i<3;i++){const z=ax[0]-ar-.08-i*.055;grid('dark',1,3,(u,v)=>[x*(hwAt(z)+.006+u*.004),.42+v*.2+u*.0,z-.012-u*.025-v*.05],[x,0,0],'#08090a')}
        // two bonnet vents
        for(let i=0;i<4;i++)grid('dark',6,1,(u,v)=>{const X2=x*(.24+u*.2),z=ax[0]-.12-i*.055+v*.03-u*.05;return[X2,deckY(X2,z)+.004+v*.004,z]},[0,1,0],'#0a0b0c')}});
    band('dark',-.74,.74,y0-.01,y0+.2,-1,.008,.06,'#0c0d0e',hi?24:8);for(let i=0;i<(hi?7:3);i++)box('dark',.016,.15,.32,(i-(hi?3:1))*(hi?.13:.3),y0+.04,-fz+.08,'#101112');
    tile('dark',.56,.13,0,r0-.245,-fz-.006,.02,'#101112',.02);plate(r0-.245,-fz-.016);tile('chrome',.07,.045,0,r0-.05,-fz-.008,.02,'#d9dde0',.012);
    lipB(-.02,1.7);
    if(hi){// black roof insert
      grid('dark',12,8,(u,v)=>{const x=v*2-1,z=lerp(b.zr+.06,b.zh-.07,u),k=2*u-1;return[x*b.tw*.84,b.hh+b.crown*(1-.42*x*x)*(1-.55*k**6)+st.rc*(1-k*k)+.006,z]},[0,1,0],'#0c0d0f')}
  }else if(f0==='pod'){
    const y0=sill,r0=topAt(-h);
    band('dark',-.5,.5,t=>y0+.05+.04*Math.abs(t*2-1)**3,t=>y0+.2-.04*Math.abs(t*2-1)**3,1,.006,.05,'#08090a',hi?22:8);for(let i=0;i<(hi?3:1);i++)band('dark',-.44,.44,y0+.085+i*.034,y0+.094+i*.034,1,.012,.012,'#34383b',14);
    band('dark',-.32,.32,.555,.59,1,.004,.03,'#0a0b0c');tube('chrome',.045,.014,0,.573,fz+.012,'#dfe3e5');tube('dark',.036,.016,0,.573,fz+.013,'#b3122f');
    wrapE('dark',[[-.03,y0-.01],[.03,y0-.012],[.045,y0+.01],[.03,y0+.03],[-.02,y0+.04]],.45,1,K);wrapE('dark',[[-.03,y0-.01],[.03,y0-.012],[.045,y0+.02],[.035,y0+.15],[-.02,y0+.17]],.34,-1,K);
    both(x=>{const X=a=>x*a;
      // friendly round-cornered lamps with a light ring
      band('dark',X(.42),X(.8),t=>.6+.0*t-.075*Math.sqrt(1-(t*2-1)**2),t=>.62+.05*t+.085*Math.sqrt(1-(t*2-1)**2),1,.005,.04,'#08090a',hi?20:7);
      band('front',X(.445),X(.775),t=>.605-.06*Math.sqrt(Math.max(0,1-(t*2-1)**2)),t=>.615-.046*Math.sqrt(Math.max(0,1-(t*2-1)**2)),1,.012,.015,null,hi?18:6);band('front',X(.445),X(.775),t=>.615+.05*t+.058*Math.sqrt(Math.max(0,1-(t*2-1)**2)),t=>.625+.05*t+.07*Math.sqrt(Math.max(0,1-(t*2-1)**2)),1,.012,.015,null,hi?18:6);
      band('front',X(.54),X(.68),t=>.625-.03*Math.sqrt(Math.max(0,1-(t*2-1)**2)),t=>.645+.035*Math.sqrt(Math.max(0,1-(t*2-1)**2)),1,.013,.015,null,hi?12:4);
      band('dark',X(.56),X(.8),y0+.06,y0+.19,1,.007,.04,'#0a0b0c');band('front',X(.62),X(.74),y0+.11,y0+.135,1,.014,.02);
      const q=r0-.2;band('dark',X(.48),X(.82),q-.1,q+.1,-1,.004,.04,'#0b0708');band('rear',X(.5),X(.8),q+.045,q+.085,-1,.012,.02);band('rear',X(.5),X(.8),q-.085,q-.045,-1,.012,.02);band('rear',X(.72),X(.8),q-.05,q+.05,-1,.012,.02);band('chrome',X(.53),X(.68),q-.02,q+.02,-1,.012,.015,'#d6d9db');
      tube('chrome',.036,.12,X(.075),y0+.07,-fz-.03,'#a7adb1',20);tube('dark',.029,.125,X(.075),y0+.07,-fz-.034,'#060607',18);
      // dark wheel arch trims
      for(const a of ax){const n=hi?20:7;grid('dark',n,4,(u,v,i,j)=>{const[o,r]=[[-.02,0],[.018,.0],[.024,.012],[.018,.042],[-.01,.05]][j],t=lerp(-.05,Math.PI+.05,i/n),R2=ar-.008+r,y=wr+Math.sin(t)*R2,z=a+Math.cos(t)*R2;return[x*(hwAt(z)+o),y,z]},[x,.3,0],K)}});
    skirt(K);tile('dark',.6,.14,0,r0-.2,-fz-.004,.02,'#101112',.02);plate(r0-.2,-fz-.012);plate(y0+.125,fz+.024);
    // spoiler over the hatch
    grid('paint',hi?16:4,3,(u,v,i,j)=>{const x=u*2-1,q=[[.02,.016],[-.1,.026],[-.2,.012],[-.18,-.012]][j];return[x*(b.tw-.02),b.hh+q[1]+.012*(1-x*x),b.zr+.03+q[0]+.03*x*x]},[0,1,-.2]);tile('rear',.3,.016,0,b.hh+.004,b.zr-.165,.02,null,.006);
    if(hi){for(const x of[-.16,.16])grid('dark',1,8,(u,v)=>{const z=lerp(b.zc-.1,h-.12,v),X2=x+(u-.5)*.07;return[X2,deckY(X2,z)+.004,z]},[0,1,0],'#f4f1ea')}
  }else if(f0==='era'){
    // a big saloon of the nineties: flush lamps, amber corners, grey lower body, a light bar across the tail
    const y0=sill,G='#3d4043',r0=topAt(-h);for(const e of[1,-1]){wrapE('dark',[[-.03,y0-.01],[.03,y0-.01],[.05,y0+.03],[.055,y0+.17],[.05,y0+.19]],e>0?.46:.5,e,G);wrapE('dark',[[.05,y0+.19],[.062,y0+.196],[.062,y0+.206],[.05,y0+.212]],e>0?.46:.5,e,'#b9bec1');wrapE('paint',[[.05,y0+.212],[.052,y0+.225],[.046,y0+.285],[.03,y0+.303],[-.03,y0+.31]],e>0?.46:.5,e)}
    const lo=y0+.335,up=ty-.045,gy=(lo+up)/2,gh=up-lo;band('dark',-.855,.855,lo-.008,up+.008,1,.004,.03,'#0b0c0d',hi?26:8);
    both(x=>{const X=a=>x*a;band('front',X(.36),X(.72),lo+.004,up-.002,1,.013,.02);band('dark',X(.728),X(.858),li(lo+.004,lo+.012),li(up-.002,up-.008),1,.013,.02,'#d9740f');band('chrome',X(.35),X(.875),up,up+.012,1,.015,.02,'#c4c9cc');band('dark',X(.42),X(.76),y0+.055,y0+.14,1,.058,.05,'#0b0c0d');tile('front',.17,.05,x*.58,y0+.1,fz+.066,.03,null,.014);
      band('rear',X(.34),X(.85),li(r0-.165,r0-.155),li(r0-.045,r0-.04),-1,.012,.02);band('chrome',X(.36),X(.54),r0-.15,r0-.112,-1,.016,.014,'#d6d9db');band('dark',X(.6),X(.83),r0-.15,r0-.112,-1,.016,.014,'#d8730e');tube('chrome',.03,.12,x*.0+(x>0?.52:.6),y0+.02,-fz-.03,'#aeb3b6',16);tube('dark',.024,.125,x*.0+(x>0?.52:.6),y0+.02,-fz-.034,'#060606',14)});
    tile('chrome',.62,gh+.03,0,gy,fz+.014,.03,'#cdd2d5',.02);tile('dark',.58,gh-.006,0,gy,fz+.02,.03,'#08090a',.014);for(let i=0,n=hi?15:6;i<n;i++)tile('chrome',.009,gh-.012,(i/(n-1)-.5)*.54,gy,fz+.027,.014,'#a3a9ad',.003);tube('chrome',.036,.014,0,up-.03,fz+.036,'#e2e5e7');tube('dark',.028,.016,0,up-.03,fz+.037,'#1f3f96');
    band('dark',-.35,.35,r0-.168,r0-.04,-1,.005,.03,'#5c1016',hi?14:5);band('chrome',-.35,.35,r0-.034,r0-.022,-1,.012,.02,'#cdd2d5',hi?14:5);tile('dark',.6,.14,0,y0+.4,-fz-.004,.02,'#101112',.02);plate(y0+.4,-fz-.014);plate(y0+.1,fz+.072);tile('dark',.8,.07,0,y0+.04,fz+.052,.04,'#0a0b0c',.02);
    side1('dark',y0+.165,.075,.02,G);side1('chrome',y0+.247,.006,.022,'#b9bec1');for(const[a,c]of[[h-.45,ax[0]+ar+.03],[ax[1]-ar-.03,-h+.48]])if(a-c>.06)side1('dark',y0+.13,.055,.016,G,a,c);skirt(G);lipB(.012,.6);
    if(hi){const g=new T.CylinderGeometry(.003,.004,.6,5);g.rotateX(-.4);g.translate(.6,1.24,-h+.75);add('dark',g,'#111')}
  }else if(f0==='pick'){
    // a working pickup: tall grille, round-cornered lamps, steel bumper, tow hooks, mud flaps, tailgate
    const y0=sill-.02,gy=ty-.2,gh=.27;wrapE('chrome',[[-.02,y0+.02],[.08,y0+.02],[.125,y0+.06],[.13,y0+.2],[.1,y0+.235],[-.02,y0+.24]],.34,1,'#a9afb3');wrapE('dark',[[-.02,y0-.03],[.07,y0-.03],[.1,y0+.02],[-.02,y0+.03]],.32,1,K);wrapE('chrome',[[-.02,y0+.05],[.1,y0+.05],[.13,y0+.08],[.13,y0+.19],[.1,y0+.215],[-.02,y0+.22]],.2,-1,'#a9afb3');box('dark',1.1,.012,.1,0,y0+.222,-fz-.07,'#17181a');
    band('dark',-.93,.93,gy-gh/2-.012,gy+gh/2+.012,1,.004,.03,'#0b0c0d',hi?26:8);tile('chrome',1.0,gh+.02,0,gy,fz+.016,.03,'#8f9599',.045);tile('dark',.93,gh-.05,0,gy,fz+.022,.03,'#08090a',.03);for(const y of[-.045,.045])tile('chrome',.93,.034,0,gy+y,fz+.032,.02,'#9aa0a4',.01);if(hi)for(let i=0;i<13;i++)tile('dark',.012,gh-.07,(i-6)*.07,gy,fz+.026,.014,'#1d1f21',.003);tile('chrome',.2,.09,0,gy,fz+.046,.02,'#dfe3e5',.03);tile('dark',.17,.062,0,gy,fz+.05,.02,'#8f1f2c',.02);
    both(x=>{const X=a=>x*a;band('front',X(.54),X(.86),li(gy-.1,gy-.085),li(gy+.115,gy+.12),1,.013,.02);band('dark',X(.868),X(.935),li(gy-.085,gy-.075),li(gy+.12,gy+.11),1,.013,.02,'#d9740f');band('front',X(.55),X(.92),gy-.128,gy-.112,1,.014,.02);tile('front',.13,.055,x*.66,y0+.13,fz+.136,.03,null,.02);tile('dark',.05,.09,x*.4,y0+.04,fz+.12,.05,'#c0342c',.02);
      const R=x*(fw-.075);tile('dark',.15,.42,R,.93,-fz-.004,.04,'#0b0c0d',.03);tile('rear',.125,.24,R,1.0,-fz-.016,.03,null,.02);tile('dark',.125,.06,R,.835,-fz-.016,.03,'#d8730e',.012);tile('chrome',.125,.055,R,.765,-fz-.016,.03,'#d6d9db',.012);
      for(const a of ax){const n=hi?22:7;grid('dark',n,5,(u,v,i,j)=>{const[o,r]=[[-.02,0],[.045,.0],[.055,.014],[.052,.055],[.04,.07],[-.012,.08]][j],t=lerp(-.12,Math.PI+.12,i/n),R2=ar-.012+r;return[x*(Math.min(hwAt(z0(a,t,R2)),hwAt(a))+o),wr+Math.sin(t)*R2,z0(a,t,R2)]},[x,.3,0],K);box('dark',s.ww,.26,.014,x*(W/2-s.ww/2),.36,a-ar-.03,'#111213')}
      const zA=ax[0]-ar-.08,zB=b.zb;tube('dark',.042,zA-zB,x*(W/2+.03),sill-.05,(zA+zB)/2,'#1b1d1f',12);strip('dark',ax[0]-ar-.09,ax[1]+ar+.09,[[0,.71],[.014,.716],[.018,.74],[.014,.764],[0,.77]],K);
      grid('dark',1,1,(u,v)=>[x*(hwAt(b.zb-.09)+.004),lerp(sill+.1,1.1,v),b.zb-.085-u*.012],[x,0,0],'#08090a')});
    function z0(a,t,R2){return a+Math.cos(t)*R2}
    tile('dark',.34,.085,0,1.04,-fz-.004,.03,'#0f1011',.02);tile('chrome',.2,.03,0,1.04,-fz-.012,.02,'#b9bec1',.012);plate(.8,-fz-.014);tile('dark',.56,.14,0,.8,-fz-.004,.02,'#101112',.02);plate(y0+.13,fz+.142);tube('chrome',.032,.12,-.62,y0+.03,-fz-.06,'#9ea4a8',14);if(hi)tile('rear',.3,.018,0,b.hh+.01,b.zr-.012,.02,null,.006)
  }else if(f0==='cab'){
    // the open car: oval mouth, round lamps, round tail lamps, bright trim
    const y0=sill,r0=topAt(-h),ov=(a,k)=>t=>a+k*Math.sqrt(Math.max(0,1-(t*2-1)**2));band('chrome',-.44,.44,ov(y0+.17,-.105),ov(y0+.17,.105),1,.01,.04,'#cdd2d5',hi?26:9);band('dark',-.415,.415,ov(y0+.17,-.085),ov(y0+.17,.085),1,.016,.04,'#07080a',hi?26:9);if(hi)for(let i=0;i<9;i++)band('chrome',(i-4)*.08-.004,(i-4)*.08+.004,y0+.105,y0+.235,1,.02,.012,'#8d9397',1);
    tube('chrome',.036,.014,0,y0+.335,fz+.012,'#dfe3e5');tube('dark',.028,.016,0,y0+.335,fz+.013,'#1f6b57');
    both(x=>{const X=a=>x*a,c=.545,o=k=>[ov(c,-k),ov(c+.02,k)];{const[a,q]=o(.098);band('chrome',X(.5),X(.79),a,q,1,.006,.04,'#c9ced1',hi?18:7)}{const[a,q]=o(.086);band('dark',X(.512),X(.778),a,q,1,.01,.03,'#0a0b0c',hi?18:7)}{const[a,q]=o(.07);band('front',X(.54),X(.75),a,q,1,.014,.02,null,hi?16:6)}
      band('dark',X(.56),X(.78),y0+.07,y0+.13,1,.008,.04,'#0a0b0c');band('front',X(.62),X(.72),y0+.088,y0+.112,1,.014,.02);
      for(const[a,m]of[[.66,.075],[.475,.055]]){tube('chrome',m+.012,.03,X(a),r0-.15,-fz-.004,'#c9ced1',hi?24:10);tube('rear',m,.03,X(a),r0-.15,-fz-.014)}tube('chrome',.036,.14,X(.42),y0+.04,-fz-.03,'#c4c9cc',18);tube('dark',.029,.145,X(.42),y0+.04,-fz-.034,'#060607',16)});
    wrapE('dark',[[-.03,y0-.015],[.02,y0-.017],[.035,y0+.0],[.02,y0+.02],[-.02,y0+.03]],.4,1,K);band('dark',-.6,.6,y0+.0,y0+.13,-1,.01,.05,K,hi?20:6);band('chrome',-.3,.3,r0-.052,r0-.042,-1,.012,.02,'#cdd2d5',hi?12:4);tile('dark',.6,.14,0,r0-.29,-fz-.004,.02,'#101112',.02);plate(r0-.29,-fz-.014);side1('chrome',y0+.09,.008,.014,'#c9ced1');skirt();lipB(.0,.9);
  }else if(f0==='nova'){
    const y0=sill,bump=(e,out1)=>{wrapE('paint',[[-.02,y0+.02],[.03,y0+.0],[.045,y0+.03],[out1-.01,y0+.16],[out1,y0+.2],[out1,y0+.225]],e>0?.42:.5,e);wrapE('dark',[[out1,y0+.225],[out1+.012,y0+.232],[out1+.014,y0+.25],[out1+.012,y0+.272],[out1,y0+.279]],e>0?.42:.5,e,'#17181a');wrapE('paint',[[out1,y0+.279],[out1-.004,y0+.3],[out1-.02,y0+.314],[-.03,y0+.318]],e>0?.42:.5,e)};
    bump(1,.075);bump(-1,.07);const by=y0+.318,ly=(by+ty)/2-.012,lh=ty-by-.035;
    both(x=>{const X=x*(fw-.33);tile('dark',.6,lh+.012,X,ly,fz+.004,.03,'#0a0b0c',.03);for(const[o,r]of[[.15,.062],[-.07,.062]]){tube('front',r,.03,X+x*o,ly,fz+.012);ring('chrome',r+.006,.008,X+x*o,ly,fz+.026,'#b9bec2')}
      tile('dark',.1,lh-.01,x*(fw-.075),ly,fz+.012,.03,'#d9740f',.015);tile('dark',.34,.1,x*(fw-.3),y0+.105,fz+.05,.05,'#0b0c0d',.03);tube('front',.04,.03,x*(fw-.24),y0+.105,fz+.062);
      // tail: red, amber and clear sections behind one cover
      const R=x*(fw-.235),rh=.15,ry=topAt(-h+.05)-.125;tile('dark',.46,rh+.022,R,ry,-fz-.004,.04,'#0c0c0d',.02);tile('rear',.43,rh*.6,R,ry-rh*.2,-fz-.016,.03,null,.012);tile('dark',.2,rh*.34,R+x*.113,ry+rh*.31,-fz-.016,.03,'#d8730e',.01);tile('chrome',.21,rh*.34,R-x*.107,ry+rh*.31,-fz-.016,.03,'#d6d9db',.01);
      tube('chrome',.034,.12,x*.0+(x>0?.5:.59),y0+.045,-fz-.03,'#b9bdc0',18);tube('dark',.027,.125,x*.0+(x>0?.5:.59),y0+.045,-fz-.034,'#060606',16)});
    const gw=(fw-.63)*2-.03;tile('chrome',gw,lh+.012,0,ly,fz+.01,.03,'#c6cbce',.025);tile('dark',gw-.03,lh-.018,0,ly,fz+.014,.03,'#070808',.018);if(hi)for(let i=0;i<4;i++)tile('chrome',gw-.035,.008,0,ly-lh*.3+i*lh*.2,fz+.02,.012,'#8b9094',.003);
    tube('chrome',.034,.014,0,ly,fz+.03,'#dfe2e4');tube('dark',.026,.016,0,ly,fz+.031,'#8f1f2c');
    tile('dark',.86,.09,0,y0+.1,fz+.052,.05,'#0b0c0d',.03);if(hi)for(let i=0;i<3;i++)tile('dark',.82,.008,0,y0+.075+i*.025,fz+.056,.01,'#2b2e31',.003);
    wrapE('dark',[[.01,y0+.03],[.07,y0-.005],[.07,y0-.02],[0,y0-.03]],.34,1,'#101112');
    plate(y0+.255,fz+.097);const ry=topAt(-h+.05)-.13;tile('dark',.6,.15,0,ry,-fz-.004,.03,'#101112',.02);plate(ry-.008,-fz-.012);tile('chrome',.58,.022,0,ry+.078,-fz-.012,.03,'#c9cdd0',.008);tube('chrome',.03,.014,0,topAt(-h+.05)-.028,-fz-.006,'#dfe2e4');
    // boot lip, side strips, sills
    grid('paint',hi?20:4,4,(u,v,i,j)=>{const x=(u*2-1)*(fw-.05),o=[[.16,.0],[.09,.018],[.02,.034],[.0,.026],[.02,-.006]][j],k=1-Math.pow(Math.abs(u*2-1),8);return[x,topAt(-h+.1)+.012+o[1]*k,-h+o[0]+.01]},[0,1,-.4]);
    const my=.53;for(const[a,c]of[[ax[0]-ar-.03,ax[1]+ar+.03],[h-.5,ax[0]+ar+.02],[ax[1]-ar-.02,-h+.5]])if(a-c>.05)strip('dark',a,c,[[0,my-.03],[.014,my-.024],[.018,my],[.014,my+.024],[0,my+.03]],'#17181a');
    strip('paint',ax[0]-ar-.01,ax[1]+ar+.01,[[-.05,sill-.03],[.012,sill-.028],[.022,sill+.0],[.018,sill+.05],[-.012,sill+.075]]);
  }else{
    const y0=sill-.02;const bump=(e,o)=>{wrapE('dark',[[-.02,y0+.0],[o*.55,y0+.0],[o,y0+.04],[o+.01,y0+.09]],e>0?.36:.3,e,K);wrapE('paint',[[o+.01,y0+.09],[o+.02,y0+.1],[o+.02,y0+.215],[o+.008,y0+.232],[-.02,y0+.238]],e>0?.36:.3,e)};bump(1,.13);bump(-1,.11);
    const gy=ty-.235,gh=.3;tile('dark',fw*2-.06,gh+.05,0,gy,fz+.004,.03,'#101112',.03);tile('chrome',.98,gh,0,gy,fz+.014,.03,'#aeb4b8',.04);tile('dark',.94,gh-.04,0,gy,fz+.018,.03,'#060707',.03);
    for(let i=0;i<4;i++)tile('chrome',.93,.026,0,gy-.099+i*.066,fz+.034,.03,'#a3a9ad',.01);if(hi)for(let i=0;i<9;i++)tile('dark',.01,gh-.06,(i-4)*.1,gy,fz+.022,.02,'#1d1f21',.003);tile('chrome',.17,.085,0,gy,fz+.046,.03,'#dde1e3',.02);tile('dark',.15,.065,0,gy,fz+.049,.02,'#8f1f2c',.014);
    both(x=>{const X=x*(fw-.205);tile('chrome',.29,.25,X,gy+.005,fz+.016,.03,'#8d9296',.07);tile('dark',.27,.23,X,gy+.005,fz+.02,.03,'#0a0b0c',.062);for(const o of[-1,1])tile('front',.022,.17,X+o*.112,gy+.005,fz+.03,.02,null,.01);tile('front',.2,.022,X,gy+.098,fz+.03,.02,null,.01);tube('front',.07,.03,X,gy-.008,fz+.028);ring('chrome',.077,.008,X,gy-.008,fz+.04,'#c2c7ca');
      tile('dark',.2,.045,X,gy-.158,fz+.016,.03,'#d9740f',.012);tile('dark',.3,.1,x*(fw-.24),y0+.155,fz+.135,.05,'#0b0c0d',.03);tile('front',.17,.026,x*(fw-.24),y0+.155,fz+.146,.03,null,.01);
      const R=x*(fw-.085),ry=.93;tile('dark',.15,.38,R,ry,-fz-.004,.04,'#0b0c0d',.03);tile('rear',.125,.23,R,ry+.06,-fz-.018,.03,null,.02);tile('dark',.125,.05,R,ry-.095,-fz-.018,.03,'#d8730e',.012);tile('chrome',.125,.045,R,ry-.153,-fz-.018,.03,'#d6d9db',.012);tile('rear',.18,.03,x*(fw-.2),y0+.155,-fz-.135,.03,null,.01);
      // squared arches, side steps, hinges
      for(const a of ax){const n=hi?22:7,A=i=>lerp(-.14,Math.PI+.14,i/n);grid('dark',n,5,(u,v,i,j)=>{const[o,r]=[[-.02,0],[.052,.0],[.06,.012],[.058,.05],[.05,.062],[-.012,.075]][j],t=A(i),R2=ar-.012+r,y=wr+Math.sin(t)*R2,z=a+Math.cos(t)*R2;return[x*(Math.min(hwAt(z),hwAt(a))+o),y,z]},[x,.3,0],K)}
      const zA=ax[0]-ar-.06,zB=ax[1]+ar+.06;tube('dark',.045,zA-zB,x*(W/2+.05),sill-.06,(zA+zB)/2,'#1b1d1f',12);box('chrome',.1,.012,zA-zB-.16,x*(W/2+.03),sill-.012,(zA+zB)/2,'#9aa0a4');for(const u of[.2,.8])box('dark',.16,.04,.05,x*(W/2-.03),sill-.05,lerp(zA,zB,u),'#141516');
      if(hi)for(const z of[.76,-.2])for(const y of[.72,1.0])tube('paint',.013,.075,x*(hwAt(z)+.008),y,z,null,10,'y');
      box('dark',.03,.03,b.zh-b.zr-.14,x*(b.tw*.99),b.hh+.028,(b.zh+b.zr)/2-.02,'#1a1c1e');
      strip('dark',ax[0]-ar-.08,ax[1]+ar+.08,[[0,.655],[.016,.662],[.02,.69],[.016,.718],[0,.725]],K);strip('dark',ax[1]-ar-.08,-h+.32,[[0,.655],[.016,.662],[.02,.69],[.016,.718],[0,.725]],K);strip('dark',h-.4,ax[0]+ar+.08,[[0,.655],[.016,.662],[.02,.69],[.016,.718],[0,.725]],K)});
    tile('chrome',.8,.11,0,y0+.035,fz+.1,.06,'#9ea4a8',.03);plate(y0+.16,fz+.166);plate(.74,-fz-.014);tile('dark',.56,.15,0,.74,-fz-.004,.03,'#101112',.02);
    // spare wheel under a painted cover
    tube('dark',wr*.95,.2,.06,1.22,-fz-.13,'#17181a',hi?36:12);tube('paint',wr*.9,.215,.06,1.22,-fz-.13,null,hi?36:12);ring('chrome',wr*.9,.014,.06,1.22,-fz-.238,'#b4babd');tube('chrome',.07,.01,.06,1.22,-fz-.24,'#c9ced1');
    box('dark',.5,.03,.1,0,b.hh+.04,b.zr+.02,K);if(hi)tile('rear',.3,.02,0,b.hh+.03,-h+.1,.02,null,.008);
  }
  if(s.shell)for(const k in out)out[k]=[];   // a modelled body replaces everything drawn so far
  if(hi){
    // mirrors, handles, wipers, aerial
    const mz=F[0]-(b.mz||.2),my=b.by+(saloon?.085:f0==='van'?.24:.16);both(x=>{const X=x*(hwAt(mz)+(saloon?.06:.1)),g=new T.SphereGeometry(.1,18,12),p=g.attributes.position,sx=saloon?1.05:1,sy=saloon?.66:f0==='van'?1.5:1,sz=.62;for(let i=0;i<p.count;i++){const q=[p.getX(i),p.getY(i),p.getZ(i)].map(v=>Math.sign(v)*Math.pow(Math.abs(v)/.1,.62)*.1);p.setXYZ(i,X+q[0]*sx,my+q[1]*sy,mz+Math.max(q[2],-.075)*sz)}g.computeVertexNormals();out.paint.push(g);box('chrome',.17*sx,.155*sy,.006,X,my,mz-.05,'#8fa4b2');box('dark',.1,.03,.05,x*(hwAt(mz)-.02),my-.05,mz,'#101112')});
    for(const w of b.win.slice(0,2)){const z=w[1]+.17,y=b.by-(saloon?.165:.13);both(x=>{const X=x*(hwAt(z)+.012);box('dark',.012,.05,.2,x*(hwAt(z)+.001),y,z,'#0a0b0c');box(f0==='sov'||f0==='lux'||open?'chrome':saloon?'paint':'dark',.022,.026,.17,X+x*.008,y+.006,z,f0==='sov'||f0==='lux'||open?'#cdd1d4':saloon?null:'#17191b')})}
    for(const x of[-.42,.18]){const g=new T.CylinderGeometry(.008,.008,.62,6);g.rotateZ(Math.PI/2-.1);const y=deckY(x,b.zc-.02)+.045;g.translate(x+.1,y,b.zc-(saloon?.01:.02));add('dark',g,'#0a0a0a')}
    if(f0==='nova'||f0==='sov'){const g=new T.CylinderGeometry(.003,.004,.5,5);g.rotateX(-.5);g.translate(-.55,1.17,-h+.62);add('dark',g,'#111')}
    if(s.shell)for(const k in out)out[k]=[];
    // ---- inside
    const fl=b.fy||sill+.09,len=F[0]-B[0],zc=(F[0]+B[0])/2,T1=st.T1,T2='#17181a',iw=b.bw-.07;box('dark',iw*2,.04,len,0,fl,zc,'#141314');both(x=>box('dark',.035,b.by-fl-.02,len-.1,x*(iw-.0),(b.by+fl)/2-.02,zc,T2));box('dark',iw*2,b.by-fl-.03,.05,0,(b.by+fl)/2-.02,B[0]+.04,T2);if(saloon)box('dark',iw*2-.05,.02,.5,0,b.by-.02,B[0]+.28,'#1b1a1a');
    const dz=F[0]-.02-(b.dash||0);box('dark',iw*2,.2,.42,0,b.by-.11,dz,'#1a1a1b');box('dark',.42,.07,.2,.35,b.by+.012,dz-.14,'#101011');box('chrome',.26,.12,.012,0,b.by-.11,dz-.215,'#30363b');box('dark',.24,.22,.9,0,fl+.12,dz-.55,'#1c1b1b');
    const seat=(x,z,w,hh)=>{const sy=fl+.1,cu=(a,c,d,X,Y,Z2,col,rx=0)=>{const g=new T.SphereGeometry(1,14,10),p=g.attributes.position;for(let i=0;i<p.count;i++){const q=[p.getX(i),p.getY(i),p.getZ(i)].map(v=>Math.sign(v)*Math.pow(Math.abs(v),.5));const l=1;p.setXYZ(i,q[0]*a/2*l,q[1]*c/2*l,q[2]*d/2*l)}if(rx)g.rotateX(rx);g.translate(X,Y,Z2);g.computeVertexNormals();add('dark',g,col)};cu(w,.17,.52,x,sy+.07,z,T1,-.08);cu(w*.96,hh,.14,x,sy+.1+hh/2,z-.29,T1,-.2);for(const o of w>.8?[-.32,.32]:[0])cu(.25,.15,.09,x+o,sy+hh+.19,z-.4,T1,-.12)};
    const hs=Math.min(.6,b.hh-fl-.56);s.cab.dz=b.seat??b.win[0][1]+.02;both(x=>seat(x*.35,s.cab.dz,.5,hs));if(f0==='van')for(const w of b.win.slice(1))both(x=>seat(x*.44,(w[0]+w[1])/2,.72,hs));else if(b.win[1]&&!open)seat(0,b.win[1][1]+(saloon?.12:.22),Math.min(1.24,iw*1.6),hs-.04);
    const g=new T.TorusGeometry(.175,.016,8,28);g.rotateX(-.42);g.translate(.35,b.by-.0,dz-.36);add('dark',g,'#0d0d0d');box('dark',.3,.04,.03,.35,b.by,dz-.35,'#141414',-.42);box('dark',.22,.06,.03,0,b.hh-(open?.05:.08),b.zh-.02,'#0f1011');
    if(s.own)for(const k in out)out[k]=[];   // this model has a cabin of its own
  }
  // ---- finish: lamp coordinates, colours, panel gaps for the paint shader
  for(const k of['front','rear'])for(const g of out[k]){g.computeBoundingBox();const a=g.boundingBox,cx=(a.min.x+a.max.x)/2,cy=(a.min.y+a.max.y)/2,H=Math.min(a.max.y-a.min.y,Math.max(.03,a.max.x-a.min.x))/2,p=g.attributes.position,u=g.userData.lit?g.attributes.uv.array:new Float32Array(p.count*2);if(!g.userData.lit)for(let i=0;i<p.count;i++){u[i*2]=(p.getX(i)-cx)/H;u[i*2+1]=(p.getY(i)-cy)/H}g.setAttribute('uv',new T.BufferAttribute(u,2))}
  const at=l=>{let n=0,X=0,Y=0,Z2=0;for(const g of l){const a=g.boundingBox,x=(a.min.x+a.max.x)/2,y=(a.min.y+a.max.y)/2;if(x<.3||y>1.3||y<sill+.25)continue;n++;X+=x;Y+=y;Z2+=(a.min.z+a.max.z)/2}return n?[X/n,Y/n,Z2/n]:[W*.38,.65,0]};
  const o={};o.lf=at(out.front);o.lr=at(out.rear);for(const k in out)if(out[k].length){if(k==='dark'||k==='chrome')for(const g of out[k])if(!g.attributes.color)tint(g,k==='dark'?'#1a1b1d':'#c9cdd0');o[k]=mergeG(out[k])}
  o.axles=ax;const dr=b.win[0][1]-.045;o.U={pA:new T.Vector4(b.zc+.05,saloon?b.zb-.04:-9,h,W/2),pB:new T.Vector4(ax[0],ax[1],ar,sill),pD:new T.Vector4(F[0]-.1,dr,b.win[1]?Math.max(b.win[1][1]-.06,f0==='van'?-9:ax[1]+ar*.35):dr,saloon?0:1),pE:new T.Vector4(sill+.4,0,f0==='low'?1:0,0)};return o}
// one seated driver, origin at the seat, facing +z
export function driverGeo(){const g=[],ball=(r,sx,sy,sz,x,y,z,c,rx=0)=>{const q=new T.SphereGeometry(r,14,10);q.scale(sx,sy,sz);if(rx)q.rotateX(rx);q.translate(x,y,z);g.push(tint(q,c))},limb=(a,b,r,c)=>{const A=new T.Vector3(...a),B=new T.Vector3(...b),d=B.clone().sub(A),q=new T.CapsuleGeometry(r,d.length(),4,8);q.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),d.clone().normalize()));q.translate(...A.add(B).multiplyScalar(.5).toArray());g.push(tint(q,c))};
  const skin='#c99673',top='#2d3a4a';ball(.2,1,1.5,.62,0,.34,-.12,top,-.16);ball(.1,2.15,.7,.85,0,.53,-.17,top);limb([0,.6,-.15],[0,.68,-.14],.05,skin);ball(.105,.86,1.14,.98,0,.8,-.11,skin);ball(.112,.88,.95,.98,0,.845,-.135,'#1c1512');ball(.02,.8,1,1,0,.79,-.0,skin);
  for(const x of[-1,1]){limb([x*.21,.52,-.15],[x*.24,.3,.06],.05,top);limb([x*.24,.3,.06],[x*.14,.38,.3],.038,skin);limb([x*.1,.1,-.05],[x*.13,.14,.38],.075,'#1c2027')}return mergeG(g)}
