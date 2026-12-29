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
 let sz=game.m+'-'+me+'-'+w+'-'+h;
 if(scene!==sz){
  scene=sz;
  let mat=$('mat');
  mat.style.cssText=`width:${port?bh:bw}px;height:${port?bw:bh}px;transform:translate(-50%,-50%) rotate(${(port?-90:0)+me*180}deg);background-image:url(${asset('map-'+game.m)})`;
  mat.innerHTML=terrainArt(game.m)
 }
}
function terrainArt(m){
 const b=maps[m],path=(d,width,color,attr='')=>`<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" ${attr}/>`;
 let out='',trail='';
 if(m===0){
  let stream='M493 -12 Q510 54 497 117 T501 241 Q513 304 496 365 T502 507 T492 630';
  for(let [w,c] of [[129,'#507629'],[120,'#f6d58c'],[110,'#157d98'],[103,'#39d2e2'],[89,'#23b7db'],[65,'#1ba8d6']])out+=path(stream,w,c);
  for(let t=0;t<71;t++)out+=path(`M${458+(t*29)%79} ${(t*59)%618}q-4 8 0 14`,t%3+1,'#cbffff','opacity=".48" stroke-linecap="round"')
  for(let y of [100,300,500]){
   out+=`<g transform="translate(500,${y})"><rect x="-78" y="-46" width="156" height="102" rx="7" fill="#092b41" opacity=".4"/>`
   for(let j=-4;j<5;j++)out+=`<rect x="${j*17-8}" y="-45" width="16.5" height="90" rx="3" fill="${j%2?'#df9650':'#fac077'}" stroke="#893f25" stroke-width="2"/>`
   for(let i of [-1,1])out+=`<rect x="-84" y="${i*46-6}" width="168" height="13" rx="6" fill="#ab582b" stroke="#653b1a" stroke-width="3"/><path d="M-80 ${i*46-3}h160" stroke="#ffdd94" stroke-width="4"/>`
   out+='</g>'
  }
 }else if(m===1){
  for(let i=0;i<6;i++)out+=path(`M-15 ${250+i*20}Q240 ${230+i*20} 480 ${250+i*20}T1015 ${250+i*20}`,21,['#ff7888','#ffb455','#ffe159','#57db9a','#4eb5ff','#a783fa'][i],'opacity=".66"')
 }else if(m===2){
  for(let [x,y] of [[710,175],[290,425]])out+=`<g transform="translate(${x},${y})"><path d="M-180 -58Q-190 -107 -120 -77L-45 -88 20 -62Q122 -108 170 -73L177 52 75 93 2 63-121 95-173 45Z" fill="#e44a19" stroke="#511d23" stroke-width="10"/><path d="M-160 -36L-117 -53 -45 -60 14 -40 110 -66 145 -42 146 33 75 61 0 41 -101 67 -144 31Z" fill="#ffac19" stroke="#ff7720" stroke-width="16"/><path d="M-146 16l56 12 46-36 33 18 38-5 49 32 51-46" stroke="#fff17d" stroke-width="9" fill="none"/></g>`
 }else if(m===7)out+=path('M500 0V600',60,'#42d8ff','opacity=".18"')+path('M500 0V600',19,'#40dfff','opacity=".68"')+path('M500 0V600',5,'white')
 const palettes=[['#81502b','#edb669','#ffe3a5'],['#564e99','#d8c8ff','#fffaff'],['#371922','#ae603c','#ffc886'],['#15263f','#7c7088','#c6bfd6'],['#583521','#8e4e30','#e99c53'],['#844121','#c7773b','#ffe0a9'],['#146eab','#81ecff','#fff'],['#101438','#8264c7','#61faff']];
 let [edge,mid,light]=palettes[m];
 for(let [a,c] of b.edges){
  let [x,y]=b.xy[a],[u,v]=b.xy[c],z=((a+c)%2?1:-1);
  let bend=[10,26,6,18,13,4,14,0][m]*z;
  if(m===1&&y===v)bend=y<300?-30:30;
  if(m===1&&y!==v)bend=(x+u<1000?-1:1)*19;
  if(m===3&&[tag(a)+tag(c),tag(c)+tag(a)].some(pair=>['BG','KP'].includes(pair)))bend=(Math.sign(u-x)*(y>300?-28:28));
  let len=Math.hypot(v-y,u-x);
  let d=`M${x} ${y} Q${(x+u)/2+bend*(y-v)/len} ${(y+v)/2+bend*(u-x)/len} ${u} ${v}`;
  trail+=path(d,35,'#12112b','opacity=".27" transform="translate(0 4)"')+path(d,31,edge)+path(d,26,mid);
  if([2,3,4,5].includes(m))trail+=path(d,m===4?29:21,light,`stroke-dasharray="${m===4?'12 4':'16 3'}"`);
  else trail+=path(d,19,light)+path(d,m===7?11:3,mid,'stroke-dasharray="5 11" stroke-linecap="round"')
 }
 out+=trail;
 if(m===4)for(let [x,y] of b.xy)out+=`<circle cx="${x}" cy="${y}" r="62" fill="#ffc67a" stroke="#ffecbf" stroke-width="7"/><circle cx="${x}" cy="${y}" r="52" fill="#88b73f"/>`;
 return `<svg viewBox="0 0 1000 600" preserveAspectRatio="none">${out}</svg>`
}
function pos(x,y){
 x=x/10;y=y/6;if(me){x=100-x;y=100-y}
 return `left:${port?y:x}%;top:${port?100-x:y}%`
}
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
  let v=peek(s,i),p=owner(s,i),n=v&7,fort=b.home[i],count=s.st[i].length,spec=b.special.includes(i);
  let ok=places.some(a=>(pushing<0?a.j:a.to)===i),special=spec&&s.m!==6;
  let classes=['base',v>=0?'full '+team(p):fort>=0?'castle '+team(fort):'empty',special?'special':'',b.limit[i]?'gate':'',ok?'ok':'',r?.need.includes(i)?'outline':'',pushing===i||s.q[0]?.i===i?'source':'',hint&&(hint.to??hint.j)===i?'hint':'',last===i?'recent':''].join(' ');
  let label=(v>=0?names(p)+' '+toys[n][0]+' '+rank(n)+', '+count+' deep':fort>=0?side(fort)+' fort':special?b.feature+' base':'Base')+' '+tag(i);
  return `<button class="${classes}" data-i="${i}" aria-label="${label}" style="${pos(x,y)}">
  ${v>=0?`<span class="disc">${pic('toy-'+n,'unit')}<b class="power">${rank(n)}</b>${count>1?`<small class="depth" title="Stack of ${count}">${count}</small>`:''}</span>`:
   fort>=0?`${pic('fort-'+fort,'fort')}<small class="hq">HQ</small>`:
   `<span class="pad">${ic(special?b.icon:b.limit[i]?'lock':'plus')}</span>`}
   ${b.limit[i]?`<span class="gateTag">${b.limit[i].split('').join('·')}</span>`:special&&v>=0?`<small class="specTag">${ic(b.icon)}</small>`:''}
   ${last===i&&v>=0?'<span class="spark"></span>':''}</button>`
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
   <div class="stock"><span>${ic('hand')}${s.h[p].length}</span><span>${ic('deck')}${s.d[p].length}</span></div>
   </div></button>
   ${i===0?`<button class="railBtn" data-act="terrain">${ic(b.icon)}<span>${b.feature}</span></button>`:`<button class="railBtn" data-act="history">${ic('deck')}<span>Discards</span></button>`}`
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
 }).join('')||(s.end?'':`<span class="nohand">${s.d[me].length?'Draw to refill your hand':'Hand empty'}</span>`);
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
 $('popup').close();pModal='';schedule()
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
 <div class="gallery">${maps.map((x,i)=>`<button data-map="${i}" class="${i===m?'on':''}" aria-pressed="${i===m}"><img alt="" src="${asset('map-'+i)}"><small>${coin}${x.goal}</small><span>${x.name}</span></button>`).join('')}</div>
 ${terrainNote(b)}
 <div class="opts"><label>Your team</label>${picker('side',['Blue','Red'],color)}
 <label>Bolt’s skill</label>${picker('level',levels,lv)}
 <label>First move</label>${picker('first',['Random','You','Bolt'],first)}</div>
 </div><div class="dialogFoot">${cta('random','Shuffle','secondary')}${cta('start',game.end?'Start game':'Start new game')}</div>`,'large')
}
function guide(tab='play'){
 let b=world();
 let info=tab==='play'?`<div class="banner" style="background-image:url(${asset('map-'+game.m)})">${pic('fort-'+me)}<strong>Capture one rival fort<br>or collect ${b.goal} medals.</strong>${coin}</div>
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
 <div class="banner" style="background-image:url(${asset('map-'+game.m)})">${pic('face-'+(1-me))}<strong>${world().name}<br>Bolt · ${levels[level]}</strong></div>
 <div class="menulist">${[['new','new','New game'],['terrain',world().icon,'Terrain details'],['help','help','How to play'],['history','journal','Match journal'],['audio',sound?'sound':'mute',sound?'Sound on':'Sound off'],['motion','jump',motion?'Animations on':'Animations off'],['speed','zap',speed===1?'Bot speed · Normal':'Bot speed · Fast']].map(([a,i,txt])=>`<button data-act="${a}">${ic(i)}${txt}${ic('arrow')}</button>`).join('')}
 <a href="../../">${ic('home')}All games${ic('arrow')}</a></div>
 </div>`)
}
function inspect(i){
 let b=world(),v=game.st[i],p=b.home[i],spec=b.special.includes(i),text='';
 if(v.length)text+=v.slice().reverse().map((t,j)=>item(t&7,t>>3,'· '+side(t>>3)+(j===0?' · Top':''))).join('');
 else if(p>=0)text+=`<div class="banner" style="background-image:url(${asset('map-'+game.m)})">${pic('fort-'+p)}<strong>${p===me?'Protect this fort.':'Reach this fort to win.'}</strong></div>`;
 else if(!spec)text+=`<p>Connect to this base through your own toys to play here.</p>`;
 if(b.limit[i])text+=`<h3>Allowed ranks · ${b.limit[i].split('').join(', ')}</h3>`;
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
 popup('end',win?'Victory!':'Bolt wins',`<div class="inside final"><div class="banner" style="background-image:url(${asset('map-'+game.m)})">${pic('face-'+p)}</div>
 <h2>${({fort:'Fort captured',medals:'Medal goal reached',stuck:'No moves left'})[why]}</h2>
 <p>${why==='fort'?names(p)+' captured '+(win?'Bolt’s':'your')+' headquarters.':why==='stuck'?names(stuck)+' could neither draw nor play. '+(game.score[0]===game.score[1]?'The tie goes to the last player to move.':'The higher score wins.'):names(p)+' collected '+game.score[p]+' medals.'}</p>
 <div class="results">${[me,1-me].map(i=>`<span>${names(i)} ${coin} ${game.score[i]}</span>`).join('')}</div>
 <p>${world().name} · ${turns} turn${turns===1?'':'s'}</p></div>
 <div class="dialogFoot">${cta('new','Change board','secondary')}${cta('again','Rematch')}</div>`)
}

