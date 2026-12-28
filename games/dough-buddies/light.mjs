// Lights the dough on the GPU: soft key light through a waxy surface, cast shadows, contact shading,
// a satin sheen and the fine tooth of real modeling dough. One hidden canvas serves every picture.
const VERTEX=`#version 300 es
in vec2 at;out vec2 uv;void main(){uv=vec2(at.x*.5+.5,.5-at.y*.5);gl_Position=vec4(at,0,1);}`;
const FRAGMENT=`#version 300 es
precision highp float;precision highp sampler2D;
uniform sampler2D relief,pigment;uniform vec2 size;uniform float zoom;
in vec2 uv;out vec4 color;
// Half floats are too coarse for smooth light, so height arrives as a whole part plus a fraction.
float low(vec2 p){vec2 t=texture(relief,p/size).rg;return t.r+t.g;}
// Cubic smoothing in four reads: no pixel steps, however far the picture is enlarged.
void cubic(vec2 p,out vec4 at,out vec4 w){
 vec2 q=p-.5,f=fract(q),i=q-f,g=1.-f;
 vec2 a=g*g*g/6.,b=(4.-6.*f*f+3.*f*f*f)/6.,d=f*f*f/6.,c=1.-a-b-d;
 vec2 s=a+b,t=c+d;at=vec4(i-.5+b/s,i+1.5+d/t);w=vec4(s,t);
}
float height(vec2 p){vec4 a,w;cubic(p,a,w);
 return (low(a.xy)*w.x+low(a.zy)*w.z)*w.y+(low(a.xw)*w.x+low(a.zw)*w.z)*w.w;}
vec4 paint(vec2 p){vec4 a,w;cubic(p,a,w);
 return (texture(pigment,a.xy/size)*w.x+texture(pigment,a.zy/size)*w.z)*w.y+(texture(pigment,a.xw/size)*w.x+texture(pigment,a.zw/size)*w.z)*w.w;}
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
// Hand-worked waviness, a fine tooth, and a scatter of tiny pits.
float tooth(vec2 p){
 float pits=noise(p*.42+31.);
 return noise(p*.085)*1.5+noise(p*.21+7.)*.42+noise(p*.9)*.10+noise(p*1.9+3.)*.055-smoothstep(.80,.97,pits)*.30;}
const vec3 L=normalize(vec3(-.50,-.60,.92));
// Per-pixel dither for the light samples: too fine to see, it hides the steps between them.
float dither(vec2 q){return fract(52.9829189*fract(dot(q,vec2(.06711056,.00583715))));}
float shade(vec2 p,float h,float n){
 float lit=1.,t=1.4,slope=L.z/length(L.xy);vec2 way=normalize(L.xy);
 for(int i=0;i<18;i++){float s=t*(.95+.1*n);lit=min(lit,.5+(h+.6+s*slope-low(p+way*s))/(.62*s+2.));t=t*1.17+.7;}
 return smoothstep(0.,1.,clamp(lit,0.,1.));}
float open(vec2 p,float h,float n){
 float shut=0.,all=0.;
 for(int i=0;i<18;i++){float k=float(i)+.5,a=(float(i)+n)*2.399963,r=1.5+(k+n-.5)*1.5,e=max(0.,low(p+vec2(cos(a),sin(a))*r)-h)/r,w=1.-k/21.;shut+=e/sqrt(1.+e*e)*w;all+=w;}
 return clamp(1.-shut/all*1.25,0.,1.);}
void main(){
 vec2 p=uv*size;vec4 ink=paint(p);
 float soft=clamp(.42/zoom,.10,.42),alpha=smoothstep(.5-soft,.5+soft,ink.a),h=height(p)*step(.02,ink.a);
 float n=dither(gl_FragCoord.xy),lit=shade(p,h,n),ao=open(p,h,n);
 // The shadow the dough drops on whatever it lies on.
 float ground=(1.-lit)*.36+(1.-ao)*.40;vec4 under=vec4(vec3(.13,.075,.06)*ground,ground);
 if(alpha<=0.){color=under;return;}
 vec3 base=pow(clamp(ink.rgb/max(ink.a,.01),0.,1.),vec3(2.2));
 const float e=.8;
 vec2 g=vec2(height(p+vec2(e,0))-height(p-vec2(e,0)),height(p+vec2(0,e))-height(p-vec2(0,e)))/(2.*e);
 g*=1./sqrt(1.+dot(g,g)*.05);
 const float b=.45;
 float n0=tooth(p);vec2 grain=vec2(tooth(p+vec2(b,0))-n0,tooth(p+vec2(0,b))-n0)/b;
 vec3 N=normalize(vec3(-g-grain*.55,1.));
 // Light sinks in and comes back out tinted, so shadows on dough stay warm and full of color.
 vec3 wrap=.10+.34*base;
 vec3 sun=clamp((dot(N,L)+wrap)/(1.+wrap),0.,1.);sun*=mix(base*.32+.02,vec3(1),lit);
 vec3 closed=pow(vec3(ao),1.35-base*.75);
 vec3 sky=mix(vec3(.36,.33,.31),vec3(.60,.63,.68),N.z*.5-N.y*.3+.4)*closed;
 vec3 light=base*(sun*vec3(1.42,1.34,1.22)+sky*.66);
 light+=base*vec3(.5,.62,.6)*pow(1.-N.z,2.)*.10*ao;
 // Satin sheen: broad, faint, and broken up by the grain.
 vec3 V=vec3(0,0,1),H=normalize(L+V);float r=.50+.12*noise(p*.33),k=r*r,nh=max(dot(N,H),0.),d=nh*nh*(k*k-1.)+1.;
 float shine=k*k/(3.14159*d*d)*.034*max(dot(N,L),0.)*lit;
 vec3 W=normalize(vec3(.55,-.55,.75)+V);float wn=max(dot(N,W),0.);
 light+=vec3(1.,.97,.92)*shine*1.6+vec3(.85,.93,1.)*pow(wn,18.)*.022*ao;
 light*=1.+(hash(floor(p*2.))-.5)*.030;
 vec3 seen=pow(clamp(light*(1.+light*.10)/(1.+light*.42)*1.13,0.,1.),vec3(1./2.2));
 color=mix(under,vec4(seen,1.),alpha);
}`;
// How far a change reaches: contact shading all round, and shadows down and to the right.
export const REACH={left:28,top:28,right:92,bottom:106};
let gl,screen,use,relief,pigment,owner=null,dead=false,sizeAt,zoomAt,made='';
const listeners=[];
export const onLost=f=>listeners.push(f);
function start(){
 if(gl||dead)return gl;
 screen=document.createElement('canvas');
 gl=screen.getContext('webgl2',{alpha:true,premultipliedAlpha:true,antialias:false,depth:false,stencil:false,preserveDrawingBuffer:false});
 if(!gl){dead=true;return null}
 const build=(type,text)=>{let s=gl.createShader(type);gl.shaderSource(s,text);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s};
 try{
  use=gl.createProgram();gl.attachShader(use,build(gl.VERTEX_SHADER,VERTEX));gl.attachShader(use,build(gl.FRAGMENT_SHADER,FRAGMENT));gl.bindAttribLocation(use,0,'at');gl.linkProgram(use);
  if(!gl.getProgramParameter(use,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(use))
 }catch(e){console.warn('Dough lighting is off:',e.message);gl=null;dead=true;return null}
 gl.useProgram(use);gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
 gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
 sizeAt=gl.getUniformLocation(use,'size');zoomAt=gl.getUniformLocation(use,'zoom');
 gl.uniform1i(gl.getUniformLocation(use,'relief'),0);gl.uniform1i(gl.getUniformLocation(use,'pigment'),1);
 owner=null;made='';
 // Phones drop the GPU context in the background. Start over with a fresh one and redraw.
 screen.addEventListener('webglcontextlost',e=>{e.preventDefault();gl=null;owner=null;for(let f of listeners)setTimeout(f,60)},{once:true});
 return gl
}
export const ready=()=>!!start()&&!gl.isContextLost();
function load(f,all){
 const {w,h}=f;
 if(made!==w+'x'+h){
  if(relief){gl.deleteTexture(relief);gl.deleteTexture(pigment)}
  const texture=(unit,format)=>{let t=gl.createTexture();gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,t);gl.texStorage2D(gl.TEXTURE_2D,1,format,w,h);
   for(let k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.LINEAR);for(let k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE);return t};
  relief=texture(0,gl.RG16F);pigment=texture(1,gl.RGBA8);made=w+'x'+h;all=true
 }
 if(owner!==f){owner=f;all=true}
 f.gpu??={z:new Float32Array(w*h*2),c:new Uint32Array(w*h)};
 const {z,c}=f,{z:hz,c:hc}=f.gpu,x0=all?0:Math.max(0,f.x0-1),y0=all?0:Math.max(0,f.y0-1),x1=all?w:Math.min(w,f.x1+1),y1=all?h:Math.min(h,f.y1+1);
 if(x1<=x0||y1<=y0)return;
 for(let y=y0;y<y1;y++)for(let i=y*w+x0,end=y*w+x1;i<end;i++){
  let v=z[i],on=v>=.46,l=z[i-1]>=.46,r=z[i+1]>=.46,t=z[i-w]>=.46,b=z[i+w]>=.46,k=c[i],sides=l+r+t+b;
  if(on){let whole=Math.round(v);hz[2*i]=whole;hz[2*i+1]=v-whole}else hz[2*i]=hz[2*i+1]=0;
  if(sides===(on?4:0)){hc[i]=on?0xff000000|(k&255)<<16|k&0xff00|k>>>16:0;continue}
  // Feather the outline, so its pixel steps melt into a smooth curve.
  let a=(on*4+sides*2+(z[i-w-1]>=.46)+(z[i-w+1]>=.46)+(z[i+w-1]>=.46)+(z[i+w+1]>=.46))/16;
  if(!on)k=l?c[i-1]:r?c[i+1]:t?c[i-w]:c[i+w];
  hc[i]=a*255<<24|(k&255)*a<<16|((k>>8&255)*a)<<8|(k>>>16)*a
 }
 gl.pixelStorei(gl.UNPACK_ROW_LENGTH,w);gl.pixelStorei(gl.UNPACK_SKIP_PIXELS,x0);gl.pixelStorei(gl.UNPACK_SKIP_ROWS,y0);
 gl.activeTexture(gl.TEXTURE0);gl.texSubImage2D(gl.TEXTURE_2D,0,x0,y0,x1-x0,y1-y0,gl.RG,gl.FLOAT,hz);
 gl.activeTexture(gl.TEXTURE1);gl.texSubImage2D(gl.TEXTURE_2D,0,x0,y0,x1-x0,y1-y0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(hc.buffer))
}
// Light the dough at W by H pixels and return the canvas. `part` limits the work to one area of it.
export function lit(f,W,H,part){
 load(f,!part);
 if(screen.width!==W||screen.height!==H){screen.width=W;screen.height=H}
 gl.viewport(0,0,W,H);gl.uniform2f(sizeAt,f.w,f.h);gl.uniform1f(zoomAt,W/f.w);
 if(part){gl.enable(gl.SCISSOR_TEST);gl.scissor(part[0],H-part[1]-part[3],part[2],part[3])}else gl.disable(gl.SCISSOR_TEST);
 gl.drawArrays(gl.TRIANGLES,0,3);return screen
}
