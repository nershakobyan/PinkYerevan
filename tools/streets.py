#!/usr/bin/env python3
"""Street by street check of the whole city, from the same data the game draws.
For every named street: does a house or a tree stand on it, does it join the rest of the city, does its width jump,
is it steeper than a real street can be, are there houses along it. Prints a summary and the streets to look at."""
import glob,json,os,sys
from collections import Counter,defaultdict
import numpy as np
from shapely.geometry import LineString,Polygon,Point
from shapely.strtree import STRtree
from clear import und,D
R=json.load(open(D+'/roads.json'));NM=R[0]['names'];N=R[1]['nodes'];E=R[2:]
B=[b for b in json.load(open(D+'/buildings.json')) if b[0]>=0];T=[t for r in json.load(open(D+'/trees.json')) for t in (r if isinstance(r[0],list) else [r])]
kinds=Counter()
for f in glob.glob(D+'/w/*.json'):
    q=json.load(open(f));B+=[b for b in q['b'] if b[0]>=0];t=q['t'];T+=[t[i:i+3] for i in range(0,len(t),3)]
P=[Polygon(und(b[6])).buffer(0) for b in B];H=[b[1]/10 for b in B];bt=STRtree(P);tt=STRtree([Point(t[0]/10,t[1]/10) for t in T])
G=json.load(open(D+'/ground.json'));g=G[0];H0=np.cumsum(np.array(G[1:],float),1)/10
def ground(x,z):
    u=min(max((x-g['x0'])/g['step'],0),g['nx']-1.001);v=min(max((z-g['z0'])/g['step'],0),g['nz']-1.001);i,j=int(u),int(v);u-=i;v-=j
    return H0[j,i]*(1-u)*(1-v)+H0[j,i+1]*u*(1-v)+H0[j+1,i]*(1-u)*v+H0[j+1,i+1]*u*v
L=[LineString(q) if len(set(q:=und(e[7])))>1 else None for e in E]
# one connected net for cars?
par=list(range(len(N)))
def root(a):
    while par[a]!=a:par[a]=par[par[a]];a=par[a]
    return a
for e in E:par[root(e[0])]=root(e[1])
big=Counter(root(e[0]) for e in E).most_common(1)[0][0]
# can a car, minding one-way streets, get in and out?
def reach(fwd):
    adj=defaultdict(list)
    for e in E:
        if fwd or not e[3]:adj[e[0]].append(e[1])
        if not fwd or not e[3]:adj[e[1]].append(e[0])
        if not fwd and e[3]:pass
    s=next(e[0] for e in E if e[2]<=2 and root(e[0])==big);seen={s};st=[s]
    while st:
        for b in adj[st.pop()]:
            if b not in seen:seen.add(b);st.append(b)
    return seen
F,K=reach(True),reach(False)
S=defaultdict(list)
for i,e in enumerate(E):S[e[5]].append(i)
bad=defaultdict(list);tot=0
for n,ids in S.items():
    name=NM[n] if n>=0 else '(no name)';name=name if isinstance(name,str) else name[0]
    ln=sum(L[i].length for i in ids if L[i]);tot+=ln if n>=0 else 0;near=0;sm=0
    for i in ids:
        e,l=E[i],L[i]
        if l is None:continue
        c=l.interpolate(.5,normalized=True);at=(name,round(c.x),round(c.y),e[2])
        if e[6]&3==0:
            q=l.buffer(e[4]/2-.05,cap_style='flat')
            o=sum(P[j].intersection(q).area for j in bt.query(q,predicate='intersects'))
            if o>.6:bad['house on street'].append(at+(round(o,1),))
            k=len(tt.query(l.buffer(max(.5,e[4]/2-.1),cap_style='flat'),predicate='contains'))
            if k:bad['tree on street (the game leaves these out)'].append(at+(k,))
            if l.length>30:
                h=[ground(*l.interpolate(s).coords[0]) for s in np.arange(0,l.length,12)];m=max(abs(np.diff(h)))/12 if len(h)>1 else 0
                if m>.22 and e[2]<5:bad['steeper than 22%'].append(at+(round(m*100),))
        if root(e[0])!=big:bad['not joined to the city'].append(at+(round(l.length),))
        elif e[2]<5 and (e[0] not in F or e[1] not in K):bad['one-way trap'].append(at+(round(l.length),))
        for s in np.arange(15,l.length,30):
            sm+=1;near+=len(bt.query(l.interpolate(s).buffer(38),predicate='intersects'))>0
    if n>=0 and sm>8 and near/sm<.25:bad['almost no houses along it'].append((name,round(ln),f'{near/sm:.0%}'))
    w=sorted({E[i][4] for i in ids if E[i][2]<4 and not E[i][3] and E[i][6]&3==0})
    if n>=0 and w and w[-1]>2.2*w[0]:bad['width changes a lot'].append((name,w[0],w[-1]))
print(f'{sum(n>=0 for n in S)} named streets, {tot/1000:.0f} km; with yards {sum(l.length for l in L if l)/1000:.0f} km; {len(B)} houses; {len(T)} trees')
for k,v in bad.items():print(f'{k}: {len(v)}',v[:int(sys.argv[1]) if len(sys.argv)>1 else 7])
if '--save' in sys.argv:json.dump(bad,open(sys.argv[-1],'w'),ensure_ascii=False)
