// The card faces and back, drawn as SVG.
import {range,rank,other} from './engine.mjs';

export const fill=['','#bfa3ff','#7ecaff','#ffa57a','#58dbbd','#ffcf50','#bdea79','#a79aff','#ff795e','#ffd260','#ff92b6'];
export const seq=(n,fn)=>range(n).map(fn).join('');
export const draw=(d,c='currentColor')=>`<path d="${d}" fill="${c}"/>`;
const line=(d,w,c='currentColor')=>`<path d="${d}" stroke="${c}" fill="none" stroke-width="${w}"/>`;
const dot=(x,y,r,c='currentColor')=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;
const moon=(x,y,r,c)=>draw(`M${x-r} ${y}a${r} ${r} 0 0 1 ${r*2} 0Z`,c);
const cream='#fff8e7',ink='#18152c';
const motifs=[
 '',
 seq(6,i=>draw(`M${i*20-10} 90l28-42h11L${i*20+1} 90z`))+draw('M110 90a28 28 0 0 0-56 0Z',cream),
 seq(6,i=>moon(60,90,55-i*9,i%2?fill[2]:ink)),
 seq(6,i=>draw(`M${20*i} 90v-${36+10*(i%2)}l20 ${36+10*(i%2)}z`))+moon(60,90,18,cream),
 seq(4,i=>draw(`M${30*i} 90l30-47v47z`))+draw('M0 43h30L0 90Z',cream),
 seq(5,i=>moon(60,90,51-10*i,i%2?fill[5]:ink))+moon(60,90,11,cream),
 seq(7,i=>`<ellipse cx="${15+15*i}" cy="90" rx="${8+i*1.9}" ry="${26+4*i}" fill="${i%2?cream:ink}" transform="rotate(23 ${15+15*i} 90)"/>`),
 seq(13,i=>draw(`M60 90L${60+53*Math.cos(Math.PI+i*Math.PI/13)} ${90+53*Math.sin(Math.PI+i*Math.PI/13)}A53 53 0 0 1 ${60+53*Math.cos(Math.PI+(i+.62)*Math.PI/13)} ${90+53*Math.sin(Math.PI+(i+.62)*Math.PI/13)}Z`))+moon(60,90,17,cream),
 seq(6,i=>moon(60,90,55-9*i,i%2?fill[8]:ink))+moon(60,90,10,cream),
 seq(8,i=>draw(`M${-30+19*i} 90l28-42h10l-28 42z`))+moon(60,90,24,ink)+moon(60,90,12,cream),
 seq(4,i=>moon(15+i*30,90,30,i%2?cream:ink))+seq(4,i=>draw(`M${i*30} 90l15-49 15 49z`))
];
export function glyph(n){
 const g=[null,draw('M0-10 10 0 0 10-10 0Z'),dot(0,0,8),draw('M0-10 10 8H-10Z'),seq(4,i=>dot(i%2?5:-5,i<2?-5:5,4.4)),seq(5,i=>`<g transform="rotate(${i*72})">${dot(0,-5.5,4.6)}</g>`),draw('M-9 0Q0-18 9 0Q0 18-9 0'),seq(6,i=>line(`M0 -10V10`,3).replace('<path','<path transform="rotate('+i*30+')"')),dot(0,0,9)+dot(0,0,4,fill[n]),seq(3,i=>draw(`M${-10+6*i} 7l5-14h4l-5 14Z`)),draw('M-9-9H9V9H-9ZM-4-4V4H4V-4Z')];
 return g[n]
}
const halves=range(11).map(n=>!n?'':`<svg x="0" y="0" width="120" height="90" overflow="hidden" viewBox="0 0 120 90"><path fill="${fill[n]}" d="M0 0h120v90H0z"/>${motifs[n]}<g transform="translate(101 19) scale(.75)">${glyph(n)}</g></svg>`);
export function face(c){
 const half=n=>halves[n]+`<text x="8" y="37" fill="currentColor" font-family="Space, DM, sans-serif" font-weight="700" font-size="${n===10?37:42}" letter-spacing="-2.7">${n}</text>`;
 return `<svg class="face" viewBox="0 0 120 180" aria-hidden="true" fill="currentColor"><rect width="120" height="180" fill="${fill[rank(c)]}"/>${half(rank(c))}<g transform="rotate(180 60 90)">${half(other(c))}</g></svg>`
}
export const backArt=`<svg class="face" viewBox="0 0 120 180" aria-hidden="true"><rect width="120" height="180" fill="#30265d"/><rect x="6" y="6" width="108" height="168" rx="7" stroke="#c5b3ff" stroke-width="2" fill="none"/>${seq(13,i=>`<ellipse cx="60" cy="90" rx="${44-i*2.5}" ry="${75-i*4.5}" transform="rotate(${i*9} 60 90)" stroke="#c2acff" stroke-width="2" fill="none"/>`)}</svg>`;
