// Detailed cars built the way real ones are: a creased body shell, a cabin with proper
// pillars and window frames, separate bumpers, lamps, trim and a furnished interior.
import * as T from 'three';
import {clamp,lerp,sstep,TAU} from './core.js';
import {mergeG,tint} from './ground.js';
export function proBuild(s,hi,curve){
  const out={paint:[],glass:[],dark:[],chrome:[],front:[],rear:[],plate:[]},{L,W,wb,wr,sill}=s,h=L/2,b=s.cab,saloon=s.face==='nova';
  const ax=[wb/2+.02,-wb/2-.02],ar=wr*s.arch,add=(m,g,c)=>{out[m].push(c?tint(g,c):g);return g};
  // ---- plan and side shape
  const cr=saloon?.14:.09,hwAt=z=>{const t=Math.abs(z)/h,e=clamp((Math.abs(z)-(h-cr))/cr);return W/2*(1-(1-s.ef)*Math.pow(t,z>0?3.4:4.2))-cr*.75*(1-Math.sqrt(Math.max(0,1-e*e)))};
  const yb=sill+.36,def=(x,y,z)=>{const k=sstep(h-.6,h,Math.abs(z));if(!k)return z;const u=x/(W/2);return z-Math.sign(z)*k*(s.bow*u*u+s.rake*sstep(yb,yb+.35,y)*(z>0?1:.8)+.05*sstep(sill+.12,sill-.02,y))};
  const topAt=z=>{const k=(Math.abs(z)-(h-s.round))/s.round;return curve(s.deck,z)-(k>0?s.round*.8*(1-Math.sqrt(Math.max(0,1-k*k))):0)};
  const crown=saloon?.035:.012,deckY=(x,z)=>{const w=hwAt(z)-.09,r=Math.min(1,Math.abs(x)/w);let y=topAt(z)+crown*(1-r*r);if(z>b.zc-.1){const k=sstep(h,h-.4,z);y+=(saloon?.012:.028)*k*sstep(saloon?.74:.68,saloon?.64:.6,r)}return y};
  // a patch of surface: fn(u,v) gives a point; it is turned to face dir
  const grid=(m,nu,nv,fn,dir,c,mask)=>{const p=[],ix=[];for(let i=0;i<=nu;i++)for(let j=0;j<=nv;j++){const q=fn(i/nu,j/nv,i,j);p.push(q[0],q[1],def(...q))}
    for(let i=0;i<nu;i++)for(let j=0;j<nv;j++){if(mask&&!mask(i,j))continue;const a=i*(nv+1)+j,d=a+nv+1;ix.push(a,d,a+1,a+1,d,d+1)}
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(ix);g.computeVertexNormals();let t=0;const n=g.attributes.normal;for(let i=0;i<n.count;i++)t+=n.getX(i)*dir[0]+n.getY(i)*dir[1]+n.getZ(i)*dir[2];
    if(t<0){for(let i=0;i<ix.length;i+=3)[ix[i+1],ix[i+2]]=[ix[i+2],ix[i+1]];g.setIndex(ix);g.computeVertexNormals()}return add(m,g,c)};
  const both=f=>{f(1);f(-1)};
  const box=(m,w,hh,d,x,y,z,c,rx=0,ry=0,rz=0)=>{const g=new T.BoxGeometry(w,hh,d,w>.5&&Math.abs(z)>h-.7?(hi?10:3):1,1,1);if(rx)g.rotateX(rx);if(ry)g.rotateY(ry);if(rz)g.rotateZ(rz);g.translate(x,y,z);const p=g.attributes.position;for(let i=0;i<p.count;i++)p.setZ(i,def(p.getX(i),p.getY(i),p.getZ(i)));return add(m,g,c)};
  const tube=(m,r,d,x,y,z,c,seg=hi?24:10,ax='z',r2=r)=>{const g=new T.CylinderGeometry(r,r2,d,seg);if(ax==='z')g.rotateX(Math.PI/2);if(ax==='x')g.rotateZ(Math.PI/2);g.translate(x,y,z+(ax==='z'?def(x,y,z)-z:0));return add(m,g,c)};
  const ring=(m,r,t,x,y,z,c)=>{const g=new T.TorusGeometry(r,t,hi?8:4,hi?28:10);g.translate(x,y,def(x,y,z));return add(m,g,c)};
  // rounded tile on the nose or tail, with a bevelled edge. e = +1 front, -1 rear
  const tile=(m,w,hh,x,y,z,d,c,r=.03)=>{r=Math.min(r,hh/2-.001,w/2-.001);const e=z>0?1:-1,k=hi?5:2,P=[];for(const[qx,qy,a0]of[[1,1,0],[-1,1,1],[-1,-1,2],[1,-1,3]])for(let i=0;i<=k;i++){const a=(a0+i/k)*Math.PI/2;P.push([qx*(w/2-r)+Math.cos(a)*r,qy*(hh/2-r)+Math.sin(a)*r])}
    const bv=Math.min(.012,hh*.2,d*.6),rows=[[1,-d],[1,-bv],[1-bv*2/Math.max(w,.05),0]],p=[],ix=[],n=P.length;const pt=(X,Y,Z)=>p.push(x+X,y+Y,def(x+X,y+Y,z)+e*Z);
    for(let i=0;i<n;i++){const A=P[i],B=P[(i+1)%n];const o=[[A,-d,0],[B,-d,0],[B,-bv,0],[A,-bv,0],[A,-bv,0],[B,-bv,0],[B,0,bv],[A,0,bv]].map(([q,Z,s])=>{const l=Math.hypot(...q)||1;return[q[0]-Math.sign(q[0])*s,q[1]-Math.sign(q[1])*s,Z]});for(const q of[0,1,2,0,2,3,4,5,6,4,6,7]){pt(...o[q])}}
    // face in strips so wide tiles follow the curve of the nose
    const N=Math.max(1,Math.ceil(w/(hi?.1:.4))),W2=w/2-bv,H2=y=>{const e2=Math.max(0,Math.abs(y)-(W2-r));return hh/2-bv-r+Math.sqrt(Math.max(0,r*r-e2*e2))};const xs=[];for(let i=0;i<=k;i++)xs.push(-W2+r*(1-Math.cos(i/k*Math.PI/2)));for(let i=1;i<N;i++)xs.push(lerp(-W2+r,W2-r,i/N));for(let i=k;i>=0;i--)xs.push(W2-r*(1-Math.cos(i/k*Math.PI/2)));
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
  const zs=new Set(),NZ=hi?54:16;for(let i=0;i<=NZ;i++){const t=i/NZ*2-1;zs.add(+(h*Math.sign(t)*(1-Math.pow(1-Math.abs(t),1.45))).toFixed(4))}for(const a of ax)for(let i=0,n=hi?18:6;i<=n;i++)zs.add(+(a+ar*Math.cos(i/n*Math.PI)).toFixed(4));for(const a of ax)for(const o of[-1,1])zs.add(+(a+o*(ar+.012)).toFixed(4));
  const Z=[...zs].filter(z=>Math.abs(z)<=h).sort((a,c)=>a-c).filter((z,i,a)=>!i||z-a[i-1]>.004||Math.abs(z)===h),crease=saloon?.13:.1;
  const botAt=z=>{let y=sill+sstep(.84,1,Math.abs(z)/h)*.05;for(const a of ax){const d=Math.abs(z-a);if(d<ar)y=Math.max(y,wr+Math.sqrt(ar*ar-d*d)*.98)}return y};
  const sect=z=>{const w=hwAt(z),t=topAt(z),bo=botAt(z),lip=.016*Math.max(...ax.map(a=>sstep(.13,0,Math.abs(Math.hypot(z-a,Math.max(0,.1))-ar))))*(saloon?1:0),c=t-crease;
    const S=saloon?[[-.075,sill],[-.024,sill+.03],[-.014,sill+.13],[-.004,sill+.2],[.002,sill+.32],[-.002,c-.05],[.004,c-.012],[.002,c+.004],[-.016,c+.022],[-.03,t-.036],[-.042,t-.014],[-.062,t-.003],[-.09,t]]
      :[[-.05,sill],[-.012,sill+.02],[-.006,sill+.12],[0,sill+.25],[0,sill+.4],[0,c-.05],[.004,c-.014],[.004,c+.002],[-.012,c+.014],[-.014,t-.03],[-.022,t-.01],[-.036,t-.002],[-.06,t]];
    const r=S.map(([o,y],i)=>{let Y=y;if(Y<bo)Y=Math.min(bo+i*.003,t-.02+i*.001);return[w+o+(i<6?lip:0),Y]}),X=r.at(-1)[0];for(const k of[.93,.86,.74,.7,.64,.6,.4,.2,0])r.push([X*k,deckY(X*k,z)]);return r};
  const half=Z.map(z=>sect(z)),nS=half[0].length,row=i=>{const r=half[i];return[...r.map(q=>[-q[0],q[1],Z[i]]),...r.slice(0,-1).reverse().map(q=>[q[0],q[1],Z[i]])]},rows=Z.map((z,i)=>row(i)),nR=rows[0].length;
  const inCab=i=>{const z=(Z[i]+Z[i+1])/2;return z>b.zb+.1&&z<b.zc-b.cb-.06};
  {const p=[],ix=[];for(const r of rows)for(const q of r)p.push(q[0],q[1],def(...q));for(let i=0;i<rows.length-1;i++)for(let j=0;j<nR-1;j++){if(inCab(i)&&j>=12&&j<nR-13)continue;const a=i*nR+j,d=a+nR;ix.push(a,d,a+1,a+1,d,d+1)}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(ix);g.computeVertexNormals();out.paint.push(g)}
  both(e=>{const r=rows[e>0?rows.length-1:0].slice(0,nS);grid('paint',nS-1,hi?14:5,(u,v,i)=>[r[i][0]*(1-2*v),r[i][1],h*e],[0,0,e])});
  // inner wings
  for(const a of ax){const g=new T.CylinderGeometry(ar*.995,ar*.995,W*.95,hi?28:10,1,false);g.rotateZ(Math.PI/2);g.translate(0,wr,a);const p=g.attributes.position;for(let i=0;i<p.count;i++)p.setY(i,clamp(p.getY(i),wr*.8,topAt(p.getZ(i))-.05));add('dark',g,'#0a0a0b')}
  box('dark',W*.86,.1,L*.92,0,sill+.02,0,'#0d0e0f');
  // ---- cabin
  const zm=(b.zc+b.zb)/2,zl=(b.zc-b.zb)/2,taper=z=>1-(saloon?.075:.02)*((z-zm)/zl)**2;
  const side=(zb,zt,v)=>{const z=lerp(zb,zt,v);return[lerp(Math.min(b.bw,hwAt(zb)-.07),b.tw,v)*taper(z)+(saloon?.026:.006)*Math.sin(v*Math.PI),lerp(Math.min(b.by,topAt(zb)+.0),b.hh,v),z]};
  const F=[b.zc-b.cb,b.zh-b.hb],B=[b.zb+b.rb,b.zr+b.rb*.6],E=[[...F]];for(const w of b.win)E.push([w[0],w[2]],[w[1],w[3]]);E.push([...B]);const v0=.05,v1=.93,nv=hi?7:2;
  both(x=>{const q=(A,C,m,vA,vB,o,c,n=hi?5:1)=>grid(m,n,nv,(u,v)=>{const V=lerp(vA,vB,v),p=side(lerp(A[0],C[0],u),lerp(A[1],C[1],u),V);return[x*(p[0]+o),p[1],p[2]]},[x,.2,0],c);
    for(let i=0;i<E.length-1;i++){const A=E[i],C=E[i+1];if(i%2===0){const mid=i>0&&i<E.length-2;q(A,C,mid?'dark':'paint',0,1,0,mid?'#0c0d0e':null)}
      else{const S=(d,t,V)=>[lerp(d[0],t[0],V),lerp(d[1],t[1],V)],k=.026/Math.abs(A[0]-C[0]||1),kt=.026/Math.max(.05,Math.abs(A[1]-C[1])),A2=[lerp(A[0],C[0],k),lerp(A[1],C[1],kt)],C2=[lerp(C[0],A[0],k),lerp(C[1],A[1],kt)],R='#0b0c0d';
        q(A,C,'paint',v1,1,0);q([lerp(A[0],A2[0],.4),lerp(A[1],A2[1],.4)],[lerp(C[0],C2[0],.4),lerp(C[1],C2[1],.4)],'glass',v0,v1,-.005);q(A,A2,'dark',v0,v1,.004,R,1);q(C2,C,'dark',v0,v1,.004,R,1);q(A,C,'dark',v1-.045,v1,.004,R);q(A,C,saloon?'chrome':'dark',-.01,v0+.012,.007,saloon?'#c9cdd0':R)}}});
  const roofX=[1,.975,.93,.8,.5,0,-.5,-.8,-.93,-.975,-1],roofY=[0,.012,.022,.045,.8,1,.8,.045,.022,.012,0].map((v,i)=>[0,.013,.022,b.crown*.55,b.crown*.86,b.crown,b.crown*.86,b.crown*.55,.022,.013,0][i]);
  const front=x=>b.zh-b.hb*x*x+.012,rear=x=>b.zr+b.rb*.6*x*x-.012;
  grid('paint',hi?18:4,10,(u,v,i,j)=>{const x=roofX[j],z=lerp(rear(x),front(x),u),k=2*u-1;return[x*b.tw*taper(z),b.hh+roofY[j]*(1-.55*k**6)+(saloon?.016:0)*(1-k*k),z]},[0,1,0]);
  const topY=x=>b.hh+[.45].map(k=>{const a=Math.abs(x);return(a>.8?lerp(b.crown*.55,0,(a-.8)/.2):lerp(b.crown,b.crown*.55,(a/.8)**2))*k})[0];
  const screen=(zb,cb,zt,ct,yB,mg,m2,c2,e,bul)=>{const nu=hi?20:6,nw=hi?12:4,U=[0,mg[0],...Array.from({length:nu-3},(_,i)=>lerp(mg[0],1-mg[0],(i+1)/(nu-2))),1-mg[0],1],V=[0,mg[1],...Array.from({length:nw-3},(_,i)=>lerp(mg[1],1-mg[2],(i+1)/(nw-2))),1-mg[2],1];
    const P=(u,v)=>{const x=u*2-1,E1=side(zb-e*cb,zt-e*ct,v),E0=side(zb-e*cb,zt-e*ct,0),k=x**6,y0=lerp(yB(x*E0[0],zb),E0[1],k),y=lerp(y0,topY(x),v),z=lerp(zb-e*cb*x*x,zt-e*ct*x*x,v)+e*bul*Math.sin(v*Math.PI)*(1-k);return[x*(E1[0]+.003),y,z]};
    const edge=(i,j)=>i===0||i===nu-1||j===0||j===nw-1;grid('glass',nu,nw,(u,v,i,j)=>P(U[i],V[j]),[0,.5,e],null,(i,j)=>!edge(i,j));grid(m2,nu,nw,(u,v,i,j)=>P(U[i],V[j]),[0,.5,e],c2,edge);return P};
  const wsP=screen(b.zc,b.cb,b.zh,b.hb,(x,z)=>deckY(x,z)-.004,[.022,.05,.045],'dark','#0b0c0d',1,saloon?.035:.008);
  const rsP=screen(b.zb,b.rb,b.zr,b.rb*.6,(x,z)=>deckY(x,z)-.004,b.back,saloon?'dark':'paint',saloon?'#0b0c0d':null,-1,saloon?.03:.004);
  if(!hi){for(const a of ax)both(x=>{tube('dark',wr,s.ww,x*(W/2-s.ww/2),wr,a,'#19191a',14,'x');tube('chrome',wr*.62,s.ww+.01,x*(W/2-s.ww/2),wr,a,'#8f9396',10,'x')})}
  // ---- outside, shared
  const plate=(y,z)=>{const e=Math.sign(z),g=new T.PlaneGeometry(.52,.112);if(e<0)g.rotateY(Math.PI);g.translate(0,y,def(0,y,z));if(hi)out.plate.push(g)};
  const fz=h,K='#131415',ty=topAt(h-.05),fw=hwAt(h-.12);
  if(saloon){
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
  if(hi){
    // mirrors, handles, wipers, aerial
    const mz=F[0]-.2,my=b.by+(saloon?.085:.16);both(x=>{const X=x*(hwAt(mz)+(saloon?.06:.1)),g=new T.SphereGeometry(.1,18,12),p=g.attributes.position,sx=saloon?1.05:1,sy=saloon?.66:1,sz=.62;for(let i=0;i<p.count;i++){const q=[p.getX(i),p.getY(i),p.getZ(i)].map(v=>Math.sign(v)*Math.pow(Math.abs(v)/.1,.62)*.1);p.setXYZ(i,X+q[0]*sx,my+q[1]*sy,mz+Math.max(q[2],-.075)*sz)}g.computeVertexNormals();out.paint.push(g);box('chrome',.17*sx,.155*sy,.006,X,my,mz-.05,'#8fa4b2');box('dark',.1,.03,.05,x*(hwAt(mz)-.02),my-.05,mz,'#101112')});
    for(const w of b.win.slice(0,2)){const z=w[1]+.17,y=b.by-(saloon?.165:.13);both(x=>{const X=x*(hwAt(z)+.012);box('dark',.012,.05,.2,x*(hwAt(z)+.001),y,z,'#0a0b0c');box(saloon?'paint':'dark',.022,.026,.17,X+x*.008,y+.006,z,saloon?null:'#17191b')})}
    for(const x of[-.42,.18]){const g=new T.CylinderGeometry(.008,.008,.62,6);g.rotateZ(Math.PI/2-.1);const y=deckY(x,b.zc-.02)+.045;g.translate(x+.1,y,b.zc-(saloon?.01:.02));add('dark',g,'#0a0a0a')}
    if(saloon){const g=new T.CylinderGeometry(.003,.004,.5,5);g.rotateX(-.5);g.translate(-.55,1.17,-h+.62);add('dark',g,'#111')}
    // ---- inside
    const fl=sill+.09,len=F[0]-B[0],zc=(F[0]+B[0])/2,T1=saloon?'#3b3431':'#5b3d2b',T2='#17181a',iw=b.bw-.07;box('dark',iw*2,.04,len,0,fl,zc,'#141314');both(x=>box('dark',.035,b.by-fl-.02,len-.1,x*(iw-.0),(b.by+fl)/2-.02,zc,T2));box('dark',iw*2,b.by-fl-.03,.05,0,(b.by+fl)/2-.02,B[0]+.04,T2);if(saloon)box('dark',iw*2-.05,.02,.5,0,b.by-.02,B[0]+.28,'#1b1a1a');
    const dz=F[0]-.02;box('dark',iw*2,.2,.42,0,b.by-.11,dz,'#1a1a1b');box('dark',.42,.07,.2,.35,b.by+.012,dz-.14,'#101011');box('chrome',.26,.12,.012,0,b.by-.11,dz-.215,'#30363b');box('dark',.24,.22,.9,0,fl+.12,dz-.55,'#1c1b1b');
    const seat=(x,z,w,hh)=>{const sy=fl+.1,cu=(a,c,d,X,Y,Z2,col,rx=0)=>{const g=new T.SphereGeometry(1,14,10),p=g.attributes.position;for(let i=0;i<p.count;i++){const q=[p.getX(i),p.getY(i),p.getZ(i)].map(v=>Math.sign(v)*Math.pow(Math.abs(v),.5));const l=1;p.setXYZ(i,q[0]*a/2*l,q[1]*c/2*l,q[2]*d/2*l)}if(rx)g.rotateX(rx);g.translate(X,Y,Z2);g.computeVertexNormals();add('dark',g,col)};cu(w,.17,.52,x,sy+.07,z,T1,-.08);cu(w*.96,hh,.14,x,sy+.1+hh/2,z-.29,T1,-.2);for(const o of w>.8?[-.32,.32]:[0])cu(.25,.15,.09,x+o,sy+hh+.19,z-.4,T1,-.12)};
    const hs=Math.min(.6,b.hh-fl-.56);s.cab.dz=b.win[0][1]+.02;both(x=>seat(x*.35,s.cab.dz,.5,hs));seat(0,b.win[1][1]+(saloon?.12:.22),1.24,hs-.04);
    const g=new T.TorusGeometry(.175,.016,8,28);g.rotateX(-.42);g.translate(.35,b.by-.0,dz-.36);add('dark',g,'#0d0d0d');box('dark',.3,.04,.03,.35,b.by,dz-.35,'#141414',-.42);box('dark',.22,.06,.03,0,b.hh-.08,b.zh-.02,'#0f1011');
  }
  // ---- finish: lamp coordinates, colours, panel gaps for the paint shader
  for(const k of['front','rear'])for(const g of out[k]){g.computeBoundingBox();const a=g.boundingBox,cx=(a.min.x+a.max.x)/2,cy=(a.min.y+a.max.y)/2,H=Math.min(a.max.y-a.min.y,Math.max(.03,a.max.x-a.min.x))/2,p=g.attributes.position,u=new Float32Array(p.count*2);for(let i=0;i<p.count;i++){u[i*2]=(p.getX(i)-cx)/H;u[i*2+1]=(p.getY(i)-cy)/H}g.setAttribute('uv',new T.BufferAttribute(u,2))}
  const at=l=>{let n=0,X=0,Y=0,Z2=0;for(const g of l){const a=g.boundingBox,x=(a.min.x+a.max.x)/2,y=(a.min.y+a.max.y)/2;if(x<.3||y>1.3||y<sill+.25)continue;n++;X+=x;Y+=y;Z2+=(a.min.z+a.max.z)/2}return n?[X/n,Y/n,Z2/n]:[W*.38,.65,0]};
  const o={};o.lf=at(out.front);o.lr=at(out.rear);for(const k in out)if(out[k].length){if(k==='dark'||k==='chrome')for(const g of out[k])if(!g.attributes.color)tint(g,k==='dark'?'#1a1b1d':'#c9cdd0');o[k]=mergeG(out[k])}
  o.axles=ax;const dr=b.win[0][1]-.045;o.U={pA:new T.Vector4(b.zc+.05,saloon?b.zb-.04:-9,h,W/2),pB:new T.Vector4(ax[0],ax[1],ar,sill),pD:new T.Vector4(F[0]-.1,dr,Math.max(b.win[1][1]-.06,ax[1]+ar*.35),saloon?0:1),pE:new T.Vector4(sill+.4,0,0,0)};return o}
// one seated driver, origin at the seat, facing +z
export function driverGeo(){const g=[],ball=(r,sx,sy,sz,x,y,z,c,rx=0)=>{const q=new T.SphereGeometry(r,14,10);q.scale(sx,sy,sz);if(rx)q.rotateX(rx);q.translate(x,y,z);g.push(tint(q,c))},limb=(a,b,r,c)=>{const A=new T.Vector3(...a),B=new T.Vector3(...b),d=B.clone().sub(A),q=new T.CapsuleGeometry(r,d.length(),4,8);q.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),d.clone().normalize()));q.translate(...A.add(B).multiplyScalar(.5).toArray());g.push(tint(q,c))};
  const skin='#c99673',top='#2d3a4a';ball(.2,1,1.5,.62,0,.34,-.12,top,-.16);ball(.1,2.15,.7,.85,0,.53,-.17,top);limb([0,.6,-.15],[0,.68,-.14],.05,skin);ball(.105,.86,1.14,.98,0,.8,-.11,skin);ball(.112,.88,.95,.98,0,.845,-.135,'#1c1512');ball(.02,.8,1,1,0,.79,-.0,skin);
  for(const x of[-1,1]){limb([x*.21,.52,-.15],[x*.24,.3,.06],.05,top);limb([x*.24,.3,.06],[x*.14,.38,.3],.038,skin);limb([x*.1,.1,-.05],[x*.13,.14,.38],.075,'#1c2027')}return mergeG(g)}
