#!/usr/bin/env python3
"""Keeps carriageways free: fits street widths between the real buildings, then trims what still sticks out.
Rewrites data/roads.json and data/buildings.json in place. Building numbers stay the same (looks.json uses them);
a building with no room left gets style -1 and is skipped by the game."""
import json,os
from collections import defaultdict
from shapely.geometry import LineString,Polygon,Point
from shapely.ops import unary_union
from shapely.strtree import STRtree
D=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','data')
def und(a):
    o=[];x=z=0
    for i in range(0,len(a),2):x+=a[i];z+=a[i+1];o.append((x/10,z/10))
    return o
def dq(p):
    o=[];a=b=0
    for q in p:
        x,y=round(q[0]*10),round(q[1]*10);o+=[x-a,y-b];a,b=x,y
    return o
def clear(R,B):
    E=R[2:]
    P=[Polygon(und(b[6]),[und(h) for h in b[7:]]).buffer(0) for b in B]
    live=[i for i,b in enumerate(B) if b[0]>=0];tr=STRtree([P[i] for i in live])
    L=[LineString(q) if len(q:=und(e[7]))>1 and len(set(q))>1 else None for e in E]
    GAP={0:1.6,1:1.6,2:1.6,3:1.5,4:1.1,5:.35};LOW={0:9,1:7.5,2:7.5,3:6.5,4:5.2,5:3}
    # free half width along each street; big streets keep one width from end to end
    free=defaultdict(list)
    for i,(e,l) in enumerate(zip(E,L)):
        if l is None or e[6]&2:continue
        k=('s',e[5],e[2],e[3]) if e[2]<4 and e[5]>=0 else i
        for s in range(0,int(l.length)+1,3):
            p=l.interpolate(s);free[k].append(p.distance(P[live[tr.nearest(p)]]))
    n=0
    for i,(e,l) in enumerate(zip(E,L)):
        k=('s',e[5],e[2],e[3]) if e[2]<4 and e[5]>=0 else i
        if k not in free:continue
        q=sorted(free[k]);q=q[int(len(q)*.08)];w=min(e[4],max(LOW[e[2]],2*(q-GAP[e[2]])))
        if w<e[4]-.05:n+=1;e[4]=round(w,1)
    print('streets made narrower',n,'of',len(E))
    C=[];nw=defaultdict(float)
    for e,l in zip(E,L):
        if l is None or e[6]&2:continue
        C.append(l.buffer(e[4]/2+GAP[e[2]]-.3,quad_segs=4))
        if e[2]<5:
            for a in e[:2]:nw[a]=max(nw[a],e[4])
    for a,w in nw.items():C.append(Point(R[1]['nodes'][a][0]/10,R[1]['nodes'][a][1]/10).buffer(w/2+1,quad_segs=4))
    ct=STRtree(C);cut=gone=0
    for i in live:
        b,g=B[i],P[i];h=[C[j] for j in ct.query(g,predicate='intersects')]
        if not h:continue
        a=g.area;c=g.difference(unary_union(h))
        if a-c.area<.15:continue
        if b[4]:print('special',b[4],'overlap',round(a-c.area,1))
        best=lambda q:max(q.geoms,key=lambda x:x.area) if hasattr(q,'geoms') and len(q.geoms) else q
        c=best(best(c).buffer(-.5,join_style='mitre').buffer(.5,join_style='mitre',mitre_limit=2).intersection(c)).simplify(.35)
        if c.geom_type!='Polygon' or c.is_empty or c.area<max(9,.35*a):
            if b[4]:continue
            b[0]=-1;gone+=1;continue
        c=Polygon(c.exterior,[r for r in c.interiors if Polygon(r).area>12]);from shapely.geometry.polygon import orient
        c=orient(c,1);b[6:]=[dq(list(c.exterior.coords)[:-1])]+[dq(list(r.coords)[:-1]) for r in c.interiors];cut+=1
    print('buildings trimmed',cut,'removed',gone,'of',len(live))
if __name__=='__main__':
    R=json.load(open(D+'/roads.json'));B=json.load(open(D+'/buildings.json'));clear(R,B)
    for f,o in(('roads.json',R),('buildings.json',B)):
        open(D+'/'+f,'w').write('[\n'+',\n'.join(json.dumps(x,separators=(',',':'),ensure_ascii=False) for x in o)+'\n]\n')
