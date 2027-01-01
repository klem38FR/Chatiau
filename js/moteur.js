"use strict";
/* Moteur 3D WebGL2 : géométrie, matières PBR, ombres, occlusion ambiante, HDR. Aucune bibliothèque. */
const $=id=>document.getElementById(id),PI=Math.PI,TAU=PI*2,{sin,cos,abs,min,max,floor,ceil,hypot,atan2,sqrt,round}=Math;
const clamp=(v,a,b)=>v<a?a:v>b?b:v,lerp=(a,b,t)=>a+(b-a)*t,smooth=(a,b,v)=>{v=clamp((v-a)/(b-a),0,1);return v*v*(3-2*v)},angd=(a,b)=>atan2(sin(a-b),cos(a-b));
const hash=(x,y)=>{const s=sin(x*127.1+y*311.7)*43758.5453;return s-floor(s)};
const noise=(x,y)=>{const i=floor(x),j=floor(y);let f=x-i,g=y-j;f=f*f*(3-2*f);g=g*g*(3-2*g);return lerp(lerp(hash(i,j),hash(i+1,j),f),lerp(hash(i,j+1),hash(i+1,j+1),f),g)};
const rng=s=>()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
// Matières. Les teintes des matières texturées sont relatives : 128 = neutre
const M={plain:0,ashlar:1,wood:2,thatch:3,slate:4,ground:5,water:6,leaf:8,win:9,glow:10,plaster:11,legA:12,legB:13,flag:15,rubble:16,woodH:17,tile:18,rock:19,cloth:20,round:21,metal:22,paving:23,bark:24,dirt:25,gold:26,blason:27,beam:28,beamH:29,roundR:30,smoke:31,maille:32,toile:33,peau:34,drap:35};
const NT=[128,128,128];
const coarse=matchMedia('(pointer:coarse)').matches;
let Q=2;try{const q=localStorage.getItem('chatellenie-rendu');Q=q===null?(coarse?1:2):clamp(+q,0,2)}catch{Q=coarse?1:2}
const cv=$('gl'),gl=cv.getContext('webgl2',{antialias:false,alpha:false,powerPreference:'high-performance'});
// Carte graphique perdue (pilote réinitialisé, mémoire saturée) : on sauvegarde, on baisse la qualité d'un cran et on recharge
let perdu=false,avantRecharge=null;
const rappel=k=>{try{return sessionStorage.getItem(k)}catch{return null}},retenir=(k,v)=>{try{v===null?sessionStorage.removeItem(k):sessionStorage.setItem(k,v);return true}catch{return false}};
function panne(msg,bouton){let d=$('panne');if(!d){d=document.createElement('div');d.id='panne';d.className='dlg';d.setAttribute('role','alert');d.innerHTML='<div><h2>Affichage interrompu</h2><p></p><div class="acts"><button class="main">Relancer le jeu</button></div></div>';document.body.append(d);d.querySelector('button').onclick=()=>location.reload()}d.querySelector('p').textContent=msg;d.querySelector('.acts').hidden=!bouton}
cv.addEventListener('webglcontextlost',async e=>{e.preventDefault();if(perdu)return;perdu=true;console.error('Contexte WebGL perdu, qualité '+Q);
  panne('La carte graphique a cessé de répondre. Le jeu redémarre'+(Q?' avec une qualité graphique plus légère.':'.'),false);
  const rendu=new Promise(r=>{cv.addEventListener('webglcontextrestored',()=>r(),{once:true});setTimeout(r,5000)});
  try{await Promise.race([avantRecharge?.(),new Promise(r=>setTimeout(r,3000))])}catch{}
  const essais=+rappel('chatellenie-pannes')||0;let ok=retenir('chatellenie-pannes',essais+1);if(Q)try{localStorage.setItem('chatellenie-rendu',Q-1)}catch{ok=false}
  await rendu;if(ok&&essais<3)location.reload();else panne("La carte graphique a cessé de répondre plusieurs fois. Fermez les autres applications 3D, attendez deux minutes, puis relancez le jeu.",true)});
if(!gl){$('tMsg').textContent=rappel('chatellenie-pannes')?"La 3D est momentanément bloquée après un arrêt de la carte graphique. Attendez deux minutes puis rechargez la page, ou fermez et rouvrez l'application.":"Ce navigateur ne propose pas WebGL2, nécessaire à la 3D du jeu. Essayez avec une version récente de Chrome, Edge, Safari ou Firefox.";$('tActs').hidden=true;$('load').hidden=true;throw Error('WebGL2 absent')}
const HDR=!!(gl.getExtension('EXT_color_buffer_float')||gl.getExtension('EXT_color_buffer_half_float')),ANI=gl.getExtension('EXT_texture_filter_anisotropic');

