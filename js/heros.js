'use strict';
/* Le joueur à pied : corps visible, équipement, gestes de combat et flèches.
   Aucun ennemi ni dégât pour l'instant : protection() et pare() donnent les valeurs à utiliser le jour où il y en aura. */

/* ---------- Équipement : p = protection, v = vitesse perdue (%), o = gêne visuelle ---------- */
const EQ={
  main:['Main droite',{rien:{n:'Rien'},epee:{n:'Épée',v:2},masse:{n:"Masse d'armes",v:3},hache:{n:'Hache',v:3},arc:{n:'Arc',v:2}}],
  gauche:['Main gauche',{rien:{n:'Rien'},ecu:{n:'Écu',v:5,b:20}}],
  tete:['Tête',{rien:{n:'Tête nue'},chapel:{n:'Chapel de fer',p:12,v:2,o:1},heaume:{n:'Heaume',p:25,v:5,o:2}}],
  torse:['Torse',{tunique:{n:'Tunique'},gambison:{n:'Gambison',p:18,v:5},haubert:{n:'Haubert de mailles',p:38,v:14}}],
  mains:['Mains',{rien:{n:'Mains nues'},gants:{n:'Gants de cuir',p:3,v:0},mitons:{n:'Mitons de mailles',p:7,v:2}}],
  jambes:['Jambes',{braies:{n:'Chausses de laine'},chausses:{n:'Chausses de mailles',p:15,v:7}}]};
const EQ0={main:'rien',gauche:'rien',tete:'rien',torse:'tunique',mains:'rien',jambes:'braies'},VUE=['Dégagée','Rognée en haut','Fentes du heaume'];
// équipement courant ; toute valeur inconnue d'une sauvegarde retombe sur celle par défaut
const porte=()=>{const e=S.eq=S.eq||{...EQ0};for(const k in EQ0)if(!Object.hasOwn(EQ[k][1],e[k]))e[k]=EQ0[k];return e};
const somme=c=>{const e=porte();return Object.keys(EQ0).reduce((a,k)=>a+(EQ[k][1][e[k]][c]||0),0)};
const protection=()=>somme('p'),pare=()=>J.par>.6?somme('b'):0;
const allure=()=>(1-somme('v')/100)*(1-.35*J.par)*(1-.4*J.arc);

/* ---------- Repères : x à droite, y en haut, z vers l'arrière ---------- */
const nrm=v=>{const l=hypot(v[0],v[1],v[2])||1;return[v[0]/l,v[1]/l,v[2]/l]},crs=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],ad=(a,b,k=1)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k];
const dirF=(F,p)=>[0,1,2].map(i=>F.x[i]*p[0]+F.y[i]*p[1]+F.z[i]*p[2]),ptF=(F,p)=>ad(dirF(F,p),F.o);
const dans=(A,B)=>({x:dirF(A,B.x),y:dirF(A,B.y),z:dirF(A,B.z),o:ptF(A,B.o)});
// position puis rotations y, x, z
function pose(p){const[x,y,z,a=0,b=0,c=0]=p,ca=cos(a),sa=sin(a),cb=cos(b),sb=sin(b),cc=cos(c),sc=sin(c),r=v=>{let[X,Y,Z]=v;[X,Y]=[X*cc-Y*sc,X*sc+Y*cc];[Y,Z]=[Y*ca-Z*sa,Y*sa+Z*ca];[X,Z]=[X*cb+Z*sb,-X*sb+Z*cb];return[X,Y,Z]};return{x:r([1,0,0]),y:r([0,1,0]),z:r([0,0,1]),o:[x,y,z]}}
// y de a vers b, z au plus près de h
function vise(a,b,h){const y=nrm(ad(b,a,-1)),x=nrm(crs(y,h)),z=crs(x,y);return{x,y,z,o:a}}
const mixP=(a,b,t)=>a.map((v,i)=>lerp(v,b[i],t));

