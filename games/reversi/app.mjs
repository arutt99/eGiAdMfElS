// The table: drawing, dialogs, sound, animation, the turn loop and saves.
import {range,rank,other,invert,ident,values,strength,describe,plays,ends,preview,canTake,valid,create,nextRound,totals,start,move,intact} from './engine.mjs';
import {fill,seq,draw,glyph,face,backArt} from './cards.mjs';
import {preferOther,options,evaluate,choose} from './bot.mjs';

const NAMES=['You','Mira','Theo','Jules','Nico'],LEVELS=['Casual','Smart','Expert'];
const icons={
 shelf:'<path d="M3 10.5 12 3l9 7.5M5 9v11h5v-6h4v6h5V9"/>',
 play:'<path d="M6 4q0-2 2-1l13 8q1.6 1 0 2L8 21q-2 1-2-1Z" fill="currentColor" stroke="none"/>',
 audio:'<path d="M3 9h4l5-4v14l-5-4H3zM16 9q3 3 0 6M19 5.5q6 6.5 0 13"/>',
 quiet:'<path d="M3 9h4l5-4v14l-5-4H3zM16 9l6 6m0-6-6 6"/>',
 settings:'<path d="m9.5 4 .7-2h3.6l.7 2 2 .9 2.2-.9 2.5 2.7-1 2.1.8 1.9 2 .7v3.4l-2 .8-.9 1.7.7 2.2-2.6 2.3-2.1-.9-1.9.7-.7 2H10l-.9-2-1.9-.9-2.2.7L2.6 19l1-2.1-.9-2-2-.7v-3.5l2.1-.8.9-1.8-.8-2.2 2.5-2.3 2.2.9Z" transform="translate(1.4 .5) scale(.9)"/><circle cx="12" cy="12" r="3.5"/>',
 help:'<circle cx="12" cy="12" r="9.7"/><path d="M9 9a3 3 0 1 1 4.5 2.6Q12 12.5 12 14M12 17.35v.1"/>',
 hint:'<path d="M9 18h6m-5 3h4m-5-6c0-2-3.5-3-3.5-7a6.5 6.5 0 0 1 13 0c0 4-3.5 5-3.5 7Z"/>',
 cup:'<path d="M6 3h12v6a6 6 0 0 1-12 0zM6 5H2q0 7 5 7M18 5h4q0 7-5 7m-5 3v5m-4 1h8"/>',
 clock:'<path d="M2.5 5v5h5M3 10a9 9 0 1 1 1 7M12 7v5l3 2"/>',
 card:'<rect x="9" y="4" height="16" width="11" rx="2" transform="rotate(12 14 12)"/><path d="m6 5-2 .6Q2 6 2.5 8l2.1 11q.3 1.6 2 1.2l1-.2"/>',
 chip:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5.5"/><path d="M12 3v3m0 12v3M3 12h3m12 0h3"/>',
 take:'<path d="M4 15v4q0 2 2 2h12q2 0 2-2v-4M12 3v13m-5-5 5 5 5-5"/>',
 bolt:'<path d="M14 2 4 14h7l-1 8 10-13h-7z" fill="currentColor"/>',
 check:'<path d="m4 12 5 5L20 6" stroke-width="2.4"/>',
 flip:'<path d="M3 10a9 9 0 0 1 15-5l2 2m0-5v5h-5m6 7a9 9 0 0 1-15 5l-2-2m0 5v-5h5"/>',
 close:'<path d="m6 6 12 12m0-12L6 18"/>',
 back:'<path d="m14 5-7 7 7 7"/>',
 next:'<path d="m10 5 7 7-7 7"/>',
 menu:'<path d="M3 6h18M3 12h18M3 18h18"/>',
 more:'<g fill="currentColor"><circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/></g>',
 stack:'<rect x="4" y="3" width="16" height="12" rx="2"/><path d="M4 18h16M5 21h14"/>'
};
const icon=(name,size=20)=>`<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${icons[name]}</svg>`;
const logo=`<svg class="logo" aria-hidden="true" viewBox="0 0 60 51" fill="currentColor"><g transform="skewX(-14) translate(12 1)"><path d="M0 0h25a12 12 0 0 1 0 24H0zm8 5v14h16a7 7 0 0 0 0-14z" fill-rule="evenodd"/><path d="M12 9h12a3 3 0 0 1 0 6H12z"/><g transform="rotate(180 23 24.7)"><path d="M0 0h25a12 12 0 0 1 0 24H0zm8 5v14h16a7 7 0 0 0 0-14z" fill-rule="evenodd"/><path d="M12 9h12a3 3 0 0 1 0 6H12z"/></g></g></svg>`;
function orbit(){
 return `<svg class="orbits" viewBox="0 0 900 780" fill="none" aria-hidden="true">${seq(12,i=>`<ellipse cx="460" cy="409" rx="${344+13*i}" ry="${170+10*i}" transform="rotate(${-26+i*1.35} 460 409)" stroke="#b499ff" opacity="${.44-i*.03}" stroke-width="1.2"/>`)}</svg>`
}
function hero(){
 const cards=[[4,1,-23,-60,16],[9,10,-10,-31,-2],[7,5,3,0,-10],[2,4,16,30,-6],[8,1,29,58,10]];
 return `<div class="illustration" aria-hidden="true">${orbit()}<div class="fan">${cards.map(([a,b,ang,x,y],i)=>`<div class="poster" style="--r:${ang}deg;--x:${x}%;--y:${y}%;--i:${i}"><div class="paper">${face(16*a+b)}</div></div>`).join('')}</div>${[[5,23,4],[76,5,6],[82,8,2],[37,94,5],[95,69,2.6]].map(([x,y,r])=>`<svg style="left:${x}%;top:${y}%;width:${r}%;" class="star" viewBox="0 0 40 40">${draw('M20 0Q20 20 40 20Q20 20 20 40Q20 20 0 20Q20 20 20 0')}</svg>`).join('')}</div>`
}

