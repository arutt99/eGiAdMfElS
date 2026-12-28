import {tau,clamp,rand,C,colorNames,hex,tint,canvas,shapes,Clay,face,liftPiece,movePiece,starterNames,makeFriend} from './clay.mjs';
import {pop,squish,happy,every,wake,isMuted,setMuted} from './sound.mjs';
import * as store from './store.mjs';
import * as light from './light.mjs';

const $=s=>document.querySelector(s), $$=s=>Array.from(document.querySelectorAll(s));
// ---------- Parts shared by every screen ----------
const artNames=['flour','salt','water','oil','spoon','pin','cutter','stamp','sprinkles','noodles','hand','dropper','dino','bunny','rainbow','star'];
const art=artNames.map(name=>{let img=new Image;img.src=new URL('assets/'+name+'.webp',import.meta.url);img.decode?.().catch(()=>{});return img});
const pic=(id,cls='art')=>'<img draggable="false" class="'+cls+'" src="'+art[id].src+'" alt="">';
const icons={
 play:'<path stroke="none" fill="currentColor" d="M4 4Q4 0 8 2L22 10Q25 12 22 14L8 22Q4 24 4 20Z"/>',
 sound:'<path fill="currentColor" d="M3 9H6L12 4V20L6 15H3Z"/><path d="M16 8Q19 12 16 16M19 4Q26 12 19 20"/>',
 silent:'<path fill="currentColor" d="M3 9H6L12 4V20L6 15H3Z"/><path d="M16 9L22 15M22 9L16 15"/>',
 photos:'<rect x="2" y="4" width="20" height="16" rx="3.6" fill="#83e1ef"/><circle cx="8" cy="9.5" r="2" fill="#ffdf43" stroke="none"/><path fill="#75cf66" stroke-width="1.75" d="M3 17L8 13L11 15L16 10L22 15V17Q22 20 19 20H5Q3 20 3 17Z"/>',
 home:'<path d="M2 11L11 3Q12 2 13 3L22 11M5 9V19Q5 21 7 21H10V15H14V21H17Q19 21 19 19V9" stroke-width="2.8"/>',
 next:'<path d="M4 12H20M13 5L20 12L13 19" stroke-width="3.4"/>',
 back:'<path d="M20 12H4M11 5L4 12L11 19" stroke-width="3.4"/>',
 shelf:'<path d="M15 4L7 12L15 20" stroke-width="3.6"/>',
 share:'<path d="M12 15V3M7 7L12 2L17 7M7 11H4V21H20V11H17"/>',
 check:'<path d="M4 12L10 18L21 5" stroke-width="3.8"/>',
 close:'<path d="M5 5L19 19M19 5L5 19" stroke-width="3.6"/>',
 cutout:'<path d="M12 2.5L15 9L22 9.700L16.700 14.300L18.300 21.300L12 17.600L5.700 21.300L7.300 14.300L2 9.700L9 9Z" fill="currentColor"/>',
 hole:'<rect x="2" y="2" width="20" height="20" rx="6" fill="currentColor"/><circle cx="12" cy="12" r="4.600" fill="#04a59a" stroke="none"/>',
 keep:'<rect x="2" y="2" width="20" height="20" rx="6" stroke-dasharray="3.500 4"/><circle cx="12" cy="12" r="4.600" fill="currentColor" stroke="none"/>',
 undo:'<path d="M3 10H14Q21 10 21 15T14 20H10M9 4L3 10L9 16"/>',
 redo:'<path d="M21 10H10Q3 10 3 15T10 20H14M15 4L21 10L15 16"/>',
 reset:'<path d="M4 4V10H10M4 10C6 1 20 1 21 11C22 22 8 25 4 16"/>',
 camera:'<path d="M4 7H7L9 4H15L17 7H20Q22 7 22 10V18Q22 20 20 20H4Q2 20 2 18V10Q2 7 4 7Z"/><circle cx="12" cy="13" r="3.8"/>',
 bin:'<path d="M3 6H21M9 6V3H15V6M6 6L7 21H17L18 6M10 10V17M14 10V17"/>',
 down:'<path d="M12 3V15M6 9L12 15L18 9M3 16V21H21V16"/>',
};
const svg=id=>'<svg aria-hidden="true" viewBox="0 0 24 24">'+icons[id]+'</svg>';
const node=(tag,cls,inn='')=>{let b=document.createElement(tag);b.className=cls;b.innerHTML=inn;return b};
function btn(label,inner,action,cls='milk round'){
 let b=node('button',cls,inner);b.type='button';b.setAttribute('aria-label',label);b.title=label;
 if(action)b.onclick=action;return b
}
function group(...buttons){let g=node('div','group');g.append(...buttons);return g}let screen='home',toastTimer=0;
const reducedQuery=matchMedia('(prefers-reduced-motion: reduce)');
let reduced=reducedQuery.matches;reducedQuery.addEventListener?.('change',e=>reduced=e.matches);
document.addEventListener('pointerdown',e=>{
 wake();
 if(e.target.closest?.('button:enabled,a'))pop(460,230,.094,.061)
},{capture:true});
document.addEventListener('contextmenu',e=>e.preventDefault());
function soundButton(){
 const b=btn('Sound',svg(isMuted()?'silent':'sound'),()=>{
  setMuted(!isMuted());pop(200,640);
  $$('.sound').forEach(x=>{x.innerHTML=svg(isMuted()?'silent':'sound');x.setAttribute('aria-pressed',String(!isMuted()))});
 },'milk round sound');b.setAttribute('aria-pressed',String(!isMuted()));return b
}
function toast(msg,ms=1700){
 clearTimeout(toastTimer);let el=$('#toast');
 if(!msg){el.classList.remove('show');return}
 el.textContent=msg;el.style.top='';
 if(screen==='studio'){
  // Sit in the gap above the mat when there is one, so the hint doesn't cover the dough.
  let mat=$('#board').getBoundingClientRect().top,bar=$('#sbar').getBoundingClientRect().bottom;
  el.style.top=Math.max(bar+3,mat-el.offsetHeight-7)+'px'
 }
 el.classList.add('show');toastTimer=setTimeout(()=>el.classList.remove('show'),ms)
}
function bounce(el){
 if(!reduced&&el?.animate)el.animate([{transform:'scale(1)'},{transform:'scale(1.08,.90)'},{transform:'scale(.96,1.04)'},{transform:'scale(1)'}],{duration:360})
}
function burst(x,y,n=13,colors=C.slice(0,9),scale=1){
 if(reduced)return;
 let layer=$('#effects');for(let i=0;i<n;i++){
 let a=rand(0,tau),v=rand(38,122)*scale,dx=Math.sin(a)*v,dy=Math.cos(a)*v-v*.45,s=rand(6,13)*scale;
 let p=node('b','bit');p.style.cssText='left:'+x+'px;top:'+y+'px;background:'+hex(colors[Math.floor(Math.random()*colors.length)])+';width:'+s+'px;height:'+s*rand(.5,1.5)+'px';layer.append(p);
 p.animate([{transform:'translate(-50%,-50%) scale(.4)'},{transform:'translate('+dx*.7+'px,'+dy*.8+'px) scale(1.1) rotate(90deg)',opacity:1,offset:.48},{transform:'translate('+dx+'px,'+(dy+v*.98)+'px) scale(.2) rotate(230deg)',opacity:0}],{duration:rand(480,870),easing:'ease-out'}).onfinish=()=>p.remove()
 }
}
function win(){
 let here=screen;
 happy();for(let i=1;i<=4;i++)setTimeout(()=>screen===here&&burst(i*innerWidth/5,innerHeight*.39,17,C.slice(0,9),1.4),i*80)
}
function show(id){
 closeDialog();toast('');screen=id;$('#effects').replaceChildren();
 $$('section').forEach(s=>{s.hidden=s.id!==id;s.classList.toggle('opening',s.id===id)});
 fitAll();
 document.querySelector('meta[name="theme-color"]').content=id==='home'?'#73dcf8':'#ffcc83'
}
// ---------- Making dough ----------
function swatch(c,choose,active=false){
 const i=C.indexOf(c),lab=i<0?'Rainbow':colorNames[i];
 let b=btn(lab,'',choose,'swatch'+(active?' selected':''));b.style.setProperty('--paint',i<0?'linear-gradient(135deg,#fc5465 15%,#ffcc16 34%,#46d27c 51%,#27adff 68%,#ac69f9 86%)':hex(c));b.setAttribute('aria-pressed',String(active));return b
}
function fit(el,parent,aspect=1,limit=1450){
 let w=Math.min(parent.clientWidth,parent.clientHeight*aspect,limit);if(w<=0)return;
 el.style.width=w+'px';el.style.height=w/aspect+'px'
}
// Dough is worked out on a coarse grid and lit at the screen's own sharpness. `quality` steps down on a
// device that can't keep up. Resizing wipes a canvas, so this reports when it needs drawing again.
let quality=1;
const DETAIL=1.9e6;
function sharpen(g,w,h,cssWidth){
 let k=light.ready()?clamp(cssWidth*Math.min(devicePixelRatio||1,3)*quality/w,1,Math.sqrt(DETAIL/(w*h))):1,W=Math.round(w*k),H=Math.round(h*k);
 if(g.canvas.width===W&&g.canvas.height===H)return false;
 g.canvas.width=W;g.canvas.height=H;g.setTransform(W/w,0,0,H/h,0,0);return true
}
let slow=0,lastFrame=0;
function pace(now){
 // Only back-to-back frames say anything about speed.
 let gap=now-lastFrame;lastFrame=now;
 if(gap>250)return;
 slow=clamp(slow+(gap>27?1:-.6),0,14);
 if(slow===14&&quality>.4){slow=0;quality*=.8;fitAll()}
}
function fitAll(){if(screen==='kitchen'){fit($('#station'),$('#counter'),1,880);fitBowl()}if(screen==='studio')fitStudio()}
// Phones may drop drawings while the page is in the background.
function refresh(){
 if(screen==='kitchen')fitBowl(true);
 if(screen==='studio'){fitStudio();renderNow()}
}
light.onLost(refresh);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()});
new ResizeObserver(fitAll).observe($('#counter'));
new ResizeObserver(fitAll).observe($('#playarea'));
let kitchenVersion=0,stage=0,parts=[],dyes=[],dough,progress,spoonAngle,mixing,extra,ready,delayNext,stirBase,stirFinish;
const station=$('#station'),rack=$('#rack'),bowl=$('#bowl'),mix=$('#mix'),mc=mix.getContext('2d'),toolEl=$('#ktool');
const stages=['Pour','Stir','Color','Knead','Extras'];
const prompts=['Add all four ingredients!','Stir with your finger!','Pick up to three colors!','Press and stretch!','Add some sparkle!'];
const ingredientNames=['Flour','Salt','Water','Oil'];
const goodies=['Sprinkles','Stars','Glitter','Hearts','Pearls'];
const bonusColors=[0xff62a3,0xffcd27,0xff873e,0x62d4f8,0xab6df5];
function shapeIcon(name,col,fill=true){return '<svg viewBox="0 0 100 100"><path stroke-linejoin="round" fill="'+(fill?hex(col):'none')+'" stroke="'+hex(fill?tint(col,0x310918,.14):col)+'" stroke-width="'+(fill?3:8)+'" d="'+shapes[name]+'"/></svg>'}
function extraIcon(i){
 if(i===0)return pic(8);
 if(i===1||i===3)return shapeIcon(i===1?'Star':'Heart',i===1?C[2]:C[0]);
 if(i===2)return '<svg viewBox="0 0 60 60" stroke="none"><path fill="#aa61ef" stroke="none" d="M24 4 Q26 27 43 29 Q26 31 24 56 Q22 31 3 29 Q22 27 24 4"/><path fill="#ffb21a" stroke="none" d="M46 0 Q47 13 58 14 Q47 15 46 28 Q45 15 34 14 Q45 13 46 0 M45 34 Q46 43 56 45 Q46 46 45 55 Q44 46 35 45 Q44 43 45 34"/></svg>';
 return '<svg viewBox="0 0 60 60"><circle cx="29" cy="16" r="13" fill="#b57bea" stroke="#9a58ba"/><circle cx="16" cy="37" r="13" fill="#ff94be" stroke="#dd5c90"/><circle cx="42" cy="40" r="13" fill="#48c4ff" stroke="#309cd4"/><path fill="white" stroke="none" d="M21 13a4 4 0 1 0 8 0a4 4 0 1 0 -8 0M8 32a4 4 0 1 0 8 0a4 4 0 1 0 -8 0M34 35a4 4 0 1 0 8 0a4 4 0 1 0 -8 0"/></svg>'
}
function spritz(f,i,x,y,s=1){
 const col=bonusColors[Math.floor(rand(0,bonusColors.length))];
 if(i===0){
  let a=rand(0,tau),r=3.4*s;
  for(let k=-2;k<=2;k++)f.dot(x+k*r*.84*Math.cos(a),y+k*r*.84*Math.sin(a),r,col,'bead',r,.45)
 }else if(i===1||i===3)f.shape(i===1?'Star':'Heart',x,y,rand(17,30)*s,i===1?0xffdf5a:0xff4769,'add',rand(-.8,.8));
 else if(i===2)f.dot(x,y,rand(1.8,4.1)*s,Math.random()>.44?C[9]:0xffce20,'bead');
 else f.dot(x,y,rand(4.1,8)*s,col,'bead')
}
function sprinkleMound(f,i,n,scale=1){
 for(let t=0;t<n;t++){
  let j;
  for(let tries=0;tries<80;tries++){j=Math.random()*f.z.length|0;if(f.z[j]>22)break}
  if(f.z[j]>22)spritz(f,i,j%f.w,j/f.w|0,scale)
 }
}
function startMaking(){
 parts=[];dyes=[];dough=new Clay(680,680);extra=null;show('kitchen');mixing=null;beginStep(0)
}
function beginStep(i){
 stage=i;kitchenVersion++;mixing=null;ready=false;progress=0;spoonAngle=0;
 let v=kitchenVersion;clearTimeout(delayNext);
 $('#kbar').replaceChildren(homeButton(),node('div','stepbar',stages.map((s,t)=>'<div class="stage '+(t<i?'done':t===i?'current':'')+'"'+(t===i?' aria-current="step"':'')+'><b>'+(t<i?svg('check'):t+1)+'</b><span>'+s+'</span></div>').join('')),soundButton());
 promptStep(prompts[stage]);rack.replaceChildren();bowl.hidden=i>=3;
 $('#gesture').replaceChildren();toolEl.replaceChildren();
 let tray=node('div','tray');
 if(i===0){
  mc.clearRect(0,0,680,680);
  ingredientNames.forEach((name,id)=>{
   let b=btn(name,pic(id)+name,e=>{if(!e.detail)pour(id,b)},'piece');
   b.querySelector('img').style.animationDelay=(id*.7)+'s';
   pouringDrag(b,id);tray.append(b)
  });rack.append(tray)
 }else if(i===1||i===3){
  tray.classList.add('meter');tray.innerHTML=pic(i===1?4:10)+'<div class="track"><div style="width:0%"></div></div>';rack.append(tray);
  if(i===1){
   stirBase=copyOf(mix);dough.mound([0xffe4bc],207,1.41,.35);dough.render(mc,mix.width/680);stirFinish=copyOf(mix);stir();toolEl.innerHTML=pic(4);followSpoon(249,436);
   $('#gesture').innerHTML='<span class="stir"></span>'
  }else{
   dough.mound(dyeColors(),232,.35,.13);drawDough();$('#gesture').innerHTML=pic(10,'guide')
  }
 }else if(i===2){
  dyeRack();dyePreview()
 }else{
  let base=dough.pack();
  for(let j=0;j<5;j++){
   let b=btn(goodies[j],'<div class="extrasample">'+extraIcon(j)+'</div>'+goodies[j],()=>{
    extra=extra===j?null:j;dough.load(base);
    if(extra!==null){sprinkleMound(dough,extra,extra===2?920:extra===0?145:84,1.21);
     let r=station.getBoundingClientRect();burst(r.left+r.width/2,r.top+r.height/2,19,bonusColors,1.1);
     pop(2650,500,.34,.095,0,true);pop(970,1660,.18,.038)}
    drawDough();bounce(mix);[...tray.children].forEach((b,k)=>select(b,extra===k))
   },'piece addon');tray.append(b)
  }
  rack.append(tray,nextBtn('Play!',()=>{if(kitchenVersion===v){let lump=dough;startStudio(dyeColors(),null,f=>f.take(lump,Math.min(f.w,f.h)*.359/238),true);dough=null;win()}}));
 }
 station.tabIndex=i===1||i===3?0:-1;
 fitAll();if(i>0){bounce(station);pop(320,780,.17,.07)}
}
const copyOf=c=>{let d=canvas(c.width,c.height);d.getContext('2d').drawImage(c,0,0);return d};
let bowlDirty=false;
function drawDough(){bowlDirty=false;if(dough)dough.render(mc,mix.width/680)}
function redrawDough(){if(!bowlDirty){bowlDirty=true;requestAnimationFrame(t=>{if(bowlDirty&&dough){pace(t);dough.update(mc)}bowlDirty=false})}}
function fitBowl(again=false){
 let old=stage?null:copyOf(mix);
 if(!sharpen(mc,680,680,station.clientWidth)&&!again)return;
 if(stage===1&&stirFinish)stir();
 else if(stage>1&&dough)drawDough();
 else if(!again&&old.width>1)mc.drawImage(old,0,0,680,680)
}
function select(b,on){b.classList.toggle('selected',on);b.setAttribute('aria-pressed',String(on))}
function nextBtn(name,action){return btn(name,name+svg('next'),action,'berry pill')}
function promptStep(s){$('#task').innerHTML=pic(stage%2?13:12)+s}
function pourSprite(id,el){
 let w=clamp(station.clientWidth*.37,66,200),p=node('img','flying');p.src=art[id].src;p.style.width=p.style.height=w+'px';p.draggable=false;$('#effects').append(p);
 let r=el.getBoundingClientRect();p.style.left=r.left+r.width/2-w/2+'px';p.style.top=r.top+r.height/2-w/2+'px';return p
}
function pouringDrag(el,id){
 let down=null;
 el.onpointerdown=e=>{
  if(el.disabled||down||e.button>0)return;
  el.setPointerCapture(e.pointerId);down={x:e.clientX,y:e.clientY,id:e.pointerId};
 };
 el.onpointermove=e=>{
  if(!down||e.pointerId!==down.id)return;
  if(Math.hypot(e.clientX-down.x,e.clientY-down.y)>9&&!down.obj)down.obj=pourSprite(id,el);
  if(down.obj){let p=down.obj;p.style.left=e.clientX-p.width/2+'px';p.style.top=e.clientY-p.width*.72+'px'}
 };
 el.onpointerup=e=>{
  if(!down||e.pointerId!==down.id)return;
  const d=down;down=null;
  if(d.obj){
   let a=station.getBoundingClientRect();
   if(Math.hypot(e.clientX-a.left-a.width/2,e.clientY-a.top-a.width/2)>a.width*.68){d.obj.remove();return}
  }
  pour(id,el,d.obj)
 };
 el.onlostpointercapture=()=>{down?.obj?.remove();down=null}
}
function pour(id,b,p){
 if(stage||parts.includes(id)||b.disabled){p?.remove();return}
 let v=kitchenVersion,r=station.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2,s=r.width;
 p=p||pourSprite(id,b);b.disabled=true;
 let dx=cx-parseFloat(p.style.left)-p.width/2+s*(id%2?.19:-.18),dy=cy-parseFloat(p.style.top)-p.width/2-s*.26;
 let tr='translate('+dx+'px,'+dy+'px) ';
 let ms=reduced?80:850;
 let anim=p.animate([{transform:'scale(.67)'},{transform:tr+'scale(1)',offset:.31},{transform:tr+'rotate('+(id%2?-110:115)+'deg)',offset:.58},{transform:tr+'rotate('+(id%2?-125:135)+'deg)',offset:.79},{transform:tr+'translateY(-32px) scale(.8)',opacity:0}],{duration:ms,easing:'ease-in-out'});
 anim.onfinish=()=>p.remove();
 setTimeout(()=>{
 if(kitchenVersion!==v)return;
 let isLiquid=id>=2;
 pop(isLiquid?800:2200,isLiquid?240:780,.46,.13,0,true);
 for(let t=0;t<6;t++){
  if(isLiquid)pop(rand(240,520),rand(580,760),.11,.033,t*.047);
  if(reduced)continue;
  for(let k=0;k<5;k++){
   let z=node('i','bit'),w=rand(4,12);
   z.style.cssText='top:'+ (cy-s*.14)+'px;left:'+ (cx+(id%2?1:-1)*s*.08)+'px;background:'+['#fff6dc','#ffffff','#95e8ff','#ffd737'][id]+';width:'+w+'px;height:'+w*(isLiquid?1.8:1)+'px;opacity:0';$('#effects').append(z);
   z.animate([{transform:'translate(0px,0px)',opacity:1},{transform:'translate('+rand(-s*.18,s*.18)+'px,'+rand(.18*s,.29*s)+'px)',opacity:0}],{duration:340,delay:t*37,easing:'ease-in'}).onfinish=()=>z.remove()
  }
 }
 },ms*.39);
 setTimeout(()=>{
 if(kitchenVersion!==v)return;
 parts.push(id);b.append(node('span','ok',svg('check')));renderIngredients();bounce(bowl);
 if(parts.length===4){promptStep('All in!');delayNext=setTimeout(()=>{if(v===kitchenVersion)beginStep(1)},690)}
 },ms*.73)
}
function renderIngredients(){
 let g=mc;g.clearRect(0,0,680,680);g.save();g.beginPath();g.arc(340,340,242,0,tau);g.clip();
 if(parts.includes(2)){
  let grad=g.createLinearGradient(170,160,448,550);grad.addColorStop(0,'#31bad6');grad.addColorStop(.5,'#82e3f5');grad.addColorStop(1,'#b6faff');g.fillStyle=grad;g.fillRect(0,0,680,680);
  g.strokeStyle='#e9fffd';g.lineWidth=7;g.lineCap='round';
  for(let a of [.2,2.2,3.9,5.5]){g.beginPath();g.arc(340,340,225,a,a+.41);g.stroke()}
  for(let t=0;t<27;t++){let x=rand(100,580),y=rand(110,558);g.beginPath();g.lineWidth=2;g.arc(x,y,rand(2,10),0,tau);g.stroke()}
 }
 if(parts.includes(3)){
  for(let i=0;i<14;i++){let x=i?rand(135,545):455,y=i?rand(180,510):283,r=i?rand(5,33):105;
  let grad=g.createRadialGradient(x-r*.25,y-r*.25,2,x,y,r);
  grad.addColorStop(0,'#fff8a6');grad.addColorStop(.85,'#ffce2c');grad.addColorStop(1,'#df8821');g.fillStyle=grad;
  g.beginPath();g.arc(x,y,r,0,tau);g.fill();g.beginPath();g.strokeStyle='#fff6bf';g.lineCap='round';g.lineWidth=.1*r;g.arc(x,y,r*.81,3.5,4.38);g.stroke()}
 }
 for(let id of [0,1])if(parts.includes(id)){
  const salt=id===1,r=salt?85:172,x=salt?436:301,y=salt?418:310;
  let grad=g.createRadialGradient(x-r*.24,y-r*.3,2,x,y,r);
  grad.addColorStop(0,'#fffffc');grad.addColorStop(.64,salt?'#eef4ff':'#fff6e5');grad.addColorStop(1,salt?'#b8bcc9':'#d8bda1');
  g.shadowColor='#8154354f';g.shadowBlur=19*mix.width/680;g.shadowOffsetY=11*mix.width/680;
  g.beginPath();for(let t=0;t<tau;t+=.05){let h=r*rand(.92,1.04);g.lineTo(x+Math.cos(t)*h,y+Math.sin(t)*h)}g.fillStyle=grad;g.fill();g.shadowColor='transparent';
  for(let i=0;i<(salt?1900:8300);i++){
   let a=rand(0,tau),v=(Math.random()**.57)*r*(i%10?1:1.33),s=rand(.7,salt?5.5:4.6);
   g.fillStyle=Math.random()<.57?'#ffffff89':salt?'#748bb02e':'#c88f4b20';g.beginPath();
   if(salt)g.rect(x+v*Math.sin(a),y+v*Math.cos(a),s,s);else g.arc(x+v*Math.cos(a),y+v*Math.sin(a),s,0,tau);g.fill()
  }
 }
 g.restore()
}
function followSpoon(x,y){
 let a=Math.atan2(y-340,x-340),r=Math.min(Math.hypot(y-340,x-340),177);
 toolEl.style.left=(340+Math.cos(a)*r)/6.8+'%';toolEl.style.top=(340+Math.sin(a)*r)/6.8+'%';
 toolEl.style.rotate='0deg';if(toolEl.firstChild){toolEl.firstChild.style.transformOrigin='21% 78%';toolEl.firstChild.style.transform='rotate('+((x-340)*.085)+'deg)'}
}
function dyeColors(){return dyes.includes(-1)?[C[0],C[1],C[2],C[4],C[5],C[7],C[8]]:dyes.length?dyes:[0xffe4bc]}
function dyeRack(){
 rack.replaceChildren();let tray=node('div','tray hues');
 for(let c of [...C.slice(0,9),0xfff5dd,-1])tray.append(swatch(c,()=>{
  if(dyes.includes(c))dyes=dyes.filter(x=>x!==c);
  else if(c===-1||dyes.includes(-1))dyes=[c];
  else{if(dyes.length===3)dyes.shift();dyes.push(c)}
  dyeRack();dyePreview();bounce(mix);pop(270,809,.2,.065);
  if(!reduced&&dyes.includes(c)){
   let drop=node('div','pipette',pic(11));station.append(drop);
   let offset=c===-1?0:([0,25,60,114,164,203,239,274,329,0][C.indexOf(c)]||0);
   if(c!==-1)drop.firstChild.style.filter='hue-rotate('+(offset+33)+'deg)';
   drop.animate([{transform:'translate(47%,-22%) rotate(14deg)',opacity:0},{transform:'translate(0,0)',opacity:1,offset:.34},{transform:'scale(.94,1.04)',opacity:1,offset:.58},{transform:'translate(12%,-29%) rotate(-8deg)',opacity:0}],{duration:490,easing:'ease-out'}).onfinish=()=>drop.remove()
  }
  let r=station.getBoundingClientRect();burst(r.left+r.width*.5,r.top+r.height*.5,10,dyeColors())
 },dyes.includes(c)));
 rack.append(tray,nextBtn('Knead',()=>beginStep(3)))
}
function dyePreview(){dough.mound(dyeColors(),204,.25,.1);drawDough()}
function stir(){
 let p=progress,g=mc;g.clearRect(0,0,680,680);g.save();
 g.translate(340,340);g.rotate(spoonAngle);g.scale(1-.24*p,1-.24*p);
 g.globalAlpha=1-p;g.drawImage(stirBase,-340,-340,680,680);g.restore();
 g.save();g.globalAlpha=clamp(p*1.35);g.translate(340,340);g.rotate(spoonAngle*.75);let k=1.11-.11*p;g.scale(k,k);g.drawImage(stirFinish,-340,-340,680,680);g.restore();
 if(p<.97){
  g.save();g.translate(340,340);g.rotate(spoonAngle*1.24);g.lineCap='round';g.globalAlpha=(1-p)*.68;
  for(let i=0;i<3;i++){g.beginPath();g.rotate(tau/3);g.strokeStyle=['#fff6df','#eac594','#fffce7'][i];g.lineWidth=17+12*p;g.arc(7,0,125+i*19,.15,1.9);g.stroke()}g.restore()
 }
}
function kPos(e){let r=mix.getBoundingClientRect();return {x:clamp((e.clientX-r.left)/r.width,0,1)*680,y:clamp((e.clientY-r.top)/r.height,0,1)*680}}
function work(e,first){
 if(ready||!mixing||mixing.id!==e.pointerId||screen!=='kitchen')return;
 let {x,y}=kPos(e),dx=x-mixing.x,dy=y-mixing.y,dist=Math.hypot(dx,dy);
 if(!first&&dist<4)return;
 mixing.x=x;mixing.y=y;
 if(stage===1){
  followSpoon(x,y);spoonAngle+=first?.56:Math.min(1,dist*.012);
  progress=clamp(progress+(first?.095:Math.min(.066,dist/1750)));stir();
  every(107,()=>{pop(880,240,.2,.082,0,true);pop(137,268,.19,.046)})
 }else if(stage===3){
  progress=clamp(progress+(first?.105:Math.min(.067,dist/1320)));
  let a=Math.atan2(y-340,x-340),r=Math.min(186,Math.hypot(y-340,x-340));
  x=340+r*Math.cos(a);y=340+r*Math.sin(a);
  if(!first)dough.drag(x,y,clamp(dx,-46,46),clamp(dy,-46,46),158);
  dough.press(x,y,86,first?.8:.07);
  redrawDough();squish(first)
 }
 let m=$('.track div');if(m)m.style.width=(progress*100)+'%';
 if(progress>=1){
  let v=kitchenVersion;ready=true;mixing=null;happy();toolEl.innerHTML='';promptStep(stage===1?'Nice stirring!':'So squishy!');
  if(stage===3)ripple(500,dough.rounding(238),()=>v===kitchenVersion);
  burst(e.clientX,e.clientY,14);delayNext=setTimeout(()=>{if(kitchenVersion===v)beginStep(stage+1)},830)
 }
}
// Run something that changes the dough a little every frame.
function ripple(ms,change,live){
 let from=0;
 const step=t=>{
  if(!live()||!dough)return;
  from||=t;let k=reduced?1:clamp((t-from)/ms);change(k);redrawDough();if(k<1)requestAnimationFrame(step)
 };requestAnimationFrame(step)
}
// Between presses the lump is gathered back up, the way you'd fold dough back over itself.
function gather(){
 let v=kitchenVersion;if(stage!==3||ready||!dough)return;
 ripple(230,()=>dough.press(340,340,186,-.13),()=>v===kitchenVersion&&!mixing&&!ready)
}
station.onpointerdown=e=>{
 if(e.button>0||mixing||ready)return;
 if(stage===0){let b=$('#rack .piece:not(:disabled)');if(b)bounce(b);return}
 if(stage===4||stage===2){bounce(mix);squish(true);return}
 station.setPointerCapture(e.pointerId);$('#gesture').replaceChildren();mixing={id:e.pointerId,...kPos(e)};work(e,true)
};
station.onpointermove=e=>work(e,false);
// Stirring and kneading with the keyboard: Space or Enter works the dough around the bowl.
station.onkeydown=e=>{
 if(e.key!==' '&&e.key!=='Enter'||ready||stage!==1&&stage!==3)return;
 e.preventDefault();$('#gesture').replaceChildren();
 let r=mix.getBoundingClientRect(),a=progress*15,at={pointerId:-1,clientX:r.left+r.width*(.5+.22*Math.cos(a)),clientY:r.top+r.height*(.5+.22*Math.sin(a))};
 mixing={id:-1,...kPos(at)};work(at,true);mixing=null;gather()
};
station.onlostpointercapture=station.onpointerup=station.onpointercancel=e=>{if(mixing?.id===e.pointerId){mixing=null;gather()}};