/* ---------- Pièces ---------- */
class Piece{
  constructor(){this.d=[]}
  v(p,n,c,m,ao=1){this.d.push(p[0],p[1],p[2],n[0],n[1],n[2],c[0],c[1],c[2],m,ao)}
  tri(a,b,c,col,m){const n=nrm(crs(ad(b,a,-1),ad(c,a,-1)));for(const p of[a,b,c])this.v(p,n,col,m)}
  quad(a,b,c,d,col,m){this.tri(a,b,c,col,m);this.tri(a,c,d,col,m)}
  box(x0,y0,z0,x1,y1,z1,c,m=0){const P=(i,j,k)=>[i?x1:x0,j?y1:y0,k?z1:z0];this.quad(P(0,0,1),P(1,0,1),P(1,1,1),P(0,1,1),c,m);this.quad(P(1,0,0),P(0,0,0),P(0,1,0),P(1,1,0),c,m);this.quad(P(1,0,1),P(1,0,0),P(1,1,0),P(1,1,1),c,m);this.quad(P(0,0,0),P(0,0,1),P(0,1,1),P(0,1,0),c,m);this.quad(P(0,1,1),P(1,1,1),P(1,1,0),P(0,1,0),c,m);this.quad(P(0,0,0),P(1,0,0),P(1,0,1),P(0,0,1),c,m)}
  // boyau le long de points ; r : rayon ou [largeur, profondeur] ; tr : mailles ou piqûres par tour
  tube(pts,r,c,m=0,{n=10,ref=[0,0,1],cap=1,tr=0}={}){let R=pts.map((p,i)=>{const q=Array.isArray(r)?r[i]:r;return Array.isArray(q)?q:[q,q]});const t=i=>nrm(ad(pts[min(pts.length-1,i+1)],pts[max(0,i-1)],-1));
    let L=pts.map((p,i)=>[p,R[i],t(i)]);if(cap){const e=(i,s)=>[[.7,.7],[.98,.12]].map(([a,b])=>[ad(L[i][0],L[i][2],s*min(...R[i])*a),R[i].map(q=>q*b),L[i][2]]),a=e(0,-1).reverse(),b=e(L.length-1,1);L=[...a,...L,...b]}
    const G=L.map(([p,q,T])=>{const x=nrm(crs(ref,T)),y=crs(T,x);return Array.from({length:n},(_,k)=>{const a=k/n*TAU;return ad(ad(p,x,cos(a)*q[0]),y,sin(a)*q[1])})});
    let l=0;const len=[0],per=TAU*max(...R.map(q=>(q[0]+q[1])/2));for(let i=1;i<L.length;i++)len.push(l+=hypot(...ad(L[i][0],L[i-1][0],-1)));
    const N=G.map((g,i)=>g.map((p,k)=>{const u=ad(g[(k+1)%n],g[(k+n-1)%n],-1),w=ad(G[min(G.length-1,i+1)][k],G[max(0,i-1)][k],-1);let q=nrm(crs(u,w));if(dot3(q,ad(p,L[i][0],-1))<0)q=q.map(v=>-v);return q})),C=(i,k)=>tr?[k/n*255,min(1,len[i]/per)*255,tr]:c;
    for(let i=0;i+1<G.length;i++)for(let k=0;k<n;k++)for(const[a,b]of[[0,0],[0,1],[1,1],[0,0],[1,1],[1,0]])this.v(G[i+a][(k+b)%n],N[i+a][(k+b)%n],C(i+a,k+b),m);return this}
  // plaque : contour [x, y, demi-épaisseur] autour d'un centre
  plaque(pts,o,c,m){const n=pts.length;for(const s of[1,-1])for(let i=0;i<n;i++){const a=pts[i],b=pts[(i+1)%n];this.tri([o[0],o[1],o[2]*s],[a[0],a[1],a[2]*s],[b[0],b[1],b[2]*s],c,m)}for(let i=0;i<n;i++){const a=pts[i],b=pts[(i+1)%n];this.quad([a[0],a[1],-a[2]],[b[0],b[1],-b[2]],[b[0],b[1],b[2]],[a[0],a[1],a[2]],c,m)}return this}
}
// copie d'une pièce dans la scène ; s = -1 : côté gauche
function pousse(g,P,F,s=1){const d=P.d;g.at(0,0,0);for(let i=0;i<d.length;i+=11){const x=d[i]*s,y=d[i+1],z=d[i+2],a=d[i+3]*s,b=d[i+4],c=d[i+5];g.v(F.x[0]*x+F.y[0]*y+F.z[0]*z+F.o[0],F.x[1]*x+F.y[1]*y+F.z[1]*z+F.o[1],F.x[2]*x+F.y[2]*y+F.z[2]*z+F.o[2],F.x[0]*a+F.y[0]*b+F.z[0]*c,F.x[1]*a+F.y[1]*b+F.z[1]*c,F.x[2]*a+F.y[2]*b+F.z[2]*c,[d[i+6],d[i+7],d[i+8]],d[i+9],d[i+10])}}

const PEAU=[205,150,118],CUIR=[52,42,35],CUIRF=[58,38,26],LAINE=[92,76,58],LIN=[196,182,152],BOIS=[108,76,48],ACIER=[214,206,190],FER=[132,126,118],CORDE=[222,212,186],TISSU=[150,150,150];
const LB1=.29,LB2=.26,LJ1=.43,LJ2=.42; // bras, avant-bras, cuisse, jambe
const vetir={ // matière d'un membre : [couleur, matière, épaisseur ajoutée, tours]
  tunique:[TISSU,M.cloth,.008,0],gambison:[LIN,M.toile,.016,14],haubert:[ACIER,M.maille,.017,40],braies:[LAINE,0,0,0],chausses:[ACIER,M.maille,.010,46],
  rien:[PEAU,0,0,0],gants:[CUIR,0,.0018,0],mitons:[ACIER,M.maille,.004,40]};
const PIECES3D={},piece=(k,f)=>PIECES3D[k]||(PIECES3D[k]=f(new Piece));
const bras=t=>piece('bras'+t,P=>{const[c,m,e,tr]=vetir[t];return P.tube([[0,0,0],[0,LB1*.5,0],[0,LB1,0]],[.052+e,.047+e,.042+e],c,m,{n:14,tr})});
const avant=t=>piece('avant'+t,P=>{const[c,m,e,tr]=vetir[t],E=t==='tunique'?.004:e;P.tube([[0,0,0],[0,LB2*.3,0],[0,LB2*.86,0]],[.042+E,.044+E,.031+E],c,m,{n:16,tr});P.tube([[0,LB2*.8,0],[0,LB2*1.03,0]],[.030,.026],t==='haubert'?LIN:PEAU,0,{n:12});
  if(t==='tunique')P.tube([[0,LB2*.80,0],[0,LB2*.89,0]],[.0375,.0365],LIN,0,{n:16});if(t==='gambison')P.tube([[0,LB2*.84,0],[0,LB2*.90,0]],[.049,.048],CUIR,0,{n:16});return P});
// main fermée sur un manche dirigé selon y, poignet en arrière
const POIGN=[.02,0,.088];
const poing=t=>piece('poing'+t,P=>{const[c,m,e,tr]=vetir[t],o={n:9,tr:tr&&20};P.tube([[.021,0,.095],[.024,0,.06],[.028,.0,.015],[.024,0,-.026]],[[.027+e,.021+e],[.037+e,.019+e],[.043+e,.017+e],[.041+e,.014+e]],c,m,{n:14,ref:[1,0,0],tr:tr&&44});
  for(let i=0;i<4;i++){const y=.0325-i*.0215,r=(i===3?.0092:.0108)+e,q=i===0||i===3?.003:0;P.tube([[.028,y,-.024+q],[.012,y,-.045+q],[-.012,y,-.042+q],[-.027,y,-.022],[-.022,y,.002],[-.010,y,.012]],[r*1.06,r*1.08,r,r*1.02,r*.95,r*.85],c,m,{...o,ref:[0,1,0]})}
  P.tube([[.024,.026,.056],[.006,.044,.034],[-.016,.041,.006],[-.031,.026,-.016]],[.0155+e,.0145+e,.0125+e,.0105+e],c,m,{...o,ref:[0,0,1]});if(t==='rien')P.tube([[-.0375,.0235,-.014],[-.040,.0195,-.020]],.0052,[226,178,150],0,{n:6});return P});
