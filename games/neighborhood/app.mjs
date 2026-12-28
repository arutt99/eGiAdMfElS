// The Neighborhood: screens, input, saves and the moments that dress them up. Rules live in engine.mjs.
import * as G from './engine.mjs';
import * as fx from './fx.mjs';
import * as art from './art.mjs';

const {range,copy,sum,boards,acts,streets,letters,rivals}=G;
const $=s=>document.querySelector(s),app=$('#app'),layer=$('#layer');
const h=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const icons={
 home:'M2 11 12 3l10 8M5 10v11h5v-7h4v7h5V10',
 people:'M3 21v-2a6 6 0 0 1 12 0v2M13 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0m4-4a4 4 0 0 1 0 8m0 3q5 1 5 7',
 bot:'M4 7h16v13H4zM12 7V3m-1 0h2M8 12v1m8-1v1m-6 3h4M1 12v3m22-3v3',
 play:'M7 4 20 12 7 20Z',next:'M4 12h16m-7-7 7 7-7 7',
 book:'M12 6q-5-3-10-1v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
 trophy:'M6 3h12v6C18 19 6 19 6 9zM6 5H2q0 7 5 7m11-7h4q0 7-5 7m-5 5v4m-4 0h8',
 sound:'M3 9h4l5-5v16l-5-5H3zM16 8q4 4 0 8m3-11q7 7 0 14',mute:'M3 9h4l5-5v16l-5-5H3zM16 9l6 6m0-6-6 6',
 x:'M5 5l14 14M19 5 5 19',back:'M14 5l-7 7 7 7',undo:'M4 10h10a6 6 0 1 1 0 12H9M10 4l-6 6 6 6',
 check:'M4 12l5 5L20 6',menu:'M3 6h18M3 12h18M3 18h18',
 down:'M5 9l7 7 7-7',up:'M5 16l7-7 7 7',plus:'M5 12h14M12 5v14',minus:'M5 12h14',help:'M9 9a3 3 0 1 1 4 3q-1 1-1 2m0 3v.1M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0',
 star:'M12 2l3 7 7 .6-5.4 4.8 1.6 7L12 18l-6.2 3.4 1.6-7L2 9.6 9 9z',
 circle:'M20 8a9 9 0 1 0 .5 7M20 3v6h-6M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
 tree:'M12 2 5 11h3l-5 6h18l-5-6h3zM12 17v5',
 zoom:'M17 17l5 5M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0M6 10h8m-4-4v8',
 pin:'M12 22S4 14 4 9a8 8 0 1 1 16 0c0 5-8 13-8 13M15 9a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
 log:'M5 6a9 9 0 1 1-1 10M4 2v5h5m3 0v6l4 2',
};
const ic=(name,w=21)=>'<svg class="ico" aria-hidden="true" viewBox="0 0 24 24" width="'+w+'" height="'+w+'" fill="'+(['star','play','tree'].includes(name)?'currentColor':'none')+'" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="'+icons[name]+'"/></svg>';
const btn=(act,text,cls='',label='',dis=false,pressed=null)=>'<button type="button" class="'+cls+'" data-a="'+h(act)+'" '+(label?'aria-label="'+h(label)+'" ':'')+(dis?'disabled ':'')+(pressed===null?'':'aria-pressed="'+pressed+'"')+'>'+text+'</button>';
const pic=(a,cls='')=>'<span class="pic a'+a+' '+cls+'"></span>';
const flat=(a,cls='')=>'<span class="pic flat '+cls+'">'+art.emblem(a)+'</span>'; // the printed emblem; pic() is the painting
const modes={solo:'Solo',bots:'Vs. bots',pass:'Pass & play'},levels=['Easy','Standard','Expert'],botNames=['Frankie','Dot','Lou','Mae','Edgar'];
const actsHelp=[
 'Add a fence between any two homes, even empty ones. Fill every lot between two fences to score the estate. Fences do not reset the numbers.',
 'Plant a park on the street where you build. Each street has its own point track. The last step is a big bonus.',
 'Build on a blue pool site to fill its pool. A site numbered without the Pool action loses its chance.',
 'Shift this number by up to two before placing. A shift of zero can count too. Workers compete for 7, 4 and 1 points.',
 'Copy any number to the empty lot next door, even across a fence. The new home carries a B. Each extension increases your penalty.',
 'Choose a size from 1 to 6. Every complete estate of that size is worth more, including ones you finish later.'
];
const key='neighborhood.v1';
let data={sound:true,g:null,d:null,undo:[],records:[],prefs:{},seen:{}},canSave=true;
try{
 const parsed=JSON.parse(localStorage.getItem(key)||'null');
 if(parsed&&typeof parsed==='object')data={...data,...parsed};
 if(!Array.isArray(data.records))data.records=[];
 if(data.g&&!G.validSave(data.g,data.d))data.g=data.d=null;
 if(!data.g||!Array.isArray(data.undo)||!data.undo.every(u=>G.validDraft(data.g,u)))data.undo=[];
}catch{}
fx.enable(data.sound);
let opener=null,g=data.g,d=data.d,screen='home',stack=[],setup=null,roundMode=false,planPick=[],tipTimer,afterDraw=false,fresh=null,keyboard=false,plansOpen=false;
function save(){
 data.g=g;data.d=d;
 try{localStorage.setItem(key,JSON.stringify(data));canSave=true}catch{if(canSave)toast('Storage unavailable. Keep this game open.');canSave=false}
}
function toast(msg){const t=$('#toast');clearTimeout(tipTimer);t.textContent=msg;t.className='show';tipTimer=setTimeout(()=>t.className='',2650)}
function clear(){stack=[];layer.innerHTML='';app.inert=false}
function remember(){
 const now=stack.at(-1),inside=$('.inside');
 if(now&&inside){now.y=inside.scrollTop;now.open=[...inside.querySelectorAll('details')].map(e=>e.open)}
}
function pop(){
 stack.pop();modal();
 const now=stack.at(-1);
 if(now){$('.inside').querySelectorAll('details').forEach((e,i)=>e.open=!!now.open?.[i]);$('.inside').scrollTop=now.y||0}
 else if(keyboard&&opener){const to=[...app.querySelectorAll('button')].find(e=>e.dataset.a===opener);to?.focus({preventScroll:true})}
}
function push(page,i){
 if(stack.length)remember();else opener=document.activeElement?.dataset?.a;
 stack.push({page,i});modal();fx.play('sheet');
 const el=layer.firstElementChild;el.classList.add('enter');el.querySelector('.sheet').focus({preventScroll:true});
}
function top(){return stack[stack.length-1]?.page}
const sheet=(title,content,tag='The Neighborhood',foot='',cls='')=>'<div class="veil"><section role="dialog" aria-modal="true" tabindex="-1" aria-label="'+h(title.replace(/&amp;/g,'&'))+'" class="sheet '+cls+'"><header><div><div class="eyebrow">'+tag+'</div><h2>'+title+'</h2></div>'+btn('close',ic('x'),'roundBtn','Close')+'</header><div class="inside">'+content+'</div>'+(foot?'<div class="pinned">'+foot+'</div>':'')+'</section></div>';
function modal(){
 if(!stack.length)return clear();
 let {page,i}=stack.at(-1);app.inert=true;
 layer.innerHTML=({setup:setupModal,guide:guide,records:records,pause:pause,score:()=>scoreModal(i),rival:rival,plans:()=>planModal(i),confirm:confirmTurn,history:historyModal,zoom:()=>zoom(i),side:()=>side(i),intro:intro,notice:notice,replace:replaceGame})[page]();
}
const sound=()=>btn('sound',ic(data.sound?'sound':'mute',20),'sound','Sound '+(data.sound?'on':'off'));
function home(){
 const has=g&&!g.over;
 return '<div class="home"><h1 class="cover">The Neighborhood</h1><a class="shelf" href="../../" aria-label="Back to game shelf">'+ic('back',22)+'</a><section class="lobby"><div class="divider">'+(has?modes[g.mode]+' · Round '+g.round:'Build the best three streets in town')+'</div>'+
 (has?btn('resume',ic('play')+' Resume game','primary wide heroBtn')+btn('new','New game','sub wide'):
 btn('setup solo',ic('home',23)+' Play solo','primary wide heroBtn')+
 '<div class="row">'+btn('setup bots',ic('bot')+' Vs. bots','sub')+btn('setup pass',ic('people')+' Pass &amp; play','sub')+'</div>')+
 '<footer>'+btn('guide',ic('book',19)+' How to play')+btn('records',ic('trophy',19)+' Records')+sound()+'</footer>'+
 (!canSave?'<small>Storage unavailable. Keep this window open to play.</small>':'')+'</section></div>';
}
function options(k,values,labels=values){return '<div class="seg">'+values.map((v,i)=>btn('set '+k+' '+v,labels[i],setup[k]===v?'active':'','',false,setup[k]===v)).join('')+'</div>'}
function field(title,control,txt=''){return '<div class="field"><h4>'+title+'</h4>'+control+(txt?'<p class="hint">'+txt+'</p>':'')+'</div>'}
function setupModal(){
 const {mode,count,names,level,variant,layout,skill}=setup;
 const def=rivals[level],num=mode==='pass'?count:1;
 const body='<div class="fields">'+field('Game mode',options('mode',['solo','bots','pass'],Object.values(modes)))+
 (mode==='solo'?field('Solo challenge',options('level',range(6),['Best','1','2','3','4','5']),
 !level?'Chase your highest score. The council can still take the first reward on plans.':'<b>'+def.name+'</b> · Level '+level+' of 5. Collects your leftover cards and races you for '+def.plans.split('').join(' &amp; ')+'.'):
 field(mode==='bots'?'Computer opponents':'Players sharing this device',options('count',range(5).map(i=>i+2),range(5).map(i=>i+(mode==='bots'?1:2))))+
 (mode==='bots'?field('Bot difficulty',options('skill',[0,1,2],levels)):''))
 +field('Neighborhood',options('layout',[0,1],['Classic','Blueprint']),layout?'8, 12 and 13 lots with different parks and estate prices.':'10, 11 and 12 lots. A good place to start.')+
 field('City plans',options('variant',[0,1,2],['Standard','Mixed','Advanced']),variant?'Includes roundabouts and special goals for parks, pools and more.':'Complete fenced groups of homes to earn bonus points.')
 +field(num===1?'Your name':'Player names','<div class="names">'+range(num).map(i=>'<input autocomplete="off" data-name="'+i+'" aria-label="Player '+(i+1)+'" maxlength="14" placeholder="'+(mode==='pass'?'Player '+(i+1):'You')+'" value="'+h(names[i]||'')+'">').join('')+'</div>')+'</div>';
 return sheet('New game',body,'Planning office',btn('start','Start game '+ic('next'),'primary wide'),'broad');
}
function replaceGame(){return sheet('Start fresh?','<p>Starting a new game will replace your saved game from round '+g.round+'. Your finished scores will stay in Records.</p>'+btn('replace','Start new game','primary wide')+btn('close','Keep my game','plain wide'))}
function start(){
 let names=range(setup.mode==='solo'?1:setup.count).map(i=>setup.mode==='bots'&&i?botNames[i-1]:(setup.names[i]?.trim()||(setup.mode==='pass'?'Player '+(i+1):'You')));
 data.prefs=copy(setup);g=G.newGame({...copy(setup),names});g.before=copy(g.players);d=G.draft(g);data.undo=[];screen='game';roundMode=false;clear();fx.clear();afterDraw=true;save();render();app.scrollTop=0;fx.play('deal');
 if(!data.seen[g.mode]){data.seen[g.mode]=true;save();push('intro')}
}
function intro(){
 const solo=g.mode==='solo',tips=[
  ['Pick',solo?'Take a <b>number</b> from one card and an <b>action</b> from another. '+(g.level?rivals[g.level].name:'The council')+' gets the third.':'Pick one of three <b>cards</b>. You use both its number and its action.'],
  ['Build','Write the number on an empty house. Each street must <b>rise from left to right</b>. Gaps are fine.'],
  ['Fence','A group of 1–6 numbered houses between two fences is an <b>estate</b>. Finished estates score.'],
  ['Claim','The three <b>city plans</b> pay for sets of estates. The first to finish one earns more.']];
 return sheet('How a turn works','<div class="tips">'+tips.map(([t,x],i)=>'<div>'+pic([4,5,0,3][i])+'<i>'+(i+1)+'</i><h3>'+t+'</h3><p>'+x+'</p></div>').join('')+'</div>','Quick start',btn('guide','Full rules','plain')+btn('understood','Let’s build '+ic('next'),'primary'),'broad');
}
function guide(){
 const z=boards[g&&screen==='game'?g.layout:setup?.layout||0],say=v=>v?'costs '+v+' point'+(v===1?'':'s'):'costs nothing';
 const section=(title,body)=>'<details><summary>'+title+'</summary>'+body+'</details>';
 return sheet('How to play','<p>Build three streets and score the most points. A good first move is a low number on the left, a high number on the right or an 8 near the middle.</p>'+
 section('One turn','<p><b>Solo</b> · Take a number from one card and an action from another. Give away the third, even if you skip the action.</p><p><b>Vs. bots or pass &amp; play</b> · Choose one whole card. The three small pictures under the cards are the actions that come up next round, so you can plan ahead. You can’t pick those yet. Everyone may use the same pair.</p><p>Place one number if you can. You can leave gaps and skip numbers. Numbers must strictly increase left to right on each street, even across a fence.</p><p>Actions are optional. Use Undo to change your mind before you end the turn. Under the streets is your score pad: values are crossed off as you pass them and the circled one counts.</p>')+
 section('Six actions',acts.map((a,i)=>'<div class="actionLine">'+flat(i)+'<div><b>'+a+'</b><p>'+actsHelp[i]+'</p></div></div>').join(''))+
 section('Estates &amp; plans','<p>Street ends already have fences. A group between two consecutive fences becomes a completed estate when it has no empty lots. Only sizes 1–6 earn points. The label under an estate shows its worth.</p><p>A plan showing <b>2 · 3 · 4</b> needs three different finished estates of those sizes. Tap the plans at the top to unfold them, then tap a plan after your action. Choose which estates to lock, then claim the reward. Locked estates still score but cannot be divided or reused. You can wait, or claim multiple plans in a turn.</p><p>First finishers in the same round all earn the high reward. Later claims earn the lower value. Your score includes a preview of this turn.</p>')+
 section('Solo scoring','<p>In Best mode you play for a record. A council claim lowers the reward for a plan. One or two workers earn '+z.rank[2]+', three earn '+z.rank[1]+' and four or more earn '+z.rank[0]+'.</p><p>In levels 1–5 your rival gets the leftover card every round. A fence ends a group. Other cards add homes, extensions add extra homes, and one or more upgrades multiply the whole group. The five most valuable groups score, plus card bonuses, worker rank and plans. Tap the rival’s score to see their rates and cards in order.</p><p>One plan check is hidden among the last 20 construction cards. The other two enter when the discard pile is shuffled. A check resolves before you play. Only your board can end a solo game.</p>')+
 section('Workers, permits &amp; ties','<p>You may shift by −2 to +2, staying within 0–17. Up to nine workers can be hired. The most workers earns '+z.rank[0]+' points, the next count '+z.rank[1]+', then '+z.rank[2]+'. No workers, no points.</p><p>If none of the printed numbers fit, take a permit refusal. You may use a worker to avoid it, but you don’t have to. The first refusal '+say(z.refusal[1])+', two cost '+z.refusal[2]+' in total and three cost '+z.refusal[3]+'. You can still claim plans.</p><p>The round ends the game when a player fills the board, claims all three plans or takes a third refusal. Highest total wins. More completed estates (of 1–6 homes) break ties, then players share victory.</p>')+
 section('Advanced play','<p>Mixed and Advanced allow up to two roundabouts. Put one on an empty lot to add two fences and start an independent run of numbers. One costs '+z.circle[1]+' points, two cost '+z.circle[2]+' in total. It replaces a lot and is never a house. You can add one before or after placing a number, even after a refusal.</p><p>Special plans may require a specific street, extensions, filled pools or progress on a track. The Blueprint neighborhood changes street lengths, pool sites and every scoring track. Your score sheet shows its values.</p>')+
 '','Field guide','','broad');
}
function records(){
 const list=data.records;
 return sheet('Records',!list.length?'<div class="empty">'+ic('trophy',46)+'<h3>No scores yet</h3><p>Finish your first game to put it in the record book.</p></div>':'<div class="bigStat">'+ic('trophy',36)+'<b>'+Math.max(...list.map(r=>r.score))+'</b><span>Highest score · '+list.length+' games</span></div>'+list.slice(0,40).map(r=>'<div class="record"><div><b>'+h(r.name)+' · '+modes[r.mode]+'</b><small>'+h(r.detail)+' · '+new Date(r.date).toLocaleDateString()+'</small></div><strong>'+r.score+'</strong></div>').join(''),'Local record book');
}
const plural=(n,word)=>n+' '+word+(n===1?'':'s');

