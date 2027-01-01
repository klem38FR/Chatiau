"use strict";
/* Ponts relevables en bois : relient deux façades en hauteur (courtine, palissade, tour, étage d'un bâtiment).
   S.ponts : {id, a, b, haut}. a et b sont les appuis : {k:'w',id,u} muraille (u : fraction de la longueur),
   {k:'t',id} tour, {k:'b',x,z,l} point de la façade d'un bâtiment et niveau. haut : 1 si le pont est relevé.
   derivePonts calcule D.ponts : point de départ, direction, portée, hauteurs. Un pont qui perd un appui est retiré. */
const PONT_MIN=2.5,PONT_MAX=16,PONT_L=.95,PONT_LEVE=1.36,PONT_PENTE=.35,PONTC={b:6,o:1};
const PT=new Map,PLON=new Map; // ouverture animée (0 baissé, 1 relevé) et dernière portée connue
const pontBat=(x,z)=>{for(const b of S.blocks){if(b.round){if(abs(hypot(x-b.cx0,z-b.cz0)-b.Rx)<.4)return{b,s:-1};continue}for(let s=0;s<4;s++){const[A,B]=long(b.r,s),p=s%2?z:x;if(abs((s%2?x:z)-pan(b.r,s))<.1&&p>A+.9&&p<B-.9&&!b.ct.some(c=>c[1]===s&&meme(c[0],b)))return{b,s}}}return null};
const rondDe=b=>{const r=b.r;b.cx0=(r.x0+r.x1)/2;b.cz0=(r.z0+r.z1)/2;b.Rx=min(r.x1-r.x0,r.z1-r.z0)/2-.25};
const angEsc=b=>atan2(b.es.z-b.cz0,b.es.x-b.cx0);
const facette=a=>round(a/TAU*KN)/KN*TAU;
// position approchée d'un appui, sans connaître l'autre
function appui0(q){if(q.k==='w'){const s=D.segs.find(s=>s.w.id===q.id);return s?onSeg(s,q.u*s.l):null}if(q.k==='t'){const t=tw(q.id);return t?[t.x,t.z]:null}return[q.x,q.z]}
// appui exact, tourné vers le point O : bord de la façade, normale, hauteur du plancher
function appui(q,O){
  if(q.k==='w'){const s=D.segs.find(s=>s.w.id===q.id),a=q.u*s.l,o=along(s,O[0],O[1])[1]>=0?1:-1,e=1.15+(o===s.out&&s.w.lv===3?.55:0),c=onSeg(s,a,o*e);return{k:'w',o:s,a,sd:o,x:c[0],z:c[1],nx:-s.dz*o,nz:s.dx*o,y:wallTop(s,a)}}
  if(q.k==='t'){const t=tw(q.id),e=t.lv<2?2.72:t.lv===3?3.6:t.sq?3.02:3.22,dx=O[0]-t.x,dz=O[1]-t.z,l=hypot(dx,dz)||1;if(!t.sq&&t.lv>1)return{k:'t',o:t,x:t.x+dx/l*e,z:t.z+dz/l*e,nx:dx/l,nz:dz/l,y:t.deck};
    const h=abs(dx)>=abs(dz),nx=h?sign0(dx):0,nz=h?0:sign0(dz),g=clamp(h?dz:dx,-1.1,1.1);return{k:'t',o:t,x:t.x+(h?nx*e:g),z:t.z+(h?g:nz*e),nx,nz,y:t.deck}}
  const f=pontBat(q.x,q.z);if(!f)return null;const{b,s}=f;if(s<0){const a=facette(atan2(q.z-b.cz0,q.x-b.cx0));return{k:'b',o:b,s,ang:a,l:q.l,x:b.cx0+cos(a)*b.Rx,z:b.cz0+sin(a)*b.Rx,nx:cos(a),nz:sin(a),y:yOf(b,q.l)}}
  return{k:'b',o:b,s,p:s%2?q.z:q.x,l:q.l,x:q.x,z:q.z,nx:SDIR[s][0],nz:SDIR[s][1],y:yOf(b,q.l)}}
