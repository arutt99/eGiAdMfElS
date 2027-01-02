// The table: drawing, dialogs, sound, animation, the turn loop and saves.
import {range,suit,rank,wild,PASS,ZERO,ROUNDS,SIZE,create,nextRound,options,move,lead,winner,eligible,canCross,champs,over,pack,unpack,covers} from './engine.mjs';
import {SUITS,title,seq,draw,face,mini,pip,backArt,portrait,ink} from './cards.mjs';
import {place,onto,between,apart} from './motion.mjs';
import {choose} from './bot.mjs';

const NAMES=['You','Vera','Miles','Iris','Leon'],LEVELS=['Casual','Smart','Expert'];
const RULES={cross:['Double-cross','The first to pass may take back every bid and go for zero.'],escape:['Escapes','Four black cards you can play at any time to duck a trick.'],simple:['Simple score','No bonuses. Just 4, 2 or minus points by mistakes.']};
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
 coin:'<circle cx="12" cy="12" r="10" fill="currentColor" stroke="none"/><path d="M12 6.500 16.500 12 12 17.500 7.500 12Z" fill="#0a2a2c" stroke="none"/>',
 up:'<path d="M12 20V4m-7 7 7-7 7 7" stroke-width="2.4"/>',
 check:'<path d="m4 12 5 5L20 6" stroke-width="2.8"/>',
 close:'<path d="m6 6 12 12m0-12L6 18"/>',
 menu:'<path d="M3 6h18M3 12h18M3 18h18"/>'
};
const icon=(name,size=20)=>`<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${icons[name]}</svg>`;
const star='M20 0Q20 20 40 20Q20 20 20 40Q20 20 0 20Q20 20 20 0';
function hero(){
 const cards=[[44,-25,-62,15],[56,-12,-32,-2],[9,2,0,-10],[28,15,30,-5],[0,28,58,11]];
 return `<div class="illustration" aria-hidden="true"><div class="fan">${cards.map(([c,ang,x,y],i)=>`<div class="poster" style="--r:${ang}deg;--x:${x}%;--y:${y}%;--i:${i}"><div class="paper">${c?face(c):backArt}</div></div>`).join('')}</div>${[[5,23,4],[76,3,5],[84,8,2],[37,95,4.5],[96,66,2.6]].map(([x,y,r])=>`<svg style="left:${x}%;top:${y}%;width:${r}%" class="star" viewBox="0 0 40 40">${draw(star)}</svg>`).join('')}</div>`
}

