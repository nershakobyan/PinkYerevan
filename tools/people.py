#!/usr/bin/env python3
"""Builds the people of the game from MakeHuman parts (CC0): body shape, skin, clothes, shoes, hair, eyes, brows and lashes.
usage: people.py <makehuman source: .../makehuman/data> <makehuman-data package: .../makehuman/data> <work dir> [model ...]
Writes <work>/<model>.json + .f32 for people-lod.mjs, which makes the levels of detail and data/people/*.
"""
import sys, os, json, re
import numpy as np
from PIL import Image
from scipy.ndimage import uniform_filter as box, gaussian_filter as blur
SRC, PKG, OUT = sys.argv[1:4]
# the bones the game moves; every other MakeHuman bone gives its weight to the nearest parent in this list
BONES = ['hips','sp1','sp2','chest','neck','head','jaw']
for s in 'LR': BONES += [b+s for b in ('eye','lid','clav','uarm','farm','ftw','hand','fa','fb','t1','t2','thigh','shin','foot','toe')]
MAP = {'root':'hips','spine05':'sp1','spine03':'sp2','spine01':'chest','neck01':'neck','head':'head','jaw':'jaw'}
for s in 'LR':
    MAP |= {f'eye.{s}':'eye'+s,f'orbicularis03.{s}':'lid'+s,f'clavicle.{s}':'clav'+s,f'upperarm01.{s}':'uarm'+s,f'lowerarm01.{s}':'farm'+s,f'lowerarm02.{s}':'ftw'+s,f'wrist.{s}':'hand'+s,
            f'finger1-1.{s}':'t1'+s,f'finger1-2.{s}':'t2'+s,f'upperleg01.{s}':'thigh'+s,f'lowerleg01.{s}':'shin'+s,f'foot.{s}':'foot'+s}
    for i in '2345': MAP |= {f'finger{i}-1.{s}':'fa'+s, f'finger{i}-2.{s}':'fb'+s}
    for i in '12345': MAP |= {f'toe{i}-1.{s}':'toe'+s}
PARENT = {'hips':None,'sp1':'hips','sp2':'sp1','chest':'sp2','neck':'chest','head':'neck','jaw':'head'}
for s in 'LR':
    for a,b in zip(('eye','lid'),('head','head')): PARENT[a+s]=b
    for a,b in (('uarm','clav'),('farm','uarm'),('ftw','farm'),('hand','ftw'),('fa','hand'),('fb','fa'),('t1','hand'),('t2','t1'),('shin','thigh'),('foot','shin'),('toe','foot')): PARENT[a+s]=b+s
    PARENT['clav'+s]='chest'; PARENT['thigh'+s]='hips'
SKIN,HAIR,TOP,PANTS,SHOE,EYE,LASH,COAT = range(8)

def load_obj(p):
    v,t,f,ft,g,cur=[],[],[],[],[],''
    for l in open(p):
        a=l.split()
        if not a: continue
        if a[0]=='v': v.append([float(x) for x in a[1:4]])
        elif a[0]=='vt': t.append([float(x) for x in a[1:3]])
        elif a[0]=='g': cur=a[1]
        elif a[0]=='f':
            q=[x.split('/') for x in a[1:]]
            f.append([int(x[0])-1 for x in q]+[int(q[0][0])-1]*(4-len(q))); ft.append([int(x[1])-1 for x in q]+[int(q[0][1])-1]*(4-len(q))); g.append(cur)
    return np.array(v),np.array(t),np.array(f),np.array(ft),np.array(g)
BV,BT,BF,BFT,BG = load_obj(f'{SRC}/3dobjs/base.obj')
TC={}
def target(n):
    if n not in TC:
        i,d=[],[]
        for l in open(f'{SRC}/targets/{n}.target'):
            if l[0]=='#' or not l.strip(): continue
            a=l.split(); i.append(int(a[0])); d.append([float(x) for x in a[1:4]])
        TC[n]=(np.array(i,int),np.array(d).reshape(-1,3))
    return TC[n]
