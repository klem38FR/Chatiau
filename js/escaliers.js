"use strict";
/* Escaliers posés par le joueur et division d'un bâtiment en plusieurs pièces.
   S.esc : {k, x, z, s, l}. k : 'd' droit (bois) ou 'v' en colimaçon (pierre) ; x, z : centre, en mètres ;
   s : sens de la montée d'un escalier droit (0 nord, 1 est, 2 sud, 3 ouest) ; l : longueur de sa volée.
   Un escalier dessert tous les niveaux du bâtiment, et le sommet d'un donjon. Un seul par rectangle (aile). */
const EL=.6,EV=VR+.06,ESCN={d:'Escalier droit',v:'Escalier en colimaçon'},ESCC={d:{b:12},v:{p:12}},TROU=.35; // demi-largeurs, prix par niveau, début de la trémie
const escs=()=>S.esc||[],aEsc=b=>!!b.es&&(b.keep||b.floors.length>1);
const recEsc=(e,m=0)=>{const a=e.k==='v'?EV:e.s%2?e.l/2+m:EL,c=e.k==='v'?EV:e.s%2?EL:e.l/2+m;return[e.x-a,e.x+a,e.z-c,e.z+c]};
// repère de la volée : u depuis le pied, v en travers
const locEsc=(e,x,z)=>{const[dx,dz]=SDIR[e.s],px=x-e.x,pz=z-e.z;return[px*dx+pz*dz+e.l/2,-px*dz+pz*dx]};
const dedans=b=>{const t=thick(b)+.02,r=b.r;return[r.x0+t,r.x1-t,r.z0+t,r.z1-t]};
function tient(b,e){if(b.round){const r=b.r,R=min(r.x1-r.x0,r.z1-r.z0)/2-2.25;return e.k==='v'&&hypot(e.x-(r.x0+r.x1)/2,e.z-(r.z0+r.z1)/2)<=R-EV+.01}const q=recEsc(e,.7),i=dedans(b);return q[0]>=i[0]-.02&&q[1]<=i[1]+.02&&q[2]>=i[2]-.02&&q[3]<=i[3]+.02}
const contient=(b,e)=>e.x>b.r.x0&&e.x<b.r.x1&&e.z>b.r.z0&&e.z<b.r.z1;
// rattache chaque escalier à son rectangle
function placerEscs(){for(const b of S.blocks)b.es=null;for(const e of escs()){const b=S.blocks.find(b=>!b.cor&&!b.vis&&!b.es&&contient(b,e));if(!b)continue;b.es=e;if(e.k==='v'){b.sx=e.x;b.sz=e.z;b.sth=atan2(clamp((b.r.z0+b.r.z1)/2-e.z,-1,1),clamp((b.r.x0+b.r.x1)/2-e.x,-1,1))}}}
// après un changement de forme : un escalier qui ne tient plus se décale, ou disparaît
function trierEsc(){D.escPerdus=0;const pris=new Set;S.esc=escs().flatMap(e=>{const b=S.blocks.find(b=>!b.cor&&!b.vis&&contient(b,e));if(!b)return[];if(!pris.has(b)){const n=tient(b,e)?e:choisirEsc(b,e.k,e.x,e.z,0,true);if(n){pris.add(b);return[n]}}D.escPerdus++;return[]})}
const zonePorte=(b,s,p,w=.85)=>{const r=b.r,d=thick(b)+1.7;return s===0?[p-w,p+w,r.z0,r.z0+d]:s===2?[p-w,p+w,r.z1-d,r.z1]:s===1?[r.x1-d,r.x1,p-w,p+w]:[r.x0,r.x0+d,p-w,p+w]};
// une porte en p serait-elle bouchée par l'escalier ?
const gene=(b,s,p)=>aEsc(b)&&croise(recEsc(b.es),zonePorte(b,s,p));
// place libre la plus proche de (x, z). geo : seules comptent la forme et les portes choisies
function choisirEsc(b,k,x,z,flip,geo){const Z=geo?[0,1,2,3].flatMap(s=>{const[A,B]=long(b.r,s);return b.round?[]:entrees(b,s,A,B).filter(e=>e.o).map(e=>zonePorte(b,s,e.p))}):(b.lv||[]).flatMap((_,l)=>degagements(b,l));
  if(b.round)for(const q of b.pr||[]){const a=b.cx+cos(q.a)*(b.R0-.8),c=b.cz+sin(q.a)*(b.R0-.8);Z.push([a-1,a+1,c-1,c+1])}
  let best=null,bd=1e9;const essai=e=>{if(!tient(b,e))return;const q=recEsc(e),d=hypot(x-clamp(x,q[0],q[1]),z-clamp(z,q[2],q[3]))+.1*hypot(x-e.x,z-e.z);if(d<bd-1e-6&&!Z.some(p=>croise(q,p))){bd=d;best=e}},pas=(a,c)=>{const o=[];if(c<a-.001)return o;for(let v=a;v<c;v+=.5)o.push(v);o.push(c);return o};
  if(b.round){const r=b.r,cx=(r.x0+r.x1)/2,cz=(r.z0+r.z1)/2,R=min(r.x1-r.x0,r.z1-r.z0)/2-2.25-EV;if(k==='v')for(let i=0;i<KN;i++){const a=i/KN*TAU;essai({k,x:cx+cos(a)*R,z:cz+sin(a)*R})}return best}
  const i=dedans(b);if(k==='v'){for(const X of pas(i[0]+EV,i[1]-EV))for(const Q of pas(i[2]+EV,i[3]-EV))essai({k,x:X,z:Q});return best}
  for(let s=0;s<4;s++){const h=s%2===0,a=h?i[0]:i[2],c=h?i[1]:i[3],pr=h?i[3]-i[2]:i[1]-i[0];if(c-a<4.9||pr<2*EL+1)continue;const l=clamp(c-a-1.6,3.4,4.4),d=s===0?i[2]+EL:s===2?i[3]-EL:s===1?i[1]-EL:i[0]+EL;for(const p of pas(a+.72+l/2,c-.72-l/2))essai({k,x:h?p:d,z:h?d:p,s:h?flip?3:1:flip?0:2,l})}return best}

