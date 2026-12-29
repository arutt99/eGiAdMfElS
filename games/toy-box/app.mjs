import{maps,toys,rank,side,tag,deal,peek,owner,connected,shielded,drawNum,phase,options,key,step,validSave}from'./engine.mjs';
import{choose}from'./bot.mjs';

const $=id=>document.getElementById(id),icons={
 sound:"M3 9v6h4l5 4V5L7 9H3 M16 8q4 4 0 8 M19 5q7 7 0 14",mute:"M3 9v6h4l5 4V5L7 9H3 M16 9l6 6 M16 15l6-6",
 help:"M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0 M9 9a3 3 0 1 1 4.5 2.6Q12 12.5 12 14 M12 17h.01",
 journal:"M7 4H3v17h14v-4 M7 3h14v14H7z M11 8h6 M11 12h4",
 new:"M4 5h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2 M7 9v6 M4 12h6 M16 13h.2 M19 10h.2",
 menu:"M4 6h16 M4 12h16 M4 18h16", close:"M5 5l14 14 M5 19L19 5",plus:"M12 5v14M5 12h14",arrow:"M5 9l7 7 7-7",
 map:"M2 5l7-3 6 3 7-3v17l-7 3-6-3-7 3z M9 2v17 M15 5v17",
 draw:"M9 5h11v15H9z M5 16L3 4l11-2 M12 12h5 M14.5 9.5v5",
 deck:"M2 7l10-5 10 5-10 5z M2 12l10 5 10-5 M2 17l10 5 10-5",
 hand:"M9 3h7v15H9z M5 6l-3 1 3 13 3-1 M19 6l3 1-3 13-2-1",
 return:"M4 11l5-5 M4 11l5 5 M4 11h11q6 0 6 5v3",undo:"M3 5v6h6 M3 11A9 9 0 1 1 5 18",
 hint:"M9 17v-1Q2 10 7 5a7 7 0 0 1 10 0Q22 10 15 16v1z M10 21h4",
 revive:"M12 21 3.5 12a5.5 5.5 0 0 1 8.5-7 5.5 5.5 0 0 1 8.5 7z M8 11h8 M12 7v8",
 move:"M12 2v20 M2 12h20 M8 6l4-4 4 4 M8 18l4 4 4-4 M6 8l-4 4 4 4 M18 8l4 4-4 4",
 lock:"M5 10h14v11H5z M8 10V7a4 4 0 1 1 8 0v3 M12 14v3",
 target:"M20 12a8 8 0 1 1-16 0 8 8 0 0 1 16 0 M12 2v5 M12 17v5 M2 12h5 M17 12h5 M12 12h.1",
 shield:"M3 6l9-4 9 4q0 12-9 16Q3 18 3 6z M9 9l6 6 M9 15l6-6",
 fort:"M3 21V5h4v4h3V3h4v6h3V5h4v16h-6v-6H9v6z",
 check:"M3 12l6 6L21 5",wild:"M12 2l3 7h7l-6 5 2 8-6-5-6 5 2-8-6-5h7z",
 home:"M3 11l9-8 9 8 M5 9.500V21h14V9.500 M10 21v-6h4v6",
 hit:"M13 2l1 6 7-3-4 7 5 4-8-1-2 7-3-6-7 1 5-6-4-7 7 4z",jump:"M3 18Q9-3 21 12 M15 12h6V6",
 zap:"M14 2L4 14h7l-1 8 10-13h-7z",crown:"M4 17L2 6l6 5 4-8 4 8 6-5-2 11zM5 21h14"
};
const ic=n=>`<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${icons[n]}"/></svg>`;
const coin=`<svg class="coin" viewBox="0 0 42 44" aria-hidden="true"><use href="#coin"/></svg>`;
const asset=name=>`assets/${name}.webp`;
const pic=(name,cls='')=>`<img draggable="false" decoding="sync" class="${cls}" alt="" src="${asset(name)}">`;
const button=(act,icon,name,extra='')=>`<button class="round" data-act="${act}" title="${name}" aria-label="${name}" ${extra}>${ic(icon)}</button>`;
const clamp=(a,x,b)=>Math.max(a,Math.min(x,b));
let game,me=0,level=1,sound=true,motion=true,speed=1,log=[],undo=null,last=-1,
 select=-1,pushing=-1,zone=-1,hint=null,port=false,places=[],clock=0,aiTimer,scene='',pModal='',flashTimer,hinting=false;
