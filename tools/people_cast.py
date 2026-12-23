# who lives in the game: shape, skin, clothes and hair of every model (read by people.py)
def kindsof(P,vi,ti,p,J):
    """shirt or trousers, by the piece of cloth: a piece that reaches below the hips is trousers"""
    c=comps(len(P['p']),P['f'])[vi]; hip=J[BONES.index('thighL')][1]; k=np.full(len(vi),float(TOP))
    for i in np.unique(c):
        y=p[c==i][:,1]
        if y.mean()<hip+.4 and y.min()<hip: k[c==i]=PANTS
    return k
KINDS={}
def plain(*boxes):
    """paints out the print on a shirt: the cloth around it is spread over it, with its own weave put back"""
    def f(rgb,nrm=0):
        rgb=rgb.copy(); H,W=rgb.shape[:2]
        for x0,y0,x1,y1 in boxes:
            X0,Y0,X1,Y1=int(x0*W),int(y0*H),int(x1*W),int(y1*H); m=np.zeros((H,W,1),np.float32); m[Y0:Y1,X0:X1]=1; pad=60
            s=(slice(max(0,Y0-pad),Y1+pad),slice(max(0,X0-pad),X1+pad)); q=rgb[s]; k=1-m[s]; med=np.median(q[k[...,0]>0],0)
            if nrm: a=np.maximum(blur(m[s][...,0],5)[...,None],m[s]*.0+blur(m[s][...,0],2)[...,None]); rgb[s]=q*(1-a)+(np.array([128,128,255.]) if nrm==1 else med)*a; continue
            ok=k*(np.abs(q-med).max(-1,keepdims=True)<60)
            lo=q*0; w=k*0
            for r in (12,40,120,300,800):
                b=box(q*ok,(r,r,1)); bw=box(ok,(r,r,1)); t=np.clip(1-w,0,1)*np.clip(bw*4,0,1); lo+=t*b/np.maximum(bw,1e-4); w+=t
            h2=blur(np.random.default_rng(1).normal(0,9,q.shape[:2]),1)[...,None]
            a=np.stack([blur(m[s][...,0],3)],-1); a=np.maximum(a,m[s]); rgb[s]=q*(1-a)+(lo/np.maximum(w,1e-4)+h2)*a
        return rgb
    return f
FIX={'male_casualsuit02':plain((.46,.06,.67,.32)),'male_casualsuit04':plain((.45,.06,.68,.32)),'male_casualsuit06':plain((.2,.08,.32,.2),(.42,.08,.68,.26)),
     'female_casualsuit01':plain((.64,.06,.93,.37)),'female_casualsuit02':plain((.64,.06,.93,.37)),'female_sportsuit01':plain((.64,.06,.93,.37))}
MY,MM,MO,FY,FM,FO=[f'{a}_lightskinned_{g}_diffuse' for g in('male','female') for a in('young','middleage','old')]
def T(**k):
    """nose/hump=1 style names, short: nose_hump -> nose/nose-hump-incr, negative -> decr; pairs (eyes, cheeks, ears) get both sides"""
    out={}
    for n,w in k.items():
        d,r=n.split('_',1); r=r.replace('_','-'); s='incr' if w>0 else 'decr'
        if d in('eyes','cheek','ears'): out[f"{d}/*-{ {'eyes':'eye','cheek':'cheek','ears':'ear'}[d]}-{r}-{s}"]=abs(w)
        else: out[f'{d}/{r if d=="head" and r.startswith("head") else d+"-"+r}-{s}']=abs(w)
    return out
