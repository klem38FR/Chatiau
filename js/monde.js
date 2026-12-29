"use strict";
/* Le monde : relief, plan du château, collisions, chemins et maillages. */
const N=120,CS=2,HALF=120,cellOf=v=>floor((v+HALF)/CS),mid=c=>c*CS-HALF+1,idx=(x,z)=>z*N+x,inMap=(x,z)=>x>=0&&z>=0&&x<N&&z<N;
const FLOOR=3.8,BASE=.15,WH=[0,4.2,7,8.4],DECK=[0,7,10,11.8],TR=3.15,TI=1.75;
const LVN=['','Palissade','Courtine à créneaux','Courtine à mâchicoulis'],TLN=['','Tour de guet en bois','Tour à archères','Tour à mâchicoulis et toit en poivrière'];
const HPW=[0,150,500,850],HPT=[0,200,600,950],RNG=[0,14,18,22];
const ROOMS={salle:["Grande salle","Banquets et justice seigneuriale : impôts +20 % (60 % au plus)"],chambre:["Chambre seigneuriale","Loge la famille et les hôtes : prestige"],cuisine:["Cuisine","Consommation de nourriture -15 % (30 % au plus)"],garnison:["Salle des gardes","Loge des soldats selon sa surface"],prison:["Prison","Cachots : revenus d'amendes"],chapelle:["Chapelle","Les serfs arrivent plus vite"],armurerie:["Armurerie","Équipe la garnison : portée des tours +10 %"],cellier:["Cellier","Réserves : nourriture perdue en moins"],biblio:["Librairie","Manuscrits et chartes : prestige"],ecurie:["Écurie","Chevaux de la maison : prestige"]};
const DOM={
 chaumiere:{n:"Chaumière",w:3,d:3,c:{b:40},home:5,i:"Loge 5 serfs"},
 champ:{n:"Champ de blé",zone:1,c1:{b:.6},per:12,p:{f:7},i:"Tracez"},potager:{n:"Verger",zone:1,c1:{b:1},per:14,p:{f:6},i:"Tracez"},pature:{n:"Pâturage",zone:1,c1:{b:.8},per:18,p:{f:5,o:2},i:"Tracez"},
 ferme:{n:"Ferme",w:5,d:4,c:{b:90,p:20},wk:3,p:{f:9},i:"3 serfs, vivres"},moulin:{n:"Moulin",w:3,d:3,c:{b:90,p:60},wk:1,p:{},i:"Champs +30 %"},
 bucheron:{n:"Bûcherons",w:3,d:3,c:{b:30},wk:3,p:{b:14},i:"3 serfs, bois"},carriere:{n:"Carrière",w:5,d:4,c:{b:70},wk:4,p:{p:14},i:"4 serfs, pierre"},
 forge:{n:"Forge",w:3,d:3,c:{b:60,p:50},wk:2,p:{o:11},i:"2 serfs, or"},marche:{n:"Halle du marché",w:5,d:4,c:{b:80},wk:3,p:{o:13},i:"3 serfs, or"},
 taverne:{n:"Taverne",w:4,d:3,c:{b:80,p:20},wk:1,p:{o:12},i:"1 serf, or"},eglise:{n:"Église",w:4,d:7,c:{b:90,p:160,o:80},wk:0,p:{},i:"Attire les serfs"},puits:{n:"Puits",w:2,d:2,c:{p:20},wk:0,p:{},i:"Récoltes +5 %"}};
const RN={o:'or',b:'bois',p:'pierres',f:'vivres'},TOWERC=[0,{b:50},{p:60,b:10,o:10},{p:110,b:30,o:25}],WALLC=[0,{b:3},{p:4},{p:7}];
const MOAT=1,ROAD=2,CLEAR=4;
let S,D={};
const ARMS0={part:'plain',a:'azur',b:'or',ch:'lys',cc:'or',n:3,nom:'Maison de Hautecombe'};
const fresh=(free=false)=>({v:2,free,res:{o:900,b:1600,p:3000,f:300},pop:4,time:.40,nid:1,towers:[],walls:[],blocks:[],dom:[],cells:startCells(),noon:false,arms:{...ARMS0}});
const tw=id=>S.towers.find(t=>t.id===id);

/* ---------- Relief ---------- */
const riverX=z=>80+10*sin(z*.028+.6)+4*sin(z*.071),riverD=(x,z)=>abs(x-riverX(z))-6,roadX=z=>-14+9*sin((z-30)*.05);
const fbm3=(x,z)=>noise(x,z)*.55+noise(x*2.1+5,z*2.1)*.3+noise(x*4.3,z*4.3+9)*.15;
// butte : pente douce dans la direction (gx,gz), falaise ailleurs
function mesa(x,z,cx,cz,R,H,steep,soft,gx,gz,sq=1){const dx=(x-cx)*sq,dz=z-cz,d=hypot(dx,dz)||1,a=atan2(dz,dx),r=R*(1+.16*(noise(cos(a)*1.7+cx,sin(a)*1.7+cz)-.5)*2)+2.4*(noise(x*.16,z*.16)-.5),s=smooth(-.05,.72,(dx*gx+dz*gz)/d);const w=lerp(steep,soft,s);let t=1-clamp((d-r)/w,0,1);t=lerp(t*t*(3-2*t),1-(1-t)*(1-t)*(1-t*.35),(1-s)*.55);return H*t}
function hF(x,z){const d=riverD(x,z),r=max(abs(x),abs(z)),A=mesa(x,z,-4,-14,48,15,7,50,-.42,.91,.92);
  let h=1.3+3.4*(fbm3(x*.022+3,z*.022)-.38)*(1-smooth(4,14,A)*.8);h+=A;h=max(h,mesa(x,z,-94,-86,24,23,8,46,-.6,-.8)+1);h=max(h,mesa(x,z,113,30,20,19,9,50,.95,.3)+1);h+=mesa(x,z,-86,52,6,7.5,30,44,.3,.6);h+=mesa(x,z,30,104,4,5,24,34,0,1);
  if(r>112)h+=smooth(112,250,r)*(12+50*fbm3(x*.0085+7,z*.0085))*smooth(8,60,d);
  h+=(noise(x*.31,z*.31)-.5)*.22;if(d<11)h=lerp(-3.6,h,smooth(-3,abs(z-30)<34&&x>0?8:10.5,d));return h}
const V=2*HALF+1,HB=new Float32Array(V*V);let VH=new Float32Array(V*V);
for(let j=0;j<V;j++)for(let i=0;i<V;i++)HB[j*V+i]=hF(i-HALF,j-HALF);
const samp=(A,x,z)=>{const u=x+HALF,v=z+HALF,i=floor(u),j=floor(v);if(i<0||j<0||i>=V-1||j>=V-1)return hF(x,z);const f=u-i,g=v-j,a=j*V+i;return lerp(lerp(A[a],A[a+1],f),lerp(A[a+V],A[a+V+1],f),g)};
let FLAT=false;const hAt=(x,z)=>FLAT?0:samp(VH,x,z),hB=(x,z)=>samp(HB,x,z),slopeAt=(x,z)=>hypot(hAt(x+.6,z)-hAt(x-.6,z),hAt(x,z+.6)-hAt(x,z-.6))/1.2;
const STEEP=new Uint8Array(N*N),RIV=new Uint8Array(N*N);
for(let z=0;z<N;z++)for(let x=0;x<N;x++){let a=99,b=-99;for(const i of[0,1,2])for(const j of[0,1,2]){const h=HB[(z*2+j)*V+x*2+i];a=min(a,h);b=max(b,h)}const i=idx(x,z);RIV[i]=HB[(z*2+1)*V+x*2+1]<-.75?1:0;STEEP[i]=!RIV[i]&&b-a>2.15?1:0}
function startCells(){const a=new Uint8Array(N*N);for(let z=cellOf(34);z<N;z++){const c=cellOf(roadX(mid(z)));a[idx(c,z)]|=ROAD;a[idx(c-1,z)]|=ROAD}return a}