/* ---------- Marche ---------- */
// trémie : trou du plancher au-dessus de l'escalier
function tremie(b){const e=b.es;if(!e||e.k==='v')return[b.sx-1.24,b.sx+1.24,b.sz-1.24,b.sz+1.24];const q=recEsc(e),d=e.l*TROU;if(e.s===1)q[0]+=d;else if(e.s===3)q[1]-=d;else if(e.s===2)q[2]+=d;else q[3]-=d;return q}
const droit=b=>!!b.es&&b.es.k==='d';
const dansTremie=(b,x,z)=>{if(!b.tops)return false;if(!droit(b))return hypot(x-b.sx,z-b.sz)<VR;const q=tremie(b);return x>q[0]&&x<q[1]&&z>q[2]&&z<q[3]};
// hauteurs des marches sous le point, pour chaque volée
function marches(b,x,z,f){if(!b.tops)return;let h;if(droit(b)){const[u,v]=locEsc(b.es,x,z);if(u<0||u>b.es.l||abs(v)>EL)return;h=FLOOR*u/b.es.l}else{h=helix(x,z,b.sx,b.sz,VR,b.sth,1,FLOOR);if(h==null)return;h+=.08}for(let k=0;k<b.tops;k++)f(yOf(b,k)+h)}
// obstacles : marches à hauteur du corps, rampes, garde-corps de la trémie et édicule du donjon
function escBloc(b,x,z,y){if(!b.tops)return false;const haut=b.keep&&abs(y-yOf(b,b.floors.length))<.9;
  if(droit(b)){const{l}=b.es,[u,v]=locEsc(b.es,x,z),w=abs(v);if(u<0||u>l||w>EL+.12)return false;const rive=abs(w-EL)<.12;
    for(let k=0;k<b.tops;k++){const h=yOf(b,k)+FLOOR*u/l,Y=yOf(b,k+1);if(h-.3<y+1.75&&(w<EL&&h>y+.65||rive&&u>l*.17&&h+.95>y+.3))return true;if(abs(y-Y)<.7&&(rive&&u>l*TROU||w<EL&&abs(u-l*TROU)<.12))return true}return false}
  const r=hypot(x-b.sx,z-b.sz);if(r<.32)return true;if(r<VR){const h=helix(x,z,b.sx,b.sz,VR,b.sth,1,FLOOR)+.08;for(let k=0;k<b.tops;k++){const q=yOf(b,k)+h;if(q>y+.65&&q-.24<y+1.75)return true}return false}
  return haut&&r<VR+.4&&abs(angd(atan2(z-b.sz,x-b.sx),b.sth))>.5}
