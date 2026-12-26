# Turns free car models by several artists into cars for the game. Needs "pip install bpy pillow".
#   python tools/cars/free.py <folder with the unpacked .glb files> [name ...]
# The models come from https://github.com/pedrosoandre/carros (its assets folder), all CC BY 4.0; the authors are in CARS below
# and must stay credited in the game. Blender cannot read their meshopt compression: write them out plain first, for example
# with gltf-transform (dequantize, and without EXT_meshopt_compression).
# Changed here: turned, resized, thinned out, sorted into the game's paint, glass, lamps and trim; badges and plates left out.
import sys,os,math;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from kit import *
from mathutils.geometry import barycentric_transform
from PIL import Image
OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../data/cars/')
AMBER='chrome#c8570c';CLEAR='chrome#d6d9db'
def lada7(m,o,c):
    if o.startswith('Wheel'):return 'wheel' if o.startswith('Wheel L P') else None
    if o.startswith(('kapot_hrom','bag_hrom','bag_plastik','PBamp_obshivka','base_svet','base_Fari')):return None
    if m=='povorotniki':return 'rear' if c.z<-1.9 else AMBER
    return {'hrom':'chrome#b9bdc0','rezina':'dark#0a0a0b','plastik':'dark#121214','BaseColorCuzov':'paint','steclo':'glass','indicator':'dark#1a1a1b','obshivka':'dark#3a3632','stopari':'chrome#7a0d0d','material':'front','material_13':'chrome#e2e6e8','material_14':AMBER}[m]
def lada3(m,o,c):
    if m=='FrontFaravaz':return 'front' if c.z>1.6 and c.y<.7 else CLEAR
    if m=='2103PovorotnikL':return AMBER
    return {'Lada2103':'paint','Jiga_Hrom':'chrome#c4c8cb','.002':'chrome#c4c8cb','Suspension.001':'dark#111113','FrontFaravazDalniy':'front','2103PovorotnikR':AMBER,'Lada2103_signal_R':AMBER,'Lada2103zadfara':'rear','Lada2103_glass':'glass',
      'Torpedoplastic2103':'dark#1b1512','2103Kojzam':'dark#3a241a','2103Divan':'dark#1e1612','VAZPotolok2103':'dark#6d675c','Lada2103_melochi':'dark#202022','Lada2103_gauges':'dark#202022','black':'dark#0b0b0c','steer_02a':'dark#0b0b0c','material':'chrome#e2e6e8'}.get(m)
def gen(m,o,c):                                        # one painted-on picture for the whole body
    if m.startswith('Whee') or o.startswith('Wheel_'):return None
    return 'glass' if m.startswith('Glass') else 'optics' if m.startswith('Optics') else 'skin'
def ucb(m,o,c):
    if m.startswith(('RB1c','Numberplates','Carbadges')):return None
    if 'Bodymat' in m or 'bodymat' in m:return 'paint'
    if m.startswith('UCB_Lights'):
        if 'Transperent' in m:return 'glass' if any(w in o for w in('Glass_Body','Body_glass','Glass_Driver','Glass_Passanger','Glass_Rear','Windshield')) else None
        return 'optics'
    return 'tint' if m.startswith('UCB_Interior') else 'skin'
