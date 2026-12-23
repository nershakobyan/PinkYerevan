"""Leaf sprays and bark from Poly Haven scans (all CC0, free for any use): tools/leaves.py -> img/leaf.webp, img/bark.webp
Single scanned leaves are set along twigs to make four sprays: plane, ash, poplar, conifer. Each grows from the bottom middle."""
import json,urllib.request,io,math,random
import numpy as np
from PIL import Image,ImageDraw
from scipy import ndimage as nd
from concurrent.futures import ThreadPoolExecutor
G=lambda u:urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'texture-build/1.0'}),timeout=90).read()
def tex(a,part=''):
    f=json.loads(G('https://api.polyhaven.com/files/'+a));p=part+'_' if part else ''
    d=f.get(p+'diff') or f['Diffuse'];m=f.get(p+'alpha') or f['Alpha'];q=lambda e:Image.open(io.BytesIO(G(e['2k'].get('png',e['2k'].get('jpg'))['url'])))
    c,al=q(d).convert('RGB'),q(m)
    al=np.asarray(al).astype(float);al=al[...,0] if al.ndim==3 else al;al=al/al.max();return np.asarray(c.resize((2048,2048))),np.asarray(Image.fromarray((al*255).astype('uint8')).resize((2048,2048)))
def parts(c,a,lo,hi=9e9,e=0):
    a=nd.grey_erosion(a,e) if e else a;lab,n=nd.label(a>90);o=[]
    for i,s in enumerate(nd.find_objects(lab)):
        m=(lab[s]==i+1);k=m.sum()
        if not lo<k<hi or c[s][m][:,1].mean()<c[s][m][:,0].mean():continue
        im=np.dstack([c[s],np.where(m,a[s],0).astype('uint8')]);o.append((k,s,Image.fromarray(im,'RGBA')))
    return o
def up(im): # turn a leaf so its long side stands up
    a=np.asarray(im)[...,3]>90;y,x=np.nonzero(a);w,v=np.linalg.eigh(np.cov(np.vstack([x,y])));d=v[:,1];an=math.degrees(math.atan2(d[1],d[0]))
    im=im.rotate(an+90,expand=True,resample=Image.BICUBIC);return im.crop(im.getbbox())
S=1024
def put(cv,im,x,y,an,L,shade,wid=1):
    # leaf base at x,y, pointing at angle an (0 = up, clockwise)
    k=L/im.height;q=im.resize((max(2,int(im.width*k*wid)),max(2,int(L))),Image.LANCZOS);b=Image.new('RGBA',(int(2*L)+4,int(2*L)+4));b.paste(q,(b.width//2-q.width//2,b.height//2-q.height),q);b=b.rotate(-an,resample=Image.BICUBIC)
    a=np.asarray(b).astype(float);a[...,:3]*=shade;b=Image.fromarray(np.clip(a,0,255).astype('uint8'),'RGBA');cv.alpha_composite(b,(max(0,int(x-b.width/2)),max(0,int(y-b.height/2)))) if 0<=x-b.width/2 and 0<=y-b.height/2 and x+b.width/2<cv.width and y+b.height/2<cv.height else None
def spray(leaves,L,step,seed,col,ln0=.66,wid=1,droop=0):
    r=random.Random(seed);P=S+800;cv=Image.new('RGBA',(P,P));d=ImageDraw.Draw(cv);J=[]
    def twig(x,y,an,ln,w,dep):
        n=max(3,int(ln/step))
        for i in range(n):
            an+=r.uniform(-7,7)+droop;x2=x+math.sin(math.radians(an))*ln/n;y2=y-math.cos(math.radians(an))*ln/n;J.append(('t',x,y,x2,y2,w*(1-i/n*.6)));x,y=x2,y2
            if dep and i>0:
                for s in(-1,1):
                    if r.random()<.8:twig(x,y,an+s*r.uniform(32,62),ln*(.62-.38*i/n)*r.uniform(.8,1.1),w*.5,dep-1)
            if not dep or i>n*.4:
                for s in(-1,1):J.append(('l',x,y,an+s*r.uniform(25,75),L*r.uniform(.7,1.12)))
        J.append(('l',x,y,an+r.uniform(-15,15),L))
    twig(P/2,S+390,0,S*ln0,9,1)
    lv=[j for j in J if j[0]=='l'];r.shuffle(lv)
    for j in lv[:len(lv)//2]:put(cv,r.choice(leaves),*j[1:],r.uniform(.42,.62),wid)
    for j in J:
        if j[0]=='t':d.line(j[1:5],fill=col+(255,),width=max(2,int(j[5])))
    for j in lv[len(lv)//2:]:put(cv,r.choice(leaves),*j[1:],r.uniform(.78,1.12),wid)
    return cv.crop((400,400,400+S,400+S))
def tone(im,rgb,sat=1): # give every spray the same average colour, keep the veins and shading; bleed colour past the edges
    a=np.asarray(im).astype(float);m=a[...,3]>120;c=a[...,:3];l=c.mean(2,keepdims=True);c=l+(c-l)*sat;c=c*(np.array(rgb)/c[m].mean(0));i=nd.distance_transform_edt(~m,return_distances=False,return_indices=True);c=c[i[0],i[1]]
    return Image.fromarray(np.dstack([np.clip(c,0,255),a[...,3]]).astype('uint8'),'RGBA').resize((512,512),Image.LANCZOS)
if __name__=='__main__':
    with ThreadPoolExecutor(5) as p:
        A=[p.submit(tex,*t) for t in(('searsia_lucida',),('island_tree_01','leaves'),('jacaranda_tree','leaves'),('fir_tree_01','twig'))];se,isl,ja,fi=[x.result() for x in A]
        B=list(p.map(lambda n:Image.open(io.BytesIO(G(json.loads(G('https://api.polyhaven.com/files/'+n))['Diffuse']['1k']['jpg']['url']))).convert('RGB').resize((512,512),Image.LANCZOS),('bark_platanus','bark_brown_02','pine_bark')))
    L=lambda q:[up(x[2]) for x in q]
    rnd=L([x for x in parts(*se,14000,e=7) if x[1][1].stop<1240 and x[1][0].stop<900]);lng=L(parts(*isl,20000));fr=L(parts(*ja,60000));fw=L([x for x in parts(*fi,30000)])
    print(len(rnd),len(lng),len(fr),len(fw),[x.size for x in fr+fw])
    jc=[f if np.asarray(f)[-f.height//5:,:,3].sum()<np.asarray(f)[:f.height//5,:,3].sum() else f.rotate(180) for f in fr];fc=[f if np.asarray(f)[-f.height//6:,:,3].sum()<np.asarray(f)[:f.height//2,:,3].sum() else f.rotate(180) for f in fw]
    out=Image.new('RGBA',(1024,1024))
    out.paste(tone(spray(rnd+lng[:3],150,78,4,(92,78,54),wid=1.25),(142,156,92),.9),(0,0))
    out.paste(tone(spray(jc,250,88,12,(98,86,58),ln0=.6),(146,158,98),.85),(512,0))
    out.paste(tone(spray(rnd,104,54,9,(100,90,66),wid=1.3),(146,158,98),.8),(0,512))
    out.paste(tone(spray(fc,230,105,5,(80,62,44),ln0=.62),(128,146,104),.8),(512,512))
    out.save('img/leaf.webp',quality=84,method=6,exact=True)
    k=Image.new('RGB',(512,1536))
    for i,b in enumerate(B):k.paste(b,(0,512*i))
    k.save('img/bark.webp',quality=78,method=6)
