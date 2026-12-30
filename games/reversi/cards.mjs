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
 // The other value sits under the big one, so a fanned hand shows both.
 const half=(n,m)=>halves[n]+`<text x="8" y="37" fill="currentColor" font-family="Space, DM, sans-serif" font-weight="700" font-size="${n===10?37:42}" letter-spacing="-2.7">${n}</text><rect x="6" y="43" width="31" height="22" rx="11" fill="${ink}" stroke="${fill[n]}" stroke-width="3" paint-order="stroke"/><text x="21.5" y="60" text-anchor="middle" fill="${fill[m]}" font-family="Space, DM, sans-serif" font-weight="700" font-size="17.5">${m}</text>`;
 return `<svg class="face" viewBox="0 0 120 180" aria-hidden="true" fill="currentColor"><rect width="120" height="180" fill="${fill[rank(c)]}"/>${half(rank(c),other(c))}<g transform="rotate(180 60 90)">${half(other(c),rank(c))}</g></svg>`
}
export const backArt=`<svg class="face" viewBox="0 0 120 180" aria-hidden="true"><rect width="120" height="180" fill="#3d239a"/>${seq(28,i=>draw(`M60 90L${(60+150*Math.cos(i*Math.PI/14)).toFixed(1)} ${(90+150*Math.sin(i*Math.PI/14)).toFixed(1)}L${(60+150*Math.cos((i+.5)*Math.PI/14)).toFixed(1)} ${(90+150*Math.sin((i+.5)*Math.PI/14)).toFixed(1)}Z`,'#8f78e6'))}<rect x="7" y="7" width="106" height="166" rx="7" stroke="#d9ccff" stroke-width="3" fill="none"/><circle cx="60" cy="90" r="27" fill="#3d239a" stroke="#d9ccff" stroke-width="3"/>${moon(60,87.5,17,'#ffe14a')}<g transform="rotate(180 60 90)">${moon(60,87.5,17,'#d9ccff')}</g></svg>`;

// The players: you, a fox, an owl, a cat and a bear.
const eyes=(y,d,r=1.7)=>dot(20-d,y,r,ink)+dot(20+d,y,r,ink);
const people=[
 ['#4f9d5b',draw('M7 40q2-11 13-11t13 11Z','#3a2186')+draw('M16 25h8v7q-4 4-8 0Z','#dd9a6c')+dot(20,19,9.5,'#f2b98c')+draw('M10 19Q8 6 20 7q12-1 10 12-2-6-6-7-6 3-12 1-1 2-2 6Z','#4a2a18')+eyes(19.5,3.8,1.3)+line('M16 23.5q4 3.4 8 0',1.4,ink)],
 ['#2fa58e',draw('M7 5l9 7h8l9-7 1 15L20 35 6 20Z','#f0782f')+draw('M6 20l9 1 5 14ZM34 20l-9 1-5 14Z',cream)+draw('M10 9l4 5-4 2ZM30 9l-4 5 4 2Z',ink)+eyes(20,5.2)+dot(20,32.5,2.4,ink)],
 ['#f2bd3c',draw('M8 6q12 7 24 0 2 6 1 16-1 13-13 13T7 22Q6 12 8 6Z','#7a4a2b')+dot(14,18,6.4,cream)+dot(26,18,6.4,cream)+dot(14.6,18,2.9,ink)+dot(25.4,18,2.9,ink)+draw('M17.4 22h5.200L20 27Z','#f0782f')+draw('M14 29q6 3 12 0-1 5-6 5t-6-5Z','#c08a58')],
 ['#ef6b55',draw('M8 6l8 6h8l8-6v15q0 12-12 12T8 21Z','#372a4d')+draw('M11 11l3.5 3-3.5 3ZM29 11l-3.5 3 3.5 3Z','#ff9aa8')+dot(14.8,21,2.9,'#ffe14a')+dot(25.2,21,2.9,'#ffe14a')+line('M14.8 18.600v4.800M25.2 18.600v4.8',1.5,ink)+draw('M18.3 25.500h3.400L20 27.500Z','#ff9aa8')+line('M5 24l6 1M5 28l6-1M35 24l-6 1M35 28l-6-1',.9,cream)],
 ['#4a9fe0',dot(10,11,5,'#8a5530')+dot(30,11,5,'#8a5530')+dot(10,11,2.4,'#d79a68')+dot(30,11,2.4,'#d79a68')+dot(20,21,13,'#8a5530')+`<ellipse cx="20" cy="26.5" rx="6.5" ry="5" fill="#e6bd8e"/>`+eyes(18.5,5)+`<ellipse cx="20" cy="24.3" rx="2.6" ry="1.8" fill="${ink}"/>`+line('M17.5 28.500q2.5 1.8 5 0',1.2,ink)],
];
export const portrait=i=>`<svg viewBox="0 0 40 40" aria-hidden="true"><path fill="${people[i][0]}" d="M0 0h40v40H0z"/>${people[i][1]}</svg>`;