const $=s=>document.querySelector(s), $$=s=>Array.from(document.querySelectorAll(s));
const app=$('#app'),overlay=$('#overlay');
const get=(k,d)=>{try{return JSON.parse(localStorage.getItem('reversi.v1:'+k))??d}catch{return d}};
const write=(k,o)=>{try{localStorage.setItem('reversi.v1:'+k,JSON.stringify(o));return true}catch{return false}};
// motion stays null, following the device, until the player picks a setting.
const calm=matchMedia('(prefers-reduced-motion: reduce)');
let config=(()=>{
 const s=get('settings',{})||{},int=(v,lo,hi,d)=>Number.isInteger(v)&&v>=lo&&v<=hi?v:d;
 return {n:int(s.n,2,5,4),level:int(s.level,0,2,1),speed:int(s.speed,0,2,1),sound:s.sound!==false,motion:typeof s.motion==='boolean'?s.motion:null}
})();
const moving=()=>config.motion??!calm.matches;
calm.addEventListener('change',()=>savePrefs());
let storeOK=write('settings',config),g=get('match',null);
if(!intact(g))g=null;
let atHome=true,modal='',tab=0,timer,tip=null,selection=null,draft=null,combo=false,drag=null,lastFocus=null,roundView=0;
const save=()=>{storeOK=write('match',g)};
const savePrefs=()=>{write('settings',config);document.body.classList.toggle('still',!moving())};
const button=(a,html,cl='',label='',off=false,extra='')=>`<button type="button" data-a="${a}" class="${cl}" ${label?'aria-label="'+label+'" title="'+label+'"':''} ${off?'disabled':''} ${extra}>${html}</button>`;
const ib=(a,key,desc,cl='')=>button(a,icon(key),'ib '+cl,desc);
const num=(n,signed=false)=>n<0?'−'+(-n):(n>0&&signed?'+':'')+n;
const nameOf=i=>NAMES[i],own=i=>i===0?'Your':NAMES[i]+'’s',you=i=>i===0;
const aud=()=>ib('sound',config.sound?'audio':'quiet',config.sound?'Mute sound':'Enable sound','audio');
const helpBtn=()=>button('help',icon('help')+'<span>How to play</span>','how','How to play');
const shelf=()=>`<a class="ib shelf" href="../../" aria-label="Back to game shelf" title="Back to game shelf">${icon('shelf')}</a>`;
const groups=(a,list,k)=>`<div class="choices" role="group">${list.map((x,i)=>button(a+i,x,i===k?'picked':'','',false,'aria-pressed="'+(k===i)+'"')).join('')}</div>`;
function lobby(){
 const end=g&&g.phase==='result'&&g.round===g.n;
 const resume=g&&!end;
 return `<main class="lobby">
 <header class="titlebar"><div class="brand">${shelf()}${logo}</div><nav>${helpBtn()}${aud()}${ib('settings','settings','Settings')}</nav></header>
 <div class="welcome"><h1>Revers<span>i</span></h1>${hero()}
 <div class="setup">
 <div class="options">${resume?`<div class="saved"><div class="saved-meta"><span class="kicker">In progress</span><b>Round ${g.round} of ${g.n}</b></div>
 <p>${g.n} players &nbsp; · &nbsp; ${LEVELS[g.level]} bots</p></div>
 ${button('resume',icon('play')+'Resume game','primary start')}
 ${button('new','New game','secondary start newgame')}`:`<div class="field"><div class="label">Players <span>You + ${config.n-1} bot${config.n===2?'':'s'}</span></div>${groups('players',[2,3,4,5],config.n-2)}</div>
 <div class="field"><div class="label">Bot difficulty</div>${groups('level',LEVELS,config.level)}</div>
 ${button('start',icon('play',21)+'Start game','primary start')}`}</div>
 </div></div></main>`
}
function render(){
 clearTimeout(timer);savePrefs();
 if(!atHome&&!g)atHome=true;
 const at=focused();
 app.innerHTML=atHome?lobby():gameScreen();
 if(!atHome){
  fit();schedule();
  $('#announce').textContent=spoken()
 }
 refocus(at)
}
// Redrawing drops keyboard focus, so put it back on the same control or the nearest useful one.
const focused=()=>app.contains(document.activeElement)?document.activeElement.dataset.a:keyboard&&!modal?'':null;
function refocus(at){
 if(at==null||!keyboard||modal)return;
 const same=at&&app.querySelector('[data-a="'+at+'"]:not(:disabled)');
 (same||$('.hc:not(:disabled)')||$('.primary:not(:disabled)')||$('.waiting button'))?.focus({preventScroll:true})
}
function spoken(){
 if(g.phase==='orient')return 'Choose your starting hand';
 if(g.phase==='result')return $('.headline').textContent+'. '+$('.sub').textContent;
 const e=g.log[g.log.length-1],last=e?`${nameOf(e.who)} ${e.taken?'took '+rank(e.taken)+' over '+other(e.taken):''}${e.taken&&e.set.length?' and ':''}${e.set.length?'played '+phrase(e.set)+', '+values(e.set).join(' '):''}. `:'';
 return last+(g.phase==='ending'?'':g.turn?own(g.turn)+' turn':'Your turn')
}
function ping(type='tap'){
 if(!config.sound)return;
 try{
  const a=ping.a||(ping.a=new (window.AudioContext||window.webkitAudioContext)());
  if(a.state==='suspended')a.resume();
  const wave=(f,length,amp,offset=0)=>{
   const o=a.createOscillator(),v=a.createGain(),t=a.currentTime+offset;
   o.type='sine';o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(f*.72,t+length);
   v.gain.setValueAtTime(.001,t);v.gain.linearRampToValueAtTime(amp,t+.005);v.gain.exponentialRampToValueAtTime(.0001,t+length);
   o.connect(v);v.connect(a.destination);o.start(t);o.stop(t+length+.02)
  };
  if(type==='tap')wave(560,.07,.05);
  else if(type==='ready')wave(850,.31,.05);
  else{
   const b=a.createBuffer(1,Math.floor(a.sampleRate*.128),a.sampleRate),arr=b.getChannelData(0);
   for(let i=0;i<arr.length;i++)arr[i]=(2*Math.random()-1)*Math.min(1,i/150)*Math.pow(1-i/arr.length,3);
   const noise=a.createBufferSource(),v=a.createGain(),f=a.createBiquadFilter();
   noise.buffer=b;v.gain.value=.12;f.type='bandpass';f.frequency.value=type==='take'?2500:1400;
   noise.connect(f);f.connect(v);v.connect(a.destination);noise.start();wave(type==='take'?320:185,.115,.1,.025)
  }
 }catch{}
}