def raw(**k): return {n.replace('__','/').replace('_','-'):w for n,w in k.items()}
MOOD={'mouth/mouth-angles-up':.45,'eyebrows/eyebrows-angle-up':.5}
CAST={
 # the player: strong nose, heavy brows, square jaw, lean and fit
 'm0':dict(g='male',suit='male_casualsuit01',shoes='shoes01',hair=['short02','short04'],skin=MY+'3',brow=1,mus=.35,wt=-.1,h=.12,age=.08,t=T(nose_hump=.55,nose_scale_depth=.35,chin_width=.25,chin_prominent=.35,cheek_bones=.35,eyes_height2=-.15)|MOOD|raw(head__head_rectangular=.35,eyebrows__eyebrows_trans_down=.35)),
 'm1':dict(g='male',suit='male_casualsuit03',shoes='shoes03',hair=['short04'],skin=MY,brow=4,mus=.05,wt=-.3,h=.2,t=T(nose_hump=.8,nose_scale_vert=.35,cheek_volume=-.4,chin_height=.3)|MOOD|raw(head__head_oval=.6)),
 'm2':dict(g='male',suit='male_casualsuit04',shoes='shoes05',hair=['short01'],skin=MY+'2',brow=12,mus=.5,wt=.15,h=-.05,t=T(nose_width2=.5,nose_volume=.3,chin_width=.5,mouth_lowerlip_volume=.3)|MOOD|raw(head__head_square=.6)),
 'm3':dict(g='male',suit='male_casualsuit06',shoes='shoes02',hair=['short02'],skin=MM,brow=9,mus=0,wt=.55,h=0,age=.42,t=T(nose_hump=.5,nose_scale_horiz=.35,head_head_fat=.5,chin_jaw_drop=.4)|MOOD|raw(head__head_round=.5)),
 'm4':dict(g='male',suit='male_elegantsuit01',shoes='shoes03',hair=['short04'],skin=MM+'2',brow=1,mus=.1,wt=.25,h=.1,age=.5,t=T(nose_greek=.6,nose_scale_depth=.4,cheek_bones=.4,forehead_scale_vert=.3)|MOOD|raw(head__head_rectangular=.5)),
 'm5':dict(g='male',suit='male_casualsuit05',shoes='shoes04',hair=['short02'],skin=MO,brow=9,mus=-.3,wt=.3,h=-.3,age=.9,t=T(nose_hump=.9,nose_scale_vert=.5,ears_scale=.5)|MOOD|raw(head__head_oval=.4)),
 'm6':dict(g='male',suit='male_worksuit01',shoes='shoes02',hair=['short01'],skin=MM,brow=12,mus=.45,wt=.4,h=-.1,age=.3,t=T(nose_scale_horiz=.6,nose_hump=.4,chin_width=.6)|MOOD|raw(head__head_square=.5)),
 'm7':dict(g='male',suit='male_casualsuit02',shoes='shoes05',hair=['short02'],skin=MY+'3',brow=8,mus=-.1,wt=-.35,h=.1,t=T(nose_scale_depth=.5,nose_point_width=-.4,mouth_scale_horiz=.4)|MOOD|raw(head__head_triangular=.4)),
 'cop':dict(g='male',suit='male_casualsuit01',shoes='shoes04',hair=['short04'],skin=MY,brow=4,mus=.4,wt=.15,h=.2,age=.2,vest=1,t=T(nose_greek=.5,chin_width=.4,chin_prominent=.4,nose_scale_depth=.3)|MOOD|raw(head__head_square=.45)),
 'f0':dict(g='female',suit='female_casualsuit01',shoes='shoes05',hair=['long01'],skin=FY,brow=10,mus=0,wt=-.25,h=.05,t=T(nose_hump=.35,nose_scale_depth=.25,cheek_bones=.5,mouth_lowerlip_volume=.5,mouth_upperlip_volume=.4,eyes_scale=.3)|MOOD|raw(head__head_oval=.6)),
 'f1':dict(legs=1,g='female',suit='female_casualsuit02',shoes='shoes05',hair=['bob01'],skin=FY+'2',brow=10,mus=.1,wt=-.1,h=-.1,t=T(nose_scale_vert=.3,nose_width3=.3,mouth_scale_horiz=.4,eyes_scale=.4)|MOOD|raw(head__head_round=.4)),
 'f2':dict(legs=1,g='female',suit='female_elegantsuit01',shoes='shoes03',hair=['bob02'],skin=FM,brow=1,mus=0,wt=.1,h=.15,age=.35,t=T(nose_greek=.5,cheek_bones=.6,chin_prominent=.2)|MOOD|raw(head__head_rectangular=.3)),
 'f3':dict(g='female',suit='female_sportsuit01',shoes='shoes05',hair=['ponytail01'],skin=FY+'3',brow=11,mus=.35,wt=-.2,h=0,t=T(nose_hump=.5,mouth_lowerlip_volume=.4,cheek_volume=.2,eyes_scale=.2)|MOOD|raw(head__head_diamond=.4)),
 'f4':dict(legs=1,g='female',suit='female_elegantsuit01',shoes='shoes03',hair=['braid01'],skin=FO,brow=10,mus=-.3,wt=.6,h=-.35,age=.9,t=T(nose_hump=.6,nose_scale_horiz=.3,chin_jaw_drop=.4)|MOOD|raw(head__head_round=.5)),
}
