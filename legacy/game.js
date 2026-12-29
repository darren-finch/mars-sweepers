{
const $=i=>document.getElementById(i),T=THREE,{round,ceil,sin,cos,PI,min,max,abs,hypot,floor,random,sqrt,atan2}=Math;
const clamp=(v,a,b)=>max(a,min(b,v)),lerp=(a,b,t)=>a+(b-a)*t,ss=(a,b,v)=>{v=clamp((v-a)/(b-a),0,1);return v*v*(3-2*v)};
const calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
const fmt=n=>n>=1e6?'$'+(n/1e6).toFixed(n<1e7?2:1)+'M':'$'+floor(n).toLocaleString('en-US');

/* ---------- Names and goals. Prices, speeds and recipes are in data.js ---------- */
const{MAPS,SOIL,ITEMS,COL,MACH,TOOLS,ORDER,CARS,UPS,BOT,MOP,secBonus,soilKg,cost}=DATA,DAY=600,HALL=9,WALL=4,DOORS=[0,PI/2,-PI/2];
const NAMES=['The Doorstep','Rustbottom Flats','Lint Valley','Crumb Crater','Left Sock Plain','Grit Shelf','Old Biscuit','Sneeze Gulch','The Long Drawer','Mount Laundry','Behind the Sofa','Static Reach','Pocket Fluff','Ashtray Rim','Doormat Dunes','The Good Rug','Forgotten Attic','Gravel Pantry','Far Skirting','Down Under','Biscuit Tin','Loose Change Pass','Cobweb Corner','Hoover’s Regret','The Back Step','Mildew Heights'];for(const a of['Upper','Lower','Far','Old'])for(const n of NAMES.slice(1,33))NAMES.push(a+' '+n.replace(/^The /,''));
const FINDS=[['Somebody’s sock','Single. Size 11. It has been here longer than you.',25],['Probe wheel','It came off in 1997 and nobody mentioned it.',60],['Golf ball','Wrong planet. Astonishing swing.',70],['TV remote','So that is where it was.',90],['Rubber duck','Proof that there was once water.',120],['Garden gnome','He will not say how he got here.',150],['Teapot','Still slightly warm.',180],['Traffic cone','Roadworks were due to finish in 1842.',220],['Bowling pin','The other nine remain at large.',260],['Tiny flag','It claims Mars for a dental practice.',320],['Golden plunger','Employee of the month, sol 1.',500],['Snow globe','Contains a very small, very clean Earth.',400]];
const GOALS=[
 ['Hold the mouse on the ground until a hex is clean',()=>G.hexes>=1,5],
 ['Go inside the depot and stand by the blue chute to sell',()=>G.sold>0,5],
 ['Open the shop and buy the hand scrubber',()=>G.own[1],10],
 ['Finish 25 hexes',()=>G.hexes>=25,40],
 ['Buy the push broom',()=>G.own[2],60],
 ['Place a hopper out in the field (press F)',()=>nodes.length>0,150],
 ['Uncover something buried in the dust',()=>G.finds.some(v=>v),150],
 ['Finish 500 hexes',()=>G.hexes>=500,400],
 ['Place a kiln, then point a hopper at it to make bricks',()=>G.ship[5]>0,1500],
 ['Hire a Crumb robot',()=>G.bots>0,1000],
 ['Buy something with wheels',()=>G.cars.length>0,3000],
 ['Certify a whole sector',()=>certs()>=1,3000],
 ['Smelt and ship 1,000 kg of iron ingots',()=>G.ship[7]>=1000,6000],
 ['Stand on the exact far side of Mars',()=>G.anti,8000],
 ['Build an assembler and ship solar panels or concrete',()=>G.ship[10]+G.ship[11]>0,30000],
 ['Own four vehicles',()=>G.cars.length>=4,40000],
 ['Finish half of Mars',()=>swept()>=.5,120000],
 ['Finish every hex on the planet',()=>G.hexes>=HL,0]];

/* ---------- State ---------- */
const fresh=()=>({v:2,money:0,swept:0,sold:0,tool:0,own:TOOLS.map((_,i)=>i?0:1),load:[0,0,0,0,0],ups:Object.fromEntries(Object.keys(UPS).map(k=>[k,0])),cars:[],nodes:[],bots:0,mops:0,ship:ITEMS.map(()=>0),finds:FINDS.map(()=>0),cert:[],hexes:0,bonus:0,goal:0,time:0,sky:0,storm:420,done:0,anti:0});
let G=fresh(),M=MAPS.small,size='small';
const certs=()=>G.cert.reduce((a,b)=>a+(b||0),0),lvl=k=>G.ups[k],mul=k=>1+UPS[k].x*G.ups[k],maxL=k=>UPS[k].max+(UPS[k].max>3?M.lv:0);
const tot=a=>{let s=0;for(const x of a)s+=x;return s},cst=c=>cost(M,c);
const wide=()=>mul('wide'),power=()=>mul('power')*(1+.4*(wide()-1)),price=()=>mul('pay');
const tankCap=()=>max(...TOOLS.map((t,i)=>G.own[i]?t.cap:0))*mul('cap'),carCap=c=>CARS[c.t].cap*mul('cap'),roofY=r=>r<HALL+.4?WALL+3.6*sqrt(max(0,1-(r/(HALL+.4))**2)):-1;
const missing=need=>need?Object.entries(need).filter(([k,v])=>G.ship[k]<v*M.need).map(([k,v])=>`${(v*M.need).toLocaleString('en-US')} kg ${ITEMS[k].n.toLowerCase()} shipped (${floor(G.ship[k]).toLocaleString('en-US')} so far)`):[];

/* ---------- Terrain ---------- */
/* The planet: a place is a unit vector p from the planet's centre; a heading is a unit vector lying flat on the ground there.
   The depot sits at the north pole on a flat mesa, where loc(p) gives ordinary x,z metres. PR is the planet's radius. */
let PR=91;
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),Y=V(0,1,0);
const hash=(x,y,z=0)=>{let n=Math.imul(x,374761393)+Math.imul(y,668265263)+Math.imul(z,1440662683)|0;n=Math.imul(n^n>>>13,1274126177);return((n^n>>>16)>>>0)/4294967296};
const noise=(x,y)=>{const i=floor(x),j=floor(y),a=x-i,b=y-j,u=a*a*(3-2*a),v=b*b*(3-2*b);return lerp(lerp(hash(i,j),hash(i+1,j),u),lerp(hash(i,j+1),hash(i+1,j+1),u),v)};
const n3=(p,s,o=90)=>{const x=p.x*s+o,y=p.y*s+o,z=p.z*s+o,i=floor(x),j=floor(y),k=floor(z);let u=x-i,v=y-j,w=z-k;u*=u*(3-2*u);v*=v*(3-2*v);w*=w*(3-2*w);
 return lerp(lerp(lerp(hash(i,j,k),hash(i+1,j,k),u),lerp(hash(i,j+1,k),hash(i+1,j+1,k),u),v),lerp(lerp(hash(i,j,k+1),hash(i+1,j,k+1),u),lerp(hash(i,j+1,k+1),hash(i+1,j+1,k+1),u),v),w)};
let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647,rdir=(f=random)=>{const y=f()*2-1,a=f()*6.283,q=sqrt(1-y*y);return V(cos(a)*q,y,sin(a)*q)};
const loc=p=>p.y>.05?{x:PR*p.x/p.y,z:PR*p.z/p.y}:{x:9999,z:9999},bd=p=>p.y>.05?PR*hypot(p.x,p.z)/p.y:9999,fromLoc=(x,z)=>V(x,PR,z).normalize(),dist=(a,b)=>PR*a.distanceTo(b);
// things on the ground sorted into boxes, so looking around stays quick on a big planet
const NONE=[],boxes=L=>{const m=new Map(),key=(a,b,c)=>((a+512)*1024+b+512)*1024+c+512;return{add(p,r,o){const f=v=>[floor((v*PR-r)/L),floor((v*PR+r)/L)],[a,b]=f(p.x),[c,d]=f(p.y),[e,g]=f(p.z);for(let i=a;i<=b;i++)for(let j=c;j<=d;j++)for(let k=e;k<=g;k++){const q=key(i,j,k),l=m.get(q);l?l.push(o):m.set(q,[o])}},get:p=>m.get(key(floor(p.x*PR/L),floor(p.y*PR/L),floor(p.z*PR/L)))||NONE}};
let craterB=boxes(30),rockB=boxes(14),ROCKS=[],RELIC=[];
const lift=p=>{const d=bd(p);return d<30?(PR/p.y-PR)*(1-ss(17,30,d)):0};
const H=p=>{const d=bd(p);if(d<18)return 0;let y=(n3(p,PR/90)-.45)*13+(n3(p,PR/28)-.45)*7+(n3(p,PR/10)-.5)*2;
 for(const c of craterB.get(p)){const q=dist(c.p,p)/c.s;if(q<1.7)y+=q<1?c.d*(q*q*1.35-1):c.d*.35*(1-ss(1,1.7,q))}return y*ss(18,44,d)};
const up=(p,o=V())=>{const d=bd(p);return d<28?o.copy(Y).lerp(p,ss(15,28,d)).normalize():o.copy(p)};
const wpos=(p,h=0,o=V())=>o.copy(p).multiplyScalar(PR+lift(p)).addScaledVector(up(p,wpos.u),h);wpos.u=V();
const off=(p,v,s)=>wpos(p).addScaledVector(v,s).normalize();
const flat=(f,u)=>{f.addScaledVector(u,-f.dot(u));return f.lengthSq()>1e-8?f.normalize():f.copy(abs(u.y)<.9?Y:V(0,0,-1)).addScaledVector(u,-u.dot(abs(u.y)<.9?Y:V(0,0,-1))).normalize()};
const frame=p=>{const u=up(p),e=flat(V(1,0,.01),u);return{u,e,n:V().crossVectors(e,u)}};
const toward=(p,q,u=up(p))=>flat(V().copy(q).sub(p),u);
const mat=new T.Matrix4(),place=(o,p,h,f,u=up(p))=>{wpos(p,h,o.position);o.quaternion.setFromRotationMatrix(mat.makeBasis(V().crossVectors(f,u),u,V().copy(f).negate()))};
const pause=()=>new Promise(r=>{const c=new MessageChannel();c.port1.onmessage=r;c.port2.postMessage(0)});

/* ---------- Dust grid: one byte per cell ---------- */
/* Dust lives in six N x N squares of a cube wrapped round the planet. Every cell belongs to one hex.
   The hexes are an icosahedron with each edge cut into F steps, giving 10*F*F+2 of them. */
let N=0,NN=0,F=0,HN=0,HL=0,SN=0,dust,cellHex,hsum,hinit,hexDone,hexSec,hexTier,hexPos,hexIds,SEC=[],secHex=[],secDone=[],tn,KGU=[0,0,0,0,0],HR=1;
const wdiff=(a,b)=>((a-b+PI)%(2*PI)+2*PI)%(2*PI)-PI,spot=(a,q)=>({x:sin(a)*q,z:cos(a)*q});
const SOLID=[{x:0,z:0,s:1.5},{x:9,z:-10,s:2.6}];
const STN=[{id:'shop',a:PI*.75,say:'browse the supply shop'},{id:'map',a:-PI*.75,say:'look at Mars from orbit'},{id:'brew',a:PI*.25,say:'drink a coffee'},{id:'bed',a:-PI*.25,say:'sleep until morning'}].map(o=>({...o,...spot(o.a,7.2)}));
for(const o of STN)SOLID.push({...spot(o.a,7.5),s:.85});SOLID.push({...spot(PI,8.2),s:.7});
const Q=4/PI,cellAt=(x,y,z)=>{const a=abs(x),b=abs(y),c=abs(z);let f,s,t,m;if(a>=b&&a>=c){f=x>0?0:1;s=x>0?-z:z;t=-y;m=a}else if(b>=c){f=y>0?2:3;s=x;t=y>0?z:-z;m=b}else{f=z>0?4:5;s=z>0?x:-x;t=-y;m=c}
 return(f*N+min(N-1,floor((Math.atan(t/m)*Q+1)/2*N)))*N+min(N-1,floor((Math.atan(s/m)*Q+1)/2*N))};
const FACE=[(a,b)=>[1,-b,-a],(a,b)=>[-1,-b,a],(a,b)=>[a,1,b],(a,b)=>[a,-1,-b],(a,b)=>[a,-b,1],(a,b)=>[-a,-b,-1]];
const ICO=(()=>{const v=[V(0,1,0)],h=1/sqrt(5);for(const s of[1,-1])for(let i=0;i<5;i++){const a=(i+(s<0?.5:0))*PI*.4;v.push(V(cos(a)*2*h,s*h,sin(a)*2*h))}v.push(V(0,-1,0));const f=[];for(let i=0;i<5;i++){const j=(i+1)%5;f.push([0,1+i,1+j],[1+i,1+j,6+i],[6+i,6+j,1+j],[11,6+i,6+j])}
 return f.map(t=>{let[a,b,c]=t.map(i=>v[i]);if(V().crossVectors(b,c).dot(a)<0){t=[t[0],t[2],t[1]];[b,c]=[c,b]}const d=V().crossVectors(b,c).dot(a),q=(m,n)=>{const r=V().crossVectors(m,n).multiplyScalar(1/d);return[r.x,r.y,r.z]},m=V().add(a).add(b).add(c).normalize();return{i:t,a,b,c,m:[m.x,m.y,m.z],n:[...q(b,c),...q(c,a),...q(a,b)]}})})();
function hexAt(x,y,z){let f=0,m=-2;for(let i=0;i<20;i++){const c=ICO[i].m,d=c[0]*x+c[1]*y+c[2]*z;if(d>m){m=d;f=i}}const n=ICO[f].n;let a=n[0]*x+n[1]*y+n[2]*z,b=n[3]*x+n[4]*y+n[5]*z,c=n[6]*x+n[7]*y+n[8]*z;const s=F/(a+b+c);a=max(0,a*s);b=max(0,b*s);c=max(0,c*s);let i=round(a),j=round(b),k=round(c);if(i+j+k!==F){const p=abs(i-a),q=abs(j-b),r=abs(k-c);if(p>=q&&p>=r)i=F-j-k;else if(q>=r)j=F-i-k}return hexIds[(f*(F+1)+clamp(i,0,F))*(F+1)+clamp(j,0,F)]}
function layHexes(){hexIds=new Int32Array(20*(F+1)*(F+1)).fill(-1);hexPos=new Float32Array(HN*3);const edges={};let ne=0,ni=12+30*(F-1);const p=V();
 ICO.forEach((t,f)=>{for(let i=0;i<=F;i++)for(let j=0;j<=F-i;j++){const w=[i,j,F-i-j],on=[0,1,2].filter(q=>w[q]>0);let id;if(on.length===1)id=t.i[on[0]];else if(on.length===2){let[a,b]=on;if(t.i[a]>t.i[b])[a,b]=[b,a];const k=t.i[a]*12+t.i[b];edges[k]??=ne++;id=12+edges[k]*(F-1)+w[b]-1}else id=ni++;
  hexIds[(f*(F+1)+i)*(F+1)+j]=id;p.set(0,0,0).addScaledVector(t.a,i).addScaledVector(t.b,j).addScaledVector(t.c,w[2]).normalize();hexPos[id*3]=p.x;hexPos[id*3+1]=p.y;hexPos[id*3+2]=p.z}})}
const hexV=(h,o=V())=>o.set(hexPos[h*3],hexPos[h*3+1],hexPos[h*3+2]);
const secAt=p=>hexSec[hexAt(p.x,p.y,p.z)];
let building=0;
async function buildWorld(key,tell){                // returns false if another planet was picked meanwhile
 const me=++building;M=MAPS[key];size=key;PR=M.PR;N=M.N;NN=N*N*6;F=M.f;HN=10*F*F+2;SN=M.SN;seed=7+F;HR=sqrt(4*PI*PR*PR/HN/2.598)*1.55;ready=false;
 let clock=performance.now();const beat=async(f)=>{if(performance.now()-clock>40){tell?.(f);await pause();clock=performance.now()}return me===building};
 const area=4*PI*PR*PR;craterB=boxes(30);const cr=[];for(let t=0;cr.length<area/4200&&t<4000;t++){const p=rdir(rnd),s=8+rnd()*rnd()*17;if(bd(p)>50+s&&cr.every(c=>dist(c.p,p)>(c.s+s)*1.25))cr.push({p,s,d:s*.2})}cr.forEach(c=>craterB.add(c.p,c.s*1.75,c));
 rockB=boxes(14);ROCKS=[];for(let t=0;ROCKS.length<area/640&&t<9000;t++){const p=rdir(rnd),s=.8+rnd()*rnd()*2.9;if(bd(p)>58&&rockB.get(p).every(o=>dist(o.p,p)>o.s+s+4)){const o={p,s};ROCKS.push(o);rockB.add(p,s+8,o)}}
 RELIC=FINDS.map((_,i)=>{if(!i)return fromLoc(6,17);for(;;){const p=rdir(rnd);if(bd(p)>25+i*4&&rockB.get(p).every(o=>dist(o.p,p)>o.s+2))return p}});
 layHexes();hexSec=new Uint8Array(HN);hexTier=new Uint8Array(HN);hexDone=new Uint8Array(HN);hsum=new Int32Array(HN);hinit=new Int32Array(HN);const cnt=new Uint16Array(HN);
 SEC=[];for(let i=0;i<SN;i++){const y=1-2*(i+.5)/SN,t=i*2.39996,q=sqrt(1-y*y);SEC.push(V(cos(t)*q,y,sin(t)*q))}SEC[0].set(0,1,0);
 for(let k=0;k<60;k++){const f=SEC.map((p,i)=>{const s=V();SEC.forEach((q,j)=>{if(i!==j){const x=p.x-q.x,y=p.y-q.y,z=p.z-q.z,w=1/(x*x+y*y+z*z)**2.5;s.x+=x*w;s.y+=y*w;s.z+=z*w}});return s});const st=.1/SN**2.5*4;SEC.forEach((p,i)=>i&&p.addScaledVector(f[i],min(st,.05/(f[i].length()||1))).normalize())}
 const p=V();for(let h=0;h<HN;h++){hexV(h,p);let b=0,m=-2;for(let i=0;i<SN;i++){const s=SEC[i],d=s.x*p.x+s.y*p.y+s.z*p.z;if(d>m){m=d;b=i}}hexSec[h]=b;const sh=(1-p.y)/2,q=sh+(sh>.025?(n3(p,3.1)-.5)*.07:0);let t=0;while(t<4&&q>SOIL[t].upto)t++;hexTier[h]=t;if(h%4000===0&&!await beat(.05))return false}
 tn=new Float64Array(N);for(let i=0;i<N;i++)tn[i]=Math.tan(((i+.5)/N*2-1)*PI/4);
 dust=new Uint8Array(NN);cellHex=new Int32Array(NN);
 for(let f=0,k=0;f<6;f++)for(let j=0;j<N;j++){for(let i=0;i<N;i++,k++){const d=FACE[f](tn[i],tn[j]),l=1/hypot(d[0],d[1],d[2]);p.set(d[0]*l,d[1]*l,d[2]*l);const h=hexAt(p.x,p.y,p.z);if(p.y>.9&&bd(p)<11){cellHex[k]=-1;continue}cellHex[k]=h;dust[k]=165+90*n3(p,PR/5);cnt[h]++}if(!await beat(.08+.77*(f*N+j)/(6*N)))return false}
 for(const o of ROCKS)each(o.p,o.s*.8,k=>{const h=cellHex[k];if(h>=0){cnt[h]--;cellHex[k]=-1;dust[k]=0}});
 {const full=NN/HN;for(let k=0;k<NN;k++){const h=cellHex[k];if(h<0)continue;if(cnt[h]<full*.3){cellHex[k]=-1;dust[k]=0}else hinit[h]+=dust[k]}}
 hsum.set(hinit);HL=0;secHex=Array(SN).fill(0);secDone=Array(SN).fill(0);for(let h=0;h<HN;h++)if(hinit[h]){HL++;secHex[hexSec[h]]++}
 const ca=area/NN;KGU=SOIL.map((_,t)=>ca*soilKg(M,t)/255);if(!await beat(.88))return false;
 await dress(beat);if(me!==building)return false;tell?.(1);ready=true;return true}