// étages que rien ne dessert : on part du rez, du chemin de ronde, des ponts et des coursives, puis on suit portes et escaliers
function desservir(){const vu=new Map,q=[],va=(b,l)=>{if(!b||l>=b.floors.length)return;let s=vu.get(b);if(!s)vu.set(b,s=new Set);if(!s.has(l)){s.add(l);q.push([b,l])}};
  for(const b of S.blocks)va(b,0);for(const k of D.links)va(k.b,k.L);for(const P of[...D.ponts||[],...D.cours||[]])for(const a of[P.A,P.B])if(a.k==='b')va(a.o,a.l);
  for(const[b,l]of q){if(b.tops)for(let k=0;k<b.floors.length;k++)va(b,k);if(b.op&&shut(b,l))for(const o of b.op)if(shut(o,l))va(o,l)}
  for(const b of S.blocks)b.iso=b.floors.findIndex((f,l)=>l&&!vu.get(b).has(l))}

/* ---------- Dessin ---------- */
const zonesEsc=(b,l)=>!b.tops||l>b.tops||b.vis?[]:[recEsc(b.es,.75)];
const repEsc=(g,e)=>{const[dx,dz]=SDIR[e.s];return g.at(e.x-dx*e.l/2,0,e.z-dz*e.l/2,atan2(-dz,dx))};
// rives à garnir d'une rampe : pas celle qui longe le mur
const rivesEsc=b=>{const e=b.es,[dx,dz]=SDIR[e.s],i=dedans(b);return[-1,1].filter(s=>{const x=e.x-dz*s*(EL+.3),z=e.z+dx*s*(EL+.3);return x>i[0]&&x<i[1]&&z>i[2]&&z<i[3]})};
function volee(g,e,y,hh,cotes){const L=e.l,n=18,p=FLOOR/n,d=L/n,N1=min(n,floor(hh/p)),U=N1*d,H=N1*p;repEsc(g,e);
  for(let i=0;i<N1;i++)g.box(i*d-.04,y+(i+1)*p-.07,-EL+.05,(i+1)*d,y+(i+1)*p,EL-.05,NT,M.wood,true);
  for(const s of[-1,1]){const a=s<0?-EL:EL-.07;g.ramp(0,U,a,a+.07,y-.02,y+H-.3,y+.24,y+H+.04,NT,M.woodH,true)}
  for(const s of cotes){const v=s*(EL-.04),u0=L*.17;if(U<u0+.5)continue;const k=max(1,round((U-u0)/1.1));for(let i=0;i<=k;i++){const u=lerp(u0,U-.05,i/k),h=y+FLOOR*u/L;g.beam([u,h,v],[u,h+.95,v],.07)}g.beam([u0-.05,y+FLOOR*(u0-.05)/L+.93,v],[U,y+H+.93,v],.09)}g.at(0,0,0)}
function gardeCorps(g,b,y){const e=b.es,L=e.l,u0=L*TROU,c=rivesEsc(b);repEsc(g,e);const lisse=(a,q)=>{for(const h of[.5,.95])g.beam([a[0],y+h,a[1]],[q[0],y+h,q[1]],.08);const n=max(1,round(hypot(q[0]-a[0],q[1]-a[1])/1));for(let i=0;i<=n;i++){const u=lerp(a[0],q[0],i/n),v=lerp(a[1],q[1],i/n);g.beam([u,y,v],[u,y+.98,v],.08)}};lisse([u0,-EL],[u0,EL]);for(const s of c)lisse([u0,s*EL],[L,s*EL]);g.at(0,0,0)}
// escalier d'un niveau ; hh : hauteur visible quand la vue est coupée
function drawEsc(g,b,y,hh){g.at(0,0,0);if(droit(b))volee(g,b.es,y,hh,rivesEsc(b));else g.spiral(b.sx,b.sz,VR,y,y+hh,b.sth,1,FLOOR)}
// édicule au sommet d'un donjon
function sommetEsc(g,b,y){if(droit(b)){const e=b.es,L=e.l,u=L*TROU;repEsc(g,e);for(const s of[-1,1])g.ramp(u-.12,L,s<0?-EL-.14:EL,s<0?-EL:EL+.14,y-.1,y-.1,y+1.2,y+2.3,NT,M.ashlar);g.box(u-.14,y-.1,-EL,u,y+1.2,EL,NT,M.ashlar);g.ramp(u-.35,L+.3,-EL-.3,EL+.3,y+1.05,y+2.3,y+1.2,y+2.45,NT,M.slate,true);g.at(0,0,0);return}
  const k=round(b.sth/TAU*20),h={};for(const j of[k-2,k-1,k,k+1])h[((j%20)+20)%20]=[[y-.1,y+2.05]];g.at(0,0,0);g.ring(b.sx,b.sz,VR+.38,VR+.02,20,y-.1,y+2.6,h,3,M.round);g.cone(b.sx,y+2.55,b.sz,VR+.75,y+6.5,20,NT,M.slate)}