// main détendue : poignet à l'origine, doigts vers l'avant, dos en haut
const paume=t=>piece('paume'+t,P=>{const[c,m,e,tr]=vetir[t],o={n:9,tr:tr&&20};P.tube([[0,0,.01],[0,.003,-.035],[0,.004,-.075],[0,0,-.093]],[[.027+e,.020+e],[.039+e,.0175+e],[.043+e,.015+e],[.040+e,.012+e]],c,m,{n:14,ref:[0,1,0],tr:tr&&44});
  [[-.031,.078,.0100],[-.0105,.086,.0105],[.0105,.080,.0100],[.031,.063,.0088]].forEach(([x,l,r],i)=>{const k=1+i*.12;P.tube([[x,.002,-.088],[x*1.04,-.004*k,-.088-l*.42],[x*1.02,-.022*k,-.088-l*.76],[x*.98,-.046*k,-.088-l*.92]],[r+e,r*.98+e,r*.92+e,r*.78+e],c,m,{...o,ref:[1,0,0]});if(t==='rien')P.tube([[x*1.0,-.026*k,-.0885-l*.90],[x*.985,-.040*k,-.090-l*.975]],[.0048,.0044],[228,182,156],0,{n:6,ref:[1,0,0]})});
  P.tube([[-.022,-.004,-.018],[-.044,-.012,-.046],[-.050,-.022,-.074],[-.044,-.032,-.098]],[.0165+e,.0145+e,.0125+e,.0098+e],c,m,{...o,ref:[0,1,0]});return P});
const cuisse=t=>piece('cuisse'+t,P=>{const[c,m,e,tr]=vetir[t];return P.tube([[0,0,0],[0,LJ1*.4,0],[0,LJ1,0]],[.092+e,.080+e,.058+e],c,m,{n:16,tr})});
const jambe=t=>piece('jambe'+t,P=>{const[c,m,e,tr]=vetir[t];P.tube([[0,0,0],[0,LJ2*.32,.012],[0,LJ2*.7,.004],[0,LJ2,0]],[.056+e,.060+e,.043+e,.038+e],c,m,{n:16,tr});
  if(t==='chausses'){P.tube([[0,-.03,-.034],[0,.012,-.046],[0,.05,-.034]],[[.040,.026],[.056,.038],[.038,.026]],ACIER,M.gold,{n:14});P.tube([[0,.075,0],[0,.092,0]],.0735,CUIRF,0,{n:16})}
  else for(const y of[.10,.20])P.tube([[0,LJ2*y+.02,.006],[0,LJ2*y+.034,.007]],.0635,[120,98,70],0,{n:16});return P});
// pied : cheville à l'origine, pointe vers l'avant
const pied=t=>piece('pied'+t,P=>{const f=t==='chausses',c=f?ACIER:CUIR,m=f?M.maille:0;P.tube([[0,-.040,.058],[0,-.034,.01],[0,-.045,-.06],[0,-.056,-.125],[0,-.060,-.168]],[[.032,.034],[.040,.044],[.046,.033],[.043,.022],[.027,.015]],c,m,{n:14,ref:[0,1,0],tr:f?44:0});P.tube([[0,-.02,.004],[0,.05,.004]],[.046,.049],c,m,{n:14,tr:f?44:0});
  P.tube([[0,-.073,.062],[0,-.073,-.05],[0,-.073,-.172]],[[.034,.006],[.045,.006],[.026,.005]],CUIRF,0,{n:12,ref:[0,1,0]});if(!f)P.tube([[0,.034,.004],[0,.046,.004]],.0525,CUIRF,0,{n:14});return P});
const buste=t=>piece('buste'+t,P=>{const[c,m,e,tr]=vetir[t],L=t==='haubert'?.64:t==='gambison'?.74:.78,a=[.215,.135],n=22;P.tube([[0,L,0],[0,.84,0],[0,1.0,0],[0,1.03,0],[0,1.2,0],[0,1.34,0],[0,1.42,.01]],[[a[0]+e*1.6,a[1]+.02+e*1.6],[.195+e,.145+e],[.165+e,.120+e],[.165+e,.120+e],[.190+e,.132+e],[.180+e,.118+e],[.10,.08]],c,m,{n,cap:0,tr:tr&&(m===M.toile?30:118)});
  P.tube([[0,.985,0],[0,1.0,0],[0,1.028,0],[0,1.042,0]],[[.168+e,.123+e],[.174+e,.129+e],[.174+e,.129+e],[.168+e,.123+e]],CUIRF,0,{n,cap:0});P.box(-.024,.990,-.139-e,.024,1.038,-.127-e,[206,160,66],M.gold);P.box(-.012,1.002,-.142-e,.012,1.026,-.126-e,CUIRF);
  P.tube([[.155+e,.99,.03],[.172+e,.93,.02],[.172+e,.88,.02],[.158+e,.865,.02]],[[.012,.02],[.034,.044],[.036,.046],[.02,.03]],CUIR,0,{n:12});return P});
// tête : ne sert qu'à l'ombre du joueur
const tete=t=>piece('tete'+t,P=>{P.tube([[0,1.42,.02],[0,1.52,.01],[0,1.6,0],[0,1.7,0],[0,1.76,.01]],[.06,.07,.095,.105,.07],PEAU,0,{n:12});if(t==='heaume')P.tube([[0,1.46,0],[0,1.62,0],[0,1.8,0],[0,1.82,0]],[.125,.13,.125,.10],ACIER,0,{n:14});if(t==='chapel'){P.tube([[0,1.71,0],[0,1.725,0]],[.20,.13],ACIER,0,{n:16,cap:0});P.tube([[0,1.72,0],[0,1.8,0],[0,1.85,0]],[.125,.10,.03],ACIER,0,{n:14})}return P});