const $=s=>document.querySelector(s),$$=s=>Array.from(document.querySelectorAll(s));
const app=$('#app'),overlay=$('#overlay');
const get=(k,d)=>{try{return JSON.parse(localStorage.getItem('spies.v1:'+k))??d}catch{return d}};
const write=(k,o)=>{try{localStorage.setItem('spies.v1:'+k,JSON.stringify(o));return true}catch{return false}};
// motion stays null, following the device, until the player picks a setting.
const calm=matchMedia('(prefers-reduced-motion: reduce)');
const config=(()=>{
 const s=get('settings',{})||{},int=(v,lo,hi,d)=>Number.isInteger(v)&&v>=lo&&v<=hi?v:d;
 return {n:int(s.n,2,5,4),level:int(s.level,0,2,1),speed:int(s.speed,0,2,1),sound:s.sound!==false,tap:s.tap===true,motion:typeof s.motion==='boolean'?s.motion:null,cross:s.cross===true,escape:s.escape===true,simple:s.simple===true}
})();
const moving=()=>config.motion??!calm.matches;
calm.addEventListener('change',()=>savePrefs());
let storeOK=write('settings',config),g=unpack(get('match',null));
let atHome=true,modal='',who=0,tab=0,ruleNote='',timer,picked=null,planned=null,ending=false,lastFocus=null,finalView=0;
const save=()=>{storeOK=write('match',g&&pack(g))};
const savePrefs=()=>{write('settings',config);document.body.classList.toggle('still',!moving())};
const button=(a,html,cl='',label='',off=false,extra='')=>`<button type="button" data-a="${a}" class="${cl}" ${label?'aria-label="'+label+'" title="'+label+'"':''} ${off?'disabled':''} ${extra}>${html}</button>`;
const ib=(a,key,desc,cl='')=>button(a,icon(key),'ib '+cl,desc);
const num=(n,signed=false)=>n<0?'−'+(-n):(n>0&&signed?'+':'')+n;
const plural=(n,s)=>n+' '+s+(n===1?'':'s');
const own=i=>i?NAMES[i]+'’s':'Your',verb=(i,a,b)=>NAMES[i]+' '+(i?a:b);
const aud=()=>ib('sound',config.sound?'audio':'quiet',config.sound?'Mute sound':'Enable sound','audio');
const shelf=()=>`<a class="ib shelf" href="../../" aria-label="Back to game shelf" title="Back to game shelf">${icon('shelf')}</a>`;
const groups=(a,list,k)=>`<div class="choices" role="group">${list.map((x,i)=>button(a+i,x,i===k?'picked':'','',false,'aria-pressed="'+(k===i)+'"')).join('')}</div>`;
const rulesOn=o=>Object.keys(RULES).filter(k=>o[k]).map(k=>RULES[k][0]);
const note=()=>ruleNote?`${RULES[ruleNote][0]} ${config[ruleNote]?'on':'off'}. ${RULES[ruleNote][1]}`:rulesOn(config).length?'':'Optional. Best once you know the game.';
function lobby(){
 const resume=g&&!over(g);
 return `<main class="lobby">
 <header class="titlebar">${shelf()}<nav>${button('help',icon('help')+'<span>How to play</span>','how','How to play')}${aud()}${ib('settings','settings','Settings')}</nav></header>
 <div class="welcome"><h1 aria-label="Spies">Sp<span class="eyed">i<svg viewBox="0 0 60 36" aria-hidden="true"><path d="M1 18Q30-16 59 18 30 52 1 18Z" fill="#ffcf5c"/><circle cx="30" cy="18" r="11" fill="#0a2a2c"/><circle cx="30" cy="18" r="4.600" fill="#fff6df"/></svg></span>es</h1>${hero()}
 <div class="setup sheet">${resume?`<div class="saved"><div class="saved-meta"><span class="kicker">In progress</span><b>Round ${g.round} of ${ROUNDS}</b></div>
 <p>${g.n} players · ${LEVELS[g.opt.level]} bots${rulesOn(g.opt).map(r=>' · '+r).join('')}</p></div>
 ${button('resume',icon('play')+'Resume game','primary start')}
 ${button('new','New game','secondary start newgame')}`:`<div class="field"><div class="label">Players <span id="count">You + ${plural(config.n-1,'bot')}</span></div>${groups('players',[2,3,4,5],config.n-2)}</div>
 <div class="field"><div class="label">Bot difficulty</div>${groups('level',LEVELS,config.level)}</div>
 <div class="field rules"><div class="label">Extra rules</div><div class="choices many" role="group">${Object.entries(RULES).map(([k,[name,text]])=>button('rule-'+k,name,config[k]?'picked':'','',false,`aria-pressed="${config[k]}" title="${text}"`)).join('')}</div><p class="note" id="note">${note()}</p></div>
 ${button('start',icon('play',21)+'Start game','primary start')}`}</div>
 </div></main>`
}
function render(){
 clearTimeout(timer);savePrefs();
 if(!g)atHome=true;
 if(atHome)sky.replaceChildren();
 land();
 const at=focused();
 if(!atHome&&auto())planned??=choose(g);
 app.innerHTML=atHome?lobby():g.phase==='score'&&!ending?results():table();
 if(!atHome){fit();schedule();$('#announce').textContent=spoken()}
 refocus(at)
}
// Redrawing drops keyboard focus, so put it back on the same control or the nearest useful one.
const focused=()=>app.contains(document.activeElement)?document.activeElement.dataset.a:keyboard&&!modal?'':null;
function refocus(at){
 if(at==null||!keyboard||modal)return;
 const same=at&&app.querySelector('[data-a="'+at+'"]:not(:disabled)');
 (same||$('.fits:not(:disabled)')||$('.hc:not(:disabled)')||$('.primary:not(:disabled)')||$('.actions button'))?.focus({preventScroll:true})
}
function spoken(){
 if(g.phase==='score')return ending?'':$('.headline').textContent+'. '+$('.sub').textContent;
 let last='';
 const t=g.table[g.table.length-1],call=g.calls[g.calls.length-1];
 if(t)last=NAMES[t.i]+' played '+title(t.c)+'. ';
 else if(g.phase==='bid'&&call)last=called(call)+'. ';
 return last+$('#turntitle').textContent.trim()+'. '+($('.caption')?.textContent||'')+' '+$('.prompt').textContent
}
const called=({i,c,n})=>NAMES[i]+(c===ZERO?' double-crossed and bid zero':c===PASS?n?' passed with '+plural(n,'bid'):' bid zero':' bid '+title(c));
function ping(type='tap'){
 if(!config.sound)return;
 try{
  const a=ping.a||(ping.a=new (window.AudioContext||window.webkitAudioContext)());
  if(a.state==='suspended')a.resume();
  const wave=(f,length,amp,offset=0,slide=.72)=>{
   const o=a.createOscillator(),v=a.createGain(),t=a.currentTime+offset;
   o.type='sine';o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(f*slide,t+length);
   v.gain.setValueAtTime(.001,t);v.gain.linearRampToValueAtTime(amp,t+.005);v.gain.exponentialRampToValueAtTime(.0001,t+length);
   o.connect(v);v.connect(a.destination);o.start(t);o.stop(t+length+.02)
  };
  if(type==='tap')wave(560,.07,.05);
  else if(type==='ready')wave(850,.31,.045);
  else if(type==='cover'){wave(620,.16,.05,0,1);wave(930,.28,.045,.09,1)}
  else if(type==='extra')wave(210,.26,.09,0,.6);
  else if(type==='win')[523,659,784,1047].forEach((f,i)=>wave(f,.42,.05,i*.11,1));
  else{
   const b=a.createBuffer(1,Math.floor(a.sampleRate*.128),a.sampleRate),arr=b.getChannelData(0);
   for(let i=0;i<arr.length;i++)arr[i]=(2*Math.random()-1)*Math.min(1,i/150)*Math.pow(1-i/arr.length,3);
   const noise=a.createBufferSource(),v=a.createGain(),f=a.createBiquadFilter();
   noise.buffer=b;v.gain.value=.12;f.type='bandpass';f.frequency.value=type==='sweep'?2500:1400;
   noise.connect(f);f.connect(v);v.connect(a.destination);noise.start();wave(type==='sweep'?320:185,.115,.1,.025)
  }
 }catch{}
}

