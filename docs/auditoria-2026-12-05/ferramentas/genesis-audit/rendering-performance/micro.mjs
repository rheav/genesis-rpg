// Micro-benchmarks of individual render pieces (read-only on the project).
const P = '/Users/rheavictor/Code/apps/genesis-rpg/';
const { blitPosed } = await import(P + 'src/engine/renderer.js');
const core = await import(P + 'vendor/pixelfx/src/core/index.js');
const { createFx, READY, posed, skeleton, createFrame, clearFrame, composite } = core;
const { PALETTE_MAPS } = await import(P + 'src/game/skills.js');
const { renderOrganicHero } = await import(P + 'src/engine/organicSprites.js');
const mod = async (p) => import(P + 'vendor/pixelfx/src/fx/' + p + '.js');

function bench(name, fn, iters = 2000) {
  for (let i = 0; i < Math.min(200, iters); i++) fn(i);
  const t0 = performance.now();
  for (let i = 0; i < iters; i++) fn(i);
  const ms = (performance.now() - t0) / iters;
  console.log(name.padEnd(58), (ms * 1000).toFixed(1).padStart(9), 'us/call');
  return ms;
}

const W = 800, H = 450;
const frame = createFrame(W, H, 0, 0);
const out = new Uint8ClampedArray(W * H * 4);
const bg = new Uint32Array(W * H).fill(0xff203040);

bench('clearFrame 800x450 (color+light fill)', () => clearFrame(frame), 3000);
bench('composite 800x450 (bg + light)', () => composite(frame, out, bg, 0.45), 1000);
frame.light.fill(0xff101010);
bench('composite 800x450 (light everywhere)', () => composite(frame, out, bg, 0.45), 1000);
clearFrame(frame);
const big = new Uint32Array(3072 * 2304);
bench('bg row copy 450 rows via subarray+set', () => { for (let y = 0; y < H; y++) { const s = (800 + y) * 3072 + 1000; bg.set(big.subarray(s, s + W), y * W); } }, 3000);

// ---- rig monsters
function walkPose(t) {
  const w = t * 7.8, s = Math.sin(w), c = Math.cos(w);
  return { ...READY, face: 1, crouch: 3 + Math.abs(s) * 1.6, lean: 5 + Math.abs(c), fx: 10 - s * 3.5, fy: -20 + Math.abs(c) * 1.4,
    bx: 7 + s * 4.5, by: -20 + Math.abs(s) * 1.4, ffx: s * 5.8, ffy: -4 - Math.max(0, c) * 3.2, fbx: -s * 5.8, fby: -4 - Math.max(0, -c) * 3.2, sa: -0.82 + s * 0.14 };
}
const YAW = (Math.PI * 2) / 24;
const poses = [];
for (let i = 0; i < 64; i++) poses.push({ ...walkPose(i / 60), yaw: ((i % 24) - 12) * YAW });
// warm cache
for (const p of poses) posed(p);
bench('posed() cache HIT (keyOf string build + Map lookup)', (i) => posed(poses[i & 63]), 20000);
let uniq = 0;
bench('posed() cache MISS (full rig rasterize)', () => { uniq++; posed({ ...READY, face: 1, crouch: 3, fx: 10 + (uniq % 40), fy: -20 - ((uniq / 40) | 0) % 30, bx: 7, by: -20, yaw: (uniq % 24) * YAW, lean: (uniq >> 10) % 9 }); }, 600);
bench('skeleton() (uncached solve + joints)', (i) => skeleton(poses[i & 63]), 5000);
bench('blitPosed skeleton + axe gear (pose hit)', (i) => blitPosed(frame, poses[i & 63], 400, 300, { face: 1, yaw: poses[i & 63].yaw, paletteMap: PALETTE_MAPS.skeleton, attachment: 'axe', clock: i / 60 }), 5000);
bench('blitPosed cultist + staff gear (pose hit)', (i) => blitPosed(frame, poses[i & 63], 400, 300, { face: 1, yaw: poses[i & 63].yaw, paletteMap: PALETTE_MAPS.cultist, attachment: 'staff', clock: i / 60 }), 5000);
bench('blitPosed archer + ranger gear (pose hit)', (i) => blitPosed(frame, poses[i & 63], 400, 300, { face: 1, yaw: poses[i & 63].yaw, paletteMap: PALETTE_MAPS.cultist, attachment: 'ranger', clock: i / 60 }), 5000);
bench('blitPosed no gear (pose hit)', (i) => blitPosed(frame, poses[i & 63], 400, 300, { face: 1, yaw: poses[i & 63].yaw, paletteMap: PALETTE_MAPS.skeleton, clock: i / 60 }), 5000);
bench('blitPosed NPC commander gear', (i) => blitPosed(frame, poses[i & 63], 400, 300, { face: 1, yaw: poses[i & 63].yaw, attachment: 'npc_commander', clock: i / 60 }), 5000);