const pontY=(P,u)=>lerp(P.y0,P.y1,clamp(u/P.L,0,1)),pontLoc=(P,x,z)=>{const px=x-P.x,pz=z-P.z;return[px*P.dx+pz*P.dz,-px*P.dz+pz*P.dx]};
// géométrie d'un pont entre deux appuis ; e : raison d'un refus
function calcPont(qa,qb,moi){const a0=appui0(qa),b0=appui0(qb);if(!a0||!b0)return{e:'Appui disparu'};let A=appui(qa,b0);if(!A)return{e:'Appui disparu'};const B=appui(qb,[A.x,A.z]);if(!B)return{e:'Appui disparu'};A=appui(qa,[B.x,B.z]);
  const dx=B.x-A.x,dz=B.z-A.z,d=hypot(dx,dz)||1,g=.2,P={A,B,dx:dx/d,dz:dz/d,x:A.x+dx/d*g,z:A.z+dz/d*g,L:d-2*g,y0:A.y+.05,y1:B.y+.05};P.dbl=P.L>7.5;P.e=pontRefus(P,moi);return P}
// un appui impossible, quel que soit l'ouvrage (pont ou coursive) ; moi : ouvrage déjà bâti
function refusAppui(q,moi){
  if(q.k==='w'){const s=q.o;if(q.a<3.9||q.a>s.l-3.9)return"Trop près d'une tour : reliez plutôt la tour elle-même";if(s.g!=null&&abs(q.a-s.g)<GO+GR+1.2)return'Trop près du châtelet'}
    if(q.k==='b'){const b=q.o;if(q.l>=b.floors.length||!shut(b,q.l))return'Cet étage n\'existe pas ou est ouvert sur arcades';if(q.s<0){if(b.es&&abs(angd(q.ang,angEsc(b)))<.6)return"L'escalier du donjon gêne : visez un autre côté";return''}
      if(b.ct.some(c=>c[1]===q.s&&shut(c[0],q.l)&&q.p>c[2]-.9&&q.p<c[3]+.9))return'La pièce voisine bouche cette façade';if(b.vis&&b.sc!=null&&CSIDE[b.sc].includes(q.s)){const[a,e]=long(b.r,q.s);if(lowEnd(b.sc,q.s)?q.p-a<2.9:e-q.p<2.9)return"L'escalier gêne de ce côté"}
      if(!moi&&gene(b,q.s,q.p))return"L'escalier gêne de ce côté";if((D.links||[]).some(k=>k.b===b&&k.k===q.s&&k.L===q.l&&abs(k.p-q.p)<1.7))return'Une porte donne déjà sur la muraille ici'}
  return''}
