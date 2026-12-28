import {
  value, next, valid, unique, points, choose, animals, newGame, deal,
  topCard, active, canDraw, legal, step, markerChoices, setMarker, winners, observation, think
} from './engine.mjs';

const glyphs={
 arrow:'<path d="M4 12h16m-7-7 7 7-7 7"/>',
 back:'<path d="M20 12H4m7-7-7 7 7 7"/>',
 check:'<path d="m4 12 5 5L20 6"/>',
 close:'<path d="M5 5l14 14M19 5 5 19"/>',
 book:'<path d="M12 6q-5-3-10-1v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14"/>',
 pause:'<path stroke-width="4.5" d="M8 5v14M16 5v14"/>',
 gear:'<path d="M10 2h4l.7 2.7 2.4 1.4 2.7-.7 2 3.5-2 2V13l2 2-2 3.5-2.7-.6-2.4 1.4L14 22h-4l-.7-2.7-2.4-1.4-2.7.6-2-3.5 2-2v-2.1l-2-2 2-3.5 2.7.7 2.4-1.4Z"/><circle cx="12" cy="12" r="3.4"/>',
 cards:'<rect x="9" y="5.5" width="11.5" height="15.5" rx="2" transform="rotate(10 15 13)"/><path d="M5.8 18.5 4.6 18Q3 17.8 3 16L4.7 4Q5 2 7 2.5L15 3.6"/>',
 draw:'<rect x="9" y="5.5" width="11.5" height="15.5" rx="2" transform="rotate(10 15 13)"/><path d="M5.8 18.5 4.6 18Q3 17.8 3 16L4.7 4Q5 2 7 2.5L15 3.6"/><path d="m12.2 13 5 .8m-2-2.8-.9 5"/>',
 trophy:'<path d="M6 4h12v3c0 5-1.7 8-6 8S6 12 6 7V4Zm6 11v3m-4 3h8m-6-1 2-2 2 2M6 6H2q0 7 6 7m10-7h4q0 7-6 7"/>',
 log:'<path d="M4 6h1m4 0h11M4 12h1m4 0h11M4 18h1m4 0h11"/>',
 help:'<circle cx="12" cy="12" r="10"/><path d="M9 9a3 3 0 1 1 5 2.2q-2 1.4-2 2.6m0 3h.01"/>',
 home:'<path d="m2 11 10-9 10 9m-18-1v10q0 1 1 1h5v-7h4v7h5q1 0 1-1V10"/>',
 sound:'<path d="M3 9h4l5-5v16l-5-5H3Zm13-1q4 4 0 8m3-11q7 7 0 14"/>',
 mute:'<path d="M3 9h4l5-5v16l-5-5H3Zm13 0 6 6m-6 0 6-6"/>',
 flag:'<path d="M5 22V4c6-5 9 4 16-1v11c-7 5-10-4-16 1"/>',
 skip:'<path d="m3 6 8 6-8 6zM12 6l8 6-8 6z" fill="currentColor"/>',
 play:'<path d="M6 4v16l14-8z" fill="currentColor"/>',
 again:'<path d="M20 11a8 8 0 1 0-2 7M20 4v7h-7"/>',
 moon:'<path d="M20 15A9 9 0 0 1 9 4a9 9 0 1 0 11 11Z"/>',
 spark:'<path d="M12 1C11 9 10 11 2 12c8 1 9 3 10 11 1-8 2-10 10-11-8-1-9-3-10-11Z" stroke="none" fill="currentColor"/>',
 people:'<circle cx="9" cy="8.5" r="3.5"/><path d="M2 20c0-8 14-8 14 0m1-15c4 0 4 7 0 7m1 3c2 0 4 2 4 5"/>',
 clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'
};
const icon=(id,size=21)=>'<svg class="ico" aria-hidden="true" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">'+glyphs[id]+'</svg>';
const sparkle=()=>icon('spark',17);
const avatar=id=>'<span class="avatar tile t'+id+'" aria-hidden="true"></span>';
const coin='<svg class="coin" aria-hidden="true" viewBox="0 0 100 100"><circle cx="50" cy="50" r="46" fill="#ffc533" stroke="#ffec90" stroke-width="7"/><use href="#star" transform="translate(16 14) scale(.68)" fill="#df801b"/></svg>';
const score=n=>'<span class="score" aria-label="'+n+' points">'+coin+n+'</span>';
const starIcon='<svg class="star" aria-hidden="true" viewBox="0 0 100 100"><use href="#star"/></svg>';
const reverse='<span class="card reverse"><svg viewBox="0 0 100 144" aria-hidden="true"><use href="#reverse"/></svg></span>';
// Single-stroke custom numerals keep the corner index legible on small cards.
const numbers=[
 '',
 'M14 22L32 10V70M16 70H47',
 'M11 24C12 3 49 3 45 26C42 43 19 47 10 70H47',
 'M12 12Q24 8 43 10L23 36C48 33 51 51 43 63C35 75 15 72 10 62',
 'M28 10L8 51H50M39 31V71',
 'M44 11H16L12 37C23 31 44 32 46 50C48 71 22 78 10 64',
 'M40 10C20 14 8 37 10 55C12 76 46 78 46 53C46 30 16 32 11 48'
];
const numeral=r=>'<svg class="digit" viewBox="0 0 57 82" aria-hidden="true" stroke="currentColor" fill="none" stroke-width="16" stroke-linejoin="round" stroke-linecap="round"><path d="'+numbers[r]+'"/></svg>';
const wild=r=>r===7;
const called=r=>wild(r)?'raccoon':String(r);
// The raccoon is all picture. Its 10 points are explained in the rules and the score sheets.
function face(r){
  return '<span class="card front rank'+r+'"><span class="print"><span class="tile t'+r+'"></span>'+
    (wild(r)?'':'<span class="index">'+numeral(r)+'</span><span class="shine">'+starIcon+'</span><span class="index low">'+numeral(r)+'</span>')+
    '<span class="flourish">'+sparkle()+sparkle()+'</span></span></span>';
}
const token=r=>'<span class="chip rank'+r+'"'+(wild(r)?' role="img" aria-label="Raccoon"><span class="tile t7"></span>':'>'+r)+'</span>';

