"""Textures PBR répétables : relief calculé, puis albédo, normales, rugosité, occlusion."""
import numpy as np, sys, os
from scipy.ndimage import gaussian_filter, map_coordinates
from scipy.spatial import cKDTree
from PIL import Image
S=1024; OUT='/home/claude/atelier/out'; os.makedirs(OUT,exist_ok=True)
Y,X=np.mgrid[0:S,0:S]/S
def g(a,s): return gaussian_filter(a,s,mode='wrap')
def fbm(seed,beta=1.6,lo=1,hi=512,ax=1,ay=1):
    r=np.random.default_rng(seed); f=np.fft.fft2(r.standard_normal((S,S)))
    kx=np.fft.fftfreq(S)*S*ax; ky=np.fft.fftfreq(S)*S*ay; k=np.hypot(*np.meshgrid(kx,ky)); k[0,0]=1
    a=k**-beta*(k>=lo)*(k<=hi); a[0,0]=0; n=np.real(np.fft.ifft2(f*a)); return (n-n.mean())/n.std()
def sst(a,b,v): v=np.clip((v-a)/(b-a),0,1); return v*v*(3-2*v)
def warp(im,dx,dy): return map_coordinates(im,[(Y*S+dy)%S,(X*S+dx)%S],order=1,mode='wrap')
def mix(a,b,t): t=t[...,None] if t.ndim==2 else t; return np.asarray(a)*(1-t)+np.asarray(b)*t
def cells(n,seed,jit=.85,sx=1,sy=1):
    r=np.random.default_rng(seed); nx,ny=int(n*sx),int(n*sy); p=[]
    for j in range(ny):
        for i in range(nx): p.append(((i+.5*(j%2)+.5+(r.random()-.5)*jit)/nx%1,(j+.5+(r.random()-.5)*jit)/ny%1))
    return np.array(p)
def voro(pts,wx=None,wy=None,asp=1.0):
    q=np.stack([(X+(0 if wx is None else wx))%1,(Y+(0 if wy is None else wy))%1*asp],-1).reshape(-1,2); q=np.minimum(q,[.999999,asp*.999999])
    t=cKDTree(pts*[1,asp],boxsize=[1,asp]); d,i=t.query(q,k=2);
    a,b=pts[i[:,0]]*[1,asp],pts[i[:,1]]*[1,asp]
    dl=b-a; dl-=np.round(dl/[1,asp])*[1,asp]; da=q-a; da-=np.round(da/[1,asp])*[1,asp]
    e=np.linalg.norm(dl,axis=1)/2-(da*dl).sum(1)/np.linalg.norm(dl,axis=1)   # distance au bord exact
    return e.reshape(S,S),i[:,0].reshape(S,S)
def save(name,h,alb,rough,size,nstr=1.0,ao_s=1.0,cav=.35):
    px=size/S; gx=(np.roll(h,-1,1)-np.roll(h,1,1))/(2*px)*nstr; gy=(np.roll(h,-1,0)-np.roll(h,1,0))/(2*px)*nstr
    n=np.stack([-gx,gy,np.ones_like(h)],-1); n/=np.linalg.norm(n,axis=-1,keepdims=True)
    ao=np.ones_like(h)
    for s in (2,5,12,28): ao-=ao_s*np.clip((g(h,s)-h)/(s*px),0,1.2)*.42
    ao=np.clip(ao,.12,1); alb=np.clip(alb,0,1)*(1-cav+cav*ao)[...,None]
    hn=(h-h.min())/(np.ptp(h)+1e-9)
    a=np.dstack([alb,np.broadcast_to(np.clip(rough,.05,1),h.shape)]); b=np.dstack([n[...,0]*.5+.5,n[...,1]*.5+.5,ao,hn])
    for im,k in((a,'a'),(b,'n')): Image.fromarray((im*255+.5).astype('u1'),'RGBA').save(f'{OUT}/{name}_{k}.png')
C=lambda h:np.array([int(h[i:i+2],16)/255 for i in(0,2,4)])