const HTOIT={eglise:24,moulin:14};
function pontRefus(P,moi){const{A,B,L}=P;if(A.o===B.o||A.k==='b'&&B.k==='b'&&meme(A.o,B.o))return"Reliez deux façades différentes";if(L<PONT_MIN)return'Façades trop proches : 3 m au moins';if(L>PONT_MAX)return`Trop long : ${PONT_MAX} m au plus, ici ${round(L)} m`;
  const biais=q=>q.s<0?.58:.7;if(A.nx*P.dx+A.nz*P.dz<biais(A)||-(B.nx*P.dx+B.nz*P.dz)<biais(B))return'Trop en biais : les deux façades doivent se faire face';
  const ea=refusAppui(A,moi)||refusAppui(B,moi);if(ea)return ea;
  const dy=abs(P.y1-P.y0);if(dy/L>PONT_PENTE)return`Trop de dénivelé : ${dy.toFixed(1).replace('.',',')} m d'écart`;
  for(const q of D.ponts||[])if(q.p!==moi){for(const a of[A,B])for(const b of[q.A,q.B])if(a.o===b.o&&hypot(a.x-b.x,a.z-b.z)<3)return"Trop près d'un autre pont";const E=(R,u)=>({x:R.x+R.dx*u,z:R.z+R.dz*u});if(cross(E(P,0),E(P,L),E(q,0),E(q,q.L))&&abs(pontY(P,L/2)-pontY(q,q.L/2))<4)return'Croise un autre pont'}
  for(let u=.2;u<=L;u+=.4)for(const v of[-1.2,0,1.2]){const x=P.x+P.dx*u-P.dz*v,z=P.z+P.dz*u+P.dx*v,y=pontY(P,u),pres=min(u,L-u)<1.8;if(!inMap(cellOf(x),cellOf(z)))return'Hors du domaine';if((D.cours||[]).some(Q=>{const h=coursSol(Q,x,z,COUR_W,.3);return h!=null&&abs(h-y)<3}))return'Une coursive gêne le passage';if(hAt(x,z)>y-1)return"Trop près du sol : il faut plus de hauteur, un étage par exemple";
    for(const t of S.towers)if(t!==A.o&&t!==B.o&&hypot(t.x-x,t.z-z)<3.9&&t.deck+(t.lv===3?8:2.5)>y-.6)return'Une tour gêne le passage';
    for(const s of D.segs)if(!(pres&&(s===A.o||s===B.o))&&segDist(s,x,z)<1.6&&topLine(s,along(s,x,z)[0])+2>y-.5)return'Une muraille gêne le passage';
    const o=D.own[idx(cellOf(x),cellOf(z))];if(!o)continue;if(o.floors&&(o!==A.o&&o!==B.o||!pres)){const r=o.r;if((o.round?hypot(x-o.cx0,z-o.cz0)<o.Rx:x>r.x0&&x<r.x1&&z>r.z0&&z<r.z1)&&yOf(o,o.floors.length)+(o.keep?3:min(o.w,o.d)*1.45)>y-.5)return'Un bâtiment gêne le passage'}if(o.k&&DOM[o.k]&&!DOM[o.k].zone&&o.y+(HTOIT[o.k]||8)>y-.5)return'Un bâtiment gêne le passage'}
  return''}
// appelé pendant derivePassages : appuis, portes des façades, parapets ouverts
function derivePonts(){D.ponts=[];D.pontC=new Set;let perdus=0;for(const s of D.segs)s.po=[];for(const b of S.blocks){b.pr=[];if(b.round)rondDe(b)}
  S.ponts=(S.ponts||[]).filter(p=>{const P=calcPont(p.a,p.b,p);if(P.e){perdus++;PT.delete(p.id);if(!S.free&&PLON.has(p.id))S.res.b+=PONTC.b*PLON.get(p.id)/2;PLON.delete(p.id);return false}P.p=p;PLON.set(p.id,P.L);if(!PT.has(p.id))PT.set(p.id,p.haut?1:0);D.ponts.push(P);
    for(const q of[P.A,P.B]){if(q.k==='w')q.o.po.push({a:q.a,o:q.sd});if(q.k==='b'){if(q.s<0)q.o.pr.push({a:q.ang,l:q.l});else q.o.lv[q.l].h[q.s].push([q.p-.65,q.p+.65,0,2.35,1])}}
    for(let u=0;u<=P.L;u+=.8)for(const v of[-2.5,0,2.5]){const x=cellOf(P.x+P.dx*u-P.dz*v),z=cellOf(P.z+P.dz*u+P.dx*v);if(inMap(x,z))D.pontC.add(idx(x,z))}return true});
  for(const M of[PT,PLON])for(const k of M.keys())if(!S.ponts.some(p=>p.id===k))M.delete(k);D.pontsPerdus=perdus}
