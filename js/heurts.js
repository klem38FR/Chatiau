"use strict";
/* Heurts : raccords des remparts aux tours et collisions à pied, calées sur les modèles réellement dessinés.
   Un modèle posé devient un obstacle par sa silhouette au sol (masque), relevée à la hauteur du corps. */

/* ---------- Tours et chemin de ronde ---------- */
const PENTE_R=1/1.3,PENTE_MAX=1.1; // pente des marches du chemin de ronde : ordinaire, et la plus raide admise
const carree=t=>t.lv<2||!!t.sq;
// bord de la plate-forme, et face intérieure de son parapet, comptés depuis le centre
const bordPlate=t=>t.lv<2?2.7:t.sq?(t.lv===3?3.6:3.05):t.lv===3?3.65:3.27,parTour=t=>t.lv<2?2.57:t.sq?(t.lv===3?3.15:2.6):t.lv===3?3.22:2.8;
const distTour=(t,x,z)=>carree(t)?max(abs(x-t.x),abs(z-t.z)):hypot(x-t.x,z-t.z);
// distance à laquelle le chemin de ronde parti dans la direction (dx,dz) quitte la plate-forme, angles compris
function sortieTour(t,dx,dz){const h=bordPlate(t);if(!carree(t))return h;let m=0;for(const o of[-.95,0,.95]){const e=(d,v)=>abs(d)<1e-6?99:(h-sign0(d)*v)/abs(d);m=max(m,min(e(dx,-dz*o),e(dz,dx*o)))}return m}
// départs des rampes et hauteur des tours : deux plates-formes voisines restent reliées par des marches praticables
function raccorderTours(){for(const s of D.segs){s.ra=sortieTour(s.A,s.dx,s.dz);s.rb=sortieTour(s.B,-s.dx,-s.dz)}
  for(let k=0;k<S.towers.length+1;k++){let bouge=false;for(const s of D.segs){const e=PENTE_MAX*max(0,s.l-s.ra-s.rb),[h,b]=s.A.deck>s.B.deck?[s.A,s.B]:[s.B,s.A];if(h.deck-b.deck>e+.01){b.deck=h.deck-e;bouge=true}}if(!bouge)break}
  for(const s of D.segs)s.ev=largeurChatelet(s);
  for(const s of D.segs)s.pt=max(PENTE_R,abs(s.A.deck-s.B.deck)/max(.1,s.l-s.ra-s.rb))}
// derrière les tours du châtelet, le chemin de ronde s'élargit côté cour, en encorbellement : débord à la distance a
const ELARG=1.3;
function elargi(s,a,e=s.ev){if(!e)return 0;const d=abs(a-s.g),f=max(smooth(3.2,1.2,abs(d-GO)),d<GO?.65:0);return e*f*smooth(s.ra,s.ra+1,a)*smooth(s.l-s.rb,s.l-s.rb-1,a)}
// le débord se réduit si un bâtiment occupe déjà la place
function largeurChatelet(s){if(s.g==null||s.w.lv<2)return 0;const R=[...S.blocks,...S.dom.filter(o=>!DOM[o.k].zone)].map(rectOf);
  for(const e of[ELARG,1,.7,.4]){let ok=true;for(let a=s.g-7;a<=s.g+7&&ok;a+=.5)for(let v=1.2;v<1.5+elargi(s,a,e)&&ok;v+=.3){const[x,z]=onSeg(s,a,-s.out*v);ok=!R.some(r=>x>r.x0&&x<r.x1&&z>r.z0&&z<r.z1)}if(ok)return e}return 0}
