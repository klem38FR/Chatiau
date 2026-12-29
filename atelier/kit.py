# Atelier Blender de Châtellenie : modélise le kit du jeu, calcule l'occlusion par sommet et l'exporte.
# Repère de travail : x à droite, y en haut, z vers l'avant (façade). Lancer depuis Blender : exec(open('kit.py').read())
import bpy,bmesh,os,math,json,struct,numpy as np
from mathutils import Vector,Matrix,Euler
from mathutils.bvhtree import BVHTree
from mathutils import noise as mn
D=os.path.join(os.path.expanduser('~'),'Documents','Chatellenie')
M=dict(plain=0,ashlar=1,wood=2,thatch=3,slate=4,leaf=8,win=9,glow=10,plaster=11,legA=12,legB=13,rubble=16,woodH=17,tile=18,rock=19,cloth=20,metal=22,flag=23,bark=24,dirt=25,gold=26,blason=27,beam=28,beamH=29)
N3=(128,128,128); PI=math.pi; S,Cc=math.sin,math.cos
def hx(h):return tuple(int(h[i:i+2],16) for i in(0,2,4))
IRON=hx('4a4c50');DARK=hx('2b2621');LINEN=hx('d8ccb0');RED=hx('8e1f2c');BLUE=hx('2c4470');SKIN=hx('c99a76');OAK=hx('6b4a2e');HAY=hx('c2a35c')
class K:
    def __init__(s,seed=1):s.p=[];s.r=np.random.default_rng(seed)
    def raw(s,V,F,mat,col=N3,smooth=True,ao=None):s.p.append((np.asarray(V,float),[tuple(f) for f in F],M[mat] if isinstance(mat,str) else mat,col,smooth,ao))
    def bm(s,b,mat,col,T,smooth=True,jit=0):
        for v in b.verts:v.co=T@v.co
        if jit:
            for v in b.verts:v.co+=mn.noise_vector(v.co*1.7)*jit
        b.verts.index_update();s.raw([tuple(v.co) for v in b.verts],[[v.index for v in f.verts] for f in b.faces],mat,col,smooth);b.free()
    def box(s,x,y,z,w,h,d,mat,col=N3,bev=.03,rot=(0,0,0),cut=0,jit=0):   # x,z centre, y base
        b=bmesh.new();bmesh.ops.create_cube(b,size=1)
        for v in b.verts:v.co=Vector((v.co.x*w,v.co.y*h,v.co.z*d))
        if bev:bmesh.ops.bevel(b,geom=list(b.edges),offset=min(bev,w*.3,h*.3,d*.3),segments=1,affect='EDGES')
        if cut:
            for _ in range(4):
                e=[q for q in b.edges if q.calc_length()>cut]
                if not e:break
                bmesh.ops.subdivide_edges(b,edges=e,cuts=1,use_grid_fill=True)
        s.bm(b,mat,col,Matrix.Translation((x,y+h/2,z))@Euler(rot).to_matrix().to_4x4(),True,jit)
    def beam(s,p,q,w=.16,d=None,mat='beam',col=N3,bev=.02,roll=0):
        p,q=Vector(p),Vector(q);v=q-p;l=v.length;b=bmesh.new();bmesh.ops.create_cube(b,size=1);d=d or w
        for a in b.verts:a.co=Vector((a.co.x*w,a.co.y*l,a.co.z*d))
        if bev:bmesh.ops.bevel(b,geom=list(b.edges),offset=min(bev,w*.3,d*.3),segments=1,affect='EDGES')
        R=Vector((0,1,0)).rotation_difference(v.normalized()).to_matrix().to_4x4()@Matrix.Rotation(roll,4,'Y')
        if abs(v.normalized().y)<.6 and mat=='beam':mat='beamH'
        s.bm(b,mat,col,Matrix.Translation((p+q)/2)@R)
    def lathe(s,x,y,z,prof,n,mat,col=N3,sq=(1,1),T=None,smooth=True,wob=0):   # prof : [(rayon,hauteur)...] bas vers haut
        V=[];F=[];m=len(prof)
        for r,h in prof:
            for i in range(n):
                a=i/n*2*PI;k=1+wob*S(a*5+h*3);V.append((r*k*Cc(a)*sq[0],h,r*k*S(a)*sq[1]))
        for j in range(m-1):
            for i in range(n):F.append((j*n+i,(j+1)*n+i,(j+1)*n+(i+1)%n,j*n+(i+1)%n))
        for j,rev in((0,1),(m-1,0)):
            if prof[j][0]>.004:
                k=len(V);V+= [V[j*n+i] for i in range(n)];f=list(range(k,k+n));F.append(f if rev else f[::-1])
        T=T or Matrix.Identity(4);V=[tuple(Vector((x,y,z))+(T@Vector(v))) for v in V];s.raw(V,F,mat,col,smooth)
    def tube(s,P,R,n,mat,col=N3):
        V=[];F=[]
        for i,(p,r) in enumerate(zip(P,R)):
            p=Vector(p);d=(Vector(P[min(i+1,len(P)-1)])-Vector(P[max(i-1,0)])).normalized();a=d.orthogonal().normalized() if i==0 else (a-d*a.dot(d)).normalized();c=d.cross(a)
            for k in range(n):t=k/n*2*PI;V.append(tuple(p+(a*Cc(t)+c*S(t))*r))
        for i in range(len(P)-1):
            for k in range(n):F.append((i*n+k,i*n+(k+1)%n,(i+1)*n+(k+1)%n,(i+1)*n+k))
        s.raw(V,F,mat,col)
    def prism(s,poly,z0,z1,mat,col=N3,ax='z'):   # polygone (x,y) extrudé
        n=len(poly);a=sum(poly[i][0]*poly[(i+1)%n][1]-poly[(i+1)%n][0]*poly[i][1] for i in range(n))
        if a<0:poly=poly[::-1]
        f=(lambda p,z:(p[0],p[1],z)) if ax=='z' else (lambda p,z:(z,p[1],-p[0]))
        V=[f(p,z1) for p in poly]+[f(p,z0) for p in poly];F=[list(range(n)),list(range(2*n-1,n-1,-1))]+[(i,i+n,(i+1)%n+n,(i+1)%n) for i in range(n)];s.raw(V,F,mat,col,False)
    # toit à deux pans, faîtage selon x (ax='x') ou z ; épaisseur, léger fléchissement, rives irrégulières
    def roof(s,x0,z0,x1,z1,y,h,ov=.45,th=.12,mat='tile',col=N3,ax='x',sag=.06,ends=None,rough=.0,ridge=True):
        u0,u1,v0,v1=(x0,x1,z0,z1) if ax=='x' else (z0,z1,x0,x1);vm=(v0+v1)/2;hw=(v1-v0)/2;sl=h/hw;nu=max(2,int((u1-u0+2*ov)/.8));nv=5
        P=(lambda u,yy,v:(u,yy,v)) if ax=='x' else (lambda u,yy,v:(v,yy,u))
        for sd in(1,-1):
            V=[];F=[]
            for lay in(0,1):
                for j in range(nv+1):
                    t=j/nv
                    for i in range(nu+1):
                        q=i/nu;u=u0-ov+(u1-u0+2*ov)*q;v=(hw+ov)*(1-t);yy=y+h-v*sl-sag*S(q*PI)*(.4+t)-sag*S(t*PI)*.8
                        n=(mn.noise(Vector((u*1.3,v*1.3,sd*7)))*rough) if rough else 0
                        if j==0 and rough:yy+=n*1.5;v+=n*1.2
                        off=(th if lay==0 else 0);k=math.hypot(1,sl);V.append(P(u,yy+(off+n)/k*1.0*k*.9,vm+sd*(v+(off*sl/k*.6))))
            W=nu+1;Q=W*(nv+1)
            for j in range(nv):
                for i in range(nu):a=j*W+i;f=(a,a+1,a+W+1,a+W);F.append(f);F.append(tuple(q+Q for q in f[::-1]))
            for i in range(nu):F.append((i+1,i,i+Q,i+1+Q))
            for j in range(nv):a=j*W;F.append((a,a+W,a+W+Q,a+Q));a+=nu;F.append((a+W,a,a+Q,a+W+Q))
            if (sd<0)^(ax!='x'):F=[f[::-1] for f in F]
            s.raw(V,[f for f in F],mat,col,'angle')
        if ridge:
            top=y+h+th*.9
            if mat=='thatch':
                pts=[P(u0-ov+(u1-u0+2*ov)*i/8,top-.02-sag*S(i/8*PI)*1.4,vm) for i in range(9)];s.tube(pts,[.2]*9,8,'thatch',(118,112,100))
            else:
                n=int((u1-u0+2*ov)/.42)
                for i in range(n):q=(i+.5)/n;s.box(*P(u0-ov+(u1-u0+2*ov)*q,top-.06-sag*S(q*PI)*1.4,vm),*( (.46,.12,.26) if ax=='x' else (.26,.12,.46)),'plain',hx('7c4632') if mat=='tile' else hx('54585f'),.03)
    def gable(s,x0,z0,x1,z1,y,h,mat,col=N3,ax='x',t=.25):
        if ax=='x':
            for x in(x0,x1-t):s.prism([(-z1,y),(-z0,y),(-(z0+z1)/2,y+h)],x,x+t,mat,col,'x')
        else:
            for z in(z0,z1-t):s.prism([(x0,y),(x1,y),((x0+x1)/2,y+h)],z,z+t,mat,col)
    def walls(s,x0,z0,x1,z1,y0,y1,mat,col=N3):s.box((x0+x1)/2,y0,(z0+z1)/2,x1-x0,y1-y0,z1-z0,mat,col,.04,cut=1.4)
    # face : 'z+','z-','x+','x-' ; f(u,y,o) -> point sur la façade, o vers l'extérieur
    def face(s,side,x0,z0,x1,z1):return{'z+':lambda u,y,o=0:(u,y,z1+o),'z-':lambda u,y,o=0:(-u,y,z0-o),'x+':lambda u,y,o=0:(x1+o,y,-u),'x-':lambda u,y,o=0:(x0-o,y,u)}[side]
    def slab(s,f,u,y,w,h,o0,o1,mat,col=N3,bev=.015):
        a,b=f(u-w/2,y,o0),f(u+w/2,y+h,o1);s.box((a[0]+b[0])/2,min(a[1],b[1]),(a[2]+b[2])/2,abs(a[0]-b[0]),h,abs(a[2]-b[2]),mat,col,bev)
    def door(s,f,u,y,w=1,h=2,stone=False,arch=False):
        if stone:
            for k in(-1,1):s.slab(f,u+k*(w/2+.13),y,.26,h,-.05,.1,'ashlar')
            s.slab(f,u,y+h,w+.7,.3,-.05,.12,'ashlar')
        else:
            for k in(-1,1):s.slab(f,u+k*(w/2+.08),y,.16,h,-.05,.09,'beam')
            s.slab(f,u,y+h,w+.4,.18,-.05,.11,'beamH')
        s.slab(f,u,y,w,h,-.05,.03,'wood');s.slab(f,u,y-.12,w+.3,.14,-.05,.3,'flag')
        for q in(.35,h-.45):s.slab(f,u-.05,y+q,w*.86,.07,.02,.05,'metal',IRON,.005)
        s.slab(f,u+w*.36,y+h*.48,.06,.16,.02,.07,'metal',IRON,.01)
    def window(s,f,u,y,w=.6,h=.8,stone=False,shut=True,cross=True):
        s.slab(f,u,y,w,h,-.02,.012,'win',hx('39434a'),0);fr=('ashlar',N3,.16) if stone else ('beam',N3,.1);m,c,t=fr
        for k in(-1,1):s.slab(f,u+k*(w/2+t/2),y-t,t,h+2*t,-.04,.08,m,c)
        s.slab(f,u,y+h,w+.02,t,-.04,.09,m if stone else 'beamH',c);s.slab(f,u,y-t,w+t*2.6,t,-.04,.14,m if stone else 'beamH',c)
        if cross:s.slab(f,u,y,.05,h,.0,.04,m,c,.005);s.slab(f,u,y+h*.55,w,.05,.0,.04,m,c,.005)
        if shut:
            for k in(-1,1):s.slab(f,u+k*(w*.5+t+w*.27),y-.02,w*.5,h+.04,.02,.06,'wood',(120,118,112),.01)
    # pan de bois : poteaux, sablières, écharpes
    def frame(s,f,L,y0,y1,n,o=.0,w=.17,br=True,skip=()):
        for i in range(n+1):
            u=-L/2+L*i/n+(0 if 0<i<n else(.07 if i==0 else -.07));s.slab(f,u,y0,w*(.9+.25*s.r.random()),y1-y0,o-.05,o+.05,'beam')
        for y in(y0,y1-w,(y0+y1)/2):s.slab(f,0,y,L,w,o-.05,o+.045,'beamH')
        if br:
            for i in range(n):
                if i in skip:continue
                a=-L/2+L*i/n;b=a+L/n;h=y1-y0;k=1 if i%2 else 0
                if i in(0,n-1) or s.r.random()<.5:
                    p,q=((a+.1,y0+h*.03),(b-.1,y0+h*.5)) if k else((b-.1,y0+h*.03),(a+.1,y0+h*.5));s.beam(f(p[0],p[1],o+.0),f(q[0],q[1],o+.0),w*.85,.085)
    def chimney(s,x,y0,z,h,w=.8):
        s.box(x,y0,z,w,h,w,'rubble',N3,.04,cut=1.2);s.box(x,y0+h,z,w+.18,.16,w+.18,'ashlar',N3,.03)
        for k in(-1,1):s.box(x+k*w*.36,y0+h+.16,z,.12,.3,w*.8,'ashlar',(110,108,104),.02)
        s.box(x,y0+h+.46,z,w+.1,.09,w+.1,'flag',N3,.02)
    def barrel(s,x,y,z,r=.36,h=.95):
        s.lathe(x,y,z,[(r*.82,0),(r*.96,h*.25),(r,h*.5),(r*.96,h*.75),(r*.82,h),(r*.78,h),(r*.77,h-.05),(0,h-.05)],12,'wood',(118,112,104))
        for q in(.1,.3,.7,.9):rr=r*(.82+.18*S(q*PI))+.012;s.lathe(x,y+h*q-.025,z,[(rr,0),(rr,.05)],12,'metal',IRON)
    def crate(s,x,y,z,w=.7,h=.6,ry=0):
        s.box(x,y,z,w*.94,h*.96,w*.94,'woodH',N3,.01,(0,ry,0))
        for a in(-1,1):
            for b in(-1,1):v=Matrix.Rotation(ry,3,'Y')@Vector((a*w*.46,0,b*w*.46));s.box(x+v.x,y,z+v.z,.08,h,.08,'beam',N3,.01,(0,ry,0))
    def sack(s,x,y,z,k=1):s.lathe(x,y,z,[(.2*k,0),(.3*k,.12*k),(.31*k,.32*k),(.22*k,.52*k),(.08*k,.6*k),(.12*k,.7*k),(.0,.68*k)],10,'cloth_' if 0 else 'plain',hx('b09c74'),(1,.8),wob=.05)
    def logs(s,x,y,z,n,L=1.6,r=.15,ax='x'):
        k=0;row=n
        while row>0:
            for i in range(row):
                o=(i-(row-1)/2)*r*2.05;yy=y+r+k*r*1.75;rr=r*(.85+.25*s.r.random());p,q=((x-L/2,yy,z+o),(x+L/2,yy,z+o)) if ax=='x' else((x+o,yy,z-L/2),(x+o,yy,z+L/2));s.tube([p,q],[rr,rr*.95],8,'bark')
                for e,d in((p,-1),(q,1)):
                    c=[(e[0],e[1]+rr*.98*Cc(t/8*2*PI),e[2]+rr*.98*S(t/8*2*PI)) if ax=='x' else (e[0]+rr*.98*S(t/8*2*PI),e[1]+rr*.98*Cc(t/8*2*PI),e[2]) for t in range(8)];s.raw(c,[list(range(8)) if (d>0) ^ (ax!='x') else list(range(8))[::-1]],'plain',hx('b08d5e'),False)
            row-=1;k+=1
    def rock(s,x,y,z,r,sq=(1,.7,1),seed=0,sub=3,mat='rock',col=N3,ry=0):
        b=bmesh.new();bmesh.ops.create_icosphere(b,subdivisions=sub,radius=1);R=np.random.default_rng(seed+50);pl=[(Vector(R.normal(size=3)).normalized(),R.uniform(.55,.9)) for _ in range(11)]
        for v in b.verts:
            p=v.co.copy()
            for n,d in pl:
                e=p.dot(n)-d
                if e>0:p-=n*e*.92
            p*=1+.10*mn.noise(v.co*2.1+Vector((seed*3,0,0)))+.05*mn.noise(v.co*5+Vector((seed,4,0)));v.co=Vector((p.x*sq[0],p.y*sq[1],p.z*sq[2]))*r
        s.bm(b,mat,col,Matrix.Translation((x,y,z))@Matrix.Rotation(ry,4,'Y'),'angle')
