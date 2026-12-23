#!/usr/bin/env python3
"""One clean step cycle from motion capture (mocap.cs.cmu.edu, BVH by B. Hahne) for the skeleton of people.py.
usage: motion.py <people work dir>/m0.json <out.json> name=clip.bvh[:flip] ..."""
import sys, json
import numpy as np
from scipy.spatial.transform import Rotation as R, Slerp
J=json.load(open(sys.argv[1])); B=J['bones']; P=J['parent']; rest=np.array(J['joints']); N=40
SRC={'hips':'Hips','sp1':'LowerBack','sp2':'Spine','chest':'Spine1','neck':'Neck','head':'Head'}
for s,S in (('L','Left'),('R','Right')): SRC|={'clav'+s:S+'Shoulder','uarm'+s:S+'Arm','farm'+s:S+'ForeArm','thigh'+s:S+'UpLeg','shin'+s:S+'Leg','foot'+s:S+'Foot','toe'+s:S+'ToeBase'}
NEXT={}
for s in 'LR': NEXT|={'uarm'+s:'farm'+s,'farm'+s:'hand'+s,'thigh'+s:'shin'+s,'shin'+s:'foot'+s}
def bvh(p):
    names,par,off,ch,st=[],[],[],[],[]; L=open(p).read().split('\n'); i=0; end=False
    while 'MOTION' not in L[i]:
        a=L[i].split()
        if a and a[0] in('ROOT','JOINT'): names.append(a[1]); par.append(st[-1] if st else -1); st.append(len(names)-1); ch.append([])
        elif a and a[0]=='End': st.append(-2)
        elif a and a[0]=='OFFSET' and st[-1]!=-2: off.append([float(x) for x in a[1:]])
        elif a and a[0]=='CHANNELS': ch[st[-1]]=a[2:]
        elif a and a[0]=='}': st.pop()
        i+=1
    M=np.array([[float(x) for x in l.split()] for l in L[i+3:] if l.strip()]); G=[None]*len(names); X=[None]*len(names); k=0
    for b in range(len(names)):
        c=ch[b]; loc=np.tile(off[b],(len(M),1)).astype(float); ax='';an=[]
        for q in c:
            if q.endswith('position'): loc[:,'XYZ'.index(q[0])]=M[:,k]
            else: ax+=q[0]; an.append(M[:,k])
            k+=1
        r=R.from_euler(ax,np.array(an).T,degrees=True) if ax else R.identity(len(M))
        if par[b]<0: G[b]=r; X[b]=loc
        else: G[b]=G[par[b]]*r; X[b]=X[par[b]]+G[par[b]].apply(loc)
    return names,G,np.array(X)
def arc(a,b):
    a=a/np.linalg.norm(a); b=b/np.linalg.norm(b); c=np.cross(a,b); s=np.linalg.norm(c); return R.from_rotvec(c/max(s,1e-9)*np.arctan2(s,a@b))
out={'bones':B,'n':N}
for spec in sys.argv[3:]:
    name,f=spec.split('='); names,G,X=bvh(f); ix={n:i for i,n in enumerate(names)}; T0=slice(1,None)
    tr=X[ix['Hips'],-1]-X[ix['Hips'],1]; yaw=R.from_euler('y',-np.arctan2(tr[0],tr[2])); leg=np.linalg.norm(X[ix['LeftUpLeg'],0]-X[ix['LeftLeg'],0])+np.linalg.norm(X[ix['LeftLeg'],0]-X[ix['LeftFoot'],0])
    Q={}
    for b,s in SRC.items():
        g=yaw*(G[ix[s]][T0]*G[ix[s]][0].inv())
        if b in NEXT: g=g*arc(rest[B.index(NEXT[b])]-rest[B.index(b)],X[ix[SRC.get(NEXT[b],{'handL':'LeftHand','handR':'RightHand'}.get(NEXT[b]))],0]-X[ix[s],0])
        Q[b]=g
    x=np.stack([yaw.apply(X[i][T0]) for i in range(len(names))]); d=x[ix['LeftFoot'],:,2]-x[ix['RightFoot'],:,2]; n=len(d); pose=np.concatenate([x[i]-x[ix['Hips']] for i in range(len(names))],1)
    best=None
    for p in range(50,min(170,n-6)):
        for a in range(0,n-p-1,2):
            e=np.abs(pose[a]-pose[a+p]).mean()+np.abs((pose[a+1]-pose[a])-(pose[a+p+1]-pose[a+p])).mean()*3
            if d[a:a+p].max()-d[a:a+p].min()<.7*(d.max()-d.min()): continue
            if best is None or e<best[0]: best=(e,a,p)
    e,a,p=best; a0=a; rt=np.linspace(0,1,N,endpoint=False); fr={}
    ph=np.argmax(d[a:a+p]); # left heel strike first
    def at(fn,t):  # value at cycle time t with the seam blended away
        t=(t+ph/p)%1; w=np.clip((t-.82)/.18,0,1); return fn(a+t*p),fn(a+t*p-p) if a+t*p-p>=0 else None,w
    for b,g in Q.items():
        S=Slerp(np.arange(n),g); q=[]
        for t in rt:
            u=(t+ph/p)%1; r=S(a+u*p); w=np.clip((u-.85)/.15,0,1)
            if w>0: # lean towards the first pose, so the end meets the start
                dl=S(a)*S(a+p).inv(); r=R.from_rotvec(dl.as_rotvec()*w)*r
            q.append(r)
        Q[b]=R.concatenate(q)
    hy=x[ix['Hips'],:,1]; hx=x[ix['Hips'],:,0]; u=(rt+ph/p)%1; tt=a+u*p; I=lambda v:np.interp(tt,np.arange(n),v)
    y=I(hy); w=np.clip((u-.85)/.15,0,1); y=y+w*(hy[a]-hy[a+p]); hxl=hx-np.interp(np.arange(n),[a,a+p],[hx[a],hx[a+p]]); sx=I(hxl)
    stride=np.linalg.norm(x[ix['Hips'],a+p]-x[ix['Hips'],a])/leg; stand=X[ix['Hips'],0,1]
    loc=[]
    for i,b in enumerate(B):
        k=b
        if b.startswith('ftw') or b.startswith('hand'): loc.append(None); continue
        if b not in Q: loc.append(None); continue
        pb=P[i]
        while pb>=0 and B[pb] not in Q: pb=P[pb]
        q=Q[b] if pb<0 else Q[B[pb]].inv()*Q[b]; v=q.as_quat(); v*=np.where(v[:,3:]<0,-1,1); loc.append([round(float(z),4) for z in v.ravel()])
    foot=np.minimum(x[ix['LeftToeBase'],:,1],x[ix['RightToeBase'],:,1])
    out[name]=dict(q=loc,y=[round(float(z),4) for z in (y-y.max())/leg],x=[round(float(z),4) for z in (sx-sx.mean())/leg],stride=round(float(stride),4),sec=round(p/120,3))
    print(name,'cycle',p,'frames at',a,'err',round(e,3),'stride/leg',round(stride,2),'m',round(stride*.86,2),'speed',round(stride*.86/(p/120),2),'bob',round(float((y.max()-y.min())/leg*.86),3))
json.dump(out,open(sys.argv[2],'w'),separators=(',',':'))