// bord du chemin de ronde côté cour : débord du châtelet sur corbeaux, et couvertine qui en suit la courbe
function drawRive(g,s){const o=s.out,W=1.12,m=M.ashlar,a=TR-.25,b=s.l-a,Y=u=>topLine(s,u),c=s.ev?max(a,s.g-7):b,d=s.ev?min(b,s.g+7):b;
  const hex=(u,v,q,r,bas,haut,t)=>{const P=y=>{const p=[[u,y(u),-o*r(u)],[v,y(v),-o*r(v)],[v,y(v),-o*q(v)],[u,y(u),-o*q(u)]];return o>0?p:p.reverse()};g.hex([...P(k=>Y(k)+bas),...P(k=>Y(k)+haut)],t,m,true)};
  const suite=(p,q,pas)=>{const n=ceil((q-p)/pas);for(let k=0;k<n;k++){const u=lerp(p,q,k/n),v=lerp(p,q,(k+1)/n),e=x=>W+elargi(s,x);if(max(e(u),e(v))>W+.02)hex(u,v,()=>W-.05,e,-.34,0,NT);hex(u,v,x=>e(x)-.25,x=>e(x)+.08,-.02,.12,[136,134,128])}};
  suite(a,c,2.5);if(s.ev){suite(c,d,.35);suite(d,b,2.5);const n=round((d-c)/.95);for(let k=0;k<=n;k++){const u=lerp(c,d,k/n),e=elargi(s,u);if(e>.2)for(let j=0;j<3;j++){const v=-o*(W-.1),w=-o*(W+e*(j+1)/3.3),y=Y(u)-1.2+j*.29;g.box(u-.17,y,min(v,w),u+.17,y+.3,max(v,w),NT,m,true)}}}}
// un angle de bâtiment qui mordrait sur le chemin de ronde d'une muraille en biais
const angleSurRonde=o=>{const r=rectOf(o);return D.segs.some(s=>[[r.x0,r.z0],[r.x1,r.z0],[r.x1,r.z1],[r.x0,r.z1]].some(p=>segDist(s,...p)<1.45))};
// limite extérieure du marcheur, le long du parapet
const limPar=s=>s.w.lv<2?.46:s.w.lv===3?1:.48;
const ouvertPont=(s,a)=>(s.po||[]).some(q=>q.o===s.out&&abs(q.a-a)<.95);
// débouché d'une courtine ou d'un pont sur une plate-forme
function debouche(t,x,z){for(const s of D.segs)if(s.A===t||s.B===t){const[a,o]=along(s,x,z),q=o*s.out;if((s.A===t?a:s.l-a)>0&&q>-.72&&q<min(.72,limPar(s)))return true}for(const P of[...D.ponts||[],...D.coursB||[]])if(P.A.o===t||P.B.o===t){const[u,v]=pontLoc(P,x,z);if(abs(v)<.85&&u>-2.2&&u<P.L+2.2)return true}return false}
function tourDure(t,x,z,y){const d=distTour(t,x,z);if(d>4.4)return false;
  if(y>t.deck-.95){if(y>t.deck+1.3)return false;if(t.lv>1&&d<.34)return true;if(d>parTour(t)-.2&&d<bordPlate(t)+.3&&!debouche(t,x,z))return true;
    if(t.lv<2||t.lv===3&&t.sq){const p=t.lv<2?1.75:2.35;return max(abs(abs(x-t.x)-p),abs(abs(z-t.z)-p))<.28}
    return t.lv===3&&poteaux(t).some(a=>hypot(x-t.x-cos(a)*2.55,z-t.z-sin(a)*2.55)<.28)}
  if(t.lv<2)return d<2.5;const r=hypot(x-t.x,z-t.z);if(r<TI-.28){if(r<.34)return true;const h=helix(x,z,t.x,t.z,TI,t.dr+.55,1,t.pit)+t.y+.22;for(let k=0;k<5;k++){const m=h+k*t.pit;if(m<t.deck&&m>y+.66&&m<y+1.85)return true}return false} // sous la volée : pas la hauteur d'un homme
  const pied=u=>1-clamp((y+.4-t.y+u)/(u+1.8),0,1);if(d>(t.sq?3.17+.75*pied(3):max(TR+.25,TR+.2+.85*pied(3.5))))return false;
  return!(y<t.y+.9&&cos(atan2(z-t.z,x-t.x)-t.dr)>0&&abs(sin(atan2(z-t.z,x-t.x)-t.dr))*r<.34)}