/* Armes : manche selon y, la main serre l'origine */
const armeP=t=>piece('arme'+t,P=>{
  if(t==='epee'){P.tube([[0,-.052,0],[0,.0,0],[0,.052,0]],[[.0125,.0165],[.0145,.019],[.012,.016]],CUIRF,0,{n:10});for(let i=0;i<6;i++)P.tube([[0,-.044+i*.017,0],[0,-.0415+i*.017,0]],[[.0150,.0195],[.0150,.0195]],[110,84,52],0,{n:10,cap:0});
    P.tube([[-.009,-.079,0],[0,-.079,0],[.009,-.079,0]],[.019,.027,.019],[206,160,66],M.gold,{n:16,ref:[0,0,1]});P.tube([[0,.062,-.098],[0,.058,0],[0,.062,.098]],[[.0085,.0095],[.0085,.010],[.0085,.0095]],FER,M.gold,{n:8,ref:[0,1,0]});
    const S=[[.066,.0265],[.30,.0245],[.58,.0205],[.76,.0165],[.835,.0095],[.875,.0004]];for(let i=0;i+1<S.length;i++){const[y,w]=S[i],[Y,W]=S[i+1],g=i<3,q=.0042*(1-i*.12),Q=.0042*(1-(i+1)*.13);for(const s of[1,-1]){for(const e of[1,-1])P.quad([s*q,y,e*w*.36],[s*Q,Y,e*W*.36],[0,Y,e*W],[0,y,e*w],ACIER,M.gold);const v=g?.0012:q,V=S[i+1][0]<.7?.0012:Q;for(const e of[1,-1])P.quad([s*v,y,0],[s*V,Y,0],[s*Q,Y,e*W*.36],[s*q,y,e*w*.36],g?[160,164,172]:ACIER,M.gold)}}}
  if(t==='masse'){P.tube([[0,-.13,0],[0,.2,0],[0,.5,0]],[.0145,.0135,.0125],BOIS,0,{n:10});P.tube([[0,-.075,0],[0,.065,0]],.0158,CUIRF,0,{n:10});P.tube([[0,-.145,0],[0,-.128,0]],.0195,FER,M.gold,{n:10});P.tube([[0,.40,0],[0,.52,0],[0,.555,0]],[.018,.021,.010],FER,M.gold,{n:12});
    for(let i=0;i<7;i++){const a=i/7*TAU,c=cos(a),s=sin(a),Q=new Piece;Q.plaque([[.014,.41,.005],[.045,.435,.0035],[.062,.475,.0025],[.045,.515,.0035],[.014,.535,.005]],[.032,.475,.005],ACIER,M.gold);const F={x:[c,0,s],y:[0,1,0],z:[-s,0,c],o:[0,0,0]};for(let k=0;k<Q.d.length;k+=11){const d=Q.d.slice(k,k+11);P.v(ptF(F,d),dirF(F,d.slice(3)),d.slice(6),d[9])}}}
  if(t==='hache'){P.tube([[0,-.16,0],[0,.1,-.004],[0,.36,.004],[0,.56,0]],[[.013,.018],[.012,.0155],[.012,.0155],[.0125,.017]],BOIS,0,{n:10});P.tube([[0,-.072,0],[0,.06,0]],[[.0145,.0185],[.0138,.0175]],CUIRF,0,{n:10});P.tube([[0,.462,.0],[0,.535,0]],[.0195,.0195],FER,M.gold,{n:12,cap:0});
    const Q=new Piece;Q.plaque([[.012,.470,.013],[.055,.462,.008],[.100,.415,.004],[.138,.372,.0004],[.158,.43,.0004],[.164,.50,.0004],[.156,.57,.0004],[.138,.612,.0004],[.100,.568,.004],[.055,.535,.008],[.012,.530,.013]],[.075,.5,.0085],ACIER,M.gold);Q.plaque([[-.012,.478,.012],[-.05,.482,.010],[-.05,.518,.010],[-.012,.522,.012]],[-.03,.5,.012],FER,M.gold);
    for(let k=0;k<Q.d.length;k+=11){const d=Q.d.slice(k,k+11);P.v([d[2],d[1],-d[0]],[d[5],d[4],-d[3]],d.slice(6),d[9])}}
  // flèche : encoche à l'origine, pointe vers l'avant
  if(t==='fleche'){P.tube([[0,0,.004],[0,0,-.022]],.0056,[190,36,36],0,{n:8,ref:[0,1,0]});P.tube([[0,0,0],[0,0,-.40],[0,0,-.72]],.0042,[190,150,98],0,{n:6,ref:[0,1,0]});P.tube([[0,0,-.70],[0,0,-.735],[0,0,-.785]],[[.0055,.0055],[.0095,.0045],[.001,.001]],FER,M.gold,{n:6,ref:[0,1,0]});for(let i=0;i<3;i++){const a=i/3*TAU+PI/2,c=cos(a),s=sin(a),q=(r,z)=>[c*r,s*r,z];P.quad(q(.004,-.03),q(.017,-.045),q(.015,-.125),q(.004,-.155),i?[226,220,206]:[168,40,40],0)}}
  return P});
