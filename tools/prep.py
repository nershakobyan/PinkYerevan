"""Overture Maps + Terrain Tiles -> compact city files for the game."""
import json,math,random,numpy as np,pyarrow.parquet as pq,shapely,collections as C
from shapely.geometry import LineString,Polygon,Point,box
from shapely.ops import unary_union
from scipy.ndimage import gaussian_filter,map_coordinates
random.seed(7)
OUT='/home/user/pink-stone-yerevan/data/'
LO,LA=44.5126,40.1777;KX=111320*math.cos(math.radians(LA));KZ=111035
X0,X1,Z0,Z1=-2500,1740,-2520,1450
P=lambda lon,lat:((lon-LO)*KX,-(lat-LA)*KZ)
def px(lon,lat,z):
    n=256*2**z;return (lon+180)/360*n,(1-math.asinh(math.tan(math.radians(lat)))/math.pi)/2*n
def dem(z,s):
    m=np.load(f'data/dem{z}.npy');o=list(map(int,open(f'data/dem{z}.txt').read().split()));m=gaussian_filter(m,s) if s else m
    def f(x,zz):
        lon=LO+np.asarray(x)/KX;lat=LA-np.asarray(zz)/KZ;n=256*2**z
        u=(lon+180)/360*n-o[0]-.5;v=(1-np.arcsinh(np.tan(np.radians(lat)))/np.pi)/2*n-o[1]-.5
        return map_coordinates(m,[np.atleast_1d(v),np.atleast_1d(u)],order=1,mode='nearest')
    return f