// poteaux du toit d'une tour ronde, hors des passages
const poteaux=t=>range(8).map(k=>k/8*TAU+.2).filter(a=>!debouche(t,t.x+cos(a)*2.55,t.z+sin(a)*2.55)&&![-.3,.3].some(e=>debouche(t,t.x+cos(a+e*.6)*2.55,t.z+sin(a+e*.6)*2.55)));
function murDur(s,x,z,y){const[a,o]=along(s,x,z);if(abs(o)>5.5||a<2.7||a>s.l-2.7)return false;const q=o*s.out,top=topLine(s,a),T=wallTop(s,a),lv=s.w.lv;
  if(s.g!=null&&lv>1&&y<top+2.4){const d=min(hypot(a-s.g-GO,q-GC),hypot(a-s.g+GO,q-GC));if(d<GR+.22+.6*(1-clamp((y+.4-s.gy+3)/4.6,0,1)))return true}
  if(y>T-.7)return y<T+1.3&&q>limPar(s)&&q<limPar(s)+1&&!ouvertPont(s,a);
  if(s.g!=null&&s.w.open!==false&&abs(a-s.g)<1.27&&y<s.gy+2)return false;
  if(lv<2&&y<top-2.2){if(q>.45&&q<1.25)return true;const R=TR-.65,n=ceil((s.l-2*TR+.5)/2.4),w=(s.l-2*R)/n,k=round((a-R)/w),u=R+k*w;return abs(a-u)<.3&&abs(q+.9)<.3&&!(s.g!=null&&abs(u-s.g)<1.9)}
  return q>-1.38&&q<1.34+(lv>1?.85*(1-clamp((y+2-hAt(x,z))/3.1,0,1)):0)}
// marches du chemin de ronde, sur toute sa largeur : montée vers les tours et paliers des portes de bâtiments
function drawMarches(g,s){const o=s.out,lv=s.w.lv,e=lv<2?-1.05:-1.12,f=lv<2?.62:lv===3?1.27:1.12,z0=min(o*e,o*f),z1=max(o*e,o*f),B=u=>topLine(s,u),r=t=>carree(t)?1.7:.35,a=s.ra-r(s.A),L=s.l-s.rb+r(s.B)-a;if(L<.05)return;
  const n=max(1,ceil(L/(.2/s.pt))),p=L/n;let d=null;const pose=()=>{if(d)g.box(d.u,min(B(d.u),B(d.v))-(lv<2?.12:.4),z0,d.v,d.y,z1,NT,lv<2?M.woodH:M.paving,lv<2);d=null};
  for(let k=0;k<n;k++){const u=a+k*p,v=u+p,c=u+p/2,y=wallTop(s,c)-(c<s.ra||c>s.l-s.rb?.012:0);if(y<B(c)+.05){pose();continue}if(d&&abs(d.y-y)<.01)d.v=v;else{pose();d={u,v,y}}}pose()}

