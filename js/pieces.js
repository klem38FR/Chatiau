"use strict";
/* Pièces libres : un ou plusieurs rectangles fusionnés (même groupe g), des portes choisies, puis un usage par niveau. */
const estPiece=b=>!!b&&!b.keep&&!b.cor&&!b.vis,grp=b=>b.g?S.blocks.filter(o=>o.g===b.g):[b],chef=b=>grp(b).reduce((a,c)=>c.w*c.d>a.w*a.d?c:a),surface=b=>grp(b).reduce((a,c)=>a+c.w*c.d,0),meme=(a,b)=>a===b||!!a.g&&a.g===b.g;
// une grande pièce vaut plusieurs pièces ordinaires (une par tranche de 64 m²)
const unites=c=>max(1,floor(c/16));
function lierPieces(){for(const b of S.blocks){b.chef=chef(b);b.floors=b.chef.floors}}

/* ---------- Forme ---------- */
const cellules=l=>{const s=new Set;for(const b of l)for(let z=b.z;z<b.z+b.d;z++)for(let x=b.x;x<b.x+b.w;x++)s.add(idx(x,z));return s};
// découpe un ensemble de cases en rectangles, le plus grand d'abord
function decoupe(cs){const s=new Set(cs),out=[];while(s.size){let b=null;for(const i of s){const x=i%N,z=(i/N)|0;let mw=99;for(let d=1;s.has(idx(x,z+d-1));d++){let w=0;while(w<mw&&s.has(idx(x+w,z+d-1)))w++;mw=w;const v=mw*d+max(mw,d)*.01;if(!b||v>b.v)b={v,x,z,w:mw,d}}}const{v,...r}=b;out.push(r);for(const i of cellules([r]))s.delete(i)}return out}
const mince=R=>R.some(r=>r.w<2||r.d<2);
// rectangles d'une forme ; si la découpe donne une aile trop mince, on garde les rectangles tracés
function ailes(old,plus){const R=decoupe(cellules([...old,...plus]));if(!mince(R))return R;const Q=[...old.map(({x,z,w,d})=>({x,z,w,d})),...plus];return mince(Q)?null:Q}
function formePiece(old,R,o){const g=R.length>1?S.nid++:0;S.blocks=S.blocks.filter(b=>!old.includes(b));for(const r of R)S.blocks.push({id:S.nid++,x:r.x,z:r.z,w:r.w,d:r.d,floors:o.floors,keep:0,round:0,door:o.door??2,...(o.rf?{rf:o.rf}:{}),...(g?{g}:{})});const n=chef(S.blocks[S.blocks.length-1]);n.floors=o.floors;return n}
const pente=cs=>{const h=cs.map(i=>HB[(((i/N)|0)*2+1)*V+(i%N)*2+1]);return max(...h)-min(...h)};
function libreCases(cs){for(const i of cs){const x=i%N,z=(i/N)|0,c=D.occ[i];if(x<2||z<2||x>N-3||z>N-3)return'Hors du domaine';if(D.wat[i])return"Il y a de l'eau ou un fossé ici";if(c===9)return'Terrain trop escarpé';if(c)return c===2||c===3||c===7||c===8?'Trop près des murailles':"L'emplacement est déjà bâti";}return''}
function fantome(g,R,y,n){g.at(0,0,0);for(const o of R){const r=rectOf(o);g.box(r.x0,y-2,r.z0,r.x1,y+n*FLOOR,r.z1,NT,M.rubble);g.gable(r.x0,r.z0,r.x1,r.z1,y+n*FLOOR,min(o.w,o.d)*1.2,.4,NT,M.tile,NT,M.rubble)}}
// fusion de deux pièces en contact
function peutFondre(k,o){if(!estPiece(k)||!estPiece(o))return'Seules des pièces peuvent fusionner';if(meme(k,o))return'Ces rectangles forment déjà une seule pièce';if(!grp(k).some(a=>grp(o).some(b=>contact(a,b))))return"Ces pièces ne se touchent pas : agrandissez l'une vers l'autre";if(k.floors.length!==o.floors.length)return'Il faut le même nombre de niveaux pour fusionner';return''}
function fondre(k,o){const a=chef(k),b=chef(o),old=[...grp(a),...grp(b)],R=ailes(old,[]);return formePiece(old,R,{floors:a.floors.map((f,l)=>f==='vide'?b.floors[l]:f),door:a.door,rf:a.rf||b.rf})}
function planFusion(k,o){const e=peutFondre(k,o);return{ok:!e,why:e,msg:`Fusionner ${RM[mainF(chef(k))][0]} et ${RM[mainF(chef(o))][0]}`,cost:{},draw:g=>fantome(g,[...grp(k),...grp(o)],k.y,k.floors.length),apply:()=>{fondre(k,o)}}}
// pièces accolées de même usage et de même hauteur, de proche en proche
function jumelles(b){const out=[],q=[...grp(b)],f=b.floors.join();for(const c of q)for(const o of S.blocks)if(estPiece(o)&&!q.includes(o)&&o.floors.join()===f&&contact(c,o)){for(const p of grp(o))q.push(p);out.push(chef(o))}return out}
function planPiece(t,a,b){const k=a.on;
  if(k&&a===b)return planStack(t,k);
  if(k&&!estPiece(k))return{ok:false,why:"Partez d'une pièce pour l'agrandir, ou d'un terrain libre",cost:{}};
  if(k&&b.on&&!meme(k,b.on))return planFusion(k,b.on);
  if(k){const old=grp(k),c=chef(k),n=k.floors.length,has=cellules(old),nw=[...cellules([rect(a,b.sol||b,2,14)])].filter(i=>!has.has(i));if(!nw.length)return{ok:false,why:"Faites glisser hors de la pièce pour l'agrandir",cost:{}};
    let e=libreCases(nw)||(pente([...has,...nw])>3.4?'Terrain trop pentu':'');const R=e?null:ailes(old,decoupe(nw)),all=has.size+nw.length;if(!e&&!R)e='Chaque aile doit faire 4 m de large au moins';if(!e&&all>200)e='800 m² au plus par pièce';
    return{ok:!e,why:e,msg:`Agrandir à ${all*4} m²`+(R&&R.length>1?`, en ${R.length} ailes`:''),cost:scale({p:4,b:3},nw.length*n),draw:g=>fantome(g,R||decoupe(nw),k.y,n),apply:()=>{for(const i of nw)S.cells[i]&=~ROAD;formePiece(old,R,{floors:c.floors,door:c.door,rf:c.rf});syncVis()}}}
  const o=rect(a,b.sol||b,3,10),dr=r2d(rotN),nb={...o,floors:['vide'],keep:0,round:0,door:dr},e=freeRect(o);
  return{ok:!e,why:e,msg:o.w*2+' x '+o.d*2+' m, porte '+DIRN[r2d(dr)],cost:roomCost(nb,1),draw:g=>{const r=rectOf(o),y=avgH(o),cx=(r.x0+r.x1)/2,cz=(r.z0+r.z1)/2,q=[[cx,r.z0],[r.x1,cz],[cx,r.z1],[r.x0,cz]][dr];fantome(g,[o],y,1);g.box(q[0]-(dr%2?.25:.8),y,q[1]-(dr%2?.8:.25),q[0]+(dr%2?.25:.8),y+2.5,q[1]+(dr%2?.8:.25),NT,M.wood)},apply:()=>{clearRoad(o);S.blocks.push({id:S.nid++,...nb});syncVis()}}}

