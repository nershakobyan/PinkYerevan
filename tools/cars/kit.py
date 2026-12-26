# Car bodies modelled in Blender. Needs "pip install bpy"; run  python tools/cars/garni.py
# a coarse cage is lofted from cross-sections, smoothed by
# subdivision, wheel wells are cut out, lamps and grilles are drawn onto the real surface, and the result is written
# as data/cars/<name>.bin.gz for js/carmodel.js. Coordinates here are the game's: x right, y up, z forward, metres.
import bpy,bmesh,math,json,struct,gzip,os
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from mathutils.interpolate import poly_3d_calc

NAMES=[]                                   # material names: key or key#rrggbb
def M(name):
    if name not in NAMES:NAMES.append(name);bpy.data.materials.new(name)
    return NAMES.index(name)
def G(x,y,z):return Vector((x,-z,y))       # game -> Blender
def U(v):return(v.x,v.z,-v.y)              # Blender -> game
def lerp(a,b,t):return a+(b-a)*t
def clamp(t,a=0,b=1):return max(a,min(b,t))
def sstep(a,b,t):t=clamp((t-a)/(b-a));return t*t*(3-2*t)
def curve(pts,z):                          # smooth line through points sorted by z
    if z<=pts[0][0]:return pts[0][1]
    for i in range(1,len(pts)):
        if z<=pts[i][0]:
            a,b=pts[i-1],pts[i];t=(z-a[0])/(b[0]-a[0])
            def m(k):
                p=pts[max(k-1,0)];q=pts[min(k+1,len(pts)-1)];return(q[1]-p[1])/((q[0]-p[0]) or 1)
            h=b[0]-a[0];s=(b[1]-a[1])/h
            def lim(m1):return math.copysign(min(abs(m1),abs(s)*2.2),s) if m1*s>0 else 0
            t2=t*t;t3=t2*t;return(2*t3-3*t2+1)*a[1]+(t3-2*t2+t)*h*lim(m(i-1))+(-2*t3+3*t2)*b[1]+(t3-t2)*h*lim(m(i))
    return pts[-1][1]
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True);NAMES.clear()
def obj(bm,name='o'):
    me=bpy.data.meshes.new(name);bm.to_mesh(me);o=bpy.data.objects.new(name,me);bpy.context.scene.collection.objects.link(o)
    for n in NAMES:me.materials.append(bpy.data.materials[n])
    return o
def baked(o):                              # the object with its modifiers applied, as a new bmesh
    dg=bpy.context.evaluated_depsgraph_get();me=bpy.data.meshes.new_from_object(o.evaluated_get(dg));bm=bmesh.new();bm.from_mesh(me);return bm

def loft(stations,mat,crease=None):
    """stations: half rings [(x,y,z)...] from the bottom centre round the side to the top centre. mat(k,i) names the
    material of the face between stations k,k+1 and ring points i,i+1; mat(-1,i) and mat(len-1,i) are the end caps."""
    bm=bmesh.new();n=len(stations[0]);R=[]
    for st in stations:
        r=[bm.verts.new(G(*p)) for p in st];l=[r[0]]+[bm.verts.new(G(-p[0],p[1],p[2])) for p in st[1:-1]]+[r[-1]];R.append((r,l))
    tag={}
    def face(vs,k,i,side):
        try:f=bm.faces.new(vs)
        except ValueError:return
        f.material_index=M(mat(k,i));f.smooth=True;tag[f]=(k,i,side)
    for k in range(len(R)-1):
        for i in range(n-1):
            for s in(0,1):
                a,b=R[k][s],R[k+1][s];face([a[i],a[i+1],b[i+1],b[i]],k,i,s)
    for k,e in((-1,0),(len(R)-1,len(R)-1)):
        r,l=R[e]
        for i in range(n-1):
            vs=[r[i],r[i+1],l[i+1],l[i]];vs=[v for j,v in enumerate(vs) if v not in vs[:j]];face(vs,k,i,2)
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces[:])
    if bm.calc_volume(signed=True)<0:bmesh.ops.reverse_faces(bm,faces=bm.faces[:])
    if crease:
        cl=bm.edges.layers.float.new('crease_edge')
        for e in bm.edges:
            t=[tag[f] for f in e.link_faces if f in tag];c=crease(t,e)
            if c:e[cl]=c
    return bm,tag
