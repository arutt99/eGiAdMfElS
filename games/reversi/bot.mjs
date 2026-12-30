// The bots. They use only what a player at the table could know.
import {range,rank,values,invert,ident,strength,plays,ends,insert,removeAt,canTake,preview,pack,shuffle,move} from './engine.mjs';

// Evaluate ordered hands by finding the best disjoint groups, and connections
// that become available after a blocking card leaves.
function shape(h){
 const n=h.length,d=[0];let links=0;
 for(let j=1;j<=n;j++){
  const r=rank(h[j-1]);d[j]=d[j-1]+.064*r;
  if(j<2)continue;
  let delta=r-rank(h[j-2]);
  if(Math.abs(delta)<=1){
   for(let i=j-2;i>=0;i--){
    if(rank(h[i+1])-rank(h[i])!==delta)break;
    const k=j-i;
    d[j]=Math.max(d[j],d[i]+1.44*(k-1)+.085*r+(delta===0?.53:.12)+.42*Math.max(0,k-2))
   }
  }else if(Math.abs(delta)===2)links+=.115;
  if(j>2&&Math.abs(rank(h[j-3])-r)<=1&&Math.abs(delta)>1)links+=.26;
 }
 return d[n]+links
}
export function preferOther(h,l){
 const rate=a=>shape(a)+(l===2?Math.max(0,...plays(a,[]).map(m=>shape(removeAt(a,m.i,m.k))-shape(a)+m.k*.65))*.55:0);
 return rate(h.map(invert))-rate(h)>(Math.random()-.5)*[5,1.15,0][l]
}
export function options(g,end){
 const {board,turn,p}=g,q=p[turn],res=end===undefined?plays(q.h,board):[];
 if(canTake(g))for(const e of ends(board)){
  if(end!==undefined&&e!==end)continue;
  const b=removeAt(board,e);
  for(const flip of [false,true])for(let pos=0;pos<=q.h.length;pos++){
   const t={end:e,flip,pos};res.push({t});
   if(q.combo){
    const h=insert(q.h,pos,flip?invert(board[e]):board[e]);
    for(const play of plays(h,b))res.push({t,...play})
   }
  }
 }
 return res
}
function pressure(set){
 if(!set.length)return 0;
 return Math.min(6,(set.length-1)*1.18+(strength(set)%100>=20?.82:0)+(strength(set)%20)*.105)
}
export function evaluate(g,m){
 const {p,turn,n,takes,owner}=g,q=p[turn],{rest,set,b}=preview(g,m),k=set.length;
 const danger=p.some((v,i)=>i!==turn&&v.h.length<=2);
 let val=shape(rest)-rest.length*1.54;
 if(k){
  val+=b.length*1.23+pressure(set)*(danger?1.34:.84);
  if(m.t)val-=rest.length<=2?.6:(danger?1.66:2.71);
  if(!rest.length)val+=120;
  if(n===2&&b.length&&k>=3)val+=.66;
 }else if(n===2){
  const can=plays(rest,b);
  val-=1.14;
  if(!can.length&&q.chips===1)val-=60;
  else if(can.length){
   val=Math.max(...can.map(x=>shape(removeAt(rest,x.i,x.k))-1.54*(rest.length-x.k)+pressure(rest.slice(x.i,x.i+x.k))*.84+(x.k===rest.length?120:0)))+b.length*1.23-1.14
  }
 }else{
  val-=.44;
  if(takes===n-2)val-=9+.5*p[owner].h.length;
  if(!b.length)val-=danger?1.4:.4
 }
 return val
}
// Sample plausible unseen cards. Only public counts, plays, known pickups,
// and the acting player's own information enter the simulation.
export function model(g){
 const {p,n,turn}=g,q=p[turn],excluded=new Set([...q.h.map(ident),...q.memory,...g.board.map(ident)]);
 for(let pl of p){for(let c of pl.won)excluded.add(ident(c));for(let id of pl.known)excluded.add(id)}
 const pool=shuffle(pack(n).filter(c=>!excluded.has(c)));
 return p.map((pl,i)=>{
  if(i===turn)return q.h;
  let a=shuffle(pl.known.concat(pool.splice(0,pl.h.length-pl.known.length)));
  let h=a.map(c=>Math.random()<.5?invert(c):c);
  if(shape(h.map(invert))>shape(h))h=h.map(invert);
  return h
 })
}
// Play the rest of the round out with everyone choosing well, and score how it ends.
function playout(g,m,hands){
 const me=g.turn,s={...g,log:[],rounds:[],p:g.p.map((q,i)=>({...q,h:hands[i],won:[...q.won],known:[],memory:[]}))};
 move(s,m);
 for(let i=0;s.phase==='play'&&i<80;i++)move(s,options(s).map(o=>({o,v:choiceValue(s,o,1)})).reduce((x,y)=>y.v>x.v?y:x).o);
 if(s.phase==='play')return 0;
 const nets=s.rounds[0].stats.map(x=>x.net);
 return nets[me]-(nets.reduce((x,y)=>x+y)-nets[me])/(g.n-1)
}
// Compare the strongest candidates over the same sampled deals, for as long as the budget allows.
function deepChoice(g,ranked,budget){
 const seen=new Set(),trials=[];
 for(const {m,v} of ranked){
  const {rest,b,set}=preview(g,m),key=values(rest)+':'+values(b)+':'+values(set);
  if(seen.has(key))continue;
  seen.add(key);trials.push({m,score:0,v});
  if(trials.length===8)break
 }
 const until=performance.now()+budget;let deals=0;
 do{
  const hands=model(g);
  for(const t of trials)t.score+=playout(g,t.m,hands);
  deals++
 }while(deals<30&&(deals<2||performance.now()<until));
 return trials.reduce((x,y)=>y.score/deals+.15*y.v>x.score/deals+.15*x.v?y:x).m
}