let KIT={},KD=null; // modèles issus de Blender
class Geo{
  constructor(n=4096){this.cap=n;this.n=0;this.buf=new ArrayBuffer(n*20);this.view();this.at(0,0,0,0)}
  view(){this.f=new Float32Array(this.buf);this.i8=new Int8Array(this.buf);this.u8=new Uint8Array(this.buf)}
  at(x,y,z,yaw=0){this.ox=x;this.oy=y;this.oz=z;this.c=cos(yaw);this.s=sin(yaw);return this}
  room(k){while(this.n+k>this.cap){const o=this.u8;this.cap*=2;this.buf=new ArrayBuffer(this.cap*20);this.view();this.u8.set(o)}}
  v(x,y,z,nx,ny,nz,c,m,ao=1){this.room(1);const n=this.n++,k=n*5,b=n*20;this.f[k]=x;this.f[k+1]=y;this.f[k+2]=z;this.i8[b+12]=nx*127;this.i8[b+13]=ny*127;this.i8[b+14]=nz*127;this.u8[b+15]=ao*255;this.u8[b+16]=clamp(c[0],0,255);this.u8[b+17]=clamp(c[1],0,255);this.u8[b+18]=clamp(c[2],0,255);this.u8[b+19]=m}
  // sommet local avec normale locale
  lv(p,n,c,m,ao){const{c:C,s:S}=this;this.v(p[0]*C+p[2]*S+this.ox,p[1]+this.oy,-p[0]*S+p[2]*C+this.oz,n[0]*C+n[2]*S,n[1],-n[0]*S+n[2]*C,c,m,ao)}
  tri(a,b,d,c,m,ao=1,ca,cb,cd){const ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],vx=d[0]-a[0],vy=d[1]-a[1],vz=d[2]-a[2];let x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx;const l=hypot(x,y,z);if(l<1e-9)return;const n=[x/l,y/l,z/l];this.lv(a,n,ca||c,m,ao);this.lv(b,n,cb||c,m,ao);this.lv(d,n,cd||c,m,ao)}
  quad(a,b,d,e,c,m,ao){this.tri(a,b,d,c,m,ao);this.tri(a,d,e,c,m,ao)}
  uv(a,b,d,e,m){const u=[[0,255,0],[255,255,0],[255,0,0],[0,0,0]];this.tri(a,b,d,0,m,1,u[0],u[1],u[2]);this.tri(a,d,e,0,m,1,u[0],u[2],u[3])}
  hex(P,c,m=0,bot=false,ao=1){const[a,b,d,e,A,B,D,E]=P;this.quad(E,D,B,A,c,m,ao);this.quad(e,d,D,E,c,m,ao);this.quad(d,b,B,D,c,m,ao);this.quad(b,a,A,B,c,m,ao);this.quad(a,e,E,A,c,m,ao);if(bot)this.quad(a,b,d,e,c,m,ao*.7)}
  box(x0,y0,z0,x1,y1,z1,c,m=0,bot=false,ao=1){if(x1-x0<1e-3||y1-y0<1e-3||z1-z0<1e-3)return;this.hex([[x0,y0,z0],[x1,y0,z0],[x1,y0,z1],[x0,y0,z1],[x0,y1,z0],[x1,y1,z0],[x1,y1,z1],[x0,y1,z1]],c,m,bot,ao)}
  cb(x,y,z,w,h,d,c,m=0,bot=true){this.box(x-w/2,y,z-d/2,x+w/2,y+h,z+d/2,c,m,bot)}
  // tronçon de mur à sommet incliné : u0..u1, z0..z1, bas b0/b1, haut t0/t1
  ramp(u0,u1,z0,z1,b0,b1,t0,t1,c,m,bot){this.hex([[u0,b0,z0],[u1,b1,z0],[u1,b1,z1],[u0,b0,z1],[u0,t0,z0],[u1,t1,z0],[u1,t1,z1],[u0,t0,z1]],c,m,bot)}
  beam(a,b,w,c=NT,m=M.beam,d=w){const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],l=hypot(dx,dy,dz)||1,h=hypot(dx,dz);if(m===M.beam&&h>abs(dy))m=M.beamH;const r=h>.01?[-dz/h*w/2,0,dx/h*w/2]:[w/2,0,0],q=2/w,u=[(dy*r[2]-dz*r[1])/l*q*d/2,(dz*r[0]-dx*r[2])/l*q*d/2,(dx*r[1]-dy*r[0])/l*q*d/2],p=(o,i,j)=>[o[0]+r[0]*i+u[0]*j,o[1]+r[1]*i+u[1]*j,o[2]+r[2]*i+u[2]*j],k=[[-1,-1],[1,-1],[1,1],[-1,1]];
    for(let i=0;i<4;i++){const A=k[i],B=k[(i+1)%4];this.quad(p(a,...A),p(a,...B),p(b,...B),p(b,...A),c,m)}this.quad(p(a,-1,-1),p(a,-1,1),p(a,1,1),p(a,1,-1),c,m);this.quad(p(b,-1,-1),p(b,1,-1),p(b,1,1),p(b,-1,1),c,m)}
  // Anneau maçonné percé : holes[k] = [[bas,haut],...] par facette. mode : 3 = deux faces, 1 = dehors, 2 = dedans
  ring(x,z,R1,R0,n,y0,y1,holes={},mode=3,mat=M.round,tint=128,Rb=R1){const T=mat===M.round?3.2:2.4,arcs=r=>max(1,round(TAU*r/T))*T/n*100,ao=arcs(R1),ai=arcs(R0),P=(a,r,y)=>[x+cos(a)*r,y,z+sin(a)*r],R=y=>lerp(Rb,R1,clamp((y-y0)/(y1-y0),0,1));
    for(let k=0;k<n;k++){const a=k/n*TAU,b=(k+1)/n*TAU,H=(holes[k]||[]).slice().sort((p,q)=>p[0]-q[0]);let p=y0;const iv=[];for(const h of H){if(h[0]>p)iv.push([p,h[0]]);p=max(p,h[1])}if(p<y1)iv.push([p,y1]);
      const na=[cos(a),0,sin(a)],nb=[cos(b),0,sin(b)],q4=(A,B,D,E,N,C)=>{const o=[A,B,D,A,D,E],nn=[N[0],N[1],N[2],N[0],N[2],N[3]],cc=[C[0],C[1],C[2],C[0],C[2],C[3]];for(let i=0;i<6;i++)this.lv(o[i],nn[i],cc[i],mat,1)},neg=v=>v.map(t=>-t);
      for(const[u,w]of iv){if(mode&1)q4(P(b,R(u),u),P(a,R(u),u),P(a,R(w),w),P(b,R(w),w),[nb,na,na,nb],[[k+1,ao,tint],[k,ao,tint],[k,ao,tint],[k+1,ao,tint]]);
        if(mode&2)q4(P(a,R0,u),P(b,R0,u),P(b,R0,w),P(a,R0,w),[neg(na),neg(nb),neg(nb),neg(na)],[[k,ai,tint],[k+1,ai,tint],[k+1,ai,tint],[k,ai,tint]])}
      const fm=mat===M.round?M.ashlar:M.rubble,ft=[tint,tint,tint];for(const h of H){if(h[0]>y0)this.quad(P(a,R0,h[0]),P(b,R0,h[0]),P(b,R(h[0]),h[0]),P(a,R(h[0]),h[0]),ft,fm);if(h[1]<y1)this.quad(P(a,R(h[1]),h[1]),P(b,R(h[1]),h[1]),P(b,R0,h[1]),P(a,R0,h[1]),ft,fm);
        const same=j=>(holes[(j+n)%n]||[]).some(q=>q[0]<=h[0]&&q[1]>=h[1]);if(!same(k-1))this.quad(P(a,R0,h[0]),P(a,R(h[0]),h[0]),P(a,R(h[1]),h[1]),P(a,R0,h[1]),ft,fm);if(!same(k+1))this.quad(P(b,R(h[0]),h[0]),P(b,R0,h[0]),P(b,R0,h[1]),P(b,R(h[1]),h[1]),ft,fm)}}}
  drum(x,y0,z,r0,r1,y1,n,tint,mat=M.round,cap=false){this.ring(x,z,r1,.1,n,y0,y1,{},1,mat,tint,r0);if(cap)this.disc(x,y1,z,0,r1,n,NT,M.paving)}
  // disque ou couronne, éventuellement jusqu'à un carré de demi-côté sq
  disc(x,y,z,r0,r1,n,c,m,up=true,sq=0){for(let k=0;k<n;k++){const a=k/n*TAU,b=(k+1)/n*TAU,O=t=>{const q=sq?sq/max(abs(cos(t)),abs(sin(t))):r1;return[x+cos(t)*q,y,z+sin(t)*q]},I=t=>[x+cos(t)*r0,y,z+sin(t)*r0];if(up)this.quad(I(b),O(b),O(a),I(a),c,m);else this.quad(I(a),O(a),O(b),I(b),c,m)}}
  cone(x,y0,z,r,y1,n,c,m,under=true){const na=(t)=>{const h=y1-y0,l=hypot(h,r);return[cos(t)*h/l,r/l,sin(t)*h/l]};const rows=5;for(let k=0;k<n;k++)for(let j=0;j<rows;j++){const a=k/n*TAU,b=(k+1)/n*TAU,f=j/rows,g=(j+1)/rows,bell=q=>r*(1-q)*(1+.10*(1-q)*(1-q)),P=(t,q)=>[x+cos(t)*bell(q),y0+(y1-y0)*q,z+sin(t)*bell(q)];const mid=(a+b)/2,N=na(mid);const pts=[P(b,f),P(a,f),P(a,g),P(b,g)];for(const i of[0,1,2,0,2,3])this.lv(pts[i],N,c,m,1)}if(under)this.disc(x,y0,z,0,r*1.09,n,[90,86,80],M.wood,false)}
  // toit à deux pans épais
  gable(x0,z0,x1,z1,y,h,o,c,m,wall,wm,ax,clos=[1,1]){const lx=ax===undefined?(x1-x0>=z1-z0):ax,T=(u,yy,v)=>lx?[u,yy,v]:[v,yy,-u],[u0,u1,v0,v1]=lx?[x0,x1,z0,z1]:[-z1,-z0,x0,x1],vm=(v0+v1)/2,hw=(v1-v0)/2,k=h/hw,th=.14,n=max(1,round((u1-u0)/2.5));
    for(const s of[1,-1]){const E=vm+s*(hw+o),ye=y-k*o;for(let i=0;i<n;i++){const a=lerp(u0-o,u1+o,i/n),b=lerp(u0-o,u1+o,(i+1)/n),sg=t=>-.07*sin(t*PI),ya=sg(i/n),yb=sg((i+1)/n),A=T(a,ye+th,E),B=T(b,ye+th,E),D=T(b,y+h+th+yb,vm),F=T(a,y+h+th+ya,vm),A2=T(a,ye,E),B2=T(b,ye,E),D2=T(b,y+h+yb,vm),F2=T(a,y+h+ya,vm);
        if(s>0){this.quad(A,B,D,F,c,m);this.quad(F2,D2,B2,A2,[104,98,90],M.wood,.6);this.quad(A2,B2,B,A,c,M.beamH)}else{this.quad(B,A,F,D,c,m);this.quad(A2,B2,D2,F2,[104,98,90],M.wood,.6);this.quad(B2,A2,A,B,c,M.beamH)}
        if(!i)s>0?this.quad(F2,A2,A,F,NT,M.beamH):this.quad(A2,F2,F,A,NT,M.beamH);if(i===n-1)s>0?this.quad(B2,D2,D,B,NT,M.beamH):this.quad(D2,B2,B,D,NT,M.beamH)}}
    const rc=m===M.tile?[120,66,46]:[78,82,90],nn=max(3,round((u1-u0+2*o)/.45));for(let i=0;i<nn;i++){const t=(i+.5)/nn,u=lerp(u0-o,u1+o,t),p=T(u,y+h+.08-.07*sin(t*PI),vm),L=(u1-u0+2*o)/nn*.53;this.box(p[0]-(lx?L:.15),p[1],p[2]-(lx?.15:L),p[0]+(lx?L:.15),p[1]+.16,p[2]+(lx?.15:L),rc,0)}
    if(wall)for(const[u,f]of[[u0,0],[u1,1]])if(clos[f]){const a=T(u,y,v0),b=T(u,y,v1),d=T(u,y+h-.05,vm),q=T(u+(f?-.3:.3),y,v0),r=T(u+(f?-.3:.3),y,v1),e=T(u+(f?-.3:.3),y+h-.05,vm);if(f){this.tri(b,a,d,wall,wm);this.tri(q,r,e,wall,wm,.5)}else{this.tri(a,b,d,wall,wm);this.tri(r,q,e,wall,wm,.5)}}}
  // marches en colimaçon : n marches de h0 à h1, départ th, sens dir
  spiral(x,z,R,h0,h1,th,dir,pitch,c=NT,m=M.paving){const n=max(1,round((h1-h0)/.2)),rise=(h1-h0)/n,da=rise/pitch*TAU;for(let k=0;k<n;k++){let a=th+dir*k*da,b=th+dir*(k+1.12)*da;if(b<a)[a,b]=[b,a];const y=h0+(k+1)*rise,P=(t,r,yy)=>[x+cos(t)*r,yy,z+sin(t)*r],r0=.1,yb=y-.24,mm=(a+b)/2;
      for(const[p,q]of[[a,mm],[mm,b]]){this.quad(P(q,r0,y),P(q,R,y),P(p,R,y),P(p,r0,y),c,m);this.quad(P(p,r0,yb),P(p,R,yb),P(q,R,yb),P(q,r0,yb),c,m,.6);this.quad(P(q,R,yb),P(p,R,yb),P(p,R,y),P(q,R,y),c,M.ashlar)}
      this.quad(P(a,R,yb),P(a,r0,yb),P(a,r0,y),P(a,R,y),c,M.ashlar);this.quad(P(b,r0,yb),P(b,R,yb),P(b,R,y),P(b,r0,y),c,M.ashlar)}
    this.ring(x,z,.17,.1,10,h0,h1+1,{},1,M.round);this.disc(x,h1+1,z,0,.17,10,NT,M.paving)}
  // copie d'un modèle Blender ; tint remplace la teinte neutre
  kit(name,x,y,z,yaw=0,sc=1,ao=1){const k=KIT[name];if(!k)return;const{c:C0,s:S0,ox,oy,oz}=this,wx=x*C0+z*S0+ox,wy=y+oy,wz=-x*S0+z*C0+oz,yw=atan2(S0,C0)+yaw,C=cos(yw),S=sin(yw),sx=Array.isArray(sc)?sc:[sc,sc,sc];this.room(k[1]);
    for(let i=k[0],e=k[0]+k[1];i<e;i++){const o=i*14,p=i*7,n=this.n++,f=n*5,b=n*20,X=KD.s[p]*.001*sx[0],Y=KD.s[p+1]*.001*sx[1],Z=KD.s[p+2]*.001*sx[2],nx=KD.b[o+6],nz=KD.b[o+8];this.f[f]=X*C+Z*S+wx;this.f[f+1]=Y+wy;this.f[f+2]=-X*S+Z*C+wz;this.i8[b+12]=nx*C+nz*S;this.i8[b+13]=KD.b[o+7];this.i8[b+14]=-nx*S+nz*C;this.u8[b+15]=KD.u[o+9]*ao;this.u8[b+16]=KD.u[o+10];this.u8[b+17]=KD.u[o+11];this.u8[b+18]=KD.u[o+12];this.u8[b+19]=KD.u[o+13]}}
}
let ARMC=[.55,.12,.17];
const NINST=13; // valeurs par exemplaire dans Mesh.data (voir add)
class Mesh{
  constructor(){this.vao=gl.createVertexArray();this.b=gl.createBuffer();this.n=0;this.ib=null;this.k=0;gl.bindVertexArray(this.vao);gl.bindBuffer(gl.ARRAY_BUFFER,this.b);
    [[0,3,gl.FLOAT,false,0],[1,3,gl.BYTE,true,12],[2,4,gl.UNSIGNED_BYTE,true,16],[6,1,gl.UNSIGNED_BYTE,true,15]].forEach(([l,s,t,n,o])=>{gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,s,t,n,20,o)})}
  set(g){if(this.garde)this.src=g;gl.bindBuffer(gl.ARRAY_BUFFER,this.b);gl.bufferData(gl.ARRAY_BUFFER,new Uint8Array(g.buf,0,g.n*20),gl.STATIC_DRAW);this.n=g.n;return this}
  inst(){this.ib=gl.createBuffer();this.data=[];gl.bindVertexArray(this.vao);gl.bindBuffer(gl.ARRAY_BUFFER,this.ib);[[3,4,0],[4,4,16],[5,1,32],[7,4,36]].forEach(([l,s,o])=>{gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,s,gl.FLOAT,false,52,o);gl.vertexAttribDivisor(l,1)});return this}
  add(x,y,z,yaw,r=1,g=1,b=1,ph=0,sc=1,d0=0,d1=0,d2=0,d3=0){this.data.push(x,y,z,yaw,r,g,b,ph,sc,d0,d1,d2,d3)}
  up(){gl.bindBuffer(gl.ARRAY_BUFFER,this.ib);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(this.data),gl.DYNAMIC_DRAW);this.k=this.data.length/NINST}
  draw(){if(!this.n)return;gl.bindVertexArray(this.vao);if(this.ib){if(this.k)gl.drawArraysInstanced(gl.TRIANGLES,0,this.n,this.k)}else{gl.vertexAttrib4f(3,0,0,0,0);gl.vertexAttrib4f(4,...ARMC,0);gl.vertexAttrib1f(5,1);gl.drawArrays(gl.TRIANGLES,0,this.n)}}
}
/* Villageois (js/gens.js) : m >= 40 porte l'os et la teinte. iD = demi-foulée en mètres, outil et part du geste, seconde étoffe, cheveux.
   Pieds et mains ont une cible ; coudes et genoux s'en déduisent, donc ni pied qui glisse ni main qui lâche le manche. */