// écu : face vers l'avant, armoiries du joueur ; sangles et bois côté bras
const ecu=()=>piece('ecu',P=>{const n=10,k=12,hw=v=>v<.42?.265:.265*sqrt(max(0,1-((v-.42)/.58)**1.9)),pt=(i,j,e)=>{const v=j/k,x=(i/n*2-1)*hw(v);return[x,.30-v*.76,x*x*1.25+e]};
  for(let j=0;j<k;j++)for(let i=0;i<n;i++)for(const f of[1,0])for(const[a,b]of[[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]]){const p=pt(i+a,j+b,-.008),q=pt(i+a,j+b,.008);if(f)P.v(p,nrm([p[0]*2.5,0,-1]),[(.5+p[0]/.53)*255,clamp((.30-p[1])/.76,0,1)*255,0],M.blason);else P.v(q,nrm([-q[0]*2.5,0,1]),(i>>1)%2?[108,84,60]:[94,71,50],0,.9)}
  const B=[];for(let j=0;j<=k;j++)B.push(pt(0,j,0));for(let j=k-1;j>=0;j--)B.push(pt(n,j,0));P.tube(B,.0115,CUIRF,0,{n:7,ref:[0,0,1]});const T=[];for(let i=0;i<=n;i++)T.push(pt(i,0,0));P.tube(T,.0115,CUIRF,0,{n:7,ref:[0,0,1]});
  for(const[x,w]of[[-.115,.062],[.085,.034]])P.tube([[x,.062,.018],[x,.05,.018+w],[x,.0,.028+w*1.35],[x,-.05,.018+w],[x,-.062,.018]],[[.016,.003],[.016,.003],[.016,.003],[.016,.003],[.016,.003]],CUIR,0,{n:8,ref:[1,0,0]});
  for(const x of[-.115,.085])for(const y of[.066,-.066])P.tube([[x,y,.016],[x,y,.024]],.007,FER,M.gold,{n:8,ref:[0,1,0]});return P});
// arc bandé de t (0 à 1) : poignée à l'origine, corde côté archer
const encoche=t=>.135+.25*t;
function arcP(t){const P=new Piece,Y=.70-.07*t,Z=.135+.17*t,q=u=>[0,Y*u*(1+.05*(1-u)),Z*u**2.1];for(const s of[1,-1]){const L=[];for(let i=0;i<=8;i++){const p=q(i/8);L.push([p[0],p[1]*s,p[2]])}P.tube(L,L.map((_,i)=>[.0145-.0095*i/8,.0165-.0115*i/8]),[104,70,42],0,{n:8});const e=L[8];P.tube([e,ad(e,[0,.02*s,-.004])],.0062,[222,212,186],0,{n:6});P.tube([e,[0,0,encoche(t)]],.0017,CORDE,0,{n:5,cap:0})}P.tube([[0,-.055,0],[0,.055,0]],[[.0165,.019],[.0165,.019]],CUIRF,0,{n:10});return P}

/* ---------- État et gestes ---------- */
const J={t:0,dur:0,coup:'',fait:false,par:0,arc:0,tir:0,bL:false,bR:false,amp:0,ph:0,mv:[0,0],lx:0,lz:0,pas:[0,0],yaw:0,pit:0,dx:0,dy:0,choc:0,fl:[],pf:[],ouvert:false};
const MH={w:new Mesh,v:new Mesh,o:new Mesh};MH.v.pres=true;MH.o.ombre=true;
const GESTES={ // [instant, posture de la main droite : x, y, z, inclinaison, lacet, roulis]
  rien:{d:.42,k:[[0,.24,-.25,-.40,-.2,.1,-.2],[.3,.25,-.24,-.27,-.1,.1,-.2],[.52,.03,-.11,-.68,-.1,.25,-.9],[1,.24,-.25,-.40,-.2,.1,-.2]]},
  epee:{d:.52,k:[[0,.27,-.25,-.50,-.45,0,.22],[.28,.36,-.06,-.40,.35,-.2,-.75],[.52,-.06,-.17,-.62,-1.35,.2,1.0],[.68,-.26,-.30,-.50,-1.5,.3,1.7],[1,.27,-.25,-.50,-.45,0,.22]]},
  masse:{d:.62,k:[[0,.27,-.27,-.48,-.40,0,.20],[.34,.28,.02,-.36,.75,0,-.25],[.56,.10,-.16,-.62,-1.45,.05,.25],[.70,.06,-.33,-.56,-1.9,.05,.3],[1,.27,-.27,-.48,-.40,0,.20]]}};GESTES.hache={...GESTES.masse,d:.66};
const garde0=(t,e)=>{const K=GESTES[e].k;if(!t)return K[0].slice(1);let i=0;while(i<K.length-2&&t>K[i+1][0])i++;const a=K[i],b=K[i+1];return mixP(a.slice(1),b.slice(1),smooth(0,1,(t-a[0])/(b[0]-a[0])))};
function boutons(b){if(J.ouvert)b=0;const l=!!(b&1);if(l&&!J.bL)frapper();J.bL=l;J.bR=!!(b&2)}
function frapper(){if(J.t||porte().main==='arc')return;J.t=1e-4;J.coup=S.eq.main;J.dur=GESTES[J.coup].d;J.fait=false}
const axes=()=>{const c=cos(P1.pit);return basis([-sin(P1.yaw)*c,sin(P1.pit),-cos(P1.yaw)*c])};
// premier impact d'un segment avec les bâtiments, le sol ou un tronc : fraction du trajet, ou null
function impact(a,b){const d=ad(b,a,-1),lo=a.map((v,i)=>min(v,b[i])),hi=a.map((v,i)=>max(v,b[i]));let best=2;
  for(const m of[mesh.castle,mesh.blocks,mesh.dom,mesh.ponts]){const g=m.src;if(!g)continue;const f=g.f,n=g.n*5;for(let i=0;i<n;i+=15){const x=f[i],X=f[i+5],U=f[i+10];if(x<lo[0]&&X<lo[0]&&U<lo[0]||x>hi[0]&&X>hi[0]&&U>hi[0])continue;const z=f[i+2],Z=f[i+7],W2=f[i+12];if(z<lo[2]&&Z<lo[2]&&W2<lo[2]||z>hi[2]&&Z>hi[2]&&W2>hi[2])continue;const y=f[i+1],Y=f[i+6],V2=f[i+11];if(y<lo[1]&&Y<lo[1]&&V2<lo[1]||y>hi[1]&&Y>hi[1]&&V2>hi[1])continue;
      const e=[X-x,Y-y,Z-z],q=[U-x,V2-y,W2-z],p=crs(d,q),k=dot3(e,p);if(abs(k)<1e-10)continue;const s=[a[0]-x,a[1]-y,a[2]-z],u=dot3(s,p)/k;if(u<0||u>1)continue;const r=crs(s,e),v=dot3(d,r)/k;if(v<0||u+v>1)continue;const t=dot3(q,r)/k;if(t>=0&&t<=1&&t<best)best=t}}
  const n=ceil(hypot(...d)/.4)||1;for(let i=1;i<=n;i++){const t=i/n;if(t>=best)break;const p=ad(a,d,t);if(p[1]<groundAt(p[0],p[2])){let l=(i-1)/n,h=t;for(let k=0;k<8;k++){const m=(l+h)/2,q=ad(a,d,m);if(q[1]<groundAt(q[0],q[2]))h=m;else l=m}best=min(best,h);break}}
  for(const t of TREES){if(t.x<lo[0]-.5||t.x>hi[0]+.5||t.z<lo[2]-.5||t.z>hi[2]+.5||!freeC(t.x,t.z))continue;const r=.2*t.s,ux=a[0]-t.x,uz=a[2]-t.z,A=d[0]*d[0]+d[2]*d[2],B=ux*d[0]+uz*d[2],C=ux*ux+uz*uz-r*r,D2=B*B-A*C;if(D2<0||A<1e-9||C<0)continue;const k=(-B-sqrt(D2))/A;if(k>=0&&k<best&&a[1]+d[1]*k<hAt(t.x,t.z)+4*t.s)best=k}
  return best<=1?best:null}