/* ---------- Usage ---------- */
// niveau visé : celui de la coupe, sinon l'étage touché
const niveau=(b,h)=>clamp(cut<4?cut:floor((h-b.y-BASE)/FLOOR),0,b.floors.length-1);
function planUsage(t,p){const k=p.on;if(!k)return{ok:false,why:"Touchez une pièce : tracez-la d'abord avec l'outil Pièce",cost:{}};if(k.cor||k.vis)return{ok:false,why:(k.cor?'Un couloir':"Une cage d'escalier")+" ne s'aménage pas",cost:{}};
  const c=chef(k),l=niveau(c,p.h??0),f=c.floors[l],e=f==='arcade'?'Ce niveau est ouvert sur arcades':f===t.id?`Déjà aménagé en : ${ROOMS[t.id][0]}`:'';return{ok:!e,why:e,msg:`${ROOMS[t.id][0]}, ${l?'étage '+l:'rez'}, ${surface(c)*4} m²`+(f==='vide'?'':` (remplace : ${ROOMS[f][0]})`),cost:{},
    draw:g=>{g.at(0,0,0);for(const o of grp(c)){const r=o.r;g.box(r.x0-.08,yOf(o,l),r.z0-.08,r.x1+.08,yOf(o,l)+(cut<4?3.1:FLOOR),r.z1+.08,NT,M.rubble)}},apply:()=>{if(!c.round&&!surCour(c).length)S.portes=portes().concat(c.gr.flatMap(m=>m.exts.map(e=>({a:e.s%2,c:pan(m.r,e.s),p:e.p,o:1}))));c.floors[l]=t.id}}} // l'usage ne déplace jamais la porte