// Whether the next step is yours. Covering is automatic unless more than one of your bids fits.
const mine=()=>!!g&&g.turn===0&&(g.phase==='cover'?eligible(g).length>1:g.phase!=='score');
const auto=()=>g.phase!=='score'&&!mine();
const avatar=i=>`<span class="avatar">${portrait(i)}</span>`;
const backCard=(style='',cl='')=>`<span class="paper ${cl}" style="${style}"><svg class="face" viewBox="0 0 100 150"><use href="#back"/></svg></span>`;
const tag=c=>`<span class="tag" style="--c:${ink[suit(c)][0]};--t:${ink[suit(c)][3]}">${wild(c)?'':rank(c)}${pip(suit(c),12)}</span>`;
const suitName=s=>`<span class="suitname" style="--c:${['#7fc4ff','#ff9a86','#ffcf5c','#bcdcd4'][s]}">${pip(s,13)}${SUITS[s]}</span>`;
function bar(){
 return `<header class="bar"><div class="marks">${button('scores',`<b>${g.round}</b><span>/${ROUNDS}</span>`,'round','Round '+g.round+' of '+ROUNDS+' · Scores')}<span class="trump" title="Blue is trump">${pip(0,13)}Trump</span></div>
 <nav>${ib('help','help','How to play')}${ib('log','clock','Round history')}${aud()}${ib('menu','menu','Game menu')}</nav></header>`
}
// Bids lie face up. A covered one has the trick face down on top of it.
function bidCard(b,i){
 const p=g.p[i],done=p.done.includes(b),fits=!i&&mine()&&g.phase==='cover'&&eligible(g).includes(b),label=title(b)+(done?', covered':fits?', cover this bid':', open');
 const inner=`<span class="paper">${mini(b)}</span>${done?backCard('','lid')+`<span class="tick">${icon('check',12)}</span>`:''}`,cl='bid'+(done?' done':'')+(fits?' fits':'');
 return i?`<span class="${cl}" data-id="${b}" title="${label}">${inner}</span>`:button('bid'+b,inner,cl,label,!fits,`data-id="${b}"`)
}
const extraChip=p=>p.extra.length?`<span class="extra" title="${plural(p.extra.length,'extra trick')}">+${p.extra.length}</span>`:'';
const zeroTag=p=>p.pass&&!p.bids.length?'<span class="zero">Zero bid</span>':'';
const last=()=>g.scores[g.scores.length-1];
function seat(i){
 const p=g.p[i],active=g.turn===i&&g.phase!=='score',count=p.hand.length,pts=g.totals[i]-(ending?last()[i].delta:0);
 return `<div class="seat ${active?'thinking':''}" id="seat${i}"><button type="button" class="person" data-a="player${i}" aria-label="${NAMES[i]}, ${plural(pts,'point')}, ${plural(count,'card')}, ${p.pass&&!p.bids.length?'bid zero':p.done.length+' of '+p.bids.length+' bids covered'}, ${plural(p.extra.length,'extra trick')}">
 ${avatar(i)}<span class="who"><span class="name">${NAMES[i]}</span><span class="tally"><span class="pts">${icon('coin',13)}${num(pts)}</span><span class="left">${icon('card',13)}${count}</span></span></span>
 ${i?`<span class="backs" aria-hidden="true">${seq(Math.min(6,count),j=>backCard('--j:'+j))}</span>`:''}${ending?`<b class="delta ${last()[i].delta<0?'bad':''}">${num(last()[i].delta,true)}</b>`:''}</button>
 ${i||g.phase!=='bid'?`<div class="bids">${p.bids.map(b=>bidCard(b,i)).join('')}${zeroTag(p)}${extraChip(p)}</div>`:''}
 ${!ending&&g.phase==='bid'&&p.pass&&i?'<span class="passed">Passed</span>':''}</div>`
}
// What the table says, above and below the cards.
function words(){
 const i=g.turn,me=g.p[0],l=lead(g.table);
 if(g.phase==='score')return ['Round complete','',''];
 if(g.phase==='bid'){
  const tally=me.pass?me.bids.length?'You passed with '+plural(me.bids.length,'bid'):'':`Your bid · ${me.bids.length} of ${g.limit}`;
  if(i)return [NAMES[i]+' is bidding',tally,me.pass?'':'Your turn is coming up.'];
  if(me.bids.length===g.limit)return ['Your turn',tally,'That’s the most you can bid. Pass to finish.'];
  return [me.bids.length?'Add to your bid':'Make your bid',tally,picked!=null?`Win with a ${rank(picked)}, or win a ${SUITS[suit(picked)].toLowerCase()} trick, to cover it.`:me.bids.length?'Bid another card, or pass to keep these.':'Set aside a card you can win a trick for, or pass.']
 }
 if(g.phase==='cover'){
  const w=winner(g.table).c;
  return [verb(i,'wins','win')+' the trick',mine()?'':planned>=0?`${title(w)} covers ${title(planned)}`:'No open bid fits · Extra trick',mine()?'Choose a bid to cover.':'']
 }
 const led=l>=0?suitName(l)+' led':g.table.length?'Escape led':`Trick ${g.past.length+1} of ${g.count}`;
 if(i)return [own(i)+' turn',led,''];
 const fit=picked!=null?'':!g.table.length?'Lead any card.':l>=0&&me.hand.some(c=>suit(c)===l)?'Follow '+SUITS[l].toLowerCase()+(me.hand.some(wild)?' or play an escape.':'.'):'Play any card.';
 return ['Your turn',led,picked!=null?pickedNote(l):fit]
}
// What the selected card would do in this trick.
function pickedNote(l){
 if(wild(picked))return 'An escape never wins unless everyone plays one.';
 const t=[...g.table,{i:0,c:picked}],ahead=winner(t).i===0,last=t.length===g.n,led=l<0?suit(picked):l,n=g.p[0].bids.filter(b=>!g.p[0].done.includes(b)&&covers(b,picked,led)).length;
 if(!ahead)return title(picked)+' loses this trick.';
 return title(picked)+(last?' wins':!g.table.length?' leads':' takes the lead')+(n?`, and can cover ${n===1?'a bid':n+' bids'}.`:last?', but covers nothing.':', but fits none of your bids.')
}
function middle(){
 const [head,caption]=words(),me=g.p[0];let cards;
 if(g.phase==='bid'){
  const slots=me.pass?me.bids.length:g.limit;
  cards=slots?seq(slots,k=>me.bids[k]!=null?`<div class="slot" style="--r:${[-2,1.5,-1,2,-1.5,1][k]}deg"><div class="played" data-id="${me.bids[k]}" title="${title(me.bids[k])}"><span class="paper">${face(me.bids[k])}</span></div></div>`:'<div class="slot empty"><i></i></div>'):'<div class="slot empty nil"><b>Zero</b><span>Win no tricks</span></div>'
 }else{
  const t=g.table,first=t.length?t[0].i:g.turn,win=t.length?winner(t).i:-1;
  cards=g.phase==='score'?'<div class="slot ghost"></div>':seq(g.n,k=>{
   const i=(first+k)%g.n,c=t[k]?.c;
   return `<div class="slot ${c==null?'empty':i===win?'win':''} ${c==null&&i===g.turn?'next':''}" style="--r:${[-3,2,-2,3,-1.5][k]}deg">${c==null?'<i></i>':`<div class="played" data-id="${c}" title="${NAMES[i]} played ${title(c)}"><span class="paper">${face(c)}</span></div>`}<span class="by">${avatar(i)}</span></div>`
  })
 }
 return `<section class="middle in-${g.phase}"><div class="turntitle" id="turntitle">${head}${g.turn&&g.phase!=='cover'&&g.phase!=='score'?'<span class="dots"><i></i><i></i><i></i></span>':''}</div>
 <div class="tray"><div class="felt" id="felt">${cards}</div></div><div class="caption">${caption}</div></section>`
}
const usable=()=>mine()&&g.phase!=='cover'?options(g).filter(c=>c>=0):[];
function actions(){
 if(g.phase==='score')return '';
 if(g.phase==='cover')return mine()?'':button('skip','Skip ahead','secondary');
 if(g.turn)return button('skip','Skip to my turn','secondary');
 const bid=g.phase==='bid',full=g.p[0].bids.length===g.limit;
 return (bid?button('pass','Pass',full?'primary':'secondary'):'')+(full&&bid?'':button('play',(bid?'Bid card':'Play card')+icon('up',17),'primary','',picked==null))
}
const handCards=()=>{const ok=usable();return g.p[0].hand.map(c=>button('card'+c,`<span class="slip"><span class="paper">${face(c)}</span></span>`,'hc'+(picked===c?' selected':'')+(mine()&&!ok.includes(c)&&g.phase!=='cover'?' no':''),title(c)+(mine()&&!ok.includes(c)?', can’t be used now':''),!ok.includes(c),`data-id="${c}" aria-pressed="${picked===c}"`)).join('')};
function table(){
 return `<svg aria-hidden="true" style="position:absolute;height:0;width:0"><defs><g id="back">${backArt}</g></defs></svg>
 <main class="game p${g.n}">${bar()}<div class="seats">${range(g.n).slice(1).map(seat).join('')}</div>${middle()}
 <div class="mine">${seat(0)}</div><div class="yourbar"><span class="prompt" id="prompt">${words()[2]}</span></div>
 <div id="hand" class="hand">${handCards()}</div><div class="actions">${actions()}</div></main>`
}
// Size the hand and the trick to the space. Cards overlap, but each keeps a strip wide
// enough to read and tap; a hand too big for one row that way gets two.
function fit(){
 const h=$('#hand'),t=$('#felt');if(!h)return;
 h.style.height='';
 const {width:w,height:H}=h.getBoundingClientRect(),k=h.children.length,css=getComputedStyle(h);
 const shown=+css.getPropertyValue('--shown'),lift=parseFloat(css.getPropertyValue('--raise')),room=H-lift;
 const lay=rows=>{
  const cols=Math.ceil(k/rows),cw=Math.min(168,room/(1.5*shown+(rows-1)*.62),w/(1+.35*(cols-1)));
  return {rows,cols,cw,step:cols>1?Math.min(cw*.66,(w-cw)/(cols-1)):0}
 };
 const one=lay(1),{rows,cols,cw,step}=k<7||one.step>=27?one:lay(2);
 h.style.setProperty('--cw',cw+'px');
 // With the whole hand on show, give any height it doesn't need back to the table.
 if(shown===1)h.style.height=lift+cw*(1.58+(rows-1)*.62)+'px';
 Array.from(h.children).forEach((el,i)=>{
  const row=i<cols?0:1,items=row?k-cols:cols,dx=(i%cols)-(items-1)/2,f=dx/Math.max(1,cols/2);
  el.style.setProperty('--x',w/2+dx*step-cw/2+'px');
  el.style.setProperty('--y',lift+row*.62*cw+(rows>1?0:f*f*cw*.09)+'px');
  el.style.setProperty('--tilt',rows>1?'0deg':f*3.6+'deg')
 });
 const n=t?.children.length;
 if(n){
  const r=t.parentElement.getBoundingClientRect(),by=g.phase==='bid'?0:+getComputedStyle(t).getPropertyValue('--by');
  t.style.setProperty('--tw',Math.max(30,Math.min(150,(r.height-by-6)/1.5,r.width*.95/(n+.14*(n-1))))+'px')
 }
}
window.addEventListener('resize',()=>{land();fit()});
function tween(el,arr,opt=300){
 if(moving()&&el&&el.animate)return el.animate(arr,{duration:typeof opt==='number'?opt:320,fill:'backwards',easing:'cubic-bezier(.2,.76,.27,1)',...(typeof opt==='object'?opt:{})})
}
function dealIn(){
 $$('.hc').forEach((el,i)=>tween(el.querySelector('.paper'),[{transform:'translateY(-90%) rotate(14deg) scale(.6)',opacity:0},{opacity:1,transform:'none'}],{duration:370,delay:28*i}));
 $$('.backs .paper').forEach((el,i)=>tween(el,[{transform:'translateY(50px) scale(.5)',opacity:0},{opacity:1,transform:'none'}],{duration:300,delay:22*i}))
}
// Cards in the air are copies on a layer above everything. The real card waits, unseen, where its copy will land.
const sky=document.createElement('div'),flying=new Map();
sky.id='sky';sky.setAttribute('aria-hidden','true');document.body.append(sky);
const glide='cubic-bezier(.3,.15,.2,1)';
function land(){for(const [id,{el,copy}] of flying){copy.remove();el.style.opacity='';flying.delete(id)}}
// Send a copy of a card from one place to another, with a small lift on the way.
function launch(html,w,from,to,{duration,delay=0,fade=false}){
 const copy=document.createElement('div');
 copy.className='flight';copy.style.width=w+'px';copy.innerHTML=html;sky.append(copy);
 const run=tween(copy,[{transform:from.toString()},{transform:to.toString()}],{easing:glide,duration,delay,fill:'both'});
 tween(copy.firstElementChild,[{transform:'none',easing:'ease-out'},{transform:'scale(1.08)',easing:'ease-in-out',offset:.35},{transform:'none'}],{duration,delay,easing:'linear'});
 if(fade)tween(copy,fade==='in'?[{opacity:0},{opacity:1,offset:.25},{opacity:1}]:[{opacity:1},{opacity:1,offset:.75},{opacity:0}],{duration,delay,easing:'linear',fill:'both'});
 return {copy,run}
}
const zone=el=>el.classList.contains('hc')?'hand':'table';
function capture(){
 const old={};
 if(moving())for(const el of $$('[data-id]')){
  const id=el.dataset.id,air=flying.get(id);
  old[id]={...place((air?.el===el?air.copy:el).querySelector('.paper')),zone:air?.el===el?'sky':zone(el)}
 }
 return old
}
const handOf=i=>[...$$('#seat'+i+' .backs .paper')].filter(p=>p.offsetWidth).pop()||$('#seat'+i+' .avatar');
// Move every card from where it was. A bot's card comes from its hand, and bids it takes back return there.
function travel(before,i=0){
 if(!moving())return;
 const duration=[560,430,320][config.speed];
 for(const el of $$('[data-id]')){
  const id=el.dataset.id,old=before[id],body=el.querySelector('.paper');delete before[id];
  if(!old&&!i)continue;
  const to=place(body),t=old&&between(old,to);
  if(old&&!t)continue;
  if(old&&zone(el)===old.zone||zone(el)==='hand'){tween(body,[{transform:t},{transform:'none'}],apart(old,to)<160?310:{duration:430,easing:glide});continue}
  const w=Math.max(to.w,old?.w||0),{copy,run}=launch(`<span class="paper">${body.innerHTML}</span>`,w,onto(old||place(handOf(i)),w),onto(to,w),{duration,fade:old?false:'in'});
  el.style.opacity=0;flying.set(id,{el,copy});
  run.onfinish=()=>{if(flying.get(id)?.copy===copy){copy.remove();el.style.opacity='';flying.delete(id)}}
 }
 if(i&&g.phase!=='cover')for(const [c,old] of Object.entries(before))if(g.p[i].hand.includes(+c)){
  const {copy,run}=launch(`<span class="paper">${mini(+c)}</span>`,old.w,old.m,onto(place(handOf(i)),old.w),{duration,fade:'out'});
  run.onfinish=()=>copy.remove()
 }
}
// The trick is squared up on the winning card, then turned face down onto the bid it covers.
// An extra trick covers nothing, so it stays face up and sinks into the winner's extras.
async function gather(b){
 const t=g.table,w=winner(t),el=c=>$('.played[data-id="'+c+'"]'),home=el(w.c)?.querySelector('.paper');
 if(!moving()||!home)return;
 const i=w.i,ms=[1250,880,520][config.speed],win=place(home),target=b>=0?$('.bid[data-id="'+b+'"] .paper'):$('#seat'+i+' .extra')||(i?$('#seat'+i+' .bids'):$('#seat0 .avatar')),box=place(target);
 const size=b>=0?win.w:Math.min(win.w,34),end=b>=0?onto(box,win.w):box.m.translate(box.w/2,box.h/2).scale(size/win.w).translate(-win.w/2,-win.w*.75);
 const up=new DOMMatrix().translate(0,-win.w*.1).multiply(win.m),order=t.filter(x=>x!==w).concat(w);
 order.forEach(({c},j)=>{
  const node=el(c),from=place(node.querySelector('.paper')),copy=document.createElement('div'),opt={duration:ms,easing:'linear',fill:'both'},flat=new DOMMatrix().translate((j-order.length+1)*3,(order.length-1-j)*2).multiply(win.m);
  copy.className='flight swept';copy.style.width=win.w+'px';copy.innerHTML=`<span class="paper">${face(c)}</span>`+backCard();sky.append(copy);node.style.visibility='hidden';
  tween(copy,[{transform:from.m.toString(),easing:glide},{transform:flat.toString(),offset:.36},{transform:up.toString(),offset:.46,easing:'cubic-bezier(.45,.05,.3,1)'},{transform:end.toString()}],opt);
  if(b>=0){
   const turn=(x,a,z)=>tween(x,[{transform:a},{transform:a,offset:.44,easing:'ease-in-out'},{transform:z,offset:.8},{transform:z}],opt);
   turn(copy.firstElementChild,'rotateY(0deg)','rotateY(180deg)');turn(copy.lastElementChild,'rotateY(-180deg)','rotateY(0deg)')
  }else{copy.lastElementChild.remove();tween(copy,[{opacity:1},{opacity:1,offset:.86},{opacity:0}],opt)}
 });
 setTimeout(ping,ms*.4,'sweep');
 await wait(ms)
}

