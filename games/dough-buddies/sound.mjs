// Every sound is synthesized: short sweeps and filtered noise, nothing to download.
import {rand} from './clay.mjs';
const KEY='dough-buddies:mute';
let muted=false,audio,out,noise,latest=0;
try{muted=localStorage.getItem(KEY)==='1'}catch{}
export const isMuted=()=>muted;
export function setMuted(on){muted=on;try{localStorage.setItem(KEY,on?'1':'0')}catch{} wake()}
// Browsers only start audio from a tap, and iOS also stops it after a call or a trip to another app.
export function wake(){
 if(muted)return;
 try{
  if(!audio){
   audio=new (window.AudioContext||window.webkitAudioContext)();
   out=audio.createDynamicsCompressor();out.connect(audio.destination);
   noise=audio.createBuffer(1,audio.sampleRate,audio.sampleRate);
   let a=noise.getChannelData(0);for(let i=0;i<a.length;i++)a[i]=Math.random()*2-1
  }
  if(audio.state!=='running')audio.resume()?.catch(()=>{})
 }catch{}
}
export function pop(hz=470,end=170,duration=.11,volume=.064,delay=0,hiss=false){
 if(!audio||muted)return;
 const t=audio.currentTime+delay,g=audio.createGain();let src,mod;
 if(hiss){src=audio.createBufferSource();src.buffer=noise;mod=audio.createBiquadFilter();mod.type='bandpass';mod.Q.value=.72;src.connect(mod);mod.connect(g)}
 else{src=audio.createOscillator();mod=src;src.connect(g)}
 mod.frequency.setValueAtTime(hz,t);mod.frequency.exponentialRampToValueAtTime(end,t+duration);
 g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(volume,t+.012);g.gain.exponentialRampToValueAtTime(.0001,t+duration);g.connect(out);
 src.start(t);src.stop(t+duration+.02)
}
// Sounds that follow a finger, at most one every `gap` milliseconds.
export function every(gap,play){let t=performance.now();if(t-latest<gap)return;latest=t;play()}
export function squish(strong=false){
 every(strong?0:85,()=>{pop(rand(120,220),55,.18,.093);pop(900,115,.27,.15,0,true);pop(320,580,.06,.015,.07)})
}
export function happy(){pop(280,680,.15,.06);pop(450,980,.16,.06,.095);pop(580,1340,.22,.049,.19)}
document.addEventListener('visibilitychange',()=>{if(document.hidden&&audio)audio.suspend()?.catch(()=>{})});