/* ---------- Portes ---------- */
/* S.portes : {a, c, p, o}. a : 1 si le mur suit z (x = c), 0 s'il suit x (z = c) ; p : position le long du mur ; o : 1 ouverte, 0 murée.
   Un pan sans aucune entrée garde sa porte automatique ; dès qu'une entrée existe, seules comptent les portes choisies. */
const portes=()=>S.portes||[],pan=(r,s)=>[r.z0,r.x1,r.z1,r.x0][s],long=(r,s)=>s%2?[r.z0,r.z1]:[r.x0,r.x1],surPan=(e,r,s)=>{const[A,B]=long(r,s);return e.a===s%2&&abs(e.c-pan(r,s))<.1&&e.p>A&&e.p<B};
const blocEn=(x,z)=>{const a=cellOf(x),b=cellOf(z),o=inMap(a,b)?D.own[idx(a,b)]:null;return o&&o.floors?o:null},rives=e=>[-1,1].map(k=>e.a?blocEn(e.c+k,e.p+.01):blocEn(e.p+.01,e.c+k));
// oublie les portes dont le mur n'existe plus
function trierPortes(){S.portes=portes().filter(e=>{const[a,b]=rives(e);return(a||b)&&!(a&&b&&meme(a,b))})}
const auContact=(b,s,p,l=0)=>b.ct.find(c=>c[1]===s&&p>c[2]-.01&&p<c[3]+.01&&(shut(c[0],l)||meme(c[0],b)));
const entrees=(b,s,a,e)=>portes().filter(q=>surPan(q,b.r,s)&&q.p>a-.01&&q.p<e+.01);
// portes entre pièces voisines et passages ouverts entre rectangles fusionnés
function portesMitoyennes(B){const cle=(b,o)=>{const g=v=>v.g?'g'+v.g:'b'+v.id,a=g(b),c=g(o);return a<c?a+c:c+a},id=(b,o)=>min(b.id,o.id)*1e6+max(b.id,o.id),best={};
  for(const b of B)for(const[o,,a,e]of b.ct)if(!meme(b,o)){const k=cle(b,o),q=best[k],n=id(b,o);if(!q||e-a>q.l+.01||abs(e-a-q.l)<=.01&&n<q.n)best[k]={l:e-a,n}}
  for(const b of B){b.op=new Set;b.pm=[]}
  for(const b of B)for(const[o,s,a,e]of b.ct){const u=meme(b,o),P=[];if(u)b.op.add(o);else{const E=entrees(b,s,a,e),auto=!E.length&&best[cle(b,o)].n===id(b,o);if(b.vis||o.vis?!E.length||E.some(q=>q.o):auto){if(E.length||auto||b.vis||o.vis)P.push(doorAt(b,o,s,a,e))}else for(const q of E)if(q.o)P.push(clamp(q.p,a+min(1,(e-a)/2),e-min(1,(e-a)/2)));if(P.length)b.op.add(o);for(const p of P)b.pm.push({s,p,o})}
    for(let l=0;l<min(b.floors.length,o.floors.length);l++)if(shut(b,l)&&shut(o,l)){b.lv[l].sh[s].push([a,e]);if(u)b.lv[l].h[s].push([a,e,0,FLOOR,2]);else for(const p of P)b.lv[l].h[s].push([p-.65,p+.65,0,2.35,1])}}}
