#!/usr/bin/env python3
"""All of Yerevan around the hand-made centre: Overture Maps (OpenStreetMap data) + terrain tiles -> streamed tiles.
python3 tools/world.py <folder with the parquet files and dem14.npy> <centre buildings before tools/clear.py>
Out: data/roads.json (whole city), data/ground.json (hills), data/far.json (skyline, parks, tiles), data/w/<i>_<j>.json, data/buildings.json"""
import sys,os,json,math,random,re,collections as C,numpy as np,pyarrow.parquet as pq,shapely
from shapely.geometry import LineString,Polygon,Point,box
from shapely.geometry.polygon import orient
from shapely.strtree import STRtree
from shapely.ops import substring
from scipy.ndimage import gaussian_filter,map_coordinates
from scipy.spatial import cKDTree
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from clear import clear,und,dq
random.seed(7);SRC,OLD=sys.argv[1:3];G=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','data')+'/'
LO,LA=44.5126,40.1777;KX=111320*math.cos(math.radians(LA));KZ=111035;T=960
CX0,CZ0,CX1,CZ1=-2500,-2520,1724,1440;I0,I1,J0,J1=-5,9,-4,9
X0,X1,Z0,Z1=CX0+I0*T,CX0+I1*T,CZ0+J0*T,CZ0+J1*T
def rows(f):return pq.read_table(f'{SRC}/{f}.parquet').to_pylist()
def geom(r):return shapely.transform(shapely.from_wkb(r['geometry']),lambda a:np.column_stack([(a[:,0]-LO)*KX,-(a[:,1]-LA)*KZ]))
def nm(r):
    n=r['names']
    return [n['primary'],dict(n['common'] or []).get('en')] if n else None
