// The rules of The Line. Hands and stacks are arrays of 14 counts, indexed by card number.
const rankList = Array.from({length:13},(_,i)=>i+1);
export const supply = [0,2,3,4,5,6,7,8,7,6,5,4,3,2];
export const space = ()=>Array(14).fill(0);
export const total = hand=>hand.reduce((s,x)=>s+x,0);
export const ranks = hand=>rankList.filter(r=>hand[r]>0);
export function expand(hand){
  let a=[];
  for(let r=1;r<=13;r++) for(let i=0;i<hand[r];i++) a.push(r);
  return a;
}
export function shuffle(a){
  for(let i=a.length-1;i>0;i--){
    const j=Math.floor(Math.random()*(i+1));
    const t=a[i];a[i]=a[j];a[j]=t;
  }
  return a;
}
export function deal(n,first){
  let pool=shuffle(expand(supply)),hands=Array.from({length:n},space);
  for(let i=0;i<n*(15-n);i++)hands[i%n][pool.pop()]++;
  return {n,hands,row:space(),spent:space(),shown:Array.from({length:n},space),
    passed:Array(n).fill(false),p:first,phase:'turn',line:1,log:[],moves:0};
}
export function ends(row){
  let lo=1,hi=13;
  while(lo<=13 && !row[lo])lo++;
  while(hi>=1 && !row[hi])hi--;
  return [lo,hi];
}
export function need(row,r){
  let [l,h]=ends(row);
  return !h?1:r<=l?row[l]:r>=h?row[h]:Infinity;
}
export function choices(hand,row){
  let result=[],[l,h]=ends(row);
  for(let r=1;r<=13;r++){
    if(hand[r]){
      let min=!h?1:r<=l?row[l]:r>=h?row[h]:Infinity;
      for(let q=hand[r];q>=min;q--)result.push({r,q});
    }
    if(row[r])result.push({r,q:0});
  }
  return result;
}
export function allowed(s,a){
  if(s.phase!=='turn'||s.passed[s.p]||!a||!rankList.includes(a.r)||!Number.isInteger(a.q))return false;
  let {r,q}=a;
  return q===0 ? s.row[r]>0 : q>=need(s.row,r)&&q<=s.hands[s.p][r];
}
export function advance(s){
  let i=s.p;
  do {i=(i+1)%s.n} while(s.passed[i]);
  s.p=i;
  let count=0;
  for(let j=0;j<s.n;j++)if(!s.passed[j])count++;
  if(count===1)s.phase='clear';
}
export function move(s,a){
  if(!allowed(s,a))throw Error('Invalid move');
  let {r,q}=a,p=s.p,h=s.hands[p],change=q||-1;
  s.log.push({p,r,q,line:s.line});
  s.moves++;
  h[r]-=change;
  s.row[r]+=change;
  s.shown[p][r]=Math.max(0,s.shown[p][r]-change);
  if(!q)s.passed[p]=true;
  if(!total(h))s.phase='won';
  else advance(s);
}
export function clearLine(s){
  if(s.phase!=='clear')return;
  for(let r=1;r<=13;r++)s.spent[r]+=s.row[r];
  s.row=space();s.line++;s.passed.fill(false);s.phase='turn';
}
export function observe(s){
  let p=s.p;
  return {n:s.n,p,hand:s.hands[p].slice(),sizes:s.hands.map(total),row:s.row.slice(),
    spent:s.spent.slice(),shown:s.shown.map(x=>x.slice()),passed:s.passed.slice()};
}

// Whether a saved game can be picked up again. Anything else would break the table.
export function intact(s){
  const whole=x=>Number.isInteger(x)&&x>=0;
  const pile=h=>Array.isArray(h)&&h.length===14&&h.every((x,r)=>whole(x)&&x<=supply[r]);
  const seats=(list,check)=>Array.isArray(list)&&list.length===s.n&&list.every(check);
  if(!s||![3,4,5,6].includes(s.n)||![0,1,2].includes(s.level)||!['turn','clear'].includes(s.phase))return false;
  if(!pile(s.row)||!pile(s.spent)||!seats(s.hands,pile)||!seats(s.shown,pile)||!seats(s.passed,x=>typeof x==='boolean'))return false;
  if(!whole(s.p)||s.p>=s.n||s.passed[s.p]||!whole(s.line)||!whole(s.moves))return false;
  if((s.phase==='clear')!==(s.passed.filter(x=>!x).length===1)||s.hands.some(h=>!total(h)))return false;
  if(s.hands.some((h,i)=>h.some((x,r)=>s.shown[i][r]>x)))return false;
  if([s.row,s.spent,...s.hands].reduce((sum,h)=>sum+total(h),0)!==s.n*(15-s.n))return false;
  if(rankList.some(r=>[s.row,s.spent,...s.hands].reduce((sum,h)=>sum+h[r],0)>supply[r]))return false;
  return Array.isArray(s.log)&&s.log.every(a=>a&&whole(a.p)&&a.p<s.n&&rankList.includes(a.r)&&whole(a.q)&&whole(a.line));
}
