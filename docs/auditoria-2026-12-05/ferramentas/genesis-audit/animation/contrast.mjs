import {decode} from './png.mjs';
const A='/Users/rheavictor/Code/apps/genesis-rpg/assets/';
function avg(img,x0,y0,x1,y1){let r=0,g=0,b=0,n=0;for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){const i=(y*img.w+x)*4;if(img.data[i+3]<200)continue;r+=img.data[i];g+=img.data[i+1];b+=img.data[i+2];n++;}return [r/n,g/n,b/n].map(Math.round);}
const lum=([r,g,b])=>{const f=v=>{v/=255;return v<=0.03928?v/12.92:((v+0.055)/1.055)**2.4};return 0.2126*f(r)+0.7152*f(g)+0.0722*f(b);};
const cr=(a,b)=>{const l1=lum(a),l2=lum(b);return ((Math.max(l1,l2)+0.05)/(Math.min(l1,l2)+0.05)).toFixed(2);};
const hex=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
const g=decode(A+'tiny-swords/tiny-swords-04.png'); const grass=avg(g,72,72,120,120), sand=avg(g,392,72,440,120);
const d3=decode(A+'dungeon/dungeon-03.png'); const dfloor=avg(d3,0,0,16,16);
console.log('grass avg',grass,'sand avg',sand,'dungeon floor avg (plain floor tile 0,0)',dfloor);
const actors={ 'skeleton body A (#f4ebd4)':'#f4ebd4','skeleton mid B (#d6c8a8)':'#d6c8a8','cultist A (#ba362e)':'#ba362e','cultist B (#7d2025)':'#7d2025','summoner A (#8246c2)':'#8246c2','summoner B (#53258c)':'#53258c','ghost A (#d8e4ff)':'#d8e4ff','ranger hd armorMid (#265c3b)':'#265c3b','ranger hd armorHi (#3d8558)':'#3d8558','necro organic? ':'#3a2f4a','warden boss A (#4d465e)':'#4d465e','warden boss B (#332d42)':'#332d42' };
for(const [k,v] of Object.entries(actors)) console.log(k.padEnd(30),'vs grass',cr(hex(v),grass),' sand',cr(hex(v),sand),' dungeon',cr(hex(v),dfloor));