def dump(f,o):
    s='[\n'+',\n'.join(json.dumps(x,separators=(',',':'),ensure_ascii=False) for x in o)+'\n]\n' if isinstance(o,list) else json.dumps(o,separators=(',',':'),ensure_ascii=False)
    open(G+f,'w').write(s);print(f,len(s.encode())//1024,'KB',flush=True)
# ---- hills: 24 m grid that meets the 12 m grid of the centre
core=json.load(open(G+'terrain.json'));CH=np.array(core[1:],float)/10;BASE=core[0]['base']
m=gaussian_filter(np.load(SRC+'/dem14.npy'),4.5);o=list(map(int,open(SRC+'/dem14.txt').read().split()))
def dem(x,z):
    lon=LO+np.asarray(x,float)/KX;lat=LA-np.asarray(z,float)/KZ;n=256*2**14
    return map_coordinates(m,[(1-np.arcsinh(np.tan(np.radians(lat)))/np.pi)/2*n-o[1]-.5,(lon+180)/360*n-o[0]-.5],order=1,mode='nearest')-BASE
S=24;nx=int((X1-X0)/S)+1;nz=int((Z1-Z0)/S)+1;gx,gz=np.meshgrid(X0+np.arange(nx)*S,Z0+np.arange(nz)*S);H=dem(gx.ravel(),gz.ravel()).reshape(nz,nx)
a,b=int((CX0-X0)/S),int((CZ0-Z0)/S);w,h=int((CX1-CX0)/S),int((CZ1-CZ0)/S);print('seam difference m',round(float(np.abs(H[b,a:a+w+1]-CH[0,0:2*w+1:2]).max()),2))
H[b:b+h+1,a:a+w+1]=CH[0:2*h+1:2,0:2*w+1:2];H=np.round(H,1)
dump('ground.json',[{'x0':X0,'z0':Z0,'step':S,'nx':nx,'nz':nz,'core':[CX0,CZ0,CX1,CZ1],'tile':T}]+[[int(round(v*10)) for v in np.diff(r,prepend=0)] for r in H])
def ht(x,z):
    if CX0<=x<=CX1 and CZ0<=z<=CZ1:return float(map_coordinates(CH,[[(z-CZ0)/12],[(x-CX0)/12]],order=1,mode='nearest')[0])
    return float(map_coordinates(H,[[(z-Z0)/S],[(x-X0)/S]],order=1,mode='nearest')[0])
area=box(X0+15,Z0+15,X1-15,Z1-15);carea=box(-2485,-2505,1725,1435)
# ---- streets
CL={'motorway':0,'trunk':0,'primary':1,'secondary':2,'tertiary':3,'residential':4,'living_street':4,'unclassified':4,'service':5}
W2=[15,15,12.5,10.5,8,5];W1=[11,10.5,9,7.5,5.5,4.5];drive=[];cnt=C.Counter();seg=[r for r in rows('segment') if r['subtype']=='road']
for r in seg:
    c=CL.get(r['class'])
    if c is None:continue
    if c==5:
        if any(v in('is_tunnel','is_covered') for f in r['road_flags'] or [] for v in f['values']):continue
        g=geom(r)
        if not carea.intersects(g) and (r['subclass'] in('driveway','parking_aisle','alley') or g.length<45):continue
    drive.append(r)
    for i in{c['connector_id'] for c in r['connectors'] or []}:cnt[i]+=1
nodes={};nl=[];E=[]
def node(x,z):
    k=(round(x*2),round(z*2))
    if k not in nodes:nodes[k]=len(nl);nl.append([x,z])
    return nodes[k]
for r in drive:
    g=geom(r);L=g.length
    if L<1 or not area.intersects(g):continue
    fl=[(v,f['between'] or [0,1]) for f in r['road_flags'] or [] for v in f['values']];cuts={0,1}|{c['at'] for c in r['connectors'] or [] if cnt[c['connector_id']]>1}
    for v,q in fl:
        if v in('is_bridge','is_tunnel'):cuts|=set(q)
    c=CL[r['class']];den=[a['when'] and a['when'].get('heading') for a in r['access_restrictions'] or [] if a['access_type']=='denied' and not(a['when'] or {}).get('mode') and not(a['when'] or {}).get('using')]
    ow=1 if 'backward' in den else -1 if 'forward' in den else 0;cuts=sorted(cuts)
    for a,b in zip(cuts,cuts[1:]):
        if (b-a)*L<.6:continue
        e=substring(g,a,b,normalized=True)
        if not area.contains(e):
            e=e.intersection(area)
            if e.geom_type!='LineString' or e.length<5:continue
        p=list(e.simplify(.35 if carea.intersects(e) else .5).coords);p=p[::-1] if ow==-1 else p
        M=(a+b)/2;F={v for v,t in fl if t[0]<=M<=t[1]};A,B=node(*p[0]),node(*p[-1])
        if A==B and e.length<8:continue
        w=(W1 if ow else W2)[c]*(.72 if 'is_link' in F or r['subclass']=='link' else 1)
        E.append({'a':A,'b':B,'c':c,'o':abs(ow),'w':round(w,1),'n':nm(r),'f':('is_bridge' in F)|2*('is_tunnel' in F)|4*(r['subclass'] in('driveway','parking_aisle','alley')),'p':p})
# only what hangs together: an island of streets cannot be driven to
par=list(range(len(nl)))
def find(i):
    while par[i]!=i:par[i]=par[par[i]];i=par[i]
    return i
for e in E:par[find(e['a'])]=find(e['b'])
big=C.Counter(find(e['a']) for e in E).most_common(1)[0][0];n0=len(E)
E=[e for e in E if find(e['a'])==big or carea.contains(Point(*nl[e['a']]))];print('streets',len(E),'islands left out',n0-len(E))
use=sorted({k for e in E for k in(e['a'],e['b'])});re_={k:i for i,k in enumerate(use)};nl=[nl[k] for k in use]
for e in E:e['a'],e['b']=re_[e['a']],re_[e['b']]
deg=C.defaultdict(list)
for i,e in enumerate(E):deg[e['a']].append(i);deg[e['b']].append(i)
nh=[ht(*n) for n in nl];free=[n for n in range(len(nl)) if deg[n] and all(E[i]['f']&1 for i in deg[n])];ln=[LineString(e['p']) for e in E]
for _ in range(300):
    for n in free:
        w=s=0
        for i in deg[n]:e=E[i];k=e['b'] if e['a']==n else e['a'];l=1/max(3,ln[i].length);w+=l;s+=l*nh[k]
        nh[n]=s/w
br=0
for e,l in zip(E,ln):
    if e['f']&1:
        N=max(2,int(l.length/10));gap=max(nh[e['a']]*(1-i/N)+nh[e['b']]*i/N-ht(*l.interpolate(i/N,normalized=True).coords[0]) for i in range(N+1))
        if gap<1.6 or e['c']>4:e['f']&=~1
        else:br+=1
print('bridges',br);names=[];ni={}
def nid(n):
    if not n:return -1
    if n[0] not in ni:ni[n[0]]=len(names);names.append([n[0],(n[1] or '').replace(' street',' Street').replace(' avenue',' Avenue')])
    return ni[n[0]]
R=[{'names':names},{'nodes':[[round(x*10),round(z*10),round(h*10)] for (x,z),h in zip(nl,nh)]}]+[[e['a'],e['b'],e['c'],e['o'],e['w'],nid(e['n']),int(e['f']),dq(e['p'])] for e in E]
print('km of street',round(sum(l.length for l,e in zip(ln,E) if e['c']<5)/1000),flush=True)
rl=[l for l,e in zip(ln,E) if e['c']<5 and not e['f']&2];rt=STRtree(rl)
# ---- buildings outside the centre
raw=[];kn=[]
for r in rows('building'):
    if r['class']=='roof' or r['is_underground']:continue
    bb=r['bbox'];x=(bb['xmin']-LO)*KX;z=-(bb['ymin']-LA)*KZ
    if not(X0-200<x<X1+200 and Z0-200<z<Z1+200):continue
    g=geom(r)
    if g.geom_type=='MultiPolygon':g=max(g.geoms,key=lambda q:q.area)
    if not area.contains(g) or carea.contains(g) or g.area<14:continue
    q=g.simplify(.4 if g.area>200 else .6);g=q if q.is_valid and q.geom_type=='Polygon' and not q.is_empty else g;g=orient(g,1)
    if g.area<2500 and any(rl[i].intersection(g).length>2 for i in rt.query(g)):continue
    raw.append((g,r['class'],r['num_floors'],r['height'],nm(r)))
print('buildings outside the centre',len(raw),flush=True)
AR=np.array([g.area for g,*_ in raw]);XY=np.array([g.centroid.coords[0] for g,*_ in raw])
K=[i for i,q in enumerate(raw) if q[2] and AR[i]>150];kt=cKDTree(XY[K]);kf=np.array([raw[i][2] for i in K]);ka=AR[K]
OLDS,STAL,CONS,KHR,MOD,NORTH,ELITE,GLASS,INST=range(1,10)
BROWN=['#96705f','#8b685b','#a37a66','#9b7468'];ORANGE=['#b5694a','#c07850','#bd8058'];ROSE=['#b58878','#a97c70','#bd9282','#b08070','#c2968a'];CREAM=['#d2b996','#cbb08f','#dac6a8','#c9a987'];GOLD=['#c79560','#cfa06c'];PANEL=['#c9b8a4','#bfae9e','#d3c5b2','#b9a79b','#cdb8a6','#c4a79a'];GREY=['#a8a09a','#b5aca4','#9e938b'];NEW=['#d9c9b4','#cdb79e','#bfa994','#e1d6c6','#b98f7c']
# districts: centre, reach, share of 1950s blocks among 3-5 floors, colours of 5-floor blocks, colours of 9 floors and more
DI={'Nor Nork':(4500,-1700,1700,.02,ROSE+CREAM,ROSE+PANEL),'Avan':(5000,-4300,1500,.05,ROSE+GREY,PANEL+ROSE),'Kanaker-Zeytun':(1800,-3300,1500,.3,ROSE+BROWN,ROSE+PANEL),'Davtashen':(-1900,-4700,1500,0,PANEL,PANEL+CREAM),'Ajapnyak':(-3900,-2200,1700,.1,ROSE+CREAM,PANEL+ROSE),
'Malatia-Sebastia':(-5300,400,2000,.12,ROSE+CREAM+BROWN,PANEL+ROSE),'Shengavit':(-2500,2900,2000,.45,ROSE+BROWN+ORANGE,ROSE+PANEL),'Erebuni':(1900,3300,2200,.35,BROWN+ROSE+ORANGE,ROSE+PANEL),'Vardashen':(4600,1200,2500,.1,BROWN+GREY,PANEL)}
ZONE=lambda x,z:min(DI,key=lambda k:math.hypot(DI[k][0]-x,DI[k][1]-z)/DI[k][2])
# streets laid out around 1950 with tuff blocks
GRAND={'Գարեգին Նժդեհի փողոց':.85,'Արշակունյաց պողոտա':.7,'Բագրատունյաց պողոտա':.55,'Մանանդյան փողոց':.7,'Արտաշիսյան փողոց':.5,'Շենգավիթի փողոց':.55,'Տիգրան Մեծի պողոտա':.85,'Սասունցի Դավթի փողոց':.6,'Էրեբունու փողոց':.4,'Ազատության պողոտա':.4,'Զաքարիա Քանաքեռցու փողոց':.5,'Սեբաստիայի փողոց':.35,'Հրաչյա Քոչարի փողոց':.4,'Կոմիտասի պողոտա':.6}
nml=[(l,e['n'][0]) for l,e in zip(ln,E) if e['n'] and e['c']<5];nt=STRtree([l for l,_ in nml]);out=[];look=[]
for i,(g,cl,fl,hh,n) in enumerate(raw):
    A=AR[i];x,z=XY[i];rnd=random.Random(int(x*7)*7919+int(z*7));p=lambda l:l[int(rnd.random()*len(l))];k=rnd.random();known=bool(fl)
    small=cl in('garage','garages','shed','hut','greenhouse','kiosk')
    if not fl:
        if small:fl=1
        elif cl in('house','detached','semidetached_house') or A<190:fl=1 if k<.5 else 2
        elif cl in('industrial','warehouse','manufacture','hangar') or A>3500:fl=1 if k<.4 else 2
        else: # like its measured neighbours of the same size
            d,q=kt.query((x,z),k=8);w=[kf[j] for a,j in zip(d,q) if a<420 and .45<ka[j]/A<2.2]
            fl=int(np.median(w)) if len(w)>=2 else 1 if A<260 else 2 if A<420 else 3 if k<.4 else 2
    fl=max(1,min(int(fl),40));zone=DI[ZONE(x,z)];st=5 if small or(fl==1 and A<45) else 6 if fl<=2 and A>=420 else 4 if fl<=2 else 3 if fl>=17 else 2 if fl>=8 else 1
    j=nt.nearest(Point(x,z));street=nml[j][1] if nml[j][0].distance(g)<45 else ''
    H_=hh or (2.6 if st==5 else fl*3.1+.6);s=0;col=tr=''
    if fl>=3 and A>90:
        inst=cl in('school','university','hospital','government','public','college','kindergarten')
        if inst and fl<=5:s=INST;col=p(zone[4])
        elif fl<=6:s=STAL if k<GRAND.get(street,zone[3]*.6) and A>200 and fl<=5 else CONS if k>.97 else KHR;col=p(BROWN+ROSE+ORANGE if s==STAL else zone[4])
        elif fl<=16:s=ELITE if k>.86 else MOD;col=p(NEW if s==ELITE else zone[5])
        else:s=GLASS if cl in('office','commercial','hotel') else ELITE;col='#dfe6e8' if s==GLASS else p(NEW);tr='#ffffff' if s==GLASS else ''
    look.append((s,col,tr,fl,street))
    out.append([st,round(H_*10),fl,rnd.randrange(1000),0,(n[1] or 0) if n and n[1] else 0,dq(list(g.exterior.coords)[:-1])]+[dq(list(q.coords)[:-1]) for q in g.interiors if Polygon(q).area>12])
# ---- fit streets and buildings to each other, centre included
CB=json.load(open(OLD));clear(R,CB+out);dump('buildings.json',CB);dump('roads.json',R)
E2=R[2:];live=[i for i,b in enumerate(out) if b[0]>=0];P=[Polygon(und(out[i][6])).buffer(0) for i in live];pt=STRtree(P)
W=[LineString(und(e[7])).buffer(e[4]/2+.7) for e in E2 if not e[6]&2];wt=STRtree(W)
# ---- parks, water, trees, paths
TY={'park':0,'garden':0,'grass':0,'grassland':0,'recreation_ground':0,'flowerbed':0,'orchard':0,'allotments':0,'cemetery':0,'wood':1,'forest':1,'scrub':1,'pitch':2,'playground':2,'plaza':3,'pedestrian':3,'pond':4,'lake':4,'reservoir':4,'river':4,'water':4,'basin':4,'stadium':0}
tiles=C.defaultdict(lambda:{'b':[],'l':[],'t':[],'p':[],'g':[],'water':[],'bench':[],'bin':[],'art':[],'shops':[]})
TK=lambda x,z:(int((x-CX0)//T),int((z-CZ0)//T));inc=lambda x,z:CX0<x<CX1 and CZ0<z<CZ1
land=[];lw=[];mt=[]
for f in('land_use','land','water'):
    for r in rows(f):
        g=geom(r)
        if not area.intersects(g):continue
        t=TY.get(r['class'])
        if g.geom_type=='Point':
            if r['class']=='tree':mt.append((g.x,g.y))
            continue
        if r['class']=='tree_row':
            for l in getattr(g,'geoms',[g]):
                if l.geom_type=='LineString':mt+=[l.interpolate(d).coords[0] for d in np.arange(0,l.length,7)]
            continue
        if f=='water' and g.geom_type=='LineString' and r['class'] in('river','stream','canal'):g=g.buffer(7 if r['class']=='river' else 1.5);t=4
        if t is None or 'Polygon' not in g.geom_type:continue
        g=g.buffer(0).intersection(area)
        for q in getattr(g,'geoms',[g]):
            if q.geom_type!='Polygon' or q.area<12:continue
            q=q.simplify(.7);q=q if q.geom_type=='Polygon' else max(q.geoms,key=lambda a:a.area);land.append((t,q))
            if t!=2 and t!=3 and q.area>1500:
                s=q.simplify(6)
                if s.geom_type=='Polygon' and not s.is_empty:lw.append([t]+[dq(list(s.exterior.coords)[:-1])]+[dq(list(i.coords)[:-1]) for i in s.interiors if Polygon(i).area>1500])
for t,g in land:
    x0,z0,x1,z1=g.bounds
    for i in range(int((x0-CX0-8)//T),int((x1-CX0+8)//T)+1):
        for j in range(int((z0-CZ0-8)//T),int((z1-CZ0+8)//T)+1):
            if not(I0<=i<I1 and J0<=j<J1):continue
            q=g.intersection(box(CX0+i*T-8,CZ0+j*T-8,CX0+(i+1)*T+8,CZ0+(j+1)*T+8))
            for a in getattr(q,'geoms',[q]):
                if a.geom_type=='Polygon' and a.area>10:tiles[i,j]['g'].append([t]+[dq(list(a.exterior.coords)[:-1])]+[dq(list(b.coords)[:-1]) for b in a.interiors])
occ=set();NT=0
def put(x,z,s,dm):
    global NT
    if inc(x,z) or not(X0+8<x<X1-8 and Z0+8<z<Z1-8):return
    k=(int(x//dm),int(z//dm),dm)
    if k in occ:return
    q=Point(x,z)
    if len(pt.query(q,predicate='dwithin',distance=1.8)) or len(wt.query(q,predicate='intersects')):return
    occ.add(k);NT+=1;tiles[TK(x,z)]['t']+=[round(x*10),round(z*10),s]
for x,z in mt:put(x,z,random.choice([0,0,0,0,1,2]),2)
print('mapped trees',NT)
for t,g in land:
    if t>1:continue
    a,b,c,d=g.bounds
    for _ in range(min(2500,int(g.area/(420 if t else 480)))):
        x,z=random.uniform(a,c),random.uniform(b,d)
        if g.contains(Point(x,z)):put(x,z,random.choice([0,0,1,2,2]),6)
print('+parks',NT)
for e in E2:
    if e[2] in(1,2,3,4) and not e[6]:
        l=LineString(und(e[7]));big_=e[2]<4
        for sd in(1,-1):
            for d in np.arange(6,l.length-6,9.5 if big_ else 14):
                if not big_ and random.random()<.55:continue
                a=l.interpolate(d);b=l.interpolate(d+.5);dx,dz=b.x-a.x,b.y-a.y;q=math.hypot(dx,dz) or 1;w=sd*(e[4]/2+(1.6 if big_ else 1.3));put(a.x-dz/q*w,a.y+dx/q*w,0 if big_ else random.choice([0,0,1]),6)
print('+streets',NT,flush=True)
for r in seg:
    if r['class'] in('footway','steps','pedestrian','path') and r['subclass']!='sidewalk' and not any(v in('is_tunnel','is_indoor') for f in r['road_flags'] or [] for v in f['values']):
        g=geom(r)
        if area.contains(g) and g.length>3 and not carea.contains(g):
            q=g.centroid;tiles[TK(q.x,q.y)]['p'].append([1 if r['subclass']=='crosswalk' else 2 if r['class']=='steps' else 3 if r['class']=='pedestrian' else 0,dq(list(g.simplify(.5).coords))])
# ---- things on the pavement and shops
sig=[];stops=[];AK={'statue':0,'sculpture':1,'bust':2,'khachkar':3,'stele':4,'stone':4,'obelisk':4}
for r in rows('infrastructure'):
    g=geom(r).centroid;c=r['class']
    if not area.contains(g) or carea.contains(g):continue
    p=[round(g.x*10),round(g.y*10)];t=tiles[TK(g.x,g.y)];tg=dict(r['source_tags'] or [])
    if c=='traffic_signals':sig.append(p)
    elif c=='bus_stop':stops.append(p)
    elif c=='drinking_water':t['water'].append(p)
    elif c=='bench':d=tg.get('direction','');t['bench'].append(p+([int(d)] if d.isdigit() else []))
    elif c=='waste_basket':t['bin'].append(p)
    elif c in('artwork','monument','memorial'):t['art'].append(p+[AK.get(tg.get('artwork_type'),4)])
CAT=[('bakery',0),('pastry',0),('cafe',1),('coffee',1),('pharmacy',2),('drugstore',2),('book',3),('stationery',3),('florist',4),('flower',4),('wine',5),('liquor',5),('bar',5),('pub',5),('grocery',6),('produce',6),('hair',7),('beauty',7),('barber',7),('nail',7),('cosmetic',7),('restaurant',8),('fast_food',8),('pizz',8),('candy',9),('chocolate',9),('dessert',9),('shoe',10),('gift',11),('jewel',11),('souvenir',11),('bank',12),('currency',12),('supermarket',13),('convenience',13),('cloth',14),('fashion',14),('boutique',14),('electronic',15),('computer',15),('mobile_phone',15),('hotel',16),('hostel',16),('optic',17),('eyewear',17),('dentist',18),('dental',18),('clinic',18),('doctor',18),('travel',19)]
seen=set();ns=0
for r in rows('place'):
    if (r['confidence'] or 0)<.45 or r.get('operating_status') not in(None,'open'):continue
    g=geom(r);c=r['basic_category'] or ((r['taxonomy'] or {}).get('primary') or '')
    k=next((v for w,v in CAT if w in c),None)
    if k is None or not area.contains(g) or carea.contains(g) or (int(g.x/5),int(g.y/5)) in seen:continue
    seen.add((int(g.x/5),int(g.y/5)));tiles[TK(g.x,g.y)]['shops'].append([round(g.x*10),round(g.y*10),k]);ns+=1
print('signals',len(sig),'stops',len(stops),'shops',ns)
# ---- write tiles and skyline
far=[];cols=[];ci={};zones=C.Counter()
for q,i in enumerate(live):
    b=out[i];g=P[q];c=g.centroid;t=tiles[TK(c.x,c.y)];s,col,tr,fl,street=look[i]
    if s:t['l'].append([len(t['b']),s,col,tr,fl,'',street])
    t['b'].append(b)
    if fl>=3 or g.area>450:
        r=list(g.minimum_rotated_rectangle.exterior.coords);dx,dz=r[1][0]-r[0][0],r[1][1]-r[0][1];wd=math.hypot(dx,dz);dp=math.hypot(r[2][0]-r[1][0],r[2][1]-r[1][1]);k=min(1,g.area/max(1,wd*dp))**.5;cc=col or '#b9a596'
        if cc not in ci:ci[cc]=len(cols);cols.append(cc)
        far+=[round(c.x),round(c.y),round(wd*k*2),round(dp*k*2),round(math.degrees(math.atan2(dz,dx)))%180,round(b[1]/10),ci[cc]]
    zones[ZONE(c.x,c.y)]+=1
os.makedirs(G+'w',exist_ok=True)
for f in os.listdir(G+'w'):os.remove(G+'w/'+f)
sz=[];have=[]
for (i,j),t in sorted(tiles.items()):
    if not(I0<=i<I1 and J0<=j<J1):continue
    s=json.dumps(t,separators=(',',':'),ensure_ascii=False)
    if len(s)<130:continue
    open(f'{G}w/{i}_{j}.json','w').write(s);sz.append(len(s.encode())//1024);have.append([i,j])
dump('far.json',{'tiles':have,'cols':cols,'box':far,'land':lw,'signals':sig,'stops':stops,'zones':[[k,v[0],v[1],v[2]] for k,v in DI.items()]})
print('tiles',len(sz),'KB total',sum(sz),'largest',max(sz),'skyline',len(far)//7,'by district',dict(zones),'trees',NT)
# ---- mountains: a ring of true heights that begins behind the last houses
def tile_dem(z,sg):
    m=np.load(f'{SRC}/dem{z}.npy');o=list(map(int,open(f'{SRC}/dem{z}.txt').read().split()));m=gaussian_filter(m,sg) if sg else m
    def f(x,zz):
        lon=LO+x/KX;lat=LA-zz/KZ;n=256*2**z;return map_coordinates(m,[(1-np.arcsinh(np.tan(np.radians(lat)))/np.pi)/2*n-o[1]-.5,(lon+180)/360*n-o[0]-.5],order=1,mode='nearest')
    return f
d9,d12=tile_dem(9,0),tile_dem(12,1.5);AZ=480;DS=[5000,5600,6100,6600,7200,8000,9000,10300]+list(np.geomspace(12500,88000,26));an=np.arange(AZ)/AZ*2*np.pi
dump('horizon.json',[{'az':AZ,'d':[round(d) for d in DS]}]+[[round(float(v)) for v in (d12 if d<10000 else d9)(np.sin(an)*d,-np.cos(an)*d)-BASE] for d in DS])