const levels=['Rookie','Clever','Expert'], names=p=>p===me?'You':'Bolt',team=p=>'team'+p;
const world=()=>maps[game.m],human=()=>game.p===me&&!game.end;
function layout(){
 let el=$('app'),w=el.clientWidth,h=el.clientHeight,root=el.style;
 port=h>w*.93;
 el.className=(port?'port ':'wide ')+(h<560&&!port?'short ':'')+(motion?'':'still');
 let head=port?clamp(44,h*.064,65):clamp(39,h*.083,77),hud=port?clamp(43,h*.075,77):0,
 rail=port?0:clamp(90,w*.125,190),foot=port?clamp(122,h*.193,192):clamp(94,h*.239,246),
 left=h-head-foot-hud-10,aw=w-rail*2;
 let bw=port?Math.min(w-20,left*.84):Math.min(aw-18,left*1.79),bh=port?Math.min(left,bw*1.62):Math.min(left,bw*.62);
 let side=port?0:Math.min(rail,(w-bw)/2-5);
 let base=clamp(1,Math.min(bw/(port?5.7:10.1),bh/(port?10.1:5.7)),110);
 let bar=port?clamp(42,foot*.33,65):clamp(35,foot*.28,62);
 let cw=Math.min((w-26)/(Math.max(4,game.h[me].length)+1.14),(foot-bar-8)*.88,140);
 for(let [k,v] of Object.entries({head,bar,foot,hud,bw,bh,side,base,cw,btn:Math.min(head*.69,port?w*.088:w*.052,49)}))root.setProperty('--'+k,v+'px');
 root.setProperty('--held',game.h[me].length);
 root.setProperty('--rail',Math.min((w-bw)/2-1,side+12)+'px');
 $('frame').style.top=(hud+(h-head-foot-hud)/2)+'px';
 // The boards are pictures made from the same map data (see art/). Each has a wide and a tall view, lit from the
 // viewer's top left. Turned half way round a fair board looks the same, so only the lopsided one needs more.
 const view=game.m+'-'+(port?'tall':'wide')+(me&&game.m===4?'flip':'');
 if(scene!==view){
  scene=view;
  $('mat').style.backgroundImage=`url(${asset('board-'+view)})`;
  $('backdrop').style.backgroundImage=`url(${asset('thumb-'+game.m)})`
 }
}
function pos(x,y){
 x=x/10;y=y/6;if(me){x=100-x;y=100-y}
 return `left:${port?y:x}%;top:${port?100-x:y}%`
}
// The toys buried in a stack show as edges in their own team's colour.
const stackEdge=under=>['inset 0 0 0 .028em var(--soft)','inset 0 .05em .05em #fff6','0 .045em var(--deep)',...under.flatMap((v,j)=>[`0 ${.063+j*.058}em ${v>>3?'#ff9a90':'#86d2ff'}`,`0 ${.103+j*.058}em ${v>>3?'#8f1732':'#0f3f8c'}`]),`0 ${.13+under.length*.058}em .08em #1a0f2299`].join();
const gate=l=>l.split('').map(n=>n==='0'?ic('wild'):`<b>${n}</b>`).join('');
const ranks=l=>l.split('').map(n=>n==='0'?'Pip':n).join(', ');
function displayBoard(){
 const s=game,b=world(),f=phase(s),a=human()?options(s):[],r=zone<0?null:b.regions[zone];
 let active=human()&&(select>=0||['push','hit','recall'].includes(f));
 places=a.filter(o=>select>=0?o.t==='play'&&o.k===select:active&&o.t===f&&(pushing<0||pushing===o.j));
 $('board').className='land'+s.m+(active?' choosing':'');
 $('zones').innerHTML=b.regions.map(({w,x,y},i)=>{
  let own=s.own[i];
  return `<button aria-label="Region with ${w} medals${own<0?'':' claimed by '+names(own)}" data-zone="${i}" class="region count${w} ${own>=0?'claimed '+team(own):''} ${zone===i?'focus':''}" style="${pos(x,y)}">${own<0?coin.repeat(w):ic('check')}</button>`
 }).join('');
 $('pieces').innerHTML=b.xy.map(([x,y],i)=>{
  let v=peek(s,i),p=owner(s,i),n=v&7,fort=b.home[i],count=s.st[i].length,special=b.special.includes(i)&&s.m!==6;
  let ok=places.some(a=>(pushing<0?a.j:a.to)===i),under=s.st[i].slice(0,-1).slice(-4).reverse();
  let classes=['base',v>=0?'full '+team(p):fort>=0?'castle '+team(fort):'empty',special?'special':'',b.limit[i]?'gate':'',ok?'ok':'',r?.need.includes(i)?'outline':'',pushing===i||s.q[0]?.i===i?'source':'',hint&&(hint.to??hint.j)===i?'hint':'',last===i?'recent':''].join(' ');
  let label=(v>=0?names(p)+' '+toys[n][0]+' '+rank(n)+', '+count+' deep':fort>=0?side(fort)+' fort':special?b.feature+' base':b.limit[i]?'Gate for '+ranks(b.limit[i]):'Base')+' '+tag(i);
  return `<button class="${classes}" data-i="${i}" aria-label="${label}" style="${pos(x,y)}">
  ${v>=0?`<span class="disc" style="--up:${under.length};${under.length?`box-shadow:${stackEdge(under)}`:''}">${pic('toy-'+n,'unit')}<b class="power">${rank(n)}</b>${count>1?`<small class="depth" title="Stack of ${count}">${count}</small>`:''}</span>`:
   fort>=0?pic('fort-'+s.m+'-'+fort,'fort'):''}
   ${b.limit[i]?`<span class="gateTag">${gate(b.limit[i])}</span>`:special?`<small class="specTag">${ic(b.icon)}</small>`:''}</button>`
 }).join('');
}

