"use strict";
/* Passages : cages d'escalier, couloirs, galeries sur arcades et accès au chemin de ronde. */
const PASS={couloir:["Couloir","Relie les pièces entre elles, à tous les niveaux communs"],arcade:["Passage sous arcades","Ouvert : on circule dessous"],vis:["Cage d'escalier","Dessert les pièces et couloirs accolés"]},RM={...ROOMS,...PASS};
const LMAX=b=>b.keep||b.cor||b.vis?5:4,mainF=b=>b.floors.find(f=>f!=='arcade')||b.floors[0];
const SDIR=[[0,-1],[1,0],[0,1],[-1,0]],CSIDE=[[0,3],[0,1],[2,1],[2,3]],lowEnd=(c,s)=>s%2?c<2:c===0||c===3; // côtés touchés par la vis d'un angle ; vis au début du côté ?
const isVis=b=>!!b.vis,shut=(b,l)=>l<b.floors.length&&b.floors[l]!=='arcade';
// côté mitoyen : [côté de b, début, fin], ou null
function contact(b,o){const r=b.r,q=o.r,s=r.z0===q.z1?0:r.x1===q.x0?1:r.z1===q.z0?2:r.x0===q.x1?3:-1;if(s<0)return null;const a=s%2?max(r.z0,q.z0):max(r.x0,q.x0),e=s%2?min(r.z1,q.z1):min(r.x1,q.x1);return e-a<1.9?null:[s,a,e]}
// angle de la vis d'une cage : celui qui laisse libres les portes mitoyennes
function visCorner(b){let bc=0,bv=1e9;for(let c=0;c<4;c++){let v=0;for(const[,s,a,e]of b.ct)if(CSIDE[c].includes(s)){const A=s%2?b.r.z0:b.r.x0,B=s%2?b.r.z1:b.r.x1;v+=.2+(lowEnd(c,s)?(e<B-.5?5:0):(a>A+.5?5:0))}if(v<bv-.01){bv=v;bc=c}}return bc}
// position de la porte entre deux pièces, à l'écart des vis
function doorAt(b,o,s,a,e){let lo=a+.65,hi=e-.65,p=(a+e)/2;for(const[v,k]of[[b,s],[o,(s+2)%4]])if(v.vis){const A=k%2?v.r.z0:v.r.x0,B=k%2?v.r.z1:v.r.x1;lo=max(lo,A+.95);hi=min(hi,B-.95);if(lo<=hi)p=CSIDE[v.sc].includes(k)?(lowEnd(v.sc,k)?hi:lo):clamp(p,lo,hi)}return p}
// chemin de ronde sans les paliers d'accès
const wallTop0=(s,a)=>{const R=TR-.3,b=topLine(s,a),ra=s.A.deck-topLine(s,0),rb=s.B.deck-topLine(s,s.l),la=min(ra*1.3,s.l/2-R),lb=min(rb*1.3,s.l/2-R);return b+max(0,min(ra,ra*(1-(a-R)/la)),min(rb,rb*(1-(s.l-R-a)/lb)))};
// raccords possibles d'un corps de bâtiment avec les murailles proches (un par muraille, le plus court d'abord)
function reach(b){if(b.keep||b.round)return[];const r=b.r,mx=b.cor?7:b.vis?5:3.5,lx=b.w>=b.d,out=[];
  for(const s of D.segs){let best=null;for(let k=0;k<4;k++){const[dx,dz]=SDIR[k],A=k%2?r.z0:r.x0,B=k%2?r.z1:r.x1,dn=-dx*s.dz+dz*s.dx;if(abs(dn)<.5)continue;
      for(let p=B-A<2.5?(A+B)/2:A+1;p<=B-.95;p+=.5){if(b.ct.some(c=>c[1]===k&&p>c[2]-.9&&p<c[3]+.9))continue;if(b.vis&&b.sc!=null&&CSIDE[b.sc].includes(k)&&(lowEnd(b.sc,k)?p-A<2.9:B-p<2.9))continue;
        const x=k===1?r.x1:k===3?r.x0:p,z=k===0?r.z0:k===2?r.z1:p,[a0,o0]=along(s,x,z);if(o0*s.out>=0)continue;const t=-o0/dn,a=a0+t*(dx*s.dx+dz*s.dz);if(t<.35||t>mx||a<4.6||a>s.l-4.6||s.g!=null&&abs(a-s.g)<GO+GR+1.2)continue;
        let ok=true;for(let u=.4;u<t&&ok;u+=.4){const X=cellOf(x+dx*u),Z=cellOf(z+dz*u),i=inMap(X,Z)?idx(X,Z):0,o=D.occ[i];if((o===1||o===3||o===4||o===10)&&D.own[i]!==b)ok=false}if(!ok)continue;
        const c=t+abs(p-(A+B)/2)*.08+(b.cor&&(k%2===1)!==lx?3:0);if(best&&c>=best.c)continue;const yw=wallTop0(s,a);let L=1;while(L<9&&yOf(b,L)<yw-.9)L++;best={b,s,a,k,p,t,L,x,z,dx,dz,dn,o0,c}}}
    if(best)out.push(best)}
  out.sort((a,b)=>a.c-b.c);const ends=out.filter(q=>(q.k%2===1)===lx);return(b.cor&&ends.length?ends:out).slice(0,b.cor?2:1)}
