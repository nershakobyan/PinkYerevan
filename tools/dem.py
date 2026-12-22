import math,os,urllib.request as u,numpy as np
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
os.makedirs('data/t',exist_ok=True)
def get(a):
    z,x,y=a;f=f'data/t/{z}_{x}_{y}.png'
    if not os.path.exists(f): open(f,'wb').write(u.urlopen(f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png',timeout=40).read())
    i=np.asarray(Image.open(f).convert('RGB')).astype(float);return a,i[...,0]*256+i[...,1]+i[...,2]/256-32768
def px(lon,lat,z):
    n=256*2**z;return (lon+180)/360*n,(1-math.asinh(math.tan(math.radians(lat)))/math.pi)/2*n
def mosaic(W,S,E,N,z):
    x0,y0=px(W,N,z);x1,y1=px(E,S,z);X0,X1,Y0,Y1=int(x0//256),int(x1//256),int(y0//256),int(y1//256)
    m=np.zeros(((Y1-Y0+1)*256,(X1-X0+1)*256))
    with ThreadPoolExecutor(16) as ex:
        for (zz,x,y),d in ex.map(get,[(z,x,y) for x in range(X0,X1+1) for y in range(Y0,Y1+1)]): m[(y-Y0)*256:(y-Y0+1)*256,(x-X0)*256:(x-X0+1)*256]=d
    np.save(f'data/dem{z}.npy',m);open(f'data/dem{z}.txt','w').write(f'{X0*256} {Y0*256}');print(z,m.shape,m.min(),m.max())
mosaic(44.44,40.13,44.58,40.24,14)
mosaic(43.4,39.35,45.6,41.0,9)
mosaic(44.38,40.08,44.65,40.29,12)