/* ---------- Plan : occupation, enceinte, niveaux ---------- */
function seg(w){const a=tw(w.a),b=tw(w.b),l=hypot(b.x-a.x,b.z-a.z);return{x:a.x,z:a.z,dx:(b.x-a.x)/l,dz:(b.z-a.z)/l,l,A:a,B:b}}
const along=(s,x,z)=>{const px=x-s.x,pz=z-s.z;return[px*s.dx+pz*s.dz,-px*s.dz+pz*s.dx]},segDist=(s,x,z)=>{const[a,o]=along(s,x,z);return a<0?hypot(a,o):a>s.l?hypot(a-s.l,o):abs(o)};
const onSeg=(s,a,o=0)=>[s.x+s.dx*a-s.dz*o,s.z+s.dz*a+s.dx*o];
const rectOf=b=>({x0:b.x*CS-HALF,z0:b.z*CS-HALF,x1:(b.x+b.w)*CS-HALF,z1:(b.z+b.d)*CS-HALF});
const avgH=o=>{let s=0,n=0;for(let z=o.z;z<o.z+o.d;z++)for(let x=o.x;x<o.x+o.w;x++){s+=HB[(z*2+1)*V+x*2+1];n++}return s/n};
const topLine=(s,a)=>lerp(s.A.y,s.B.y,clamp(a/s.l,0,1))+s.lift+WH[s.w.lv];
const GR=2.05,GO=3.75; // tours du châtelet : rayon, écart au centre
function derive(){
  const occ=new Uint8Array(N*N),own=new Array(N*N),wat=new Uint8Array(N*N),br=new Uint8Array(N*N),brY=new Float32Array(N*N),mw=new Float32Array(N*N).fill(-99);
  for(const t of S.towers)t.y=hB(t.x,t.z);
  const segs=S.walls.map(w=>({...seg(w),w})),cx=S.towers.reduce((a,t)=>a+t.x,0)/(S.towers.length||1),cz=S.towers.reduce((a,t)=>a+t.z,0)/(S.towers.length||1);
  D={occ,own,wat,br,brY,mw,segs,cx,cz,bridges:[]};
  for(const s of segs){s.lift=0;for(let a=2;a<s.l;a+=1){const[x,z]=onSeg(s,a);s.lift=max(s.lift,(hB(x,z)-lerp(s.A.y,s.B.y,a/s.l))*.95)}
    const m=onSeg(s,s.l/2);s.out=((m[0]-cx)*-s.dz+(m[1]-cz)*s.dx)>=0?1:-1;if(s.w.gate!=null){s.g=clamp(s.w.gate*s.l,min(9.5,s.l/2),max(s.l-9.5,s.l/2));const g=onSeg(s,s.g);s.gx=g[0];s.gz=g[1];s.gy=hB(...g)}}
  for(const t of S.towers)t.deck=max(t.y+DECK[t.lv],...segs.filter(s=>s.A===t||s.B===t).map(s=>topLine(s,s.A===t?0:s.l)+1.6));
  // niveau commun des corps de logis mitoyens
  const seen=new Set;for(const b of S.blocks){b.r=rectOf(b);b.h0=avgH(b)}for(const b of S.blocks)if(!seen.has(b)){const g=[b];seen.add(b);for(const c of g)for(const o of S.blocks)if(!seen.has(o)&&o.x<=c.x+c.w&&c.x<=o.x+o.w&&o.z<=c.z+c.d&&c.z<=o.z+o.d){seen.add(o);g.push(o)}const n=g.reduce((a,c)=>a+c.w*c.d,0),y=g.reduce((a,c)=>a+c.h0*c.w*c.d,0)/n;for(const c of g)c.y=y}
  for(const o of S.dom)o.y=avgH(o);
  for(let i=0;i<N*N;i++)if(S.cells[i]&MOAT||RIV[i]){wat[i]=1;if(S.cells[i]&ROAD)br[i]=1;else occ[i]=5}
  // niveau d'eau des douves : fossé sec sur les pentes
  {const vu=new Uint8Array(N*N);for(let i0=0;i0<N*N;i0++)if(S.cells[i0]&MOAT&&!vu[i0]){const g=[i0];vu[i0]=1;const H=i=>HB[(((i/N)|0)*2+1)*V+(i%N)*2+1];for(const i of g){const x=i%N,z=(i/N)|0;for(const[a,b]of[[1,0],[-1,0],[0,1],[0,-1]])if(inMap(x+a,z+b)){const j=idx(x+a,z+b);if(S.cells[j]&MOAT&&!vu[j]){vu[j]=1;g.push(j)}}}
      const hs=g.map(H).sort((a,b)=>a-b),lv=hs[floor(hs.length*.04)]-.75;for(const i of g)mw[i]=lv}}
  // tabliers des ponts de route
  {const vu=new Uint8Array(N*N);for(let i0=0;i0<N*N;i0++)if(br[i0]&&!vu[i0]){const g=[i0];vu[i0]=1;let s=0,n=0;for(const i of g){const x=i%N,z=(i/N)|0;for(const[a,b]of[[1,0],[-1,0],[0,1],[0,-1]])if(inMap(x+a,z+b)){const j=idx(x+a,z+b);if(br[j]&&!vu[j]){vu[j]=1;g.push(j)}else if(!wat[j]&&S.cells[j]&ROAD){s+=hB(mid(x+a*2),mid(z+b*2));n++}}}const y=n?s/n+.15:.7;for(const i of g)brY[i]=y;for(const i of g){const x=i%N,z=(i/N)|0;for(const[a,b]of[[1,0],[-1,0],[0,1],[0,-1]])if(inMap(x+a,z+b)){const j=idx(x+a,z+b);if(!wat[j]&&S.cells[j]&ROAD&&!vu[j]){vu[j]=1;br[j]=1;brY[j]=y}}}}}
  const put=(o,k)=>{for(let z=o.z;z<o.z+o.d;z++)for(let x=o.x;x<o.x+o.w;x++)if(inMap(x,z)){occ[idx(x,z)]=k;own[idx(x,z)]=o}};
  S.dom.forEach(o=>put(o,DOM[o.k].zone?6:1));S.blocks.forEach(b=>put(b,b.floors[0]==='arcade'?10:4));
  for(const s of segs)if(s.g!=null)for(const o of[s.out,-s.out]){let a=0,b=0;for(let d=1.5;d<24;d+=.5){const x=cellOf(s.gx-s.dz*d*o),z=cellOf(s.gz+s.dx*d*o),m=inMap(x,z)&&wat[idx(x,z)];if(m){if(!a)a=d;b=d}else if(a||d>11)break}
    if(a){const e=b+1.8;D.bridges.push({x:s.gx,z:s.gz,dx:-s.dz*o,dz:s.dx*o,a:max(1.2,a-2.2),b:e,y0:s.gy+.12,y1:hB(s.gx-s.dz*e*o,s.gz+s.dx*e*o)+.12,main:o===s.out,s})}}
  for(let z=0;z<N;z++)for(let x=0;x<N;x++){const i=idx(x,z),X=mid(x),Z=mid(z);
    for(const s of segs)if(segDist(s,X,Z)<1.7){occ[i]=2;own[i]=s.w;if(s.g!=null&&abs(along(s,X,Z)[0]-s.g)<1.8)occ[i]=s.w.open===false?8:7}
    for(const t of S.towers)if(hypot(X-t.x,Z-t.z)<3.7){occ[i]=3;own[i]=t}
    for(const b of D.bridges)if(!(b.main&&b.s.w.open===false)){const px=X-b.x,pz=Z-b.z,a=px*b.dx+pz*b.dz,o=abs(-px*b.dz+pz*b.dx);if(wat[i]&&a>b.a-.5&&a<b.b+.5&&o<1.7){br[i]=1;brY[i]=lerp(b.y0,b.y1,(a-b.a)/(b.b-b.a));if(occ[i]===5)occ[i]=0}}
    if(STEEP[i]&&!occ[i])occ[i]=9}
  // terrain modelé : douves creusées, assises aplanies, seuils de porte et pieds de tour
  VH=HB.slice();const lev=(x0,z0,x1,z1,y,m=1)=>{for(let j=max(0,ceil(z0+HALF-m));j<=min(V-1,z1+HALF+m);j++)for(let i=max(0,ceil(x0+HALF-m));i<=min(V-1,x1+HALF+m);i++){const X=i-HALF,Z=j-HALF,o=max(x0-X,X-x1,z0-Z,Z-z1,0);VH[j*V+i]=lerp(y,VH[j*V+i],clamp(o/(m+.6),0,1))}},rnd=(x,z,r,y,m)=>{for(let j=max(0,ceil(z-r-m+HALF));j<=min(V-1,z+r+m+HALF);j++)for(let i=max(0,ceil(x-r-m+HALF));i<=min(V-1,x+r+m+HALF);i++){const d=hypot(i-HALF-x,j-HALF-z);if(d<r+m)VH[j*V+i]=lerp(y,VH[j*V+i],smooth(r,r+m,d))}};
  for(const t of S.towers)if(t.lv>1)rnd(t.x,t.z,3.4,t.y,2.6);for(const s of segs)if(s.g!=null)rnd(s.gx,s.gz,4.6,s.gy,3.4);
  for(const o of S.dom)if(!DOM[o.k].zone){const r=rectOf(o);lev(r.x0,r.z0,r.x1,r.z1,o.y,4)}for(const b of S.blocks){const r=b.r;lev(r.x0,r.z0,r.x1,r.z1,b.y,2)}
  const mo=(x,z)=>{const a=cellOf(x),b=cellOf(z);return inMap(a,b)&&S.cells[idx(a,b)]&MOAT?1:0};for(let j=0;j<V;j++)for(let i=0;i<V;i++){const x=i-HALF,z=j-HALF,m=(mo(x-.5,z-.5)+mo(x+.5,z-.5)+mo(x-.5,z+.5)+mo(x+.5,z+.5))/4;if(m)VH[j*V+i]-=3.1*m}
  // enceinte : tout ce que l'extérieur n'atteint pas (murs et falaises font barrière)
  const rch=new Uint8Array(N*N),bar=i=>occ[i]===2||occ[i]===3||occ[i]===7||occ[i]===8||STEEP[i],q=[];for(let i=0;i<N;i++)q.push(i,idx(i,N-1),idx(0,i),idx(N-1,i));
  while(q.length){const i=q.pop();if(rch[i]||bar(i))continue;rch[i]=1;const x=i%N,z=(i/N)|0;if(x)q.push(i-1);if(x<N-1)q.push(i+1);if(z)q.push(i-N);if(z<N-1)q.push(i+N)}
  const inside=D.inside=new Uint8Array(N*N),vu=new Uint8Array(N*N);D.area=0;for(let i0=0;i0<N*N;i0++)if(!rch[i0]&&!bar(i0)&&!vu[i0]){const g=[i0];vu[i0]=1;let t=false;for(const i of g){const x=i%N,z=(i/N)|0;for(const[a,b]of[[1,0],[-1,0],[0,1],[0,-1]])if(inMap(x+a,z+b)){const j=idx(x+a,z+b);if(occ[j]===2||occ[j]===3||occ[j]===7||occ[j]===8)t=true;if(!rch[j]&&!bar(j)&&!vu[j]){vu[j]=1;g.push(j)}}}if(t&&g.length>14){for(const i of g)inside[i]=1;D.area+=g.length*4}}
  for(const t of S.towers)towerDoor(t);deriveBlocks()}
// porte de tour : vers la cour, à l'écart des courtines. 24 facettes
const TN24=24;
function towerDoor(t){const w=D.segs.filter(s=>s.A===t||s.B===t).map(s=>s.A===t?atan2(s.dz,s.dx):atan2(-s.dz,-s.dx)),base=S.towers.length>1?atan2(D.cz-t.z,D.cx-t.x):PI/2;let b=0,bs=1e9;for(let k=0;k<(t.sq?4:TN24);k++){const a=t.sq?k*PI/2:k/TN24*TAU;let c=abs(angd(a,base));for(const v of w)if(abs(angd(a,v))<.62)c+=9;const x=t.x+cos(a)*5,z=t.z+sin(a)*5,i=inMap(cellOf(x),cellOf(z))?D.occ[idx(cellOf(x),cellOf(z))]:1;if(i&&i!==6&&i!==3)c+=5;if(c<bs){bs=c;b=a}}t.dr=b;const h=t.deck-t.y-.12;t.turn=max(1,h/3.1);t.pit=h/t.turn}
const thick=b=>b.keep?(b.round?2:1.3):b.cor||b.vis?.3:.42,yOf=(b,l)=>b.y+BASE+l*FLOOR;
const KN=32;
// Chapelle : la porte s'ouvre au bout de l'allée, face à l'autel. nefBout ramène un côté quelconque à une extrémité de la nef
const nef=b=>!b.round&&!b.keep&&b.floors[0]==='chapelle',nefBout=(b,s)=>s%2===(b.w>=b.d?1:0)?s:(s+1)%4;
function deriveBlocks(){
  for(const b of S.blocks){b.r=rectOf(b);b.lv=b.floors.map(()=>({h:[[],[],[],[]],sh:[[],[],[],[]],rg:{}}));const r=b.r;b.cx=(r.x0+r.x1)/2;b.cz=(r.z0+r.z1)/2;b.R1=min(r.x1-r.x0,r.z1-r.z0)/2-.25;b.R0=b.R1-2}
  derivePassages();
  for(const b of S.blocks){const r=b.r,n=b.floors.length,ds=b.door??2;
    b.ext=null;const nv=nef(b),d0=nv?nefBout(b,ds):ds;if(b.cor||b.vis)b.ext=extOf(b);else if(shut(b,0))for(let k=0;k<4&&!b.ext;k++){const s=(d0+(nv?[0,2,1,3][k]:k))%4,A=s%2?r.z0:r.x0,L=s%2?r.z1-r.z0:r.x1-r.x0,m=L/2;if(b.round){b.ext={s:ds,p:ds%2?b.cz:b.cx,x:b.cx+[0,1,0,-1][ds]*(b.R1+1),z:b.cz+[-1,0,1,0][ds]*(b.R1+1)};break}
      for(let j=0;j<m&&!b.ext;j++){const p=A+L/2+(j%2?-1:1)*ceil(j/2)*2-(m%2||nv&&k<2&&!j?0:1);if(p<A+1.7||p>A+L-1.7||b.lv[0].sh[s].some(([a,e])=>p>a-1&&p<e+1))continue;const ox=s===1?r.x1+1:s===3?r.x0-1:p,oz=s===0?r.z0-1:s===2?r.z1+1:p,i=inMap(cellOf(ox),cellOf(oz))?D.occ[idx(cellOf(ox),cellOf(oz))]:2;if(i===2||i===3)continue;b.ext={s,p,x:ox,z:oz}}}
    if(b.round){b.da=[-PI/2,0,PI/2,PI][ds];const k0=round(b.da/TAU*KN),md=k=>((k%KN)+KN)%KN;b.lv.forEach((L,l)=>{if(!l){L.rg[md(k0)]=[[0,2.4]];L.rg[md(k0-1)]=[[0,2.4]]}for(let j=2;j<KN;j+=l?4:8){const k=md(k0+j+(l%2)*2);if(!l&&(j<4||j>KN-5))continue;if(!L.rg[k])L.rg[k]=[[1.2,b.floors[l]==='prison'||!l?2.3:2.7]]}});b.sa=b.da+PI*.72;b.sx=b.cx+cos(b.sa)*(b.R0-1.25);b.sz=b.cz+sin(b.sa)*(b.R0-1.25);b.sth=b.sa+PI}
    else{if(b.ext)b.lv[0].h[b.ext.s].push([b.ext.p-.75,b.ext.p+.75,0,2.5,1]);
      // vis dans l'angle le moins gêné par les portes : 0 NO, 1 NE, 2 SE, 3 SO
      const t=thick(b);let bc=0,bv=1e9;for(let c=0;c<4;c++){const sd=[[0,3],[0,1],[2,1],[2,3]][c],x=c===0||c===3?r.x0:r.x1,z=c<2?r.z0:r.z1;let v=0;for(const L of b.lv)for(const s of sd)for(const h of L.h[s])if(h[4]&&!b.vis){const e=s%2?z:x,m=(h[0]+h[1])/2;if(abs(m-e)<t+3.2)v+=3}v+=b.ext&&sd.includes(b.ext.s)?.4:0;if(v<bv){bv=v;bc=c}}if(b.vis)bc=b.sc;
      b.sc=bc;b.sx=bc===0||bc===3?r.x0+t+1.2:r.x1-t-1.2;b.sz=bc<2?r.z0+t+1.2:r.z1-t-1.2;b.sth=atan2(b.cz-b.sz,b.cx-b.sx);const dg=[PI/4,3*PI/4,-3*PI/4,-PI/4][bc];b.sth=dg}
    if(!b.round)b.floors.forEach((t,l)=>{if(t==='arcade')return arcBays(b);const L=b.lv[l];for(let s=0;s<4;s++){const A=s%2?r.z0:r.x0,Ln=s%2?r.z1-r.z0:r.x1-r.x0,k=floor(Ln/3.1);for(let j=0;j<k;j++){const p=A+(j+.5)*Ln/k;if(L.sh[s].some(([a,e])=>p>a-.4&&p<e+.4)||L.h[s].some(h=>p>h[0]-.85&&p<h[1]+.85))continue;const w=b.vis||b.keep&&!l?.12:b.cor?.26:t==='chapelle'?.36:.44,lo=t==='prison'?2.0:t==='chapelle'?1.3:1.1,hi=t==='prison'?2.5:t==='chapelle'?3.1:2.7;L.h[s].push([p-w,p+w,lo,hi,0,t==='chapelle'?1:0])}}})}}
