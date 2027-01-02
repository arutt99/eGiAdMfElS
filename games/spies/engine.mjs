// The rules. A card is a number: its suit times 16 plus its rank. Blue (suit 0) is trump; 64 to 67 are escapes.
export const range=n=>Array.from({length:n},(_,i)=>i);
export const suit=c=>c>>4,rank=c=>c&15,wild=c=>c>=64,trump=c=>suit(c)===0;
export const PASS=-1,ZERO=-2; // ZERO is the double-cross: take every bid back and aim for no tricks.
export const SIZE=[0,0,15,16,15,12],ROUNDS=3;
const sum=a=>a.reduce((t,x)=>t+x,0),order=(a,b)=>a-b;
const top=n=>n<4?12:15;

export function deck({n,escape}){
 const a=range(4).flatMap(s=>range(top(n)).map(r=>s*16+r+1));
 return escape?a.concat(64,65,66,67):a
}
export function shuffle(a,rnd=Math.random){
 for(let i=a.length-1;i>0;i--){const j=Math.floor(rnd()*(i+1));[a[i],a[j]]=[a[j],a[i]]}
 return a
}
// opt: n players, bot level, and the cross, escape and simple rules. Every deal and move is kept, so a save can be replayed.
export function create(opt,hands){return deal({opt,n:opt.n,deals:[],moves:[],scores:[],totals:range(opt.n).map(()=>5)},hands)}
export function nextRound(g,hands){return deal({opt:g.opt,n:g.n,deals:g.deals,moves:g.moves,scores:g.scores,totals:g.totals},hands)}
function deal(base,hands){
 const {n,opt}=base,round=base.scores.length+1,first=(round-1)%n,cards=hands?null:shuffle(deck(opt));
 hands=(hands||range(n).map(()=>cards.splice(0,SIZE[n]))).map(h=>h.slice().sort(order));
 return {...base,round,first,turn:first,max:top(n),limit:8-n,phase:'bid',table:[],past:[],calls:[],count:0,
  deals:[...base.deals,hands],moves:[...base.moves,[]],
  p:hands.map(h=>({hand:h.slice(),bids:[],done:[],extra:[],returned:[],voids:0,pass:false}))}
}
// Only the first player to pass may double-cross, and only with something to take back.
export const canCross=(g,i=g.turn)=>g.opt.cross&&g.p[i].bids.length>0&&!g.p.some(x=>x.pass);
// The first card that isn't an escape sets the suit.
export function lead(t){for(const x of t)if(!wild(x.c))return suit(x.c);return -1}
export const legal=(hand,l)=>l<0||!hand.some(c=>suit(c)===l)?hand:hand.filter(c=>suit(c)===l||wild(c));
export const beats=(c,w)=>!wild(c)&&(wild(w)||(suit(c)===suit(w)?c>w:trump(c)));
export function winner(t){let a=t[0];for(const x of t)if(beats(x.c,a.c))a=x;return a}
export const covers=(b,c,l)=>!wild(c)&&(suit(b)===l||suit(b)===suit(c)||rank(b)===rank(c));
export const open=p=>p.bids.filter(b=>!p.done.includes(b));
export function eligible(g){const w=winner(g.table);return open(g.p[w.i]).filter(b=>covers(b,w.c,lead(g.table)))}
// Every move the player to act may make.
export function options(g){
 const p=g.p[g.turn];
 if(g.phase==='bid')return [...(p.bids.length<g.limit?p.hand.filter(c=>!wild(c)):[]),PASS,...(canCross(g)?[ZERO]:[])];
 if(g.phase==='play')return legal(p.hand,lead(g.table));
 if(g.phase==='cover'){const a=eligible(g);return a.length?a:[PASS]}
 return []
}
const pull=(a,c)=>a.splice(a.indexOf(c),1);
export function move(g,c){
 if(!options(g).includes(c))throw new Error('Illegal move '+c);
 const i=g.turn,p=g.p[i];
 g.moves[g.moves.length-1].push(c);
 if(g.phase==='bid'){
  g.calls.push({i,c,n:p.bids.length});
  if(c>=0){pull(p.hand,c);p.bids.push(c)}
  else{
   if(c===ZERO){p.returned=p.bids.splice(0);p.hand=p.hand.concat(p.returned).sort(order)}
   p.pass=true
  }
  // The last player to pass leads.
  if(g.p.every(x=>x.pass)){g.phase='play';g.count=Math.min(...g.p.map(x=>x.hand.length))}
  else do g.turn=(g.turn+1)%g.n;while(g.p[g.turn].pass)
 }else if(g.phase==='play'){
  const l=lead(g.table);
  if(l>=0&&!wild(c)&&suit(c)!==l)p.voids|=1<<l;
  pull(p.hand,c);g.table.push({i,c});
  if(g.table.length===g.n){g.turn=winner(g.table).i;g.phase='cover'}
  else g.turn=(i+1)%g.n
 }else{
  if(c>=0)p.done.push(c);else p.extra.push(winner(g.table).c);
  g.past.push({table:g.table,i,b:c});g.table=[];
  if(g.p.some(x=>!x.hand.length)){
   g.phase='score';
   const row=score(g.p,g.opt.simple);
   g.scores=[...g.scores,row];g.totals=g.totals.map((t,j)=>t+row[j].delta)
  }else g.phase='play'
 }
 return g
}
export function score(ps,simple){
 const zero=p=>!p.bids.length&&!p.extra.length,hit=!simple&&ps.some(zero);
 return ps.map(p=>{
  const good=p.done.length,miss=p.bids.length-good,extra=p.extra.length,bad=miss+extra;
  const bonus=simple?0:zero(p)?10:hit||bad?0:5;
  return {good,miss,extra,bonus,hit,delta:simple?(bad<2?4-2*bad:-bad):good*2-bad*(hit?2:1)+bonus}
 })
}
// Most points, then the better last round. Anyone still level shares the win.
export function champs(g){
 const last=g.scores[g.scores.length-1],f=range(g.n).map(i=>g.totals[i]*1000+last[i].delta),best=Math.max(...f);
 return range(g.n).filter(i=>f[i]===best)
}
export const over=g=>g.phase==='score'&&g.round===ROUNDS;