const dehors=(r,s,p)=>[s===1?r.x1+1:s===3?r.x0-1:p,s===0?r.z0-1:s===2?r.z1+1:p];
// position d'une porte sur un pan : au mètre, à l'écart des angles et de la vis d'une cage
function caler(b,s,p){const[A,B]=long(b.r,s);if(b.vis&&b.sc!=null&&CSIDE[b.sc].includes(s))return lowEnd(b.sc,s)?B-.95:A+.95;const m=b.keep?3:2;return B-A<2*m+.1?(A+B)/2:clamp(round(p),A+m,B-m)}
const surCour=b=>b.gr.flatMap(m=>[0,1,2,3].flatMap(s=>{const[A,B]=long(m.r,s);return entrees(m,s,A,B).filter(e=>!auContact(m,s,e.p)).map(e=>({e,m,s}))}));
// portes vers la cour : celles du joueur, sinon une seule porte automatique par pièce
function portesCour(){for(const b of S.blocks){b.exts=[];b.gr=grp(b)}
  for(const b of S.blocks){if(b.round){extAuto(b);if(b.ext)b.exts=[b.ext];continue}if(b.chef!==b||!shut(b,0)){b.ext=null;continue}const E=surCour(b);
    if(!E.length){for(const m of[b,...b.gr.filter(m=>m!==b)]){extAuto(m);if(m.ext){m.exts=[m.ext];break}}}
    else for(const{e,m,s}of E)if(e.o){const p=caler(m,s,e.p),[x,z]=dehors(m.r,s,p);if(!m.exts.some(q=>q.s===s&&abs(q.p-p)<1.6))m.exts.push({s,p,x,z})}}
  D.seuils=[];for(const b of S.blocks){b.ext=b.exts[0]||null;for(const e of b.exts)D.seuils.push([e.x,e.z])}}
const seuil=(x,z,d)=>(D.seuils||[]).some(q=>hypot(q[0]-x,q[1]-z)<d);
// mur visé : point sur un bâtiment (à la hauteur de coupe) ou au sol juste devant
function planPorte(p){let best=null,bd=2.4;const L=p.on?grp(p.on):S.blocks;if(p.on&&p.on.round)return{ok:false,why:'La porte du donjon rond se règle depuis sa fiche',cost:{}};
  for(const b of L)if(!b.round)for(let s=0;s<4;s++){const r=b.r,[A,B]=long(r,s),u=s%2?p[1]:p[0],v=s%2?p[0]:p[1],d=hypot(v-pan(r,s),max(0,A-u,u-B));if(d>=(p.on?99:bd)||best&&d>=best.d)continue;const ct=b.ct.find(c=>c[1]===s&&u>=c[2]&&u<=c[3]);if(ct&&meme(ct[0],b))continue;best={b,s,u,d,ct}}
  if(!best)return{ok:false,why:'Touchez le mur à percer',cost:{}};const{b,s,u}=best,no=why=>({ok:false,why,cost:{}});let{ct}=best,q,p1,zone,why='';const nb=ct&&range(min(b.floors.length,ct[0].floors.length)).some(l=>shut(b,l)&&shut(ct[0],l));
  if(ct&&nb){const[o,,a,e]=ct;p1=b.vis||o.vis?doorAt(b,o,s,a,e):e-a<3?(a+e)/2:clamp(round(u),a+1,e-1);const cur=b.pm.filter(m=>m.s===s&&m.o===o);q=b.vis||o.vis?cur[0]:cur.find(m=>abs(m.p-p1)<1.6);if(!q&&!b.vis&&!o.vis&&(gene(b,s,p1)||gene(o,(s+2)%4,p1)))return no("L'escalier bouche ce mur : visez plus loin ou déplacez-le");zone={cur:cur.map(m=>({a:s%2,c:pan(b.r,s),p:m.p})),ent:entrees(b,s,a,e)}}
  else{if(!shut(b,0))return no('On circule déjà librement sous les arcades');p1=caler(b,s,u);if(gene(b,s,p1)&&!b.exts.some(x=>x.s===s&&abs(x.p-p1)<1.6))return no("L'escalier bouche ce mur : visez plus loin ou déplacez-le");const cur=b.gr.flatMap(m=>m.exts.map(x=>({...x,m})));q=cur.find(x=>x.m===b&&x.s===s&&abs(x.p-p1)<1.6);zone={cur:cur.map(x=>({a:x.s%2,c:pan(x.m.r,x.s),p:x.p})),ent:surCour(b).map(x=>x.e)};
    if(!q){if(auContact(b,s,p1))return no('Trop près de la pièce voisine');const[X,Z]=dehors(b.r,s,p1),i=inMap(cellOf(X),cellOf(Z))?D.occ[idx(cellOf(X),cellOf(Z))]:2;why=i===2||i===3||i===7||i===8?'La muraille bouche ce côté':i===1?'Un bâtiment bouche ce côté':i===5?"Il y a de l'eau ou un fossé ici":i===9?'Terrain trop escarpé devant cette porte':''}}
  const at={a:s%2,c:pan(b.r,s),p:q?q.p:p1};
  return{ok:!why,why,msg:(q?'Murer cette porte':'Percer une porte')+(ct&&nb?` vers : ${RM[mainF(ct[0])][0]}`:' vers la cour'),cost:{},draw:g=>{const y=yOf(b,0)+(ct&&nb&&!(shut(b,0)&&shut(ct[0],0))?FLOOR:0);g.at(0,0,0);at.a?g.box(at.c-.55,y,at.p-.75,at.c+.55,y+2.6,at.p+.75,NT,M.wood):g.box(at.p-.75,y,at.c-.55,at.p+.75,y+2.6,at.c+.55,NT,M.wood)},
    apply:()=>{let E=zone.ent.length?zone.ent.filter(e=>e.o):zone.cur.map(e=>({...e,o:1}));if(q)E=E.filter(e=>!(e.a===at.a&&abs(e.c-at.c)<.1&&(b.vis||ct&&nb&&ct[0].vis||abs(e.p-at.p)<1.6)));else E.push({...at,o:1});if(!E.length)E.push({...at,o:0});S.portes=portes().filter(e=>!zone.ent.includes(e)).concat(E)}}}
