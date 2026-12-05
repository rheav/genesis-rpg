const ROOT='/Users/rheavictor/Code/apps/genesis-rpg';
const core = await import(ROOT+'/vendor/pixelfx/src/core/index.js');
const org = await import(ROOT+'/src/engine/organicSprites.js');
const {createFrame, posed, READY, STAND} = core;
// knight idle pose at t=0 (heroes.js:447)
const knightIdle = { ...READY, face:1, yaw:0, crouch:3, lean:0.5, fx:10, fy:-20, bx:9, by:-21, ffx:6, ffy:-4, fbx:-6, fby:-4, sa:-0.78 };
function orgMask(heroId, style, yaw, animMode='idle', clock=0){
  const W=200,H=200, f=createFrame(W,H,0,0);
  org.renderOrganicHero(f, 100, 150, {heroId, visualStyle:style, yaw, animMode, clock});
  const m=new Set(); let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;
  for(let i=0;i<W*H;i++){ if(f.color[i]>>>24){ const x=i%W-100,y=((i/W)|0)-150; m.add(x+','+y); x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);} }
  return {m, box:[x0,y0,x1,y1], w:x1-x0+1, h:y1-y0+1};
}
function rigMask(pose){
  const r=posed(pose); const m=new Set();
  for(let i=0;i<r.n;i++) m.add(r.xs[i]+','+r.ys[i]);
  return {m, box:[r.x0,r.y0,r.x1,r.y1], w:r.x1-r.x0+1, h:r.y1-r.y0+1};
}
const iou=(a,b)=>{let inter=0; for(const k of a) if(b.has(k)) inter++; return inter/(a.size+b.size-inter);};
const rk = rigMask(knightIdle);
console.log('rig knight idle box', rk.box, rk.w+'x'+rk.h, 'px', rk.m.size);
for (const s of ['hd_tactics','snes_compact','tiny_sturdy']) for (const hero of ['knight','mage','cleric']) {
  const o=orgMask(hero,s,0);
  console.log(hero, s, 'box',o.box, o.w+'x'+o.h, 'px',o.m.size, 'IoU vs rig knight idle', iou(o.m, rk.m).toFixed(2));
}
for (const hero of ['knight','mage','cleric']) {
 const o=orgMask(hero,'hd_tactics',0); let inter=0; for(const k of rk.m) if(o.m.has(k)) inter++;
 console.log(hero,'flash px outside sprite:', rk.m.size-inter, '| sprite px not covered by flash:', o.m.size-inter, '| rig top y', rk.box[1], 'vs sprite top y', o.box[1]);
}