// une tour insérée dans une muraille partage aussi ses ponts et ses coursives
function scindePonts(w,n,a,l){for(const p of[...S.ponts||[],...S.cours||[]])for(const q of[p.a,p.b])if(q.k==='w'&&q.id===w.id){const d=q.u*l;if(d>a){q.id=n.id;q.u=(d-a)/(l-a)}else q.u=d/a}}
// parapet ouvert devant un pont
const troue=(s,a,b)=>(s.po||[]).some(q=>q.o===s.out&&a<q.a+1.3&&b>q.a-1.3);
const dirsPont=t=>[...D.ponts||[],...D.coursB||[]].flatMap(P=>[P.A,P.B].filter(q=>q.o===t).map(q=>atan2(q.z-t.z,q.x-t.x)));
// plancher à pied : seuils fixes, et tablier quand il est baissé
function pontSol(P,x,z){const[u,v]=pontLoc(P,x,z);if(abs(v)>PONT_L||u<-1.3||u>P.L+1.3)return null;return PT.get(P.p.id)>.01&&u>.3&&u<P.L-.3?null:pontY(P,u)}
const surPont=(P,x,z,y)=>{const[u,v]=pontLoc(P,x,z);return u>.3&&u<P.L-.3&&abs(v)<1.3&&abs(pontY(P,u)-y)<1.2};
// manœuvre du pont depuis l'une de ses extrémités
function pontPres(x,z,y){for(const P of D.ponts||[]){const[u,v]=pontLoc(P,x,z),g=q=>q.k==='t'?1.7:2.4;if(abs(v)<1.5&&(u<=.3&&u>-g(P.A)&&abs(y-P.y0)<1||u>=P.L-.3&&u<P.L+g(P.B)&&abs(y-P.y1)<1))return P}return null}
function manoeuvre(p,note){if(note){undo.push(ser());if(undo.length>60)undo.shift();redo=[]}p.haut=p.haut?0:1;dirty=true;hud();inspect()}

/* ---------- Dessin ---------- */
function drawPont(g,P,t){const th=t*t*(3-2*t),n=P.dbl?2:1,w=1.12;g.at(P.x,0,P.z,atan2(-P.dz,P.dx));
  for(let i=0;i<2;i++){const m=i?-1:1,X0=i?P.L:0,y=i?P.y1:P.y0,q=i?P.B:P.A,pt=(u,h,v)=>[X0+m*u,y+h,m*v],cs=max(.3,abs(q.nx*P.dx+q.nz*P.dz)),bi=w*sqrt(max(0,1-cs*cs))/cs;
    // seuil fixe, posé sur la façade, et ses corbeaux
    const F=(u0,u1,h0,h1,v0,v1,c,mt)=>{const a=pt(u0,h0,v0),b=pt(u1,h1,v1);g.box(min(a[0],b[0]),a[1],min(a[2],b[2]),max(a[0],b[0]),b[1],max(a[2],b[2]),c,mt,true)};F(-.32-bi,.02,-.16,0,-w,w,NT,M.woodH);
    if(q.k!=='t'||q.o.lv>1)for(const v of[-.78,.78])g.beam(pt(-.25,-1.7,v),pt(.75,-.42,v),.2);
    if(i<n){const L=(P.dbl?P.L/2-.015:P.L)/cos(atan2(P.y1-P.y0,P.L)),a=lerp(atan2(i?P.y0-P.y1:P.y1-P.y0,P.L),PONT_LEVE,th),C=cos(a),Z=sin(a),R=(u,h,v)=>pt(u*C-h*Z,u*Z+h*C,v),bloc=(u0,u1,h0,h1,v0,v1,c,mt)=>g.hex([R(u0,h0,v0),R(u1,h0,v0),R(u1,h0,v1),R(u0,h0,v1),R(u0,h1,v0),R(u1,h1,v0),R(u1,h1,v1),R(u0,h1,v1)],c,mt,true);
      // tablier : madriers en travers sur deux longerons
      const k=max(4,round(L/.42));for(let j=0;j<k;j++){const s=118+20*hash(j,i+3);bloc(j*L/k+.012,(j+1)*L/k-.012,-.09,.012*hash(i,j),-w,w,[s,s,s],M.wood)}
      for(const v of[-.78,.78])g.beam(R(0,-.2,v),R(L,-.2,v),.22);for(const f of[.06,.5,.97])g.beam(R(L*f,-.36,-1),R(L*f,-.36,1),.14);for(const f of[.12,.9])bloc(L*f-.05,L*f+.05,.012,.03,-w-.01,w+.01,C0F,M.metal);
      // garde-corps
      const e=max(1,round(L/1.9));for(const v of[-1.05,1.05]){for(let j=0;j<=e;j++){const u=lerp(.45,L-.12,j/e);g.beam(R(u,-.15,v),R(u,.98,v),.1)}g.beam(R(.45,.95,v),R(L-.12,.95,v),.09);g.beam(R(.45,.5,v),R(L-.12,.5,v),.06)}
      // portique et chaînes
      const por=q.k==='w'||q.k==='t'&&q.o.lv===2,H=por?2.95:q.k==='b'?3.1:2.1,f=min(L*.82,4.6);if(por){for(const v of[-1.32,1.32]){g.beam(pt(-.2,-1.1,v),pt(-.2,3.15,v),.24);g.beam(pt(-.2,2.2,v),pt(-.2,3,v*.45),.13)}g.beam(pt(-.2,3.05,-1.65),pt(-.2,3.05,1.65),.26)}
      for(const v of[-1.17,1.17]){g.beam(pt(por?-.1:-.15,H,v),R(f,.02,v),.05,C0F,M.metal);if(!por)g.cb(pt(-.1,0,0)[0],y+H-.12,m*v,.24,.24,.24,C0F,M.metal,true)}}}
  g.at(0,0,0)}
