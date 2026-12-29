const uid=s=>s.charCodeAt(0)-65,ids=s=>s.split('').map(uid);
export const tag=i=>String.fromCharCode(i+65);
export const maps=[];
function map(name,goal,feature,icon,info,points,blue,red,special,routes,faces,limits={}){
 const xy=points.split(' ').map(s=>s.split(',').map(Number)),adj=xy.map(()=>[]),edges=[],home=xy.map((_,i)=>blue.includes(tag(i))?0:red.includes(tag(i))?1:-1);
 function connect(a,b){
  if(a===b||adj[a].includes(b))return;
  adj[a].push(b);adj[b].push(a);edges.push([a,b])
 }
 const regions=faces.map(([str,w,x,y])=>{
   let edge=ids(str);edge.forEach((v,i)=>connect(v,edge[(i+1)%edge.length]));
   return {edge,need:edge.filter(i=>home[i]<0),w,x,y}
 });
 routes.split(' ').forEach(s=>ids(s).forEach((v,i,a)=>i&&connect(a[i-1],v)));
 maps.push({name,goal,feature,icon,info,xy,home,adj,edges,regions,hq:[ids(blue),ids(red)],special:ids(special),limit:xy.map((_,i)=>limits[tag(i)]||'')})
}
map("Willow Crossing",7,"Recall","return","Bring another one of your visible toys back to your hand from anywhere on the board.",
"84,99 265,83 500,100 735,83 916,99 228,221 772,221 83,300 500,300 917,300 228,379 772,379 84,501 265,517 500,500 735,517 916,501","H","J","BDNP","",[
 ["HAFIKM",3,307,300],["JEGILQ",3,693,300],["BFC",1,350,144],["DCG",1,650,144],["FCGI",2,500,200],["KILO",2,500,400],["KNO",1,350,456],["OLP",1,650,456]]);
map("Ribbon Skies",8,"Tailwind","draw","Draw one toy from your reserve after resolving your toy’s power.",
"130,94 315,94 500,94 685,94 870,94 75,300 245,300 415,300 585,300 755,300 925,300 130,506 315,506 500,506 685,506 870,506","F","K","GHIJ","",[
 ["FAGL",1,167,300],["AGB",1,226,155],["BHC",1,408,155],["CID",1,592,155],["DJE",1,774,155],["GBHM",2,330,300],["HCIN",2,500,300],["IDJO",2,670,300],["JEKP",1,833,300],["LGM",1,226,445],["MHN",1,408,445],["NIO",1,592,445],["OJP",1,774,445]]);
map("Ember Crater",7,"Eruption","move","Move a neighboring enemy toy to a base one step from that toy. Ignore strength and connections. Its new base and its power do not activate.",
"85,95 292,95 500,95 708,95 915,95 85,300 292,300 500,300 708,300 915,300 85,505 292,505 500,505 708,505 915,505","A","O","DL","BAF JON",[
 ["BCHGF",3,353,197],["CDIH",2,604,197],["DEJI",2,811,197],["FGLK",2,189,403],["GHML",2,396,403],["HIJNM",3,647,403]]);
map("Lantern Hollow",7,"Rewind","revive","Choose a toy from your own discard pile and put it back in your hand.",
"79,120 90,406 233,78 233,267 233,522 360,204 360,396 500,85 500,300 500,515 640,204 640,396 767,78 767,333 767,522 910,194 921,480","A","Q","CEMO","BAD PNQP",[
 ["CDF",1,271,176],["BDFG",2,241,354],["BEG",1,220,440],["FGI",1,408,300],["FHKI",2,500,181],["GILJ",2,500,419],["IKL",1,592,300],["KMP",1,780,160],["KPNL",2,759,246],["LNO",1,729,424]]);
map("Castaway Keys",5,"Twin forts","fort","Blue has two headquarters. Either one can start a chain. Red wins by capturing either one. All bases are ordinary.",
"83,98 83,510 95,300 249,90 249,225 265,396 477,98 477,295 695,98 695,295 865,98 813,422 406,514 613,514 912,263","AB","O","","BM",[
 ["ADEC",1,163,180],["CEGHF",3,348,303],["GIJH",2,586,190],["FHJL",2,578,345],["IKOJ",1,795,185],["FLNM",2,517,453]]);
map("Tumbleweed Gulch",8,"Pin down","target","Pick one hidden enemy toy. It stays in the opponent’s hand but cannot be played on their next turn.",
"78,125 78,300 78,475 303,125 303,300 303,475 500,78 500,226 500,374 500,522 697,125 697,300 697,475 922,125 922,300 922,475","B","O","EGJL","",[
 ["ADEFCB",3,193,300],["DEH",1,368,218],["EFI",1,368,382],["DGKH",2,500,152],["EHLI",2,500,300],["FIMJ",2,500,448],["HKL",1,632,218],["ILM",1,632,382],["KNOPML",3,807,300]]);
