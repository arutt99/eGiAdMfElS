import{maps,shuffle,clone,peek,connected,legal,options,key,phase,step}from'./engine.mjs';

// The game as player p can know it, with everything hidden dealt again at random.
export function believed(s,p){
 const x=clone(s);
 for(let j=0;j<2;j++){
  let count=[3,3,3,3,3,3,3,3];
  for(let stack of s.st)for(let v of stack)if(v>>3===j)count[v&7]--;
  for(let n of s.bin[j])count[n]--;
  if(p===j)for(let n of s.h[p])count[n]--;
  const bag=shuffle(count.flatMap((c,n)=>Array(Math.max(0,c)).fill(n)));
  if(p!==j)x.h[j]=bag.splice(0,s.h[j].length);
  x.d[j]=bag.slice(0,s.d[j].length)
 }
 return x
}
const pieceVal=[1.7,1.05,2.9,1.45,1.75,1.65,1.8,1.35];
function evaluate(s,p){
 if(s.end)return (s.end.p===p?1:-1)*10000;
 let b=maps[s.m],values=[0,0],who=s.st.map(a=>a.length?a[a.length-1]>>3:-1);
 for(let u=0;u<=1;u++){
  let other=1-u,reach=connected(s,u),hand=s.h[u],left=b.goal-s.score[u],next=s.p===u;
  let v=s.score[u]*16+(left===1?4:0),bits=0,usable=0;
  for(let a=0;a<hand.length;a++)if(!s.lock[u].includes(a)){v+=pieceVal[hand[a]];bits|=1<<hand[a];usable++}
  v+=Math.min(usable,3)*1.1+s.d[u].length*.56;
  if(usable===0)v-=next?5:3;
  let dist=b.xy.map(()=>99),todo=b.hq[u].slice();
  for(let i of todo)dist[i]=0;
  for(let i of todo)for(let j of b.adj[i]){
    let nd=dist[i]+(who[j]===u?0:1);
    if(nd<dist[j]&&b.home[j]!==u){dist[j]=nd;if(b.home[j]<0)todo.push(j)}
  }
  let threat=0;
  for(let h of b.hq[other]){
   let d=dist[h],ready=!!usable&&(!b.limit[h]||[...b.limit[h]].some(n=>bits>>n&1));
   threat=Math.max(threat,d===1?(ready?(next?450:46):21):d===2?(bits&4&&usable>=2?18:8):d===3?4:d===4?1.8:0)
  }
  v+=threat;
  for(let i=0;i<who.length;i++){
   if(who[i]===u){
    let n=peek(s,i)&7;
    v+=(reach[i]?2.9:.85)+(.21*n)+Math.min(5,b.adj[i].length)*.28;
    if(s.st[i].length>1&&(s.st[i].at(-2)>>3)===other)v-=.22
   }else if(reach[i]&&b.home[i]<0)v+=.35
  }
  let canScore=Array(who.length).fill(0),pressure=0;
  b.regions.forEach((r,k)=>{
   if(s.own[k]!==-1)return;
   let mine=0,theirs=0,last=-1,open=0;
   for(let j of r.need)if(who[j]===u)mine++;else{last=j;if(who[j]===other)theirs++;if(reach[j])open++}
   let gap=r.need.length-mine,weight=Math.min(r.w,left);
   v+=weight*(mine/r.need.length)*1.6;
   if(gap===1){
     let possible=false;
     for(let n=0;n<8;n++)if((bits>>n&1)&&legal(s,u,n,last,reach)){possible=true;break}
     v+=weight*(possible?(next?7:4.7):theirs?1:2);
     if(possible)canScore[last]+=r.w
   }else if(gap===2&&open>0){
     v+=weight*(1.55-.45*theirs);
     if((bits&4)&&usable>=2&&weight>=left)pressure=10
   }
  });
  if(canScore.some(n=>n>=left))v+=next?350:36;
  v+=pressure;
  values[u]=v
 }
 return values[p]-values[1-p]
}
function bestTurns(s,width,reply=false){
 const p=s.p,done=new Map();
 let jobs=[{s}],limit=15;
 while(jobs.length&&limit--){
  let work=[];
  for(let job of jobs){
   let choices=options(job.s,true),t=phase(job.s);
   if(['bonus','refill','zap'].includes(t))choices=choices.slice(0,1);
   if(t==='pin')choices=[choices[Math.floor(Math.random()*(choices.length-1))]];
   for(let a of choices){
    let node=step(job.s,a),act=job.a||a;
    let v=evaluate(node,p);
    if(node.end&&node.end.p===p)return [{s:node,a:act,v}];
    let line={s:node,a:act,v};
    if(node.end||node.p!==p){
      let k=reply?'best':key(act),old=done.get(k);
      if(!old||v>old.v)done.set(k,line)
    }else {
      let f=phase(node);
      line.order=v+(pending[f]||0);
      work.push(line)
    }
   }
  }
  work.sort((a,b)=>b.order-a.order);
  jobs=work.slice(0,width);
 }
 return [...done.values()].sort((a,b)=>b.v-a.v)
}
// What a move still has coming, on top of what the board shows.
const pending={extra:13,refill:6,zap:5,hit:8,bonus:3,push:6,recall:2,revive:4,pin:2};
const immediateWin=(s,acts)=>acts.find(a=>a.t==='play'&&maps[s.m].home[a.j]===1-s.p);
// Nothing to weigh up: a yes-or-no power, or toys in a hidden hand.
function obvious(s,acts){
 const f=phase(s);
 if(!acts.length)return null;
 if(['bonus','refill','zap'].includes(f)||acts.length===1)return acts[0];
 if(f==='pin')return acts[Math.floor(Math.random()*(acts.length-1))];
 return immediateWin(s,acts)
}
// levels: 0 Rookie, 1 Clever, 2 Expert. ms is how long Expert may think.
export function choose(s,level=1,ms=220){
 const easy=obvious(s,options(s,true));
 if(easy!==undefined)return easy;
 return level===2?playOut(s,ms):lookAhead(s,level)
}
function lookAhead(s,level){
 const p=s.p,f=phase(s);
 let samples=[1,3][level],keep=[4,6][level],scores=new Map();
 for(let wave=0;wave<samples;wave++){
  let hidden=believed(s,p),lines=bestTurns(hidden,[7,11][level]);
  if(lines[0].v===10000&&!['push','hit','recall'].includes(f))return lines[0].a;
  if(!level)return lines[Math.floor(Math.random()*Math.min(3,lines.length))].a;
  for(let j=0;j<lines.length;j++){
   let l=lines[j],k=key(l.a),r=scores.get(k)||{a:l.a,sum:0,n:0};
   let v=l.v;
   if(j<keep||v>=lines[0].v-3&&j<keep+4){
    if(!l.s.end){
     let reply=bestTurns(l.s,4,true)[0];
     if(reply){
      let response=-reply.v;
      if(response<=-9999)v=-820;
      else if(response>=9999)v=760;
      else v=.23*Math.max(-120,Math.min(120,v))+.77*Math.max(-140,Math.min(140,response))
     }
    }
   }else v=Math.min(-50,v-36);
   r.sum+=Math.max(-1000,Math.min(1000,v));r.n++;scores.set(k,r)
  }
 }
 return [...scores.values()].sort((a,b)=>b.sum/b.n-a.sum/a.n)[0].a
}
// One quick, slightly random move for whoever is up.
function quick(s,noise){
 const p=s.p,acts=options(s,true),easy=obvious(s,acts);
 if(easy)return step(s,easy);
 let best=null,top=-Infinity;
 for(const a of acts){
  const n=step(s,a);
  if(n.end&&n.end.p===p)return n;
  const v=evaluate(n,p)+Math.random()*noise+(!n.end&&n.p===p?pending[phase(n)]||0:0);
  if(v>top){top=v;best=n}
 }
 return best
}
// Expert: deal the unseen toys many times over, play each promising move out for eight turns, and
// keep the half that does best until one is left.
function playOut(s,ms){
 const p=s.p,f=phase(s),found=new Map();
 for(let i=0;i<4;i++){
  const lines=bestTurns(believed(s,p),11);
  if(lines[0].v===10000&&!['push','hit','recall'].includes(f))return lines[0].a;
  for(const l of lines){
   const k=key(l.a),o=found.get(k)||{a:l.a,gap:0,seen:0,sum:0,n:0};
   o.gap+=lines[0].v-l.v;o.seen++;found.set(k,o)
  }
 }
 let list=[...found.values()].sort((a,b)=>a.gap/a.seen-b.gap/b.seen).slice(0,10);
 while(list.length>1){
  const stop=performance.now()+ms/4;
  do{
   const deal=believed(s,p);
   for(const o of list){
    let g=step(deal,o.a);
    while(!g.end&&(g.turn<s.turn+8||g.q.length))g=quick(g,6);
    o.sum+=g.end?+(g.end.p===p):1/(1+Math.exp(-evaluate(g,p)/30));o.n++
   }
  }while(performance.now()<stop);
  list=list.sort((a,b)=>b.sum/b.n-a.sum/a.n).slice(0,Math.ceil(list.length/2))
 }
 return list[0].a
}