G=lambda **k:dict(rule=gen,by='Comrade1280',**k)
# src, who made it, where the B pillar and the driver's door are (game metres), number plate heights
CARS={
 'sevan':dict(src='lada-2107',by='tiunov.se',rule=lada7,nose=(0,-1),L=4.12,W=1.64,cabin=1,pb=-.16,seat=.06,door=(.84,-.16),far=('rezina','indicator','obshivka','stopari'),H=1.42,plate=(.42,.6),keep={'plastik':.4,'hrom':.6,'rezina':.35,'indicator':.15,'stopari':.12}),
 'gyumri':dict(src='lada-vaz-2103',by='Black Snow',rule=lada3,nose=(0,1),L=4.12,W=1.62,far=('Suspension.001','2103Kojzam','2103Divan','Torpedoplastic2103','VAZPotolok2103','steer_02a','Lada2103_melochi','Lada2103_gauges','.002','black'),H=1.4,cabin=1,pb=-.23,seat=-.1,door=(.7,-.23),plate=(.37,.5),keep={'Lada2103':.9,'Jiga_Hrom':.32,'Suspension.001':.3,'2103Kojzam':.12,'Torpedoplastic2103':.3,'steer_02a':.4,'VAZPotolok2103':.4,'.002':.6}),
 'kond':G(src='generico-compacto',L=3.75,W=1.64,pb=-.1,door=(.85,-.1),plate=(.38,.5)),
 'hrazdan':G(src='generico-hatch',L=4.56,W=1.78,pb=-.2,door=(.9,-.2),plate=(.4,.62)),
 'nairi':G(src='generico-coupe',L=4.52,W=1.74,pb=-.45,door=(.8,-.45),plate=(.42,.44)),
 'masis':dict(src='generico-sedan-80',by='Daniel Zhabotinsky',rule=ucb,nose=(1,0),L=4.82,W=1.79,H=1.4,cabin=1,pb=-.2,seat=-.1,door=(.75,-.2),plate=(.43,.62),cells=('UCB_BOTTOM_GT',)),
 'aragats':G(src='generico-suv',flip=True,L=4.62,W=1.9,pb=-.2,door=(.95,-.2),plate=(.55,.8)),
 'khustup':G(src='generico-offroad',L=4.3,W=1.86,pb=-.35,door=(.75,-.35),plate=(.6,.75)),
 'syunik':G(src='generico-picape',bed=(.8,-2.5,-.72),L=5.24,W=1.93,pb=.2,rows=1,door=(1.1,0),plate=(.55,.65)),
 'lori':dict(src='generico-van-92',by='Daniel Zhabotinsky',rule=ucb,nose=(1,0),L=5.5,W=1.99,H=2.24,cabin=1,pb=.85,seat=1.1,door=(1.75,.85),plate=(.46,.52),cells=('UCB_BOTTOM',)),
 'zvart':G(src='generico-esportivo',L=4.66,W=2.02,pb=-.45,rows=1,door=(.75,-.55),plate=(.3,.45)),
 'vanadzor':G(src='generico-perua',L=4.55,W=1.74,pb=-.15,door=(.9,-.15),plate=(.42,.47)),
}
def pil(m,socket):
    n=next(x for x in m.node_tree.nodes if x.type=='BSDF_PRINCIPLED')
    def up(s,d=0):
        for l in s.links:
            if l.from_node.type=='TEX_IMAGE':return l.from_node.image
            if d<5:
                for i in l.from_node.inputs:
                    r=up(i,d+1)
                    if r:return r
    im=up(n.inputs[socket])
    if not im:return None
    import numpy as np
    w,h=im.size;a=np.empty(w*h*4,np.float32);im.pixels.foreach_get(a);a=(a.reshape(h,w,4)[::-1]*255+.5).clip(0,255).astype('uint8');return Image.fromarray(a,'RGBA').convert('RGB')
def groups(L):
    """triangles that touch each other, together"""
    key=lambda p:(round(p.x*300),round(p.y*300),round(p.z*300));par={}
    def root(a):
        while par.setdefault(a,a)!=a:a=par[a]
        return a
    for q,_ in L:
        a=root(key(q[0]))
        for p in q[1:]:par[root(key(p))]=a
    grp={}
    for q,n in L:grp.setdefault(root(key(q[0])),[]).append((q,n))
    return list(grp.values())
