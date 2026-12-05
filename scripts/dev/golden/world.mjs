// Golden: createOverworld / createDungeonScene / arena exports, fingerprinted in Node (no assets: fallback paths).
// usage: node world.mjs [projectRoot]
import { createHash } from 'node:crypto';
import { rootArg, imp } from './lib.mjs';
const ROOT = rootArg();
const ow = await imp(ROOT, 'src/world/overworld.js');
const dg = await imp(ROOT, 'src/world/dungeons.js');
const ar = await imp(ROOT, 'src/engine/arena.js');
const h = (x) => createHash('sha1').update(typeof x === 'string' ? x : Buffer.from(x.buffer ?? x)).digest('hex').slice(0, 12);
const strip = (o) => JSON.stringify(o, (k, v) => (k === 'fx' ? (v ? { fxOpts: v.options, t: v.t } : v) : typeof v === 'function' ? 'fn' : v));
function probe(scene) {
  const out = {};
  for (const k of Object.keys(scene)) {
    const v = scene[k];
    if (k === 'bgBuffer') continue;
    if (ArrayBuffer.isView(v)) out[k] = h(v);
    else if (typeof v === 'function') out[k] = 'fn';
    else out[k] = h(strip(v));
  }
  const W = scene.width, H = scene.height;
  const pts = [];
  for (let x = 0; x < W; x += 97) for (let z = 0; z < H; z += 89) {
    const c = scene.clampPos(x, z, 12);
    pts.push(Math.round(c.wx * 100), Math.round(c.wz * 100), +scene.isWalkBlocked(x, z, 6), +scene.isWallBlocked(x, z, 6));
  }
  out.collisionProbe = h(strip(pts));
  out.bg = h(scene.ensureBgBuffer());
  const slice = new Uint32Array(320 * 180);
  scene.fillBackground(slice, -40, -30, 320, 180); out.slice1 = h(slice);
  scene.fillBackground(slice, W - 200, H - 100, 320, 180); out.slice2 = h(slice);
  for (let i = 0; i < 120; i++) scene.update(1 / 60);
  out.afterUpdate = h(strip({ props: scene.props, spikes: scene.spikes, npcs: scene.npcs, waterDecor: scene.waterDecor, chests: scene.chests }));
  return out;
}
const res = { ow: { exports: Object.keys(ow).sort(), consts: h(strip([ow.OVERWORLD_REGIONS, ow.OVERWORLD_COLS, ow.OVERWORLD_ROWS, ow.TILE_SIZE, ow.OVERWORLD_WIDTH, ow.OVERWORLD_HEIGHT, ow.DEFAULT_CAMP_AGGRO_RADIUS, ow.DEFAULT_CAMP_LEASH_RADIUS, ow.DEFAULT_CAMP_RESPAWN_SEC])) } };
res.ow.scene = probe(ow.createOverworld());
res.ow.fresh = ow.createOverworld().chests !== ow.createOverworld().chests; // cada chamada cria objetos novos
res.dg = { exports: Object.keys(dg).sort(), defs: h(strip(dg.DUNGEON_DEFS)) };
for (const id of Object.keys(dg.DUNGEON_DEFS)) {
  const s = dg.createDungeonScene(id);
  res.dg[id] = probe(s);
  s.openGate({}); s.solvePuzzle({}); s.activateExitPortal({});
  res.dg[id].afterPuzzle = h(strip({ g: [...s.solidGrid], m: [...s.minimapColors], d: s.doors, sp: s.spikes, p: s.portal, a: s.getActiveSpikeAt(100, 100) }));
}
res.ar = { exports: Object.keys(ar).sort(), biomes: h(strip(ar.BIOMES)), bounds: strip(ar.WORLD_BOUNDS) };
const a = ar.createArena('crypt'); res.ar.arena = { bg: h(a.bgBuffer), props: h(strip(a.props)), clamp: strip(a.clampPos(300, 200, 10)) };
console.log(JSON.stringify(res, null, 1));
