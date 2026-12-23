"""The program icon: a pink stone arch with the letter of Yerevan's Armenian name cut as a road. Our own drawing."""
import sys
from PIL import Image,ImageDraw
S=1024;m=Image.new('RGBA',(S,S),(0,0,0,0));d=ImageDraw.Draw(m)
d.rounded_rectangle((24,24,S-24,S-24),190,fill='#07141d')
# sun and the two peaks of Ararat
d.ellipse((560,190,800,430),fill='#ffb35c')
d.polygon([(70,640),(330,330),(420,430),(520,350),(800,640)],fill='#5b7f96');d.polygon([(330,330),(262,412),(330,440),(380,410),(420,430)],fill='#f4fbff')
d.polygon([(640,640),(800,470),(954,640)],fill='#48697e')
# pink stone wall with arches
d.rectangle((24,600,S-24,760),fill='#d98a78')
for x in range(90,S-130,170):d.rectangle((x,680,x+100,760),fill='#07141d');d.ellipse((x,630,x+100,730),fill='#07141d')
# the road
d.rectangle((24,760,S-24,S-215),fill='#1b2a34');d.polygon([(24,809),(S-24,809),(S-24,820),(S-24,S-24),(24,S-24)],fill='#1b2a34')
for a,b,c,e in((500,770,524,800),(488,824,536,874),(470,900,554,980)):d.polygon([(a+4,b),(c-4,b),(e and c+8,e),(a-8,e)],fill='#3fd4ff')
k=Image.new('L',(S,S),0);ImageDraw.Draw(k).rounded_rectangle((24,24,S-24,S-24),190,fill=255);o=Image.new('RGBA',(S,S),(0,0,0,0));o.paste(m,(0,0),k)
o.resize((256,256),Image.LANCZOS).save(sys.argv[2],sizes=[(n,n) for n in(16,24,32,48,64,128,256)])