// vis : hauteur de marche en (x,z), à partir du bas y0 ; k tours
const VR=1.18;
function helix(x,z,sx,sz,R,th,dir,pitch){const r=hypot(x-sx,z-sz);if(r>R)return null;let a=dir*angd(atan2(z-sz,x-sx),th)/TAU;if(a<0)a+=1;return a*pitch}
const wallTop=(s,a)=>{let y=wallTop0(s,a);for(const k of s.lk||[])y=max(y,k.y-max(0,abs(a-k.a)-.9)/1.3);return y};
function deckAt(x,z){for(const b of D.bridges){if(b.main&&b.s.w.open===false)continue;const px=x-b.x,pz=z-b.z,a=px*b.dx+pz*b.dz;if(a>b.a&&a<b.b&&abs(-px*b.dz+pz*b.dx)<1.5)return lerp(b.y0,b.y1,(a-b.a)/(b.b-b.a))}const i=idx(clamp(cellOf(x),0,N-1),clamp(cellOf(z),0,N-1));return D.br[i]&&S.cells[i]&ROAD?D.brY[i]:null}
const groundAt=(x,z)=>{const h=hAt(x,z),d=deckAt(x,z);return d==null?h:max(h,d)};
const inTower=(t,x,z,r)=>t.sq?max(abs(x-t.x),abs(z-t.z))<r-.12:hypot(x-t.x,z-t.z)<r;
function floorAt(x,z,y){let best=-99,ter=false;const lim=y+.65,f=(h,g)=>{if(h<=lim&&h>best){best=h;ter=!!g}};f(groundAt(x,z),1);
  for(const s of D.segs){const[a,o]=along(s,x,z);if(a>2.6&&a<s.l-2.6&&abs(o)<1.12)f(wallTop(s,a))}
  for(const k of D.links||[]){const h=linkAt(k,x,z);if(h!=null)f(h)}
  for(const t of S.towers){if(!inTower(t,x,z,TR+.15))continue;const r=hypot(x-t.x,z-t.z);if(t.lv<2){f(t.deck);continue}if(r<TI){f(t.y+.12);const h=helix(x,z,t.x,t.z,TI-.02,t.dr+.55,1,t.pit);if(h!=null)for(let k=0;h+k*t.pit<=t.deck-t.y-.1;k++)f(t.y+.12+h+k*t.pit+.1)}else f(t.deck)}
  for(const b of S.blocks){const r=b.r;if(x<r.x0||x>r.x1||z<r.z0||z>r.z1)continue;if(b.round&&hypot(x-b.cx,z-b.cz)>b.R1)continue;const n=b.floors.length,sr=hypot(x-b.sx,z-b.sz),st=b.tops>0&&sr<VR;for(let l=0;l<=n;l++){if(l===n&&!b.keep)break;if(!(st&&l>0&&l<=b.tops))f(yOf(b,l)+(l===n?.1:0))}
    if(st){const h=helix(x,z,b.sx,b.sz,VR,b.sth,1,FLOOR);for(let k=0;k<b.tops;k++)f(yOf(b,k)+h+.08)}}
  floorAt.ter=ter;return best}
function solid(x,z,y){if(abs(x)>HALF-1.5||abs(z)>HALF-1.5)return true;const cx=cellOf(x),cz=cellOf(z),dk=deckAt(x,z);if(dk==null&&y<hAt(x,z)+1&&(D.wat[idx(cx,cz)]&&(RIV[idx(cx,cz)]?hAt(x,z)<-1.5:hAt(x,z)<HB[(cz*2+1)*V+cx*2+1]-1.9)))return true;
  for(const t of S.towers){if(y>t.deck-.95)continue;if(!inTower(t,x,z,TR+.32))continue;if(t.lv<2){if(y<t.deck-1)return true;continue}const r=hypot(x-t.x,z-t.z);if(r<TI-.28)continue;const a=atan2(z-t.z,x-t.x);if(y<t.y+.9&&abs(angd(a,t.dr))*r<.42)continue;return true}
  for(const s of D.segs){const[a,o]=along(s,x,z);if(a<2.7||a>s.l-2.7)continue;const top=topLine(s,a);if(y>top-1)continue;if(abs(o)<1.45&&!(s.g!=null&&s.w.open!==false&&abs(a-s.g)<1.3&&y<s.gy+2))return true;if(s.g!=null&&y<top&&min(hypot(a-s.g-GO,o-s.out*1.3),hypot(a-s.g+GO,o-s.out*1.3))<GR+.3)return true}
  for(const b of S.blocks){const r=b.r,m=.27;if(x<r.x0-m||x>r.x1+m||z<r.z0-m||z>r.z1+m)continue;const l=floor((y-b.y-BASE+.7)/FLOOR);if(l<0||l>=b.floors.length)continue;
    if(b.round){const q=hypot(x-b.cx,z-b.cz);if(q>b.R1+m||q<b.R0-m)continue;const a=atan2(z-b.cz,x-b.cx);if(!l&&abs(angd(a,b.da))*q<.95)continue;return true}
    const t=thick(b)+m,hit=[z<r.z0+t,x>r.x1-t,z>r.z1-t,x<r.x0+t];for(let s=0;s<4;s++)if(hit[s]){const p=s%2?z:x;if(!b.lv[l].h[s].some(h=>h[4]&&p>h[0]+.2&&p<h[1]-.2))return true}}
  for(const o of S.dom)if(!DOM[o.k].zone&&y<o.y+3){const r=rectOf(o);if(x>r.x0+.5&&x<r.x1-.5&&z>r.z0+.5&&z<r.z1-.6)return true}return false}
function route(sx,sz,gx,gz,cost){const s=idx(sx,sz),g=idx(gx,gz),G=new Float32Array(N*N).fill(1e9),F=new Int32Array(N*N).fill(-1),done=new Uint8Array(N*N),H=[];const push=(i,f)=>{H.push([f,i]);let k=H.length-1;while(k){const p=(k-1)>>1;if(H[p][0]<=H[k][0])break;[H[p],H[k]]=[H[k],H[p]];k=p}},pop=()=>{const t=H[0],e=H.pop();if(H.length){H[0]=e;let k=0;for(;;){let a=k*2+1;if(a>=H.length)break;if(a+1<H.length&&H[a+1][0]<H[a][0])a++;if(H[a][0]>=H[k][0])break;[H[a],H[k]]=[H[k],H[a]];k=a}}return t[1]};
  G[s]=0;push(s,0);while(H.length){const i=pop();if(done[i])continue;done[i]=1;if(i===g)break;const x=i%N,z=(i/N)|0;for(let k=0;k<8;k++){const dx=[1,-1,0,0,1,1,-1,-1][k],dz=[0,0,1,-1,1,-1,1,-1][k],X=x+dx,Z=z+dz;if(!inMap(X,Z))continue;const j=idx(X,Z),c=j===g?1:cost(j);if(c>=1e6||done[j])continue;if(k>3&&(cost(idx(x,Z))>4||cost(idx(X,z))>4))continue;const n=G[i]+c*(k>3?1.414:1);if(n<G[j]){G[j]=n;F[j]=i;push(j,n+hypot(X-gx,Z-gz)*.6)}}}
  if(F[g]<0&&s!==g)return null;const p=[];for(let i=g;i>=0;i=F[i])p.push(i);return p.reverse()}

/* ---------- Maillages ---------- */
const C={wood:[110,78,50],iron:[72,74,80],red:[142,32,44],or:[206,160,66],linen:[216,204,176],hay:[194,163,92],fire:[255,150,56],dark:[52,46,42]};
const mesh={terrain:new Mesh,water:new Mesh,castle:new Mesh,blocks:new Mesh,dom:new Mesh,over:new Mesh,ghost:new Mesh};let inst={};
const frac4=(x,z,t)=>{let n=0;for(const a of[-.99,.99])for(const b of[-.99,.99]){const X=cellOf(x+a),Z=cellOf(z+b);if(inMap(X,Z)&&t(idx(X,Z)))n++}return n/4};
let farGeo=null;
function mkTerrain(){const g=new Geo(V*V*6+90000),Cr=new Uint8Array(V*V*3);
  const near=new Uint8Array(N*N);for(const o of S.dom){const z=DOM[o.k].zone;for(let j=o.z-1;j<o.z+o.d+1;j++)for(let i=o.x-1;i<o.x+o.w+1;i++)if(inMap(i,j)){const e=j<o.z||i<o.x||j>=o.z+o.d||i>=o.x+o.w;near[idx(i,j)]=max(near[idx(i,j)],z?(e||o.k==='pature'?0:o.k==='champ'?230:90):e?110:200)}}
  for(let j=0;j<V;j++)for(let i=0;i<V;i++){const x=i-HALF,z=j-HALF,k=(j*V+i)*3,n4=[0,0,0,0];let rd=frac4(x,z,q=>S.cells[q]&ROAD),ct=frac4(x,z,q=>D.inside[q]),nr=0;for(const a of[-.99,.99])for(const b of[-.99,.99]){const X=cellOf(x+a),Z=cellOf(z+b);if(inMap(X,Z))nr+=near[idx(X,Z)]/4}const mo=frac4(x,z,q=>S.cells[q]&MOAT),h=VH[j*V+i];
    Cr[k]=clamp(max(rd*255,nr,ct*70+(ct?noise(x*.2,z*.2)*70:0)),0,255);Cr[k+1]=ct*200;Cr[k+2]=clamp(max(smooth(1.2,-1.6,h)*255*(riverD(x,z)<14?1:0),mo*235),0,255)}
  const nv=(i,j)=>{const h=(a,b)=>{const x=clamp(a,0,V-1),z=clamp(b,0,V-1);return VH[z*V+x]};const a=h(i+1,j)-h(i-1,j),b=h(i,j+1)-h(i,j-1),l=hypot(a,2,b);return[-a/l,2/l,-b/l]},Nn=new Float32Array(V*V*3);for(let j=0;j<V;j++)for(let i=0;i<V;i++){const n=nv(i,j),k=(j*V+i)*3;Nn[k]=n[0];Nn[k+1]=n[1];Nn[k+2]=n[2]}
  const P=(i,j)=>{const k=j*V+i,q=k*3;g.v(i-HALF,VH[k],j-HALF,Nn[q],Nn[q+1],Nn[q+2],[Cr[q],Cr[q+1],Cr[q+2]],M.ground)};
  for(let j=0;j<V-1;j++)for(let i=0;i<V-1;i++){const a=j*V+i;if(abs(VH[a]-VH[a+V+1])<abs(VH[a+1]-VH[a+V])){P(i,j);P(i,j+1);P(i+1,j+1);P(i,j);P(i+1,j+1);P(i+1,j)}else{P(i,j);P(i,j+1);P(i+1,j);P(i+1,j);P(i,j+1);P(i+1,j+1)}}
  if(!farGeo){farGeo=new Geo(60000);const st=10,E=400,h={},H=(x,z)=>h[x+','+z]??=hF(x,z);for(let z=-E;z<E;z+=st)for(let x=-E;x<E;x+=st){if(x>=-HALF&&x<HALF&&z>=-HALF&&z<HALF)continue;for(const[a,b]of[[0,0],[0,st],[st,st],[0,0],[st,st],[st,0]]){const X=x+a,Z=z+b,nx=H(X+st,Z)-H(X-st,Z),nz=H(X,Z+st)-H(X,Z-st),l=hypot(nx,2*st,nz);farGeo.v(X,H(X,Z)-(max(abs(X),abs(Z))===HALF?.0:0),Z,-nx/l,2*st/l,-nz/l,[Z>HALF-1&&abs(X-roadX(Z))<6?120:0,0,clamp(smooth(1.2,-1.6,H(X,Z))*255,0,255)],M.ground)}}}
  g.room(farGeo.n);g.u8.set(new Uint8Array(farGeo.buf,0,farGeo.n*20),g.n*20);g.n+=farGeo.n;mesh.terrain.set(g);mkWater()}
function mkWater(){const g=new Geo(30000),q=(x,z,s,y,H)=>{const c=[[x,z],[x,z+s],[x+s,z+s],[x+s,z]],d=c.map(([a,b])=>y-H(a,b));if(max(...d)<-.05)return;for(const k of[0,1,2,0,2,3])g.v(c[k][0],y,c[k][1],0,1,0,[clamp(d[k]/3*255,0,255),0,0],M.water)};
  for(let z=-400;z<400;z+=z>=-HALF&&z<HALF?2:10)for(let x=30;x<130;x+=z>=-HALF&&z<HALF?2:10){if(riverD(x+1,z+1)>12)continue;const s=z>=-HALF&&z<HALF?2:10;q(x,z,s,-1.0,x+s<=HALF&&s===2?hAt:hF)}
  for(let z=0;z<N;z++)for(let x=0;x<N;x++){let y=-99,b=9e9;for(let j=-1;j<2;j++)for(let i=-1;i<2;i++)if(inMap(x+i,z+j)){const k=idx(x+i,z+j);if(S.cells[k]&MOAT){y=max(y,D.mw[k])}}if(y<-90)continue;const X=x*2-HALF,Z=z*2-HALF;if(!(S.cells[idx(x,z)]&MOAT)&&HB[(z*2+1)*V+x*2+1]<y+.2)continue;for(const[a,c]of[[0,0],[1,0],[0,1],[1,1]])q(X+a,Z+c,1,y,hAt)}
  mesh.water.set(g)}