// ---------- Sculpting ----------
const cv=$('#clay'),ctx=cv.getContext('2d'),options=$('#options'),tools=$('#tools'),actor=$('#acting'),palette=$('#colors');
let field=null,baseBatch,undoList=[],redoList=[],strokes=new Map(),undoBtn,redoBtn,active=0,sz=1,hue=C[4],rain=0,cutter=0;
// `touched` is true once this dough differs from how it started; `savedData` is what My Art holds.
let touched=false,savedData=null,savedId=null,pendingRedo=null;
const sameBytes=(a,b)=>{if(!a||!b||a.length!==b.length)return false;for(let i=0;i<a.length;i++)if(a[i]!==b[i])return false;return true};
const toolNames=['Squish','Roll','Shapes','Noodles','Stamp','Faces','Extras'],toolArt=[10,5,6,9,7,13,8];
const choices=[
 ['Stretch','Poke','Paint','Slice','Ball','Move'],
 ['Smooth','Stripes','Bumps','Zigzag'],
 ['Star','Heart','Flower','Bunny','Dino','Butterfly','Fish','Moon','Cloud','Circle','Bolt','Cat'],
 ['Rope','Twist','Pasta','Beads','Ribbon'],
 ['Paw','Smile','Star','Heart','Flower','Bolt','Moon','Bunny','Butterfly','Cat'],
 ['Happy','Sleepy','Eye','Smile','Blush','Bow'],
 [...goodies,'Flowers']
];
const choice=[0,0,0,0,0,0,0],sizes=[.58,1,1.56],modes=['Add','Hole','Keep'];
const hints=[
 ['Pull the dough with your finger','Tap to make dents','Paint the dough','Slice through the dough','Tap to add a dough ball','Drag a whole piece of dough'],
 ['Drag to roll it flat','Roll stripes into the dough','Roll little dimples','Roll a zigzag pattern'],
 ['Tap to add shapes','Cut holes in the dough','Keep just one cutout'],
 ['Draw a squiggly rope','Draw a twisty rope','Make spaghetti!','Draw a string of beads','Make a wavy ribbon'],
 ['Press a stamp into the dough'],
 ['Tap to add a happy face','Tap to add a sleepy face','Tap to add an eye','Tap to add a smile','Tap to add rosy cheeks','Tap to add a bow'],
 ['Tap or drag to decorate']
];
function fitStudio(){
 if(!field)return;
 const p=$('#playarea'),a=field.w/field.h,col=getComputedStyle(p).flexDirection==='column',gap=parseFloat(getComputedStyle(p).gap)||0;
 let w=Math.min(p.clientWidth-(col?0:palette.offsetWidth+gap),(p.clientHeight-(col?palette.offsetHeight+gap:0))*a,1450);
 w=Math.max(8,Math.floor(w));$('#board').style.width=w+'px';$('#board').style.height=w/a+'px';
 if(sharpen(ctx,field.w,field.h,w))renderNow()
}
function startStudio(batch=[C[8]],record=null,starter=null,made=false){
 finishStroke();flushDraft();
 kitchenVersion++;show('studio');strokes.clear();undoList=[];redoList=[];choice.fill(0);
 active=0;sz=1;cutter=0;hue=batch[0]===C[4]?C[8]:C[4];rain=0;
 const portrait=innerHeight>innerWidth;
 let w=record?.w||(portrait?538:764),h=record?.h||(portrait?610:504);field=new Clay(w,h);
 if(record)field.load(record.data);
 else if(starter)starter(field);
 else field.mound(batch,Math.min(w,h)*.359,3.7,.92);
 let now=field.pack();baseBatch=record?.base||now;
 // Dough you mixed yourself is worth keeping before the first poke; a plain ball is not.
 touched=made||record===draft&&!!draft;savedData=record&&(record!==draft||draft.saved)?now:null;savedId=savedData?record.savedId||record.id:null;
 if(made)noteDraft(now);
 $('#gesture').replaceChildren();undoBtn=btn('Undo',svg('undo'),()=>historyStep(false));redoBtn=btn('Redo',svg('redo'),()=>historyStep(true));
 let reset=btn('New dough or clear mat',svg('reset'),resetMenu);
 $('#sbar').replaceChildren(group(homeButton(),undoBtn,redoBtn,reset),node('div','prompt'),group(soundButton(),photosButton(),btn('Save',svg('camera')+'Save',saveArt,'berry pill')));
 tools.replaceChildren();toolNames.forEach((name,i)=>tools.append(btn(name,pic(toolArt[i])+name,()=>changeTool(i),'piece')));
 palette.replaceChildren();
 for(let col of [...C,-1])palette.append(swatch(col,()=>{
  hue=col;selectHue();if(active===0&&(choice[0]<2||choice[0]===5)){choice[0]=2;changeTool(0)}
  else if(active===1||active===4||active===6||active===5&&choice[5]!==5||active===2&&cutter!==0||active===0&&choice[0]===3){choice[0]=2;changeTool(0)}
  pop(240,530,.14,.07)
 },col===hue));
 updateHistory();changeTool(0,false);fitStudio();renderNow();requestAnimationFrame(fitStudio);
 if(!record&&!starter)bounce(cv)
}
function selectHue(){[...palette.children].forEach((el,i)=>select(el,hue===([...C,-1])[i]))}
function updateHistory(){undoBtn.disabled=!undoList.length;redoBtn.disabled=!redoList.length}
function checkpoint(){settle();undoList.push(field.pack());pendingRedo=redoList;redoList=[];updateHistory()}
// Close the change that checkpoint opened. A stroke that changed nothing leaves no trace in the history.
function settle(){
 if(!pendingRedo||!field)return;
 let now=field.pack();
 if(sameBytes(now,undoList.at(-1))){undoList.pop();redoList=pendingRedo}
 else{if(undoList.length>16)undoList.shift();touched=true;noteDraft(now)}
 pendingRedo=null;updateHistory()
}
function historyStep(forward){
 finishStroke();let from=forward?redoList:undoList,to=forward?undoList:redoList;if(!from.length)return;
 let now=from.pop();to.push(field.pack());field.load(now);renderNow();updateHistory();touched=true;noteDraft(now);pop(350,forward?750:190,.2)
}
let dirty=false;
function renderNow(){dirty=false;if(field)field.render(ctx,cv.width/field.w)}
function redraw(){if(!dirty){dirty=true;requestAnimationFrame(t=>{if(dirty&&field){pace(t);field.update(ctx)}dirty=false})}}
function changeTool(i,speak=true){
 finishStroke();active=i;[...tools.children].forEach((el,k)=>select(el,k===active));
 let row=node('div','tray'+(i===2||i===4||i===6?' cells':'')+(i===4?' ten':'')),msg=hints[i][i===2?cutter:choice[i]]||hints[i][0];
 choices[i].forEach((name,k)=>{
  const isShape=i===2||i===4,isExtra=i===6;
  let html=isShape?shapeIcon(name,C[[1,8,5,7,4,0,6,2,4,8,1,7][k]],i===2):isExtra?(k===5?shapeIcon('Flower',C[8]):extraIcon(k)):name;
  let b=btn(name,html,()=>{choice[i]=k;changeTool(i)},isShape||isExtra?'option':'chip');select(b,choice[i]===k);row.append(b)
 });
 options.replaceChildren();
 if(i===2){
  let modeBtn=btn('Shape mode, '+modes[cutter],svg(['cutout','hole','keep'][cutter])+modes[cutter],()=>{cutter=(cutter+1)%3;changeTool(i)},'mint pill mode');options.append(modeBtn)
 }
 options.append(row);
 options.append(btn('Size, '+['small','medium','large'][sz],'<b style="width:'+([27,46,68][sz])+'%"></b>',()=>{sz=(sz+1)%3;changeTool(active,false);toast(['Small','Medium','Large'][sz],850)},'round milk'));
 $('#sbar .prompt').innerHTML=pic(12)+msg;
 if(speak&&getComputedStyle($('#sbar .prompt')).display==='none')toast(msg,1130);else toast('');
 fitStudio()
}
function colorTurn(d=0){
 if(hue!==-1)return hue;
 const colors=[C[0],C[1],C[2],C[3],C[4],C[5],C[7],C[8]];
 rain=(rain+d*.016)%colors.length;return tint(colors[rain|0],colors[(Math.floor(rain)+1)%colors.length],rain%1)
}function getPoint(e){
 let r=cv.getBoundingClientRect();
 return {x:clamp((e.clientX-r.left)*field.w/r.width,2,field.w-3),y:clamp((e.clientY-r.top)*field.h/r.height,2,field.h-3)}
}
function floatTool(x,y,kind){
 const w=field.w,h=field.h,k=choice[active],s=sizes[sz];
 actor.style.left=x/w*100+'%';actor.style.top=y/h*100+'%';actor.style.width=(kind===5?333:kind===7?129:kind===8?96:110)*s/w*100+'%';
 if(!actor.firstChild||actor.dataset.id!==String(kind)){actor.innerHTML=pic(kind);actor.dataset.id=String(kind)}
 actor.style.transform=kind===5?'translate(-50%,-50%) rotate(45deg)':kind===8?'translate(-15%,-87%) rotate(-28deg)':'translate(-30%,-76%)';
 actor.hidden=false
}
// With a mouse there is no finger to hide the spot, so show how big the tool is before it lands.
function preview(e){
 const el=$('#ring'),k=choice[active],s=sizes[sz];
 if(e.pointerType!=='mouse'||!field||strokes.size||active===0&&k===5){el.hidden=true;return}
 let shape=active===2||active===4?choices[active][k]:'',size=(active===4?87:active===2?(cutter===2?270:144):2*[[82,41,28,10,62][k],62,0,17,0,k===2||k===4?66:62,34][active])*s;
 let {x,y}=getPoint(e),id=shape||'ring';
 if(el.dataset.id!==id){el.dataset.id=id;el.innerHTML=shape?shapeIcon(shape,0xffffff,false):'';el.classList.toggle('circle',!shape)}
 el.style.left=x/field.w*100+'%';el.style.top=y/field.h*100+'%';el.style.width=size/field.w*100+'%';el.hidden=false
}
function finishStroke(){
 strokes.clear();actor.hidden=true;actor.replaceChildren();if(field)field.base=null;settle()
}function toolDown(e){
 if(screen!=='studio'||e.button>0||strokes.size>=3||strokes.size&&(active!==0||choice[0]===5))return;
 toast('');$('#ring').hidden=true;cv.setPointerCapture(e.pointerId);
 let {x,y}=getPoint(e),s=sizes[sz],k=choice[active],col=colorTurn(58),f=field;
 if(!strokes.size)checkpoint();
 let p={x,y,moved:0,dx:0,dy:1};strokes.set(e.pointerId,p);
 if(active===3){f.base=f.drape();pop(130,280,.15)}
 if(active===0&&k===5){
  p.lift=liftPiece(f,x,y);
  if(!p.lift){p.once=true;toast('Start on a piece of dough')}
 }else if(active===0&&k===4){f.dot(x,y,62*s,col,'ball');p.once=true}
 else if(active===2||active===4){
  let mode=active===4?'stamp':['add','hole','trim'][cutter],name=choices[active][k],size=(active===4?87:cutter===2?270:144)*s;
  f.shape(name,x,y,size,col,mode);p.once=true;
  if(mode==='trim'&&f.empty){f.load(undoList.at(-1));toast('Try cutting closer to the dough!')}
  actor.style.cssText='left:'+x/f.w*100+'%;top:'+y/f.h*100+'%;width:'+size/f.w*100+'%;transform:translate(-50%,-50%)';
  actor.innerHTML=shapeIcon(name,0x049d9d,false);actor.dataset.id='-1';actor.hidden=false;
  if(!reduced){
   let outline=actor.cloneNode(true);outline.removeAttribute('id');outline.className='pressShape';actor.after(outline);
   outline.animate([{scale:'1.20',opacity:.7},{scale:'1',opacity:1,offset:.38},{scale:'1.08',opacity:0}],{duration:410}).onfinish=()=>outline.remove()
  }
  actor.hidden=true;
  pop(300,118,.13,.075);pop(1150,490,.2,.044,.05,true);
 }else if(active===5){face(f,x,y,s,k,col);p.once=true;burst(e.clientX,e.clientY,6,[C[8],C[2]],.55)}
 else applyTool(p,x,y,0,0,true);
 redraw();squish(true);
 if(active===0&&k===1)lean(p,f)
}
// Keep a finger down and the dent goes on sinking.
function lean(p,f){
 let n=0;const step=()=>{
  if(field!==f||![...strokes.values()].includes(p)||n++>45)return;
  if(n>7){f.press(p.x,p.y,34*sizes[sz],.09);redraw()}
  requestAnimationFrame(step)
 };requestAnimationFrame(step)
}
function applyTool(p,x,y,dx,dy,first){
 let f=field,s=sizes[sz],k=choice[active],dist=Math.hypot(dx,dy);
 let col=colorTurn(dist);
 if(active===0){
  if(k===0){if(first)f.press(x,y,53*s,.44);else f.drag(x,y,dx,dy,117*s)}
  else if(k===1)f.press(x,y,34*s,first?.95:.16,first?.35:0);
  else f.dot(x,y,(k===2?28:12)*s,col,k===2?'paint':'cut');
 }else if(active===1){
  floatTool(x,y,5);
  let r=96*s;for(let j=0;j<(first?3:1);j++)f.roll(x,y,r);
  if(k>0){
   let z=f.z,w=f.w;
   for(let v=Math.max(2,y-r*.33|0);v<Math.min(f.h-2,y+r*.33);v++)for(let u=Math.max(2,x-r|0);u<Math.min(w-2,x+r);u++){
    let i=v*w+u;if(!z[i])continue;
    let wave=k===1?Math.sin(v/(3.7*s)):k===2?Math.sin(v/(4*s))*Math.cos(u/(4*s)):Math.sin((v+Math.abs((u/s)%32-16)*s)/(4.1*s));
    z[i]=Math.max(2,z[i]-(wave+1)*.95*(first?1:dist/(8*s))*Clay.end((u-x)/r))
   }
  }
 }else if(active===3){
  const a=p.moved;
  if(k===0)f.dot(x,y,17*s,col,'rope');
  if(k===1){
   let w=10*s*Math.sin(a/(12*s));
   f.dot(x-p.dy*w,y+p.dx*w,12*s,col,'rope');
   f.dot(x+p.dy*w,y-p.dx*w,12*s,tint(col,0xffeeee,.72),'rope')
  }
  if(k===2){
   if(first){f.dot(x,y,4*s,col,'rope')}
   else for(let j=-2;j<=2;j++)f.dot(x+j*p.dy*9*s,y-j*p.dx*9*s,4*s,col,'rope')
  }
  if(k===3&&(first||a-p.last>=24*s)){p.last=a;f.dot(x,y,12*s,col,'rope')}
  if(k===4){
   let bend=Math.sin(a/(16*s))*13*s,u=x-p.dy*bend,v=y+p.dx*bend;
   f.dot(u,v,13*s,col,'rope');
   f.dot(u+p.dy*9*s,v-p.dx*9*s,6*s,tint(col,0xffffff,.55),'rope')
  }
 }else if(active===6){
  if(k===5){
   if(first||p.moved-p.last>=44*s){p.last=p.moved;f.shape('Flower',x,y,s*50,bonusColors[Math.random()*5|0],'add',rand(0,1));f.dot(x,y,7*s,C[2],'ball')}
  }else{
   floatTool(x,y,8);
   let n=k===2?20:k===0?4:2;
   for(let j=0;j<n;j++)spritz(f,k,x+rand(-30,30)*s,y+rand(-30,30)*s,s)
  }
 }
}
function toolMove(e){
 let p=strokes.get(e.pointerId);if(!p||p.once)return;
 // A fast finger reports several points a frame; ropes and slices need them all to stay curvy.
 let points=p.lift||active===1||active===0&&choice[0]===0?[]:e.getCoalescedEvents?.()||[];
 for(let one of points.length?points:[e])stretchTo(p,one)
}
function stretchTo(p,e){
 let {x,y}=getPoint(e),dx=x-p.x,dy=y-p.y,d=Math.hypot(dx,dy),s=sizes[sz];
 if(d<1.2)return;
 if(p.lift){movePiece(field,p.lift,x,y);redraw();return}
 let gap=(active===3?3.5:active===6?16:active===0&&choice[0]===0?clamp(d/3,12,26):active===0&&choice[0]===3?2.5:active===1?clamp(d/4,8,20):8)*s;
 if(d<gap*.55&&active===6)return;
 let steps=clamp(Math.ceil(d/gap),1,170);
 for(let i=1;i<=steps;i++){
  p.moved+=d/steps;
  let ease=p.moved<d+1?1:.23;
  p.dx=p.dx*(1-ease)+dx/d*ease;p.dy=p.dy*(1-ease)+dy/d*ease;
  applyTool(p,p.x+dx*i/steps,p.y+dy*i/steps,dx/steps,dy/steps,false)
 }
 p.x=x;p.y=y;redraw();
 if(active===6||active===1||active===3)every(104,()=>{pop(active===1?280:920,active===6?1900:360,.22,.084,0,true);if(active===3)pop(196,rand(80,188),.15,.04)});
 else squish()
}
function toolUp(e){
 if(!strokes.has(e.pointerId))return;
 if(!reduced&&!actor.hidden&&actor.firstChild){
  let lift=actor.cloneNode(true);lift.removeAttribute('id');lift.className='pressShape';actor.after(lift);
  lift.animate([{translate:'0 0',opacity:1},{translate:'0 -15%',opacity:0}],{duration:165}).onfinish=()=>lift.remove()
 }
 strokes.delete(e.pointerId);if(!strokes.size){finishStroke();if(active===3)pop(350,141,.12,.047)}
}
cv.addEventListener('pointerdown',toolDown);cv.addEventListener('pointermove',e=>{toolMove(e);preview(e)});cv.addEventListener('pointerleave',()=>{$('#ring').hidden=true});
for(let name of ['pointerup','pointercancel','lostpointercapture'])cv.addEventListener(name,toolUp);
window.addEventListener('blur',finishStroke);
document.addEventListener('keydown',e=>{
 if(screen!=='studio'||$('#dialog').open)return;
 if(!e.metaKey&&!e.ctrlKey)return;
 let key=e.key.toLowerCase();
 if(key==='z'){e.preventDefault();historyStep(e.shiftKey)}
 if(key==='y'){e.preventDefault();historyStep(true)}
});

