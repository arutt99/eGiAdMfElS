import {supply,total,expand,shuffle,ends,choices,advance} from './engine.mjs';

// Only the observer's cards and public information enter the search.
function beliefs(v){
  let pool=supply.slice(),slots=[];
  for(let r=1;r<=13;r++) pool[r]-=v.row[r]+v.spent[r]+v.hand[r];
  for(let i=0;i<v.n;i++){
    if(i===v.p) continue;
    let seen=v.shown[i];
    for(let r=1;r<=13;r++)pool[r]-=seen[r];
    for(let j=total(seen);j<v.sizes[i];j++)slots.push(i);
  }
  let bag=expand(pool);
  return ()=>{
    let hands=v.shown.map(x=>x.slice());
    hands[v.p]=v.hand.slice();
    shuffle(bag);
    for(let j=0;j<slots.length;j++)hands[slots[j]][bag[j]]++;
    return hands;
  };
}
function strength(r){return Math.abs(7-r)/6}
export function optionValue(row,h,r,q,l,u){
  let e=strength(r),own=h[r],old=row[r],opening=!u;
  if(!q){
    let pair=own?1.8+Math.min(own,3)*.22:0;
    let opens=(r===l||r===u)?(old>=3?.15:.44):0;
    return -1.95+pair+.93*e-opens;
  }
  let full=q===own,amount=q+old;
  let points=(full?1.24:-.2)+.46*q-.82*e;
  if(opening){
    points+=.14*(amount-1);
    if(q>1)points+=e*.68;
  }else{
    points+=old?.86:.06;
    if(amount>1)points+=.43*e;
    if(!old && q===1)points-=.1*e;
  }
  return points;
}
function policy(h,row,noise=.26){
  let [l,u]=ends(row),num=total(h),best=-Infinity,pick;
  for(let r=1;r<=13;r++){
    let q=h[r];
    if(!q||(u&&!(r<=l&&q>=row[l]||r>=u&&q>=row[u])))continue;
    if(num===q)return {r,q};
    let worth=optionValue(row,h,r,q,l,u)+Math.random()*noise;
    if(worth>best){best=worth;pick={r,q}}
  }
  if(pick)return pick;
  for(let r=l;r<=u;r++)if(row[r]){
    let worth=optionValue(row,h,r,0,l,u)+Math.random()*noise;
    if(worth>best){best=worth;pick={r,q:0}}
  }
  return pick;
}
// Lower is closer to going out. Count distinct moves, stack power and reach.
function burden(h){
  let groups=0,weight=0;
  for(let r=1;r<=13;r++)if(h[r]){
    groups++;
    weight+=1.46-.43*strength(r)-.27*Math.min(h[r]-1,2);
  }
  return .76*weight+.24*groups;
}
function forecast(v,hands,a,horizon){
  let s={n:v.n,p:v.p,row:v.row.slice(),passed:v.passed.slice(),phase:'turn'};
  let clears=0,lead=0,firstOut=0,steps=0,actor;
  for(;steps<horizon;steps++){
    actor=s.p;
    let h=hands[actor],q=a.q,r=a.r;
    if(q && total(h)===q){
      let premium=steps<v.n?1.4:0;
      return (actor===v.p?1:-1)*(9+premium+2/(1+steps)) + lead;
    }
    if(!q)s.passed[actor]=true;
    h[r]-=q||-1;s.row[r]+=q||-1;
    advance(s);
    if(s.phase==='clear'){
      clears++;
      if(clears===1)lead=s.p===v.p?.46:-.13;
      s.passed.fill(false);s.phase='turn';s.row.fill(0);
    }
    if(steps+1===horizon||clears>=3)break;
    a=policy(hands[s.p],s.row,.6);
  }
  let mine=0,rival=Infinity,avg=0;
  for(let i=0;i<s.n;i++){
    let cost=burden(hands[i])+(s.passed[i]?.34:0)-(s.p===i?(total(s.row)?.24:.85):0);
    if(cost<1.5&&s.p===i && policy(hands[i],s.row).q===total(hands[i]))cost=-3;
    if(i===v.p)mine=cost;
    else {avg+=cost;rival=Math.min(rival,cost)}
  }
  return Math.max(-7,Math.min(7,lead+.85*rival+.35*avg/(s.n-1)-1.2*mine));
}
// Level 0 is Easy, 1 Smart and 2 Expert.
export function think(v,level){
  let choicesNow=choices(v.hand,v.row);
  let win=choicesNow.find(a=>a.q===v.sizes[v.p]);
  if(win||choicesNow.length===1)return win||choicesNow[0];
  if(level===0){
    let plays=choicesNow.filter(a=>a.q);
    if(Math.random()<.55){
      let opts=plays.length?plays:choicesNow;
      return opts[Math.floor(Math.random()*opts.length)];
    }
    return policy(v.hand,v.row,2);
  }
  const [l,u]=ends(v.row), sample=beliefs(v),late=Math.min(...v.sizes)<=3;
  let trials=level===2?(late?152:86):(late?36:20);
  let horizon=(level===2?3:2)*v.n+(late?6:1);
  let totals=choicesNow.map(a=>optionValue(v.row,v.hand,a.r,a.q,l,u)*(level===2?.105:.24)+Math.random()*(level===2?.035:.2));
  for(let j=0;j<trials;j++){
    let possible=sample();
    for(let i=0;i<choicesNow.length;i++){
      totals[i]+=forecast(v,possible.map(h=>h.slice()),choicesNow[i],horizon)/trials;
    }
  }
  return choicesNow[totals.indexOf(Math.max(...totals))];
}