def shape(m):
    v=BV.copy(); g=m['g']; age=m.get('age',0) # 0 young .. 1 old
    mu,we=m.get('mus',0),m.get('wt',0)          # -1 .. 1
    T=[]
    def tri(x,lo,mid,hi): return [(mid,1-abs(x)),((hi if x>0 else lo),abs(x))]
    for a,wa in (('young',1-age),('old',age)):
        T.append((f'macrodetails/caucasian-{g}-{a}',wa))
        for M,wm in tri(mu,'minmuscle','averagemuscle','maxmuscle'):
            for W,ww in tri(we,'minweight','averageweight','maxweight'):
                T.append((f'macrodetails/universal-{g}-{a}-{M}-{W}',wa*wm*ww))
                for P,wp in (('idealproportions',m.get('prop',.5)),): T.append((f'macrodetails/proportions/{g}-{a}-{M}-{W}-{P}',wa*wm*ww*wp))
                h=m.get('h',0)
                T.append((f'macrodetails/height/{g}-{a}-{M}-{W}-'+('maxheight' if h>0 else 'minheight'),wa*wm*ww*abs(h)))
    for n,w in m.get('t',{}).items():
        if '/*-' in n: T+= [(n.replace('*',s),w) for s in 'lr']
        else: T.append((n,w))
    for n,w in T:
        if abs(w)<1e-4: continue
        if not os.path.exists(f'{SRC}/targets/{n}.target'): print('  no target',n); continue
        i,d=target(n); v[i]+=d*w
    return v
# --- weights on the base mesh
sk=json.load(open(f'{SRC}/rigs/default.mhskel')); WJ=json.load(open(f'{SRC}/rigs/default_weights.mhw'))['weights']
def up(b):
    while b not in MAP: b=sk['bones'][b]['parent']
    return BONES.index(MAP[b])
W=np.zeros((len(BV),len(BONES)))
for b,l in WJ.items():
    a=np.array(l,float).reshape(-1,2)
    if len(a): np.add.at(W[:,up(b)],a[:,0].astype(int),a[:,1])
s=W.sum(1); W[s<=0,0]=1; W/=W.sum(1,keepdims=True)
def joints(v):
    j={}
    def at(n): return v[sk['joints'][n]].mean(0)
    for mh,b in MAP.items():
        h=at(sk['bones'][mh]['head'])
        j.setdefault(b,[]).append(h)
    return np.array([np.mean(j[b],0) for b in BONES])
# --- clothes made for the base mesh
def clo(d,name=None):
    name=name or os.path.basename(d); p=f'{PKG}/{d}/{name}.mhclo'; ref,dele,scale,mode,mat=[],[],{},None,None
    for l in open(p,errors='ignore'):
        a=l.split()
        if not a or a[0][0]=='#': continue
        if a[0] in('x_scale','y_scale','z_scale'): scale[a[0][0]]=(int(a[1]),int(a[2]),float(a[3]))
        elif a[0]=='obj_file': obj=a[1]
        elif a[0]=='verts': mode='v'
        elif a[0]=='delete_verts': mode='d'
        elif a[0]=='material': mat=a[1]
        elif mode=='v' and re.match(r'^\d',a[0]):
            ref.append([float(x) for x in a] if len(a)>=9 else [float(a[0])]*3+[1,0,0,0,0,0])
        elif mode=='d' and re.match(r'^\d',a[0]):
            i=0
            while i<len(a):
                if i+2<len(a) and a[i+1]=='-': dele+=range(int(a[i]),int(a[i+2])+1); i+=3
                else: dele.append(int(a[i])); i+=1
        
    z=np.load(f'{PKG}/{d}/{obj[:-4]}.npz'); f=z['fvert'].astype(int); ft=z['fuvs'].astype(int)
    if 'nfaces' in z and f.shape[1]==4: pass
    return dict(ref=np.array(ref),dele=dele,scale=scale,f=f,ft=ft,t=z['texco'].astype(float),name=name)