const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const app=$('#app'), layer=$('#layer'), effects=$('#effects');
const btn=(action,content,cl='',attr='')=>`<button type="button" data-act="${action}" class="${cl}" ${attr}>${content}</button>`;
const circle=(act,id,label)=>btn(act,icon(id,22),'circle',`aria-label="${label}" title="${label}"`);
const levels=['Casual','Regular','Sharp'];
const speeds=['Slow','Normal','Fast'];
const lineTitle=text=>`<span class="fancy">${sparkle()}${text}${sparkle()}</span>`;
const modeLabel=d=>['Relaxed play with a few risky moves.','Plans ahead and weighs the risk of drawing.','Tracks played cards and adjusts to the score.'][d];
const options=(name,values,selected,action,cl='')=>`<div class="options ${cl}" role="group" aria-label="${name}">${values.map((v,i)=>btn(action+'-'+i,v,i===selected?'chosen':'',`aria-pressed="${i===selected}"`)).join('')}</div>`;
const playersText=n=>`You + ${n-1} bot${n===2?'':'s'}`;
function renderHome(){
  const resume=game && game.phase!=='over';
  document.body.className='atHome';
  app.innerHTML=`<div class="home">
    <a class="circle shelf" href="../../" aria-label="Back to game shelf" title="Back to game shelf">${icon('back',22)}</a>
    <div class="art" role="img" aria-label="I’m Out! A raccoon races through the moonlit woods.">
      <div class="cover"></div><div class="flecks">${Array.from({length:5},(_,i)=>`<i style="--i:${i}">${sparkle()}</i>`).join('')}</div>
    </div>
    <div class="under"><div class="setup">
      ${resume?`<div class="resume">
        <h2>${lineTitle('Round '+game.round)}</h2>
        <div>${playersText(game.seats.length)} · ${levels[game.difficulty]} bots</div>
        </div>
        ${btn('resumeHome',icon('play')+'Continue game','primary deal')}
        ${btn('new',icon('again',18)+'New game','soft newgame')}`:`
      <div class="caption"><span>Players</span><span class="gold">${playersText(pref.size)}</span></div>
      ${options('Total players',[2,3,4,5,6],pref.size-2,'size','counts')}
      <div class="levelpicker"><span>Bot skill</span>${options('Bot skill',levels,pref.level,'level','levels')}</div>
      ${btn('start',icon('cards',28)+'Deal me in','primary deal')}
      `}
      <div class="foot">${btn('rules',icon('book',20)+'How to play','textbtn')}<i></i>${btn('settings',icon('gear',20)+'Settings','textbtn')}</div>
    </div></div></div>`;
}
function announce(text){ $('#announcement').textContent=text }
const acting=()=>stage?stage.actor:game.phase==='active'?game.turn:-1;
const myTurn=()=>!stage && game.phase==='active' && game.turn===0;
function opponent(p,i){
  const n=p.hand.length;
  return `<div class="opponent ${acting()===i?'active':''} ${p.out?'retired':''}" id="seat${i}" role="group" aria-label="${p.name}, ${p.out?'out with ':''}${n} card${n===1?'':'s'}, ${p.score} points">
   <div class="portrait">${avatar(p.pic)}<span class="badge ${n===1&&!p.out?'last':''}">${icon('cards',13)+n}</span></div>
   <div class="held-box"><div class="fan" id="fan${i}">${`<span class="held">${reverse}</span>`.repeat(n)}</div>${p.out?'<span class="stamp">OUT</span>':''}</div>
   <div class="who"><strong>${p.name}</strong>${score(p.score)}</div>
  </div>`;
}
// Play passes clockwise from you: up the left side, across the top, down the right side.
function seating(){
  const rest=game.seats.map((p,i)=>i).slice(1);
  const west=rest.length>1?[rest.shift()]:[], east=west.length?[rest.pop()]:[];
  return [['west',west],['north',rest],['east',east]]
    .map(([side,list])=>`<div class="seats ${side}">${list.map(i=>opponent(game.seats[i],i)).join('')}</div>`).join('');
}
function handHTML(){
  const mine=myTurn();
  return game.seats[0].hand.map(r=>{
    const lit=mine && valid(r,topCard(game));
    return btn('card-'+r,face(r),'held handcard '+(lit?'lit':''),
     `data-rank="${r}" aria-label="${lit?'Play ':''}${called(r)}${wild(r)?', 10 points':', '+animals[r]}${mine&&!lit?', cannot play now':''}" ${mine?'':'disabled'}`);
  }).join('');
}
// Spread cards along the arc of a held hand. Offsets are fractions of the space between cards.
function splay(cards,cw,offsets,gap,lean){
  const half=offsets[offsets.length-1]/2, turn=Math.min(lean[1],lean[0]*half*2)/2;
  const drop=half*gap*Math.tan(turn*Math.PI/360);
  cards.forEach((b,i)=>{
    const k=half?offsets[i]/half-1:0, rot=k*turn, rad=rot*Math.PI/180;
    const y=turn?half*gap/Math.sin(turn*Math.PI/180)*(1-Math.cos(rad)):0;
    b.style.width=cw+'px';
    b.style.setProperty('--rot',rot+'deg');
    b.style.setProperty('--x',k*half*gap+'px');
    b.style.setProperty('--y',y-drop/2+'px');
    b.style.setProperty('--lift',-cw*.15+'px');
    b.dataset.angle=rot;
    b.style.zIndex=i+1;
  });
}
const seatAngle=fan=>fan.closest('.west')?90:fan.closest('.east')?-90:fan.closest('.north')?180:0;
function arrange(){
  for(const fan of $$('.fan')){
    const cards=[...fan.children], n=cards.length, w=fan.clientWidth, h=fan.clientHeight;
    if(!n) continue;
    const even=cards.map((_,i)=>i);
    if(fan.id!=='fan0'){
      const cw=h/1.55;
      splay(cards,cw,even,Math.min(cw*.36,(w-cw*1.2)/Math.max(1,n-1)),[8,58]);
      const angle=seatAngle(fan);
      cards.forEach(c=>{c.dataset.angle=+c.dataset.angle+angle});
      continue;
    }
    const cw=Math.min(h/1.86,w/3.8,150), room=w-cw*1.42;
    let steps=even, gap=Math.min(cw*.54,room/Math.max(1,n-1));
    // Tuck matching cards closer together when the hand gets full.
    if(gap<34 && n>1){
      steps=[0];
      for(let i=1;i<n;i++) steps.push(steps[i-1]+(cards[i].dataset.rank===cards[i-1].dataset.rank?.38:1));
      gap=Math.min(cw*.54,room/steps[n-1]);
    }
    splay(cards,cw,steps,gap,[5.4,32]);
  }
}
function actionText({actor,action,rank}){
  const name=game.seats[actor].name;
  if(action==='out') return name+(actor?' is out':' sat out');
  if(action==='play') return name+' played a '+called(rank);
  return name+' drew a '+(actor?'card':called(rank));
}
function actionHint(){
  if(stage) return [stage.title,stage.hint];
  const g=game, me=g.seats[0], top=topCard(g);
  const a=called(top), b=called(next(top)), ok=me.hand.some(r=>valid(r,top));
  if(g.phase!=='active') return ['Round complete','Counting up the points…'];
  if(g.turn!==0) return [g.seats[g.turn].name+'’s turn',g.log.length?actionText(g.log[g.log.length-1]):'First to play this round'];
  if(!canDraw(g)){
    const why=active(g)===1?'Only you remain. ':'Deck empty. ';
    return [ok?'Your turn':'No match', why+(ok?`Play a ${a} or ${b}, or sit out.`:'Tap “I’m out!”')];
  }
  return ['Your turn',ok?`Play a ${a} or ${b}, draw, or sit out.`:`No ${a} or ${b}? Draw or sit out.`];
}
// Each discard keeps its own tilt, so the pile stays put as it grows.
const tilts=[6,-7,3,-4,9,-2,5,-9];
function discards(g){
  return g.discard.map((r,i)=>[r,tilts[i%tilts.length]]).slice(-4)
    .map(([r,tilt])=>face(r).replace('<span class="card',`<span data-angle="${tilt}" style="transform:rotate(${tilt}deg)" class="card`)).join('');
}
function renderBoard(){
  const g=game, me=g.seats[0], top=topCard(g), mine=myTurn();
  const [title,hint]=actionHint();
  const can=mine&&canDraw(g);
  const cards=me.hand.length, pts=points(me.hand);
  document.body.className='atTable';
  app.innerHTML=`<div class="board">
    <header>${circle('pause','pause','Pause and settings')}<h1>${lineTitle('Round '+g.round)}</h1>${circle('scores','trophy','Scores and recent plays')}</header>
    <div class="ring">
    ${seating()}
    <div class="field">
      <div class="piles">
        <div class="pile">
          ${btn('draw',g.deck.length?reverse:'<span class="blank">'+icon('cards',34)+'</span>','deck'+(can?' allowed':''),`id="deck" data-angle="-5" aria-label="Draw a card. ${g.deck.length} left" ${can?'':'disabled'}`)}
          <span class="pilelabel">${g.deck.length?'Draw <b>'+g.deck.length+'</b>':'Empty'}</span>
        </div>
        <div class="pile">
          ${btn('cycle',discards(g),'discard',`id="discard" aria-label="Top card ${called(top)}. Show playable cards"`)}
          <span class="pilelabel">Top card</span>
        </div>
      </div>
    </div>
    </div>
    <div class="turn ${mine?'mine':''}"><h2>${lineTitle(title)}</h2><p id="hint">${hint}</p></div>
    <div class="hand ${me.out?'sitting':''}"><div class="fan" id="fan0">${handHTML()}</div></div>
    <div class="playerbar">
      <div class="myname">${avatar(me.pic)}<strong>You</strong> ${score(me.score)}</div>
      ${btn('hand',`<span class="cardcount">${cards} card${cards===1?'':'s'} </span><span class="separator"></span><b>${pts} pt${pts===1?'':'s'}</b>${icon('help',16)}`,'myvalue',`aria-label="Hand value ${pts} points. Show breakdown"`)}
    </div>
    <div class="actions">${me.out?`<span class="outlabel">${icon('flag',18)} You’re out</span>${btn('skip',icon('skip')+'Finish round','primary')}`:`
      ${btn('draw',icon('draw',23)+'Draw','primary',can?'':'disabled')}
      ${btn('out',icon('flag',21)+'I’m out!','secondary',mine?'':'disabled')}`}
    </div>
  </div>`;
  arrange();
  // Skip the line between two bots: the move before it already said who did what.
  if(stage||mine) announce(title+'. '+hint);
}
function modal(title,body,cl='',back='close',close=true){
  return `<div class="shade"><section class="modal ${cl}" role="dialog" aria-modal="true" aria-label="${title}">
  <div class="sheethead">${close&&back!=='close'?circle(back,'back','Back'):''}<h2>${title}</h2>${close&&back==='close'?circle(back,'close','Close'):''}</div>
  <div class="sheetbody">${body}</div></section></div>`;
}
function settingsContent(inGame){
  return `<div class="prefs">
   <div class="row"><span>${icon(pref.sound?'sound':'mute')} Sound effects</span>${btn('sound','<i></i>','switch '+(pref.sound?'on':''),`role="switch" aria-checked="${pref.sound}" aria-label="Sound effects"`)}</div>
   <div class="row"><span>${icon('spark')} Animations</span>${btn('motion','<i></i>','switch '+(pref.motion?'on':''),`role="switch" aria-checked="${pref.motion}" aria-label="Animations"`)}</div>
   <div class="row"><span>${icon('clock')} Bot speed</span></div>
   ${options('Bot speed',speeds,pref.speed,'speed')}
   ${inGame?`<p class="small">${game.seats.length} players · ${levels[game.difficulty]} bots</p>`:`<div class="row botdesc"><span>${icon('people')} ${levels[pref.level]} bots</span></div><p class="small">${modeLabel(pref.level)}</p>`}
  </div>`;
}
function guide(){
  return `<div class="guide">
   <p class="lead">Keep your score low. When anyone reaches <b>40 points</b>, the lowest score wins. Ties share the win.</p>
   <h3>On your turn</h3>
   <p>Everyone starts with six cards. Pick <b>one</b> action each turn.</p>
   <div class="demo">${face(6)}${icon('arrow')}${face(7)}${icon('arrow')}${face(1)}</div>
   <p><b>Play a card.</b> Tap the same number as the top card or the next one in this loop. For example, a 6 takes another 6 or the raccoon. A raccoon takes another raccoon or a 1.</p>
   ${cycle()}
   <p><b>Draw.</b> Take one card and end your turn. You can draw even if you have a playable card. An empty deck stays empty.</p>
   <p><b>I’m out!</b> Stop playing for the round and keep your remaining cards for scoring. If everyone else sits out, you can keep playing but can’t draw.</p>
   <h3>Scoring a round</h3>
   <p>The round ends as soon as someone plays their last card or everyone sits out. Count each different number in your hand <b>only once</b>. Raccoons are worth 10, and all of yours together still count as 10.</p>
   <div class="example">${[4,4,7,7].map(token).join('')}<b>= 14 pts</b></div>
   <p>Empty your hand to return one marker from your previous score. Every ten singles become a 10-point marker. The game picks the biggest marker for you, and you can change it on the score sheet.</p>
   <p>The deck has eight copies of each card. All 56 cards get shuffled for the next round. Whoever took the last turn goes first. You open the first round.</p>
   <p class="small">Tap the trophy for scores and recent moves. Tap your hand value to see which cards count.</p>
   ${btn('backRules','Got it','primary wide')}
  </div>`;
}
function cycle(){
  return `<div class="cycle">${[1,2,3,4,5,6,7].map(token).join('')}${icon('again',18)}</div>`;
}
function breakdown(){
  const h=game.seats[0].hand;
  return `<div class="math">${unique(h).map(r=>`<div class="row"><span>${token(r)} ${animals[r]} <small>×${h.filter(x=>x===r).length}</small></span><b>${value(r)} pt${r===1?'':'s'}</b></div>`).join('')}</div>
  <div class="row sum"><b>Hand value</b><b>${points(h)} point${points(h)===1?'':'s'}</b></div>
  <p class="small">Each number counts once. If the round ended now, this hand value would be added to your score.</p>`;
}
function standing(){
  const g=game, rows=g.seats.map((p,i)=>({...p,i})).sort((a,b)=>a.score-b.score);
  return `<div class="standings">${rows.map(p=>`<div class="place ${!p.i?'you':''}">
  ${avatar(p.pic)}<div><div class="row"><b>${p.name}</b>${score(p.score)}</div><div class="meter"><div style="width:${Math.min(p.score*2.5,100)}%"></div></div></div></div>`).join('')}</div>
  <p class="small">Lowest score wins when anyone reaches 40.</p>`;
}
function scoreTabs(page){
  const g=game;
  let html=options('Game details',['Scores','Rounds','Moves'],page,'tab','tabs');
  if(page===0) return html+standing();
  if(page===1) return html+(g.history.length?`<div class="history"><table><thead><tr><th>Rd</th>${g.seats.map(p=>`<th>${avatar(p.pic)}<small>${p.name}</small></th>`).join('')}</tr></thead><tbody>
  ${g.history.map((h,i)=>`<tr><td>${i+1}</td>${h.totals.map(n=>`<td>${n}</td>`).join('')}</tr>`).join('')}</tbody></table><p class="small">Running scores after each round.</p></div>`:'<p class="small">Scores will appear after round 1.</p>');
  return html+`<div class="movelist">${g.log.slice().reverse().map((a,i)=>`<div class="row">${avatar(g.seats[a.actor].pic)}<span>${actionText(a)}</span><small>#${g.moves-i}</small></div>`).join('')}<p>Round ${g.round} started on ${token(g.discard[0])}</p></div>`;
}
function results(){
  const g=game, h=g.history[g.round-1], winner=g.seats.findIndex(p=>!p.hand.length);
  const finish=g.phase==='over', win=winners(g);
  const lead=win.includes(0), shared=win.length>1;
  const title=finish?(shared?'Shared victory!':lead?'You win!':g.seats[win[0]].name+' wins!'):'Round '+g.round+' complete';
  const caption=finish?(shared?win.map(i=>g.seats[i].name).join(' & ')+' tied for first.':'Lowest score · '+g.seats[win[0]].score+' points'):winner<0?'Everyone sat out.':winner===0?'You played your last card!':g.seats[winner].name+' played the last card.';
  const order=g.seats.map((p,i)=>i).sort((a,b)=>g.seats[a].score-g.seats[b].score);
  const choices=markerChoices(g);
  return modal(title,`<div class="finish">
    <div class="winnerpic">${sparkle()}${finish&&shared?icon('trophy',46):winner===-1&&!finish?icon('moon',43):avatar(g.seats[finish?win[0]:winner].pic)}${sparkle()}</div>
    <p>${caption}</p>
    <div class="results">
    <div class="result key"><span>Player</span><span>Counted</span><span>Round</span><span>Total</span></div>
    ${order.map(i=>{
      const p=g.seats[i],d=h.changes[i];
      return `<div class="result ${i===0?'you':''}"><span>${avatar(p.pic)}${p.name}</span>
        <span class="ranks">${p.hand.length?unique(p.hand).map(token).join(''):'Clear!'}</span>
        <span class="delta ${d<=0?'clear':''}">${d>0?'+':''}${d}</span><span class="total">${p.score}</span></div>`;
    }).join('')}</div>
    ${choices.length>1?`<div class="rebate"><div>Return one marker</div>${options('Return a marker',choices.map(n=>n?'−'+n+(n===1?' pt':' pts'):'Keep all'),choices.indexOf(-h.changes[0]),'refund')}</div>`:''}
    <p class="small">${finish?'40 or more points ends the game.':(g.turn?g.seats[g.turn].name+' starts':'You start')+' round '+(g.round+1)+'.'}</p>
    ${btn(finish?'again':'next',(finish?'Play again':'Next round')+icon(finish?'again':'arrow'), 'primary wide')}
    <div class="bottomlinks">${btn('roundScores','Score history','textbtn')}${btn('home','Main menu','textbtn')}</div>
    </div>`,'resultSheet','close',false);
}