// Every redraw replaces the buttons, so put keyboard focus back on the one that had it.
function refocus(draw){
 const at=document.activeElement,k=at&&['i','card','zone','act'].find(k=>k in at.dataset),host=k&&at.closest('#pieces,#hand,#reserve,#zones,#bar,#tools,.seat');
 const sel=host&&`#${host.id} [data-${k}="${at.dataset[k]}"]`;
 draw();
 if(sel&&!at.isConnected)document.querySelector(sel)?.focus({preventScroll:true})
}
function render(){refocus(draw)}
function draw(){
 layout();
 let s=game,b=world();
 $('terrain').innerHTML=ic('map')+`<span>${b.name}</span>`+ic('arrow');
 $('terrain').title='Choose a terrain for a new game';
 $('tools').innerHTML=button('audio',sound?'sound':'mute',sound?'Mute sounds':'Turn on sounds')+button('history','journal','Match journal')+button('help','help','How to play')+button('menu','menu','Game menu');
 [me,1-me].forEach((p,i)=>{
   let el=$('seat'+i);
   el.className=`seat ${team(p)} ${s.p===p&&!s.end?'up':''}`;
   el.innerHTML=`<button class="profile" data-act="history" aria-label="${names(p)}, ${s.score[p]} out of ${b.goal} medals, ${s.h[p].length} in hand, ${s.d[p].length} in reserve">
   <span class="avatar">${pic('face-'+p)}</span>
   <div class="stats"><div class="name">${names(p)}${p===me?'':'<em>BOT</em>'}</div>
   <div class="score">${coin}<strong>${s.score[p]}</strong><small>/ ${b.goal}</small></div>
   <div class="track" aria-hidden="true">${Array.from({length:b.goal},(_,k)=>`<i class="${k<s.score[p]?'on':''}"></i>`).join('')}</div>
   <div class="stock"><span>${ic('hand')}${s.h[p].length}</span><span>${ic('deck')}${s.d[p].length}</span></div>
   </div></button>
   ${i===0?`<button class="railBtn" data-act="terrain">${ic(b.icon)}<span>${b.feature}</span></button>`:`<div class="rack" aria-hidden="true">${s.h[p].map((_,k)=>`<i class="${s.lock[p].includes(k)?'down':''}">${ic('wild')}</i>`).join('')}</div><button class="railBtn" data-act="history">${ic('deck')}<span>Discards</span></button>`}`
 });
 displayBoard();renderHand();promptBar()
}
function renderHand(){
 let s=game,t=phase(s),ready=human()&&['main','extra'].includes(t),num=drawNum(s,me);
 $('hand').className=team(me)+(s.h[me].length>=6?' crowded':'');
 $('hand').innerHTML=s.h[me].map((n,k)=>{
   let locked=s.lock[me].includes(k);
   return `<button class="card ${locked?'locked':''} ${select===k?'pick':''} ${hint?.t==='play'&&hint.k===k?'hint':''}" data-card="${k}" aria-pressed="${select===k}" aria-label="${toys[n][0]}, ${rank(n)}, ${toys[n][1]}" title="${toys[n][0]} · ${toys[n][2]}">
    <div class="cardBody">${pic('toy-'+n)}<b class="badge">${rank(n)}</b><span class="cardName">${toys[n][0]}</span>${locked?'<span class="veil">'+ic('lock')+'</span>':''}</div><span class="desc">${locked?'Pinned':toys[n][1]}</span></button>`
 }).join('')||(s.end?'':`<span class="nohand">Your rack is empty</span>`);
 $('reserve').innerHTML=`<button data-act="draw" class="draw ${hint?.t==='draw'?'hint':''} ${team(me)}" ${!ready||!num||t!=='main'?'disabled':''} title="Take up to two toys and finish your turn"><span class="pack"><span>${ic('wild')}</span><small>${s.d[me].length}</small></span><strong>${num?'Draw '+num:s.h[me].length>=8?'Full':'Empty'}</strong></button>`
}
function promptBar(){
 let s=game,t=phase(s),b=world(),msg='',eyebrow='',action='',mine=human();
 const pill=(a,txt,cls='')=>`<button data-act="${a}" class="pill ${cls}">${txt}</button>`;
 if(s.end){
  msg=s.end.p===me?'You won!':'Bolt won';action=pill('end','Result','gold')+pill('new','New game')
 }else if(!mine){
  eyebrow='Bolt’s turn';msg=log.at(-1)?.p===s.p?log.at(-1).text:'Thinking…'
 }else if(zone>=0){
  let r=b.regions[zone],p=s.own[zone];eyebrow=r.w+' medal'+(r.w>1?'s':'');
  msg=p<0?`You hold ${r.need.filter(j=>owner(s,j)===me).length} of ${r.need.length} marked bases`:names(p)+' claimed this region';
  action=pill('reset','Done')
 }else if(t==='main'||t==='extra'){
  eyebrow=t==='extra'?'Extra play':'Your turn';
  if(select>=0){
   let n=s.h[me][select];eyebrow=toys[n][0]+' · '+rank(n);
   msg=!places.length?'No legal spaces for this toy':toys[n][2];
   if(hint?.t==='play'&&places.length)msg='Try the marked space to play '+toys[n][0]+'.';
  }else msg=t==='extra'?'Play another toy or skip.':drawNum(s,me)?(s.h[me].length?'Choose a toy or draw from your reserve.':'Draw to refill your hand.'):'Choose a toy to play.';
  if(t==='extra')action=pill('skip','Skip');
 }else{
  let num=drawNum(s,s.p,s.q[0].n);
  eyebrow=({hit:'Blitz',refill:'Supply',zap:'Zapp'})[t]||b.feature;
  msg=({hit:"Choose a highlighted rival to discard.",refill:"Take extra toys from your reserve?",bonus:"Draw a toy from this base?",push:pushing<0?"Choose an adjacent rival to move.":"Choose where to move that toy.",pin:"Block a hidden toy for one turn.",recall:"Tap another friendly toy to take it back.",revive:"Recover a discarded toy.",zap:"Discard a random toy from Bolt’s hand?"})[t];
  if(['refill','bonus','zap','revive','pin'].includes(t))action+=pill('apply',t==='zap'?'Zap':t==='revive'||t==='pin'?'Choose':'Draw '+num,'gold');
  action+=pill('skip','Skip')
 }
 if(hinting)msg='Looking for a good move…';
 if(hint?.t==='skip')msg='Hint · Save your position and skip.';
 if(hint?.t==='draw')msg='Hint · Draw to build up your hand.';
 $('bar').innerHTML=`<div class="control">${button('undo','undo','Undo your last turn',undo?'':'disabled')}${button('hint','hint','Get a hint',mine&&!hinting?'':'disabled')}</div>
 <div id="message" role="status" class="${team(s.p)}"><b>${eyebrow}</b> <span>${msg}</span></div><div class="action">${action||`<button class="feature" data-act="terrain">${ic(b.icon)}<span>${port?b.feature:'Turn '+s.turn}</span></button>`}</div>`
}
function toast(txt){
 const el=$('toast');el.textContent=txt;el.classList.add('show');clearTimeout(flashTimer);flashTimer=setTimeout(()=>el.classList.remove('show'),2350)
}
function popup(mode,head,html,cls=''){
 pModal=mode;
 $('sheet').className=cls;
 $('sheet').innerHTML=`<div class="dialogHead"><h2 id="sheetTitle">${head}</h2>${button('close','close','Close')}</div>${html}`;
 if(!$('popup').open)$('popup').showModal();
 $('sheet').focus({preventScroll:true});$('sheet').scrollTop=0
}
function closeModal(){
 const first=pModal==='welcome';$('popup').close();pModal='';schedule();if(first)intro()
}
function welcome(){
 const row=(icon,name,text)=>`<li>${icon}<div><b>${name}</b><p>${text}</p></div></li>`;
 popup('welcome','Welcome to Toy Box',`<div class="inside"><div class="hello">${pic('jack')}<p>Two teams of toys, one table. Reach Bolt’s fort, or collect enough medals on the way.</p></div>
 <ul class="steps">${row(pic('toy-7'),'Play a toy or draw two','That is a whole turn. Every toy has a strength and a power.')}
 ${row(pic('toy-2'),'Build a path from your fort','Go through spaces you hold. A higher number covers a rival toy.')}
 ${row(coin,'Win one of two ways','Hold every space around some medals to earn them, or walk a toy into the rival fort.')}</ul></div>
 <div class="dialogFoot">${cta('help','Full rules','secondary')}${cta('close','Play')}</div>`,'welcome')
}
const cta=(a,text,c='primary')=>`<button class="btn ${c}" data-act="${a}">${text}</button>`;
const block=(n,body)=>`<section class="part"><h3>${n}</h3>${body}</section>`;
const item=(n,p,tail='')=>`<div class="toyrow ${team(p)}">${pic('toy-'+n)}<b class="badge">${rank(n)}</b><div><strong>${toys[n][0]} ${tail}</strong><p>${toys[n][2]}</p></div></div>`;
const terrainNote=b=>`<div class="note">${ic(b.icon)}<div><b>${b.feature}</b><p>${b.info}</p></div></div>`;
const picker=(id,list,selected)=>`<div class="toggles">${list.map((s,i)=>`<button data-${id}="${i}" class="${i===selected?'on':''}" aria-pressed="${i===selected}">${s}</button>`).join('')}</div>`;
let setup={};
function newMenu(init=true){
 if(init)setup={m:game.m,me,level,first:0};
 let {m,me:color,level:lv,first}=setup;
 let b=maps[m];
 popup('new','New game',`<div class="inside">
 <div class="gallery">${maps.map((x,i)=>`<button data-map="${i}" class="${i===m?'on':''}" aria-pressed="${i===m}"><img alt="" src="${asset('thumb-'+i)}"><small>${coin}${x.goal}</small><span>${x.name}</span></button>`).join('')}</div>
 ${terrainNote(b)}
 <div class="opts"><label>Your team</label>${picker('side',['Blue','Red'],color)}
 <label>Bolt’s skill</label>${picker('level',levels,lv)}
 <label>First move</label>${picker('first',['Random','You','Bolt'],first)}</div>
 </div><div class="dialogFoot">${cta('random','Shuffle','secondary')}${cta('start',game.end?'Start game':'Start new game')}</div>`,'large')
}
function guide(tab='play'){
 let b=world();
 let info=tab==='play'?`<div class="banner" style="background-image:url(${asset('thumb-'+game.m)})">${pic('fort-'+game.m+'-'+(1-me))}<strong>Capture one rival fort<br>or collect ${b.goal} medals.</strong>${coin}</div>
 ${block('On your turn','Pick one toy, then tap a glowing space. Or tap Draw to take up to two toys and end your turn. Your hand holds eight.')}
 ${block('Build a route','Start at any of your forts and follow a path through spaces you hold. Place on a connected empty space or stack on a friendly toy. To cover a rival, play a higher number. Pip can cover anything and can be covered by anything.')}
 ${block('Claim a region','Hold all bases around its medals at the same time. Only the top toy counts. Forts do not count as bases. You keep medals even if you lose a space. Tap the coins to see the required bases.')}
 ${block('Use a power','Toy powers resolve first, including every extra play. Then resolve any gold base powers. You can skip optional powers. Only visible toys can be targeted.')}
 ${terrainNote(b)}
 ${block('Look closer','The large badge shows strength. A small dark badge counts stacked toys. Tap a stack with no toy selected to inspect it. Tap either player to see the move list and both discard piles. The hand icon counts held toys. The layered icon counts the reserve.')}
 ${block('Opening deal & final turns','Each team shuffles three of each toy and sets four random toys aside unseen. The starter draws three and the other player draws four. If someone starts a turn unable to place or draw, the higher medal count wins. A tie goes to the player who could still act last.')}`:
 tab==='toys'?toys.map((_,i)=>item(i,me)).join(''):maps.map(m=>`<h3>${m.name} · ${m.goal} medals</h3>${terrainNote(m)}`).join('');
 popup('help','How to play',`<div class="tabs">${['play','toys','worlds'].map((s,i)=>`<button class="${tab===s?'on':''}" data-guide="${s}">${['Basics','Toys','Terrains'][i]}</button>`).join('')}</div><div class="inside prose">${info}</div>`)
}
function showHistory(){
 popup('history','Match journal',`<div class="inside prose">
 <div class="two">${[me,1-me].map(p=>`<div><b>${names(p)} · Discard</b><div class="discard">${game.bin[p].map(n=>`<span title="${toys[n][0]}">${pic('toy-'+n)}<i>${rank(n)}</i></span>`).join('')||'Empty'}</div></div>`).join('')}</div>
 <h3>Turn ${game.turn} · ${world().name}</h3>
 <div class="entries">${log.slice().reverse().map(l=>`<div class="${team(l.p)}"><b>${l.turn}</b><span>${l.text}</span></div>`).join('')||'No moves yet.'}</div></div>`)
}
function showMenu(){
 popup('menu','Toy Box',`<div class="inside">
 <div class="banner" style="background-image:url(${asset('thumb-'+game.m)})">${pic('face-'+(1-me))}<strong>${world().name}<br>Bolt · ${levels[level]}</strong></div>
 <div class="menulist">${[['new','new','New game'],['terrain',world().icon,'Terrain details'],['help','help','How to play'],['history','journal','Match journal'],['audio',sound?'sound':'mute',sound?'Sound on':'Sound off'],['motion','jump',motion?'Animations on':'Animations off'],['speed','zap',speed===1?'Bot speed · Normal':'Bot speed · Fast']].map(([a,i,txt])=>`<button data-act="${a}">${ic(i)}${txt}${ic('arrow')}</button>`).join('')}
 <a href="../../">${ic('home')}All games${ic('arrow')}</a></div>
 </div>`)
}
function inspect(i){
 let b=world(),v=game.st[i],p=b.home[i],spec=b.special.includes(i),text='';
 if(v.length)text+=v.slice().reverse().map((t,j)=>item(t&7,t>>3,'· '+side(t>>3)+(j===0?' · Top':''))).join('');
 else if(p>=0)text+=`<div class="banner" style="background-image:url(${asset('thumb-'+game.m)})">${pic('fort-'+game.m+'-'+p)}<strong>${p===me?'Protect this fort.':'Reach this fort to win.'}</strong></div>`;
 else if(!spec)text+=`<p>Connect to this base through your own toys to play here.</p>`;
 if(b.limit[i])text+=`<h3>Allowed here · ${ranks(b.limit[i])}</h3>`;
 if(spec||b.limit[i])text+=terrainNote(b);
 popup('inspect',`${p>=0?side(p)+' fort':spec?'Special base':'Base'} ${tag(i)}`,`<div class="inside prose">${text}</div>`)
}
function offer(){
 let t=phase(game);
 if(t==='pin'||t==='revive'){
 let a=options(game).filter((x,i,all)=>x.t===t&&(t==='pin'||all.findIndex(y=>y.t===t&&game.bin[me][y.k]===game.bin[me][x.k])===i));
 popup('offer',t==='pin'?'Pin one toy':'Bring a toy back',`<div class="inside"><p>${world().info}</p><div class="options">${a.map(({k})=>t==='pin'?`<button data-choice="${k}" class="back ${team(1-me)}" aria-label="Hidden toy ${k+1}">${ic('wild')}</button>`:`<button data-choice="${k}">${item(game.bin[me][k],me)}</button>`).join('')}</div></div><div class="dialogFoot">${cta('skip','Skip','secondary')}</div>`)
 }else if(['zap','bonus','refill'].includes(t))act(options(game)[0])
}
function showResult(){
 let {p,why,stuck}=game.end,win=p===me,turns=game.turn-(why==='stuck'?1:0);
 popup('end',win?'Victory!':'Bolt wins',`<div class="inside final"><div class="banner" style="background-image:url(${asset('thumb-'+game.m)})">${pic('face-'+p)}</div>
 <h2>${({fort:'Fort captured',medals:'Medal goal reached',stuck:'No moves left'})[why]}</h2>
 <p>${why==='fort'?names(p)+' captured '+(win?'Bolt’s':'your')+' headquarters.':why==='stuck'?names(stuck)+' could neither draw nor play. '+(game.score[0]===game.score[1]?'The tie goes to the last player to move.':'The higher score wins.'):names(p)+' collected '+game.score[p]+' medals.'}</p>
 <div class="results">${[me,1-me].map(i=>`<span>${names(i)} ${coin} ${game.score[i]}</span>`).join('')}</div>
 <p>${world().name} · ${turns} turn${turns===1?'':'s'}</p></div>
 <div class="dialogFoot">${cta('new','Change board','secondary')}${cta('again','Rematch')}</div>`)
}