// mitoyennetés, portes, accès aux murailles et niveaux desservis
function derivePassages(){D.links=[];for(const s of D.segs)s.lk=[];const B=S.blocks.filter(b=>!b.round);for(const b of S.blocks)b.ct=[];for(const b of B){for(const o of B)if(o!==b){const c=contact(b,o);if(c)b.ct.push([o,...c])}if(b.vis)b.sc=visCorner(b)}
  for(const b of B)for(const[o,s,a,e]of b.ct){const p=doorAt(b,o,s,a,e);for(let l=0;l<min(b.floors.length,o.floors.length);l++)if(shut(b,l)&&shut(o,l)){b.lv[l].sh[s].push([a,e]);b.lv[l].h[s].push([p-.65,p+.65,0,2.35,1])}}
  for(const b of B){b.need=0;for(const k of reach(b)){if(!shut(b,k.L)){b.need=k.L+1;continue}k.y0=yOf(b,k.L);if(k.s.lk.some(q=>abs(q.a-k.a)<6&&abs(q.y-k.y0)>.5))continue;k.s.lk.push({a:k.a,y:k.y0});b.lv[k.L].h[k.k].push([k.p-.65,k.p+.65,0,2.35,1]);D.links.push(k)}}
  for(const k of D.links){k.y1=max(k.y0,wallTop(k.s,k.a));k.m=max(.5,k.t-1.15/abs(k.dn))}
  const flood=(seed,l)=>{const v=new Set(B.filter(b=>seed(b)&&shut(b,l)));for(const b of v)for(const[o]of b.ct)if(shut(o,l))v.add(o);return v};
  const sv=[0,1,2,3,4].map(l=>flood(isVis,l));for(const b of S.blocks){const n=b.floors.length;b.tops=b.keep?n:b.cor?0:n-1;if(!b.keep&&!b.cor&&!b.vis&&n>1&&b.floors.every((f,l)=>!l||sv[l].has(b)))b.tops=0}
  const ac=[0,1,2,3,4].map(l=>flood(b=>l?b.tops>=l:true,l));for(const b of S.blocks)b.iso=b.cor?b.floors.findIndex((f,l)=>l&&!ac[l].has(b)):-1}