const poussiere=(p,n)=>{for(let i=0;i<n;i++)J.pf.push({p:p.slice(),v:[(Math.random()-.5)*1.1,Math.random()*.9,(Math.random()-.5)*1.1],t:0})};
function decocher(t){const b=axes(),e=[P1.x,P1.ey,P1.z],v=lerp(12,46,t);J.fl.push({p:ad(ad(e,b.u,-.07),b.f,.35),d:b.f,v:b.f.map(q=>q*v),t:0,vol:true});if(J.fl.length>40)J.fl.shift()}
function herosPas(dt){const e=porte(),ouvert=J.ouvert;
  // frappe
  if(J.t){J.t+=dt/J.dur;if(!J.fait&&J.t>.5){J.fait=true;const b=axes(),o=[P1.x,P1.ey,P1.z],l=J.coup==='rien'?1:1.7,k=impact(o,ad(o,b.f,l));if(k!=null){J.choc=1;poussiere(ad(o,b.f,l*k-.04),J.coup==='rien'?2:5)}}if(J.t>=1){J.t=0;if((J.bL||keys.KeyF)&&!ouvert)frapper()}}
  else if(keys.KeyF&&!ouvert)frapper();
  J.choc=max(0,J.choc-dt*5);
  // parade et tir
  const leve=!ouvert&&e.gauche==='ecu'&&(J.bR||keys.KeyC);J.par+=((leve?1:0)-J.par)*min(1,dt*11);if(J.par<.002)J.par=0;
  if(e.main==='arc'&&!ouvert&&(J.bL||keys.KeyF)&&!J.tir)J.arc=min(1,J.arc+dt/.85);else if(J.arc){if(e.main==='arc'&&!ouvert&&!J.tir&&J.arc>.22){decocher(smooth(0,1,J.arc));J.tir=1}J.arc=max(0,J.arc-dt*(J.tir?9:3))}
  if(J.tir)J.tir=max(0,J.tir-dt/.55);
  for(const f of J.fl)if(f.vol){f.t+=dt;const q=ad(ad(f.p,f.v,dt),[0,-4.9*dt*dt,0]);f.v[1]-=9.8*dt;f.d=nrm(f.v);const tip=ad(f.p,f.d,.5),k=impact(tip,ad(q,f.d,.5));if(k!=null){const c=ad(tip,ad(ad(q,f.d,.5),tip,-1),k);f.p=ad(c,f.d,-.68);f.vol=false;f.fin=c[1]<-1.2||abs(c[0])>HALF||abs(c[2])>HALF;if(!f.fin)poussiere(c,3)}else{f.p=q;f.fin=f.t>9||f.p[1]<-20}}
  J.fl=J.fl.filter(f=>!f.fin);for(const p of J.pf){p.t+=dt*1.9;p.p=ad(p.p,p.v,dt)}J.pf=J.pf.filter(p=>p.t<1);
  $('wVise').hidden=!(J.arc>.05)}

