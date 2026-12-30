// The table: drawing, dialogs, sound, animation, the turn loop and saves.
import {range,rank,other,invert,ident,values,strength,describe,plays,ends,preview,canTake,valid,create,nextRound,totals,start,move,intact} from './engine.mjs';
import {fill,seq,draw,face,backArt,portrait} from './cards.mjs';
import {place,onto,between,apart} from './motion.mjs';
import {preferOther,choose} from './bot.mjs';

const NAMES=['You','Mira','Theo','Jules','Nico'],LEVELS=['Casual','Smart','Expert'];
const icons={
 shelf:'<path d="M3 10.5 12 3l9 7.5M5 9v11h5v-6h4v6h5V9"/>',
 play:'<path d="M6 4q0-2 2-1l13 8q1.6 1 0 2L8 21q-2 1-2-1Z" fill="currentColor" stroke="none"/>',
 audio:'<path d="M3 9h4l5-4v14l-5-4H3zM16 9q3 3 0 6M19 5.5q6 6.5 0 13"/>',
 quiet:'<path d="M3 9h4l5-4v14l-5-4H3zM16 9l6 6m0-6-6 6"/>',
 settings:'<path d="m9.5 4 .7-2h3.6l.7 2 2 .9 2.2-.9 2.5 2.7-1 2.1.8 1.9 2 .7v3.4l-2 .8-.9 1.7.7 2.2-2.6 2.3-2.1-.9-1.9.7-.7 2H10l-.9-2-1.9-.9-2.2.7L2.6 19l1-2.1-.9-2-2-.7v-3.5l2.1-.8.9-1.8-.8-2.2 2.5-2.3 2.2.9Z" transform="translate(1.4 .5) scale(.9)"/><circle cx="12" cy="12" r="3.5"/>',
 help:'<circle cx="12" cy="12" r="9.7"/><path d="M9 9a3 3 0 1 1 4.5 2.6Q12 12.5 12 14M12 17.35v.1"/>',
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
function hero(){
 const cards=[[4,1,-23,-60,16],[9,10,-10,-31,-2],[7,5,3,0,-10],[2,4,16,30,-6],[8,1,29,58,10]];
 return `<div class="illustration" aria-hidden="true"><div class="fan">${cards.map(([a,b,ang,x,y],i)=>`<div class="poster" style="--r:${ang}deg;--x:${x}%;--y:${y}%;--i:${i}"><div class="paper">${face(16*a+b)}</div></div>`).join('')}</div>${[[5,23,4],[76,5,6],[82,8,2],[37,94,5],[95,69,2.6]].map(([x,y,r])=>`<svg style="left:${x}%;top:${y}%;width:${r}%;" class="star" viewBox="0 0 40 40">${draw('M20 0Q20 20 40 20Q20 20 20 40Q20 20 0 20Q20 20 20 0')}</svg>`).join('')}</div>`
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
let atHome=true,modal='',tab=0,timer,selection=null,draft=null,combo=false,drag=null,lastFocus=null,roundView=0;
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
 <header class="titlebar"><div class="brand">${shelf()}</div><nav>${helpBtn()}${aud()}${ib('settings','settings','Settings')}</nav></header>
 <div class="welcome"><h1>Revers<span>i</span></h1>${hero()}
 <div class="setup sheet">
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
 if(atHome)stopSweep(),sky.replaceChildren();
 land();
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

const later=(type,ms)=>ms?setTimeout(ping,ms,type):ping(type);

const mine=()=>g.phase==='play'&&g.turn===0;
const arranging=()=>!!draft&&!combo;
const moveNow=()=>({...((combo||!draft)&&selection?selection:{}),t:draft});
const a=n=>(n===8?'an ':'a ')+n;
const phrase=h=>(rank(h[0])===rank(h[1])&&h.length>2?'':'a ')+describe(h).toLowerCase();
const mini=(n,cl='')=>`<span class="mini ${cl}" style="--c:${fill[n]}">${n}</span>`;
const series=h=>`<span class="series">${h.map(c=>mini(rank(c))).join('')}</span>`;
const artCard=c=>`<span class="paper">${face(c)}</span>`;
const avatar=i=>`<span class="avatar">${portrait(i)}</span>`;
const backCard=(n,style,cl='')=>`<span class="paper ${cl}" style="${style}"><svg class="face" viewBox="0 0 120 180"><use href="#back"/></svg></span>`;
function bar(){
 return `<header class="bar">${button('scores',`<b>${g.round}</b><span>/${g.n}</span>`,'round','Round '+g.round+' of '+g.n+' · Scores')}
 <nav>${ib('help','help','How to play')}${ib('log','clock','Turn history')}${aud()}${ib('menu','menu','Game menu')}</nav></header>`
}
// What each player last did, for moves made since your own last turn.
function lastDid(i){
 const e=g.log.slice(g.n===2?-4:1-g.n).filter(e=>e.who===i).pop();
 if(!e||g.phase==='orient')return '';
 const text=e.set.length?(e.taken?'Take + Play':'Play'):'Take '+rank(e.taken)+'/'+other(e.taken);
 return `<span class="did ${e===g.log[g.log.length-1]?'now':''}">${text}</span>`
}
function seat(pl,i){
 const active=g.phase==='play'&&g.turn===i,count=pl.h.length,pts=totals(g)[i];
 return `<button class="seat ${active?'thinking':''} ${i?'':'you'}" id="seat${i}" data-a="scores" aria-label="${nameOf(i)}, ${count} card${count===1?'':'s'}, ${pl.won.length} captured, ${pl.chips} chip${pl.chips===1?'':'s'}, ${pts} points. See scores">
 ${avatar(i)}<span class="who"><span class="tally"><span class="won" title="Captured cards">${icon('stack',14)}<i>${pl.won.length-owed[i]}</i></span><span title="Chips">${icon('chip',14)}${pl.chips}</span><b title="Points">${num(pts)}</b></span><span class="name">${nameOf(i)}</span></span>
 ${g.n>2?`<span class="power ${pl.combo?'':'spent'}" title="Take + Play ${pl.combo?'available':'used'}">${icon('bolt',14)}</span>`:''}
 ${i?`<span class="backs" aria-hidden="true" style="--n:${count}">${seq(Math.min(16,count),j=>backCard(j,'--j:'+j))}<span class="number">${count}</span></span>`:''}${lastDid(i)}
 </button>`
}
// Loose things on the table: spare chips, and the cards you have captured.
const spill=[[8,10,-14],[46,2,20],[70,30,8],[24,40,35],[58,58,-22],[88,8,50],[2,66,10]];
const loose=()=>`<div class="spill" aria-hidden="true">${spill.map(([x,y,r])=>`<i style="left:${x}%;top:${y}%;--r:${r}deg">${icon('chip',30)}</i>`).join('')}</div>`;
const pile=()=>`<div class="yourpile" aria-hidden="true">${seq(Math.min(7,g.p[0].won.length),i=>backCard(i,`--r:${[-9,6,-3,12,-13,3,9][i]}deg;--x:${[0,5,-4,3,-2,6,-5][i]}%;--y:${-i*1.5}%`,i<g.p[0].won.length-owed[0]?'':'due'))}</div>`;
function center(){
 if(g.phase==='orient'){
  let a=g.p[0].h.map(invert);
  return `<section class="middle opening">${loose()}<h2>Choose your hand</h2>
  <p>Play the big numbers, or flip every card at once. The order stays fixed.</p>
  ${button('rotate',`<span>${icon('flip',15)} If flipped</span>${series(a)}`,'alternative')}</section>`
 }
 const {b,c}=preview(g,{t:draft}),board=combo?b:g.board,allow=mine()&&!combo&&canTake(g);
 const header=combo?'Take '+rank(c)+' + Play':arranging()?'Place your card':mine()?'Your turn':own(g.turn)+' turn';
 return `<section class="middle">${loose()}${pile()}
 <div class="turntitle" id="turntitle">${header}${g.turn?'<span class="dots"><i></i><i></i><i></i></span>':''}</div>
 <div class="setrow"><div class="tablecards" id="active" style="--turn:${([-5,7,-7,4,-3][g.owner]??0)*Math.min(1,2/board.length)}deg">${board.length?board.map((v,i)=>{
  const able=allow&&ends(board).includes(i),taken=draft&&!combo&&draft.end===i;
  return button('end'+i,artCard(v)+(taken?`<span class="checked">${icon('check')}</span>`:''),
   'tablecard '+(able?'available ':'')+(taken?'isTaken':''),rank(v)+' over '+other(v)+(able?' · Take this card':''),!able,'data-id="'+ident(v)+'" style="--i:'+i+';--r:'+(ident(v)%7-3)*.8+'deg"')
 }).join(''):`<div class="openmark">${logo}<b>Open table</b></div>`}</div>${board.length?`<div class="owner">${avatar(g.owner)}<span>${icon('chip',14)}${g.p[g.owner].chips}</span></div>`:''}</div>
 ${arranging()?`<div class="placeform">${button('left',icon('back'),'ib','Move left',!draft.pos)}
  ${button('flip',icon('flip',18)+'Flip to '+other(c),'flipcard')}
  ${button('right',icon('next'),'ib','Move right',draft.pos===g.p[0].h.length)}</div>`:board.length?`<div class="setname">${own(g.owner)} ${describe(board).toLowerCase()}${g.n>2&&g.takes===g.n-2&&!combo?' · Last chance':''}</div>`:''}</section>`
}
function prompt(v){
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
 if(!v.b.length)return 'Select a card or both ends of a set.';
 return combo?'Choose a set that beats the cards left.':canTake(g)?'Select a stronger set or take an end card.':'Out of chips. Select a stronger set.'
}
function actionBar(v){
 const pl=g.p[0],ok=selection&&valid(g,moveNow());
 if(g.phase==='orient')return button('rotate',icon('flip')+'Flip hand','secondary')+button('keep',icon('check')+'Keep hand','primary');
 if(g.turn)return `<div class="waiting">${button('skip','Skip to my turn','secondary')}</div>`;
 const play=button('play',icon(combo?'bolt':'play',18)+(combo?'Take + Play':selection?'Play '+v.set.length:'Play'),'primary','',!ok);
 if(combo)return button('edit','Edit take','secondary')+play;
 if(arranging()){
  const able=plays(v.h,v.b).length>0;
  return button('cancel','Cancel','secondary')+button('take',g.n===2?'Take · 1 chip':'Take','primary')+
   (pl.combo?button('combo',icon('bolt',16)+'Take + Play','special','',!able):'')
 }
 return (v.b.length?button('begin',icon('take',19)+(g.n===2?'Take · 1 chip':'Take'),'secondary','',!canTake(g)):'')+
 play
}
function bottom(){
 const pl=g.p[0],v=mine()?preview(g,moveNow()):{h:pl.h,b:g.board,set:[],rest:pl.h},text=prompt(v);
 const select=mine()&&!arranging();
 const remove=(combo&&selection)||(!arranging()&&(selection||draft));
 return `<section class="bottom">
 <div class="yourbar">
 <span class="prompt ${selection&&!valid(g,moveNow())?'warn':''}">${text||(g.phase==='orient'?(g.starter?nameOf(g.starter)+' starts':'You start'):'')}</span>
 <div class="handtools">${remove?button(combo&&selection?'clearset':'cancel',icon('close',16)+(draft&&!(combo&&selection)?'Cancel':'Clear'),'clear'):''}</div>
 </div>
 <div id="hand" class="hand">${v.h.map((c,i)=>{
 const chosen=selection&&i>=selection.i&&i<selection.i+selection.k,added=draft&&i===draft.pos;
 const cl='hc'+(chosen?' selected':'')+(added?' inserted':'');
 return button('card'+i,`<span class="slip">${artCard(c)}${added?`<span class="badge">${icon('take',14)}</span>`:''}</span>`,
 cl,`Card ${i+1}, ${rank(c)} over ${other(c)}${added?', incoming':''}`,!mine(),`data-id="${ident(c)}" data-idx="${i}" ${select?'aria-pressed="'+!!chosen+'"':''}`)
 }).join('')}</div>
 <div class="actions">${actionBar(v)}</div></section>`
}
function gameScreen(){
 if(g.phase==='result')return results();
 return `<svg aria-hidden="true" style="position:absolute;height:0;width:0"><defs><g id="back">${backArt}</g></defs></svg>
 <main class="game" style="--seats:${g.n}">${bar()}<div class="seats">${[...g.p.keys()].slice(1).concat(0).map(i=>seat(g.p[i],i)).join('')}</div>
 ${center()}${bottom()}</main>`
}
// Size the hand and the set to the space. Cards overlap, but each keeps a strip wide
// enough to read and tap; a hand too big for one row that way gets two.
function fit(){
 const h=$('#hand'),t=$('#active');if(!h)return;
 h.style.height='';
 const {width:w,height:H}=h.getBoundingClientRect(),k=h.children.length,css=getComputedStyle(h);
 const shown=+css.getPropertyValue('--shown'),lift=parseFloat(css.getPropertyValue('--raise')),room=H-lift;
 const lay=rows=>{
  const cols=Math.ceil(k/rows),cw=Math.min(168,room/(1.5*shown+(rows-1)*.62),w/(1+.35*(cols-1)));
  return {rows,cols,cw,step:cols>1?Math.min(cw*.66,(w-cw)/(cols-1)):0}
 };
 const one=lay(1),{rows,cols,cw,step}=k<8||one.step>=25?one:lay(2);
 h.style.setProperty('--cw',cw+'px');
 // With the whole hand on show, give any height it doesn't need back to the table.
 if(shown===1)h.style.height=lift+cw*(1.58+(rows-1)*.62)+'px';
 Array.from(h.children).forEach((el,i)=>{
  const row=i<cols?0:1,items=row?k-cols:cols,dx=(i%cols)-(items-1)/2,f=dx/Math.max(1,cols/2);
  el.style.setProperty('--x',w/2+dx*step-cw/2+'px');
  el.style.setProperty('--y',lift+row*.62*cw+(rows>1?0:f*f*cw*.07)+'px');
  el.style.setProperty('--tilt',rows>1?'0deg':f*3.2+'deg')
 });
 const n=t?.querySelectorAll('.tablecard').length;
 if(n){
  // The tray leans away, so cards look a little shorter than they are.
  const row=t.parentElement,r=row.getBoundingClientRect(),space=r.width*.93-66-Math.min(158,r.height/1.52)*.13,cw=Math.min(158,r.height/1.52,space/(1+.36*(n-1)));
  row.style.setProperty('--tw',cw+'px');row.style.setProperty('--step',n>1?Math.min(cw*(cw<60?.85:.62),(space-cw)/(n-1))+'px':'0px')
 }
}
window.addEventListener('resize',()=>{land();fit()});
function tween(el,arr,opt=300){
 if(moving()&&el&&el.animate)return el.animate(arr,{duration:typeof opt==='number'?opt:320,fill:'backwards',easing:'cubic-bezier(.2,.76,.27,1)',...(typeof opt==='object'?opt:{})})
}
function dealIn(){
 $$('.hc').forEach((el,i)=>tween(el.querySelector('.paper'),[{transform:'translateY(-60%) rotate(15deg) scale(.6)',opacity:0},{opacity:1,transform:'none'}],{duration:370,delay:35*i,fill:'backwards'}))
}
// Cards in the air are copies on a layer above everything. The real card waits, unseen, where its copy will land.
const sky=document.createElement('div'),flying=new Map();
sky.id='sky';sky.setAttribute('aria-hidden','true');document.body.append(sky);
const glide='cubic-bezier(.3,.15,.2,1)',drop=el=>el.remove();
function land(root=app){
 for(const [id,{el,copy}] of flying)if(root.contains(el)){copy.remove();el.style.opacity='';flying.delete(id)}
}
// Send a copy of a card along a path of matrices, with a small lift on the way.
function launch(paper,w,frames,{lift=1.06,...opt}){
 const copy=document.createElement('div'),inner=paper.cloneNode(true);
 copy.className='flight';copy.style.width=w+'px';copy.append(inner);sky.append(copy);
 const run=tween(copy,frames.map(({m,...f})=>({transform:m.toString(),...f})),{easing:glide,...opt,fill:'both'});
 tween(inner,[{transform:'none',easing:'ease-out'},{transform:`scale(${lift})`,easing:'ease-in-out',offset:.35},{transform:'none'}],{duration:opt.duration,delay:opt.delay||0,easing:'linear'});
 return {copy,run}
}
// While a card is being placed it shows on the table and in the hand. Only the hand's copy moves.
const ghost=el=>el.classList.contains('isTaken');
const zone=el=>el.classList.contains('hc')?'hand':'table';
function capture(){
 const old={};
 if(moving())for(const el of $$('[data-id]'))if(!ghost(el)){
  const id=el.dataset.id,air=flying.get(id),paper=(air?.el===el?air.copy:el).querySelector('.paper');
  old[id]={...place(paper),paper,order:Object.keys(old).length,zone:air?.el===el?'sky':zone(el)}
 }
 return old
}
const cardsOf=i=>[...$$('#seat'+i+' .backs .paper')].pop()||$('#seat'+i+' .avatar');
// Captured cards still on their way to each player's score pile, and when the last one gets there.
const owed=[0,0,0,0,0];
let landed=0;
const inAir=()=>Math.max(0,landed-performance.now());
function stopSweep(){$$('.swept').forEach(drop);owed.fill(0);landed=0}
function countUp(who){
 const n=g.p[who].won.length-owed[who],el=$('#seat'+who+' .won i');
 if(el)el.textContent=n;
 if(!who)$$('.yourpile .paper').forEach((p,i)=>p.classList.toggle('due',i>=n))
}
// Beaten cards go to the winner's score pile one by one, top card first, turning face down on the way.
// Your pile lies on the table. The others, and yours on small screens, are the count by the name.
// Returns how long the cards that beat them should wait.
function sweep(cards,who){
 const n=cards.length,ms=[1000,780,520][config.speed],gap=Math.min([170,130,80][config.speed],720/n),had=g.p[who].won.length-n;
 owed[who]+=n;countUp(who);landed=Math.max(landed,performance.now()+ms+gap*(n-1));
 const lying=who?[]:$$('.yourpile .paper').filter(p=>p.offsetWidth),count=$('#seat'+who+' .won');
 cards.forEach(({m,w,paper},i)=>{
  const nth=n-1-i,opt={duration:ms,delay:nth*gap,easing:'linear',fill:'both'},rest=lying[Math.min(had+nth,lying.length-1)];
  const end=onto(place(rest||count),w),up=new DOMMatrix().translate(0,-w*.12).multiply(m);
  const copy=document.createElement('div'),front=paper.cloneNode(true),still=.3,turned=.75;
  copy.className='flight swept';copy.style.width=w+'px';copy.innerHTML=backCard(0,'');copy.prepend(front);sky.append(copy);
  const turn=(el,a,b)=>tween(el,[{transform:a},{transform:a,offset:still,easing:'ease-in-out'},{transform:b,offset:turned},{transform:b}],opt);
  turn(front,'rotateY(0deg)','rotateY(180deg)');turn(copy.lastElementChild,'rotateY(-180deg)','rotateY(0deg)');
  if(!rest)tween(copy,[{opacity:1},{opacity:1,offset:.88},{opacity:0}],opt);
  tween(copy,[{transform:m.toString(),easing:'ease-out'},{transform:up.toString(),offset:.2,easing:'cubic-bezier(.45,.05,.3,1)'},{transform:end.toString()}],opt).onfinish=()=>{
   if(!copy.isConnected)return;
   copy.remove();owed[who]--;countUp(who);ping();
   tween($('#seat'+who+' .won'),[{scale:1},{scale:1.4,color:'#ffe14a',offset:.35},{scale:1}],280)
  }
 });
 return gap*(n-1)+ms*.4
}
// Move every card from where it was. New cards come from a bot's hand; cards no longer shown go to whoever won them.
// Returns how long the cards wait before they move.
function travel(before,who=0,{ms,fade=false}={}){
 if(!moving())return 0;
 const moves=[];
 let lead=0;
 for(const el of $$('[data-id]')){
  if(ghost(el))continue;
  const id=el.dataset.id,old=before[id],body=el.firstElementChild;delete before[id];
  if(!old&&!who)continue;
  body.getAnimations().forEach(a=>a.cancel());
  const to=place(body),air=flying.get(id);
  // A redraw of the hand alone leaves flights to the table be, unless the table moved.
  if(air){if(!between(air.to,to))continue;land(el)}
  moves.push({id,el,old,to})
 }
 if(g.phase==='play'||g.phase==='ending'){
  const gone=Object.values(before).sort((a,b)=>a.order-b.order);
  if(gone.length&&!fade)lead=sweep(gone,who);
  else gone.forEach(({m,w,paper})=>{
   const {copy,run}=launch(paper,w,[{m,opacity:1},{m,opacity:0}],{duration:220,easing:'linear',lift:1});
   run.onfinish=()=>drop(copy)
  })
 }
 // Cards bound for your hand move inside it, so they slide in under their neighbors.
 const arrivals=moves.filter(({el,old})=>zone(el)==='table'&&old?.zone!=='table'),from=who&&place(cardsOf(who));
 for(const {id,el,old,to} of moves){
  const i=arrivals.findIndex(m=>m.el===el);
  if(i<0){
   const t=old&&between(old,to);
   if(t)tween(el.firstElementChild,[{transform:t},{transform:'none'}],apart(old,to)<160?{duration:ms||310,delay:lead}:{duration:430,delay:lead,easing:glide});
   continue
  }
  const duration=old?430:[640,475,360][config.speed],delay=lead+i*Math.min(40,160/arrivals.length);
  const {copy,run}=launch(el.querySelector('.paper'),to.w,[{m:onto(old||from,to.w)},{m:to.m}],{duration,delay});
  if(!old)tween(copy,[{opacity:0},{opacity:1}],{duration:duration*.25,delay});
  el.style.opacity=0;flying.set(id,{el,copy,to});
  run.onfinish=()=>{if(flying.get(id)?.copy===copy)land(el)}
 }
 return lead
}

function tableOfScores(r,detail=false){
 const t=totals(g),stats=r?r.stats:g.p.map(p=>({won:p.won.length,chips:p.chips,left:p.h.length}));
 return `<div class="gridscore"><div class="srow head"><span>Player</span><span>Won</span><span>Chips</span><span>${r?'Penalty':'Hand'}</span><span>${r?'Net':'Power'}</span><span>Total</span></div>${stats.map((p,i)=>`<div class="srow ${r&&r.win===i?'best':''}"><span>${avatar(i)}${nameOf(i)}</span><span>${p.won}</span><span>${p.chips}</span><span>${r?(r.win===i&&p.left?'0*':num(-p.left)):p.left}</span><span>${r?num(p.net,true):g.p[i].combo?icon('bolt',15):'–'}</span><b>${num(t[i])}</b></div>`).join('')}</div>`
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
 <div class="resultinner sheet">${end?`<div class="trophy">${icon('cup',43)}</div>`:''}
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
 `${cards}<h3>Make the strongest set</h3><p>Use the big number on each card. The small one under it is what you get if the card is flipped. Before the first turn, you can flip your whole hand. Once you keep it, the cards stay in order and you can’t flip them.</p>
 <p>Lead with a single, a group of equal numbers, or a run that steps up or down by one. Use neighboring cards only. Tap the first and last card of a set, or drag across them.</p>
 <h3>What beats what?</h3>
 <p>More cards always win. At the same length, a match beats a run. For the same type and length, the higher lowest number wins. Ties don’t beat the table.</p>
 ${ex([3,2,1],[9,9])}${ex([2,2],[7,8])}${ex([6,5],[4,5])}`,
 `<h3>Play</h3><p>Beat the set on the table to collect those cards as points. Your cards become the new set. The remaining cards in your hand slide together.</p>
 <h3>Take</h3><p>Tap either end card on the table, even if you could play. Use either number and place it anywhere in your hand. Tap a position or use the controls to move it. Confirm with Take.</p>
 <p>With three or more players, the owner of the set earns one chip. The next player faces the remaining cards. An empty table allows any lead.</p>
 <h3>Take + Play</h3><p>Once per round with three or more players, take a card and immediately play against what remains. Tap an end card, place it, then choose Take + Play. Use Edit take to go back and change the card or its position. You can use the new card or save it. You can change your mind until you confirm.</p>
 <h3>With two players</h3><p>Each player starts every round with three chips. Pay one to take, then go again. Your opponent gets no chip. Keep playing or taking until you play a set or have no legal move. There is no separate Take + Play action.</p>`,
 `<h3>Ending a round</h3><p>A round ends when someone plays their last card, or when everyone else takes in succession after a play. In a two-player game, the round ends when a player can neither play nor take. Their opponent skips the hand penalty.</p>
 <h3>Counting points</h3><p>Each captured card and each chip is worth one point. Subtract one for each card still in hand. If your set held the table, you skip that penalty. Cards still on the table and unused special actions score nothing.</p>
 <p>The last number by each name is the total from completed rounds. Open Scores for the current counts. Highest total wins after everyone has started once. Tied leaders share the win.</p>
 <h3>The deck</h3><p>Every pair of different values from 1 through 10 appears once. Five players get 9 cards each. With three, remove the 10s and deal 12 each. With two or four, remove the 9/10 and deal 11 each. With two, the other 22 cards are saved for round two.</p>`
 ];
 return groups('tab',['Cards','Turns','Scoring'],tab)+`<div class="reading">${pages[tab]}</div>`+button(tab===2?'close':'tab'+(tab+1),['Taking turns','See scoring','Got it'][tab],'primary wide')
}
function panel(){
 const toggle=(a,v)=>button(a,`<i></i>`,'toggle '+(v?'yes':''),a==='sound'?'Sound effects':'Animations',false,'role="switch" aria-checked="'+v+'"');
 const menuBtn=(a,k,l)=>button(a,icon(k)+l,'menuitem');
 if(modal==='menu')return menuBtn('help','help','How to play')+menuBtn('scores','cup','Scores')+menuBtn('log','clock','Turn history')+menuBtn('settings','settings','Settings')+menuBtn('home','menu','Main menu')+`<a class="menuitem" href="../../">${icon('shelf')}All games</a>`+`<p class="small">${storeOK?'Your game is saved in this browser.':'Saving is unavailable. Keep this tab open to resume.'}</p>`+button('close','Back to game','primary wide');
 if(modal==='settings')return `<div class="setting">Sound effects ${toggle('sound',config.sound)}</div><div class="setting">Animations ${toggle('motion',moving())}</div><div class="pace">Bot pace</div>${groups('pace',['Relaxed','Normal','Fast'],config.speed)}<p class="small">${!atHome?LEVELS[g.level]+' bots · ':''}${['More time to follow each pickup and play.','Watch each bot take its turn.','Short pauses between turns.'][config.speed]}</p>${button('close','Done','primary wide')}`;
 if(modal==='help')return how();
 if(modal==='new')return `<p class="plain">This will end your current match in round ${g.round} and clear its scores.</p><div class="resultactions">${button('close','Cancel','secondary')}${button('discard','End game','primary')}</div>`;
 if(modal==='scores')return `<div class="kicker">Round ${g.round} of ${g.n} · ${LEVELS[g.level]} bots</div>${tableOfScores(g.phase==='result'?g.rounds[g.round-1]:null)}<p class="small">${g.phase==='result'?'* A player whose set held the table has no hand penalty.':`Won cards and chips score one each. ${g.n===2?'Each take costs a chip.':'The lightning bolt means Take + Play is available.'} Totals update after the round.`}</p>${roundGrid()}${button('close','Done','primary wide')}`;
 if(modal==='log')return `<div class="kicker">Round ${g.round} · ${g.log.length} moves</div>${g.log.length?`<div class="log">${g.log.slice().reverse().map((e,i)=>`<div class="entry">${avatar(e.who)}<div><strong>${nameOf(e.who)}</strong>${e.taken?`<p>Took ${mini(rank(e.taken))} / ${mini(other(e.taken))} from ${e.from?nameOf(e.from):'you'}</p>`:''}${e.set.length?`<p>Played ${series(e.set)}</p>`:''}</div><span>${e.won?'+'+e.won+' won':e.taken?g.n===2?'−1 chip':nameOf(e.from)+' +1':'Lead'}</span></div>`).join('')}</div>`:'<p class="plain">The first move will appear here.</p>'}`
}
function show(key){
 clearTimeout(timer);
 const same=modal===key,at=same&&document.activeElement?.dataset?.a,top=same&&key!=='help'?$('.panel').scrollTop:0,open=!!modal;
 if(!modal)lastFocus=document.activeElement?.dataset?.a;
 modal=key;app.inert=true;
 const title={menu:'Game menu',settings:'Settings',log:'Turn history',help:'How to play',new:'Start over?',scores:'Scores'}[key];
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
function refresh(){const old=capture();render();travel(old)}
function redrawHand(){
 const container=$('.bottom'),at=focused();
 if(!container)return;
 const old=capture();
 container.outerHTML=bottom();fit();refocus(at);
 travel(old,0,{ms:140})
}
function flipHand(){
 g.p[0].h=g.p[0].h.map(invert);g.flipped=!g.flipped;save();render();
 $$('.hc .paper').forEach((el,i)=>tween(el,[{transform:'rotate(180deg)'},{transform:'rotate(0deg)'}],{duration:400,delay:i*22,fill:'backwards'}));ping('deal')
}
function flipDraft(){
 draft.flip=!draft.flip;refresh();
 tween($('.inserted .paper'),[{transform:'rotate(180deg)'},{transform:'rotate(0deg)'}],340)
}
function chooseCard(i){
 if(!mine())return;
 if(arranging()){
  if(i===draft.pos){ping('take');flipDraft()}else{draft.pos=i;refresh()}
  return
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
// The card always starts upright in the middle of the hand, so its place gives nothing away.
function begin(end=0){
 if(!canTake(g))return;
 draft={end,pos:draft?draft.pos:g.p[0].h.length>>1,flip:false};selection=null;combo=false;
 refresh();ping('take')
}
function bubble(label,target,ms=880){
 if(!target||!moving())return;
 let r=target.getBoundingClientRect(),tag=document.createElement('div');
 tag.className='flytag';tag.textContent=label;sky.append(tag);
 const w=tag.getBoundingClientRect().width/2;
 const y=r.top+r.height/2;
 tag.style.left=Math.min(innerWidth-w-6,Math.max(w+6,r.left+Math.min(r.width/2,210)))+'px';tag.style.top=y+'px';
 tween(tag,[{opacity:0,translate:'0 8px'},{opacity:1,translate:'0 0',offset:.14},{opacity:1,offset:.8},{opacity:0,translate:'0 -6px'}],{duration:ms,fill:'both'}).onfinish=()=>drop(tag)
}
async function pickup(m){
 const who=g.turn,e=m.t.end,c=g.board[e],card=$('[data-a="end'+e+'"]'),seat=$('#seat'+who);
 if(!card||!seat)return;
 land();
 const paper=card.querySelector('.paper'),from=place(paper),to={m:onto(place(cardsOf(who)),from.w)},ms=[1580,1050,480][config.speed];
 seat.classList.add('receiving');
 $('#turntitle').innerHTML=`${nameOf(who)} takes ${rank(c)} / ${other(c)}`;
 const title=$('.setname');title.innerHTML=`${g.board.length>1?e?'Right end':'Left end':'Only card'} · ${g.n===2?'−1 chip':nameOf(g.owner)+' +1 chip'}`;
 const ease='cubic-bezier(.45,.05,.25,1)';
 const {copy}=launch(paper,from.w,[{...from,easing:ease},{...from,offset:.14,easing:ease},{...to,offset:.8},{...to}].map(({m,offset,easing})=>({m,...(offset&&{offset}),...(easing&&{easing})})),{duration:ms,easing:'linear',lift:1.14});
 copy.classList.add('picked');card.style.visibility='hidden';
 tween(copy,[{opacity:1},{opacity:0}],{duration:ms*.18,delay:ms*.8,fill:'forwards'});
 ping('take');
 await wait(ms*.74);
 bubble(nameOf(who)+' took '+rank(c)+' / '+other(c),seat,[1380,900,430][config.speed]);
 ping('deal');await wait(ms*.26);copy.remove()
}
function schedule(){
 clearTimeout(timer);
 if(atHome||modal||busy||!g||g.phase!=='play'||!g.turn||document.hidden)return;
 timer=setTimeout(()=>perform(choose(g)),Math.max([2200,1270,550][config.speed],inAir()+250))
}
async function perform(m){
 if(!m||busy||!valid(g,m))return;
 clearTimeout(timer);busy=true;
 const who=g.turn,owner=g.owner;
 let old=capture();
 if(who&&m.t&&moving()){
  await pickup(m);old=capture();
  delete old[ident(g.board[m.t.end])];
  if(m.k){
   const v=preview(g,m),real=g;
   g={...g,board:v.b,p:g.p.map((p,i)=>i===who?{...p,h:v.h,combo:false}:p)};
   render();travel(old,who);$('#turntitle').textContent=nameOf(who)+' plays next';g=real;
   await wait([790,505,220][config.speed]);old=capture()
  }
 }
 move(g,m);reset();save();roundView=0;
 if(g.phase==='result'){
  const real=g,r=g.rounds[g.round-1];
  g={...g,rounds:g.rounds.slice(0,-1),phase:'ending'};
  render();const lead=travel(old,who);
  $('#turntitle').textContent=r.why==='out'?nameOf(who)+' went out':nameOf(r.win)+' held the table';
  $('.actions').innerHTML='<span class="kicker">Round complete</span>';
  $('.prompt').textContent='';
  if(m.k)later('deal',lead);
  await wait(Math.max([2100,1420,750][config.speed],inAir()+450));
  g=real
 }
 render();
 if(g.phase==='play'){
  const lead=travel(old,who);
  if(m.t&&g.n>2)bubble('+1 chip',$('#seat'+owner),[1280,930,430][config.speed]);
  if(m.k||!who)later(m.k?'deal':'take',lead);
  if(!g.turn&&who)ping('ready')
 }else ping('ready');
 busy=false;
 if(queued){const a=queued;queued='';if(g.phase==='play'||['scores','menu','log','help','sound'].includes(a))action(a)}
 schedule()
}
function skip(){
 if(!g.turn)return;clearTimeout(timer);
 const old=capture();
 stopSweep();
 while(g.phase==='play'&&g.turn)move(g,choose(g));
 reset();save();render();travel(old,Math.max(0,g.owner),{fade:true});ping('ready')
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
 if(busy){if(['skip','menu','sound','log','scores','help'].includes(a))queued=a;return}
 if(a!=='sound')ping();
 if(['menu','help','scores','log','new','settings'].includes(a)){tab=0;show(a);return}
 if(a==='close'){hide();return}
 if(a.startsWith('tab')){tab=+a.slice(3);show('help');return}
 if(a==='sound'||a==='motion'||a.startsWith('pace')){actSetting(a);return}
 if(a==='discard'||a==='home'){
  hide();atHome=true;reset();if(a==='discard'){g=null;save()}render();return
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
 if(a.startsWith('view')){roundView=+a.slice(4);render();$('.resultinner').classList.add('settled');return}
 if(a==='skip'){skip();return}
 if(a==='rotate'){flipHand();return}
 if(a==='keep'){start(g,range(g.n).filter(i=>i&&preferOther(g.p[i].h,g.level)));save();render();return}
 if(!mine())return;
 if(a.startsWith('card')){chooseCard(+a.slice(4));return}
 if(a.startsWith('end')){begin(+a.slice(3));return}
 switch(a){
  case 'begin':begin();break;
  case 'combo':combo=true;selection=null;refresh();break;
  case 'clearset':selection=null;redrawHand();break;
  case 'cancel':reset();refresh();break;
  case 'edit':combo=false;selection=null;refresh();break;
  case 'left':case 'right':draft.pos+=a==='left'?-1:1;refresh();break;
  case 'flip':flipDraft();break;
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
