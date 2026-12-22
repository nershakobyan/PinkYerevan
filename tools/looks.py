"""Gives every building its real look: floors and addresses from OpenStreetMap, periods and stone from the Yerevan heritage list.
In: tags.json (one OpenStreetMap tag set per building, same order as data/buildings.json). Out: data/looks.json
Row: [building, style, wall colour, trim colour, floors, features, street]"""
import json,re,sys,random,statistics as st,collections as C,math
G='data/';B=json.load(open(G+'buildings.json'));T=json.load(open(sys.argv[1]));RD=json.load(open(G+'roads.json'))
OLD,STAL,CONS,KHR,MOD,NORTH,ELITE,GLASS,INST=range(1,10)
def ring(d):
    o=[];x=y=0
    for i in range(0,len(d),2):x+=d[i];y+=d[i+1];o.append((x/10,y/10))
    return o
def area(r):return abs(sum(a[0]*b[1]-b[0]*a[1] for a,b in zip(r,r[1:]+r[:1])))/2
BLACK=['#63524a','#574943','#6d5a50','#5e4d47','#4f4440'];BROWN=['#96705f','#8b685b','#a37a66','#9b7468','#87675c'];ORANGE=['#b5694a','#c07850','#a95f45','#bd8058'];ROSE=['#b58878','#a97c70','#bd9282','#b08070'];CREAM=['#d2b996','#cbb08f','#dac6a8','#c9a987'];GOLD=['#c79560','#bd8a5a','#cfa06c'];GREY=['#928780','#857c78','#9e938b'];TRAV=['#dcc9ad','#d6bfa4','#e0d1bb','#cfb196','#c99b84'];NEW=['#d9c4a8','#cdb39a','#e0d4c2','#c4a690','#b98f7a','#d3cbc0'];SOV=['#b8917d','#c5a48b','#a98775','#cbb49a','#bb9a88']
# street: what it is mostly made of. s share of Stalin-era blocks among 3 to 6 floors, w wall colours, o low old houses are black tuff mansions
S={'Աբովյան փողոց':(.9,BROWN+ROSE+ORANGE[:2],1),'Մեսրոպ Մաշտոցի պողոտա':(.95,BROWN*2+ROSE+ORANGE[:1]+CREAM[:1],1),'Թումանյան փողոց':(.8,BROWN+ROSE+CREAM[:2],1),'Տիգրան Մեծի պողոտա':(.85,ORANGE+BROWN+ROSE,1),
'Սայաթ-Նովայի պողոտա':(.55,ROSE+CREAM+BROWN[:2],1),'Մարշալ Բաղրամյան պողոտա':(.85,GOLD+ORANGE[1:]+ROSE+CREAM,0),'Հանրապետության փողոց':(.55,BROWN+ROSE,1),'Արամի փողոց':(.5,BROWN+BLACK[:2],1),'Պուշկինի փողոց':(.65,BROWN+ROSE,1),
'Ամիրյան փողոց':(.9,ROSE+BROWN,1),'Նալբանդյան փողոց':(.7,ROSE+BROWN+CREAM[:1],1),'Տերյան փողոց':(.7,BROWN+ROSE,1),'Մոսկովյան փողոց':(.75,ROSE+BROWN+CREAM[:2],0),'Ավետիք Իսահակյան փողոց':(.75,ROSE+BROWN,0),'Կորյունի փողոց':(.7,BROWN+GREY[:1],0),
'Խանջյան փողոց':(.45,ROSE+CREAM,0),'Սարյանի փողոց':(.7,ROSE+BROWN,1),'Գրիգոր Լուսավորչի փողոց':(.8,GOLD+ROSE,0),'Վազգեն Սարգսյանի փողոց':(.8,ROSE+CREAM,1),'Մովսես Խորենացու փողոց':(.45,BROWN+ROSE,1),'Փավստոս Բուզանդի փողոց':(.5,BROWN+ROSE,1),
'Եզնիկ Կողբացու փողոց':(.5,BROWN+ROSE,1),'Պապ Թագավորի փողոց':(.6,BROWN+ROSE,1),'Ալեք Մանուկյանի փողոց':(.6,ORANGE+ROSE,0),'Չարենցի փողոց':(.5,BROWN+ROSE,0),'Արշակունյաց պողոտա':(.7,BROWN+ROSE,0),'Կիևյան փողոց':(.75,ROSE+GOLD,0),'Օրբելի եղբայրների փողոց':(.6,ROSE+GOLD,0),
'Ազատության պողոտա':(.4,ROSE+CREAM,0),'Վարդանանց փողոց':(.35,ROSE+BROWN,1),'Տպագրիչների փողոց':(.2,BROWN+CREAM,1),'Զարոբյան փողոց':(.6,GOLD+ROSE,0),'Մխիթար Հերացի փողոց':(.7,BROWN+ROSE,1),'Լեոյի փողոց':(.5,ROSE,0),'Հակոբ Պարոնյան փողոց':(.55,ROSE+BROWN,0),'Ագաթանգեղոսի փողոց':(.4,BROWN,1),'Գևորգ Քոչար փողոց':(.7,BROWN+GREY,0)}
AB,MA,TU,TM,SN,BA,HA,AR,PU,NA,TE='Աբովյան փողոց','Մեսրոպ Մաշտոցի պողոտա','Թումանյան փողոց','Տիգրան Մեծի պողոտա','Սայաթ-Նովայի պողոտա','Մարշալ Բաղրամյան պողոտա','Հանրապետության փողոց','Արամի փողոց','Պուշկինի փողոց','Նալբանդյան փողոց','Տերյան փողոց'
KO,IS,KH,VS,MO,AM='Կորյունի փողոց','Ավետիք Իսահակյան փողոց','Խանջյան փողոց','Վազգեն Սարգսյանի փողոց','Մոսկովյան փողոց','Ամիրյան փողոց'
# known buildings. Features: A giant arches, C giant columns, W white columns, P pediment, D dome, T tower, R corner colonnade, N plain, a small arched windows
K={(AB,'1/1'):(OLD,'#5a4b44','#7a655a',2,'P'),(AB,'1/3'):(CONS,'#8e8077','#a3958a',3,''),(AB,'3'):(OLD,'#54463f','#6c5a50',2,'a'),(AB,'3/1'):(OLD,'#5d4d46','#7b675c',2,'P'),(AB,'2'):(OLD,'#5b4a44','#a5614a',2,'P'),(AB,'6'):(OLD,'#5f4d42','#6d594c',2,'aP'),(AB,'8'):(OLD,'#a8674a','#8f5641',1,'P'),(AB,'10'):(OLD,'#dcc295','#bd7c45',2,''),(AB,'12'):(OLD,'#c98a68','#8a4f3c',2,''),
(AB,'14'):(INST,'#c9693a','#5f5853',5,'W'),(AB,'18'):(CONS,'#cfc0a0','#6d6762',3,'M'),(AB,'7'):(CONS,'#a99a8c','#c9bcab',5,''),(AB,'27'):(INST,'#8f7a70','#a89388',4,'CT'),(AB,'29'):(INST,'#b3533c','#cdb795',4,''),(AB,'32'):(CONS,'#8d7a72','#6d5e58',5,''),(AB,'43'):(OLD,'#8a6a5c','#5b4d47',2,''),(AB,'52'):(OLD,'#5a4c46','#73625a',3,'P'),
(AB,'54'):(INST,'#b08a84','#8a7066',3,'a'),(AB,'56'):(INST,'#a98378','#7d675e',3,''),(AB,'58'):(OLD,'#64554f','#7b6a62',3,'C'),(AB,'60'):(INST,'#7d5a4c','#937060',3,''),(AB,'68'):(OLD,'#5f5049','#75645b',2,'a'),(KO,'2'):(INST,'#a5714c','#b98a62',4,'DA'),(KO,'19'):(INST,'#8a7d76','#a0938b',4,'A'),
(MA,'48'):(STAL,'#b58f80','#7f7570',4,''),(MA,'22'):(INST,'#756159','#8f7a70',3,'aC'),(MA,'13'):(INST,'#c08c7a','#d0a28e',3,'G'),(MA,'46'):(INST,'#8d837d','#a59b94',4,''),(MA,'53'):(INST,'#8f8c89','#a9a5a1',4,'N'),(MA,'7'):(MOD,'#c9b29a','#e4dccf',9,''),(MA,'50'):(INST,'#b88672','#caa08c',4,'C'),
(BA,'24'):(INST,'#cc8a4e','#b97844',3,'A5D'),(BA,'19'):(INST,'#d0a463','#dfbd84',4,'CPV'),(BA,'26'):(INST,'#d9c8ab','#e8dcc6',2,'CP'),(BA,'10'):(INST,'#cfae90','#e0c8ae',4,'C'),(NA,'48'):(OLD,'#4f403a','#63514a',2,'a'),(NA,'96'):(CONS,'#a9a49e','#4e4744',4,''),(NA,'21'):(OLD,'#c78f88','#d9b1a6',3,''),(NA,'128'):(INST,'#a45a46','#5f5752',3,''),
(NA,'104'):(CONS,'#8a7b74','#a4958c',5,''),(TE,'72'):(INST,'#8d675a','#a07a6b',3,'C'),(TE,'91'):(INST,'#a68a80','#bba294',2,'C'),(TE,'74'):(INST,'#857872','#9c8e87',4,'A'),(TE,'62'):(STAL,'#8f6f62','#a5877a',5,''),(TE,'44'):(CONS,'#a07c6d','#b99888',5,'C'),(TE,'105'):(INST,'#8b6b5e','#a28173',4,''),(MO,'31'):(STAL,'#a98272','#bb9787',4,''),
(IS,'28'):(INST,'#a68a80','#bba294',3,'C'),(VS,'5'):(CONS,'#87807c','#a09994',4,''),(VS,'2'):(GLASS,'#c9d3d6','#ffffff',15,''),(PU,'38'):(OLD,'#6a4a3f','#7e5d50',2,''),(PU,'25'):(ELITE,'#dccdb8','#5b524d',19,''),(PU,'43'):(MOD,'#b3907c','#e2d7c8',9,''),(PU,'4/1'):(OLD,'#5e4f48','#75635a',2,''),(PU,'4/2'):(OLD,'#64534b','#7a675d',2,''),
(HA,'24'):(OLD,'#5d4c45','#745f56',2,'P'),(HA,'30/2'):(OLD,'#52443e','#6b5a51',2,''),(HA,'30/1'):(OLD,'#5a4c46','#72615a',2,'P'),(HA,'37'):(OLD,'#7b6456','#a45a42',2,'P'),(HA,'46'):(OLD,'#54463f','#6d5b52',2,''),(HA,'32'):(OLD,'#5d5049','#76665d',2,'aP'),(HA,'67'):(CONS,'#b9a693','#d3c6b6',4,''),
(AR,'7'):(OLD,'#6b5046','#a5674e',1,'a'),(AR,'9'):(OLD,'#6b594d','#83705f',2,''),(AR,'44'):(OLD,'#6a574d','#836d60',2,''),(AR,'54'):(OLD,'#594b45','#71615a',3,'P'),(AM,'15'):(MOD,'#86604f','#eee9e0',13,''),(AM,'9'):(INST,'#b98d7b','#cba490',4,'C'),
(SN,'5'):(STAL,'#b98c7a','#cda592',5,''),(TM,'1'):(OLD,'#5b4d47','#6f5f57',3,''),(TM,'3'):(OLD,'#6b5b52','#7f6d62',2,''),(TM,'9'):(OLD,'#4a403c','#5b4f4a',2,''),(TM,'11'):(OLD,'#51453f','#67574f',2,''),(TM,'13'):(OLD,'#64534a','#7a665b',2,'P'),(TM,'15'):(OLD,'#4d4541','#5f5550',2,''),(TM,'27'):(STAL,'#b0664a','#c17f60',5,''),
('Արշակունյաց պողոտա',"7"):(INST,'#76534a','#9a7265',4,'AO'),('Չարենցի փողոց','15'):(INST,'#9a7266','#ab8577',3,'A'),('Արգիշտի փողոց','1'):(INST,'#c98f74','#d8a88e',7,'NH'),('Ալեք Մանուկյանի փողոց','1'):(INST,'#c2733f','#cf8856',5,'C'),('Պապ Թագավորի փողոց','2/8'):(OLD,'#5c4d46','#73625a',3,'P'),('Պապ Թագավորի փողոց','28/6'):(OLD,'#8c7a64','#a08e78',3,''),(TM,'16'):(GLASS,'#dfe6e8','#ffffff',1,'S'),(MA,'5'):(INST,'#b98a72','#cfa68e',2,'aQ'),(IS,'1'):(INST,'#bd6f45','#a85f3a',1,'NK'),(IS,'3/1'):(CONS,'#c9c2b7','#ddd6ca',1,'Y'),(MA,'7Ա'):(INST,'#9a6f5e','#8a6152',3,'B'),(AB,'15/1'):(INST,'#d8c6a8','#c5b192',2,'Xt'),('id','8896'):(INST,'#c08a5e','#a87750',2,'Xt'),('id','7482'):(INST,'#b98672','#a37361',3,'X'),('id','5428'):(INST,'#b5795a','#9c6549',3,'X'),('id','6709'):(INST,'#9a6f5e','#8a6152',3,'B'),
(KH,'50Ա'):(INST,'#a98672','#c4a48f',3,'N')}
def main():
    D={};street=C.defaultdict(list)
    for i,(b,t) in enumerate(zip(B,T)):
        r=ring(b[6]);A=area(r);x=sum(p[0] for p in r)/len(r);z=sum(p[1] for p in r)/len(r);m=re.match(r'[\d.]+',t.get('building:levels','') or '');f=int(float(m[0])) if m else 0
        D[i]=(A,x,z,f);s=t.get('addr:street')
        if s and f>=3 and A>200:street[s].append(f)
    out=[];cnt=C.Counter();used=C.Counter();best={}
    for i,t in enumerate(T): # several outlines share an address: the biggest one is the known building
        k=(t.get('addr:street'),(t.get('addr:housenumber') or '').strip())
        if k in K and D[i][0]>best.get(k,(0,))[0]:best[k]=(D[i][0],i)
    # not in OpenStreetMap by address: placed by the coordinates of the heritage list
    LL={(AB,'68'):(40.191547,44.529776),(IS,'28'):(40.188972,44.521254),('Պապ Թագավորի փողոց','2/8'):(40.178744,44.511403),(HA,'30/2'):(40.175847,44.514507),(HA,'30/1'):(40.175862,44.514496),(AR,'9'):(40.179843,44.513029),(MA,'46'):(40.186454,44.515148)}
    main_={v[1]:k for k,v in best.items()}
    for k in K:
        if k[0]=='id':main_[int(k[1])]=k
    for k,(la,lo) in LL.items():
        X,Z=(lo-44.5126)*111320*math.cos(math.radians(40.1777)),-(la-40.1777)*111035
        c=sorted((math.hypot(D[i][1]-X,D[i][2]-Z)-math.sqrt(D[i][0])/2,i) for i in D if D[i][0]>120 and i not in main_ and not B[i][4])[0]
        if c[0]<35:main_[c[1]]=k
    for i,(b,t) in enumerate(zip(B,T)):
        A,x,z,f=D[i];s=t.get('addr:street');rnd=random.Random(i*7919+13);p=lambda l:l[int(rnd.random()*len(l))]
        if b[4]:continue
        d=math.hypot(x-60,z+500);cl=t.get('building','');name=(t.get('name:en') or t.get('name') or '').lower();real=f>0
        if i in main_:
            k=main_[i];q=K[k];used[k]+=1;out.append([i,q[0],q[1],q[2],q[3],q[4],k[0] if k[0]!='id' else '']);cnt[q[0]]+=1;continue
        if cl in('garage','garages','shed','roof','kiosk','greenhouse','hut') or A<70:continue
        if not f:
            if s in street and A>260 and d<1700:f=round(st.median(street[s]))
            else:f=b[2]
        if f<=2 and A<420 and not(s in S and S[s][2] and d<1500 and A>110) and d>650:
            if real and f!=b[2] and A>90:out.append([i,0,'','',f,'',s or '']);
            continue
        inst=any(w in name for w in('school','univers','ministry','hospital','medical','academy','library','institute','college','museum','theat')) or cl in('school','university','hospital','government','public','college')
        sh,pal,old=S.get(s,(.35 if d<1500 else .12,ROSE+BROWN+CREAM,1 if d<900 else 0));k=rnd.random();col=trim=''
        if s=='Հյուսիսային պողոտա' or (d<900 and f>=8 and abs((x-60)*.8+(z+430)*.0)<60 and -760<z<-240):sty=NORTH;col=p(TRAV);trim='#dccbb0'
        elif f<=3 and old:
            sty=OLD;col=p(BLACK if k<.62 else ORANGE if k<.8 else CREAM);trim=''
        elif inst and f<=6:sty=INST;col=p(pal)
        elif f<=6:
            sty=STAL if k<sh and A>230 else CONS if k>.94 and d<1400 else KHR;col=p(pal if sty==STAL else (ROSE+CREAM+SOV))
        elif f in(8,9,10,12,14,16) and (d>1500 and k<.7 or k<.42):sty=MOD;col=p(SOV)
        elif cl in('office','commercial','hotel') and k<.6:sty=GLASS;col='#dfe6e8';trim='#ffffff'
        elif f==7 and k<.5:sty=STAL;col=p(pal)
        else:sty=ELITE;col=p(NEW)
        if t.get('building:material') in('glass','concrete/glass'):sty=GLASS;col='#dfe6e8'
        cnt[sty]+=1;out.append([i,sty,col,trim,f,'',s or ''])
    names=sorted({r[6] for r in out});pi=C.Counter(c for r in out for c in r[2:4]);pl=[c for c,_ in pi.most_common()]
    rows=[{'names':names,'colours':pl}]+[[r[0],r[1],pl.index(r[2]),pl.index(r[3]),r[4],r[5],names.index(r[6])] for r in out]
    with open(G+'looks.json','w') as fo:fo.write('[\n'+',\n'.join(json.dumps(r,separators=(',',':'),ensure_ascii=False) for r in rows)+'\n]\n')
    print(len(out),dict(cnt),'known placed',len(used),'of',len(K),'missing',[k for k in K if k not in used])
main()
