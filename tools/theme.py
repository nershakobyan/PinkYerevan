#!/usr/bin/env python3
# The title theme, composed and synthesised here from nothing: python3 tools/theme.py  ->  data/theme.mp3
# A held duduk note, a lead duduk, low strings, a plucked kanun and a soft drum. 18 bars of 4 at 60 beats a minute, loops without a seam.
import numpy as np, os
from scipy.signal import butter, sosfilt, fftconvolve
R=44100; BEAT=1.0; LEN=72; N=int(LEN*R); TAIL=6*R; rnd=np.random.default_rng(1915)
NAMES={n:i for i,n in enumerate(['C','Db','D','Eb','E','F','Gb','G','Ab','A','Bb','B'])}
hz=lambda n:440*2**((NAMES[n[:-1]]+12*int(n[-1])-57)/12)
bus=lambda:np.zeros((N+TAIL,2))
def put(b,x,at,pan=0,g=1):
    i=int(at*R); x=x[:len(b)-i]; a=(pan+1)*np.pi/4
    b[i:i+len(x),0]+=x*g*np.cos(a)*1.414; b[i:i+len(x),1]+=x*g*np.sin(a)*1.414
def filt(x,kind,f,o=2): return sosfilt(butter(o,f,kind,fs=R,output='sos'),x)
smooth=lambda x,ms:fftconvolve(x,(w:=np.hanning(int(R*ms/1000)|1))/w.sum(),mode='same')
# a reed: every overtone is weighed by where it falls, so the voice stays the same when the note moves
def voice(f,amp,bright,vowel=1.0):
    ph=2*np.pi*np.cumsum(f)/R; out=np.zeros(len(f))
    for n in range(1,19):
        fn=f*n
        w=(1.0*np.exp(-((fn-420)/330)**2)+1.05*np.exp(-((fn-1020*vowel)/400)**2)+.42*np.exp(-((fn-2050)/560)**2)+.15*np.exp(-((fn-3300)/800)**2)+.10*np.exp(-fn/900))
        w=w*(1 if n%2 else .72)*np.clip(bright,0,1.4)**(np.log2(n)*.55)
        out+=w*np.sin(n*ph+n*n*.37)*(fn<9000)
    return out*amp
def duduk(notes,at,vib=1.0):  # notes: (name or None, beats, loudness)
    T=sum(n[1] for n in notes)*BEAT+.6; m=int(T*R); f=np.zeros(m); a=np.zeros(m); v=np.zeros(m); t=0; last=None
    for name,d,l in notes:
        i,j=int(t*R),int((t+d*BEAT)*R); t+=d*BEAT
        if name is None: f[i:j]=last or 220; last=None; continue
        h=hz(name); f[i:j]=h; k=j-i; u=np.arange(k)/R
        if last is None: f[i:j]*=2**(-.75*np.exp(-u/.07)/12)                  # the breath lifts into the note
        elif d>=1: g=int(.085*R); f[i:i+g]=h*2**((1.3 if last<h else -1.2)/12)  # a small turn around the note
        a[i:j]=l*(1-.18*np.exp(-u/.10))*(1+.16*np.sin(np.pi*np.clip(u/(d*BEAT),0,1)))
        v[i:j]=np.clip((u-.45)/.9,0,1)*(d>=1)
        last=h
    f[int(t*R):]=f[int(t*R)-1]; f=2**smooth(np.log2(np.maximum(f,60)),75); a=smooth(a,130)
    n=np.arange(m)/R; drift=smooth(rnd.standard_normal(m),240); drift/=np.abs(drift).max()+1e-9
    f=f*2**((vib*.27*v*np.sin(2*np.pi*(4.7+.25*drift)*n)+.06*drift)/12); a=a*(1+.09*vib*v*np.sin(2*np.pi*4.7*n+.9)+.05*drift)
    x=voice(f,a,.62+.5*a)
    air=filt(filt(rnd.standard_normal(m),'highpass',500),'lowpass',2600)*a*.030
    return x+air
def strings(name,d,l,det=5):
    h=hz(name); m=int((d+1.6)*R); u=np.arange(m)/R; out=np.zeros((m,2))
    for k in range(det*2):
        c=rnd.uniform(-7,7); f=h*2**(c/1200)*(1+.0012*np.sin(2*np.pi*rnd.uniform(4.4,5.6)*u+rnd.uniform(0,6))); ph=2*np.pi*np.cumsum(f)/R+rnd.uniform(0,6)
        x=sum(np.sin(ph*n)/n**1.25*np.exp(-h*n/2100) for n in range(1,min(22,int(7000/h)+1))); out[:,k%2]+=x
    e=np.clip(u/1.3,0,1)**1.4*np.clip((d+1.5-u)/1.5,0,1)**1.3
    return out*e[:,None]*l/det