// Semis fixes : arbres, rochers, falaises, herbes
const TREES=[],ROCKS=[],TUFT=[];
{const r=rng(7);for(let k=0;k<9000&&TREES.length<(Q>1?1500:Q?900:500);k++){const x=(r()-.5)*560,z=(r()-.5)*560,n=noise(x*.03+4,z*.03+2)*.7+noise(x*.09,z*.09)*.3,o=max(abs(x),abs(z))>HALF;if(riverD(x,z)<5||abs(x-roadX(z))<5&&z>28)continue;const h=o?hF(x,z):hB(x,z),d=hypot(x+4,z+14);if(d<56&&h>10)continue;if(n<(o?.44:.56)&&r()>.06)continue;const sl=o?.3:hypot(hB(x+1,z)-hB(x-1,z),hB(x,z+1)-hB(x,z-1))/2;if(sl>.95)continue;const pin=noise(x*.02+30,z*.02)>.52||h>26;TREES.push({x,z,s:.8+r()*.55,m:pin?['sapin1','sapin2'][r()*2|0]:['chene1','chene2','chene3'][r()*3|0],r:r()*TAU,c:.82+r()*.36})}
 for(let k=0;k<2200;k++){const x=(r()-.5)*236,z=(r()-.5)*236,gx=(hB(x+1.5,z)-hB(x-1.5,z))/3,gz=(hB(x,z+1.5)-hB(x,z-1.5))/3,g=hypot(gx,gz);if(g>1.15){if(ROCKS.some(q=>q.f&&hypot(q.x-x,q.z-z)<4.4))continue;ROCKS.push({f:1,x,z,m:r()<.5?'falaise1':'falaise2',y:hB(x,z)-.6,r:atan2(-gx,-gz),s:.8+r()*.55})}else if((g>.55&&r()<.35)||r()<.03){if(riverD(x,z)<2)continue;ROCKS.push({x,z,m:r()<.5?'rocher1':'rocher2',y:hB(x,z),r:r()*TAU,s:.3+r()*r()*1.1})}}
 for(let k=0;k<(Q>1?26000:Q?6000:0);k++){const x=(r()-.5)*238,z=(r()-.5)*238;if(noise(x*.12+50,z*.12)<.28+r()*.3)continue;TUFT.push([x,z,r()*TAU,.6+r()*.75])}}
const freeC=(x,z)=>{const a=cellOf(x),b=cellOf(z);if(!inMap(a,b))return true;const i=idx(a,b);return!(D.occ[i]&&D.occ[i]!==9)&&!(S.cells[i])&&!D.inside[i]};
function mkNature(){for(const k of['chene1','chene2','chene3','sapin1','sapin2','buisson','rocher1','rocher2','falaise1','falaise2','herbe','ble'])inst[k].data.length=0;
  for(const t of TREES)if(freeC(t.x,t.z))inst[t.m].add(t.x,hAt(t.x,t.z)-.15,t.z,t.r,t.c,t.c,t.c,0,t.s);
  for(const t of TREES)if(t.r<1.3&&freeC(t.x+2.5,t.z+1.5)&&abs(t.x)<HALF)inst.buisson.add(t.x+2.5,hAt(t.x+2.5,t.z+1.5)-.05,t.z+1.5,t.r,1,1,1,0,.7+t.s*.6);
  for(const k of ROCKS){const a=cellOf(k.x),b=cellOf(k.z),i=idx(a,b);if(D.occ[i]&&D.occ[i]!==9||S.cells[i]&(MOAT|ROAD)||D.inside[i]&&!k.f)continue;if(k.f&&(S.towers.some(t=>hypot(t.x-k.x,t.z-k.z)<4.5)||D.segs.some(s=>segDist(s,k.x,k.z)<2.6)))continue;inst[k.m].add(k.x,k.y,k.z,k.r,1,1,1,0,k.s)}
  for(const[x,z,a,s]of TUFT){const c=idx(cellOf(x),cellOf(z));if(D.occ[c]||S.cells[c]&~CLEAR||D.inside[c]&&s<1.15||hAt(x,z)<-.4||slopeAt(x,z)>.8)continue;inst.herbe.add(x,hAt(x,z)-.03,z,a,1,1,1,0,s*(D.inside[c]?.45:.8))}
  for(const o of S.dom)if(o.k==='champ'){const r=rectOf(o);for(let z=r.z0+.5;z<r.z1-.3;z+=.62)for(let x=r.x0+.5;x<r.x1-.3;x+=.62){const X=x+hash(x,z)*.6-.3,Z=z+hash(z,x)*.6-.3;inst.ble.add(X,hAt(X,Z)-.04,Z,hash(x,z*3)*TAU,1,1,1,0,.85+.3*hash(z,x*2))}}
   else if(o.k==='potager'){const r=rectOf(o);for(let x=r.x0+1.8;x<r.x1-1;x+=3.2)for(let z=r.z0+1.8;z<r.z1-1;z+=3.2)inst.chene3.add(x,hAt(x,z)-.1,z,x+z,1.05,1.05,1.05,0,.46)}
  for(const k of['chene1','chene2','chene3','sapin1','sapin2','buisson','rocher1','rocher2','falaise1','falaise2','herbe','ble'])inst[k].up()}
// Mur droit percé le long de x ; ouvertures [début, fin, bas, haut, porte, lancette]
function holed(g,l,h,z0,z1,holes,c,m){let p=0;for(const q of[...holes].sort((a,b)=>a[0]-b[0])){const a=max(p,q[0]),b=min(l,q[1]);if(b<=a)continue;g.box(p,0,z0,a,h,z1,c,m);if(q[2]>0)g.box(a,0,z0,b,min(q[2],h),z1,c,m);if(q[3]<h)g.box(a,q[3],z0,b,h,z1,c,m,true);p=b}g.box(p,0,z0,l,h,z1,c,m)}
let LAMPS=[],FLAGS=[],POSTS=[],SMOKE=[],SAILS=[];
const resetFx=()=>{LAMPS=[];FLAGS=[];POSTS=[];SMOKE=[];SAILS=[]};
// Couronnement : corbeaux et mâchicoulis sur un cercle
function crownRing(g,x,z,R,y,n,mach,skip){if(mach){for(let k=0;k<n*2;k++){const a=k/(n*2)*TAU;g.at(x+cos(a)*(R-.05),0,z+sin(a)*(R-.05),-a);for(let j=0;j<3;j++)g.box(-.1,y-1.05+j*.3,-.15,.18+j*.2,y-.74+j*.3,.15,NT,M.ashlar,true)}g.at(0,0,0);g.ring(x,z,R+.6,R-.2,24,y-.18,y+.12,{},3,M.round);g.disc(x,y-.18,z,R-.05,R+.6,24,[96,94,90],M.ashlar,false);R+=.42}
  for(let k=0;k<n;k++){const a=(k+.5)/n*TAU;if(skip(a))continue;const w=TAU*R/n;g.at(x+cos(a)*R,0,z+sin(a)*R,-a);g.box(-.2,y,-w/2,.2,y+.85,w/2,NT,M.ashlar);g.box(-.2,y+.85,-w*.29,.2,y+1.85,w*.29,NT,M.ashlar);g.box(-.25,y+1.85,-w*.33,.25,y+1.95,w*.33,[118,116,112],M.ashlar,true);if(k%2){g.box(.2,y+.95,-.04,.215,y+1.6,.04,C.dark,0)}}g.at(0,0,0)}
const slit=(g,x,z,a,R,y)=>{g.at(x+cos(a)*R,0,z+sin(a)*R,-a);g.cb(-.02,y,0,.08,1.35,.1,[20,18,16]);g.cb(-.02,y+.8,0,.08,.1,.42,[20,18,16]);g.cb(.0,y-.16,0,.1,.16,.5,[134,132,126],M.ashlar);g.cb(.0,y+1.35,0,.1,.18,.5,[134,132,126],M.ashlar);g.at(0,0,0)};
function drawTower(g,t,deck,dirs=[],lamps=true){const y0=t.y,sk=a=>dirs.some(d=>abs(angd(a,d))<.44),{x,z}=t;g.at(0,0,0);
  if(t.lv<2){for(const a of[-1,1])for(const b of[-1,1])g.beam([x+a*2.15,y0-2,z+b*2.15],[x+a*1.75,deck+2.3,z+b*1.75],.3);
    for(let k=0;k<2;k++){const h0=y0+.3+k*(deck-y0-.5)/2,h1=h0+(deck-y0-.5)/2;for(const s of[-1,1]){g.beam([x-2,h0,z+s*2],[x+2,h1,z+s*2],.16);g.beam([x+s*2,h0,z+2],[x+s*2,h1,z-2],.16);g.beam([x-2,h1,z+s*2],[x+2,h1,z+s*2],.18);g.beam([x+s*2,h1,z-2],[x+s*2,h1,z+2],.18)}}
    g.box(x-2.7,deck-.14,z-2.7,x+2.7,deck,z+2.7,NT,M.wood,true);for(const s of[-1,1]){if(!sk(s>0?PI/2:-PI/2))g.box(x-2.7,deck,z+s*2.62-.05,x+2.7,deck+1.05,z+s*2.62+.05,NT,M.wood);if(!sk(s>0?0:PI))g.box(x+s*2.62-.05,deck,z-2.7,x+s*2.62+.05,deck+1.05,z+2.7,NT,M.wood)}
    g.cone(x,deck+2.3,z,3.3,deck+4.6,4,[112,104,96],M.woodH);for(let h=y0;h<deck;h+=.4)g.beam([x-.3,h,z+2.72],[x+.3,h,z+2.72],.06);for(const s of[-.3,.3])g.beam([x+s,y0-.5,z+2.72],[x+s,deck+.6,z+2.72],.08);if(lamps)LAMPS.push([x,deck+1.6,z,8,1]);return}
  const nf=TN24,dk=round((t.dr??PI/2)/TAU*nf),md=k=>((k%nf)+nf)%nf,dh=y0+2.15,hol={[md(dk)]:[[y0+.12,dh]],[md(dk-1)]:[[y0+.12,dh]]};
  if(t.sq){const q=2.95;const a=t.dr??PI/2,sd=round(a/(PI/2));for(let s=0;s<4;s++){g.at(x,y0,z,-s*PI/2);// façade tournée vers +x local
      const y=[];const door=((sd%4)+4)%4===s;const c=NT,m=M.ashlar,H=deck-y0;const w=(z0,z1,b,e)=>g.box(q-.9,b,z0,q,e,z1,c,m,b>0);if(door){w(-q,-.5,-3,H);w(.5,q,-3,H);w(-.5,.5,2.1,H);w(-.5,.5,-3,.1);g.box(q-.05,2.1,-.75,q+.1,2.4,.75,[134,132,126],M.ashlar,true)}else{g.hex([[q-.5,-3,-q-.5],[q+.75,-3,-q-.75],[q+.75,-3,q+.75],[q-.5,-3,q+.5],[q-.5,1.7,-q],[q+.02,1.7,-q],[q+.02,1.7,q],[q-.5,1.7,q]],c,m);w(-q,q,1,H)}for(const e of[-q,q])g.cb(q-.05,1.5,e*.985,.34,H-1.5,.34,[134,132,126],m)}
    g.at(0,0,0);g.ring(x,z,2.6,TI,nf,y0-.5,deck-.02,hol,2,M.round);for(const e of[0,1]){const k=md(dk-1+e*2);}
    const mach=t.lv===3,R=q+(mach?.55:0);if(mach)for(let s=0;s<4;s++)for(let k=0;k<6;k++){g.at(x,0,z,-s*PI/2);const v=-q+.3+k*(2*q-.6)/5;for(let j=0;j<3;j++)g.box(q-.1,deck-1.05+j*.3,v-.15,q+.16+j*.2,deck-.74+j*.3,v+.15,NT,M.ashlar,true)}g.at(0,0,0);
    g.disc(x,deck,z,TI,0,nf,NT,M.paving,true,R+.1);g.disc(x,deck-.2,z,TI,0,nf,[100,98,94],M.ashlar,false,R+.1);for(let s=0;s<4;s++){g.at(x,0,z,-s*PI/2);g.box(R-.1,deck-.2,-R-.1,R+.1,deck+.02,R+.1,NT,M.ashlar);const n=4,w=2*R/n;for(let k=0;k<n;k++){const v=-R+(k+.5)*w;if(sk(s*PI/2+atan2(v,R)))continue;g.box(R-.35,deck,v-w/2,R+.05,deck+.85,v+w/2,NT,M.ashlar);g.box(R-.35,deck+.85,v-w*.29,R+.05,deck+1.85,v+w*.29,NT,M.ashlar)}}g.at(0,0,0);
    if(t.lv===3){for(const a of[-1,1])for(const b of[-1,1])g.beam([x+a*2.35,deck,z+b*2.35],[x+a*2.35,deck+2.5,z+b*2.35],.26);g.cone(x,deck+2.4,z,4.4,deck+8,4,NT,M.slate)}
  }else{const mach=t.lv===3;g.ring(x,z,TR,TI,nf,y0+.05,deck-.02,hol,3,M.round);g.ring(x,z,TR,TI,nf,y0-3.5,y0+1.9,{[md(dk)]:[[y0-.1,y0+3]],[md(dk-1)]:[[y0-.1,y0+3]]},1,M.round,122,TR+.85);
    for(const e of[y0+1.95,deck-1.6])g.ring(x,z,TR+.07,TR-.1,nf,e,e+.16,e<y0+3?hol:{},1,M.round,142);g.disc(x,deck,z,TI,TR+(mach?.5:.12),nf,NT,M.paving);g.disc(x,deck-.2,z,TI,TR,nf,[100,98,94],M.ashlar,false);crownRing(g,x,z,TR-.15,deck,12,mach,sk);
    if(mach){for(let k=0;k<8;k++){const a=k/8*TAU+.2;g.beam([x+cos(a)*2.55,deck,z+sin(a)*2.55],[x+cos(a)*2.55,deck+2.6,z+sin(a)*2.55],.2)}g.cone(x,deck+2.5,z,3.75,deck+9.2,24,NT,M.slate)}}
  const da=(dk/nf)*TAU;
  // encadrement, vis, meurtrières
  g.at(x,y0,z,-da);g.box((t.sq?2.95:TR)-.12,2.12,-.7,(t.sq?2.95:TR)+.1,2.42,.7,[138,134,126],M.ashlar,true);g.at(0,0,0);g.disc(x,y0+.12,z,0,TI,nf,NT,M.paving);const tp=t.turn?t.pit:3.1;g.spiral(x,z,TI-.03,y0+.12,deck,(t.dr??PI/2)+.55,1,tp);
  for(let k=0;k<6;k++)for(let j=0;j<2;j++){const a=t.sq?floor(k/1.5)*PI/2:da+PI/6+k*PI/3+j*.5;if(t.sq&&(k>3||abs(angd(k*PI/2,da))<.3&&!j))continue;const aa=t.sq?k*PI/2:a;if(sk(aa)||(!j&&abs(angd(aa,da))<.5))continue;slit(g,x,z,aa,t.sq?2.95:TR,y0+2.6+j*3.3)}
  const py=deck+(t.lv===3?(t.sq?7.8:9):0),ph=t.lv===3?2.4:4.6;const px=x+(t.lv===3?0:cos(da+2.6)*2.5),pz=z+(t.lv===3?0:sin(da+2.6)*2.5);g.beam([px,py,pz],[px,py+ph,pz],.09);if(lamps){FLAGS.push([px,py+ph-1.35,pz,1]);LAMPS.push([x+cos(da)*2.4,deck+1.6,z+sin(da)*2.4,9,1]);LAMPS.push([x+cos(da)*.8,y0+2.6,z+sin(da)*.8,5,0])}}