const row=(cells,cl='')=>`<div class="srow ${cl}">${cells.map(c=>`<span>${c}</span>`).join('')}</div>`;
// The last finished round, or the current one so far.
function breakdown(done){
 const simple=g.opt.simple,top=Math.max(...(last()||[]).map(r=>r.delta));
 const rows=g.p.map((p,i)=>{
  const r=done?last()[i]:{good:p.done.length,miss:p.bids.length-p.done.length,extra:p.extra.length};
  return row([avatar(i)+NAMES[i],r.good,r.miss,r.extra,...(done?[...(simple?[]:[r.bonus?'+'+r.bonus:'–']),num(r.delta,true)]:[]),`<b>${num(g.totals[i])}</b>`],done&&r.delta===top?'best':'')
 });
 return `<div class="gridscore" style="--cols:${done?simple?5:6:4}">${row(['Player','Covered','Open','Extra',...(done?[...(simple?[]:['Bonus']),'Round']:[]),'Total'],'head')}${rows.join('')}</div>`
}
function standings(){
 if(!g.scores.length)return '';
 const best=over(g)?champs(g):range(g.n).filter(i=>g.totals[i]===Math.max(...g.totals));
 const line=(name,cells,b)=>`<b>${name}</b>`+cells.map((x,i)=>b?`<b class="${best.includes(i)?'best':''}">${x}</b>`:`<span>${x}</span>`).join('');
 return `<div class="historygrid" style="--players:${g.n}"><b></b>${g.p.map((_,i)=>`<span class="head">${avatar(i)}${NAMES[i]}</span>`).join('')}${line('Start',g.p.map(()=>5))}${g.scores.map((r,k)=>line('Round '+(k+1),r.map(s=>num(s.delta,true)))).join('')}${line('Total',g.totals.map(s=>num(s)),true)}</div>`
}
const rate=()=>{
 const hit=last()[0].hit;
 return g.opt.simple?'Open bids and extra tricks are mistakes: none scores 4, one scores 2, more cost 1 each.':hit?'A zero bid came off: it scores 10, mistakes cost 2 each, and there’s no perfect bonus.':'2 for each covered bid, −1 for each open bid or extra trick, and 5 for a perfect round.'
};
function results(){
 const end=over(g),rows=last(),names=a=>a.map(i=>NAMES[i]).join(' & ');
 const win=end?champs(g):[],zero=range(g.n).filter(i=>rows[i].bonus===10),clean=range(g.n).filter(i=>!g.opt.simple&&rows[i].bonus===5);
 const tie=end&&g.totals.filter(t=>t===Math.max(...g.totals)).length>win.length;
 const head=end?win.length>1?'Shared victory':win[0]?NAMES[win[0]]+' wins':'You win!':rows[0].bonus===10?'Zero, as planned':rows[0].bonus===5?'A perfect round':'Round '+g.round+' complete';
 const sub=end?names(win)+' · '+plural(g.totals[win[0]],'point').replace('-','−')+(tie?', ahead on the last round':''):zero.length?names(zero)+' bid zero and won no tricks.':clean.length?names(clean)+' covered every bid with no extras.':'Nobody had a perfect round.';
 return `<main class="scorepage">${bar()}<div class="resultbody"><div class="resultinner sheet">${end?`<div class="trophy">${icon('cup',40)}</div>`:''}
 <div class="kicker">${end?'Mission complete':'Round '+g.round+' of '+ROUNDS}</div><h2 class="headline">${head}</h2><p class="sub">${g.opt.simple&&!end?'You scored '+num(rows[0].delta,true)+'.':sub}</p>
 ${end?groups('view',['Standings','Last round'],finalView):''}
 ${end&&!finalView?standings():breakdown(true)+`<p class="foot">${rate()}</p>`}
 <div class="resultactions">${button(end?'home':'log',end?'Main menu':'Round history','secondary')}${button(end?'again':'next',end?'Play again':'Deal round '+(g.round+1),'primary')}</div></div></div></main>`
}
function confetti(){
 if(!moving())return;
 const colors=['#ffcf5c','#8fd6ff','#ffb08a','#fff6df'];
 for(let i=0;i<44;i++){
  const el=document.createElement('b');el.className='spark';
  el.style.cssText=`left:${Math.random()*100}%;background:${colors[i%4]};height:${7+Math.random()*9}px`;sky.append(el);
  el.animate([{transform:'translateY(-5vh) rotate(0deg)'},{transform:`translate(${Math.random()*120-60}px,105vh) rotate(${400+Math.random()*400}deg)`}],{duration:1900+Math.random()*1700,delay:Math.random()*700,easing:'cubic-bezier(.3,.1,.7,.9)',fill:'both'}).onfinish=()=>el.remove()
 }
}
function how(){
 const opt=atHome&&!(g&&!over(g))?config:g.opt,n=atHome&&!(g&&!over(g))?config.n:g.n,T=c=>tag(c);
 const on=k=>`<span class="onoff ${opt[k]?'on':''}">${opt[k]?'On':'Off'}</span>`;
 const pages=[
 `<div class="guideart">${[13,25,37,55].map(c=>`<span class="paper">${face(n<4&&rank(c)>12?c-2:c)}</span>`).join('')}</div>
 <h3>The plan</h3><p>Over three rounds, score the most points by winning exactly the tricks you said you would.</p>
 <h3>Bid cards from your hand</h3><p>Take turns placing one card face up, or passing. Each bid is a promise to win one trick that fits it, using the cards you keep. You can bid up to ${8-n} with ${n} players. Once you pass, you’re done. The last player to pass leads the first trick.</p>
 <p>Say you hold ${T(18)} and ${T(28)}. Bid the 2, then try to win a red trick with the 12.</p>
 <h3>Or bid zero</h3><p>Pass without bidding and try to win nothing at all.</p>`,
 `<h3>Play a trick</h3><p>Everyone plays one card. Match the suit that was led if you can. If you can’t, play anything. The highest blue card wins, because blue is trump. With no blue, the highest card of the suit led wins. The winner leads next.</p>
 <h3>Cover a bid</h3><p>The winner covers one open bid that matches any of these:</p><ul><li>the winning card’s number</li><li>the winning card’s suit</li><li>the suit that was led</li></ul>
 <p>Win a red trick with ${T(8)} and you can cover any 8, any blue or any red. If more than one fits, you choose. If none fits, it’s an extra trick, and that costs you.</p>
 <p>The round ends after the trick that empties someone’s hand.</p>`,
 opt.simple?`<h3>Simple score</h3><p>Count your mistakes: open bids plus extra tricks.</p><ul><li>None: 4 points</li><li>One: 2 points</li><li>Two or more: −1 each</li></ul><h3>Winning</h3><p>Everyone starts with 5 points. The most after three rounds wins. If tied, the better last round wins, and if still level they share it.</p>`:
 `<h3>Each round</h3><ul><li>Covered bid: 2 points</li><li>Open bid: −1</li><li>Extra trick: −1</li><li>Every bid covered and no extras: 5 more</li></ul>
 <h3>Zero bids</h3><p>Bid zero and win no tricks to score 10. That round, every open bid and extra trick costs everyone 2, and nobody gets the 5-point bonus. If a zero bid wins a trick, it’s just an extra trick, and the round scores as usual.</p>
 <h3>Winning</h3><p>Everyone starts with 5 points. The most after three rounds wins. If tied, the better last round wins, and if still level they share it.</p>`,
 `<h3>The deck</h3><p>Four suits numbered 1 to ${n<4?12:15}. With ${n} players, everyone gets ${SIZE[n]} cards and the rest stay hidden.</p>
 <h3>Double-cross ${on('cross')}</h3><p>The first player to pass in a round may take back all their bids and go for zero instead.</p>
 <h3>Escapes ${on('escape')}</h3><p>Four black cards with no suit or number. Play one at any time, even when you could follow. You can’t bid them, and they don’t win: the first numbered card sets the suit. If everyone plays an escape, the first one wins an extra trick.</p>
 <h3>Simple score ${on('simple')}</h3><p>No bonuses, and zero bids score like any other. No mistakes earns 4, one earns 2, and two or more cost 1 each.</p>`];
 return groups('tab',['Bid','Play','Score','Extras'],tab)+`<div class="reading">${pages[tab]}</div>`+button(tab===3?'close':'tab'+(tab+1),['Playing tricks','Scoring','Extra rules','Got it'][tab],'primary wide')
}
function playerPanel(){
 const p=g.p[who],won=p.done.length+p.extra.length;
 return `<div class="profile">${avatar(who)}<p>${plural(g.totals[who],'point')} · ${plural(p.hand.length,'card')} left · ${plural(won,'trick')} won</p></div>
 ${p.bids.map(b=>`<div class="setting"><span class="bidline">${tag(b)}${title(b)}</span><span class="${p.done.includes(b)?'yes':'muted'}">${p.done.includes(b)?'Covered':'Open'}</span></div>`).join('')}
 ${p.extra.length?`<div class="setting"><span class="bidline">Won with ${p.extra.map(tag).join(' ')}</span><span class="warn">${plural(p.extra.length,'extra')}</span></div>`:''}
 <p class="small">${p.bids.length?'Cover a bid by winning with its suit or number, or by winning a trick its suit led.':p.pass?'Bid zero: '+(p.extra.length?'the plan has failed.':'aiming for no tricks.'):'No bids yet.'}${who&&p.voids?' Out of '+range(4).filter(s=>p.voids&(1<<s)).map(s=>SUITS[s].toLowerCase()).join(' and ')+'.':''}</p>${button('close','Done','primary wide')}`
}
function panel(){
 const toggle=(a,v,label)=>button(a,`<i></i>`,'toggle '+(v?'yes':''),label,false,'role="switch" aria-checked="'+v+'"');
 const item=(a,k,l)=>button(a,icon(k)+l,'menuitem');
 if(modal==='menu')return item('help','help','How to play')+item('scores','cup','Scores')+item('log','clock','Round history')+item('settings','settings','Settings')+item('home','menu','Main menu')+`<a class="menuitem" href="../../">${icon('shelf')}All games</a>`+`<p class="small">${storeOK?'Your game is saved in this browser.':'Saving is unavailable. Keep this tab open to resume.'}</p>`+button('close','Back to game','primary wide');
 if(modal==='settings')return `<div class="setting">Sound effects ${toggle('sound',config.sound,'Sound effects')}</div><div class="setting">Animations ${toggle('motion',moving(),'Animations')}</div><div class="setting"><span>Play with one tap<small>Skip the confirm step for bids and plays.</small></span> ${toggle('tap',config.tap,'Play with one tap')}</div><div class="pace">Bot pace</div>${groups('pace',['Relaxed','Normal','Fast'],config.speed)}${button('close','Done','primary wide')}`;
 if(modal==='help')return how();
 if(modal==='player')return playerPanel();
 if(modal==='new')return `<p class="plain">This will end your current match in round ${g.round} and clear its scores.</p><div class="resultactions">${button('close','Cancel','secondary')}${button('discard','End game','primary')}</div>`;
 if(modal==='pass')return g.p[0].bids.length?`<p class="plain">You’re first to pass. Keep your ${plural(g.p[0].bids.length,'bid')}, or double-cross everyone: take ${g.p[0].bids.length===1?'it':'them'} back and try to win no tricks.</p><div class="resultactions">${button('zero','Go for zero','secondary')}${button('hold','Keep my bid','primary')}</div>`
  :`<p class="plain">Passing with no bids means you’re aiming to win no tricks at all.${g.opt.simple?' Manage it for 4 points.':' Manage it and you score 10, mistakes cost everyone double, and nobody gets the perfect bonus.'}</p><div class="resultactions">${button('close','Keep bidding','secondary')}${button('hold','Bid zero','primary')}</div>`;
 if(modal==='scores')return `<div class="kicker">${LEVELS[g.opt.level]} bots${rulesOn(g.opt).map(r=>' · '+r).join('')}</div>${breakdown(g.phase==='score')}<p class="small">${g.phase==='score'?rate():'This round so far. Totals update when it ends.'}</p>${standings()}${button('close','Done','primary wide')}`;
 if(modal==='log')return `<div class="kicker">Round ${g.round} · ${plural(g.past.length,'trick')}</div><div class="log">${g.past.map((t,k)=>`<div class="entry">${avatar(t.i)}<div><strong>${verb(t.i,'won','won')} trick ${k+1}</strong><p>${t.table.map(x=>`<span class="by${x.i===t.i?' top':''}">${NAMES[x.i]} ${tag(x.c)}</span>`).join('')}</p></div><span class="${t.b<0?'warn':''}">${t.b<0?'Extra':'Covered '+tag(t.b)}</span></div>`).reverse().join('')}
 ${g.calls.map(c=>`<div class="entry slim">${avatar(c.i)}<p>${called(c)}</p></div>`).reverse().join('')||'<p class="plain">The first bid will appear here.</p>'}</div>`
}
function show(key){
 clearTimeout(timer);
 const same=modal===key,at=same&&document.activeElement?.dataset?.a,top=same&&key!=='help'?$('.panel').scrollTop:0,open=!!modal;
 if(!modal)lastFocus=document.activeElement?.dataset?.a;
 modal=key;app.inert=true;
 const head={menu:'Game menu',settings:'Settings',log:'Round history',help:'How to play',new:'Start over?',scores:'Scores',player:NAMES[who],pass:g?.p[0].bids.length?'First to pass':'Bid zero?'}[key];
 overlay.innerHTML=`<div class="veil"><section class="panel modal-${key}${open?' settled':''}" role="dialog" aria-modal="true" aria-label="${head}"><header><h2>${head}</h2>${ib('close','close','Close')}</header>${panel()}</section></div>`;
 $('.panel').scrollTop=top;
 ((at&&overlay.querySelector('[data-a="'+at+'"]'))||overlay.querySelector('button')).focus({preventScroll:true})
}
function hide(){
 modal='';app.inert=false;overlay.innerHTML='';
 if(lastFocus)app.querySelector('[data-a="'+lastFocus+'"]')?.focus({preventScroll:true});
 schedule()
}