/* ---------- Pose ---------- */
// sol de la pièce sous le curseur, au niveau de la coupe
function viseSol(px,py){let best=null;for(const b of S.blocks){if(b.cor||b.vis)continue;const y=yOf(b,cut<4?min(cut,b.floors.length-1):0),p=pick(px,py,y);if(p[0]>b.r.x0&&p[0]<b.r.x1&&p[1]>b.r.z0&&p[1]<b.r.z1&&(!best||y>best.h)){best=p;p.on=b;p.h=y}}return best}
function planEsc(t,p){const non=why=>({ok:false,why,cost:{}}),b=p.on,k=t.e;if(!b)return non("Touchez l'intérieur d'un bâtiment");if(b.cor)return non('Un couloir est trop étroit pour un escalier');if(b.vis)return non("C'est déjà une cage d'escalier");const n=b.floors.length,tops=b.keep?n:n-1;
  if(!tops)return non("Un seul niveau : ajoutez d'abord un étage à desservir");const av=b.es,fant=(e,y=yOf(b,cut<4?min(cut,n-1):0))=>g=>{g.at(0,0,0);if(e.k==='d')volee(g,e,y,FLOOR,[-1,1]);else g.spiral(e.x,e.z,VR,y,y+FLOOR,atan2(b.cz-e.z,b.cx-e.x),1,FLOOR)};
  if(av&&av.k===k){const q=recEsc(av);if(p[0]>q[0]&&p[0]<q[1]&&p[1]>q[2]&&p[1]<q[3])return{ok:true,msg:'Retirer cet escalier',cost:{},draw:fant(av),apply:()=>{if(!S.free)for(const[r,v]of Object.entries(ESCC[k]))S.res[r]+=v*tops/2;S.esc=escs().filter(e=>e!==av)}}}
  if(k==='d'&&b.round)return non('Un donjon rond ne reçoit qu\'un escalier en colimaçon');const e=choisirEsc(b,k,p[0],p[1],rotN%2);if(!e)return non(choisirEsc({...b,lv:[],pr:[]},k,p[0],p[1],0)?'Les portes ne laissent pas la place : murez-en une':'Trop petit : il faut un côté de 6 m au moins');
  return{ok:true,msg:`${av?av.k===k?"Déplacer l'escalier ici":'Remplacer par : '+ESCN[k].toLowerCase():ESCN[k]}, dessert ${b.keep?n+' niveaux et le sommet':n+' niveaux'}`,cost:av&&av.k===k?{}:scale(ESCC[k],tops),draw:fant(e),apply:()=>{S.esc=escs().filter(q=>q!==av).concat(e)}}}
// un quart de tour emporte l'escalier
function tournerEsc(o,q){const r=rectOf(o),n=rectOf(q),cx=(r.x0+r.x1)/2,cz=(r.z0+r.z1)/2,nx=(n.x0+n.x1)/2,nz=(n.z0+n.z1)/2;S.esc=escs().map(e=>contient({r},e)?{...e,x:nx+e.z-cz,z:nz-e.x+cx,...(e.k==='d'?{s:(e.s+3)%4}:{})}:e)}
const oterEsc=G=>{S.esc=escs().filter(e=>!G.some(b=>contient(b,e)))};

/* ---------- Division d'une pièce ---------- */
// cloison passant par la ligne i (case i-1 | case i) ; ax 1 : x constant. Rend les deux ensembles de cases, ou null
function couper(cs,ax,i,m){const C=(u,v)=>ax?idx(u,v):idx(v,u),ok=v=>cs.has(C(i-1,v))&&cs.has(C(i,v));if(!ok(m))return null;let a=m,b=m;while(ok(a-1))a--;while(ok(b+1))b++;const mur=new Set;for(let v=a;v<=b;v++)mur.add(C(i-1,v));
  const pas=ax?1:N,vu=new Set,out=[];for(const c of cs)if(!vu.has(c)){const g=[c];vu.add(c);for(const k of g)for(const d of[1,-1,N,-N]){const j=k+d;if(!cs.has(j)||vu.has(j)||d===pas&&mur.has(k)||d===-pas&&mur.has(j))continue;vu.add(j);g.push(j)}out.push(new Set(g))}return{parts:out,a,b:b+1}}
