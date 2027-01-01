"use strict";
/* Créneaux : parapets, merlons et mâchicoulis des murailles, des tours et du châtelet.
   Le parapet suit le sol du chemin de ronde (wallTop) et va jusqu'au parapet de la tour. Un merlon monte d'un seul
   bloc depuis la maçonnerie : il ne peut pas s'en détacher, même en forte pente. Les tours ne sont ouvertes que
   sur la largeur du passage ({a: direction, w: demi-largeur}), et le reste du pourtour est crénelé. */
const axeChatelet=()=>typeof GC==="undefined"?1.3:GC; // avancée des tours du châtelet sur la muraille
const CRH=.82,MEH=1.8,CAPC=[118,116,112],PASSW=.92; // hauteurs du créneau et du merlon, demi-largeur d'un passage
// ligne de parapet d'une tour : demi-côté (carrée) ou rayon (ronde), au milieu de l'épaisseur
const couronne=t=>t.lv<2?{sq:1,r:2.62}:t.sq?{sq:1,r:2.8+(t.lv===3?.55:0)}:{sq:0,r:TR-.15+(t.lv===3?.42:0)};
// distance du centre de la tour à son parapet, dans la direction (dx,dz), à l'écart latéral v ; fut : sous les mâchicoulis
function bordTour(t,dx,dz,v,fut){const{sq,r:r0}=couronne(t),r=r0-(fut&&t.lv===3?sq?.55:.42:0);if(!sq)return sqrt(max(0,r*r-v*v));const f=(d,n)=>abs(d)<1e-3?1e9:(r*sign0(d)-v*n)/d;return max(0,min(f(dx,-dz),f(dz,dx)))}
// retire les coupures [début, fin] de l'intervalle [a, b]
const coupe=(a,b,l)=>l.reduce((L,[p,q])=>L.flatMap(([c,d])=>[[c,min(d,p)],[max(c,q),d]].filter(v=>v[1]-v[0]>.02)),[[a,b]]);
// merlons sur une longueur L, au pas voisin de p ; s, e : un merlon commence ou finit à l'extrémité (angle de tour)
function merlons(L,p,s=0,e=0){if(L<.7)return s||e?[[0,L]]:[];const n=max(1,round(L/p+.21*(s+e))),q=L/(n-.21*(s+e));return range(n).map(k=>{const a=(s?0:.21*q)+k*q;return[a,min(L,a+.58*q)]})}
// morceaux de [a, b] où la hauteur f est à peu près droite
function troncons(a,b,f,n=0){const d=t=>abs(f(lerp(a,b,t))-lerp(f(a),f(b),t));return n<4&&b-a>.15&&max(d(.25),d(.5),d(.75))>.03?[...troncons(a,(a+b)/2,f,n+1),...troncons((a+b)/2,b,f,n+1)]:[[a,b]]}

/* ---------- Tours ---------- */
// bloc courbe entre deux rayons
function arcBloc(g,x,z,a0,a1,r0,r1,y0,y1,c=NT,m=M.ashlar){const n=max(1,ceil((a1-a0)/.2)),P=(a,r,y)=>[x+cos(a)*r,y,z+sin(a)*r];for(let k=0;k<n;k++){const a=lerp(a0,a1,k/n),b=lerp(a0,a1,(k+1)/n),F=y=>[P(a,r0,y),P(a,r1,y),P(b,r1,y),P(b,r0,y)];g.hex([...F(y0),...F(y1)],c,m,true)}}
// arcs de cercle laissés libres par les ouvertures
function arcsLibres(ouv,r){if(!ouv.length)return[[0,TAU]];const o=ouv.map(q=>{const h=Math.asin(min(.95,q.w/r)),a=((q.a-h)%TAU+TAU)%TAU;return[a,a+2*h]}).sort((p,q)=>p[0]-q[0]),L=[];let f=o[0][1];for(const[a,b]of o.slice(1)){if(a>f+.02)L.push([f,a]);f=max(f,b)}if(o[0][0]+TAU>f+.02)L.push([f,o[0][0]+TAU]);return L}
// couronnement rond : corbeaux, mâchicoulis, parapet et n merlons pour un tour complet
function crownRing(g,x,z,R,y,n,mach,ouv=[]){if(mach){for(let k=0;k<n*2;k++){const a=k/(n*2)*TAU;g.at(x+cos(a)*(R-.05),0,z+sin(a)*(R-.05),-a);for(let j=0;j<3;j++)g.box(-.1,y-1.05+j*.3,-.15,.18+j*.2,y-.74+j*.3,.15,NT,M.ashlar,true)}g.at(0,0,0);g.ring(x,z,R+.68,R-.2,24,y-.18,y+.12,{},3,M.round);g.disc(x,y-.18,z,R-.05,R+.68,24,[96,94,90],M.ashlar,false);R+=.42}
  g.at(0,0,0);const r0=R-.2,r1=R+.2,yb=y-.12;let i=0;for(const[a,b]of arcsLibres(ouv,R)){let p=a;for(const[u,v]of merlons((b-a)*R,TAU*R/n)){const c=a+u/R,d=a+v/R,m=(c+d)/2;if(c>p)arcBloc(g,x,z,p,c,r0,r1,yb,y+CRH);arcBloc(g,x,z,c,d,r0,r1,yb,y+MEH);arcBloc(g,x,z,c-.05/R,d+.05/R,r0-.05,r1+.05,y+MEH,y+MEH+.1,CAPC);
      if(i++%2){g.at(x+cos(m)*r1,0,z+sin(m)*r1,-m);g.box(-.03,y+.95,-.04,.015,y+1.6,.04,C.dark,0);g.at(0,0,0)}p=d}if(b>p)arcBloc(g,x,z,p,b,r0,r1,yb,y+CRH)}}