def ashlar():   # moyen appareil calcaire, assises réglées
    T=3.2; h=np.zeros((S,S)); idm=np.zeros((S,S)); e=np.zeros((S,S)); r=np.random.default_rng(3); rows=10; k=0
    wx=fbm(1,1.8,2,40)*.0016; wy=fbm(2,1.8,2,40)*.0014; x=(X+wx)%1; y=(Y+wy)%1
    hs=r.uniform(.85,1.15,rows); hs/=hs.sum(); y0=0
    for j in range(rows):
        n=r.integers(5,8); w=r.uniform(.7,1.3,n); w/=w.sum(); xs=r.random();
        for i in range(n):
            u=(x-xs)%1; m=(u<w[i])&(y>=y0)&(y<y0+hs[j]); d=np.minimum(np.minimum(u,w[i]-u),np.minimum(y-y0,y0+hs[j]-y))*T
            e[m]=d[m]; idm[m]=k; k+=1; xs=(xs+w[i])%1
        y0+=hs[j]
    rd=r.random((k,4))[idm.astype(int)]; f1=fbm(4,1.3,4); f2=fbm(5,.9,20); f3=fbm(6,2.0,3,60)
    ed=e+f2*.0022+f3*.002; stone=sst(.008,.024,ed)
    chip=sst(1.5,2.3,f1)*sst(.09,.0,e)
    h=stone*.022*(.75+.5*rd[...,0])+f1*.0016*stone+f2*.0007+f3*.0022*stone-chip*.012; h-=(1-stone)*(-f2*.001)
    h+=((rd[...,1]-.5)*(X*7%1-.5))*.004*stone
    # layage : traces de taille obliques
    lay=np.sin((X*np.where(rd[...,2]>.5,1,-1)*46+Y*64)*2*np.pi+f3*1.5); h+=lay*.0005*stone*(rd[...,3]>.45)
    base=mix(C('b9a98a'),C('a39a86'),rd[...,0]); base=mix(base,C('c9b891'),(rd[...,1]>.72)*.75); base=mix(base,C('8f8776'),(rd[...,2]>.8)*.7)
    base=base*(1+.07*f1+.05*f2*.8)[...,None]*(.92+.16*rd[...,3])[...,None]
    base=mix(base,C('6e6a5c'),sst(.6,2.2,f3)*.4); base=mix(base,C('90825f'),sst(.9,2,fbm(8,1.5,2,30))*.3)
    mort=C('a89c84')*(1+.1*f2)[...,None]; a=mix(mort,base,stone); lich=sst(1.7,2.4,fbm(9,1.1,6,120))*stone; a=mix(a,C('b7b49a'),lich*.55)
    save('ashlar',h,a,.86+.05*f2*.5-.06*stone,T,1.0)
def rubble():   # moellons
    T=2.4; wx=fbm(11,1.7,3,60)*.004; wy=fbm(12,1.7,3,60)*.004; p=cells(8,5,.75,1,1.75); e,i=voro(p,wx,wy,1.0); e=e*T
    # anisotropie : pierres plus larges que hautes grâce à la grille
    r=np.random.default_rng(7).random((len(p),4))[i]; f1=fbm(13,1.4,4); f2=fbm(14,.9,20); st=sst(.012,.04,e+f2*.003)
    h=st*(.03+.03*r[...,0])+np.clip(e,0,.07)*.22*st+f1*.003*st+f2*.0008+((r[...,1]-.5)*(X*9%1)+(r[...,2]-.5)*(Y*9%1))*.006*st
    b=mix(C('9c9079'),C('7f7a6d'),r[...,0]); b=mix(b,C('b39c72'),(r[...,1]>.75)*.8); b=mix(b,C('6a665e'),(r[...,2]>.82)*.8)
    b=b*(1+.09*f1+.05*f2)[...,None]*(.86+.28*r[...,3])[...,None]; m=C('ab9e84')*(1+.09*f2+.04*f1)[...,None]
    save('rubble',h,mix(m,b,st),.9-.05*st+.03*f2,T,.9)
def grain(seed,n,ax): # fil du bois vertical
    a=fbm(seed,1.1,1,400,n,1); b=fbm(seed+1,1.6,1,60,ax,1); return a,b
def wood():
    T=2.0; n=8; j=(X*n).astype(int)%n; u=X*n%1; r=np.random.default_rng(21).random((n,4))[j]
    a=fbm(22,1.0,6,500,1,9); b=fbm(23,1.5,2,60,1,5); yo=np.zeros((S,S))
    ring=np.sin((u*9+b*1.6+r[...,0]*9)*2*np.pi); f=fbm(24,.9,20)
    e=np.minimum(u,1-u)/n*T; pl=sst(.003,.012,e+b*.0012); cut=(Y+r[...,1])%1; ec=np.minimum(cut,1-cut)*T; pl=pl*sst(.002,.006,ec)
    crack=sst(1.55,2.4,fbm(25,1.2,3,300,1,14)); h=pl*(.016+.008*r[...,2])+a*.0011*pl+ring*.0006*pl-crack*.006*pl+(r[...,3]-.5)*(u-.5)*.008*pl
    c=mix(C('6b5138'),C('83684a'),r[...,0]); c=mix(c,C('7b746a'),r[...,2]*.55); c=c*(1+.12*a+.07*ring)[...,None]; c=mix(c,C('2c2119'),crack*.75)
    for ny in(.12,.47,.88):
        nd=np.hypot((np.abs(u-.5)-.32)/n*T,(Y-ny)*T); nail=sst(.011,.007,nd); h+=nail*.004; c=mix(c,C('2a2523'),nail); c=mix(c,C('3c2d22'),sst(.05,.0,nd)*.4*(1-nail))
    save('wood',h,mix(C('1d1510'),c,pl),.82-.08*ring*.3+.05*f,T,1.0)