const range=n=>[...Array(n).keys()];
// un quart de tour emporte les portes choisies
function tournerPortes(o,q){const r=rectOf(o),n=rectOf(q),cx=(r.x0+r.x1)/2,cz=(r.z0+r.z1)/2,nx=(n.x0+n.x1)/2,nz=(n.z0+n.z1)/2;S.portes=portes().map(e=>{if(![0,1,2,3].some(s=>surPan(e,r,s)))return e;const v=rives(e);if(v[0]&&v[1])return e;const x=(e.a?e.c:e.p)-cx,z=(e.a?e.p:e.c)-cz,X=nx+z,Z=nz-x;return{a:1-e.a,c:e.a?Z:X,p:e.a?X:Z,o:e.o}})}
// démolition : un mur muré redevient libre pour la pièce restante
function oterPiece(o){const G=grp(o);S.portes=portes().filter(e=>e.o||!G.some(b=>[0,1,2,3].some(s=>surPan(e,b.r,s))));oterEsc(G);S.blocks=S.blocks.filter(b=>!G.includes(b))}

/* ---------- Toits ---------- */
const voisinAile=b=>b.g&&b.chef!==b?b.ct.filter(c=>meme(c[0],b)).sort((p,q)=>(q[0]===b.chef)-(p[0]===b.chef)||(q[3]-q[2])-(p[3]-p[2]))[0]||null:null;
// sens du faîtage : une aile se tourne vers le corps principal
function faitage(b){const v=voisinAile(b);if(!v)return b.w>=b.d;const n=v[1]%2===1,D1=n?b.w:b.d,W1=n?b.d:b.w;return D1>=W1*.6?n:b.w>=b.d}
function toitDe(b,k){const ax=faitage(b),r={...b.r},m=ax?r.z1-r.z0:r.x1-r.x0,clos=[1,1];let h=m*k;if(b.g)for(const[o,s]of b.ct)if(meme(o,b)&&(s%2===1)===ax&&faitage(o)!==ax){const q=o.r,ho=(ax?q.x1-q.x0:q.z1-q.z0)*k,mi=ax?(q.x0+q.x1)/2:(q.z0+q.z1)/2;h=min(h,ho);clos[s===1||s===0?1:0]=0;if(s===1)r.x1=mi-.45;else if(s===3)r.x0=mi+.45;else if(s===2)r.z1=mi-.45;else r.z0=mi+.45}return{ax,m,h,r,clos}}

/* ---------- Vue de coupe pendant le choix des portes, des escaliers et des cloisons ---------- */
let coupeAv=null;
const majCoupe=v=>{cut=v;$('cutL').textContent=cut>3?'Toits':cut?'Ét. '+cut:'Rez';$('bCut').className=cut>3?'':'on';rebuildCastle()};
function coupePorte(t){if(t&&['door','esc','split'].includes(t.k)){if(cut>3&&S.blocks.length){coupeAv=cut;majCoupe(0)}}else if(coupeAv!=null){const v=coupeAv;coupeAv=null;if(cut===0)majCoupe(v)}}
