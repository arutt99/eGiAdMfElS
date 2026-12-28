// The Neighborhood: state, rules, scoring and bots. Pure functions over a JSON-safe state (no DOM).
const streets=['Palm Lane','Cedar Drive','Sunset Blvd'], letters='ABC',
  acts=['Fence','Park','Pool','Worker','Extend','Upgrade'],
  frequency=[2,2,3,4,5,6,6,7,6,6,5,4,3,2,2],
  // Classic is the printed sheet every new game uses; its values are fixed. Blueprint only remains for games saved on it.
  boards=[
   {name:'Classic',size:[10,11,12],water:[[3,7,8],[1,4,8],[2,7,11]],
    parks:[[0,2,4,10],[0,2,4,6,14],[0,2,4,6,8,18]],
    prices:[[1,3],[2,3,4],[3,4,5,6],[4,5,6,7,8],[5,6,7,8,10],[6,7,8,10,12]],
    pool:[0,3,6,9,13,17,21,26,31,36],extension:[0,1,3,6,9,12,16,20,24,28],refusal:[0,0,3,5],circle:[0,3,8],rank:[7,4,1]},
   {name:'Blueprint',size:[8,12,13],water:[[],[1,3,6,12],[2,5,6,9,11]],
    parks:[[0,2,4,6,8,10,20],[0,2,4,6,10],[0,2,5]],
    prices:[[1,2,4],[2,3,5],[3,4,6],[4,5,6,8],[5,6,7,9],[6,7,8,11]],
    pool:[0,3,6,10,14,18,23,28,33,38],extension:[0,1,2,4,6,9,12,15,18,21],refusal:[0,3,6,10],circle:[0,4,7],rank:[9,3,0]}
  ],
  rivals=[
   {name:'Personal best',plans:'ABC',rates:[0,0,0,0,0,0]},
   {name:'Ellis',plans:'A',rates:[1,1,1,1,2,2]},
   {name:'June',plans:'BC',rates:[2,2,2,1,2,2]},
   {name:'Hugo',plans:'AB',rates:[2,1,4,2,3,2]},
   {name:'Iris',plans:'AC',rates:[3,2,3,1,2,2]},
   {name:'Otis',plans:'ABC',rates:[3,4,5,2,4,3]}
  ];