const GENSV=`vec3 deb(float c){return pow(vec3(mod(floor(c/65536.),256.),mod(floor(c/256.),256.),mod(c,256.))/255.,vec3(2.2));}
mat2 ro(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
void plie(vec3 a,vec3 b,float l1,float l2,vec3 q,out vec3 e,out vec3 f,out vec3 x){vec3 v=b-a;float d=min(length(v),(l1+l2)*.997);vec3 u=normalize(v);x=normalize(cross(u,q));vec3 w=cross(x,u);float k=(l1*l1-l2*l2+d*d)/(2.*d),h=sqrt(max(l1*l1-k*k,0.));e=a+u*k+w*h;f=a+u*d;}
vec3 membre(vec3 p,inout vec3 n,vec3 a,vec3 b,vec3 x){vec3 y=normalize(a-b),z=cross(x,y);n=x*n.x+y*n.y+z*n.z;return a+x*p.x+y*p.y+z*p.z;}
// cheville : avant, hauteur, bascule du pied
vec3 foule(float w,float A){float u=fract(w/6.28318),q=min(A/.3,1.);if(u<.6){float s=u/.6,h=smoothstep(.58,1.,s);return vec3(A*(1.-2.*s)+.03*h*q,.078+.085*h*q,(.62*h-.26*smoothstep(.16,0.,s))*q);}float v=(u-.6)/.4,s=v*v*(3.-2.*v);return vec3(mix(-A+.03*q,A,s),.078+(.085*(1.-v)+.055*sin(3.14159*v))*q,mix(.62,-.26,smoothstep(0.,.9,v))*q);}
void flechit(inout vec3 p,inout vec3 n,float dr,float hz,float bd,float tw){float k=smoothstep(.94,1.16,p.y);p.xz=ro(-tw*k)*p.xz;n.xz=ro(-tw*k)*n.xz;mat2 r=ro(-bd*k);p.yz=r*(p.yz-vec2(1.,0.))+vec2(1.,0.);n.yz=r*n.yz;p.y-=dr;p.z+=hz;}
vec3 gens(int b,vec3 p,inout vec3 n){float A=iD.x,q=min(A/.3,1.),ac=floor(iD.y+.001),wk=clamp((iD.y-ac)/.98,0.,1.),w=iB.w,g=fract(iC*71.3)*6.283,t=fract(w/6.28318);
float e=smoothstep(0.,.52,t)*(1.-smoothstep(.60,.70,t));bool dur=ac>.5&&ac<3.5;
float sk=uT*.9+g,rp=sin(uT*1.5+g),dr=.040*q-.010*cos(w*2.-.9)*q+wk*mix(.09,.02,e),hz=-wk*mix(.10,.02,e),bd=wk*(ac>2.5?mix(.55,-.04,e):mix(.80,-.02,e))+.05*q+(ac==5.?.13:0.),tw=-.13*cos(w)*q*(dur||ac>4.5?.4:1.)+.03*sin(sk*.37)*(1.-q);
// main droite et manche : f = angle du manche, 0 vers l'avant, pi/2 vers le haut
vec3 O=vec3(-.165,1.235,.27);float f=2.42;O.y-=dr;
if(dur){vec3 B=ac>2.5?mix(vec3(-.03,.90,.33),vec3(-.05,1.33,.30),e):mix(vec3(-.03,.86,.27),vec3(-.05,1.30,.32),e);float fb=ac>2.5?mix(-.52,1.95,e):mix(-.86,1.75,e);O=mix(O,B,wk);f=mix(f,fb,wk);O.y+=.008*sin(w*2.)*q;}
if(ac==4.){O=vec3(-.30,1.14,.20);f=1.57+.10*sin(w)*q;O.z+=.10*sin(w)*q;}
bool tenu=dur||ac==4.;
if(ac<15.5&&b>=13){int o=b-12;if(b==20){if(ac!=3.||wk<.5)return vec3(0.,-9.,0.);return p;}if(o!=int(ac))return vec3(0.,-9.,0.);if(b==17||b==18){if(b==18){p.x+=.004*sin(w);p.y+=.006*cos(w*2.)*q;}flechit(p,n,dr,hz,bd,tw*.5);return p;}}
if(b<=1||b==10){
 if(b==10){float k=smoothstep(1.43,1.53,p.y),hy=(.45*sin(sk*.31)*smoothstep(-.1,.5,sin(sk*.17+g))*(1.-q)*(1.-wk)-tw*.7)*k,hx=(-bd*.45+.05*sin(sk*.43)*(1.-wk)*(1.-q)+.16*wk)*k;p.xz=ro(-hy)*p.xz;n.xz=ro(-hy)*n.xz;mat2 r=ro(-hx);p.yz=r*(p.yz-vec2(1.48,0.))+vec2(1.48,0.);n.yz=r*n.yz;flechit(p,n,dr,hz,bd,tw);return p;}
 if(b==0){float s=smoothstep(1.08,1.28,p.y)*(1.-smoothstep(1.34,1.42,p.y));p.z*=1.+.018*rp*s;flechit(p,n,dr,hz,bd,tw);return p;}}
vec3 L=foule(w,A),D=foule(w+3.14159,A);L.x+=mix(.015,.17,wk)*(1.-q);D.x+=mix(-.02,-.15,wk)*(1.-q);
vec3 hg=vec3(.088,.925-dr,hz+.02*sin(w+1.57)*q),hd=vec3(-.088,.925-dr,hz-.02*sin(w+1.57)*q),cg=vec3(.095+.02*wk,L.y,L.x),cd=vec3(-.095-.02*wk,D.y,D.x),gg,gd,fg,fd,xg,xd;
plie(hg,cg,.43,.425,vec3(.10,0.,1.),gg,fg,xg);plie(hd,cd,.43,.425,vec3(-.10,0.,1.),gd,fd,xd);xg=-xg;xd=-xd;
if(b==1){float y=p.y,zl=y>gg.y?mix(gg.z,hg.z,clamp((y-gg.y)/max(hg.y-gg.y,.01),0.,1.)):mix(fg.z,gg.z,clamp((y-fg.y)/max(gg.y-fg.y,.01),0.,1.)),zr=y>gd.y?mix(gd.z,hd.z,clamp((y-gd.y)/max(hd.y-gd.y,.01),0.,1.)):mix(fd.z,gd.z,clamp((y-fd.y)/max(gd.y-fd.y,.01),0.,1.));
 float s=smoothstep(-.13,.13,p.x),z=mix(zr,zl,s),c=smoothstep(-.10,.10,p.z),lg=smoothstep(.95,.35,y),o=mix(mix(z,min(zl,zr),.75),mix(z,max(zl,zr),.75),c);float dz=mix(hz,o*.95,smoothstep(.99,.80,y));
 p.y-=dr*smoothstep(.02,.8,y);p.z+=dz;p.x*=1.+.06*q*lg;p.x+=.010*sin(w+y*5.)*q*lg;
 if(y>.94){vec3 k=vec3(aP.x,aP.y,aP.z),m=n;flechit(k,m,dr,hz,bd,tw);p=mix(p,k,smoothstep(.94,1.,y));}n=normalize(n+vec3(0.,(c-.5)*.4*abs(zl-zr),0.));return p;}
if(b==2)return membre(p,n,hg,gg,xg);if(b==3)return membre(p,n,gg,fg,xg);if(b==4)return membre(p,n,hd,gd,xd);if(b==5)return membre(p,n,gd,fd,xd);
if(b==11||b==12){bool G=b==11;mat2 r=ro(G?-L.z:-D.z),v=ro(G?-.14:.14);p.xz=v*p.xz;n.xz=v*n.xz;p.yz=r*p.yz;n.yz=r*n.yz;return p+(G?fg:fd);}
// bras
vec3 sg=vec3(.176,1.375,0.),sd=vec3(-.176,1.375,0.),z0=vec3(0);flechit(sg,z0,dr,hz,bd,tw);flechit(sd,z0,dr,hz,bd,tw);
float bl=sin(w+1.57);vec3 u=vec3(0.,sin(f),cos(f)),mg=vec3(.236,.812-dr,.05+hz+.006*rp),md=vec3(-.236,.812-dr,.05+hz-.006*rp);
mg.z-=.25*bl*q-.02*q;md.z+=.25*bl*q+.02*q;mg.y+=.07*q*max(-bl,0.)+.03*q;md.y+=.07*q*max(bl,0.)+.03*q;
if(tenu)md=O;if(dur)mg=mix(mg,O+u*mix(.24,.34,e)+vec3(.02,0.,0.),smoothstep(.15,.85,wk));
if(ac==5.){md=vec3(-.20,1.47,.20);flechit(md,z0,dr,hz,bd,tw);}
if(ac==6.){mg=vec3(.20,1.10,.30);flechit(mg,z0,dr,hz,bd,tw*.5);}
bool G=b==6||b==7;vec3 a=G?sg:sd,c=G?mg:md,el,fi,x;plie(a,c,.285,.315,G?vec3(.22,-.5,-.85):vec3(-.22,-.5,-.85),el,fi,x);
if(b==13||b==14||b==15||b==16){vec3 o=tenu&&wk>.01||ac==4.?O:fi,y=u,z=vec3(0.,-cos(f),sin(f));n=vec3(n.x,0.,0.)+y*n.y+z*n.z;return (length(fi-O)>.02?fi:O)+vec3(p.x,0.,0.)+y*p.y+z*p.z;}
if(b==19){vec3 k=vec3(p.x,-.315-p.z,p.y),m=vec3(n.x,-n.z,n.y);n=m;return membre(k,n,el,fi,x);}
if(b==6||b==8)return membre(p,n,a,el,x);return membre(p,n,el,fi,x);}`;
const VS0=`#version 300 es
precision highp float;layout(location=0)in vec3 aP;layout(location=1)in vec3 aN;layout(location=2)in vec4 aC;layout(location=3)in vec4 iA;layout(location=4)in vec4 iB;layout(location=5)in float iC;layout(location=6)in float aO;layout(location=7)in vec4 iD;
uniform mat4 uVP;uniform float uT;
${GENSV}
vec3 xf(out vec3 n,out int m){m=int(aC.a*255.+.5);vec3 p=aP;n=aN;
if(m>=40){p=gens((m-40)/6,p,n);m=(m-40)%6;m=m==1||m==2?35:m==5?22:34;}
if(m==12||m==13){float a=sin(iB.w)*(m==12?.55:-.55);p.y-=.85;p.yz=mat2(cos(a),sin(a),-sin(a),cos(a))*p.yz;p.y+=.85;}
if(iC<0.){float a=uT*.45+iB.w;mat2 r=mat2(cos(a),sin(a),-sin(a),cos(a));p.xy=r*p.xy;n.xy=r*n.xy;}
if(m==15){float w=sin(p.x*2.6-uT*4.5+iA.x);p.z+=w*.15*p.x;n=normalize(n+vec3(-cos(p.x*2.6-uT*4.5+iA.x)*.35,0,0)*sign(n.z));}
float hy=p.y;p*=abs(iC);float c=cos(iA.w),s=sin(iA.w);p=vec3(p.x*c+p.z*s,p.y,-p.x*s+p.z*c)+iA.xyz;n=vec3(n.x*c+n.z*s,n.y,-n.x*s+n.z*c);
if(m==8){float k=.022*max(hy,0.)*abs(iC);p.x+=(sin(uT*1.1+p.x*.25+p.z*.2)+.4*sin(uT*3.1+p.x*1.7+p.y))*k;p.z+=cos(uT*.9+p.z*.3)*k*.6;}
return p;}`;
const NSF=`float h2(vec2 p){p=fract(p*vec2(123.34,345.45));p+=dot(p,p+34.345);return fract(p.x*p.y);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}`;
const SKYF=`uniform vec3 uSun,uSunC,uHor,uZen;uniform float uDay;
vec3 sky(vec3 d,float r){float e=max(d.y,0.);vec3 c=mix(uHor,uZen,pow(min(e*1.35,1.),.55));float s=max(dot(d,uSun),0.);c+=uSunC*(pow(s,10.)*.05+pow(s,90.)*.10);if(r<.05)c+=uSunC*smoothstep(.99985,.99993,s)*30.;return c;}
vec3 clouds(vec3 d,vec3 c){if(d.y<.015)return c;vec2 q=d.xz/(d.y+.09)*.75+uTc;float a=0.,w=.5;vec2 p=q;for(int i=0;i<5;i++){a+=ns(p)*w;p=p*2.13+3.7;w*=.5;}float b=0.;w=.5;p=q+uSun.xz*.16;for(int i=0;i<3;i++){b+=ns(p)*w;p=p*2.13+3.7;w*=.5;}
float k=smoothstep(.46,.72,a);vec3 l=mix(uHor*1.05+uSunC*.16,uHor*.55+uZen*.35,clamp((b-.38)*2.3,0.,1.));return mix(c,l,k*.9*smoothstep(.015,.16,d.y));}`;
function prog(v,f){const p=gl.createProgram();for(const[t,s]of[[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,f]]){const o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(o));gl.attachShader(p,o)}gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));const u={};for(let i=0,n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i<n;i++){const a=gl.getActiveUniform(p,i).name;u[a.replace('[0]','')]=gl.getUniformLocation(p,a)}return{p,u}}
const TEX=['ashlar','rubble','wood','beam','chaume','slate','tile','herbe','dirt','rock','plaster','flag','gravel','bark'];
// Direct3D (Chrome sous Windows) rejette les vecteurs qui mêlent entiers et réels : toujours écrire 0. et non 0
const FS=`#version 300 es
precision highp float;precision highp int;precision highp sampler2DShadow;precision highp sampler2DArray;
in vec3 vP,vN,vC;in vec4 vS;in float vO;in vec2 vH;flat in int vM;out vec4 o;
uniform sampler2DShadow uSh;uniform sampler2DArray uTA,uTN;uniform sampler2D uLf,uBl;uniform vec3 uEye,uAmb,uGnd;uniform float uT,uGrid,uWalk,uSS;uniform vec4 uGhost;uniform vec4 uL[6];uniform vec2 uTc;
${NSF}
${SKYF}
const int LA[31]=int[31](-1,0,2,4,5,-1,-1,-1,-1,-1,-1,10,-1,-1,-1,-1,1,2,6,9,-1,0,-1,11,13,8,-1,-1,3,3,1);
const float LS[14]=float[14](3.2,2.4,2.,1.5,2.,2.4,2.4,3.,4.,8.,3.,3.,4.,1.5);
float ln(float x,float w){float f=fwidth(x);float d=abs(fract(x-.5)-.5);return(1.-smoothstep(w,w+f*1.2,d))*clamp(1.3-f*2.2,0.,1.);}
vec3 A,N;float R,O,Hh,Mt=0.;
void lay(int l,vec2 uv,vec3 T,vec3 B,vec3 n,float k){vec2 q=vec2(uv.x,-uv.y)/LS[l];vec4 a=texture(uTA,vec3(q,float(l))),b=texture(uTN,vec3(q,float(l)));A=a.rgb;R=a.a;O=b.b;Hh=b.a;vec2 x=(b.xy*2.-1.)*k;N=normalize(T*x.x+B*x.y+n*sqrt(max(1.-dot(x,x),.08)));}
void tri3(int l,vec3 P,vec3 n,float k){vec3 w=pow(abs(n),vec3(5.));w/=w.x+w.y+w.z;vec3 a=vec3(0),m=vec3(0);float r=0.,q=0.,h=0.;
if(w.x>.03){float s=sign(n.x);lay(l,vec2(-P.z*s,P.y),vec3(0.,0.,-s),vec3(0,1,0),vec3(s,0.,0.),k);a+=A*w.x;m+=N*w.x;r+=R*w.x;q+=O*w.x;h+=Hh*w.x;}
if(w.z>.03){float s=sign(n.z);lay(l,vec2(P.x*s,P.y),vec3(s,0.,0.),vec3(0,1,0),vec3(0.,0.,s),k);a+=A*w.z;m+=N*w.z;r+=R*w.z;q+=O*w.z;h+=Hh*w.z;}
if(w.y>.03){float s=sign(n.y);lay(l,vec2(P.x,-P.z*s),vec3(1,0,0),vec3(0.,0.,-s),vec3(0.,s,0.),k);a+=A*w.y;m+=N*w.y;r+=R*w.y;q+=O*w.y;h+=Hh*w.y;}
A=a;N=normalize(m+n*.35);R=r;O=q;Hh=h;}
vec3 grass(vec3 P,float m){vec3 c=mix(vec3(.80,1.0,.62),vec3(1.18,1.02,.66),smoothstep(.3,.72,m));return c*mix(.78,1.12,ns(P.xz*.55+3.));}
void main(){vec3 n=normalize(vN),P=vP,V=uWalk>.5?normalize(uEye-P):normalize(uEye);if(!gl_FrontFacing&&vM==8)n=n;
float em=0.,al=1.,trans=0.;O=1.;Hh=.5;R=.8;N=n;A=pow(vC,vec3(2.2));int l=vM<31?LA[vM]:-1;
if(vM==8){vec4 t=texture(uLf,vC.rg);float lod=max(length(dFdx(vC.rg)),length(dFdy(vC.rg)))*2048.;if(t.a<mix(.46,.17,clamp(lod/14.,0.,1.)))discard;bool f=vC.g<.5;A=pow(t.rgb,vec3(2.2))*pow(vC.b*2.,2.);float m=ns(floor(vH*.7)+.5);if(f)A*=mix(vec3(.82,1.,.72),vec3(1.28,1.02,.6),m*m);else if(vC.r<.5)A*=grass(P,ns(P.xz*.045))*vec3(.62,.80,.60);R=.72;trans=.75;N=n;}
else if(vM==5){float rd=vC.r,gv=vC.g,wt=vC.b,mc=ns(P.xz*.045);vec3 gn=n;vec2 q=P.xz;
lay(7,vec2(q.x,-q.y),vec3(1,0,0),vec3(0,0,-1),vec3(0,1,0),.8);vec3 a=A;vec3 nn=N;float r=R,oo=O,hh=Hh;vec4 a2=texture(uTA,vec3(mat2(.8,.6,-.6,.8)*q/11.3,7.));a=mix(a,a2.rgb,.45)*grass(P,mc);
float kd=max(rd,smoothstep(.62,.80,ns(P.xz*.16+7.)*.72+ns(P.xz*.9)*.28)*.62);
if(kd>.01||wt>.01){lay(8,vec2(q.x,-q.y),vec3(1,0,0),vec3(0,0,-1),vec3(0,1,0),1.);float w=smoothstep(.30,.62,max(kd,wt)+(Hh-hh)*.35);a=mix(a,A*mix(vec3(1),vec3(1.16,1.1,.92),wt),w);nn=mix(nn,N,w);r=mix(r,mix(R,.45,smoothstep(.6,1.,wt)*.6),w);oo=mix(oo,O,w);hh=mix(hh,Hh,w);}
if(gv>.01){lay(12,vec2(q.x,-q.y),vec3(1,0,0),vec3(0,0,-1),vec3(0,1,0),1.);float w=smoothstep(.32,.6,gv*.82+(Hh-hh)*.3-.18*ns(P.xz*.33));a=mix(a,A,w);nn=mix(nn,N,w);r=mix(r,R,w);oo=mix(oo,O,w);}
nn=normalize(vec3(nn.x+gn.x*1.,nn.y*gn.y,nn.z+gn.z));
float sl=1.-gn.y,rw=smoothstep(.17,.33,sl+.10*(ns(P.xz*.6+P.y*.4)-.5));
if(rw>.01){tri3(9,P,gn,1.15);float w=smoothstep(.25,.7,rw+(Hh-.5)*.5);a=mix(a,A,w);nn=mix(nn,N,w);r=mix(r,R,w);oo=mix(oo,O,w);}
A=a;N=normalize(nn);R=r;O=oo;if(uGrid>0.&&abs(P.x)<120.&&abs(P.z)<120.){vec2 g=P.xz/2.;A=mix(A,vec3(.9,.86,.7),.34*uGrid*max(ln(g.x,.014),ln(g.y,.014)));}}
else if(vM==19){tri3(9,P,n,1.2);A*=pow(vC*2.,vec3(2.2))*.74;float w=smoothstep(.72,.9,n.y+.25*(ns(P.xz*1.3)-.5))*step(.45,vC.r);if(w>0.){vec3 a=texture(uTA,vec3(P.xz/3.,7.)).rgb*grass(P,.4);A=mix(A,a,w*.85);R=mix(R,.9,w);}}
else if(l>=0){vec3 T,B;if(abs(n.y)>.86){T=vec3(1,0,0);B=vec3(0.,0.,-sign(n.y));}else{T=normalize(cross(vec3(0,1,0),n));vec3 q=abs(T.x)>abs(T.z)?vec3(sign(T.x),0.,0.):vec3(0.,0.,sign(T.z));if(dot(T,q)>.97)T=q;B=normalize(cross(n,T));}
vec2 uv=vec2(dot(P,T),abs(n.y)>.86?dot(P,B):P.y*(abs(n.y)<.3?1.:1.3));vec3 tn=pow(vC*2.,vec3(2.2));bool rnd=vM==21||vM==30;if(rnd){uv.x=vC.r*255.*vC.g*2.55;tn=vec3(pow(vC.b*2.,2.2));}
bool tr=vM==24||vM==16&&abs(T.x)<.999&&abs(T.z)<.999;if(vM==17||vM==29){uv=vec2(uv.y,-uv.x);vec3 t=T;T=B;B=-t;}if(l==2&&uWalk<.5){}
if(tr)tri3(l,P,n,1.);else lay(l,uv,T,B,n,l==5||l==6?.9:1.);A*=tn;
if(l<2||l==10){float g=ns(vec2(uv.x*1.1,uv.y*.16))*.6+ns(uv*.33)*.4;A*=mix(.72,1.1,smoothstep(.18,.72,g));A=mix(A,A*vec3(.72,.80,.55),smoothstep(.62,.86,ns(uv*.42+9.))*.55);}
if(l==5||l==6||l==4)A*=mix(.78,1.12,ns(uv*.27+4.));}
else if(vM==20){vec3 T=normalize(cross(vec3(0,1,.01),n));float w=sin(dot(P,T)*260.)*sin(P.y*260.);A*=pow(vC*1.6,vec3(2.2))/pow(max(vC,vec3(.01)),vec3(2.2));A=pow(vC*1.6,vec3(2.2))*vT;R=.95;}
else if(vM==34){R=.68;A*=mix(.93,1.05,ns(vH*70.));}
else if(vM==35){float f=clamp(1.4-fwidth(vH.y)*420.,0.,1.),a=sin(vH.x*900.+sin(vH.y*900.)*1.2)*sin(vH.y*900.);A=pow(vC*1.6,vec3(2.2))*vT3*(1.+.16*a*f)*mix(.80,1.14,ns(vH*11.)*.55+ns(vH*42.)*.45);A+=A*.55*pow(1.-max(dot(n,V),0.),3.);R=.96;}
else if(vM==22){Mt=.85;R=.42+.2*ns(P.xy*9.+P.z*7.);A*=1.6;}
else if(vM==26){Mt=1.;R=.32;}
else if(vM==15||vM==27){A=pow(texture(uBl,vC.rg).rgb,vec3(2.2))*.9;R=.92;trans=vM==15?.5:0.;}
else if(vM==9){float nt=1.-uDay;R=.12;A*=.6;vec3 T=normalize(cross(vec3(0,1,.01),n));vec2 q=vec2(dot(P,T),P.y)/.13;q=vec2(q.x+q.y,q.x-q.y);float g=max(ln(q.x,.06),ln(q.y,.06));em=nt*(1.-.75*g)*.9;A=mix(A,vec3(.02),g);if(em>.01)A=mix(A,vec3(1.,.50,.16),em);}
else if(vM==10){em=3.4;}
else if(vM==32){vec2 q=vC.rg*vC.b*255.;float w=clamp(1.5-fwidth(q.y)*1.7,0.,1.);vec2 f=fract(vec2(q.x+.5*mod(floor(q.y),2.),q.y))-.5;float k=1.-smoothstep(.09,.19,abs(length(f)-.33));k=mix(.5,k,w);A=mix(vec3(.09,.088,.085),vec3(.50,.485,.46),k);Mt=.85;R=.40;O=mix(.45,1.,k);}
else if(vM==33){vec2 q=vC.rg*vC.b*255.;float w=clamp(1.5-fwidth(q.x)*2.,0.,1.),k=abs(fract(q.x)-.5)*2.;A=vec3(.50,.42,.29)*mix(.8,mix(1.06,.42,smoothstep(.55,1.,k)),w)*mix(.9,1.08,ns(q*9.));R=.95;O=1.-.4*w*smoothstep(.7,1.,k);}
else if(vM==31){A=vec3(.62);R=1.;float q=max(dot(n,V),0.);al=.17*q*q;}
float sh=1.;vec3 s=vS.xyz/vS.w;if(s.x>0.&&s.x<1.&&s.y>0.&&s.y<1.&&s.z<1.){float a=6.283*fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))));vec2 r=vec2(cos(a),sin(a));sh=0.;for(int i=0;i<SHN;i++){float t=sqrt((float(i)+.5)/float(SHN)),b=float(i)*2.39996;vec2 k=t*vec2(cos(b),sin(b));k=vec2(k.x*r.x-k.y*r.y,k.x*r.y+k.y*r.x);sh+=texture(uSh,vec3(s.xy+k*uSS,s.z-.0005));}sh/=float(SHN);float e=max(abs(s.x-.5),abs(s.y-.5));sh=mix(sh,1.,smoothstep(.45,.5,e));}
vec3 c;
if(vM==6){float dp=vC.r*3.;vec2 q=P.xz;float t=uT*.5;vec2 g=vec2(ns(q*.9+vec2(t,-t*.6))-ns(q*.9+vec2(t+.35,-t*.6)),ns(q*1.0-vec2(t*.5,t))-ns(q*1.0-vec2(t*.5,t+.35)))*.34+vec2(ns(q*3.1+t*1.6)-ns(q*3.1+t*1.6+.4),ns(q*3.3-t*1.4)-ns(q*3.3-t*1.4+.4))*.13;N=normalize(vec3(g.x,1.,g.y));vec3 rf=reflect(-V,N);rf.y=abs(rf.y);float F=.03+.97*pow(1.-max(dot(N,V),0.),5.);vec3 body=mix(vec3(.055,.085,.05),vec3(.012,.035,.036),clamp(dp*.8,0.,1.))*(uAmb*1.3+uSunC*.35*max(sh,.3)*max(uSun.y,0.));c=mix(body,clouds(rf,sky(rf,.3)),F);float sp=pow(max(dot(rf,uSun),0.),260.);c+=uSunC*sp*sh*2.2;float fm=smoothstep(.17,.02,dp+.06*ns(q*3.+t))*.35;c=mix(c,(uAmb+uSunC*.5)*.35,fm);al=mix(smoothstep(.0,.05,dp)*.55,.95,smoothstep(.05,.9,dp));al=max(al,F);}
else{float ao=O*vO;R=clamp(R,.08,1.);vec3 F0=mix(vec3(.04),A,Mt),Df=A*(1.-Mt),Hv=normalize(V+uSun);float nl=max(dot(N,uSun),0.),nv=max(dot(N,V),.02),nh=max(dot(N,Hv),0.),vh=max(dot(V,Hv),0.),a2=R*R*R*R;float geo=smoothstep(-.02,.12,dot(n,uSun));if(vM==8){nl=nl*.6+.25;geo=1.;}
float D=a2/(3.1416*pow(nh*nh*(a2-1.)+1.,2.)),k=(R+1.)*(R+1.)/8.,G=1./(4.*(nl*(1.-k)+k)*(nv*(1.-k)+k));vec3 F=F0+(1.-F0)*pow(1.-vh,5.);
vec3 E=uSunC*sh*geo;c=(Df*(1.-F)*.3183+D*G*F)*nl*E*3.1416;
if(trans>0.)c+=Df*E*trans*(.18+.9*pow(max(dot(-V,uSun),0.),3.));
vec3 ir=mix(uGnd,uAmb,N.y*.5+.5);c+=Df*ir*ao;vec3 rf=reflect(-V,N);vec4 z=R*vec4(-1.,-.0275,-.572,.022)+vec4(1.,.0425,1.04,-.04);float a4=min(z.x*z.x,exp2(-9.28*nv))*z.x+z.y;vec2 ab=vec2(-1.04,1.04)*a4+z.zw;vec3 env=mix(sky(vec3(rf.x,abs(rf.y),rf.z),1.),uAmb,R)*(rf.y<0.?.35:1.);c+=env*(F0*ab.x+ab.y)*ao*vO;
for(int i=0;i<6;i++){float r=uL[i].w;if(r<=0.)continue;vec3 q=uL[i].xyz-P;float d2=dot(q,q),f=max(1.-d2/(r*r),0.);c+=Df*vec3(1.5,.78,.36)*1.35*f*f/(1.+d2*.12)*(.25+.75*max(dot(N,q)/sqrt(d2+.01),0.))*(1.+.07*sin(uT*9.+float(i)*2.))*mix(1.,.5,uDay)*mix(O,1.,.4);}
c+=A*em;}
if(uWalk>.5){vec3 d=P-uEye;float L=length(d);d/=L;float f=1.-exp(-pow(L/330.,1.6));c=mix(c,sky(vec3(d.x,max(d.y,.0),d.z),1.),f);}
else c=mix(c,uHor,smoothstep(135.,300.,length(P.xz))*.95);
if(uGhost.a>0.){c=mix(c,uGhost.rgb,.45);al=uGhost.a;}
o=vec4(min(c,vec3(60.)),al);}`.replace('*vT;','*vT3;').replace(/SHN/g,Q>1?'16':Q?'8':'4');
const PM=prog(VS0+`uniform mat4 uSM;out vec3 vP,vN,vC;out vec4 vS;out float vO;out vec2 vH;flat out int vM;out vec3 vT3;
void main(){int m0=int(aC.a*255.+.5);vec3 n;int m;vec3 p=xf(n,m);vP=p;vN=n;vC=aC.rgb;vT3=iB.rgb;if(iC!=1.&&m==0&&iC>0.)vC*=iB.rgb;vM=m;vO=aO;vH=iA.xz;if(m0>=40){int k=(m0-40)%6;if(k==2)vT3=deb(iD.z);if(k==3)vC=pow(deb(iD.w),vec3(1./2.2))*aC.rgb*1.3;if(k==0)vC*=mix(vec3(.80,.74,.70),vec3(1.05,1.05,1.06),fract(iC*53.7));vH=vec2(aP.x*1.3+aP.z,aP.y);}vS=uSM*vec4(p+n*(m==8?.0:.05),1);gl_Position=uVP*vec4(p,1);}`,FS.replace('flat in int vM;','flat in int vM;in vec3 vT3;'));
const PS=prog(VS0+`out vec2 vU;flat out int vM;void main(){vec3 n;int m;vec3 p=xf(n,m);vU=aC.rg;vM=m;gl_Position=uVP*vec4(p,1);}`,`#version 300 es
precision mediump float;in vec2 vU;flat in int vM;uniform sampler2D uLf;void main(){if(vM==8&&texture(uLf,vU).a<.35)discard;}`);
const TV=`#version 300 es
out vec2 q;void main(){q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.;gl_Position=vec4(q*2.-1.,.99999,1);}`;
const PK=prog(TV,`#version 300 es
precision highp float;in vec2 q;out vec4 o;uniform vec3 uF,uRt,uU;uniform float uWalk;uniform vec2 uTc;
${NSF}
${SKYF}void main(){vec2 p=q*2.-1.;vec3 d=normalize(uF+uRt*p.x+uU*p.y);o=vec4(uWalk>.5?clouds(d,sky(d,0.)):uHor,1);}`);
const PAO=prog(TV,`#version 300 es
precision highp float;precision highp sampler2D;in vec2 q;out vec4 o;uniform sampler2D uD;uniform mat4 uPI;uniform vec4 uK;uniform vec2 uPx;
vec3 vp(vec2 u){u=(floor(u/uPx)+.5)*uPx;vec4 p=uPI*vec4(vec3(u,textureLod(uD,u,0.).r)*2.-1.,1);return p.xyz/p.w;}
void main(){vec2 qi=q;{}vec2 qs=(floor(qi/uPx+.25)+.5)*uPx;
#define q qs
float d=textureLod(uD,q,0.).r;if(d>=.9999){o=vec4(1);return;}vec3 p=vp(q);vec2 e=uPx;vec3 a=vp(q+vec2(e.x,0.))-p,b=p-vp(q-vec2(e.x,0.)),c=vp(q+vec2(0.,e.y))-p,f=p-vp(q-vec2(0.,e.y));vec3 n=normalize(cross(abs(a.z)<abs(b.z)?a:b,abs(c.z)<abs(f.z)?c:f));
float r=uK.x*uK.y/(uK.z>.5?max(-p.z,.3):1.);r=min(r,.16);vec2 i=mod(floor(gl_FragCoord.xy),4.);float ph=(i.x+i.y*4.)/16.*6.283,s=0.;
for(int k=0;k<12;k++){float t=(float(k)+.5+fract(ph*3.7)*.6)/12.;float g=ph+float(k)*2.39996*1.7;vec2 u=q+vec2(cos(g)*uK.w,sin(g))*r*t;vec3 v=vp(u)-p;float l=dot(v,v);s+=max(dot(v,n)-.02-.002*abs(p.z)*uK.z,0.)/(l+.03*uK.x)*step(l,uK.x*uK.x*2.);}
o=vec4(clamp(1.-s*uK.x*.23,0.,1.));}`);
const PB=prog(TV,`#version 300 es
precision highp float;in vec2 q;out vec4 o;uniform sampler2D uD;uniform vec2 uPx;uniform float uM;void main(){if(uM<.5){vec3 c=vec3(0);for(int i=0;i<4;i++){vec3 t=min(texture(uD,q+(vec2(i&1,i>>1)*2.-1.)*uPx).rgb,vec3(20));c+=t*smoothstep(1.1,2.6,max(t.r,max(t.g,t.b)));}o=vec4(c*.25,1);}else{vec3 c=vec3(0);float w=0.;for(int i=-6;i<=6;i++){float k=exp(-float(i*i)/14.);c+=texture(uD,q+uPx*float(i)).rgb*k;w+=k;}o=vec4(c/w,1);}}`);
const PC=prog(TV,`#version 300 es
precision highp float;in vec2 q;out vec4 o;uniform sampler2D uD,uA,uB;uniform vec2 uPx;uniform float uE,uAon;void main(){vec3 c=texture(uD,q).rgb;if(uAon>.5){float a=0.;for(int y=0;y<4;y++)for(int x=0;x<4;x++)a+=textureLod(uA,q+(vec2(x,y)-1.5)*uPx,0.).r;a/=16.;c*=mix(1.,a,.85*(1.-smoothstep(2.,5.,c.r)));}c+=texture(uB,q).rgb*.55;c*=uE;
c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);float g=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(g),c,1.08);c=pow(clamp(c,0.,1.),vec3(1./2.2));vec2 v=q-.5;c*=1.-.32*dot(v,v);c+=(fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))))-.5)/255.;o=vec4(c,1);}`);
const SMS=Q>1?4096:Q?2048:1024,shT=gl.createTexture(),shF=gl.createFramebuffer(),emptyV=gl.createVertexArray();
{gl.bindTexture(gl.TEXTURE_2D,shT);gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT24,SMS,SMS);for(const[k,v]of[[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE],[gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE]])gl.texParameteri(gl.TEXTURE_2D,k,v);gl.bindFramebuffer(gl.FRAMEBUFFER,shF);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,shT,0);gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE)}
// Cibles de rendu
let RT=null;const tex2=(w,h,f,flt=gl.LINEAR)=>{const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texStorage2D(gl.TEXTURE_2D,1,f,w,h);for(const k of[gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE);for(const k of[gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,flt);return t},fb=(c,d)=>{const f=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,f);if(c)gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,c,0);if(d)gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,d,0);return f};
function targets(w,h){if(RT&&RT.w===w&&RT.h===h)return RT;if(RT)RT.free();const F=HDR?gl.RGBA16F:gl.RGBA8,o={w,h},c=tex2(w,h,F),d=tex2(w,h,gl.DEPTH_COMPONENT24,gl.NEAREST),f=fb(c,d);let ms=null,rb=[];const S=Q>1?min(4,gl.getParameter(gl.MAX_SAMPLES)):0;
  if(S){ms=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,ms);for(const[a,k]of[[gl.COLOR_ATTACHMENT0,F],[gl.DEPTH_ATTACHMENT,gl.DEPTH_COMPONENT24]]){const r=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,r);gl.renderbufferStorageMultisample(gl.RENDERBUFFER,S,k,w,h);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,a,gl.RENDERBUFFER,r);rb.push(r)}if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE){gl.deleteFramebuffer(ms);ms=null}}
  const aw=max(1,w>>1),ah=max(1,h>>1),bw=max(1,w>>2),bh=max(1,h>>2),a=tex2(aw,ah,gl.R8,gl.NEAREST),b0=tex2(bw,bh,F),b1=tex2(bw,bh,F);Object.assign(o,{c,d,f,ms,a,af:fb(a),aw,ah,b0,b1,bf0:fb(b0),bf1:fb(b1),bw,bh});o.free=()=>{[c,d,a,b0,b1].forEach(t=>gl.deleteTexture(t));[f,ms,o.af,o.bf0,o.bf1].forEach(t=>t&&gl.deleteFramebuffer(t));rb.forEach(r=>gl.deleteRenderbuffer(r))};return RT=o}