map("Splash Lagoon",6,"Number gates","lock","Only the printed ranks may enter a marked space, including a fort. Wild toys cannot enter these gates. Both teams have two forts.",
"82,92 246,92 408,92 570,92 733,92 918,92 92,300 267,300 500,300 733,300 908,300 82,508 267,508 430,508 592,508 754,508 918,508","AL","FQ","BDINP","AG LH FJ KQ",[
 ["GBH",1,202,231],["BCIH",2,348,190],["CDEI",2,514,182],["EJI",1,652,228],["HIM",1,348,372],["MION",2,486,418],["IJPO",2,652,410],["JPK",1,798,369]],{B:"12",D:"345",F:"67",I:"67",L:"67",N:"345",P:"12"});
map("Orbit Station",7,"Power shield","shield","Shield bases cancel toy powers, including Scout’s jump. You need a connected route to enter. Wild strength still applies.",
"84,95 84,505 193,253 300,95 335,300 300,505 500,116 500,300 500,484 700,95 665,300 700,505 807,347 916,95 916,505","A","O","GHI","",[
 ["ABEC",1,161,339],["CDE",1,279,216],["BEF",1,223,428],["DGE",1,378,173],["EFI",1,378,427],["EGH",1,440,239],["EHI",1,440,361],["GJK",1,622,173],["GHK",1,560,239],["HIK",1,560,361],["IKL",1,622,427],["JNK",1,777,172],["KML",1,721,384],["KNOM",1,839,261]]);
