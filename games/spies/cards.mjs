// The card faces, small bid cards, card back and player portraits, drawn as SVG.
import {range,suit,rank,wild} from './engine.mjs';

export const SUITS=['Blue','Red','Gold','Slate','Escape'];
export const title=c=>wild(c)?'Escape':SUITS[suit(c)]+' '+rank(c);
export const seq=(n,fn)=>range(n).map(fn).join('');
export const draw=(d,c='currentColor',x='')=>`<path d="${d}" fill="${c}" ${x}/>`;
const cream='#fff6df';
// Field, dark and light tones, then the color of the number.
export const ink=[['#1c68ee','#0a2f92','#8fd6ff',cream],['#ea4537','#97172f','#ffb08a',cream],['#ffbd2c','#c96c06','#fff0ae','#3b1d03'],['#4b6d76','#17313a','#bcdcd4',cream],['#1b2027','#05070a','#8b949b',cream]];
const pips=['M0-10 8.5 0 0 10-8.5 0Z','M0-9a9 9 0 1 0 .01 0Z','M0-9 10 8.5H-10Z','M-8-8H8V8H-8Z','M0-10a6 6 0 0 1 3.3 11L6 10H-6L-3.3 1A6 6 0 0 1 0-10Z'];
const half=['M0-10 8.5 0 0 10Z','M0-9a9 9 0 0 1 0 18Z','M0-9 10 8.5H0Z','M0-8H8V8H0Z'];
const at=(s,x,y,k,c)=>draw(pips[s],c,`transform="translate(${x} ${y}) scale(${k})"`);
export const pip=(s,size=14)=>`<svg class="pip" width="${size}" height="${size}" viewBox="-11 -11 22 22" aria-hidden="true">${draw(pips[s])}</svg>`;
const num=(x,y,size,c,n)=>`<text x="${x}" y="${y}" text-anchor="middle" fill="${c}" font-family="Space, DM, sans-serif" font-weight="700" font-size="${size}" letter-spacing="${-size*.06}">${n}</text>`;
// Every number has its own picture: the suit's shape nested that many times.
function motif(s,r){
 const [field,dark,light]=ink[s],big=[4.1,3.95,3.35,3.3][s],mid=s===2?78:75,tones=[dark,cream,dark,light];
 const rings=seq(r,k=>at(s,50,mid+(s===2?1.2*k/r*6:0),big*(1-k/r),r===1?cream:tones[k%4]));
 return rings+(r<8?at(s,50,mid+(s===2?7.2*(r-1)/r:0),big/r*(r===1?.42:.45),field):'')+at(s,50,mid,big,dark).replace(pips[s],half[s]).replace('/>',' opacity=".2"/>')
}
const exit=seq(16,i=>`<path d="M50 75 46 -40H54Z" fill="#39424b" transform="rotate(${i*22.5} 50 75)"/>`)+`<circle cx="50" cy="75" r="33" fill="#05070a"/><circle cx="50" cy="75" r="33" fill="none" stroke="${cream}" stroke-width="2.5"/>`+at(4,50,75,2.15,cream);
const faces={},minis={};
export function face(c){
 if(faces[c])return faces[c];
 const s=suit(c),[field,,,text]=ink[s],corner=wild(c)?at(4,17,21,1.05,text):num(rank(c)>9?19:16,31,rank(c)>9?29:33,text,rank(c))+at(s,rank(c)>9?18:16,43,.72,text);
 return faces[c]=`<svg class="face" viewBox="0 0 100 150" aria-hidden="true"><rect width="100" height="150" fill="${field}"/>${wild(c)?exit:motif(s,rank(c))}${corner}<g transform="rotate(180 50 75)">${corner}</g></svg>`
}
// Bids are small on the table, so they show only what matters.
export function mini(c){
 if(minis[c])return minis[c];
 const s=suit(c),[field,,,text]=ink[s];
 return minis[c]=`<svg class="face" viewBox="0 0 100 150" aria-hidden="true"><rect width="100" height="150" fill="${field}"/>${num(48,76,rank(c)>9?68:78,text,rank(c))}${at(s,50,112,2.3,text)}</svg>`
}
const lens=(w,h,x=50,y=75)=>`M${x-w} ${y}Q${x} ${y-h*2} ${x+w} ${y}Q${x} ${y+h*2} ${x-w} ${y}Z`;
export const backArt=`<svg class="face" viewBox="0 0 100 150" aria-hidden="true"><rect width="100" height="150" fill="#0c2f3b"/>${seq(13,i=>draw(lens(118-i*7.4,84-i*5.6),i%2?'#0c2f3b':'#1c5560'))}<rect x="5.500" y="5.500" width="89" height="139" rx="5" fill="none" stroke="#f2cd7e" stroke-width="2.200"/>${draw(lens(33,19),'#f2cd7e')}<circle cx="50" cy="75" r="13.5" fill="#0c2f3b"/><circle cx="50" cy="75" r="6" fill="#f2cd7e"/></svg>`;
// You are the eye; the four bots share one picture.
export const portrait=i=>i?`<i class="agent" style="--pos:${['','0% 0%','100% 0%','0% 100%','100% 100%'][i]}"></i>`:`<svg viewBox="0 0 40 40" aria-hidden="true"><path fill="#0f4a49" d="M0 0h40v40H0z"/>${draw('M4 20Q20 2 36 20 20 38 4 20Z','#ffcf5c')}<circle cx="20" cy="20" r="7.6" fill="#0a2a2c"/><circle cx="20" cy="20" r="3.4" fill="#fff6df"/></svg>`;