const mul=(a,b)=>{const o=new Float32Array(16);for(let i=0;i<4;i++)for(let j=0;j<4;j++){let s=0;for(let k=0;k<4;k++)s+=a[k*4+j]*b[i*4+k];o[i*4+j]=s}return o};
const ortho=(w,h,n,f)=>new Float32Array([1/w,0,0,0,0,1/h,0,0,0,0,-2/(f-n),0,0,0,-(f+n)/(f-n),1]),orthoI=(w,h,n,f)=>new Float32Array([w,0,0,0,0,h,0,0,0,0,-(f-n)/2,0,0,0,-(f+n)/2,1]);
const persp=(fy,a,n,f)=>{const t=1/Math.tan(fy/2);return new Float32Array([t/a,0,0,0,0,t,0,0,0,0,(f+n)/(n-f),-1,0,0,2*f*n/(n-f),0])},perspI=(fy,a,n,f)=>{const t=1/Math.tan(fy/2),A=(f+n)/(n-f),B=2*f*n/(n-f);return new Float32Array([a/t,0,0,0,0,1/t,0,0,0,0,0,1/B,0,0,-1,A/B])};
const basis=f=>{const l=hypot(f[0],f[2])||1e-6,r=[-f[2]/l,0,f[0]/l];return{f,r,u:[r[1]*f[2]-r[2]*f[1],r[2]*f[0]-r[0]*f[2],r[0]*f[1]-r[1]*f[0]]}};
const dot3=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const viewM=(e,{f,r,u})=>new Float32Array([r[0],u[0],-f[0],0,r[1],u[1],-f[1],0,r[2],u[2],-f[2],0,-dot3(r,e),-dot3(u,e),dot3(f,e),1]);
function light(h){const a=(h-6)/12*PI,e=sin(a),day=smooth(-.10,.25,e),gold=smooth(.6,.04,e)*day;let d=day>.02?[cos(a)*.72,max(e*.9,.26),.55]:[-.42,.72,.4];const l=hypot(...d);d=d.map(v=>v/l);const m=(n,j,g)=>n.map((v,i)=>lerp(lerp(v,j[i],day),g[i],gold));
  return{d,day,sun:m([.10,.14,.27],[2.3,2.08,1.74],[2.8,1.45,.70]),amb:m([.055,.08,.16],[.46,.58,.78],[.42,.40,.52]),gnd:m([.025,.03,.045],[.20,.19,.14],[.20,.15,.11]),hor:m([.035,.05,.095],[.60,.73,.88],[.98,.66,.42]),zen:m([.008,.014,.045],[.13,.29,.62],[.20,.27,.50]),exp:lerp(1.75,.92,day)}}