const mine=()=>g.phase==='play'&&g.turn===0;
const arranging=()=>!!draft&&!combo;
const moveNow=()=>({...((combo||!draft)&&selection?selection:{}),t:draft});
const a=n=>(n===8?'an ':'a ')+n;
const phrase=h=>(rank(h[0])===rank(h[1])&&h.length>2?'':'a ')+describe(h).toLowerCase();
const mini=(n,cl='')=>`<span class="mini ${cl}" style="--c:${fill[n]}">${n}</span>`;
const series=h=>`<span class="series">${h.map(c=>mini(rank(c))).join('')}</span>`;
const artCard=c=>`<span class="paper">${face(c)}</span>`;
const stats=(pl)=>`<span class="bank" title="Captured cards">${icon('stack',17)}${pl.won.length}</span><span class="bank" title="Chips">${icon('chip',17)}${pl.chips}</span>${g.n>2?`<span class="bank power ${!pl.combo?'spent':''}" title="Take + Play ${pl.combo?'available':'used'}">${icon('bolt',15)}</span>`:''}`;
function bar(){
 return `<header class="bar"><div class="brand">${logo}<span>Reversi</span></div>
 ${button('scores',`<span>Round <b>${g.round}</b><span class="dim"> / ${g.n}</span></span><span class="progress">${seq(g.n,i=>`<i class="${i<g.round?'on':''}"></i>`)}</span>`,'round','Round '+g.round+' of '+g.n+' · Scores')}
 <nav>${ib('scores','cup','Scores')}${ib('log','clock','Turn history')}${ib('help','help','How to play','hideXS')}${aud()}${ib('menu','menu','Game menu')}</nav></header>`
}
function fan(pl,i){
 const active=g.phase==='play'&&g.turn===i,count=pl.h.length,len=Math.min(12,count),pts=totals(g)[i];
 return `<button class="seat ${active?'thinking':''}" id="seat${i}" data-a="scores" aria-label="${nameOf(i)}, ${count} cards, ${pts} points, ${pl.chips} chip${pl.chips===1?'':'s'}. See scores">
 <span class="backs" aria-hidden="true">${seq(len,j=>{
 const z=(j-(len-1)/2)/5.5;
 return `<i style="--a:${z*19}deg;--d:${z*87}%;--y:${z*z*10}%"><svg class="face" viewBox="0 0 120 180"><use href="#back"/></svg></i>`
 })}<span class="number">${count}</span></span>
 <span class="who"><span class="avatar a${i}">${emblem(i)}</span>${nameOf(i)}<b>${num(pts)}</b></span>
 <span class="seatstats">${stats(pl)}</span>
 </button>`
}
function emblem(i){return `<svg viewBox="-14 -14 28 28" aria-hidden="true">${glyph([1,5,9,2,3][i])}</svg>`}
function lastText(e){
 if(!e)return '';
 const taken=e.taken?'took '+rank(e.taken)+'/'+other(e.taken):'';
 return `<b>${nameOf(e.who)}</b> ${taken}${e.set.length?(taken?' and ':'')+'played '+values(e.set).join(' · '):''}`
}
function center(){
 if(g.phase==='orient'){
  let a=g.p[0].h.map(invert);
  return `<section class="middle opening"><div class="kicker">${g.starter?nameOf(g.starter)+' starts':'You start'}</div>
  <h2>Choose your hand</h2>
  <p>Play the top values or flip every card together.<br> The order stays fixed.</p>
  ${button('rotate',`<span>${icon('flip',15)} If flipped</span>${series(a)}`,'alternative')}</section>`
 }
 const {b,c}=preview(g,{t:draft}),board=combo?b:g.board,allow=mine()&&!combo&&canTake(g);
 let header=combo?'Take + Play':arranging()?'Place your card':mine()?'Your turn':own(g.turn)+' turn';
 let msg='';
 if(arranging()){
  msg=`<div class="placeform">${button('left',icon('back'),'ib','Move left',!draft.pos)}
  ${button('flip',icon('flip',18)+'Flip to '+other(c),'flipcard')}
  ${button('right',icon('next'),'ib','Move right',draft.pos===g.p[0].h.length)}</div>`
 }else{
  const e=g.log[g.log.length-1];
  msg=combo?`<span>Taking <b>${rank(c)}</b> · Select a set to play</span>`:e?lastText(e):'Lead with any single, match or run.';
 }
 return `<section class="middle">
 <div class="turntitle" id="turntitle">${header}${g.turn?'<span class="dots"><i></i><i></i><i></i></span>':''}</div>
 <div class="tablecards" id="active">${board.length?board.map((v,i)=>{
  const able=allow&&ends(board).includes(i),taken=draft&&!combo&&draft.end===i;
  return button('end'+i,artCard(v)+(taken?`<span class="checked">${icon('check')}</span>`:''),
   'tablecard '+(able?'available ':'')+(taken?'isTaken':''),rank(v)+' over '+other(v)+(able?' · Take this card':''),!able,'data-id="'+ident(v)+'"')
 }).join(''):`<div class="openmark">${logo}<b>Open table</b></div>`}</div>
 ${board.length?`<div class="setname">${own(g.owner)} ${describe(board).toLowerCase()}${g.n>2&&g.takes===g.n-2&&!combo?' · Last chance':''}</div>`:''}
 <div class="last">${msg}</div></section>`
}
function prompt(v,possible){
 if(g.phase==='orient'||g.phase==='ending')return '';
 if(g.turn)return '';
 if(arranging()){
  if(g.n>2&&g.takes===g.n-2)return 'Take alone ends the round for '+nameOf(g.owner)+'.';
  if(g.n===2&&g.p[0].chips===1&&!plays(v.h,v.b).length)return 'This take leaves you blocked and ends the round.';
  return 'Tap a position in your hand or use the arrows.'
 }
 if(selection){
  if(strength(v.set)<0)return 'Choose matching values or a run in order.';
  if(strength(v.set)<=strength(v.b))return 'Select a stronger set to beat the table.';
  return `${describe(v.set)}${v.b.length?'  ·  Capture '+v.b.length:''}${!v.rest.length?'  ·  Go out':''}`
 }
 if(!possible.length)return combo?'No play here. Change the card or its position.':'No stronger set. Take an end card.';
 if(!v.b.length)return 'Select a card or both ends of a set.';
 return combo?'Choose a set that beats the cards left.':canTake(g)?'Select a stronger set or take an end card.':'Out of chips. Select a stronger set.'
}
function actionBar(v,possible){
 const pl=g.p[0],ok=selection&&valid(g,moveNow());
 if(g.phase==='orient')return button('rotate',icon('flip')+'Flip hand','secondary')+button('keep',icon('check')+'Keep hand','primary');
 if(g.turn)return `<div class="waiting">${button('speed',icon('clock',17)+['Relaxed','Normal','Fast'][config.speed]+' pace','secondary')}${button('skip','Skip to my turn','secondary')}</div>`;
 const play=button('play',icon(combo?'bolt':'play',18)+(combo?'Take + Play':selection?'Play '+v.set.length:'Play'),'primary','',!ok);
 if(combo)return button('edit','Edit take','secondary')+play;
 if(arranging()){
  const able=plays(v.h,v.b).length>0;
  return button('cancel','Cancel','secondary')+button('take',g.n===2?'Take · 1 chip':'Take','primary')+
   (pl.combo?button('combo',icon('bolt',16)+'Take + Play','special','',!able):'')
 }
 return (v.b.length?button('begin',icon('take',19)+(g.n===2?'Take · 1 chip':'Take'),'secondary','',!canTake(g)):'')+
 (v.b.length&&pl.combo?button('begincombo',icon('bolt',16)+'Take + Play','special','',!options(g).some(m=>m.t&&m.k)):'')+play
}
function bottom(){
 const pl=g.p[0],v=mine()?preview(g,moveNow()):{h:pl.h,b:g.board,set:[],rest:pl.h},possible=plays(v.h,v.b),text=prompt(v,possible);
 const select=mine()&&!arranging();
 const remove=(combo&&selection)||(!arranging()&&(selection||draft));
 return `<section class="bottom">
 <div class="yourbar"><div class="row">
 ${button('scores',`<span class="avatar a0">${emblem(0)}</span>You <b>${num(totals(g)[0])}</b>`,'who','Your scores')}
 <span class="stats"><span class="bank handcount" title="Your hand">${icon('card',17)}${pl.h.length}</span>${stats(pl)}</span></div>
 <span class="prompt ${selection&&!valid(g,moveNow())?'warn':''}">${text}</span>
 <div class="handtools">${remove?button(combo&&selection?'clearset':'cancel',icon('close',16)+(draft&&!(combo&&selection)?'Cancel':'Clear'),'clear'):''}${(!g.turn||g.phase==='orient')?button('hint',icon('hint',17)+'Hint','hint'):''}</div>
 </div>
 <div id="hand" class="hand">${v.h.map((c,i)=>{
 const chosen=selection&&i>=selection.i&&i<selection.i+selection.k,added=draft&&i===draft.pos;
 const cl='hc'+(chosen?' selected':'')+(added?' inserted':'');
 return button('card'+i,artCard(c)+(added?`<span class="badge">${icon('take',14)}</span>`:''),
 cl,`Card ${i+1}, ${rank(c)} over ${other(c)}${added?', incoming':''}`,!mine(),`data-id="${ident(c)}" data-idx="${i}" ${select?'aria-pressed="'+!!chosen+'"':''}`)
 }).join('')}</div>
 <div class="actions">${actionBar(v,possible)}</div></section>`
}
function gameScreen(){
 if(g.phase==='result')return results();
 return `<svg aria-hidden="true" style="position:absolute;height:0;width:0"><defs><g id="back">${backArt}</g></defs></svg>
 <main class="game">${bar()}<div class="seats">${g.p.slice(1).map((pl,j)=>fan(pl,j+1)).join('')}</div>
 ${center()}${bottom()}</main>`
}
function fit(){
 const h=$('#hand'),a=$('#active');if(!h)return;
 const {width:w,height:H}=h.getBoundingClientRect(),k=h.children.length;
 const gap=w<700?5:9;
 const width=r=>Math.min(129,(H-(r-1)*14)/r/1.5,(w-(Math.ceil(k/r)-1)*gap)/Math.ceil(k/r));
 const rows=width(1)<59&&width(2)>width(1)+6?2:1;
 const cw=Math.max(30,Math.floor(width(rows)));
 let cols=Math.ceil(k/rows);
 h.style.setProperty('--cw',cw+'px');h.style.setProperty('--space',Math.min(cw+gap,(w-cw)/Math.max(1,cols-1))+'px');
 h.classList.toggle('dense',cw<57);
 Array.from(h.children).forEach((el,i)=>{
  const row=i<cols?0:1,items=row?k-cols:cols,dx=(i%cols)-(items-1)/2;
  el.style.setProperty('--dx',dx);el.style.setProperty('--dy',rows===1?0:row?1:-1);
  el.style.setProperty('--arc',rows===1&&w>650?(dx/Math.max(1,cols/2))**2*9+'px':'0px');
  el.style.setProperty('--tilt',rows===1&&w>650?dx*.72+'deg':'0deg')
 });
 if(a){
  const r=a.getBoundingClientRect(),cnt=Math.max(1,a.children.length);
  a.style.setProperty('--tw',Math.floor(Math.min(139,r.height/1.5,(r.width-(cnt-1)*7)/cnt))+'px')
 }
}
window.addEventListener('resize',fit);
function tween(el,arr,opt=300){
 if(moving()&&el&&el.animate)return el.animate(arr,{duration:typeof opt==='number'?opt:320,easing:'cubic-bezier(.2,.76,.27,1)',...(typeof opt==='object'?opt:{})})
}
function dealIn(){
 $$('.hc').forEach((el,i)=>tween(el.querySelector('.paper'),[{transform:'translateY(-60%) rotate(15deg) scale(.6)',opacity:0},{opacity:1,transform:'none'}],{duration:370,delay:35*i,fill:'backwards'}))
}
// While a card is being placed it shows on the table and in the hand. Only the hand's copy moves.
const ghost=el=>el.classList.contains('isTaken');
function capture(){
 const positions={};
 $$('[data-id]').forEach(el=>{if(!ghost(el))positions[el.dataset.id]={box:el.getBoundingClientRect(),el}});
 return positions
}
function travel(before,who=0,won=false){
 if(!moving())return;
 const inPlay=g.phase==='play'||g.phase==='ending';
 for(let el of $$('[data-id]')){
  if(ghost(el))continue;
  const {box}=before[el.dataset.id]||{},to=el.getBoundingClientRect(),from=box||(who&&$('#seat'+who+' .backs')?.getBoundingClientRect());
  delete before[el.dataset.id];
  if(!from)continue;
  const x=from.left+from.width/2-to.left-to.width/2,y=from.top+from.height/2-to.top-to.height/2;
  if(Math.abs(x)+Math.abs(y)<1)continue;
  tween(el.querySelector('.paper'),[{transform:`translate(${x}px,${y}px) rotate(${x>0?5:-5}deg) scale(${box?from.width/to.width:.44})`,opacity:box?1:.3},{transform:'none',opacity:1}],box?310:[640,475,300][config.speed]);
 }
 if(inPlay)for(const {box,el} of Object.values(before)){
  const target=who?$('#seat'+who):$('.yourbar .who');if(!target)continue;
  const to=target.getBoundingClientRect(),item=el.querySelector('.paper').cloneNode(true);
  Object.assign(item.style,{position:'fixed',pointerEvents:'none',top:box.top+'px',left:box.left+'px',width:box.width+'px',zIndex:5});
  document.body.append(item);
  const dx=to.left+to.width/2-box.left-box.width/2,dy=to.top+to.height/2-box.top-box.height/2;
  tween(item,[{transform:'none'},{opacity:0,transform:`translate(${dx}px,${dy}px) scale(.2) rotate(30deg)`}],330);setTimeout(()=>item.remove(),350)
 }
}

