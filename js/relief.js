"use strict";
/* Le relief : modèles de cartes, terrassement par le joueur, falaises et semis (arbres, rochers, herbes). */
const N=120,CS=2,HALF=120,V=2*HALF+1,cellOf=v=>floor((v+HALF)/CS),mid=c=>c*CS-HALF+1,idx=(x,z)=>z*N+x,inMap=(x,z)=>x>=0&&z>=0&&x<N&&z<N;
const SEUIL=1; // pente (1 = 100 %, soit 45°) à partir de laquelle un versant devient une falaise
const HMIN=-5,HMAX=46,EAU=-1; // bornes du terrassement et niveau de la nappe

/* ---------- Modèles de cartes ---------- */
const fbm3=(x,z)=>noise(x,z)*.55+noise(x*2.1+5,z*2.1)*.3+noise(x*4.3,z*4.3+9)*.15;
// butte : pente douce dans la direction (gx,gz), falaise ailleurs
function mesa(x,z,cx,cz,R,H,steep,soft,gx,gz,sq=1){const dx=(x-cx)*sq,dz=z-cz,d=hypot(dx,dz)||1,a=atan2(dz,dx),r=R*(1+.16*(noise(cos(a)*1.7+cx,sin(a)*1.7+cz)-.5)*2)+2.4*(noise(x*.16,z*.16)-.5),s=smooth(-.05,.72,(dx*gx+dz*gz)/d);const w=lerp(steep,soft,s);let t=1-clamp((d-r)/w,0,1);t=lerp(t*t*(3-2*t),1-(1-t)*(1-t)*(1-t*.35),(1-s)*.55);return H*t}
const sol=(x,z,k=1)=>1.3+3.4*(fbm3(x*.022+3,z*.022)-.38)*k,grain=(x,z)=>(noise(x*.31,z*.31)-.5)*.22;
// collines lointaines, puis lit de la rivière ; d : distance à la rive, négative dans l'eau
const loin=(x,z,d,k=1)=>{const r=max(abs(x),abs(z));return r>112?smooth(112,250,r)*(12+50*fbm3(x*.0085+7,z*.0085))*smooth(8,60,d)*k:0};
const lit=(h,d,b=10.5,f=-3.6)=>d<11?lerp(f,h,smooth(-3,b,d)):h;
const polyD=(P,x,z)=>{let m=1e9;for(let i=0;i<P.length-1;i++){const[a,b]=P[i],[c,d]=P[i+1],u=c-a,v=d-b,t=clamp(((x-a)*u+(z-b)*v)/(u*u+v*v),0,1);m=min(m,hypot(x-a-u*t,z-b-v*t))}return m};
const BOUCLE=[[95,-400],[64,-120],[60,-70],[64,-24],[58,14],[36,42],[6,54],[-28,52],[-58,60],[-90,84],[-140,96],[-400,130]];
// n : nom, i : résumé, d : distance à l'eau, road : tracé du chemin d'accès, h : altitude, site : [x, z, rayon, altitude] laissé sans arbres, c : centre de la vue
const CARTES={
 butte:{n:'La butte',i:'Une colline à falaises, douce au sud, et sa rivière',c:[-6,-6],site:[-4,-14,56,10],d:(x,z)=>abs(x-(80+10*sin(z*.028+.6)+4*sin(z*.071)))-6,road:z=>-14+9*sin((z-30)*.05),
  h(x,z,d){const r=max(abs(x),abs(z)),A=mesa(x,z,-4,-14,48,15,7,50,-.42,.91,.92);
   let h=1.3+3.4*(fbm3(x*.022+3,z*.022)-.38)*(1-smooth(4,14,A)*.8);h+=A;h=max(h,mesa(x,z,-94,-86,24,23,8,46,-.6,-.8)+1);h=max(h,mesa(x,z,113,30,20,19,9,50,.95,.3)+1);h+=mesa(x,z,-86,52,6,7.5,30,44,.3,.6);h+=mesa(x,z,30,104,4,5,24,34,0,1);
   if(r>112)h+=smooth(112,250,r)*(12+50*fbm3(x*.0085+7,z*.0085))*smooth(8,60,d);
   h+=(noise(x*.31,z*.31)-.5)*.22;if(d<11)h=lerp(-3.6,h,smooth(-3,abs(z-30)<34&&x>0?8:10.5,d));return h}},
 plaine:{n:'La plaine',i:'Presque plate : tout est à modeler ou à fossoyer',c:[-10,-10],site:[-14,-16,46,-9],d:(x,z)=>abs(x-(74+12*sin(z*.024+2)))-7,road:z=>-8+7*sin((z-20)*.045),
  h(x,z,d){return lit(sol(x,z,.55)+mesa(x,z,-14,-20,15,3.4,16,34,.3,.9)+loin(x,z,d,.45)+grain(x,z),d)}},
 eperon:{n:"L'éperon",i:"Un long rocher dans une boucle de rivière, accès par l'ouest",c:[6,-28],z0:42,site:[12,-40,48,12],d:(x,z)=>polyD(BOUCLE,x+5*(noise(x*.05,z*.05)-.5),z+5*(noise(z*.05,x*.05)-.5))-6.5,road:z=>-26+5*sin((z-40)*.06),
  h(x,z,d){let h=sol(x,z,.8);const A=mesa(x,z,14,-42,47,21,8,74,-.96,.28,1.7);h=h*(1-.7*smooth(4,16,A))+A;h=max(h,mesa(x,z,-92,-64,22,17,9,48,.2,.95)+1);return lit(h+loin(x,z,d)+grain(x,z),d)}},
 vallee:{n:'La vallée',i:"Deux versants en terrasses au-dessus d'une rivière",c:[-14,-8],site:[-34,-22,24,6],d:(x,z)=>abs(x-(24+13*sin(z*.024+.4)))-6,road:z=>4+13*sin(z*.024+.4),
  h(x,z,d){const e=d+7*(fbm3(x*.03+20,z*.03)-.5)*2,w=x<24;let h=sol(x,z,.7);h+=smooth(24,46,e)*(w?10:7)+smooth(w?80:56,w?106:88,e)*17;h+=mesa(x,z,-46,-34,13,8,6,34,.1,1);return lit(h+loin(x,z,d,.8)+grain(x,z),d)}},
 ile:{n:"L'île",i:'Un rocher au milieu du lac, relié par un pont',c:[-2,-6],site:[-2,-10,34,5],d:(x,z)=>{const q=hypot((x+2)*.95,z+8)+9*(noise(x*.035+9,z*.035)-.5);return max(49-q,q-88)},road:z=>-2+2*sin(z*.04),
  h(x,z,d){const q=hypot(x+2,z+8);let h=sol(x,z,.6);h+=mesa(x,z,-2,-14,25,9,6,30,.1,1);if(q>88)h+=mesa(x,z,-104,-100,24,16,9,50,-.7,-.7);return lit(h+loin(x,z,d)+grain(x,z),d,7,-4.4)}},
 cote:{n:'La côte',i:'Un plateau qui tombe dans la mer',c:[-14,-8],site:[-10,-14,34,8],d:(x,z)=>x+46+13*sin(z*.031+1)+7*(noise(z*.07,x*.05)-.5)*2,road:z=>10+8*sin((z-40)*.045),mer:1,
  h(x,z,d){let h=sol(x,z,.6)+12*smooth(1,8+26*smooth(38,58,z)*smooth(100,78,z),d)+mesa(x,z,-8,-20,14,4,16,40,.4,.9)+mesa(x,z,78,-70,18,15,8,46,.2,.95);return lit(h+loin(x,z,d)*smooth(-200,60,x)+grain(x,z),d,4,-4.6)}},
 collines:{n:'Les deux collines',i:'Une haute et une basse, séparées par un col',c:[-4,-14],site:[-4,-20,60,9],d:()=>99,road:z=>-2+10*sin((z-30)*.04),
  h(x,z,d){let h=sol(x,z);const A=mesa(x,z,-40,-26,25,20,8,42,.75,.66),B=mesa(x,z,36,-22,23,13,8,40,-.55,.83);h=h*(1-.6*smooth(4,14,max(A,B)))+max(A,B)+.25*min(A,B);h=max(h,mesa(x,z,96,-96,22,22,9,46,.6,-.8)+1);h+=mesa(x,z,88,66,8,9,30,44,-.6,-.5);return h+loin(x,z,d)+grain(x,z)}}
};
let MC=CARTES.butte,carteId=null,relId='';
const riverD=(x,z)=>MC.d(x,z),roadX=z=>MC.road(z),hF=(x,z)=>MC.h(x,z,MC.d(x,z));
function startCells(id='butte'){const a=new Uint8Array(N*N),f=CARTES[id].road;for(let z=cellOf(CARTES[id].z0||34);z<N;z++){const c=cellOf(f(mid(z)));a[idx(c,z)]|=ROAD;a[idx(c-1,z)]|=ROAD}return a}

