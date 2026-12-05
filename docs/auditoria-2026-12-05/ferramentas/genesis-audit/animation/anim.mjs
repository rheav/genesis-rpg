const ROOT='/Users/rheavictor/Code/apps/genesis-rpg';
const core = await import(ROOT+'/vendor/pixelfx/src/core/index.js');
const org = await import(ROOT+'/src/engine/organicSprites.js');
const {createFrame} = core;
function render(heroId, style, yaw, animMode, clock, extra={}){
  const W=120,H=120, f=createFrame(W,H,0,0);
  org.renderOrganicHero(f, 60, 90, {heroId, visualStyle:style, yaw, animMode, clock, ...extra});
  return f.color.slice();
}
const diff=(a,b)=>{let n=0; for(let i=0;i<a.length;i++) if(a[i]!==b[i]) n++; return n;};
const opaque=(a)=>{let n=0; for(const v of a) if(v>>>24) n++; return n;};
for (const hero of ['knight','mage','ranger','paladin','necromancer','cleric']) {
  // idle: sample 60 frames over 2.4s (one breath period = 2pi/2.6 = 2.42s)
  let base=render(hero,'hd_tactics',Math.PI/2,'idle',0); let maxD=0, sumD=0, distinct=new Set();
  for(let i=1;i<=145;i++){ const fr=render(hero,'hd_tactics',Math.PI/2,'idle',i/60); const d=diff(base,fr); maxD=Math.max(maxD,d); sumD+=d; distinct.add(fr.join(',').length+':'+d); }
  const op=opaque(base);
  console.log(hero.padEnd(12),'idle S: opaque',op,'max px changed vs t0 over 2.4s =',maxD, `(${(100*maxD/op).toFixed(1)}%)`);
}
// attack loop: knight, find period of swing by checking sprite equality
const k0=render('knight','hd_tactics',0,'attack',0);
let firstRepeat=null; for(let i=1;i<120;i++){ const fr=render('knight','hd_tactics',0,'attack',i/240); if(diff(k0,fr)===0){firstRepeat=i/240;break;} }
console.log('knight attack E: sprite returns to t0 frame after', firstRepeat,'s (loop period)');
// distinct attack frames within one loop
const seen=new Set(); for(let i=0;i<63;i++){ seen.add(render('knight','hd_tactics',0,'attack',i/240).join(',')); }
console.log('knight attack distinct frames in 0.26s @240Hz sampling:', seen.size);
// walk: distinct frames over one cycle 2pi/7.8=0.805s at 60Hz
const ws=new Set(); for(let i=0;i<49;i++) ws.add(render('knight','hd_tactics',0,'walk',i/60).join(','));
console.log('knight walk E distinct frames per cycle @60fps:', ws.size);
// direction count
const dirs=new Set(); for(let k=0;k<24;k++) dirs.add(render('knight','hd_tactics',k*Math.PI/12,'idle',0).join(','));
console.log('distinct idle sprites across 24 yaw steps:', dirs.size);
// guard vs idle diff
console.log('knight guard vs idle px diff (E):', diff(render('knight','hd_tactics',0,'guard',0), render('knight','hd_tactics',0,'idle',0)));
console.log('knight cast vs idle px diff (E):', diff(render('knight','hd_tactics',0,'cast',0), render('knight','hd_tactics',0,'idle',0)));