def frame(bm,faces,mat,w,depth=0):         # a border strip inside a group of faces (window surrounds)
    r=bmesh.ops.inset_region(bm,faces=faces,thickness=w,depth=depth,use_boundary=True,use_even_offset=True)
    for f in r['faces']:f.material_index=M(mat)
def subdiv(bm,levels):
    o=obj(bm,'cage');m=o.modifiers.new('s','SUBSURF');m.levels=levels;m.render_levels=levels;m.boundary_smooth='PRESERVE_CORNERS';b=baked(o);bpy.data.objects.remove(o);return b
def cut(bm,cutters):                       # boolean difference; faces left by a cutter keep the cutter's material
    c=bmesh.new()
    for q in cutters:
        t=bmesh.new();q(t);me=bpy.data.meshes.new('t');t.to_mesh(me);c.from_mesh(me)
    a=obj(bm,'body');b=obj(c,'cutter');m=a.modifiers.new('b','BOOLEAN');m.operation='DIFFERENCE';m.solver='EXACT';m.object=b;m.material_mode='INDEX';r=baked(a)
    bpy.data.objects.remove(a);bpy.data.objects.remove(b);return r
def cyl_x(bm,x0,x1,y,z,r,mat,seg=48):      # cylinder along x
    q=bmesh.ops.create_cone(bm,cap_ends=True,segments=seg,radius1=r,radius2=r,depth=abs(x1-x0))
    for v in q['verts']:
        p=v.co.copy();v.co=G((x0+x1)/2+p.z,y+p.y,z+p.x)
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces[:])
    if bm.calc_volume(signed=True)<0:bmesh.ops.reverse_faces(bm,faces=bm.faces[:])
    for f in bm.faces:f.material_index=M(mat)

class Surf:                                # the smooth body before anything was cut into it: for placing things and for shading
    def __init__(s,bm):
        s.bm=bm.copy();bmesh.ops.triangulate(s.bm,faces=s.bm.faces[:]);s.bm.verts.ensure_lookup_table();s.bm.faces.ensure_lookup_table();s.bm.normal_update();s.t=BVHTree.FromBMesh(s.bm)
    def ray(s,o,d):
        h=s.t.ray_cast(G(*o),Vector((d[0],-d[2],d[1])).normalized());return U(h[0]) if h[0] else None
    def x(s,y,z,side=1):
        h=s.ray((side*3,y,z),(-side,0,0));return h[0] if h else side*.9
    def z(s,x,y,e=1):
        h=s.ray((x,y,e*4),(0,0,-e));return h[2] if h else e*2.5
    def y(s,x,z):
        h=s.ray((x,3,z),(0,-1,0));return h[1] if h else 1
    def normal(s,co):
        loc,nf,i,d=s.t.find_nearest(co)
        if loc is None:return None,None
        f=s.bm.faces[i];w=poly_3d_calc([v.co for v in f.verts],loc);n=Vector((0,0,0))
        for k,v in enumerate(f.verts):n+=v.normal*w[k]
        return n.normalized(),d

def inpoly(p,poly):
    x,y=p;c=False;j=len(poly)-1
    for i in range(len(poly)):
        xi,yi=poly[i];xj,yj=poly[j]
        if(yi>y)!=(yj>y) and x<(xj-xi)*(y-yi)/(yj-yi)+xi:c=not c
        j=i
    return c