const LB=new Float32Array(24),ghost={on:false,ok:true};let T=0,TA,TN,TL,TB,shSV=null,fc=0;
function bindTex(u){[[shT,gl.TEXTURE_2D,'uSh'],[TA,gl.TEXTURE_2D_ARRAY,'uTA'],[TN,gl.TEXTURE_2D_ARRAY,'uTN'],[TL,gl.TEXTURE_2D,'uLf'],[TB,gl.TEXTURE_2D,'uBl']].forEach(([t,k,n],i)=>{gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(k,t);if(u[n])gl.uniform1i(u[n],i)})}
function pass(p,f,w,h,set){gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.viewport(0,0,w,h);gl.useProgram(p.p);set(p.u);gl.bindVertexArray(emptyV);gl.drawArrays(gl.TRIANGLES,0,3)}
const bindT=(i,t,l)=>{gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,t);gl.uniform1i(l,i)};
// scene : { solid:[Mesh], cards:[Mesh], blend:[Mesh], over, ghostM }
function render(vw,vh,view,L,sc,opt={}){
  const{e,b,P,PI:PIv,c,rad}=view,VP=mul(P,viewM(e,b)),R=targets(vw,vh);gl.disable(gl.BLEND);gl.enable(gl.DEPTH_TEST);gl.depthMask(true);
  const sm=opt.th?min(SMS,1024):SMS,sf=sm/SMS,so=(SMS-sm)/2; // vignettes : ombres sur le centre de la carte seulement
  if(opt.th||Q>1||!shSV||fc%2===0){const sb=basis(L.d.map(v=>-v)),tx=rad*2/sm;let s=[...c];const u=dot3(s,sb.r),v=dot3(s,sb.u),du=round(u/tx)*tx-u,dv=round(v/tx)*tx-v;s=s.map((q,i)=>q+sb.r[i]*du+sb.u[i]*dv+L.d[i]*220);
    const SV=mul(ortho(rad,rad,1,460),viewM(s,sb));shSV=SV;gl.bindFramebuffer(gl.FRAMEBUFFER,shF);gl.viewport(so,so,sm,sm);gl.clear(gl.DEPTH_BUFFER_BIT);gl.useProgram(PS.p);bindTex(PS.u);gl.uniformMatrix4fv(PS.u.uVP,false,SV);gl.uniform1f(PS.u.uT,T);gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(1.6,2.5);gl.disable(gl.CULL_FACE);for(const m of[...(opt.th?[]:[sc.ground]),...sc.solid,...sc.cards])if(!m.noShadow)m.draw();gl.disable(gl.POLYGON_OFFSET_FILL)}
  if(!opt.th)fc++;gl.bindFramebuffer(gl.FRAMEBUFFER,R.ms||R.f);gl.viewport(0,0,vw,vh);gl.clear(gl.DEPTH_BUFFER_BIT|gl.COLOR_BUFFER_BIT);
  const hor=opt.bg||L.hor,com=u=>{gl.uniform3fv(u.uSun,L.d);gl.uniform3fv(u.uSunC,L.sun);gl.uniform3fv(u.uHor,hor);gl.uniform3fv(u.uZen,L.zen);if(u.uDay)gl.uniform1f(u.uDay,L.day);gl.uniform1f(u.uWalk,view.w?1:0);gl.uniform2f(u.uTc,T*.004,T*.0025)};
  gl.useProgram(PK.p);com(PK.u);const k=view.w?Math.tan(view.fy/2):1,as=vw/vh;gl.uniform3fv(PK.u.uF,b.f);gl.uniform3fv(PK.u.uRt,b.r.map(v=>v*k*as));gl.uniform3fv(PK.u.uU,b.u.map(v=>v*k));gl.depthMask(false);gl.disable(gl.CULL_FACE);gl.bindVertexArray(emptyV);gl.drawArrays(gl.TRIANGLES,0,3);gl.depthMask(true);gl.enable(gl.CULL_FACE);
  gl.useProgram(PM.p);const U=PM.u;bindTex(U);com(U);gl.uniformMatrix4fv(U.uVP,false,VP);gl.uniformMatrix4fv(U.uSM,false,mul(new Float32Array([.5*sf,0,0,0,0,.5*sf,0,0,0,0,.5,0,.5,.5,.5,1]),shSV));gl.uniform1f(U.uT,T);gl.uniform3fv(U.uEye,view.w?e:b.f.map(v=>-v));gl.uniform3fv(U.uAmb,L.amb);gl.uniform3fv(U.uGnd,L.gnd);gl.uniform1f(U.uGrid,opt.grid||0);gl.uniform4f(U.uGhost,0,0,0,0);gl.uniform4fv(U.uL,LB);gl.uniform1f(U.uSS,max(1.6/SMS,.055/rad*sf));
  if(!opt.th)sc.ground.draw();for(const m of sc.solid)m.draw();gl.disable(gl.CULL_FACE);for(const m of sc.cards)if(!m.ombre){if(m.pres)gl.depthRange(0,.02);m.draw();if(m.pres)gl.depthRange(0,1)}if(sc.over&&sc.over.n)sc.over.draw();
  gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);if(!opt.th)for(const m of sc.blend)m.draw();if(sc.ghostM&&ghost.on&&sc.ghostM.n){gl.enable(gl.CULL_FACE);gl.uniform4f(U.uGhost,...(ghost.ok?[1.1,.85,.35]:[1.2,.10,.05]),.8);sc.ghostM.draw()}gl.disable(gl.BLEND);gl.disable(gl.CULL_FACE);
  if(R.ms){gl.bindFramebuffer(gl.READ_FRAMEBUFFER,R.ms);gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,R.f);gl.blitFramebuffer(0,0,vw,vh,0,0,vw,vh,gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT,gl.NEAREST)}
  gl.disable(gl.DEPTH_TEST);const ssao=Q>0;
  if(ssao)pass(PAO,R.af,R.aw,R.ah,u=>{bindT(0,R.d,u.uD);gl.uniformMatrix4fv(u.uPI,false,PIv);gl.uniform4f(u.uK,view.w?1.0:1.7,P[5]*.5,view.w?1:0,vh/vw);gl.uniform2f(u.uPx,1/vw,1/vh)});
  pass(PB,R.bf0,R.bw,R.bh,u=>{bindT(0,R.c,u.uD);gl.uniform2f(u.uPx,1/vw,1/vh);gl.uniform1f(u.uM,0)});pass(PB,R.bf1,R.bw,R.bh,u=>{bindT(0,R.b0,u.uD);gl.uniform2f(u.uPx,1/R.bw,0);gl.uniform1f(u.uM,1)});pass(PB,R.bf0,R.bw,R.bh,u=>{bindT(0,R.b1,u.uD);gl.uniform2f(u.uPx,0,1/R.bh);gl.uniform1f(u.uM,1)});
  pass(PC,null,vw,vh,u=>{bindT(0,R.c,u.uD);bindT(1,R.a,u.uA);bindT(2,R.b0,u.uB);gl.uniform2f(u.uPx,1/R.aw,1/R.ah);gl.uniform1f(u.uE,L.exp);gl.uniform1f(u.uAon,ssao?1:0)});gl.enable(gl.DEPTH_TEST);return VP}