/* ---------- Obstacles ---------- */
const PASM=.125,MASQ=new Map,OBST={dom:new Map,bloc:new Map,nat:new Map};let releve=null; // releve : liste en cours pendant le dessin des bâtiments
// cases de 12 cm touchées par un modèle entre les hauteurs lo et hi (repère du modèle)
function masque(n,lo,hi){lo=round(lo*4)/4;hi=max(lo+.25,round(hi*4)/4);const cle=n+'|'+lo+'|'+hi;let m=MASQ.get(cle);if(m!==undefined)return m;m=null;const k=KIT[n],pts=[];
  if(k&&KD)for(let i=k[0];i<k[0]+k[1];i+=3){if(KD.u[i*14+13]===M.leaf)continue;let p=[0,1,2].map(j=>[0,1,2].map(c=>KD.s[(i+j)*7+c]*.001));
    for(const[h,sg]of[[lo,1],[hi,-1]]){const q=[];for(let j=0;j<p.length;j++){const a=p[j],b=p[(j+1)%p.length],da=(a[1]-h)*sg,db=(b[1]-h)*sg;if(da>=0)q.push(a);if(da*db<0){const t=da/(da-db);q.push(a.map((v,c)=>v+(b[c]-v)*t))}}p=q;if(!p.length)break}
    for(let j=1;j+1<p.length;j++){const[a,b,c]=[p[0],p[j],p[j+1]],L=max(hypot(b[0]-a[0],b[2]-a[2]),hypot(c[0]-a[0],c[2]-a[2]),hypot(c[0]-b[0],c[2]-b[2])),e=max(1,ceil(L/(PASM*.8)));for(let u=0;u<=e;u++)for(let v=0;v<=e-u;v++)pts.push(a[0]+(b[0]-a[0])*u/e+(c[0]-a[0])*v/e,a[2]+(b[2]-a[2])*u/e+(c[2]-a[2])*v/e)}}
  if(pts.length){let x0=99,x1=-99,z0=99,z1=-99;for(let i=0;i<pts.length;i+=2){x0=min(x0,pts[i]);x1=max(x1,pts[i]);z0=min(z0,pts[i+1]);z1=max(z1,pts[i+1])}const w=floor((x1-x0)/PASM)+1,d=floor((z1-z0)/PASM)+1,c=new Uint8Array(w*d);for(let i=0;i<pts.length;i+=2)c[floor((pts[i+1]-z0)/PASM)*w+floor((pts[i]-x0)/PASM)]=1;m={x0,z0,w,d,c}}
  MASQ.set(cle,m);return m}
const ETEN={};function etendue(n){if(ETEN[n]!=null)return ETEN[n];const k=KIT[n];let r=0;if(k&&KD)for(let i=k[0];i<k[0]+k[1];i++)if(KD.u[i*14+13]!==M.leaf)r=max(r,hypot(KD.s[i*7],KD.s[i*7+2])*.001);return ETEN[n]=r}
// o : {n, x, y, z, a (lacet), s (échelles)} pour un modèle, {q:[x0,x1,z0,z1], y, h} pour une cloison
function poserObst(l,o){const r=o.q?0:etendue(o.n)*max(o.s[0],o.s[2])+.3,q=o.q||[o.x-r,o.x+r,o.z-r,o.z+r];for(let j=cellOf(q[2]-.3);j<=cellOf(q[3]+.3);j++)for(let i=cellOf(q[0]-.3);i<=cellOf(q[1]+.3);i++)if(inMap(i,j)){const c=idx(i,j);let t=l.get(c);if(!t)l.set(c,t=[]);t.push(o)}}
function touche1(o,x,z,y,bas,r){if(o.q)return y<o.y+o.h&&y+1.7>o.y&&x>o.q[0]-r&&x<o.q[1]+r&&z>o.q[2]-r&&z<o.q[3]+r;const dx=x-o.x,dz=z-o.z,s=o.s;if(hypot(dx,dz)>etendue(o.n)*max(s[0],s[2])+r)return false;
  const m=masque(o.n,(y+bas-o.y)/s[1],(y+1.65-o.y)/s[1]);if(!m)return false;const C=cos(o.a),Z=sin(o.a),X=dx*C-dz*Z,Y=dx*Z+dz*C,i0=max(0,floor(((X-r)/s[0]-m.x0)/PASM)),i1=min(m.w-1,floor(((X+r)/s[0]-m.x0)/PASM)),j0=max(0,floor(((Y-r)/s[2]-m.z0)/PASM)),j1=min(m.d-1,floor(((Y+r)/s[2]-m.z0)/PASM));
  for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++)if(m.c[j*m.w+i]&&hypot((m.x0+(i+.5)*PASM)*s[0]-X,(m.z0+(j+.5)*PASM)*s[2]-Y)<r+.04)return true;return false}