const C0F=[72,74,80];
function mkPonts(){const g=new Geo(2048);for(const P of D.ponts||[])drawPont(g,P,PT.get(P.p.id)||0);mesh.ponts.set(g);shSV=null}
const sobre=matchMedia('(prefers-reduced-motion:reduce)');
function animePonts(dt){let mv=false;for(const P of D.ponts||[]){const c=P.p.haut?1:0,v=PT.get(P.p.id);if(v===c)continue;mv=true;PT.set(P.p.id,sobre.matches?c:c>v?min(1,v+dt/2.2):max(0,v-dt/1.8))}if(mv)mkPonts()}
// vignette : deux courtines et un pont entrouvert
function vignettePont(g){for(const x of[-5.4,3.2]){g.box(x,-1,-9,x+2.2,4,9,NT,M.ashlar);const o=x<0?x-.02:x+1.8;for(let z=-8;z<8;z+=2)g.box(o,4,z,o+.42,5.5,z+1.2,NT,M.ashlar)}const q={k:'w',nx:1,nz:0};drawPont(g,{x:-3,z:0,dx:1,dz:0,L:6,y0:4.05,y1:4.05,dbl:false,A:q,B:{...q,nx:-1}},.3)}

/* ---------- Construction ---------- */
let pontA=null;
// façade sous le curseur : p.f = {k, o, h}
function viseFacade(px,py){for(let h=70;h>-4;h-=.25){const[x,z]=pick(px,py,h),cx=cellOf(x),cz=cellOf(z);if(!inMap(cx,cz))continue;const R=(k,o)=>Object.assign([x,z],{f:{k,o,h}});
    for(const t of S.towers)if(h<t.deck+1.6&&h>t.y-2&&hypot(t.x-x,t.z-z)<3.4)return R('t',t);for(const s of D.segs)if(segDist(s,x,z)<1.5&&h<topLine(s,along(s,x,z)[0])+1.5)return R('w',s);
    const o=D.own[idx(cx,cz)];if(o&&o.floors&&h<yOf(o,min(o.floors.length,cut+1))+(cut>3?.8:-.6)&&h>o.y-.5)return R('b',o);if(hAt(x,z)>=h)break}return pickT(px,py)}