function drawWall(g,s,lamps=true){const w=s.w,lv=w.lv,yaw=atan2(-s.dz,s.dx),o=s.out,R=TR-.25,T=u=>wallTop(s,u),B=u=>topLine(s,u),P=(u,v=0)=>onSeg(s,u,v),gd=u=>min(hAt(...P(u,-2)),hAt(...P(u,2)),hAt(...P(u)))-1.2;g.at(s.x,0,s.z,yaw);const W=1.12,m=M.ashlar;
  const spans=s.g!=null&&lv>1?[[R,s.g-1.6],[s.g+1.6,s.l-R]]:[[R,s.l-R]];
  if(lv===1){for(let u=R-.6;u<s.l-R+.6;u+=.4){if(s.g!=null&&abs(u-s.g)<1.55)continue;const b=gd(u),t=B(u)+1.5+.22*hash(u,s.x),q=o*(.85+.06*hash(u,2)),r=.19+.03*hash(u,5);const n=6;for(let k=0;k<n;k++){const a=k/n*TAU,c=(k+1)/n*TAU,p=(t0,y,rr)=>[u+cos(t0)*rr,y,q+sin(t0)*rr];g.quad(p(a,b,r),p(a,t-.4,r),p(c,t-.4,r),p(c,b,r),NT,M.beam);g.tri(p(a,t-.4,r),[u,t,q],p(c,t-.4,r),[150,140,120],M.beam)}}
    const n=ceil((s.l-2*R)/2.4);for(let k=0;k<n;k++){const u0=lerp(R-.4,s.l-R+.4,k/n),u1=lerp(R-.4,s.l-R+.4,(k+1)/n);g.ramp(u0,u1,min(o*.62,-o*1.05),max(o*.62,-o*1.05),T(u0)-.12,T(u1)-.12,T(u0),T(u1),NT,M.woodH,true);if(!(s.g!=null&&abs(u0-s.g)<1.9)){g.beam([u0,gd(u0),-o*.9],[u0,T(u0),-o*.9],.22);g.beam([u0,T(u0)-1.4,-o*.9],[u0,T(u0)-.15,o*.5],.14)}g.beam([u0,T(u0)-.2,-o*.95],[u1,T(u1)-.2,-o*.95],.16)}
    if(s.g!=null){for(const k of[-1,1])g.beam([s.g+k*1.75,s.gy-1,o*.8],[s.g+k*1.75,B(s.g)+1.6,o*.8],.36);g.beam([s.g-1.9,s.gy+3.1,o*.8],[s.g+1.9,s.gy+3.1,o*.8],.3);for(const k of[-1,1]){if(w.open===false)g.box(k<0?s.g-1.55:s.g+.02,s.gy+.05,o*.8-.06,k<0?s.g-.02:s.g+1.55,s.gy+3,o*.8+.06,NT,M.wood);else g.box(s.g+k*1.55-.06,s.gy+.05,min(-o*.8,-o*2.3),s.g+k*1.55+.06,s.gy+3,max(-o*.8,-o*2.3),NT,M.wood)}}return}
  for(const[a,b]of spans){const n=max(1,ceil((b-a)/2.5));for(let k=0;k<n;k++){const u0=lerp(a,b,k/n),u1=lerp(a,b,(k+1)/n);g.ramp(u0,u1,-W,W,gd(u0),gd(u1),B(u0),B(u1),NT,m);
      // talus au pied, côté campagne
      const g0=hAt(...P(u0,o*1.6)),g1=hAt(...P(u1,o*1.6)),zi=o*(W-.1),zo=o*(W+.85),zt=o*(W+.01),A=[[u0,g0-1.6,min(zi,zo)],[u1,g1-1.6,min(zi,zo)],[u1,g1-1.6,max(zi,zo)],[u0,g0-1.6,max(zi,zo)]],tz=o>0?[W-.1,W+.01]:[-W-.01,-W+.1];g.hex([...A,[u0,g0+1.5,tz[0]],[u1,g1+1.5,tz[0]],[u1,g1+1.5,tz[1]],[u0,g0+1.5,tz[1]]],[122,120,116],m);
      g.ramp(u0,u1,o>0?W-.05:-W-.09,o>0?W+.09:-W+.05,B(u0)-1.35,B(u1)-1.35,B(u0)-1.18,B(u1)-1.18,[142,140,134],m,true);g.ramp(u0,u1,o>0?-W-.08:W-.25,o>0?-W+.25:W+.08,B(u0)-.02,B(u1)-.02,B(u0)+.12,B(u1)+.12,[136,134,128],m)}}
  for(const[t,e]of[[s.A,0],[s.B,1]]){const r=t.deck-B(e?s.l:0),l=min(r*1.3,s.l/2-R);if(r>.05&&l>.3){const n=max(3,ceil(r/.21));for(let k=0;k<n;k++){const u0=R-.35+k*l/n,u1=R+(k+1)*l/n+.02,y=t.deck-r*(k+.5)/n;e?g.box(s.l-u1,B(s.l-u0)-.4,-.8,s.l-u0,y,.8,NT,M.paving):g.box(u0,B(u0)-.4,-.8,u1,y,.8,NT,M.paving)}}}
  drawLandings(g,s);
  // parapet
  const mach=lv===3,of=mach?.55:0,z0=o>0?W-.42+of:-W-of,z1=o>0?W+of:-W+.42-of,n=max(1,round((s.l-2*R-.8)/2.05)),st=(s.l-2*R-.8)/n;
  for(let k=0;k<n;k++){const u=R+.4+(k+.5)*st;if(s.g!=null&&abs(abs(u-s.g)-GO)<GR*.92)continue;const a=u-st/2,b=u+st/2,ya=T(a),yb=T(b),y=T(u),lo=min(B(a),B(b));if(mach){for(const q of[-.25,.25])for(let j=0;j<3;j++){const v0=W-.08,v1=W+.18+j*.19;g.box(u+q*st-.15,lo-1.02+j*.3,o>0?v0:-v1,u+q*st+.15,lo-.71+j*.3,o>0?v1:-v0,NT,m,true)}g.ramp(a,b,o>0?W-.1:-W-of-.03,o>0?W+of+.03:-W+.1,B(a)-.14,B(b)-.14,B(a)+.06,B(b)+.06,NT,m,true)}
    g.ramp(a,b,z0,z1,B(a)-.05,B(b)-.05,ya+.82,yb+.82,NT,m);if(w.hourd)continue;g.ramp(u-st*.31,u+st*.31,z0,z1,y+.7,y+.7,y+1.8,y+1.8,NT,m);g.box(u-st*.34,y+1.8,z0-.05,u+st*.34,y+1.91,z1+.05,[118,116,112],m,true);if(k%2)for(const q of[z0-.012,z1])g.box(u-.05,y+.75,q,u+.05,y+1.5,q+.012,C.dark)}
  if(w.hourd){// galerie de bois en encorbellement
    const e=1.35,zi=o*(W-.1),zo=o*(W+of+e);for(let k=0;k<n;k++){const u=R+.4+(k+.5)*st;if(s.g!=null&&abs(abs(u-s.g)-GO)<GR)continue;const a=u-st/2,b=u+st/2,ya=T(a),yb=T(b),Z=(p,q)=>[min(p,q),max(p,q)],fl=Z(o*(W+of+.02),zo),wl=Z(zo-o*.08,zo);g.ramp(a,b,...fl,ya-.02,yb-.02,ya+.08,yb+.08,NT,M.woodH,true);g.ramp(a,b,...wl,ya-.1,yb-.1,ya+1.05,yb+1.05,NT,M.wood);g.ramp(a,b,...wl,ya+1.35,yb+1.35,ya+2.1,yb+2.1,NT,M.wood);g.beam([a,ya-1.1,o*(W-.05)],[a,ya,zo],.16);g.beam([a,ya-.1,zi],[a,ya-.1,zo+o*.15],.2);g.beam([a,ya,zo-o*.1],[a,ya+2.2,zo-o*.1],.16);if(!(s.lk||[]).some(k=>abs(k.a-a)<1))g.beam([a,ya,-o*.55],[a,ya+3,-o*.55],.16);const rz=[[a,ya+2.05,zo+o*.35],[b,yb+2.05,zo+o*.35],[b,yb+3.05,-o*.9],[a,ya+3.05,-o*.9]];if(o<0)rz.reverse();g.quad(...rz,NT,M.slate);const u2=rz.slice().reverse().map(p=>[p[0],p[1]-.08,p[2]]);g.quad(...u2,[100,96,90],M.wood,.7)}}
  if(s.g!=null)drawGate(g,s,lamps)}