MODELS={}
def model(f):MODELS[f.__name__]=f;return f

# ------------------------------ Bâtiments du domaine
@model
def chaumiere(k):   # maison paysanne : solin de moellons, pans de bois et torchis, chaume
    a=(-2.55,-2.2,2.55,2.1);k.walls(a[0],a[1],a[2],a[3],-1.5,.55,'rubble');b=(a[0]+.06,a[1]+.06,a[2]-.06,a[3]-.06);k.walls(*b,.5,2.35,'plaster')
    for sd,L,n in(('z+',5,4),('z-',5,4),('x+',4.2,3),('x-',4.2,3)):k.frame(k.face(sd,*b),L,.55,2.35,n,skip=(2,) if sd=='z+' else())
    k.gable(b[0],b[1],b[2],b[3],2.3,2.55,'plaster');
    for x in(b[0]-.02,b[2]+.02):
        for t in(-.9,0,.9):k.beam((x,2.3,t-.05),(x,2.3+2.4*(1-abs(t)/2.1),t-.05),.14)
        k.beam((x,3.2,-1.3),(x,3.2,1.25),.14)
    k.roof(*b,2.3,2.6,.55,.34,'thatch',N3,'x',.1,rough=.16);f=k.face('z+',*b);k.door(f,.55,.02,.95,1.9);k.window(f,-1.25,1.05,.55,.6);k.window(k.face('x+',*b),.2,1.1,.5,.55)
    k.chimney(-1.45,-.5,-.95,5.4,.75);k.barrel(2.15,0,2.5,.3,.8);k.logs(-1.7,0,2.55,4,1.5,.12);k.box(1.6,0,2.5,.75,.42,.3,'woodH',N3,.02)
