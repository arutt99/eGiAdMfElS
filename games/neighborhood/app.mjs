// The Neighborhood: screens, input, saves and the moments that dress them up. Rules live in engine.mjs.
import * as G from './engine.mjs';
import * as fx from './fx.mjs';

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
 plus:'M5 12h14M12 5v14',minus:'M5 12h14',help:'M9 9a3 3 0 1 1 4 3q-1 1-1 2m0 3v.1M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0',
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
let opener=null,g=data.g,d=data.d,screen='home',stack=[],setup=null,roundMode=false,planPick=[],tipTimer,afterDraw=false,fresh=null,keyboard=false;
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
const sheet=(title,content,tag='The Neighborhood')=>'<div class="veil"><section role="dialog" aria-modal="true" tabindex="-1" aria-label="'+h(title.replace(/&amp;/g,'&'))+'" class="sheet"><header><div><div class="eyebrow">'+tag+'</div><h2>'+title+'</h2></div>'+btn('close',ic('x'),'roundBtn','Close')+'</header><div class="inside">'+content+'</div></section></div>';
function modal(){
 if(!stack.length)return clear();
 let {page,i}=stack.at(-1);app.inert=true;
 layer.innerHTML=({setup:setupModal,guide:guide,records:records,pause:pause,score:()=>scoreModal(i),rival:rival,plans:()=>planModal(i),confirm:confirmTurn,history:historyModal,zoom:()=>zoom(i),side:()=>side(i),intro:intro,notice:notice,replace:replaceGame})[page]();
}
const sound=()=>btn('sound',ic(data.sound?'sound':'mute',20),'sound','Sound '+(data.sound?'on':'off'));
function home(){
 const has=g&&!g.over;
 return '<div class="home"><div class="cover" role="img" aria-label="The Neighborhood. A golden dog in a red convertible outside a sunny bungalow."></div><a class="shelf" href="../../" aria-label="Back to game shelf">'+ic('back',22)+'</a><section class="lobby"><div class="divider"><i>✦</i><span>'+(has?'Round '+g.round+' &nbsp; · &nbsp; '+modes[g.mode]:'A game of streets &amp; strategy')+'</span><i>✦</i></div>'+
 (has?btn('resume',ic('play')+' Resume game '+ic('next'),'primary wide heroBtn')+btn('new','New game','sub wide'):
 btn('setup solo',ic('home',23)+' Play solo '+ic('next',23),'primary wide heroBtn')+
 '<div class="row">'+btn('setup bots',ic('bot')+' Vs. bots','sub')+btn('setup pass',ic('people')+' Pass &amp; play','sub')+'</div>')+
 '<footer>'+btn('guide',ic('book',19)+' How to play')+btn('records',ic('trophy',19)+' Records')+sound()+'</footer>'+
 (!canSave?'<small>Storage unavailable. Keep this window open to play.</small>':'')+'</section></div>';
}
function options(k,values,labels=values){return '<div class="seg">'+values.map((v,i)=>btn('set '+k+' '+v,labels[i],setup[k]===v?'active':'','',false,setup[k]===v)).join('')+'</div>'}
function field(title,control,txt=''){return '<div class="field"><h4>'+title+'</h4>'+control+(txt?'<p class="hint">'+txt+'</p>':'')+'</div>'}
function setupModal(){
 const {mode,count,names,level,variant,layout,skill}=setup;
 const def=rivals[level],num=mode==='pass'?count:1;
 const body=field('Game mode',options('mode',['solo','bots','pass'],Object.values(modes)))+
 (mode==='solo'?field('Solo challenge',options('level',range(6),['Best','1','2','3','4','5']),
 !level?'Chase your highest score. The council can still take the first reward on plans.':'<b>'+def.name+'</b> · Level '+level+' of 5. Collects your leftover cards and races you for '+def.plans.split('').join(' &amp; ')+'.'):
 field(mode==='bots'?'Computer opponents':'Players on this phone',options('count',range(5).map(i=>i+2),range(5).map(i=>i+(mode==='bots'?1:2))))+
 (mode==='bots'?field('Bot difficulty',options('skill',[0,1,2],levels),'Each bot builds a separate neighborhood from the same three pairs you see.'):''))
 +field(num===1?'Your name':'Player names','<div class="names">'+range(num).map(i=>'<input autocomplete="off" data-name="'+i+'" aria-label="Player '+(i+1)+'" maxlength="14" placeholder="'+(mode==='pass'?'Player '+(i+1):'You')+'" value="'+h(names[i]||'')+'">').join('')+'</div>')+
 field('Neighborhood',options('layout',[0,1],['Classic','Blueprint']),layout?'8, 12 and 13 lots with different parks and estate prices.':'10, 11 and 12 lots. A good place to start.')+
 field('City plans',options('variant',[0,1,2],['Standard','Mixed','Advanced']),variant?'Includes roundabouts and special goals for parks, pools and more.':'Complete fenced groups of homes to earn bonus points.')+
 btn('start','Start game '+ic('next'),'primary wide');
 return sheet('New game',body,'Planning office');
}
function replaceGame(){return sheet('Start fresh?','<p>Starting a new game will replace your saved game from round '+g.round+'. Your finished scores will stay in Records.</p>'+btn('replace','Start new game','primary wide')+btn('close','Keep my game','plain wide'))}
function start(){
 let names=range(setup.mode==='solo'?1:setup.count).map(i=>setup.mode==='bots'&&i?botNames[i-1]:(setup.names[i]?.trim()||(setup.mode==='pass'?'Player '+(i+1):'You')));
 data.prefs=copy(setup);g=G.newGame({...copy(setup),names});g.before=copy(g.players);d=G.draft(g);data.undo=[];screen='game';roundMode=false;clear();fx.clear();afterDraw=true;save();render();app.scrollTop=0;fx.play('deal');
 if(!data.seen[g.mode]){data.seen[g.mode]=true;save();push('intro')}
}
function intro(){
 let solo=g.mode==='solo';
 return sheet('Your first turn','<div class="examples">'+g.offer.map((c,i)=>card(c,i,true)).join('')+'</div><ol><li>'+(solo?'Tap a card for its <b>number</b>. Take the <b>action</b> from either of the other two. The last card goes to '+(g.level?rivals[g.level].name:'the council')+'.':'Tap a <b>number and action pair</b>. Everyone chooses from these same three cards.')+'</li><li>Tap a highlighted house. Numbers must increase from left to right. Leave gaps for later.</li><li>Use the action or skip it. Fence in groups of 1–6 homes. Fill each group to score it.</li><li>Tap the plan tickets to see which groups earn bonuses. Claim a ready plan before ending a turn.</li></ol>'+btn('understood','Let’s build '+ic('next'),'primary wide')+btn('guide','Full rules','plain wide'),'Quick start');
}
function guide(){
 const section=(title,body)=>'<details><summary>'+title+'</summary>'+body+'</details>';
 return sheet('How to play','<p>Build three streets and score the most points. A good first move is a low number on the left, a high number on the right or an 8 near the middle.</p>'+
 section('One turn','<p><b>Solo</b> · Take a number from one card and an action from another. Give away the third, even if you skip the action.</p><p><b>Vs. bots or pass &amp; play</b> · Choose one whole card. The small Next label previews the action in that column next round. Everyone may use the same pair.</p><p>Place one number if you can. You can leave gaps and skip numbers. Numbers must strictly increase left to right on each street, even across a fence. Blue ovals are potential pools.</p><p>Actions are optional. Use Undo to change your mind before you end the turn. Tap a street name to zoom in. The number in a gold circle is the street’s current park score.</p>')+
 section('Six actions',acts.map((a,i)=>'<div class="actionLine">'+pic(i)+'<div><b>'+a+'</b><p>'+actsHelp[i]+'</p></div></div>').join(''))+
 section('Estates &amp; plans','<p>Street ends already have fences. A group between two consecutive fences becomes a completed estate when it has no empty lots. Only sizes 1–6 earn estate points. Tap your score to see prices.</p><p>A plan showing <b>2 · 3 · 4</b> needs three different finished estates of those sizes. Tap its ticket after your action. Choose which estates to lock, then claim the reward. Locked estates still score but cannot be divided or reused. You can wait, or claim multiple plans in a turn.</p><p>First finishers in the same round all earn the high reward. Later claims earn the lower value. Your score includes a preview of this turn.</p>')+
 section('Solo scoring','<p>In Best mode you play for a record. A council claim lowers the reward for a plan. One or two workers earn 1 point, three earn 4 and four or more earn 7.</p><p>In levels 1–5 your rival gets the leftover card every round. A fence ends a group. Other cards add homes, extensions add extra homes, and one or more upgrades multiply the whole group. The five most valuable groups score, plus card bonuses, worker rank and plans. Tap the rival’s score to see their rates and cards in order.</p><p>One plan check is hidden among the last 20 construction cards. The other two enter when the discard pile is shuffled. A check resolves before you play. Only your board can end a solo game.</p>')+
 section('Workers, permits &amp; ties','<p>You may shift by −2 to +2, staying within 0–17. Up to nine workers can be hired. Highest worker count earns 7 points, next distinct count 4, then 1. Zero earns none.</p><p>If none of the printed numbers fit, take a refusal or use a worker if available. A first refusal costs nothing. Two cost 3 points total and three cost 5. You can still claim plans.</p><p>The round ends the game when a player fills the board, claims all three plans or takes a third refusal. Highest total wins. More completed estates break ties, then players share victory.</p>')+
 section('Advanced play','<p>Mixed and Advanced allow up to two roundabouts. Put one on an empty lot to add two fences and start an independent run of numbers. One costs 3 points, two cost 8 in total. It replaces a lot and is never a house. You can add one before or after placing a number, even after a refusal.</p><p>Special plans may require a specific street, extensions, filled pools or progress on a track. The Blueprint neighborhood changes street lengths, pool positions and scoring. See the scorecard for its values.</p>')+
 btn('close','Got it','sub wide'),'Field guide');
}
function records(){
 const list=data.records;
 return sheet('Records',!list.length?'<div class="empty">'+ic('trophy',46)+'<h3>No scores yet</h3><p>Finish your first game to put it in the record book.</p></div>':'<div class="bigStat">'+ic('trophy',36)+'<b>'+Math.max(...list.map(r=>r.score))+'</b><span>Highest score · '+list.length+' games</span></div>'+list.slice(0,40).map(r=>'<div class="record"><div><b>'+h(r.name)+' · '+modes[r.mode]+'</b><small>'+h(r.detail)+' · '+new Date(r.date).toLocaleDateString()+'</small></div><strong>'+r.score+'</strong></div>').join(''),'Local record book');
}
function house(r,c){
 let style=(r*2+c*7+Math.floor(c/4))%5;
 const [roof,shadow,wall,door]=[['#e46438','#9b3a29','#fff2c4','#138383'],['#40898b','#255467','#ffebc8','#dd5128'],['#edac32','#aa6329','#fff9da','#ca522f'],['#dc624e','#9a3932','#ffe1a1','#365f63'],['#3d7887','#1a5361','#f7c988','#b9311c']][style];
 return '<svg class="house" viewBox="0 0 54 50" aria-hidden="true"><ellipse cx="28" cy="43" rx="26" ry="5" fill="#154e3c" opacity=".24"/><path fill="#935439" d="M36 6h8v13h-8z"/><path fill="#f6ebc6" d="M35 5h10v4H35z"/><path fill="'+wall+'" d="M5 21h44v22H5z"/><path fill="#5d3b26" opacity=".32" d="M5 20h44v7H5z"/><path fill="'+roof+'" d="M1 23 10 9h33l10 14z"/><path fill="'+shadow+'" d="M1 22h52v3H1zm13-10h24l3 3H11z"/><path fill="'+wall+'" d="M6 23 19 10l13 13v20H6z"/><path stroke="'+shadow+'" stroke-width="5" fill="none" d="M2 24 19 8l17 16"/><path stroke="'+roof+'" stroke-width="4" fill="none" d="M2 21 19 5l17 16"/><path fill="'+door+'" d="M14 26h10v17H14z"/><circle cx="21" cy="35" r="1" fill="#ffdb4b"/><path fill="#265e68" d="M30 28h15v10H30zM16 18h6v4h-6z"/><path stroke="#fff3c9" stroke-width="1.5" d="M29 33h17m-9-6v12"/><path fill="#206243" d="M0 43q1-13 11-5l2 5m15 0q5-9 10-4 8-10 15 4"/><path fill="#50933d" d="M0 41q4-11 10-3zm40-2q7-10 12 2z"/><path fill="#fff1b6" d="M12 43h14l5 6H9z"/></svg>';
}