// ---------- Dialogs and My Art ----------
const dialog=$('#dialog');
let sessionArt=new Map(),dialogVersion=0;
function closeDialog(){dialogVersion++;if(dialog.open)dialog.close();dialog.replaceChildren()}
function modal(title,wide=false){
 finishStroke();toast('');dialogVersion++;dialog.className=wide?'wide':'';
 dialog.replaceChildren(btn('Close',svg('close'),closeDialog,'round milk x'),node('h1','',title));
 dialog.setAttribute('aria-label',title);if(!dialog.open)dialog.showModal();dialog.scrollTop=0;dialog.focus({preventScroll:true});return dialog
}
dialog.onclick=e=>{if(e.target===dialog){let r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)closeDialog()}};
function ask(title,msg,label,action,mascot=13,cancel=closeDialog){
 const box=modal(title);
 box.append(node('div','mascot',pic(mascot)),node('p','',msg),group(btn('Cancel','Cancel',cancel,'milk pill'),btn(label,label,()=>{closeDialog();action()},'berry pill')))
}
function resetMenu(){
 modal('Fresh start').append(node('p','','Reset brings your dough back. Clear gives you an empty mat.'),node('div','mascot',pic(14)),
 group(btn('Reset dough',svg('reset')+'Reset',()=>{closeDialog();checkpoint();field.load(baseBatch);redraw();settle();bounce(cv)},'mint pill'),
 btn('Clear mat',svg('bin')+'Clear',()=>{closeDialog();checkpoint();field.clear();redraw();settle();choice[3]=0;changeTool(3)},'milk pill')),
 group(btn('Starter designs','Starter designs',starters,'sun pill'),btn('New batch','New batch',()=>fresh(startMaking,resetMenu),'berry pill')))
}const THUMB=440;
const photo=(src,alt)=>node('div','photo','<img src="'+src+'" alt="'+alt+'">');
// The mat as a picture: at its own shape for a download, or squared off for a thumbnail.
function framed(f,scale=1,square=false){
 let w=f.w,h=f.h,W=square?Math.max(w,h):w,H=square?W:h,out=canvas(Math.round(W*scale),Math.round(H*scale)),g=out.getContext('2d');
 g.imageSmoothingQuality='high';g.scale(scale,scale);let grad=g.createLinearGradient(0,0,W,H);
 grad.addColorStop(0,'#baf3e8');grad.addColorStop(1,'#89d4d4');g.fillStyle=grad;g.fillRect(0,0,W,H);
 g.save();g.setLineDash([6,7]);g.lineWidth=2;g.strokeStyle='#ffffffa3';g.strokeRect(12,12,W-24,H-24);g.restore();
 // On a bigger mat the shadows have room to fall past the edge of the old one.
 if(W!==w||H!==h){let room=new Clay(W,H);room.take(f,1);f=room}
 f.render(g,scale,false);return out
}
function thumb(f,size=THUMB){return framed(f,size/Math.max(f.w,f.h),true).toDataURL('image/jpeg',.88)}
async function keepArt(from){
 let id=Date.now(),f=new Clay(from.w,from.h);f.load(from.data);
 let model={id,w:from.w,h:from.h,data:from.data},card={id,img:thumb(f)};
 try{await store.save(model,card)}catch{sessionArt.set(id,{model,card})}
 return {model,card}
}
// The picture already saved for this exact dough, so saving twice doesn't make a twin.
async function savedCopy(data){
 if(!savedId||!sameBytes(data,savedData))return null;
 let id=savedId,card=sessionArt.get(id)?.card||(await store.list().catch(()=>[])).find(c=>c.id===id);
 return card&&{model:{id,w:field.w,h:field.h,data},card}
}
async function saveArt(){
 finishStroke();
 if(field.empty){toast('Add a little dough first!');return}
 modal('Saving…');
 let f=field,data=f.pack(),version=dialogVersion,kept=await savedCopy(data),again=!!kept;
 if(!kept){
  kept=await keepArt({w:f.w,h:f.h,data});
  if(field===f){savedId=kept.model.id;savedData=data;noteDraft(f.pack())}
 }
 if(dialogVersion!==version||!dialog.open)return;
 let local=!sessionArt.has(kept.model.id),box=modal(again?'Already in My Art!':local?'Saved to My Art!':'Made with love!');
 box.append(photo(kept.card.img,'Your creation'));
 if(!local)box.append(node('p','','Only available until you close this page. Download a picture to keep it.'));
 box.append(group(btn('My Art',svg('photos')+'My Art',gallery,'milk pill'),btn('Keep playing','Keep playing',closeDialog,'mint pill')),exportButton(kept.model));
 if(!again)win()
}
// Phones share the picture, which is how it reaches Photos. Everything else downloads it.
const touchFirst=matchMedia('(pointer: coarse)').matches;
function exportButton(model){
 const name='Dough-Buddies-'+model.id+'.png',share=touchFirst&&!!navigator.canShare?.({files:[new File([],name,{type:'image/png'})]});
 const label=share?'Share picture':'Download picture',b=btn(label,svg(share?'share':'down')+label,async()=>{
  b.disabled=true;
  try{
   let f=new Clay(model.w,model.h);f.load(model.data);
   let blob=await new Promise((ok,no)=>framed(f,2).toBlob(x=>x?ok(x):no(Error('No picture')),'image/png'));
   if(share)await navigator.share({files:[new File([blob],name,{type:'image/png'})]});
   else{let a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),20000)}
  }catch(e){if(e?.name!=='AbortError'&&b.isConnected)b.lastChild.textContent='That didn’t work. Try again?'}
  b.disabled=false
 },'export');return b
}
async function gallery(note=''){
 let box=modal('My Art',true),v=dialogVersion;
 let holder=node('div','artgrid');
 box.append(group(btn('Starter designs',pic(14)+'Starter designs',starters,'sun pill')),holder);
 let cards=[],available=true;
 try{cards=await store.list()}catch{available=false}
 if(v!==dialogVersion||!dialog.open)return;
 for(let {card} of sessionArt.values())cards.push(card);
 if(!cards.length)holder.append(node('div','empty',pic(15)+'<p>Save a dough creation and it will pop up here!</p>'));
 cards.sort((a,b)=>b.id-a.id).forEach((c,i)=>holder.append(btn('Creation '+(cards.length-i),'<img alt="" src="'+c.img+'">',()=>viewArt(c),'tile')));
 if(cards.length||!available||typeof note==='string'&&note)box.append(node('p','fine',typeof note==='string'&&note||(available&&!sessionArt.size?'Saved in this browser on this device.':'Some creations are only available while this page is open.')))
}
async function viewArt(card){
 let v=dialogVersion,model;
 try{model=sessionArt.get(card.id)?.model||await store.read(card.id)}catch{}
 if(v!==dialogVersion||!dialog.open)return;
 if(!model){gallery('That one could not be opened.');return}
 let box=modal('My creation');
 let del=btn('Delete',svg('bin'),()=>ask('Delete this one?','This will remove it from My Art.','Delete',async()=>{
  try{if(!sessionArt.delete(card.id))await store.remove(card.id)}catch{gallery('Could not delete that one. Please try again.');return}
  // What's on the mat may be this very piece, which is now unsaved again.
  if(savedId===card.id)savedId=savedData=null;
  if(draft?.savedId===card.id){draft.saved=false;draft.savedId=null;store.saveDraft(draft).catch(()=>{})}
  gallery()
 },13,gallery));
 box.append(photo(card.img,'Your creation'),
 group(btn('Back',svg('back'),()=>gallery()),btn('Play with it','Play with it',()=>fresh(()=>startStudio(undefined,model),gallery),'mint pill'),del),exportButton(model))
}
let starterPics=[];
async function starters(){
 let box=modal('Starter designs',true),grid=node('div','artgrid'),v=dialogVersion;
 box.append(node('p','','Pick a buddy to change and decorate.'),grid,group(btn('My Art',svg('photos')+'My Art',()=>gallery(),'milk pill')));
 let tiles=starterNames.map((name,i)=>btn(name,'<img src="'+(starterPics[i]||BLANK)+'" alt="">'+name,()=>{
  if(screen==='studio'){checkpoint();field.clear();makeFriend(field,i);baseBatch=field.pack();redraw();settle();closeDialog();changeTool(0);bounce(cv);happy()}
  else fresh(()=>{startStudio(undefined,null,f=>makeFriend(f,i));happy()},starters)
 },'tile'));
 grid.append(...tiles);
 // Drawn once, one per frame, so the dialog opens right away.
 for(let i=0;i<tiles.length;i++)if(!starterPics[i]){
  await new Promise(requestAnimationFrame);
  if(v!==dialogVersion)return;
  let f=new Clay(460,460);makeFriend(f,i);starterPics[i]=thumb(f);tiles[i].firstChild.src=starterPics[i]
 }
}
const BLANK='data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';

