// The three skill levels. Bots only see view(), so they know what a player in that seat could.
import {range,suit,rank,wild,trump,PASS,ZERO,canCross,lead,legal,beats,winner,covers,open,eligible,score,view,shuffle} from './engine.mjs';

const sum=a=>a.reduce((t,x)=>t+x,0),clamp=(x,l,h)=>Math.min(h,Math.max(l,x)),rnd=Math.random;
const now=()=>performance.now();
// Roughly how likely a card is to win a trick.
function power(h,c,pool,n,m){
 if(wild(c))return 0;
 let high=0,len=0;
 for(const k of pool)if(suit(k)===suit(c)&&k>c)high++;
 for(const k of h)if(suit(k)===suit(c))len++;
 const best=1/(1+high*(n===2?.73:1.32)),r=rank(c)/m;
 return trump(c)?Math.min(.99,.24+.48*r+.26*best+.058*(len-3)):Math.min(.96,(best*.7+r**3*.24+.036)*(1-.06*(n-3)))
}
// A hand this weak is worth playing for no tricks, by number of players.
const NERVE=[0,0,2,2.5,2.45,2.15];
// Bid by feel: as many cards as the hand should win tricks, each matched by a winner still in hand.
function plan(v,cross,slip=0){
 const {hand:h,pool,n,max:m,limit}=v,x=v.p[v.i],k=x.bids.length;
 if(k>=limit)return PASS;
 const cards=h.filter(c=>!wild(c)),value=new Map(cards.map(c=>[c,power(h,c,pool,n,m)])),esc=h.length-cards.length;
 const estimate=sum([...value.values()])*(n===2?1.02:n===3?.88:n===4?.80:.76)+(rnd()-.5)*slip;
 const danger=cards.filter(c=>value.get(c)>.73).length,zero=estimate<NERVE[n]+.4*esc&&danger<=esc+(n>3);
 if(zero&&(!k||cross))return k?ZERO:PASS;
 const target=clamp(Math.round(estimate+(v.opt.simple?0:.22)),1,limit);
 if(k>=target)return PASS;
 const [best,choice]=rankBids(v,cards,value,slip)[0];
 return best<.075&&k?PASS:choice
}
function rankBids(v,cards,value,slip=0){
 const x=v.p[v.i],m=v.max;
 return cards.map(b=>{
  const used=new Set();let merit=0;
  for(const t of x.bids.concat(b)){
   let a=-1,w=0,backup=0;
   for(const c of cards)if(c!==b&&!used.has(c)&&covers(t,c,-1)){
    const q=value.get(c);
    if(q>w){backup=w;w=q;a=c}else if(q>backup)backup=q
   }
   used.add(a);merit+=w+.24*backup
  }
  merit+=rank(b)/m*.05-value.get(b)*.92+rnd()*(.025+slip);
  if(!trump(b)&&cards.filter(c=>suit(c)===suit(b)).length===1&&cards.some(trump))merit+=.14;
  return [merit,b]
 }).sort((a,b)=>b[0]-a[0])
}
// Cover the bid that the cards left in hand would find hardest to cover later.
function pickCover(opts,h,m){
 let best=Infinity,choice=PASS;
 for(const b of opts){
  let cost=0;
  for(const c of h)if(covers(b,c,-1))cost+=(rank(c)/m)**2+(trump(c)?.4:0);
  if(cost<best){choice=b;best=cost}
 }
 return choice
}
// Deal the unseen cards at random, keeping to known voids, bids taken back and hand sizes.
function sample(v){
 const h=v.p.map((p,i)=>i===v.i?v.hand.slice():p.returned.slice()),pool=shuffle(v.pool.slice()),other=range(v.n).filter(i=>i!==v.i);
 const room=v.p.map((p,i)=>p.hand-h[i].length);
 let spare=pool.length-sum(room);
 const allowed=range(5).map(s=>other.filter(i=>!(v.p[i].voids&(1<<s))));
 if(other.some(i=>v.p[i].voids))pool.sort((a,b)=>allowed[suit(a)].length-allowed[suit(b)].length);
 for(const c of pool){
  const fits=allowed[suit(c)];let slots=spare;
  for(const i of fits)slots+=room[i];
  if(!slots)return null;
  let k=Math.floor(rnd()*slots);
  if(k<spare){spare--;continue}
  k-=spare;
  for(const i of fits){k-=room[i];if(k<0){room[i]--;h[i].push(c);break}}
 }
 return h
}
// A quick, sensible card: win when a bid needs it, duck when it doesn't.
function policy(p,t,n,m,noise=.39,blunder=.055){
 const l=lead(t),opts=legal(p.hand,l);
 if(opts.length<2)return opts[0];
 if(rnd()<blunder)return opts[Math.floor(rnd()*opts.length)];
 const w=t.length?winner(t).c:undefined,bids=open(p),last=t.length===n-1;
 let best=-Infinity,pick;
 for(const c of opts){
  const win=w===undefined||beats(c,w),r=rank(c)/m,blue=trump(c),risk=wild(c)?0:r+(blue?.45:0),good=bids.some(b=>covers(b,c,l<0?suit(c):l));
  let worth=wild(c)?-.1:0;
  if(win){
   if(good)worth=last?3-risk*.6:1.45+r*1.6-(blue&&l<0?.12:0);
   else worth=last?-3+r:-(r*1.6+(blue?.9:0))+(wild(c)?.6:0)
  }else worth=good?-.2-risk*.55:risk*.95+(wild(c)?-.12:0);
  if(!bids.length&&win&&!last)worth-=risk*.9;
  worth+=rnd()*noise;
  if(worth>best){best=worth;pick=c}
 }
 return pick
}
// Play a dealt-out round to its end and say how good it was for the bot.
function rollout(v,ps,t,i,first){
 const n=v.n;let card=first;
 for(;;){
  const p=ps[i],c=card===null?policy(p,t,n,v.max):card;
  p.hand.splice(p.hand.indexOf(c),1);t.push({c,i});card=null;
  if(t.length===n){
   const w=winner(t),l=lead(t);i=w.i;
   const q=ps[i],fits=open(q).filter(b=>covers(b,w.c,l));
   if(fits.length)q.done.push(pickCover(fits,q.hand,v.max));else q.extra.push(w.c);
   if(ps.some(x=>!x.hand.length))break;
   t=[]
  }else i=(i+1)%n
 }
 const row=score(ps,v.opt.simple),own=row[v.i].delta;
 let rival=-Infinity,rest=0;
 for(let j=0;j<n;j++)if(j!==v.i){rest+=row[j].delta;rival=Math.max(rival,v.totals[j]+row[j].delta)}
 const margin=own+v.totals[v.i]-rival;
 return own-.42*rest/(n-1)+(v.round===3?margin>0?8:margin===0?4:0:0)-.18*rival
}
const best=(list,points)=>list[points.indexOf(Math.max(...points))];
function search(v,opts,times,ms){
 const points=opts.map(()=>0),stop=now()+ms;let ok=0;
 for(let tries=0;tries<times*3&&ok<times&&(ok<12||now()<stop);tries++){
  const h=sample(v);if(!h)continue;
  ok++;
  opts.forEach((c,j)=>{points[j]+=rollout(v,v.p.map((p,i)=>({hand:h[i].slice(),bids:p.bids,done:p.done.slice(),extra:p.extra.slice()})),v.table.slice(),v.i,c)})
 }
 const gut=policy({...v.p[v.i],hand:v.hand},v.table,v.n,v.max);
 if(!ok)return gut;
 points[opts.indexOf(gut)]+=.24*ok;
 return best(opts,points)
}
// Real rivals gang up on a zero bid more than the ones in rollout do, so it is worth less than it looks.
const DOUBT=4;
// Expert bidding: play the round out with each bid worth making, and with none.
function searchBid(v,cross,ms){
 const x=v.p[v.i],k=x.bids.length,cards=v.hand.filter(c=>!wild(c)),value=new Map(cards.map(c=>[c,power(v.hand,c,v.pool,v.n,v.max)]));
 const opts=[...(k<v.limit?rankBids(v,cards,value).slice(0,5).map(a=>a[1]):[]),PASS,...(cross?[ZERO]:[])];
 if(opts.length<2)return PASS;
 const points=opts.map(()=>0),stop=now()+ms;let ok=0;
 for(let tries=0;tries<600&&(ok<12||now()<stop);tries++){
  const h=sample(v);if(!h)continue;
  ok++;
  // Let the others finish bidding on the hands they were dealt.
  const rest=v.p.map((p,i)=>{
   if(i===v.i||p.pass)return {hand:h[i],bids:p.bids};
   let hand=h[i].slice(),bids=p.bids.slice();
   while(bids.length<v.limit){
    const c=plan({...v,i,hand,p:v.p.map((q,j)=>j===i?{...q,bids}:q)},false);
    if(c<0)break;
    hand=hand.filter(a=>a!==c);bids=bids.concat(c)
   }
   return {hand,bids}
  });
  const first=Math.floor(rnd()*v.n);
  opts.forEach((c,j)=>{
   const mine=c===ZERO?{hand:v.hand.concat(x.bids),bids:[]}:c===PASS?{hand:v.hand,bids:x.bids}:{hand:v.hand.filter(a=>a!==c),bids:x.bids.concat(c)};
   points[j]+=rollout(v,rest.map((p,i)=>{const q=i===v.i?mine:p;return {hand:q.hand.slice(),bids:q.bids,done:[],extra:[]}}),[],first,null)
  })
 }
 opts.forEach((c,j)=>{if(c===ZERO||c===PASS&&!k)points[j]-=DOUBT*ok});
 return ok?best(opts,points):plan(v,cross)
}
// ms is the most time an Expert thinks for.
export function choose(g,ms=60){
 const v=view(g,g.turn),level=g.opt.level;
 if(g.phase==='bid')return level===2?searchBid(v,canCross(g),ms):plan(v,canCross(g),level?0:1.7);
 if(g.phase==='cover'){
  const a=eligible(g);
  return level||a.length<2?pickCover(a,v.hand,v.max):a[Math.floor(rnd()*a.length)]
 }
 const opts=legal(v.hand,lead(g.table));
 if(opts.length===1)return opts[0];
 if(!level)return policy({...v.p[v.i],hand:v.hand},v.table,v.n,v.max,1.5,.12);
 return level===1?search(v,opts,10,ms):search(v,opts,Math.max(40,Math.floor(900/opts.length)),ms)
}