function planDivision(t,a,b){const non=why=>({ok:false,why,cost:{}}),k=a.on;if(!k)return non("Touchez l'intérieur de la pièce à diviser");if(!estPiece(k))return non(k.keep?'Un donjon ne se divise pas':k.cor?'Un couloir ne se divise pas':"Une cage d'escalier ne se divise pas");
  const old=grp(k),c=chef(k),n=k.floors.length,cs=cellules(old),dx=b[0]-a[0],dz=b[1]-a[1],ax=max(abs(dx),abs(dz))>2.5?(abs(dz)>=abs(dx)?1:0):(k.w>=k.d?1:0)^(rotN%2),p=[a[0]+dx/2,a[1]+dz/2],o0=ax?k.x:k.z,o1=o0+(ax?k.w:k.d);let i=round((p[ax?0:1]+HALF)/CS);if(o1-o0>=4)i=clamp(i,o0+2,o1-2);
  const q=couper(cs,ax,i,cellOf(a[ax?1:0]));if(!q)return non('Il faut 4 m de large au moins de chaque côté de la cloison');if(q.parts.length<2)return non("Cette cloison ne sépare pas la pièce : essayez dans l'autre sens");
  const R=q.parts.map(s=>{const r=decoupe(s);return mince(r)?old.flatMap(o=>decoupe([...cellules([o])].filter(i=>s.has(i)))):r});if(R.some(mince))return non('Il faut 4 m de large au moins de chaque côté de la cloison');
  const T=R.flat().map(o=>({...o,r:rectOf(o)})),E=old.filter(o=>o.es).map(o=>o.es);if(E.some(e=>!T.some(o=>tient(o,e)))||T.some(o=>E.filter(e=>contient(o,e)).length>1))return non("Un escalier est sur le tracé : déplacez la cloison ou l'escalier");
  const X=i*CS-HALF,A=q.a*CS-HALF,B=q.b*CS-HALF,l=cut<4?min(cut,n-1):0;
  return{ok:true,msg:'Diviser en '+R.map(r=>r.reduce((s,o)=>s+o.w*o.d*4,0)+' m²').join(' et '),cost:scale({p:1,b:1},(q.b-q.a)*n),draw:g=>{const y=yOf(k,l),h=y+(cut<4?3.1:(n-l)*FLOOR+.3);g.at(0,0,0);ax?g.box(X-.35,y,A,X+.35,h,B,NT,M.rubble):g.box(A,y,X-.35,B,h,X+.35,NT,M.rubble)},
    apply:()=>{// portes sur cour : elles restent où elles sont, et la nouvelle pièce n'en perce pas d'autre
      const sc=surCour(k).map(x=>x.e),ent=sc.length?sc:k.gr.flatMap(m=>m.exts.map(e=>({a:e.s%2,c:pan(m.r,e.s),p:e.p,o:1}))),por=ent.map(e=>e.a!==ax&&abs(e.p-X)<2?{...e,p:X+(e.p<X?-2:2)}:e);
      S.portes=portes().filter(e=>!sc.includes(e)).concat(por);S.blocks=S.blocks.filter(o=>!old.includes(o));
      for(const r of R){formePiece([],r,{floors:c.floors.slice(),door:c.door,rf:c.rf});const V=r.map(rectOf);if(por.some(e=>V.some(v=>[0,1,2,3].some(s=>surPan(e,v,s)))))continue;
        for(const v of V){let m=null;for(let s=0;s<4&&!m;s++){const[a,b]=long(v,s);for(let u=a+1;u<b&&!m;u+=2){const[x,z]=dehors(v,s,u),j=inMap(cellOf(x),cellOf(z))?idx(cellOf(x),cellOf(z)):-1;if(j<0||!cs.has(j)&&!(D.own[j]&&D.own[j].floors))m={a:s%2,c:pan(v,s),p:u,o:0}}}if(m){S.portes.push(m);break}}}}}}
