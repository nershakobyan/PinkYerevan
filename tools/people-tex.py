#!/usr/bin/env python3
"""people-tex.py <work dir> <out dir> [model ...]: textures of the people as small webp files, and half-size ones for phones"""
import sys, glob, os
from PIL import Image
W,O=sys.argv[1:3]; os.makedirs(O,exist_ok=True)
for n in sys.argv[3:] or [os.path.basename(f)[:-7] for f in glob.glob(W+'/*_n.png')]:
    d=Image.open(f'{W}/{n}.png'); m=Image.open(f'{W}/{n}_n.png').convert('RGB'); s=d.size
    d.save(f'{O}/{n}.webp',quality=84,method=6,exact=True,alpha_quality=80); d.resize((s[0]//2,s[1]//2),Image.LANCZOS).save(f'{O}/{n}_s.webp',quality=82,method=6,exact=True,alpha_quality=80); m.save(f'{O}/{n}_n.webp',quality=78,method=6); m.resize((m.size[0]//2,m.size[1]//2),Image.LANCZOS).save(f'{O}/{n}_ns.webp',quality=76,method=6)
    print(n,[os.path.getsize(f'{O}/{n}{x}.webp')//1024 for x in ('','_s','_n')])