function street(b,r,live=true){
 const row=b.rows[r],z=boards[b.layout],focus=live&&!roundMode?d.stage:'',a=live?G.action(g,d):null,lay=focus==='build',eff=focus==='effect',cut=eff&&a===0,ext=eff&&a===4;
 const opts=eff?G.effects(b,a).filter(x=>x[0]===r):[];
 const badge='<div class="streetTop">'+btn('zoom '+r,'<b>'+streets[r]+'</b>'+ic('zoom',15),'streetName','Enlarge '+streets[r],!live)+'<i class="dash"></i><span class="parks">'+ic('tree',16)+z.parks[r].map((n,i)=>'<em class="'+(live&&fresh?.park===r&&b.parks[r]===i?'bump ':'')+(b.parks[r]===i?'current':b.parks[r]>i?'done':'')+'">'+(b.parks[r]>i?'✓':n)+'</em>').join('')+'</span></div>';
 let grid=row.map((v,c)=>{
  const active=live&&(roundMode?!v:lay?G.playable(row,c,G.number(g,d)):ext?opts.some(x=>x[1]===c):false);
  const at=r+'-'+c,isNew=live&&fresh?.lots.has(at),mine=live&&[d.placed,d.extra].some(loc=>loc&&loc[0]===r&&loc[1]===c);
  const pool=G.pond(b,r,c)&&(!v||v.pool);
  const title=streets[r]+' lot '+(c+1)+(v?v.circle?', roundabout':', number '+v.n+(v.ext?' B':''):', vacant')+(pool?', pool site':'');
  let tile='<div class="yard '+(active?'legal ':'')+(v?'occupied ':'')+(mine?'mine ':'')+(isNew?'fresh ':'')+(live&&fresh?.estate.has(at)?'cheer ':'')+(live&&fresh?.fence===at?'newFence ':'')+(v?.lock?'locked ':'')+(b.fences[r][c]?'fenced ':'')+(v?.circle?'traffic':'')+'">';
  if(cut&&opts.some(x=>x[1]===c))tile+=btn('effect '+r+' '+c,ic('plus',15),'gap','Fence after lot '+c+' on '+streets[r]);
  if(v?.circle)tile+='<div class="island">'+ic('circle',22)+'</div>';
  else tile+=btn('lot '+r+' '+c,
  (pool?'<span class="pond '+(v?'built':'')+(isNew&&fresh.pool?' splash':'')+'">'+(v?'✓':'')+'</span>':'<span class="shrub"></span>')+
  house(r,c)+(v?'<span class="number">'+v.n+(v.ext?'<sup>B</sup>':'')+'</span>':active?'<span class="plus">'+ic(roundMode?'circle':'plus',17)+'</span>':'')+
  (v?.lock?'<em class="seal">'+v.lock+'</em>':''),'tile',title,!active);
  return tile+'</div>';
 }).join('');
 return '<div class="street '+(b.layout?'blue':'')+'">'+badge+'<div class="lots '+(cut?'cut ':'')+(live&&(roundMode||lay||ext)?'placing':'')+'">'+grid+'</div></div>';
}
function zoom(i){
 return sheet(streets[i],'<p><span class="swipe">Swipe sideways to see the whole street. </span>Bright lots and fence markers are playable.</p><div class="magnify">'+street(d.b,i)+'</div><p>'+instruction()[1]+'</p>'+btn('close','Back to the board','sub wide'),'Street view');
}
function tickets(){
 return '<div class="tickets">'+g.plans.map((p,i)=>{
  let claimed=d.b.claims[i],ready=!claimed&&G.solution(d.b,p),special=p.edge?'Ends':p.row!=null?['Palm','Cedar','Sunset'][p.row]:p.circles?'Same st.':p.pool&&p.ext?'Pool + B':p.pool?'Pools':p.ext?p.ext+'B each':'';
  const middle=p.track?G.short[p.track]:p.edge?'6 ends':p.sizes.map(v=>'<span>'+v+'</span>').join('');
  return btn('plans '+i,'<div><i>'+letters[i]+'</i><small>'+(claimed?'Claimed':ready?'Ready':special||'Plan')+'</small><b>'+(claimed?ic('check',13):'')+(claimed||G.worth(g,i))+'</b></div><strong class="'+(p.track?'trackGoal':'')+'">'+middle+'</strong>','ticket t'+i+((claimed?' stamp':ready?' available':'')+(fresh?.claim===i?' stamped':'')),'Plan '+letters[i]+'. '+G.describe(p)+' '+(claimed?'Claimed':G.worth(g,i)+' points'))
 }).join('')+'</div>';
}
function card(c,i,example=false){
 let solo=g.mode==='solo',s=d.stage,role=example?'':d.ni===i?(solo?'Number':'Selected'):d.ai===i?'Action':d.gi===i?(g.level?rivals[g.level].name:'Discard'):'';
 let canPick=example?false:s==='number'?G.combos(g,d,i).length:s==='action'?G.combos(g,d,d.ni).some(x=>x.j===i):s==='give';
 return btn('card '+i,'<div class="picture">'+pic(c.a)+'<b class="digit">'+c.n+'</b>'+(role?'<span class="role">'+role+'</span>':'')+'</div><div class="caption">'+acts[c.a]+(!solo?'<small><span class="nextWord">Next · </span>'+acts[c.next]+'</small>':'')+'</div>',
 'card '+(role?(d.gi===i?'gift':'chosen'):'')+(!canPick&&!example&&!role?' dim':'')+(afterDraw?' dealt':''),c.n+' '+acts[c.a]+(role?' '+role:''),!canPick||roundMode);
}
function instruction(){
 const s=d.stage,a=G.action(g,d),b=d.b,solo=g.mode==='solo',n=G.number(g,d);
 if(roundMode)return ['Pick an empty lot','Reset the numbering here. Total penalty −'+G.circle[b.circles+1]+'.'];
 if(s==='number'){
  if(G.canRefuse(g,d))return ['No printed number fits',g.offer.some((_,i)=>G.combos(g,d,i).length)?'Try a worker or take a refusal.':'Take a permit refusal to continue.'];
  return solo?['Pick a house number','Then use a different card for its action.']:['Choose a pair','Use one card for both number and action.'];
 }
 if(s==='give')return ['Choose a card to give away','The other two return to your discard pile.'];
 if(s==='action')return ['Pick an action for '+g.offer[d.ni].n,'The remaining card goes to '+(g.level?rivals[g.level].name:'the council')+'.'];
 if(s==='build'&&a===3&&b.workers>=9)return ['Place '+n+' on a bright lot','All nine workers are already hired.'];
 if(s==='build')return ['Place '+n+' on a bright lot',['Then add a fence on any street.','Add a park to this street if there’s room.','A blue pool site earns a pool.','Choose an adjustment, then tap a lot.','Then copy a number to the lot next door.','Then boost an estate size.'][a]];
 if(s==='effect')return a===0?['Tap a fence marker','Choose any + between lots on any street.']:a===4?['Choose a neighboring lot','Copy a number here. Penalty becomes −'+G.extension[b.extensions+1]+'.']:['Upgrade an estate size','Increase the price of every estate of this size.'];
 let ready=availablePlans();
 let line=d.notes.join(' · ');
 if(!d.used&&d.placed)line+=a===2?' · No pool':a===1?' · No park':' · Action skipped';
 return [ready.length?'Plan '+ready.map(i=>letters[i]).join(' & ')+' ready':d.placed?'Review your turn':'Permit refused',line];
}
function availablePlans(){return [0,1,2].filter(i=>!d.b.claims[i]&&G.solution(d.b,g.plans[i]))}
function controls(){
 let a=G.action(g,d),b=d.b,s=d.stage,hand='<div class="hand">'+g.offer.map((c,i)=>card(c,i)).join('')+'</div>',foot='',end=false;
 if(roundMode)foot=btn('cancelCircle','Cancel','sub');
 else if(s==='number'&&G.canRefuse(g,d))foot=btn('refuse','Take refusal '+(b.refused+1)+' / 3','primary');
 else if(s==='effect'){
  if(a===5)hand='<div class="upgradeGrid">'+b.up.map((v,i)=>{
   const row=boards[b.layout].prices[i];
   return btn('effect '+i,ic('home',16)+'<strong>'+ (i+1)+'</strong><small>'+row[v]+(row[v+1]?' → '+row[v+1]:' max')+'</small>','pick','Upgrade estates of size '+(i+1),!row[v+1]);
  }).join('')+'</div>';
  foot=btn('skip','Skip action','sub');
 }else if(s==='build'&&a===3&&b.workers<9){
  hand='<div class="workerGrid">'+[-2,-1,0,1,2].map(v=>{
   let n=g.offer[d.ni].n+v;
   return btn('worker '+v+' 1','<strong>'+n+'</strong><small>'+(v>0?'+':'')+v+'</small>','pick '+(d.hire&&d.delta===v?'active':''),'Hire worker for '+n,!G.sites(b,n).length)
  }).join('')+'</div>';
  foot=btn('worker 0 0',(d.hire?'Skip worker':'✓ No worker')+' · '+g.offer[d.ni].n,'sub','',!G.sites(b,g.offer[d.ni].n).length);
 }else if(s==='review'){
  end=true;let ready=availablePlans();
  if(ready.length)foot+=btn('plans '+ready[0],'Claim '+letters[ready[0]],'gold');
  else if(d.toggle)foot+=btn('toggle',(d.used?'Skip ':'Add ')+acts[a],'sub');
  foot+=btn('finish',(G.finished(b)?'Finish':'End turn')+ic('next',18),'primary');
 }
 if(!foot)foot='<span class="status"><b>'+b.rows.flat().filter(Boolean).length+'</b> / 33 lots <i></i> <b>'+b.refused+'</b> / 3 refusals</span>';
 const inst=instruction();
 return '<div class="tray"><div class="guide" aria-live="polite"><div><h3>'+inst[0]+'</h3><p>'+h(inst[1])+'</p></div>'+btn('guide',ic('help',23),'','How to play')+'</div>'+hand+'<div class="foot '+(end?'review':'')+'">'+btn('undo',ic('undo',20),'tool','Undo',!data.undo.length&&!roundMode)+foot+(g.variant&&b.circles<2&&!roundMode?btn('circle',ic('circle',23),'tool','Add roundabout'):'')+'</div></div>';
}
function game(){
 const solo=g.mode==='solo',b=d.b,me=G.score(g,b,publicBoards()),rival=solo?G.rivalScore(g,b):null;
 const peer=solo?(g.level?h(rival.name)+' <b>'+rival.total+'</b>':'Council '+ic('log',16)):(g.mode==='bots'?ic('bot',18)+'<span>Best</span> <b>'+Math.max(...g.players.slice(1).map(p=>G.score(g,p).total))+'</b>':ic('people',18)+' Table');
 return '<div class="game"><div class="bar">'+btn('pause',ic('menu',23),'navIcon','Game menu')+'<div class="round">Round <b>'+g.round+'</b></div>'+
 btn('score '+g.turn,'<span>'+h(b.name)+'</span> '+ic('star',15)+'<b>'+me.total+'</b>','scoreBadge','Your scorecard')+
 btn(solo?'rival':'history',peer,'peer',solo?(g.level?rival.name+' has '+rival.total+' points':'Council cards'):g.mode==='bots'?'Scores of the bots':'Scores around the table')+'</div>'+tickets()+'<div class="streets">'+[0,1,2].map(r=>street(b,r)).join('')+'</div>'+controls()+'</div>';
}
function planModal(i){
 const p=g.plans[i],b=d.b,won=b.claims[i],options=G.eligible(b,p),sol=G.solution(b,p),valid=G.solution(b,p,planPick),need=p.sizes.length,remaining=need-planPick.length;
 let info='';
 if(!won&&p.track)info='<div class="bigStat"><b>'+G.trackCount(b,p.track)+' / '+p.target+'</b><span>Progress</span></div>';
 if(!won&&!p.track){
  info='<div class="sizes">'+p.sizes.map(v=>'<strong>'+v+'</strong>').join('')+'</div><p class="hint">'+(sol?(d.stage!=='review'?'Finish your action to claim this plan.':'Choose the estates to lock. They keep scoring, but cannot be split or used again.'):'Each number is the size of one finished, fenced estate. Each estate may be used only once.')+'</p>';
  info+=options.map(e=>btn('choose '+i+' '+e.id,'<b>'+e.size+'</b><span>'+streets[e.r]+' · '+(e.l===e.end?'lot '+(e.l+1):'lots '+(e.l+1)+'–'+(e.end+1))+'</span>'+(planPick.includes(e.id)?ic('check'):ic('plus')),'choice '+(planPick.includes(e.id)?'selected':''),'',!sol||d.stage!=='review'||!planPick.includes(e.id)&&!G.solution(b,p,planPick.concat(e.id)))).join('');
 }
 const action=won?'<div class="bigStat">'+ic('check',32)+'<b>+'+won+'</b><span>Claimed</span></div>':sol&&d.stage==='review'?btn('claim '+i,'Claim '+letters[i]+' · +'+G.worth(g,i),'primary wide',null,!valid||remaining>0)+(need?btn('auto '+i,'Select matching estates','plain wide'):''):sol?'<p><b>Ready after your action.</b></p>':(!options.length&&!p.track?'<p>No matching estates yet.</p>':'');
 return sheet('City plan '+letters[i],'<div class="award"><span class="'+(g.taken[i]?'crossed':'')+'">First <b>'+p.hi+'</b></span><span>Later <b>'+p.lo+'</b></span></div><p>'+G.describe(p)+'</p>'+info+action,'Planning office');
}
function side(i){
 const [r,c]=i;
 return sheet('Copy which number?',G.effects(d.b,4).filter(x=>x[0]===r&&x[1]===c).map(x=>btn('effect '+x.join(' '),'Copy '+d.b.rows[r][x[2]].n+' from the '+(x[2]<c?'left':'right'),'sub wide')).join(''),streets[r]);
}
function breakdown(labels,values){return '<div class="ledger">'+labels.map((label,i)=>'<div><span>'+label+'</span><b>'+values[i]+'</b></div>').join('')+'<div><b>Total</b><b>'+sum(values)+'</b></div></div>'}
function track(name,values,n){return '<div class="track"><h4>'+name+'</h4><div>'+values.map((v,i)=>'<span class="'+(i===n?'current':i<n?'past':'')+'">'+v+'</span>').join('')+'</div></div>'}
function publicBoards(){
 if(g.over||g.mode!=='pass'||g.turn===0)return g.players;
 return g.before;
}
function scoreModal(i){
 let b=i===g.turn&&!g.over?d.b:publicBoards()[i],s=G.score(g,b,publicBoards()),z=boards[b.layout];
 return sheet(h(b.name)+' · '+s.total+' pts',breakdown(['City plans · '+b.claims.join(' / '),'Parks','Pools · '+b.pools,'Workers · '+b.workers,'Estates · '+s.complete,'Extensions · '+b.extensions,'Refusals · '+b.refused,'Roundabouts · '+b.circles],s.points)+
 '<h3>Estate prices</h3><p class="hint">The highlighted value is the current price. Complete groups of more than six score zero.</p>'+
 z.prices.map((p,j)=>track('Size '+(j+1)+' · '+s.counts[j]+' × '+s.rates[j]+' = '+s.counts[j]*s.rates[j],p,b.up[j])).join('')+
 '<h3>Point tracks</h3>'+streets.map((v,r)=>track(v+' parks',z.parks[r],b.parks[r])).join('')+
 track('Pools',G.pool,b.pools)+track('Extension penalty',G.extension,b.extensions)+track('Refusal penalty',G.refusal,b.refused)+(g.variant?track('Roundabout penalty',G.circle,b.circles):'')+
 '<h3>Neighborhood</h3><div class="mini">'+[0,1,2].map(r=>street(b,r,false)).join('')+'</div>'+btn('close','Done','sub wide'),z.name+' · '+(g.over?'Final score':i===g.turn?'Live score':'Last full round'));
}
function rival(){
 let s=G.rivalScore(g,g.over?g.players[0]:d.b),def=rivals[g.level];
 return sheet(g.level?def.name+' · '+s.total+' pts':'The council',
 (g.level?breakdown(['Plans · '+g.rivalClaims.join(' / '),'Parks','Pools','Workers + rank','Best five estates','Fences'],s.points)+
 '<h3>Card values</h3><div class="rates">'+acts.map((v,i)=>'<div>'+pic(i)+'<span>'+v+' × '+s.counts[i]+'<small>'+[def.rates[i]+' pts each',def.rates[i]+' pts each',def.rates[i]+' pts each',def.rates[i]+' + rank',def.rates[i]+' homes','×'+def.rates[i]+' estate'][i]+'</small></span></div>').join('')+'</div>'+
 '<p>Competes for '+def.plans.split('').join(' &amp; ')+'. Each fence ends a group. Each upgrade makes the entire group worth ×'+def.rates[5]+' once.</p><h3>Estates</h3><p>'+ (s.sets.map((v,i)=>(i<5?'':'<s>')+v.n+' × '+v.x+' = '+v.score+(i<5?'':'</s>')).join(' &nbsp; · &nbsp; ')||'No groups yet.')+'</p>':
 '<p>The council takes one card each turn and scores no points. It competes for all three plans. Keep building to beat your personal best.</p><p>1–2 workers earn 1 point, 3 earn 4 and 4 or more earn 7.</p>')+
 '<h3>Cards given · '+g.gifts.length+'</h3><div class="giftList">'+g.gifts.map((c,i)=>'<span class="'+(c.a===0?'dividerCard':'')+'">'+pic(c.a)+'<small>'+(i+1)+' · '+acts[c.a]+'</small></span>').join('')+'</div>'+(!g.over&&d.gi>=0?'<p>Next gift · <b>'+acts[g.offer[d.gi].a]+'</b>. This appears in the tally after your turn.</p>':'')+btn('close','Done','sub wide'),'Solo · '+(g.level?'Level '+g.level:'Personal best'));
}
function historyModal(){
 let list=publicBoards();
 return sheet('Around the block','<p>Tap a name for scores and streets. The table shows the last completed round.</p>'+list.map((b,i)=>btn('score '+i,'<span>'+h(b.name)+'</span><b>'+G.score(g,b,list).total+' pts '+ic('next',15)+'</b>','record wide')).join('')+
 (g.mode==='solo'?btn('rival',g.level?rivals[g.level].name:'Council cards','sub wide'):'')+
 '<h3>Turn history</h3>'+(g.history.length?g.history.map((turn,i)=>'<div class="log"><h4>Round '+(i+1)+'</h4>'+turn.map((msg,j)=>'<p><b>'+h(list[j].name)+'</b> &nbsp;'+h(msg)+'</p>').join('')+'</div>').reverse().join(''):'<p>Finish a round to see the moves here.</p>'),'Round '+g.round);
}
function pause(){
 return sheet('Game paused','<p>'+modes[g.mode]+' · '+boards[g.layout].name+' · Round '+g.round+'</p>'+btn('close',ic('play')+' Resume','primary wide')+
 btn('guide',ic('book')+' How to play','sub wide')+btn('history',ic('log')+' Scores &amp; history','sub wide')+
 btn('sound',ic(data.sound?'sound':'mute')+' Sound &amp; feedback '+(data.sound?'on':'off'),'sub wide')+
 btn('home',ic('home')+' Save &amp; exit','sub wide')+'<a class="plain wide" href="../../">All games</a>'+
 '<p class="hint">'+(canSave?'Every move is saved on this device.':'Storage unavailable. Closing this window may lose progress.')+'</p>','The Neighborhood');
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
 const was=app.contains(document.activeElement)?document.activeElement.dataset.a:null,y=app.scrollTop;
 app.innerHTML=screen==='home'?home():g.over?result():g.pass?passScreen():game();
 app.scrollTop=y;afterDraw=false;fresh=null;
 if(keyboard&&was!=null&&!stack.length)refocus(was);
}
// The page is rebuilt after each move, so put keyboard focus back, or on the next thing to do.
function refocus(was){
 const free=[...app.querySelectorAll('button:not(:disabled)')],next=['.gap','.legal .tile','.pick','.foot .primary','.card','.primary'];
 const to=free.find(e=>e.dataset.a===was)||next.map(q=>free.find(e=>e.matches(q))).find(Boolean);
 to?.focus({preventScroll:true});
}
const sounds=['fence','park','pool','worker','extend','upgrade'];
function changes(prior,cmd,args){
 const ids=b=>new Set(G.estates(b).filter(e=>e.size<=6).map(e=>e.r+'-'+e.l+'-'+e.end)),old=ids(prior.b),out={lots:new Set(),estate:new Set(),sound:'card'};
 for(const e of G.estates(d.b))if(e.size<=6&&!old.has(e.r+'-'+e.l+'-'+e.end))for(let c=e.l;c<=e.end;c++)out.estate.add(e.r+'-'+c);
 d.b.rows.forEach((row,r)=>row.forEach((v,c)=>{if(v&&!prior.b.rows[r][c])out.lots.add(r+'-'+c)}));
 d.b.parks.forEach((n,r)=>{if(n>prior.b.parks[r])out.park=r});
 out.pool=d.b.pools>prior.b.pools;
 if(cmd==='lot')out.sound=out.pool?'pool':out.park!=null?'park':'build';
 if(cmd==='toggle')out.sound=out.pool?'pool':out.park!=null?'park':'undo';
 if(cmd==='effect'){out.sound=sounds[G.action(g,d)];if(out.sound==='fence')out.fence=args.join('-')}
 if(cmd==='worker')out.sound=args[1]?'worker':'tap';
 if(cmd==='claim'){out.claim=args[0];out.sound='claim'}
 if(cmd==='refuse')out.sound='refuse';
 if(cmd==='roundabout')out.sound='extend';
 if(cmd==='skip')out.sound='tap';
 return out;
}
function doMove(cmd,...args){
 const prior=copy(d),before=G.score(g,d.b,publicBoards()).total;
 if(!G.step(g,d,cmd,...args)){fx.play('refuse');toast('That move is unavailable.');return}
 const what=fresh=changes(prior,cmd,args),gain=G.score(g,d.b,publicBoards()).total-before;
 data.undo.push(prior);roundMode=false;clear();save();render();
 fx.play(what.sound);if(what.estate.size)fx.play('estate');
 fx.haptic(cmd==='claim'?'success':cmd==='refuse'?'error':['lot','effect'].includes(cmd)?'medium':'light');
 if(cmd==='claim')fx.banner('Plan '+letters[args[0]]+' claimed','+'+d.b.claims[args[0]]+' points');
 if(gain){
  const from=$('.yard.cheer,.yard.fresh,.streetTop .bump,.ticket.stamped')||$('.tray'),box=from.getBoundingClientRect();
  fx.floater((gain>0?'+':'−')+Math.abs(gain),{x:box.x+box.width/2,y:box.y+box.height/2},$('.scoreBadge'),gain<0);fx.bump($('.scoreBadge'));
 }
}
function nextTurn(){
 if(!G.commit(g,d))return;
 if(!g.turn)g.before=copy(g.players);
 data.undo=[];roundMode=false;clear();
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
 if(!['card','lot','effect','worker','toggle','skip','refuse','claim','commit','finish','undo','start','replace','again','reveal','resume'].includes(cmd)){fx.play('tap');fx.haptic()}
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
  case 'home':screen='home';fx.clear();roundMode=false;clear();save();render();return;
  case 'resume':screen='game';afterDraw=true;fx.play('deal');render();return;
  case 'reveal':g.pass=false;fx.play('deal');save();afterDraw=true;render();return;
  case 'undo':if(roundMode)roundMode=false;else if(data.undo.length)d=data.undo.pop();fx.play('undo');fx.haptic();save();render();return;
  case 'circle':case 'cancelCircle':roundMode=!roundMode;render();return;
  case 'card':return doMove(d.stage==='number'?'number':d.stage==='action'?'action':'give',i);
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
window.addEventListener('pagehide',save);
render();