function obstDom(){const l=OBST.dom;l.clear();for(const o of S.dom){if(DOM[o.k].zone)continue;const r=rectOf(o),cx=(r.x0+r.x1)/2,cz=(r.z0+r.z1)/2,a=(o.r||0)*PI/2;poserObst(l,{n:o.k,x:cx,y:o.y,z:cz,a,s:[1,1,1]});if(o.k==='marche')poserObst(l,{n:'charrette',x:cx-4.3*cos(a)+3.1*sin(a),y:o.y,z:cz+4.3*sin(a)+3.1*cos(a),a:a+.6,s:[1,1,1]})}}
function obstBlocs(){OBST.bloc.clear();for(const o of releve||[])poserObst(OBST.bloc,o);releve=null;obstCours();
  // vantail ouvert d'une porte de cour : seule la moitié côté gonds arrête, pour laisser libres les ruelles
  for(const b of S.blocks)if(!b.round)for(const e of b.exts||[]){const[dx,dz]=SDIR[e.s],r=b.r,x=e.s%2?pan(r,e.s)-dx*.12:e.p+(e.s?.72:-.72),z=e.s%2?e.p+(e.s===3?.72:-.72):pan(r,e.s)-dz*.12,a=[PI/2+.35,.35,-PI/2+.35,PI+.35][e.s];for(const d of[.45,.75]){const X=x+cos(a)*d,Z=z-sin(a)*d;poserObst(OBST.bloc,{q:[X-.05,X+.05,Z-.05,Z+.05],y:yOf(b,0),h:2.45})}}}
function obstNature(){const l=OBST.nat;l.clear();for(const n of['chene1','chene2','chene3','sapin1','sapin2','rocher1','rocher2','falaise1','falaise2']){const d=inst[n].data;for(let i=0;i<d.length;i+=NINST)if(max(abs(d[i]),abs(d[i+2]))<HALF+4){const s=abs(d[i+8]);poserObst(l,{n,x:d[i],y:d[i+1],z:d[i+2],a:d[i+3],s:[s,s,s]})}}}
// clôture des vergers et pâturages, ouverte au milieu du côté nord
function cloture(x,z,y,m){for(const o of S.dom){if(!DOM[o.k].zone||o.k==='champ')continue;const r=rectOf(o);if(x<r.x0-m||x>r.x1+m||z<r.z0-m||z>r.z1+m||y>hAt(x,z)+1)continue;const d=[z-r.z0,x-r.x1,z-r.z1,x-r.x0],s=d.reduce((b,v,i)=>abs(v)<abs(d[b])?i:b,0);if(abs(d[s])>=m)continue;
    if(s===2){const l=r.x1-r.x0,n=round(l/2.2),i=floor(n/2),a=r.x1-l*(i+1)/n,b=r.x1-l*i/n;if(x>a+.25&&x<b-.25)continue}return{s,d:d[s]}}return null}
function enjamber(){const k=cloture(P1.x,P1.z,P1.y,.7);if(!k)return null;const u=k.s%2?0:1,v=(u?P1.z:P1.x)-k.d-sign0(k.d)*.5,x=u?P1.x:v,z=u?v:P1.z,h=floorAt(x,z,P1.y);return h<P1.y-1||solid(x,z,h)?null:['Enjamber la clôture',()=>{P1.x=x;P1.z=z;P1.y=h}]}
function toitDonjon(b,x,z,y){const h=yOf(b,b.floors.length);if(y<h-.5||y>h+2)return false;const q=b.tops&&!droit(b)?hypot(x-b.sx,z-b.sz):0;if(q>VR-.16&&q<VR+.58&&!(abs(angd(atan2(z-b.sz,x-b.sx),b.sth))*q<.55))return true;
  if(b.round)return hypot(x-b.cx,z-b.cz)>b.R1-.05;const r=b.r;if(x<r.x0||x>r.x1||z<r.z0||z>r.z1)return true;return[r.x0-.35,r.x1+.35].some(X=>[r.z0-.35,r.z1+.35].some(Z=>hypot(x-X,z-Z)<1.57))}