@model
def ferme(k):   # grange en bois à grand toit et logis attenant
    a=(-4.7,-3.6,1.6,2.4);k.walls(*a,-1.5,.6,'rubble');b=(-4.62,-3.52,1.52,2.32);k.walls(*b,.55,3.1,'wood');k.gable(*b,3.05,3.5,'wood');k.roof(*b,3.05,3.55,.6,.36,'thatch',N3,'x',.14,rough=.18)
    for sd,L in(('z+',6.1),('z-',6.1),('x+',5.8),('x-',5.8)):
        f=k.face(sd,*b);cx=(b[0]+b[2])/2 if sd[0]=='z' else -(b[1]+b[3])/2;cx=-cx if sd in('z-','x-') else cx
        for i in range(5):k.slab(f,cx-L/2+.08+(L-.16)*i/4,.55,.2,2.5,-.03,.07,'beam')
        k.slab(f,cx,.55,L,.2,-.03,.08,'beamH');k.slab(f,cx,2.9,L,.2,-.03,.08,'beamH')
    f=k.face('z+',*b)
    for q in(-1,1):
        k.slab(f,-1.55+q*.78,.0,1.5,2.75,-.02,.11,'wood',(112,106,98));
        for y in(.25,1.3,2.4):k.slab(f,-1.55+q*.78,y,1.4,.14,.1,.15,'beamH')
    c=(1.7,-2.7,4.6,2.2);k.walls(*c,-1.5,2.3,'rubble');k.gable(*c,2.25,1.9,'rubble',ax='z');k.roof(*c,2.25,1.95,.4,.3,'thatch',N3,'z',.07,rough=.14);g=k.face('z+',*c);k.door(g,3.0,.02,.95,1.85);k.window(g,4.05,1.0,.45,.55,shut=False);k.window(k.face('x+',*c),.3,1.0,.55,.6);k.chimney(3.9,-.5,-1.8,5.3,.7)
    for x,z in((-3.7,3.1),(-2.6,3.35)):k.lathe(x,0,z,[(.62,0),(.72,.3),(.62,.8),(.3,1.25),(.0,1.4)],10,'thatch',(150,138,108),wob=.05)
    k.barrel(.6,0,2.9);k.sack(1.25,0,2.85);k.sack(1.0,0,3.3,.9);k.crate(-4.3,0,3.0,.7,.55,.3)
@model
def moulin(k):   # moulin tour en moellons, calotte de bardeaux
    k.lathe(0,-1.5,0,[(2.45,0),(2.38,1.7),(2.05,4.6),(1.82,7.6),(1.78,8.0),(1.9,8.05),(1.9,8.25),(1.8,8.3)],20,'rubble');k.lathe(0,6.75,0,[(2.12,0),(2.14,.12),(1.75,.9),(1.05,1.85),(.35,2.5),(.0,2.7)],14,'slate',(118,108,96))
    f=lambda u,y,o=0:(u,y,2.32+o);k.door(f,0,.05,.95,1.95,True);
    for y,o,a in((3.6,-.23,0),(5.2,-.4,0)):k.window(lambda u,yy,q=0,o=o:(u,yy,2.32+o+q),0,y,.45,.65,True,False)
    k.beam((0,6.9,-1.2),(0,6.9,2.75),.3,mat='beamH');k.beam((-1.7,6.75,0),(1.7,6.75,0),.24)
    for i in range(3):k.lathe(1.7+i*.12,0,1.9-i*.5,[(.45,0),(.45,.16),(.08,.16),(.08,.1)],12,'ashlar')
    k.sack(-1.6,0,2.1);k.sack(-2.0,0,1.75,.9);k.sack(-1.75,.5,1.95,.8)
@model
def ailes(k):
    for i in range(4):
        R=Matrix.Rotation(i*PI/2+.3,4,'Z')
        def q(u,v,z=0):p=R@Vector((v,u,z));return tuple(p)
        k.beam(q(.0,0),q(4.7,0),.13,.13,'beam');
        for u in np.arange(1.0,4.7,.42):k.beam(q(u,-.05,.02),q(u,1.05,.02+.1),.045,.045,'beam',N3,0)
        k.beam(q(1,1.05,.12),q(4.62,1.05,.12),.05,.05,'beam',N3,0);V=[q(1+3.6*a/6,.08+.95*b/2,.07+.08*b/2+.05*S(a/6*PI)) for a in range(7) for b in range(3)];F=[(a*3+b,a*3+b+1,a*3+b+4,a*3+b+3) for a in range(6) for b in range(2)];k.raw(V,F+[f[::-1] for f in F],'plain',hx('d9cdb2'))
    k.lathe(0,-.15,0,[(.22,0),(.26,.15),(.22,.3),(0,.34)],10,'metal',IRON,T=Matrix.Rotation(PI/2,4,'X'))
@model
def bucheron(k):
    a=(-2.6,-2.5,1.2,1.0);k.walls(a[0]+.1,a[1]+.1,a[2]-.1,a[3]-.1,-1.5,2.1,'wood')
    for i in range(8):
        y=.14+i*.26
        for z in(a[1],a[3]):k.tube([(a[0]-.25,y,z),(a[2]+.25,y,z)],[.15,.14],8,'bark',(120,112,104))
        for x in(a[0],a[2]):k.tube([(x,y+.13,a[1]-.25),(x,y+.13,a[3]+.25)],[.15,.14],8,'bark',(120,112,104))
    k.gable(a[0]+.1,a[1],a[2]-.1,a[3],2.2,1.7,'wood');k.roof(*a,2.2,1.75,.5,.12,'woodH',(112,108,104),'x',.06,ridge=False);k.door(lambda u,y,o=0:(u,y,1.14+o),-.7,.02,.95,1.85)
    k.logs(1.9,0,-1.5,5,1.5,.2,'z');k.logs(-1.6,0,2.1,4,2.2,.19);k.lathe(.9,0,2.0,[(.42,0),(.38,.2),(.36,.55),(0,.56)],10,'bark');k.beam((.9,.56,2.0),(1.25,1.25,1.85),.05);k.box(.86,.5,2.02,.08,.26,.2,'metal',IRON,.02,(0,0,-.45))
    for x in(1.7,2.5):k.beam((x-.3,0,1.2),(x+.25,1.0,1.2),.1);k.beam((x+.3,0,1.2),(x-.25,1.0,1.2),.1)
    k.tube([(1.3,.85,1.2),(2.9,.85,1.2)],[.16,.14],8,'bark')