// ouvertures sur le côté s d'une tour carrée de demi-côté R : intervalles le long du côté
const ouvCote=(ouv,s,R)=>ouv.flatMap(q=>{const d=q.a-s*PI/2,c=cos(d);return c<1e-3?[]:[[(R*sin(d)-q.w)/c,(R*sin(d)+q.w)/c]]});
// couronnement carré : chaque côté porte un angle, les merlons d'angle se rejoignent en équerre
function crownSquare(g,x,z,R,y,ouv=[]){const A=-R-.05,B=R-.35,x0=R-.35,x1=R+.05,yb=y-.12;for(let s=0;s<4;s++){g.at(x,0,z,-s*PI/2);for(const[a,b]of coupe(A,B,ouvCote(ouv,s,R-.15))){let p=a;const bl=(c,d,t)=>d-c>.01&&g.box(x0,yb,c,x1,t,d,NT,M.ashlar,true);
      for(const[u,v]of merlons(b-a,1.6,a===A?1:0,b===B?1:0)){const c=a+u,d=a+v;bl(p,c,y+CRH);bl(c,d,y+MEH);g.box(x0-.05,y+MEH,c-.05,x1+.05,y+MEH+.1,d+.05,CAPC,M.ashlar,true);p=d}bl(p,b,y+CRH)}}g.at(0,0,0)}
// garde-corps en planches d'une tour de guet
function rampeBois(g,x,z,y,ouv=[]){for(let s=0;s<4;s++){g.at(x,0,z,-s*PI/2);for(const[a,b]of coupe(-2.7,2.7,ouvCote(ouv,s,2.62)))g.box(2.57,y,a,2.67,y+1.05,b,NT,M.wood,true)}g.at(0,0,0)}