// Every sound is made on the spot: wooden knocks, card flicks, bells and zaps through one small room.
let ctx,room,hiss;
function openAudio(){
 ctx=new (window.AudioContext||window.webkitAudioContext)();
 const rate=ctx.sampleRate,noise=ctx.createBuffer(1,rate,rate),tail=ctx.createBuffer(2,rate*.9,rate);
 for(let i=0,d=noise.getChannelData(0);i<d.length;i++)d[i]=Math.random()*2-1;
 for(let c=0;c<2;c++)for(let i=0,d=tail.getChannelData(c);i<d.length;i++)d[i]=(Math.random()*2-1)*(1-i/d.length)**3.4;
 const out=ctx.createDynamicsCompressor(),wet=ctx.createGain(),echo=ctx.createConvolver();
 room=ctx.createGain();hiss=noise;echo.buffer=tail;room.gain.value=.55;wet.gain.value=.2;
 room.connect(out);room.connect(echo);echo.connect(wet);wet.connect(out);out.connect(ctx.destination)
}
function tone(f,at,len,{to=f,type='sine',vol=.25,attack=.004}={}){
 const o=ctx.createOscillator(),g=ctx.createGain(),t=ctx.currentTime+at;
 o.type=type;o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(to,t+len);
 g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(vol,t+attack);g.gain.exponentialRampToValueAtTime(.0001,t+len);
 o.connect(g);g.connect(room);o.start(t);o.stop(t+len+.02)
}
function rush(at,len,from,to,{vol=.25,q=1,type='bandpass'}={}){
 const n=ctx.createBufferSource(),f=ctx.createBiquadFilter(),g=ctx.createGain(),t=ctx.currentTime+at;
 n.buffer=hiss;f.type=type;f.Q.value=q;f.frequency.setValueAtTime(from,t);f.frequency.exponentialRampToValueAtTime(to,t+len);
 g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.0001,t+len);
 n.connect(f);f.connect(g);g.connect(room);n.start(t,Math.random()*.5);n.stop(t+len)
}
const bell=(f,at,vol=.2)=>{tone(f,at,.7,{vol});tone(f*2.76,at,.28,{vol:vol*.35});tone(f*5.4,at,.1,{vol:vol*.2})};
const knock=(at,f=190,vol=.5)=>{tone(f,at,.13,{to:f*.45,vol,type:'triangle'});rush(at,.05,1900,500,{vol:vol*.7,q:.8})};
const flick=at=>{rush(at,.075,2600,6200,{vol:.2,q:.9});tone(520,at+.045,.045,{to:340,vol:.07,type:'triangle'})};
const notes=(list,gap,vol=.17)=>list.forEach((f,i)=>{bell(f,i*gap,vol);tone(f/2,i*gap,.34,{type:'triangle',vol:vol*.6})});
const sounds={
 click:()=>{tone(900,0,.045,{to:620,vol:.12,type:'triangle'});rush(0,.02,4200,2600,{vol:.06})},
 play:()=>{rush(0,.2,500,1700,{vol:.07});knock(.27)},
 stomp:()=>{rush(0,.2,500,1700,{vol:.07});knock(.27,110,.8);tone(62,.27,.5,{to:34,vol:.7});rush(.28,.35,500,90,{vol:.4,type:'lowpass'})},
 draw:()=>{flick(0);flick(.1)},
 push:()=>{rush(0,.42,300,1500,{vol:.3});tone(120,0,.4,{to:260,vol:.2,type:'triangle'});knock(.3,150)},
 recall:()=>{rush(0,.26,3200,700,{vol:.16});tone(700,0,.2,{to:380,vol:.12});flick(.24)},
 revive:()=>notes([392,523,659],.075,.12),
 pin:()=>{tone(1250,0,.06,{to:1200,vol:.15});tone(1250,.11,.06,{vol:.15});knock(.23,260,.35)},
 hit:()=>{knock(0,150,.8);rush(0,.3,2600,220,{vol:.4,q:.6});tone(420,.05,.3,{to:90,vol:.18,type:'sawtooth'})},
 zap:()=>{for(let i=0;i<4;i++)tone(1900-i*260,i*.045,.11,{to:240,vol:.12,type:'sawtooth'});rush(0,.26,6400,1100,{vol:.2,q:2})},
 score:()=>notes([784,988,1319],.085,.19),
 skip:()=>tone(420,0,.12,{to:300,vol:.12,type:'triangle'}),
 turn:()=>{tone(660,0,.12,{vol:.09});tone(880,.09,.18,{vol:.09})},
 win:()=>{notes([523,659,784,1047],.12,.2);for(const f of [523,659,784,1047])bell(f,.56,.13)},
 lose:()=>[392,349,294].forEach((f,i)=>tone(f,i*.2,.45,{to:f*.97,vol:.18,type:'triangle'}))
};
sounds.refill=sounds.bonus=sounds.draw;
function soundFX(type){
 if(!sound)return;
 try{if(!ctx)openAudio();if(ctx.state!=='running')ctx.resume();sounds[type]?.()}catch{}
}
const dataKey='toy-box.v1';
function save(){
 try{localStorage.setItem(dataKey,JSON.stringify({game,me,level,log,last,speed,motion,sound,undo}))}catch{}
}
function resetSelect(){select=pushing=zone=-1;hint=null}
function begin(m=0,p=0,skill=1,first=0){
 clearTimeout(aiTimer);clock++;
 me=p;level=skill;game=deal(m,first?first===1?p:1-p:undefined);
 log=[];last=-1;undo=null;resetSelect();$('toast').classList.remove('show');
 closeModal();render();save();intro()
}
// The bot works in a worker. Without one it thinks here, for less time.
let worker,asked=0;
const waiting=new Map();
try{
 worker=new Worker(new URL('./bot-worker.mjs',import.meta.url),{type:'module'});
 worker.onmessage=({data})=>{waiting.get(data.id)?.done(data.move);waiting.delete(data.id)};
 worker.onerror=()=>{worker=null;for(const w of waiting.values())w.done(choose(w.game,w.level,80));waiting.clear()}
}catch{worker=null}
function think(level){
 if(!worker)return Promise.resolve(choose(game,level,80));
 return new Promise(done=>{const id=++asked;waiting.set(id,{done,game,level});worker.postMessage({id,game,level,ms:260})})
}
function schedule(){
 clearTimeout(aiTimer);
 if(!game||game.end||human()||$('popup').open)return;
 const stamp=clock;
 aiTimer=setTimeout(()=>{
  if(stamp!==clock||$('popup').open||human()||game.end)return;
  think(level).then(a=>{if(a&&stamp===clock&&!$('popup').open)act(a)})
 },(phase(game)==='main'?1080:945)/speed)
}
const spot=i=>document.querySelector('[data-i="'+i+'"]');
const box=el=>el?.getBoundingClientRect();
function fly(from,to,html,delay=0){
 if(!motion||!from||!to||!document.body.animate)return;
 let div=document.createElement('div');div.className='flying';document.body.append(div);
 let size=Math.min(from.width,90);
 div.style.cssText=`width:${size}px;left:${from.left+(from.width-size)/2}px;top:${from.top+(from.height-size)/2}px`;
 div.innerHTML=html;
 let x=to.left+to.width/2-from.left-from.width/2,y=to.top+to.height/2-from.top-from.height/2;
 div.animate([{transform:'rotate(-9deg)'},{transform:`translate(${x*.5}px,${y*.5-42}px) scale(1.17) rotate(9deg)`},{transform:`translate(${x}px,${y}px) scale(${Math.min(1.1,to.width/size)})`,opacity:.85}],{duration:335,delay,fill:'both',easing:'ease-in-out'}).onfinish=()=>div.remove()
}
// Bits thrown out from the middle of a rect.
function burst(rect,colors,{n=10,far=1,size=.13,delay=0,star=false}={}){
 if(!motion||!rect||!document.body.animate)return;
 const r=rect.width/2,x=rect.left+r,y=rect.top+rect.height/2;
 for(let i=0;i<n;i++){
  const d=document.createElement('i'),a=(i+Math.random()*.7)/n*Math.PI*2,go=r*far*(1+Math.random()*.55),w=rect.width*size*(.6+Math.random()*.8);
  d.className='bit'+(star?' star':'');document.body.append(d);
  d.style.cssText=`left:${x-w/2}px;top:${y-w/2}px;width:${w}px;height:${w}px;background:${colors[i%colors.length]}`;
  d.animate([{transform:`translate(${Math.cos(a)*r*.6}px,${Math.sin(a)*r*.6}px) scale(.4)`,opacity:0},{opacity:1,offset:.12},{transform:`translate(${Math.cos(a)*go}px,${Math.sin(a)*go+r*.25}px) scale(1) rotate(${Math.random()*200}deg)`,opacity:0}],{duration:430+Math.random()*240,delay,fill:'both',easing:'cubic-bezier(.12,.7,.4,1)'}).onfinish=()=>d.remove()
 }
}
const dust=['#fff4cf','#e6c990','#fffdf3'],sparks=['#fff','#ffe15a','#ff9d2e'];
// A jagged bolt between two rects.
function bolt(from,to){
 if(!motion||!from||!to||!document.body.animate)return;
 const [x,y,u,v]=[from.left+from.width/2,from.top+from.height/2,to.left+to.width/2,to.top+to.height/2],len=Math.hypot(u-x,v-y)||1;
 const kink=Array.from({length:10},(_,i)=>i&&i<9?(i%2?1:-1)*(8+Math.random()*16):0);
 const path=wide=>kink.map((k,i)=>{const t=i/9,j=k*wide;return `${x+(u-x)*t-(v-y)/len*j},${y+(v-y)*t+(u-x)/len*j}`}).join(' ');
 const el=document.createElement('div');el.className='bolt';
 el.innerHTML=`<svg width="100%" height="100%"><polyline points="${path(1.35)}" stroke="#7b5cff" stroke-width="11" opacity=".55"/><polyline points="${path(1.1)}" stroke="#5ff2ff" stroke-width="6"/><polyline points="${path(1)}" stroke="#fff" stroke-width="2.5"/></svg>`;
 document.body.append(el);
 el.animate([{opacity:0},{opacity:1},{opacity:.25},{opacity:1},{opacity:0}],{duration:400,delay:300,fill:'both'}).onfinish=()=>el.remove()
}
function shake(){
 if(motion)$('frame').animate?.([0,-5,4,-3,2,0].map((v,i)=>({translate:`${i%2?v:-v*.4}px ${v}px`})),{duration:320,delay:270})
}
// The board's name and goal, for a moment, as a game starts.
function intro(){
 const b=world(),el=$('intro');
 el.innerHTML=`<div class="plaque"><small>${b.name}</small><strong>Take a fort <em>or</em> ${coin}${b.goal}</strong><span>${names(game.p)==='You'?'You go':'Bolt goes'} first</span></div>`;
 if(motion&&el.animate)el.animate([{opacity:0,transform:'scale(.86)'},{opacity:1,transform:'scale(1.03)',offset:.12},{opacity:1,transform:'scale(1)',offset:.18},{opacity:1,transform:'scale(1)',offset:.82},{opacity:0,transform:'scale(1.05)'}],{duration:2100,easing:'ease-out'})
}
function confetti(){
 if(!motion||!document.body.animate)return;
 for(let i=0;i<74;i++){
  let d=document.createElement('i');document.body.append(d);
  d.style.cssText=`position:fixed;pointer-events:none;width:10px;height:15px;background:${['#ffbb18','#fa4b6d','#00e4c8','#61b5ff','#fff'][i%5]};left:${Math.random()*100}%;top:-24px;z-index:45;border-radius:2px`;
  d.animate([{transform:'translateY(0)'},{transform:`translate(${Math.random()*300-150}px,110vh) rotate(${Math.random()*870}deg)`}],{duration:1300+Math.random()*1500,delay:Math.random()*550}).onfinish=()=>d.remove()
 }
}
// Bolt's hidden toys, or Bolt where there is no room to show them.
const rivalRack=()=>{const r=box(document.querySelector('.rack i:last-child'));return r?.width?r:box(face(1-me))};
const face=p=>$('seat'+(p===me?0:1)).querySelector('img');
// Which card left the hand?
const lost=(before,after)=>before.findIndex((n,i)=>n!==after[i]);
function describe(old,a){
 let p=old.p,u=names(p),t=a.t,k=a.k,v=a.j,h=game.h[p],title=n=>toys[n][0]+' ('+rank(n)+')',name=n=>toys[n][0];
 switch(t){
  case 'play':return u+' played '+title(old.h[p][k])+' on '+tag(v)+(peek(old,v)>=0?' over '+name(peek(old,v)&7):'')+'.';
  case 'draw':case 'refill':case 'bonus':return u+' drew '+(h.length-old.h[p].length)+(t==='draw'?'':' extra')+' toy'+(h.length-old.h[p].length===1?'':'s')+'.';
  case 'zap':return u+' zapped '+title(game.bin[1-p].at(-1))+'.';
  case 'hit':return u+' knocked out '+title(peek(old,v)&7)+' at '+tag(v)+'.';
  case 'recall':return u+' recalled '+name(peek(old,v)&7)+' from '+tag(v)+'.';
  case 'push':return u+' moved '+name(peek(old,v)&7)+' from '+tag(v)+' to '+tag(a.to)+'.';
  case 'revive':return u+' recovered '+title(old.bin[p][k])+'.';
  case 'pin':return u+' pinned a toy for one turn.';
  case 'skip':return u+' skipped '+({hit:'the knockout',extra:'the extra play',refill:'the draw',zap:'the zap'}[phase(old)]||world().feature)+'.'
 }
}
function act(a){
 if(!a||game.end||!options(game).some(o=>key(o)===key(a)))return;
 let s=game,p=s.p,t=a.t,turn=s.turn,from,idx=a.to??a.j;
 if(p===me&&phase(s)==='main')undo={game:s,log:log.slice(),last};
 if(t==='play')from=box(p===me?document.querySelector('[data-card="'+a.k+'"] img'):face(p));
 if(['push','recall','hit'].includes(t))from=box(spot(a.j));
 const held=t==='zap'&&p!==me?[...document.querySelectorAll('[data-card]')].map(box):null;
 game=step(s,a);clock++;
 if(t==='zap')from=held?held[lost(s.h[me],game.h[me])]:rivalRack();
 let text=describe(s,a);log.push({turn,p,text});
 if(t==='play'||t==='push')last=idx;
 if((t==='recall'||t==='hit')&&last===idx)last=-1;
 let gains=[];
 for(let i=0;i<s.own.length;i++)if(s.own[i]!==game.own[i]){
  let q=game.own[i],count=world().regions[i].w;
  gains.push(box(document.querySelector('[data-zone="'+i+'"]')));
  let message=names(q)+' earned '+count+' medal'+(count===1?'':'s')+'.';
  log.push({turn,p:q,text:message})
 }
 resetSelect();render();save();
 let landed;
 if(['play','push'].includes(t)){
  let n=peek(game,idx)&7;
  landed=spot(idx).querySelector('.disc');
  fly(from,box(landed),pic('toy-'+n));
  if(motion&&landed.animate)landed.animate([{opacity:0,transform:'scale(1.5)'},{opacity:1,transform:'scale(1.22)',offset:.3},{transform:'scale(.93,.88)',offset:.62},{transform:'scale(1.04)',offset:.82},{opacity:1,transform:'scale(1)'}],{duration:330,delay:240,fill:'backwards'});
  burst(box(landed),dust,{n:n===7?18:10,far:n===7?1.7:1.15,delay:330});
  if(n===7)shake()
 }
 if(t==='recall'||t==='hit'){
  // Knocked out toys go to their owner's discards, recalled ones back to the hand they came from.
  const home=owner(s,a.j);
  if(t==='hit')burst(from,sparks,{n:16,far:1.6,size:.2,star:true});
  fly(from,box(t==='recall'&&home===me?$('hand').lastElementChild:face(home)),pic('toy-'+(peek(s,a.j)&7)))
 }
 if(t==='zap'){bolt(box(spot(s.q[0].i)),from);burst(from,['#fff','#7ff4ff','#a98bff'],{n:14,far:1.3,delay:420,star:true})}
 if(t==='zap')fly(from,box(face(1-p)),pic('toy-'+game.bin[1-p].at(-1)));
 if(p===me&&['draw','refill','bonus','revive'].includes(t))for(let k=s.h[p].length;k<game.h[p].length;k++)fly(box($('reserve')),box($('hand').children[k]),pic('toy-'+game.h[p][k]),(k-s.h[p].length)*90);
 if(gains.length){
  let msg=[];
  for(let q=0;q<2;q++)if(game.score[q]>s.score[q]){
   let count=game.score[q]-s.score[q];
   msg.push(names(q)+' +'+count+' medal'+(count===1?'':'s'));
   gains.forEach((rect,i)=>burst(rect,sparks,{n:12,far:1.9,size:.28,delay:300,star:true}));
   gains.forEach((rect,i)=>fly(rect,box($('seat'+(q===me?0:1)).querySelector('.coin')),coin,230+i*80))
  }
  toast(msg.join(' · '));soundFX('score')
 }else{
  soundFX(t==='play'&&(peek(game,idx)&7)===7?'stomp':t);
  if(p!==me&&human())setTimeout(()=>human()&&soundFX('turn'),480);
  if((p!==me&&(game.p===me||t==='zap'||t==='pin'))||t==='zap'||t==='hit'||t==='push')toast(text)
 }
 if(game.end){
  let id=clock;
  if(game.end.p===me)confetti();
  setTimeout(()=>{if(clock===id&&!$('popup').open){soundFX(game.end.p===me?'win':'lose');showResult()}},motion?1020:150)
 }else if(human()&&['pin','revive'].includes(phase(game))){
  // Let the toy land and any medals fly before asking.
  const id=clock,ask=()=>{if(clock===id&&!$('popup').open)offer()};
  if(motion)setTimeout(ask,gains.length?1150:700);else ask()
 }
 else schedule()
}
function chooseCard(k){
 if(!human())return;
 if(!['main','extra'].includes(phase(game))){toast('Finish this power or skip it first.');return}
 if(game.lock[me].includes(k)){toast('This toy is pinned until your turn ends.');return}
 let prev=select;resetSelect();select=k===prev?-1:k;render();soundFX('click')
}
function clickBase(i){
 if(zone!==-1){resetSelect();render();return}
 if(!human()){inspect(i);return}
 let a=places.find(o=>(pushing<0?o.j:o.to)===i);
 if(a){
  if(a.t==='push'&&pushing<0){pushing=i;render();return}
  act(a);return
 }
 if(i===pushing){pushing=-1;render();return}
 if(select>=0){
  let b=world(),n=game.h[me][select];
  toast(b.home[i]===me?'Protect your own fort.':b.limit[i]&&!b.limit[i].includes(n)?'Only '+ranks(b.limit[i])+' can enter here.':!connected(game,me)[i]&&!(n===4&&b.home[i]<0&&!shielded(game.m,i))?'Build a connected route to this space first.':'You need a higher rank or Pip.');
  return
 }
 inspect(i)
}
function undoTurn(){
 if(!undo)return;
 ({game,log,last}=undo);clock++;undo=null;clearTimeout(aiTimer);resetSelect();render();save();toast('Your last turn was undone.')
}
async function suggest(){
 if(!human()||hinting)return;
 const stamp=clock;
 resetSelect();hinting=true;render();
 const move=await think(2);
 hinting=false;
 if(stamp!==clock||!human()){render();return}
 resetSelect();hint=move;
 if(hint.t==='play')select=hint.k;
 if(hint.t==='push')pushing=hint.j;
 if(!['play','skip','draw','hit','recall','push'].includes(hint.t))toast('Try using this power.');
 render()
}
function terrainModal(){
 let b=world();
 popup('info',b.name,`<div class="inside prose"><div class="banner" style="background-image:url(${asset('thumb-'+game.m)})">${pic('fort-'+game.m+'-'+(1-me))}<strong>Capture one rival fort<br>or collect ${b.goal} medals.</strong>${coin}</div>${terrainNote(b)}<p>${b.special.length?'The highlighted gold spaces mark this terrain’s special bases. ':''}Tap any group of medals to see which bases you need.</p></div><div class="dialogFoot">${cta('new','Change board','secondary')}${cta('close','Got it')}</div>`)
}
function run(cmd){
 switch(cmd){
  case 'close':closeModal();break;
  case 'menu':showMenu();break;
  case 'new':newMenu();break;
  case 'random':setup.m=(setup.m+1+Math.floor(Math.random()*7))%8;newMenu(false);break;
  case 'start':begin(setup.m,setup.me,setup.level,setup.first);break;
  case 'again':begin(game.m,me,level);break;
  case 'help':guide();break;
  case 'history':showHistory();break;
  case 'terrain':terrainModal();break;
  case 'audio':sound=!sound;soundFX('click');save();render();if(pModal==='menu')showMenu();break;
  case 'motion':motion=!motion;save();render();showMenu();break;
  case 'speed':speed=speed===1?2.5:1;save();showMenu();break;
  case 'undo':undoTurn();break;
  case 'hint':suggest();break;
  case 'reset':resetSelect();render();break;
  case 'draw':if(human())act({t:'draw'});break;
  case 'end':showResult();break;
  case 'apply':if(human())offer();break;
  case 'skip':if(human()){if($('popup').open)closeModal();act({t:'skip'})}break
 }
}
document.addEventListener('click',e=>{
 let btn=e.target.closest('button');
 if(!btn){
  if(!$('popup').open&&e.target.closest('#board')&&(select>=0||zone>=0||pushing>=0)){resetSelect();render()}
  return
 }
 let d=btn.dataset;
 if(d.act){run(d.act);return}
 if('card'in d){chooseCard(+d.card);return}
 if('i'in d){clickBase(+d.i);return}
 if('zone'in d){
  if(!human()||!['main','extra'].includes(phase(game))){let r=world().regions[+d.zone];toast(r.w+' medals · '+r.need.length+' bases');return}
  let old=zone;resetSelect();zone=old===+d.zone?-1:+d.zone;render();return
 }
 if('guide'in d){guide(d.guide);return}
 if('choice'in d){let match=options(game).find(a=>a.k===+d.choice);closeModal();act(match);return}
 for(let k of ['map','side','level','first'])if(k in d){
  let scl=$('sheet').scrollTop;setup[({map:'m',side:'me'})[k]||k]=+d[k];newMenu(false);$('sheet').scrollTop=scl;return
 }
});
// Esc, the phone's back gesture and our own buttons all end up here. A new dialog may have opened since.
$('popup').addEventListener('close',()=>{if(!$('popup').open){pModal='';schedule()}});
$('popup').addEventListener('click',e=>{if(e.target===$('popup'))closeModal()});
document.addEventListener('keydown',e=>{
 if($('popup').open||e.ctrlKey||e.metaKey||e.altKey||e.repeat)return;
 if(e.key==='Escape'){resetSelect();render()}
 if(+e.key>=1&&+e.key<=game.h[me].length)chooseCard(+e.key-1);
 if(e.key.toLowerCase()==='d'&&phase(game)==='main')run('draw')
});
let pending;
window.addEventListener('resize',()=>{cancelAnimationFrame(pending);pending=requestAnimationFrame(render)});
function boot(){
 motion=!matchMedia('(prefers-reduced-motion: reduce)').matches;
 try{
  let mem=JSON.parse(localStorage.getItem(dataKey));
  if(mem){
   ({speed,motion,sound}=mem);
   if(validSave(mem.game)){({game,me,level,log,last,undo}=mem);render();schedule();return}
  }
 }catch{}
 begin(0,0,1,1);$('intro').getAnimations?.().forEach(a=>a.cancel());welcome()
}
boot();
// Have the pictures ready before they are first needed.
for(const name of [...toys.map((_,i)=>'toy-'+i),'face-0','face-1'])new Image().src=asset(name);
