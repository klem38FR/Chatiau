"use strict";
/* Coursives : galeries de bois fixes qui relient l'étage d'un bâtiment à une muraille, une tour ou un autre bâtiment.
   S.cours : {id, a, b}, mêmes appuis que les ponts (voir js/ponts.js). Le tracé n'est pas enregistré : deriveCours le retrouve,
   droit ou avec un ou deux coudes, et rattrape la différence de hauteur par des marches. Si le passage se bouche,
   la coursive cherche un autre tracé, sinon elle est retirée. D.cours : {c, A, B, seg, L, y0, y1}. */
const COUR_W=.98,COUR_L=.8,COUR_MAX=32,COUR_PENTE=.85,COUR_GAP=1.45,COURC={b:5}; // demi-largeurs (bâtie, praticable), longueur et pente au plus, écart aux façades, prix au mètre
const CLON=new Map,lien=t=>!!t&&(t.k==='pont'||t.k==='cours'); // dernière longueur connue ; outils tirés d'une façade à l'autre

/* ---------- Tracé ---------- */
// vecteur d'onglet : position du bord situé à l'écart v, pour deux directions qui se suivent
const onglet=(a,b)=>{const x=-a[1]-b[1],z=a[0]+b[0],k=x*-a[1]+z*a[0];return[x/k,z/k]};
// chemin passant par les points p, entre les appuis A et B ; null s'il n'a pas la place de ses paliers
function chemin(A,B,p){const n=p.length-1,d=range(n).map(i=>{const x=p[i+1][0]-p[i][0],z=p[i+1][1]-p[i][1],l=hypot(x,z);return[x/l,z/l,l]});if(d.some(q=>!(q[2]>.3)))return null;
  const ca=A.nx*d[0][0]+A.nz*d[0][1],cb=-(B.nx*d[n-1][0]+B.nz*d[n-1][1]);if(ca<.7||cb<.7)return{e:'Trop en biais'};for(let i=1;i<n;i++)if(d[i][0]*d[i-1][0]+d[i][1]*d[i-1][1]<-.2)return null;
  // aux deux bouts, le plancher suit la façade
  const bout=(nx,nz,q)=>{const k=nx*q[0]+nz*q[1];return[-nz/k,nx/k]},J=[bout(A.nx,A.nz,d[0])];for(let i=1;i<n;i++)J.push(onglet(d[i-1],d[i]));J.push(bout(-B.nx,-B.nz,d[n-1]));
  const marge=(j,q)=>abs(j[0]*q[0]+j[1]*q[1])*COUR_W+.06,P={A,B,y0:A.y+.05,y1:B.y+.05,L:0,coudes:n-1},seg=P.seg=d.map((q,i)=>{const s={x:p[i][0],z:p[i][1],dx:q[0],dz:q[1],l:q[2],j0:J[i],j1:J[i+1],m0:marge(J[i],q)+(i?0:.25),m1:marge(J[i+1],q)+(i<n-1?0:.25),u0:P.L};P.L+=q[2];s.v=s.l-s.m0-s.m1;return s});
  if(seg.some(s=>s.v<(n>1?0:-.5)))return null;const utile=seg.reduce((a,s)=>a+max(0,s.v),0),dy=P.y1-P.y0;P.pente=abs(dy)<.06?0:abs(dy)/max(.01,utile);let h=P.y0;for(const s of seg){s.h0=h;h+=dy*(utile?max(0,s.v)/utile:0);s.h1=h}if(!utile)seg[n-1].h1=P.y1;return P}