LAMPS={}                                   # lamp id -> (centre a, centre b, half height) for the lamp picture
def decal(bm,poly,mat,axis='z',sign=1,depth=0,wall='dark#08090a',over=('paint',),lamp=False,rim=.004):
    """Draw a flat outline onto the surface, seen along an axis. poly is (x,y) for axis z, (z,y) for axis x, (x,z) for y."""
    ax={'z':(0,0,sign),'x':(sign,0,0),'y':(0,sign,0)}[axis];axv=Vector((ax[0],-ax[2],ax[1]))
    pr={'z':lambda g:(g[0],g[1]),'x':lambda g:(g[2],g[1]),'y':lambda g:(g[0],g[2])}[axis]
    up={'z':lambda a,b:(a,b,0),'x':lambda a,b:(0,b,a),'y':lambda a,b:(a,0,b)}[axis]
    A=[p[0] for p in poly];B=[p[1] for p in poly];box=(min(A)-.03,max(A)+.03,min(B)-.03,max(B)+.03);ok=[M(n) for n in NAMES if n.split('#')[0] in over]
    lid=bm.faces.layers.int.get('lamp') or bm.faces.layers.int.new('lamp')
    def cand():
        bm.normal_update();r=[]
        for f in bm.faces:
            if f.material_index not in ok or f.normal.dot(axv)<.12:continue
            g=U(f.calc_center_median())
            if(g[0]*ax[0]+g[1]*ax[1]+g[2]*ax[2])<.3:continue
            a,b=pr(g)
            if box[0]<a<box[1] and box[2]<b<box[3]:r.append(f)
        return r
    for i in range(len(poly)):
        p,q=poly[i],poly[(i+1)%len(poly)];d=(q[0]-p[0],q[1]-p[1]);co=G(*up(*p));no=up(d[1],-d[0]);fs=cand()
        if not fs:return[]
        geom=list({e for f in fs for e in f.edges}|{v for f in fs for v in f.verts})+fs
        bmesh.ops.bisect_plane(bm,geom=geom,dist=1e-5,plane_co=co,plane_no=Vector((no[0],-no[2],no[1])))
    sel=[f for f in cand() if inpoly(pr(U(f.calc_center_median())),poly)]
    if not sel:return[]
    m=M(mat)
    for f in sel:f.material_index=m
    if lamp:
        k=len(LAMPS)+1;LAMPS[k]=((box[0]+box[1])/2,(box[2]+box[3])/2,min(box[1]-box[0]-.06,box[3]-box[2]-.06)/2,axis)
        for f in sel:f[lid]=k
    if depth:
        r=bmesh.ops.inset_region(bm,faces=sel,thickness=rim,depth=-depth,use_boundary=True,use_even_offset=True)
        for f in r['faces']:f.material_index=M(wall)
    return sel
def mirror2(poly):return[(-a,b) for a,b in reversed(poly)]

# ---- loose parts
def box(bm,mat,w,h,d,x,y,z,rx=0,ry=0,rz=0,bevel=0):
    t=bmesh.new();bmesh.ops.create_cube(t,size=1)
    for v in t.verts:v.co=Vector((v.co.x*w,v.co.y*d,v.co.z*h))
    if bevel:bmesh.ops.bevel(t,geom=t.edges[:],offset=bevel,segments=2,profile=.5,affect='EDGES')
    part(bm,t,mat,x,y,z,rx,ry,rz)
def blob(bm,mat,w,h,d,x,y,z,rx=0,ry=0,rz=0,lv=2,sq=0):   # a rounded lump: a cube smoothed by subdivision
    t=bmesh.new();bmesh.ops.create_cube(t,size=1)
    if sq:
        cl=t.edges.layers.float.new('crease_edge')
        for e in t.edges:e[cl]=sq
    t=subdiv(t,lv)
    for v in t.verts:v.co=Vector((v.co.x*w,v.co.y*d,v.co.z*h))
    part(bm,t,mat,x,y,z,rx,ry,rz)
def tube(bm,mat,r,l,x,y,z,axis='z',seg=20,r2=None,cap=True):
    t=bmesh.new();bmesh.ops.create_cone(t,cap_ends=cap,segments=seg,radius1=r,radius2=r if r2 is None else r2,depth=l)
    for v in t.verts:
        c=v.co
        if axis=='z':v.co=Vector((c.x,-c.z,c.y))
        elif axis=='x':v.co=Vector((c.z,c.y,-c.x))
    part(bm,t,mat,x,y,z)
def part(bm,t,mat,x,y,z,rx=0,ry=0,rz=0):
    from mathutils import Euler
    e=Euler((rx,-rz,ry)).to_matrix();m=M(mat);o=G(x,y,z)
    for f in t.faces:f.material_index=m;f.smooth=True
    for v in t.verts:v.co=e@v.co+o
    me=bpy.data.meshes.new('p');t.to_mesh(me);bm.from_mesh(me);bpy.data.meshes.remove(me)