// porte vers la cour d'un couloir ou d'une cage
function extOf(b){if(!shut(b,0))return null;const r=b.r,out=(s,p)=>{if(b.ct.some(c=>c[1]===s&&shut(c[0],0)&&p>c[2]-.9&&p<c[3]+.9))return null;const x=s===1?r.x1+1:s===3?r.x0-1:p,z=s===0?r.z0-1:s===2?r.z1+1:p,i=inMap(cellOf(x),cellOf(z))?D.occ[idx(cellOf(x),cellOf(z))]:2;return i&&i!==10&&i!==6&&i!==9?null:{s,p,x,z}};
  for(let j=0;j<4;j++){const s=((b.door??2)+j)%4,A=s%2?r.z0:r.x0,B=s%2?r.z1:r.x1;if(b.cor&&b.w!==b.d&&(s%2===1)!==(b.w>b.d))continue;const p=b.vis&&CSIDE[b.sc].includes(s)?(lowEnd(b.sc,s)?B-.95:A+.95):(A+B)/2,e=out(s,p);if(e)return e}return null}
// arcades du rez : une ouverture par travée
function arcBays(b){const r=b.r;for(let s=0;s<4;s++){const A=s%2?r.z0:r.x0,L=s%2?r.z1-r.z0:r.x1-r.x0,k=max(1,round(L/3.4));for(let i=0;i<k;i++)b.lv[0].h[s].push([A+i*L/k+(i?.25:.42),A+(i+1)*L/k-(i<k-1?.25:.42),0,2.85,1])}}
function drawArcade(g,len,hh,t,H){const m=M.ashlar;let p=0;const pil=(a,b)=>{g.box(a,0,0,b,hh,t,NT,m);g.box(a-.05,1.62,-.05,b+.05,1.76,t+.05,[142,138,130],m,true)};for(const q of[...H].sort((a,b)=>a[0]-b[0])){pil(p,q[0]);const w=(q[1]-q[0])/2,c=(q[0]+q[1])/2,n=10,Y=u=>1.76+min(1.09,w*1.05)*sqrt(max(0,1-(u/w)**2));for(let k=0;k<n;k++){const u=-w+2*w*k/n,v=u+2*w/n;g.hex([[c+u,Y(u),0],[c+v,Y(v),0],[c+v,Y(v),t],[c+u,Y(u),t],[c+u,hh,0],[c+v,hh,0],[c+v,hh,t],[c+u,hh,t]],NT,m,true)}p=q[1]}pil(p,len)}
// hauteur de la passerelle entre la porte et le chemin de ronde
function linkAt(k,x,z){const px=x-k.x,pz=z-k.z,u=px*k.dx+pz*k.dz,v=-px*k.dz+pz*k.dx;return u<-.05||u>k.t||abs(v)>.68?null:lerp(k.y0,k.y1,clamp(u/k.m,0,1))}
function drawLink(g,k){const pn=(k.dz*k.s.dz+k.dx*k.s.dx),F=v=>-(k.o0+v*pn)/k.dn-1.08/abs(k.dn),w=.82,a=F(-w),b=F(w);if(max(a,b)<.08)return;const A=max(a,.02),B=max(b,.02),dy=k.y1-k.y0,n=max(1,ceil(dy/.2)),m=M.ashlar;g.at(k.x,0,k.z,atan2(-k.dz,k.dx));
  for(let i=0;i<n;i++){const p=i/n,q=(i+1)/n,y=dy>.02?k.y0+dy*q:k.y0,yb=k.y0+dy*p-.38;g.hex([[A*p,yb,-w],[A*q,yb,-w],[B*q,yb,w],[B*p,yb,w],[A*p,y,-w],[A*q,y,-w],[B*q,y,w],[B*p,y,w]],NT,M.paving,true)}
  for(const[v,L]of[[-w,A],[w,B]])if(L>.15){const z0=v<0?v-.2:v,z1=v<0?v:v+.2;g.ramp(0,L,z0,z1,k.y0-.42,k.y1-.42,k.y0+.92,k.y1+.92,NT,m,true);g.ramp(0,L,z0-.05,z1+.05,k.y0+.92,k.y1+.92,k.y0+1.02,k.y1+1.02,[136,134,128],m,true)}
  const L=min(A,B);if(L>1.4)for(const v of[-.6,.6]){g.beam([.05,k.y0-1.7,v],[min(1.5,L*.6),k.y0-.4,v],.2);g.beam([.05,k.y0-1.8,v],[.05,k.y0-.4,v],.2)}if(L>3.4){const x=k.x+k.dx*L*.62,z=k.z+k.dz*L*.62,y=lerp(k.y0,k.y1,.62)-.38;g.box(L*.62-.42,hAt(x,z)-1.5,-.7,L*.62+.42,y,.7,NT,m)}g.at(0,0,0)}
