"""Assemble les cartes (calculées et rendues par Blender) en WebP pour le jeu."""
import numpy as np, os, shutil
from PIL import Image
import cv2
U='/mnt/user-data/uploads/Chatellenie/'; O='/home/claude/chatiau/assets/'; os.makedirs(O,exist_ok=True)
rd=lambda f:cv2.imread(f,-1).astype(np.float32)/65535
dec=lambda v:np.where(v<=.04045,v/12.92,((v+.055)/1.055)**2.4)
for n,ro in(('chaume',.93),('herbe',.88)):
    q={k:dec(rd(U+f'{n}_{k}.png')[...,2::-1]) for k in('alb','nor','ao','hgt')}; ao=q['ao'][...,0]; a=q['alb']*(.55+.45*ao)[...,None]
    if n=='chaume': a=a*np.array([.92,.90,.86])
    A=np.dstack([a,np.full(ao.shape,ro)]);N=np.dstack([q['nor'][...,0],q['nor'][...,1],ao,q['hgt'][...,0]])
    for im,k in((A,'a'),(N,'n')): Image.fromarray((np.clip(im,0,1)*255+.5).astype('u1'),'RGBA').save(f'out/{n}_{k}.png')
SAT={'slate':(.55,.95),'tile':(.78,.92),'rubble':(.85,1.0),'ashlar':(.95,1.04)}
tot=0
for n in 'ashlar rubble wood beam chaume slate tile herbe dirt rock plaster flag gravel bark'.split():
    for k,qq in(('a',62),('n',68)):
        im=Image.open(f'out/{n}_{k}.png')
        if k=='a' and n in SAT:
            v=np.asarray(im).astype(float);g=v[...,:3].mean(-1,keepdims=True);v[...,:3]=np.clip((g+(v[...,:3]-g)*SAT[n][0])*SAT[n][1],0,255);im=Image.fromarray(v.astype('u1'),'RGBA')
        im.save(O+f'{n}_{k}.webp',quality=qq,method=6,exact=True,alpha_quality=40);tot+=os.path.getsize(O+f'{n}_{k}.webp')
f=rd(U+'feuilles.png')[...,[2,1,0,3]];f[...,:3]=dec(f[...,:3]);al=f[...,3];rgb=f[...,:3].copy()
rgb[1024:,1024:]=np.clip(rgb[1024:,1024:]**.62*np.array([1.0,.93,.80]),0,1)
# étend la couleur sous les bords transparents pour éviter les liserés
b=(rgb*al[...,None]);w=al.copy()
for s in(3,9,27,81):
    bb=cv2.GaussianBlur(b,(0,0),s);ww=cv2.GaussianBlur(w,(0,0),s);m=(w<.02)[...,None];b=np.where(m,bb/np.maximum(ww,1e-5)[...,None]*.02,b);w=np.where(m[...,0],np.where(ww>1e-4,.02,w),w)
rgb=b/np.maximum(w,1e-5)[...,None]
Image.fromarray((np.clip(np.dstack([rgb,al]),0,1)*255+.5).astype('u1'),'RGBA').save(O+'feuilles.webp',quality=84,method=6,exact=True,alpha_quality=90)
import json,base64
json.dump({'index':json.load(open(U+'kit.json')),'data':base64.b64encode(open(U+'kit.bin','rb').read()).decode()},open(O+'modeles.json','w'))
print(tot/1e6,{x:os.path.getsize(O+x)//1000 for x in os.listdir(O) if 'mod' in x or 'feu' in x})
