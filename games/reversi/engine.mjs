// The rules. A card is one number: its upright value times 16, plus its other value.
export const range=n=>Array.from({length:n},(_,i)=>i);
export const rank=c=>c>>4, other=c=>c&15, invert=c=>(other(c)<<4)+rank(c), ident=c=>Math.min(c,invert(c));
export const values=h=>h.map(rank);
export function shuffle(a){for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
export function pack(n){
 const deck=[];
 for(let a=1;a<10;a++)for(let b=a+1;b<=(n===3?9:10);b++)if(n===5||a!==9)deck.push(a*16+b);
 return deck
}
export function deal(g){
 const {n,round}=g;
 let d=round===2&&n===2?g.reserve:shuffle(pack(n)).map(c=>Math.random()<.5?invert(c):c);
 const size=n===3?12:n===5?9:11;
 const p=range(n).map(i=>{
   const h=d.splice(0,size);
   return {h,won:[],chips:n===2?3:0,combo:n>2,known:[],memory:(n===2?[...(g.p?.[i]?.memory||[]),...h.map(ident)]:[])}
 });
 return {...g,turn:g.starter,p,log:[],reserve:d,board:[],owner:-1,takes:0,phase:'orient'}
}
export function create(n,level){return deal({n,level,round:1,starter:0,rounds:[]})}
export function nextRound(g){return deal({...g,round:g.round+1,starter:(g.starter+1)%g.n})}
export function totals(g){return g.p.map((_,i)=>g.rounds.reduce((s,r)=>s+r.stats[i].net,0))}
// Everyone has settled on a side. Bots listed in flips turn their whole hand over.
export function start(g,flips=[]){
 if(g.phase!=='orient')return;
 for(const i of flips)g.p[i].h=g.p[i].h.map(invert);
 g.phase='play'
}
// 0 for no cards, -1 for cards that don't make a set. Otherwise the higher number wins:
// more cards first, then a match over a run, then the lowest value.
export function strength(h){
 const l=h.length;
 if(l<2)return l?100+rank(h[0]):0;
 const delta=rank(h[1])-rank(h[0]);
 if(Math.abs(delta)>1)return -1;
 for(let i=2;i<l;i++)if(rank(h[i])-rank(h[i-1])!==delta)return -1;
 return 100*l+(delta?0:20)+Math.min(rank(h[0]),rank(h[l-1]))
}
const WORDS=['no','one','two','three','four','five','six','seven','eight','nine'];
export function describe(h){
 if(!h.length)return 'Open table';
 if(h.length===1)return 'Single '+rank(h[0]);
 const match=rank(h[0])===rank(h[1]);
 return match?(h.length===2?'Pair of '+rank(h[0])+'s':WORDS[h.length][0].toUpperCase()+WORDS[h.length].slice(1)+' '+rank(h[0])+'s'):'Run of '+h.length
}
export function plays(h,board){
 const ret=[],min=strength(board);
 for(let i=0;i<h.length;i++){
  for(let j=i+Math.max(1,board.length);j<=h.length;j++){
   const s=strength(h.slice(i,j));if(s<0)break;
   if(s>min)ret.push({i,k:j-i})
  }
 }
 return ret
}
export function ends(b){return b.length>1?[0,b.length-1]:b.length?[0]:[]}
export function removeAt(h,i,k=1){return h.slice(0,i).concat(h.slice(i+k))}
export function insert(h,pos,c){return h.slice(0,pos).concat([c],h.slice(pos))}
export function canTake(g){return !!g.board.length&&(g.n>2||g.p[g.turn].chips>0)}
export function preview(g,m){
 let h=g.p[g.turn].h,b=g.board,c;
 if(m.t){let {end,pos,flip}=m.t;c=flip?invert(b[end]):b[end];h=insert(h,pos,c);b=removeAt(b,end)}
 const set=m.k?h.slice(m.i,m.i+m.k):[];
 return {h,b,c,set,rest:set.length?removeAt(h,m.i,m.k):h}
}
export function valid(g,m){
 if(g.phase!=='play'||(!m.t&&!m.k))return false;
 let p=g.p[g.turn];
 if(m.t&&(!canTake(g)||!ends(g.board).includes(m.t.end)||!Number.isInteger(m.t.pos)||m.t.pos<0||m.t.pos>p.h.length||(m.k&&!p.combo)))return false;
 if(m.k){
  const {set,b}=preview(g,m);
  if(!Number.isInteger(m.i)||m.i<0||m.k!==set.length||strength(set)<=strength(b))return false
 }
 return true
}
function finish(g,win,why){
 g.phase='result';
 const stats=g.p.map((p,i)=>({won:p.won.length,chips:p.chips,left:p.h.length,net:p.won.length+p.chips-(win===i?0:p.h.length)}));
 g.rounds.push({win,why,stats})
}
export function move(g,m){
 if(!valid(g,m))throw Error('Invalid move');
 const {p,n,turn,owner}=g,q=p[turn],{c,b,set,rest}=preview(g,m);
 q.h=rest;
 g.log.push({who:turn,from:owner,taken:m.t?g.board[m.t.end]:0,set,won:set.length?b.length:0});
 if(c){
  if(n===2)q.chips--;else p[owner].chips++;
  q.known.push(ident(c));g.takes++;
  if(set.length)q.combo=false
 }
 if(n===2)for(let pl of p)pl.memory.push(...set.map(ident));
 if(set.length){
  q.won.push(...b);g.board=set;g.owner=turn;g.takes=0;
  q.known=q.known.filter(id=>!set.some(c=>ident(c)===id));
  if(!rest.length){finish(g,turn,'out');return}
 }else{
  g.board=b;
  if(n>2&&g.takes===n-1){finish(g,g.owner,'held');return}
  if(!b.length)g.owner=-1
 }
 if(set.length||n>2)g.turn=(turn+1)%n;
 if(n===2&&!canTake(g)&&!plays(p[g.turn].h,g.board).length)finish(g,g.owner,'blocked')
}

// Whether a saved game could have come from this version of the game.
export function intact(g){
 try{
  const int=(v,lo,hi)=>Number.isInteger(v)&&v>=lo&&v<=hi;
  const {n,p,round,phase,board,rounds,log,reserve,owner}=g;
  if(!int(n,2,5)||!int(g.level,0,2)||!int(round,1,n)||!int(g.starter,0,n-1)||!int(g.turn,0,n-1)||!int(owner,-1,n-1)||!int(g.takes,0,99))return false;
  if(!['orient','play','result'].includes(phase)||p.length!==n||rounds.length!==round-(phase==='result'?0:1))return false;
  if((board.length>0)!==(owner>=0)&&phase!=='result')return false;
  if(board.length&&strength(board)<0)return false;
  const deck=new Set(pack(n)),cards=[...board,...reserve,...p.flatMap(q=>[...q.h,...q.won])].map(ident);
  if(new Set(cards).size!==cards.length||!cards.every(c=>deck.has(c)))return false;
  if(cards.length!==(n===2&&round===2?22:deck.size)||reserve.length!==(n===2&&round===1?22:0))return false;
  if(!p.every(q=>int(q.chips,0,99)&&typeof q.combo==='boolean'&&q.memory.every(c=>deck.has(c))&&q.known.every(c=>q.h.some(x=>ident(x)===c))&&(phase==='result'||q.h.length)))return false;
  if(!rounds.every(r=>int(r.win,0,n-1)&&['out','held','blocked'].includes(r.why)&&r.stats.length===n&&r.stats.every(s=>[s.won,s.chips,s.left,s.net].every(Number.isInteger))))return false;
  return log.every(e=>int(e.who,0,n-1)&&int(e.from,-1,n-1)&&Number.isInteger(e.taken)&&Number.isInteger(e.won)&&Array.isArray(e.set)&&e.set.every(Number.isInteger))
 }catch{return false}
}