// ---------- Title screen ----------
async function home(){
 if(screen==='studio'){finishStroke();flushDraft();leave();return}
 // A bowl nobody has touched has nothing to lose.
 if(!stage&&!parts.length&&!$('#effects .flying')){leave();return}
 ask('Leave the kitchen?','This batch isn’t finished yet, so it will start over next time.','Leave',leave,12)
}
function leave(){
 kitchenVersion++;clearTimeout(delayNext);show('home');field=null;dough=null;undoList=[];redoList=[];baseBatch=stirBase=stirFinish=null;
 rack.replaceChildren();$('#gesture').replaceChildren();toolEl.replaceChildren();
 tools.replaceChildren();$('#sbar').replaceChildren();options.replaceChildren();palette.replaceChildren();showDraft()
}
const homeButton=()=>btn('Home',svg('home'),home);
const photosButton=()=>btn('My Art',svg('photos'),gallery);
$('#make').innerHTML=svg('play')+'Make Dough';$('#make').onclick=()=>fresh(startMaking);
$('#free').innerHTML=pic(15)+'Free Play';$('#free').onclick=()=>fresh(()=>startStudio());
$('#corners').append(group(node('a','milk round',svg('shelf')),soundButton()),photosButton());
Object.assign($('#corners a'),{href:'../../',title:'All games'}).setAttribute('aria-label','Back to game shelf');