let audioCtx;
function soundFX(type){
 if(!sound)return;
 try{
  audioCtx??=new (window.AudioContext||window.webkitAudioContext)();
  if(audioCtx.state!=='running')audioCtx.resume();
  const ctx=audioCtx,at=ctx.currentTime;
  let seq=({play:[440,220],draw:[400,540],zap:[740,186],hit:[240,100],win:[540,810,1080],lose:[280,210],score:[905,1358],skip:[310],click:[660]})[type]||[545,815];
  seq.forEach((f,i)=>{
   let o=ctx.createOscillator(),gain=ctx.createGain(),t=at+i*.085,d=type==='click'?.08:.2;
   o.type=['hit','zap','play'].includes(type)?'triangle':'sine';
   o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(f*(type==='play'?.36:1.07),t+d*.75);
   gain.gain.setValueAtTime(.0001,t);gain.gain.exponentialRampToValueAtTime(.084,t+.009);gain.gain.exponentialRampToValueAtTime(.0001,t+d);
   o.connect(gain);gain.connect(ctx.destination);o.start(t);o.stop(t+d+.03)
  })
 }catch{}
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
 closeModal();render();save()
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
function confetti(){
 if(!motion||!document.body.animate)return;
 for(let i=0;i<74;i++){
  let d=document.createElement('i');document.body.append(d);
  d.style.cssText=`position:fixed;pointer-events:none;width:10px;height:15px;background:${['#ffbb18','#fa4b6d','#00e4c8','#61b5ff','#fff'][i%5]};left:${Math.random()*100}%;top:-24px;z-index:45;border-radius:2px`;
  d.animate([{transform:'translateY(0)'},{transform:`translate(${Math.random()*300-150}px,110vh) rotate(${Math.random()*870}deg)`}],{duration:1300+Math.random()*1500,delay:Math.random()*550}).onfinish=()=>d.remove()
 }
}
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
 if(t==='zap')from=held?held[lost(s.h[me],game.h[me])]:box($('reserve'));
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
  if(motion&&landed.animate)landed.animate([{opacity:0,transform:'scale(.45)'},{opacity:1,transform:'scale(1.18)'},{opacity:1,transform:'scale(1)'}],{duration:235,delay:268,fill:'backwards'})
 }
 if(t==='recall'||t==='hit'){
  // Knocked out toys go to their owner's discards, recalled ones back to the hand they came from.
  const home=owner(s,a.j);
  fly(from,box(t==='recall'&&home===me?$('hand').lastElementChild:face(home)),pic('toy-'+(peek(s,a.j)&7)))
 }
 if(t==='zap')fly(from,box(face(1-p)),pic('toy-'+game.bin[1-p].at(-1)));
 if(p===me&&['draw','refill','bonus','revive'].includes(t))for(let k=s.h[p].length;k<game.h[p].length;k++)fly(box($('reserve')),box($('hand').children[k]),pic('toy-'+game.h[p][k]),(k-s.h[p].length)*90);
 if(gains.length){
  let msg=[];
  for(let q=0;q<2;q++)if(game.score[q]>s.score[q]){
   let count=game.score[q]-s.score[q];
   msg.push(names(q)+' +'+count+' medal'+(count===1?'':'s'));
   gains.forEach((rect,i)=>fly(rect,box($('seat'+(q===me?0:1)).querySelector('.coin')),coin,230+i*80))
  }
  toast(msg.join(' · '));soundFX('score')
 }else{
  soundFX(t);
  if((p!==me&&(game.p===me||t==='zap'||t==='pin'))||t==='zap'||t==='hit'||t==='push')toast(text)
 }
 if(game.end){
  let id=clock;
  if(game.end.p===me)confetti();
  setTimeout(()=>{if(clock===id&&!$('popup').open){soundFX(game.end.p===me?'win':'lose');showResult()}},motion?1020:150)
 }else if(human()&&['pin','revive'].includes(phase(game)))offer();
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
  toast(b.home[i]===me?'Protect your own fort.':b.limit[i]&&!b.limit[i].includes(n)?'Only ranks '+b.limit[i].split('').join(', ')+' can enter.':!connected(game,me)[i]&&!(n===4&&b.home[i]<0&&!shielded(game.m,i))?'Build a connected route to this space first.':'You need a higher rank or Pip.');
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
 popup('info',b.name,`<div class="inside prose"><div class="banner" style="background-image:url(${asset('map-'+game.m)})">${pic('fort-'+me)}<strong>Capture one rival fort<br>or collect ${b.goal} medals.</strong>${coin}</div>${terrainNote(b)}<p>${b.special.length?'The highlighted gold spaces mark this terrain’s special bases. ':''}Tap any group of medals to see which bases you need.</p></div><div class="dialogFoot">${cta('new','Change board','secondary')}${cta('close','Got it')}</div>`)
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
 begin(0,0,1,1);welcome()
}
boot();
// Have the pictures ready before they are first needed.
for(const name of [...toys.map((_,i)=>'toy-'+i),'fort-0','fort-1','face-0','face-1'])new Image().src=asset(name);