// palier et marches sur le chemin de ronde (repère local de la muraille)
function drawLandings(g,s){const o=s.out,z0=o>0?-1.12:-.8,z1=o>0?.8:1.12,lo=u=>topLine(s,u)-.4;for(const k of s.lk||[]){if(k.y<wallTop0(s,k.a)+.04)continue;g.box(k.a-.9,min(lo(k.a-.9),lo(k.a+.9)),z0,k.a+.9,k.y,z1,NT,M.paving);for(const d of[-1,1])for(let j=0;j<24;j++){const u0=k.a+d*(.9+j*.26),u1=u0+d*.27,y=k.y-.2*(j+1);if(y<wallTop0(s,u1)+.02||u1<3||u1>s.l-3)break;g.box(min(u0,u1),lo(u1),z0,max(u0,u1),y,z1,NT,M.paving)}}}

/* Construction */
// une cage suit la hauteur des pièces et couloirs accolés
function syncVis(){for(const b of S.blocks)b.r=rectOf(b);for(const v of S.blocks)if(v.vis){const m=min(5,max(0,...S.blocks.filter(o=>o!==v&&!o.round&&contact(v,o)).map(o=>o.floors.length)));while(v.floors.length<m)v.floors.push('vis')}}
// point visé sur un bâtiment (ou une muraille), et non le terrain caché derrière
function hitB(px,py,walls){for(let h=70;h>-4;h-=.3){const[x,z]=pick(px,py,h),cx=cellOf(x),cz=cellOf(z);if(!inMap(cx,cz))continue;const o=D.own[idx(cx,cz)];if(o&&o.floors&&h<yOf(o,o.floors.length)+.8&&h>o.y-.5){const p=[x,z];p.on=o;return p}if(walls&&D.segs.some(s=>segDist(s,x,z)<1.3&&h<topLine(s,along(s,x,z)[0])+.8))return[x,z];if(hAt(x,z)>=h)return null}return null}
// tracé d'un couloir : droit, d'un bâtiment (ou d'une muraille) au suivant
function corLine(a,b){const x0=cellOf(a[0]),z0=cellOf(a[1]),dx=cellOf(b[0])-x0,dz=cellOf(b[1])-z0,h=abs(dx)>=abs(dz),st=h?sign0(dx):sign0(dz),n=max(abs(dx),abs(dz)),busy=i=>[2,3,4,7,8,10].includes(D.occ[i]),c=[];
  for(let k=0;k<=n&&c.length<14;k++){const x=x0+(h?k*st:0),z=z0+(h?0:k*st);if(!inMap(x,z))break;if(busy(idx(x,z))){if(c.length)break;continue}c.push([x,z])}
  if(!c.length)return null;const X=c.map(q=>q[0]),Z=c.map(q=>q[1]),x=min(...X),z=min(...Z);return{x,z,w:max(...X)-x+1,d:max(...Z)-z+1}}