// tout ce qui n'est ni mur, ni tour, ni pièce
function heurts(x,z,y){const c=inMap(cellOf(x),cellOf(z))?idx(cellOf(x),cellOf(z)):-1;for(const[k,bas,r]of[['bloc',.3,.17],['dom',.4,.2],['nat',.5,.2]])for(const o of OBST[k].get(c)||[])if(touche1(o,x,z,y,bas,r))return true;
  if(cloture(x,z,y,.2))return true;for(const b of S.blocks)if(b.keep&&x>b.r.x0-2&&x<b.r.x1+2&&z>b.r.z0-2&&z<b.r.z1+2&&toitDonjon(b,x,z,y))return true;return false}

/* ---------- Passage dans les pièces meublées ---------- */
// plan d'une pièce pendant l'ameublement : un meuble qui isolerait une porte ou l'escalier est refusé
function planLibre(r,zones,avoid){const p=.3,w=max(1,ceil((r.x1-r.x0)/p)),d=max(1,ceil((r.z1-r.z0)/p)),c=new Uint8Array(w*d),at=(x,z)=>clamp(floor((z-r.z0)/p),0,d-1)*w+clamp(floor((x-r.x0)/p),0,w-1),A=zones.map(q=>at((q[0]+q[1])/2,(q[2]+q[3])/2));
  if(avoid){const cx=(r.x0+r.x1)/2,cz=(r.z0+r.z1)/2,l=hypot(cx-avoid[0],cz-avoid[1])||1;A.push(at(avoid[0]+(cx-avoid[0])/l*min(l,avoid[2]+.2),avoid[1]+(cz-avoid[1])/l*min(l,avoid[2]+.2)))}
  const cases=q=>{const l=[];for(let j=0;j<d;j++){const z=r.z0+(j+.5)*p;if(z<q[2]-.25||z>q[3]+.25)continue;for(let i=0;i<w;i++){const x=r.x0+(i+.5)*p;if(x>q[0]-.25&&x<q[1]+.25&&!c[j*w+i])l.push(j*w+i)}}return l};
  return q=>{const l=cases(q);for(const i of l)c[i]=1;if(A.length>1){const vu=new Uint8Array(w*d),f=[A[0]];vu[A[0]]=1;if(!c[A[0]])while(f.length){const i=f.pop(),x=i%w;for(const j of[x?i-1:-1,x<w-1?i+1:-1,i-w,i+w])if(j>=0&&j<w*d&&!vu[j]&&!c[j]){vu[j]=1;f.push(j)}}if(!A.every(i=>vu[i])||c[A[0]]){for(const i of l)c[i]=0;return false}}return true}}

/* ---------- Se dégager ---------- */
// coincé (construction posée sur le joueur, sauvegarde ancienne) : rejoint le point libre le plus proche
function degager(){for(let R=.15;R<5;R+=.15)for(let k=0;k<16;k++){const x=P1.x+cos(k/16*TAU)*R,z=P1.z+sin(k/16*TAU)*R,h=floorAt(x,z,P1.y+.4);if(h<P1.y-1.5||solid(x,z,h))continue;let n=0;for(let j=0;j<8;j++){const X=x+cos(j/8*TAU)*.3,Z=z+sin(j/8*TAU)*.3;if(!solid(X,Z,h)&&floorAt(X,Z,h)>h-.65)n++}if(n<4)continue;P1.x=x;P1.z=z;P1.y=h;return true}return false}
const bloque=()=>{if(solid(P1.x,P1.z,P1.y))return true;for(let k=0;k<8;k++){const x=P1.x+cos(k/8*TAU)*.1,z=P1.z+sin(k/8*TAU)*.1;if(!solid(x,z,P1.y)&&floorAt(x,z,P1.y)>=P1.y-.65)return false}return true};
