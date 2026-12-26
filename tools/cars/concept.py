# Turns the open "Car Concept" model into the Arpa GT. Needs "pip install bpy". Get the source file first:
#   https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Assets/main/Models/CarConcept/glTF-Binary/CarConcept.glb
#   python tools/cars/concept.py CarConcept.glb
# Model by Eric Chadwick (Darmstadt Graphics Group) after "Free Concept Car 004" by Unity Fan, CC BY 4.0.
# Changed here: resized, thinned out, textures, logos, plate, seats and controls left out. The credit must stay in the game.
import sys,os,math;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from kit import *
SX,SY,SZ,DZ,DY=.872,1.07,1.033,-.16,-.01      # model -> game size; DZ moves the middle of the car to the origin
MAT={'Paint 1 Carmine':'paint','Paint 2 Carmine':'chrome#1d1e20','Glass':'glass','Headlight':'front','Brakelight':'rear','Signallight':'chrome#c8570c','Mirror':'chrome#e6eaed',
 'Material_2':'dark#070708','Mechanical':'dark#111113','Interior 1':'dark#0d0d0f','Interior 2':'dark#0d0d0f','Interior 3 Carmine':'dark#3b1310','Hardware':'dark#2c2d30','Panel Sides':'dark#0d0d0f'}
KEEP=lambda n:n.startswith('Body') or n.startswith('InteriorDoor') or n in('InteriorRearHatch','InteriorRearPanels')
def game(p):return Vector((p.x*SX,p.z*SY+DY,(-p.y+DZ)*SZ))      # Blender (x,-z,y) -> game
def gnorm(n):return Vector((n.x/SX,n.z/SY,-n.y/SZ)).normalized()
def source(o,f=game,g=gnorm):
    """points, triangles with their corner normals, in game space"""
    me=o.data;me.calc_loop_triangles();mw=o.matrix_world;nm=mw.to_3x3().inverted().transposed()
    P=[f(mw@v.co) for v in me.vertices];cn=[g(nm@c.vector) for c in me.corner_normals]
    T=[(tuple(t.vertices),tuple(cn[l] for l in t.loops),t.material_index) for t in me.loop_triangles];return P,T
def thin(P,T,ratio,weld=1e-5):
    bm=bmesh.new();vs=[bm.verts.new(p) for p in P]
    for t in T:
        try:f=bm.faces.new([vs[i] for i in t[0]]);f.material_index=t[2]
        except ValueError:pass
    bmesh.ops.remove_doubles(bm,verts=bm.verts[:],dist=weld)
    if ratio<1:
        me=bpy.data.meshes.new('t');bm.to_mesh(me);o=bpy.data.objects.new('t',me);bpy.context.scene.collection.objects.link(o)
        for _ in range(9):me.materials.append(None)
        m=o.modifiers.new('d','DECIMATE');m.ratio=ratio;m.use_collapse_triangulate=True;b=baked(o);bpy.data.objects.remove(o);bm.free();bm=b
    bmesh.ops.triangulate(bm,faces=bm.faces[:]);bm.normal_update();return bm
def lampuv(P):                                      # along the lamp and across it
    n=len(P);xs=[abs(p.x) for p in P];k=2 if max(p.z for p in P)-min(p.z for p in P)>2*(max(p.y for p in P)-min(p.y for p in P)) else 1
    mx=sum(xs)/n;my=sum(p[k] for p in P)/n;b=sum((x-mx)*(p[k]-my) for x,p in zip(xs,P))/sum((x-mx)**2 for x in xs)
    r=lambda p:p[k]-my-b*(abs(p.x)-mx);h=max(abs(r(p)) for p in P);return lambda p:((abs(p.x)-mx)/h,r(p)/h)
def add(out,P,T,mats,ratio,weld=1e-5,keyof=MAT.get):
    bvh=BVHTree.FromPolygons(P,[t[0] for t in T]);bm=thin(P,T,ratio,weld);uv={}
    for f in bm.faces:
        if f.calc_area()<1e-10:continue
        name=keyof(mats[f.material_index]);key,_,col=name.partition('#');rgb=tuple(int(col[i:i+2],16) for i in(0,2,4)) if col else(255,)*3
        o=out.setdefault(key,{'ix':[],'p':[],'n':[],'c':[],'u':[],'id':{}});mid=f.calc_center_median()
        if key in('front','rear') and key not in uv:uv[key]=lampuv(P)
        for v in f.verts:
            loc,_,i,d=bvh.find_nearest(v.co.lerp(mid,.04)+f.normal*.0004);t=T[i];w=poly_3d_calc([P[j] for j in t[0]],loc)
            n=sum((c*k for c,k in zip(t[1],w)),Vector((0,0,0)));n=n.normalized() if n.length>1e-6 else f.normal
            if n.dot(f.normal)<.2:n=f.normal
            u=uv[key](v.co) if key in uv else(0,0);k=(round(v.co.x*4000),round(v.co.y*4000),round(v.co.z*4000),round(n.x*50),round(n.y*50),round(n.z*50),rgb)
            j=o['id'].get(k)
            if j is None:j=o['id'][k]=len(o['p'])//3;o['p']+=v.co[:];o['n']+=n[:];o['c']+=rgb;o['u']+=u
            o['ix'].append(j)