const defaultPrefs={size:4,level:1,speed:1,motion:!matchMedia('(prefers-reduced-motion: reduce)').matches,sound:true};
const key='imout-card-table-v1';
let pref={...defaultPrefs}, game=null, screen='home', panel='', origin='', tab=0;
let stage=null, hurry=()=>{}, rushed=Promise.resolve();
let busy=false, timer=0, flashTimer=0, saved=true, previousFocus=null, queued='';
try{
  const raw=JSON.parse(localStorage.getItem(key));
  if(raw && raw.pref){ Object.assign(pref,raw.pref); if(raw.game && ['active','scored'].includes(raw.game.phase)) game=raw.game }
}catch{}
function save(){
  try{localStorage.setItem(key,JSON.stringify({pref,game:game&&game.phase!=='over'?game:null}));saved=true}catch{saved=false}
}
function motion(){document.documentElement.classList.toggle('still',!pref.motion)}
let sound;
function audioReady(){
  if(!pref.sound) return;
  try{
    if(!sound) sound=new (window.AudioContext||window.webkitAudioContext)();
    if(sound.state==='suspended'||sound.state==='interrupted') sound.resume().catch(()=>{});
  }catch{}
}
function sfx(kind){
  if(!pref.sound||!sound||document.hidden) return;
  try{
    const t=sound.currentTime;
    if(['draw','play','deal'].includes(kind)){
      const dur=kind==='deal'?.29:.135, size=Math.floor(sound.sampleRate*dur);
      let noise=sound.createBuffer(1,size,sound.sampleRate), buf=noise.getChannelData(0);
      for(let i=0;i<size;i++){
        const pos=i/size, f=pos*(kind==='deal'?6:2)%1;
        buf[i]=(Math.random()*2-1)*Math.sin(f*Math.PI)*(1-pos)*.17;
      }
      const source=sound.createBufferSource(), filter=sound.createBiquadFilter();
      filter.type='bandpass'; filter.frequency.value=kind==='draw'?3200:1750;
      source.buffer=noise; source.connect(filter); filter.connect(sound.destination); source.start();
    }
    let o=sound.createOscillator(), v=sound.createGain();
    const [f,end,dur]=({tap:[500,295,.06],play:[280,82,.11],draw:[210,460,.08],deal:[210,90,.13],out:[340,128,.17],win:[365,1000,.26],round:[330,550,.17],no:[130,80,.095]})[kind]||[300,200,.07];
    o.type='sine';o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(end,t+dur);
    v.gain.setValueAtTime(.0001,t);v.gain.linearRampToValueAtTime(.105,t+.008);v.gain.exponentialRampToValueAtTime(.0001,t+dur);
    o.connect(v);v.connect(sound.destination);o.start(t);o.stop(t+dur+.02);
  }catch{}
}
function fireflies(){
  $('#particles').innerHTML=Array.from({length:16},(_,i)=>`<i style="left:${(i*37+5)%100}%;top:${(i*67+4)%99}%;animation-delay:-${i*1.623}s;animation-duration:${4+i%5}s"></i>`).join('');
}
function confetti(){
  if(!pref.motion) return;
  for(let i=0;i<48;i++){
    let bit=document.createElement('i');
    bit.className='confetti';
    bit.style.cssText=`left:${Math.random()*100}%;background:${choose(['#ffda57','#ff7769','#55e4c1','#c995ff','#fff6d5'])};animation-delay:${Math.random()*.65}s;--drift:${Math.random()*160-80}px;--time:${1.1+Math.random()*1.5}s`;
    effects.appendChild(bit);setTimeout(()=>bit.remove(),3400);
  }
}
function message(text){
  const h=$('#hint');if(!h)return;
  clearTimeout(flashTimer);
  h.textContent=text; h.classList.add('warn');announce(text);
  flashTimer=setTimeout(()=>{h.textContent=actionHint()[1];h.classList.remove('warn')},2200);
}
function pauseTimer(){clearTimeout(timer);timer=0}
function schedule(){
  pauseTimer();
  if(busy || screen!=='table'||panel||document.hidden||game.phase!=='active'||game.turn===0)return;
  timer=setTimeout(()=>{
    if(!document.hidden && !busy && !panel && game.turn && game.phase==='active') act(...think(observation(game)));
  },[1500,750,300][pref.speed]);
}
function home(){
  pauseTimer();closePanel(false);
  screen='home'; if(game&&game.phase==='over') game=null;
  renderHome();save();
}
function table(dealing=false){
  closePanel(false);screen='table';stage=null;
  if(game.phase!=='active'){renderBoard();show('result')}
  else if(dealing && pref.motion) dealCards();
  else{renderBoard();schedule()}
}
function start(){
  game=newGame(pref.size,pref.level);save();sfx('deal');table(true);
}
function closePanel(resume=true){
  layer.innerHTML='';panel='';origin='';
  app.removeAttribute('inert');
  if(previousFocus?.isConnected) previousFocus.focus({preventScroll:true});
  previousFocus=null;
  if(resume) schedule();
}
function goBack(){
  if(origin){const back=origin;origin='';show(back)}
  else closePanel();
}
function show(which,from=''){
  pauseTimer();
  if(!panel) previousFocus=document.activeElement;
  app.setAttribute('inert','');
  panel=which;origin=from;
  const back=origin?'back':'close';
  let content;
  switch(which){
   case 'settings': content=modal('Settings',settingsContent(false)+btn('close','Done','primary wide'));break;
   case 'pause':content=modal('Paused',`
      ${settingsContent(true)}
      <div class="pauseBtns">${btn('rules',icon('book',18)+'How to play','soft')}${btn('scores',icon('trophy',19)+'Scores','soft')}</div>
      ${btn('close',icon('play',20)+'Resume','primary wide')}
      ${btn('home',icon('home',18)+'Main menu','textbtn wide')}
      <p class="tiny">${saved?'Your game is saved in this browser.':'You can resume while this page stays open.'}</p>`);
    break;
   case 'rules': content=modal('How to play',guide(),'rules',back);break;
   case 'scores':content=modal('Scoreboard',scoreTabs(tab),'scores',back);break;
   case 'hand':content=modal('Your hand',breakdown()+btn('close','Got it','primary wide'));break;
   case 'cycle':{
    const top=topCard(game);
    content=modal('What can I play?',`<div class="explain">The top card is a <b>${called(top)}</b>. Play either of these.<div class="demo">${face(top)}<b>or</b>${face(next(top))}</div>${cycle()}<p>Match the top card or take one step forward. After the raccoon, the loop returns to 1.</p></div>${btn('close','Got it','primary wide')}`);break}
   case 'out':{
    const n=points(game.seats[0].hand);
    content=modal('Sit out this round?',`<div class="explain">${avatar(9)}<p>You’ll take <b>${n} point${n===1?'':'s'}</b> for your remaining cards and ${active(game)===1?'end the round.':'sit out until the next round.'}</p></div>${btn('confirm',icon('flag',20)+'I’m out!','primary wide')}${btn('close','Keep playing','textbtn wide')}`);break}
   case 'new':content=modal('Start over?',`<p class="explain">Starting a new game will clear the current match and its scores.</p>${btn('clear','Set up new game','primary wide')}${btn('close','Cancel','textbtn wide')}`);break;
   case 'result': content=results();break;
  }
  layer.innerHTML=content;
  const section=$('.modal');
  section.setAttribute('tabindex','-1');section.focus({preventScroll:true});
}
function refreshModal(action){
  const y=$('.sheetbody').scrollTop;
  const what=panel;
  show(what,origin);
  $('.shade').classList.add('instant');$('.sheetbody').scrollTop=y;
  const activeButton=layer.querySelector('[data-act="'+action+'"]');
  if(activeButton) activeButton.focus({preventScroll:true});
}
function finish(){
  queued='';busy=false;show('result');
  const won=game.phase==='over'?winners(game).includes(0):game.seats[0].hand.length===0;
  sfx(won?'win':'round');if(won)confetti();
}
const delay=t=>new Promise(r=>setTimeout(r,t));
// Everything a move waits for ends early when the player asks for a sheet or skips ahead.
const pause=t=>Promise.race([delay(t),rushed]);
function begin(actor,title,hint){
  pauseTimer();busy=true;stage={actor,title,hint};
  rushed=new Promise(r=>{hurry=r});
}
function carryOn(){
  busy=false;
  if(!queued) return schedule();
  const requested=queued;queued='';
  if(requested==='skip')skipBots();else{if(requested==='scores')tab=0;show(requested)}
}
const spot=el=>{
  const r=el.getBoundingClientRect();
  return {x:r.x+r.width/2,y:r.y+r.height/2,w:el.offsetWidth,angle:+el.dataset.angle||0};
};
async function dealCards(){
  begin(-1,'Round '+game.round,'Dealing the cards…');
  renderBoard();
  const deck=spot($('#deck')), count=game.seats.length, runs=[];
  $$('.fan').forEach(fan=>{
    const seat=+fan.id.slice(3), c=spot(fan), angle=seatAngle(fan), a=-angle*Math.PI/180;
    const dx=deck.x-c.x, dy=deck.y-c.y;
    const x=dx*Math.cos(a)-dy*Math.sin(a), y=dx*Math.sin(a)+dy*Math.cos(a);
    [...fan.children].forEach((b,i)=>{
      if(!b.animate) return;
      runs.push(b.animate([
        {transform:`translate(-50%,-50%) translate(${x}px,${y}px) rotate(${deck.angle-angle}deg) scale(${deck.w/b.offsetWidth})`,opacity:0},
        {opacity:1,offset:.12},
        {transform:getComputedStyle(b).transform,opacity:1}
      ],{duration:430,delay:(i*count+(seat||count)-1)*34,easing:'cubic-bezier(.2,.7,.25,1)',fill:'backwards'}));
    });
  });
  await pause((6*count-1)*34+450);
  runs.forEach(r=>r.cancel());
  stage=null;renderBoard();carryOn();
}
// Slide the cards that stay in a hand to their new places.
const snapshot=()=>$$('.fan').map(fan=>[fan.id,[...fan.children].map(b=>getComputedStyle(b).transform)]);
function regroup(before){
  if(!pref.motion) return;
  for(const [id,old] of before) [...$('#'+id).children].forEach((b,i)=>{
    const now=getComputedStyle(b).transform;
    if(b.animate && old[i] && old[i]!==now) b.animate([{transform:old[i]},{transform:now}],{duration:280,easing:'ease-out'});
  });
}
// Carry one card across the table. Sides: the face that leaves and the face that lands.
async function fly(a,target,sides,ms){
  const b=spot(target), w=Math.max(a.w,b.w), flips=sides[0]!==sides[1];
  const dx=b.x-a.x, dy=b.y-a.y, turn=((b.angle-a.angle)%360+540)%360-180, mid=a.angle+turn*.6;
  const flyer=document.createElement('div');
  flyer.className='flying';
  flyer.style.cssText=`width:${w}px;left:${a.x-w/2}px;top:${a.y-w*.7}px`;
  flyer.innerHTML=`<div class="turner"><div class="side">${sides[1]}</div>${flips?`<div class="side behind">${sides[0]}</div>`:''}</div>`;
  effects.appendChild(flyer);
  target.style.visibility='hidden';
  try{
    const opts={duration:ms,fill:'both'}, grow=Math.max(a.w,b.w)/w*1.1;
    const path=flyer.animate([
      {transform:`translate(0,0) rotate(${a.angle}deg) scale(${a.w/w})`,easing:'cubic-bezier(.45,0,.55,1)'},
      {transform:`translate(${dx*.55}px,${dy*.55-14}px) rotate(${mid}deg) scale(${grow})`,offset:.55,easing:'cubic-bezier(.3,0,.3,1)'},
      {transform:`translate(${dx}px,${dy}px) rotate(${a.angle+turn}deg) scale(${b.w/w})`}
    ],opts);
    if(flips) flyer.firstChild.animate([
      {transform:'rotateY(180deg)'},{transform:'rotateY(180deg)',offset:.1,easing:'ease-in-out'},{transform:'rotateY(0)',offset:.55},{transform:'rotateY(0)'}
    ],opts);
    await Promise.race([path.finished,pause(ms+80)]);
  }catch{}finally{target.style.visibility='';flyer.remove()}
}
async function act(action,rank,button){
  if(busy || panel || !legal(game,action,rank))return;
  const actor=game.turn, held=$$('#fan'+actor+' .held'), before=snapshot();
  const mine=before.find(([id])=>id==='fan'+actor)[1];
  // A bot's card leaves from anywhere in its hand, so its place gives nothing away.
  const place=action==='play'?(button?held.indexOf(button):Math.floor(Math.random()*held.length)):-1;
  const from=action==='play'?spot(held[place]):spot($('#deck'));
  const flight=actor?[1150,800,390][pref.speed]:[700,540,360][pref.speed];
  begin(actor,actor?game.seats[actor].name+'’s turn':'Your turn','');
  step(game,action,rank);save();
  const entry=game.log[game.log.length-1];
  stage.hint=actionText(entry);
  renderBoard();
  const find=()=>{
    if(action==='play') return $('#discard .card:last-child');
    if(action==='draw') return actor?$('#fan'+actor+' .held:last-child'):$$('#fan0 [data-rank="'+entry.rank+'"]').pop();
  };
  if(action==='out'){
    sfx('out');
    if(actor){
      $('#seat'+actor).insertAdjacentHTML('beforeend','<span class="bubble">I’m out!</span>');
      await pause([1500,1050,520][pref.speed]);
    }
  }else{
    const target=find();
    if(action==='play') mine.splice(place,1);
    else{mine.splice([...target.parentNode.children].indexOf(target),0,null);sfx('draw')}
    regroup(before);
    if(pref.motion && effects.animate) await fly(from,target,action==='play'?[actor?reverse:face(rank),face(rank)]:[reverse,actor?reverse:face(entry.rank)],flight);
    if(action==='play') sfx('play');
    if(!pref.motion) await pause(actor?flight*.6:125);
  }
  const ended=game.phase!=='active';
  if(!ended){stage=null;renderBoard()}
  find()?.classList.add(action==='play'?'landed':'drawn');
  if(ended){await pause(pref.motion?1000:60);stage=null;renderBoard();finish();return}
  carryOn();
}
function skipBots(){
  if(!game.seats[0].out||game.phase!=='active')return;
  pauseTimer();while(game.phase==='active') step(game,...think(observation(game)));
  save();renderBoard();finish();
}
function activate(button){
  const name=button.dataset.act;
  let [action,number]=name.split('-');number=+number;
  if(button.disabled || (panel&&!layer.contains(button))) return;
  if(busy){if(['pause','scores','skip','hand','cycle'].includes(action)){queued=action;hurry()}return}
  audioReady();
  if(!['card','draw','start','next','confirm','again','skip','sound'].includes(action))sfx('tap');
  switch(action){
  case 'size':case 'level':
    if(action==='size')pref.size=number+2;else pref.level=number;
    save();renderHome();app.querySelector('[data-act="'+name+'"]').focus({preventScroll:true});break;
  case 'sound':pref.sound=!pref.sound;audioReady();sfx('tap');save();refreshModal(name);break;
  case 'motion':pref.motion=!pref.motion;motion();save();refreshModal(name);break;
  case 'speed':pref.speed=number;save();refreshModal(name);break;
  case 'tab':tab=number;refreshModal(name);break;
  case 'refund':setMarker(game,markerChoices(game)[number]);save();renderBoard();refreshModal(name);break;
  case 'scores':case 'roundScores':tab=action==='scores'?0:1;show('scores',panel);break;
  case 'rules':show('rules',panel);break;
  case 'close':closePanel();break;
  case 'back':case 'backRules':goBack();break;
  case 'start':case 'again':start();break;
  case 'resumeHome':table();break;
  case 'next':deal(game);save();sfx('deal');table(true);break;
  case 'home':home();break;
  case 'clear':game=null;home();break;
  case 'new':case 'pause':case 'settings':case 'hand':case 'cycle':case 'out':show(action);break;
  case 'confirm':closePanel(false);act('out');break;
  case 'skip':skipBots();break;
  case 'draw':if(!game.turn) act('draw');break;
  case 'card':{
    if(game.turn)break;
    if(legal(game,'play',number))act('play',number,button);
    else{
      sfx('no');const top=topCard(game);
      message(`Only a ${called(top)} or a ${called(next(top))} can go on a ${called(top)}.`);
      if(pref.motion && button.animate)button.querySelector('.card').animate([{translate:'0'},{translate:'-4px'},{translate:'4px'},{translate:'0'}],{duration:210});
    }
    break;
  }
  }
}
document.addEventListener('click',e=>{
  const button=e.target.closest('button[data-act]');
  if(button) activate(button);
  else if(e.target.classList.contains('shade') && panel!=='result') goBack();
});
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&!busy){
    if(panel && panel!=='result')goBack();else if(!panel&&screen==='table')show('pause');
  }
  if(e.key==='Tab'&&panel){
    const list=[...layer.querySelectorAll('button:not(:disabled)')];
    if(e.shiftKey && (document.activeElement===list[0]||document.activeElement===$('.modal'))){e.preventDefault();list[list.length-1]?.focus()}
    else if(!e.shiftKey && document.activeElement===list[list.length-1]){e.preventDefault();list[0]?.focus()}
  }
});
window.addEventListener('resize',arrange);
window.addEventListener('pageshow',()=>{arrange();schedule()});
document.addEventListener('visibilitychange',schedule);
if(window.visualViewport) window.visualViewport.addEventListener('resize',arrange);
motion();fireflies();renderHome();