/* ---------- Altitudes ---------- */
// HM : modèle de carte ; HD : terrassement du joueur ; HN : carte intacte, falaises comprises ; HB : terrain naturel ; VH : HB modelé par les constructions
let HM=new Float32Array(V*V),HN=HM,HD=new Float32Array(V*V),VH=new Float32Array(V*V);const HB=new Float32Array(V*V),FAL=new Float32Array(V*V);
const STEEP=new Uint8Array(N*N),RIV=new Uint8Array(N*N),RIVE=new Uint8Array(N*N);
const samp=(A,x,z)=>{const u=x+HALF,v=z+HALF,i=floor(u),j=floor(v);if(i<0||j<0||i>=V-1||j>=V-1)return hF(x,z);const f=u-i,g=v-j,a=j*V+i;return lerp(lerp(A[a],A[a+1],f),lerp(A[a+V],A[a+V+1],f),g)};
let FLAT=false;const hAt=(x,z)=>FLAT?0:samp(VH,x,z),hB=(x,z)=>samp(HB,x,z),slopeAt=(x,z)=>hypot(hAt(x+.6,z)-hAt(x-.6,z),hAt(x,z+.6)-hAt(x,z-.6))/1.2;
// pente brute, mesurée sur 4 m, avant transformation en falaise
const brut=(i,j)=>{const k=clamp(j,0,V-1)*V+clamp(i,0,V-1);return HM[k]+HD[k]},penteB=(i,j)=>hypot(brut(i+2,j)-brut(i-2,j),brut(i,j+2)-brut(i,j-2))/4;
/* Falaises : là où la pente brute dépasse SEUIL, le haut du versant avance, le bas recule et l'entre-deux devient un à-pic à ressauts.
   Le calcul repart toujours des altitudes brutes : adoucir la pente rend une colline. Sur la butte d'origine, seul le sol remanié
   est concerné, pour ne rien changer aux parties déjà commencées. */