let ready=false;
// calls f(cell, 0..1 distance) for every cell within r metres
function each(p,r,f){const an=r/PR,h=an*Q*1.8+2/N,lim=1-an*an/2;for(let g=0;g<6;g++){let s,t,m;if(g<2){m=g?-p.x:p.x;s=g?p.z:-p.z;t=-p.y}else if(g<4){m=g===3?-p.y:p.y;s=p.x;t=g===3?-p.z:p.z}else{m=g===5?-p.z:p.z;s=g===5?-p.x:p.x;t=-p.y}if(m<.3)continue;
 const a=Math.atan(s/m)*Q,b=Math.atan(t/m)*Q,i0=max(0,floor((a-h+1)/2*N)),i1=min(N-1,floor((a+h+1)/2*N)),j0=max(0,floor((b-h+1)/2*N)),j1=min(N-1,floor((b+h+1)/2*N));if(i1<i0||j1<j0)continue;each.g=g;
 for(let j=j0;j<=j1;j++){const vb=tn[j],c=t*vb+m,l=1+vb*vb;for(let i=i0,k=(g*N+j)*N+i0;i<=i1;i++,k++){const va=tn[i],d=(s*va+c)/sqrt(l+va*va);if(d>=lim)f(k,sqrt(max(0,2-2*d))/an)}}
 if(each.w){const q=dirty[g];if(q){q[0]=min(q[0],i0);q[1]=min(q[1],j0);q[2]=max(q[2],i1);q[3]=max(q[3],j1)}else dirty[g]=[i0,j0,i1,j1]}}}
const dirty=[0,0,0,0,0,0],paint=(p,r,f)=>{each.w=1;each(p,r,f);each.w=0};
const GOT=[0,0,0,0,0],fin=[];let units=0;
function sweep(p,r,kg){                         // removes up to kg; returns kg lifted, split by soil in GOT
 GOT.fill(0);units=0;if(kg<=0)return 0;let w=0;each(p,r,k=>{if(dust[k])w+=KGU[hexTier[cellHex[k]]]});if(!w)return 0;
 const cut=kg/w;fin.length=0;let sum=0;
 paint(p,r,k=>{const d=dust[k];if(!d)return;const h=cellHex[k];let t=min(d,floor(cut+random()));if(d-t<14&&t)t=d;if(!t)return;dust[k]=d-t;units+=t;const g=t*KGU[hexTier[h]];GOT[hexTier[h]]+=g;sum+=g;if((hsum[h]-=t)<hinit[h]*.1&&!hexDone[h]){hexDone[h]=1;fin.push(h)}});
 for(const h of fin)finish(h);G.swept+=sum;return sum}
const flash=[];let popN=0,popM=0,popT=0;
function finish(h,quiet){                       // a hex is done: clear the crumbs, pay the bonus
 hexDone[h]=1;hsum[h]=0;const p=hexV(h),s=hexSec[h];paint(p,HR,k=>{if(cellHex[k]===h)dust[k]=0});secDone[s]++;G.hexes++;const b=SOIL[hexTier[h]].hex*mul('hex');earn(b);G.bonus+=b;if(quiet)return;
 if(dist(p,P.p)<26){popN++;popM+=b;popT=.5;flash.push({h,p,t:0});if((finish.t||0)<G.time){finish.t=G.time+.07;beep(620+random()*200,.14,.07,'triangle',980)}}}
function drop(p,r,amt){paint(p,r,(k,q)=>{const h=cellHex[k];if(h<0||hexDone[h])return;const t=min(max(0,215-dust[k]),floor(amt*(1-q*q)));if(t>0){dust[k]+=t;hsum[h]+=t}})}
function blow(p,r,kg,f){                        // shoves dust forward; hoppers and the depot wall catch it
 const got=sweep(p,r,kg);if(!got)return 0;const t=off(p,f,4),d=bd(t)<12?{sell:1}:depot(t,3.5);if(d){give(d,GOT);return got}
 let n=0;const u=units,ok=k=>cellHex[k]>=0&&!hexDone[cellHex[k]]&&dust[k]<255;each(t,r*1.15,k=>{if(ok(k))n++});if(!n)return got;const a=u/n;
 paint(t,r*1.15,k=>{if(!ok(k))return;const m=min(255-dust[k],floor(a+random()));dust[k]+=m;hsum[cellHex[k]]+=m});return got}
const at=p=>dust[cellAt(p.x,p.y,p.z)],swept=()=>HL?G.hexes/HL:0;