def kanun(name,l,d=3.2):
    h=hz(name); m=int(d*R); out=np.zeros(m); u=np.arange(m)/R
    for c in(-1.5,1.7):
        f=h*2**(c/1200)
        for n in range(1,16):
            fn=f*n*np.sqrt(1+.00012*n*n)
            if fn>11000: break
            out+=np.sin(2*np.pi*fn*u)*np.abs(np.sin(np.pi*n*.13))/n*np.exp(-u*(1.1+n*.55+h/500))
    return (out*np.clip(u/.0015,0,1)+filt(rnd.standard_normal(m),'highpass',2500)*np.exp(-u/.006)*.12)*l
def drum(l,h=62):
    u=np.arange(int(1.5*R))/R; f=h*(1+.9*np.exp(-u/.03)); return (np.sin(2*np.pi*np.cumsum(f)/R)*np.exp(-u/.38)+filt(rnd.standard_normal(len(u)),'lowpass',420)*np.exp(-u/.05)*.9)*l
bar=lambda b:(b-1)*4*BEAT
dry,wet=bus(),bus()
# the second player holds D all through; a low fifth joins under it
def held(name,l):  # one endless breath: everything in it repeats exactly once per loop
    u=np.arange(N)/R; cyc=lambda k,p=0:np.sin(2*np.pi*(k*u/LEN+p)); f=round(hz(name)*LEN)/LEN
    ph=2*np.pi*f*u+.55*cyc(5)+.4*cyc(11,.3)+.05*cyc(331); a=l*(1+.10*cyc(9,.1)+.07*cyc(14,.6)); out=np.zeros(N)
    for n in range(1,16):
        fn=f*n; out+=(np.exp(-((fn-420)/330)**2)+.30*np.exp(-((fn-1020)/400)**2)+.05*np.exp(-((fn-2050)/560)**2)+.25*np.exp(-fn/900))*(1 if n%2 else .72)*np.sin(n*ph+n*n*.37)
    return out*a
def round_(b,x,pan,g):
    a=(pan+1)*np.pi/4; b[:N,0]+=x*g*np.cos(a)*1.414; b[:N,1]+=x*g*np.sin(a)*1.414
D3=held('D3',.075); grow=.35+.65*np.clip(np.minimum(np.arange(N)/R-8,66-np.arange(N)/R)/10,0,1); A3=held('A3',.032)*grow
for x,p in((D3,-.28),(A3,.3)): round_(dry,x,p,.9); round_(wet,x,p,.8)
A=[('A4',3,.80),('Bb4',.5,.74),('A4',.5,.70), ('G4',1,.74),('F4',1,.68),('E4',2,.62),
   ('F4',1.5,.70),('G4',.5,.72),('A4',1,.80),('G4',.5,.72),('F4',.5,.66), ('F4',.75,.64),('Eb4',.75,.62),('D4',2,.58),(None,.5,0),
   ('D4',.5,.62),('F4',.5,.70),('A4',2,.86),('C5',1,.90), ('Bb4',1,.88),('A4',.5,.78),('G4',.5,.72),('A4',2,.74),
   ('G4',1.5,.72),('A4',.5,.74),('Bb4',1,.80),('G4',1,.72), ('F4',.5,.66),('Eb4',.5,.62),('D4',2.5,.58),(None,.5,0)]
B=[('D5',2.5,1.0),('C5',.5,.92),('Bb4',.5,.88),('A4',.5,.82), ('Bb4',1,.90),('C5',.5,.92),('D5',.5,.96),('A4',2,.84),
   ('D5',1,.98),('Eb5',1.5,1.05),('D5',.5,.96),('C5',.5,.90),('Bb4',.5,.84), ('A4',1,.86),('G4',.5,.78),('Bb4',.5,.82),('A4',2,.78),
   ('F4',1,.72),('G4',.5,.74),('A4',.5,.78),('Bb4',1,.80),('A4',.5,.72),('G4',.5,.68), ('F4',1,.64),('Eb4',1,.60),('D4',5,.56)]
MEL=[(A,bar(3)),(B,bar(11))]
for part,s in MEL:
    x=duduk(part,s); put(dry,x,s,.05,.20); put(wet,x,s,.05,.20)