// Châtelet : passage voûté en arc brisé entre deux tours, herse, vantaux et écu
const archY=x=>{const a=1.6,r=2.15,c=r-a,X=abs(x);return 1.95+sqrt(max(0,r*r-(X+c)*(X+c)))};
function drawGate(g,s,lamps){const o=s.out,W=1.12,y=s.gy,m=M.ashlar,w=s.w,B=topLine(s,s.g),yaw=atan2(-s.dz,s.dx);g.at(s.x,y,s.z,yaw);const n=16;for(let k=0;k<n;k++){const a=-1.6+3.2*k/n,b=a+3.2/n;const ya=archY(a),yb=archY(b);g.hex([[s.g+a,ya,-W],[s.g+b,yb,-W],[s.g+b,yb,W],[s.g+a,ya,W],[s.g+a,topLine(s,s.g+a)-y,-W],[s.g+b,topLine(s,s.g+b)-y,-W],[s.g+b,topLine(s,s.g+b)-y,W],[s.g+a,topLine(s,s.g+a)-y,W]],NT,m,true);for(const q of[-1,1]){const zz=q*(W+.09),ra=ya+.32,rb=yb+.32;g.hex([[s.g+a*1.0,ya-.02,zz-.09],[s.g+b,yb-.02,zz-.09],[s.g+b,yb-.02,zz+.09],[s.g+a,ya-.02,zz+.09],[s.g+a*1.16,ra,zz-.09],[s.g+b*1.16,rb,zz-.09],[s.g+b*1.16,rb,zz+.09],[s.g+a*1.16,ra,zz+.09]],[142,138,130],m,true)}}
  g.box(s.g-1.7,-.6,-W-.3,s.g+1.7,.05,W+.3,NT,M.paving);
  // herse et vantaux
  const cl=w.open===false,h0=cl?.08:2.55,hz=o*.55;for(let k=0;k<9;k++){const x=-1.48+k*.37,t=min(archY(x)-.03,cl?9:9);if(h0<t){g.cb(s.g+x,h0,hz,.07,t-h0,.07,C.wood,M.beam);if(!cl||1)g.hex([[s.g+x-.01,h0-.12,hz-.01],[s.g+x+.01,h0-.12,hz-.01],[s.g+x+.01,h0-.12,hz+.01],[s.g+x-.01,h0-.12,hz+.01],[s.g+x-.045,h0,hz-.045],[s.g+x+.045,h0,hz-.045],[s.g+x+.045,h0,hz+.045],[s.g+x-.045,h0,hz+.045]],[90,92,98],M.metal)}}for(let v=h0+.15;v<3.7;v+=.38){let x=1.55;while(archY(x)<v+.1&&x>.1)x-=.1;if(x>.2)g.box(s.g-x,v,hz-.045,s.g+x,v+.07,hz+.045,NT,M.beamH,true)}
  for(const k of[-1,1])g.box(s.g+k*1.52-.05,.05,min(-o*.1,-o*1.55),s.g+k*1.52+.05,2.35,max(-o*.1,-o*1.55),NT,M.wood);
  // tours jumelles
  const top=max(topLine(s,s.g-GO),topLine(s,s.g+GO))+(w.lv===3?2.4:2);for(const k of[-1,1]){const p=onSeg(s,s.g+k*GO,o*1.3);g.at(0,0,0);g.ring(p[0],p[1],GR,.1,18,y-3,top,{},1,M.round);g.ring(p[0],p[1],GR,.1,18,y-3,y+1.6,{},1,M.round,122,GR+.6);g.ring(p[0],p[1],GR+.07,.1,18,top-1.5,top-1.34,{},1,M.round,142);g.disc(p[0],top,p[1],0,GR+(w.lv===3?.5:.1),18,NT,M.paving);crownRing(g,p[0],p[1],GR-.15,top,8,w.lv===3,()=>false);const oa=atan2(s.dx*o,-s.dz*o);for(const q of[-.55,.35])for(const j of[0,1])slit(g,p[0],p[1],oa+q*k,GR,y+2.2+j*3);if(w.lv===3){for(let i=0;i<6;i++){const a=i/6*TAU;g.beam([p[0]+cos(a)*1.6,top,p[1]+sin(a)*1.6],[p[0]+cos(a)*1.6,top+2.3,p[1]+sin(a)*1.6],.16)}g.cone(p[0],top+2.2,p[1],2.75,top+7.2,18,NT,M.slate);if(lamps)FLAGS.push([p[0],top+7.5,p[1],.8]);g.beam([p[0],top+7,p[1]],[p[0],top+8.8,p[1]],.08)}else if(lamps)FLAGS.push([p[0],top+2.4,p[1],.8]),g.beam([p[0],top,p[1]],[p[0],top+3.6,p[1]],.08)}
  // écu au-dessus de l'arc, torches
  g.at(s.x,y,s.z,yaw);const ey=4.35,ez=o*(W+.06);const q=[[s.g-.62*o,ey,ez],[s.g+.62*o,ey,ez],[s.g+.62*o,ey+1.5,ez],[s.g-.62*o,ey+1.5,ez]];g.box(s.g-.72,ey-.1,min(o*W,ez-o*.01),s.g+.72,ey+1.6,max(o*W,ez-o*.01),[142,138,130],m,true);g.uv(...q,M.blason);
  for(const k of[-1,1]){const p=onSeg(s,s.g+k*1.95,o*1.25);g.kit('torche',s.g+k*1.95,1.9,o*(W+.02),o>0?0:PI);if(lamps)LAMPS.push([p[0],y+2.6,p[1],9,1])}g.at(0,0,0)}
function mkCastle(){const g=new Geo(200000);
  for(const s of D.segs)drawWall(g,s);
  for(const t of S.towers){const dirs=D.segs.filter(s=>s.A===t||s.B===t).map(s=>s.A===t?atan2(s.dz,s.dx):atan2(-s.dz,-s.dx));drawTower(g,t,t.deck,dirs);const a=atan2(t.z-D.cz,t.x-D.cx);POSTS.push([t.x+cos(a)*2.35,t.deck,t.z+sin(a)*2.35,a])}
  for(const s of D.segs)if(s.l>16&&s.g==null){const p=onSeg(s,s.l/2);POSTS.push([p[0],wallTop(s,s.l/2),p[1],atan2(s.dx*s.out,-s.dz*s.out)])}else if(s.g!=null)for(const k of[-2,2]){const p=onSeg(s,s.g+k,s.out*2.9);if(deckAt(...p)==null)POSTS.push([p[0],hAt(...p),p[1],atan2(s.dx*s.out,-s.dz*s.out)])}
  for(const b of D.bridges){const yaw=atan2(-b.dz,b.dx);g.at(b.x,0,b.z,yaw);const up=b.main&&b.s.w.open===false,L=b.b-b.a;if(up){const h=min(L,5);g.box(1.2,b.y0,-1.45,1.4,b.y0+h,1.45,NT,M.wood);for(const k of[-1.2,0,1.2])g.beam([1.45,b.y0,k],[1.45,b.y0+h,k],.14)}
    else{const n=ceil(L/2.5);for(let k=0;k<n;k++){const u0=lerp(b.a,b.b,k/n),u1=lerp(b.a,b.b,(k+1)/n),h=u=>lerp(b.y0,b.y1,(u-b.a)/L);g.ramp(u0,u1,-1.5,1.5,h(u0)-.16,h(u1)-.16,h(u0),h(u1),NT,M.woodH,true);for(const q of[-1.35,1.35]){g.beam([u0,h(u0)-.28,q],[u1,h(u1)-.28,q],.24);if(k)g.beam([u0,h(u0)-4.5,q],[u0,h(u0)-.2,q],.26);if(k>1){g.beam([u0,h(u0),q*1.06],[u0,h(u0)+1,q*1.06],.12);g.beam([u0,h(u0)+.95,q*1.06],[u1,h(u1)+.95,q*1.06],.1)}}}
      if(b.main)for(const k of[-1.42,1.42])g.beam([1.3,b.y0+5,k],[min(b.b-.6,6),b.y0+.15,k],.05,C.iron,M.metal)}}
  g.at(0,0,0);for(let i=0;i<N*N;i++)if(D.br[i]&&S.cells[i]&ROAD){const X=mid(i%N),Z=mid((i/N)|0),y=D.brY[i];g.box(X-1,y-.18,Z-1,X+1,y,Z+1,NT,M.woodH,true);if(D.wat[i]){for(const q of[-.8,.8])g.beam([X+q,y-5,Z],[X+q,y-.15,Z],.28);g.beam([X-1,y-.3,Z],[X+1,y-.3,Z],.24);for(const[a,b]of[[1,0],[-1,0],[0,1],[0,-1]]){const x=i%N+a,z=((i/N)|0)+b;if(inMap(x,z)&&D.wat[idx(x,z)]&&!D.br[idx(x,z)]){const p=a?[[X+a*.95,Z-1],[X+a*.95,Z+1]]:[[X-1,Z+b*.95],[X+1,Z+b*.95]];g.beam([p[0][0],y+.95,p[0][1]],[p[1][0],y+.95,p[1][1]],.1);g.beam([p[0][0],y,p[0][1]],[p[0][0],y+1,p[0][1]],.12)}}}}
  mesh.castle.set(g)}
// Ameublement : (a,b) dans le repère de la pièce, grand axe selon a
function furnish(g,t,r,y,avoid,porte){const w=r.x1-r.x0,d=r.z1-r.z0,cx=(r.x0+r.x1)/2,cz=(r.z0+r.z1)/2,lx=porte==null?w>=d:porte%2===1,L=lx?w:d,W=lx?d:w,hl=L/2,hw=W/2,dm=porte===2||porte===3?-1:1;
  const put=(n,u,v,rot=0,sc=1)=>{u*=dm;v*=dm;if(dm<0)rot+=PI;const x=lx?cx+u:cx+v,z=lx?cz+v:cz-u;if(avoid&&hypot(x-avoid[0],z-avoid[1])<avoid[2]+.55)return false;g.kit(n,x,y,z,rot+(lx?0:PI/2),sc);return true};
  const rug=(u,v,a,b,c=[120,120,120])=>{const p=(i,j)=>{const x=lx?cx+i:cx+j,z=lx?cz+j:cz-i;return[x,y+.025,z]};g.quad(p(u-a,v+b),p(u+a,v+b),p(u+a,v-b),p(u-a,v-b),c,M.cloth)};
  if(t==='salle'){rug(.3,0,hl*.8,min(.9,hw*.4));put('trone',-hl+.6,0,PI/2);put('trone',-hl+.6,1,PI/2,.85);const n=max(1,floor((L-3)/2.6));for(let k=0;k<n;k++){const u=(k-(n-1)/2)*2.6+.6;put('table',u,-hw+1.35);if(W>5.4)put('table',u,hw-1.35)}put('cheminee',hl-.02,0,-PI/2,.95);put('coffre',-hl+.5,-hw+.6,PI/2)}
  else if(t==='chambre'){put('lit',-hl+1.25,hw>2?-.4:0,PI/2)||put('lit',hl-1.25,0,-PI/2);rug(.4,.2,1.4,.9);put('cheminee',.6,-hw,0,.85);put('coffre',hl-.7,hw-.5,PI);put('coffre',-hl+.5,hw-.6,PI/2);if(L>7){put('table',hl-1.9,-.1,0,.85)}}
  else if(t==='cuisine'){put('cheminee',-hl,0,PI/2,1.05);put('table',.3,0);for(let k=0;k<3;k++)put(k%2?'caisse':'tonneau',hl-.55,-hw+.6+k*.95,k*.6);put('tonneau',-.6,hw-.55);put('caisse',.4,hw-.6,.4)}
  else if(t==='garnison'){const n=max(1,floor((L-.6)/1.45));for(let k=0;k<n;k++){put('paillasse',-hl+.85+k*1.45,-hw+1.05,0);if(W>4.6)put('paillasse',-hl+.85+k*1.45,hw-1.05,PI)}if(W>5)put('ratelier',hl-.3,0,-PI/2)}
  else if(t==='prison'){const n=max(1,floor(L/2)),q=L/n;for(let k=0;k<n;k++){const u=-hl+(k+.5)*q;put('grille',u,-hw+2.1,0,[q/2,1.12,1]);put('paillasse',u-.35,-hw+1.05,0,.92);if(k){const x=lx?cx+u-q/2:cx-hw+1.05,z=lx?cz-hw+1.05:cz-(u-q/2);g.cb(x,y,z,lx?.22:2.1,3,lx?2.1:.22,NT,M.rubble)}}put('banc',.2,hw-.45,PI);put('tonneau',hl-.6,hw-.6)}
  else if(t==='chapelle'){for(const q of[.85,1.8,2.8])if(put('autel',-hl+q,0,PI/2))break;rug(.4,0,hl-1.9,.45);for(let u=-hl+2.9;u<hl-(porte==null?.4:1.3);u+=1.05)for(const v of[-1,1])put('banc',u,v*(hw/2+.28),-PI/2,[min(1,(hw-.7)/2),1,1])}
  else if(t==='armurerie'){for(let k=0;k<floor(L/2.4);k++)put('ratelier',-hl+1.3+k*2.4,-hw+.25);for(let k=0;k<floor(L/1.5);k++)put('armure',-hl+.7+k*1.5,hw-.45,PI);put('table',0,0,0,.8);put('coffre',hl-.4,0,-PI/2)}
  else if(t==='cellier'){for(let k=0;k<floor(L/1);k++){put('tonneau',-hl+.55+k,-hw+.55);if(k%2)put('caisse',-hl+.6+k,hw-.6,k);else put('tonneau',-hl+.6+k,hw-.6)}put('caisse',.3,0,.5)}
  else if(t==='biblio'){for(let k=0;k<floor(L/1.95);k++){put('livres',-hl+1.05+k*1.95,-hw+.25);if(W>5)put('livres',-hl+1.05+k*1.95,hw-.25,PI)}put('table',.2,.2,0,.85);put('pupitre',-hl+1,.4,PI/2)}
  else if(t==='ecurie'){const n=max(1,floor(L/2));for(let k=0;k<n;k++){const u=-hl+(k+.5)*L/n;put('cheval',u,-hw+1.5,PI,.92);if(k){const p=lx?[[cx+u-L/n/2,cz-hw],[cx+u-L/n/2,cz-hw+2.7]]:[[cx-hw,cz-u+L/n/2],[cx-hw+2.7,cz-u+L/n/2]];for(const h of[.6,1.15])g.beam([p[0][0],y+h,p[0][1]],[p[1][0],y+h,p[1][1]],.14);g.beam([p[1][0],y,p[1][1]],[p[1][0],y+1.4,p[1][1]],.18)}}put('tonneau',hl-.5,hw-.5);put('caisse',-hl+.6,hw-.6)}}