function choiceValue(g,m,level){
 const v=evaluate(g,m);
 if(level===0)return v;
 const {set,b,rest}=preview(g,m);
 if(!rest.length)return v+100;
 if(level===1)return v;
 const n=g.n;
 let value=v;
 if(set.length){
   value+=.36*set.length+.18*b.length;
   if(rest.length<=4&&strength(rest)>0)value+=2.2;
   if(set.length>=n-1&&n>2)value+=.53;
   if(m.t&&rest.length<=4)value+=.64;
   if(n===2)value+=.34*set.length+.28*pressure(set)
 }else if(n===2)value-=.33;
 else if(g.takes===g.n-2)value-=10;
 return value
}
export function choose(g,level=g.level,budget=60){
 const moves=options(g),noise=[4.6,1.52,.025][level];
 const ranked=moves.map(m=>({m,v:choiceValue(g,m,level)+Math.random()*noise})).sort((a,b)=>b.v-a.v);
 if(!ranked.length)return null;
 if(level===2&&ranked[0].v<80){
  if(g.n===2)return duelChoice(g,ranked);
  return deepChoice(g,ranked,budget)
 }
 return ranked[0].m
}
// In a duel the same player can keep taking. Compare short continuations
// of the strongest candidates in independently sampled deals.
function duelPolicy(h,b,chips){
 let best=-Infinity,action=null;
 for(let m of plays(h,b)){
  const set=h.slice(m.i,m.i+m.k);
  const score=shape(removeAt(h,m.i,m.k))+m.k*1.43+pressure(set)*.7;
  if(score>best){best=score;action=m}
 }
 if(action||!chips)return action;
 for(const end of ends(b)){
  const left=removeAt(b,end);
  const extra=plays(h,left).length?1.5:0;
  for(let c of [b[end],invert(b[end])]){
   const r=rank(c);
   for(let i=0;i<=h.length;i++){
    const a=i?r-rank(h[i-1]):20,d=i<h.length?rank(h[i])-r:20;
    let value=extra+.09*r+(a===0||d===0?2.1:Math.min(Math.abs(a),Math.abs(d))===1?1.4:0);
    if(a===d&&Math.abs(a)<=1)value+=2;
    if(i>1&&a===rank(h[i-1])-rank(h[i-2])&&Math.abs(a)<=1)value+=1.4;
    if(i+1<h.length&&d===rank(h[i+1])-rank(h[i])&&Math.abs(d)<=1)value+=1.4;
    if(value>best){best=value;action={t:{c,end,i}}}
   }
  }
 }
 return action
}
function duelScore(g,m,opp){
 const us=g.p[g.turn],them=g.p[1-g.turn];
 let hands=[us.h,opp],chips=[us.chips,them.chips],b=g.board,t=0,won=0;
 if(m.t)m={t:{end:m.t.end,i:m.t.pos,c:m.t.flip?invert(b[m.t.end]):b[m.t.end]}};
 for(let step=0;step<8;step++){
  const h=hands[t],s=t?-1:1;
  if(step)m=duelPolicy(h,b,chips[t]);
  if(!m)return won-s*(h.length+2)+chips[0]-chips[1];
  if(m.t){
   chips[t]--;hands[t]=insert(h,m.t.i,m.t.c);b=removeAt(b,m.t.end)
  }else{
   won+=s*b.length;
   b=h.slice(m.i,m.i+m.k);hands[t]=removeAt(h,m.i,m.k);
   if(!hands[t].length)return won+s*(hands[1-t].length+2)+chips[0]-chips[1];
   t=1-t
  }
 }
 return won+(chips[0]-chips[1])*2.16+(hands[1].length-hands[0].length)*.82+(shape(hands[0])-shape(hands[1]))*.74+(t?1:-1)*pressure(b)*.6
}
function duelChoice(g,ranked){
 const seen=new Set(),trials=[];
 let playsLeft=5,takesLeft=3;
 for(let candidate of ranked){
  let m=candidate.m;
  if(m.t?!takesLeft:!playsLeft)continue;
  let {rest,b}=preview(g,m),key=values(rest).join()+':'+values(b).join();
  if(seen.has(key))continue;
  seen.add(key);trials.push(candidate);
  if(m.t)takesLeft--;else playsLeft--
 }
 const samples=range(9).map(()=>model(g)[1-g.turn]);
 let best=-Infinity,chosen;
 for(let {v,m} of trials){
  let score=.34*v;
  for(let h of samples)score+=duelScore(g,m,h)/samples.length;
  if(score>best){best=score;chosen=m}
 }
 return chosen
}