const coursY=(s,u)=>s.v>0?lerp(s.h0,s.h1,clamp((u-s.m0)/s.v,0,1)):u<s.l/2?s.h0:s.h1,coursLoc=(s,x,z)=>{const px=x-s.x,pz=z-s.z;return[px*s.dx+pz*s.dz,-px*s.dz+pz*s.dx]};
// hauteur du plancher sous (x, z), ou null ; w : demi-largeur, e : débord aux deux bouts
function coursSol(P,x,z,w=COUR_L,e=1.3){const n=P.seg.length;for(let i=0;i<n;i++){const s=P.seg[i],[u,v]=coursLoc(s,x,z);if(abs(v)>w)continue;const a=i?v*(s.j0[0]*s.dx+s.j0[1]*s.dz)-.02:-e,b=i<n-1?s.l+v*(s.j1[0]*s.dx+s.j1[1]*s.dz)+.02:s.l+e;if(u>=a&&u<=b)return coursY(s,u)}return null}
// tracés possibles entre deux appuis : droit, un coude, puis deux coudes
function traces(A,B){const a=[A.x,A.z],b=[B.x,B.z],out=[[a,b]],at=(q,s)=>[q.x+q.nx*s,q.z+q.nz*s],dx=B.x-A.x,dz=B.z-A.z,det=A.nz*B.nx-A.nx*B.nz,nn=A.nx*B.nx+A.nz*B.nz,g=dx*A.nx+dz*A.nz;
  if(abs(det)>.2){const s=(B.nx*dz-B.nz*dx)/det,t=(A.nx*dz-A.nz*dx)/det;if(s>1.3&&t>1.3)out.push([a,at(A,s),b])}
  const st=[[COUR_GAP,COUR_GAP],[COUR_GAP,3.2],[3.2,COUR_GAP]];if(abs(nn)>.5)for(const s of nn<0?[COUR_GAP,g/2,g+COUR_GAP*nn]:[max(COUR_GAP,g+COUR_GAP)])st.push([s,(g-s)/-nn]);
  for(const[s,t]of st)if(s>1.3&&t>1.3)out.push([a,at(A,s),at(B,t),b]);return out}
// refus propre au tracé
function coursRefus(P){const{A,B,L}=P;if(L>COUR_MAX)return`Trop long : ${COUR_MAX} m au plus, ici ${round(L)} m`;if(P.pente>COUR_PENTE)return`Marches trop raides : ${abs(P.y1-P.y0).toFixed(1).replace('.',',')} m à monter. Visez plus loin, ou un autre étage`;
  for(const s of P.seg)for(let k=0,n=ceil(s.l/.45);k<=n;k++)for(const v of[-COUR_W,0,COUR_W]){const u=clamp(s.l*k/n,.05,s.l-.05),x=s.x+s.dx*u-s.dz*v,z=s.z+s.dz*u+s.dx*v,y=coursY(s,u),c=s.u0+u,pA=c<1.9,pB=L-c<1.9,ok=o=>pA&&o===A.o||pB&&o===B.o;
    if(!inMap(cellOf(x),cellOf(z)))return'Hors du domaine';if(hAt(x,z)>y-1)return'Trop près du sol : partez d\'un étage plus haut';
    for(const t of S.towers)if(!ok(t)&&hypot(t.x-x,t.z-z)<3.9&&t.deck+(t.lv===3?8:2.5)>y-.6)return'Une tour gêne le passage';
    for(const w of D.segs){if(ok(w)||abs(along(w,x,z)[1])>4.6)continue;const a=along(w,x,z)[0],pres=c<3.4&&(w.A===A.o||w.B===A.o)||L-c<3.4&&(w.A===B.o||w.B===B.o);if(segDist(w,x,z)<1.6&&(pres?topLine(w,a):wallTop(w,a))+2.4>y)return'Une muraille gêne le passage';if(w.g!=null)for(const q of[-1,1]){const g=onSeg(w,w.g+q*GO,w.out*GC);if(hypot(g[0]-x,g[1]-z)<GR+.7)return'Le châtelet gêne le passage'}}
    const o=D.own[idx(cellOf(x),cellOf(z))];if(o&&o.floors&&!ok(o)){const r=o.r;if((o.round?hypot(x-o.cx0,z-o.cz0)<o.Rx:x>r.x0&&x<r.x1&&z>r.z0&&z<r.z1)&&yOf(o,o.floors.length)+(o.keep?3:min(o.w,o.d)*1.45)>y-.5)return'Un bâtiment gêne le passage'}
    if(o&&DOM[o.k]&&!DOM[o.k].zone&&o.y+(HTOIT[o.k]||8)>y-.5)return'Un bâtiment gêne le passage';
    for(const Q of D.ponts||[]){const[a,b]=pontLoc(Q,x,z);if(abs(b)<1.3&&a>-.3&&a<Q.L+.3&&abs(pontY(Q,a)-y)<3)return'Un pont gêne le passage'}
    for(const k of D.links||[]){const h=linkAt(k,x,z);if(h!=null&&abs(h-y)<2.8)return'Une passerelle occupe déjà ce passage'}
    for(const Q of D.cours||[])if(Q.c!==P.c){const h=coursSol(Q,x,z,COUR_W,.3);if(h!=null&&abs(h-y)<2.8)return'Une autre coursive occupe ce passage'}}
  return''}
