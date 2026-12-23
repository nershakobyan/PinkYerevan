"""Photographed stone, paving and asphalt from Poly Haven (all CC0, free for any use): tools/photos.py -> img/*.webp
Colours are divided by their average, so in the game each building keeps its own colour and the photo gives the real surface."""
import json,urllib.request,io,os
from PIL import Image
import numpy as np
G=lambda u:urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'texture-build/1.0'}),timeout=60).read()
WALL=['medieval_blocks_03','sandstone_blocks_08','sandstone_blocks_05','concrete_wall_008','sandstone_cracks','marble_01'];os.makedirs('img',exist_ok=True)
def get(i,k,s):
    f=json.loads(G('https://api.polyhaven.com/files/'+i));return Image.open(io.BytesIO(G(f[k]['1k']['jpg']['url']))).convert('RGB').resize((s,s),Image.LANCZOS)
def flat(im,sat,con=1):
    from PIL import ImageFilter
    a=np.asarray(im).astype(float);t=np.tile(a,(3,3,1)).astype('uint8');n=a.shape[0];b=np.asarray(Image.fromarray(t).filter(ImageFilter.GaussianBlur(n/3)))[n:2*n,n:2*n].astype(float)
    a=a/np.maximum(b,1);l=a.mean(2,keepdims=True);a=l+(a-l)*sat;a=1+(a-1)*con;return Image.fromarray(np.clip(a*150,0,255).astype('uint8'))
c=Image.new('RGB',(1024,1024*len(WALL)));n=Image.new('RGB',(512,512*len(WALL)))
for i,w in enumerate(WALL):
    d=json.loads(G('https://api.polyhaven.com/info/'+w));print(w,d.get('dimensions'),list(d['authors']))
    c.paste(flat(get(w,'Diffuse',1024),1.3,[1,1.7,1,1.2,1.5,1.9][i]),(0,i*1024));n.paste(get(w,'nor_gl',512),(0,i*512))
c.save('img/wall.webp',quality=78,method=6);n.save('img/walln.webp',quality=80,method=6)
for k,w,s in(('pave','rectangular_paving',.8),('asph','asphalt_04',1)):
    d=json.loads(G('https://api.polyhaven.com/info/'+w));print(w,d.get('dimensions'),list(d['authors']));flat(get(w,'Diffuse',1024),s,.9 if k=='asph' else 1.4).save(f'img/{k}.webp',quality=78,method=6)