# ---- writing the file
def pack(bm,surf,body_keys=('paint','glass','chrome','front','rear','dark'),angle=38):
    """Triangles by material key, with shading: faces that lie in the original smooth surface take its normals
    (so cuts leave no marks), everything else is smoothed across edges flatter than `angle`."""
    bm=bm.copy();bmesh.ops.triangulate(bm,faces=bm.faces[:]);bm.normal_update();bm.verts.ensure_lookup_table();lid=bm.faces.layers.int.get('lamp');cs=math.cos(math.radians(angle));out={}
    for f in bm.faces:
        if f.calc_area()<1e-10:continue
        name=NAMES[f.material_index];key,_,col=name.partition('#');o=out.setdefault(key,{'ix':[],'p':[],'n':[],'c':[],'u':[],'id':{}})
        rgb=tuple(int(col[i:i+2],16) for i in(0,2,4)) if col else(255,255,255);lam=LAMPS.get(f[lid]) if lid else None
        for l in f.loops:
            v=l.vert;n=None
            if surf and key in body_keys:
                sn,d=surf.normal(v.co)
                if sn is not None and d<.004 and sn.dot(f.normal)>.8:n=sn
            if n is None:
                n=Vector((0,0,0))
                for g in v.link_faces:
                    if g.normal.dot(f.normal)>cs:n+=g.normal*g.calc_area()
                n=n.normalized() if n.length>1e-9 else f.normal
            g=U(v.co);gn=U(n);uv=(0,0)
            if lam:
                a,b={'z':(g[0],g[1]),'x':(g[2],g[1]),'y':(g[0],g[2])}[lam[3]];uv=((a-lam[0])/lam[2],(b-lam[1])/lam[2])
            k=(v.index,round(gn[0]*60),round(gn[1]*60),round(gn[2]*60),rgb,round(uv[0]*50),round(uv[1]*50))
            i=o['id'].get(k)
            if i is None:
                i=o['id'][k]=len(o['p'])//3;o['p']+=g;o['n']+=gn;o['c']+=rgb;o['u']+=uv
            o['ix'].append(i)
    return out
def write(path,lods,meta):
    P=[p for l in lods.values() for o in l.values() for p in o['p']];lo=[min(P[i::3]) for i in range(3)];hi=[max(P[i::3]) for i in range(3)];sc=[(hi[i]-lo[i]) or 1 for i in range(3)]
    blob=bytearray();head={'v':1,'min':lo,'size':sc,'lods':{},**meta}
    def put(fmt,vals):
        while len(blob)%4:blob.append(0)
        o=len(blob);blob.extend(struct.pack('<%d%s'%(len(vals),fmt),*vals));return o
    for ln,l in lods.items():
        H=head['lods'][ln]={}
        for key,o in l.items():
            n=len(o['p'])//3;e={'n':n,'k':len(o['ix'])}
            e['p']=put('H',[round((o['p'][i]-lo[i%3])/sc[i%3]*65535) for i in range(n*3)])
            e['nm']=put('b',[round(clamp(v,-1,1)*127) for v in o['n']])
            if key in('dark','chrome'):e['c']=put('B',o['c'])
            if key in('front','rear') or key=='paint' and meta.get('skin'):e['u']=put('f',o['u'])
            e['ix']=put('I' if n>65535 else 'H',o['ix']);e['w']=4 if n>65535 else 2;H[key]=e
    hb=json.dumps(head,separators=(',',':')).encode();hb+=b' '*((4-len(hb)%4)%4)
    os.makedirs(os.path.dirname(path),exist_ok=True)
    with open(path,'wb') as f:f.write(gzip.compress(struct.pack('<I',len(hb))+hb+bytes(blob),9,mtime=0))
    tri={ln:sum(len(o['ix']) for o in l.values())//3 for ln,l in lods.items()};print(os.path.basename(path),os.path.getsize(path)//1024,'KB',tri)
def lighter(bm,ratio):                     # the far-away version
    o=obj(bm,'lo');m=o.modifiers.new('d','DECIMATE');m.ratio=ratio;b=baked(o);bpy.data.objects.remove(o);return b