/* ---------- Murailles ---------- */
// parapet, merlons, mâchicoulis et hourdage, dans le repère local de la muraille
function drawParapet(g,s){const w=s.w,o=s.out,W=1.12,m=M.ashlar,T=u=>wallTop(s,u),Y=u=>topLine(s,u),mach=w.lv===3,of=mach?.55:0,z0=o>0?W-.42+of:-W-of,z1=o>0?W+of:-W+.42-of,zi=min(abs(z0),abs(z1)),ze=max(abs(z0),abs(z1));
  // longueur utile à l'écart v de l'axe, tours du châtelet déduites
  const bouts=v=>{const a=bordTour(s.A,s.dx,s.dz,v*o),b=s.l-bordTour(s.B,-s.dx,-s.dz,-v*o);return[a,b]},porte=v=>{if(s.g==null)return[];const r=sqrt(max(.01,GR*GR-(v-axeChatelet())**2))-.12;return[-1,1].map(k=>[s.g+k*GO-r,s.g+k*GO+r])};
  const zm=(zi+ze)/2,[a0,b0]=bouts(zm),pont=(s.po||[]).filter(q=>q.o===o).map(q=>[q.a-1.3,q.a+1.3]);
  // sous le couronnement saillant d'une tour, la maçonnerie va jusqu'au fût
  const fa=bordTour(s.A,s.dx,s.dz,zm*o,1)-.1,fb=s.l-bordTour(s.B,-s.dx,-s.dz,-zm*o,1)+.1;for(const[t,c,d]of[[s.A,fa,a0],[s.B,b0,fb]])if(t.lv===3){const h=u=>max(Y(u),min(T(u)+CRH,t.deck-.05));g.ramp(c,d,z0,z1,Y(c)-.05,Y(d)-.05,h(c),h(d),NT,m,true)}
  if(mach)for(const[a,b]of coupe(min(fa,a0),max(fb,b0),[...porte(zm),...huileOuvre(s,2.4)])){const k=max(1,round((b-a)/1.02)),p=(b-a)/k;for(let i=0;i<k;i++){const u=a+(i+.5)*p;for(let j=0;j<3;j++){const v0=W-.08,v1=W+.18+j*.19,h=q=>Y(q)-1.03+j*.3;g.ramp(u-.15,u+.15,o>0?v0:-v1,o>0?v1:-v0,h(u-.15),h(u+.15),h(u-.15)+.31,h(u+.15)+.31,NT,m,true)}}
    const q=max(1,ceil((b-a)/2.5));for(let i=0;i<q;i++){const c=lerp(a,b,i/q),d=lerp(a,b,(i+1)/q);g.ramp(c,d,o>0?W-.1:-W-of-.03,o>0?W+of+.03:-W+.1,Y(c)-.14,Y(d)-.14,Y(c)+.06,Y(d)+.06,NT,m,true)}}
  let i=0;for(const[a,b]of coupe(a0,b0,[...porte(zm),...pont,...huileOuvre(s,1.2)])){const bas=(c,d)=>{for(const[u,v]of troncons(c,d,T))g.ramp(u,v,z0,z1,Y(u)-.05,Y(v)-.05,T(u)+CRH,T(v)+CRH,NT,m,true)};if(w.hourd){bas(a,b);continue}
    // créneau horizontal entre deux merlons, même en pente
    const plat=(c,d)=>{const h=T((c+d)/2)+CRH;if(h<max(T(c),T(d))+.3)return bas(c,d);g.ramp(c,d,z0,z1,Y(c)-.05,Y(d)-.05,h,h,NT,m,true)};let p=a;for(const[e,f]of merlons(b-a,2.05)){const c=a+e,d=a+f,u=(c+d)/2,h=max(T(u)+MEH,T(c)+1.45,T(d)+1.45);if(c>p)plat(p,c);g.ramp(c,d,z0,z1,Y(c)-.05,Y(d)-.05,h,h,NT,m,true);g.box(c-.06,h,z0-.05,d+.06,h+.11,z1+.05,CAPC,m,true);
      if(i++%2)for(const q of[z0-.012,z1])g.box(u-.05,T(u)+.75,q,u+.05,T(u)+1.5,q+.012,C.dark);p=d}if(b>p)plat(p,b)}
  if(w.hourd){// galerie de bois en encorbellement, fermée d'une joue à chaque bout
    const e=1.35,zi=o*(W-.1),zo=o*(W+of+e),[ha,hb]=bouts(W+of+.1),Z=(p,q)=>[min(p,q),max(p,q)],fl=Z(o*(W+of+.02),zo),wl=Z(zo-o*.08,zo);
    for(const[A,B]of coupe(ha,hb,[...porte(W+of+.7),...pont,...huileOuvre(s,2.4)])){const n=max(1,round((B-A)/2.05)),st=(B-A)/n;for(const[u,d]of[[A,1],[B,-1]])g.box(min(u,u+d*.08),T(u)-.02,fl[0],max(u,u+d*.08),T(u)+2.1,fl[1],NT,M.wood,true);
      for(let k=0;k<n;k++){const a=A+k*st,b=a+st,ya=T(a),yb=T(b);for(const[u,v]of troncons(a,b,T)){const p=T(u),q=T(v);g.ramp(u,v,...fl,p-.02,q-.02,p+.08,q+.08,NT,M.woodH,true);g.ramp(u,v,...wl,p-.1,q-.1,p+1.05,q+1.05,NT,M.wood,true);g.ramp(u,v,...wl,p+1.35,q+1.35,p+2.1,q+2.1,NT,M.wood,true);
          const rz=[[u,p+2.05,zo+o*.35],[v,q+2.05,zo+o*.35],[v,q+3.05,-o*.9],[u,p+3.05,-o*.9]];if(o<0)rz.reverse();g.quad(...rz,NT,M.slate);g.quad(...rz.slice().reverse().map(p=>[p[0],p[1]-.08,p[2]]),[100,96,90],M.wood,.7)}
        g.beam([a,ya-1.1,o*(W-.05)],[a,ya,zo],.16);g.beam([a,ya-.1,zi],[a,ya-.1,zo+o*.15],.2);g.beam([a,ya,zo-o*.1],[a,ya+2.2,zo-o*.1],.16);if(!(s.lk||[]).some(k=>abs(k.a-a)<1))g.beam([a,ya,-o*1.04],[a,ya+3,-o*1.04],.16)}}}}