// meilleur tracé entre deux appuis ; e : raison d'un refus
function calcCours(qa,qb,c){const a0=appui0(qa),b0=appui0(qb);if(!a0||!b0)return{e:'Appui disparu'};let A=appui(qa,b0);const B=A&&appui(qb,[A.x,A.z]);if(!B)return{e:'Appui disparu'};A=appui(qa,[B.x,B.z]);
  if(A.o===B.o||A.k==='b'&&B.k==='b'&&meme(A.o,B.o))return{A,B,e:'Reliez deux façades différentes'};if(!c&&A.k==='b'&&B.k==='b'&&A.o.ct.some(t=>meme(t[0],B.o)))return{A,B,e:'Ces bâtiments se touchent déjà : percez une porte'};for(const q of[A,B])if(q.k==='b'&&!q.l)return{A,B,e:q.o.floors.length<2?"Une coursive part d'un étage : ajoutez-en un à ce bâtiment":"Une coursive part d'un étage"};
  const e=refusAppui(A,c)||refusAppui(B,c);if(e)return{A,B,e};let mal=null;
  const l=traces(A,B).map(p=>chemin(A,B,p)).filter(Boolean).map(P=>{P.c=c;P.prix=P.e?99:P.L+P.coudes*1.5;return P}).sort((p,q)=>p.prix-q.prix);
  for(const P of l){if(!P.e)P.e=coursRefus(P);if(!P.e)return P;if(!mal||mal.e==='Trop en biais')mal=P}return mal||{A,B,e:'Trop près : pas la place de tourner'}}

/* ---------- Plan du château ---------- */
const coursDe=q=>{if(q.k!=='b')return null;const f=pontBat(q.x,q.z);return f&&f.b};
// une coursive relie déjà ce bâtiment à cette muraille : pas de passerelle automatique en plus
const dejaRelie=(b,s)=>(S.cours||[]).some(c=>[[c.a,c.b],[c.b,c.a]].some(([p,q])=>{if(q.k!=='w'||q.id!==s.w.id)return false;const o=coursDe(p);return!!o&&meme(o,b)}));
// appelé pendant derivePassages, après les ponts
function deriveCours(){D.cours=[];D.coursB=[];let perdus=0;
  S.cours=(S.cours||[]).filter(c=>{const P=calcCours(c.a,c.b,c);if(P.e){perdus++;if(!S.free&&CLON.has(c.id))S.res.b+=COURC.b*CLON.get(c.id)/2;CLON.delete(c.id);return false}CLON.set(c.id,P.L);D.cours.push(P);
    const n=P.seg.length,f=P.seg[0],d=P.seg[n-1];D.coursB.push({A:P.A,B:{},x:f.x,z:f.z,dx:f.dx,dz:f.dz,L:.5},{A:P.B,B:{},x:d.x+d.dx*d.l,z:d.z+d.dz*d.l,dx:-d.dx,dz:-d.dz,L:.5});
    for(const q of[P.A,P.B]){if(q.k==='w')q.o.po.push({a:q.a,o:q.sd});if(q.k==='b'){if(q.s<0)q.o.pr.push({a:q.ang,l:q.l});else q.o.lv[q.l].h[q.s].push([q.p-.65,q.p+.65,0,2.35,1])}}
    for(const s of P.seg)for(let u=0;u<=s.l;u+=.8)for(const v of[-2.3,0,2.3]){const x=cellOf(s.x+s.dx*u-s.dz*v),z=cellOf(s.z+s.dz*u+s.dx*v);if(inMap(x,z))D.pontC.add(idx(x,z))}return true});
  for(const k of CLON.keys())if(!S.cours.some(c=>c.id===k))CLON.delete(k);D.coursPerdues=perdus}
