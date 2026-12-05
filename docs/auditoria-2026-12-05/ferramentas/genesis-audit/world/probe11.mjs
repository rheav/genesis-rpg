import { createOverworld } from '/Users/rheavictor/Code/apps/genesis-rpg/src/world/overworld.js';
const ow = createOverworld();
const per={};
for (const p of ow.props){ const reg=ow.getRegionAt(p.wx,p.wz).id; per[reg]=per[reg]||{props:0, sprites:new Set(), kinds:new Set()}; per[reg].props++; per[reg].sprites.add(p.spriteId||p.kind); per[reg].kinds.add(p.kind); }
for (const k in per) console.log(k.padEnd(18), 'props', String(per[k].props).padStart(3), 'distinct visuals', per[k].sprites.size, [...per[k].sprites].join(','));
// area per region in screens (800x450)
const tiles={}; const C=120,R=80; for(let r=0;r<R;r++)for(let c=0;c<C;c++){ if(ow.solidGrid[r*C+c]===0){ const id=ow.getRegionAt(c*32+16,r*32+16).id; tiles[id]=(tiles[id]||0)+1; } }
for (const k in tiles){ const screens = tiles[k]*1024/(800*450); console.log(k.padEnd(18),'walkable screens(800x450)', screens.toFixed(1), 'props/screen', (per[k].props/screens).toFixed(1)); }