const sign0=v=>v<0?-1:1;
function planPass(t,a,b){const vis=t.k==='vis',o=vis?{x:cellOf(b[0]-1),z:cellOf(b[1]-1),w:2,d:2}:corLine(a,b);if(!o)return{ok:false,why:t.h,cost:{}};
  const nb={...o,keep:0,round:0,door:r2d(rotN),[t.k]:1,r:rectOf(o)},T=S.blocks.filter(q=>!q.round&&contact(nb,q));nb.ct=T.map(q=>[q,...contact(nb,q)]);nb.y=T.length?T[0].y:avgH(o);
  const R=reach(nb),nd=R.length?min(...R.map(q=>q.L))+1:0,h=T.map(q=>q.floors.length).sort((p,q)=>q-p),up=nd&&nd<=5&&(vis||T.some(isVis)||h[0]>=nd)?nd:0;
  const n=min(5,max(vis||t.arc?2:1,vis?h[0]||0:h[1]||h[0]||0,up)),fl=Array(n).fill(vis?'vis':'couloir');if(t.arc)fl[0]='arcade';nb.floors=fl;
  const e=freeRect(o),to=[...T.map(q=>q.keep?'Donjon':RM[mainF(q)][0]),...(up?['chemin de ronde']:[])],cost=roomCost(nb,n);
  return{ok:!e,why:e,msg:(vis?'4 x 4 m':max(o.w,o.d)*2+' m')+`, ${n} niveau${n>1?'x':''}, `+(to.length?'relié à : '+[...new Set(to)].join(', '):'à accoler à une pièce')+(nd&&!up&&nd<=5?`. Il faut ${nd} niveaux pour atteindre le chemin de ronde`:'')+(t.arc&&T.length&&!T.some(q=>q.floors.length>1)?". Accolez aussi une cage d'escalier pour monter":''),cost,
    draw:g=>{const r=nb.r,y=nb.y,H=y+n*FLOOR;g.at(0,0,0);g.box(r.x0,t.arc?y+FLOOR:y-2,r.z0,r.x1,H,r.z1,NT,M.rubble);if(t.arc)for(const X of[r.x0,r.x1-.4])for(const Z of[r.z0,r.z1-.4])g.box(X,y-2,Z,X+.4,y+FLOOR,Z+.4,NT,M.ashlar);if(vis)visRoof(g,nb,H);else g.gable(r.x0,r.z0,r.x1,r.z1,H,1.4,.3,NT,M.tile,NT,M.rubble)},
    apply:()=>{clearRoad(o);const{r,ct,y,...k}=nb;S.blocks.push({id:S.nid++,...k});syncVis()}}}
function visRoof(g,b,y){const r=b.r;g.at((r.x0+r.x1)/2,0,(r.z0+r.z1)/2,PI/4).cone(0,y,0,3.02,y+5,4,NT,M.slate);g.at(0,0,0)}
// nouvelle pièce posée sur une autre
function planStack(t,k){const n=k.floors.length,e=k.keep?'Ajoutez les étages du donjon depuis sa fiche':k.vis?"La cage d'escalier suit la hauteur des pièces voisines":!!k.cor!==(t.k==='cor')?(k.cor?"Au-dessus d'un couloir, posez un autre couloir":'Faites glisser de cette pièce vers la suivante'):n>=LMAX(k)?LMAX(k)+' niveaux au plus':'';
  return{ok:!e,why:e,msg:`${RM[t.k==='cor'?'couloir':t.id][0]} à l'étage ${n}, sur : ${RM[k.floors[n-1]][0]}`,cost:e?{}:roomCost(k,1),draw:g=>{const r=k.r,y=yOf(k,n);g.at(0,0,0);g.box(r.x0-.1,y,r.z0-.1,r.x1+.1,y+FLOOR,r.z1+.1,NT,M.rubble);g.gable(r.x0-.1,r.z0-.1,r.x1+.1,r.z1+.1,y+FLOOR,min(k.w,k.d)*1.45,.45,NT,M.tile,NT,M.rubble)},apply:()=>{k.floors.push(t.k==='cor'?'couloir':t.id);syncVis()}}}