/* ---------- Renderer, sky, light ---------- */
const ren=new T.WebGLRenderer({canvas:$('view'),antialias:true,powerPreference:'high-performance'});
ren.shadowMap.enabled=true;ren.shadowMap.type=T.PCFSoftShadowMap;ren.toneMapping=T.ACESFilmicToneMapping;ren.toneMappingExposure=1.05;
const scene=new T.Scene(),cam=new T.PerspectiveCamera(72,1,.08,3600);cam.rotation.order='YXZ';scene.add(cam);
scene.fog=new T.FogExp2(0xd9a37a,.0045);
const fit=()=>{const w=innerWidth||800,h=innerHeight||600;ren.setPixelRatio(min(devicePixelRatio||1,1.5));ren.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix()};fit();addEventListener('resize',fit);
const sun=new T.DirectionalLight(0xfff0dc,3.4);sun.castShadow=true;sun.shadow.mapSize.set(1536,1536);{const c=sun.shadow.camera;c.left=c.bottom=-34;c.right=c.top=34;c.far=170}sun.shadow.bias=-.0006;sun.shadow.normalBias=.05;scene.add(sun,sun.target);
const hemi=new T.HemisphereLight(0xffd9b8,0x8a4a30,1.3);scene.add(hemi);
const lamp=new T.SpotLight(0xe6f3ff,0,46,.62,.6,1.4);lamp.position.set(.2,.1,0);lamp.target.position.set(0,-.6,-6);cam.add(lamp,lamp.target);
const skyU={hz:{value:new T.Color()},zn:{value:new T.Color()},gl:{value:new T.Color()},sd:{value:new T.Vector3()},st:{value:0},up:{value:new T.Vector3(0,1,0)},sp:{value:0}};
const sky=new T.Mesh(new T.SphereGeometry(3200,32,20),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,fog:false,uniforms:skyU,
 vertexShader:'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:`varying vec3 d;uniform vec3 hz,zn,gl,sd,up;uniform float st,sp;float h(vec3 p){return fract(sin(dot(p,vec3(12.9,78.2,37.7)))*43758.5);}
 void main(){vec3 n=normalize(d);float e=dot(n,up),y=max(e,0.);vec3 c=mix(hz,zn,pow(y,.55));float a=max(dot(n,sd),0.);
 c+=gl*(pow(a,8.)*.35+pow(a,60.)*.6);c+=vec3(1.,.97,.92)*smoothstep(.99955,.9998,a)*3.;
 vec3 g=floor(n*170.);float s=step(.9975,h(g))*smoothstep(.45,.1,length(fract(n*170.)-.5));c+=s*st*max(sp,smoothstep(0.,.25,e));
 gl_FragColor=vec4(c,1.);#include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`.replace('1.);#','1.);\n#')}));sky.frustumCulled=false;scene.add(sky);
const std=(c,o={})=>new T.MeshStandardMaterial({color:c,roughness:.75,...o}),mats={};
const M_=(c,o)=>mats[c+JSON.stringify(o||0)]??=std(c,o);
const moon=new T.Mesh(new T.IcosahedronGeometry(16,1),new T.MeshBasicMaterial({color:0xcdb09c,fog:false}));moon.scale.set(1.3,1,.9);moon.position.set(-1260,1170,-1680);moon.scale.multiplyScalar(3);scene.add(moon);

const halo=new T.Mesh(new T.SphereGeometry(75,48,32),new T.ShaderMaterial({side:T.BackSide,transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{sd:{value:new T.Vector3()}},vertexShader:'varying vec3 n,w;void main(){n=normalize(position);w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec3 n,w;uniform vec3 sd;void main(){float k=abs(dot(normalize(w-cameraPosition),n));gl_FragColor=vec4(mix(vec3(.25,.4,.75),vec3(1.,.5,.25),smoothstep(-.1,.5,dot(n,sd))),pow(k/.52,3.2)*.75*smoothstep(-.35,.35,dot(n,sd)));}'}));halo.visible=false;scene.add(halo);
const ntex=(()=>{const s=256,a=new Uint8Array(s*s),w=(x,y,p)=>{const i=floor(x),j=floor(y),f=ss(0,1,x-i),g=ss(0,1,y-j),q=(u,v)=>hash((u%p+p)%p+p*31,(v%p+p)%p);return lerp(lerp(q(i,j),q(i+1,j),f),lerp(q(i,j+1),q(i+1,j+1),f),g)};
 for(let y=0;y<s;y++)for(let x=0;x<s;x++){let v=0,am=.5;for(let p=8;p<=128;p*=2){v+=am*w(x*p/s,y*p/s,p);am*=.55}a[y*s+x]=clamp(v*255,0,255)}
 const t=new T.DataTexture(a,s,s,T.RedFormat);t.wrapS=t.wrapT=T.RepeatWrapping;t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=4;t.needsUpdate=true;return t})();
const groundU={uD:{value:null},uN:{value:ntex},uR:{value:91},uF:{value:63},uS:{value:0},uC:{value:SOIL.map(q=>new T.Vector3(...q.c))}};let groundM;
{ // hex lines and soil colours are drawn by the ground's own shader
 groundM=std(0xffffff,{roughness:.95});groundM.onBeforeCompile=s=>{Object.assign(s.uniforms,groundU);
  s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec2 bc;varying vec2 vB;varying vec3 vW;').replace('#include <begin_vertex>','#include <begin_vertex>\nvW=position;vB=bc;');
  s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
  varying vec3 vW;varying vec2 vB;uniform samplerCube uD;uniform sampler2D uN;uniform float uR,uF,uS;uniform vec3 uC[5];float gD,gH;
  float dA(vec3 d){vec3 a=abs(d);d/=max(a.x,max(a.y,a.z));return textureCube(uD,atan(d)*1.2732395).r;}
  float tri(vec3 w,float s){return texture2D(uN,vW.yz/s).r*w.x+texture2D(uN,vW.xz/s).r*w.y+texture2D(uN,vW.xy/s).r*w.z;}`)
  .replace('#include <map_fragment>',`vec3 gd=normalize(vW),tw=pow(abs(gd),vec3(6.));tw/=tw.x+tw.y+tw.z;float n1=tri(tw,9.),n2=tri(tw,1.7),n3=tri(tw,61.),dd=dA(gd);
  gD=smoothstep(.02,.3,dd+(n2-.5)*.1*step(.01,dd));gH=tri(tw,2.6)*.065*gD;
  float sh=(1.-gd.y)*.5+(n3-.5)*.05,w=.012;vec3 du=uC[0];${SOIL.slice(0,4).map((s,i)=>`du=mix(du,uC[${i+1}],smoothstep(${s.upto.toFixed(3)}-w*${i?'1.':'.4'},${s.upto.toFixed(3)}+w*${i?'1.':'.4'},sh));`).join('')}
  du*=(.7+.5*n1+.22*n2)*mix(.72,1.06,smoothstep(.1,.85,dd));
  float ve=smoothstep(.035,.0,abs(n1-.5));vec3 cl=mix(vec3(.075,.085,.125),vec3(.15,.165,.22),n3*.6+n2*.4)+ve*vec3(.13,.2,.27);
  vec3 b=vec3(vB,uF-vB.x-vB.y),r=floor(b+.5),df=abs(r-b);if(r.x+r.y+r.z!=uF){if(df.x>=df.y&&df.x>=df.z)r.x=uF-r.y-r.z;else if(df.y>=df.z)r.y=uF-r.x-r.z;else r.z=uF-r.x-r.y;}b-=r;
  float hx=max(abs(b.x-b.y),max(abs(b.y-b.z),abs(b.z-b.x))),fw=fwidth(vB.x)*2.+.0001,cd=length(vW-cameraPosition),ln=smoothstep(1.-.035-fw,1.-.01,hx)*(1.-smoothstep(16.,42.,cd))*(1.-uS);
  du*=1.-.3*ln;cl=mix(cl,vec3(.12,.42,.75),ln*.75);
  float up2=length(vW)-uR;du=mix(du,du*vec3(.62,.55,.6),smoothstep(-.6,-4.,up2)*.6);du=mix(du,du*1.25+.03,smoothstep(2.,9.,up2)*.6);
  diffuseColor.rgb=mix(cl,du,gD);`)
  .replace('#include <roughnessmap_fragment>','float roughnessFactor=mix(.3+n2*.15,.97,gD);')
  .replace('#include <normal_fragment_maps>',`{float e=.19/uR;float fd=1.-smoothstep(25.,60.,cd);vec3 t1=normalize(cross(gd,abs(gd.y)<.9?vec3(0.,1.,0.):vec3(1.,0.,0.))),t2=cross(gd,t1);
  vec3 g=((dA(gd+t1*e)-dA(gd-t1*e))*t1+(dA(gd+t2*e)-dA(gd-t2*e))*t2)*.9;normal=normalize(normal-(viewMatrix*vec4(g,0.)).xyz*fd);
  vec3 sx=dFdx(vViewPosition),sy=dFdy(vViewPosition),r1=cross(sy,normal),r2=cross(normal,sx);float dt=dot(sx,r1);vec3 gg=sign(dt)*(dFdx(gH)*r1+dFdy(gH)*r2);normal=normalize(mix(normal,normalize(abs(dt)*normal+gg),fd));}`)}}
// a triangular patch of ground: face f of the icosahedron, corner (i,j) of a K-step grid, up or down triangle, cut S times
const PA=V(),PB=V(),PC=V(),PD=V();
function patch(f,i,j,down,K,S){const t=ICO[f],v=[],n=[],bc=[],ix=[],e=1.1/PR,pos=(p,o)=>wpos(p,H(p),o);
 for(let a=0;a<=S;a++)for(let b=0;b<=S-a;b++){let x=a/S,y=b/S;if(down){x=1-x;y=1-y;}const u=(i+x)/K,w=(j+y)/K;PA.set(0,0,0).addScaledVector(t.a,u).addScaledVector(t.b,w).addScaledVector(t.c,1-u-w).normalize();pos(PA,PB);v.push(PB.x,PB.y,PB.z);bc.push(u*F,w*F);
  const T1=flat(V(1,.3,.1),PA),T2=V().crossVectors(PA,T1),g=(d,s)=>pos(PC.copy(PA).addScaledVector(d,s).normalize(),V());const A1=g(T1,e).sub(g(T1,-e)),B1=g(T2,e).sub(g(T2,-e));A1.cross(B1).normalize();if(A1.dot(PA)<0)A1.negate();n.push(A1.x,A1.y,A1.z)}
 const id=(a,b)=>a*(S+1)-a*(a-1)/2+b;for(let a=0;a<S;a++)for(let b=0;b<S-a;b++){ix.push(id(a,b),id(a+1,b),id(a,b+1));if(b<S-a-1)ix.push(id(a+1,b),id(a+1,b+1),id(a,b+1))}
 const q=k=>V(v[k*3],v[k*3+1],v[k*3+2]);if(q(ix[1]).sub(q(ix[0])).cross(q(ix[2]).sub(q(ix[0]))).dot(q(ix[0]))<0)for(let k=0;k<ix.length;k+=3)[ix[k+1],ix[k+2]]=[ix[k+2],ix[k+1]];
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setAttribute('normal',new T.Float32BufferAttribute(n,3));g.setAttribute('bc',new T.Float32BufferAttribute(bc,2));g.setIndex(ix);const m=new T.Mesh(g,groundM);m.receiveShadow=true;return m}
const coarseG=new T.Group(),nearG=new T.Group();scene.add(coarseG,nearG);let chunks=[],dtex=null;const sc={p:V(0,-1,0),sp:null,todo:[]};
// near the player the ground is fine; the rest of the planet is a coarse shell sunk a little below it
function scatter(force,space=false){const moved=force||sc.sp!==space||(!space&&dist(sc.p,P.p)>9);if(moved){sc.sp=space;sc.p.copy(P.p);coarseG.scale.setScalar(space?1:1-(1.1+PR/160)/PR);nearG.visible=!space;groundU.uS.value=space?1:0;
  for(const m of rockM){let c=0;for(const r of m.list)if(space||dist(r.p,P.p)<140)m.setMatrixAt(c++,r.m);m.count=c;m.instanceMatrix.needsUpdate=true}
  flags.forEach(g=>g.visible=space?g.f.visible:dist(g.p,P.p)<140);
  if(!space){for(const c of chunks){c.d=dist(c.p,P.p);if(c.m&&c.d>150){nearG.remove(c.m);c.m.geometry.dispose();c.m=null}}sc.todo=chunks.filter(c=>!c.m&&c.d<112).sort((a,b)=>b.d-a.d)}}
 if(space)return;let n=force?999:2;while(n-->0&&sc.todo.length){const c=sc.todo.pop();if(!c.m){c.m=patch(c.f,c.i,c.j,c.down,c.K,16);nearG.add(c.m)}}}
const rockGeo=v=>{const g=new T.IcosahedronGeometry(1,2),p=g.attributes.position;for(let i=0;i<p.count;i++){const a=p.getX(i),b=p.getY(i),c=p.getZ(i),k=.72+.5*noise(a*1.6+v*9,b*1.6+c*1.3+v)+.12*noise(a*5+v,c*5+b*5);p.setXYZ(i,a*k,b*k*(v===2?1.7:.85),c*k)}g.computeVertexNormals();return g};
let rockM=[],flags=[],relics=[];const rockMat=std(0x8c4a35,{flatShading:true,roughness:.95}),pebMat=std(0x7a3f2e,{flatShading:true}),rockG=[rockGeo(0),rockGeo(1),rockGeo(2),new T.IcosahedronGeometry(1,0)];
async function dress(beat){
 for(const m of rockM){scene.remove(m);m.dispose()}for(const g of[...flags,...relics])scene.remove(g);for(const m of[...coarseG.children,...nearG.children])m.geometry.dispose();coarseG.clear();nearG.clear();
 groundU.uR.value=PR;groundU.uF.value=F;halo.scale.setScalar(PR/64);camp.position.y=PR;for(let f=0;f<6;f++)dirty[f]=0;
 dtex?.dispose();dtex=new T.CubeTexture([0,1,2,3,4,5].map(f=>new T.DataTexture(dust.subarray(f*N*N,(f+1)*N*N),N,N,T.RedFormat)));dtex.format=T.RedFormat;dtex.magFilter=dtex.minFilter=T.LinearFilter;dtex.generateMipmaps=false;dtex.unpackAlignment=1;dtex.colorSpace=T.NoColorSpace;dtex.needsUpdate=true;groundU.uD.value=dtex;
 const S=PR<100?40:PR<200?52:60;for(let f=0;f<20;f++){coarseG.add(patch(f,0,0,false,1,S));if(!await beat(.88+.1*f/20))return}
 chunks=[];const K=round(PR*1.107/24);for(let f=0;f<20;f++)for(let i=0;i<K;i++)for(let j=0;j<K-i;j++)for(const down of[false,true]){if(down&&i+j>K-2)continue;const t=ICO[f],a=(i+(down?.667:.333))/K,b=(j+(down?.667:.333))/K;chunks.push({f,i,j,down,K,p:V().addScaledVector(t.a,a).addScaledVector(t.b,b).addScaledVector(t.c,1-a-b).normalize(),m:null,d:0})}
 const o=new T.Object3D();ROCKS.forEach((r,i)=>{const f=frame(r.p);place(o,r.p,H(r.p)+r.s*.2,f.e.applyAxisAngle(f.u,i*2),f.u);o.scale.setScalar(r.s*1.08);o.updateMatrix();r.m=o.matrix.clone()});
 const peb=[];for(let i=0;i<min(2600,PR*PR/18);i++){let p;do p=rdir(rnd);while(bd(p)<16);const s=.1+rnd()*rnd()*.4;wpos(p,H(p)+s*.1,o.position);o.rotation.set(i,i*2,i*3);o.scale.set(s,s*.8,s);o.updateMatrix();peb.push({p,m:o.matrix.clone()})}
 rockM=[0,1,2,3].map(v=>{const l=v<3?ROCKS.filter((_,i)=>i%3===v):peb,m=new T.InstancedMesh(rockG[v],v<3?rockMat:pebMat,l.length);m.list=l;m.count=0;m.castShadow=true;m.receiveShadow=v<3;m.frustumCulled=false;scene.add(m);return m});
 flags=SEC.map((h,i)=>{const g=new T.Group();let p=i?h.clone():fromLoc(12.5,-3);for(const o of rockB.get(p))if(dist(o.p,p)<o.s+1)p=off(o.p,toward(o.p,p),o.s+1);g.p=p;place(g,p,H(p),frame(p).e);mk(g,cyl(.05,.06,4.4,8),WHITE,0,2.2,0);const f=mk(g,box(1.5,.85,.04),BLUE,.8,3.85,0,{emissive:0x0b6fc4,emissiveIntensity:.5});g.f=f;f.visible=false;scene.add(g);return g});
 relics=FINDS.map((f,i)=>{const g=new T.Group(),p=RELIC[i],m=relicModel(i);m.scale.setScalar(1.5);g.add(m);place(g,p,H(p)-1.6,frame(p).e);scene.add(g);return g});sc.sp=null}
// send only the changed squares of dust to the graphics card
function upload(){const tp=dtex&&ren.properties.get(dtex);if(!tp?.__webglTexture)return;let on=false;const gl=ren.getContext();for(let f=0;f<6;f++){const q=dirty[f];if(!q)continue;if(!on){on=true;ren.state.activeTexture(gl.TEXTURE0);ren.state.bindTexture(gl.TEXTURE_CUBE_MAP,tp.__webglTexture);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);gl.pixelStorei(gl.UNPACK_ROW_LENGTH,N)}
  const[a,b,c,d]=q;gl.texSubImage2D(gl.TEXTURE_CUBE_MAP_POSITIVE_X+f,0,a,b,c-a+1,d-b+1,gl.RED,gl.UNSIGNED_BYTE,dust,(f*N+b)*N+a);dirty[f]=0}if(on){gl.pixelStorei(gl.UNPACK_ROW_LENGTH,0);ren.state.unbindTexture()}}
// the ring that flashes when a hex is finished
const hexM=Array.from({length:12},()=>{const m=new T.Mesh(new T.RingGeometry(.86,1,6).rotateX(-PI/2),new T.MeshBasicMaterial({color:0x9fdcff,transparent:true,depthWrite:false,side:T.DoubleSide}));m.visible=false;scene.add(m);return m});
function hexRing(m,h){const p=hexV(h),{u,e,n}=frame(p);let b=null,bd2=9;for(let i=0;i<12;i++){const q=off(p,mix3(e,cos(i*.524),n,sin(i*.524),u,0),HR*.75),g=hexAt(q.x,q.y,q.z);if(g!==h){const c=hexV(g),d=c.distanceTo(p);if(d<bd2){bd2=d;b=c}}}if(!b)return;const d=toward(p,b,u).applyAxisAngle(u,PI/6);place(m,p,H(p)+.12,V().crossVectors(u,d),groundUp(p,.9));m.scale.setScalar(bd2*PR/1.732)}

/* ---------- Model kit ---------- */
const mk=(g,geo,c,x=0,y=0,z=0,o)=>{const m=new T.Mesh(geo,typeof c==='number'?M_(c,o):c);m.position.set(x,y,z);m.castShadow=m.receiveShadow=true;g.add(m);return m};
const box=(a,b,c)=>new T.BoxGeometry(a,b,c),cyl=(a,b,h,n=20)=>new T.CylinderGeometry(a,b,h,n),sph=(r,...q)=>new T.SphereGeometry(r,24,16,...q),tor=(r,t)=>new T.TorusGeometry(r,t,10,28);
const WHITE=0xf4efe9,BLUE=0x2f8fe0,RUST=0xc9532a,DARK=0x33272e,STEEL=0x9aa0ab,YEL=0xf2b632,GLOW={emissive:0x7cc8ff,emissiveIntensity:1.6};
const wheel=(g,r,w,x,y,z)=>{const m=mk(g,cyl(r,r,w,18),DARK,x,y,z);m.rotation.z=PI/2;const h=mk(g,cyl(r*.5,r*.5,w+.04,12),STEEL,x,y,z);h.rotation.z=PI/2;return m};
// tools: business end at the origin, handle running along +z toward the hand
function toolModel(i){const g=new T.Group(),h=new T.Group();g.add(h);g.head=h;
 const rod=(r,l,c,z0=0)=>{const m=mk(g,cyl(r,r,l,12),c,0,.05,z0+l/2);m.rotation.x=PI/2;return m};
 const tufts=(w,d,n,c,y)=>{for(let k=0;k<n;k++)mk(h,box(w/n*.8,.13,d),k%2?c:WHITE,-w/2+w/n*(k+.5),y,0)};
 const glove=z=>{const a=mk(g,sph(.085),WHITE,0,.04,z);a.scale.set(1,.9,1.3);const s=mk(g,cyl(.075,.1,.5,14),WHITE,.03,-.02,z+.3);s.rotation.x=PI/2;const b=mk(g,tor(.085,.02),BLUE,.02,.01,z+.14)};
 if(i===0){rod(.022,.62,BLUE);mk(h,box(.09,.035,.24),BLUE,0,.05,0);for(let r=0;r<5;r++)for(let c=0;c<3;c++)mk(h,box(.022,.075,.034),r%2?0x7cc8ff:WHITE,-.029+c*.029,0,-.09+r*.045);glove(.48)}
 if(i===1){mk(h,box(.34,.07,.17),RUST,0,.08,0);tufts(.34,.15,9,YEL,0);rod(.03,.5,RUST);glove(.42)}
 if(i===2||i===3){const w=i===2?.95:1.7;mk(h,box(w,.09,.16),i===2?RUST:BLUE,0,.13,0);tufts(w,.13,i===2?14:24,i===2?YEL:0x7cc8ff,.03);rod(.028,2.9,i===2?0xd9b07c:STEEL);glove(2.25)}
 if(i===4){const c=mk(h,cyl(.11,.24,.42,20),BLUE,0,.05,.1);c.rotation.x=-PI/2;mk(h,tor(.235,.03),DARK,0,.05,-.1);rod(.06,1,STEEL,.2);const t=rod(.075,.5,DARK,1);glove(.85)}
 if(i===5){mk(h,cyl(.95,1,.16,36),BLUE,0,.2,0);mk(h,tor(.97,.06),WHITE,0,.14,0).rotation.x=PI/2;mk(h,cyl(.3,.4,.3,20),RUST,0,.42,0);const p=g.disc=new T.Group();h.add(p);for(let k=0;k<20;k++)mk(p,box(.12,.1,.12),k%2?YEL:WHITE,cos(k*.314)*.92,.06,sin(k*.314)*.92);rod(.035,2.9,STEEL);glove(2.25)}
 if(i===6){const c=mk(h,cyl(.09,.13,.7,18),YEL,0,.05,.15);c.rotation.x=PI/2;mk(h,tor(.1,.025),DARK,0,.05,-.2);mk(g,box(.3,.34,.42),RUST,0,.06,.62);const f=mk(g,cyl(.12,.12,.34,18),DARK,0,.08,.62);f.rotation.z=PI/2;mk(g,tor(.11,.025),DARK,0,.27,.7).rotation.y=PI/2;glove(.95)}
 if(i===7){mk(h,sph(.17),BLUE,0,.1,0);mk(h,tor(.175,.03),WHITE,0,.1,0).rotation.x=PI/2;mk(h,cyl(.05,.05,.08,12),YEL,0,.29,0);mk(h,sph(.05),0xffffff,0,.1,-.16,GLOW);glove(.2)}
 if(i===8){const b=rod(.07,1.3,WHITE,-.5);mk(h,cyl(.11,.09,.16,18),RUST,0,.05,-.52).rotation.x=PI/2;for(const z of[-.2,.1,.4])mk(g,tor(.085,.02),BLUE,0,.05,z);mk(g,box(.16,.26,.4),RUST,0,-.02,.72);const q=mk(g,cyl(.045,.045,.4,14),DARK,0,.2,.45);q.rotation.x=PI/2;glove(.9)}
 return g}
function carModel(i){const g=new T.Group(),sp=g.spin=[];if(cars4[i]){cars4[i](g,sp);return g}
 if(i===0){mk(g,box(1.7,.5,2.5),WHITE,0,.85,.1);mk(g,box(1.74,.16,2.54),RUST,0,.72,.1);mk(g,box(1.3,.75,.95),RUST,0,1.4,.85);mk(g,box(.75,.14,.7),DARK,0,1.18,-.15);mk(g,box(.75,.7,.14),DARK,0,1.5,.25);
  const s=mk(g,tor(.2,.035),DARK,0,1.5,-.65);s.rotation.x=-1;mk(g,cyl(.04,.04,.5,8),STEEL,0,1.28,-.82).rotation.x=.5;
  for(const x of[-.95,.95]){wheel(g,.45,.3,x,.45,.95);wheel(g,.36,.26,x,.36,-.75);const b=mk(g,cyl(.62,.7,.16,24),YEL,x*1.25,.14,-1.75);sp.push(b);for(let k=0;k<8;k++){const t=mk(b,box(.09,.12,.09),DARK,cos(k*.785)*.6,-.05,sin(k*.785)*.6)}mk(g,box(.12,.1,1),STEEL,x*1.1,.5,-1.4)}
  for(const x of[-.55,.55])mk(g,sph(.11),0xffffff,x,.95,-1.18,GLOW)}
 else{mk(g,box(3.2,.9,5.6),WHITE,0,1.7,.3);mk(g,box(3.26,.28,5.66),BLUE,0,1.42,.3);const t=mk(g,cyl(1.35,1.35,3.5,28),WHITE,0,2.9,1.2);t.rotation.x=PI/2;for(const z of[-.2,1.2,2.6]){const q=mk(g,tor(1.36,.07),BLUE,0,2.9,z)}
  mk(g,box(2.5,1.4,1.5),WHITE,0,2.75,-1.6);mk(g,box(2.3,.8,.1),0x18303f,0,2.95,-2.36,{roughness:.15,metalness:.3});mk(g,box(2.6,.12,1.7),BLUE,0,3.5,-1.6);
  for(const x of[-1.85,1.85])for(const z of[-1.5,.5,2.4])wheel(g,.85,.65,x,.85,z);
  mk(g,box(5.5,.6,.9),RUST,0,.55,-3.7);mk(g,box(5.6,.18,1.1),DARK,0,.2,-3.7);const r=mk(g,cyl(.32,.32,5.4,14),YEL,0,.36,-4.15);r.rotation.z=PI/2;for(const x of[-1.1,1.1]){mk(g,box(.25,.25,1.6),STEEL,x,1.05,-3);mk(g,sph(.17),0xffffff,x,3.62,-2.3,GLOW)}
  const b=mk(g,cyl(.14,.14,.25,12),YEL,.9,3.7,-1.2,{emissive:0xf2b632,emissiveIntensity:1})}
 return g}
const cars4=[null,
 g=>{mk(g,box(1.5,.35,2.7),RUST,0,.75,0);mk(g,box(1.35,.5,1),WHITE,0,1.05,.8);mk(g,box(1.2,.35,.75),DARK,0,1.42,.85);mk(g,box(.5,.5,.12),DARK,0,1.2,.22);const s=mk(g,tor(.18,.03),DARK,0,1.25,-.45);s.rotation.x=-1;for(const x of[-.65,.65]){for(const z of[-.5,.35]){const b=mk(g,cyl(.04,.04,1.1,8),STEEL,x,1.45,z)}mk(g,box(.07,.07,1),STEEL,x,2,-.08)}mk(g,box(1.4,.06,1),WHITE,0,2.05,-.08);for(const x of[-.95,.95]){wheel(g,.5,.34,x,.5,1);wheel(g,.5,.34,x,.5,-1)}mk(g,box(1.9,.2,.35),BLUE,0,.35,-1.75);const r=mk(g,cyl(.16,.16,3,12),YEL,0,.18,-1.95);r.rotation.z=PI/2;for(const x of[-.45,.45])mk(g,sph(.13),0xffffff,x,.85,-1.38,GLOW)},
 (g,sp)=>{mk(g,box(2,.6,3.2),BLUE,0,1.05,.2);mk(g,box(2.04,.16,3.24),WHITE,0,.82,.2);mk(g,cyl(.85,.85,1.7,22),WHITE,0,1.75,.9).rotation.z=PI/2;mk(g,box(1.5,1,1.1),WHITE,0,1.75,-.75);mk(g,box(1.35,.55,.08),0x18303f,0,1.9,-1.32,{roughness:.15,metalness:.3});for(const x of[-1.25,1.25]){wheel(g,.62,.45,x,.62,1.3);wheel(g,.62,.45,x,.62,-.9);const a=mk(g,box(1.9,.16,.2),STEEL,x*1.2,.75,-2.1);a.rotation.y=x>0?.35:-.35;const b=mk(g,cyl(1.05,1.15,.18,26),YEL,x*1.15,.16,-2.6);sp.push(b);for(let k=0;k<10;k++)mk(b,box(.13,.14,.13),DARK,cos(k*.628)*1.02,-.05,sin(k*.628)*1.02);mk(g,cyl(.06,.06,.7,8),STEEL,x*1.15,.5,-2.6);mk(g,sph(.13),0xffffff,x*.55,1.15,-1.45,GLOW)}},
 (g,sp)=>{mk(g,box(2.6,1,3.4),YEL,0,1.7,1);mk(g,box(2.64,.2,3.44),DARK,0,1.35,1);mk(g,box(1.9,1.3,1.5),WHITE,0,2.8,.1);mk(g,box(1.7,.75,.08),0x18303f,0,2.95,-.68,{roughness:.15,metalness:.3});mk(g,box(2.1,.12,1.7),RUST,0,3.5,.1);mk(g,cyl(.14,.14,1.1,10),DARK,.8,2.7,2.1);for(const x of[-1.55,1.55]){wheel(g,1.05,.6,x,1.05,1.9);mk(g,box(.3,.35,3),YEL,x*2.05,1.25,-1.6);mk(g,box(1.9,.3,.3),YEL,x*1.45,1.25,-.2)}const d=mk(g,cyl(1.25,1.25,5.2,30),RUST,0,1.25,-2.7);d.rotation.z=PI/2;sp.push(d);d.roll=1;for(let k=0;k<14;k++){const a=k*.449;for(let j=0;j<6;j++)mk(d,box(.12,.5,.12),k%2?WHITE:DARK,cos(a)*1.27,(-2.5+j+(k%2)*.4)*.86,sin(a)*1.27)}},
 null,
 (g,sp)=>{const b=mk(g,sph(1.9),RUST,0,2.7,0);b.scale.set(1.15,.62,1);mk(g,sph(1.95,0,6.3,0,1.2),WHITE,0,2.75,.15).scale.set(1.1,.7,.95);for(const x of[-.55,.55]){mk(g,cyl(.09,.09,.9,8),STEEL,x,3.9,-1.1);mk(g,sph(.3),0xffffff,x,4.4,-1.15);mk(g,sph(.15),DARK,x,4.44,-1.4)}g.legs=[];for(const s of[-1,1])for(let k=0;k<3;k++){const l=new T.Group();l.position.set(s*1.7,2.5,-1.1+k*1.15);l.s=s;g.add(l);const a=mk(l,cyl(.16,.2,1.9,10),RUST,s*.75,.35,0);a.rotation.z=-s*1.15;const c=mk(l,cyl(.09,.17,2.9,10),DARK,s*1.75,-.8,0);c.rotation.z=s*.16;mk(l,sph(.24),YEL,s*1.6,.65,0);mk(l,cyl(.3,.36,.16,14),STEEL,s*1.98,-2.35,0);g.legs.push(l)}for(const s of[-1,1]){const a=mk(g,cyl(.16,.2,2,10),RUST,s*1.5,1.9,-2);a.rotation.x=1.1;const d=mk(g,cyl(1.7,1.8,.2,28),BLUE,s*2.1,.2,-3.2);sp.push(d);for(let k=0;k<12;k++)mk(d,box(.16,.16,.16),WHITE,cos(k*.524)*1.62,-.06,sin(k*.524)*1.62)}},
 (g,sp)=>{const b=mk(g,sph(1.6),WHITE,0,1.5,0);b.scale.set(1.25,.55,2.1);const c=mk(g,sph(.95),0x18303f,0,2.1,-.9,{roughness:.1,metalness:.4});c.scale.set(.95,.75,1.3);mk(g,box(6.4,.16,1.5),BLUE,0,1.35,.5);for(const x of[-3,3]){mk(g,box(.14,1.2,1.3),RUST,x,1.75,.9);const e=mk(g,cyl(.75,.85,.5,24),DARK,x,1.05,.4);const f=mk(g,cyl(.6,.6,.52,20),0xffffff,x,1.03,.4,GLOW);sp.push(f)}mk(g,cyl(.5,.35,1,18),DARK,0,1.6,3.2).rotation.x=PI/2;const r=mk(g,box(6.6,.2,.7),YEL,0,.55,-2.5);for(let k=0;k<9;k++)mk(g,cyl(.18,.4,.6,12),STEEL,-2.9+k*.72,.25,-2.6);mk(g,box(.3,.8,.3),STEEL,0,1,-2.4);mk(g,box(.16,1.3,1),RUST,0,2.6,2.2)},
 (g,sp)=>{mk(g,box(7,3,10),RUST,0,4.2,1.5);mk(g,box(7.1,.4,10.1),DARK,0,3.1,1.5);mk(g,box(6,2,6.5),WHITE,0,6.6,2.6);for(const z of[0,2.4,4.8]){const t=mk(g,cyl(.9,1.1,2.4,20),STEEL,-1.8,8.4,z);mk(g,cyl(.9,1.1,2.4,20),STEEL,1.8,8.4,z);mk(g,tor(.95,.12),BLUE,-1.8,9.5,z).rotation.x=PI/2;mk(g,tor(.95,.12),BLUE,1.8,9.5,z).rotation.x=PI/2}mk(g,box(3.4,1.9,2.4),WHITE,0,6.6,-2.6);mk(g,box(3.2,1,.1),0x18303f,0,6.8,-3.82,{roughness:.15,metalness:.3});for(const x of[-3.9,3.9]){mk(g,box(1.8,2.2,10.6),DARK,x,1.4,1.5);for(let k=0;k<5;k++)wheel(g,.95,1.9,x,1.1,-2.4+k*1.95);for(let k=0;k<9;k++)mk(g,box(1.95,.16,.5),STEEL,x,2.55,-3.2+k*1.15)}mk(g,box(10.4,1.6,1.8),YEL,0,1.5,-6.6);mk(g,box(10.6,.3,2.2),DARK,0,.7,-6.6);const r=mk(g,cyl(.85,.85,10,20),WHITE,0,.9,-7.9);r.rotation.z=PI/2;r.roll=1;sp.push(r);for(let k=0;k<8;k++)for(let j=0;j<14;j++)mk(r,box(.2,.24,.2),k%2?RUST:DARK,cos(k*.785)*.88,(-6.8+j+(k%2)*.4)*.69,sin(k*.785)*.88);for(const x of[-2.6,2.6]){mk(g,box(.8,.8,3.4),STEEL,x,2.6,-4.6);mk(g,sph(.4),0xffffff,x,5,-3.6,GLOW)}for(let k=0;k<3;k++)mk(g,cyl(.18,.18,.35,12),YEL,-1.2+k*1.2,7.75,-2.6,{emissive:0xf2b632,emissiveIntensity:1})}];
function machModel(k){if(!k)return hopModel();const g=new T.Group(),hot=(c,i=2)=>new T.MeshStandardMaterial({color:c,emissive:c,emissiveIntensity:i}),leg=(w,h)=>{for(const x of[-w,w])for(const z of[-w,w])mk(g,box(.16,h,.16),STEEL,x,h/2,z)};mk(g,cyl(1.95,2.1,.24,28),0x565b6b,0,.1,0);
 if(k===1){mk(g,cyl(1.35,1.65,2.1,24),RUST,0,1.25,0);mk(g,cyl(.4,1.35,.8,24),RUST,0,2.7,0);mk(g,cyl(.34,.4,1.3,16),DARK,0,3.6,0);const f=mk(g,box(.95,.75,.2),hot(0xff7a2c),0,.8,1.5);mk(g,tor(1.5,.09),WHITE,0,1.75,0).rotation.x=PI/2;g.work=b=>f.material.emissiveIntensity=.4+b*2.6}
 if(k===2){const c=mk(g,cyl(1.3,.95,1.5,24),DARK,0,1.5,0);mk(g,tor(1.3,.13),STEEL,0,2.25,0).rotation.x=PI/2;const f=mk(g,cyl(1.15,1.15,.08,24),hot(0xffb03c),0,2.24,0);for(const x of[-1.5,1.5]){mk(g,box(.3,3.4,.5),BLUE,x,1.8,0)}mk(g,box(3.4,.35,.6),BLUE,0,3.5,0);mk(g,cyl(.09,.09,1.1,8),STEEL,0,2.9,0);g.work=b=>f.material.emissiveIntensity=.3+b*3}
 if(k===3){for(const x of[-.75,.75]){mk(g,cyl(.65,.65,2.3,22),WHITE,x,1.45,0);mk(g,sph(.65,0,6.3,0,1.57),WHITE,x,2.6,0);mk(g,tor(.66,.07),BLUE,x,2.1,0).rotation.x=PI/2}const f=mk(g,box(.5,1.5,.1),hot(0x3fa8ff,1),0,1.5,.62);mk(g,tor(.5,.09),STEEL,0,2.9,0);g.work=b=>f.material.emissiveIntensity=.3+b*2}
 if(k===4){mk(g,box(2.6,1.1,2.2),WHITE,0,.8,0);mk(g,box(2.7,.16,2.3),BLUE,0,1.4,0);const a=new T.Group();a.position.set(0,1.5,0);g.add(a);mk(a,cyl(.35,.45,.4,16),RUST,0,.2,0);const b=mk(a,box(.22,1.4,.22),RUST,0,.95,0);b.rotation.x=.4;const c=mk(a,box(.18,1.2,.18),YEL,0,1.75,.65);c.rotation.x=1.5;mk(a,box(.4,.3,.3),DARK,0,1.65,1.25);const f=mk(g,box(.5,.2,.1),hot(0x7cff9a,1),.8,1,1.12);g.work=(q,dt)=>{a.rotation.y+=q*dt*2.6;f.material.emissiveIntensity=.2+q*2}}
 if(k===5){mk(g,box(3,1.7,2.6),RUST,0,1.05,0);mk(g,box(3.1,.18,2.7),WHITE,0,1.95,0);const c=mk(g,cyl(.75,.75,2.4,24),STEEL,0,2.6,0);c.rotation.z=PI/2;const w=[-1,1].map(s=>{const q=mk(g,cyl(.9,.9,.2,8),YEL,s*1.3,2.6,0);q.rotation.z=PI/2;return q});const f=mk(g,box(1.6,.5,.1),hot(0xff9a3c),0,1,1.32);mk(g,cyl(.2,.24,1.5,12),DARK,-1,2.9,-1);g.work=(b,dt)=>{w.forEach(q=>q.rotation.x+=b*dt*4);f.material.emissiveIntensity=.3+b*2}}
 if(k===6){leg(1.5,1.6);mk(g,box(3.3,.3,3.3),STEEL,0,1.6,0);mk(g,cyl(.75,.85,3.2,24),WHITE,.35,3.4,0);mk(g,new T.ConeGeometry(.75,1.3,24),RUST,.35,5.65,0);for(let i=0;i<3;i++){const a=i*2.09,q=mk(g,box(.1,1,.8),RUST,.35+sin(a)*.95,2.3,cos(a)*.95);q.rotation.y=a}mk(g,sph(.24),0x24465c,.35,4.2,.62);mk(g,box(.35,5,.35),BLUE,-1.25,4.1,0);mk(g,box(1,.2,.25),BLUE,-.8,5.6,0);const f=mk(g,cyl(.5,.62,.2,18),hot(0xff9a3c),.35,1.85,0);g.work=b=>f.material.emissiveIntensity=.2+b*3}
 return g}
function botModel(big){const g=new T.Group();mk(g,cyl(.52,.56,.24,28),WHITE,0,.22,0);mk(g,cyl(.57,.57,.07,28),big?RUST:BLUE,0,.17,0);mk(g,cyl(.24,.3,.1,20),DARK,0,.38,.1);
 for(const x of[-.15,.15]){mk(g,sph(.085),0xffffff,x,.42,-.32);mk(g,sph(.045),DARK,x,.43,-.39)}
 const a=mk(g,cyl(.012,.012,.36,6),STEEL,.2,.52,.25);mk(g,sph(.04),RUST,.2,.71,.25,{emissive:0xff5522,emissiveIntensity:1});g.spin=[];for(const x of[-.42,.42]){const b=mk(g,cyl(.2,.24,.05,12),YEL,x,.05,-.38);mk(b,box(.5,.03,.05),DARK);mk(b,box(.05,.03,.5),DARK);g.spin.push(b)}
 if(big){mk(g,cyl(.3,.4,.4,20),RUST,0,.55,.1);mk(g,cyl(.06,.06,.5,10),STEEL,-.2,.85,.2);g.scale.setScalar(6)}return g}
function hopModel(){const g=new T.Group();mk(g,cyl(1.15,.45,.95,4),BLUE,0,1.45,0).rotation.y=PI/4;mk(g,cyl(1.22,1.22,.12,4),WHITE,0,1.95,0).rotation.y=PI/4;mk(g,cyl(1,1,.02,4),DARK,0,2.02,0).rotation.y=PI/4;
 for(const x of[-.6,.6])for(const z of[-.6,.6])mk(g,box(.12,1.5,.12),STEEL,x,.75,z);mk(g,box(.7,.5,.7),WHITE,0,.9,0);mk(g,cyl(.03,.03,2,6),STEEL,.75,2.6,.75);mk(g,sph(.12),0xffffff,.75,3.6,.75,GLOW);return g}
const relicModel=i=>{const g=new T.Group();
 [()=>{mk(g,cyl(.13,.13,.45),WHITE,0,.4,0);const f=mk(g,cyl(.13,.12,.35),WHITE,0,.16,-.14);f.rotation.x=PI/2;mk(g,cyl(.135,.135,.07),RUST,0,.55,0)},()=>{wheel(g,.4,.3,0,.4,0)},()=>mk(g,sph(.2),0xffffff,0,.2,0),()=>{const m=mk(g,box(.22,.1,.6),DARK,0,.2,0);for(let k=0;k<6;k++)mk(g,box(.05,.04,.05),k?STEEL:RUST,k%2?.05:-.05,.26,-.2+k*.07)},
 ()=>{mk(g,sph(.28),YEL,0,.25,.05);mk(g,sph(.18),YEL,0,.58,-.1);mk(g,box(.14,.05,.14),0xe8742c,0,.56,-.3)},()=>{mk(g,cyl(.17,.24,.45),BLUE,0,.25,0);mk(g,sph(.15),0xf0b898,0,.55,0);mk(g,new T.ConeGeometry(.17,.42,16),RUST,0,.84,0);mk(g,sph(.12),WHITE,0,.46,-.1)},
 ()=>{mk(g,sph(.28),WHITE,0,.3,0);mk(g,sph(.05),BLUE,0,.6,0);mk(g,tor(.15,.03),BLUE,.3,.32,0);mk(g,cyl(.03,.06,.32),WHITE,-.35,.38,0).rotation.z=.8},()=>{mk(g,box(.6,.05,.6),0xe8642c,0,.03,0);mk(g,new T.ConeGeometry(.23,.8,20),0xe8642c,0,.44,0);mk(g,cyl(.11,.15,.14),WHITE,0,.48,0)},
 ()=>{mk(g,sph(.17),WHITE,0,.25,0).scale.y=1.4;mk(g,sph(.1),WHITE,0,.62,0);mk(g,cyl(.075,.075,.04),RUST,0,.52,0)},()=>{mk(g,cyl(.02,.02,1),STEEL,0,.5,0);mk(g,box(.45,.28,.02),BLUE,.23,.84,0);mk(g,box(.12,.12,.03),WHITE,.23,.84,0)},
 ()=>{const o={metalness:.8,roughness:.25};mk(g,cyl(.03,.03,.7),YEL,0,.6,0,o);mk(g,sph(.25,0,6.3,0,1.57),YEL,0,.1,0,o)},()=>{mk(g,cyl(.24,.28,.14),RUST,0,.07,0);mk(g,sph(.25),new T.MeshStandardMaterial({color:0xcfeaff,transparent:true,opacity:.45,roughness:.05}),0,.34,0);mk(g,sph(.11),BLUE,0,.32,0)}][i]();return g};

/* ---------- Shop pictures, taken with the same models ---------- */
const pics={};{ren.setPixelRatio(1);ren.setSize(280,160,false);const s=new T.Scene();s.background=new T.Color(0xf2c3a4);s.add(new T.HemisphereLight(0xffffff,0xd08a66,2.2));const l=new T.DirectionalLight(0xffffff,2.6);l.position.set(3,5,4);s.add(l);const c=new T.PerspectiveCamera(28,1.75,.05,100);
 const snap=(k,m,dir)=>{s.add(m);m.updateMatrixWorld(true);const b=new T.Box3().setFromObject(m),q=b.getBoundingSphere(new T.Sphere());c.position.copy(q.center).addScaledVector(new T.Vector3(...dir).normalize(),q.radius*(k[0]==='t'?3.1:3.7));c.lookAt(q.center);ren.render(s,c);pics[k]=$('view').toDataURL('image/jpeg',.85);s.remove(m)};
 TOOLS.forEach((t,i)=>{const m=toolModel(i);snap('t'+i,m,[1.6,1.1,-.8])});CARS.forEach((t,i)=>snap('c'+i,carModel(i),[1.4,.9,-1.7]));snap('bot',botModel(),[.9,.8,-1.6]);snap('mop',botModel(1),[.9,.6,-1.6]);MACH.forEach((_,k)=>snap('m'+k,machModel(k),[1,.55,1.5]));fit()}

/* ---------- Base camp ---------- */
const mc=document.createElement('canvas');mc.width=256;mc.height=128;const mcx=mc.getContext('2d');
const beacon=[];
const signs=[];function sign(g,w,h,a,b,x,y,z){const c=document.createElement('canvas');c.width=1024;c.height=round(1024*h/w);const q=c.getContext('2d'),t=new T.CanvasTexture(c),H2=c.height;t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;
 const ink=()=>{q.fillStyle='#b4481f';q.fillRect(0,0,1024,H2);q.fillStyle='#fff';q.textAlign='center';q.textBaseline='middle';q.font=`700 ${H2*(b?.5:.66)}px "Barlow Condensed","Arial Narrow",sans-serif`;q.fillText(a,512,H2*(b?.36:.53),960);if(b){q.font=`600 ${H2*.24}px "Barlow Condensed","Arial Narrow",sans-serif`;q.fillText(b,512,H2*.77,960)}t.needsUpdate=true};ink();signs.push(ink);
 mk(g,box(w+.16,h+.16,.1),WHITE,x,y,z);const s=mk(g,new T.PlaneGeometry(w,h),new T.MeshStandardMaterial({map:t,roughness:.7}),x,y,z+.06);s.castShadow=false}
document.fonts?.load('700 40px "Barlow Condensed"').then(()=>signs.forEach(f=>f())).catch(()=>{});
const mapTex=new T.CanvasTexture(mc);mapTex.colorSpace=T.SRGBColorSpace;const trophies=[];
const camp=new T.Group();{const g=camp;scene.add(g);
 mk(g,cyl(10.6,10.9,.16,64),0x565b6b,0,-.02,0,{roughness:.6}).castShadow=false;const ring=mk(g,tor(3.9,.06),0xffffff,0,.08,0,GLOW);ring.rotation.x=PI/2;ring.castShadow=false;
 // depot chute
 mk(g,cyl(1.3,1.5,1.1,24),WHITE,0,.6,0);mk(g,cyl(1.75,1,.9,24),BLUE,0,1.55,0);mk(g,tor(1.75,.09),WHITE,0,2,0).rotation.x=PI/2;mk(g,cyl(1.6,1.6,.03,24),DARK,0,1.98,0);
 mk(g,cyl(.35,.35,9.4,16),WHITE,0,4.8,-1.6);mk(g,cyl(.42,.42,.3,16),RUST,0,9.4,-1.6);mk(g,cyl(.42,.42,.3,16),RUST,0,3,-1.6);
 sign(g,3.6,.95,'Sell dust here','Stand by the chute',0,3.75,-1.2);
 // the hall: 24 wall panels, three open doorways, windows, a dome you can stand on
 const glass=new T.MeshStandardMaterial({color:0x9fd4ff,transparent:true,opacity:.22,roughness:.05,side:T.DoubleSide,depthWrite:false});
 for(let k=0;k<24;k++){const a=(k+.5)*PI/12,p=new T.Group();p.position.set(sin(a)*HALL,0,cos(a)*HALL);p.rotation.y=a;g.add(p);const w=2.5;
  if([23,0,5,6,17,18].includes(k)){mk(p,box(w,.9,.4),WHITE,0,WALL-.45,0);mk(p,box(w,.14,.5),BLUE,0,WALL-.95,0);const side=[0,6,18].includes(k)?1:-1;mk(p,box(.3,WALL-.9,.6),RUST,side*1.12,(WALL-.9)/2,0)}
  else if([2,3,8,9,14,15,20,21].includes(k)){mk(p,box(w,1.3,.4),WHITE,0,.65,0);mk(p,box(w,.8,.4),WHITE,0,WALL-.4,0);mk(p,box(.16,1.95,.42),WHITE,-1.18,2.25,0);mk(p,box(.16,1.95,.42),WHITE,1.18,2.25,0);mk(p,box(2.3,1.9,.05),glass,0,2.25,0).castShadow=false}
  else mk(p,box(w,WALL,.4),WHITE,0,WALL/2,0);
  if(![23,0,5,6,17,18].includes(k))mk(p,box(w,.3,.46),RUST,0,.35,0)}
 const shell=new T.MeshStandardMaterial({color:WHITE,roughness:.6,side:T.DoubleSide}),dome=mk(g,sph(HALL+.4,0,6.3,.36,1.211),shell,0,WALL,0);dome.scale.y=3.6/(HALL+.4);
 const eye=mk(g,sph(HALL+.4,0,6.3,0,.36),glass,0,WALL,0);eye.scale.y=dome.scale.y;eye.castShadow=false;mk(g,tor(HALL+.3,.16),BLUE,0,WALL,0).rotation.x=PI/2;mk(g,tor(3.3,.12),BLUE,0,WALL+3.37,0).rotation.x=PI/2;
 sign(g,6,1.3,'Red Planet Sanitation','Depot and staff room. Please wipe your feet.',0,WALL+.75,HALL+.55);
 const bulb=new T.PointLight(0xffe2c0,34,15,1.2);bulb.position.set(0,5,1);g.add(bulb);for(let k=0;k<6;k++){const a=k*PI/3+PI/6,m=mk(g,box(1.7,.08,.22),0xffffff,sin(a)*6.6,5.9,cos(a)*6.6,GLOW);m.rotation.y=a;m.castShadow=false}
 // stations: each faces the chute
 for(const o of STN){const p=new T.Group();p.position.set(sin(o.a)*7.5,.06,cos(o.a)*7.5);p.rotation.y=o.a+PI;g.add(p);
  if(o.id==='shop'){mk(p,box(3,1,.8),RUST,0,.5,.35);mk(p,box(3.1,.09,.95),WHITE,0,1.04,.35);mk(p,box(.6,.42,.05),0x18303f,-.9,1.42,.3,{emissive:0x7cc8ff,emissiveIntensity:.5}).rotation.x=-.2;for(const y of[1.3,2])mk(p,box(2.9,.07,.45),STEEL,0,y,-.65);[[BLUE,.35],[YEL,.3],[WHITE,.4],[RUST,.32],[BLUE,.28],[YEL,.4]].forEach(([c,h],k)=>mk(p,box(.36,h,.34),c,-1.2+k*.48,(k%2?1.34:2.04)+h/2,-.65));const b=toolModel(2);b.scale.setScalar(.7);b.rotation.x=-PI/2+.12;b.position.set(1.7,2.2,-.2);p.add(b);sign(p,2.4,.5,'Supply shop','',0,2.95,-.7)}
  if(o.id==='map'){mk(p,cyl(.5,.7,.95,20),WHITE,0,.48,.1);const t=mk(p,box(3,1.6,.1),DARK,0,1.75,0);t.rotation.x=-.35;const m=mk(p,new T.PlaneGeometry(2.8,1.4),new T.MeshBasicMaterial({map:mapTex,transparent:true}),0,1.77,.06);m.rotation.x=-.35;m.castShadow=false;sign(p,2,.5,'Planet map','',0,2.95,-.45)}
  if(o.id==='brew'){mk(p,box(2.4,.95,.7),WHITE,0,.48,0);mk(p,box(2.5,.08,.8),BLUE,0,.98,0);mk(p,box(.7,.85,.5),RUST,-.4,1.45,0);mk(p,box(.5,.35,.3),DARK,-.4,1.4,.18);mk(p,cyl(.09,.08,.16,16),WHITE,-.4,1.3,.26);for(let k=0;k<4;k++){mk(p,cyl(.09,.08,.17,16),k%2?YEL:BLUE,.35+k*.21,1.1,.1);mk(p,tor(.05,.015),WHITE,.35+k*.21+.1,1.1,.1)}sign(p,1.7,.5,'Coffee','',0,2.6,-.3)}
  if(o.id==='bed'){mk(p,box(2.5,.35,1.2),WHITE,0,.3,0);mk(p,box(2.4,.2,1.1),0xf7f2ee,0,.55,0);mk(p,box(1.6,.14,1.16),BLUE,.38,.65,0);mk(p,box(.5,.16,.75),WHITE,-.88,.72,0);mk(p,box(.12,1,1.25),RUST,-1.25,.6,0);sign(p,1.7,.5,'Bunk','',0,2.6,-.4)}}
 // trophy shelf fills with the things you dig up
 {const p=new T.Group();p.position.set(0,.06,-8.3);g.add(p);for(const y of[.75,1.75])mk(p,box(3.9,.08,.6),STEEL,0,y,0);for(const x of[-1.95,1.95])mk(p,box(.1,2,.6),WHITE,x,1,0);sign(p,2.6,.5,'Lost property','',0,2.95,-.1);
  FINDS.forEach((_,i)=>{const m=relicModel(i);m.scale.setScalar(.75);m.position.set(-1.6+(i%6)*.64,i<6?.79:1.79,.05);p.add(m);trophies.push(m)})}
 // comms and solar
 mk(g,cyl(1.9,2.2,.5,20),0x565b6b,9,.25,-10);mk(g,cyl(.18,.3,5,12),STEEL,9,2.8,-10);const e=mk(g,sph(1.9,0,6.3,0,.95),new T.MeshStandardMaterial({color:WHITE,side:T.DoubleSide}),9,5.1,-10);e.rotation.x=-2.35;mk(g,cyl(.05,.05,1.6,8),STEEL,9,5.7,-9.3).rotation.x=.8;
 for(const z of[9,13]){const p=mk(g,box(4.6,.08,2.2),0x1f3f78,-13,1.5,z,{roughness:.2,metalness:.5});p.rotation.x=.5;mk(g,cyl(.08,.08,1.5,8),STEEL,-13,.75,z);for(let k=-2;k<3;k++){const q=mk(g,box(.04,.1,2.2),WHITE,-13+k*.92,1.5,z);q.rotation.x=.5}}
}
/* ---------- Particles ---------- */
const PN=700,pp=new Float32Array(PN*3),pa=new Float32Array(PN),pz=new Float32Array(PN),pv=Array.from({length:PN},()=>({x:0,y:0,z:0,l:0,m:1}));let pi=0;
const pg=new T.BufferGeometry();pg.setAttribute('position',new T.BufferAttribute(pp,3));pg.setAttribute('a',new T.BufferAttribute(pa,1));pg.setAttribute('s',new T.BufferAttribute(pz,1));
const pu={c:{value:new T.Color(.85,.42,.2)},h:{value:600}},pts=new T.Points(pg,new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:pu,vertexShader:'attribute float a,s;varying float v;uniform float h;void main(){v=a;vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=min(s*h/max(-p.z,.3),220.);}',fragmentShader:'varying float v;uniform vec3 c;void main(){float r=length(gl_PointCoord-.5);if(v<=0.||r>.5)discard;gl_FragColor=vec4(c,v*smoothstep(.5,.1,r));\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}'}));pts.frustumCulled=false;scene.add(pts);
// w: world point, v: world velocity
const puff=(w,v,s,l)=>{const k=pi=(pi+1)%PN;pp[k*3]=w.x;pp[k*3+1]=w.y;pp[k*3+2]=w.z;pz[k]=s;Object.assign(pv[k],{x:v.x,y:v.y,z:v.z,l,m:l})};
const mix3=(a,x,b,y,c,z)=>V(a.x*x+b.x*y+c.x*z,a.y*x+b.y*y+c.y*z,a.z*x+b.z*y+c.z*z);
const poof=(p,n,s=.5,sp=1)=>{const{u,e,n:m}=frame(p),w=wpos(p,H(p)+.1);for(let i=0;i<n;i++){const a=random()*6.283,q=random()*sp;puff(mix3(e,cos(a)*q*.4,m,sin(a)*q*.4,u,0).add(w),mix3(e,cos(a)*q,m,sin(a)*q,u,.5+random()*sp),s*(.5+random()),.5+random()*.7)}};

/* ---------- Sound ---------- */
let ac,brushG,windG,master;const vol=()=>+$('vol').value;
function audio(){if(ac){ac.resume?.();return}try{ac=new(window.AudioContext||webkitAudioContext)();master=ac.createGain();master.gain.value=vol();master.connect(ac.destination);
 const b=ac.createBuffer(1,ac.sampleRate*2,ac.sampleRate),d=b.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=random()*2-1;
 const lay=(type,f,q)=>{const s=ac.createBufferSource();s.buffer=b;s.loop=true;const l=ac.createBiquadFilter();l.type=type;l.frequency.value=f;l.Q.value=q;const g=ac.createGain();g.gain.value=0;s.connect(l).connect(g).connect(master);s.start();g.f=l;return g};brushG=lay('bandpass',2600,.8);windG=lay('lowpass',260,1)}catch(e){ac=null}}
const beep=(f,t=.12,v=.15,type='triangle',to)=>{if(!ac)return;const o=ac.createOscillator(),g=ac.createGain(),n=ac.currentTime;o.type=type;o.frequency.setValueAtTime(f,n);if(to)o.frequency.exponentialRampToValueAtTime(to,n+t);g.gain.setValueAtTime(v,n);g.gain.exponentialRampToValueAtTime(.001,n+t);o.connect(g).connect(master);o.start();o.stop(n+t)};
const tune=a=>a.forEach((f,i)=>setTimeout(()=>beep(f,.28,.14),i*95));

/* ---------- Messages ---------- */
function toast(h,t,ms=4200){const d=document.createElement('div'),b=document.createElement('b');b.textContent=h;d.append(b,t||'');$('toasts').append(d);while($('toasts').children.length>(innerWidth<600?1:3))$('toasts').firstChild.remove();setTimeout(()=>d.remove(),ms)}
const earn=n=>{G.money+=n};

/* ---------- Hoppers, belts, capsules ---------- */
/* The factory. Every hopper or machine is a node with one belt out, to another node or to the depot (to: -1).
   Capsules carry one item each. A machine keeps what its recipes use and passes everything else along. */
let nodes=[],caps=[],beltG=new T.Group();scene.add(beltG);const CAPS=1800;
const capMesh=new T.InstancedMesh(new T.CapsuleGeometry(.2,.34,3,8).rotateX(PI/2),new T.MeshStandardMaterial({roughness:.5}),CAPS);capMesh.castShadow=true;capMesh.frustumCulled=false;capMesh.count=0;scene.add(capMesh);
const itemCol=COL.map(c=>new T.Color(c));capMesh.setColorAt(0,itemCol[0]);
const arc=(a,b,t)=>V().copy(a).multiplyScalar(1-t).addScaledVector(b,t).normalize();
const hub=p=>{const l=loc(p);let a=p.y>.05?atan2(l.x,l.z):atan2(p.x,p.z);for(const d of DOORS){const e=wdiff(a,d);if(abs(e)<.38)a=d+(e<0?-.38:.38)}const s=spot(a,HALL+.5);return fromLoc(s.x,s.z)};
const clears=(a,b)=>{if(a.dot(b)<-.3)return false;for(let i=1;i<24;i++)if(bd(arc(a,b,i/24))<HALL+1.4)return false;return true};
const reach=(i,j)=>{for(let k=j,n=0;k>=0&&n<999;k=nodes[k].to,n++)if(k===i)return true;return false};   // would sending i to j make a loop?
// places a belt from p could go, best first. self: the node asking, if it exists already
const targets=(p,self=-1)=>{const h=hub(p),l=[{i:-1,p:h,d:dist(h,p)}];nodes.forEach((n,i)=>{if(i!==self&&!(self>=0&&reach(self,i))&&clears(p,n.p))l.push({i,p:n.p,d:dist(n.p,p)})});const near=l.slice(1).sort((a,b)=>a.d-b.d).slice(0,9);const all=[l[0],...near];return all.sort((a,b)=>a.d-b.d)};
const named=i=>i<0?'the depot':MACH[nodes[i].k].n+' '+(nodes.slice(0,i+1).filter(n=>n.k===nodes[i].k).length);
const machCost=(k,d=0)=>cst(MACH[k].c*MACH[k].g**nodes.filter(n=>n.k===k).length)+round(d*3);
const machLock=k=>{const m=MACH[k];if((m.t||0)>M.tier)return`Only on ${m.t>5?'the large planet':'medium and large planets'}`;const l=missing(m.need);return l.length?'Needs '+l.join(' and '):''};
function layBelt(n){if(n.belt){beltG.remove(n.belt);n.belt.traverse(o=>o.isInstancedMesh&&o.dispose())}const g=n.belt=new T.Group(),end=n.to<0?hub(n.p):nodes[n.to].p;n.end=end;n.len=max(1,dist(end,n.p));place(n.m,n.p,H(n.p),toward(n.p,end));
 const k=max(2,ceil(n.len/2.5)),pts=n.pts=[];for(let i=0;i<=k;i++){const q=arc(n.p,end,i/k);pts.push(wpos(q,H(q)+.95))}
 const o=new T.Object3D(),im=(a,c,h,cnt)=>{const q=new T.InstancedMesh(box(a,h,1),M_(c),cnt);q.castShadow=q.receiveShadow=true;q.frustumCulled=false;g.add(q);return q},belt=im(.62,DARK,.07,k),rail=im(.08,WHITE,.16,k*2),leg=im(.12,STEEL,1.15,ceil(k/2));
 for(let i=0;i<k;i++){const a=pts[i],c=pts[i+1],w=V().addVectors(a,c).multiplyScalar(.5),z=V().copy(c).sub(a),l=z.length(),u=up(V().copy(w).normalize());z.normalize();const x=V().crossVectors(u,z).normalize(),y=V().crossVectors(z,x);o.quaternion.setFromRotationMatrix(mat.makeBasis(x,y,z));
  o.position.copy(w);o.scale.set(1,1,l+.06);o.updateMatrix();belt.setMatrixAt(i,o.matrix);for(const s of[-1,1]){o.position.copy(w).addScaledVector(x,s*.35).addScaledVector(y,.03);o.updateMatrix();rail.setMatrixAt(i*2+(s>0),o.matrix)}
  if(i%2===0){o.position.copy(w).addScaledVector(y,-.58);o.scale.set(1,1,.12);o.updateMatrix();leg.setMatrixAt(i/2,o.matrix)}}
 if(n.to<0)for(const[s,c,r]of[[box(1.3,1.3,.7),BLUE,.97],[box(.9,.8,.1),DARK,1.012]]){const l=loc(end),q=mk(g,s,c,l.x*r,PR+1.15,l.z*r);q.rotation.y=atan2(l.x,l.z)}
 beltG.add(g)}
function addNode(k,p,to,o={}){const n={k,p,to,inp:o.inp||ITEMS.map(()=>0),out:o.out||ITEMS.map(()=>0),t:0,made:0,m:machModel(k)};beltG.add(n.m);nodes.push(n);return n}
function dropNode(i){const n=nodes[i],back=round(machCost(n.k)/MACH[n.k].g*.75);give({sell:1},n.out);give({sell:1},n.inp);beltG.remove(n.m,n.belt);nodes.splice(i,1);caps=caps.filter(c=>c.n!==n);for(const q of nodes){if(q.to===i){q.to=n.to>i?n.to-1:n.to;q.move=1}else if(q.to>i)q.to--}for(const q of nodes)if(q.move){q.move=0;caps=caps.filter(c=>c.n!==q||(give({sell:1},c.k,c.kg),0));layBelt(q)}G.money+=back;toast(MACH[n.k].n+' removed','You got '+fmt(back)+' back.',2600);save()}
function aimNode(i,to){const n=nodes[i];caps=caps.filter(c=>{if(c.n!==n)return true;n.out[c.k]+=c.kg;return false});n.to=to;layBelt(n);beep(420,.1,.08);save()}
const depot=(p,r,q=r+1)=>{if(bd(p)<q)return{sell:1};let b=null,m=r;for(const n of nodes){const d=dist(n.p,p);if(d<m){m=d;b=n}}return b};
let rocketT=0,tickSale=0;
function take(n,k,kg){const m=MACH[n.k];for(const[a]of m.r)if(a.includes(k)&&n.inp[k]<m.rate*mul('mach')*25){n.inp[k]+=kg;return}n.out[k]+=kg}
// give(place, amounts by item) or give(place, item, kg)
function give(d,a,kg){if(kg!==undefined){if(d.sell){earn(kg*ITEMS[a].v*price());G.sold+=kg;G.ship[a]+=kg;tickSale+=kg}else take(d,a,kg);return}for(let i=0;i<a.length;i++)if(a[i]>0)give(d,i,a[i])}
const pour=(d,load,kg)=>{const t=tot(load);if(t<=0)return;const q=min(1,kg/t);give(d,load.map(x=>x*q));for(let i=0;i<5;i++)load[i]=q>=1?0:load[i]*(1-q)};
function belts(dt){const v=7*mul('belt'),mx=45*mul('belt'),w=mul('mach');
 for(const n of nodes){const m=MACH[n.k];n.busy=0;if(m.rate){let left=m.rate*w*dt;for(const[a,o]of m.r){let x=left;for(const k of a)x=min(x,n.inp[k]*a.length);if(x>1e-6){for(const k of a)n.inp[k]-=x/a.length;n.out[o]+=x;n.made+=x;left-=x}}n.busy=1-left/(m.rate*w*dt)}
  n.t-=dt;if(n.t<=0){let b=0;for(let k=1;k<n.out.length;k++)if(n.out[k]>n.out[b])b=k;if(n.out[b]>=(m.rate?2:.5)&&caps.length<CAPS-20){const crowd=caps.length>CAPS*.7?2:1,kg=min(mx*crowd,n.out[b]);n.out[b]-=kg;caps.push({n,t:0,k:b,kg});n.t=.45*crowd}}}
 for(let i=caps.length-1;i>=0;i--){const c=caps[i],n=c.n;c.t+=v*dt/n.len;if(c.t>=1){if(n.to<0)give({sell:1},c.k,c.kg);else take(nodes[n.to],c.k,c.kg);caps[i]=caps[caps.length-1];caps.pop()}}
 const o=belts.o??=new T.Object3D(),u=V(),far=playing&&$('map').hidden?120:9999;let q=0;for(const c of caps){const n=c.n;if(far<999&&dist(n.p,P.p)>far+n.len)continue;const f=clamp(c.t,0,.9999)*(n.pts.length-1),j=floor(f);o.position.lerpVectors(n.pts[j],n.pts[j+1],f-j);u.copy(o.position).normalize();o.up.copy(u);o.lookAt(n.pts[j+1]);o.position.addScaledVector(u,.26);o.updateMatrix();capMesh.setMatrixAt(q,o.matrix);capMesh.setColorAt(q++,itemCol[c.k])}capMesh.count=q;capMesh.instanceMatrix.needsUpdate=true;capMesh.instanceColor.needsUpdate=true;
 for(const n of nodes)if(n.m.work)n.m.work(n.busy,dt)}
// sold goods leave by pneumatic tube
const pod=mk(scene,new T.CapsuleGeometry(.28,.5,4,12),WHITE,0,0,-1.6);pod.v=0;pod.visible=false;
function pods(dt){if(tickSale>0&&!pod.v&&(rocketT-=dt)<0){pod.position.y=PR+9.7;pod.visible=true;pod.v=16;tickSale=0;rocketT=1.6;if(playing&&bd(P.p)<40)beep(180,.35,.06,'sine',700)}if(pod.v){pod.v+=30*dt;pod.position.y+=pod.v*dt;puff(V(0,pod.position.y-.5,-1.6),V(0,-2,0),.7,.9);if(pod.position.y>PR+170){pod.v=0;pod.visible=false}}}

/* ---------- Robots ---------- */
let bots=[];
const spawnBot=big=>{const m=botModel(big);scene.add(m);const a=random()*6.28;bots.push({m,big,p:fromLoc(cos(a)*(big?6:4),17+sin(a)*2),f:V(0,0,1),load:[0,0,0,0,0],to:null,hex:-1,think:0,home:0})};
const findHex=b=>{let best=-1,m=-2;const see=h=>{if(h>=0&&hinit[h]&&!hexDone[h]){const d=hexPos[h*3]*b.p.x+hexPos[h*3+1]*b.p.y+hexPos[h*3+2]*b.p.z;if(d>m){m=d;best=h}}};
 const{e,n}=frame(b.p);for(let i=0;i<22;i++){const a=random()*6.28,q=off(b.p,mix3(e,cos(a),n,sin(a),e,0),1.5+random()*(b.big?22:12));see(hexAt(q.x,q.y,q.z))}
 if(best<0)for(let i=0;i<500;i++)see(floor(random()*HN));
 if(best<0&&G.hexes<HL){let h=floor(random()*HN);for(let i=0;i<HN;i++){h=(h+1)%HN;if(hinit[h]&&!hexDone[h]){best=h;break}}}return best};
const turn=(f,to,u,m)=>{const a=atan2(V().crossVectors(f,to).dot(u),f.dot(to));f.applyAxisAngle(u,clamp(a,-m,m));return a};
function robots(dt){const w=mul('bot'),slowS=stormK>.5?.6:1;for(const b of bots){const S=b.big?MOP:BOT,cap=b.big?1e9:S.cap*w,sp=S.v*w*slowS,r=S.r*(1+(w-1)*.35);b.think-=dt;const u=up(b.p);
 b.m.spin.forEach(s=>s.rotation.y+=dt*9);if(!b.big&&tot(b.load)>=cap)b.home=1;let to=b.to,stay=false;
 if(b.home){let n=null,m=PR*Math.acos(clamp(b.p.y,-1,1));for(const q of nodes){const d=dist(q.p,b.p);if(d<m){m=d;n=q}}to=n?n.p:Y;if(m<(n?3.2:11.5)){give(n||{sell:1},b.load);b.load.fill(0);b.home=0;continue}}
 else{if(b.hex<0||hexDone[b.hex]||b.think<0){b.hex=findHex(b);b.think=b.big?14:60;b.to=b.hex<0?null:hexV(b.hex)}to=b.to;if(!to)continue;stay=dist(to,b.p)<r*.35}
 const a=turn(b.f,toward(b.p,to,u),u,3.5*dt);if(!stay){b.p=off(b.p,b.f,sp*max(.1,cos(a))*(!b.home&&dist(to,b.p)<r?.3:1)*dt);flat(b.f,up(b.p))}
 if(!b.big)for(const o of rockB.get(b.p)){const q=o.s+.5;if(dist(b.p,o.p)<q){const away=toward(o.p,b.p),s=V().crossVectors(away,o.p);b.p=off(off(o.p,away,q),s,dt*3)}}
 {const d=bd(b.p),q=HALL+(b.big?4:.9);if(d<q){const l=loc(b.p),x=l.x/d,z=l.z/d;b.p=fromLoc(x*q+z*dt*4,z*q-x*dt*4)}}
 if(!b.home&&(stay||b.big||dist(to,b.p)<r*2)){const k=sweep(b.p,r,min(b.big?1e9:cap-tot(b.load),S.rate*w*slowS*dt));if(k){if(b.big)give({sell:1},GOT);else for(let i=0;i<5;i++)b.load[i]+=GOT[i]}}
 b.m.visible=!!b.near;if(b.near=!playing||!$('map').hidden||dist(b.p,P.p)<130){flat(b.f,up(b.p));place(b.m,b.p,H(b.p)+(b.big?.3:0),b.f)}}}

/* ---------- Player and vehicles ---------- */
const P={p:V(0,1,0),f:V(0,0,-1),y:0,vy:0,pitch:-.18,car:-1,fuel:1,bob:0,build:false,lamp:true,sw:0};
let carM=[],toolM=null,toolI=-1;const keys={},inp={sweep:false,tog:false,jx:0,jz:0,jump:false};
const ringM=new T.Group();{const m=new T.Mesh(new T.RingGeometry(.94,1,48),new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.75,depthWrite:false}));m.rotation.x=-PI/2;ringM.add(m);ringM.material=m.material;scene.add(ringM)}
const ghostMat=new T.MeshBasicMaterial({color:0x7cc8ff,transparent:true,opacity:.45}),ghost=new T.Group();ghost.visible=false;scene.add(ghost);
const ghostL=new T.Line(new T.BufferGeometry().setAttribute('position',new T.BufferAttribute(new Float32Array(180),3)),new T.LineBasicMaterial({color:0x7cc8ff}));ghostL.frustumCulled=false;ghostL.visible=false;scene.add(ghostL);
// keeps o.p out of walls, furniture and boulders
const push=(o,rad,y=0,over=0)=>{if(bd(o.p)<24){const l=loc(o.p),hr=hypot(l.x,l.z);let hit=0;
 if(rad>1){if(hr<HALL+.3+rad&&hr>0){const q=(HALL+.3+rad)/hr;l.x*=q;l.z*=q;hit=1}}
 else if(y<WALL-.2&&abs(hr-HALL)<.2+rad&&!DOORS.some(d=>abs(sin(wdiff(atan2(l.x,l.z),d))*hr)<2.25-rad&&abs(wdiff(atan2(l.x,l.z),d))<1)){const q=(HALL+(hr<HALL?-1:1)*(.21+rad))/hr;l.x*=q;l.z*=q;hit=1}
 for(const s of SOLID){const dx=l.x-s.x,dz=l.z-s.z,d=hypot(dx,dz),q=s.s+rad;if(d<q&&d>.001){l.x=s.x+dx/d*q;l.z=s.z+dz/d*q;hit=1}}if(hit)o.p=fromLoc(l.x,l.z)}
 if(!over)for(const s of rockB.get(o.p)){const q=s.s+rad;if(dist(o.p,s.p)<q)o.p=off(s.p,toward(s.p,o.p),q)}
 if(rad<1)for(const n of nodes){const q=(n.k?1.9:.9)+rad,d=dist(o.p,n.p);if(d<q&&d>.01)o.p=off(n.p,toward(n.p,o.p),q)}};
const A=V(),B=V(),D=V(),tq=V();let say='';
// kg of dust per square metre under a circle
const density=(p,r)=>{let w=0,n=0;each(p,r,k=>{n++;const h=cellHex[k];if(h>=0&&dust[k])w+=dust[k]*KGU[hexTier[h]]});return n?w/n/(4*PI*PR*PR/NN):0};const isT=()=>document.body.classList.contains('touch');
function aim(reach){cam.getWorldDirection(D);A.copy(cam.position);let t=.5,hit=false;for(;t<reach+2;t+=.12){B.copy(A).addScaledVector(D,t);const r=B.length();tq.copy(B).multiplyScalar(1/r);if(r<=PR+lift(tq)+H(tq)){hit=true;break}}
 const q=tq.clone(),d=dist(q,P.p);if(!hit||d>reach)return off(P.p,P.f,min(reach,11));return d<.7?off(P.p,P.f,.7):q}
const spin=a=>{const u=up(P.p);P.f.applyAxisAngle(u,a);flat(P.f,u)};
function eye(p,h,f,pitch,u){wpos(p,h,cam.position);cam.up.copy(u);cam.lookAt(B.copy(cam.position).addScaledVector(f,cos(pitch)).addScaledVector(u,sin(pitch)))}
function player(dt,free){
 let mx=0,mz=0;if(free){mx=(keys.KeyD||keys.ArrowRight?1:0)-(keys.KeyA||keys.ArrowLeft?1:0)+inp.jx;mz=(keys.KeyS||keys.ArrowDown?1:0)-(keys.KeyW||keys.ArrowUp?1:0)+inp.jz}
 const act=free&&(inp.sweep||inp.tog);say='';let rate=0;const e=isT()?'Tap Use to ':'E: ';
 if(P.car>=0){const c=G.cars[P.car],s=CARS[c.t],m=carM[P.car],eng=mul('engine'),lifted=P.lift||keys.ShiftLeft||keys.ShiftRight,room=carCap(c)-tot(c.load),dig=lifted||room<1?0:density(off(c.p,c.f,s.len+.6),s.r*wide()),kgs=s.rate*power()*(1+.08*lvl('engine')),top=dig>.05?min(s.v*eng,max(.55,kgs/(s.r*wide()*2.3*dig))):s.v*eng;c.v=lerp(c.v||0,-mz*(mz>0?s.v*.5:top),1-Math.exp(-dt*(mz?(abs(c.v||0)>top?4:1.8):3)));const tr=-clamp(mx,-1,1)*1.5*clamp(c.v/1.4,-1,1)*dt*(c.t===7?.6:1);let u=up(c.p);c.f.applyAxisAngle(u,tr);P.f.applyAxisAngle(u,tr);
  c.p=off(c.p,c.f,c.v*dt);push(c,s.rad,0,s.over);u=up(c.p);flat(c.f,u);flat(P.f,u);P.p=c.p.clone();P.y=H(c.p);P.in=false;
  const cap=carCap(c),r=s.r*wide(),q=off(c.p,c.f,s.len),full=tot(c.load),k=sweep(q,r,lifted?0:min(cap-full,kgs*dt));if(k)for(let i=0;i<5;i++)c.load[i]+=GOT[i];rate=k;
  if(k){const x=V().crossVectors(c.f,u);for(let i=0;i<2;i++)puff(wpos(q,H(q)+.2).addScaledVector(x,(random()-.5)*2*r),V().copy(u).multiplyScalar(1+random()),1,.7)}
  const d=depot(c.p,s.rad+4.5,HALL+s.rad+6);if(d&&full>0)pour(d,c.load,cap*dt/2);
  m.spin.forEach((b,i)=>b.rotation[b.roll?'x':'y']+=dt*(i%2?-8:8)*(b.roll?.4:1));
  const back=s.back,cy=s.up,a=clamp(P.pitch,-.9,.25);wpos(c.p,P.y+cy-sin(a)*back*.55,A).addScaledVector(P.f,-back*cos(a));tq.copy(A).normalize();const low=PR+lift(tq)+H(tq)+1.2;if(A.length()<low)A.setLength(low);if(bd(tq)<HALL+1.5)A.y=max(A.y,PR+9.5);
  cam.position.copy(A);cam.up.copy(u);const t=-.32+a*.75;cam.lookAt(B.copy(A).addScaledVector(P.f,cos(t)).addScaledVector(u,sin(t)));
  say=full>=cap-.5?'Tank full. Park beside a hopper or the depot':lifted?'Brushes up':isT()?'Sweep lifts the brushes. Use gets out':'E: get out. Shift: lift the brushes and go faster';ringM.visible=false;
 }else{
  const l=hypot(mx,mz);if(l>1){mx/=l;mz/=l}const sp=(keys.ShiftLeft||keys.ShiftRight?6.6:4.5)*(1+.15*lvl('boots'))*(P.buzz>0?1.35:1);let u=up(P.p),x=V().crossVectors(P.f,u);
  if(l)P.p=off(P.p,mix3(x,mx,P.f,-mz,u,0),sp*dt);for(const b of bots)if(b.big&&dist(b.p,P.p)<3.8)P.p=off(b.p,toward(b.p,P.p),3.8);push(P,.45,P.y);u=up(P.p);flat(P.f,u);x=V().crossVectors(P.f,u);
  const ry=roofY(bd(P.p));P.in=bd(P.p)<HALL&&P.y<ry-.7;const g=!P.in&&ry>0&&P.y>ry-.7?ry:H(P.p)+(P.in?.06:0),jmp=free&&(keys.Space||inp.jump);
  if(P.y<=g+.02&&P.vy<=0){P.y=g;P.vy=0;P.fuel=min(1,P.fuel+dt*.8);if(jmp){P.vy=4;beep(140,.1,.05,'sine',220)}else if(l)P.bob+=dt*sp*1.7}
  else{if(jmp&&lvl('jet')&&P.fuel>0&&P.vy<3.5){P.vy+=13*dt;P.fuel-=dt/(1+lvl('jet')*1.2);puff(wpos(P.p,P.y+.3),V().copy(u).multiplyScalar(-3),.5,.5)}P.vy-=3.72*dt*1.6;P.y+=P.vy*dt;if(P.y<g){if(P.vy<-4)poof(P.p,10,.5,2);P.y=g;P.vy=0}else if(P.vy<=0&&P.y-g<.25&&!jmp)P.y=g}
  if(P.in&&P.y>ry-2.1){P.y=max(g,ry-2.1);P.vy=min(P.vy,0)}
  P.buzz=max(0,(P.buzz||0)-dt);P.cd=max(0,(P.cd||0)-dt);eye(P.p,P.y+1.72+(calm?0:sin(P.bob)*.045),P.f,P.pitch,u);
  const t=TOOLS[G.tool],cap=tankCap(),r=t.r*wide(),q=aim(t.reach),y=H(q),qu=up(q);
  if(P.build){const b=off(P.p,P.f,6),ok=placeOK(b),l=targets(b),to=l[BB.t%l.length],co=machCost(BB.k,to.d);BB.to=to;ghost.visible=ghostL.visible=true;place(ghost,b,H(b),toward(b,to.p));const a=ghostL.geometry.attributes.position;for(let i=0;i<60;i++){const s=arc(b,to.p,i/59),w=wpos(s,H(s)+1);a.setXYZ(i,w.x,w.y,w.z)}a.needsUpdate=true;const col=ok&&G.money>=co?0x7cc8ff:0xff5533;ghostL.material.color.set(col);ghostMat.color.set(col);say=ok?`${MACH[BB.k].n} for ${fmt(co)}, sends to ${named(to.i)}${G.money<co?' (not enough money)':''}`:'Too close to something else'}
  else{ghost.visible=ghostL.visible=false;const i=nearCar(),n=station(),q=nearNode();if(n)say=e+n.say;else if(q>=0)say=e+'check '+named(q);else if(i>=0)say=e+'drive the '+CARS[G.cars[i].t].n}
  if(act&&!P.build){const kg=t.rate*power()*dt;if(t.bomb){if(!P.cd){P.cd=14;throwBomb()}}else if(t.blow)rate=blow(q,r,kg,flat(P.f.clone(),qu));else{rate=sweep(q,r,min(cap-tot(G.load),kg));if(rate)for(let i=0;i<5;i++)G.load[i]+=GOT[i]}P.sw+=dt*(t.small?22:9);
   if(rate&&random()<.7){const a=random()*6.28,w=wpos(q,y+.08).add(mix3(x,cos(a)*r*.7,P.f,sin(a)*r*.7,u,0)),v=t.suck?V().copy(cam.position).sub(w).multiplyScalar(1.5).addScaledVector(u,1):t.blow?mix3(P.f,9,u,1.5,x,0):mix3(x,cos(a)*.5,P.f,sin(a)*.5,u,.6);puff(w,v,.25+r*.2,.6)}
   if(t.bomb&&!say&&P.cd<13)say=`Next bomb in ${Math.ceil(P.cd)} s`;if(!t.blow&&!t.bomb&&tot(G.load)>=cap-.05&&!say)say='Tank full. Empty it at the chute or a hopper'}
  const d=depot(P.p,3.2);if(d&&tot(G.load)>0&&!P.build){pour(d,G.load,cap*dt/.7);if((give.b=(give.b||0)-dt)<0){beep(520+random()*260,.07,.05);give.b=.09}}
  ringM.visible=!P.build&&!t.bomb;place(ringM,q,y+.07,flat(P.f.clone(),qu),groundUp(q));ringM.scale.setScalar(r);ringM.material.opacity=tot(G.load)>=cap-.05&&!t.blow?.25:.75;
  if(toolI!==G.tool){toolM&&scene.remove(toolM);toolM=toolModel(toolI=G.tool);toolM.traverse(o=>o.castShadow=false);if(TOOLS[toolI].blow)toolM.scale.setScalar(.62);scene.add(toolM)}
  // hold the tool: hand near the helmet, business end toward the ground
  const long=t.k===1,wob=act&&!P.build?sin(P.sw)*(t.spin||t.blow?.25:t.suck?.1:1):0,k=t.k;A.set(.34,-.36,-.34).applyMatrix4(cam.matrixWorld.compose(cam.position,cam.quaternion,cam.scale));wpos(q,y+.05+(act?0:long?.1:.4),B).addScaledVector(x,wob*r*.4);
  D.copy(B).sub(A);const len=D.length();if(k<1)B.copy(A).addScaledVector(D,min(k,(t.small?1.05:t.bomb?.75:1.3)/len));toolM.position.copy(B);toolM.up.copy(u);toolM.lookAt(A);D.copy(A).sub(B).normalize();toolM.head.rotation.x=!long&&!t.small?0:Math.asin(clamp(D.dot(u),-1,1));if(toolM.disc)toolM.disc.rotation.y+=dt*(act?22:2)}
 toolM&&(toolM.visible=P.car<0&&!P.build&&!(TOOLS[G.tool].bomb&&P.cd>.6));if(P.car>=0){ghost.visible=ghostL.visible=false}
 if(!G.anti&&P.p.y<-.99){G.anti=1;const b=cst(4000);earn(b);toast('Other side of Mars','You are standing upside down beneath your own depot. Bonus of '+fmt(b)+'.',6000);tune([440,554,659,880])}
 if(ac){const w=P.car>=0?.1*min(1,abs(G.cars[P.car].v)/5):act?(rate?.13+.06*sin(P.sw):.03):0;brushG.gain.setTargetAtTime(w,ac.currentTime,.05);brushG.f.frequency.value=P.car>=0||TOOLS[G.tool].suck||TOOLS[G.tool].blow?700:2600}}
const groundUp=(p,l=.6)=>{const{e,n}=frame(p),g=(v,s)=>{const q=off(p,v,s);return wpos(q,H(q))},a=g(e,l).sub(g(e,-l)),b=g(n,l).sub(g(n,-l)),u=a.cross(b).normalize();return u.dot(p)<0?u.negate():u};
const placeOK=p=>{if(bd(p)<16.5)return false;const l=loc(p);return nodes.every(n=>dist(n.p,p)>5)&&rockB.get(p).every(o=>dist(o.p,p)>o.s+2.2)&&SOLID.every(o=>hypot(o.x-l.x,o.z-l.z)>o.s+1.5)};
const station=()=>{if(!P.in||P.y>1.5)return null;const l=loc(P.p);return STN.find(o=>hypot(o.x-l.x,o.z-l.z)<2.3)};
function visit(o){if(o.id==='shop'||o.id==='map')return open(o.id);
 if(o.id==='brew'){P.buzz=90;beep(300,.5,.08,'sawtooth',200);toast('Coffee','You walk 35% faster for 90 seconds.');return}
 if(G.storm<0){toast('Too loud to sleep','Wait for the storm to pass.');return}
 const L=DAY,p=((G.time+G.sky)%L+L)%L;G.sky+=L-p;tune([392,330,262]);toast('Good morning','Fresh sol, same dust. Your shift is saved.');save()}
const bombs=[];
function throwBomb(){const m=toolModel(7);m.children.slice(1).forEach(c=>c.visible=false);cam.getWorldDirection(D);m.position.copy(cam.position).addScaledVector(D,.8);scene.add(m);bombs.push({m,v:D.clone().multiplyScalar(14).addScaledVector(up(P.p),3.5)});beep(260,.25,.1,'sine',520)}
function fly(dt){for(let i=bombs.length-1;i>=0;i--){const{m,v}=bombs[i],w=m.position,o=hypot(w.x,w.z);tq.copy(w).normalize();v.addScaledVector(tq,-6*dt);w.addScaledVector(v,dt);m.rotation.x+=dt*7;const n=hypot(w.x,w.z);if(w.y>PR-2&&(o<HALL)!==(n<HALL)&&w.y<PR+WALL&&!DOORS.some(d=>abs(wdiff(atan2(w.x,w.z),d))<.24)){w.x-=v.x*dt*2;w.z-=v.z*dt*2;v.x*=-.3;v.z*=-.3}
 const p=w.clone().normalize();if(w.length()<=PR+lift(p)+H(p)+.1){const was=G.money,k=sweep(p,7*wide(),TOOLS[7].bomb*power()),{u,e,n:q}=frame(p),c=wpos(p,H(p)+.2);if(k)give({sell:1},GOT);for(let j=0;j<70;j++){const a=random()*6.28,r=2+random()*5;puff(mix3(e,cos(a)*r,q,sin(a)*r,u,0).add(c),mix3(e,-cos(a)*r*1.7,q,-sin(a)*r*1.7,u,1.5+random()*2),1.3,.7)}beep(90,.6,.25,'sawtooth',500);toast('Swallowed '+round(k)+' kg',k?'Worth '+fmt(G.money-was):'Nothing there to eat.',2200);scene.remove(m);bombs.splice(i,1)}}}
const pick=i=>{if(G.own[i]&&G.tool!==i){G.tool=i;beep(420,.08,.06);tank()}},belt=()=>ORDER.filter(i=>G.own[i]),cycle=d=>{const b=belt();pick(b[(b.indexOf(G.tool)+d+b.length)%b.length])};
const nearCar=()=>{let b=-1,m=1e9;G.cars.forEach((c,i)=>{const d=dist(c.p,P.p)-CARS[c.t].rad;if(d<2.6&&d<m){m=d;b=i}});return b},nearNode=()=>nodes.findIndex(n=>dist(n.p,P.p)<(n.k?3.7:2.5));
function use(){if(P.car>=0){const c=G.cars[P.car];c.v=0;P.p=off(c.p,V().crossVectors(c.f,up(c.p)),CARS[c.t].rad+1);P.car=-1;P.y=H(P.p);P.vy=0;push(P,.45);return}const n=station();if(n)return visit(n);const q=nearNode();if(q>=0)return nodePanel(q);const i=nearCar();if(i>=0){P.car=i;P.build=false;bar();P.f.copy(G.cars[i].f);P.pitch=-.1;beep(90,.4,.12,'sawtooth',160)}}
function build(){if(P.car>=0)return;if(P.build){P.build=false;bar()}else startBuild()}
function put(){const p=off(P.p,P.f,6),l=targets(p),to=l[BB.t%l.length],c=machCost(BB.k,to.d);if(!placeOK(p)||G.money<c||machLock(BB.k)){beep(120,.2,.12,'square');return}G.money-=c;layBelt(addNode(BB.k,p,to.i));P.build=false;bar();poof(p,26,1,3);tune([330,440,550]);toast(MACH[BB.k].n+' running','It sends to '+named(to.i)+'. Press E beside it to change that.');save()}
const addCar=c=>{const m=carModel(c.t);scene.add(m);carM.push(m)};
function parkCars(dt){G.cars.forEach((c,i)=>{const s=CARS[c.t],m=carM[i];m.visible=!playing||!$('map').hidden||dist(c.p,P.p)<140;if(!m.visible)return;const u=groundUp(c.p,s.hover?3:s.rad*.8);place(m,c.p,H(c.p)+(s.hover?s.hover+sin(G.time*2)*.12:0),flat(c.f.clone(),u),u);if(m.legs){c.w=(c.w||0)+(c.v||0)*dt*1.1;m.legs.forEach((l,k)=>{const a=c.w+(k%2)*PI+(k>2?PI:0);l.rotation.y=sin(a)*.32*min(1,abs(c.v||0));l.position.y=2.5+max(0,cos(a))*.35*min(1,abs(c.v||0))})}})}

/* ---------- Weather ---------- */
let stormK=0,devil=null,devT=110;
const devM=new T.Group();for(let i=0;i<9;i++){const m=new T.Mesh(new T.CylinderGeometry(.5+i*.32,.3+i*.3,1.15,18,1,true),new T.MeshBasicMaterial({color:0xd98a5c,transparent:true,opacity:.2,side:T.DoubleSide,depthWrite:false}));m.position.y=i*1.05+.5;devM.add(m)}devM.visible=false;scene.add(devM);
function weather(dt){
 if(G.hexes<HL)G.storm-=dt;if(G.storm<10&&!weather.w){weather.w=1;toast('Dust storm coming','Half-swept hexes will fill up again. Finished ones are safe.');tune([300,240])}
 const on=G.storm<0;if(G.storm<-32){G.storm=420+random()*240;weather.w=0;toast('Storm over','Back to it.')}
 stormK=lerp(stormK,on?1:0,1-Math.exp(-dt*.7));
 if(on){if(random()<dt*9){const{e,n}=frame(P.p),a=random()*6.28;drop(random()<.6?off(P.p,mix3(e,cos(a),n,sin(a),e,0),random()*55):rdir(),4.6,110*(.7**lvl('fence')))}if(!P.in){const{u,e,n}=frame(P.p),w=wpos(P.p,P.y);for(let i=0;i<4;i++)puff(mix3(e,(random()-.5)*26-6,n,(random()-.5)*26,u,random()*6).add(w),mix3(e,13,n,4,u,random()-.5),.8,.9)}}
 if(!devil){devT-=dt;if(devT<0&&swept()<.98){const a=random()*6.28,{e,n}=frame(P.p);let p=off(P.p,mix3(e,cos(a),n,sin(a),e,0),24);if(bd(p)<20)p=fromLoc(22,0);devil={p,f:toward(p,P.p),l:55,hp:1.6};devM.visible=true;toast('Dust devil spotted','Chase it down and sweep it for a bonus.')}}
 else{const d=devil,u=up(d.p);d.f.applyAxisAngle(u,(random()-.5)*dt*4);if(bd(d.p)<17)d.f.copy(toward(d.p,Y,u)).negate();d.p=off(d.p,d.f,3.6*dt);flat(d.f,up(d.p));d.l-=dt;drop(d.p,1.4,240*dt);place(devM,d.p,H(d.p),d.f);devM.children.forEach((m,i)=>{m.position.x=sin(G.time*3+i*.6)*.12*i;m.position.z=cos(G.time*2.6+i*.6)*.12*i;m.rotation.y-=dt*7});if(random()<.6)poof(d.p,1,.8,3);
  if(dist(d.p,P.p)<(P.car>=0?6:5)&&(inp.sweep||inp.tog||P.car>=0))d.hp-=dt;
  if(d.hp<0||d.l<0){if(d.hp<0){const b=floor(40+G.bonus*.004);earn(b);poof(d.p,60,1.4,6);toast('Dust devil bagged','Bonus of '+fmt(b));tune([392,523,659,784])}devil=null;devM.visible=false;devT=120+random()*100}}}
const C=(...a)=>a.map(c=>new T.Color(c)),[dayH,dayZ,dusH,dusZ,nitH,nitZ,stH,spc]=C(0xe0a47c,0xa8623f,0x9a6f68,0x40303f,0x2a1c2a,0x0b0812,0x9a4a26,0x0a060c),warm=new T.Color(0xffc48f),blue=new T.Color(0x5fb0ff),t1=new T.Color(),sd=V(),hu=V();
// the sun circles the planet, so it is night on one side while it is day on the other
function heavens(space){const a=(G.time+(G.sky||0))/DAY*2*PI+.75;sd.set(cos(a),sin(a),-.4).normalize();if(space&&playing)sd.copy(OV.d).addScaledVector(OV.u,.55).addScaledVector(D.crossVectors(OV.u,OV.d),-.6).normalize();const u=space?hu.copy(cam.position).normalize():up(P.p,hu),el=u.dot(sd),day=space?1:ss(-.12,.34,el),nit=space?0:ss(-.05,-.32,el),K=space?0:stormK;
 t1.copy(stH).multiplyScalar(1-.65*nit);skyU.hz.value.copy(dusH).lerp(dayH,day).lerp(nitH,nit).lerp(t1,K*.92);skyU.zn.value.copy(dusZ).lerp(dayZ,day).lerp(nitZ,nit).lerp(t1,K*.9);if(space){skyU.hz.value.copy(spc);skyU.zn.value.copy(spc)}
 skyU.gl.value.copy(blue).lerp(warm,day).multiplyScalar((1-nit)*(1-K*.8)*(space?.3:1));skyU.sd.value.copy(sd);skyU.up.value.copy(u);skyU.sp.value=space?1:0;skyU.st.value=space?1:nit*(1-K);scene.fog.color.copy(skyU.hz.value);scene.fog.density=space?0:.0042+K*(P.in?.012:.05);
 sun.color.set(0xa9cfff).lerp(t1.set(0xffead0),day);sun.intensity=space?3.6:(1-nit)*(1.3+2.4*day)*(1-K*.75)+nit*.35;halo.visible=!!space;halo.material.uniforms.sd.value.copy(sd);
 if(nit>.98)sd.copy(u).multiplyScalar(1.3).add(D.set(-.5,.25,-.6)).normalize();const w=space?tq.copy(OV.d).multiplyScalar(PR):wpos(P.p,P.y,tq),q=2;sun.target.position.set(round(w.x/q)*q,round(w.y/q)*q,round(w.z/q)*q);sun.position.copy(sun.target.position).addScaledVector(sd,85);
 hemi.position.copy(u);hemi.intensity=space?.45:1.35*day+.75*(1-day);hemi.color.set(0x9fb6e8).lerp(t1.set(0xffdcc0),day);lamp.intensity=space?0:P.lamp&&P.car<0?lerp(0,26,max(nit,stormK*.4,1-day)):P.car>=0?nit*60:0;sky.position.copy(cam.position);pu.c.value.setRGB(.85,.42,.2).multiplyScalar(lerp(1,.3,nit))}

/* ---------- Progress ---------- */
let slow=0;
function certify(s){G.cert[s]=1;for(let h=0;h<HN;h++)if(hexSec[h]===s&&hinit[h]&&!hexDone[h])finish(h,1);const t=hexTier[hexAt(SEC[s].x,SEC[s].y,SEC[s].z)],b=cst(secBonus(t,certs()));earn(b);flags[s].f.visible=true;poof(flags[s].p,30,1,4);toast(NAMES[s]+' certified clean','Sector bonus of '+fmt(b)+'.',5500);tune([523,659,784,1047]);save()}
function progress(dt){if(popT>0&&(popT-=dt)<=0){const e=$('pop');e.textContent=(popN>1?popN+' hexes ':'Hex ')+'+'+fmt(popM);e.classList.remove('go');void e.offsetWidth;e.classList.add('go');popN=popM=0}
 slow-=dt;if(slow>0)return;slow=.25;
 for(let s=0;s<SN;s++)if(!G.cert[s]&&secDone[s]>=secHex[s]*.97)certify(s);
 trophies.forEach((m,i)=>m.visible=!!G.finds[i]);relics.forEach((g,i)=>{const p=RELIC[i];if(G.finds[i]){g.visible=false;return}if(!g.out&&at(p)<60){g.out=1;poof(p,14,.6,2);beep(880,.4,.1,'sine',1320)}if(g.out&&dist(p,P.p)<(P.car>=0?4.5:2.2)){const b=cst(FINDS[i][2]);G.finds[i]=1;earn(b);toast('Found: '+FINDS[i][0],FINDS[i][1]+' Worth '+fmt(b)+'.',6000);tune([659,880,1175])}});
 const g=GOALS[G.goal];if(g&&g[1]()){G.goal++;const b=g[2]?cst(g[2]):0;earn(b);if(b){toast('Task done','Bonus of '+fmt(b),2600);tune([587,880])}}
 if(G.hexes>=HL&&!G.done){G.done=1;save();const h=G.time/3600;$('endt').textContent=`All ${HL.toLocaleString('en-US')} hexes finished in ${h.toFixed(1)} hours. You swept ${floor(G.swept/1000).toLocaleString('en-US')} tonnes of dust, found ${G.finds.reduce((a,b)=>a+b,0)} of ${FINDS.length} buried objects, and earned a toothbrush-shaped medal.`;open('end');tune([523,659,784,1047,1319])}
 hud()}
const num=n=>floor(n).toLocaleString('en-US');
function hud(){$('money').textContent=fmt(G.money);$('pct').textContent=`${num(G.hexes)} of ${num(HL)} hexes (${(swept()*100).toFixed(swept()<.1?2:1)}%)`;$('pbar').style.width=swept()*100+'%';
 const g=GOALS[G.goal],e=$('goal');e.hidden=!g;if(g&&e.dataset.g!=G.goal){e.dataset.g=G.goal;e.textContent='';const b=document.createElement('b');b.textContent='Next: ';e.append(b,isT()&&!G.goal?'Tap Sweep and finish your first hex':g[0])}
 const h=hexAt(P.p.x,P.p.y,P.p.z),s=hexSec[h];$('sec').textContent=NAMES[s]+(G.cert[s]?' (clean)':` ${floor(100*secDone[s]/max(1,secHex[s]))}%`);$('soil').textContent=`${SOIL[hexTier[h]].n}, ${fmt(SOIL[hexTier[h]].hex*mul('hex'))} a hex`;
 minimap();if((hud.n=(hud.n||0)+1)%8===1)wallMap();if(!$('shop').hidden)shopTick();if(!$('node').hidden)nodeTick();if(!$('map').hidden)$('mapn').textContent=`${certs()} of ${SN} sectors certified, ${num(G.hexes)} of ${num(HL)} hexes done, ${G.finds.reduce((a,b)=>a+b,0)} of ${FINDS.length} buried objects found. Drag to turn, scroll to zoom.`}
function tank(){const c=P.car>=0?G.cars[P.car]:null,s=c?CARS[c.t]:TOOLS[G.tool],cap=c?carCap(c):tankCap(),l=tot(c?c.load:G.load),k=min(1,l/cap),bl=belt(),sg=bl.join()+'/'+G.tool;if($('belt').dataset.s!==sg){$('belt').dataset.s=sg;$('belt').textContent='';bl.forEach((i,n)=>{const b=document.createElement('button'),m=new Image();m.src=pics['t'+i];m.alt=TOOLS[i].n;b.title=TOOLS[i].n;if(i===G.tool)b.className='on';const q=document.createElement('span');q.textContent=n+1;b.append(m,q);b.onclick=()=>{pick(i);b.blur()};$('belt').append(b)})}$('belt').hidden=!!c||bl.length<2;$('tool').textContent=s.n;$('kg').textContent=(cap<100?l.toFixed(1):floor(l).toLocaleString('en-US'))+' / '+floor(cap).toLocaleString('en-US')+' kg';$('tbar').style.width=k*100+'%';$('tank').className=k>.995?'full':'';$('say').hidden=!say;$('say').className=c?'low':'';if(say&&$('say').textContent!==say)$('say').textContent=say}
const TC=SOIL.map(s=>s.c.map(v=>255*v**.45));
const tint=(d,o,k)=>{const h=cellHex[k],q=h<0?0:dust[k]/255,c=h>=0&&hexDone[h],t=TC[h<0?0:hexTier[h]];d[o]=lerp(c?47:62,t[0],q);d[o+1]=lerp(c?125:70,t[1],q);d[o+2]=lerp(c?196:96,t[2],q);d[o+3]=255};
// wall screen in the depot: the whole planet unrolled
const wi=mcx.createImageData(256,128);
function wallMap(){for(let j=0;j<128;j++)for(let i=0;i<256;i++){const a=(j+.5)/128*PI,b=(i+.5)/256*2*PI;tint(wi.data,(j*256+i)*4,cellAt(sin(a)*cos(b),cos(a),sin(a)*sin(b)))}mcx.putImageData(wi,0,0);mapTex.needsUpdate=true}
// minimap: the ground around you, with your heading at the top
const MR=48,mm=$('mm').getContext('2d'),mi=mm.createImageData(160,160),mo=[];for(let j=0;j<160;j++)for(let i=0;i<160;i++){const x=(i-79.5)/80,y=(79.5-j)/80,r=hypot(x,y);if(r<1)mo.push([(j*160+i)*4,r*MR,y/r,x/r])}
function minimap(){const u=P.p,f=flat(P.f.clone(),u),x=V().crossVectors(f,u),c=mm;for(const[o,r,b,e]of mo){const a=r/PR,s=sin(a),q=cos(a),m=s*b,n=s*e;tint(mi.data,o,cellAt(u.x*q+f.x*m+x.x*n,u.y*q+f.y*m+x.y*n,u.z*q+f.z*m+x.z*n))}c.putImageData(mi,0,0);
 const dot=(p,r,col,edge)=>{const a=Math.acos(clamp(p.dot(u),-1,1))*PR/MR;if(a>1&&!edge)return;const s=p.dot(x),t=p.dot(f),l=hypot(s,t)||1,q=min(a,.9)*80;c.fillStyle=col;c.beginPath();c.arc(80+s/l*q,80-t/l*q,r,0,7);c.fill()};
 nodes.forEach(n=>dot(n.p,n.k?4:3,n.k?'#7cc8ff':'#fff'));bots.forEach(b=>dot(b.p,b.big?4:2.2,'#f2b632'));G.cars.forEach(q=>dot(q.p,3.6,'#ff8a5c'));if(devil)dot(devil.p,3.5,'#2b1216',1);dot(Y,6,'#fff',1);dot(Y,4,'#0b6fc4',1);
 c.fillStyle='#fff';c.strokeStyle='#2b1216';c.lineWidth=1.2;c.beginPath();c.moveTo(80,72);c.lineTo(86,87);c.lineTo(80,84);c.lineTo(74,87);c.closePath();c.fill();c.stroke()}
// orbit view
const OV={d:V(0,0,1),u:V(0,1,0),z:1};
const orbitDist=()=>(PR+11)/sin(min(.6,Math.atan(Math.tan(.628)*cam.aspect))*.86);
function orbit(){cam.position.copy(OV.d).multiplyScalar(orbitDist()*OV.z);cam.up.copy(OV.u);cam.lookAt(0,0,0)}
function labels(){const cvs=$('mapc'),w=innerWidth,h=innerHeight,s=min(devicePixelRatio||1,2);if(cvs.width!==round(w*s)||cvs.height!==round(h*s)){cvs.width=round(w*s);cvs.height=round(h*s)}const c=cvs.getContext('2d');c.setTransform(s,0,0,s,0,0);c.clearRect(0,0,w,h);cam.updateMatrixWorld();
 const sc=p=>{const q=wpos(p,H(p)+1).project(cam);return[(q.x+1)/2*w,(1-q.y)/2*h]},vis=(p,k=.42)=>p.dot(OV.d)>k,dot=(p,r,col)=>{if(!vis(p,.4))return;const[x,y]=sc(p);c.fillStyle=col;c.strokeStyle='#2b1216';c.lineWidth=2;c.beginPath();c.arc(x,y,r,0,7);c.fill();c.stroke()};
 c.strokeStyle='#ffffffcc';c.lineWidth=2;for(const n of nodes){if(!vis(n.p,.3)||!vis(n.end,.3))continue;const[a,b]=sc(n.p),[d,e]=sc(n.end);c.beginPath();c.moveTo(a,b);c.lineTo(d,e);c.stroke()}
 nodes.forEach(n=>dot(n.p,n.k?6:4,n.k?'#7cc8ff':'#fff'));bots.forEach(b=>dot(b.p,b.big?6:3.5,'#f2b632'));G.cars.forEach(q=>dot(q.p,5,'#ff8a5c'));
 c.textAlign='center';c.lineJoin='round';const tx=(t,x,y,f)=>{c.font=f;c.lineWidth=4;c.strokeStyle='#2b1216';c.strokeText(t,x,y);c.fillStyle='#fff';c.fillText(t,x,y)},busyL=SN>30||w<600;
 SEC.forEach((p,i)=>{if(!vis(p,SN>30?.6:.5))return;const[x,y]=sc(p);tx(G.cert[i]?'Clean':floor(100*secDone[i]/max(1,secHex[i]))+'%',x,y+(i?4:-16),`700 ${busyL?17:22}px "Barlow Condensed",sans-serif`);if(!busyL)tx(NAMES[i],x,y+(i?21:-36),'500 14px Barlow,sans-serif')});
 if(vis(P.p,.38)){const[x,y]=sc(P.p);c.fillStyle='#fff';c.strokeStyle='#0b6fc4';c.lineWidth=4;c.beginPath();c.arc(x,y,7,0,7);c.fill();c.stroke();tx('You',x,y+26,'600 16px Barlow,sans-serif')}}

/* ---------- Shop ---------- */
let tab='gear',items={};
const upC=k=>cst(UPS[k].c*UPS[k].m**G.ups[k]);
const newCar=t=>{const a=.75+t*.62,q=21+CARS[t].rad*3.4,s=spot(a,q),p=fromLoc(s.x,s.z);return{t,p,f:toward(p,Y).negate(),load:[0,0,0,0,0],v:0}};
const spawnCar=t=>{const c=newCar(t);G.cars.push(c);addCar(c)};
const bring=c=>{const q=off(P.p,P.f,CARS[c.t].rad+4);c.p=q;c.f=V().crossVectors(P.f,up(q));flat(c.f,up(q));c.v=0;push(c,CARS[c.t].rad,0,CARS[c.t].over)};
const stock=()=>({
 gear:[['Tools',[1,2,3,5,4]],['Special tools',[6,7,8]]].map(([h,l])=>[h,l.map(i=>{const t=TOOLS[i];return{id:'t'+i,p:'t'+i,n:t.n,d:t.d+(t.cap?` ${t.rate} kg a second, holds ${t.cap} kg.`:''),c:cst(t.c),own:!!G.own[i],lock:!G.own[i]&&t.need!=null&&!G.own[t.need]&&'Needs the '+TOOLS[t.need].n.toLowerCase(),buy:()=>{G.own[i]=1;G.tool=i}}})]).concat([['Upgrades',Object.entries(UPS).map(([k,u])=>({id:'u'+k,n:u.n,d:u.d,c:upC(k),l:G.ups[k],m:maxL(k),own:G.ups[k]>=maxL(k),buy:()=>G.ups[k]++}))]]),
 cars:[['Vehicles',CARS.map((c,i)=>{const mine=G.cars.find(q=>q.t===i),l=missing(c.need);return{id:'c'+i,p:'c'+i,n:c.n,d:`${c.d} ${c.rate} kg a second, holds ${num(c.cap)} kg, ${round(c.v*3.6)} km/h.`,c:mine?0:cst(c.c),label:mine&&'Bring it here',lock:i>=M.cars?`Only on ${i>6?'the large planet':'medium and large planets'}`:!mine&&l.length&&'Needs '+l.join(' and '),buy:()=>{if(mine){bring(mine);close()}else spawnCar(i)}}})],
  ['Robots',[{id:'bot',p:'bot',n:'Crumb robot',d:`Finishes hexes on its own and empties at the nearest hopper. You have ${G.bots} of ${M.bots}.`,c:cst(BOT.c*BOT.m**G.bots),own:G.bots>=M.bots,buy:()=>{G.bots++;spawnBot()}},{id:'mop',p:'mop',n:'Mother Mop',d:`Crumb’s enormous parent. Ships dust as she goes. You have ${G.mops} of ${M.mops}.`,c:cst(MOP.c*MOP.m**G.mops),own:G.mops>=M.mops,buy:()=>{G.mops++;spawnBot(1)}}]]],
 fact:[['Hoppers and machines',MACH.map((m,k)=>({id:'m'+k,p:'m'+k,n:m.n,d:m.d+(m.rate?` Handles ${round(m.rate*mul('mach'))} kg a second.`:''),c:machCost(k),lock:machLock(k),label:'Place one, '+fmt(machCost(k))+' plus belt',buy:()=>{G.money+=machCost(k);close();startBuild(k)}}))]],
 book:[]});
function book(root){const h=document.createElement('h3');h.textContent='What everything is worth';const p=document.createElement('p');p.textContent='Point a hopper at a machine, and the machine at the next one or the depot. Machines keep what they can use and pass the rest along the belt.';root.append(h,p);const l=document.createElement('div');l.className='book';
 const made={};MACH.forEach(m=>m.r.forEach(([a,o])=>made[o]=[a,m]));ITEMS.forEach((it,i)=>{const e=document.createElement('div'),chip=k=>{const s=document.createElement('span');s.className='chip';const d=document.createElement('i');d.style.background=COL[k];s.append(d,ITEMS[k].n);return s},r=made[i];const a=chip(i);a.className+=' to';const f=document.createElement('span');f.className='from';if(r){f.append(...r[0].flatMap((k,n)=>n?[' + ',chip(k)]:[chip(k)]),' in the '+r[1].n.toLowerCase());if((r[1].t||0)>M.tier)f.append(' (bigger planets only)')}else f.textContent='Swept from '+(SOIL[i].upto<.05?'around the depot':SOIL[i].upto<.3?'the near plains':SOIL[i].upto<.5?'the northern half':SOIL[i].upto<.8?'the southern half':'the far pole');
  const v=document.createElement('b');v.textContent='$'+(it.v*price()).toFixed(2)+' a kg';const s=document.createElement('small');s.textContent=num(G.ship[i])+' kg shipped';e.append(a,f,v,s);l.append(e)});root.append(l)}
function shop(){const root=$('slist'),top=root.scrollTop,foc=document.activeElement?.id;root.textContent='';items={};document.querySelectorAll('[data-tab]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.tab===tab));if(tab==='book')book(root);
 for(const[h,l]of stock()[tab]){const t=document.createElement('h3');t.textContent=h;const g=document.createElement('div');g.className='items';
 for(const i of l){items[i.id]=i;const e=document.createElement('article');e.className='item';if(i.p){const m=new Image();m.src=pics[i.p];m.alt='';e.append(m)}const b=document.createElement('div'),n=document.createElement('b'),s=document.createElement('span');n.textContent=i.n;s.textContent=i.d;b.append(n,s);if(i.m){const p=document.createElement('p');p.className='pips';p.innerHTML=Array.from({length:i.m},(_,k)=>`<i${k<i.l?' class="on"':''}></i>`).join('');b.append(p)}
  const k=document.createElement('button');k.id='b_'+i.id;k.textContent=i.own?(i.m||i.id==='bot'||i.id==='mop'?'Maxed out':'Owned'):i.lock||i.label||fmt(i.c);k.onclick=()=>{const it=items[i.id];if(it.own||it.lock||G.money<it.c)return;G.money-=it.c;it.buy();tune([440,660]);save();hud();if(!$('shop').hidden)shop()};b.append(k);e.append(b);g.append(e)}root.append(t,g)}root.scrollTop=top;shopTick();if(foc)$(foc)?.focus()}
function shopTick(){$('smoney').textContent=fmt(G.money);for(const i of Object.values(items)){const b=$('b_'+i.id);if(b)b.disabled=!!(i.own||i.lock||G.money<i.c)}}
document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{tab=b.dataset.tab;$('slist').scrollTop=0;shop()});
// panel for one hopper or machine
let nodeI=-1;
function nodePanel(i){nodeI=i;open('node');nodeTick()}
function nodeTick(){const n=nodes[nodeI];if(!n)return;const m=MACH[n.k];$('nodeh').textContent=named(nodeI)[0].toUpperCase()+named(nodeI).slice(1);$('nodep').src=pics['m'+n.k];
 const lines=[m.d];if(m.rate)lines.push(`Running at ${round(n.busy*100)}% of ${round(m.rate*mul('mach'))} kg a second. Made ${num(n.made)} kg this session.`);const li=(a,w)=>{const s=a.map((v,k)=>[v,k]).filter(q=>q[0]>=1).sort((x,y)=>y[0]-x[0]).slice(0,5).map(([v,k])=>`${num(v)} kg ${ITEMS[k].n.toLowerCase()}`);if(s.length)lines.push(w+s.join(', ')+'.')};if(m.rate)li(n.inp,'Waiting to be used: ');li(n.out,'Waiting for the belt: ');
 if(m.r.length>0&&m.r[0][0].length>1&&n.busy<.05)lines.push('It needs both ingredients of a recipe to arrive.');lines.push(`Belt runs ${round(n.len)} m to ${named(n.to)}.`);const e=$('nodet');e.textContent='';for(const t of lines){const p=document.createElement('p');p.textContent=t;e.append(p)}}
$('nodeaim').onclick=()=>{const n=nodes[nodeI],l=targets(n.p,nodeI),j=l.findIndex(t=>t.i===n.to);aimNode(nodeI,l[(j+1)%l.length].i);nodeTick()};
$('nodecut').onclick=()=>{const i=nodeI;close();dropNode(i)};
// placing something new
const BB={k:0,t:0};
function startBuild(k=BB.k){if(P.car>=0)return;if(machLock(k))k=0;BB.k=k;BB.t=0;P.build=true;if(ghost.k!==k){ghost.clear();const m=machModel(k);m.traverse(o=>{if(o.isMesh){o.material=ghostMat;o.castShadow=false}});ghost.add(m);ghost.k=k}bar()}
function bar(){document.body.classList.toggle('building',P.build);const e=$('bbar');e.hidden=!P.build;if(!P.build)return;const l=$('bmach');l.textContent='';MACH.forEach((m,k)=>{if(machLock(k))return;const b=document.createElement('button');b.className=k===BB.k?'on':'';b.textContent=`${k+1} ${m.n}`;b.onclick=()=>{startBuild(k);b.blur()};l.append(b)})}
$('bnext').onclick=e=>{BB.t++;e.currentTarget.blur()};$('bstop').onclick=()=>{P.build=false;bar()};

/* ---------- Panels ---------- */
const PAN=['shop','map','menu','end','node'];let playing=false,locked=false;
const busy=()=>PAN.some(p=>!$(p).hidden);
function open(p){if(p==='map'){OV.d.copy(P.p);OV.u.copy(flat(P.f.clone(),P.p));OV.z=1}PAN.forEach(q=>$(q).hidden=q!==p);$('hud').style.visibility=p==='map'?'hidden':'';inp.sweep=false;for(const k in keys)keys[k]=false;if(p!=='map'&&P.build){P.build=false;bar()}if(p==='shop')shop();hud();document.exitPointerLock?.();$(p).querySelector('button:not(:disabled)')?.focus()}
function close(){$('hud').style.visibility='';PAN.forEach(q=>$(q).hidden=true);document.activeElement?.blur();lock()}
function lock(){if(document.body.classList.contains('touch')||!playing)return;try{const p=$('view').requestPointerLock?.();p?.catch?.(()=>{})}catch(e){}}
const toggle=p=>$(p).hidden?open(p):close();
document.querySelectorAll('[data-x]').forEach(b=>b.onclick=close);$('resume').onclick=close;$('bShop').onclick=()=>toggle('shop');$('bMap').onclick=()=>toggle('map');$('bMenu').onclick=()=>toggle('menu');
$('vol').oninput=()=>{if(master)master.gain.value=vol();prefs()};$('sens').oninput=()=>prefs();
const prefs=()=>{try{localStorage.setItem('ms-prefs',JSON.stringify([$('sens').value,$('vol').value]))}catch(e){}};try{const p=JSON.parse(localStorage.getItem('ms-prefs'));if(p){$('sens').value=p[0];$('vol').value=p[1]}}catch(e){}

/* ---------- Input ---------- */
{const m=$('mapc');let on=0,x=0,y=0;m.addEventListener('pointerdown',e=>{on=1;x=e.clientX;y=e.clientY;try{m.setPointerCapture(e.pointerId)}catch(_){}});m.addEventListener('pointermove',e=>{if(!on)return;const r=V().crossVectors(OV.u,OV.d).normalize();OV.d.applyAxisAngle(OV.u,-(e.clientX-x)*.006);OV.d.applyAxisAngle(r,-(e.clientY-y)*.006).normalize();flat(OV.u,OV.d);x=e.clientX;y=e.clientY});for(const t of['pointerup','pointercancel'])m.addEventListener(t,()=>on=0);
 m.addEventListener('wheel',e=>{e.preventDefault();OV.z=clamp(OV.z*(e.deltaY>0?1.08:.93),.72,1.4)},{passive:false})}
document.addEventListener('pointerlockchange',()=>{const w=locked;locked=document.pointerLockElement===$('view');if(w&&!locked&&playing&&!busy())open('menu')});
const look=(dx,dy,k=.0023)=>{const s=k*+$('sens').value;spin(-dx*s);P.pitch=clamp(P.pitch-dy*s,-1.45,1.3)};
let lx=0,ly=0,lookId=null,stickId=null;const cv=$('view');
const isTouch=()=>{if(!document.body.classList.contains('touch')){document.body.classList.add('touch');$('goal').dataset.g='none';hud()}};
if(matchMedia('(pointer:coarse)').matches)document.body.classList.add('touch');
cv.addEventListener('pointerdown',e=>{if(!playing||busy())return;audio();if(e.pointerType==='touch'){isTouch();if(P.build&&e.clientX>innerWidth*.4){put();return}if(e.clientX<innerWidth*.4&&stickId===null){stickId=e.pointerId;stick(e)}else{lookId=e.pointerId;lx=e.clientX;ly=e.clientY}try{cv.setPointerCapture(e.pointerId)}catch(_){}return}
 if(!locked)lock();if(P.build){if(e.button===0)put();else{P.build=false;bar()}return}if(e.button===0){inp.sweep=true;lx=e.clientX;ly=e.clientY}});
const stick=e=>{const b=$('stick').getBoundingClientRect(),x=clamp((e.clientX-b.left-60)/48,-1,1),y=clamp((e.clientY-b.top-60)/48,-1,1);inp.jx=abs(x)<.12?0:x;inp.jz=abs(y)<.12?0:y;$('stick').firstChild.style.transform=`translate(${x*35}px,${y*35}px)`};
addEventListener('pointermove',e=>{if(!playing||busy())return;if(e.pointerType==='touch'){if(e.pointerId===stickId)stick(e);else if(e.pointerId===lookId){look(e.clientX-lx,e.clientY-ly,.006);lx=e.clientX;ly=e.clientY}return}
 if(locked)look(clamp(e.movementX,-200,200),clamp(e.movementY,-200,200));else if(inp.sweep){look(e.clientX-lx,e.clientY-ly,.005);lx=e.clientX;ly=e.clientY}});
const letGo=e=>{if(e.pointerId===stickId){stickId=null;inp.jx=inp.jz=0;$('stick').firstChild.style.transform=''}if(e.pointerId===lookId)lookId=null;if(e.pointerType!=='touch')inp.sweep=false};addEventListener('pointerup',letGo);addEventListener('pointercancel',letGo);cv.addEventListener('contextmenu',e=>e.preventDefault());
$('tSweep').onclick=e=>{if(P.car>=0){P.lift=!P.lift;return}inp.tog=!inp.tog;e.currentTarget.classList.toggle('on',inp.tog)};$('tJump').onpointerdown=()=>inp.jump=true;for(const v of['pointerup','pointercancel','pointerleave'])$('tJump').addEventListener(v,()=>inp.jump=false);$('tUse').onclick=()=>use();$('tBuild').onclick=()=>build();
addEventListener('keydown',e=>{if(!playing||e.target.tagName==='INPUT'&&e.code!=='Escape')return;const c=e.code;if(e.repeat){if(!busy()&&/Space|Arrow/.test(c))e.preventDefault();return}
 if(c==='KeyB'||c==='Tab'&&!busy()){e.preventDefault();return toggle('shop')}if(c==='KeyM')return toggle('map');if(c==='Escape'||c==='KeyP'){if(P.build){P.build=false;bar()}else busy()?close():open('menu');return}
 if(busy())return;if(/Space|Arrow/.test(c))e.preventDefault();keys[c]=true;if(c==='KeyE')use();if(c==='KeyF')build();if(c==='KeyL')P.lamp=!P.lamp;if(c==='KeyQ')cycle(1);if(P.build&&c==='KeyR')BB.t++;if(P.build&&/^Digit[1-7]$/.test(c)){if(!machLock(c[5]-1))startBuild(c[5]-1);return}if(/^Digit[1-9]$/.test(c)){const i=belt()[c[5]-1];if(i!=null)pick(i)}});
let wh=0;cv.addEventListener('wheel',e=>{e.preventDefault();const n=performance.now();if(playing&&!busy()&&P.car<0&&n-wh>120&&e.deltaY){wh=n;cycle(e.deltaY>0?1:-1)}},{passive:false});
addEventListener('keyup',e=>keys[e.code]=false);addEventListener('blur',()=>{for(const k in keys)keys[k]=false;inp.sweep=false});

/* ---------- Saving ---------- */
/* Each planet has its own save. It is kept in this browser and, for a signed-in viewer, in the artifact's private storage for that person. */
const b64=u=>{let s='';for(let i=0;i<u.length;i+=8192)s+=String.fromCharCode(...u.subarray(i,i+8192));return btoa(s)},unb=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
function pack(){const b=new Uint8Array(ceil(HN/8));let s='',last=0,n=0;for(let h=0;h<HN;h++){if(!hinit[h])continue;if(hexDone[h])b[h>>3]|=1<<(h&7);else{const q=round(hsum[h]/hinit[h]*20);if(q<19&&n<24000){n++;s+=(h-last).toString(36)+String.fromCharCode(65+max(2,q));last=h}}}return[b64(b),s]}
function unpack([b,s]){b=unb(b);const lv=new Uint8Array(HN).fill(20);let h=0;for(const m of s.matchAll(/([0-9a-z]*)([A-Z])/g)){h+=parseInt(m[1]||'0',36);lv[h]=m[2].charCodeAt(0)-65}for(let h=0;h<HN;h++)if(hinit[h]&&b[h>>3]>>(h&7)&1){hexDone[h]=1;hsum[h]=0;lv[h]=0;secDone[hexSec[h]]++}
 for(let k=0;k<NN;k++){const h=cellHex[k];if(h<0||lv[h]===20)continue;const d=dust[k],v=floor(d*lv[h]/20);dust[k]=v;if(!hexDone[h])hsum[h]-=d-v}for(let f=0;f<6;f++)dirty[f]=[0,0,N-1,N-1]}
const r3=v=>({x:+v.x.toFixed(5),y:+v.y.toFixed(5),z:+v.z.toFixed(5)}),r1=a=>a.map(v=>+(+v).toFixed(1));
const state=()=>({...G,size,load:r1(G.load),ship:r1(G.ship),cars:G.cars.map(c=>({t:c.t,p:r3(c.p),f:r3(c.f),load:r1(c.load)})),nodes:nodes.map((n,i)=>{const o=[...n.out];for(const c of caps)if(c.n===n)o[c.k]+=c.kg;return{k:n.k,p:r3(n.p),to:n.to,inp:r1(n.inp),out:r1(o)}}),bag:r1([0,1,2,3,4].map(i=>bots.reduce((a,b)=>a+b.load[i],0))),p:r3(P.p),f:r3(P.f),map:pack()});
const KEY=k=>'ms2-'+k,readLocal=k=>{try{return JSON.parse(localStorage.getItem(KEY(k)))}catch(e){return null}};
let live=false,localOK=true;function save(){if(!live)return;const s=JSON.stringify(state());try{localStorage.setItem(KEY(size),s);localStorage.setItem('ms2-size',size);localOK=true}catch(e){localOK=false}save.last=s;return s}
// cloud copy: never overwrites one that has more play time than this one
const cloud={db:null,id:null,t:{},busy:false,at:0};
const cloudUp=(async()=>{try{const c=window.claude;if(!c?.use)return;const[db,u]=await Promise.all([c.use('db'),c.use('user')]);const id=await u?.id();if(!db||!id)return;cloud.db=db;cloud.id=id}catch(e){}})();
const cdoc=k=>cloud.db.doc('data/users/'+cloud.id+'/mars-'+k);
async function cloudRead(k){await cloudUp;if(!cloud.db)return null;try{const s=await cdoc(k).get(),d=s.exists?s.data():null;if(!s.metadata.fromCache||d)cloud.t[k]=d?.t||0;return d?.s?JSON.parse(d.s):null}catch(e){return null}}
async function cloudSave(force){if(!live||!cloud.db||cloud.busy||cloud.t[size]===undefined||(!force&&performance.now()-cloud.at<60000)||G.time<=cloud.t[size])return;const k=size,s=save.last;if(!s||s.length>250000)return;cloud.busy=true;cloud.at=performance.now();const t=G.time;try{await cdoc(k).set({s,t});cloud.t[k]=t}catch(e){}cloud.busy=false}
const wait=(p,ms)=>Promise.race([p,new Promise(r=>setTimeout(()=>r(null),ms))]);
const vec=o=>V(o.x,o.y,o.z).normalize();
function setup(d){for(const n of nodes)n.belt?.traverse(o=>o.isInstancedMesh&&o.dispose());beltG.clear();nodes=[];caps=[];bots.forEach(b=>scene.remove(b.m));bots=[];carM.forEach(m=>scene.remove(m));carM=[];devil=null;devM.visible=false;weather.w=0;bombs.forEach(b=>scene.remove(b.m));bombs.length=0;P.cd=P.buzz=0;stormK=0;flash.length=0;popN=popM=0;
 const f=fresh();G=d?{...f,...d,ups:{...f.ups,...d.ups},ship:f.ship.map((v,i)=>d.ship?.[i]||v)}:f;while(G.own.length<TOOLS.length)G.own.push(0);secDone.fill(0);if(d?.map)unpack(d.map);
 G.hexes=secDone.reduce((a,b)=>a+b,0);const ns=d?.nodes||[];for(const n of ns)addNode(n.k,vec(n.p),n.to<ns.length?n.to:-1,n);nodes.forEach(layBelt);if(d?.bag)give({sell:1},d.bag);
 G.cars.forEach(c=>{c.p=vec(c.p);c.f=flat(V(c.f.x,c.f.y,c.f.z),up(c.p));c.v=0;push(c,CARS[c.t].rad,0,CARS[c.t].over);addCar(c)});for(let i=0;i<G.bots;i++)spawnBot();for(let i=0;i<G.mops;i++)spawnBot(1);flags.forEach((g,i)=>g.f.visible=!!G.cert[i]);relics.forEach((g,i)=>{g.visible=!G.finds[i];g.out=0;g.h=H(RELIC[i])-1.6});
 P.p=G.p?vec(G.p):fromLoc(0,15);P.f=flat(G.f?V(G.f.x,G.f.y,G.f.z):V(0,0,-1),up(P.p));for(const k of['p','f','map','bag','nodes','size'])delete G[k];Object.assign(P,{y:H(P.p),vy:0,pitch:-.12,car:-1,build:false,in:false});inp.tog=false;$('tSweep').classList.remove('on');$('goal').dataset.g='none';bar();push(P,.45);scatter(true)}
const goHome=()=>{if(P.car>=0)use();P.p=fromLoc(0,15);P.f=V(0,0,-1);P.y=0;P.vy=0;scatter(true)};
setInterval(()=>{if(playing){save();cloudSave()}},15000);addEventListener('pagehide',()=>{if(playing){save();cloudSave(1)}});document.addEventListener('visibilitychange',()=>{if(document.hidden&&playing){save();cloudSave(1)}});

/* ---------- Loop ---------- */
let last=0,intro=0;
function tick(t){requestAnimationFrame(tick);const dt=min(.05,(t-last)/1000||.016);last=t;if(!ready)return;step(dt);ren.render(scene,cam);upload()}
function step(dt){const space=!playing||!$('map').hidden;
 if(playing){G.time+=dt;player(dt,!busy())}else intro+=dt*(calm?0:.045);
 robots(dt);belts(dt);pods(dt);fly(dt);if(playing)weather(dt);parkCars(dt);
 if(!playing){const w=innerWidth>innerHeight;OV.d.set(sin(intro+.5)*.8,.62,cos(intro+.5)*.8).normalize();OV.u.set(0,1,0);cam.position.copy(OV.d).multiplyScalar(orbitDist()*(w?.93:1.06));cam.up.copy(OV.u);cam.lookAt(0,0,0);if(w)cam.rotateY(.3);else cam.rotateX(-.2)}else if(space){orbit();labels()}
 if(space){ringM.visible=false;if(toolM)toolM.visible=false}scatter(false,space);heavens(space);
 relics.forEach((g,i)=>{if(!g.visible)return;const p=RELIC[i];if(g.out){g.h=lerp(g.h,H(p)+.25+sin(G.time*2)*.08,1-Math.exp(-dt*4));g.children[0].rotation.y+=dt}wpos(p,g.h,g.position)});
 flags.forEach((g,i)=>{if(g.f.visible)g.f.rotation.y=sin(G.time*2+i)*.18});
 for(let i=0;i<hexM.length;i++){const m=hexM[i],q=flash[i];m.visible=!!q&&!space;if(!q)continue;q.t+=dt*1.6;if(!m.q||m.q!==q){m.q=q;const u=groundUp(q.p,.9);place(m,q.p,H(q.p)+.12,frame(q.p).e,u);hexRing(m,q.h)}m.material.opacity=max(0,1-q.t);m.position.copy(wpos(q.p,H(q.p)+.12+q.t*.7))}for(let i=flash.length-1;i>=0;i--)if(flash[i].t>=1||flash.length>24)flash.splice(i,1);
 const u=P.p;for(let k=0;k<PN;k++){const v=pv[k];if(v.l>0){v.l-=dt;v.x-=u.x*dt*.7;v.y-=u.y*dt*.7;v.z-=u.z*dt*.7;pp[k*3]+=v.x*dt;pp[k*3+1]+=v.y*dt;pp[k*3+2]+=v.z*dt;pa[k]=max(0,v.l/v.m)*.42}else pa[k]=0}for(const a in pg.attributes)pg.attributes[a].needsUpdate=true;pu.h.value=ren.domElement.height*.7;
 if(playing){progress(dt);tank()}if(windG)windG.gain.setTargetAtTime(playing?.05+stormK*.5:0,ac.currentTime,.3)}
// title screen: three planets, each with its own save
const cards=k=>{const e=$('pl_'+k),s=cards.s?.[k];e.querySelector('small').textContent=s?`${num(s.hexes)} hexes done, ${(s.time/3600).toFixed(1)} h played`:`${num(10*MAPS[k].f**2)} hexes, ${MAPS[k].hours}`;e.querySelector('span').textContent=s?'Continue':'New game'};
const newer=(a,b)=>!a?b:!b?a:b.time>a.time?b:a;
const loaded={k:null,t:0};
async function choose(k,play){const me=choose.n=(choose.n||0)+1,btn=v=>document.querySelectorAll('#planets button').forEach(b=>b.disabled=v);live=false;if(play){btn(true);$('load').hidden=false;$('load').textContent='Finding your save…'}
 const s=newer(cards.s[k],play&&cards.c?.[k]?await wait(cards.c[k],7000):null);if(me!==choose.n)return;cards.s[k]=s;
 if(!(ready&&loaded.k===k&&loaded.t===(s?.time||0))){loaded.k=null;if(!await buildWorld(k,f=>$('load').textContent=`Building the planet: ${round(f*100)}%`)||me!==choose.n)return;
  try{setup(s)}catch(e){console.error(e);if(!await buildWorld(k))return;setup(null)}loaded.k=k;loaded.t=s?.time||0}
 if(!play)return;loaded.k=null;live=true;playing=true;$('title').hidden=true;$('hud').hidden=false;btn(false);$('load').hidden=true;document.activeElement?.blur();hud();if(!isT()&&!locked)toast('Click to look around','Press Esc for the menu.',3500)}
async function toTitle(){save();await wait(cloudSave(1),3000);live=false;playing=false;document.exitPointerLock?.();PAN.forEach(q=>$(q).hidden=true);$('hud').hidden=true;$('title').hidden=false;cards.s={};for(const k in MAPS){cards.s[k]=readLocal(k);cards(k)}loaded.k=null;choose(size,false)}
for(const k in MAPS)$('pl_'+k).onclick=()=>{audio();lockSoon();choose(k,true)};
function lockSoon(){playing=true;lock();playing=false}
$('quit').onclick=toTitle;$('home').onclick=()=>{goHome();close()};$('again').onclick=toTitle;
$('reset').onclick=async e=>{const b=e.target;if(!b.dataset.s){b.dataset.s=1;b.textContent='Tap again to erase this planet';setTimeout(()=>{b.dataset.s='';b.textContent='Start this planet over'},3500);return}b.dataset.s='';b.textContent='Start this planet over';const k=size;live=false;playing=false;try{localStorage.removeItem(KEY(k))}catch(_){}if(cloud.db)try{await wait(cdoc(k).delete(),4000);cloud.t[k]=0}catch(_){}PAN.forEach(q=>$(q).hidden=true);$('hud').hidden=true;$('title').hidden=false;cards.s[k]=null;if(cards.c)cards.c[k]=null;loaded.k=null;choose(k,true)};
async function start(d){cards.s={};for(const k in MAPS){cards.s[k]=readLocal(k);if(d?.save?.size===k)cards.s[k]=newer(cards.s[k],d.save);cards(k)}
 let k='small';try{k=localStorage.getItem('ms2-size')||k}catch(e){}if(!MAPS[k])k='small';requestAnimationFrame(tick);choose(k,false);
 cards.c={};for(const k in MAPS)(cards.c[k]=cloudRead(k)).then(s=>{if(s){cards.s[k]=newer(cards.s[k],s);cards(k)}})}
const hot=window.claude?.hot;hot?.snapshot?.(()=>playing?{save:JSON.parse(save())}:{});hot?.ready?hot.ready(start):start(hot?.data);
window.marsSweepers={at,fr:frame,loc,spawnBot,cap:()=>P.car>=0?carCap(G.cars[P.car]):tankCap(),get G(){return G},get M(){return M},get PR(){return PR},get HL(){return HL},get HN(){return HN},get nodes(){return nodes},get bots(){return bots},get caps(){return caps},get dust(){return dust},get ROCKS(){return ROCKS},get hexDone(){return hexDone},get hsum(){return hsum},get hinit(){return hinit},P,inp,keys,BB,step,sweep,off,up,bd,dist,fromLoc,H,V,use,pick,station,hud,open,close,put,startBuild,targets,addNode,layBelt,aimNode,dropNode,setup,state,choose,OV,give,tot,hexAt,hexV,finish,spawnCar,scatter,save,toTitle,buildWorld};
}

