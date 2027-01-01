"use strict";
/* Huile bouillante : amélioration du châtelet. Une bretèche de pierre entre les deux tours porte un chaudron sur son foyer ;
   il bascule au-dessus d'une fente et l'huile tombe devant la porte. Tout se tient en avant du parapet : le chemin de ronde reste libre. */
// prix, recharge en secondes, rayon couvert au pied de la porte, détour que l'assaut accepte pour l'éviter
const HUILE={c:{p:30,b:20,o:30},rech:30,r:2.5,frein:16};
const HUQ=1.55,HV0=.7,HV1=2.3,HFIN=14; // avancée du chaudron ; début et fin du jet ; fin de la flaque
const CHAUDE=new Map; // muraille -> secondes depuis le dernier versement (absente : l'huile est prête)
const huileSur=w=>!!(w.huile&&w.gate!=null&&w.lv>1);
// largeur de parapet à retirer devant la bretèche
const huileOuvre=(s,e)=>s.g!=null&&huileSur(s.w)?[[s.g-e,s.g+e]]:[];
const huileReste=w=>CHAUDE.has(w.id)?ceil(HUILE.rech-CHAUDE.get(w.id)):0;
function verserHuile(w){const r=huileReste(w);if(r){toast(`L'huile chauffe encore : ${r} s`);return false}CHAUDE.set(w.id,0);return true}

// partie fixe : encorbellement, garde-corps, foyer et montants du chaudron
function drawBreteche(g,s,lamps){const o=s.out,T=wallTop(s,s.g),m=M.ashlar,b=(u0,u1,q0,q1,y0,y1,c=NT,mt=m)=>g.box(s.g+u0,T+y0,min(o*q0,o*q1),s.g+u1,T+y1,max(o*q0,o*q1),c,mt,true);
  g.at(s.x,0,s.z,atan2(-s.dz,s.dx));
  for(const k of[-1,1]){for(let j=0;j<4;j++)b(k*1.28-.17,k*1.28+.17,1.05,1.5+j*.42,-1.58+j*.32,-1.25+j*.32);b(k<0?-1.78:.9,k<0?-.9:1.78,2,2.5,-.3,0,NT,M.paving);
    b(k<0?-1.75:.8,k<0?-.8:1.75,2.5,2.85,CRH,MEH);b(k<0?-1.8:.75,k<0?-.75:1.8,2.45,2.9,MEH,MEH+.1,CAPC);
    g.beam([s.g+k*.72,T,o*HUQ],[s.g+k*.72,T+1.2,o*HUQ],.09,C.iron,M.metal);for(const q of[-.3,.3])g.beam([s.g+k*.72,T,o*(HUQ+q)],[s.g+k*.72,T+.75,o*HUQ],.06,C.iron,M.metal)}
  b(-1.78,1.78,1.05,2,-.3,.01,NT,M.paving);b(-1.8,1.8,2.5,2.85,-.55,CRH);
  b(-.46,.46,HUQ-.36,HUQ+.36,0,.24,NT,M.rubble);b(-.38,.38,HUQ-.28,HUQ+.28,.24,.28,[255,96,24],M.glow);
  for(const[u,a]of[[-.2,.1],[.05,-.12],[.24,.06]])g.beam([s.g+u-a,T+.31,o*(HUQ-.34)],[s.g+u+a,T+.31,o*(HUQ+.34)],.09,[70,50,36]);
  for(const[u,q,h]of[[-.24,.1,.24],[.02,-.12,.3],[.22,.12,.22]])g.cone(s.g+u,T+.28,o*(HUQ+q),.07,T+.28+h,5,[255,140,40],M.glow,false);
  if(lamps){const p=onSeg(s,s.g,o*(HUQ+.2));LAMPS.push([p[0],T+1,p[1],6,1])}g.at(0,0,0)}