const mark=(i,n)=>i<n?'x':i===n?'o':''; // crossed off, or circled as the value that counts
// One printed street, seen from above: green belt, back yards, roofs, road. `most` is the longest street beside it.
function street(b,r,live=true,most=0){
 const row=b.rows[r],z=boards[b.layout],focus=live&&!roundMode?d.stage:'',a=live?G.action(g,d):null,lay=focus==='build',eff=focus==='effect',cut=eff&&a===0,ext=eff&&a===4;
 const opts=eff?G.effects(b,a).filter(x=>x[0]===r):[],n=lay?G.number(g,d):null;
 const sign='<div class="sign"><b>'+streets[r]+'</b>'+(live?btn('zoom '+r,ic('zoom',14),'zoomBtn','Enlarge '+streets[r]):'')+'<span class="parks" aria-label="Parks score '+z.parks[r][b.parks[r]]+'">'+z.parks[r].map((v,i)=>'<em class="'+(live&&fresh?.park===r&&b.parks[r]===i?'hit ':'')+(mark(i,b.parks[r])||(lay&&a===1&&i===b.parks[r]+1?'next':''))+'">'+v+'</em>').join('')+'</span></div>';
 const groups=G.estates(b).filter(e=>e.r===r),done=new Set(groups.flatMap(e=>range(e.size).map(i=>e.l+i)));
 const yards=row.map((v,c)=>{
  const copies=ext?opts.filter(x=>x[1]===c):[],active=live&&(roundMode?!v:lay?G.playable(row,c,n):copies.length>0);
  const at=r+'-'+c,isNew=live&&fresh?.lots.has(at),mine=live&&[d.placed,d.extra].some(loc=>loc&&loc[0]===r&&loc[1]===c),site=G.pond(b,r,c),pool=site&&(!v||v.pool);
  const title=streets[r]+' lot '+(c+1)+(v?v.circle?', roundabout':', number '+v.n+(v.ext?' B':''):', empty')+(pool?', pool site':'');
  const ghost=!active||roundMode?null:lay?n:copies.length===1?row[copies[0][2]].n+'B':'?';
  let tile='<div class="yard '+(active?'legal ':'')+(v?'occupied ':'')+(mine?'mine ':'')+(isNew?'fresh ':'')+(live&&fresh?.estate.has(at)?'cheer ':'')+(live&&fresh?.fence===at?'newFence ':'')+(done.has(c)?'complete ':'')+(b.fences[r][c]?'fenced ':'')+(lay&&a===2&&pool&&active?'bonus ':'')+'">';
  if(cut&&opts.some(x=>x[1]===c))tile+=btn('effect '+r+' '+c,'<i></i>'+ic('plus',14),'gap','Fence after lot '+c+' on '+streets[r]);
  if(v?.circle)tile+='<div class="tile">'+art.roundabout()+'</div>';
  else tile+=btn('lot '+r+' '+c,art.yard(r,c,site,!v?'':v.pool?'filled':'lost')+(v?art.built(r,c,v):ghost!=null?art.ghost(r,c,ghost):art.vacant(r,c))+(active&&roundMode?art.roundabout():''),'tile',title,!active);
  return tile+'</div>';
 }).join('');
 // Every finished estate is marked with what it is worth.
 const labels=groups.map(e=>{
  const pts=e.size<=6?G.price(b,e.size-1):0;
  return '<div class="estate '+(live&&fresh?.estate.has(r+'-'+e.l)?'new ':'')+(e.size===1?'one ':'')+(e.lock?'used u'+letters.indexOf(e.lock):pts?'':'none')+'" style="left:'+e.l/row.length*100+'%;width:'+e.size/row.length*100+'%"><span>'+(e.lock?'<b class="seal">'+e.lock+'</b> ':'')+(e.size>2?'<i>'+e.size+' homes · </i>':'')+(e.size>1?plural(pts,'pt'):pts+(e.lock?'':'<u> '+(pts===1?'pt':'pts')+'</u>'))+'</span></div>';
 }).join('');
 return '<div class="street s'+r+'" style="--n:'+row.length+';--m:'+((most||row.length)+.55)+'"><div class="lots '+(live&&(roundMode||lay||ext)?'placing':'')+'"><div class="road"></div><div class="plots">'+labels+yards+'</div><div class="belt"></div>'+sign+'</div></div>';
}
// The whole printed map, signed by whoever owns the sheet.
const map=(b,live=true)=>'<div class="map'+(b.layout?' blueprint':'')+'">'+[0,1,2].map(r=>street(b,r,live,Math.max(...b.rows.map(v=>v.length)))).join('')+'<div class="plaque" aria-hidden="true"><i></i><b>The<br>Neighborhood</b><span>'+h(b.name)+'</span></div></div>';
// The printed score pad. Values are crossed off as they are passed and the one that counts is circled.
// On the board (`live`) a tap opens the big sheet, except where there is something to choose: those spots are buttons.
function pad(b,s,live=false){
 const z=boards[b.layout],p=s.points,neg=v=>v<0?'−'+-v:v+0,ink=v=>'<span class="ink">'+v+'</span>',act=live&&!roundMode?d.stage:'',a=live?G.action(g,d):null;
 const hot=(cmd,label)=>'<button type="button" class="hot" tabindex="-1" data-a="'+cmd+'" aria-label="'+label+'"></button>'; // each has a twin with the turn's buttons, so Tab skips it
 const cells=(list,n,next=false)=>'<div class="cells">'+list.map((v,i)=>'<i class="'+(mark(i,n)||(next&&i===n+1?'next':''))+'">'+v+'</i>').join('')+'</div>';
 const sec=(name,label,body,v,op='',tap='')=>'<div class="sec '+name+'"><div class="panel">'+art.symbol(name)+'<small>'+label+'</small>'+body+tap+'</div><b class="total" data-op="'+op+'">'+ink(op==='−'?Math.abs(v):neg(v))+'</b></div>';
 const swim=act==='build'&&a===2&&G.sites(b,G.number(g,d)).some(([r,c])=>G.pond(b,r,c)),crew=act==='build'&&a===3&&b.workers<9,ups=act==='effect'&&a===5?G.effects(b,5).map(e=>e[0]):[],stuck=act==='number'&&G.canRefuse(g,d),ready=act==='review'?availablePlans():[];
 return '<div class="pad'+(g.variant?' rings':'')+'">'+(live?btn('score '+g.turn,'','padOpen','Your score sheet: '+s.total+' points'):'')+
  sec('plans','Plans','<div class="cells">'+b.claims.map((v,i)=>'<i class="p'+i+(v?' won':ready.includes(i)?' next':'')+'">'+ink(v||letters[i])+(ready.includes(i)?hot('plans '+i,'Claim plan '+letters[i]):'')+'</i>').join('')+'</div>',p[0])+
  sec('parks','Parks','<div class="cells">'+b.parks.map((v,r)=>'<i>'+ink(z.parks[r][v])+'</i>').join('')+'</div>',p[1],'+')+
  sec('pools','Pools',cells(z.pool,b.pools,swim),p[2],'+')+
  sec('workers','Workers','<div class="cells">'+range(9).map(i=>'<i class="'+(i<b.workers?'x':crew&&i===b.workers?'next'+(d.hire?' soon':''):'')+'"></i>').join('')+'</div><div class="ranks">'+z.rank.map(v=>'<i class="'+(b.workers&&v===p[3]?'o':'')+'">'+v+'</i>').join('')+'</div>',p[3],'+',crew&&!d.delta?hot('worker 0 '+(d.hire?0:1),d.hire?'Don’t hire a worker':'Hire a worker'):'')+
  sec('estates','Estates','<div class="sizes6">'+z.prices.map((list,j)=>'<div'+(ups.includes(j)?' class="can"':'')+'><b>'+(j+1)+'</b>'+list.map((v,i)=>'<i class="'+(mark(i,b.up[j])||(ups.includes(j)&&i===b.up[j]+1?'next':''))+'">'+v+'</i>').join('')+'<u>×<em class="ink">'+s.counts[j]+'</em></u>'+(ups.includes(j)?hot('effect '+j,'Raise size '+(j+1)):'')+'</div>').join('')+'</div>',p[4],'+')+
  sec('extensions','Extend',cells(z.extension,b.extensions,act==='effect'&&a===4),p[5],'−')+
  sec('refusals','Refused',cells(z.refusal,b.refused,stuck),p[6],'−',stuck?hot('refuse','Take a refusal'):'')+
  (g.variant?sec('roundabouts','Circles',cells(z.circle,b.circles,live&&roundMode),p[7],'−'):'')+
  '<div class="sum"><small>Total</small><b>'+ink(neg(s.total))+'</b></div></div>';
}
// Every pen mark on the board, in the order a player would make them: the map first, then the pad, then the total.
function marks(){
 let n=0;
 return [...app.querySelectorAll('.back.pool,.sign em,.pad .panel i,.pad .ink')].map(e=>({e,key:e.closest('.tile')?.dataset.a||'mark '+n++,state:e.matches('.ink')?e.textContent:['filled','lost','x','o'].find(k=>e.classList.contains(k))||''}));
}
// Draw what a move added, one stroke after another, each with its sound.
function ink(old,at){
 const was=new Map(old.map(m=>[m.key,m.state]));
 for(const {e,key,state} of marks()){
  if(!state||!was.has(key)||was.get(key)===state)continue;
  if(e.matches('.ink')){e.classList.add('written');e.style.animationDelay=at.toFixed(2)+'s';fx.playPen('jot',at);at+=.2;continue}
  const kind=state==='x'||state==='lost'?'x':'o';
  e.classList.add('drawing');e.append(art.stroke(kind,at));fx.playPen(kind==='x'?'scratch':'circle',at);at+=kind==='x'?.27:.31;
 }
}
function zoom(i){
 return sheet(streets[i],'<div class="magnify'+(d.b.layout?' blueprint':'')+'">'+street(d.b,i)+'</div><p class="hint">'+instruction()[0]+'. '+h(instruction()[1])+'</p>','Street view','','broad');
}
// Which of a plan's estates are already standing (and not used by another plan)?
function progress(b,p){
 let best=p.sizes.map(()=>false),spot=0;
 const open=G.eligible(b,{...p,circles:0});
 for(const r of p.circles?[0,1,2]:[-1]){
  const pool=open.filter(e=>r<0||e.r===r),got=p.sizes.map(s=>{const i=pool.findIndex(e=>e.size===s);return i<0?false:!!pool.splice(i,1)});
  const rings=p.circles?Math.min(p.circles,b.rows[r].filter(v=>v?.circle).length):0;
  if(sum(got.map(Number))+rings>sum(best.map(Number))+spot){best=got;spot=rings}
 }
 return {got:best,rings:spot};
}
// The city plans fold down to one line. On a large screen they stay open until folded, and that is remembered. On a
// phone they open over the turn and fold away again with the next move.
const roomy=matchMedia('(min-width:1000px) and (min-height:600px)'),unfolded=()=>roomy.matches?!data.foldPlans:plansOpen;
function tickets(){
 const open=unfolded(),b=d.b,plans=g.plans.map((p,i)=>{
  const claimed=b.claims[i],ready=!claimed&&!!G.solution(b,p),{got,rings}=progress(b,p),size=(v,k)=>'<span class="'+(claimed||got[k]?'got':'')+'">'+v+'</span>';
  return {p,i,claimed,ready,rings,met:claimed?p.sizes.length:sum(got.map(Number)),now:p.track?Math.min(p.target,G.trackCount(b,p.track)):0,all:p.sizes.map(size),one:size(p.sizes[0],p.sizes.length-1),
   state:(claimed?' stamp':ready?' available':'')+(fresh?.claim===i?' stamped':'')};
 });
 const head=open?'<b>City plans</b>':plans.map(({p,i,claimed,now,all,one,state})=>'<span class="chip t'+i+state+'"><i>'+letters[i]+'</i>'+
  (claimed?ic('check',13):p.track?'<u>'+now+'/'+p.target+'</u>':new Set(p.sizes).size===1&&p.sizes.length>2?one+'<u>×'+p.sizes.length+'</u>':all.join(''))+(!claimed&&(p.edge||p.row!=null||p.circles||p.pool||p.ext)?'<u>+</u>':'')+'</span>').join('');
 const rows=plans.map(({p,i,claimed,ready,rings,met,now,all,one,state})=>{
  const note=claimed?'Claimed':ready?'Ready to claim':p.edge?'At street ends':p.row!=null?'On '+streets[p.row]:p.circles?'<span class="'+(rings>=p.circles?'met':'')+'">One street + '+p.circles+' '+ic('circle',10)+'</span>':p.pool&&p.ext?'Each: pool + B':p.pool?'Each with a pool':p.ext?'Each with '+(p.ext>1?p.ext+' Bs':'a B'):'';
  const goal=p.track?'<strong class="trackGoal">'+G.short[p.track]+'</strong><span class="meter"><i style="width:'+(claimed?100:now/p.target*100)+'%"></i></span>':
   '<strong>'+(p.sizes.length>4?one+'<u>× '+p.sizes.length+(met?' · '+met+' done':'')+'</u>':all.join(''))+'</strong>';
  return btn('plans '+i,'<i>'+letters[i]+'</i><span class="goal">'+goal+(note?'<small'+(claimed?' class="approved"':'')+'>'+note+'</small>':'')+'</span><b>'+(claimed||G.worth(g,i))+'</b>'+(claimed?'':g.taken[i]?'<em class="gone">'+p.hi+'</em>':'<em>'+p.lo+'</em>'),'ticket t'+i+state,'Plan '+letters[i]+'. '+G.describe(p)+' '+(claimed?'Claimed for '+claimed+' points':G.worth(g,i)+' points'+(g.taken[i]?'':', '+p.lo+' if someone is first')));
 }).join('');
 return '<section class="plans'+(open?' open':'')+'"><button type="button" class="fold" data-a="fold" aria-expanded="'+open+'" aria-label="City plans'+(open?'':'. '+plans.map(({p,i,ready,claimed})=>letters[i]+': '+(claimed?'claimed.':(ready?'ready. ':'')+G.describe(p))).join(' '))+'">'+head+ic(open?'up':'down',16)+'</button>'+(open?'<div class="tickets">'+rows+'</div>':'')+'</section>';
}
function card(c,i,example=false){
 const canPick=!example&&(d.stage==='give'||G.combos(g,d,i).length>0);
 return btn('card '+i,'<b class="digit">'+c.n+'</b>'+flat(c.a)+'<div class="caption">'+acts[c.a]+'</div>','card k'+c.a+(!canPick&&!example?' dim':'')+(afterDraw?' dealt':''),c.n+' with '+acts[c.a],!canPick||roundMode);
}
// Solo: the number comes from one card and the action from another, so they are two rows of choices.
function split(){
 const s=d.stage;
 return '<div class="split"><h4>'+(s==='number'?'1':ic('check',12))+' <span>Number</span></h4><div class="trio">'+g.offer.map((c,i)=>{
  const on=d.ni===i,can=s==='number'?G.combos(g,d,i).length>0:!on;
  return btn((s==='number'?'card ':'swap ')+i,'<b class="digit">'+c.n+'</b>','num'+(on?' on':'')+(!can&&!on?' dim':'')+(afterDraw?' dealt':''),'Number '+c.n+(on?', chosen':''),!can||roundMode);
 }).join('')+'</div><h4>2 <span>Action</span></h4><div class="trio">'+g.offer.map((c,i)=>{
  const can=s==='action'&&G.combos(g,d,d.ni).some(x=>x.j===i);
  return btn((can?'card ':'act ')+i,flat(c.a)+'<span class="caption">'+acts[c.a]+'</span>','act k'+c.a+(can?' can':s==='action'?' dim':'')+(afterDraw?' dealt':''),'Action '+acts[c.a],!can||roundMode);
 }).join('')+'</div></div>';
}
// The back of the next card is face up, so everyone knows which action each column will bring.
const upcoming=()=>'<div class="upcoming"><h4>Next round’s actions</h4>'+g.offer.map(c=>'<span>'+flat(c.next)+acts[c.next]+'</span>').join('')+'</div>';
const taker=()=>g.level?rivals[g.level].name:'the council';
function instruction(){
 const s=d.stage,a=G.action(g,d),b=d.b,solo=g.mode==='solo',n=G.number(g,d),z=boards[b.layout];
 if(roundMode)return ['Tap an empty lot','A roundabout restarts the numbers there. Penalty: −'+z.circle[b.circles+1]+' in total.'];
 if(s==='number'){
  if(G.canRefuse(g,d))return ['No number fits',g.offer.some((_,i)=>G.combos(g,d,i).length)?'Shift one with a Worker, or take a refusal.':'Take a permit refusal to go on.'];
  return solo?['Pick a number','Then an action from another card.']:['Pick a card','You get its number and its action.'];
 }
 if(s==='give')return ['Pick a card to give up','It goes to '+taker()+'.'];
 if(s==='action')return ['Pick an action for the '+g.offer[d.ni].n,'The leftover card goes to '+taker()+'.'];
 if(s==='build')return ['Tap a yellow lot',a===3&&b.workers<9?'Or change the number first.':'Numbers rise from left to right.'];
 if(s==='effect')return a===0?['Tap a + to add a fence','Between any two lots, on any street.']:a===4?['Tap a yellow lot to extend','Copies the number next door. Penalty: −'+z.extension[b.extensions+1]+' in total.']:['Raise an estate size','Tap it on the pad or below.'];
 const ready=availablePlans();
 return ready.length?['Plan '+ready.map(i=>letters[i]).join(' & ')+' is ready','Claim now, or end your turn and wait.']:['All set','Undo, or end your turn.'];
}
function availablePlans(){return [0,1,2].filter(i=>!d.b.claims[i]&&G.solution(d.b,g.plans[i]))}
// What happened, or will happen, with the chosen house and action.
function steps(){
 const s=d.stage,a=G.action(g,d),b=d.b,z=boards[b.layout],n=G.number(g,d),placed=d.placed,hiring=s==='build'&&a===3&&b.workers<9;
 if(!placed&&s==='review')return '<ol class="steps"><li class="off"><span class="mark">'+ic('x',20)+'</span><div><b>Permit refused</b><small>Refusal '+b.refused+' of 3 · −'+z.refusal[b.refused]+' in total</small></div></li></ol>';
 const home=placed&&b.rows[placed[0]][placed[1]];
 let house='<li class="'+(placed?'done':'now')+'"><span class="mark">'+(placed?home.n:n)+'</span><div><b>'+(placed?'Built on '+streets[placed[0]]:'Build house '+n)+'</b><small>'+(placed?'Lot '+(placed[1]+1):plural(G.sites(b,n).length,'lot')+' to choose from')+'</small></div></li>';
 if(hiring)house+='<li class="picker workerGrid">'+[-2,-1,0,1,2].map(v=>{const m=g.offer[d.ni].n+v;return btn('worker '+v+' '+(v||d.hire?1:0),'<strong>'+m+'</strong><small>'+(v>0?'+':v<0?'−':'')+(v?Math.abs(v):'same')+'</small>','pick '+(d.delta===v?'active':''),'Build '+m,!G.sites(b,m).length)}).join('')+'</li>';
 let now=s==='effect',text,extra='';
 if(s==='build')text=['Then add a fence on any street','Then a park on the same street','Fills the pool if you build on one','Shift it by up to 2','Then copy a number next door','Then raise an estate price'][a];
 else if(now)text=['Optional','','','','Optional','Optional'][a];
 else if(a===3)text=home&&d.hire&&d.used!==false?'Hired. You have '+b.workers:'Not used';
 else if(d.used)text=a===1?'Parks: '+plural(z.parks[placed[0]][b.parks[placed[0]]],'pt'):a===2?'Pools: '+plural(z.pool[b.pools],'pt'):a===0?'Added':a===4?'Built. Penalty −'+z.extension[b.extensions]:'Price raised';
 else text=a===2&&!G.pond(b,...placed)?'No pool on this lot':a===1&&b.parks[placed[0]]===z.parks[placed[0]].length-1?'All parks built here':'Not used';
 if(s==='build'&&a===3&&b.workers>=9)text='All nine are hired';
 if(hiring&&d.delta===0)extra=btn('worker 0 '+(d.hire?0:1),d.hire?'Don’t hire':'Hire','mini');
 if(d.toggle&&s==='review')extra=btn('toggle',d.used?'Remove':'Add','mini');
 let action=now&&a===5?'':'<li class="'+(now?'now':s==='review'?d.used?'done':'off':'')+'">'+flat(a,'mark')+'<div><b>'+acts[a]+'</b><small>'+text+'</small></div>'+extra+'</li>';
 if(now&&a===5)action+='<li class="picker upgradeGrid">'+b.up.map((v,i)=>{const row=z.prices[i],own=G.estates(b).filter(e=>e.size===i+1).length;return btn('effect '+i,'<strong>'+(i+1)+'</strong><small>'+row[v]+(row[v+1]?' → '+row[v+1]+' pts':' pts, max')+'</small>'+(own?'<em>'+own+'</em>':''),'pick','Raise size '+(i+1)+(own?', you have '+own:''),!row[v+1])}).join('')+'</li>';
 const gift=g.mode==='solo'&&d.gi>=0&&s==='review'&&g.level?'<li class="aside">'+rivals[g.level].name+' gets '+acts[g.offer[d.gi].a]+'</li>':'';
 return '<ol class="steps">'+(hiring?action+house:house+action)+gift+'<li class="mural" aria-hidden="true">'+pic(a)+'</li></ol>';
}
function controls(){
 const s=d.stage,b=d.b,inst=instruction(),ready=s==='review'?availablePlans():[];
 const body=s==='number'&&g.mode==='solo'||s==='action'?split():s==='number'||s==='give'?'<div class="hand">'+g.offer.map((c,i)=>card(c,i)).join('')+(g.mode==='solo'?'':upcoming())+'</div>'+art.pen:steps();
 let foot;
 if(roundMode)foot=btn('cancelCircle','Cancel','sub');
 else if(s==='number'&&G.canRefuse(g,d))foot=btn('refuse','Take refusal '+(b.refused+1)+'&nbsp;of&nbsp;3','primary');
 else if(s==='effect')foot=btn('skip','Skip','sub','Skip '+acts[G.action(g,d)].toLowerCase());
 else foot=(ready.length?btn('plans '+ready[0],'Claim '+letters[ready[0]],'gold'):'')+btn('finish',(s==='review'&&G.finished(b)?'Finish game':'End turn'),'primary','',s!=='review');
 return '<div class="turn"><div class="guide" aria-live="polite"><h3>'+inst[0]+'</h3><p>'+h(inst[1])+'</p></div>'+body+'</div><div class="foot">'+btn('undo',ic('undo',19)+'<span>Undo</span>','tool','Undo',!data.undo.length&&!roundMode)+(g.variant&&b.circles<2&&!roundMode?btn('circle',ic('circle',19)+'<span>Roundabout</span>','tool','Add a roundabout'):'')+foot+'</div>';
}
function game(){
 const solo=g.mode==='solo',b=d.b,me=G.score(g,b,publicBoards()),rival=solo?G.rivalScore(g,b):null;
 const peer=solo?g.level?['rival',h(rival.name),rival.total,rival.name+' has '+rival.total+' points']:['rival','Council',ic('log',17),'Council cards']:g.mode==='bots'?['history','Best bot',Math.max(...g.players.slice(1).map(p=>G.score(g,p).total)),'Scores of the bots']:['history','Table',ic('people',18),'Scores around the table'];
 return '<div class="game"><section class="board">'+map(b)+'<div class="padBox">'+pad(b,me,true)+'</div>'+'</section><aside class="rail"><div class="bar">'+btn('pause',ic('menu',22),'navIcon','Game menu')+'<div class="round"><small>Round</small><b>'+g.round+'</b></div>'+
 btn(peer[0],'<small>'+peer[1]+'</small><b>'+peer[2]+'</b>','peer',peer[3])+btn('score '+g.turn,'<small>'+(g.mode==='pass'?h(b.name):'You')+'</small><b>'+me.total+'</b>','scoreBadge','Your score sheet')+'</div>'+tickets()+controls()+'</aside></div>';
}
function planModal(i){
 const p=g.plans[i],b=d.b,won=b.claims[i],options=G.eligible(b,p),sol=G.solution(b,p),valid=G.solution(b,p,planPick),need=p.sizes.length,remaining=need-planPick.length;
 let info='';
 if(!won&&p.track)info='<div class="bigStat"><b>'+G.trackCount(b,p.track)+' / '+p.target+'</b><span>Progress</span></div>';
 if(!won&&!p.track){
  info='<div class="sizes">'+p.sizes.map(v=>'<strong>'+art.estate(v)+v+'</strong>').join('')+'</div><p class="hint">'+(sol?(d.stage!=='review'?'Finish your action to claim this plan.':'Choose the estates to lock. They keep scoring, but cannot be split or used again.'):'Each number is the size of one finished, fenced estate. Each estate may be used only once.')+'</p>';
  info+=options.map(e=>btn('choose '+i+' '+e.id,'<b>'+e.size+'</b><span>'+streets[e.r]+' · '+(e.l===e.end?'lot '+(e.l+1):'lots '+(e.l+1)+'–'+(e.end+1))+'</span>'+(planPick.includes(e.id)?ic('check'):ic('plus')),'choice '+(planPick.includes(e.id)?'selected':''),'',!sol||d.stage!=='review'||!planPick.includes(e.id)&&!G.solution(b,p,planPick.concat(e.id)))).join('');
 }
 const claimable=!won&&sol&&d.stage==='review';
 const action=won?'<div class="bigStat">'+ic('check',32)+'<b>+'+won+'</b><span>Claimed</span></div>':claimable?'':sol?'<p><b>Ready after your action.</b></p>':(!options.length&&!p.track?'<p>No matching estates yet.</p>':'');
 return sheet('City plan '+letters[i],'<div class="award"><span class="'+(g.taken[i]?'crossed':'')+'">First <b>'+p.hi+'</b></span><span>Later <b>'+p.lo+'</b></span></div><p>'+G.describe(p)+'</p>'+info+action,'Planning office',claimable?(need?btn('auto '+i,'Pick for me','plain'):'')+btn('claim '+i,'Claim '+letters[i]+' · +'+G.worth(g,i),'primary','',!valid||remaining>0):'');
}
function side(i){
 const [r,c]=i;
 return sheet('Copy which number?',G.effects(d.b,4).filter(x=>x[0]===r&&x[1]===c).map(x=>btn('effect '+x.join(' '),'Copy '+d.b.rows[r][x[2]].n+' from the '+(x[2]<c?'left':'right'),'sub wide')).join(''),streets[r]);
}
function breakdown(labels,values){return '<div class="ledger">'+labels.map((label,i)=>'<div><span>'+label+'</span><b>'+values[i]+'</b></div>').join('')+'<div><b>Total</b><b>'+sum(values)+'</b></div></div>'}
function publicBoards(){
 if(g.over||g.mode!=='pass'||g.turn===0)return g.players;
 return g.before;
}
function scoreModal(i){
 let b=i===g.turn&&!g.over?d.b:publicBoards()[i],s=G.score(g,b,publicBoards()),z=boards[b.layout];
 return sheet(h(b.name)+' · '+s.total+' pts',pad(b,s)+breakdown(['City plans · '+b.claims.join(' / '),'Parks','Pools · '+b.pools,'Workers · '+b.workers,'Estates · '+s.complete,'Extensions · '+b.extensions,'Refusals · '+b.refused].concat(g.variant?['Roundabouts · '+b.circles]:[]),g.variant?s.points:s.points.slice(0,7))+
 (i===g.turn&&!g.over?'':'<div class="mini">'+map(b,false)+'</div>'),z.name+' · '+(g.over?'Final score':i===g.turn?'Live score':'Last full round'),'','broad');
}
function rival(){
 let s=G.rivalScore(g,g.over?g.players[0]:d.b),def=rivals[g.level];
 return sheet(g.level?def.name+' · '+s.total+' pts':'The council',
 (g.level?'<div class="columns"><div>'+breakdown(['Plans · '+g.rivalClaims.join(' / '),'Parks','Pools','Workers + rank','Best five estates','Fences'],s.points)+'</div><div>'+
 '<h3>Card values</h3><div class="rates">'+acts.map((v,i)=>'<div>'+flat(i)+'<span>'+v+' × '+s.counts[i]+'<small>'+[def.rates[i]+' pts each',def.rates[i]+' pts each',def.rates[i]+' pts each',def.rates[i]+' + rank',def.rates[i]+' homes','×'+def.rates[i]+' estate'][i]+'</small></span></div>').join('')+'</div>'+
 '<p>Competes for '+def.plans.split('').join(' &amp; ')+'. Each fence ends a group. Each upgrade makes the entire group worth ×'+def.rates[5]+' once.</p><h3>Estates</h3><p>'+ (s.sets.map((v,i)=>(i<5?'':'<s>')+v.n+' × '+v.x+' = '+v.score+(i<5?'':'</s>')).join(' &nbsp; · &nbsp; ')||'No groups yet.')+'</p></div></div>':
 '<p>The council takes one card each turn and scores no points. It competes for all three plans. Keep building to beat your personal best.</p><p>1–2 workers earn '+boards[g.layout].rank[2]+' points, 3 earn '+boards[g.layout].rank[1]+' and 4 or more earn '+boards[g.layout].rank[0]+'.</p>')+
 '<h3>Cards given · '+g.gifts.length+'</h3><div class="giftList">'+g.gifts.map((c,i)=>'<span class="'+(c.a===0?'dividerCard':'')+'">'+flat(c.a)+'<small>'+(i+1)+' · '+acts[c.a]+'</small></span>').join('')+'</div>'+(!g.over&&d.gi>=0?'<p>Next gift · <b>'+acts[g.offer[d.gi].a]+'</b>. This appears in the tally after your turn.</p>':''),'Solo · '+(g.level?'Level '+g.level:'Personal best'),'','broad');
}
function historyModal(){
 let list=publicBoards();
 return sheet('Around the block','<p>Tap a name for scores and streets. The table shows the last completed round.</p>'+list.map((b,i)=>btn('score '+i,'<span>'+h(b.name)+'</span><b>'+G.score(g,b,list).total+' pts '+ic('next',15)+'</b>','record wide')).join('')+
 (g.mode==='solo'?btn('rival',g.level?rivals[g.level].name:'Council cards','sub wide'):'')+
 '<h3>Turn history</h3>'+(g.history.length?g.history.map((turn,i)=>'<div class="log"><h4>Round '+(i+1)+'</h4>'+turn.map((msg,j)=>'<p><b>'+h(list[j].name)+'</b> &nbsp;'+h(msg)+'</p>').join('')+'</div>').reverse().join(''):'<p>Finish a round to see the moves here.</p>'),'Round '+g.round);
}
function pause(){
 return sheet('Game paused','<div class="pairs">'+btn('close',ic('play')+' Resume','primary wide')+
 btn('guide',ic('book')+' How to play','sub wide')+btn('history',ic('log')+' Scores &amp; history','sub wide')+
 btn('sound',ic(data.sound?'sound':'mute')+' Sound &amp; feedback '+(data.sound?'on':'off'),'sub wide')+
 btn('home',ic('home')+' Save &amp; exit','sub wide')+'<a class="sub wide" href="../../">'+ic('back')+' All games</a></div>'+
 '<p class="hint">'+(canSave?'Every move is saved on this device.':'Storage unavailable. Closing this window may lose progress.')+'</p>',modes[g.mode]+' · '+boards[g.layout].name+' · Round '+g.round);
}
function confirmTurn(){
 return sheet('Leave plans unclaimed?','<p>A plan is ready. Another player may claim the higher reward first. You can still claim later if the game continues.</p>'+btn('plans '+availablePlans()[0],'Review plan','primary wide')+btn('commit','End without claiming','plain wide'),'Round '+g.round);
}
function notice(){return sheet('Council news',g.events.map(t=>'<p>'+h(t)+'</p>').join('')+btn('close','Continue','primary wide'),'Round '+g.round)}
function passScreen(){
 return '<div class="handoff"><div class="postcard">'+pic((g.turn+g.round)%6)+'<div class="eyebrow">Round '+g.round+' · Player '+(g.turn+1)+' of '+g.players.length+'</div><h2>Pass to '+h(g.players[g.turn].name)+'</h2><p>The board is hidden until you’re ready.</p>'+btn('reveal','Show my board '+ic('next'),'primary wide')+btn('home','Save &amp; exit','plain wide')+'</div></div>';
}
function result(){
 const list=G.standings(g),best=list[0],win=list.filter(v=>v.total===best.total&&v.complete===best.complete),alone=list.length===1;
 const title=alone?(data.records.every(v=>v.mode!=='solo'||v.detail!==data.records[0].detail||v.score<=best.total)?'Personal best!':'Neighborhood complete'):win.length>1?'Shared victory':best.i===0&&g.mode!=='pass'?'You won!':h(best.name)+' wins!';
 let trigger=g.players.find(G.finished);
 return '<div class="results"><div class="resultsHead"><div class="eyebrow">Final scores · '+g.round+' rounds</div>'+ic('trophy',44)+'<h2>'+title+'</h2><strong><span id="final">'+best.total+'</span> pts</strong><p>'+h(trigger.name)+(trigger.claims.every(Boolean)?' claimed all three plans.':trigger.refused>=3?' reached three refusals.':' filled the neighborhood.')+'</p></div><div class="resultsBody">'+
 list.map(v=>btn(v.i<0?'rival':'score '+v.i,'<div><b>'+h(v.name)+'</b><small>'+v.complete+' complete estate'+(v.complete===1?'':'s')+'</small></div><strong>'+v.total+' '+ic('next',18)+'</strong>','wide record')).join('')+
 '<p class="hint">Tap a score to inspect it. Completed estates break ties.</p>'+
 btn('history',ic('log')+' Review game','sub wide')+btn('again','Play again '+ic('next'),'primary wide')+btn('home','Main menu','plain wide')+'</div></div>';
}
function render(){
 document.body.dataset.screen=screen==='home'?'home':g.over?'over':g.pass?'pass':'game';
 const was=app.contains(document.activeElement)?document.activeElement.dataset.a:null,y=app.scrollTop;
 app.innerHTML=screen==='home'?home():g.over?result():g.pass?passScreen():game();
 app.scrollTop=y;afterDraw=false;fresh=null;
 if(keyboard&&was!=null&&!stack.length)refocus(was);
}
// The page is rebuilt after each move, so put keyboard focus back, or on the next thing to do.
function refocus(was){
 const free=[...app.querySelectorAll('button:not(:disabled)')],next=['.gap','.legal .tile','.pick','.foot .primary','.card','.num:not(.on)','.act.can','.primary'];
 const to=free.find(e=>e.dataset.a===was)||next.map(q=>free.find(e=>e.matches(q))).find(Boolean);
 to?.focus({preventScroll:true});
}
function changes(prior,cmd,args){
 const ids=b=>new Set(G.estates(b).filter(e=>e.size<=6).map(e=>e.r+'-'+e.l+'-'+e.end)),old=ids(prior.b),out={lots:new Set(),estate:new Set(),sound:'card'};
 for(const e of G.estates(d.b))if(e.size<=6&&!old.has(e.r+'-'+e.l+'-'+e.end))for(let c=e.l;c<=e.end;c++)out.estate.add(e.r+'-'+c);
 d.b.rows.forEach((row,r)=>row.forEach((v,c)=>{if(v&&!prior.b.rows[r][c])out.lots.add(r+'-'+c)}));
 d.b.parks.forEach((n,r)=>{if(n>prior.b.parks[r])out.park=r});
 out.pool=d.b.pools>prior.b.pools;
 // `pen` is the first stroke on the map and `after` the second at which the score marks follow it.
 const a=G.action(g,d),bonus=out.pool?'pool':out.park!=null?'park':'';
 if(cmd==='lot'){out.pen='write';out.after=.42;out.sound=bonus}
 if(cmd==='toggle')out.sound=bonus||'undo';
 if(cmd==='effect'){
  out.sound=a===5?'upgrade':'';
  if(a===0){out.fence=args.join('-');out.pen='fence';out.after=.34}
  if(a===4){out.pen='write';out.after=.42}
 }
 if(cmd==='worker')out.sound=args[1]?'worker':'tap';
 if(cmd==='claim'){out.claim=args[0];out.sound='claim'}
 if(cmd==='refuse')out.sound='refuse';
 if(cmd==='roundabout')out.sound='token';
 if(cmd==='skip')out.sound='tap';
 return out;
}
function doMove(cmd,...args){
 const prior=copy(d),before=G.score(g,d.b,publicBoards()).total,old=marks();
 if(!G.step(g,d,cmd,...args)){fx.play('refuse');toast('That move is unavailable.');return}
 const what=fresh=changes(prior,cmd,args),gain=G.score(g,d.b,publicBoards()).total-before;
 data.undo.push(prior);roundMode=plansOpen=false;clear();save();render();
 fx.lift();
 const after=what.after||0;
 if(what.pen)fx.playPen(what.pen,0);
 if(what.sound)fx.play(what.sound,after);
 if(what.estate.size){fx.playPen('highlight',after);fx.play('estate',after+.2)}
 if(!fx.reduced()&&!(cmd==='toggle'&&!d.used))ink(old,after+(what.estate.size?.4:0));
 fx.haptic(cmd==='claim'?'success':cmd==='refuse'?'error':['lot','effect'].includes(cmd)?'medium':'light');
 if(cmd==='claim')fx.banner('Plan '+letters[args[0]]+' claimed','+'+d.b.claims[args[0]]+' points');
 if(gain){
  const from=$('.sign .hit,.yard.cheer,.yard.fresh,.stamped')||$('.turn'),box=from.getBoundingClientRect();
  fx.floater((gain>0?'+':'−')+Math.abs(gain),{x:box.x+box.width/2,y:box.y+box.height/2},$('.scoreBadge'),gain<0);fx.bump($('.scoreBadge'));
 }
}
function nextTurn(){
 if(!G.commit(g,d))return;
 if(!g.turn)g.before=copy(g.players);
 data.undo=[];roundMode=plansOpen=false;clear();
 if(g.over){
  const best=G.standings(g)[0],p=g.mode==='pass'?best:G.score(g,g.players[0]);
  const detail=boards[g.layout].name+(g.mode==='solo'?(g.level?' · '+rivals[g.level].name:' · Best'):g.mode==='bots'?' · '+levels[g.skill]:' · '+g.players.length+' players');
  data.records.unshift({score:p.total,name:p.name,mode:g.mode,detail,date:Date.now()});d=null;
 }else d=G.draft(g);
 afterDraw=true;save();render();
 if(g.over){
  const list=G.standings(g),won=g.mode==='pass'||list.length===1||list.some(v=>v.i===0&&v.total===list[0].total&&v.complete===list[0].complete);
  app.scrollTop=0;fx.play(won?'win':'lose');fx.haptic(won?'success':'light');fx.countUp($('#final'),list[0].total);if(won)fx.confetti();
 }else fx.play('deal');
 if(!g.over&&g.events.length)push('notice');
 else if(g.mode==='bots'&&!g.over){
  const claims=g.players.slice(1).filter(b=>b.last.includes('Plan '));
  if(claims.length)toast(claims.map(b=>b.name).join(' & ')+' claimed a plan. Tap the bots’ score for details.');
 }
}
const screenLock=()=>typeof window.screen.orientation?.lock==='function';
function launch(mode){
 setup={count:2,names:[],level:0,skill:1,layout:0,variant:0,...copy(data.prefs),mode};
 if(!setup.count)setup.count=2;
 push('setup');
}
function selectPlan(i){
 const solved=G.solution(d.b,g.plans[i]);
 planPick=solved&&d.stage==='review'?solved.map(e=>e.id):[];push('plans',i);
}
document.addEventListener('input',e=>{if(e.target.dataset.name!=null)setup.names[+e.target.dataset.name]=e.target.value});
document.addEventListener('pointerdown',()=>keyboard=false,true);
document.addEventListener('keydown',e=>{keyboard=true;if(e.key==='Escape'){if(top())pop();else if(screen==='game'&&!g.over&&!g.pass)push('pause')}});
document.addEventListener('click',e=>{
 if(e.target.classList.contains('veil'))return pop();
 const button=e.target.closest('button[data-a]');if(!button||button.disabled)return;
 let [cmd,...args]=button.dataset.a.split(' '),[v,w]=args,i=Number(v),j=Number(w),numbers=args.map(Number);
 if(!['card','swap','lot','effect','worker','toggle','skip','refuse','claim','commit','finish','undo','start','replace','again','reveal','resume'].includes(cmd)){fx.play('tap');fx.haptic()}
 switch(cmd){
  case 'close':case 'understood':return pop();
  case 'sound':data.sound=!data.sound;fx.enable(data.sound);save();fx.play('tap');render();if(top())modal();return;
  case 'guide':case 'records':case 'rival':case 'pause':case 'history':return push(cmd);
  case 'zoom':if(top()==='zoom')return pop();return push(cmd,i);
  case 'score':return push(cmd,i);
  case 'new':return launch(g.mode);
  case 'setup':return launch(v);
  case 'set':{let y=$('.inside').scrollTop;setup[v]=v==='mode'?w:j;modal();$('.inside').scrollTop=y;return}
  case 'start':return g&&!g.over?push('replace'):start();
  case 'replace':return start();
  case 'again':setup=copy(data.prefs);return start();
  case 'home':screen='home';fx.clear();roundMode=plansOpen=false;clear();save();render();return;
  case 'resume':screen='game';afterDraw=true;fx.play('deal');render();return;
  case 'reveal':g.pass=false;fx.play('deal');save();afterDraw=true;render();return;
  case 'undo':plansOpen=false;if(roundMode)roundMode=false;else if(data.undo.length)d=data.undo.pop();fx.lift();fx.play('undo');fx.haptic();save();render();return;
  case 'fold':if(roomy.matches){data.foldPlans=!data.foldPlans;save()}else plansOpen=!plansOpen;render();return;
  case 'circle':case 'cancelCircle':plansOpen=false;roundMode=!roundMode;render();return;
  case 'card':return doMove(d.stage==='number'?'number':d.stage==='action'?'action':'give',i);
  case 'swap':{ // Solo: choose another number instead
   const last=data.undo.at(-1);
   if(last?.stage!=='number')return;
   d=data.undo.pop();return doMove('number',i);
  }
  case 'lot':{
   if(roundMode)return doMove('roundabout',i,j);
   if(d.stage==='build')return doMove('lot',i,j);
   let matches=G.effects(d.b,4).filter(x=>x[0]===i&&x[1]===j);
   if(matches.length===1)return doMove('effect',...matches[0]);
   return push('side',[i,j]);
  }
  case 'effect':case 'worker':case 'toggle':case 'skip':case 'refuse':return doMove(cmd,...numbers);
  case 'plans':return selectPlan(i);
  case 'choose':case 'auto':{
   let y=$('.inside').scrollTop;
   if(cmd==='auto')planPick=G.solution(d.b,g.plans[i]).map(e=>e.id);
   else planPick=planPick.includes(w)?planPick.filter(id=>id!==w):planPick.concat(w);
   modal();$('.inside').scrollTop=y;return;
  }
  case 'claim':return doMove('claim',i,planPick);
  case 'finish':return availablePlans().length?push('confirm'):nextTurn();
  case 'commit':return nextTurn();
 }
});
roomy.addEventListener('change',()=>{if(screen==='game')render()});
window.addEventListener('pagehide',save);
art.install();
// Android can turn the screen for you, but only in full screen. Elsewhere the page just asks.
const turn=$('#turnScreen');
if(matchMedia('(pointer:coarse)').matches&&screenLock()&&document.documentElement.requestFullscreen){
 turn.hidden=false;turn.onclick=()=>document.documentElement.requestFullscreen().then(()=>window.screen.orientation.lock('landscape')).catch(()=>{turn.hidden=true});
}
render();