// Chargement des matières et des modèles
async function loadAssets(prog){const sz=Q>1?1024:512,lv=Math.log2(sz)+1|0;const mk=f=>{const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D_ARRAY,t);gl.texStorage3D(gl.TEXTURE_2D_ARRAY,lv,f,sz,sz,TEX.length);gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);if(ANI)gl.texParameterf(gl.TEXTURE_2D_ARRAY,ANI.TEXTURE_MAX_ANISOTROPY_EXT,Q>1?8:4);return t};TA=mk(gl.SRGB8_ALPHA8);TN=mk(gl.RGBA8);
  let n=0;const tot=TEX.length*2+2,step=()=>prog(++n/tot),get=async u=>{for(let k=0;;k++)try{const r=await fetch('assets/'+u);if(!r.ok)throw Error(u+' '+r.status);return r}catch(e){if(k>1)throw e;await new Promise(r=>setTimeout(r,600))}},img=async(u,s)=>createImageBitmap(await(await get(u)).blob(),{premultiplyAlpha:'none',colorSpaceConversion:'none',...(s?{resizeWidth:s,resizeHeight:s,resizeQuality:'high'}:{})});
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.NONE);
  await Promise.all([...TEX.flatMap((t,i)=>[[TA,'a'],[TN,'n']].map(async([x,k])=>{const b=await img(`${t}_${k}.webp`,sz<1024?sz:0);gl.bindTexture(gl.TEXTURE_2D_ARRAY,x);gl.texSubImage3D(gl.TEXTURE_2D_ARRAY,0,0,0,i,sz,sz,1,gl.RGBA,gl.UNSIGNED_BYTE,b);b.close();step()})),
    (async()=>{const b=await img('feuilles.webp',Q>1?0:1024);TL=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,TL);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,b);gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);if(ANI)gl.texParameterf(gl.TEXTURE_2D,ANI.TEXTURE_MAX_ANISOTROPY_EXT,4);step()})(),
    (async()=>{const o=await(await get('modeles.json')).json(),t=atob(o.data),u=new Uint8Array(t.length);for(let i=0;i<t.length;i++)u[i]=t.charCodeAt(i);KIT=o.index;KD={s:new Int16Array(u.buffer),b:new Int8Array(u.buffer),u};step()})()]);
  for(const t of[TA,TN]){gl.bindTexture(gl.TEXTURE_2D_ARRAY,t);gl.generateMipmap(gl.TEXTURE_2D_ARRAY)}}
const kitMesh=n=>{const g=new Geo(KIT[n][1]);g.kit(n,0,0,0);return new Mesh().set(g).inst()};
function blasonTex(c){if(!TB)TB=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,TB);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,c);gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);for(const k of[gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE)}