/* ---------- Chaudron, jet et flaque ---------- */
const bascule=t=>1.72*smooth(0,.8,t)*(1-smooth(2.5,3.4,t));
const jet=(T,a)=>[HUQ+.32+.9*a,T+.58-4.9*a*a]; // avancée et hauteur d'une goutte après a secondes
function chuteHuile(s){const T=wallTop(s,s.g);let a=.3;for(;a<2;a+=.02){const[q,y]=jet(T,a),p=onSeg(s,s.g,s.out*q);if(y<=groundAt(...p)+.05)break}return a}
function drawHuile(g,s,t){const o=s.out,T=wallTop(s,s.g),th=o*bascule(t),c=cos(th),d=sin(th),Y=T+1.05,n=14,OIL=[255,176,58];
  g.at(s.x,0,s.z,atan2(-s.dz,s.dx));
  const P=(a,[r,y])=>{const z=sin(a)*r;return[s.g+cos(a)*r,Y+y*c-z*d,o*HUQ+y*d+z*c]},prof=[[.02,-.55],[.27,-.52],[.42,-.34],[.47,-.05],[.41,.26],[.47,.36],[.41,.36],[.37,.1],[.37,-.3]];
  for(let k=0;k<n;k++){const a=k/n*TAU,b=(k+1)/n*TAU;for(let i=0;i+1<prof.length;i++)g.quad(P(b,prof[i]),P(a,prof[i]),P(a,prof[i+1]),P(b,prof[i+1]),[58,58,62],M.metal);
    const h=t<HFIN?lerp(.2,-.28,smooth(HV0,HV1,t))+.48*smooth(4,HFIN,t):.2;g.tri(P(b,[.38,h]),P(a,[.38,h]),P(a,[0,h]),OIL,M.gold)}
  g.beam([s.g-.78,Y,o*HUQ],[s.g-.4,Y,o*HUQ],.07,C.iron,M.metal);g.beam([s.g+.4,Y,o*HUQ],[s.g+.78,Y,o*HUQ],.07,C.iron,M.metal);
  const fin=chuteHuile(s),a0=max(0,t-HV1),a1=min(fin,t-HV0);
  if(a1>a0){const k=ceil((a1-a0)/.05),R=a=>(.085+.07*a+.02*sin((t-a)*31+a*9)+.02*a*sin(a*26-t*9))*min(1,.25+(t-HV0-a)*5)*min(1,.25+(HV1-t+a)*3),pt=(i,j)=>{const a=lerp(a0,a1,i/k),[q,y]=jet(T,a),r=R(a),f=j/7*TAU;return[s.g+cos(f)*r*2.4+.07*sin((t-a)*17)*a,y,o*q+sin(f)*r]};
    for(let i=0;i<k;i++)for(let j=0;j<7;j++)g.quad(pt(i+1,j+1),pt(i+1,j),pt(i,j),pt(i,j+1),OIL,M.gold)}
  g.at(0,0,0);
  // flaque : elle s'étale, épouse le sol, puis s'imprègne
  const f=t-HV0-fin;if(f>0&&t<HFIN){const[q]=jet(T,fin),r=1.55*smooth(-.3,2,f)*(1-smooth(HFIN-5,HFIN,t)),p=onSeg(s,s.g,o*(q+.25)),V=(a,e)=>{const l=r*e*(1+.16*sin(a*3+s.x)+.1*sin(a*5+1)),x=p[0]+cos(a)*l,z=p[1]+sin(a)*l;return[x,groundAt(x,z)+.07,z]};
    if(r>.02)for(let k=0;k<32;k++)for(let j=0;j<6;j++){const a=k/32*TAU,b=(k+1)/32*TAU,i=j/6,e=(j+1)/6;g.quad(V(b,e),V(a,e),V(a,i),V(b,i),[205,128,40],M.gold)}}}
const murHuile=()=>D.segs.filter(s=>s.g!=null&&huileSur(s.w));
function mkHuile(){const g=new Geo(4096);for(const s of murHuile())drawHuile(g,s,CHAUDE.get(s.w.id)??HFIN);mesh.huile.set(g);
  if(SCN&&!SCN.solid.includes(mesh.huile))SCN.solid.push(mesh.huile)} // s'inscrit d'elle-même dans la scène
function animeHuile(dt){let mv=false;for(const[id,t]of CHAUDE){const n=t+dt;if(t<HFIN)mv=true;if(n>=HUILE.rech)CHAUDE.delete(id);else CHAUDE.set(id,n)}if(mv)mkHuile()}
// vapeur du chaudron, puis fumée au pied de la porte
function fumeeHuile(){for(const s of murHuile()){const t=CHAUDE.get(s.w.id)??99,y=wallTop(s,s.g)+1.35,p=onSeg(s,s.g,s.out*HUQ);if(t>HFIN)for(let k=0;k<5;k++){const a=(T*.28+k/5)%1;inst.puff.add(p[0]+a*a*.5,y+a*1.5,p[1]+sin(a*5+k)*.1,k,1,1,1,0,(.16+a*.4)*(1-a*a)+.001)}
    const f=t-HV0-chuteHuile(s);if(f>0&&t<HFIN){const v=smooth(0,.6,f)*(1-smooth(HFIN-4,HFIN,t));for(let k=0;k<16;k++){const a=(T*.45+k/16)%1,q=onSeg(s,s.g+(hash(k,3)-.5)*2.4,s.out*(HUQ+1.6+(hash(k,7)-.5)*1.9));inst.puff.add(q[0]+a*.5,groundAt(...q)+.1+a*2.6,q[1],k,1,1,1,0,(.45+a*1.5)*(1-a*a)*v+.001)}}}}
// action offerte à pied, depuis le chemin de ronde au droit du chaudron
function huilePres(x,z,y){for(const s of murHuile()){const[a,o]=along(s,x,z);if(abs(a-s.g)<1.7&&abs(o)<1.9&&abs(y-wallTop(s,a))<1)return s}return null}
function boutonsHuile(o,row){if(o.huile)row.append(bt("Verser l'huile",()=>{if(verserHuile(o))toast("L'huile est versée devant la porte")}),bt("Retirer l'huile bouillante",()=>act({},()=>{delete o.huile})));
  else row.append(bt(`Ajouter l'huile bouillante (${costTxt(HUILE.c)})`,()=>act(HUILE.c,()=>{o.huile=1;CHAUDE.delete(o.id)},'Un chaudron chauffe au-dessus de la porte')))}
