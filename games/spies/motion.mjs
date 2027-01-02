// Moving cards. The set lies on a tilted tray, so a plain pixel offset would send a card the wrong way.
// Each card's place is the matrix that puts its own plane on the screen, tilt and perspective included.
const pair=(v,w,h)=>{
 const [x,y='0']=v==='none'?['0']:v.split(' '),px=(s,size)=>parseFloat(s)*(s.endsWith('%')?size/100:1);
 return [px(x,w),px(y,h)]
};
// Counts any animation in progress. Transformed elements and their ancestors must be positioned, for offsetParent.
export function place(el){
 let m=new DOMMatrix(),w,h;
 for(let e=el;e;e=e.offsetParent){
  const s=getComputedStyle(e),ew=parseFloat(s.width)||0,eh=parseFloat(s.height)||0;
  if(e===el){w=ew;h=eh}
  else if(s.perspective!=='none'){
   const [x,y]=s.perspectiveOrigin.split(' ').map(parseFloat),p=new DOMMatrix();
   p.m34=-1/parseFloat(s.perspective);
   m=new DOMMatrix().translate(x,y).multiply(p).translate(-x,-y).multiply(m)
  }
  const [ox,oy]=s.transformOrigin.split(' ').map(parseFloat),own=new DOMMatrix().translate(e.offsetLeft+ox,e.offsetTop+oy).translate(...pair(s.translate,ew,eh));
  if(s.rotate!=='none')own.rotateSelf(0,0,parseFloat(s.rotate));
  if(s.scale!=='none')own.scaleSelf(...s.scale.split(' ').map(parseFloat));
  if(s.transform!=='none')own.multiplySelf(new DOMMatrix(s.transform));
  m=own.translate(-ox,-oy).multiply(m)
 }
 // Offsets are whole pixels and ignore scrolling, so settle on where the browser says it is.
 const at=[[0,0],[w,0],[0,h],[w,h]].map(([x,y])=>m.transformPoint(new DOMPoint(x,y))),r=el.getBoundingClientRect();
 return {m:new DOMMatrix().translate(r.left-Math.min(...at.map(p=>p.x/p.w)),r.top-Math.min(...at.map(p=>p.y/p.w))).multiply(m),w,h}
}
// A card w wide, centred on a place and scaled to its width.
export const onto=(p,w)=>p.m.translate(p.w/2,p.h/2).scale(p.w/w).translate(-w/2,-w*.75);
// Drop depth, as the browser does when it draws a tilted element onto the page.
const flat=m=>{m=DOMMatrix.fromMatrix(m);m.m13=m.m23=m.m43=m.m31=m.m32=m.m34=0;m.m33=1;return m};
// The transform that shows an element at one place while it sits at another. Empty if they match.
export function between(from,to){
 const m=flat(to.m).inverse().multiply(flat(onto(from,to.w))),off=[[0,0],[to.w,to.h]].some(([x,y])=>{const p=m.transformPoint(new DOMPoint(x,y));return Math.hypot(p.x/p.w-x,p.y/p.w-y)>.6});
 return off?new DOMMatrix().translate(-to.w/2,-to.h/2).multiply(m).translate(to.w/2,to.h/2).toString():''
}
// How far apart two places are on the screen.
export function apart(a,b){
 const [p,q]=[a,b].map(({m,w,h})=>m.transformPoint(new DOMPoint(w/2,h/2)));
 return Math.hypot(p.x/p.w-q.x/q.w,p.y/p.w-q.y/q.w)
}