const RF=4;
function falaises(i0,j0,i1,j1){i0=max(0,i0);j0=max(0,j0);i1=min(V-1,i1);j1=min(V-1,j1);const o=MC===CARTES.butte;
  for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){const k=j*V+i,h=HM[k]+HD[k];let m=smooth(SEUIL*.94,SEUIL*1.06,penteB(i,j));if(m&&o)m*=min(1,abs(HD[k])/.4);if(m&&!o)m*=smooth(0,5,min(i,j,V-1-i,V-1-j));FAL[k]=m;if(!m){HB[k]=h;continue}
    let a=h,b=h;for(let v=-RF;v<=RF;v++)for(let u=-RF;u<=RF;u++)if(u*u+v*v<=RF*RF+1){const q=brut(i+u,j+v);if(q<a)a=q;if(q>b)b=q}
    const n=noise(i*.21,j*.21)-.5,t=(h-a)/(b-a||1),w=lerp(h,a+(b-a)*smooth(.27+n*.2,.73+n*.2,t),.9),p=5.2,s=w/p+noise(i*.07+3,j*.07)*1.6,f=floor(s);
    HB[k]=lerp(h,lerp(w,(f+smooth(.2,.8,s-f))*p-(s*p-w),.45),m)}}
// cases escarpées et cases d'eau, dans la zone de cases donnée
function escarpe(x0=0,z0=0,x1=N-1,z1=N-1){for(let z=max(0,z0);z<=min(N-1,z1);z++)for(let x=max(0,x0);x<=min(N-1,x1);x++){let a=99,b=-99;for(const i of[0,1,2])for(const j of[0,1,2]){const h=HB[(z*2+j)*V+x*2+i];a=min(a,h);b=max(b,h)}const i=idx(x,z),c=(z*2+1)*V+x*2+1;RIV[i]=HB[c]<-.75?1:0;STEEP[i]=!RIV[i]&&(b-a>2.15||FAL[c]>.5)?1:0}
  RIVE.fill(0);for(let z=0;z<N;z++)for(let x=0;x<N;x++)if(RIV[idx(x,z)])for(let j=-2;j<=2;j++)for(let i=-2;i<=2;i++)if(inMap(x+i,z+j))RIVE[idx(x+i,z+j)]=1}