// ---- organic heroes
for (const hero of ['knight', 'mage', 'ranger', 'paladin', 'necromancer', 'cleric']) {
  bench(`renderOrganicHero ${hero} hd_tactics walk`, (i) => renderOrganicHero(frame, 400, 300, { heroId: hero, visualStyle: 'hd_tactics', animMode: 'walk', yaw: (i % 24) * YAW, clock: i / 60 }), 2000);
}
bench('renderOrganicHero knight as ghost (dash afterimage)', (i) => blitPosed(frame, poses[0], 400, 300, { heroId: 'knight', ghost: true, ghostAlpha: 0.45, animMode: 'attack', clock: i / 60 }), 2000);

// ---- fx modules: average draw cost over their whole lifetime
async function fxCost(path, opts = {}, layerBoth = true) {
  const m = await mod(path);
  const D = m.meta?.duration ?? 1;
  const N = Math.max(1, Math.round(D * 60));
  let total = 0, samples = 0;
  for (let rep = 0; rep < 6; rep++) {
    const fx = createFx(m, { x: 0, y: 0, seed: rep + 1, light: 0.38, ...opts });
    for (let f = 0; f < N; f++) {
      fx.update(1 / 60);
      const t0 = performance.now();
      frame.ox = -400; frame.oy = -260;
      if (layerBoth) { fx.draw(frame, 'back'); fx.draw(frame, 'front'); } else fx.draw(frame);
      total += performance.now() - t0; samples++;
      frame.ox = 0; frame.oy = 0;
    }
  }
  const us = (total / samples) * 1000;
  console.log(('fx ' + path + ' (avg over lifetime, back+front)').padEnd(58), us.toFixed(1).padStart(9), 'us/frame', ` size=${m.meta?.size} dur=${D}`);
}
for (const p of ['impacts/hit-spark', 'explosions/small-explosion', 'melee/heavy-cleave', 'melee/sword-slash', 'critters/slime', 'critters/flying-skull', 'critters/ghost', 'status/burning', 'status/poisoned', 'projectiles/arrow', 'fire/fireball', 'pickups/coin-spin', 'pickups/xp-orb', 'impacts/crit-hit', 'shadow/dark-explosion', 'spawn/poof', 'holy/divine-shield', 'arcane/portal', 'ice/frost-nova', 'fire/fire-ring']) {
  try { await fxCost(p); } catch (e) { console.log('fx', p, 'ERR', e.message); }
}

// ---- rotate2d emulation: same work as drawFxEntry's rotate2d branch minus the fx draw
const rf = createFrame(512, 512, 0, 0);
bench('rotate2d scratch: clearFrame(512x512) + full bbox scan', () => {
  clearFrame(rf);
  let minX = 512, maxX = -1, minY = 512, maxY = -1;
  const C = rf.color, L = rf.light;
  for (let y = 0; y < 512; y++) { const row = y * 512; for (let x = 0; x < 512; x++) { const i = row + x; if (C[i] !== 0 || (L[i] & 0xffffff) !== 0) { if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y; } } }
  return minX + maxX + minY + maxY;
}, 1000);