function roofOf(b){return b.rf||(b.keep||b.floors.includes('chapelle')||b.floors.includes('salle')?'ardoise':'tuile')}
// dalle percée du passage de la vis
function floorSlab(g,b,y,hole,c,m,inset){const r=b.r,h=1.24,x0=b.sx-h,x1=b.sx+h,z0=b.sz-h,z1=b.sz+h,sl=(a,e,d,f)=>{if(d-a<.02||f-e<.02)return;g.box(max(a,r.x0+.05),y-.26,max(e,r.z0+.05),min(d,r.x1-.05),y-.02,min(f,r.z1-.05),NT,M.beamH,true);g.quad([a,y,f],[d,y,f],[d,y,e],[a,y,e],c,m)};
  if(b.round){const R=b.R0+.05;if(!hole){g.disc(b.cx,y,b.cz,0,R,KN,c,m);g.disc(b.cx,y-.24,b.cz,0,R,KN,NT,M.wood,false);return}
    // couronne reliant la trémie circulaire au cercle de la salle
    const n=48,O=k=>{const a=k/n*TAU,dx=cos(a),dz=sin(a),ox=b.sx-b.cx,oz=b.sz-b.cz,q=ox*dx+oz*dz,t=-q+sqrt(max(0,q*q-(ox*ox+oz*oz-R*R)));return[b.sx+dx*t,b.sz+dz*t]},I=k=>{const a=k/n*TAU;return[b.sx+cos(a)*VR,b.sz+sin(a)*VR]};for(let k=0;k<n;k++){const a=I(k),e=I(k+1),p=O(k),q=O(k+1),Y=(v,yy)=>[v[0],yy,v[1]];g.quad(Y(e,y),Y(q,y),Y(p,y),Y(a,y),c,m);g.quad(Y(a,y-.24),Y(p,y-.24),Y(q,y-.24),Y(e,y-.24),NT,M.wood);g.quad(Y(a,y-.24),Y(e,y-.24),Y(e,y),Y(a,y),NT,M.beamH)}return}
  if(!hole){sl(r.x0,r.z0,r.x1,r.z1);return}sl(r.x0,r.z0,r.x1,z0);sl(r.x0,z1,r.x1,r.z1);sl(r.x0,z0,x0,z1);sl(x1,z0,r.x1,z1);g.disc(b.sx,y,b.sz,VR,0,24,c,m,true,h);g.disc(b.sx,y-.24,b.sz,VR,0,24,NT,M.wood,false,h);g.ring(b.sx,b.sz,VR+.2,VR,24,y-.24,y,{},2,M.round)}
let cut=9;
function drawBlock(g,b,ct,lamps=true){const r=b.r,t=thick(b),n=b.floors.length,W=r.x1-r.x0,Z=r.z1-r.z0,mt=b.keep?M.ashlar:M.rubble,n0=g.n,Y=l=>yOf(b,l);
  if(b.round){const{cx,cz,R1,R0}=b;g.at(0,0,0);g.ring(cx,cz,R1,R0,KN,b.y-3.5,b.y+BASE+.02,{},1,M.round,118,R1+1.2);g.disc(cx,Y(0),cz,0,R0+.05,KN,NT,M.paving);
    for(let l=0;l<n&&l<=ct;l++){const L=b.lv[l],top=l===ct?3:FLOOR,ho={};for(const k in L.rg)ho[k]=L.rg[k].map(q=>[Y(l)+q[0],min(Y(l)+q[1],Y(l)+top)]);if(l)floorSlab(g,b,Y(l),true,NT,M.wood);g.ring(cx,cz,R1,R0,KN,Y(l),Y(l)+top,ho,3,M.round);if(l===ct)g.disc(cx,Y(l)+top,cz,R0,R1,KN,NT,M.ashlar);else if(l<n)g.ring(cx,cz,R1+.09,R1-.1,KN,Y(l+1)-.3,Y(l+1)-.1,{},1,M.round,142);
      for(const k in L.rg){const q=L.rg[k][0];if(q[0]>0){const a=(+k+.5)/KN*TAU;const rr=R0+.9,wd=TAU*rr/KN/2;g.at(cx+cos(a)*rr,Y(l),cz+sin(a)*rr,-a);const e=min(q[1],top);g.quad([0,q[0],wd],[0,q[0],-wd],[0,e,-wd],[0,e,wd],[62,74,86],M.win)}}g.at(0,0,0);
      if(l<b.tops&&!(l===ct&&0))g.spiral(b.sx,b.sz,VR,Y(l),Y(l)+(l===ct?2.6:FLOOR),b.sth,1,FLOOR);const q=(R0-.35)*.71;furnish(g,b.floors[l],{x0:cx-q,x1:cx+q,z0:cz-q,z1:cz+q},Y(l),[b.sx,b.sz,VR+.35]);if(lamps)LAMPS.push([cx,Y(l)+2.6,cz,R0*1.5+1,0]);if(l<ct)g.kit('lustre',cx,Y(l)+2.75,cz)}
    if(ct>=n){const y=Y(n);floorSlab(g,b,y,true,NT,M.paving);g.disc(cx,y+.1,cz,R0,R1+.4,KN,NT,M.paving);crownRing(g,cx,cz,R1-.15,y+.1,20,true,()=>false);
      // toit conique en retrait et lanterne de la vis
      g.at(0,0,0);const px=cx-cos(b.sa)*2,pz=cz-sin(b.sa)*2;g.ring(b.sx,b.sz,VR+.38,VR+.02,20,y,y+2.6,(()=>{const k=round((b.sth)/TAU*20),h={};for(const j of[k-2,k-1,k,k+1])h[((j%20)+20)%20]=[[y,y+2.05]];return h})(),3,M.round);g.cone(b.sx,y+2.55,b.sz,VR+.75,y+6.6,20,NT,M.slate);g.beam([px,y,pz],[px,y+7.5,pz],.16);if(lamps){FLAGS.push([px,y+5.4,pz,1.7]);POSTS.push([cx+cos(b.da)*(R1-.9),y+.1,cz+sin(b.da)*(R1-.9),b.da]);LAMPS.push([cx,y+2.2,cz,10,1])}}
    dim(g,n0,(x,yy,z,nx,ny,nz)=>hypot(x-cx,z-cz)<R0+1.4&&yy<Y(n)-.02&&(nx*(cx-x)+nz*(cz-z)>-.2||abs(ny)>.6||hypot(x-cx,z-cz)<R0-.1));return}
  g.at(0,0,0).box(r.x0-.18,b.y-3,r.z0-.18,r.x1+.18,b.y+BASE-.02,r.z1+.18,[122,120,116],mt);g.quad([r.x0,Y(0),r.z1],[r.x1,Y(0),r.z1],[r.x1,Y(0),r.z0],[r.x0,Y(0),r.z0],NT,b.floors[0]==='ecurie'?M.thatch:M.paving);
  for(let l=0;l<n&&l<=ct;l++){const y=Y(l),L=b.lv[l],hh=l===ct?3:FLOOR;if(l)floorSlab(g,b,y,b.tops>0,NT,M.wood);const arc=b.floors[l]==='arcade';
    for(let s=0;s<4;s++){const flip=s%2,H=L.h[s].map(k=>flip?[r.z1-k[1],r.z1-k[0],k[2],k[3],k[4],k[5]]:[k[0]-r.x0,k[1]-r.x0,k[2],k[3],k[4],k[5]]).filter(k=>k[2]<hh).map(k=>[k[0],k[1],k[2],min(k[3],hh),k[4],k[5]]),len=flip?Z:W;if(s===0)g.at(r.x0,y,r.z0,0);if(s===2)g.at(r.x0,y,r.z1-t,0);if(s===3)g.at(r.x0,y,r.z1,PI/2);if(s===1)g.at(r.x1-t,y,r.z1,PI/2);if(arc){drawArcade(g,len,hh,t,H);continue}holed(g,len,hh,0,t,H,NT,mt);
      const outS=s===0||s===3?0:t,sg=s===0||s===3?-1:1;for(const k of H){const Zz=(a,e)=>[min(outS+sg*a,outS+sg*e),max(outS+sg*a,outS+sg*e)],[a0,a1]=Zz(-.12,.09),fr=(x0,y0,x1,y1,c=[142,138,128])=>g.box(x0,y0,a0,x1,y1,a1,c,M.ashlar,true),tp=k[3];if(tp<=k[2]+.1)continue;const shared=L.sh[s].some(([a,e])=>{const m=flip?r.z1-(k[0]+k[1])/2:r.x0+(k[0]+k[1])/2;return m>a&&m<e});if(!shared){fr(k[0]-.2,max(0,k[2]-.0),k[0],tp);fr(k[1],max(0,k[2]),k[1]+.2,tp);if(tp<hh-.05)fr(k[0]-.28,tp,k[1]+.28,min(hh,tp+.24));if(!k[4])fr(k[0]-.28,k[2]-.16,k[1]+.28,k[2])}
        if(!k[4]){const o=outS+sg*-.13,p=(u,v)=>[u,v,o];sg<0?g.quad(p(k[1],k[2]),p(k[0],k[2]),p(k[0],tp),p(k[1],tp),[62,74,86],M.win):g.quad(p(k[0],k[2]),p(k[1],k[2]),p(k[1],tp),p(k[0],tp),[62,74,86],M.win);if(k[1]-k[0]>.6&&!k[5]){const c=(k[0]+k[1])/2;const[e0,e1]=Zz(-.14,-.02);g.box(c-.05,k[2],e0,c+.05,tp,e1,[142,138,128],M.ashlar);g.box(k[0],k[2]+(tp-k[2])*.62,e0,k[1],k[2]+(tp-k[2])*.62+.08,e1,[142,138,128],M.ashlar,true)}}}
      if(b.keep||l===0){const cs=b.keep?[0,.5,1]:[];for(const f of cs){const u=clamp(f*len,.55,len-.55);const[a0,a1]=Zz2(outS,sg,-.05,.38);if(H.some(k=>u>k[0]-.7&&u<k[1]+.7&&k[4]))continue;if(f===.5&&H.some(k=>abs(u-(k[0]+k[1])/2)<1.1))continue;g.box(u-.55,l?0:-3,a0,u+.55,hh,a1,[136,134,128],M.ashlar)}}}
    // chaînes d'angle
    if(!b.keep){g.at(0,0,0);for(const X of[r.x0,r.x1])for(const Q2 of[r.z0,r.z1]){const nb=S.blocks.some(o=>o!==b&&X>=o.r.x0&&X<=o.r.x1&&Q2>=o.r.z0&&Q2<=o.r.z1&&o.floors.length>l);if(nb)continue;for(let v=0,k=0;v<hh-.05;v+=.4,k++){const a=k%2?.62:.36,c=k%2?.36:.62,sx=X===r.x0?1:-1,sz=Q2===r.z0?1:-1,x0=X-sx*.05,z0=Q2-sz*.05;g.box(min(x0,x0+sx*a),y+v+.01,min(z0,z0+sz*c),max(x0,x0+sx*a),y+min(v+.385,hh),max(z0,z0+sz*c),[138+6*(k%3),134+6*(k%3),124+6*(k%3)],M.ashlar)}}}
    if(!l&&b.ext){const e=b.ext,d=t+.05;g.at(0,0,0);if(!b.keep||1){const q=e.s;const a=q===0?[e.p-.72,y,r.z0+.12]:q===2?[e.p+.72,y,r.z1-.12]:q===1?[r.x1-.12,y,e.p-.72]:[r.x0+.12,y,e.p+.72],dr=[PI/2+.35,-0+.35,-PI/2+.35,PI+.35][q];g.at(a[0],a[1],a[2],dr);g.box(0,0,-.04,1.4,2.45,.04,NT,M.wood);g.at(0,0,0)}
      const pr=(o)=>e.s===0?[e.p,r.z0-o]:e.s===2?[e.p,r.z1+o]:e.s===1?[r.x1+o,e.p]:[r.x0-o,e.p],p=pr(.55);g.box(p[0]-(e.s%2?.5:1.05),b.y-1,p[1]-(e.s%2?1.05:.5),p[0]+(e.s%2?.5:1.05),b.y+.09,p[1]+(e.s%2?1.05:.5),NT,M.ashlar)}
    if(l<b.tops)g.at(0,0,0).spiral(b.sx,b.sz,VR,y,y+(l===ct?2.6:FLOOR),b.sth,1,FLOOR);
    const f={x0:r.x0+t+.1,x1:r.x1-t-.1,z0:r.z0+t+.1,z1:r.z1-t-.1};if(b.tops){const dx=f.x1-f.x0,dz=f.z1-f.z0;if(b.keep||(min(dx,dz)>4.4&&dx*dz>40)){}else if(dx>=dz)b.sx<b.cx?f.x0+=2.4:f.x1-=2.4;else b.sz<b.cz?f.z0+=2.4:f.z1-=2.4}furnish(g.at(0,0,0),b.floors[l],f,y,b.tops?[b.sx,b.sz,VR+.35]:null,!l&&nef(b)&&b.ext&&b.ext.s===nefBout(b,b.ext.s)?b.ext.s:null);
    if(lamps&&!arc)LAMPS.push([b.cx,y+2.6,b.cz,max(W,Z)*.8+1.5,0]);if(l<ct&&!b.cor&&!b.vis&&!arc&&b.floors[l]!=='ecurie'&&b.floors[l]!=='prison')g.at(0,0,0).kit('lustre',b.cx,y+2.7,b.cz);
    if(l<ct&&l===n-1&&!b.keep)for(let u=0;u<=1.001;u+=1/max(2,round(max(W,Z)/2.4))){const v=lerp(.4,1,u);W>=Z?g.beam([lerp(r.x0+.5,r.x1-.5,u),y+FLOOR-.1,r.z0+.2],[lerp(r.x0+.5,r.x1-.5,u),y+FLOOR-.1,r.z1-.2],.24):g.beam([r.x0+.2,y+FLOOR-.1,lerp(r.z0+.5,r.z1-.5,u)],[r.x1-.2,y+FLOOR-.1,lerp(r.z0+.5,r.z1-.5,u)],.24)}}
  const yt=Y(n);dim(g,n0,(x,yy,z,nx,ny,nz)=>x>r.x0+.02&&x<r.x1-.02&&z>r.z0+.02&&z<r.z1-.02&&yy<yt+.01&&yy>=b.y+BASE-.02&&(x>r.x0+t-.02&&x<r.x1-t+.02&&z>r.z0+t-.02&&z<r.z1-t+.02));if(ct<n)return;g.at(0,0,0);
  if(b.keep){floorSlab(g,b,yt+.1,true,NT,M.paving);const y=yt+.1,tk=(px,pz)=>hypot(px,pz);for(let s=0;s<4;s++){const len=s%2?Z:W;g.at(s===1?r.x1:s===3?r.x0:b.cx,0,s===0?r.z0:s===2?r.z1:b.cz,[PI/2,0,-PI/2,PI][s]);const k=round(len/1.9),st=len/k;for(let i=0;i<k*2;i++)for(let j=0;j<3;j++){const v=-len/2+(i+.5)*st/2;g.box(-.05,y-1.15+j*.3,v-.15,.16+j*.2,y-.84+j*.3,v+.15,NT,M.ashlar,true)}g.box(-.1,y-.25,-len/2-.6,.62,y,len/2+.6,NT,M.ashlar,true);for(let i=0;i<k;i++){const v=-len/2+(i+.5)*st;g.box(.2,y,v-st/2,.6,y+.85,v+st/2,NT,M.ashlar);g.box(.2,y+.8,v-st*.3,.6,y+1.85,v+st*.3,NT,M.ashlar)}}
    g.at(0,0,0);for(const X of[r.x0,r.x1])for(const q of[r.z0,r.z1]){const sx=X===r.x0?-1:1,sz=q===r.z0?-1:1,x=X+sx*.35,z=q+sz*.35;for(let j=0;j<4;j++)g.drum(x,y-2.6+j*.5,z,.5+j*.28,.78+j*.28,y-2.1+j*.5,14,136);g.ring(x,z,1.35,1.0,14,y-.6,y+2.6,{},1,M.round);g.cone(x,y+2.55,z,1.8,y+6.6,14,NT,M.slate);slit(g,x,z,atan2(sz,sx),1.35,y+.7);g.at(0,0,0)}
    g.ring(b.sx,b.sz,VR+.38,VR+.02,20,y-.1,y+2.6,(()=>{const k=round(b.sth/TAU*20),h={};for(const j of[k-2,k-1,k,k+1])h[((j%20)+20)%20]=[[y-.1,y+2.05]];return h})(),3,M.round);g.cone(b.sx,y+2.55,b.sz,VR+.75,y+6.4,20,NT,M.slate);g.beam([b.cx,yt,b.cz],[b.cx,yt+7,b.cz],.16);if(lamps){FLAGS.push([b.cx,yt+5,b.cz,1.7]);POSTS.push([r.x0+2.6,yt+.1,r.z1-1.4,PI/2]);LAMPS.push([b.cx,yt+2,b.cz,10,1])}
  }else{const mm=min(W,Z),sl=roofOf(b)==='ardoise',h=mm*(sl?.72:.58),lx=W>=Z;g.at(0,0,0);for(const q of[[r.x0-.14,r.z0-.14,r.x1+.14,r.z0+.1],[r.x0-.14,r.z1-.1,r.x1+.14,r.z1+.14],[r.x0-.14,r.z0,r.x0+.1,r.z1],[r.x1-.1,r.z0,r.x1+.14,r.z1]])g.box(q[0],yt-.2,q[1],q[2],yt+.03,q[3],[140,136,126],M.ashlar,true);
    if(b.vis){visRoof(g,b,yt);return}g.gable(r.x0,r.z0,r.x1,r.z1,yt,h,.42,NT,sl?M.slate:M.tile,NT,mt);
    if(b.floors.some(f=>f==='cuisine'||f==='salle'||f==='chambre')){const x=lx?r.x0+1:b.cx+mm*.24,z=lx?b.cz-mm*.24:r.z0+1;g.box(x-.45,yt-.3,z-.45,x+.45,yt+h+1.3,z+.45,NT,M.rubble);g.box(x-.55,yt+h+1.3,z-.55,x+.55,yt+h+1.48,z+.55,[138,134,126],M.ashlar,true);g.box(x-.38,yt+h+1.48,z-.38,x+.38,yt+h+1.9,z+.38,[118,114,106],M.ashlar);if(lamps)SMOKE.push([x,yt+h+2,z])}
    if(b.floors.includes('chapelle')){const av=nef(b)&&b.ext&&(b.ext.s===0||b.ext.s===3),X=lx?(av?r.x0+1.4:r.x1-1.4):b.cx,q=lx?b.cz:av?r.z0+1.4:r.z1-1.4;g.box(X-.7,yt+h-1.2,q-.7,X+.7,yt+h+1.7,q+.7,NT,M.wood);g.cone(X,yt+h+1.65,q,1.15,yt+h+5.6,8,NT,M.slate);g.box(X-.03,yt+h+5.4,q-.03,X+.03,yt+h+6.5,q+.03,C.iron,M.metal);g.box(X-.25,yt+h+6,q-.03,X+.25,yt+h+6.07,q+.03,C.iron,M.metal)}
    // lucarnes sur les grands toits
    const L=max(W,Z);if(sl&&L>7){const k=floor(L/4.5);for(let i=0;i<k;i++)for(const sd of[-1,1]){const u=lerp(-L/2,L/2,(i+.5)/k);const f=.36,yy=yt+h*f,off=(mm/2)*(1-f);if(lx)g.at(b.cx+u,yy,b.cz+sd*off,sd>0?0:PI);else g.at(b.cx+sd*off,yy,b.cz+u,sd>0?PI/2:-PI/2);const dz=mm*.2;g.box(-.55,-.5,-dz,.55,1.1,.12,[140,136,126],M.ashlar);g.quad([-.36,.1,.13],[.36,.1,.13],[.36,.95,.13],[-.36,.95,.13],[62,74,86],M.win);const A=[-.75,1.0,.35],B2=[.75,1.0,.35],T0=[0,2.0,.35],A1=[-.75,1.0,-dz-.9],B1=[.75,1.0,-dz-.9],T1=[0,2.0,-dz-.9];g.quad(A,T0,T1,A1,NT,M.slate);g.quad(B2,B1,T1,T0,NT,M.slate);g.tri(A,B2,T0,NT,M.ashlar)}g.at(0,0,0)}}}