const coursPres=(x,z,y)=>(D.cours||[]).some(P=>{const h=coursSol(P,x,z,COUR_W,-.3);return h!=null&&abs(h-y)<.8});
// plancher trop bas au-dessus de la tête
const coursDur=(x,z,y)=>(D.cours||[]).some(P=>{const h=coursSol(P,x,z,COUR_W+.1,-.1);return h!=null&&h>y+.66&&h-.35<y+1.75});

/* ---------- Dessin ---------- */
// poteaux : par paires, là où rien ne gêne au sol (portes, chemins, eau, constructions)
function pilesCours(P){const out=[];for(const[i,s]of P.seg.entries()){const a=i?0:2.4,b=s.l-(i<P.seg.length-1?0:2.4);if(b<a)continue;const n=max(1,ceil((b-a)/3.4));for(let k=i&&b>a?1:0;k<=n;k++){const u=lerp(a,b,k/n),pts=[-1,1].map(v=>{const q=v*(COUR_W-.14),j=i<P.seg.length-1&&k===n?s.j1:null,x=s.x+s.dx*u+(j?j[0]:-s.dz)*q,z=s.z+s.dz*u+(j?j[1]:s.dx)*q;return[x,z,coursY(s,u)-.3]});
      for(const p of pts){const c=inMap(cellOf(p[0]),cellOf(p[1]))?idx(cellOf(p[0]),cellOf(p[1])):-1;if(c<0||D.occ[c]&&![6,9].includes(D.occ[c])||D.wat[c]||S.cells[c]&ROAD||seuil(p[0],p[1],1.5))continue;out.push(p)}}}return out}