// A save is the options, deals and moves. Loading plays them again, so a damaged or edited save is turned away.
export const pack=g=>({opt:g.opt,deals:g.deals,moves:g.moves});
export function unpack(s){
 try{
  const {n,level,cross,escape,simple}=s.opt,opt={n,level,cross:!!cross,escape:!!escape,simple:!!simple};
  if(![2,3,4,5].includes(n)||![0,1,2].includes(level)||!s.deals.length||s.deals.length>ROUNDS||s.moves.length!==s.deals.length)return null;
  const all=new Set(deck(opt));let g=null;
  for(const [k,hands] of s.deals.entries()){
   const cards=hands.flat();
   if(hands.length!==n||hands.some(h=>h.length!==SIZE[n])||new Set(cards).size!==cards.length||!cards.every(c=>all.has(c)))return null;
   if(g&&g.phase!=='score')return null;
   g=g?nextRound(g,hands):create(opt,hands);
   for(const c of s.moves[k])move(g,c)
  }
  return g
 }catch{return null}
}
// What one player may know: their hand, hand sizes, everything played or bid, and bids taken back by a double-cross.
export function view(g,i){
 const gone=new Set([...g.p[i].hand,...g.p.flatMap(x=>x.bids),...g.past.flatMap(t=>t.table.map(x=>x.c)),...g.table.map(x=>x.c)]);
 const p=g.p.map(x=>({bids:x.bids,done:x.done,extra:x.extra,voids:x.voids,pass:x.pass,hand:x.hand.length,returned:x.returned.filter(c=>!gone.has(c))}));
 const known=new Set(p.flatMap(x=>x.returned));
 return {n:g.n,opt:g.opt,round:g.round,max:g.max,limit:g.limit,phase:g.phase,totals:g.totals,table:g.table,p,i,hand:g.p[i].hand,pool:deck(g.opt).filter(c=>!gone.has(c)&&!known.has(c))}
}