def beam():
    T=1.5; a=fbm(31,1.0,5,500,1,9); b=fbm(32,1.6,1,40,1,5); ring=np.sin((X*14+b*1.8)*2*np.pi); ck=sst(1.4,2.3,fbm(33,1.2,2,300,1,16)); adz=fbm(34,1.8,3,18,1,.5)
    h=a*.0012+ring*.0007-ck*.009+adz*.0022; c=mix(C('5c452f'),C('775a3d'),np.clip(.5+.25*b,0,1))*(1+.12*a+.08*ring)[...,None]; c=mix(c,C('807868'),np.clip(adz*.12+.12,0,.4)); c=mix(c,C('21180f'),ck*.8)
    save('beam',h,c,.8+.04*a,T,1.0)
def tiles(name,seed,T,rows,cols,cols_c,th,rnd,rough):  # couvertures en écailles : ardoise, tuile plate
    r=np.random.default_rng(seed); H=np.full((S,S),-1.0); I=np.zeros((S,S),int); E=np.zeros((S,S)); w=fbm(seed+1,1.7,3,60)*.0009
    R=r.random((rows,cols,6)); y=(Y+w)%1; x=(X+fbm(seed+2,1.7,3,60)*.0009)%1
    for row in range(rows):
        for dup in(0,-1,1):
            v=(1-y)*rows-row-dup*rows         # 0 = bas de l'écaille, monte vers le faîtage
            off=.5*(row%2)
            c=np.floor(x*cols-off).astype(int)%cols; u=(x*cols-off)%1; q=R[row,c]; lo=-.10*q[...,0]*rnd+(np.abs(u-.5)**3)*.0
            L=2.05; m=(v>lo)&(v<L); gap=np.minimum(u,1-u)/cols*T
            hh=th*(1.05*(L-v)/1.0)+ (q[...,1]-.5)*th*.7+(u-.5)*(q[...,2]-.5)*th*1.2; hh=np.where(gap<.0035+.002*q[...,3],hh-th*1.0,hh)
            hh=np.where(m,hh,-1); up=hh>H; H[up]=hh[up]; I[up]=(row*cols+c)[up]; E[up]=np.minimum(gap,(v-lo)/rows*T)[up]
    q=R.reshape(-1,6)[I]; f=fbm(seed+3,1.2,5); f2=fbm(seed+4,.8,30); h=H+f*th*.10+f2*th*.04
    c=mix(C(cols_c[0]),C(cols_c[1]),q[...,4]); c=mix(c,C(cols_c[2]),(q[...,5]>.78)*.8); c=c*(1+.10*f+.05*f2)[...,None]*(.85+.3*q[...,3])[...,None]
    mo=sst(.9,2.1,fbm(seed+5,1.4,3,90)); c=mix(c,C(cols_c[3]),mo*.5); c=c*(.72+.28*sst(0,.014,E))[...,None]
    save(name,h,c,rough+.06*f2+.12*mo,T,.9,.8)
def rock():
    T=8; f=[fbm(40+i,1.9,1+i,300) for i in range(3)]; st=Y*9+f[0]*.55+X*2; strat=np.abs((st%1)-.5)*2; p=cells(7,9,.95,1,1.6); e,i=voro(p,f[1]*.02,f[2]*.02); r=np.random.default_rng(4).random((len(p),3))[i]
    p2=cells(17,10,.95,1,1.5); e2,i2=voro(p2,f[2]*.012,f[0]*.012); r2=np.random.default_rng(5).random((len(p2),3))[i2]; d=fbm(44,1.25,6)
    h=.28*r[...,0]+.10*r2[...,0]+sst(0,.02,e)*.16+sst(0,.007,e2)*.05+f[0]*.09+d*.016+strat*.05+((r[...,1]-.5)*(X*7)%1)*.1
    h=g(h,.7); c=mix(C('8d8576'),C('6f6a60'),r[...,0]); c=mix(c,C('a69573'),(r2[...,1]>.7)*.55); c=c*(1+.11*d+.06*f[1])[...,None]*(.85+.3*r2[...,2])[...,None]
    c=mix(c,C('4d4b45'),sst(.5,2,f[2])*.45); c=mix(c,C('767b52'),sst(1,2.2,fbm(46,1.5,3,80))*.45); save('rock',h,c,.9+.03*d,T,.8,1.1)