// appui choisi dans la façade visée, au plus droit vers O (point [x,z], normale n) ; y : hauteur à rejoindre
function choixAppui(p,O,n,y){const{k,o,h}=p.f;if(k==='t')return{k,id:o.id};const colle=(v,l)=>{let b=v,d=2.6;for(const c of l)if(c!=null&&abs(c-v)<d){d=abs(c-v);b=c}return b};
  if(k==='w'){const dn=n?-n[0]*o.dz+n[1]*o.dx:0,[a0,o0]=along(o,O[0],O[1]),a=clamp(colle(along(o,p[0],p[1])[0],[a0,abs(dn)>.75?a0-o0/dn*(n[0]*o.dx+n[1]*o.dz):null]),3.95,o.l-3.95);return{k,id:o.w.id,u:a/o.l}}
  const nv=range(o.floors.length).filter(l=>shut(o,l)),l=nv.reduce((a,b)=>abs(yOf(o,b)-y)<abs(yOf(o,a)-y)?b:a,nv[0]??0);if(o.round){rondDe(o);const v=atan2(O[1]-o.cz0,O[0]-o.cx0),e=o.es?angd(v,angEsc(o)):9,a=facette(abs(e)<.7?v-e+(e<0?-.72:.72):v);return{k,x:o.cx0+cos(a)*o.Rx,z:o.cz0+sin(a)*o.Rx,l}}
  const r=o.r,ds=[r.z0-O[1],O[0]-r.x1,O[1]-r.z1,r.x0-O[0]],s=ds.indexOf(max(...ds)),[A,B]=long(r,s),v=s%2?1:0,c=n&&abs(n[1-v])>.7?O[v]+n[v]/n[1-v]*(pan(r,s)-O[1-v]):null,q=clamp(colle(p[v],[O[v],c]),A+1,B-1);return{k,x:s%2?pan(r,s):q,z:s%2?q:pan(r,s),l}}
const planche=(p)=>p.f.k==='w'?wallTop(p.f.o,along(p.f.o,p[0],p[1])[0]):p.f.k==='t'?p.f.o.deck:null;
// appuis A et B choisis d'après les points visés a et b ; non : rien à relier pour l'instant
function choixFacades(t,a,b,partir){const non=(why,draw)=>({ok:false,why,cost:{},draw}),mire=p=>g=>{const y=(planche(p)??p.f.h)+.4;g.at(0,0,0);g.box(p[0]-1.1,y-.5,p[1]-1.1,p[0]+1.1,y,p[1]+1.1,NT,M.wood)};
  if(!a.f)return{non:non(partir)};if(a===b)return{non:{...non(t.h,mire(a)),neutre:1}};if(!b.f)return{non:{...non("Rejoignez la façade d'en face",mire(a)),neutre:1}};if(a.f.o===b.f.o)return{non:{...non("Rejoignez une autre façade",mire(a)),neutre:1}};
  const ya=planche(a),yb=planche(b),A=choixAppui(a,b,null,yb??a.f.h-FLOOR*.4),A1=appui(A,b),y=A1?A1.y:ya??0,B=choixAppui(b,A1?[A1.x,A1.z]:a,A1&&A.k!=='t'?[A1.nx,A1.nz]:null,y);return{A,B}}
function planPont(t,a,b){const c=choixFacades(t,a,b,'Partez du haut d\'une muraille, d\'une tour ou d\'un bâtiment');if(c.non)return c.non;const{A,B}=c,P=calcPont(A,B),l=max(1,P.L||1);
  return{ok:!P.e,why:P.e,msg:`Pont de ${round(l)} m, ${P.dbl?'deux volées':'une volée'}`,cost:scale(PONTC,l),draw:P.A?g=>drawPont(g,P,0):null,apply:()=>{S.ponts=(S.ponts||[]).concat({id:S.nid++,a:A,b:B,haut:0})}}}
// pont touché, baissé ou relevé
function pontTouche(x,z,h){for(const P of D.ponts||[]){const[u,v]=pontLoc(P,x,z);if(abs(v)>1.3)continue;if(P.p.haut){const l=(P.dbl?P.L/2:P.L),f=(q,y)=>q>-.4&&q<2&&h>y-.3&&h<y+l;if(f(u,P.y0)||P.dbl&&f(P.L-u,P.y1))return P.p}else if(u>.2&&u<P.L-.2&&abs(h-pontY(P,u))<.5)return P.p}return null}
