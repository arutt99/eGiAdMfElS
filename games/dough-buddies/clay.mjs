// The dough: a height map with color, the tools that shape it, and the ready-made buddies.
import * as light from './light.mjs';
export const tau=Math.PI*2, clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)), rand=(a,b)=>a+Math.random()*(b-a);
export const C=[0xfa4953,0xff8b24,0xffd32b,0x87d438,0x13ccae,0x24acef,0x5964e7,0xa469ed,0xff659f,0xfff5dd,0x99533b,0x392c41];
export const colorNames=['Cherry','Tangerine','Lemon','Lime','Mint','Sky','Blueberry','Grape','Bubblegum','Vanilla','Cocoa','Licorice'];
export const hex=n=>'#'+(n>>>0).toString(16).padStart(6,'0');
export function tint(a,b,f){return (((a>>>16)*(1-f)+(b>>>16)*f+.5)<<16)|((((a>>8)&255)*(1-f)+((b>>8)&255)*f+.5)<<8)|(((a&255)*(1-f)+(b&255)*f+.5)|0)}
export function canvas(w,h=w){let c=document.createElement('canvas'); c.width=w;c.height=h;return c}
export const shapes={
 Star:'M50 5 Q54 5 63 33 L90 35 Q99 35 93 43 L71 61 L78 87 Q80 96 71 91 L50 77 L26 92 Q18 96 21 86 L28 61 L7 43 Q0 35 10 35 L37 33 Q46 5 50 5Z',
 Heart:'M50 92 Q0 53 5 30 C10 5 37 5 50 23 C65 5 90 6 95 30 Q100 53 50 92Z',
 Flower:'M35 27 C35 -3 65 -3 65 27 C90 12 106 39 80 50 C106 61 90 89 65 74 C65 104 35 104 35 74 C10 89 -6 61 20 50 C-6 39 10 12 35 27Z',
 Bunny:'M29 45 C-3 -2 41 -17 49 38 C58 -17 103 -1 72 45 C111 70 80 96 50 96 C12 96 -4 67 29 45Z',
 Dino:'M3 56 Q18 67 18 46 L18 30 L28 33 L32 17 L42 25 L51 10 L59 24 C80 2 92 13 96 34 Q100 51 79 50 L68 49 Q78 60 70 75 L72 88 Q75 97 54 94 L51 81 L39 81 L37 94 Q14 97 21 85 L24 75 Q6 76 3 56Z',
 Butterfly:'M50 42 C6 -15 -16 30 22 54 C-9 77 23 109 50 68 C77 109 109 77 78 54 C116 30 94 -15 50 42Z',
 Fish:'M26 39 Q59 -11 97 50 Q58 111 26 62 L5 81 Q12 50 5 19Z',
 Moon:'M72 9 C28 16 37 82 92 66 C64 123 -6 84 12 35 Q27 -6 72 9Z',
 Cloud:'M25 80 C-1 80 -4 47 18 43 C16 18 42 9 59 27 C70 17 92 30 88 48 C105 54 98 80 76 80Z',
 Circle:'M5 50 A45 45 0 1 0 95 50 A45 45 0 1 0 5 50Z',
 Bolt:'M48 5 L83 5 L59 40 L85 40 L28 97 L39 57 L15 57Z',
 Cat:'M14 42 L12 8 Q12 2 40 24 Q50 21 60 24 Q91 2 89 10 L86 42 C120 112 -20 112 14 42Z',
 Paw:'M20 74 C20 62 39 41 50 41 C61 41 80 62 80 74 Q80 93 59 87 Q50 81 41 87 Q20 93 20 74ZM3 41 a9 13 0 1 0 18 0 a9 13 0 1 0 -18 0 M25 23 a10 14 0 1 0 20 0 a10 14 0 1 0 -20 0 M55 23 a10 14 0 1 0 20 0 a10 14 0 1 0 -20 0 M79 41 a9 13 0 1 0 18 0 a9 13 0 1 0 -18 0',
 Smile:'M9 47 Q50 97 91 47 Q81 89 50 89 Q19 89 9 47Z M19 31 a8 11 0 1 0 16 0 a8 11 0 1 0 -16 0 M65 31 a8 11 0 1 0 16 0 a8 11 0 1 0 -16 0',
 Bow:'M50 44 Q2 0 6 52 Q3 94 50 60 Q97 94 94 52 Q98 0 50 44Z',
 Grin:'M14 38 Q50 47 86 38 C78 91 22 91 14 38Z',
 Petal:'M50 5 C84 5 84 95 50 95 C16 95 16 5 50 5Z'
};// Each pixel holds the thickness of the dough and its base pigment. All tools change the
// same relief, so a noodle, a pair of clay eyes and a cutout can be rolled together.
export class Clay{
 constructor(w,h){
  this.w=w;this.h=h;let n=w*h;
  this.z=new Float32Array(n);this.c=new Uint32Array(n);this.tmp=new Float32Array(n);this.tc=new Uint32Array(n);
  this.grain=new Float32Array(n);
  for(let i=0;i<n;i++)this.grain[i]=Math.random()+Math.random()-1;
  // How thin the dough can get before it tears. Patchy, so a tear has a ragged edge.
  this.weak=new Float32Array(n);
  for(let [cell,most] of [[23,2.6],[7,1.5]]){
   let m=Math.ceil(w/cell)+2,at=Array.from({length:m*(Math.ceil(h/cell)+2)},Math.random),soft=v=>v*v*(3-2*v);
   for(let y=0,i=0;y<h;y++){
    let b=y/cell|0,v=soft(y/cell-b);
    for(let x=0;x<w;x++,i++){let a=x/cell|0,u=soft(x/cell-a),k=b*m+a;this.weak[i]+=most*((at[k]*(1-u)+at[k+1]*u)*(1-v)+(at[k+m]*(1-u)+at[k+m+1]*u)*v)}
   }
  }
  this.all()
 }
 // The part of the mat that changed since it was last drawn.
 clean(){this.x0=this.w;this.y0=this.h;this.x1=this.y1=0}
 all(){this.x0=this.y0=0;this.x1=this.w;this.y1=this.h}
 touch(x0,y0,x1,y1){
  this.x0=Math.min(this.x0,Math.max(0,Math.floor(x0)));this.y0=Math.min(this.y0,Math.max(0,Math.floor(y0)));
  this.x1=Math.max(this.x1,Math.min(this.w,Math.ceil(x1)+1));this.y1=Math.max(this.y1,Math.min(this.h,Math.ceil(y1)+1))
 }
 get empty(){return !this.z.some(v=>v>1)}
 pack(){
  // Keep height to 1/256 pixel. Empty spans cost just four bytes each.
  let {z,c}=this,a=new Uint8Array(z.length*6+8),p=0;
  for(let i=0;i<z.length;){
   if(z[i]<.46){
    let start=i;
    while(i<z.length&&z[i]<.46&&i-start<65535)i++;
    const n=i-start;a[p++]=0;a[p++]=0;a[p++]=n>>8;a[p++]=n;continue
   }
   let v=Math.round(z[i]*256),col=c[i++];
   a[p++]=v>>8;a[p++]=v;a[p++]=col>>16;a[p++]=col>>8;a[p++]=col
  }
  return a.slice(0,p)
 }
 load(a){
  this.clear();
  for(let p=0,i=0;p<a.length&&i<this.z.length;){
   let v=a[p++]<<8|a[p++];
   if(!v){i+=a[p++]<<8|a[p++];continue}
   this.z[i]=v/256;this.c[i++]=a[p++]<<16|a[p++]<<8|a[p++]
  }
 }
 clear(){this.z.fill(0);this.c.fill(0);this.all()}
 mound(colors,radius,seed=1,blend=0){
  let {w,h,z,c}=this,x0=w*.5,y0=h*.5,n=colors.length;
  this.clear();
  for(let y=Math.max(2,y0-radius*1.14|0);y<Math.min(h-2,y0+radius*1.14);y++)for(let x=Math.max(2,x0-radius*1.18|0);x<Math.min(w-2,x0+radius*1.18);x++){
   let dx=(x-x0)/radius,dy=(y-y0)/radius,u=dx*.949,v=dy*1.045,r=Math.sqrt(u*u+v*v),a=Math.atan2(v,u);
   let d=1-r+.024*Math.sin(a*5+seed)+.018*Math.cos(a*3+seed*2)+.010*Math.sin(a*9+seed)+.004*Math.cos(23*a+seed);
   if(d<=0)continue;
   let i=y*w+x,phase=a+4*r+.32*Math.sin(7*r+a*2+seed)+seed;
   let ripple=(.9*Math.sin(dx*13+Math.sin(9*dy+seed))+.7*Math.sin(dy*17+seed)+.36*Math.cos(26*r+Math.sin(a*4)));
   let fold=4.1*Math.pow(.5+.5*Math.sin(phase*4),8)*Math.min(1,r*3.15);
   z[i]=Math.min(112,Math.max(.5,Math.pow(Math.min(1,d*(1+r)),.53)*(87+2*ripple-fold*(1.35-.7*blend))));
   if(n===1){c[i]=colors[0];continue}
   let k=(((phase/tau*2)%1+1)%1)*n, f=k%1,border=.025+blend*.37;
   c[i]=tint(colors[Math.floor(k)%n],colors[(Math.floor(k)+1)%n],clamp((f-1+border)/border));
  }
 }
 // Work the dough into a neat lump. Returns a function that takes it there: 0 is as it was, 1 is done.
 // The colors stay where kneading left them.
 rounding(radius){
  let {w,h}=this,goal=new Clay(w,h),z=this.z.slice(),c=this.c.slice(),n=z.length;goal.mound([0xffffff],radius,3.7,.92);
  // Spread the colors out to any bare spot, so the lump has no blank patches.
  let full=c.slice();
  const lend=(i,j)=>{if(!z[i]&&!full[i]&&full[j])full[i]=full[j]};
  for(let i=w;i<n;i++)if(i%w){lend(i,i-1);lend(i,i-w)}
  for(let i=n-w-1;i>=0;i--)if(i%w<w-1){lend(i,i+1);lend(i,i+w)}
  return k=>{
   k=k*k*(3-2*k);this.all();
   for(let i=0;i<n;i++){let v=z[i]*(1-k)+goal.z[i]*k;if(v<.6){this.z[i]=this.c[i]=0}else{this.z[i]=v;this.c[i]=full[i]}}
  }
 }
 // Bring in another mat's dough, resized about the middle.
 take(from,scale){
  let {w,h,z,c}=this,W=from.w,H=from.h;this.clear();
  for(let y=2;y<h-2;y++)for(let x=2;x<w-2;x++){
   let u=(x-w/2)/scale+W/2,v=(y-h/2)/scale+H/2;if(u<1||v<1||u>W-3||v>H-3)continue;
   let m=(v|0)*W+(u|0),fx=u%1,fy=v%1,t=(from.z[m]*(1-fx)+from.z[m+1]*fx)*(1-fy)+(from.z[m+W]*(1-fx)+from.z[m+W+1]*fx)*fy;
   let k=from.c[Math.round(v)*W+Math.round(u)];
   if(t>.6&&from.z[Math.round(v)*W+Math.round(u)]){let i=y*w+x;z[i]=t;c[i]=k}
  }
 }
 // How much of a pixel on the outline is dough, judged by its eight neighbors. This keeps edges smooth.
 cover(i){
  let {z,w}=this,on=k=>z[k]>=.46?1:0;
  return clamp(((on(i)*4+(on(i-1)+on(i+1)+on(i-w)+on(i+w))*2+on(i-w-1)+on(i-w+1)+on(i+w-1)+on(i+w+1))/16-.2)/.6)
 }
 // Shade one area of the relief into the surface.
 shade(x0,y0,x1,y1){
  if(!this.surface){this.surface=canvas(this.w,this.h);this.ctx=this.surface.getContext('2d');this.rgba=this.ctx.createImageData(this.w,this.h)}
  let {z,c,w,grain}=this,buf=this.rgba.data;
  for(let y=y0;y<y1;y++)for(let j=y*w+x0,end=y*w+x1,p=j*4;j<end;j++,p+=4){
   let i=j,v=z[i],alpha=255;
   if(v<.46){
    // Just outside the dough: borrow the nearest edge pixel's color at partial strength.
    i=z[j-1]>=.46?j-1:z[j+1]>=.46?j+1:z[j-w]>=.46?j-w:z[j+w]>=.46?j+w:-1;
    if(i<0||!(alpha=255*this.cover(j))){buf[p+3]=0;continue}
    v=z[i]
   }else if(z[i-1]<.46||z[i+1]<.46||z[i-w]<.46||z[i+w]<.46)alpha=255*this.cover(i);
   let l=z[i-1],r=z[i+1],t=z[i-w],b=z[i+w];
   let dx=.46*(r-l)+.10*(z[i+2]-z[i-2]),dy=.46*(b-t)+.10*((z[i+2*w]||0)-(z[i-2*w]||0));
   let d=(.78+dx*.40+dy*.48)/Math.sqrt(1+dx*dx+dy*dy);
   let rough=grain[i]*8.5+(grain[i-1]+grain[i+w])*2.5;
   let cavity=clamp((((z[i-5]||0)+(z[i+5]||0)+(z[i-w*5]||0)+(z[i+w*5]||0))*.25-v)*.039,0,.34);
   let light=.65+.43*d+.042*Math.min(1,v/45)-cavity;
   let white= Math.max(0,d-.56)*55+rough;
   let color=c[i];
   buf[p]=(color>>16)*light+white;buf[p+1]=((color>>8)&255)*light+white*.97;
   buf[p+2]=(color&255)*(light+.025)+white*.93;
   buf[p+3]=Math.min(alpha,v*154)
  }
  this.ctx.putImageData(this.rgba,0,0,x0,y0,x1-x0,y1-y0)
 }
 // Draw the whole mat, with its shadow, onto any canvas. `scale` is how many canvas pixels one
 // pixel of the mat covers; a canvas that is already scaled for drawing keeps its own transform.
 render(dest,scale=1,clear=true){
  let {w,h}=this;
  if(clear){dest.save();dest.resetTransform();dest.clearRect(0,0,dest.canvas.width,dest.canvas.height);dest.restore()}
  if(light.ready()){dest.drawImage(light.lit(this,Math.round(w*scale),Math.round(h*scale)),0,0,w,h);if(clear)this.clean();return}
  this.shade(0,0,w,h);if(clear)this.clean();
  this.cast(dest,0,0,w,h,scale)
 }
 cast(dest,x,y,w,h,scale=1){
  dest.save();
  dest.shadowColor='rgba(54,28,21,.36)';dest.shadowBlur=14*scale;dest.shadowOffsetX=6*scale;dest.shadowOffsetY=11*scale;
  dest.drawImage(this.surface,x,y,w,h,x,y,w,h);
  dest.shadowColor='rgba(61,32,19,.31)';dest.shadowBlur=4*scale;dest.shadowOffsetX=2*scale;dest.shadowOffsetY=3*scale;
  dest.drawImage(this.surface,x,y,w,h,x,y,w,h);
  dest.restore()
 }
 // Redraw only what changed. Light reaches 5 pixels and shadows about 30, so both get a margin.
 update(dest){
  let {x0,y0,x1,y1,w,h}=this;
  if(x1<=x0||y1<=y0)return;
  const scale=dest.canvas.width/w;
  if((x1-x0)*(y1-y0)>w*h*.6){this.render(dest,scale);return}
  if(light.ready()){
   const R=light.REACH,W=dest.canvas.width,H=dest.canvas.height;
   let X=Math.max(0,Math.floor((x0-R.left)*scale)),Y=Math.max(0,Math.floor((y0-R.top)*scale)),
    U=Math.min(W,Math.ceil((x1+R.right)*scale))-X,V=Math.min(H,Math.ceil((y1+R.bottom)*scale))-Y,art=light.lit(this,W,H,[X,Y,U,V]);
   dest.save();dest.resetTransform();dest.clearRect(X,Y,U,V);dest.drawImage(art,X,Y,U,V,X,Y,U,V);dest.restore();this.clean();return
  }
  x0=Math.max(0,x0-6);y0=Math.max(0,y0-6);x1=Math.min(w,x1+6);y1=Math.min(h,y1+6);
  this.shade(x0,y0,x1,y1);
  x0=Math.max(0,x0-24);y0=Math.max(0,y0-20);x1=Math.min(w,x1+36);y1=Math.min(h,y1+42);
  dest.save();dest.beginPath();dest.rect(x0,y0,x1-x0,y1-y0);dest.clip();dest.clearRect(x0,y0,x1-x0,y1-y0);
  let sx=Math.max(0,x0-44),sy=Math.max(0,y0-44),ex=Math.min(w,x1+44),ey=Math.min(h,y1+44);
  this.cast(dest,sx,sy,ex-sx,ey-sy);
  dest.restore();this.clean()
 }
 // ----- Moving dough -----
 // Dough can't be squeezed smaller, only pushed around. Each tool below describes where the dough at a
 // pixel came from (u,v) and how much its patch of dough shrank or grew (area). Thickness times area
 // stays the same, so pulling thins what's behind the finger and bunches up what's in front.
 hold(x0,y0,x1,y1){
  let {z,c,w,tmp,tc}=this;
  for(let j=Math.max(0,y0-2);j<Math.min(this.h,y1+3);j++){let a=j*w+x0-2,b=j*w+x1+3;tmp.set(z.subarray(a,b),a);tc.set(c.subarray(a,b),a)}
  this.touch(x0,y0,x1,y1)
 }
 from(i,u,v,area){
  let {z,c,w,tmp,tc}=this;
  u=u<2?2:u>w-3.01?w-3.01:u;v=v<2?2:v>this.h-3.01?this.h-3.01:v;
  let m=(v|0)*w+(u|0),fx=u%1,fy=v%1,a=tmp[m],b=tmp[m+1],d=tmp[m+w],e=tmp[m+w+1];
  if(!a&&!b&&!d&&!e){z[i]=0;c[i]=0;return}
  let val=((a*(1-fx)+b*fx)*(1-fy)+(d*(1-fx)+e*fx)*fy)*area;
  if(val<.6||area<.999&&val<this.weak[i]&&a&&b&&d&&e){z[i]=0;c[i]=0;return}
  z[i]=val;
  let ca=tc[m],cb=tc[m+1],cc=tc[m+w],cd=tc[m+w+1];
  if(a&&b&&d&&e)c[i]=ca===cb&&ca===cc&&ca===cd?ca:tint(tint(ca,cb,fx),tint(cc,cd,fx),fy);
  else{
   // At an outline only the dough side has a color to give.
   let best=-1,k=0,wa=(1-fx)*(1-fy),wb=fx*(1-fy),wc=(1-fx)*fy,wd=fx*fy;
   if(a&&wa>best){best=wa;k=ca}if(b&&wb>best){best=wb;k=cb}if(d&&wc>best){best=wc;k=cc}if(e&&wd>best)k=cd;
   c[i]=k
  }
 }
 // A finger dragging dough along with it.
 drag(x,y,dx,dy,r){
  let {w,h}=this,x0=Math.max(2,x-r|0),x1=Math.min(w-2,x+r|0),y0=Math.max(2,y-r|0),y1=Math.min(h-2,y+r|0);
  if(x1<=x0||y1<=y0)return;
  // One big step would fold the dough over itself.
  let n=Math.ceil(Math.hypot(dx,dy)/(r*.25));if(n>1){for(let k=0;k<n;k++)this.drag(x-dx*(n-1-k)/n,y-dy*(n-1-k)/n,dx/n,dy/n,r);return}
  this.hold(x0,y0,x1,y1);
  for(let j=y0;j<y1;j++)for(let k=x0,i=j*w+x0;k<x1;k++,i++){
   let a=k-x,b=j-y,q=(a*a+b*b)/(r*r);
   if(q>=1)continue;
   let p=1-q,f=p*p*p*(1+3*q),slope=-24*q*p*p/(r*r);
   this.from(i,k-dx*f,j-dy*f,1-(dx*a+dy*b)*slope)
  }
  this.relax(x0,y0,x1,y1,x,y,r*.72,.5)
 }
 // A negative power gathers the dough up toward the middle instead.
 // A fingertip pushing down: dough squeezes out sideways into a rim, and past the edge if it's close.
 press(x,y,r,power=1,print=0){
  let {w,h,z}=this,R=r*1.75,x0=Math.max(2,x-R|0),x1=Math.min(w-2,x+R|0),y0=Math.max(2,y-R|0),y1=Math.min(h-2,y+R|0);
  if(x1<=x0||y1<=y0)return;
  // Thin dough has little left to give.
  let deep=0,n=0;for(let j=y-r*.4|0;j<y+r*.4;j+=3)for(let k=x-r*.4|0;k<x+r*.4;k+=3){deep+=z[j*w+k]||0;n++}
  let s=.40*power*clamp((deep/n-5)/22);if(Math.abs(s)<.002)return;
  this.hold(x0,y0,x1,y1);
  for(let j=y0;j<y1;j++)for(let k=x0,i=j*w+x0;k<x1;k++,i++){
   let a=k-x,b=j-y,q=(a*a+b*b)/(R*R);
   if(q>=1)continue;
   let p=1-q,m=1-s*p*p*p;
   this.from(i,x+a*m,y+b*m,m*(m+6*s*q*p*p));
   // The faint ridges of a fingerprint.
   if(print&&z[i]>8&&q<.16)z[i]+=print*Math.sin(Math.sqrt(a*a*1.5+(b+r*.25)*(b+r*.25))*1.45+Math.sin(a*.12+b*.05)*1.2)*(1-q/.16)
  }
  this.relax(x0,y0,x1,y1,x,y,r*.8,print?0:.3)
 }
 // A rolling pin's ends are rounded, so it presses less toward them.
 static end(t){t=clamp((1-Math.abs(t))/.42);return t*t*(3-2*t)}
 // A rolling pin lying left to right: it squeezes dough out ahead and behind until it's as thin as `thin`.
 // The dough beyond the pin slides along, so the whole piece gets longer rather than piling up.
 roll(x,y,r,power=1,thin=15){
  let {w,h,z,c,tmp,tc}=this,far=2.2*r,wide=.46*r,band=r*.34,x0=Math.max(2,x-r|0),x1=Math.min(w-2,x+r|0),y0=Math.max(2,y-far|0),y1=Math.min(h-3,y+far|0);
  if(x1<=x0||y1<=y0)return;
  let n=x1-x0,mean=new Float32Array(n),push=new Float32Array(n),ends=Float32Array.from({length:n},(_,k)=>Clay.end((x0+k-x)/r)),a0=Math.max(2,y-band|0),a1=Math.min(h-2,y+band|0);
  for(let k=0;k<n;k++){let t=0,m=0;for(let j=a0;j<a1;j++){let v=z[j*w+x0+k];if(v){t+=v;m++}}mean[k]=m>band*.3?t/m:0}
  for(let k=0,t=0,m=0,g=12;k<n+g;k++){
   if(k<n){t+=mean[k];m++}if(k>2*g){t-=mean[k-2*g-1];m--}
   if(k>=g)push[k-g]=.2*power*clamp((t/m-thin)/26)*(ends[k-g]||0)
  }
  this.hold(x0,y0,x1,y1);
  // Nothing is pushed off the mat.
  const up=Math.max(r*.5,Math.min(far,y-3)),down=Math.max(r*.5,Math.min(far,h-4-y));
  for(let j=y0;j<y1;j++){
   let b=j-y,L=b<0?up:down,q=b*b/(wide*wide),o=b*b/(L*L),W=o<1?(1-o)**2:0;
   let shift=b*W/(1+q),squeeze=W*(1-q)/(1+q)**2-(o<1?4*o*(1-o)/(1+q):0),level=Math.abs(b)<band?.22*power*(1-(b/band)**2):0;
   for(let k=0,i=j*w+x0;k<n;k++,i++){
    let s=push[k];
    if(s>.0005&&W){
     let v=j-shift*s,t=v|0,f=v-t,m=t*w+x0+k,a=tmp[m],d=tmp[m+w],e=(a*(1-f)+d*f)*(1-squeeze*s);
     if(e<.6)z[i]=c[i]=0;else{z[i]=e;let ca=tc[m],cd=tc[m+w];c[i]=ca===cd?ca:!a?cd:!d?ca:tint(ca,cd,f)}
    }
    if(level&&z[i]&&mean[k])z[i]+=(mean[k]*(1-s)-z[i])*level*ends[k]*(z[i]>mean[k]?1:.35)
   }
  }
  this.relax(x0,Math.max(2,y-r|0),x1,Math.min(h-2,y+r|0),x,y,r*.6,.4)
 }
 // What dough does by itself after a push: high ridges sink and widen, steep walls sag, and the surface
 // under the finger is rubbed smooth. None of it adds or removes dough.
 relax(x0,y0,x1,y1,x,y,r,rub=0,top=74){
  let {z,w,h}=this,pad=r*.4|0,X=Math.max(2,x0-pad),Y=Math.max(2,y0-pad),U=Math.min(w-2,x1+pad),V=Math.min(h-2,y1+pad);
  let a0=U,a1=0,b0=V,b1=0;
  for(let j=Y;j<V;j++)for(let k=X,i=j*w+X;k<U;k++,i++)if(z[i]>top){if(k<a0)a0=k;if(k>a1)a1=k;if(j<b0)b0=j;b1=j}
  if(a1>=a0){
   const g=Math.max(4,r*.2|0),A=Math.max(2,a0-2*g),B=Math.max(2,b0-2*g),n=Math.min(w-3,a1+2*g)-A+1,m=Math.min(h-3,b1+2*g)-B+1;
   // Fade out toward the border of the area, or its outline would show in the dough.
   const fade=(from,to)=>Float32Array.from({length:to-from},(_,i)=>{let t=Math.min(1,Math.min(i,to-from-1-i)/((to-from)*.2));return t*t*(3-2*t)}),fx=fade(X,U),fy=fade(Y,V);
   let extra=new Float32Array(n*m),lost=0,kept=0;
   for(let j=b0;j<=b1;j++)for(let k=a0,i=j*w+a0;k<=a1;k++,i++){
    let v=z[i]-top;if(v<=0)continue;
    v*=Math.min(1,v*.021)*fx[k-X]*fy[j-Y];extra[(j-B)*n+k-A]=v;z[i]-=v;lost+=v
   }
   Clay.blur(extra,n,m,g);
   for(let j=0;j<m;j++)for(let k=0,i=(B+j)*w+A;k<n;k++,i++)if(z[i])kept+=extra[j*n+k];
   if(kept){let f=lost/kept;for(let j=0;j<m;j++)for(let k=0,i=(B+j)*w+A;k<n;k++,i++)if(z[i]){let v=z[i]+extra[j*n+k]*f;z[i]=v>126?126:v}}
   this.touch(A,B,A+n,B+m)
  }
  if(rub){
   let a=Math.max(x0,x-r|0),b=Math.min(x1-1,x+r|0),c=Math.max(y0,y-r|0),d=Math.min(y1-1,y+r|0);
   for(let j=c;j<d;j++)for(let k=a,i=j*w+a;k<b;k++,i++){
    let q=1-((k-x)**2+(j-y)**2)/(r*r),v=z[i];if(q<=0||!v)continue;
    q*=rub*.42;let e=z[i+1],f=z[i+w],g;
    if(e){g=(v-e)*q;z[i]-=g;z[i+1]+=g}
    if(f){g=(v-f)*q*.8;z[i]-=g;z[i+w]+=g}
   }
  }
  this.slump(x0,y0,x1,y1,2)
 }
 // Dough holds a slope only so steep. Anything steeper sags into its neighbor, keeping its volume.
 slump(x0,y0,x1,y1,times,steep=9){
  let {z,c,w}=this;
  const settle=(i,j)=>{
   let d=z[i]-z[j];
   if(d<0){d=-d;let k=i;i=j;j=k}
   if(d<=steep||z[i]<16)return;
   let m=(d-steep)*.22,had=z[j];
   z[i]-=m;z[j]=had+m;
   if(!had)c[j]=c[i];else if(m>had*.04&&c[j]!==c[i])c[j]=tint(c[j],c[i],m/(had+m))
  };
  x0=Math.max(3,x0);y0=Math.max(3,y0);x1=Math.min(w-3,x1);y1=Math.min(this.h-3,y1);
  for(let t=0;t<times;t++){
   if(t&1)for(let y=y1-2;y>=y0;y--)for(let i=y*w+x1-2,e=y*w+x0;i>=e;i--){settle(i,i+1);settle(i,i+w)}
   else for(let y=y0;y<y1-1;y++)for(let i=y*w+x0,e=y*w+x1-1;i<e;i++){settle(i,i+1);settle(i,i+w)}
  }
 }
 // The lie of the land under a new piece, smoothed over `reach`, so it drapes instead of copying every bump.
 bed(x0,y0,n,m,reach){
  let {z,w,h}=this,a=new Float32Array(n*m);
  for(let j=0;j<m;j++)for(let k=0;k<n;k++){let x=x0+k,y=y0+j;a[j*n+k]=x>=0&&y>=0&&x<w&&y<h?z[y*w+x]:0}
  return Clay.blur(a,n,m,reach)
 }
 // The mat as a noodle feels it: eased over ledges, but never far below what is really there.
 drape(){let {z,w,h}=this,a=Clay.blur(z.slice(),w,h,7);for(let i=0;i<a.length;i++)if(a[i]<z[i]-5)a[i]=z[i]-5;return a}
 static blur(a,n,m,reach){
  const g=Math.max(1,reach|0),b=new Float32Array(n*m),sweep=(from,to,len,lines,step,line)=>{
   for(let l=0;l<lines;l++){let t=0,o=l*line;
    for(let k=0;k<Math.min(g,len);k++)t+=from[o+k*step];
    for(let k=0;k<len;k++){if(k+g<len)t+=from[o+(k+g)*step];if(k-g-1>=0)t-=from[o+(k-g-1)*step];to[o+k*step]=t/(Math.min(len-1,k+g)-Math.max(0,k-g)+1)}
   }
  };
  for(let t=0;t<2;t++){sweep(a,b,n,m,1,n);sweep(b,a,m,n,n,1)}
  return a
 }
 dot(x,y,r,col,how='ball',rx=r,power=1){
  let {w,h,z,c}=this;this.touch(x-rx,y-r,x+rx,y+r);
  // A sizable ball rests on the dough below and sags over its shape.
  let bx=Math.floor(x-rx)-1,by=Math.floor(y-r)-1,bw=Math.ceil(2*rx)+4,bed=how==='ball'&&r>24&&rx>18?this.bed(bx,by,bw,Math.ceil(2*r)+4,Math.min(r,rx)*.4):null;
  for(let j=Math.max(2,y-r|0);j<=Math.min(h-3,y+r);j++)for(let k=Math.max(2,x-rx|0);k<=Math.min(w-3,x+rx);k++){
   let u=(k-x)/rx,v=(j-y)/r,q=1-u*u-v*v;
   if(q<=0)continue;
   let i=j*w+k,a=z[i],b=Math.sqrt(q);
   if(how==='cut'){
    // A blade leaves a clean gap with a slope down to it on both sides.
    let t=Math.sqrt(1-q)-.5;if(t<=0)z[i]=c[i]=0;else z[i]=Math.min(a,1+t*r*11)
   }
   else if(how==='paint'){if(a)c[i]=tint(c[i],col,Math.min(1,2*q))}
   else if(how==='bead'||how==='ball'){
    // The outermost pixel blends into the dough below, so the seam isn't jagged.
    let edge=a?Math.min(1,.25+(1-Math.sqrt(1-q))*Math.min(r,rx)):1;
    let base=bed?Math.max(a*.25,bed[(j-by)*bw+k-bx]):a;
    z[i]=Math.min(124,edge<1?a+(base-a+b*r*(how==='bead'?.94:.68))*edge:base+b*r*(how==='bead'?.94:.68));c[i]=edge<1?tint(c[i],col,edge):col
   }
   else if(how==='rope'){
    let base=this.base[i],v=base+r*.97*b;
    if(v>=a){z[i]=Math.min(125,v);c[i]=col}
   }
  }
 }
 // Two distance sweeps give arbitrary silhouettes plump beveled edges.
 shape(name,x,y,size,col,mode='add',angle=0){
  let {z,c,w,h}=this, s=Math.ceil(size*1.41)+6,bx=Math.round(x-s/2),by=Math.round(y-s/2);
  let g=canvas(s).getContext('2d');g.translate(s/2,s/2);g.rotate(angle);g.scale(size/100,size/100);g.translate(-50,-50);
  g.fill(new Path2D(shapes[name]));
  let a=g.getImageData(0,0,s,s).data,d=new Float32Array(s*s);
  // Pixels on the outline start from how much of them is covered, which keeps the bevel free of steps.
  for(let i=s+1;i<d.length-s-1;i++)if(a[4*i+3]>115)d[i]=a[4*i+3]<250?a[4*i+3]/255:Math.min(d[i-1]+1,d[i-s]+1,d[i-1-s]+1.414,d[i+1-s]+1.414);
  for(let i=d.length-s-2;i>s;i--)if(d[i]>=1)d[i]=Math.min(d[i],d[i+1]+1,d[i+s]+1,d[i+1+s]+1.414,d[i-1+s]+1.414);
  // The sweeps leave faint streaks along the bevel. Two soft passes take them out.
  if(size>40)for(let pass=0;pass<2;pass++){
   let e=d.slice();
   for(let i=s+1;i<d.length-s-1;i++)if(e[i]>1)d[i]=(e[i]*4+(e[i-1]+e[i+1]+e[i-s]+e[i+s])*2+e[i-s-1]+e[i-s+1]+e[i+s-1]+e[i+s+1])/16
  }
  if(mode==='trim'){
   this.all();
   for(let j=2;j<h-2;j++)for(let k=2;k<w-2;k++){
    let i=j*w+k;if(!z[i])continue;
    let u=k-bx,v=j-by,e=(u>=0&&v>=0&&v<s&&u<s)?d[v*s+u]:0;
    if(!e)z[i]=c[i]=0;else z[i]=Math.min(z[i],6+14*Math.sqrt(e))
   }
   return
  }
  this.touch(bx-12,by-12,bx+s+12,by+s+12);
  let bed=mode==='add'&&size>40?this.bed(bx,by,s,s,size*.09):null;
  // A stamp's dough has to go somewhere: it swells up in a soft lip around the mark.
  if(mode==='stamp'){
   let lip=new Float32Array((s+24)*(s+24));
   for(let j=0;j<s;j++)for(let k=0;k<s;k++)if(d[j*s+k])lip[(j+12)*(s+24)+k+12]=Math.sqrt(1-Math.exp(-d[j*s+k]/(size*.073)))*16;
   Clay.blur(lip,s+24,s+24,6);
   for(let j=0;j<s+24;j++)for(let k=0;k<s+24;k++){let x=bx-12+k,y=by-12+j;if(x<2||y<2||x>w-3||y>h-3)continue;let i=y*w+x;if(z[i])z[i]=Math.min(124,z[i]+lip[j*(s+24)+k]*.5)}
  }
  for(let j=Math.max(2,by);j<Math.min(h-2,s+by);j++)for(let k=Math.max(2,bx);k<Math.min(w-2,s+bx);k++){
   let i=j*w+k,depth=d[(j-by)*s+k-bx]; if(!depth)continue;
   let b=Math.sqrt(1-Math.exp(-depth/(size*.073)));
   if(mode==='stamp'){if(z[i])z[i]=Math.max(1,z[i]-b*16)}
   else if(mode==='hole')z[i]=c[i]=0;
   else{
    let edge=z[i]?a[4*((j-by)*s+k-bx)+3]/255:1;
    let up=Math.min(size*.24,37)*b+1,base=bed?Math.max(z[i]*.25,bed[(j-by)*s+k-bx]):z[i];
    z[i]=Math.min(126,edge<1?z[i]+(base-z[i]+up)*edge:base+up);c[i]=edge<1?tint(c[i],col,edge):col
   }
  }
 }
 // The nearest dough to a point, so a finger that lands just beside a piece still finds it.
 near(x,y,reach=16){
  let {w,h,z}=this,best=null,far=reach*reach+1;x=Math.round(x);y=Math.round(y);
  for(let j=Math.max(0,y-reach);j<=Math.min(h-1,y+reach);j++)for(let k=Math.max(0,x-reach);k<=Math.min(w-1,x+reach);k++){
   let d=(k-x)**2+(j-y)**2;
   if(d<far&&z[j*w+k]){far=d;best={x:k,y:j}}
  }
  return best
 }
}
// Faces and buddies are built from the same dots and shapes a player uses.
export function face(f,x,y,s,kind,col){
 function eye(xx,yy,sz){
  f.dot(xx,yy,17*sz,0xfff8ee,'ball',14*sz);f.dot(xx,yy+sz,13*sz,0x342036,'ball',11.5*sz);
  f.dot(xx-3.5*sz,yy-4*sz,4*sz,0xfffdf8,'ball');f.dot(xx+4.5*sz,yy+4*sz,1.9*sz,0xd7eafa,'ball')
 }
 function smile(){
  f.shape('Grin',x,y+8*s,71*s,0x612336);
  f.dot(x,y+20.4*s,4.7*s,0xff7387,'ball',12*s)
 }
 function cheeks(){for(let n of [-1,1])f.dot(x+n*55*s,y+6*s,9*s,0xff8298,'ball',13*s)}
 if(kind===0||kind===1){
  for(let n of [-1,1]){
   if(kind===0)eye(x+n*40*s,y-19*s,s);
   else f.shape('Petal',x+n*40*s,y-16*s,29*s,0x392238,'add',Math.PI/2)
  }
  smile();cheeks()
 }else if(kind===2)eye(x,y,s*1.45);
 else if(kind===3)smile();
 else if(kind===4)cheeks();
 else {f.shape('Bow',x,y,s*92,col);f.dot(x,y,s*13,tint(col,0xffffff,.16),'ball')}
}// Connected dough travels together. Slicing a strand creates pieces you can move separately.
export function liftPiece(f,x,y){
 const {w,h,z,c}=f,start=f.near(x,y);
 if(!start)return null;
 const first=start.y*w+start.x;
 const a=new Int32Array(z.length),mask=new Uint8Array(z.length);
 let n=1,x0=w,x1=0,y0=h,y1=0;
 a[0]=first;mask[first]=1;
 const visit=i=>{if(!mask[i]&&z[i]){mask[i]=1;a[n++]=i}};
 for(let k=0;k<n;k++){
  let i=a[k],u=i%w,v=i/w|0;
  x0=Math.min(x0,u);x1=Math.max(x1,u);y0=Math.min(y0,v);y1=Math.max(y1,v);
  visit(i+1);visit(i-1);visit(i+w);visit(i-w)
 }
 const b={x,y,u:0,v:0,points:a.subarray(0,n),x0,x1,y0,y1,colors:c.slice(),heights:z.slice(),back:c.slice(),floor:z.slice()};
 for(let i of b.points)b.floor[i]=b.back[i]=0;
 return b
}
export function movePiece(f,b,x,y){
 const {w,h,z,c}=f;
 // Stay on the mat, but never shove a piece that already reaches past the margin.
 const u=clamp(Math.round(x-b.x),Math.min(0,4-b.x0),Math.max(0,w-b.x1-5)),v=clamp(Math.round(y-b.y),Math.min(0,4-b.y0),Math.max(0,h-b.y1-5)),delta=u+w*v;
 f.touch(b.x0+b.u,b.y0+b.v,b.x1+b.u,b.y1+b.v);f.touch(b.x0+u,b.y0+v,b.x1+u,b.y1+v);b.u=u;b.v=v;
 z.set(b.floor);c.set(b.back);
 for(let i of b.points){let j=i+delta;z[j]=Math.min(126,z[j]*.38+b.heights[i]);c[j]=b.colors[i]}
}

