const root = '/Users/rheavictor/Code/apps/genesis-rpg';
const { createFx, createFrame, clearFrame } = await import(root + '/vendor/pixelfx/src/core/index.js');
const portalMod = await import(root + '/vendor/pixelfx/src/fx/arcane/portal.js');
const p = createFx(portalMod, { x:0, y:0, width:17, height:29 });
const fr = createFrame(400, 300, 200, 150);
for (let i=0;i<300;i++){ p.update(1/60); p.draw(fr); }
const N=5000; const t0=performance.now(); for (let i=0;i<N;i++){ p.update(1/60); p.draw(fr); } console.log('portal update+draw us', ((performance.now()-t0)/N*1000).toFixed(1));