function tableOfScores(r,detail=false){
 const t=totals(g),stats=r?r.stats:g.p.map(p=>({won:p.won.length,chips:p.chips,left:p.h.length}));
 return `<div class="gridscore"><div class="srow head"><span>Player</span><span>Won</span><span>Chips</span><span>${r?'Penalty':'Hand'}</span><span>${r?'Net':'Power'}</span><span>Total</span></div>${stats.map((p,i)=>`<div class="srow ${r&&r.win===i?'best':''}"><span><span class="avatar a${i}">${emblem(i)}</span>${nameOf(i)}</span><span>${p.won}</span><span>${p.chips}</span><span>${r?(r.win===i&&p.left?'0*':num(-p.left)):p.left}</span><span>${r?num(p.net,true):g.p[i].combo?icon('bolt',15):'–'}</span><b>${num(t[i])}</b></div>`).join('')}</div>`
}
function roundGrid(){
 const sums=totals(g);
 if(!g.rounds.length)return '';
 return `<div class="historygrid" style="--players:${g.n}"><b>Round</b>${g.p.map((_,i)=>`<b>${nameOf(i)}</b>`).join('')}${g.rounds.map((r,k)=>`<span>${k+1}</span>${r.stats.map((s,i)=>`<span class="${s.net===Math.max(...r.stats.map(x=>x.net))?'best':''}">${num(s.net,true)}</span>`).join('')}`).join('')}<b>Total</b>${sums.map(s=>`<b class="${s===Math.max(...sums)?'best':''}">${num(s)}</b>`).join('')}</div>`
}
function winTitle(){
 const sums=totals(g),winners=range(g.n).filter(i=>sums[i]===Math.max(...sums));
 return winners.length>1?'Shared victory':winners[0]===0?'You win!':nameOf(winners[0])+' wins';
}
function results(){
 const r=g.rounds[g.round-1],end=g.round===g.n,person=nameOf(r.win);
 const reason=r.why==='out'?person+' played the last card in '+(r.win?'their':'your')+' hand.':r.why==='held'?'Every opponent took a card from '+(r.win?own(r.win):'your')+' set.':nameOf(1-r.win)+' could neither play nor take.';
 const sums=totals(g),top=Math.max(...sums),names=range(g.n).filter(i=>sums[i]===top).map(nameOf);
 return `<main class="scorepage">${bar()}<div class="resultbody">
 <div class="resultinner">${end?`<div class="trophy">${icon('cup',43)}</div>`:''}
 <div class="kicker">${end?'Game complete':'Round '+g.round+' complete'}</div>
 <h2 class="headline">${end?winTitle():r.why==='out'?person+' went out':person+' held the table'}</h2>
 <p class="sub">${end?names.join(' &amp; ')+' · '+num(top)+(top===1?' point':' points'):reason}</p>
 ${end?groups('view',['Standings','Last round'],roundView):''}
 ${end&&!roundView?roundGrid():`${tableOfScores(r)}<p class="foot">${end?reason+' ':''}${r.stats[r.win].left?'* '+person+' kept '+r.stats[r.win].left+' card'+(r.stats[r.win].left===1?'':'s')+' without a penalty.':'Won cards + chips − cards left in hand.'}</p>`}
 <div class="resultactions">${button(end?'home':'log',end?'Main menu':'Turn history','secondary')}${button(end?'again':'next',end?'Play again':'Next round','primary')}</div></div></div></main>`
}
function how(){
 const cards=`<div class="guideart">${[0x74,0x86,0x92].map(artCard).join('')}</div>`;
 const ex=(a,b)=>`<div class="example">${series(a.map(x=>x*16))} beats ${series(b.map(x=>x*16))}</div>`;
 const pages=[
 `${cards}<h3>Make the strongest set</h3><p>Use the upright number on each card. Before the first turn, you can flip your whole hand. Once you keep it, the cards stay in order and you can’t flip them.</p>
 <p>Lead with a single, a group of equal numbers, or a run that steps up or down by one. Use neighboring cards only. Tap the first and last card of a set, or drag across them.</p>
 <h3>What beats what?</h3>
 <p>More cards always win. At the same length, a match beats a run. For the same type and length, the higher lowest number wins. Ties don’t beat the table.</p>
 ${ex([3,2,1],[9,9])}${ex([2,2],[7,8])}${ex([6,5],[4,5])}`,
 `<h3>Play</h3><p>Beat the set on the table to collect those cards as points. Your cards become the new set. The remaining cards in your hand slide together.</p>
 <h3>Take</h3><p>Tap either end card on the table, even if you could play. Use either number and place it anywhere in your hand. Tap a position or use the controls to move it. Confirm with Take.</p>
 <p>You can also use Take + Play from the table to preview a possible combination. Use Edit take to choose a different card or position.</p><p>With three or more players, the owner of the set earns one chip. The next player faces the remaining cards. An empty table allows any lead.</p>
 <h3>Take + Play</h3><p>Once per round with three or more players, take a card and immediately play against what remains. You can use the new card or save it. You can change your mind until you confirm.</p>
 <h3>With two players</h3><p>Each player starts every round with three chips. Pay one to take, then go again. Your opponent gets no chip. Keep playing or taking until you play a set or have no legal move. There is no separate Take + Play action.</p>`,
 `<h3>Ending a round</h3><p>A round ends when someone plays their last card, or when everyone else takes in succession after a play. In a two-player game, the round ends when a player can neither play nor take. Their opponent skips the hand penalty.</p>
 <h3>Counting points</h3><p>Each captured card and each chip is worth one point. Subtract one for each card still in hand. If your set held the table, you skip that penalty. Cards still on the table and unused special actions score nothing.</p>
 <p>The number beside each name is the total from completed rounds. Open Scores for the current counts. Highest total wins after everyone has started once. Tied leaders share the win.</p>
 <h3>The deck</h3><p>Every pair of different values from 1 through 10 appears once. Five players get 9 cards each. With three, remove the 10s and deal 12 each. With two or four, remove the 9/10 and deal 11 each. With two, the other 22 cards are saved for round two.</p>`
 ];
 return groups('tab',['Cards','Turns','Scoring'],tab)+`<div class="reading">${pages[tab]}</div>`+button(tab===2?'close':'tab'+(tab+1),['Taking turns','See scoring','Got it'][tab],'primary wide')
}
function hintPanel(){
 let msg,example='',desc='';
 if(g.phase==='orient'){
  tip={flip:preferOther(g.p[0].h,2)};
  const h=tip.flip?g.p[0].h.map(invert):g.p[0].h;
  msg=tip.flip?'Flip your hand':'Keep this side';
  const best=plays(h,[]).sort((a,b)=>b.k-a.k||rank(h[b.i])-rank(h[a.i]))[0];
  example=series(h.slice(best.i,best.i+best.k));
  desc=best.k>1?'This side gives you a ready-made group. You can also play a card between two values to join them.':'Look for high singles and cards you can remove to connect neighboring values.'
 }else{
  const m=choose(g,2);tip=m;const v=preview(g,m);
  msg=m.t?m.k?'Take + Play':'Take a card':'Play '+phrase(v.set);
  if(m.t){
   desc='Take the '+(g.board.length===1?'only':m.t.end?'right':'left')+' card as '+a(rank(v.c))+' and put it '+(m.t.pos===0?'first':m.t.pos===v.h.length-1?'last':'in position '+(m.t.pos+1))+'. ';
  }
  if(m.k){
   example=series(v.set);
   desc+=(m.t?'Then play ':'Play ')+values(v.set).join(' · ')+(v.rest.length?v.b.length?' to capture '+v.b.length+' card'+(v.b.length===1?'':'s')+'.':' to set the pace.':' to go out.')
  }else example=series([v.c]);
 }
 return `<div class="advice"><h3>${msg}</h3>${example}<p>${desc}</p><p class="small">You can review the selection before you commit.</p></div>${button('usehint','Preview move','primary wide')}`
}
function panel(){
 const toggle=(a,v)=>button(a,`<i></i>`,'toggle '+(v?'yes':''),a==='sound'?'Sound effects':'Animations',false,'role="switch" aria-checked="'+v+'"');
 const menuBtn=(a,k,l)=>button(a,icon(k)+l,'menuitem');
 if(modal==='menu')return menuBtn('help','help','How to play')+menuBtn('scores','cup','Scores')+menuBtn('log','clock','Turn history')+menuBtn('settings','settings','Settings')+menuBtn('home','menu','Main menu')+`<a class="menuitem" href="../../">${icon('shelf')}All games</a>`+`<p class="small">${storeOK?'Your game is saved in this browser.':'Saving is unavailable. Keep this tab open to resume.'}</p>`+button('close','Back to game','primary wide');
 if(modal==='settings')return `<div class="setting">Sound effects ${toggle('sound',config.sound)}</div><div class="setting">Animations ${toggle('motion',moving())}</div><div class="pace">Bot pace</div>${groups('pace',['Relaxed','Normal','Fast'],config.speed)}<p class="small">${!atHome?LEVELS[g.level]+' bots · ':''}${['More time to follow each pickup and play.','Watch each bot take its turn.','Short pauses between turns.'][config.speed]}</p>${button('close','Done','primary wide')}`;
 if(modal==='help')return how();
 if(modal==='hint')return hintPanel();
 if(modal==='new')return `<p class="plain">This will end your current match in round ${g.round} and clear its scores.</p><div class="resultactions">${button('close','Cancel','secondary')}${button('discard','End game','primary')}</div>`;
 if(modal==='scores')return `<div class="kicker">Round ${g.round} of ${g.n} · ${LEVELS[g.level]} bots</div>${tableOfScores(g.phase==='result'?g.rounds[g.round-1]:null)}<p class="small">${g.phase==='result'?'* A player whose set held the table has no hand penalty.':`Won cards and chips score one each. ${g.n===2?'Each take costs a chip.':'The lightning bolt means Take + Play is available.'} Totals update after the round.`}</p>${roundGrid()}${button('close','Done','primary wide')}`;
 if(modal==='log')return `<div class="kicker">Round ${g.round} · ${g.log.length} moves</div>${g.log.length?`<div class="log">${g.log.slice().reverse().map((e,i)=>`<div class="entry"><span class="avatar a${e.who}">${emblem(e.who)}</span><div><strong>${nameOf(e.who)}</strong>${e.taken?`<p>Took ${mini(rank(e.taken))} / ${mini(other(e.taken))} from ${e.from?nameOf(e.from):'you'}</p>`:''}${e.set.length?`<p>Played ${series(e.set)}</p>`:''}</div><span>${e.won?'+'+e.won+' won':e.taken?g.n===2?'−1 chip':nameOf(e.from)+' +1':'Lead'}</span></div>`).join('')}</div>`:'<p class="plain">The first move will appear here.</p>'}`
}
function show(key){
 clearTimeout(timer);
 const same=modal===key,at=same&&document.activeElement?.dataset?.a,top=same&&key!=='help'?$('.panel').scrollTop:0,open=!!modal;
 if(!modal)lastFocus=document.activeElement?.dataset?.a;
 modal=key;app.inert=true;
 const title={menu:'Game menu',settings:'Settings',log:'Turn history',help:'How to play',hint:'Suggested move',new:'Start over?',scores:'Scores'}[key];
 overlay.innerHTML=`<div class="veil"><section class="panel modal-${key}${open?' settled':''}" role="dialog" aria-modal="true" aria-label="${title}"><header><h2>${title}</h2>${ib('close','close','Close')}</header>${panel()}</section></div>`;
 $('.panel').scrollTop=top;
 ((at&&overlay.querySelector('[data-a="'+at+'"]'))||overlay.querySelector('button')).focus({preventScroll:true})
}
function hide(){
 modal='';app.inert=false;overlay.innerHTML='';
 if(lastFocus)app.querySelector('[data-a="'+lastFocus+'"]')?.focus({preventScroll:true});
 schedule()
}

