# Garni E, the executive saloon. Run with a Python that has bpy:  python tools/cars/garni.py
import sys,os,math;sys.path.insert(0,os.path.dirname(__file__))
from kit import *
L,W,H2=5.16,1.91,.955;h=L/2;SILL=.21;BELT=.975;HH=1.415;CROWN=.05;BW=.835;TW=.63;ZC=1.26;ZB=-1.9;AX=(1.58,-1.58);WR=.36;AR=.405
DECK=[(-2.58,.93),(-2.3,.985),(-1.8,1.0),(-.4,.985),(1.1,.965),(1.9,.925),(2.35,.86),(2.58,.79)]
ROOF=[(-1.9,1.0),(-1.16,1.4),(-.6,1.462),(.1,1.462),(.36,1.42),(1.26,.97)]
def hw(z):                                 # half width in plan
    a=abs(z);k=sstep(1.75,2.58,a);return H2-.012-.085*k**2.2+.012*max(sstep(.75,.0,abs(z-AX[0])),sstep(.75,.0,abs(z-AX[1])))
def ring(z,end=0):
    w=hw(z);d=curve(DECK,z);cab=ZB<z<ZC;top=curve(ROOF,z) if cab else d;s=clamp((top-d)/(HH-BELT+.02)) if cab else 0;g=sstep(0,.16,s)
    yb=SILL+.05*sstep(1.9,2.58,abs(z));belt=lerp(d-.03,BELT,sstep(0,.1,s)) if cab else d-.03
    tw=lerp(BW-.07,TW,s**.75)
    lo=[(0,yb),(w-.24,yb),(w-.05,yb+.035),(w-.006,yb+.15),(w,.57),(w-.008,belt-.2),(w-.03,belt-.065)]
    dk=[(w-.075,d-.012),(w*.8,d+.004),(w*.6,d+.014),(w*.33,d+.022),(0,d+.026)]
    gh=[(BW-.012,BELT+.018),(tw+.05,lerp(BELT,top,.84)),(tw,top-.012),(tw*.52,top+CROWN*.8),(0,top+CROWN)]
    up=[(lerp(a[0],b[0],g),lerp(a[1],b[1],g)) for a,b in zip(dk,gh)]
    r=[(x,y,z) for x,y in lo+up]
    if end:                                 # nose and tail curve round in plan, and lean
        e=1 if z>0 else -1;r=[(x,y,z-e*(.11*(x/w)**2.4+(.05 if e>0 else .035)*sstep(.62,.25,y)+.03*sstep(.7,d,y)*(e<0))) for x,y,z in r]
    return r
ZS=[-2.58,-2.5,-2.3,-1.98,-1.82,-1.58,-1.3,-1.16,-.9,-.23,-.12,.13,.36,.66,.92,1.2,1.34,1.58,1.95,2.3,2.5,2.58]
ST=[ring(z,abs(z)>2.2) for z in ZS];K=len(ST)
ST[0]=[(x*.93,lerp(y,.6,.1),z) for x,y,z in ST[0]];ST[-1]=[(x*.93,lerp(y,.55,.12),z) for x,y,z in ST[-1]]
def zi(z):return min(range(K),key=lambda k:abs(ZS[k]-z))
SIDE=[(zi(.92),zi(-.12)),(zi(-.23),zi(-1.3))];SCREEN=(zi(.36),zi(1.2));BACK=(zi(-1.82),zi(-1.16))
def mat(k,i):
    if i<2:return'dark#0c0c0d'
    if k<0 or k>=K-1:return'paint'
    if i==7 and any(a<=k<b for b,a in[(SIDE[0][0],SIDE[0][1]),(SIDE[1][0],SIDE[1][1])]):return'glass'
    if i>=9 and(SCREEN[0]<=k<SCREEN[1] or BACK[0]<=k<BACK[1]):return'glass'
    return'paint'
META={}
def crease(t,e):
    if len(t)!=2:return 0
    (k0,i0,s0),(k1,i1,s1)=t
    if(k0 in(-1,K-1))!=(k1 in(-1,K-1)):return .45        # where nose and tail meet the sides
    if k0==k1 and{i0,i1}=={5,6}:return .5                # shoulder line
    if k0==k1 and{i0,i1}=={2,3}:return .45               # sill
    return 0