def fit(c,v):
    r=c['ref']; i=r[:,:3].astype(int); w=r[:,3:6]; o=r[:,6:9].copy()
    for k,a in enumerate('xyz'):
        if a in c['scale']: p,q,d=c['scale'][a]; o[:,k]*=abs(v[p,k]-v[q,k])/d
    p=(v[i]*w[:,:,None]).sum(1)+o; ww=(W[i]*w[:,:,None]).sum(1); ww=np.clip(ww,0,None); ww/=ww.sum(1,keepdims=True)
    return p,ww
def normals(p,f):
    n=np.zeros_like(p); a,b,c,d=(p[f[:,k]] for k in range(4)); m=np.cross(c-a,d-b); tri=f[:,3]==f[:,0]; m[tri]=np.cross(b-a,c-a)[tri]
    for k in range(4): np.add.at(n,f[:,k],m)
    return n/np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-9)
def comps(n,f):
    p=np.arange(n)
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
    a=np.concatenate([f[:,0],f[:,1],f[:,2]]); b=np.concatenate([f[:,1],f[:,2],f[:,3]])
    return connected_components(coo_matrix((np.ones(len(a)),(a,b)),(n,n)),directed=False)[1]
def tex(p): return Image.open(p).convert('RGBA')
def bleed(im):
    """spreads colour into the transparent parts, so smaller mip levels do not get dark edges"""
    a=np.asarray(im).astype(np.float32); rgb,al=a[...,:3],a[...,3:]/255; acc=rgb*al; w=al.copy()
    out=rgb.copy(); cur,cw=acc,w
    for r in (2,6,18,50):
        bl=box(cur,(2*r+1,2*r+1,1)); bw=box(cw,(2*r+1,2*r+1,1))
        m=(w<=.02)&(bw>1e-3); out=np.where(m,bl/np.maximum(bw,1e-3),out); w=np.where(m,1,w)
    return out
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'people_cast.py')).read())
SIZE=2048
def build(name,m):
    v=shape(m); parts=[]; hide=set()
    def add(c,png,kind,scale,nrm=None,ao=None,opt=0,fix=None,kinds=None):
        p,w=fit(c,v); n=normals(p,c['f']); hide.update(c['dele'])
        parts.append(dict(name=c['name'],p=p,w=w,n=n,f=c['f'],t=c['t'],ft=c['ft'],png=png,kind=kind,scale=scale,nrm=nrm,ao=ao,opt=opt,fix=fix,kinds=kinds))
    if m.get('shoes'): s=m['shoes']; add(clo(f'clothes/{s}'),f'{PKG}/clothes/{s}/{s}_diffuse.png',SHOE,.36); P=parts[-1]; hide.difference_update(np.where(v[:,1]>joints(v)[BONES.index('footL')][1]-.25)[0].tolist() if m.get('legs') else []); top=joints(v)[BONES.index('footL')][1]+.05; k=P['p'][P['f']][:,:,1].min(1)<top; P['f']=P['f'][k]; P['ft']=P['ft'][k]
    o=m['suit']; d=f'clothes/{o}'; q=f'{PKG}/{d}/{o}'
    add(clo(d),q+'_diffuse.png',TOP,m.get('ds',.5),q+'_normal.png' if os.path.exists(q+'_normal.png') else None,q+'_ao.png' if os.path.exists(q+'_ao.png') else None,fix=FIX.get(o),kinds=KINDS.get(o))
    for i,h in enumerate(m['hair']):
        f=[x for x in os.listdir(f'{PKG}/hair/{h}') if x.endswith('_diffuse.png')][0]; add(clo(f'hair/{h}'),f'{PKG}/hair/{h}/{f}',HAIR,.36,opt=i+1)
    b=m.get('brow',1); add(clo(f'eyebrows/eyebrow{b:03d}'),f'{PKG}/eyebrows/eyebrow{b:03d}/eyebrow{b:03d}.png',LASH,.3)
    l=m.get('lash',1); add(clo(f'eyelashes/eyelashes{l:02d}'),f'{PKG}/eyelashes/eyelashes{l:02d}/eyelashes{l:02d}.png',LASH,.3)
    # eyes
    ev,et,ef,eft,_=load_obj(f'{SRC}/eyes/low-poly/low-poly.obj') if os.path.exists(f'{SRC}/eyes/low-poly/low-poly.obj') else (0,)*5
    c=dict(ref=[],dele=[],scale={},f=ef,ft=eft,t=et,name='eyes'); ref=[];mode=0
    for l in open(f'{SRC}/eyes/low-poly/low-poly.mhclo'):
        a=l.split()
        if not a or a[0][0]=='#': continue
        if a[0] in('x_scale','y_scale','z_scale'): c['scale'][a[0][0]]=(int(a[1]),int(a[2]),float(a[3]))
        elif a[0]=='verts': mode=1
        elif mode and re.match(r'^\d',a[0]): ref.append([float(x) for x in a] if len(a)>=9 else [float(a[0])]*3+[1,0,0,0,0,0])
        elif a[0]=='delete_verts': mode=0
    c['ref']=np.array(ref); add(c,f'{SRC}/eyes/materials/{m.get("eye","brown")}_eye.png' if os.path.exists(f'{SRC}/eyes/materials/{m.get("eye","brown")}_eye.png') else f'{SRC}/eyes/materials/brown_eye.png',EYE,.16)
    # skin that shows
    hd=np.zeros(len(BV),bool); hd[[i for i in hide if i<len(BV)]]=True
    keep=(BG=='body')&~hd[BF].all(1)
    nb=normals(v,BF[BG=='body'])
    parts.append(dict(name='skin',p=v,w=W,n=nb,f=BF[keep],t=BT,ft=BFT[keep],png=f'{PKG}/skins/textures/{m["skin"]}.png',kind=SKIN,scale=.62,nrm='skin',ao=None,opt=0,fix=None,kinds=None))
    # --- atlas: every island of every part gets its own place
    rect=[]
    for P in parts:
        im=P['im']=tex(P['png']); S=np.array(im.size); P['cu']=cu=comps(len(P['t']),P['ft']); isl=np.unique(cu[P['ft'][:,0]]); bx=[]
        for k in isl:
            u=P['t'][cu==k]; a=np.floor(u.min(0)*S)-3; b=np.ceil(u.max(0)*S)+3; bx.append([*np.clip(a,0,S),*np.clip(b,0,S),[k]])
        ch=True
        while ch:
            ch=False
            for i in range(len(bx)):
                for j in range(i+1,len(bx)):
                    A,B=bx[i],bx[j]
                    if A and B and A[0]<B[2] and B[0]<A[2] and A[1]<B[3] and B[1]<A[3]: bx[i]=[min(A[0],B[0]),min(A[1],B[1]),max(A[2],B[2]),max(A[3],B[3]),A[4]+B[4]]; bx[j]=None; ch=True
            bx=[b for b in bx if b]
        P['uv']=np.zeros((len(P['t']),2))
        for b in bx:
            sc=P['scale']
            if P['kind']==SKIN: # hands and arms get less room than the face
                c=(np.array(b[:2])+b[2:4])/2/S; sc=.8 if c[0]>.55 and .3<c[1]<.8 else .4
            rect.append([P,b,sc])
    W2,H2=SIZE,m.get('H',1024)
    def pack(k):
        R=sorted(range(len(rect)),key=lambda i:-(rect[i][1][3]-rect[i][1][1])*rect[i][2]); sky=[(0,0,W2)]; pos={}
        for i in R:
            P,b,sc=rect[i]; w=max(4,int(np.ceil((b[2]-b[0])*sc*k)))+4; h=max(4,int(np.ceil((b[3]-b[1])*sc*k)))+4; best=None
            for a in range(len(sky)):
                x=sky[a][0]
                if x+w>W2: break
                y=0; j=a; r=w
                while r>0: y=max(y,sky[j][1]); r-=sky[j][2]-(max(0,x-sky[j][0]) if j==a else 0); j+=1
                if y+h<=H2 and (best is None or y+h<best[0]): best=(y+h,x,y)
            if not best: return None
            _,x,y=best; pos[i]=(x+2,y+2,w-4,h-4); ns=[]
            for sx,sy,sw in sky:
                e=sx+sw
                if e<=x or sx>=x+w: ns.append((sx,sy,sw)); continue
                if sx<x: ns.append((sx,sy,x-sx))
                if e>x+w: ns.append((x+w,sy,e-x-w))
            ns.append((x,y+h,w)); ns.sort(); sky=ns
        return pos
    k=1.35; pos=None
    while pos is None: k*=.97; pos=pack(k)
    print(name,'atlas scale',round(k,2),'rects',len(rect))
    D=np.zeros((H2,W2,4),np.float32); D[...,:3]=90; N=np.zeros((H2,W2,3),np.float32); N[...]=(128,128,255)
    for P in parts:
        im=P['im']; rgb=bleed(im) if P['kind'] in(HAIR,LASH) else np.asarray(im)[...,:3].astype(np.float32); al=np.asarray(im)[...,3].astype(np.float32)
        if P['kind'] not in(HAIR,LASH): al[:]=255
        S=im.size
        if P['fix']: rgb=P['fix'](rgb)
        if P['ao'] and os.path.exists(P['ao']): o=np.asarray(Image.open(P['ao']).convert('L').resize(S)).astype(np.float32)[...,None]; o=P['fix'](o,2) if P['fix'] else o; rgb=rgb*(.35+.65*o/255)
        P['rgb']=rgb; P['al']=al; nr=None
        if P['kind']==HAIR: # which way the strands run, as the cosine and sine of twice the angle
            g=blur(rgb.mean(-1),1); gx=np.gradient(g,axis=1)*(al>90); gy=np.gradient(g,axis=0)*(al>90); a=blur(gx*gx-gy*gy,14); c=blur(2*gx*gy,14); q=np.sqrt(a*a+c*c)+1e-6; nr=np.stack([128-a/q*120,128-c/q*120,np.full_like(a,128)],-1)
        elif P['nrm']=='skin':
            g=rgb.mean(-1); hp=g-blur(g,5); gx=np.gradient(hp,axis=1);gy=np.gradient(hp,axis=0); nr=np.stack([128-gx*7,128+gy*7,np.full_like(gx,255)],-1)
        elif P['nrm']: nr=np.asarray(Image.open(P['nrm']).convert('RGB').resize(S)).astype(np.float32); nr=P['fix'](nr,1) if P['fix'] else nr
        P['nr']=nr
    for i,(P,b,sc) in enumerate(rect):
        x,y,w,h=pos[i]; S=P['im'].size; box=(b[0],S[1]-b[3],b[2],S[1]-b[1])
        for src,dst,ch in ((P['rgb'],D,range(3)),(P['al'],D,[3]),(P['nr'],N,range(3))):
            if src is None: continue
            for c in ch:
                A=Image.fromarray(np.ascontiguousarray(src[...,c] if src.ndim==3 else src).astype(np.float32)); X0,Y0,X1,Y1=x-2,y-2,x+w+2,y+h+2; e=2*(b[2]-b[0])/w; e2=2*(b[3]-b[1])/h
                dst[Y0:Y1,X0:X1,c]=np.asarray(A.transform((w+4,h+4),Image.EXTENT,(box[0]-e,box[1]-e2,box[2]+e,box[3]+e2),Image.BICUBIC) if (b[2]-b[0])<=w else A.crop(tuple(int(q) for q in (box[0]-e,box[1]-e2,box[2]+e,box[3]+e2))).resize((w+4,h+4),Image.LANCZOS))
        sel=np.isin(P['cu'],b[4]); t=P['t'][sel]*S; P['uv'][sel]=np.stack([(x+(t[:,0]-b[0])/(b[2]-b[0])*w)/W2,(y+(b[3]-t[:,1])/(b[3]-b[1])*h)/H2],-1)
    D=np.clip(D,0,255).astype(np.uint8); N=np.clip(N,0,255).astype(np.uint8)
    Image.fromarray(D,'RGBA').save(f'{OUT}/{name}.png'); Image.fromarray(N).resize((W2//2,H2//2),Image.LANCZOS).save(f'{OUT}/{name}_n.png')
    # --- one mesh
    J=joints(v); lo=min(P['p'][np.unique(P['f'])][:,1].min() for P in parts); V=[];I=[];base=0; mean=np.zeros((8,3)); cnt=np.zeros(8)
    eyeY=J[BONES.index('eyeL')]
    for P in parts:
        key=np.stack([P['f'].ravel(),P['ft'].ravel()],1); u,inv=np.unique(key,axis=0,return_inverse=True); inv=inv.reshape(-1,4)+base
        vi,ti=u[:,0],u[:,1]; w=P['w'][vi]; o=np.argsort(-w,1)[:,:4]; ww=np.take_along_axis(w,o,1); ww/=ww.sum(1,keepdims=True)
        kd=np.full(len(u),P['kind'],float); mask=np.zeros(len(u)); p=P['p'][vi]
        if P['kinds'] is not None or P['kind']==TOP:
            kd=kindsof(P,vi,ti,p,J)
        if P['kind']==SKIN: # beard: chin, jaw and upper lip; the shader draws it
            q=p-eyeY; hd=w[:,BONES.index('head')]+w[:,BONES.index('jaw')]; y=q[:,1]; f=q[:,2]
            mask=np.clip((-.34-y)/.16,0,1)*np.clip((f+1.25)/.35,0,1)*(hd>.35)
        px=(P['uv'][ti]*[W2,H2]).astype(int); col=D[np.clip(px[:,1],0,H2-1),np.clip(px[:,0],0,W2-1)]
        for kk in range(8):
            s=(kd==kk)&(col[:,3]>120)
            if s.any(): mean[kk]+=((col[s,:3]/255.)**2.2).sum(0); cnt[kk]+=s.sum()
        V.append(np.concatenate([(p-[0,lo,0])*.1,P['n'][vi],P['uv'][ti],o,ww,kd[:,None],np.full((len(u),1),P['opt']),mask[:,None]],1))
        t=np.concatenate([inv[:,[0,1,2]],inv[:,[0,2,3]]]); I.append(t[(t[:,0]!=t[:,1])&(t[:,1]!=t[:,2])&(t[:,0]!=t[:,2])]); base+=len(u)
    V=np.concatenate(V).astype(np.float32); I=np.concatenate(I).astype(np.uint32)
    V.tofile(f'{OUT}/{name}.f32'); I.tofile(f'{OUT}/{name}.u32')
    json.dump(dict(name=name,female=m['g']=='female',age=m.get('age',0),h=float((V[:,1]).max()),bones=BONES,parent=[BONES.index(PARENT[b]) if PARENT[b] else -1 for b in BONES],joints=((J-[0,lo,0])*.1).round(4).tolist(),mean=(mean/np.maximum(cnt,1)[:,None]).round(4).tolist(),hair=len(m['hair']),parts={P['name']:len(P['f']) for P in parts},v=len(V),t=len(I)),open(f'{OUT}/{name}.json','w'))
    print('  verts',len(V),'tris',len(I),{P['name']:len(P['f']) for P in parts})
if __name__=='__main__':
    os.makedirs(OUT,exist_ok=True)
    for n in (sys.argv[4:] or CAST): build(n,CAST[n])
