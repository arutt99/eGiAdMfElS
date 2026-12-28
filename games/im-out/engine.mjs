// The rules and the bots. The state is plain JSON, so a game can be saved as it is.
// The seventh rank is the raccoon. Its printed value is 10.
const value = rank => rank === 7 ? 10 : rank;
const next = rank => rank % 7 + 1;
const valid = (rank, top) => rank === top || rank === next(top);
const unique = hand => Array.from(new Set(hand)).sort((a,b)=>a-b);
const points = hand => unique(hand).reduce((n,r) => n+value(r), 0);
const rebate = amount => amount >= 10 ? 10 : Math.min(1, amount);
const best = list => Math.min(...list);
const choose = list => list[Math.floor(Math.random()*list.length)];
function shuffle(a){
  for (let i=a.length-1;i>0;i--){
    let k=Math.floor(Math.random()*(i+1));
    [a[i],a[k]]=[a[k],a[i]];
  }
  return a;
}
const animals = ['','Squirrel','Jay','Bunny','Bear','Fox','Owl','Bandit','Hedgehog','Puppy'];
const cast = [
  ['You',9],['Pip',1],['Blue',2],['Fern',3],['Bruno',4],['Maple',5],['Ollie',6],['Hazel',8]
];
function newGame(size,difficulty){
  let bots = shuffle(cast.slice(1)).slice(0,size-1);
  const g={difficulty, round:0, phase:'start', log:[], history:[],
    seats:[cast[0],...bots].map(([name,pic])=>({name,pic,score:0})),turn:0};
  return deal(g);
}
function deal(g){
  // The last person to act opens the next round.
  g.round++; g.phase='active'; g.starter=g.turn; g.moves=0;
  g.deck=shuffle(Array.from({length:56},(_,i)=>i%7+1));
  g.seats.forEach(p=>{ p.out=false; p.hand=g.deck.splice(-6).sort((a,b)=>a-b) });
  g.discard=[g.deck.pop()]; g.log=[];
  return g;
}
const topCard=g=>g.discard[g.discard.length-1];
const active=g=>g.seats.filter(p=>!p.out).length;
const canDraw=g=>g.deck.length>0 && active(g)>1;
function legal(g, action, rank){
  if(g.phase!=='active') return false;
  const p=g.seats[g.turn];
  if(p.out) return false;
  if(action==='out') return true;
  if(action==='draw') return canDraw(g);
  return action==='play' && p.hand.includes(rank) && valid(rank,topCard(g));
}
function step(g, action, rank){
  if(!legal(g,action,rank)) return false;
  const actor=g.turn, p=g.seats[actor];
  if(action==='play'){
    p.hand.splice(p.hand.indexOf(rank),1);
    g.discard.push(rank);
  }else if(action==='draw'){
    rank=g.deck.pop(); p.hand.push(rank); p.hand.sort((a,b)=>a-b);
  }else p.out=true;
  g.moves++;
  // A bot's drawn card stays private.
  g.log.push({actor,action,rank:action==='play'||actor===0 ? rank : undefined});
  if(!p.hand.length || !active(g)) settle(g);
  else do { g.turn=(g.turn+1)%g.seats.length } while(g.seats[g.turn].out);
  return true;
}
function settle(g){
  const changes=g.seats.map(p=>p.hand.length ? points(p.hand) : -rebate(p.score));
  const totals=g.seats.map((p,i)=>p.score+changes[i]);
  g.history.push({changes,totals});
  g.seats.forEach((p,i)=>{p.score=totals[i]});
  g.phase=Math.max(...totals)>=40 ? 'over':'scored';
}
function markerChoices(g){
  if(g.phase==='active'||g.seats[0].hand.length) return [];
  const h=g.history[g.round-1], before=h.totals[0]-h.changes[0];
  return [...(before>=10?[10]:[]),...(before%10?[1]:[]),0];
}
function setMarker(g,n){
  if(!markerChoices(g).includes(n)) return;
  const h=g.history[g.round-1];
  h.totals[0]=g.seats[0].score+=-n-h.changes[0]; h.changes[0]=-n;
  g.phase=Math.max(...h.totals)>=40 ? 'over':'scored';
}
function winners(g){
  const low=best(g.seats.map(p=>p.score));
  return g.seats.map((p,i)=>p.score===low?i:-1).filter(i=>i>=0);
}
// A bot sees its hand and the public state only.
function observation(g){
  return { hand:g.seats[g.turn].hand.slice(), pile:g.discard.slice(), draw:canDraw(g), left:g.deck.length,
    self:g.turn, players:g.seats.map(p=>({cards:p.hand.length,out:p.out,score:p.score})), level:g.difficulty };
}
function without(a,r){ const b=a.slice(); b.splice(b.indexOf(r),1); return b }
// Explore matching runs, including repeats and the wrap to one.
function runCost(hand,top,depth){
  const cost=points(hand);
  if(!depth || !hand.length) return cost;
  const plays=unique(hand).filter(r=>valid(r,top));
  if(!plays.length) return cost;
  return Math.min(...plays.map(r=>runCost(without(hand,r),r,depth-1)));
}
function think({hand,pile,draw,left,self,players,level}){
  const top=pile[pile.length-1], plays=unique(hand).filter(r=>valid(r,top));
  const rivals=players.filter((p,i)=>i!==self && !p.out);
  const close=best(rivals.map(p=>p.cards));
  const mine=players[self].score, total=points(hand);
  if(plays.length){
    if(plays.length===1) return ['play',plays[0]];
    if(rivals.length && ((level===0 && Math.random()<.80) || (level===1 && Math.random()<.32))) return ['play',choose(plays)];
    // Take a guaranteed finish. Prefer to keep the next rank playable.
    let winner, cost=Infinity;
    for(const r of plays){
      const remaining=without(hand,r);
      let c=runCost(remaining,r,hand.length);
      if(c===0) return ['play',r];
      if(rivals.length){
        const danger=close===1?.87:close===2?.51:level===2?.22:.10;
        c=c*(1-danger)+points(remaining)*danger;
        if(r===top) c-=level===1?1:3;
        if(level===2){
          const unseen=Array(8).fill(8);
          for(const a of [...pile,...hand]) unseen[a]--;
          c+=(unseen[r]+unseen[next(r)])*.09;
        }
      }
      if(c<cost){cost=c;winner=r}
    }
    return ['play',winner];
  }
  if(!draw) return ['out'];
  if(level===0) return Math.random()<(total<=6?.57:close<=2?.22:.08)?['out']:['draw'];
  if(level===1){
    const limit=close===1?9:close===2?6:close===3?4:3;
    if(mine+total>=40 && mine>best(players.map(p=>p.score))) return ['draw'];
    return total<=limit || (hand.length>=10 && Math.random()<.5)?['out']:['draw'];
  }
  // Infer the unseen distribution from played cards and our own hand.
  const pool=Array(8).fill(8);
  for(const a of [...pile,...hand]) pool[a]--;
  const unknown=pool.slice(1).reduce((x,y)=>x+y,0);
  const expected=pool.reduce((sum,n,r)=>sum+(hand.includes(r)?0:n*value(r)),0)/unknown;
  const needed=pool[top]+pool[next(top)];
  const leader=best(players.map(p=>p.score));
  const risk=mine+total>=40 && mine+total>leader+6;
  if(risk && needed>0) return ['draw'];
  if(needed===0 && rivals.length===1) return ['out'];
  const limit=(close<=1?14:close===2?9:close===3?6:4)-Math.max(0,rivals.length-1)*1.8+
    (expected-2)*.9+(mine===leader?.75:0)+(left<=3?1:0)-needed/unknown*3;
  return total<=limit ? ['out']:['draw'];
}

export {
  value, next, valid, unique, points, choose, animals, newGame, deal,
  topCard, active, canDraw, legal, step, markerChoices, setMarker, winners, observation, think
};