def main(src,dst):
    bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=src);ob={o.name:o for o in bpy.context.scene.objects if o.type=='MESH'}
    R={'hi':lambda n:.03 if 'Wipers' in n and 'Base' not in n else .3 if n=='BodyUnderside' or 'Interior' in n else 1 if n in('BodyDoorLColor1','BodyDoorRColor1','BodyPillars','BodyRearPanelsColor1','BodyHood') else .5,   # panels whose gaps show keep every point
      
       'mid':lambda n:.012 if 'Wipers' in n and 'Base' not in n else .1 if 'Interior' in n else .2,
       'lo':lambda n:0 if 'Wiper' in n or 'Interior' in n or 'Handle' in n or 'Gasket' in n or n=='BodyHoodUnder' else .055}
    S={n:(source(o),[m.name for m in o.data.materials]) for n,o in ob.items() if KEEP(n)};lods={};allP=[]
    for l,r in R.items():
        out=lods[l]={}
        for n,((P,T),mats) in S.items():
            q=r(n)
            if q:add(out,P,T,mats,q if len(T)>250 else max(q,.5),1e-5 if l!='lo' else .001)
    # the wheel: unit radius and width, +x outside
    o=ob['WheelRearLRim'];tr=ob['Mesh_93'];rad=max(abs(v.co.y) for v in tr.data.vertices);wx=max(abs(v.co.x) for v in tr.data.vertices)*2;wheel=lods['wheel']={}
    f=lambda p:Vector((p.x/wx,p.z/rad,-p.y/rad));g=lambda n:Vector((n.x*wx,n.z*rad,-n.y*rad)).normalized()
    from mathutils import Matrix
    rel=Matrix.Translation(-o.matrix_world.translation)
    for n,q in(('WheelRearLRim',.42),('WheelRearLBrakeDisc',1)):
        w=ob[n];me=w.data;mw=w.matrix_world.copy();w.parent=None;w.matrix_world=rel@mw;bpy.context.view_layer.update();P,T=source(w,f,g)
        add(wheel,P,T,[m.name for m in me.materials],q,keyof=lambda m:{'Rim1':'chrome#34373b','Rim2':'chrome#dfe2e4'}.get(m,'chrome#6d7175'))
    P=[p for (pt,_),_ in S.values() for p in pt];bv=BVHTree.FromPolygons(*(lambda A:(A[0],A[1]))(joined(S)))
    def ray(o,d):h=bv.ray_cast(Vector(o),Vector(d));return h[0]
    top=[(round(z,2),round((ray((0,3,z),(0,-1,0)) or Vector((0,0,0))).y,3)) for z in[-2.1,-1.9,-1.6,-1.3,-1,-.7,-.4,-.1,.2,.5,.8,1.1,1.4,1.7,2,2.25]];print('top line',top)
    lic=[game(ob['License Plate'].matrix_world@v.co) for v in ob['License Plate'].data.vertices];pz=min(p.z for p in lic);py=sum(p.y for p in lic)/len(lic);fz=ray((0,.33,4),(0,0,-1)).z
    c=lambda n:[sum(v)/len(v) for v in zip(*[(abs(q.x),q.y,q.z) for q in S[n][0][0]])]
    dr=[p for n in('BodyDoorLColor1','BodyDoorLColor2') for p in S[n][0][0]]
    meta={'lf':[round(v,3) for v in c('BodyHeadlights')],'lr':[round(v,3) for v in c('BodyTaillights')],'plates':[[.33,round(fz+.014,3)],[round(py,3),round(pz-.01,3)]],
      'axles':[round((1.485+DZ)*SZ,3),round((-1.314+DZ)*SZ,3)],'rim':round(.303/.384,3),'door':{'z1':round(max(p.z for p in dr),3),'z0':round(min(p.z for p in dr),3),'b':round(min(p.y for p in dr),3)}}
    print(meta,'size',[(round(min(p[i] for p in P),2),round(max(p[i] for p in P),2)) for i in range(3)]);write(dst,lods,meta)
def joined(S):
    A=[];F=[]
    for (P,T),_ in S.values():
        k=len(A);A+=P;F+=[tuple(i+k for i in t[0]) for t in T]
    return A,F
if __name__=='__main__':main(sys.argv[1],os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../data/cars/arpa.bin.gz'))