export const toys=[
 ["Pip","Wild","Can cover any toy, even a 7. Any rank can cover Pip.", "wild"],
 ["Winnie","Draw 2","Draw up to two toys from your reserve.","draw"],
 ["Major","Play again","Place another toy now and use its power too.","plus"],
 ["Blitz","Knock out","Discard one visible rival toy that is a single path away.","hit"],
 ["Scout","Jump","Land on any base, no route needed. Taking a fort still needs one.","jump"],
 ["Zapp","Zap hand","Discard one random toy from the opponent’s hand, face up.","zap"],
 ["Nova","Draw 1","Draw one toy from your reserve.","draw"],
 ["Rex","Power 7","The strongest numbered toy. Only Pip can cover an enemy Rex.","crown"]
];
export const rank=n=>n===0?'★':String(n),side=n=>n?'Red':'Blue';
export const shuffle=a=>{for(let i=a.length-1;i>0;i--){let j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
// Three of each toy, less four set aside unseen.
const randomDeck=()=>shuffle(Array.from({length:24},(_,i)=>i%8)).slice(4);
// A game: m board, p whose turn, d reserves, h hands, lock pinned hand slots, bin discards, st the stack
// on each base (8 * team + toy), own who claimed each region, q powers still to resolve, end the result.
export function deal(m,p=Math.random()<.5?0:1){
 let d=[randomDeck(),randomDeck()],h=d.map((a,j)=>a.splice(0,p===j?3:4)),b=maps[m];
 return {m,p,d,h,lock:[[],[]],bin:[[],[]],score:[0,0],turn:1,st:b.xy.map(()=>[]),own:b.regions.map(()=>-1),q:[],end:null}
}
export const peek=(s,i)=>s.st[i][s.st[i].length-1]??-1,owner=(s,i)=>peek(s,i)>>3;
export function connected(s,p){
 let b=maps[s.m],todo=b.hq[p].slice(),link=b.xy.map(()=>false);
 for(let i of todo)link[i]=true;
 for(let i of todo)for(let j of b.adj[i])if(!link[j]){link[j]=true;if(owner(s,j)===p)todo.push(j)}
 return link
}
// Orbit Station's shield bases switch toy powers off.
export const shielded=(m,i)=>m===7&&maps[m].special.includes(i);
// Can p put toy n on base i? link marks the bases p has a route to.
export function legal(s,p,n,i,link){
 let b=maps[s.m],fort=b.home[i],t=peek(s,i);
 if(fort===p||b.limit[i]&&!b.limit[i].includes(n))return false;
 if(!link[i]&&!(n===4&&fort<0&&!shielded(s.m,i)))return false;
 return t<0||(t>>3)===p||n===0||n>(t&7)
}
export const drawNum=(s,p,k=2)=>Math.min(k,8-s.h[p].length,s.d[p].length);
export const phase=s=>s.q[0]?.type||'main';
// Every move open to the player whose turn it is. unique skips second copies of the same toy.
export function options(s,unique=false){
 if(s.end)return [];
 const p=s.p,e=1-p,b=maps[s.m],f=s.q[0]||{},a=[],t=phase(s),i=f.i;
 if(t==='main'||t==='extra'){
  let link=connected(s,p),seen=0;
  if(t==='main'&&drawNum(s,p))a.push({t:'draw'});
  s.h[p].forEach((n,k)=>{
    if(s.lock[p].includes(k)||(unique&&(seen&(1<<n))))return;
    seen|=1<<n;
    for(let j=0;j<link.length;j++)if(legal(s,p,n,j,link))a.push({t:'play',k,j})
  })
 }else if(t==='refill'||t==='bonus'){
  if(drawNum(s,p,f.n))a.push({t})
 }else if(t==='zap'){
   if(s.h[e].length)a.push({t})
 }else if(t==='hit'||t==='push'){
  for(let j of b.adj[i])if(owner(s,j)===e){
   if(t==='hit')a.push({t,j});
   else for(let to of b.adj[j])if(b.home[to]<0)a.push({t,j,to})
  }
 }else if(t==='recall'){
  if(s.h[p].length<8)b.xy.forEach((_,j)=>{if(i!==j&&owner(s,j)===p)a.push({t,j})})
 }else if(t==='revive'){
  if(s.h[p].length<8)s.bin[p].forEach((_,k)=>a.push({t,k}))
 }else if(t==='pin'){
  s.h[e].forEach((_,k)=>{if(!s.lock[e].includes(k))a.push({t,k})})
 }
 if(f.type)a.push({t:'skip'});
 return a
}
// A name for a move, to tell whether two are the same.
export const key=a=>[a.t,a.k,a.j,a.to].join('/');
export function clone(s){
 return {...s,st:s.st.slice(),h:s.h.map(a=>a.slice()),d:s.d.map(a=>a.slice()),lock:s.lock.map(a=>a.slice()),bin:s.bin.map(a=>a.slice()),score:s.score.slice(),own:s.own.slice(),q:s.q.slice()}
}
function claim(s){
 const b=maps[s.m];
 for(let k=0;k<s.own.length;k++)if(s.own[k]===-1){
  let r=b.regions[k],p=owner(s,r.need[0]);
  if(p>=0&&r.need.every(i=>owner(s,i)===p)){s.own[k]=p;s.score[p]+=r.w}
 }
 for(let p of [s.p,1-s.p])if(s.score[p]>=b.goal){s.end={p,why:'medals'};break}
}
function take(s,p,k){
 let [n]=s.h[p].splice(k,1);
 s.lock[p]=s.lock[p].filter(a=>a!==k).map(a=>a>k?a-1:a);
 return n
}
// Plays one move and returns the new state. The old one is left alone.
export function step(src,a,rand=Math.random){
 let s=clone(src),b=maps[s.m],p=s.p,e=1-p,f=s.q.shift(),{t,k,j,to}=a;
 if(t==='play'){
  let n=take(s,p,k),special=b.special.includes(j);
  s.st[j]=[...s.st[j],8*p+n];
  if(b.home[j]===e){s.end={p,why:'fort',j};return s}
  claim(s);
  if(!shielded(s.m,j)){
   let type=['','refill','extra','hit','','zap','refill',''][n];
   if(type)s.q.unshift({type,i:j,n:n===1?2:1});
   if(special&&s.m<6)s.q.push({type:['recall','bonus','push','revive','','pin'][s.m],i:j,n:1})
  }
 }else if(t==='draw'||t==='refill'||t==='bonus'){
  s.h[p].push(...s.d[p].splice(0,drawNum(s,p,f?.n||2)))
 }else if(t==='zap')s.bin[e].push(take(s,e,Math.floor(rand()*s.h[e].length)));
 else if(t==='hit'||t==='push'||t==='recall'){
  let v=peek(s,j);s.st[j]=s.st[j].slice(0,-1);
  if(t==='hit')s.bin[e].push(v&7);
  if(t==='recall')s.h[p].push(v&7);
  if(t==='push')s.st[to]=[...s.st[to],v];
  claim(s)
 }else if(t==='pin')s.lock[e].push(k);
 else if(t==='revive')s.h[p].push(...s.bin[p].splice(k,1));
 if(s.end)return s;
 while(s.q.length&&options(s,true).length===1)s.q.shift();
 if(!s.q.length){
  s.p=e;s.turn++;s.lock[p]=[];
  if(!options(s,true).length)s.end={p:s.score[e]>s.score[p]?e:p,why:'stuck',stuck:e}
 }
 return s
}
// Is this a saved game that can be picked up again?
export function validSave(s){
 try{
  const b=maps[s.m],two=a=>Array.isArray(a)&&a.length===2,toy=n=>Number.isInteger(n)&&n>=0&&n<8;
  return !!b&&(s.p===0||s.p===1)&&Number.isInteger(s.turn)&&s.st.length===b.xy.length&&s.own.length===b.regions.length
   &&[s.h,s.d,s.bin,s.lock,s.score].every(two)&&Array.isArray(s.q)
   &&s.st.flat().every(v=>Number.isInteger(v)&&v>=0&&v<16)
   &&[0,1].every(p=>[s.h[p],s.d[p],s.bin[p]].flat().every(toy)
    &&s.h[p].length+s.d[p].length+s.bin[p].length+s.st.flat().filter(v=>v>>3===p).length===20)
   &&(!!s.end||options(s).length>0)
 }catch{return false}
}