def build(level):
    reset();bm,tag=loft(ST,mat,crease)
    bm=subdiv(bm,level);S=Surf(bm);bm.normal_update()
    gl=[f for f in bm.faces if NAMES[f.material_index]=='glass'];side=[f for f in gl if abs(f.normal.x)>.55];scr=[f for f in gl if abs(f.normal.x)<=.55]
    frame(bm,side,'chrome#c9cdd0',.012);frame(bm,scr,'dark#060607',.022)
    bm=cut(bm,[lambda t,x=x,z=z:cyl_x(t,x*(H2+.2),x*(H2-.33),WR+.0057,z+.0013,AR,'dark#0a0a0b') for x in(1,-1) for z in AX])
    # ---- nose
    D='dark#08090a';C='chrome#cfd3d6'
    decal(bm,[(-.30,.42),(.30,.42),(.37,.66),(.33,.75),(-.33,.75),(-.37,.66)],C)
    decal(bm,[(-.272,.448),(.272,.448),(.338,.662),(.303,.722),(-.303,.722),(-.338,.662)],D,depth=.04,over=('chrome',),wall='chrome#9da2a6')
    lamp=[(.44,.655),(.90,.69),(.935,.75),(.60,.762),(.44,.728)]
    for p in(lamp,mirror2(lamp)):decal(bm,p,'front',lamp=True)
    decal(bm,[(-.62,.285),(.62,.285),(.56,.385),(-.56,.385)],D,depth=.03)
    duct=[(.68,.30),(.90,.33),(.90,.44),(.68,.40)]
    for p in(duct,mirror2(duct)):decal(bm,p,D,depth=.02)
    decal(bm,[(-.72,.258),(.72,.258),(.72,.272),(-.72,.272)],C)
    # ---- tail
    tl=[(.30,.80),(.935,.81),(.935,.885),(.30,.872)]
    for p in(tl,mirror2(tl)):decal(bm,p,'rear',sign=-1,lamp=True)
    decal(bm,[(-.30,.828),(.30,.828),(.30,.846),(-.30,.846)],C,sign=-1)
    decal(bm,[(-.33,.55),(.33,.55),(.30,.73),(-.30,.73)],'paint',sign=-1,depth=.022,wall='paint')
    decal(bm,[(-.75,.262),(.75,.262),(.7,.36),(-.7,.36)],D,sign=-1,depth=.012)
    # ---- loose parts
    P=bmesh.new()
    for i in range(6):
        y=.47+i*.044;box(P,C,.62-.0*i,.012,.014,0,y,S.z(0,y)-.022)
    box(P,C,.016,.27,.016,0,.585,S.z(0,.585)-.02);tube(P,'chrome#e3e6e8',.034,.012,0,.775,S.z(0,.775)+.004);tube(P,'dark#7a1420',.026,.014,0,.775,S.z(0,.775)+.005)
    for x in(1,-1):
        xm=S.x(BELT+.06,.98,x);blob(P,'paint',.2,.105,.12,xm+x*.115,BELT+.085,.99,lv=2,sq=.25);box(P,'dark#0b0b0c',.1,.03,.05,xm+x*.03,BELT+.045,.985)
        box(P,'chrome#aeb4b8',.006,.075,.1,xm+x*.12,BELT+.085,.928)
        for z in(-.02,-1.14):box(P,C,.02,.022,.17,S.x(.9,z,x)+x*.008,.9,z,bevel=.006)
        tube(P,'chrome#b9bec2',.042,.12,x*.55,.30,-h+.1);tube(P,'dark#050505',.034,.125,x*.55,.30,-h+.097)
    for x,rz in((.3,.07),(-.26,.07)):box(P,'dark#0a0a0b',.5,.012,.022,x,S.y(x,1.14)+.014,1.14-x*.07+.02,ry=-.07)
    me=bpy.data.meshes.new('parts');P.to_mesh(me);bm.from_mesh(me)
    META.update(lf=[.68,.71,S.z(.68,.71)],lr=[.62,.845,S.z(.62,.845,-1)],plates=[[.335,S.z(0,.335)+.012],[.64,S.z(0,.64,-1)+.018]])
    return bm,S
if __name__=='__main__':
    hi,S=build(3);lods={'hi':pack(hi,S)}
    mid,S1=build(2);lods['mid']=pack(mid,S1)
    lo,S2=build(1);lods['lo']=pack(lo,S2)
    write(os.path.join(os.path.dirname(__file__),'../../data/cars/garni.bin.gz'),lods,META)