d14=dem(14,4.5);BASE=float(d14(0,0)[0]);print('base',BASE)
def dump(name,recs,head=None):
    with open(OUT+name,'w') as f: f.write('[\n'+',\n'.join(json.dumps(r,separators=(',',':'),ensure_ascii=False) for r in recs)+'\n]\n')
    import os;print(name,len(recs),os.path.getsize(OUT+name)//1024,'KB')
S=12;nx=int((X1-X0)/S)+1;nz=int((Z1-Z0)/S)+1
gx,gz=np.meshgrid(X0+np.arange(nx)*S,Z0+np.arange(nz)*S)
H=(d14(gx.ravel(),gz.ravel())-BASE).reshape(nz,nx)
# Cascade: one clean ramp up the hill
cx=247
def hs(x,z):return float(d14(x,z)[0]-BASE)
zb,zt=-1290,-1590
print('cascade h',[round(hs(cx,z)) for z in range(-1200,-1700,-40)])
rows=[{'x0':X0,'z0':Z0,'step':S,'nx':nx,'nz':nz,'base':round(BASE,1)}]+[[round(float(v)*10) for v in r] for r in H]
dump('terrain.json',rows)
def ht(x,z):return float(map_coordinates(H,[[ (z-Z0)/S],[(x-X0)/S]],order=1,mode='nearest')[0])
# horizon panorama: polar grid (azimuth x distance) of true elevations
d9=dem(9,0);d12=dem(12,1.5);AZ=480;DS=[2600,3400,4500,6000,8000,10500]+list(np.geomspace(13500,88000,26))
pan=[{'az':AZ,'d':[round(d) for d in DS]}]
for d in DS:
    a=np.arange(AZ)/AZ*2*np.pi;x=np.sin(a)*d;z=-np.cos(a)*d
    h=(d12 if d<10000 else d9)(x,z)-BASE;pan.append([round(float(v)) for v in h])
dump('horizon.json',pan)
area=box(X0+15,Z0+15,X1-15,Z1-15)
def geom(r):return shapely.transform(shapely.from_wkb(r['geometry']),lambda a:np.column_stack([(a[:,0]-LO)*KX,-(a[:,1]-LA)*KZ]))
def nm(r):
    n=r['names'];
    if not n:return None
    en=dict(n['common'] or []).get('en');return [n['primary'],en]
q=lambda pts:[v for p in pts for v in (round(p[0]*10),round(p[1]*10))]
def dq(pts):
    o=[];a=b=0
    for p in pts:
        x,y=round(p[0]*10),round(p[1]*10);o+=[x-a,y-b];a,b=x,y
    return o
# ---- roads
seg=[r for r in pq.read_table('data/segment.parquet').to_pylist() if r['subtype']=='road']
CL={'trunk':0,'primary':1,'secondary':2,'tertiary':3,'residential':4,'living_street':4,'unclassified':4,'service':5}
W2=[15,15,12.5,10.5,8,5];W1=[11,10.5,9,7.5,5.5,4.5]
drive=[];cnt=C.Counter()
for r in seg:
    if r['class'] in CL and not(r['class']=='service' and any('is_tunnel' in f['values'] or 'is_covered' in f['values'] for f in r['road_flags'] or [])):
        drive.append(r)
        for i in{c['connector_id'] for c in r['connectors'] or []}:cnt[i]+=1
ends={}
nodes={};nl=[];edges=[]
def node(x,z):
    k=(round(x*2),round(z*2))
    if k not in nodes:nodes[k]=len(nl);nl.append([x,z])
    return nodes[k]
roadlines=[]
for r in drive:
    g=geom(r);L=g.length
    if L<1:continue
    fl=[(v,f['between'] or [0,1]) for f in r['road_flags'] or [] for v in f['values']]
    cuts={0,1}|{c['at'] for c in r['connectors'] or [] if cnt[c['connector_id']]>1}
    for v,b in fl:
        if v in('is_bridge','is_tunnel'):cuts|=set(b)
    c=CL[r['class']];den=[a['when'] and a['when'].get('heading') for a in r['access_restrictions'] or [] if a['access_type']=='denied' and not(a['when'] or {}).get('mode') and not(a['when'] or {}).get('using')]
    ow=1 if 'backward' in den else -1 if 'forward' in den else 0
    cuts=sorted(cuts)
    for a,b in zip(cuts,cuts[1:]):
        if (b-a)*L<.6:continue
        e=shapely.ops.substring(g,a,b,normalized=True)
        if not area.contains(e):
            e=e.intersection(area)
            if e.geom_type!='LineString' or e.length<5:continue
        e=e.simplify(.35);p=list(e.coords)
        if ow==-1:p=p[::-1]
        m=(a+b)/2;F={v for v,t in fl if t[0]<=m<=t[1]}
        A,B=node(*p[0]),node(*p[-1])
        if A==B and e.length<8:continue
        lk='is_link' in F or r['subclass']=='link'
        w=(W1 if ow else W2)[c]*(.72 if lk else 1)
        edges.append({'a':A,'b':B,'c':c,'o':abs(ow),'w':round(w,1),'n':nm(r),'f':(1 if 'is_bridge' in F else 0)|(2 if 'is_tunnel' in F else 0)|(4 if r['subclass'] in('driveway','parking_aisle','alley') else 0),'p':p})
        if c<=4 and 'is_tunnel' not in F:roadlines.append((e,w))
# bridge heights: relax between fixed ends
deg=C.defaultdict(list)
for i,e in enumerate(edges):deg[e['a']].append(i);deg[e['b']].append(i)
nh=[ht(*n) for n in nl];free={n for n in range(len(nl)) if deg[n] and all(edges[i]['f']&1 for i in deg[n])}
for _ in range(400):
    for n in free:
        w=s=0
        for i in deg[n]:
            e=edges[i];o=e['b'] if e['a']==n else e['a'];l=1/max(3,LineString(e['p']).length);w+=l;s+=l*nh[o]
        nh[n]=s/w
br=0
for e in edges:
    if e['f']&1:
        l=LineString(e['p']);N=max(2,int(l.length/10));p=[l.interpolate(i/N,normalized=True).coords[0] for i in range(N+1)]
        gap=max(nh[e['a']]*(1-i/N)+nh[e['b']]*i/N-ht(*p[i]) for i in range(N+1))
        if gap<1.6 or e['c']>4:e['f']&=~1
        else:br+=1;print('bridge',e['n'] and e['n'][1],round(l.length),'gap',round(gap,1),'cls',e['c'])
names=[];ni={}
def nid(n):
    if not n:return -1
    k=n[0]
    if k not in ni:ni[k]=len(names);names.append([n[0],(n[1] or '').replace(' street',' Street').replace(' avenue',' Avenue')])
    return ni[k]
er=[[e['a'],e['b'],e['c'],e['o'],e['w'],nid(e['n']),e['f'],dq(e['p'])] for e in edges]
dump('roads.json',[{'names':names},{'nodes':[[round(x*10),round(z*10),round(h*10)] for (x,z),h in zip(nl,nh)]}]+er)
print('km',sum(LineString(e['p']).length for e in edges if e['c']<5)/1000)
# ---- buildings
b=pq.read_table('data/building.parquet').to_pylist()
from shapely.strtree import STRtree
core=[l for l,w in roadlines];wd=[w for l,w in roadlines];tr=STRtree(core)
SPEC=[('opera',44.51509,40.18601),('mother',44.52467,40.19514),('memorial',44.49057,40.18576),('mosque',44.50556,40.17786),('cathedral',44.51689,40.17205),('matenadaran',44.52182,40.19235),('gov',44.51391,40.17694),('gov2',44.51462,40.17755),('museum',44.51423,40.1787),('marriott',44.51127,40.17804),('mfa',44.51195,40.17859),('hayp',44.51278,40.17671),('sarkis',44.50216,40.17706)]
recs=[];drop=0;hit=C.Counter();polys=[]
for r in b:
    if r['class'] in('roof',) or r['is_underground']:continue
    g=geom(r)
    if g.geom_type=='MultiPolygon':g=max(g.geoms,key=lambda q:q.area)
    if not area.contains(g) or g.area<9:continue
    gg=g.simplify(.3)
    if gg.is_valid and gg.geom_type=='Polygon' and not gg.is_empty:g=gg
    g=shapely.geometry.polygon.orient(g,1)
    x,z=g.centroid.coords[0];sp=None
    for n,lo,la in SPEC:
        a,c=P(lo,la)
        if math.hypot(a-x,c-z)<6:sp=n
    bad=False
    for i in tr.query(g):
        if core[i].intersection(g).length>2:bad=True
    if bad and not sp and g.area<2500:drop+=1;continue
    A=g.area;D=math.hypot(x-60,z+500);cl=r['class'];fl=r['num_floors'];mr=g.minimum_rotated_rectangle;rect=A/max(1,mr.area)
    k=random.random()
    if not fl:
        if cl in('garage','garages','shed'):fl=1
        elif cl in('house','detached') or A<170:fl=1 if k<.45 else 2
        elif A<350:fl=2 if D>900 else 3
        elif cl=='apartments':fl=5
        else:fl=random.choice([3,4,4,5]) if D<1100 else random.choice([2,3,4])
    if cl in('garage','garages','shed') or(fl==1 and A<45):st=5
    elif fl<=2 and A<420:st=4
    elif cl in('office','commercial','hotel') and (fl>=7 or k<.4):st=3
    elif fl>=13:st=3 if k<.45 else 2
    elif fl>=8:st=2 if k<.75 else 3
    elif D<1250 and fl>=3:st=0 if k<.62 else 1
    else:st=1 if k<.6 else 2
    if fl<=2 and A>=420:st=6
    if sp:st={'gov':0,'gov2':0,'museum':0,'marriott':0,'mfa':0,'hayp':0}.get(sp,6)
    h=r['height'] or (2.6 if st==5 else fl*3.3+(1.2 if st in(0,1) else .8))
    if st==0:h+=fl*.35
    if sp in('gov','gov2','museum','marriott','mfa','hayp'):h=max(h,23)
    ring=list(g.exterior.coords)[:-1];ho=[list(i.coords)[:-1] for i in g.interiors if Polygon(i).area>12]
    n=nm(r);cnts=[dq(ring)]+[dq(i) for i in ho]
    hit[st]+=1;polys.append(g)
    recs.append([st,round(h*10),fl,random.randrange(1000),(sp or 0),(n[1] or n[0]) if n and (sp or n[1]) else 0]+cnts)
print('dropped on roads',drop,hit);dump('buildings.json',recs)
# ---- land
land=[];TY={'park':0,'garden':0,'grass':0,'grassland':0,'recreation_ground':0,'flowerbed':0,'orchard':0,'wood':1,'forest':1,'scrub':1,'pitch':2,'playground':2,'plaza':3,'pedestrian':3,'pond':4,'lake':4,'reservoir':4,'river':4,'water':4,'basin':4,'reflecting_pool':4,'stadium':0}
trees=[];woods=[]
for f in('land_use','land','water'):
    for r in pq.read_table(f'data/{f}.parquet').to_pylist():
        g=geom(r);t=TY.get(r['class'])
        if g.geom_type=='Point' and r['class']=='tree' and area.contains(g):trees.append((g.x,g.y));continue
        if r['class']=='tree_row':
            g=g.intersection(area)
            for l in getattr(g,'geoms',[g]):
                if l.geom_type=='LineString':trees+=[l.interpolate(d).coords[0] for d in np.arange(0,l.length,7)]
            continue
        if f=='water' and g.geom_type=='LineString' and r['class'] in('river','stream') :
            g=g.buffer(7 if r['class']=='river' else 1.5);t=4
        if t is None or 'Polygon' not in g.geom_type:continue
        g=g.buffer(0).intersection(area)
        for p in getattr(g,'geoms',[g]):
            if p.geom_type!='Polygon' or p.area<12:continue
            p=p.simplify(.5);p=p if p.geom_type=='Polygon' else max(p.geoms,key=lambda q:q.area)
            if t in(0,1):woods.append((p,t))
            land.append([t]+[dq(list(p.exterior.coords)[:-1])]+[dq(list(i.coords)[:-1]) for i in p.interiors])
# scatter extra trees in woods / parks, and along avenues without mapped ones
bt=STRtree(polys);occ=C.defaultdict(list)
def ok(x,z,dm):
    p=Point(x,z);k=(int(x//10),int(z//10))
    if any(math.hypot(x-a,z-c)<dm for i in(-1,0,1) for j in(-1,0,1) for a,c in occ[(k[0]+i,k[1]+j)]):return False
    if any(polys[i].distance(p)<1.8 for i in bt.query(p.buffer(1.8))):return False
    return all(core[i].distance(p)>wd[i]/2+.7 for i in tr.query(p.buffer(8.5)))
tl=[]
def put(x,z,s,dm):
    if ok(x,z,dm):occ[(int(x//10),int(z//10))].append((x,z));tl.append([round(x*10),round(z*10),s])
sal=[l for l in shapely.get_geometry(shapely.GeometryCollection([Polygon()]),[0]) if 0]
for x,z in trees:put(x,z,random.choice([0,0,0,0,1,2]),1.5)
print('mapped trees',len(tl))
for p,t in woods:
    a,b_,c,d=p.bounds
    for _ in range(int(p.area/(170 if t else 330))):
        x,z=random.uniform(a,c),random.uniform(b_,d)
        if p.contains(Point(x,z)):put(x,z,random.choice([0,0,1,2,2]),5)
print('+woods',len(tl))
for e in edges:
    if e['c'] in(1,2,3) and not e['f']:
        l=LineString(e['p'])
        for sd in(1,-1):
            for d in np.arange(6,l.length-6,9.5):
                a=l.interpolate(d);b2=l.interpolate(d+.5);dx,dz=b2.x-a.x,b2.y-a.y;m=math.hypot(dx,dz) or 1;o=sd*(e['w']/2+1.5)
                put(a.x-dz/m*o,a.y+dx/m*o,0,6)
print('+streets',len(tl));dump('land.json',land);dump('trees.json',[tl[i:i+100] for i in range(0,len(tl),100)])
# ---- foot paths
wk=[]
for r in seg:
    if r['class'] in('footway','steps','pedestrian','path') and r['subclass']!='sidewalk' and not any(v in('is_tunnel','is_indoor') for f in r['road_flags'] or [] for v in f['values']):
        g=geom(r)
        if area.contains(g) and g.length>3:wk.append([1 if r['subclass']=='crosswalk' else 2 if r['class']=='steps' else 3 if r['class']=='pedestrian' else 0,dq(list(g.simplify(.4).coords))])
        if r['class']=='steps' and abs(g.centroid.x-cx)<60 and -1650<g.centroid.y<-1200 and g.length>25:print('steps',[round(v) for v in g.bounds])
dump('paths.json',wk)