@model
def carriere(k):
    for i,(x,z,r,h) in enumerate([(-3.4,-2.6,1.9,1.25),(-1.2,-3.0,2.1,1.5),(1.3,-2.8,1.8,1.1),(3.6,-2.4,1.5,1.0),(-4.0,-.4,1.3,.9),(3.9,-.6,1.0,.7),(-2.7,1.6,.7,.5)]):k.rock(x,-.3,z,r,(1,h,.85),i,3,ry=i)
    for i in range(9):k.box(-1.6+(i%4)*.95+k.r.random()*.1,.0 if i<8 else .5,1.6+(i//4)*.8,.8,.5,.6,'ashlar',(140,138,134),.04,(0,k.r.uniform(-.12,.12),0))
    for i in range(3):k.box(-1.1+i*.95,.5,1.62,.8,.48,.6,'ashlar',(140,138,134),.04,(0,k.r.uniform(-.1,.1),0))
    # chèvre de levage
    T=(1.4,4.6,-.2);k.beam((.2,0,.7),T,.18);k.beam((2.6,0,.7),T,.18);k.beam((1.4,0,-2.0),T,.15);k.beam((.65,1.7,.45),(2.15,1.7,.45),.12);k.tube([(.55,1.15,.55),(2.25,1.15,.55)],[.14,.14],10,'bark');k.tube([(1.4,4.5,-.1),(1.4,1.9,.0)],[.025,.025],5,'plain',HAY);k.box(1.4,1.4,0,.7,.5,.5,'ashlar',(140,138,134),.04)
    k.box(3.6,0,1.9,1.3,.5,.9,'woodH',N3,.02);k.box(3.6,.5,1.9,1.1,.18,.7,'rock');
    for q in(-1,1):k.lathe(3.6,.35,1.9+q*.55,[(.36,-.04),(.36,.04)],12,'wood',T=Matrix.Rotation(PI/2,4,'X'))
@model
def forge(k):
    a=(-2.6,-2.6,2.4,.3);k.walls(*a,-1.5,2.6,'rubble');k.gable(*a,2.55,2.0,'rubble');k.roof(*a,2.55,2.05,.35,.1,'tile',N3,'x',.05);f=k.face('z+',*a);k.door(f,-1.5,.02,1,1.95,True)
    for x in(-2.45,0,2.35):k.box(x,0,2.45,.24,2.25,.24,'beam',N3,.03);k.beam((x,1.7,2.45),(x+(.5 if x<2 else -.5),2.2,2.45),.12)
    k.beam((-2.7,2.3,2.45),(2.6,2.3,2.45),.2)
    V=[(-2.8,2.95,.2),(2.7,2.95,.2),(2.7,2.35,2.85),(-2.8,2.35,2.85)];k.raw(V+[(x,y-.1,z) for x,y,z in V],[(3,2,1,0),(4,5,6,7),(2,3,7,6),(0,3,7,4)[::1],(1,2,6,5)[::-1]],'tile',N3,False)
    k.box(1.3,0,.95,1.5,.85,1.1,'rubble',N3,.04);k.box(1.3,.85,.95,1.1,.08,.75,'glow',(255,110,30),0);k.box(1.3,.86,.95,1.3,.06,.12,'rock',(60,58,58));k.chimney(1.3,.0,.2,5.2,.95)
    k.lathe(-.2,0,1.6,[(.3,0),(.27,.55),(0,.55)],10,'bark');k.box(-.2,.55,1.6,.26,.16,.22,'metal',IRON,.03);k.box(-.2,.7,1.6,.7,.15,.24,'metal',IRON,.03);k.beam((-.62,.77,1.6),(-.95,.8,1.6),.12,mat='metal',col=IRON);k.barrel(-1.2,0,2.1,.34,.7);k.box(-1.2,.6,2.1,.4,.03,.4,'win',(40,60,70),0)
    for i in range(4):k.beam((2.2,.1,-.2+.9+i*.18),(2.35,1.5,.7+i*.18),.03,mat='metal',col=IRON)
@model
def marche(k):   # halle à piliers de bois et étals
    P=[(x,z) for x in(-3.8,-1.3,1.3,3.8) for z in(-2.9,.1)]
    for x,z in P:
        k.box(x,-1,z,.5,1.35,.5,'ashlar',N3,.05);k.box(x,.35,z,.28,2.65,.28,'beam',N3,.03)
        for q in(-1,1):k.beam((x,2.2,z),(x+q*.7,2.95,z),.13)
        k.beam((x,2.2,z),(x,2.95,z+(.7 if z<0 else -.7)),.13)
    for z in(-2.9,.1):k.beam((-4.3,3.05,z),(4.3,3.05,z),.26)
    for x in(-3.8,-1.3,1.3,3.8):k.beam((x,3.1,-3.0),(x,3.1,.2),.22);k.beam((x,3.1,-1.4),(x,5.4,-1.4),.18);k.beam((x,3.2,-2.9),(x,5.3,-1.45),.14);k.beam((x,3.2,.1),(x,5.3,-1.35),.14)
    k.roof(-4.2,-3.0,4.2,.2,3.1,2.5,.55,.12,'tile',N3,'x',.09);k.box(0,-.6,-1.4,8.6,.66,3.9,'flag',N3,.05)
    for x,z,c in((-3,-1.6,RED),(0,-1.6,HAY),(3,-1.6,BLUE)):
        k.box(x,.06,z,1.9,.8,.9,'woodH');k.box(x,.86,z,2.1,.07,1.1,'woodH')
        for i in range(8):
            if c==RED:k.lathe(x-.8+i*.22,.93,z+(i%3-1)*.28,[(.03,0),(.1,.05),(.1,.12),(.0,.17)],7,'plain',hx('9a2f22') if i%2 else hx('8b9438'))
            elif c==HAY:k.lathe(x-.8+i*.22,.93,z+(i%3-1)*.26,[(.08,0),(.13,.05),(.06,.13),(0,.14)],7,'plain',hx('a8743c'))
            else:k.box(x-.8+i*.22,.93,z+(i%2-.5)*.4,.2,.14,.34,'plain',(RED,BLUE,HAY,LINEN)[i%4],.04)
    for x,c in((-2.7,RED),(2.6,hx('c9a23f'))):   # étals bâchés
        for a in(-1.05,1.05):
            for b,h in((-.7,2.35),(.75,1.95)):k.beam((x+a,0,2.6+b),(x+a,h,2.6+b),.09)
        n=8
        for i in range(n):
            u0=x-1.15+2.3*i/n;u1=u0+2.3/n;V=[];
            for j in range(5):t=j/4;V+=[(u0,2.4-.45*t-.1*S(t*PI),1.75+1.75*t),(u1,2.4-.45*t-.1*S(t*PI),1.75+1.75*t)]
            F=[(j*2,j*2+2,j*2+3,j*2+1) for j in range(4)];k.raw(V,F+[f[::-1] for f in F],'plain',c if i%2 else LINEN)
        k.box(x,0,2.6,2,.8,1,'woodH')
        for i in range(6):k.lathe(x-.75+i*.3,.8,2.6+(i%2-.5)*.4,[(.12,0),(.15,.15),(.13,.17),(.0,.16)],8,'plain',(hx('9a2f22'),hx('6f7f36'),hx('c08a3a'))[i%3])
    k.barrel(-4.4,0,1.6);k.crate(4.5,0,1.5,.7,.6,.4);k.sack(.2,0,1.6);k.sack(.6,0,1.9,.9);k.crate(.0,0,2.6,.8,.7,.2)
@model
def taverne(k):   # rez en pierre, étage en encorbellement à pans de bois
    a=(-3.5,-2.5,3.5,2.0);k.walls(*a,-1.5,2.75,'rubble');b=(-3.75,-2.6,3.75,2.35);k.walls(*b,2.8,5.0,'plaster')
    for i in range(12):x=-3.6+i*.655;k.box(x,2.62,-.12,.17,.2,5.1,'beamH' if 0 else 'beam',N3,.02)
    for sd,L,n in(('z+',7.4,6),('z-',7.4,6),('x+',4.9,4),('x-',4.9,4)):
        f=k.face(sd,*b);o=0 if sd[0]=='z' else(.125 if sd=='x+' else -.125);k.frame(lambda u,y,q=0,f=f,o=o:f(u+o,y,q),L,2.8,5.0,n,skip=(1,2,3,4) if sd[0]=='z' else())
    k.gable(*b,4.95,3.0,'plaster');k.roof(*b,4.95,3.05,.5,.12,'tile',N3,'x',.1);f=k.face('z+',*a);k.door(f,0,.02,1.15,2.05,True);k.window(f,-2.1,.95,.8,.9,True,False);k.window(f,2.1,.95,.8,.9,True,False);g=k.face('z+',*b)
    for u in(-2.45,-.0,2.45):k.window(g,u,3.45,.65,.85)
    k.window(k.face('x+',*b),0,3.5,.6,.8);k.chimney(2.7,-.5,-1.7,8.9,.85)
    k.beam((1.1,3.0,2.35),(1.1,3.0,3.4),.07,mat='metal',col=IRON);k.box(1.1,2.1,3.0,.05,.75,.7,'woodH',N3,.02);k.lathe(1.14,2.25,3.0,[(.14,0),(.17,.4),(0,.4)],8,'gold',hx('d8a83c'));k.barrel(-3.1,0,2.4);k.barrel(-2.5,0,2.55,.3,.8);k.box(2.6,.35,2.55,1.5,.07,.35,'woodH');k.box(2.1,0,2.55,.08,.36,.3,'beam');k.box(3.1,0,2.55,.08,.36,.3,'beam')
@model
def eglise(k):   # église romane de village : nef, abside, clocher-porche à flèche d'ardoise
    a=(-3.1,-4.6,3.1,3.7);k.walls(*a,-1.5,5.0,'ashlar');k.gable(*a,4.95,3.6,'ashlar',ax='z',t=.35);k.roof(*a,4.95,3.65,.35,.1,'tile',N3,'z',.05)
    k.lathe(0,-1.5,-4.6,[(2.45,0),(2.45,5.5),(2.6,5.55),(2.6,5.75)],20,'ashlar');k.lathe(0,4.2,-4.6,[(2.85,0),(2.85,.06),(1.4,1.2),(0,2.1)],20,'tile')
    for z in(-3.4,-.9,1.6):
        for x in(-1,1):
            k.box(x*3.25,-1.5,z-1.15,.6,5.0,.6,'ashlar',N3,.04,cut=1.5);k.box(x*3.2,3.5,z-1.15,.5,.5,.58,'ashlar',N3,.12);w=x*3.11
            k.box(w,1.9,z,.05,1.9,.42,'win',hx('3c4a58'),0);k.box(w,1.75,z,.16,.14,.8,'ashlar')
            for q in(-1,1):k.box(w,1.85,z+q*.3,.16,1.8,.18,'ashlar')
            for i in range(5):t=PI*(i+.5)/5;k.box(w,3.63+.3*S(t),z+.3*Cc(t),.16,.2,.19,'ashlar',N3,.02,(-t+PI/2,0,0))
    t=(-1.75,3.2,1.75,6.6);k.walls(*t,-1.5,10.2,'ashlar')
    for y in(4.6,7.4,10.1):k.box(0,y,4.9,3.75,.18,3.65,'ashlar',(122,120,116),.05)
    for sd in('z+','x+','x-','z-'):
        f0=k.face(sd,*t);o={'z+':0,'z-':0,'x+':-4.9,'x-':4.9}[sd];f=lambda u,y,q=0,f0=f0,o=o:f0(u+o,y,q)
        for u in(-.5,.5):
            k.slab(f,u,7.9,.5,1.5,-.3,.01,'plain',(18,16,15),0)
            for i in range(4):k.slab(f,u,8.0+i*.36,.5,.06,-.05,.08,'woodH',(90,88,84),.01)
        for u in(-.85,0,.85):k.slab(f,u,7.75,.2,1.75,-.05,.07,'ashlar')
        k.slab(f,0,9.4,1.95,.22,-.05,.08,'ashlar')
        for cx in(-1.6,1.6):k.slab(f,cx,-1.4,.42,8.6,-.1,.16,'ashlar')
    V=[(-2.05,10.25,2.9),(2.05,10.25,2.9),(2.05,10.25,6.9),(-2.05,10.25,6.9),(0,17.4,4.9)];k.raw(V,[(0,4,1),(1,4,2),(2,4,3),(3,4,0),(0,1,2,3)],'slate',N3,False);k.box(0,17.2,4.9,.07,1.3,.07,'metal',IRON,.0);k.box(0,17.9,4.9,.55,.07,.07,'metal',IRON,.0)
    f=k.face('z+',*t);k.door(f,0,.05,1.35,2.3,True)
    for r,dd in((1.0,.12),(1.28,.22)):
        for i in range(9):q=PI*(i+.5)/9;p=f(r*Cc(q),2.45+r*S(q)*.95,dd-.08);k.box(p[0],p[1]-.11,p[2],.2+.12*r,.24,.24,'ashlar',(134,130,120),.03,(0,0,q-PI/2))
@model
def puits(k):
    k.lathe(0,-.8,0,[(1.05,0),(1.02,1.55),(1.12,1.58),(1.12,1.72),(.78,1.72),(.76,.9),(0,.9)],16,'rubble');k.lathe(0,.35,0,[(.77,0),(0,.01)],16,'win',(30,46,52))
    for x in(-1,1):k.box(x*.95,.0,0,.17,2.5,.17,'beam');k.beam((x*.95,1.9,0),(x*.95,2.45,.5),.09);k.beam((x*.95,1.9,0),(x*.95,2.45,-.5),.09)
    k.tube([(-.95,1.95,0),(1.2,1.95,0)],[.09,.09],8,'bark');k.beam((1.2,1.95,0),(1.2,1.6,0),.05);k.beam((1.2,1.62,0),(1.45,1.62,0),.05);k.tube([(0,1.95,0),(0,1.15,0)],[.02,.02],5,'plain',HAY);k.lathe(0,.85,0,[(.14,0),(.18,.3),(.16,.3),(.13,.05),(0,.05)],10,'wood')
    k.roof(-1.05,-.8,1.05,.8,2.45,.85,.2,.08,'slate',(120,112,100),'x',.02);k.box(0,-.4,0,3.0,.46,3.0,'flag',N3,.06);k.box(1.35,.05,.9,.6,.4,.4,'ashlar')

# ------------------------------ Nature
def card(k,c,u,v,cell,sh,tint,cen):   # carte de feuillage : u,v demi-axes ; normale bombée depuis cen
    c,u,v=Vector(c),Vector(u),Vector(v);P=[c-u-v,c+u-v,c+u+v,c-u+v];m=.012;x0,y0=cell[0]*.5+m,cell[1]*.5+m;w=.5-2*m;UV=[(x0,y0+w),(x0+w,y0+w),(x0+w,y0),(x0,y0)]
    n=[((p-Vector(cen)).normalized()*.85+Vector((0,.35,0))).normalized() for p in P];k.p.append(('card',[tuple(p) for p in P],[tuple(q) for q in n],UV,sh,tint))
def tree_oak(k,H,cr,n,seed,tint=128,lean=0):
    r=np.random.default_rng(seed);top=Vector((lean,H*.5,0));P=[(0,-.6,0),(.03,.3,0),(lean*.3,H*.2,.05),(lean*.7,H*.38,0),tuple(top)];R=[.42,.27,.2,.16,.1];q=H/8;k.tube(P,[a*q for a in R],8,'bark')
    cen=Vector((lean*1.2,H*.63,0));ends=[]
    for i in range(7):
        a=i*2.4+r.random();s=Vector(P[2+(i%3)]);el=r.uniform(.15,.9);e=cen+Vector((Cc(a)*Cc(el)*cr*.72,S(el)*cr*.55-.2*cr,S(a)*Cc(el)*cr*.72));md=(s+e)/2+Vector((0,.3*q,0));k.tube([tuple(s),tuple(md),tuple(e)],[.12*q,.075*q,.025*q],5,'bark');ends.append(e)
    for i in range(n):
        g=PI*(3-5**.5)*i;y=1-(i+.5)/n*1.62;rr=math.sqrt(max(0,1-y*y));rad=cr*r.uniform(.62,1.0)*(1+.22*S(g*2+seed));p=cen+Vector((Cc(g)*rr*rad,y*rad*.80,S(g)*rr*rad));o=(p-cen).normalized();s=cr*r.uniform(.36,.5)
        ax=(o+Vector(r.normal(0,.55,3))).normalized();u=ax.orthogonal().normalized();u=(Matrix.Rotation(r.uniform(0,6.28),3,ax)@u);v=ax.cross(u);d=(p-cen).length/cr;card(k,p,u*s,v*s,(0,0),min(1,.38+.52*d+.16*y),int(tint+r.normal(0,14)),cen-Vector((0,cr*.3,0)))
@model
def chene1(k):tree_oak(k,8.2,2.9,120,3)
@model
def chene2(k):tree_oak(k,9.6,3.3,130,8,120,.5)
@model
def chene3(k):tree_oak(k,6.6,2.2,90,12,140,-.4)
def tree_pine(k,H,br,tiers,seed,tint):
    r=np.random.default_rng(seed);k.tube([(0,-.6,0),(0,.4,0),(.03,H*.5,0),(0,H*.97,0)],[.3,.21,.13,.02],7,'bark')
    for t in range(tiers):
        f=t/(tiers-1);y=H*(.16+.80*f);R=br*(1-f)**.82+.28;n=max(4,int(8-4*f));o=r.random()*6
        for i in range(n):
            a=o+i/n*2*PI+r.normal(0,.12);d=Vector((Cc(a),-.34+.25*f+r.normal(0,.05),S(a))).normalized();L=R*r.uniform(.85,1.12);sd=Vector((-S(a),0,Cc(a)));up=d.cross(sd).normalized();c=Vector((0,y,0))+d*L*.52
            card(k,c,(sd*Cc(.25)+up*S(.25)*(1 if i%2 else -1))*L*.46,d*-L*.54,(1,0),.5+.4*r.random()*(.5+f*.5),int(tint+r.normal(0,12)),(0,y-R*.9,0))
@model
def sapin1(k):tree_pine(k,10.5,2.5,13,2,128)
@model
def sapin2(k):tree_pine(k,8.0,2.1,11,5,120)
@model
def buisson(k):
    r=np.random.default_rng(6)
    for i in range(16):a=i*2.4;p=Vector((Cc(a)*.55*r.random(),.35+.4*r.random(),S(a)*.55*r.random()));u=Vector((Cc(a),0,S(a)));v=Vector((r.normal(0,.3),1,r.normal(0,.3))).normalized();card(k,p,u*.6,v*.55,(0,0),.55+.4*p.y,int(116+r.normal(0,12)),(0,-.3,0))
def tuft(k,n,h,w,cell,tint):
    for i in range(n):a=i*PI/n+.3;card(k,(0,h*.48,0),(Cc(a)*w,0,S(a)*w),(0,h*.5,0),cell,.85,tint,(0,-1.5,0))
@model
def herbe(k):tuft(k,3,.55,.42,(0,1),128)
@model
def ble(k):tuft(k,3,1.05,.42,(1,1),128)
@model
def rocher1(k):k.rock(0,.05,0,1,(1.1,.75,.9),1,3)
@model
def rocher2(k):k.rock(0,.1,0,1,(.9,1.05,.8),4,3)
def cliff(k,seed):
    r=np.random.default_rng(seed)
    for i in range(5):k.rock((i-2)*1.25+r.normal(0,.25),-.4+r.uniform(-.8,1.4),r.normal(0,.45),1.75,(.85,r.uniform(1.4,2.1),.8),seed*10+i,3,ry=r.uniform(-.5,.5))
@model
def falaise1(k):cliff(k,2)
@model
def falaise2(k):cliff(k,5)

# ------------------------------ Mobilier (assises à y=0)
@model
def lit(k):   # lit à courtines
    k.box(0,.22,0,1.7,.24,2.2,'beamH');k.box(0,.42,.02,1.55,.24,2.0,'plain',LINEN,.08);k.box(0,.5,.3,1.62,.22,1.5,'cloth_' if 0 else 'cloth',(150,150,150),.08)
    for x in(-.42,.42):k.box(x,.64,-.78,.62,.17,.4,'plain',LINEN,.07)
    k.box(0,.2,-1.08,1.75,1.3,.1,'woodH')
    for x in(-.85,.85):
        for z in(-1.08,1.08):k.lathe(x,0,z,[(.07,0),(.05,.5),(.065,.9),(.045,1.4),(.05,2.25)],8,'beam')
    k.box(0,2.22,0,1.9,.1,2.35,'beamH');k.box(0,2.05,0,1.86,.2,2.3,'cloth',(140,140,140),.02)
    for x in(-.88,.88):
        for z,s in((-.85,.35),(.9,.22)):k.lathe(x,.05,z,[(.13,0),(.1,1.0),(.14,2.1)],9,'cloth',(140,140,140),(.6,s/.13),wob=.12)
@model
def paillasse(k):k.box(0,.12,0,.85,.14,1.9,'beamH');k.box(0,.24,0,.8,.13,1.8,'plain',hx('b7a47a'),.06);k.box(0,.32,.25,.82,.09,1.2,'plain',hx('5d5a3e'),.04);k.box(0,.34,-.72,.6,.12,.3,'plain',LINEN,.05);[k.box(x,0,z,.09,.3,.09,'beam') for x in(-.38,.38) for z in(-.88,.88)]
@model
def table(k):
    k.box(0,.72,0,2.2,.09,.85,'woodH');k.beam((-.8,.3,0),(.8,.3,0),.09)
    for x in(-.85,.85):k.box(x,0,0,.12,.72,.6,'beam');k.box(x,0,0,.18,.08,.8,'beamH')
    for z in(-.75,.75):k.box(0,.4,z,2.0,.07,.3,'woodH');[k.box(x,0,z,.08,.4,.26,'beam') for x in(-.8,.8)]
    for x,z in((-.7,.2),(.1,-.2),(.7,.2)):k.lathe(x,.81,z,[(.13,0),(.15,.03),(.0,.025)],10,'metal',(150,146,138));k.lathe(x+.24,.81,z,[(.05,0),(.015,.03),(.015,.09),(.055,.14),(.06,.2),(0,.17)],8,'gold',hx('c79a3c'))
    k.lathe(-.25,.81,.05,[(.1,0),(.14,.12),(.07,.24),(.09,.3),(0,.27)],9,'plain',hx('8a5a3a'));k.lathe(.4,.81,.08,[(.12,0),(.15,.06),(.09,.12),(0,.13)],8,'plain',hx('a8743c'))
@model
def trone(k):
    k.box(0,.4,0,.75,.12,.65,'woodH');k.box(0,.5,.02,.6,.09,.52,'cloth',(140,140,140),.04);k.box(0,.3,-.3,.75,1.55,.1,'woodH');k.prism([(-.38,1.85),(.38,1.85),(0,2.3)],-.35,-.25,'woodH')
    for x in(-.36,.36):k.box(x,0,.27,.1,.75,.1,'beam');k.box(x,.72,0,.12,.09,.68,'beamH');k.box(x,0,-.28,.1,.5,.1,'beam');k.lathe(x,1.85,-.3,[(.05,0),(.07,.08),(0,.17)],8,'gold',hx('d8a83c'))
@model
def cheminee(k):   # contre un mur, ouverture vers +z
    for x in(-.85,.85):k.box(x,0,.3,.3,1.35,.7,'ashlar',N3,.04)
    k.box(0,1.3,.35,2.1,.28,.85,'ashlar',(140,136,126),.05);V=[(-1,1.58,.72),(1,1.58,.72),(1,1.58,0),(-1,1.58,0),(-.55,3.25,.35),(.55,3.25,.35),(.55,3.25,0),(-.55,3.25,0)];k.raw(V,[(0,1,5,4),(1,2,6,5),(3,0,4,7),(4,5,6,7)],'ashlar',N3,False);k.box(0,0,.1,1.5,1.35,.12,'rock',(60,56,54),.0);k.box(0,-.02,.45,1.5,.1,.8,'flag')
    k.logs(0,.08,.38,2,.8,.08);k.lathe(0,.18,.4,[(.22,0),(.16,.16),(.05,.36),(0,.46)],7,'glow',(255,130,40),wob=.2);k.tube([(0,1.3,.4),(0,.85,.4)],[.015,.015],4,'metal',IRON);k.lathe(0,.55,.4,[(.1,0),(.2,.08),(.2,.25),(.17,.27),(0,.22)],10,'metal',IRON)
@model
def coffre(k):k.box(0,0,0,1.1,.5,.55,'woodH');k.prism([(-.29,.5),(.29,.5),(.22,.68),(0,.76),(-.22,.68)],-.56,.56,'woodH',N3,'x');[k.box(x,.0,0,.06,.77,.6,'metal',IRON,.01) for x in(-.35,.35)];k.box(0,.42,.3,.14,.16,.04,'gold',hx('c79a3c'))
@model
def tonneau(k):k.barrel(0,0,0,.4,1.02)
@model
def caisse(k):k.crate(0,0,0,.8,.7);k.sack(.1,.7,0,.75)
@model
def ratelier(k):   # lances, épées, écus
    k.box(0,.0,.15,2.2,.1,.4,'beamH');k.box(0,1.25,0,2.2,.1,.12,'beamH');[k.box(x,0,0,.12,1.5,.12,'beam') for x in(-1.05,1.05)]
    for i in range(5):x=-.8+i*.28;k.beam((x,.1,.2),(x,2.2,.02),.035,bev=0);k.lathe(x,2.2,.02,[(.045,0),(.05,.1),(0,.34)],4,'metal',(170,172,176))
    for i in range(2):x=.65+i*.28;k.box(x,.35,.1,.06,.95,.015,'metal',(175,178,182),.004);k.box(x,1.28,.1,.26,.05,.04,'metal',IRON,.01);k.beam((x,1.32,.1),(x,1.5,.1),.035,mat='plain',col=DARK)
@model
def armure(k):
    k.box(0,0,0,.5,.06,.4,'woodH');k.box(0,0,0,.07,1.2,.07,'beam');St=(158,160,166);k.lathe(0,.75,0,[(.2,0),(.17,.12),(.24,.4),(.22,.6),(.08,.68)],12,'metal',St,(1,.7));k.lathe(0,1.46,0,[(.12,0),(.14,.14),(.12,.28),(0,.36)],10,'metal',St,(.9,1.05));k.box(0,1.62,.12,.2,.025,.06,'plain',(10,10,10),0)
    for x in(-1,1):k.lathe(x*.29,1.2,0,[(.1,0),(.12,.08),(0,.2)],9,'metal',St);k.lathe(x*.31,.72,0,[(.05,0),(.065,.25),(.07,.5)],8,'metal',St)
    k.lathe(0,.28,0,[(.27,0),(.2,.48)],12,'plain',hx('6b6c70'),(1,.75),wob=.05)
@model
def autel(k):
    k.box(0,0,0,2.4,.16,1.5,'ashlar');k.box(0,.16,-.15,1.7,.85,.7,'ashlar',(144,140,132));k.box(0,1.0,-.15,1.9,.12,.85,'ashlar',(150,146,138));k.box(0,1.12,-.15,1.0,.015,.88,'plain',LINEN,0);k.box(0,.55,.29,1.0,.58,.012,'plain',LINEN,0)
    k.box(0,1.12,-.35,.06,.8,.05,'gold',hx('d8a83c'));k.box(0,1.62,-.35,.42,.06,.05,'gold',hx('d8a83c'))
    for x in(-.65,.65):k.lathe(x,1.12,-.2,[(.09,0),(.03,.05),(.03,.25),(.06,.28)],8,'gold',hx('d8a83c'));k.lathe(x,1.4,-.2,[(.025,0),(.025,.22)],6,'plain',LINEN);k.lathe(x,1.62,-.2,[(.02,0),(.03,.03),(0,.09)],5,'glow',(255,190,90))
@model
def banc(k):k.box(0,.42,0,2,.07,.35,'woodH');[k.box(x,0,0,.09,.42,.3,'beam') for x in(-.8,.8)];k.box(0,.45,-.2,2,.5,.06,'woodH')
@model
def livres(k):
    k.box(0,0,-.17,1.8,2.3,.05,'wood');[k.box(x,0,0,.07,2.35,.4,'beam') for x in(-.9,.9)];cols=[hx(c) for c in('6e2a26','2f4560','7a5a2c','3f4f34','8a7a58','4a3248')]
    for j in range(5):
        y=.05+j*.5;k.box(0,y,0,1.8,.05,.38,'woodH')
        if j<4:
            u=-.82
            while u<.75:
                w=k.r.uniform(.05,.11);h=k.r.uniform(.28,.4)
                if k.r.random()<.86:k.box(u+w/2,y+.05,.02,w*.94,h,.26,'plain',cols[k.r.integers(6)],.012,(0,0,k.r.normal(0,.03)))
                u+=w
@model
def pupitre(k):k.box(0,0,0,.6,.08,.5,'woodH');k.box(0,0,0,.12,1.0,.12,'beam');k.box(0,1.0,0,.75,.05,.55,'woodH',N3,.01,(.45,0,0));k.box(0,1.06,.0,.55,.06,.38,'plain',LINEN,.01,(.45,0,0))
@model
def grille(k):   # travée de barreaux de cachot, largeur 2 m
    for i in range(12):
        if i in(5,6,7):continue
        k.beam((-.95+i*.173,0,0),(-.95+i*.173,2.7,0),.035,mat='metal',col=IRON,bev=0)
    for y in(.05,1.1,2.1,2.65):k.box(-.5,y,0,1.0,.06,.05,'metal',IRON,0);k.box(.72,y,0,.55,.06,.05,'metal',IRON,0)
    for i in range(5):k.beam((-.06-.03*i,0,.12+i*.13),(-.06-.03*i,2.05,.12+i*.13),.03,mat='metal',col=IRON,bev=0)
@model
def lustre(k):
    k.lathe(0,0,0,[(.5,0),(.52,.05),(.46,.05),(.45,0),(.5,0)],14,'metal',IRON);[k.beam((.48*Cc(a),.03,.48*S(a)),(0,.75,0),.018,mat='metal',col=IRON,bev=0) for a in(0,2.09,4.19)]
    for i in range(6):a=i*PI/3;k.lathe(.48*Cc(a),.05,.48*S(a),[(.03,0),(.03,.14)],6,'plain',LINEN);k.lathe(.48*Cc(a),.19,.48*S(a),[(.018,0),(.03,.03),(0,.1)],5,'glow',(255,180,80))
@model
def torche(k):k.box(0,0,.04,.1,.3,.05,'metal',IRON,.01);k.beam((0,.1,.08),(0,.55,.24),.055);k.lathe(0,.5,.23,[(.06,0),(.09,.06),(.07,.14)],8,'metal',IRON);k.lathe(0,.6,.23,[(.05,0),(.085,.08),(.05,.2),(0,.36)],7,'glow',(255,150,50),wob=.1)
@model
def charrette(k):
    k.box(0,.75,0,1.3,.08,2.2,'wood');[k.box(x,.8,0,.06,.45,2.2,'woodH') for x in(-.64,.64)];k.box(0,.8,-1.08,1.3,.45,.06,'woodH');[k.beam((x,.72,1.0),(x*.8,.55,2.9),.08) for x in(-.5,.5)];k.beam((-.85,.6,-.1),(.85,.6,-.1),.1)
    for x in(-.82,.82):
        R=Matrix.Rotation(PI/2,4,'Z');k.lathe(x,.6,-.1,[(.6,-.04),(.6,.04),(.5,.04),(.5,-.04),(.6,-.04)],16,'beam',T=R);k.lathe(x,.6,-.1,[(.1,-.08),(.1,.08)],8,'beam',T=R);[k.beam((x,.6,-.1),(x,.6+.55*S(a),-.1+.55*Cc(a)),.05,bev=0) for a in np.arange(0,6.2,PI/4)]
    k.lathe(0,.8,-.1,[(.6,0),(.68,.3),(.4,.62),(0,.75)],9,'thatch',(150,138,108),(.9,1.4),wob=.07)
def horse(k,c,cm):
    def p(a):k.tube([q[:3] for q in a],[q[3] for q in a],9,'plain',c)
    p([(0,1.1,-.78,.1),(0,1.12,-.66,.27),(0,1.1,-.3,.31),(0,1.08,.15,.29),(0,1.12,.5,.27),(0,1.18,.68,.12)]);p([(0,1.2,.5,.22),(0,1.5,.78,.16),(0,1.78,.98,.12),(0,1.86,1.05,.09)]);p([(0,1.86,1.0,.1),(0,1.78,1.18,.115),(0,1.62,1.4,.075),(0,1.55,1.5,.05)])
    for x in(-1,1):
        p([(x*.16,1.05,.48,.12),(x*.16,.62,.5,.065),(x*.16,.3,.48,.045),(x*.16,.08,.5,.065),(x*.16,0,.52,.075)]);p([(x*.17,1.1,-.6,.16),(x*.17,.66,-.68,.07),(x*.17,.32,-.76,.045),(x*.17,.08,-.72,.065),(x*.17,0,-.7,.075)]);k.lathe(x*.06,1.9,1.02,[(.03,0),(.03,.06),(0,.14)],5,'plain',c)
    k.tube([(0,1.15,-.86),(0,.95,-1.0),(0,.45,-1.02)],[.05,.08,.02],6,'plain',cm);k.tube([(0,1.95,1.0),(0,1.8,.8),(0,1.5,.58)],[.04,.06,.03],5,'plain',cm)
@model
def cheval(k):horse(k,hx('5d3d28'),hx('1f1712'))

# ------------------------------ Personnages (façade +z ; jambes pivotant à 0,85 m)
def man(k,cloth,tunic='cloth',hose=hx('574a3a'),hood=None):
    for x,m in((-.095,'legA'),(.095,'legB')):k.lathe(x,.06,0,[(.06,0),(.062,.3),(.075,.5),(.095,.82)],8,m,hose);k.lathe(x,.0,.03,[(.07,0),(.075,.05),(.05,.12)],8,m,DARK,(.8,1.5))
    k.lathe(0,.5,0,[(.235,0),(.225,.1),(.19,.38),(.17,.45),(.2,.62),(.225,.84),(.17,.95),(.07,1.0)],14,tunic,cloth,(1,.68),wob=.035);k.lathe(0,.92,0,[(.185,0),(.185,.055)],14,'plain',DARK,(1.02,.72))
    for x in(-1,1):k.tube([(x*.205,1.38,0),(x*.27,1.15,.02),(x*.27,.93,.09),(x*.235,.86,.16)],[.075,.062,.052,.04],7,tunic,cloth);k.lathe(x*.23,.81,.17,[(.0,0),(.042,.03),(.045,.07),(0,.12)],6,'plain',SKIN)
    k.lathe(0,1.48,0,[(.055,0),(.055,.06),(.09,.1),(.107,.18),(.1,.26),(.05,.32),(0,.33)],10,'plain',SKIN,(.88,1.02));k.box(0,1.64,.1,.03,.05,.04,'plain',SKIN,.01)
@model
def serf(k):
    man(k,(160,160,160));k.lathe(0,1.43,-.015,[(.2,0),(.13,.08),(.115,.14)],12,'plain',hx('7a5b3a'),(1,.8),wob=.05);k.lathe(0,1.7,-.01,[(.17,0),(.175,.012),(.11,.03),(.1,.11),(0,.14)],12,'plain',HAY)
@model
def garde(k):
    man(k,(150,150,150),'plain',hx('6d6f74'));St=(165,168,174);k.lathe(0,.48,0,[(.25,0),(.225,.2),(.19,.42),(.205,.6),(.235,.86),(.17,.97)],14,'metal',(95,97,102),(1,.72),wob=.04)
    k.raw([(-.17,.62,.185),(.17,.62,.185),(.2,1.35,.175),(-.2,1.35,.175)],[(0,1,2,3)],'blason',(0,0,0),False)
    k.lathe(0,1.58,0,[(.12,0),(.124,.1),(.1,.2),(.0,.31)],12,'metal',St,(.9,1.02));k.box(0,1.58,.115,.025,.12,.02,'metal',St,.005);k.lathe(0,1.42,0,[(.17,0),(.13,.1),(.112,.17)],12,'metal',(95,97,102),(1,.9))
    k.beam((.33,.0,.2),(.33,2.45,.12),.035,bev=0);k.lathe(.33,2.43,.12,[(.02,0),(.05,.08),(0,.33)],4,'metal',St)
@model
def mouton(k):
    b=bmesh.new();bmesh.ops.create_icosphere(b,subdivisions=3,radius=1)
    for v in b.verts:q=v.co;v.co=Vector((q.x*.3,q.y*.29,q.z*.5))*(1+.07*mn.noise(q*6))
    k.bm(b,'plain',hx('d9cfb8'),Matrix.Translation((0,.62,0)));k.tube([(0,.72,.4),(0,.82,.58),(0,.72,.78),(0,.68,.83)],[.11,.1,.075,.04],8,'plain',hx('4a3f36'))
    for x in(-1,1):k.tube([(x*.06,.88,.56),(x*.17,.83,.55)],[.03,.01],5,'plain',hx('4a3f36'));[k.tube([(x*.15,.45,z),(x*.15,0,z)],[.045,.035],6,'plain',hx('4a3f36')) for z in(-.3,.28)]

# ------------------------------ Calcul des normales, occlusion, export
DIRS=[]
for i in range(40):
    y=1-(i+.5)/40;a=i*2.39996;q=math.sqrt(1-y*y);DIRS.append((q*Cc(a),y,q*S(a)))
NOAO={'ailes','serf','garde','mouton','cheval'}
def bake(name,k):
    solids=[p for p in k.p if p[0] is not None and not(isinstance(p[0],str))];cards=[p for p in k.p if isinstance(p[0],str)]
    VV=[];FF=[];o=0
    for V,F,*_ in solids:VV+=[tuple(v) for v in V];FF+=[tuple(i+o for i in f) for f in F];o+=len(V)
    if name not in('ailes',):VV+=[(-60,0,-60),(60,0,-60),(60,0,60),(-60,0,60)];FF.append((o,o+3,o+2,o+1))
    tr=BVHTree.FromPolygons(VV,FF);out=[]
    def ao(p,n):
        n=Vector(n);t=n.orthogonal().normalized();b=n.cross(t);h=0;w=0;q=Vector(p)+n*.02
        for d in DIRS:
            c=d[1];w+=c;hit=tr.ray_cast(q,t*d[0]+n*d[1]+b*d[2],2.6)
            if hit[0] is not None:h+=c*(1-hit[3]/2.6)**.7
        return max(.12,1-h/w*1.05)
    for V,F,m,col,sm,_ in solids:
        T=[(f[0],f[i],f[i+1]) for f in F for i in range(1,len(f)-1)];T=np.array(T,int)
        if not len(T):continue
        A,B,Cq=V[T[:,0]],V[T[:,1]],V[T[:,2]];fn=np.cross(B-A,Cq-A);l=np.linalg.norm(fn,axis=1);g=l>1e-9;T,fn,l=T[g],fn[g],l[g];un=fn/l[:,None]
        vn=np.zeros_like(V);[np.add.at(vn,T[:,i],fn) for i in range(3)];vn/=np.maximum(np.linalg.norm(vn,axis=1),1e-12)[:,None];cache={}
        for q in range(len(T)):
            for i in range(3):
                v=T[q,i];n=un[q] if (sm is False or (sm=='angle' and np.dot(vn[v],un[q])<.82)) else vn[v];key=(v,round(float(n[0]),1),round(float(n[1]),1),round(float(n[2]),1))
                if key not in cache:cache[key]=1.0 if m in(10,27) else(ao(V[v],n) if name not in NOAO else max(.55,min(1,.6+.4*V[v][1])))
                c=col
                if m==27:u=[(0,1),(1,1),(1,0),(0,0)][v];c=(int(u[0]*255),int(u[1]*255),0)
                out.append((*V[v],*n,cache[key],*c,m))
    for _,P,Nn,UV,sh,tint in cards:
        for i in(0,1,2,0,2,3):out.append((*P[i],*Nn[i],sh,int(UV[i][0]*255+.5),int(UV[i][1]*255+.5),max(0,min(255,tint)),8))
    return out
def export(names=None):
    idx={};blob=bytearray();old=os.path.join(D,'kit.json')
    for n in(names or MODELS):
        k=K(abs(sum(map(ord,n))));MODELS[n](k);o=bake(n,k);a=np.array(o,float);p=np.clip(np.round(a[:,:3]*1000),-32767,32767).astype('<i2');nn=np.clip(np.round(a[:,3:6]*127),-127,127).astype('i1');q=np.clip(np.round(a[:,6]*255),0,255).astype('u1');c=np.clip(a[:,7:11],0,255).astype('u1')
        rec=np.zeros(len(a),dtype=[('p','<i2',3),('n','i1',3),('a','u1'),('c','u1',4)]);rec['p'],rec['n'],rec['a'],rec['c']=p,nn,q,c;idx[n]=[len(blob)//14,len(a)];blob+=rec.tobytes()
        me=bpy.data.meshes.get('kit_'+n)
        if me:bpy.data.meshes.remove(me)
        me=bpy.data.meshes.new('kit_'+n);me.from_pydata([(x,-z,y) for x,y,z in a[:,:3]],[],[(i,i+1,i+2) for i in range(0,len(a),3)]);at=me.attributes.new('Col','FLOAT_COLOR','POINT');sh=a[:,6:7]*a[:,7:10]/255;at.data.foreach_set('color',np.c_[sh**2.2,np.ones(len(a))].astype('f').ravel())
        ob=bpy.data.objects.new('kit_'+n,me);sc=bpy.data.scenes['Atelier'];sc.collection.objects.link(ob)
    open(os.path.join(D,'kit.bin'),'wb').write(blob);json.dump(idx,open(old,'w'));return idx
