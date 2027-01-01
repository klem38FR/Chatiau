'use strict';
/* Les villageois : modèles construits ici (corps articulé, costumes, outils), gestes calculés par la carte graphique (GENS dans moteur.js).
   Repère : x vers la gauche du personnage, y en haut, z vers l'avant. Les membres sont modelés depuis leur articulation, vers le bas. */

const silhouettes=(()=>{ // tout le modelage reste local : ces noms courts servent aussi ailleurs
const OS={torse:0,jupe:1,cuisseG:2,jambeG:3,cuisseD:4,jambeD:5,brasG:6,avantG:7,brasD:8,avantD:9,tete:10,piedG:11,piedD:12,houe:13,pic:14,hache:15,houlette:16,sac:17,panier:18,marteau:19,billot:20};
// teinte d'une surface : peau, étoffe principale, seconde étoffe, cheveux, couleur fixe, métal
const TE={peau:0,drap:1,drap2:2,poil:3,fixe:4,fer:5};
const LING=[184,172,146],PAILLE=[196,164,92],CUIRG=[70,48,32],SOMBRE=[48,36,28],MANCHE=[134,100,64],FERG=[104,101,98],CHAIR=[204,152,122];

class Corps{
  constructor(fin){this.g=new Geo(8000);this.g.at(0,0,0);this.fin=fin}
  n(a,b){return this.fin?a:b}
  // nappe de points P[j][i], fermée en tour (tour) ou non ; normale tournée à l'opposé de c (ou de l'axe de chaque rang)
  nappe(os,te,P,col,{tour=true,c=null,env=false,ao=1}={}){const J=P.length,I=P[0].length,m=40+OS[os]*6+te,g=this.g,V=(j,i)=>P[clamp(j,0,J-1)][tour?(i+I)%I:clamp(i,0,I-1)],C=P.map(r=>c||r.reduce((a,p)=>ad(a,p,1/I),[0,0,0]));
    const N=P.map((r,j)=>r.map((p,i)=>{let n=crs(ad(V(j,i+1),V(j,i-1),-1),ad(V(j+1,i),V(j-1,i),-1));if(hypot(...n)<1e-9)n=ad(C[j],C[j===0?1:j-1],-1);n=nrm(n);const o=c?ad(p,c,-1):ad(p,C[j],-1);if(dot3(n,o)<0&&hypot(...o)>1e-6)n=n.map(v=>-v);return n}));
    const co=typeof col==='function'?col:()=>col,oc=typeof ao==='function'?ao:()=>ao;
    for(let j=0;j+1<J;j++)for(let i=0;i<(tour?I:I-1);i++){const k=(i+1)%I;for(const t of[[[j,i],[j,k],[j+1,k]],[[j,i],[j+1,k],[j+1,i]]]){const[a,b,d]=t.map(([u,w])=>P[u][w]),f=crs(ad(b,a,-1),ad(d,a,-1));if(hypot(...f)<1e-10)continue;const s=dot3(f,N[t[0][0]][t[0][1]])+dot3(f,N[t[1][0]][t[1][1]])+dot3(f,N[t[2][0]][t[2][1]])<0,q=s?[t[0],t[2],t[1]]:t;
      for(const[u,w]of q)g.v(...P[u][w],...N[u][w],co(u,w),m,oc(u,w));
      if(env&&this.fin)for(const[u,w]of[q[0],q[2],q[1]])g.v(...P[u][w],...N[u][w].map(v=>-v),co(u,w),m,.75*oc(u,w))}}return this}
  // anneaux horizontaux : [y, demi-largeur, avant, arrière, décalage x, décalage z]
  tour(os,te,R,col,n,o={}){if(!this.fin&&R.length>5&&typeof col!=='function')R=R.filter((_,i)=>i%2===0||i===R.length-1);return this.nappe(os,te,R.map(([y,a,f,b=f,x=0,z=0])=>Array.from({length:n},(_,i)=>{const t=i/n*TAU,c=cos(t),k=1+(o.pli?o.pli(t,y):0);return[x+sin(t)*a*k,y,z+c*(c>0?f:b)*k]})),col,o)}
  tube(os,te,pts,r,col,n,o={}){const J=pts.length;let x=null;const P=pts.map((p,j)=>{const t=nrm(ad(pts[min(J-1,j+1)],pts[max(0,j-1)],-1));if(!x)x=nrm(crs(abs(t[2])<.9?[0,0,1]:[1,0,0],t));else x=nrm(ad(x,t,-dot3(x,t)));const y=crs(t,x),q=Array.isArray(r)?r[j]:r;return Array.from({length:n},(_,i)=>{const a=i/n*TAU;return ad(ad(p,x,cos(a)*q),y,sin(a)*q)})});if(!o.ouvert){P.unshift(P[0].map(()=>pts[0]));P.push(P[1].map(()=>pts[J-1]))}return this.nappe(os,te,P,col,o)}
  boule(os,te,c,r,col,n=8,o={}){const k=max(4,n>>1);return this.nappe(os,te,Array.from({length:k+1},(_,j)=>{const b=j/k*PI;return Array.from({length:n},(_,i)=>{const a=i/n*TAU;return[c[0]+sin(b)*cos(a)*r[0],c[1]-cos(b)*r[1],c[2]+sin(b)*sin(a)*r[2]]})}),col,{c,...o})}
}

/* ---------- Tête : profils selon la hauteur t, du menton (0) au sommet (1) ---------- */
const TY=1.505,TH=.232,PROF=[[0,.020,.052,-.010],[.04,.036,.070,.020],[.10,.046,.0765,.040],[.17,.054,.073,.056],[.25,.061,.0765,.070],[.34,.067,.078,.082],[.44,.071,.0745,.092],[.54,.0745,.082,.099],[.64,.076,.083,.101],[.76,.073,.076,.096],[.87,.060,.058,.080],[.95,.039,.036,.052],[1,.002,.002,.002]];
const profil=t=>{let i=0;while(i<PROF.length-2&&t>PROF[i+1][0])i++;const a=PROF[i],b=PROF[i+1],k=clamp((t-a[0])/(b[0]-a[0]),0,1);return[1,2,3].map(q=>lerp(a[q],b[q],k))},cloche=(v,m,s)=>Math.exp(-((v-m)*(v-m))/(s*s));
function peauTete(a,t,e=0){const[w,f,b]=profil(t),s=sin(a),c=cos(a),sq=1-.10*abs(s*c);let x=s*w/sq,z=.008+c*(c>0?f:b)/sq;if(!e&&c>0){const ax=abs(x);z+=.021*cloche(x,0,.0105)*smooth(.50,.31,t)*smooth(.245,.285,t)+.008*cloche(x,0,.010)*cloche(t,.47,.08);z-=.0085*cloche(ax,.030,.015)*cloche(t,.465,.05);z+=.003*cloche(ax,.038,.018)*cloche(t,.33,.06)+.003*cloche(x,0,.02)*cloche(t,.175,.03)-.0025*cloche(x,0,.018)*cloche(t,.135,.022)}
  const l=hypot(x,z)||1,k=1+e*smooth(1,.93,t)/l;return[x*k,TY+t*TH+e*.9*smooth(.55,1,t),z*k]}
const LT=[0,.04,.10,.145,.185,.22,.26,.30,.35,.41,.465,.52,.58,.68,.78,.87,.95,1],LTB=[0,.10,.25,.45,.62,.80,.93,1];
// ouverture du visage en arche, de l'angle o sur les joues à 0 sur le front
const arche=(o,a,b)=>t=>t<=a?o:t>=b?0:o*sqrt(1-((t-a)/(b-a))**2);
// coque autour de la tête (cheveux, coiffe, capuche) : ouverte devant de l'angle ouv(t), épaisseur ep(t, a)
function coque(k,te,ouv,ep,col,t0=0,t1=1,env=false){const J=k.n(11,6),I=k.n(20,10);k.nappe('tete',te,Array.from({length:J+1},(_,j)=>{const t=lerp(t0,t1,j/J),o=ouv(t);return Array.from({length:I+1},(_,i)=>{const a=lerp(o,TAU-o,i/I);return peauTete(a,t,ep(t,a))})}),col,{tour:false,c:[0,TY+TH*.5,0],env})}
function tete(k,o){const L=k.fin?LT:LTB,I=k.n(28,10);
  k.nappe('tete',TE.peau,L.map(t=>Array.from({length:I},(_,i)=>{const s=i/I*2-1;return peauTete(PI*Math.sign(s)*abs(s)**(k.fin?1.45:1),t)})),(j,i)=>{const t=L[j],s=i/I*2-1,x=abs(s);return k.fin&&t>.24&&t<.37&&x>.18&&x<.5?[212,142,116]:CHAIR},{c:[0,TY+TH*.48,0],ao:(j)=>L[j]<.08?.6:1});
  k.tour('tete',TE.peau,[[1.40,.060,.055,.060,0,-.006],[1.46,.050,.048,.053,0,-.004],[1.535,.049,.040,.054,0,-.004]],CHAIR,k.n(12,6),{ao:.72});
  // yeux : blanc, iris et pupille affleurant la peau, sous la paupière ; le modèle léger garde le blanc et l'iris
  const ye=TY+TH*.465;for(const s of[1,-1]){k.boule('tete',TE.fixe,[s*.0305,ye,k.n(.0655,.0715)],[.0165,k.n(.0112,.0125),.0125],[226,220,210],k.n(12,6));k.boule('tete',TE.fixe,[s*.0300,ye,k.n(.0735,.0800)],[k.n(.0078,.0090),k.n(.0088,.0100),.0062],o.yeux||[74,50,30],k.n(10,5));if(k.fin)k.boule('tete',TE.fixe,[s*.0300,ye,.0770],[.0040,.0044,.0034],[12,10,9],8)}
  if(k.fin){for(const s of[1,-1]){
      k.tube('tete',TE.peau,[[s*.0130,ye+.0030,.0700],[s*.0215,ye+.0105,.0760],[s*.0310,ye+.0125,.0770],[s*.0410,ye+.0090,.0725],[s*.0475,ye+.0010,.0640]],[.0016,.0026,.0028,.0026,.0016],[120,78,58],5);
      k.tube('tete',TE.poil,[[s*.013,ye+.0245,.0915],[s*.022,ye+.0285,.0910],[s*.033,ye+.0285,.0875],[s*.048,ye+.0215,.0765]],[.0022,.0034,.0032,.0014],[170,170,170],5);
      if(o.oreilles)k.boule('tete',TE.peau,[s*.0755,TY+TH*.42,-.006],[.008,.029,.017],[206,146,118],8)}
    k.tube('tete',TE.peau,[[-.022,TY+TH*.163,.0715],[-.008,TY+TH*.170,.0800],[.008,TY+TH*.170,.0800],[.022,TY+TH*.163,.0715]],[.0015,.0038,.0038,.0015],[176,96,84],6)}}
const barbe=(k,l=1)=>{const J=k.n(6,3),I=k.n(18,8);k.nappe('tete',TE.poil,Array.from({length:J+1},(_,j)=>{const v=j/J;return Array.from({length:I+1},(_,i)=>{const a=lerp(-1.75,1.75,i/I),q=abs(a)/1.75,h=lerp(.135,.50,q**2.2),t=lerp(-.02,h,v),p=peauTete(a,clamp(t,.02,1),.010*(1-.6*q)*smooth(1.02,.7,v)+.003);return[p[0],p[1]-.042*l*(1-v)**1.5*(1-q*q),p[2]+.014*l*(1-v)*(1-q)]})}),(j,i)=>{const u=168+60*hash(i,j);return[u,u,u]},{tour:false,c:[0,TY+.06,0],env:true});
  if(k.fin)k.tube('tete',TE.poil,[[-.033,TY+TH*.165,.066],[-.014,TY+TH*.222,.0835],[0,TY+TH*.235,.0865],[.014,TY+TH*.222,.0835],[.033,TY+TH*.165,.066]],[.003,.006,.0055,.006,.003],[196,196,196],6)};
const cheveux=(k,bas=.16,front=.80)=>coque(k,TE.poil,arche(1.32,.50,front),(t,a)=>.008+.005*sin(a*9+t*7)*.5,(j,i)=>{const u=150+80*hash(i,3);return[u,u,u]},bas,1,true);
const coifs={
  paille(k){cheveux(k,.10,.84);const n=k.n(26,12),w=t=>.010*sin(t*3+1);k.nappe('tete',TE.fixe,[[.205,-.018],[.19,-.005],[.15,.006],[.100,.016],[.094,.045],[.084,.088],[.055,.108],[.0,.112]].map(([r,y],j)=>Array.from({length:n},(_,i)=>{const t=i/n*TAU;return[sin(t)*r*.97,TY+TH*.70+y+(j<3?w(t)*(r/.2)**3:0),cos(t)*r*1.06]})),(j,i)=>{const u=.86+.2*hash(i*3,j);return PAILLE.map(v=>v*u)},{c:[0,TY+TH*.55,0],env:true});
    k.tour('tete',TE.fixe,[[TY+TH*.77,.1015,.109,.109],[TY+TH*.86,.0985,.106,.106]],[104,62,42],n,{})},
  chaperon(k){// capuche à cornette, tombant en pèlerine sur les épaules
    coque(k,TE.drap2,t=>arche(1.0,.42,.90)(t)+.25*smooth(.12,0,t),(t,a)=>.016+.016*smooth(1.2,2.6,min(a,TAU-a))*smooth(1,.3,t)+.006*smooth(.55,.9,t),[150,150,150],-.03,1,true);
    k.tube('tete',TE.drap2,[[0,TY+TH*.90,-.06],[0,TY+TH*.86,-.125],[.006,TY+TH*.52,-.165],[.012,TY-.03,-.168],[.016,TY-.13,-.160]],[.050,.040,.026,.020,.009],[142,142,142],k.n(8,5));
    pelerine(k,TE.drap2)},
  beguin(k){// coiffe de lin nouée sous le menton
    cheveux(k,.12,.80);coque(k,TE.fixe,arche(1.42,.42,.90),t=>.0165,LING,.22,1,true);if(k.fin)for(const s of[1,-1])k.tube('tete',TE.fixe,[[s*.071,TY+TH*.30,.022],[s*.052,TY+TH*.05,.036],[s*.012,TY-.012,.048]],[.006,.005,.004],LING,5);k.boule('tete',TE.fixe,[0,TY-.014,.050],[.012,.009,.009],LING,6)},
  nue(k){cheveux(k,.0,.82)},
  voile(k){// voile et guimpe de lin
    coque(k,TE.fixe,t=>1.02,t=>.010,[176,164,139],-.10,.50,true);k.tour('tete',TE.fixe,[[TY-.085,.095,.090,.092],[TY-.05,.070,.072,.074],[TY-.01,.058,.066,.062],[TY+.02,.056,.062,.07]],[176,164,139],k.n(18,9),{pli:(t,y)=>.03*sin(t*7+y*60)});
    const J=k.n(12,6),I=k.n(24,12);k.nappe('tete',TE.fixe,Array.from({length:J+1},(_,j)=>{const v=j/J;return Array.from({length:I+1},(_,i)=>{const s=i/I*2-1,a=PI+s*lerp(1.95,PI-.38*smooth(.80,.62,v)*0-.001,smooth(.45,.86,v));if(v>.42){const t=lerp(.30,1,(v-.42)/.58);return peauTete(a,t,.021)}const p=peauTete(a,.30,.021),q=1-v/.42,f=.05*q+.010*q*sin(s*17);return[p[0]*(1+f*7.5),lerp(TY-.15,p[1],v/.42),p[2]*(1+f*3)-.02*q]})}),LING,{tour:false,c:[0,TY+.06,0],env:true})},
  foulard(k){// linge de couleur noué sur la nuque, tresse dans le dos
    cheveux(k,.10,.80);coque(k,TE.drap2,arche(1.62,.44,.84),(t,a)=>.0165+.003*sin(a*6),[150,150,150],.36,1,true);k.boule('tete',TE.drap2,[0,TY+TH*.36,-.118],[.022,.018,.016],[150,150,150],8);for(const s of[1,-1])k.tube('tete',TE.drap2,[[0,TY+TH*.36,-.12],[s*.022,TY+TH*.12,-.135],[s*.03,TY-.03,-.128]],[.008,.014,.003],[146,146,146],5);
    const P=[],R=[];for(let i=0;i<=k.n(14,5);i++){const v=i/k.n(14,5);P.push([.006*sin(v*26),TY+.05-v*.33,-.100-.040*smooth(0,.35,v)-.012*v]);R.push((.019+.0045*sin(v*52))*(1-.45*v))}k.tube('tete',TE.poil,P,R,[200,200,200],k.n(8,5))}};
const pelerine=(k,te)=>k.tour('torse',te,[[1.20,.278,.158,.160],[1.27,.278,.154,.160],[1.35,.266,.142,.150],[1.405,.238,.122,.134],[1.445,.155,.098,.110],[1.47,.088,.082,.086],[1.50,.074,.074,.078]],[150,150,150],k.n(24,12),{env:true,pli:(t,y)=>.045*sin(t*8+1)*smooth(1.45,1.24,y)});

/* ---------- Corps et costume ---------- */
function main(k,os,s){const q=s;// main à demi fermée autour de l'axe z, paume vers le corps ; prise à 31,5 cm du coude
  if(!k.fin){k.boule(os,TE.peau,[0,-.298,0],[.020,.050,.036],CHAIR,6);return}
  k.boule(os,TE.peau,[q*.010,-.282,0],[.0155,.042,.039],CHAIR,10);for(let i=0;i<4;i++){const z=.027-i*.0178,l=[.92,1,.97,.82][i],r=[.0085,.0088,.0085,.0076][i];k.tube(os,TE.peau,[[q*.014,-.300,z],[q*.017,-.300-.030*l,z],[q*.002,-.300-.047*l,z],[-q*.016,-.300-.036*l,z]],[r,r*1.04,r,r*.82],CHAIR,6)}
  k.tube(os,TE.peau,[[q*.004,-.262,.030],[-q*.010,-.288,.046],[-q*.018,-.312,.036]],[.0115,.0100,.0078],CHAIR,6)}
function membres(k,o){const n=k.n(12,6),f=o.femme?.88:1;for(const[c,s]of[['G',1],['D',-1]]){
    k.tour('bras'+c,TE.drap,[[.040,.0005,.0005],[.034,.034*f,.036*f],[.010,.053*f,.056*f],[-.04,.056*f,.059*f],[-.13,.054*f,.054*f],[-.24,.049*f,.050*f],[-.285,.046*f,.047*f],[-.315,.030,.030],[-.325,.0005,.0005]],[160,160,160],n,{pli:(t,y)=>.03*sin(t*3+y*40)});
    const A='avant'+c;if(o.manches){// manches retroussées sur la chemise
      k.tour(A,TE.peau,[[-.06,.037*f,.039*f],[-.12,.037*f,.038*f],[-.19,.029*f,.031*f],[-.245,.0225,.0275],[-.265,.018,.026]],CHAIR,n,{});k.tour(A,TE.fixe,[[.04,.0005,.0005],[.03,.040*f,.041*f],[-.05,.049*f,.050*f],[-.085,.052*f,.053*f],[-.098,.049*f,.050*f],[-.10,.034*f,.036*f]],LING,n,{pli:(t,y)=>.05*sin(t*4+y*80)})}
    else{k.tour(A,TE.peau,[[-.20,.025,.029],[-.245,.0225,.0275],[-.265,.018,.026]],CHAIR,n,{});k.tour(A,TE.drap,[[.045,.0005,.0005],[.03,.043*f,.044*f],[-.06,.045*f,.047*f],[-.15,.037*f,.039*f],[-.225,.033*f,.035*f],[-.232,.024,.028]],[158,158,158],n,{pli:(t,y)=>.03*sin(t*3+y*60)});k.tour(A,TE.fixe,[[-.222,.030*f,.032*f],[-.240,.029*f,.031*f],[-.241,.022,.027]],LING,n,{})}
    main(k,A,s);
    // jambes : chausses, bandes et souliers
    if(!o.femme){k.tour('cuisse'+c,TE.fixe,[[.03,.058,.060],[-.06,.066,.066],[-.20,.066,.068],[-.36,.054,.058],[-.43,.050,.054],[-.46,.034,.036],[-.465,.0005,.0005]],o.chausses,n,{ao:(j)=>j<3?.55:.9});
      k.tour('jambe'+c,TE.fixe,[[.045,.0005,.0005],[.03,.046,.050],[-.03,.049,.050,.052],[-.12,.050,.046,.064],[-.22,.043,.042,.053],[-.33,.034,.037,.038],[-.42,.036,.040,.042]],o.chausses,n,{pli:(t,y)=>.025*sin(y*90+t)});
      if(o.bandes)for(let i=0;i<k.n(6,3);i++){const y=-.10-i*k.n(.05,.10);k.tour('jambe'+c,TE.fixe,[[y,.0535-i*k.n(.0022,.005),.0515-i*k.n(.0012,.003),.067-i*k.n(.0042,.009)],[y-.030,.052-i*k.n(.0022,.005),.050-i*k.n(.0012,.003),.064-i*k.n(.0042,.009)]],i%2?[168,154,126]:[156,142,114],n,{})}}
    else k.tour('jambe'+c,TE.fixe,[[-.18,.042,.042,.050],[-.33,.033,.036,.037],[-.42,.034,.038,.040]],[150,138,112],k.n(8,5),{});
    const S='pied'+c;k.nappe(S,TE.fixe,[[-.078,.030,.036],[-.066,.040,.048],[-.03,.043,.056],[.015,.043,.045],[.07,.046,.024],[.115,.040,.008],[.150,.022,-.012],[.166,.004,-.030]].map(([z,w,h],j)=>Array.from({length:n},(_,i)=>{const a=i/n*TAU,b=-.078;return[cos(a)*w-s*.010*smooth(.05,.16,z)*-1,sin(a)<0?max(b,-.045+sin(a)*.05):lerp(-.045,h,sin(a)),z]})),o.souliers||CUIRG,{});
    k.tour(S,TE.fixe,[[.0,.044,.050,.056],[.055,.042,.045,.050],[.066,.040,.043,.047],[.064,.033,.036,.038]],o.souliers||CUIRG,n,{});if(k.fin)k.tour(S,TE.fixe,[[.012,.0465,.054,.058],[.028,.0455,.052,.057]],SOMBRE,n,{})}}
function homme(k,o){const n=k.n(26,10),v=o.ventre||0;membres(k,o);
  k.tour('torse',TE.drap,[[.90,.158,.112+v,.116],[1.0,.150,.106+v,.100],[1.08,.157,.113+v*.8,.101],[1.18,.170,.118+v*.3,.108],[1.28,.184,.118,.114],[1.35,.194,.104,.110],[1.392,.182,.086,.096],[1.428,.118,.074,.083],[1.455,.066,.060,.064]],[160,160,160],n,{pli:(t,y)=>.018*sin(t*5+y*22)*smooth(1.35,1.05,y)});
  if(!o.pelerine){k.tour('torse',TE.fixe,[[1.440,.073,.066,.071],[1.462,.064,.062,.064],[1.464,.056,.054,.056]],LING,k.n(16,8),{});if(k.fin){k.nappe('torse',TE.fixe,[1.445,1.40,1.35,1.325].map((y,j)=>[-1,0,1].map(s=>[s*[.020,.014,.008,.001][j],y,[.070,.0955,.108,.113][j]+.006])),LING,{tour:false,c:[0,1.38,0]});for(let i=0;i<3;i++)k.tube('torse',TE.fixe,[[-.016+i*.003,1.425-i*.03,.087+i*.0125],[.016-i*.003,1.418-i*.03,.089+i*.0125]],.0022,SOMBRE,4)}}
  // pans de la cotte, sous la ceinture
  const h=o.bas||.52,hh=[.99,.90,.78,.66,h+.03,h];k.tour('jupe',TE.drap,hh.map((y,j)=>{const q=(1-(y-h)/(.99-h));return[y,lerp(.153,.222,q**.8),lerp(.112+v,.166,q**.8),lerp(.108,.192,q**.65)]}),(j)=>j>=4?[136,136,136]:[158,158,158],n,{env:true,pli:(t,y)=>.075*sin(t*7+.6)*smooth(.96,.55,y)});
  ceinture(k,.156,.112+v,.107,.995,n);if(o.bourse){k.boule('torse',TE.fixe,[.118,.935,.085+v*.6],[.036,.046,.024],[112,74,46],k.n(10,6));if(k.fin)k.tour('torse',TE.fixe,[[.958,.030,.021,.021,.118,.087+v*.6],[.972,.032,.023,.023,.118,.087+v*.6]],CUIRG,8,{})}
  if(o.couteau){k.tube('torse',TE.fixe,[[-.150,.975,.06],[-.158,.83,.05]],[.015,.008],CUIRG,6);k.tube('torse',TE.fixe,[[-.147,1.045,.064],[-.150,.975,.06]],[.010,.011],MANCHE,6)}
  if(o.tablier)k.nappe('jupe',TE.fixe,[1.0,.88,.76,.64,.56].map((y,j)=>Array.from({length:9},(_,i)=>{const a=lerp(-.95,.95,i/8),q=j/4;return[sin(a)*lerp(.163,.226,q),y,cos(a)*lerp(.124+v,.178,q)*(1+.05*sin(a*9)*q)+k.n(.004,.020)]})),o.tablier,{tour:false,c:[0,.8,0],env:true})}
const ceinture=(k,a,f,b,y,n)=>{k.tour('torse',TE.fixe,[[y-.022,a,f,b],[y-.018,a+.007,f+.007,b+.007],[y+.018,a+.007,f+.007,b+.007],[y+.022,a,f,b]],CUIRG,n,{});if(k.fin){const z=f+.0095;k.nappe('torse',TE.fixe,[[-.018,-.017],[.018,-.017],[.018,.017],[-.018,.017],[-.018,-.017]].map(([x,q])=>[.0055,0,-.0055].map((d,i)=>[x*(1+d*18),y+q*(1+d*18),z+(i===1?.006:0)])),[150,118,58],{tour:false,c:[0,y,0]});k.tube('torse',TE.fixe,[[.012,y,z-.002],[.022,y-.05,z-.002],[.026,y-.12,z+.006]],[.008,.009,.006],CUIRG,5)}};
function femme(k,o){const n=k.n(28,11);membres(k,{...o,femme:true});
  k.tour('torse',TE.drap,[[.90,.158,.116,.128],[.99,.138,.102,.104],[1.06,.129,.099,.092],[1.13,.136,.110,.094],[1.20,.150,.133,.100],[1.255,.157,.140,.104],[1.31,.166,.120,.106],[1.365,.172,.094,.100],[1.395,.156,.082,.092],[1.43,.100,.070,.078],[1.455,.060,.056,.060]],[160,160,160],n,{pli:(t,y)=>.012*sin(t*6+y*20)*smooth(1.2,1.0,y)});
  k.tour('torse',TE.fixe,[[1.438,.071,.064,.068],[1.460,.060,.058,.060],[1.462,.052,.050,.052]],LING,k.n(16,8),{});
  const hh=[1.02,.93,.82,.68,.52,.36,.20,.09,.055];k.tour('jupe',TE.drap,hh.map(y=>{const q=(1.02-y)/.965;return[y,lerp(.131,.285,q**.75),lerp(.100,.250,q**.85),lerp(.096,.275,q**.72)]}),(j)=>j>=7?[122,122,122]:[158,158,158],n,{env:true,pli:(t,y)=>.085*sin(t*9+.4)*smooth(.98,.35,y)});
  if(o.tablier)k.nappe('jupe',TE.fixe,[1.01,.92,.80,.66,.50,.34,.24].map((y,j)=>Array.from({length:k.n(13,7)},(_,i)=>{const a=lerp(-.88,.88,i/k.n(12,6)),q=(1.02-y)/.965,z=lerp(.100,.250,q**.85),x=lerp(.131,.285,q**.75),g=1+.085*max(0,sin(a*9+.4))*smooth(.98,.35,y);return[sin(a)*x*g*1.03,y,cos(a)*z*g+k.n(.020,.028)]})),(j)=>o.tablier.map(v=>v*(j===6?.9:1)),{tour:false,c:[0,.7,-.1],env:true});
  k.tour('torse',TE.fixe,[[.995,.139,.108,.106],[1.0,.144,.113,.111],[1.030,.141,.111,.106],[1.036,.134,.104,.098]],o.tablier?LING:CUIRG,n,{});if(o.tablier&&k.fin)for(const s of[1,-1])k.tube('torse',TE.fixe,[[0,1.015,-.105],[s*.02,.93,-.135],[s*.032,.80,-.165]],[.008,.011,.006],LING,5);
  if(o.chale)pelerine(k,TE.drap2)}

/* ---------- Outils : l'axe y suit le manche, main droite à l'origine ; fer vers le haut ---------- */
const OUTILS=[,'houe','pic','hache','houlette','sac','panier','marteau'];
function outils(k,quoi){const n=k.n(8,5),fer=(os,P,w)=>k.nappe(os,TE.fixe,P.map(([y,z,e])=>[[w(z),e],[-w(z),e],[-w(z),-e],[w(z),-e]].map(([x,d])=>[x,y+d,z])),FERG,{});
  if(quoi==='houe'){k.tube('houe',TE.fixe,[[0,-.28,0],[0,.4,.004],[0,1.10,0]],[.015,.0155,.0165],MANCHE,n);fer('houe',[[1.06,.03,.013],[1.07,-.03,.012],[1.055,-.10,.006],[1.02,-.20,.003],[1.018,-.202,.001]],z=>z>-.04?.020:lerp(.035,.075,smooth(-.05,-.2,z)));}
  if(quoi==='pic'){k.tube('pic',TE.fixe,[[0,-.28,0],[0,.4,.004],[0,1.06,0]],[.015,.0160,.018],MANCHE,n);k.tube('pic',TE.fixe,[[0,.93,.24],[0,1.0,.13],[0,1.035,0],[0,1.0,-.13],[0,.92,-.27]],[.003,.014,.022,.014,.003],FERG,n);}
  if(quoi==='hache'){k.tube('hache',TE.fixe,[[0,-.20,0],[0,.3,-.008],[0,.74,0]],[.016,.0145,.0165],MANCHE,n);k.nappe('hache',TE.fixe,[[.035,.030,.016],[-.03,.030,.015],[-.09,.045,.008],[-.145,.085,.001]].map(([z,h,e])=>[[e,-h],[e,h],[-e,h],[-e,-h]].map(([x,y])=>[x,.69+y,z])),FERG,{c:[0,.69,-.05]});}
  if(quoi==='houlette'){k.tube('houlette',TE.fixe,[[0,-1.14,0],[.006,-.4,.006],[-.004,.3,0],[0,.52,0],[0,.62,.02],[0,.67,.07],[0,.645,.12],[0,.58,.125]],[.012,.0145,.014,.013,.012,.011,.010,.008],MANCHE,n);}
  if(quoi==='marteau'){k.tube('marteau',TE.fixe,[[0,-.07,0],[0,.27,0]],[.013,.012],MANCHE,n);k.tube('marteau',TE.fixe,[[0,.27,.055],[0,.27,-.055]],[.024,.022],FERG,k.n(6,4));}
  if(quoi==='sac'){k.nappe('sac',TE.fixe,[[-.25,.03],[-.235,.085],[-.14,.125],[0,.120],[.13,.130],[.20,.095],[.235,.040],[.262,.050],[.285,.060]].map(([z,r],j)=>Array.from({length:k.n(14,8)},(_,i)=>{const a=i/k.n(14,8)*TAU,g=1+.05*sin(a*3+j);return[-.165+cos(a)*r*g,1.555+sin(a)*r*.82*g-(z*z)*.9,z-.05]})),(j)=>j>5?[150,132,96]:[178,158,116],{env:true});}
  // panier tressé au pli du coude gauche, garni de pains et de choux
  if(quoi==='panier'){const P=(x,y,z)=>[.285+x,.845+y,.14+z],m=k.n(16,9),b=(j,i)=>{const u=(i+j)%2?1:.72;return[150*u,110*u,64*u]};k.nappe('panier',TE.fixe,Array.from({length:k.n(7,4)},(_,j)=>{const v=j/k.n(6,3);return Array.from({length:m},(_,i)=>{const a=i/m*TAU,r=lerp(.095,.13,v);return P(cos(a)*r*.82,v*.12,sin(a)*r*1.15)})}),b,{env:true});k.boule('panier',TE.fixe,P(0,.03,0),[.085,.03,.115],[90,66,40],8);
    k.tube('panier',TE.fixe,[-1,-.75,-.4,0,.4,.75,1].map(s=>P(0,.115+.145*sqrt(max(0,1-s*s)),s*.135)),.008,[132,94,54],6);k.boule('panier',TE.fixe,P(.0,.125,.05),[.050,.036,.062],[176,118,62],8);k.boule('panier',TE.fixe,P(-.02,.12,-.06),[.052,.046,.052],[112,138,72],8);k.boule('panier',TE.fixe,P(.05,.115,-.02),[.040,.034,.045],[186,130,72],8)}
  // billot et bûche, visibles quand le bûcheron fend
  if(quoi==='hache'){k.nappe('billot',TE.fixe,[[-.25,.19],[.05,.175],[.30,.165],[.302,.155],[.303,.002]].map(([y,r],j)=>Array.from({length:k.n(14,8)},(_,i)=>{const a=i/k.n(14,8)*TAU,g=j<3?1+.05*sin(a*5):1;return[cos(a)*r*g,y,.86+sin(a)*r*g]})),(j)=>j>2?[176,140,92]:[84,64,46],{});
  k.tube('billot',TE.fixe,[[0,.29,.86],[0,.44,.86]],[.060,.056],[168,130,84],k.n(8,6))}
  return k.g}

/* ---------- Les silhouettes du village ---------- */
const GRIS=[92,84,74],BRUNC=[96,72,52],OCRE=[134,108,70];
const SILH=[
  {h:1,coif:'paille',manches:1,bandes:1,bourse:1,chausses:BRUNC,yeux:[70,104,128]},
  {f:1,coif:'voile',tablier:[170,158,130]},
  {h:1,coif:'chaperon',pelerine:1,barbe:.6,couteau:1,chausses:GRIS,bas:.56},
  {f:1,coif:'foulard',yeux:[78,104,62],manches:1,tablier:[156,138,104]},
  {h:1,coif:'beguin',ventre:.035,bourse:1,tablier:[146,118,84],chausses:OCRE,oreilles:0,yeux:[70,104,128]},
  {h:1,coif:'nue',barbe:1.6,bandes:1,couteau:1,chausses:GRIS,oreilles:1,bas:.49},
  {f:1,coif:'voile',chale:1}];
function silhouette(o,fin){const k=new Corps(fin);o.f?femme(k,o):homme(k,o);tete(k,o);coifs[o.coif](k);if(o.barbe)barbe(k,o.barbe);return k.g}
return{SILH,silhouette,outil:(a,fin)=>outils(new Corps(fin),OUTILS[a]),outils:OUTILS.length-1}})();
// par silhouette puis par outil : [modèle léger, modèle détaillé]
let GENS=[],MAINS=[];
const initGens=()=>{const deux=f=>[false,true].map(d=>new Mesh().set(f(d)).inst());GENS=silhouettes.SILH.map(o=>deux(d=>silhouettes.silhouette(o,d)));MAINS=Array.from({length:silhouettes.outils},(_,i)=>deux(d=>silhouettes.outil(i+1,d)));return[...GENS,...MAINS].flat()};