// The dough on the mat is kept as a draft after every change, so a refresh, a phone call or the
// Home button never loses it. The title screen offers to carry on with it.
let draft=null,draftTimer=0;
function noteDraft(data){
 if(!field)return;
 draft={w:field.w,h:field.h,data,base:baseBatch,blank:field.empty,saved:sameBytes(data,savedData),savedId};
 clearTimeout(draftTimer);draftTimer=setTimeout(flushDraft,350)
}
function flushDraft(){if(!draftTimer)return;clearTimeout(draftTimer);draftTimer=0;store.saveDraft(draft).catch(()=>{})}
addEventListener('pagehide',flushDraft);
document.addEventListener('visibilitychange',()=>{if(document.hidden)flushDraft()});
function showDraft(){
 const b=$('#more'),some=!!draft&&!draft.blank;b.hidden=!some;$('#home').classList.toggle('hasDraft',some);
 if(!some)return;
 let f=new Clay(draft.w,draft.h);f.load(draft.data);
 b.innerHTML='<img alt="" src="'+thumb(f,150)+'">Keep Going';b.setAttribute('aria-label','Keep going with your last dough')
}
$('#more').onclick=()=>startStudio(undefined,draft);
let draftKnown=false;
const draftRead=store.readDraft().then(d=>{if(d&&!draft){draft=d;if(screen==='home')showDraft()}}).catch(()=>{}).finally(()=>draftKnown=true);
// Starting something new replaces the draft, so offer to put it in My Art first.
async function fresh(start,cancel=closeDialog){
 // A quick tap can beat the draft out of storage. Wait a moment for it rather than replace it unseen.
 if(!draftKnown){let here=screen;await Promise.race([draftRead,new Promise(ok=>setTimeout(ok,900))]);if(screen!==here||dialog.open&&cancel===closeDialog)return}
 if(screen==='studio')finishStroke();
 if(!draft||draft.saved||draft.blank||screen==='studio'&&!touched){start();return}
 const old=draft,box=modal('Start something new?');
 const keep=btn('Save it first','Save it first',async()=>{keep.disabled=true;let v=dialogVersion;let {model}=await keepArt(old);old.saved=true;old.savedId=model.id;store.saveDraft(old).catch(()=>{});if(v===dialogVersion&&dialog.open)start()},'mint pill');
 let f=new Clay(old.w,old.h);f.load(old.data);
 box.append(photo(thumb(f,THUMB),'Your last dough'),node('p','','Your last dough isn’t in My Art yet.'),
  group(btn('Cancel','Cancel',cancel,'milk pill'),keep,btn('Start new','Start new',start,'berry pill')))
}
for(let i=0;i<6;i++){
 let p=node('div','glint');p.style.cssText='animation-delay:-'+(i*.61)+'s;animation-duration:'+rand(2.6,5).toFixed(2)+'s';$('#scene').append(p)
}
$('#scene').onpointerdown=e=>{
 let left=e.clientX<innerWidth*.5;pop(left?180:410,left?470:790,.18,.074);pop(left?430:770,left?160:360,.19,.065,.095);
 burst(e.clientX,e.clientY,12,left?[C[4],C[2],C[1]]:[C[8],C[2],C[9]])
};