const touche=(x,z)=>abs(samp(HB,x,z)-samp(HN,x,z))>.25;
// Terrassement enregistré en pas de 5 cm : écarts successifs, les suites de zéros étant comptées
function codeRelief(){const o=[],put=n=>{while(n>127){o.push(n&127|128);n>>>=7}o.push(n)};let p=0,z=0,u=false;const flush=()=>{if(z){put(0);put(z);z=0}};for(let k=0;k<V*V;k++){const q=round(HD[k]*20),d=q-p;p=q;if(q)u=true;if(!d){z++;continue}flush();put(d>0?d*2:-d*2-1)}if(!u)return'';flush();let s='';for(let i=0;i<o.length;i+=8192)s+=String.fromCharCode(...o.slice(i,i+8192));return btoa(s)}
function lisRelief(t){HD.fill(0);if(!t)return;try{const s=atob(t);let i=0,k=0,p=0;const get=()=>{let n=0,b=0,c;do{c=s.charCodeAt(i++);n|=(c&127)<<b;b+=7}while(c&128);return n};while(i<s.length&&k<V*V){const n=get();if(!n){const e=min(V*V,k+get());while(k<e)HD[k++]=p/20}else{p+=n&1?-(n+1)/2:n/2;HD[k++]=clamp(p/20,-60,60)}}}catch{HD.fill(0)}}
// accorde le terrain à la partie en cours (nouvelle carte, annulation, partie reprise)
const intactes={};
function syncRelief(){const id=CARTES[S.map]?S.map:'butte',r=S.rel||'';if(TR0)TR0=null;else if(id===carteId&&r===relId)return;
  if(id!==carteId){carteId=id;MC=CARTES[id];farGeo=farEau=null;const c=intactes[id]||(intactes[id]={});if(!c.m){c.m=new Float32Array(V*V);for(let j=0;j<V;j++)for(let i=0;i<V;i++)c.m[j*V+i]=hF(i-HALF,j-HALF);HM=c.m;HD.fill(0);falaises(0,0,V-1,V-1);c.n=HB.slice()}HM=c.m;HN=c.n;semis()}
  relId=r;lisRelief(r);falaises(0,0,V-1,V-1);escarpe();eboulis()}

