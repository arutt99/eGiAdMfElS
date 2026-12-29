// The table: drawing, dialogs, sound, animation, the turn loop and saves.
import {supply,total,ranks,deal,ends,need,choices,allowed,move,clearLine,observe,intact} from './engine.mjs';
import {think,optionValue} from './bot.mjs';

const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const app=$('#app'),panel=$('#panel'),motion=$('#motion');
const ink=['','#943333','#974525','#724512','#485224','#10543b','#005e50','#05526b','#184581','#283c77','#593675','#8e2a55','#8e3519','#285055'];
const characters=['You','Ember','Pip','Bruno','Scout','Clover'];
const names=['Easy','Smart','Expert'];
const icons={
 book:'<path d="M12 6C8 3 4 4 2 5v14c3-1 7-2 10 1 3-3 7-2 10-1V5c-2-1-6-2-10 1v14"/>',
 sound:'<path d="M3 9h4l5-4v14l-5-4H3ZM16 8a6 6 0 0 1 0 8M19 5a10 10 0 0 1 0 14"/>',
 mute:'<path d="M3 9h4l5-4v14l-5-4H3ZM16 9l6 6m0-6-6 6"/>',
 settings:'<path d="M3 7h4m4 0h10M3 17h10m4 0h4"/><circle cx="9" cy="7" r="2.5"/><circle cx="15" cy="17" r="2.5"/>',
 home:'<path d="M3 10.5 12 3l9 7.5M5 9v11h5v-6h4v6h5V9"/>',
 log:'<path d="M3 10a9 9 0 1 1 1.5 7M3 4v6h6m3-3v5l3 2"/>',
 left:'<path d="M20 12H4m7-7-7 7 7 7"/>',
 right:'<path d="M4 12h16m-7-7 7 7-7 7"/>',
 hint:'<path d="M9 17c0-4-4-4-4-9a7 7 0 0 1 14 0c0 5-4 5-4 9ZM10 21h4"/>',
 cards:'<rect x="9" y="4" width="11" height="16" rx="2" transform="rotate(10 14 12)"/><path d="m6 18-2-1-2-13 8-1"/>',
 plus:'<path d="M4 12h16M12 4v16"/>',minus:'<path d="M4 12h16"/>',
 close:'<path d="M6 6l12 12M6 18 18 6"/>',
 check:'<path d="m4 12 5 5L20 6"/>',
 take:'<path d="M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4M12 3v13m-5-5 5 5 5-5"/>',
 skip:'<path d="m3 5 9 7-9 7Zm10 0 9 7-9 7Z"/>',
 cup:'<path d="M6 4h12v4a6 6 0 0 1-12 0Zm0 1H2v2c0 3 3 5 5 5m11-7h4v2c0 3-3 5-5 5m-5 2v6m-5 1h10"/>'
};
function icon(id){return '<svg class="icon" aria-hidden="true" viewBox="0 0 24 24">'+icons[id]+'</svg>'}
function art(id){
 let view=id==='peak'?'112 48':id==='branch'?'108 62':id==='stamp'?'48 48':id==='reverse'?'62 90':'24 24';
 return '<svg aria-hidden="true" class="'+id+'" viewBox="0 0 '+view+'"><use href="#'+id+'"/></svg>'
}
function face(r){
 let i=r-1;
 return '<span aria-hidden="true" class="face '+(r>9?'double':'')+'" style="--at:'+(i%4*100/3)+'% '+Math.floor(i/4)*100/3+'%;--paint:'+ink[r]+'"><span class="tint"></span><span class="rank">'+r+'</span>'+art('stamp')+'<span class="trim"></span><span class="pips">'+'<i></i>'.repeat(supply[r])+'</span></span>'
}
const back='<span class="back">'+art('reverse')+'</span>';
function avatar(p){
 let i=(p+5)%6;
 return '<span aria-hidden="true" class="portrait" style="--at:'+(i%3)*50+'% '+Math.floor(i/3)*100+'%"></span>'
}
function groupFaces(count){return '<span class="tinyfaces">'+characters.slice(1,count).map((_,i)=>avatar(i+1)).join('')+'</span>'}
function btn(action,label,content,style='round',other=''){
 return '<button type="button" class="'+style+'" data-act="'+action+'" aria-label="'+label+'" '+(style==='round'?'title="'+label+'" ':'')+other+'>'+content+'</button>'
}
function switches(key,labels,value,nums=false){
 return '<div class="switches">'+labels.map((label,i)=>{
  let val=nums?+label:i;
  return btn(key+'-'+val,nums?label+' players':label,label,'choice '+(nums?'num ':'')+(value===val?'on':''),'aria-pressed="'+(value===val)+'"')
 }).join('')+'</div>'
}
function clicksOn(){return prefs.sound?icon('sound'):icon('mute')}
const soundButton=()=>btn('sound',prefs.sound?'Mute sounds':'Enable sounds',clicksOn());
const settingsButton=()=>btn('settings','Settings',icon('settings'));
const helpButton=()=>btn('help','How to play',icon('book'));
const logButton=()=>btn('log','Move history',icon('log'));
const cardText=n=>n+' card'+(n!==1?'s':'');
const one=r=>[8,11].includes(r)?'an '+r:'a '+r;
const words=['no','one','two','three','four','five','six','seven','eight'];
const rankText=(r,q)=>q===1?one(r):words[q]+' '+r+'s';
const Count=(r,q)=>(words[q]+' '+r+(q===1?'':'s')).replace(/^./,c=>c.toUpperCase());
const k='the-line.v1:';
function load(key){try{return JSON.parse(localStorage.getItem(k+key))}catch(e){return null}}
function save(key,obj){try{localStorage.setItem(k+key,JSON.stringify(obj))}catch(e){}}
const inRange=(x,max)=>Number.isInteger(x)&&x>=0&&x<=max;
function savedPrefs(){
 let o=load('opts')||{},pick=(key,ok,normal)=>ok(o[key])?o[key]:normal;
 return {
  n:pick('n',x=>[3,4,5,6].includes(x),4),level:pick('level',x=>inRange(x,2),1),
  first:pick('first',x=>inRange(x,2),0),speed:pick('speed',x=>inRange(x,2),1),
  sound:pick('sound',x=>typeof x==='boolean',true),
  // Unset until the player chooses, so the device's own setting is followed.
  reduce:pick('reduce',x=>typeof x==='boolean',null)
 }
}
function savedStats(){
 let o=load('stats')||{};
 return Object.fromEntries(['played','wins','streak','best'].map(x=>[x,inRange(o[x],1e9)?o[x]:0]))
}
let prefs=savedPrefs(),stats=savedStats(),game=load('current');
if(!intact(game))game=null;
const deviceCalm=matchMedia('(prefers-reduced-motion:reduce)');
const calm=()=>prefs.reduce??deviceCalm.matches;
let view='home',chosen=null,taking=false,tip=null,hinted=false,timer=0,toastTimer,previousFocus,keys=false;
let audioCtx,skip=false,infoTab=0;
const ongoing=()=>game&&game.phase!=='won';
const human=()=>game&&game.phase==='turn'&&game.p===0;
const canPlay=()=>choices(game.hands[0],game.row).some(a=>a.q);
const mustTake=()=>human()&&!canPlay();
const selecting=()=>human()&&(taking||mustTake());
function fx(kind){
 if(!prefs.sound)return;
 try{
  audioCtx ||=new (window.AudioContext||window.webkitAudioContext)();
  let ctx=audioCtx;if(ctx.state!=='running')ctx.resume();
  const t=ctx.currentTime;
  function hit(delay,rate,vol,duration,freq=0){
    let s=t+delay,g=ctx.createGain(),o;
    if(freq){
      o=ctx.createOscillator();o.type='sine';o.frequency.setValueAtTime(freq,s);o.frequency.exponentialRampToValueAtTime(freq*.87,s+duration);
    }else{
      let b=ctx.createBuffer(1,Math.floor(ctx.sampleRate*duration),ctx.sampleRate),d=b.getChannelData(0);
      for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
      let f=ctx.createBiquadFilter();f.type='bandpass';f.frequency.value=rate;f.Q.value=.7;
      o=ctx.createBufferSource();o.buffer=b;o.connect(f);f.connect(g);
    }
    if(freq)o.connect(g);
    g.gain.setValueAtTime(.0001,s);g.gain.linearRampToValueAtTime(vol,s+Math.min(.016,duration/6));
    g.gain.exponentialRampToValueAtTime(.0001,s+duration);
    g.connect(ctx.destination);o.start(s);o.stop(s+duration+.01)
  }
  if(kind==='deal'){for(let i=0;i<8;i++)hit(.048*i,1800+i*190,.11,.13)}
  else if(kind==='clear'){hit(0,1100,.22,.39);hit(.08,2400,.13,.35)}
  else if(kind==='play'||kind==='take'){hit(0,kind==='play'?3200:1700,.16,.18);hit(.07,600,.14,.12);hit(.09,0,.06,.09,140)}
  else if(kind==='end'){hit(0,0,.075,.83,784);hit(.03,0,.045,.64,1568);hit(.02,3600,.1,.6)}
  else {hit(0,0,.04,.075,kind==='pick'?610:430);hit(.01,1800,.075,.06)}
 }catch(e){}
}
function notice(t){
 clearTimeout(toastTimer);let el=$('#toast');
 el.textContent=t;el.classList.toggle('show',!!t);
 if(t)toastTimer=setTimeout(()=>el.classList.remove('show'),2450)
}
function applyMotion(){document.body.classList.toggle('still',calm())}
function preference(){save('opts',prefs);applyMotion()}
deviceCalm.addEventListener?.('change',applyMotion);
function scatter(){
 $('#glints').innerHTML=Array.from({length:42},(_,i)=>'<i style="left:'+Math.random()*100+'%;top:'+Math.random()*102+'%;--d:'+(1+Math.random()*2.5)+'px;--wait:-'+Math.random()*10+'s;--t:'+(4+Math.random()*8)+'s;--dx:'+(Math.random()*60-30)+'px"></i>').join('')
}
function home(){
 view='home';stop();document.body.classList.remove('playing');
 app.innerHTML='<div class="home"><div class="homeheader"><div class="tools"><a class="round" href="../../" title="Back to game shelf" aria-label="Back to game shelf">'+icon('home')+'</a>'+btn('help','How to play',icon('book')+'<span>How to play</span>','glass helpbtn')+'</div><div class="tools">'+btn('stats','My record',icon('cup'))+soundButton()+settingsButton()+'</div></div>'+
 '<div class="setup"><div class="title">'+art('peak')+'<h1>'+art('branch')+'The Line'+art('branch')+'</h1><p>Be the first to empty your hand.</p></div>'+
 '<div class="showcase" aria-hidden="true">'+[3,5,7,10,12].map((r,i)=>'<div class="fan '+(i>2?'reversed':'')+'" style="--i:'+(i-2)+';--rise:'+(i-2)**2+';--delay:'+Math.abs(i-2)*.07+'s;z-index:'+(5-Math.abs(i-2))+'">'+face(r)+'</div>').join('')+'</div>'+
 '<div class="choices" id="choices"></div></div></div>';
 setupControls()
}
function setupControls(){
 let saved=ongoing(),resume=saved&&game.n===prefs.n&&game.level===prefs.level;
 $('#choices').innerHTML='<div class="pick"><span>Players</span>'+switches('players',[3,4,5,6],prefs.n,true)+'</div>'+
 '<div class="pick"><span>Bot skill</span>'+switches('level',names,prefs.level)+'</div>'+
 '<div class="seatinfo">'+groupFaces(prefs.n)+'<span>You + '+(prefs.n-1)+' bots &nbsp;·&nbsp; '+(15-prefs.n)+' cards each</span></div>'+
 btn(resume?'resume':'start',resume?'Resume game':'Deal cards',(resume?'Resume game':'Deal cards'),'mainbtn deal')+
 (resume?btn('start','Start a new game','Start a new game','linkbtn'):saved?btn('resume','Resume game','Resume · '+game.n+' players · '+names[game.level]+' bots','linkbtn'):'')
}
const ornament='<span class="ornament">'+art('diamond')+'</span>';
function table(){
 view='table';document.body.classList.add('playing');
 app.innerHTML='<div class="table"><header class="bar">'+btn('home','Game menu',art('peak')+'<span>The Line</span>','logo')+'<div class="counter" id="counter"></div><div class="tools">'+soundButton()+logButton()+helpButton()+settingsButton()+'</div></header><section id="seats" class="seats" aria-label="Opponents"></section><section class="board" aria-label="The line"><div id="line" class="line"></div></section><section class="message" id="message"></section><section id="hand" class="hand" aria-label="Your cards"></section><section class="actions" id="actions"></section></div>';
 render()
}
const passedMark='<span class="waitmark">Passed</span>';
function opponents(){
 let str='';
 for(let i=1;i<game.n;i++){
   let count=total(game.hands[i]),state=game.passed[i]?'passed':game.p===i?'active':'';
   if(count&&count<3)state+=' low';
   let show=Math.min(count,15),backs='';
   for(let j=0;j<show;j++){
    let x=(j-(show-1)/2)*2/Math.max(8,show-1);
    backs+='<span class="mini" style="--x:'+x+';--y:'+x*x+'">'+back+'</span>';
   }
   str+='<div class="seat '+state+'" id="seat'+i+'"><div class="seatinfo2"><span class="seatpic">'+avatar(i)+(game.passed[i]?passedMark:'')+'</span><span class="who"><strong>'+characters[i]+'</strong><small>'+icon('cards')+count+'<span class="counttext">card'+(count===1?'':'s')+'</span></small></span></div><div class="otherhand" aria-hidden="true">'+backs+'</div></div>';
 }
 $('#seats').className='seats'+(game.n>=5?' many':'');
 $('#seats').innerHTML=str
}
function side(which,r){
 const min=game.row[r],left=which==='L',ok=chosen&&(left?chosen.r<=r:chosen.r>=r)&&chosen.q>=min;
 return '<div class="side '+which+(ok?' good':'')+'">'+(left?icon('left'):'')+'<div><strong>'+(left?'≤ ':'≥ ')+r+'</strong><span>'+min+'+ '+(min===1?'card':'cards')+'</span></div>'+(!left?icon('right'):'')+'</div>';
}
function lineCards(){
 let list=ranks(game.row),isTake=selecting(),content='';
 for(let r of list){
  let m=game.row[r],inner='';
  for(let j=Math.min(m-1,4);j>0;j--)inner+='<span class="sheet" style="--j:'+j+'"></span>';
  inner+=face(r)+'<span class="badge">×'+m+'</span>';
  content+=btn('take-'+r,(isTake?'Take one ':'Stack of ')+r+', '+cardText(m),inner,'stack'+(isTake?' pickable':'')+(tip===r?' suggest':''),'id="stack'+r+'" '+(isTake?'':'disabled'));
 }
 $('#line').innerHTML=list.length?side('L',list[0])+content+side('R',list.at(-1)):'<div class="blank">'+art('peak')+'</div>';
}
function layoutLine(){
 const line=$('#line'),board=$('.board'),w=board.clientWidth,h=board.clientHeight;
 let n=Math.max(1,ranks(game.row).length),compact=w<660||h<135;
 let reserve=Math.min(385,Math.max(300,w*.30));
 let down=w<540||w-reserve<Math.min(86,h*.47)*n||h<124;
 if(innerHeight<=540&&innerWidth>innerHeight){
   down=false;reserve=innerWidth<680?175:210
 }
 let gap=compact?7:Math.min(18,w*.0115),avail=w-(down?24:reserve);
 let cw=Math.min((h-(down?59:32))*.693,(avail-(n-1)*gap)/n,175);
 let lower=down?Math.min(61,(h-54)*.69):Math.min(53,(h-20)*.68);
 let split=n>1&&cw<lower&&w<700&&h>158;
 if(split){
   let half=Math.ceil(n/2);
   cw=Math.min(69,(h-77)*.337,(w-25-(half-1)*gap)/half);
   line.style.setProperty('--cap',half);
 }else if(cw<lower&&n>1){
   cw=Math.min(lower,avail/n+10);gap=Math.min(gap,(avail-n*cw)/(n-1))
 }
 line.className='line'+(down?' compact':'')+(split?' split':'');
 line.style.setProperty('--w',Math.max(20,cw)+'px');line.style.setProperty('--gap',Math.max(0,gap)+'px');
 line.style.setProperty('--over',Math.min(0,gap)+'px');
}
function myCards(){
 let hand=game.hands[0],out=game.passed[0]&&game.phase!=='won',html='',index=0;
 for(let r=1;r<=13;r++)for(let j=0;j<hand[r];j++){
  let selected=chosen&&chosen.r===r&&j<chosen.q,blocked=human()&&!taking&&hand[r]<need(game.row,r);
  let style='held'+(selected?' selected':'')+(blocked?' blocked':'');
  let label=r+', '+(j+1)+' of '+hand[r]+(blocked?', unavailable':'');
  html+=btn('rank-'+r,label,face(r)+(selected?'<span class="tick">'+icon('check')+'</span>':''),style,
    'data-r="'+r+'" data-id="'+r+'x'+j+'" aria-pressed="'+!!selected+'" '+(!human()||selecting()?'disabled':''));
  index++;
 }
 $('#hand').innerHTML=html;$('#hand').classList.toggle('out',out);
 $('#hand').setAttribute('aria-label',cardText(index)+' in your hand');
}
function layoutHand(){
 let box=$('#hand'),w=box.clientWidth,h=box.clientHeight,els=[...box.querySelectorAll('.held')];
 if(!els.length)return;
 const number=els.length,small=w<640,narrow=w/(number+.6)<(small?43:48);
 let lines=Math.min(3,Math.max(1,Math.ceil(number/Math.max(6,Math.floor((w-16)/(small?49:44))))));
 if((!narrow&&w>=640)||h<128)lines=1;
 let rest=number,i=0;
 for(let row=0;row<lines;row++){
   let count=Math.ceil(rest/(lines-row));
   if(row+1<lines&&count>2&&els[i+count].dataset.r===els[i+count-1].dataset.r){
     if(count+1<=(w-14)/40&&rest>count+1)count++;
     else if(rest-count+1<=(w-14)/40)count--;
   }
   let rowh=h/lines;
   let cw=Math.min(192,rowh*(lines===1?.525:.61),(w-24)/(1+Math.max(0,count-1)*(small?.63:.57)));
   const maxSpan=Math.min(w-cw-2*Math.max(12,cw*.21),cw*(count-1)*.87);
   let units=0,dists=[];
   for(let j=0;j<count;j++){
     if(j)units+=els[i+j-1].dataset.r===els[i+j].dataset.r?(+els[i+j].dataset.r>9?.94:.80):1;
     dists.push(units)
   }
   let step=Math.min(cw*.94,maxSpan/Math.max(.001,units));
   let arc=Math.min(1,count/7)*(lines>1?.013:.125)*cw;
   let tilt=Math.min(1,(count-1)/7)*(lines>1?1.9:7.8);
   for(let j=0;j<count;j++){
     let el=els[i+j],frac=units?2*dists[j]/units-1:0;
     let x=step*(dists[j]-units/2),y=(row-(lines-1)/2)*rowh+(frac*frac-.43)*arc+rowh*.015;
     el.style.cssText='--w:'+cw+'px;--x:'+x+'px;--y:'+y+'px;--tilt:'+(frac*tilt)+'deg;z-index:'+(i+j+1)
   }
   i+=count;rest-=count;
 }
}
function lastPlay(){
 let a=game.log.at(-1);
 if(!a||game.line!==a.line)return '';
 return characters[a.p]+(a.q?' played '+rankText(a.r,a.q):' passed and took '+one(a.r))+'.'
}
function status(){
 let s=game,title='',sub='',controls='',previous=lastPlay(),head='';
 let hintBtn=btn('hint','Suggest a move',icon('hint')),cancel=btn('cancel','Cancel',icon('close')+'Cancel','glass');
 let me='<div class="me">'+avatar(0)+'<span class="who"><strong>You</strong><small>'+icon('cards')+cardText(total(s.hands[0]))+'</small></span></div>';
 let label=s.p===0?'You':characters[s.p];
 if(s.phase==='won'){
  title=label+' won!';sub=previous;controls=btn('result','View results','View results','mainbtn');
 }else if(s.phase==='clear'){
  title='Line cleared';sub=previous+' '+label+(s.p===0?' lead':' leads')+' next.';
 }else if(human()){
  if(selecting()){
    title=mustTake()?'Take a card':'Pass & take';
    sub=tip?'Suggested · Take '+one(tip)+' from the line.':mustTake()?'No legal play. Tap any stack to pass.':'Tap a stack to take one card and sit out this line.';
    controls=(taking?cancel:'')+hintBtn;
  }else{
    let empty=!total(s.row);
    if(chosen){
      let {r,q}=chosen,min=need(s.row,r),max=s.hands[0][r];
      let [l]=ends(s.row),what=empty?'Start the line':s.row[r]?'Add to the '+r+' stack':r<l?'Play on the left':'Play on the right';
      head='<div class="quantity">'+(max>min?btn('less','One fewer',icon('minus'),'round',q<=min?'disabled':''):'')+'<strong>'+Count(r,q)+' selected</strong>'+(max>min?btn('more','One more',icon('plus'),'round',q>=max?'disabled':''):'')+'</div>';
      sub=(hinted?'Suggested · ':'')+what+(min>1?' · Minimum '+min:'');
    }else{
      title='Your turn';
      sub=empty?'Choose any number to start the line.':previous?previous+' Play or pass.':'Select a card or pass and take one.';
    }
    controls=(!empty?btn('pass','Pass and take a card',icon('take')+'Pass & take','glass'):'')+btn('play','Play selected cards',chosen?'Play '+cardText(chosen.q):'Play cards','mainbtn',chosen?'':'disabled')+hintBtn;
  }
 }else{
    title=label+'’s turn';
    sub=previous||(s.line===1?label+' starts the game.':label+' leads the new line.');
    controls=s.passed[0]?'<span class="sitting">You’re out for this line</span>'+btn('skip','Speed through this line',skip?'Fast-forwarding':icon('skip')+'Skip ahead','glass',skip?'disabled':''):'<span class="thinking"><i style="--i:-.6s"></i><i style="--i:-.3s"></i><i></i></span>';
 }
 if(!head)head='<h2>'+ornament+title+ornament+'</h2>';
 $('#message').innerHTML=head+'<p>'+sub+'</p>';
 $('#actions').innerHTML=me+controls;
 $('#spoken').textContent=(human()&&!chosen&&!sub.includes(previous)?previous+' ':'')+(title||Count(chosen.r,chosen.q)+' selected')+'. '+sub
}
function render(){
 $('#counter').innerHTML=ornament+'<span>Line '+game.line+'<small class="mycount">'+icon('cards')+total(game.hands[0])+'</small></span>'+ornament;
 opponents();renderChoice();
 // Someone playing by keyboard picks up at their cards, not at the top of the page.
 if(keys&&human()&&!panel.open&&(!document.activeElement||document.activeElement===document.body))$('.pickable,.held:not(.blocked):not(:disabled)')?.focus({preventScroll:true})
}
function renderChoice(){lineCards();myCards();status();layoutLine();layoutHand()}
function resized(){if(view==='table'){layoutLine();layoutHand()}}
window.addEventListener('resize',resized);
if(window.ResizeObserver)new ResizeObserver(resized).observe(app);
function resetChoice(){chosen=null;hinted=false;taking=false;tip=null;notice('')}
function stop(){clearTimeout(timer);timer=0;motion.innerHTML='';skip=false;resetChoice()}
function pause(){clearTimeout(timer);timer=0}
function schedule(extra=0){
 pause();
 if(panel.open||view!=='table'||document.hidden||human())return;
 if(game.phase==='won'){
  if(!game.told)timer=setTimeout(()=>{timer=0;game.told=true;fx('end');show('result')},calm()?60:900);
  return
 }
 let speed=skip?.10:[1.55,1,.48][prefs.speed];
 timer=setTimeout(()=>{
  timer=0;
  if(panel.open||view!=='table'||document.hidden)return;
  if(game.phase==='clear'){
    let rects=$$('.stack').map(el=>[+el.id.slice(5),el.getBoundingClientRect()]);
    clearLine(game);skip=false;fx('clear');save('current',game);render();
    if(!calm())rects.forEach(([r,b],i)=>fly(r,b,{left:innerWidth*.52,top:innerHeight*.1,width:1,height:1},true,i*24));
    schedule(260)
  }else if(!human()&&game.phase==='turn'){
    commit(think(observe(game),game.level))
  }
 },extra+Math.round(speed*(game.phase==='clear'?1290:1120)))
}
document.addEventListener('visibilitychange',()=>document.hidden?pause():schedule());
function fly(r,src,dest,vanish=false,delay=0){
 if(calm()||skip||!src||!dest||!motion.animate)return;
 let w=Math.max(src.width,dest.width,35),el=document.createElement('div');
 el.style.cssText='position:absolute;left:0;top:0;width:'+w+'px;height:'+w*1.44+'px';
 el.innerHTML=face(r);motion.append(el);
 function pos(b){return [b.left+b.width/2-w/2,b.top+b.height/2-.72*w,Math.max(.15,b.width/w)]}
 let [x,y,d]=pos(src),[xx,yy,dd]=pos(dest);
 const anim=el.animate([
 {transform:'translate('+x+'px,'+y+'px) rotate(-7deg) scale('+d+')',opacity:.92},
 {transform:'translate('+((x+xx)/2)+'px,'+((y+yy)/2-28)+'px) rotate(5deg) scale(1)',opacity:1,offset:.47},
 {transform:'translate('+xx+'px,'+yy+'px) scale('+dd+')',opacity:vanish?0:1}
 ],{duration:vanish?360:310,delay,easing:'cubic-bezier(.22,.66,.4,1)',fill:'both'});
 anim.onfinish=()=>el.remove()
}
function firstDeal(){
 if(calm()||!app.animate)return;
 $$('.held .face,.otherhand .mini').forEach((el,i)=>el.animate([
  {opacity:0,translate:'0 -35px',scale:'.85'},
  {opacity:1,translate:'0 0',scale:'1'}
 ],{duration:330,delay:(i%12)*32,fill:'backwards',easing:'ease-out'}))
}
function start(){
 stop();
 let first=prefs.first===0?Math.floor(Math.random()*prefs.n):prefs.first===1?0:1+Math.floor(Math.random()*(prefs.n-1));
 game=deal(prefs.n,first);game.level=prefs.level;
 save('current',game);table();fx('deal');firstDeal();schedule(530)
}
function commit(a){
 if(!allowed(game,a))return;
 const p=game.p,r=a.r,q=a.q;
 // One card flies for every card played, from the selected cards or from the bot's fan.
 let from=q?(p?$$('#seat'+p+' .otherhand .mini').slice(-q):$$('.held.selected')):[$('#stack'+r)];
 if(!from.length||!from[0].offsetWidth)from=Array(q||1).fill($(p?'#seat'+p+' .portrait':'[data-r="'+r+'"]'));
 let origins=from.map(el=>el.getBoundingClientRect()),fresh=q&&!game.row[r];
 const boardBefore=new Map($$('.stack').map(el=>[el.id,el.getBoundingClientRect()]));
 const last=new Map($$('.held').map(el=>[el.dataset.id,el.getBoundingClientRect()]));
 move(game,a);resetChoice();save('current',game);render();if(!skip)fx(q?'play':'take');
 let dest=q?$('#stack'+r):p?$('#seat'+p+' .portrait'):$('[data-id="'+r+'x'+(game.hands[0][r]-1)+'"]');
 if(!calm()&&!skip&&dest&&app.animate){
   let b=dest.getBoundingClientRect();origins.forEach((o,i)=>fly(r,o,b,false,i*45));
   $$('.stack').forEach(el=>{
    let before=boardBefore.get(el.id);if(!before)return;
    let after=el.getBoundingClientRect();
    let dx=before.left-after.left+(before.width-after.width)/2;
    let dy=before.top-after.top+(before.height-after.height)/2;
    if(Math.abs(dx)+Math.abs(dy)>1)el.animate([
      {transform:'translate('+dx+'px,'+dy+'px) scale('+before.width/after.width+')'},
      {transform:'translate(0,0) scale(1)'}
    ],{duration:245,easing:'ease-out'})
   });
   // A new card shows once the flying one arrives. A stack that grows gives a small bump.
   if(fresh||!q&&!p)dest.animate([{opacity:0},{opacity:0,offset:.9},{opacity:1}],{duration:310});
   else if(q)dest.animate([{scale:1},{scale:1.07},{scale:1}],{duration:240,delay:200});
   if(!q&&!p)dest.animate([{filter:'brightness(1.45)'},{filter:'brightness(1)'}],{duration:900,delay:300,fill:'backwards'});
   $$('.held').forEach(el=>{
    let prev=last.get(el.dataset.id);
    if(prev){let now=el.getBoundingClientRect(),shift=prev.left-now.left,up=prev.top-now.top;
     if(Math.abs(shift)+Math.abs(up)>2)el.animate([{translate:shift+'px '+up+'px'},{translate:'0px 0px'}],{duration:280,easing:'ease-out'})
    }
   })
 }
 if(game.phase==='won'){
   stats.played++;stats.wins+=p===0?1:0;stats.streak=p===0?stats.streak+1:0;stats.best=Math.max(stats.streak,stats.best);
   save('stats',stats);save('current',null);
 }
 schedule()
}
function choose(r){
 if(!human()||selecting())return;
 let min=need(game.row,r),num=game.hands[0][r];
 if(min>num){
  notice(!isFinite(min)?'That number falls between the ends.':'This end needs at least '+cardText(min)+' of the same number.');
  return;
 }
 hinted=false;
 if(chosen?.r===r)chosen=null;else chosen={r,q:num};
 notice('');fx('pick');renderChoice();
 if(!calm())$$('.held.selected .face').forEach(el=>el.animate([{transform:'none'},{}],{duration:130,easing:'ease-out'}));
}
function suggest(){
 if(!human())return;
 let v=observe(game),a=think(v,2);
 if(taking&&a.q){
   let opts=choices(v.hand,v.row).filter(x=>!x.q),[l,u]=ends(v.row);
   let val=x=>optionValue(v.row,v.hand,x.r,0,l,u);
   a=opts.sort((x,y)=>val(y)-val(x))[0];
 }
 resetChoice();
 if(!a.q){tip=a.r;taking=!mustTake()}
 else{chosen=a;hinted=true}
 renderChoice()
}
function toggle(key,label,value){
 return btn(key,label,'<span>'+label+'</span><i aria-hidden="true"></i>','toggle','role="switch" aria-checked="'+value+'"')
}
function how(){
 let eg=(r,q)=>'<div class="eg">'+face(r)+'<span class="badge">×'+q+'</span></div>';
 let example='<div class="example">'+icon('left')+eg(4,2)+eg(7,1)+eg(10,1)+icon('right')+'</div>';
 let content=[
 '<h3>Empty your hand first</h3><p>Take turns clockwise. You sit at the bottom, and the bots play from left to right. A line starts with any number of identical cards.</p>'+example+
 '<h3>Play at either end</h3><p>Play at or below the lowest number, or at or above the highest. Use at least as many cards as that end holds. All cards you play together must have the same number.</p><p>Here, play <b>two or more copies of 4 or lower</b> on the left, or <b>one or more copies of 10 or higher</b> on the right.</p>',
 '<h3>Grow a stack</h3><p>If you match an end, your cards join its stack. If there’s just one stack, it counts as both ends.</p>'+
 '<p>Tap a card to select all copies. Use <b>−</b> or <b>+</b> to change the quantity, then tap <b>Play</b>. Tap the selected number again to clear it. The bulb offers a suggestion.</p>'+
 '<h3>Pass & take</h3><p>Even with a legal play, you can pass. Take one card from any stack, including the middle. You sit out until the line clears. If you can’t play, tap a stack to take a card.</p>'+
 '<p>When only one player remains active, discard the line. Everyone returns and that player leads. If a pickup empties the line sooner, the next active player starts it again.</p><p><b>The moment someone plays their last card, they win.</b></p>',
 '<h3>Know your cards</h3><p>The 62 cards run from 1 to 13. The diamonds at the bottom show how many copies exist. Low and high numbers are rare.</p>'+
 '<div class="example">'+eg(1,2)+eg(7,8)+eg(13,2)+'</div>'+
 '<p>Three players get 12 cards each. Four get 11, five get 10, and six get 9. Any leftovers stay out of play.</p>'+
 '<h3>Plan your last turn</h3><p>A passing pickup can turn a single into a pair. Taking from the middle usually leaves a harder play for your rivals. If all your remaining cards match, winning the next lead can win the game.</p>'
 ];
 return switches('tab',['Basics','Turns','Deck & tips'],infoTab)+content[infoTab]+btn(infoTab===2?'close':'tab-'+(infoTab+1),infoTab===2?'Got it':'Next',infoTab===2?'Got it':'Next','mainbtn')
}
function history(){
 let t='',prev=0;
 for(let i=game.log.length-1;i>=0;i--){
   let a=game.log[i];
   if(prev!==a.line)t+='<span class="fieldtitle">Line '+a.line+'</span>';
   prev=a.line;
   t+='<div class="moverow">'+avatar(a.p)+characters[a.p]+'<span>'+(a.q?'Played '+rankText(a.r,a.q):'Passed · took '+one(a.r))+'</span></div>';
 }
 return '<p class="sm">Latest move first</p><div class="history">'+(t||'<p>The first play will appear here.</p>')+'</div>'
}
function record(){
 let tile=(v,l)=>'<span><strong>'+v+'</strong>'+l+'</span>';
 return '<div class="stattiles">'+tile(stats.played,'Games')+tile(stats.wins,'Wins')+tile(stats.played?Math.round(stats.wins*100/stats.played)+'%':'—','Win rate')+'</div>'+
 '<div class="standing">Current win streak<span>'+stats.streak+'</span></div><div class="standing">Best win streak<span>'+stats.best+'</span></div>'+
 '<p class="sm">Completed games in this browser count toward your record.</p>'
}
// Fireflies rise from your portrait when you win.
function burst(){
 return '<div class="burst" aria-hidden="true">'+Array.from({length:26},(_,i)=>{
  let turn=i/26*Math.PI*2+Math.random()*.2,far=80+Math.random()*130;
  return '<i style="--x:'+Math.cos(turn)*far*1.25+'px;--y:'+(Math.sin(turn)*far*.62-24)+'px;--d:'+(4+Math.random()*6)+'px;--wait:'+(.15+Math.random()*.45)+'s"></i>'
 }).join('')+'</div>'
}
function results(){
 let w=game.p;
 return '<div class="final"><div class="scoreboard">'+(w||calm()?'':burst())+'<div class="laurel">'+art('branch')+avatar(w)+art('branch')+'</div><h3>'+(w?characters[w]+' wins!':'You win!')+'</h3><p>'+game.line+' line'+(game.line===1?'':'s')+' &nbsp;·&nbsp; '+game.moves+' turns &nbsp;·&nbsp; '+names[game.level]+' bots</p></div><div class="standings">'+
 game.hands.map((h,i)=>({i,count:total(h)})).sort((a,b)=>a.count-b.count).map(a=>'<div class="standing">'+avatar(a.i)+characters[a.i]+'<span>'+(a.count?cardText(a.count)+' left':'<b>Winner</b>')+'</span></div>').join('')+
 '</div><div class="again">'+btn('rematch','Play again','Play again','mainbtn')+btn('home','Game setup','Game setup','glass')+'</div></div>';
}
function show(id,focusKey){
 pause();notice('');
 if(!panel.open)previousFocus=document.activeElement;
 let title,content;
 if(id==='help'){title='How to play';content=how()}
 else if(id==='settings'){
  title='Settings';content='<div class="fieldtitle">Bot speed</div>'+switches('speed',['Slow','Normal','Fast'],prefs.speed)+
   '<div class="fieldtitle">First turn</div>'+switches('first',['Random','You','A bot'],prefs.first)+
   '<p class="sm">First turn applies to the next game.</p>'+toggle('sound','Sound effects',prefs.sound)+toggle('reduce','Reduce motion',calm());
  if(view==='table')content+='<p class="sm">'+game.n+' players · '+names[game.level]+' bots</p>'+btn('home','Game menu',icon('cards')+'Game menu','glass');
  content+=btn('close','Done','Done','mainbtn')
 }else if(id==='stats'){title='My record';content=record()+btn('close','Done','Done','mainbtn')}
 else if(id==='log'){title='Move history';content=history()+btn('close','Back to table','Back to table','mainbtn')}
 else if(id==='confirm'){title='New game?';content='<p>Dealing a new hand will end your current game. It won’t count toward your record.</p>'+
   btn('replace','Deal a new hand','Deal a new hand','mainbtn')+btn('resume','Resume game','Resume game','glass')}
 else if(id==='result'){title='Game over';content=results()}
 panel.className=id;
 panel.innerHTML='<div class="dialogtop"><h2 id="dialog-title" tabindex="-1">'+title+'</h2>'+btn('close','Close',icon('close'))+'</div>'+content;
 if(!panel.open)panel.showModal();
 panel.scrollTop=0;
 if(!focusKey)$('#dialog-title').focus({preventScroll:true});
 else panel.querySelector('[data-act="'+focusKey+'"]')?.focus({preventScroll:true});
 if(id==='result'&&!calm()){
   let center=panel.querySelector('.laurel');
   if(center&&center.animate)center.animate([{transform:'scale(.77)',opacity:.25},{transform:'scale(1.13)',opacity:1},{transform:'scale(1)'}],{duration:530,easing:'ease-out'})
 }
}
function dismiss(resume=true){
 if(panel.open)panel.close();
 // The table may have been redrawn since, so look for the same button again.
 let act=previousFocus?.dataset?.act,back=previousFocus?.isConnected?previousFocus:act&&app.querySelector('[data-act="'+act+'"]');
 back?.focus({preventScroll:true});
 if(resume)schedule()
}
panel.addEventListener('cancel',e=>{e.preventDefault();dismiss()});
// A browser may close a dialog by itself, so the bots pick up from here too.
panel.addEventListener('close',()=>{if(!timer)schedule()});
panel.addEventListener('click',e=>{
 let b=panel.getBoundingClientRect();
 if(e.target===panel&&(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom))dismiss()
});
function act(action){
 let [id,num]=action.split('-'),v=Number(num);
 if(id==='sound'||id==='reduce'){
   prefs[id]=id==='reduce'?!calm():!prefs[id];preference();fx('pick');
   if(id==='sound'){
    let b=app.querySelector('[data-act="sound"]');b.innerHTML=clicksOn();b.title=prefs.sound?'Mute sounds':'Enable sounds';b.setAttribute('aria-label',b.title)
   }
   if(panel.open)show('settings',id);
   return;
 }
 if(!['play','rank','take','replace','rematch','start'].includes(id))fx('tap');
 if(id==='level'||id==='players'){
   prefs[id==='level'?'level':'n']=v;preference();setupControls()
 }else if(id==='first'||id==='speed'){prefs[id]=v;preference();show('settings',action)}
 else if(id==='tab'){infoTab=v;show('help',action)}
 else if(['settings','help','stats','log','result'].includes(id)){infoTab=0;show(id)}
 else if(id==='close'){dismiss()}
 else if(id==='start'){if(ongoing())show('confirm');else start()}
 else if(id==='home'){dismiss(false);home()}
 else if(id==='resume'){dismiss(false);resetChoice();table();schedule(250)}
 else if(id==='replace'||id==='rematch'){
    if(id==='rematch'){prefs.n=game.n;prefs.level=game.level;preference()}
    dismiss(false);start()
 }else if(view==='table'){
   if(id==='skip'&&game.passed[0]){skip=true;status();schedule();return}
   if(!human())return;
   if(id==='rank')choose(v);
   if(id==='play'&&chosen&&allowed(game,chosen))commit(chosen);
   if(id==='pass'&&total(game.row)){resetChoice();taking=true;renderChoice()}
   if(id==='take'&&selecting()&&game.row[v])commit({r:v,q:0});
   if(id==='cancel'){resetChoice();renderChoice()}
   if(id==='hint')suggest();
   if((id==='less'||id==='more')&&chosen){
     let q=chosen.q+(id==='more'?1:-1);
     if(allowed(game,{r:chosen.r,q})&&q>0){chosen.q=q;hinted=false;notice('');renderChoice()}
   }
 }
}
document.addEventListener('click',e=>{
 let b=e.target.closest('button[data-act]');if(!b||b.disabled)return;
 let keyboard=e.detail===0,action=b.dataset.act;
 act(action);
 if(keyboard&&!b.isConnected){
  let next=panel.open?panel:app;
  let focus=next.querySelector('[data-act="'+action+'"]:not(:disabled)')||next.querySelector('.pickable,.held:not(:disabled),.mainbtn:not(:disabled)');
  focus?.focus({preventScroll:true})
 }
});
document.addEventListener('pointerdown',()=>{keys=false},true);
document.addEventListener('keydown',e=>{
 keys=true;
 let at=document.activeElement,step={ArrowLeft:-1,ArrowRight:1}[e.key];
 if(step&&at?.matches('.held,.stack')){
  let row=$$(at.matches('.held')?'.held:not(:disabled)':'.stack:not(:disabled)');
  row[(row.indexOf(at)+step+row.length)%row.length]?.focus({preventScroll:true});
  e.preventDefault()
 }
 if(e.key==='Escape'&&!panel.open&&view==='table'&&human()){resetChoice();renderChoice()}
});
applyMotion();scatter();home();