def plaster():
    T=3; a=fbm(50,1.7,2,200); b=fbm(51,1.0,14); tr=fbm(52,1.6,3,90,2.5,1); ck=np.abs(fbm(53,1.8,3,70)); crack=sst(.035,.0,ck)*sst(.2,1.2,fbm(54,2,1,8)); h=a*.0035+b*.0009+tr*.0022-crack*.006
    c=mix(C('cdbb97'),C('b9a37c'),np.clip(.5+.25*a,0,1)); c=c*(1+.035*b+.04*tr)[...,None]; c=mix(c,C('8c7857'),sst(.8,2.2,fbm(55,1.9,1,20))*.5); c=mix(c,C('5d4d38'),crack*.6); save('plaster',h,c,.93+.02*b,T,1)
def flag():
    T=3; wx,wy=fbm(60,1.8,3,40)*.004,fbm(61,1.8,3,40)*.004; p=cells(11,13,.7,1,1.15); e,i=voro(p,wx,wy); e*=T; r=np.random.default_rng(8).random((len(p),4))[i]; a=fbm(62,1.4,4); b=fbm(63,.9,20); st=sst(.012,.045,e+b*.003)
    h=st*(.026+.018*r[...,0])+np.clip(e,0,.09)*.13*st+a*.0025*st+b*.0009*(1.6-st); c=mix(C('958b76'),C('7b766a'),r[...,0]); c=mix(c,C('a5936c'),(r[...,1]>.78)*.7); c=c*(1+.07*a+.05*b)[...,None]*(.85+.3*r[...,2])[...,None]
    d=mix(C('6d5d43'),C('5f6a35'),sst(-.2,1.2,fbm(64,1.6,2,60))); save('flag',h,mix(d*(1+.12*b)[...,None],c,st),.88-.08*st,T,1)
def dirt():
    T=4; a=fbm(70,1.7,1,200); b=fbm(71,1.0,14); p=cells(34,17,1.0); e,i=voro(p); r=np.random.default_rng(9).random((len(p),4))[i]; e*=T; rad=.012+.03*r[...,1]; ctr=(T/34/2-e); pe=sst(rad,rad*.45,ctr+b*.004)*(r[...,0]>.55); rut=fbm(72,2,2,14,1,.6)
    h=a*.012+b*.0025+pe*.016+rut*.006; c=mix(C('87694a'),C('6c543a'),np.clip(.5+.3*a,0,1))*(1+.09*b)[...,None]; c=mix(c,mix(C('a09582'),C('7e776b'),r[...,2]),pe*.9); c=mix(c,C('6d6a3c'),sst(1.0,2.2,fbm(73,1.5,3,70))*.5); save('dirt',h,c,.95-.08*pe,T,1)
def gravel():
    T=4; a=fbm(80,1.6,2,200); b=fbm(81,.9,20); p=cells(40,19,1.0); e,i=voro(p); r=np.random.default_rng(10).random((len(p),4))[i]; e*=T; st=sst(.004,.022,e)*(r[...,3]>.12); h=st*(.012+.022*r[...,0])+np.clip(e,0,.03)*.45*st+a*.005+b*.001
    c=mix(C('a39a86'),C('7d7768'),r[...,1]); c=mix(c,C('b69f74'),(r[...,2]>.7)*.7)*(.82+.34*r[...,0])[...,None]*(1+.06*b)[...,None]; save('gravel',h,mix(C('8a7753')*(1+.1*b)[...,None],c,st),.86,T,1)
def bark():
    T=1.5; f=fbm(90,1.4,3,300,1,3.2); a=fbm(91,1.1,6,400,1,2.0); p=cells(16,21,.95,1,.45); e,i=voro(p,fbm(92,1.7,2,50)*.012,a*.002); h=sst(0,.028,e)*.035+f*.006+a*.003; c=mix(C('3b3027'),C('75675a'),sst(0,.03,e+a*.003))*(1+.13*a)[...,None]; c=mix(c,C('6d7450'),sst(.9,2.2,fbm(93,1.6,2,50))*.5); save('bark',h,c,.93,T,.9)
L=dict(ashlar=ashlar,rubble=rubble,wood=wood,beam=beam,rock=rock,plaster=plaster,flag=flag,dirt=dirt,gravel=gravel,bark=bark,
 slate=lambda:tiles('slate',100,2.4,20,12,['474d58','5a606b','6b665f','6f7452'],.0065,1.0,.62),
 tile=lambda:tiles('tile',120,2.4,18,12,['8a4a30','a35f3d','6b3b2c','7d7552'],.011,.8,.84))
for n in sys.argv[1:] or L: L[n](); print(n)
ims=[Image.open(f'{OUT}/{n}_a.png').convert('RGB').resize((400,400)) for n in L if os.path.exists(f'{OUT}/{n}_a.png')]
o=Image.new('RGB',(1600,1200))
for k,m in enumerate(ims): o.paste(m,(k%4*400,k//4*400))
o.save(f'{OUT}/planche.jpg',quality=88)
