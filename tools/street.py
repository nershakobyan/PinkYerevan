"""Real street furniture and shops from OpenStreetMap: tools/street.py osm.json tags.json -> data/street.json (units of 10 cm)"""
import json,math,sys,re
LO,LA=44.5126,40.1777;KX=111320*math.cos(math.radians(LA));KZ=111035
N,W,R=json.load(open(sys.argv[1]));P=lambda n:(round((n[0]-LO)*KX*10),round(-(n[1]-LA)*KZ*10));IN=lambda p:-25000<p[0]<17400 and -25200<p[1]<14500
CAT={'bakery':0,'pastry':0,'cafe':1,'coffee':1,'pharmacy':2,'books':3,'stationery':3,'copyshop':3,'florist':4,'wine':5,'alcohol':5,'bar':5,'pub':5,'greengrocer':6,'hairdresser':7,'beauty':7,'cosmetics':7,'restaurant':8,'fast_food':8,'confectionery':9,'chocolate':9,'shoes':10,'gift':11,'souvenir':11,'jewelry':11,'art':11,
 'bank':12,'bureau_de_change':12,'supermarket':13,'convenience':13,'clothes':14,'boutique':14,'fashion_accessories':14,'mobile_phone':15,'electronics':15,'computer':15,'hotel':16,'hostel':16,'apartment':16,'optician':17,'dentist':18,'clinic':18,'doctors':18,'travel_agency':19}
o={'signals':[],'stops':[],'water':[],'bench':[],'bin':[],'art':[],'shops':[],'wires':[],'park':[]}
for n in N.values():
    t=n[2];p=P(n)
    if not IN(p):continue
    if t.get('highway')=='traffic_signals':o['signals'].append(p)
    elif t.get('highway')=='bus_stop':o['stops'].append(p)
    elif t.get('amenity')=='drinking_water' or t.get('memorial')=='pulpulak' or t.get('man_made')=='drinking_fountain':o['water'].append(p)
    elif t.get('amenity')=='bench':
        d=t.get('direction','');o['bench'].append(p+((int(d),) if d.isdigit() else ()))
    elif t.get('amenity')=='waste_basket':o['bin'].append(p)
    elif t.get('tourism')=='artwork' or t.get('historic') in('memorial','monument'):
        k=t.get('artwork_type') or t.get('memorial') or ''
        k={'statue':0,'sculpture':1,'bust':2,'khachkar':3,'stele':4,'stone':4,'obelisk':4}.get(k)
        if k is not None:o['art'].append(p+(k,))
    c=CAT.get(t.get('shop'),CAT.get(t.get('amenity'),CAT.get(t.get('tourism'))))
    if c is not None:o['shops'].append(p+(c,))
for i,(r,t) in W.items():
    if 'highway' not in t:
        c=CAT.get(t.get('shop'),CAT.get(t.get('amenity'),CAT.get(t.get('tourism'))))
        if c is not None and 'building' not in t:
            q=[P(N[k]) for k in r if k in N]
            if q and IN(q[0]):o['shops'].append((sum(a for a,_ in q)//len(q),sum(b for _,b in q)//len(q),c))
        continue
    q=[P(N[k]) for k in r if k in N];q=[a for a in q if IN(a)]
    if len(q)<2:continue
    if t.get('trolley_wire')=='yes':o['wires'].append([v for a in q for v in a])
    f=lambda s:t.get('parking:'+s) or t.get('parking:both');l,g=f('left'),f('right');y=('lane','yes','street_side','half_on_kerb','on_kerb')
    if l or g:o['park'].append([1*(l in y)+2*(g in y)]+[v for a in q for v in a])
json.dump(o,open('data/street.json','w'),separators=(',',':'));print({k:len(v) for k,v in o.items()})