/* ---------- Semis fixes : arbres, rochers, falaises, herbes ---------- */
const TREES=[],ROCKS=[],TUFT=[],EBOUL=[];
function semis(){TREES.length=ROCKS.length=TUFT.length=0;const r=rng(7),hN=(x,z)=>samp(HN,x,z),[sx,sz,sr,sh]=MC.site;
 for(let k=0;k<9000&&TREES.length<(Q>1?1500:Q?900:500);k++){const x=(r()-.5)*560,z=(r()-.5)*560,n=noise(x*.03+4,z*.03+2)*.7+noise(x*.09,z*.09)*.3,o=max(abs(x),abs(z))>HALF;if(riverD(x,z)<5||abs(x-roadX(z))<5&&z>28)continue;const h=o?hF(x,z):hN(x,z),d=hypot(x-sx,z-sz);if(d<sr&&h>sh)continue;if(n<(o?.44:.56)&&r()>.06)continue;const sl=o?.3:hypot(hN(x+1,z)-hN(x-1,z),hN(x,z+1)-hN(x,z-1))/2;if(sl>.95)continue;const pin=noise(x*.02+30,z*.02)>.52||h>26;TREES.push({x,z,s:.8+r()*.55,m:pin?['sapin1','sapin2'][r()*2|0]:['chene1','chene2','chene3'][r()*3|0],r:r()*TAU,c:.82+r()*.36})}
 for(let k=0;k<2200;k++){const x=(r()-.5)*236,z=(r()-.5)*236,gx=(hN(x+1.5,z)-hN(x-1.5,z))/3,gz=(hN(x,z+1.5)-hN(x,z-1.5))/3,g=hypot(gx,gz);if(g>1.15){if(ROCKS.some(q=>q.f&&hypot(q.x-x,q.z-z)<4.4))continue;ROCKS.push({f:1,x,z,m:r()<.5?'falaise1':'falaise2',y:hN(x,z)-.6,r:atan2(-gx,-gz),s:.8+r()*.55})}else if((g>.55&&r()<.35)||r()<.03){if(riverD(x,z)<2)continue;ROCKS.push({x,z,m:r()<.5?'rocher1':'rocher2',y:hN(x,z),r:r()*TAU,s:.3+r()*r()*1.1})}}
 for(let k=0;k<(Q>1?26000:Q?6000:0);k++){const x=(r()-.5)*238,z=(r()-.5)*238;if(noise(x*.12+50,z*.12)<.28+r()*.3)continue;TUFT.push([x,z,r()*TAU,.6+r()*.75])}}
// rochers des falaises créées par le joueur : place fixée par la case, pour qu'ils ne sautent pas d'un coup de pinceau à l'autre
function eboulis(){EBOUL.length=0;if(!relId)return;for(let j=2;j<V-2;j+=3)for(let i=2;i<V-2;i+=3){const x=i-HALF+hash(i,j)*2.4-1.2,z=j-HALF+hash(j,i+7)*2.4-1.2;if(!touche(x,z))continue;const gx=(hB(x+1.5,z)-hB(x-1.5,z))/3,gz=(hB(x,z+1.5)-hB(x,z-1.5))/3,g=hypot(gx,gz),y=hB(x,z),a=hash(i+3,j+5);
  if(g>1.15){if(EBOUL.some(q=>q.f&&hypot(q.x-x,q.z-z)<4.2))continue;EBOUL.push({f:1,x,z,m:a<.5?'falaise1':'falaise2',y:y-.6,r:atan2(-gx,-gz),s:.75+a*.5})}else if(g>.55&&a<.12&&y>0)EBOUL.push({x,z,m:a<.06?'rocher1':'rocher2',y,r:a*50,s:.3+hash(j,i)*.6})}}