function drawCours(g,P,piles=[]){g.at(0,0,0);const w=COUR_W,n=P.seg.length,UP=(p,y)=>[p[0],y,p[1]];
  const dalle=(a,b,y0,y1,t,v0,v1,c,m)=>g.hex([UP(a(v0),y0),UP(b(v0),y1),UP(b(v1),y1),UP(a(v1),y0),UP(a(v0),y0+t),UP(b(v0),y1+t),UP(b(v1),y1+t),UP(a(v1),y0+t)],c,m,true);
  for(const[i,s]of P.seg.entries()){const sec=u=>v=>[s.x+s.dx*u-s.dz*v,s.z+s.dz*u+s.dx*v],bord=(u,j)=>v=>[s.x+s.dx*u+j[0]*v,s.z+s.dz*u+j[1]*v],mix=(a,b,t)=>v=>{const p=a(v),q=b(v);return[lerp(p[0],q[0],t),lerp(p[1],q[1],t)]};
    const S0=bord(i?0:-.06,s.j0),S1=bord(s.l+(i<n-1?0:.06),s.j1),ua=s.v>0?s.m0:s.l/2,ub=s.v>0?s.l-s.m1:s.l/2,T=[[S0,sec(ua),s.h0,s.h0],[sec(ua),sec(ub),s.h0,s.h1],[sec(ub),S1,s.h1,s.h1]];
    for(const[a,b,y0,y1]of T){const p=a(0),q=b(0),l=hypot(q[0]-p[0],q[1]-p[1]);if(l<.02)continue;const dy=y1-y0,mar=abs(dy)>.05,k=mar?max(1,ceil(abs(dy)/.19)):max(1,round(l/.4));
      // plancher de madriers, ou marches
      for(let e=0;e<k;e++){const c=112+22*hash(e+i*7,l),A=mix(a,b,e/k+(mar?0:.012/l)),B=mix(a,b,(e+1)/k-(mar?0:.012/l)),y=mar?y0+dy*(e+.5)/k:y0;dalle(A,B,y-.08,y-.08,.08,-w,w,[c,c,c],M.wood)}
      const r=mar?.34:.3;for(const v of[-w+.02,w-.16])dalle(a,b,y0-r,y1-r,mar?.3:.22,v,v+.14,NT,M.woodH);
      // garde-corps : planches, lisse et poteaux
      for(const v of[-1,1]){const v0=v<0?-w:w-.07;dalle(a,b,y0-.05,y1-.05,.78,v0,v0+.07,NT,M.wood);const o=v*(w-.035),A=a(o),B=b(o);g.beam(UP(A,y0+.98),UP(B,y1+.98),.11);const e=max(1,round(l/1.6));for(let j=0;j<=e;j++){const c=mix(a,b,j/e)(o),y=lerp(y0,y1,j/e);g.beam([c[0],y-.3,c[1]],[c[0],y+1,c[1]],.11)}}}}
  // corbeaux contre les façades
  const f=P.seg[0],d=P.seg[n-1];for(const[q,x,z,dx,dz,y,l]of[[P.A,f.x,f.z,f.dx,f.dz,P.y0,f.l],[P.B,d.x+d.dx*d.l,d.z+d.dz*d.l,-d.dx,-d.dz,P.y1,d.l]])if(q.k!=='t'||q.o.lv>1)for(const v of[-.74,.74]){const r=min(1.3,l*.45),p=u=>[x+dx*u-dz*v,z+dz*u+dx*v],s=q===P.A?f:d,h=coursY(s,q===P.A?r:s.l-r);g.beam(UP(p(-.1),y-1.9),UP(p(r),h-.34),.17);g.beam(UP(p(-.02),y-2),UP(p(-.02),y-.3),.17)}
  // poteaux et contrefiches
  for(const[x,z,y]of piles){g.beam([x,hAt(x,z)-.6,z],[x,y,z],.24);g.box(x-.22,hAt(x,z)-.4,z-.22,x+.22,hAt(x,z)+.18,z+.22,NT,M.ashlar)}
  for(let i=0;i+1<piles.length;i++){const[a,b]=[piles[i],piles[i+1]],l=hypot(a[0]-b[0],a[1]-b[1]);if(l<2.4&&abs(a[2]-b[2])<.05){g.beam([a[0],a[2]-.12,a[1]],[b[0],b[2]-.12,b[1]],.2);const h=a[2]-hAt(a[0],a[1]);if(h>2.9){g.beam([a[0],a[2]-1,a[1]],[lerp(a[0],b[0],.5),a[2]-.15,lerp(a[1],b[1],.5)],.13);g.beam([b[0],b[2]-1,b[1]],[lerp(a[0],b[0],.5),a[2]-.15,lerp(a[1],b[1],.5)],.13)}}}}
function mkCours(g){for(const P of D.cours||[])drawCours(g,P,P.piles=pilesCours(P))}
// poteaux : obstacles à pied
function obstCours(){for(const P of D.cours||[])for(const[x,z,y]of P.piles||[])poserObst(OBST.bloc,{q:[x-.12,x+.12,z-.12,z+.12],y:hAt(x,z)-1,h:y-hAt(x,z)+.9})}
// vignette : une façade, une courtine et une coursive coudée
function vignetteCours(g){g.box(-8,-1,-6,-3.4,7,1.6,NT,M.rubble);g.box(3.4,-1,-9,5.6,4.6,9,NT,M.ashlar);for(let z=-8;z<8;z+=2)g.box(5.2,4.6,z,5.6,6.1,z+1.2,NT,M.ashlar);const P=chemin({k:'w',nx:1,nz:0,y:3,o:{lv:2}},{k:'w',nx:-1,nz:0,y:4.5,o:{lv:2}},[[-3.4,-1.6],[0,-1.6],[0,3.4],[3.4,3.4]]);drawCours(g,P,[[.84,-.76,2.7],[-.84,-2.44,2.7],[.84,2.56,4.2],[-.84,4.24,4.2]])}