CH={3:[('D2 A2 D3 F3',4)],4:[('G2 D3 G3 Bb3',2),('A2 E3 A3',2)],5:[('Bb1 F2 D3 F3',4)],6:[('Eb2 Bb2 G3',2),('D2 A2 D3',2)],7:[('D2 A2 F3 A3',4)],8:[('G2 D3 Bb3',2),('D2 A2 F3',2)],
 9:[('G2 D3 G3 Bb3',4)],10:[('Eb2 Bb2 G3',1.5),('D2 A2 F3',2.5)],11:[('Bb1 F2 D3 F3 Bb3',4)],12:[('G1 D3 G3 Bb3',2),('D2 A2 F3 A3',2)],13:[('Eb2 Bb2 G3 Bb3',4)],14:[('D2 A2 D3 F3 A3',4)],15:[('G1 D3 G3 Bb3',4)],16:[('Eb2 Bb2 G3',2),('D2 A2 D3',2)],17:[('D2 A2 D3',4)]}
for b,cs in CH.items():
    t=bar(b); l=.5 if b<7 else .72 if b<11 else 1.0 if b<16 else .6
    for c,d in cs:
        for i,n in enumerate(c.split()):
            x=strings(n,d,l*(.085 if i else .11)); j=int(t*R); dry[j:j+len(x)]+=x*.95; wet[j:j+len(x)]+=x*1.0
        t+=d
ARP={1:'D4 A3 D4 F4 A4 F4 E4 F4',2:'D4 A3 D4 G4 F4 Eb4 D4 A3',18:'D4 A3 D4 F4 D4 A3 D3 A3',7:'D4 A4 F4 A4 D5 A4 F4 A4',8:'G4 Bb4 D5 Bb4 A4 F4 D4 F4',9:'G4 D5 Bb4 D5 G5 D5 Bb4 G4',10:'Eb4 G4 Bb4 F4 D4 A4 F4 D4',11:'D5 F5 Bb4 F5 D5 Bb4 F4 Bb4',12:'G4 Bb4 D5 G5 F5 D5 A4 D5',13:'Eb5 G5 Bb4 G5 Eb5 Bb4 G4 Bb4',14:'D5 F5 A4 F5 D5 A4 F4 A4',15:'G4 Bb4 D5 G5 D5 Bb4 G4 D4',16:'Eb4 G4 Bb4 G4 D4 A4 D5 A4',17:'D5'}
for b,l in ARP.items():
    for i,n in enumerate(l.split()):
        x=kanun(n,.085*(1.2 if i%4==0 else .85)*(.8 if b<11 else 1)*rnd.uniform(.85,1.1)); s=bar(b)+i*.5+rnd.uniform(0,.012); put(dry,x,s,.42,1.0); put(wet,x,s,.42,1.0)
for b in range(7,17):
    for q,l in((0,1),(2.5,.5),(3,.62))if b<11 else((0,1.1),(1.5,.45),(2,.7),(3,.5),(3.5,.6)):
        x=drum(.20*l,62 if q==0 else 78); put(dry,x,bar(b)+q,-.06,.9); put(wet,x,bar(b)+q,-.06,.45)
put(dry,drum(.3,44),bar(3)); put(wet,drum(.3,44),bar(3)); put(dry,drum(.42,42),bar(11)); put(wet,drum(.42,42),bar(11))
# a large stone room
m=int(3.8*R); u=np.arange(m)/R; ir=np.stack([filt(rnd.standard_normal(m),'lowpass',5200)*np.exp(-u/.95)*.6+filt(rnd.standard_normal(m),'lowpass',1700)*np.exp(-u/1.5)*.8 for _ in'lr'],1)*np.clip((u-.018)/.03,0,1)[:,None]; ir/=np.sqrt((ir**2).sum(0))
rev=np.stack([fftconvolve(filt(wet[:,c],'highpass',140),ir[:,c])[:N+TAIL] for c in(0,1)],1)
mix=dry+rev*.62; loop=mix[:N].copy(); loop[:TAIL]+=mix[N:N+TAIL]           # what rings on past the end is heard at the start: no seam
loop=np.stack([filt(np.concatenate([loop[-R:,c],loop[:,c]]),'highpass',32)[R:] for c in(0,1)],1)
loop=np.tanh(loop/np.abs(loop).max()*1.25)*.84
if __name__=='__main__':
    import lameenc; e=lameenc.Encoder(); e.set_bit_rate(112); e.set_in_sample_rate(R); e.set_channels(2); e.set_quality(2)
    # one second of the end goes in front and one of the start behind, so the player can loop inside clean sound
    pad=np.concatenate([loop[-R:],loop,loop[:R]]); pcm=(pad*32767).astype('<i2').tobytes(); d=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','data','theme.mp3'); open(d,'wb').write(e.encode(pcm)+e.flush()); print(os.path.getsize(d))