let busy=false,queued='';
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
// Selecting only touches the cards and words that change, so nothing else flickers.
function pick(c){
 picked=picked===c?null:c;
 $$('.hc').forEach(el=>{const on=el.dataset.id===String(picked);el.classList.toggle('selected',on);el.setAttribute('aria-pressed',on)});
 const at=focused();$('.actions').innerHTML=actions();$('#prompt').textContent=words()[2];refocus(at)
}
function schedule(){
 clearTimeout(timer);
 if(atHome||modal||busy||!g||!auto()||document.hidden)return;
 timer=setTimeout(()=>perform(planned??choose(g)),(g.phase==='cover'?[2100,1250,620]:g.phase==='bid'?[1500,850,400]:[1450,820,400])[config.speed])
}
async function perform(c){
 if(busy||!options(g).includes(c))return;
 clearTimeout(timer);busy=true;
 const i=g.turn,stage=g.phase;
 if(stage==='cover')await gather(c);
 const old=capture(),wasMine=mine();
 if(c===ZERO)ping('sweep');
 move(g,c);picked=planned=null;save();finalView=0;
 if(stage==='cover')sky.replaceChildren();
 ending=g.phase==='score';
 render();
 if(stage==='cover'){
  if(c>=0)tween($('.bid[data-id="'+c+'"]'),[{scale:1},{scale:1.18,offset:.35},{scale:1}],320);
  else tween($('#seat'+i+' .extra'),[{scale:.4},{scale:1.35,offset:.45},{scale:1}],360);
  ping(c>=0?'cover':'extra')
 }else{travel(old,i);if(c>=0)ping('deal');else if(c===PASS&&!i)ping()}
 if(ending){
  $$('.delta').forEach((el,k)=>tween(el,[{opacity:0,scale:.3},{opacity:1,scale:1.15,offset:.6},{opacity:1,scale:1}],{duration:380,delay:300+k*110}));
  await wait([3000,2100,1100][config.speed]);ending=false;render();
  const won=over(g)&&champs(g).includes(0);ping(won?'win':'ready');if(won)confetti()
 }else if(!wasMine&&mine())ping('ready');
 busy=false;
 if(queued){const a=queued;queued='';action(a)}
 schedule()
}
// Play the bots' turns at once, up to your next decision.
function skip(){
 clearTimeout(timer);
 const old=capture();
 while(auto())move(g,planned??choose(g,20)),planned=null;
 picked=null;finalView=0;save();render();if(g.phase!=='score')travel(old);ping('ready')
}
function setting(a){
 if(a==='sound')config.sound=!config.sound;
 if(a==='motion')config.motion=!moving();
 if(a==='tap')config.tap=!config.tap;
 if(a.startsWith('pace'))config.speed=+a.slice(4);
 savePrefs();if(a==='sound')ping();
 $$('.audio').forEach(el=>{const on=document.activeElement===el,box=document.createElement('div');box.innerHTML=aud();const fresh=box.firstElementChild;el.replaceWith(fresh);if(on)fresh.focus()});
 if(modal)show(modal)
}
function action(a){
 if(!a)return;
 if(a==='sound'||a==='motion'||a==='tap'||a.startsWith('pace')){if(a!=='sound')ping();setting(a);return}
 if(['menu','help','scores','log','new','settings'].includes(a)||a.startsWith('player')&&!a.startsWith('players')){ping();tab=0;if(a.startsWith('player')){who=+a.slice(6);a='player'}show(a);return}
 if(a==='close'){ping();hide();return}
 if(a.startsWith('tab')){ping();tab=+a.slice(3);show('help');return}
 if(busy){if(['skip','home'].includes(a)){queued=a;if(modal)hide()}return}
 if(a.startsWith('card')||a.startsWith('bid')){}else ping();
 if(a==='discard'||a==='home'){
  hide();atHome=true;picked=planned=null;if(a==='discard'){g=null;save()}render();return
 }
 if(a.startsWith('rule-')){
  ruleNote=a.slice(5);config[ruleNote]=!config[ruleNote];savePrefs();
  const el=$('[data-a="'+a+'"]');el.classList.toggle('picked',config[ruleNote]);el.setAttribute('aria-pressed',config[ruleNote]);$('#note').textContent=note();return
 }
 if(a.startsWith('players')||a.startsWith('level')){
  if(a.startsWith('players'))config.n=2+Number(a.slice(7));else config.level=+a.slice(5);
  savePrefs();const el=$('[data-a="'+a+'"]');
  el.parentElement.querySelectorAll('button').forEach(b=>{b.classList.toggle('picked',b===el);b.setAttribute('aria-pressed',String(b===el))});
  $('#count').textContent='You + '+plural(config.n-1,'bot');return
 }
 if(['start','again','next','resume'].includes(a)){
  const {n,level,cross,escape,simple}=config;
  if(a!=='resume')g=a==='next'?nextRound(g):create(a==='again'?g.opt:{n,level,cross,escape,simple});
  sky.replaceChildren();atHome=ending=false;finalView=0;picked=planned=null;save();render();if(g.phase!=='score'){dealIn();ping('deal')}return
 }
 if(a.startsWith('view')){finalView=+a.slice(4);render();$('.resultinner').classList.add('settled');return}
 if(a==='skip'){skip();return}
 if(!mine())return;
 if(a.startsWith('card')){const c=+a.slice(4);if(picked===c||config.tap)perform(c);else{ping();pick(c)}return}
 if(a.startsWith('bid')){perform(+a.slice(3));return}
 if(a==='play'&&picked!=null)perform(picked);
 if(a==='pass'){if(!g.p[0].bids.length||canCross(g))show('pass');else perform(PASS)}
 if(a==='hold'||a==='zero'){hide();perform(a==='zero'?ZERO:PASS)}
}
let keyboard=false;
document.addEventListener('click',e=>{
 if(e.target.classList.contains('veil')){hide();return}
 const b=e.target.closest('button');
 if(b){if(!b.disabled)action(b.dataset.a)}
 else if(picked!=null&&!modal&&!busy&&!atHome)pick(picked)
});
document.addEventListener('pointerdown',()=>keyboard=false);
document.addEventListener('keydown',e=>{
 keyboard=true;
 if(e.key==='Escape'){
  if(modal)hide();else if(!atHome){if(picked!=null&&!busy)pick(picked);else action('menu')}
  return
 }
 if(modal&&e.key==='Tab'){
  const all=$$('#overlay button:not(:disabled),#overlay a'),first=all[0],end=all[all.length-1];
  if(e.shiftKey&&document.activeElement===first){end.focus();e.preventDefault()}
  else if(!e.shiftKey&&document.activeElement===end){first.focus();e.preventDefault()}
 }
 if(e.key==='?'&&!modal){action('help');return}
 if(modal||atHome||busy||!mine()||!['ArrowLeft','ArrowRight'].includes(e.key))return;
 const all=$$(g.phase==='cover'?'.fits':'.hc:not(:disabled)'),d=e.key==='ArrowLeft'?-1:1,i=all.indexOf(document.activeElement);
 all[i<0?d>0?0:all.length-1:(i+d+all.length)%all.length]?.focus({preventScroll:true});e.preventDefault()
});
document.addEventListener('visibilitychange',schedule);
render()