let busy=false,queued='',ignoreClick=false;
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
function reset(){selection=draft=drag=null;combo=false}
function refresh(animate=true){
 let old=animate?capture():null;render();if(old)travel(old)
}
function redrawHand(){
 const container=$('.bottom'),at=focused();
 if(!container)return;
 container.outerHTML=bottom();fit();refocus(at)
}
function flipHand(){
 g.p[0].h=g.p[0].h.map(invert);g.flipped=!g.flipped;save();render();
 $$('.hc .paper').forEach((el,i)=>tween(el,[{transform:'rotate(180deg)'},{transform:'rotate(0deg)'}],{duration:400,delay:i*22,fill:'backwards'}));ping('deal')
}
function chooseCard(i){
 if(!mine())return;
 if(arranging()){
  if(i===draft.pos){draft.flip=!draft.flip;ping('take')}else draft.pos=i;
  refresh();return
 }
 if(!selection)selection={i,k:1};
 else{
  const lo=selection.i,hi=lo+selection.k-1;
  if(i<lo)selection={i,k:hi-i+1};
  else if(i>hi)selection={i:lo,k:i-lo+1};
  else if(lo===hi)selection=null;
  else if(i===lo)selection={i:i+1,k:hi-i};
  else if(i===hi)selection.k--;
  else selection={i,k:1}
 }
 redrawHand()
}
function begin(e,wantCombo=false){
 let list=options(g,e).filter(m=>m.t&&(!wantCombo||m.k));
 if(!list.length)return;
 let best=list.reduce((a,v)=>evaluate(g,v)>evaluate(g,a)?v:a);
 draft={...best.t};selection=null;combo=wantCombo;
 if(wantCombo)selection={i:best.i,k:best.k};
 render();ping('take')
}
function bubble(label,target,ms=880){
 if(!target||!moving())return;
 let r=target.getBoundingClientRect(),tag=document.createElement('div');
 tag.className='flytag';tag.textContent=label;document.body.append(tag);
 const w=tag.getBoundingClientRect().width/2;
 const y=target.classList.contains('seat')?r.top+r.height*.63:r.top-9;
 tag.style.left=Math.min(innerWidth-w-6,Math.max(w+6,r.left+r.width/2))+'px';tag.style.top=y+'px';
 tween(tag,[{opacity:0,translate:'0 8px'},{opacity:1,translate:'0 0',offset:.14},{opacity:1,offset:.8},{opacity:0,translate:'0 -6px'}],ms);setTimeout(()=>tag.remove(),ms)
}
async function pickup(m){
 const who=g.turn,e=m.t.end,c=g.board[e],card=$('[data-a="end'+e+'"]'),seat=$('#seat'+who),dest=seat.querySelector('.backs');
 if(!card||!seat)return;
 const r=card.getBoundingClientRect(),f=dest.getBoundingClientRect();
 const dx=f.left+f.width/2-r.left-r.width/2,dy=f.top+f.height/2-r.top-r.height/2;
 const ms=[1580,1050,480][config.speed],tilt=dx>0?12:-12;
 seat.classList.add('receiving');
 $('#turntitle').innerHTML=`${nameOf(who)} takes ${rank(c)} / ${other(c)}`;
 const title=$('.last');title.innerHTML=`${g.board.length>1?e?'Right end':'Left end':'Only card'} · ${g.n===2?'−1 chip':nameOf(g.owner)+' +1 chip'}`;
 const el=document.createElement('div');el.className='flight';el.innerHTML=artCard(c);
 Object.assign(el.style,{top:r.top+'px',left:r.left+'px',width:r.width+'px'});document.body.append(el);card.style.visibility='hidden';
 el.firstElementChild.style.boxShadow='0 0 0 3px #ffdf87,0 12px 26px #08041877';
 ping('take');
 const trans=(x,y,a,s)=>`translate(${x}px,${y}px) rotate(${a}deg) scale(${s})`;
 tween(el,[
 {transform:'none'},
 {transform:trans(0,-7,tilt*.42,1.12),offset:.22},
 {transform:trans(dx*.5,dy*.51-12,tilt,1.02),offset:.49},
 {transform:trans(dx,dy,0,Math.max(.47,f.width/r.width)),offset:.79,opacity:1},
 {transform:trans(dx,dy,0,.32),opacity:0}],{duration:ms,easing:'ease-in-out',fill:'forwards'});
 await wait(ms*.74);
 bubble(nameOf(who)+' took '+rank(c)+' / '+other(c),seat,[1380,900,430][config.speed]);
 ping('deal');await wait(ms*.26);el.remove()
}
function schedule(){
 clearTimeout(timer);
 if(atHome||modal||busy||!g||g.phase!=='play'||!g.turn||document.hidden)return;
 timer=setTimeout(()=>perform(choose(g)),[2200,1270,550][config.speed])
}
async function perform(m){
 if(!m||busy||!valid(g,m))return;
 clearTimeout(timer);busy=true;
 const who=g.turn,owner=g.owner;
 let old=capture();
 if(who&&m.t&&moving()){
  await pickup(m);
  delete old[ident(g.board[m.t.end])];
  if(m.k){
   const v=preview(g,m),real=g;
   g={...g,board:v.b,p:g.p.map((p,i)=>i===who?{...p,h:v.h,combo:false}:p)};
   render();travel(old,who);$('#turntitle').textContent=nameOf(who)+' plays next';
   $('.last').textContent='Take + Play';g=real;
   await wait([790,505,220][config.speed]);old=capture()
  }
 }
 move(g,m);reset();save();roundView=0;
 if(g.phase==='result'){
  const real=g,r=g.rounds[g.round-1];
  g={...g,rounds:g.rounds.slice(0,-1),phase:'ending'};
  render();travel(old,who);
  $('#turntitle').textContent=r.why==='out'?nameOf(who)+' went out':nameOf(r.win)+' held the table';
  $('.actions').innerHTML='<span class="kicker">Round complete</span>';
  $('.prompt').textContent='';
  if(m.k)ping('deal');
  await wait([2100,1420,750][config.speed]);
  g=real
 }
 render();
 if(g.phase==='play'){
  travel(old,who);
  const last=g.log[g.log.length-1];
  if(last.won)bubble('+'+last.won+' captured',who?$('#seat'+who):$('.yourbar .who'),[1150,840,390][config.speed]);
  if(m.t&&g.n>2)bubble('+1 chip',owner?$('#seat'+owner):$('.yourbar .who'),[1280,930,430][config.speed]);
  if(m.k||!who)ping(m.k?'deal':'take');
  if(!g.turn&&who)ping('ready')
 }else ping('ready');
 busy=false;
 if(queued){const a=queued;queued='';if(g.phase==='play'||['scores','menu','log','help','sound'].includes(a))action(a)}
 schedule()
}
function skip(){
 if(!g.turn)return;clearTimeout(timer);
 while(g.phase==='play'&&g.turn)move(g,choose(g));
 reset();save();render();ping('ready')
}
function actSetting(a){
 if(a==='sound')config.sound=!config.sound;
 if(a==='motion')config.motion=!moving();
 if(a.startsWith('pace'))config.speed=+a.slice(4);
 savePrefs();if(a==='sound')ping();
 $$('.audio').forEach(el=>el.outerHTML=aud());
 if(modal)show(modal);else schedule()
}
function action(a){
 if(!a)return;
 if(busy){if(['skip','menu','sound','log','scores','speed','help'].includes(a))queued=a;return}
 if(a!=='sound')ping();
 if(['menu','help','hint','scores','log','new','settings'].includes(a)){tab=0;show(a);return}
 if(a==='close'){hide();return}
 if(a.startsWith('tab')){tab=+a.slice(3);show('help');return}
 if(a==='sound'||a==='motion'||a.startsWith('pace')){actSetting(a);return}
 if(a==='discard'||a==='home'){
  hide();atHome=true;reset();if(a==='discard'){g=null;save()}render();return
 }
 if(a==='usehint'){
  hide();if(g.phase==='orient'){if(tip.flip)flipHand();return}
  draft=tip.t||null;combo=!!(draft&&tip.k);selection=tip.k?{i:tip.i,k:tip.k}:null;render();return
 }
 if(a.startsWith('players')||a.startsWith('level')){
  if(a.startsWith('players'))config.n=2+Number(a.slice(7));else config.level=+a.slice(5);
  savePrefs();const el=$('[data-a="'+a+'"]');
  el.parentElement.querySelectorAll('button').forEach(b=>{b.classList.toggle('picked',b===el);b.setAttribute('aria-pressed',String(b===el))});
  $('.label span').textContent='You + '+(config.n-1)+' bot'+(config.n===2?'':'s');return
 }
 if(['start','again','next','resume'].includes(a)){
  if(a!=='resume')g=a==='next'?nextRound(g):a==='again'?create(g.n,g.level):create(config.n,config.level);
  atHome=false;roundView=0;reset();save();render();dealIn();ping('deal');return
 }
 if(a.startsWith('view')){roundView=+a.slice(4);render();return}
 if(a==='speed'){config.speed=(config.speed+1)%3;render();return}
 if(a==='skip'){skip();return}
 if(a==='rotate'){flipHand();return}
 if(a==='keep'){start(g,range(g.n).filter(i=>i&&preferOther(g.p[i].h,g.level)));save();render();return}
 if(!mine())return;
 if(a.startsWith('card')){chooseCard(+a.slice(4));return}
 if(a.startsWith('end')){begin(+a.slice(3));return}
 switch(a){
  case 'begin':begin();break;
  case 'begincombo':begin(undefined,true);break;
  case 'combo':combo=true;selection=null;render();break;
  case 'clearset':selection=null;redrawHand();break;
  case 'cancel':reset();render();break;
  case 'edit':combo=false;selection=null;render();break;
  case 'left':case 'right':draft.pos+=a==='left'?-1:1;refresh();break;
  case 'flip':draft.flip=!draft.flip;render();tween($('.inserted .paper'),[{transform:'rotate(180deg)'},{transform:'none'}],340);break;
  case 'play':case 'take':perform(moveNow());break
 }
}
let keyboard=false;
document.addEventListener('click',e=>{
 if(ignoreClick&&e.detail){ignoreClick=false;return}
 const b=e.target.closest('button');if(e.target.classList.contains('veil')){hide();return}
 if(!b||b.disabled)return;
 action(b.dataset.a)
});
document.addEventListener('pointerdown',e=>{
 keyboard=false;ignoreClick=false;
 const card=e.target.closest('.hc');
 if(!modal&&card&&!card.disabled&&!busy&&!arranging()&&e.isPrimary){
  drag={first:+card.dataset.idx,last:+card.dataset.idx,id:e.pointerId,changed:false}
 }
});
document.addEventListener('pointermove',e=>{
 if(!drag||drag.id!==e.pointerId)return;
 const card=document.elementFromPoint(e.clientX,e.clientY)?.closest('.hc');
 if(!card||+card.dataset.idx===drag.last)return;
 if(!drag.changed){try{app.setPointerCapture(e.pointerId)}catch{}}
 drag.changed=true;drag.last=+card.dataset.idx;
 selection={i:Math.min(drag.first,drag.last),k:Math.abs(drag.first-drag.last)+1};
 redrawHand()
});
document.addEventListener('pointerup',()=>{if(drag?.changed){ignoreClick=true;ping()}drag=null});
document.addEventListener('pointercancel',()=>drag=null);
document.addEventListener('keydown',e=>{
 keyboard=true;
 if(busy)return;
 if(e.key==='Escape'){
  if(modal)hide();else if(!atHome)action(draft||selection?'cancel':'menu');return
 }
 if(modal&&e.key==='Tab'){
  const all=$$('#overlay button:not(:disabled),#overlay a'),first=all[0],last=all[all.length-1];
  if(e.shiftKey&&document.activeElement===first){last.focus();e.preventDefault()}
  else if(!e.shiftKey&&document.activeElement===last){first.focus();e.preventDefault()}
 }
 if(e.key==='?'&&!modal){action('help');return}
 if(modal||atHome||busy||!mine())return;
 if(['ArrowLeft','ArrowRight'].includes(e.key)){
  const d=e.key==='ArrowLeft'?-1:1;
  if(arranging()){const b=$(d<0?'[data-a="left"]':'[data-a="right"]');if(b&&!b.disabled)action(b.dataset.a)}
  else if(document.activeElement.classList.contains('hc')){
   const target=$('.hc[data-idx="'+(+document.activeElement.dataset.idx+d)+'"]');target?.focus({preventScroll:true})
  }
 }
});
document.addEventListener('visibilitychange',schedule);
render()
