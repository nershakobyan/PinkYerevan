#!/usr/bin/env python3
"""Businesses of the outer districts -> data/biz.json. Run after world.py.
A business is number 100000 + its row, and that number is what the shared online world stores.
So once players own places there: never reorder or remove rows, only add new ones at the end."""
import json,math,os
from collections import Counter,defaultdict
from shapely.geometry import LineString,Polygon,Point
from shapely.strtree import STRtree
from clear import und,D
F=json.load(open(D+'/far.json'));R=json.load(open(D+'/roads.json'));E=[e for e in R[2:] if e[2]<5 and not e[6]&3]
L=[LineString(q) for e in E if len(set(q:=und(e[7])))>1];EW=[e for e in E if len(set(und(e[7])))>1];rt=STRtree(L)
Z=[z for z in F['zones'] if z[0]!='Vardashen'];zone=lambda x,z:min(range(len(Z)),key=lambda i:math.hypot(Z[i][1]-x,Z[i][2]-z)/Z[i][3])
T={};P=[];own=[]
for t,(i,j) in enumerate(F['tiles']):
    q=T[t]=json.load(open(f'{D}/w/{i}_{j}.json'))
    for k,b in enumerate(q['b']):
        if b[0]>=0:P.append(Polygon(und(b[6]),[und(h) for h in b[7:]]).buffer(0));own.append((t,k,b))
pt=STRtree(P);print(len(P),'houses')
def door(n):
    """The wall that looks at the street, with free ground in front of it."""
    r=und(own[n][2][6]);c=P[n].representative_point();best=None;bd=30
    for a,b in zip(r,r[1:]+r[:1]):
        l=math.hypot(b[0]-a[0],b[1]-a[1])
        if l<3.5:continue
        x,z=(a[0]+b[0])/2,(a[1]+b[1])/2;nx,nz=(b[1]-a[1])/l,-(b[0]-a[0])/l
        if P[n].contains(Point(x+nx*.3,z+nz*.3)):nx,nz=-nx,-nz
        i=int(rt.nearest(Point(x,z)));N=L[i].interpolate(L[i].project(Point(x,z)));vx,vz=N.x-x,N.y-z;d=math.hypot(vx,vz)
        if d>42 or nx*vx+nz*vz<.35*d or d-EW[i][4]/2<2.4:continue
        s=d-min(l,12)*.4+EW[i][2]*1.5
        if s>=bd:continue
        f=LineString([(x+nx*.3,z+nz*.3),(x+nx*8,z+nz*8)]).buffer(.7,cap_style='flat')
        if len(pt.query(f,predicate='intersects')):continue
        bd=s;best=(x,z,nx,nz,l,EW[i][2],d)
    return best,c
near=defaultdict(int)
sh=[Point(s[0]/10,s[1]/10) for q in T.values() for s in q['shops']]
for s in sh:
    n=int(pt.nearest(s))
    if P[n].distance(s)<12:near[n]+=1
C=defaultdict(list)
for n,g in enumerate(P):
    t,k,b=own[n]
    if g.area<110 or b[0]==5 or g.area>14000:continue
    if rt.query_nearest(g,max_distance=30).size==0:continue
    d,c=door(n)
    if not d:continue
    fa=g.area*max(1,b[2]);C[t].append((4*min(3,near[n])+(4-d[5])*1.6+min(3,b[2])*.6+((n*2654435761)%1000)/400,n,d,c,fa))
pick=[]
for t,l in C.items():
    l.sort(key=lambda q:-q[0]);have=[]
    for q in l:
        if len(have)>=34:break
        if all(math.hypot(q[3].x-h[3].x,q[3].y-h[3].y)>24 for h in have):have.append(q)
    pick+=[(t,q) for q in have]
rows=[[*own[q[1]][:2],round(q[3].x),round(q[3].y),round(q[4]),own[q[1]][2][1],round(q[2][0]*10),round(q[2][1]*10),round(q[2][2]*100),round(q[2][3]*100),round(q[2][4]),zone(q[3].x,q[3].y)] for _,q in pick]
# every district has one crew headquarters: a big house on a main street
hq=[]
for i,z in enumerate(Z):
    c=[(math.hypot(rows[n][2]-z[1],rows[n][3]-z[2])/z[3]+abs(q[4]-7000)/9000+q[2][5]*.12+(own[q[1]][2][2]<4),n) for n,(_,q) in enumerate(pick) if rows[n][11]==i]
    hq.append(min(c)[1])
json.dump([{'zones':[z[0] for z in Z],'hq':hq}]+rows,open(D+'/biz.json','w'),separators=(',',':'))
print(len(rows),'businesses',Counter(Z[r[11]][0] for r in rows),os.path.getsize(D+'/biz.json')//1024,'KB');print([(Z[i][0],rows[h][2:6]) for i,h in enumerate(hq)])