const Zz2=(o,s,a,e)=>[min(o+s*a,o+s*e),max(o+s*a,o+s*e)];
// pénombre intérieure : l'occlusion par sommet baisse la lumière du ciel
function dim(g,n0,test,k=.34){for(let n=n0;n<g.n;n++){const f=n*5,b=n*20;if(test(g.f[f],g.f[f+1],g.f[f+2],g.i8[b+12]/127,g.i8[b+13]/127,g.i8[b+14]/127))g.u8[b+15]*=k}}
function mkBlocks(all){const g=new Geo(120000),c=all||cut>3?9:cut;for(const b of S.blocks)drawBlock(g,b,c);for(const k of D.links)if(k.L<=c)drawLink(g,k);mesh.blocks.set(g)}
function fence(g,r){const pts=[[r.x0,r.z0],[r.x1,r.z0],[r.x1,r.z1],[r.x0,r.z1]];for(let e=0;e<4;e++){const[a,b]=pts[e],[c,d]=pts[(e+1)%4],l=hypot(c-a,d-b),n=round(l/2.2);for(let i=0;i<n;i++){const x=lerp(a,c,i/n),z=lerp(b,d,i/n),X=lerp(a,c,(i+1)/n),Z=lerp(b,d,(i+1)/n),y=hAt(x,z),Y=hAt(X,Z);g.beam([x,y-.4,z],[x,y+1.15,z],.13);if(e===2&&i===floor(n/2))continue;for(const h of[.4,.85])g.beam([x,y+h+hash(i,h)*.05,z],[X,Y+h,Z],.08)}}}
function drawDom(g,o,lamps=true){const d=DOM[o.k],r=rectOf(o),cx=(r.x0+r.x1)/2,cz=(r.z0+r.z1)/2;g.at(0,0,0);if(d.zone){if(o.k!=='champ')fence(g,r);if(o.k==='pature'){const y=hAt(r.x0+1.6,r.z0+1.2);g.box(r.x0+.8,y,r.z0+.9,r.x0+2.6,y+.5,r.z0+1.5,NT,M.woodH);g.box(r.x0+.9,y+.4,r.z0+1,r.x0+2.5,y+.52,r.z0+1.4,NT,M.thatch)}return}
  const a=(o.r||0)*PI/2,L=(x,y,z)=>[cx+x*cos(a)+z*sin(a),o.y+y,cz-x*sin(a)+z*cos(a)];g.kit(o.k,cx,o.y,cz,a);if(o.k==='marche'){const p=L(-4.3,0,3.1);g.kit('charrette',p[0],p[1],p[2],a+.6)}
  if(o.k==='moulin'){const p=L(0,6.9,2.95);if(lamps)SAILS.push([p[0],p[1],p[2],a]);else g.kit('ailes',p[0],p[1],p[2],a)}
  if(lamps){const w=(o.r%2?r.z1-r.z0:r.x1-r.x0)/2,q=(o.r%2?r.x1-r.x0:r.z1-r.z0)/2;if(o.k!=='puits'&&o.k!=='carriere')LAMPS.push([...L(0,2.3,q+.2),7,1]);const sm={chaumiere:[-1.45,5.6,-.95],ferme:[3.9,5.5,-1.8],forge:[1.3,5.9,.2],taverne:[2.7,9.2,-1.7]}[o.k];if(sm)SMOKE.push(L(...sm))}}
function mkDom(){const g=new Geo(200000);S.dom.forEach(o=>drawDom(g,o));mesh.dom.set(g)}
function rebuildCastle(all){resetFx();mkCastle();mkBlocks(all);mkDom()}
function initInst(){for(const n of['chene1','chene2','chene3','sapin1','sapin2','buisson','rocher1','rocher2','falaise1','falaise2','herbe','ble','serf','garde','mouton','ailes'])inst[n]=kitMesh(n);inst.herbe.noShadow=true;let g=new Geo;
  for(let k=0;k<8;k++){const a=k*.24,b=a+.24,u=k/8*255,v=(k+1)/8*255,p=[[a,0,0],[b,0,0],[b,1.25,0],[a,1.25,0]],c=[[u,255,0],[v,255,0],[v,0,0],[u,0,0]];for(const i of[0,1,2,0,2,3])g.lv(p[i],[0,0,1],c[i],M.flag,1);for(const i of[0,2,1,0,3,2])g.lv(p[i],[0,0,-1],c[i],M.flag,1)}inst.flag=new Mesh().set(g).inst();
  g=new Geo;const n=9;for(let j=0;j<6;j++)for(let i=0;i<n;i++){const P=(a,b)=>{const t=b/6*PI,p=a/n*TAU;return[sin(t)*cos(p)*.45,-cos(t)*.45,sin(t)*sin(p)*.45]},q=[P(i,j),P(i,j+1),P(i+1,j+1),P(i+1,j)];for(const k of[0,1,2,0,2,3]){const v=q[k];g.lv(v,v.map(x=>x/.45),[205,205,205],M.smoke,1)}}inst.puff=new Mesh().set(g).inst();inst.puff.noShadow=true}
