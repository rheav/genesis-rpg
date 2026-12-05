const P = '/Users/rheavictor/Code/apps/genesis-rpg/';
const ow = await import(P + 'src/world/overworld.js');
const fn = ow.createOverworld || ow.buildOverworld || Object.values(ow).find((f) => typeof f === 'function' && /overworld/i.test(f.name));
const t0 = performance.now();
const s = fn();
console.log('build ms', (performance.now() - t0).toFixed(0), 'props', s.props?.length, 'waterDecor', s.waterDecor?.length, 'terrainOverlays', s.terrainOverlays?.length, 'decals', s.decals?.length, 'npcs', s.npcs?.length, 'chests', s.chests?.length, 'foamTiles', s.foamTiles?.length, 'colliders', s.colliders?.length);
const fxProps = s.props.filter((p) => p.fx).length; console.log('props with fx', fxProps, 'with spriteId', s.props.filter((p) => p.spriteId).length);