const sum=a=>a.reduce((s,v)=>s+v,0),copy=o=>JSON.parse(JSON.stringify(o)),range=n=>Array.from({length:n},(_,i)=>i);
function shuffle(a){for(let i=a.length-1;i>0;i--){let j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
const pick=a=>a[Math.floor(Math.random()*a.length)];
// The rulebook gives the count of each number and action but not which share a card, so this is a
// fixed, balanced assignment of actions to the 63 numbers. Both faces move together.
const deck=frequency.flatMap((n,i)=>range(n).map(()=>i+1)).map((n,i)=>({n,a:[0,5,1,3,1,0,5,2,4][i%9]}));
const goal=(sizes,hi,lo,extras={})=>({sizes:[...sizes].map(Number),hi,lo,...extras});
const normal=[
 [goal('111111',8,4),goal('2222',8,4),goal('333',8,4),goal('444',10,5),goal('44',6,3),goal('55',8,4),goal('66',10,5)],
 [goal('1114',9,5),goal('115',8,4),goal('116',9,5),goal('223',7,3),goal('25',7,3),goal('224',8,4),goal('36',8,4)],
 [goal('123',7,4),goal('124',8,4),goal('135',10,5),goal('156',13,7),goal('1125',12,6),goal('234',11,6),goal('235',13,7)]
];
const advanced=[
 [goal('111111',9,5,{edge:true}),goal('26',7,4,{row:0}),goal('344',10,5,{row:1}),goal('336',11,6,{row:2}),goal('44',10,5,{circles:1}),goal('223',12,6,{circles:2})],
 [goal('112',8,4,{pool:1}),goal('233',11,6,{pool:1}),goal('56',15,8,{pool:1,ext:1}),goal('224',10,5,{ext:1}),goal('45',14,7,{ext:2})],
 [goal('',7,4,{track:'parks',target:7}),goal('',7,4,{track:'each',target:3}),goal('',8,4,{track:'full',target:2}),goal('',7,4,{track:'workers',target:5}),goal('',8,4,{track:'up',target:6}),goal('',9,5,{track:'max',target:3})]
];
const tracks={parks:'Build seven parks in total.',each:'Build at least two parks on each street.',full:'Fill the park tracks on two streets.',workers:'Hire five workers.',up:'Make six upgrades in total.',max:'Fully upgrade three estate sizes.'};
const short={parks:'7 parks',each:'2 per street',full:'2 full parks',workers:'5 workers',up:'6 upgrades',max:'3 maxed'};
function describe(p){
 if(p.track)return tracks[p.track];
 if(p.edge)return 'Fence off a single completed home at both ends of all three streets.';
 return 'Complete separate estates of '+p.sizes.join(', ').replace(/, ([0-9])$/,' and $1')+' homes'+(p.row!=null?' on '+streets[p.row]:p.circles?' on one street with at least '+p.circles+' roundabout'+(p.circles>1?'s':''):'')+'.'+(p.pool||p.ext?' Each estate needs '+[p.pool?'a built pool':'',p.ext?(p.ext===2?'two extensions':'an extension'):''].filter(Boolean).join(' and ')+'.':'');
}
function board(name,layout,bot=false){
 let size=boards[layout].size;
 return {name,layout,bot,rows:size.map(n=>Array(n).fill(null)),fences:size.map(n=>range(n+1).map(i=>i===0||i===n)),parks:[0,0,0],workers:0,pools:0,extensions:0,up:[0,0,0,0,0,0],circles:0,refused:0,claims:[0,0,0],last:''};
}
const trackCount=(b,t)=>({parks:sum(b.parks),each:b.parks.filter(v=>v>=2).length,full:b.parks.filter((v,i)=>v===boards[b.layout].parks[i].length-1).length,workers:b.workers,up:sum(b.up),max:b.up.filter((v,i)=>v===boards[b.layout].prices[i].length-1).length})[t];
const price=(b,i)=>boards[b.layout].prices[i][b.up[i]],pond=(b,r,c)=>boards[b.layout].water[r].includes(c+1);
function estates(b,all=false){
 let out=[];
 b.rows.forEach((row,r)=>{
  let l=0;
  for(let j=1;j<=row.length;j++)if(b.fences[r][j]){
   const cells=row.slice(l,j),full=cells.every(h=>h&&!h.circle);
   if(!cells[0]?.circle&&(all||full))out.push({r,l,end:j-1,size:j-l,id:r+'-'+l,full,filled:cells.filter(Boolean).length,lock:cells[0]?.lock,water:cells.filter(h=>h?.pool).length,ext:cells.filter(h=>h?.ext).length});
   l=j;
  }
 });return out;
}
const playable=(row,c,n)=>{
 if(row[c]||!Number.isInteger(n)||n<0||n>17)return false;
 for(let dir of [-1,1])for(let i=c+dir;i>=0&&i<row.length;i+=dir){
  let v=row[i];if(v){if(!v.circle&&(v.n-n)*dir<=0)return false;break}
 }
 return true;
};
function sites(b,n){
 const out=[];b.rows.forEach((row,r)=>row.forEach((v,c)=>{if(playable(row,c,n))out.push([r,c])}));return out;
}
function eligible(b,p){
 if(p.track)return [];
 return estates(b).filter(e=>!e.lock&&p.sizes.includes(e.size)&&(p.row==null||p.row===e.r)&&(!p.edge||!e.l||e.end===b.rows[e.r].length-1)&&(!p.circles||b.rows[e.r].filter(h=>h?.circle).length>=p.circles)&&(!p.pool||e.water>=p.pool)&&(!p.ext||e.ext>=p.ext));
}
// Fill missing slots without enumerating every combination of interchangeable estates.
function solution(b,p,selected=[]){
 if(p.track)return trackCount(b,p.track)>=p.target?[]:null;
 const es=eligible(b,p);
 for(let r of p.circles?[0,1,2]:[-1]){
  const available=es.filter(e=>r<0||e.r===r),chosen=selected.map(id=>available.find(e=>e.id===id)),left=p.sizes.slice();
  if(new Set(selected).size!==selected.length)continue;
  let valid=true;
  for(const e of chosen){
   const index=e?left.indexOf(e.size):-1;
   if(index===-1){valid=false;break}
   left.splice(index,1);
  }
  if(!valid)continue;
  for(let s of left){let e=available.find(x=>x.size===s&&!chosen.includes(x));if(e)chosen.push(e)}
  if(chosen.length===p.sizes.length)return chosen;
 }return null;
}
function worth(g,i){return g.taken[i]?g.plans[i].lo:g.plans[i].hi}
function lock(g,b,i,ids){
 if(b.claims[i])return false;
 const es=solution(b,g.plans[i],ids);if(!es)return false;
 b.claims[i]=worth(g,i);for(const e of es)for(let j=e.l;j<=e.end;j++)b.rows[e.r][j].lock=letters[i];
 return true;
}
function rank(n,others,awards=boards[0].rank){return n?awards[new Set(others.filter(x=>x>n)).size]||0:0}
function score(g,b,others=g.players){
 const es=estates(b),counts=range(6).map(i=>es.filter(e=>e.size===i+1).length),rates=counts.map((_,i)=>price(b,i)),z=boards[b.layout],[first,second,third]=z.rank;
 const w=g.mode==='solo'?(!g.level?[0,third,third,second,first][Math.min(b.workers,4)]:rank(b.workers,[g.gifts.filter(c=>c.a===3).length],z.rank)):rank(b.workers,others.map(p=>p.workers),z.rank);
 const points=[sum(b.claims),sum(b.parks.map((n,i)=>z.parks[i][n])),z.pool[b.pools],w,sum(counts.map((v,i)=>rates[i]*v)),-z.extension[b.extensions],-z.refusal[b.refused],-z.circle[b.circles]];
 return {points,total:sum(points),counts,rates,complete:sum(counts),name:b.name};
}
function rivalScore(g,b=g.players[0]){
 const def=rivals[g.level],rates=def.rates,counts=acts.map(()=>0),sets=[];
 let n=0,x=1;
 function close(){if(n)sets.push({n,x,score:n*x});n=0;x=1}
 for(let {a} of g.gifts){counts[a]++;if(!a)close();else{n+=a===4?rates[4]:1;if(a===5)x=rates[5]}}
 close();const sorted=sets.slice().sort((a,b)=>b.score-a.score);
 const points=g.level?[sum(g.rivalClaims),counts[1]*rates[1],counts[2]*rates[2],counts[3]*rates[3]+rank(counts[3],[b.workers],boards[b.layout].rank),sum(sorted.slice(0,5).map(s=>s.score)),counts[0]*rates[0]]:Array(6).fill(0);
 return {points,total:sum(points),complete:sets.length,counts,sets:sorted,name:def.name};
}
function standings(g){
 const entries=g.players.map((b,i)=>({...score(g,b),i}));
 if(g.mode==='solo'&&g.level)entries.push({...rivalScore(g),i:-1});
 return entries.sort((a,b)=>b.total-a.total||b.complete-a.complete);
}
function newGame(opts){
 const {mode,layout,level,names,variant,skill}=opts,solo=mode==='solo';
 let cards=shuffle(copy(deck)),plans=normal.map((pool,i)=>pick(variant===2?advanced[i]:variant===1?pool.concat(advanced[i]):pool));
 const players=names.map((name,i)=>board(name,layout,mode==='bots'&&i>0));
 const g={mode,layout,level,skill,variant,opts,players,plans,round:0,turn:0,taken:[false,false,false],history:[],gifts:[],rivalClaims:[0,0,0],offer:[],pass:false,over:false};
 if(solo){
  const checks=shuffle([0,1,2]);g.draw=cards.slice(20).concat(shuffle(cards.slice(0,20).concat({check:checks[0]})));g.discard=checks.slice(1).map(check=>({check}));
 }else g.stacks=range(3).map(i=>({draw:cards.slice(21*i,21*i+21),discard:[]}));
 deal(g);return g;
}
function deal(g){
 g.turn=0;g.round++;g.events=[];g.offer=[];
 if(g.mode==='solo'){
  while(g.offer.length<3){
   if(!g.draw.length){g.draw=shuffle(g.discard);g.discard=[];g.events.push('The discard pile was shuffled. Cards you gave away stay out.')}
   let c=g.draw.shift();
   if(c.check==null)g.offer.push(c);
   else{
    let i=c.check,who=g.level?rivals[g.level].name:'The council';
    if(rivals[g.level].plans.includes(letters[i])){
     g.rivalClaims[i]=worth(g,i);g.taken[i]=true;
     g.events.push(who+' claimed plan '+letters[i]+(g.level?' for '+g.rivalClaims[i]+' points.':'.')+(g.players[0].claims[i]?' Your award stays the same.':' It’s now worth '+g.plans[i].lo+' for you.'));
    }else g.events.push(who+' passed on plan '+letters[i]+'.');
   }
  }
 }else{
  g.stacks.forEach(s=>{let c=s.draw.shift();if(!s.draw.length){s.draw=shuffle(s.discard);s.discard=[]}s.discard.push(c);g.offer.push({n:s.draw[0].n,a:c.a,next:s.draw[0].a})});
 }
}
function draft(g){
 return {b:copy(g.players[g.turn]),ni:-1,ai:-1,gi:-1,stage:'number',delta:0,hire:true,notes:[],placed:null};
}
function combos(g,d,i){
 let out=[];
 g.offer.forEach(({a},j)=>{
  if((g.mode==='solo')===(i===j))return;
  for(let delta of (a===3&&d.b.workers<9?[-2,-1,0,1,2]:[0])){
   let n=g.offer[i].n+delta;
   if(sites(d.b,n).length)out.push({i,j,delta,n});
  }
 });return out;
}
const canRefuse=(g,d)=>!g.offer.some(c=>sites(d.b,c.n).length);
const action=(g,d)=>g.offer[d.ai]?.a,number=(g,d)=>g.offer[d.ni]?.n+d.delta;
function effects(b,a){
 let out=[];
 if(a===5){b.up.forEach((v,i)=>{if(v<boards[b.layout].prices[i].length-1)out.push([i])});return out}
 if(a!==0&&(a!==4||b.extensions>=9))return out;
 b.rows.forEach((row,r)=>row.forEach((h,c)=>{
  if(a===0){if(!b.fences[r][c]&&!(h?.lock&&row[c-1]?.lock))out.push([r,c])}
  else if(!h){for(let k of [c-1,c+1])if(row[k]&&!row[k].circle)out.push([r,c,k])}
 }));return out;
}
const pair=(g,d,j)=>{
 const choices=combos(g,d,d.ni).filter(o=>o.j===j).sort((a,b)=>Math.abs(a.delta)-Math.abs(b.delta));
 if(!choices.length)return false;
 d.ai=j;d.gi=g.mode==='solo'?3-d.ni-j:-1;d.stage='build';d.delta=choices[0].delta;d.hire=d.b.workers<9;return true;
};
function step(g,d,cmd,...args){
 const b=d.b,[r,c,k]=args,s=d.stage,a=action(g,d),solo=g.mode==='solo';
 if(cmd==='roundabout'&&g.variant&&b.circles<2&&b.rows[r]?.[c]===null){
  b.rows[r][c]={circle:true};b.circles++;b.fences[r][c]=b.fences[r][c+1]=true;d.notes.push('Roundabout on '+streets[r]);
  if(['number','action','build'].includes(s)){d.ni=d.ai=d.gi=-1;d.delta=0;d.stage='number'}
  return true;
 }
 if(cmd==='number'&&s==='number'&&combos(g,d,r).length){d.ni=r;if(solo)d.stage='action';else return pair(g,d,r);return true}
 if(cmd==='action'&&s==='action')return pair(g,d,r);
 if(cmd==='worker'&&s==='build'&&a===3&&b.workers<9&&Number.isInteger(r)&&Math.abs(r)<=2&&sites(b,g.offer[d.ni].n+r).length){d.delta=r;d.hire=r!==0||!!c;return true}
 if(cmd==='lot'&&s==='build'&&playable(b.rows[r],c,number(g,d))){
  let n=number(g,d);b.rows[r][c]={n};d.placed=[r,c];d.notes.push(n+' on '+streets[r]);
  let did=false;
  if(a===3&&d.hire){b.workers++;did=true;d.notes.push('Worker')}
  if(a===1&&b.parks[r]<boards[b.layout].parks[r].length-1){b.parks[r]++;did=true;d.notes.push('Park')}
  if(a===2&&pond(b,r,c)){b.pools++;b.rows[r][c].pool=true;did=true;d.notes.push('Pool')}
  d.toggle=did&&(a===1||a===2);d.used=did;
  d.stage=effects(b,a).length?'effect':'review';return true;
 }
 if(cmd==='toggle'&&d.toggle&&s==='review'){
  const [u,v]=d.placed;let change=d.used?-1:1;
  if(a===1)b.parks[u]+=change;
  if(a===2){b.pools+=change;b.rows[u][v].pool=!d.used}
  if(d.used)d.notes.splice(d.notes.indexOf(acts[a]),1);else d.notes.push(acts[a]);d.used=!d.used;return true;
 }
 if(cmd==='effect'&&s==='effect'&&effects(b,a).some(x=>x.length===args.length&&x.every((v,i)=>v===args[i]))){
  if(a===0){b.fences[r][c]=true;d.notes.push('Fence on '+streets[r])}
  if(a===4){let n=b.rows[r][k].n;b.rows[r][c]={n,ext:true};b.extensions++;d.extra=[r,c];d.notes.push(n+'B on '+streets[r])}
  if(a===5){b.up[r]++;d.notes.push('Size '+(r+1)+' upgrade')}
  d.stage='review';d.used=true;return true;
 }
 if(cmd==='skip'&&s==='effect'){d.stage='review';return true}
 if(cmd==='refuse'&&s==='number'&&canRefuse(g,d)){
  d.stage=solo?'give':'review';b.refused++;d.notes.push('Permit refused');return true;
 }
 if(cmd==='give'&&s==='give'&&g.offer[r]){d.gi=r;d.stage='review';return true}
 if(cmd==='claim'&&s==='review'&&lock(g,b,r,c)){
  d.notes.push('Plan '+letters[r]+' +'+b.claims[r]);d.toggle=false;return true;
 }
 return false;
}
function finished(b){return b.refused>=3||b.claims.every(Boolean)||b.rows.every(row=>row.every(Boolean))}
function commit(g,d){
 if(g.over||d.stage!=='review')return false;
 if(g.mode==='solo'){
  g.offer.forEach((c,i)=>(i===d.gi?g.gifts:g.discard).push(c));
  if(g.level)d.notes.push('Gave '+acts[g.offer[d.gi].a]);
 }
 d.b.last=d.notes.join(' · ');g.players[g.turn]=d.b;
 g.turn++;
 while(g.turn<g.players.length&&g.players[g.turn].bot){let bot=playBot(g,g.skill);bot.b.last=bot.notes.join(' · ');g.players[g.turn++]=bot.b}
 if(g.turn<g.players.length){g.pass=true;return true}
 g.turn=0;g.history.push(g.players.map(b=>b.last));
 g.taken=g.taken.map((v,i)=>v||g.players.some(b=>b.claims[i]));
 g.over=g.players.some(finished);
 if(!g.over){deal(g);if(g.mode==='pass')g.pass=true}
 return true;
}
// Bot decisions use the public offer and the bot's board. No future draws are read.
function room(row,c,n){
 let L=-1,H=18,l=c-1,h=c+1;
 while(l>=0&&!row[l])l--;
 while(h<row.length&&!row[h])h++;
 if(row[l]&&!row[l].circle)L=row[l].n;
 if(row[h]&&!row[h].circle)H=row[h].n;
 const left=c-l-1,right=h-c-1;
 return -2.6*(Math.max(0,left-n+L+1)+Math.max(0,right-H+n+1))-Math.abs(n-L-(H-L)*(left+1)/(left+right+2))*.43;
}
// How well the empty lots can still be filled. A gap needs enough distinct numbers between its
// neighbors, and common numbers (the middle of the deck) fill it sooner. Only Expert looks at this.
function outlook(b){
 let value=0;
 for(const row of b.rows){
  let low=0,gap=0;
  const close=high=>{
   if(gap){
    const open=Math.min(gap,high-low-1);
    let cards=0;for(let n=low+1;n<high;n++)cards+=frequency[n-1]||0;
    value+=open*Math.min(1,cards/(gap*5))-(gap-open)*1.5;
   }
   gap=0;
  };
  for(const h of row){
   if(!h)gap++;
   else if(h.circle){close(16);low=0}
   else{close(h.n);low=h.n}
  }
  close(16);
 }
 return value;
}
function position(g,b,level){
 const z=boards[b.layout];
 let value=sum(b.claims)+z.pool[b.pools]+sum(b.parks.map((p,i)=>z.parks[i][p]+p*.45))-z.extension[b.extensions]-z.refusal[b.refused]-z.circle[b.circles];
 value+=[0,3.6,5,5.9,6.6,7.2,7.6,8,8.2,8.3][b.workers];
 const all=estates(b,true);
 for(const e of all){
  let percent=e.filled/e.size;
  if(e.size<=6)value+=price(b,e.size-1)*(e.full?1:percent*percent*.65+.09);
  else value+=e.filled*.23;
 }
 value+=sum(b.up)*.35;
 if(level===2)value+=outlook(b)*2;
 if(level>0){
  g.plans.forEach((p,i)=>{
   if(b.claims[i])return;
   let awards=worth(g,i),left=p.sizes.slice();
   if(p.track){value+=Math.min(1,trackCount(b,p.track)/p.target)*awards*.65;return}
   let available=all.filter(e=>!e.lock&&(p.row==null||p.row===e.r)&&(!p.edge||!e.l||e.end===b.rows[e.r].length-1)).sort((a,b)=>b.filled-a.filled);
   for(const e of available){
    let idx=left.indexOf(e.size);if(idx===-1)continue;left.splice(idx,1);
    let part=.36+e.filled/e.size*.64;
    if(p.pool&&!e.water)part*=.5;
    if(p.ext&&e.ext<p.ext)part*=.5;
    value+=awards/p.sizes.length*part*(level===2?.84:.55);
   }
   if(!left.length&&solution(b,p))value+=awards*.57;
  });
 }
 return value;
}
function playBot(g,level=1){
 const preferences=[[0,1],[2,2],[5,0],[3,1],[4,5]][(g.turn+4)%5];
 const d=draft(g),moves=[],noise=[3.2,1.25,.26][level],breadth=[2,4,6][level],pull=level===2?.3:.53;
 function options(){
  g.offer.forEach((card,i)=>{
   const list=[];
   for(const {n,delta} of combos(g,d,i))for(const [r,c] of sites(d.b,n)){
    const row=d.b.rows[r],a=card.a,water=pond(d.b,r,c);
    let quality=room(row,c,n)+Math.random()*noise+(water?(a===2?6:-1):0);
    if(a===1)quality+=d.b.parks[r]===boards[d.b.layout].parks[r].length-1?-5:d.b.parks[r]*.8;
    if(row[c-1]||row[c+1])quality+=.54;
    if(d.b.fences[r][c]||d.b.fences[r][c+1])quality+=.55;
    if(level>0&&g.plans[0].row===r)quality+=1;
    if(preferences.includes(a))quality+=1.35;
    if(r===g.turn%3)quality+=.82;
    list.push({i,delta,r,c,quality});
   }
   moves.push(...list.sort((a,b)=>b.quality-a.quality).slice(0,breadth));
  });
 }
 options();
 if(!moves.length&&g.variant&&d.b.circles<2){
  let best=0,where=null;
  d.b.rows.forEach((row,r)=>row.forEach((h,c)=>{
   if(h)return;row[c]={circle:true};
   let count=sum(g.offer.map(({n})=>sites(d.b,n).length));row[c]=null;
   if(count>best){where=[r,c];best=count}
  }));
  if(where){step(g,d,'roundabout',...where);options()}
 }
 let best=-Infinity,choice=d;
 if(!moves.length)step(g,d,'refuse');
 for(let {i,delta,r,c,quality} of moves){
  const trial=copy(d);step(g,trial,'number',i);
  if(g.offer[i].a===3)step(g,trial,'worker',delta,true);
  step(g,trial,'lot',r,c);
  const opts=trial.stage==='effect'?[null,...effects(trial.b,g.offer[i].a)]:[null];
  for(const effect of opts){
   const alt=opts.length===1?trial:copy(trial);
   if(effect)step(g,alt,'effect',...effect);else if(alt.stage==='effect')step(g,alt,'skip');
   let utility=position(g,alt.b,level)+quality*pull+Math.random()*noise;
   if(utility>best){best=utility;choice=alt}
  }
 }
 for(let i of [0,1,2].sort((a,b)=>worth(g,b)-worth(g,a)))if(!choice.b.claims[i]&&solution(choice.b,g.plans[i]))step(g,choice,'claim',i,[]);
 return choice;
}
// Is this a saved game the rules can carry on with? Anything else is dropped rather than crashing the page.
const stages=['number','action','build','effect','give','review'];
function validBoard(g,b){
 const whole=v=>Number.isInteger(v)&&v>=0,z=boards[g.layout];
 return !!b&&typeof b.name==='string'&&b.layout===g.layout&&b.rows.length===3&&b.rows.every((row,r)=>row.length===z.size[r]&&row.every(h=>h===null||h.circle===true||whole(h.n)&&h.n<=17))
  &&b.fences.length===3&&b.fences.every((f,r)=>f.length===z.size[r]+1&&f[0]&&f[f.length-1])
  &&b.parks.every((n,r)=>whole(n)&&n<z.parks[r].length)&&b.up.length===6&&b.up.every((n,i)=>whole(n)&&n<z.prices[i].length)
  &&whole(b.workers)&&b.pools<z.pool.length&&b.extensions<z.extension.length&&b.refused<z.refusal.length&&b.circles<z.circle.length&&b.claims.length===3;
}
function validDraft(g,d){
 return !!d&&stages.includes(d.stage)&&validBoard(g,d.b)&&Array.isArray(d.notes)&&[d.ni,d.ai,d.gi].every(i=>Number.isInteger(i)&&i>=-1&&i<3)&&(d.stage!=='action'||d.ni>=0)&&(!['build','effect'].includes(d.stage)||d.ni>=0&&d.ai>=0);
}
function validSave(g,d){
 try{
  const card=c=>Number.isInteger(c.n)&&acts[c.a]!==undefined;
  return ['solo','bots','pass'].includes(g.mode)&&!!boards[g.layout]&&!!rivals[g.level]&&g.players.length>0&&g.players.every(b=>validBoard(g,b))
   &&(!g.before||g.before.every(b=>validBoard(g,b)))&&g.plans.length===3&&g.plans.every(p=>Array.isArray(p.sizes)&&p.hi>0)
   &&g.offer.length===3&&g.offer.every(card)&&g.gifts.every(card)&&Array.isArray(g.history)&&(g.mode==='solo'?Array.isArray(g.draw)&&Array.isArray(g.discard):g.stacks.length===3)
   &&g.turn>=0&&(g.over?g.players.some(finished):g.turn<g.players.length&&validDraft(g,d));
 }catch{return false}
}
export {validSave,validDraft,streets,acts,frequency,boards,rivals,deck,normal,advanced,short,describe,letters,copy,range,sum,board,price,pond,trackCount,estates,playable,sites,eligible,solution,worth,rank,score,rivalScore,standings,newGame,draft,combos,canRefuse,action,number,effects,step,finished,commit,playBot};