/* ---------- Dessin ---------- */
// coude ou genou : articulation à l1 de a et l2 de b, pliée vers p ; rapproche a si b est hors de portée
function plie(a,b,l1,l2,p){let v=ad(b,a,-1),d=hypot(...v);const m=(l1+l2)*.992;if(d>m){a=ad(b,v,-m/d);v=ad(b,a,-1);d=m}const u=nrm(v),k=clamp((l1*l1-l2*l2+d*d)/(2*d),-l1,l1),h=sqrt(max(0,l1*l1-k*k)),q=nrm(ad(p,u,-dot3(p,u)));return[a,ad(ad(a,u,k),q,h)]}
function brasV(g,s,F,ferme,C,B,e){const w=ptF(F,ferme?[POIGN[0]*s,0,POIGN[2]]:[0,0,.008]),[a,c]=plie(ptF(B,[.20*s,1.40,.02]),w,LB1,LB2,ad(ad(C.y.map(v=>-v),C.x,.75*s),C.z,.25));pousse(g,bras(e.torse),vise(a,c,C.z),s);pousse(g,avant(e.torse),vise(c,w,F.z),s);pousse(g,(ferme?poing:paume)(e.mains),F,s)}
function heros(dt){
  if(!walkOn){if(MH.w.n)MH.w.n=MH.v.n=MH.o.n=0;return}
  const e=porte(),b=axes(),kx=min(1,W/H/1.25),vit=hypot(P1.x-J.lx,P1.z-J.lz)/max(dt,.001);
  // déplacement vu du corps, pour orienter la foulée
  if(vit<14&&vit>.3){const x=(P1.x-J.lx)/dt/vit,z=(P1.z-J.lz)/dt/vit,k=min(1,dt*10);J.mv[0]+=(x*cos(P1.yaw)-z*sin(P1.yaw)-J.mv[0])*k;J.mv[1]+=(x*sin(P1.yaw)+z*cos(P1.yaw)-J.mv[1])*k;J.ph+=vit*dt*3.1}
  J.amp+=((vit>.3&&vit<14?min(1,.45+vit*.12):0)-J.amp)*min(1,dt*8);J.lx=P1.x;J.lz=P1.z;
  J.dx+=(clamp(angd(P1.yaw,J.yaw)*.5,-.05,.05)-J.dx)*min(1,dt*9);J.dy+=(clamp((P1.pit-J.pit)*.5,-.04,.04)-J.dy)*min(1,dt*9);J.yaw=P1.yaw;J.pit=P1.pit;
  for(const p of J.pf)inst.puff.add(...p.p,0,1,1,1,0,.08+.35*p.t*(1-p.t));
  const C={x:b.r,y:b.u,z:b.f.map(v=>-v),o:[P1.x,P1.ey,P1.z]},cy=cos(P1.yaw),sy=sin(P1.yaw),rec=.15+.10*smooth(-.35,-1.1,P1.pit),B={x:[cy,0,-sy],y:[0,1,0],z:[sy,0,cy],o:[P1.x+sy*rec,P1.ey-1.68,P1.z+cy*rec]};
  /* corps et jambes, à leur vraie place */
  let g=new Geo(24000);pousse(g,buste(e.torse),B);
  for(const s of[1,-1]){const i=s>0?0:1,ph=J.ph+(s>0?0:PI),av=cos(ph)*.33*J.amp,lev=max(0,sin(ph))*.17*J.amp,l=[s*.105+J.mv[0]*av,0,J.mv[1]*av-.05-s*.05*(1-J.amp)],p=ptF({...B,o:[B.o[0],P1.y,B.o[2]]},l);
    const h=clamp(floorAt(p[0],p[2],P1.y)-P1.y,-.35,.4);J.pas[i]+=((h||0)-J.pas[i])*min(1,dt*14);p[1]=P1.y+J.pas[i]+.082+lev;const av2=B.z.map(v=>-v),[a,k]=plie(ptF(B,[s*.100,.93,0]),p,LJ1,LJ2,ad(av2,B.x,s*.12));
    pousse(g,cuisse(e.jambes),vise(a,k,B.z),s);pousse(g,jambe(e.jambes),vise(k,p,B.z),s);const t=-max(0,sin(ph))*.5*J.amp*(J.mv[1]<=0?1:-.4),o=pose([0,0,0,t,-s*.13,0]);pousse(g,pied(e.jambes),{...dans({...B,o:p},{...o,o:[0,0,0]}),o:p},s)}
  // au loin, une flèche épaissie reste visible
  for(const f of J.fl){const z=f.d.map(v=>-v),x=nrm(crs([0,1,.001],z)),k=clamp(hypot(...ad(f.p,C.o,-1))/5,1,3.5),y=crs(z,x);pousse(g,armeP('fleche'),{x:x.map(v=>v*k),y:y.map(v=>v*k),z,o:f.p})}
  MH.w.set(g);
  g=new Geo(3000);pousse(g,tete(e.tete),B);MH.o.set(g);
  /* mains et armes, liées au regard */
  g=new Geo(24000);const q=J.amp*(1-.6*J.arc),bx=sin(J.ph)*.011*q-J.dx*-.6,by=-abs(cos(J.ph))*.014*q-J.dy*.6-.16*smooth(-.55,-1.2,P1.pit),pl=(p,s=0)=>{const r=p.slice();r[0]=r[0]*kx+bx;r[1]+=by;return dans(C,pose(r))};
  if(e.main==='arc'){const t=smooth(0,1,J.arc),an=.02*sin(T*1.7)*t*(1-.5*t)*.3,F=pl(mixP([-.17,-.23,-.55,-.15,.12,-.55],[-.035+an*.2,-.125+an*.3,-.62,0,0,-.10],smooth(0,.35,J.arc))),A=arcP(J.tir?0:t);pousse(g,A,F);brasV(g,-1,F,true,C,B,e);
    const corde=ptF(F,[0,0,encoche(J.tir?0:t)]),prise=J.tir?0:smooth(0,.22,J.arc),rep=pl([.27,-.27+(J.tir?.05*sin(J.tir*PI):0),-.42,-.3,.1,-.1]),R=prise>=1?{...F,o:corde}:{...rep,o:mixP(rep.o,corde,prise)};
    if(prise>=1){const v=ptF(F,[.021,.012,0]),z=nrm(ad(corde,v,-1)),x=nrm(crs(F.y,z));pousse(g,armeP('fleche'),{x,y:crs(z,x),z,o:corde});const G=pose([0,0,0,0,.1,-.25]);brasV(g,1,{...dans({...F,o:[0,0,0]},G),o:ad(corde,z,.004)},true,C,B,e)}
    else{if(J.arc>0&&!J.tir||J.tir<.5){const z=nrm(ad(R.z,R.y,.9));const x=nrm(crs(R.y,z));pousse(g,armeP('fleche'),{x,y:crs(z,x),z,o:ad(R.o,z,.10)})}brasV(g,1,R,true,C,B,e)}}
  else{const m=e.main,c=J.t&&J.coup===m,p=garde0(c?J.t:0,m);p[2]+=J.choc*.10;p[3]+=J.choc*.35;
    if(m==='rien'&&!c){const sw=sin(J.ph+PI/2)*.07*q;brasV(g,1,pl([.27,-.265+sin(T*1.3)*.003,-.36-sw,.28,.30,-.95]),false,C,B,e)}
    else{p[1]+=sin(T*1.3)*.004;const F=pl(p);if(m!=='rien')pousse(g,armeP(m),F);brasV(g,1,F,true,C,B,e)}
    if(e.gauche==='ecu'){const F=pl(mixP([-.36,-.33-.10*(1-kx),-.50,-.18,.34,.10],[-.05,-.19,-.44,.02,.03,0],J.par));pousse(g,ecu(),F);
      // l'avant-bras passe dans les sangles, la main serre la seconde
      const G=pose([.085,0,.072,0,-PI/2+.25,0]),K=dans(F,G);brasV(g,-1,K,true,C,B,e)}
    else if(m==='rien'&&c)brasV(g,-1,pl([-.20,-.20,-.38,-.1,-.2,.5]),true,C,B,e);
    else{const sw=sin(J.ph+PI/2)*.07*q;brasV(g,-1,pl([-.27,-.265+sin(T*1.3+1)*.003,-.36+sw,.28,-.30,.95]),false,C,B,e)}}
  MH.v.set(g)}