/* ---------- Construction ---------- */
// appuis voisins de q, essayés quand l'endroit visé ne convient pas
function voisinsAppui(q,p){const o=p.f.o;if(q.k==='t')return[];if(q.k==='w')return[2,-2,4,-4,6,-6,8,-8,10,-10].map(d=>q.u*o.l+d).filter(a=>a>=3.95&&a<=o.l-3.95).map(a=>({...q,u:a/o.l}));
  if(o.round){const a0=atan2(q.z-o.cz0,q.x-o.cx0);return[1,-1,2,-2,3,-3,4,-4].map(k=>{const a=facette(a0+k*TAU/16);return{...q,x:o.cx0+cos(a)*o.Rx,z:o.cz0+sin(a)*o.Rx}})}
  const f=pontBat(q.x,q.z),out=[1,-1].map(d=>({...q,l:q.l+d})).filter(e=>e.l>0&&e.l<o.floors.length);for(const s of[0,1,2,3]){const[A,B]=long(o.r,s),c=f&&f.s===s?(s%2?q.z:q.x):clamp(p[s%2?1:0],A+1,B-1);for(const d of[0,2,-2,4,-4]){const v=c+d;if(v>=A+1&&v<=B-1&&(d||!f||f.s!==s))out.push({...q,x:s%2?pan(o.r,s):v,z:s%2?v:pan(o.r,s)})}}return out}
function planCours(t,a,b){const c=choixFacades(t,a,b,'Partez d\'un étage de bâtiment, d\'une muraille ou d\'une tour');if(c.non)return c.non;let{A,B}=c;for(const[q,p]of[[A,a],[B,b]])if(q.k==='b'&&!q.l&&p.f.o.floors.length>1)q.l=1;let P=calcCours(A,B);
  // le premier choix ne passe pas : on garde le plus court des tracés voisins
  if(P.e){let m=null;const essai=(p,q)=>{const Q=calcCours(p,q);if(!Q.e&&(!m||Q.prix<m.P.prix))m={P:Q,A:p,B:q}};for(const q of voisinsAppui(B,b))essai(A,q);for(const p of voisinsAppui(A,a))essai(p,B);if(m)({P,A,B}=m)}
  const l=max(1,P.L||1),dy=P.seg?P.y1-P.y0:0,et=[P.A,P.B].filter(q=>q&&q.k==='b').map(q=>'étage '+q.l).join(' et ');
  return{ok:!P.e,why:P.e,msg:`Coursive de ${round(l)} m`+(et?', '+et:'')+(P.coudes?`, ${P.coudes} coude${P.coudes>1?'s':''}`:'')+(abs(dy)>.3?`, ${dy>0?'monte':'descend'} de ${abs(dy).toFixed(1).replace('.',',')} m`:''),cost:scale(COURC,l),draw:P.seg?g=>drawCours(g,P,pilesCours(P)):null,apply:()=>{S.cours=(S.cours||[]).concat({id:S.nid++,a:A,b:B})}}}
const coursTouche=(x,z,h)=>{for(const P of D.cours||[]){const y=coursSol(P,x,z,1.1,-.2);if(y!=null&&h>y-.4&&h<y+1)return P.c}return null};
// depuis la fiche d'un bâtiment : la coursive part de lui
function coursDepuis(o){setTool(TABS.chateau[1].find(t=>t.k==='cours'));const b=chef(o);pontA=Object.assign([b.cx,b.cz],{f:{k:'b',o:b,h:yOf(b,b.floors.length-1)+1.5}});tip("Touchez la muraille, la tour ou le bâtiment à rejoindre")}