/* ---------- Habits, allures et gestes de chacun ---------- */
const lin3=h=>[0,2,4].map(i=>(parseInt(h.slice(i,i+2),16)/255)**2.2),paquet=h=>parseInt(h,16);
// garance, guède, gaude, brou de noix, laines écrues
const HABIT=['7d5a3c','5b6f80','8f4a38','66744a','a58c5e','64504a','857b6a','8b6a3a','4f5f6b','9a7f5c','6b4a35'].map(lin3).map(c=>c.map(v=>v*.82)),HABIT2=['6e4b34','4c5c4a','7a3b30','8d7a52','4d5664','5c4250','70685a'].map(paquet),POIL=['3a2a1e','5b3f28','7a5836','2a2220','8a6b43','8f8a82','5f3420'].map(paquet);
// geste selon le métier : 1 houe, 2 pic, 3 hache, 4 houlette, 5 sac, 6 panier, 7 marteau
const METIER={champ:1,potager:1,carriere:2,bucheron:3,pature:4,moulin:5,ferme:5,marche:6,taverne:6,forge:7},FRAPPE=new Set([1,2,3]);
const habille=(f,i)=>{const SILH=silhouettes.SILH,s=i%SILH.length,t=hash(i,7);Object.assign(f,{s,c:HABIT[floor(hash(i,11)*HABIT.length)],c2:HABIT2[floor(hash(i,13)*HABIT2.length)],poil:POIL[floor(hash(i,17)*POIL.length)],sc:(SILH[s].f?.92:.965)+t*.07,A:SILH[s].f?.30:.36,m:0,w:0,o:0,ph:hash(i,19)*TAU});f.pas=3.77/(f.A*f.sc);return f};
const aLOeuvre=f=>!f.path&&f.job&&!f.hid&&hour()>6&&hour()<20;
// endroit où s'arrêter sans se superposer à un autre villageois
function placeLibre(o,moi){let g;for(let k=0;k<6;k++){g=spot(o);if(!folk.some(f=>{if(f===moi||f.hid||f.x==null)return false;const q=f.path?.length?f.path[f.path.length-1]:[f.x,f.z];return hypot(q[0]-g[0],q[1]-g[1])<1.3}))break}return g}
const outil=f=>f.job&&hour()>5&&hour()<21?METIER[f.job.k]||0:0;
function dessineGens(dt){const k=min(1,dt*6);const tous=[...GENS,...MAINS].flat();for(const q of tous)q.data.length=0;
  for(const f of folk){if(f.hid)continue;f.m+=((f.path?1:0)-f.m)*k;const a=outil(f),t=aLOeuvre(f)&&FRAPPE.has(a)&&a===f.o;f.w+=((t?1:0)-f.w)*min(1,dt*3.5);if(f.w<.02&&a!==f.o)f.o=a;
    const pres=walkOn?hypot(f.x-P1.x,f.z-P1.z)<(Q>1?22:Q?12:6):Q&&cam.zoom<(Q>1?26:16)&&hypot(f.x-cam.x,f.z-cam.z)<cam.zoom*2.5;
    const l=pres?1:0,q=[f.x,groundAt(f.x,f.z),f.z,f.yaw,...f.c,f.ph,f.sc,f.A*f.m,f.o+clamp(f.w,0,1)*.98,f.c2,f.poil];GENS[f.s][l].add(...q);if(f.o)MAINS[f.o-1][l].add(...q)}
  for(const q of tous)q.up()}