/* ---------- Terrassement ---------- */
let TR0=null; // coup de pinceau en cours
const RAYONS=[4,7,11,17];let rayonT=1;
function debutTerrasse(id,p){const P=new Float32Array(V*V).fill(1); // P : 0 sous les constructions, 1 à bonne distance
  for(let z=0;z<N;z++)for(let x=0;x<N;x++){const o=D.occ[idx(x,z)];if(!o||o===5||o===9)continue;const X=x*2,Z=z*2;for(let j=max(0,Z-5);j<=min(V-1,Z+7);j++)for(let i=max(0,X-5);i<=min(V-1,X+7);i++){const d=hypot(max(X-i,i-X-2,0),max(Z-j,j-Z-2,0)),k=j*V+i;P[k]=min(P[k],smooth(1.5,5,d))}}
  const E=new Float32Array(V*V);for(let k=0;k<V*V;k++)E[k]=VH[k]-HB[k];
  TR0={id,p,P,E,D0:HD.slice(),h:hB(p[0],p[1]),z:null,t:0,pente:0,vol:0,fal:0}}
function pasTerrasse(dt){const t=TR0,R=RAYONS[rayonT],[px,pz]=t.p,ci=px+HALF,cj=pz+HALF,i0=max(1,ceil(ci-R)),i1=min(V-2,floor(ci+R)),j0=max(1,ceil(cj-R)),j1=min(V-2,floor(cj+R));if(i0>i1||j0>j1)return;
  let src=null;if(t.id==='adoucir'){src=new Map;for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){let s=0,n=0;for(let v=-3;v<=3;v+=1.5)for(let u=-3;u<=3;u+=1.5){s+=brut(round(i+u),round(j+v));n++}src.set(j*V+i,s/n)}}
  let bloc=0,tot=0;for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){const q=hypot(i-ci,j-cj)/R;if(q>=1)continue;const k=j*V+i,bord=smooth(0,9,min(i,j,V-1-i,V-1-j)),w=t.P[k]*bord,f=(1-q*q)*(1-q*q),fp=1-smooth(.62,1,q),h=HM[k]+HD[k];tot+=f;bloc+=f*(1-w);let n=h;
    if(t.id==='elever')n=h+3.2*dt*f*w;else if(t.id==='abaisser')n=h-3.2*dt*f*w;else if(t.id==='aplanir')n=lerp(h,t.h,min(1,dt*5)*fp*w);else if(t.id==='adoucir')n=lerp(h,src.get(k),min(1,dt*9)*fp*w);else{const v=HD[k]*(1-min(1,dt*4)*fp);n=HM[k]+(abs(v)<.04?0:v)}
    if(t.id!=='retablir')n=clamp(n,min(h,HMIN),max(h,HMAX));HD[k]=n-HM[k]}
  t.bloc=bloc/tot>.6;t.z=t.z?[min(t.z[0],i0),min(t.z[1],j0),max(t.z[2],i1),max(t.z[3],j1)]:[i0,j0,i1,j1];majTerrasse(i0,j0,i1,j1)}
// recalcule et renvoie à la carte graphique la seule zone touchée
function majTerrasse(i0,j0,i1,j1){const m=RF+3;i0=max(0,i0-m);j0=max(0,j0-m);i1=min(V-1,i1+m);j1=min(V-1,j1+m);falaises(i0,j0,i1,j1);for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){const k=j*V+i;VH[k]=HB[k]+(TR0?TR0.E[k]:0)}retoucheSol(i0,j0,i1,j1)}
// bilan du coup en cours : déblai et remblai en m³, pente la plus forte, part de falaise
function bilanTerrasse(){const t=TR0,z=t.z;t.vol=t.pente=t.fal=0;if(!z)return t;for(let j=z[1];j<=z[3];j++)for(let i=z[0];i<=z[2];i++){const k=j*V+i,d=abs(HD[k]-t.D0[k]);t.vol+=d;if(d>.05){const p=penteB(i,j);if(p>t.pente)t.pente=p;if(FAL[k]>.5)t.fal++}}return t}
function annuleTerrasse(){const t=TR0;if(!t)return;HD.set(t.D0);if(t.z)majTerrasse(...t.z);TR0=null}