/* ---------- Heaume et chapel : ce qu'ils cachent ---------- */
function visiere(){const c=$('vis'),o=walkOn?EQ.tete[1][porte().tete].o||0:0,k=o+'/'+W+'/'+innerHeight;c.hidden=!o;if(!o||visiere.k===k)return;visiere.k=k;const w=c.width=min(1280,W),h=c.height=round(w*innerHeight/W),x=c.getContext('2d');
  if(o===1){const y=h*.15,z=h*.30;x.shadowColor='#000';x.shadowBlur=h*.02;const q=x.createLinearGradient(0,0,0,z);q.addColorStop(0,'#0b0b0c');q.addColorStop(.55,'#1b1c1f');q.addColorStop(1,'#2c2e33');x.fillStyle=q;x.beginPath();x.moveTo(-9,-9);x.lineTo(w+9,-9);x.lineTo(w+9,z);x.quadraticCurveTo(w*.5,y*.72,-9,z);x.fill();x.shadowBlur=0;x.strokeStyle='#6d7078';x.lineWidth=h*.006;x.beginPath();x.moveTo(-9,z);x.quadraticCurveTo(w*.5,y*.72,w+9,z);x.stroke();return}
  const q=x.createRadialGradient(w/2,h*.45,h*.1,w/2,h*.5,w*.6);q.addColorStop(0,'#17171a');q.addColorStop(1,'#050506');x.fillStyle=q;x.fillRect(0,0,w,h);
  const trou=(f,b)=>{x.save();x.globalCompositeOperation='destination-out';x.filter=`blur(${b}px)`;x.fillStyle='#000';x.beginPath();f();x.fill();x.restore()},y0=h*.335,y1=h*.625,r=h*.035,mx=w*.03,nz=w*.022;
  trou(()=>{x.roundRect(mx,y0,w/2-nz-mx,y1-y0,r);x.roundRect(w/2+nz,y0,w/2-nz-mx,y1-y0,r)},h*.008);
  // les deux yeux voient en partie derrière le nasal
  x.save();x.globalCompositeOperation='destination-out';x.globalAlpha=.62;x.fillRect(w/2-nz*1.15,y0+r*.3,nz*2.3,y1-y0-r*.6);x.restore();
  for(let j=0;j<4;j++)for(let i=0;i<5;i++)for(const s of[-1,1])trou(()=>x.arc(w/2+s*(w*.09+i*h*.062+(j%2)*h*.031),h*.735+j*h*.052,h*.0085,0,TAU),h*.004)}

/* ---------- Panneau ---------- */
function equiper(k,v){const e=porte();e[k]=v;if(k==='main'&&v==='arc'&&e.gauche==='ecu'){e.gauche='rien';toast("L'arc se tient à deux mains : l'écu est posé")}if(k==='gauche'&&v==='ecu'&&e.main==='arc'){e.main='rien';toast("L'arc se tient à deux mains : il est posé")}J.t=0;J.arc=J.tir=0;dirty=true;visiere()}
function equipUI(){const e=porte(),p=$('eqL');p.textContent='';
  for(const[k,[titre,l]]of Object.entries(EQ)){const r=el('div',{className:'ic'});for(const[id,o]of Object.entries(l)){const s=[o.p&&'protection '+o.p,o.b&&'parade '+o.b,o.v&&'vitesse -'+o.v+' %',o.o&&'vision réduite'].filter(Boolean).join(', '),b=el('button',{className:e[k]===id?'on':'',ariaPressed:e[k]===id},el('span',{textContent:o.n}),...(s?[el('small',{textContent:s})]:[]));b.onclick=()=>{equiper(k,id);equipUI();$('eqL').querySelectorAll('.ic')[Object.keys(EQ).indexOf(k)].children[Object.keys(l).indexOf(id)].focus()};r.append(b)}p.append(el('h3',{textContent:titre}),r)}
  const v=somme('b');$('eqS').innerHTML=[['Protection',protection()+(v?' (+'+v+' en parade)':'')],['Vitesse','-'+somme('v')+' %'],['Vision',VUE[EQ.tete[1][e.tete].o||0]]].map(([a,b])=>`<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}
function equipOuvre(o){J.ouvert=o;$('equip').hidden=!o;if(o){J.bL=J.bR=false;for(const k in keys)keys[k]=0;try{document.exitPointerLock?.()}catch{}equipUI()}else document.activeElement?.blur?.()}
// à l'entrée et à la sortie de la visite
function herosEntre(){Object.assign(J,{t:0,par:0,arc:0,tir:0,bL:false,bR:false,fl:[],pf:[],amp:0,lx:P1.x,lz:P1.z,yaw:P1.yaw,pit:P1.pit});visiere.k='';visiere();$('wGestes').hidden=!coarse}
function herosSort(){equipOuvre(false);visiere();$('wVise').hidden=true}
const herosEchap=()=>J.ouvert?(equipOuvre(false),true):false;
$('wEq').onclick=()=>equipOuvre(true);$('eqOk').onclick=()=>equipOuvre(false);
addEventListener('keydown',e=>{if(walkOn&&e.code==='KeyI'&&!e.repeat)equipOuvre(!J.ouvert)});addEventListener('resize',()=>{if(typeof S==='object'&&S)visiere()});
for(const[id,k]of[['wFrap','KeyF'],['wPar','KeyC']]){const b=$(id);b.onpointerdown=e=>{e.preventDefault();try{b.setPointerCapture(e.pointerId)}catch{}keys[k]=1};b.onpointerup=b.onpointercancel=b.onlostpointercapture=()=>keys[k]=0}