def skin(name,C,mats):
    """the painted-on pictures as two: colour (paint only keeps its shading, in grey) and what each spot is (r paint, g roughness, b metal)"""
    import numpy as np
    if C['rule'] is gen:
        m=bpy.data.materials[mats[0]];a=np.asarray(pil(m,'Base Color'),np.float32)/255;q=np.asarray(pil(m,'Roughness').resize((a.shape[1],a.shape[0])),np.float32)/255
        paint=((q[...,1]<.32)&(q[...,2]<.35)).astype(np.float32);v=a.max(2);top=np.percentile(v[(paint>.5)&(v>.06)],65);g=np.clip(v/top,0,1)**.5;a=a*(1-paint[...,None])+g[...,None]*paint[...,None]
        k=np.stack([paint,q[...,1],q[...,2]],2)
    else:
        W=1024;a=np.ones((W,W*len(C['cells']),3),np.float32);k=np.zeros_like(a)
        for i,n in enumerate(C['cells']):
            m=bpy.data.materials[n]
            for d,s in((a,'Base Color'),(k,'Roughness')):d[:,i*W:i*W+W]=np.asarray(pil(m,s).resize((W,W)),np.float32)/255
        k[...,0]=0
    im=lambda z:Image.fromarray((z.clip(0,1)*255+.5).astype('uint8'))
    A=im(a);K=im(k)
    if K.width>=1024:K=K.resize((K.width//2,K.height//2),Image.BOX)
    A.save(OUT+name+'-skin.webp',quality=86,method=6);K.save(OUT+name+'-mask.webp',quality=88,method=6)
def convert(name,folder):
    C=CARS[name];bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=os.path.join(folder,C['src']+'.glb'));ob=[o for o in bpy.context.scene.objects if o.type=='MESH']
    raw=[]                                               # object, material, 3 points, 3 normals, 3 uvs
    for o in ob:
        me=o.data;me.calc_loop_triangles();mw=o.matrix_world;nm=mw.to_3x3().inverted().transposed();u=me.uv_layers.active;a=lambda v:Vector((v[0],v[2],-v[1]))
        P=[a(mw@v.co) for v in me.vertices];cn=[a(nm@c.vector).normalized() for c in me.corner_normals]
        for t in me.loop_triangles:raw.append((o.name,me.materials[t.material_index].name,[P[i] for i in t.vertices],[cn[l] for l in t.loops],[tuple(u.data[l].uv) for l in t.loops] if u else [(0,0)]*3))
    sample={}
    def tint(m,uv):
        if m not in sample:sample[m]=pil(bpy.data.materials[m],'Base Color')
        im=sample[m];w,h=im.size;return im.getpixel((min(w-1,int(uv[0]%1*w)),min(h-1,int((1-uv[1]%1)*h))))
    def hue(m,uvs):
        c=[0,0,0]
        for a in((.34,.33,.33),(.6,.2,.2),(.2,.6,.2),(.2,.2,.6)):
            q=tint(m,(sum(x*u[0] for x,u in zip(a,uvs)),sum(x*u[1] for x,u in zip(a,uvs))));c=[x+y for x,y in zip(c,q)]
        r,g,b=c;return 'red' if r>2.2*g+20 else 'amber' if r>1.35*g+20 and g>1.5*b else 'clear'
    nose=C.get('nose')
    if not nose:                                         # turned at an angle: the wheels tell how, the lamps tell which end is the front
        big=[r for r in raw if C['rule'](r[1],r[0],None)=='skin'];lo=[min(p[i] for r in big for p in r[2]) for i in(0,2)];hi=[max(p[i] for r in big for p in r[2]) for i in(0,2)];w=[]
        for o in ob:
            if not o.name.startswith('Wheel_') or not any(m.name.startswith('Whee') for m in o.data.materials):continue
            q=[p for r in raw if r[0]==o.name for p in r[2]];c=[(min(p[i] for p in q)+max(p[i] for p in q))/2 for i in(0,2)]
            if all(lo[i]-.05<c[i]<hi[i]+.05 for i in(0,1)):w.append(c)
        a=w[0];d=sorted(((x[0]-a[0],x[1]-a[1]) for x in w[1:]),key=lambda q:math.hypot(*q))[1];n=math.hypot(*d);nose=(d[0]/n,d[1]/n);s=0
        for r in raw:
            if r[1].startswith('Optics'):
                f=sum(p.x*nose[0]+p.z*nose[1] for p in r[2])/3;h=hue(r[1],r[4]);s+=f*(1 if h=='clear' else -1 if h=='red' else 0)
        if (s<0)!=C.get('flip',False):nose=(-nose[0],-nose[1])
    nx,nz=nose;rot=lambda v:Vector((v.x*nz-v.z*nx,v.y,v.x*nx+v.z*nz));raw=[(o,m,[rot(p) for p in P],[rot(n) for n in N],U) for o,m,P,N,U in raw]
    # wheels: where and how big
    wh=[r for r in raw if r[1].startswith(('Whee','RB1c','Scene_-_Root')) and (C['rule'] is not gen or any(True for _ in r))]
    paint=[r for r in raw if C['rule'](r[1],r[0],sum(r[2],Vector())/3) in('paint','skin')];bx=lambda R,i:(min(p[i] for r in R for p in r[2]),max(p[i] for r in R for p in r[2]))
    zb=bx(paint,2);xb=bx(paint,0);wh=[r for r in wh if zb[0]<r[2][0].z<zb[1] and xb[0]-.1<r[2][0].x<xb[1]+.1];mx=sum(bx(wh,0))/2;fr=[r for r in wh if r[2][0].z>sum(zb)/2];re=[r for r in wh if r[2][0].z<=sum(zb)/2]
    ends=bx([r for r in raw if C['rule'](r[1],r[0],sum(r[2],Vector())/3)],2);mz=sum(ends)/2;y0=bx(wh,1)[0];R=(bx(re,1)[1]-y0)/2;belt=y0+(bx(paint,1)[1]-y0)*.5
    half=max(abs(p.x-mx) for r in paint for p in r[2] if p.y<belt);sx=C['W']/2/half;sz=C['L']/(ends[1]-ends[0]);sy=C['H']/(bx(paint,1)[1]-y0) if 'H' in C else (sx+sz)/2
    f=lambda p:Vector(((p.x-mx)*sx,(p.y-y0)*sy,(p.z-mz)*sz));g=lambda n:Vector((n.x/sx,n.y/sy,n.z/sz)).normalized()
    ax=[round((sum(bx(q,2))/2-mz)*sz,3) for q in(fr,re)]
    parts={};lamps={'front':[],'rear':[]};wheel=[];mats=[]
    for o,m,P,N,U in raw:
        q=[f(p) for p in P];n=[g(v) for v in N]
        if 'bed' in C:                                     # a flat cargo floor at the height the game loads things
            fy,z0,z1=C['bed']
            for p in q:
                if abs(p.x)<.8 and z0<p.z<z1 and .66<p.y<.93:p.y=fy
        mid=sum(q,Vector())/3;key=C['rule'](m,o,mid)
        if not key:continue
        if key=='wheel':wheel.append((m,P,N,U));continue
        if key=='tint':                                    # the cabin: its picture boiled down to one colour a triangle
            c=[sum(tint(m,u)[i] for u in U+[(sum(u[0] for u in U)/3,sum(u[1] for u in U)/3)])/4 for i in range(3)];key='dark#%02x%02x%02x'%tuple(min(255,round(v/16)*16+8) for v in c)
        if key=='optics':h=hue(m,U);key=AMBER if h=='amber' else(('rear' if mid.z<-1 else 'chrome#7a0d0d') if h=='red' else 'front' if mid.z>1 else CLEAR)
        if key in lamps:lamps[key].append((q,n));continue
        if key=='skin':
            if C['rule'] is ucb:i=C['cells'].index(m);U=[((i+min(1,max(0,u[0])))/len(C['cells']),min(1,max(0,u[1]))) for u in U]
            elif m not in mats:mats.append(m)
            parts.setdefault(('paint',m),[]).append((q,n,U))
        else:parts.setdefault((key,m),[]).append((q,n,[(2,2)]*3 if key=='paint' and C['rule'] is ucb else U))
    has=C['rule'] in(gen,ucb)
    if has:skin(name,C,mats)
    def put(out,key,T,ratio):                             # T: points, normals, uvs. Thinned out when ratio<1
        k,_,col=key.partition('#');rgb=tuple(int(col[i:i+2],16) for i in(0,2,4)) if col else(255,)*3;O=out.setdefault(k,{'ix':[],'p':[],'n':[],'c':[],'u':[],'id':{}})
        def vert(p,n,u):
            q=(round(p.x*5000),round(p.y*5000),round(p.z*5000),round(n.x*50),round(n.y*50),round(n.z*50),round(u[0]*4096),round(u[1]*4096),rgb);j=O['id'].get(q)
            if j is None:j=O['id'][q]=len(O['p'])//3;O['p']+=p[:];O['n']+=n[:];O['c']+=rgb;O['u']+=u
            O['ix'].append(j)
        if ratio>=1:
            for q,n,u in T:
                if (q[1]-q[0]).cross(q[2]-q[0]).length>1e-9:
                    for i in range(3):vert(q[i],n[i],u[i])
            return
        P=[p for q,_,_ in T for p in q];bvh=BVHTree.FromPolygons(P,[(i*3,i*3+1,i*3+2) for i in range(len(T))]);bm=bmesh.new()
        for q,_,_ in T:bm.faces.new([bm.verts.new(p) for p in q])
        bmesh.ops.remove_doubles(bm,verts=bm.verts[:],dist=.0008);me=bpy.data.meshes.new('t');bm.to_mesh(me);bm.free();o=bpy.data.objects.new('t',me);bpy.context.scene.collection.objects.link(o)
        m=o.modifiers.new('d','DECIMATE');m.ratio=ratio;m.use_collapse_triangulate=True;b=baked(o);bpy.data.objects.remove(o);bmesh.ops.triangulate(b,faces=b.faces[:]);b.normal_update()
        for F in b.faces:
            if F.calc_area()<1e-9:continue
            mid=F.calc_center_median()
            for v in F.verts:
                _,_,i,_=bvh.find_nearest(v.co.lerp(mid,.06)+F.normal*.0004);q,n,u=T[i];w=poly_3d_calc(q,v.co);N=sum((a*t for a,t in zip(n,w)),Vector());N=N.normalized() if N.length>1e-6 else F.normal
                if N.dot(F.normal)<.25:N=F.normal
                z=barycentric_transform(v.co,*q,*[Vector((*a,0)) for a in u]) if has and k=='paint' else(0,0);vert(v.co,N,(u[0] if u[0][0]>1 else(min(1,max(0,z[0])),min(1,max(0,z[1])))))
        b.free()
    def lampset(out):
        for k,L in lamps.items():
            if not L:continue
            grp=groups(L)
            for T in grp:                         # each lamp on its own: middle and half height
                X=[abs(p.x) for q,_ in T for p in q];Y=[p.y for q,_ in T for p in q];cx=(min(X)+max(X))/2;cy=(min(Y)+max(Y))/2;h=max(.012,(max(Y)-min(Y))/2);put(out,k,[(q,n,[((abs(p.x)-cx)/h,(p.y-cy)/h) for p in q]) for q,n in T],1)
    def far(out):                                         # plain wheels, and something dark behind the windows
        def quad(k,a,b,c,d,n):
            n=Vector(n)
            if (b-a).cross(c-a).dot(n)<0:b,d=d,b
            put(out,k,[([a,b,c],[n]*3,[(0,0)]*3),([a,c,d],[n]*3,[(0,0)]*3)],1)
        wr=R*sy;x1=C['W']/2-.01;x0=x1-.19
        for a in ax:
            for e in(1,-1):
                for i in range(14):
                    A,B=(2*math.pi*j/14 for j in(i,i+1));P=lambda x,t,q:Vector((e*x,wr+math.sin(t)*wr*q,a+math.cos(t)*wr*q));M=(A+B)/2
                    o=lambda k,*v:quad(k,*v,(0,math.sin(M),math.cos(M)) if k=='dark#0e0e0f' else(e,0,0))
                    o('dark#0e0e0f',P(x0,A,1),P(x0,B,1),P(x1,B,1),P(x1,A,1));o('dark#111112',P(x1,A,1),P(x1,B,1),P(x1,B,.64),P(x1,A,.64));o('chrome#8f9396',P(x1,A,.64),P(x1,B,.64),P(x1-.02,B,.02),P(x1-.02,A,.02))
        if 'far' in C:
            x,y0_,y1_,z0,z1=C['W']*.36,.3,.86,-1.0,.75;v=lambda i,j,k:Vector((x*i,y1_ if j else y0_,z1 if k else z0));K='dark#1a1817'
            quad(K,v(-1,1,1),v(1,1,1),v(1,1,0),v(-1,1,0),(0,1,0))
            for z in(-.25,-1.0):quad(K,Vector((-.6,.8,z)),Vector((.6,.8,z)),Vector((.6,1.12,z-.1)),Vector((-.6,1.12,z-.1)),(0,0,1));quad(K,Vector((.6,.8,z-.01)),Vector((-.6,.8,z-.01)),Vector((-.6,1.12,z-.11)),Vector((.6,1.12,z-.11)),(0,0,-1))
    lods={}
    for l,r in(('hi',1),('mid',.45),('lo',.16)):
        if l=='mid' and has:continue
        out=lods[l]={}
        for(key,m),T in parts.items():
            k=C.get('keep',{}).get(m,1);q=(k if l=='hi' else k*r) if not has else(1 if l=='hi' or C['rule'] is gen else .55)
            if l=='lo' and not has:                       # far away: no cabin, but the grille and the bumpers must hold together
                if m in C['far']:continue
                q=.3 if key!='paint' else .22
                if len(T)>9000:q*=.35 if key!='paint' else .75
            q=q if len(T)>60 else 1
            put(out,key,T,q)
        lampset(out)
        if l=='lo':far(out)
    A=[p for T in list(parts.values()) for q in T for p in q[0]];bvh=BVHTree.FromPolygons(A,[(i,i+1,i+2) for i in range(0,len(A),3)]);ray=lambda o,d:bvh.ray_cast(Vector(o),Vector(d))[0]
    # the cabin, measured on the glass
    gl=[(q,n) for (k,_),T in parts.items() if k=='glass' for q,n,_ in T];H=max(p.y for q,_ in gl for p in q);gl=[t for T in groups(gl) if max(p.y for q,_ in T for p in q)>.8*H for t in T];fa=[(q,(q[1]-q[0]).cross(q[2]-q[0]).normalized(),sum(n,Vector())/3) for q,n in gl];fa=[(q,c if c.dot(n)>=0 else -c) for q,c,n in fa]
    ws=[p for q,n in fa if abs(n.z)>.22 and abs(n.x)<.6 and sum(p.z for p in q)/3>0 for p in q];rs=[p for q,n in fa if abs(n.z)>.22 and abs(n.x)<.6 and sum(p.z for p in q)/3<-.3 for p in q];sd=[p for q,n in fa if abs(n.x)>.6 for p in q]
    by=min(p.y for p in sd);ty=max(p.y for p in sd);wt=max(p.y for p in ws);zc=max(p.z for p in ws);cab=dict(by=by,hh=wt+.015,bw=max(abs(p.x) for p in sd if p.y<by+.12)-.02,tw=max(abs(p.x) for p in sd if p.y>ty-.1)-.02,zc=zc-.03,zh=min(p.z for p in ws)+.02,zb=min(p.z for p in(rs or sd))+.03,zr=max(p.z for p in rs)-.02 if rs else min(p.z for p in sd))
    pb=C['pb'];zs=C.get('seat',max(pb,min(cab['zh']-.5,.3)));back=max(cab['zb']+.25,cab['zr']+.32);cab['seat']=zs;cab['dash']=min(.3,max(0,cab['zc']-zs-.8));cab['win']=[[zc-.25,pb,cab['zh']-.08,pb]]+([] if C.get('rows')==1 else [[pb-.1,back,pb-.1,back]]);cab={k:([[round(a,3) for a in w] for w in v] if k=='win' else round(v,3)) for k,v in cab.items()}
    h=C['L']/2;top=lambda z:max((ray((x,4,z),(0,-1,0)) or Vector((0,0,0))).y for x in(.0,.25));Z=[-h+.12,-h+.45,-h*.55,-h*.2,0,.25,h*.3,h*.5,h*.7,h-.4,h-.1]
    deck=[[round(z,2),round(top(z),3)] for z in Z if z<cab['zb']-.02 or z>cab['zc']+.02];deck=deck if deck and deck[0][0]<0 else [[round(-h+.1,2),round(by,3)]]+deck;deck=deck if deck[-1][0]>0 else deck+[[round(h-.1,2),round(by-.1,3)]]
    n=6;rf=[cab['zb']+(cab['zc']-cab['zb'])*i/n for i in range(n+1)];roof=[[round(z,2),round(top(z),3)] for z in rf]
    fz=(ray((0,C['plate'][0],5),(0,0,-1)) or Vector((0,0,h))).z;rz=(ray((0,C['plate'][1],-5),(0,0,1)) or Vector((0,0,-h))).z
    c=lambda k:[round(sum(v)/len(v),3) for v in zip(*[(abs(p.x),p.y,p.z) for q,_ in lamps[k] for p in q])] if lamps[k] else [.6,.6,h if k=='front' else -h]
    meta=dict(lf=c('front'),lr=c('rear'),plates=[[C['plate'][0],round(fz+.012,3)],[C['plate'][1],round(rz-.012,3)]],axles=ax,door=dict(z1=C['door'][0],z0=C['door'][1],b={'khustup':.5,'syunik':.42,'aragats':.4,'lori':.42}.get(name,.2)),cabin=C.get('cabin',0),skin=int(has),by=C['by'],src=C['src'],
      fit=dict(wr=round(R*sy,3),pil=[pb],deck=deck,roof=roof,cab=cab))
    if name=='sevan' or name=='gyumri':                   # the steel wheel with its tyre
        if name=='gyumri':pass
        else:
            P=[p for _,q,_,_ in wheel for p in q];b=[(min(p[i] for p in P),max(p[i] for p in P)) for i in range(3)];cc=[sum(v)/2 for v in b];rr=(b[1][1]-b[1][0])/2;ww=b[0][1]-b[0][0];t=lambda p:Vector(((p.x-cc[0])/ww,(p.y-cc[1])/rr,(p.z-cc[2])/rr));gn=lambda n:Vector((n.x*ww,n.y*rr,n.z*rr)).normalized();W={}
            sg=1 if cc[0]>mx else -1;fl=lambda v:v if sg>0 else Vector((-v.x,v.y,-v.z));D={}
            for m,q,n,u in wheel:
                P=[fl(t(p)) for p in q];rad=max(math.hypot(p.y,p.z) for p in P);k='chrome#8f9396'
                if rad>.68 or m in('rezina','plastik'):k='dark#0d0d0e'
                elif m=='Wheel':v=sum(tint(m,x)[0] for x in u)/3;v=int(min(230,30+v*1.1)/12)*12;k='chrome#%02x%02x%02x'%(v,v,v)
                D.setdefault(k,[]).append((P,[fl(gn(x)) for x in n],u))
            for k,T in D.items():put(W,k,T,.5 if len(T)>400 else 1)
            lods['wheel']=W;meta['rim']=.68;meta['fit']['ww']=round(ww*sx,3)
    print(name,C['src'],'scale %.2f %.2f %.2f'%(sx,sy,sz),'wb',round(ax[0]-ax[1],3),'nose',[round(v,2) for v in nose],json.dumps(meta));write(OUT+name+'.bin.gz',lods,meta)
if __name__=='__main__':
    for n in(sys.argv[2:] or CARS):convert(n,sys.argv[1])