export const starterNames=['Sunny','Bun Bun','Wiggles','Bubbles','Sprout','Petals'];
export function makeFriend(f,index){
 f.all();
 const x=f.w/2,y=f.h/2,s=Math.min(f.w,f.h)/500;
 const dot=(dx,dy,r,c,rx=r)=>{
  f.dot(x+dx*s,y+dy*s,r*s,C[c]??c,'ball',rx*s)
 };
 const shape=(name,dx,dy,r,c,a=0)=>f.shape(name,x+dx*s,y+dy*s,r*s,C[c]??c,'add',a);
 const smile=(dx,dy,r=1,k=0)=>face(f,x+dx*s,y+dy*s,s*r,k,C[8]);
 if(index===0){
  for(let i=0;i<12;i++){let a=tau*i/12;shape('Petal',Math.sin(a)*160,-Math.cos(a)*160,100,i%2?1:2,a)}
  dot(0,0,126,2);smile(0,4,1.35);shape('Cloud',136,116,154,9);shape('Cloud',-162,-105,120,9)
 }else if(index===1){
  for(let n of [-1,1]){dot(61*n,-113,106,8,42);dot(61*n,-116,76,9,24);dot(n*65,143,40,8,54)}
  dot(0,40,125,8,144);dot(0,82,48,9,65);smile(0,57,1.19);dot(0,47,7,0,10);
  shape('Flower',95,-67,85,9);dot(95,-67,13,2)
 }else if(index===2){
  for(let j=0;j<5;j++){let xx=-156+j*71,yy=40+Math.sin(j*1.75)*37;dot(xx,yy+53,18,1,28);dot(xx,yy,68,[5,4,3,2,1][j]);dot(xx-20,yy-26,12,9)}
  for(let n of [-1,1]){dot(120+n*42,-76,64,7,8);dot(120+n*42,-134,19,8)}
  dot(120,-5,93,4);smile(120,2,.98);shape('Flower',-138,-105,71,8);dot(-138,-105,13,2)
 }else if(index===3){
  for(let n of [-1,1]){shape('Petal',-147,41*n,177,1,n*-.79);shape('Petal',22,n*96,90,0,n*.49)}
  dot(17,0,114,2,148);shape('Petal',-54,10,88,1,.6);smile(73,1,.95);
  for(let [a,b,r] of [[185,-72,21],[150,-126,28],[189,-162,13]]){dot(a,b,r,5);dot(a-4,b-5,r*.35,9)}
 }else if(index===4){
  dot(0,-43,96,3,15);for(let n of [-1,1])shape('Petal',n*61,-14,165,4,.97*n);
  dot(0,100,89,1,120);dot(0,40,17,0,138);smile(0,119,1);
  shape('Flower',0,-134,186,8);dot(0,-134,32,2)
 }else{
  for(let j=0;j<8;j++){let a=tau*j/8;shape('Petal',Math.sin(a)*122,Math.cos(a)*122,171,j%2?8:7,-a)}
  dot(0,0,92,2);smile(0,3,.94,1)
 }
}
