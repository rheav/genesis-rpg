// Golden: src/engine/renderer.js. Harness: renders deterministic synthetic scenes through createRenderer/blitPosed/drawMinimap
// and prints a SHA-256 of the pixel buffers. Run before and after each move step: hashes must be identical.
// usage: node renderer.mjs [projectRoot]
import { createHash } from 'node:crypto';
import { rootArg, imp } from './lib.mjs';

const ROOT = rootArg();
// Determinism: fixed clock and seeded Math.random.
let t = 12345.678;
globalThis.performance = { now: () => t }; Date.now = () => 1700000000000 + t;
let seed = 42;
Math.random = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);

function fakeCanvas() {
  const ctx = {
    imageSmoothingEnabled: true,
    createImageData: (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }),
    putImageData(img) { this.last = img; },
    clearRect() {}, fillRect() {}, beginPath() {}, moveTo() {}, lineTo() {}, arc() {}, fill() {}, stroke() {},
    save() {}, restore() {}, translate() {}, rotate() {}, scale() {}, closePath() {}, drawImage() {}, fillText() {},
    strokeRect() {}, setLineDash() {}, ellipse() {}, quadraticCurveTo() {}, rect() {}, clip() {},
    measureText: () => ({ width: 10 }), putImageDataCalls: 0,
  };
  const calls = [];
  const proxy = new Proxy(ctx, {
    get(o, k) { const v = o[k]; if (typeof v === 'function') return (...a) => { calls.push(String(k) + ':' + a.filter((x) => typeof x !== 'object').map((x) => (typeof x === 'number' ? x.toFixed(2) : x)).join(',')); return v.apply(o, a); }; return v; },
    set(o, k, v) { calls.push('set ' + String(k) + '=' + (typeof v === 'object' ? '' : v)); o[k] = v; return true; },
  });
  return { width: 0, height: 0, getContext: () => proxy, ctx, calls };
}

const camera = {
  x: 100, y: 80, shakeX: 1, shakeY: -1,
  worldToScreen(wx, wz, wy = 0) { return { sx: Math.round(wx - this.x), sy: Math.round(wz * 0.5 - wy - this.y) }; },
};

const mod = await imp(ROOT, 'src/engine/renderer.js');
const { createRenderer, blitPosed, drawMinimap } = mod;
const core = await imp(ROOT, 'vendor/pixelfx/src/core/index.js');

const h = createHash('sha256');
const exportsList = Object.keys(mod).sort().join(',');
const out = { exports: exportsList, throws: [] };
h.update(exportsList);
const canvas = fakeCanvas();
const r = createRenderer(canvas);
r.resize(1280, 720);

const pose = { ...core.STAND };
const fxStub = (tag) => ({ draw(f) { f.color[(tag * 97) % f.color.length] = 0xff00ff00 >>> 0; } });
const state = {
  dayTime: 0.8, weather: 'rain',
  player: { id: 'knight', attachment: 'knight', wx: 160, wz: 200, wy: 0, pose, face: 1, sprinting: true, fxList: [], auraFx: [] },
  monsters: [
    { kind: 'goblin', wx: 220, wz: 210, wy: 0, pose, weaponType: 'axe', hp: 5, maxHp: 10, enraged: true, telegraph: { shape: 'circle', radius: 30, progress: 0.5, wx: 220, wz: 210 } },
    { kind: 'skull', wx: 120, wz: 190, wy: 4, pose, weaponType: 'staff', hp: 3, maxHp: 10, face: -1 },
  ],
  npcs: [{ id: 'npc_blacksmith', role: 'blacksmith', wx: 200, wz: 170 }, { id: 'commander', role: 'commander', wx: 260, wz: 175 }],
  destructibles: [{ kind: 'crate', wx: 180, wz: 230, radius: 10, hp: 2, maxHp: 4 }],
  pickups: [{ kind: 'gear', rarity: 'epic', wx: 150, wz: 220, wy: 0 }, { kind: 'core', wx: 140, wz: 225, wy: 2 }],
  pillars: [], chests: [{ wx: 240, wz: 240 }], levers: [{ wx: 250, wz: 230 }], doors: [{ wx: 300, wz: 200 }],
  floatingTexts: [{ text: '123', wx: 160, wz: 200, wy: 30, color: '#ff0000', life: 0.5, maxLife: 1 }],
  overlayFx: [{ fx: fxStub(1), x: 5, y: 5 }],
  transitionFx: { fx: { meta: { size: [320, 180] }, draw: fxStub(2).draw } },
  aimCursor: { wx: 170, wz: 205, color: '#7cf2ff' },
  nearbyInteractable: { wx: 200, wz: 170, key: 'E' },
  activeEvent: { kind: 'rift', wx: 230, wz: 190, completed: false },
  poisonPools: [{ wx: 210, wz: 250, radius: 20 }],
  companion: { wx: 150, wz: 195, wy: 16, kind: 'wisp' },
  stash: { wx: 280, wz: 260, id: 'bh_stash' },
  bossShrine: { wx: 320, wz: 260, id: 'boss_shrine' },
};
const arena = { pillars: [{ wx: 260, wz: 220, theme: 'crypt' }], props: [] };
for (let i = 0; i < 3; i++) {
  t += 16.6;
  try { r.render(state, camera, arena, {}); } catch (e) { out.throws.push('render: ' + e.message); h.update('THROW:' + e.message); }
  const img = canvas.ctx.last;
  if (img) h.update(Buffer.from(img.data.buffer));
}
// direct blitPosed on NPC/monster gear kinds (live code paths)
const f = core.createFrame(200, 200, 0, 0);
for (const att of ['npc_blacksmith', 'npc_alchemist', 'npc_commander', 'axe', 'staff']) {
  for (const yaw of [0, 1.2, 2.6, -2.2]) blitPosed(f, pose, 100, 150, { attachment: att, yaw, clock: 3.3, enraged: att === 'axe' });
}
h.update(Buffer.from(f.color.buffer)); h.update(Buffer.from(f.light.buffer));
// minimap
const mm = fakeCanvas(); mm.width = 160; mm.height = 120;
drawMinimap(mm, { worldWidth: 3000, worldHeight: 2000, player: { wx: 100, wz: 100 }, npcs: [{ role: 'blacksmith', wx: 50, wz: 50 }] }, { minimapGuide: { wx: 900, wz: 900, label: 'X' } });
h.update(mm.calls.join('|'));
// second pass: tile-grid scene, flat ground props, fx entries (incl. rotate2d), cone telegraph, bgBuffer arena, API minimap
const fxDraw = { draw(fr, layer) { for (let i = 0; i < 40; i++) { const x = 250 + i - (fr.ox || 0); const y = 250 - (fr.oy || 0); if (x >= 0 && y >= 0 && x < fr.w && y < fr.h) fr.color[y * fr.w + x] = (0xff000000 | (layer === 'back' ? 0x1100ff : 0x00ff11)) >>> 0; } } };
const scene = {
  tileSize: 32, cols: 40, rows: 30, tileGrid: Array.from({ length: 1200 }, (_, i) => ({ set: 'ts_grass', col: i % 3, row: 0 })),
  props: [{ spriteId: 'dungeon_spikes', wx: 170, wz: 215 }, { wx: 190, wz: 215, fx: fxDraw, fxList: [{ fx: fxDraw, layer: 'back' }] }, { id: 'bh_stash', kind: 'stash', wx: 200, wz: 260 }],
  decals: [{ wx: 160, wz: 230, fx: fxDraw }], waterDecor: [{ wx: 150, wz: 240, spriteId: 'ts_water_foam' }],
  npcs: [], isDungeon: true,
};
const state2 = { ...state, scene, transitionFx: null,
  worldFx: [{ wx: 200, wz: 220, wy: 10, fx: fxDraw, rotate2d: true, angle: 0.7 }, { wx: 210, wz: 222, fx: fxDraw }],
  floatingTexts: [{ wx: 160, wz: 200, fx: fxDraw }, { text: 'CRIT', wx: 170, wz: 200, wy: 40, gold: true }],
  monsters: [{ ...state.monsters[0], telegraph: { kind: 'cone', angle: 0.5, radius: 50, arc: 1.2, progress: 0.7 } }, { ...state.monsters[1], telegraph: { kind: 'line', toWx: 300, toWz: 260, width: 10, duration: 1, t: 0.3 } }],
  player: { ...state.player, ghosts: [{ pose, alpha: 0.4 }], fxList: [{ fx: fxDraw, layer: 'front' }] },
};
for (let i = 0; i < 2; i++) { t += 16.6; try { r.render(state2, camera, null, { minimapCanvas: mm, minimapData: { worldWidth: 3000, worldHeight: 2000 } }); } catch (e) { h.update('THROW2:' + e.message); out.throws.push('render2: ' + e.message); } h.update(Buffer.from(canvas.ctx.last.data.buffer)); }
const bgArena = { bgBuffer: new Uint32Array(2000 * 1500).map((_, i) => (0xff000000 | (i * 2654435761)) >>> 0), width: 2000, height: 1500, pillars: [{ wx: 260, wz: 220, theme: 'sanctum' }], props: [{ wx: 230, wz: 230, shadowRx: 9, fx: fxDraw }] };
t += 16.6; r.render({ ...state, transitionFx: null }, camera, bgArena, {}); h.update(Buffer.from(canvas.ctx.last.data.buffer));
r.drawMinimap(mm, { worldWidth: 3000, worldHeight: 2000 }, {}); h.update(mm.calls.join('|'));
h.update(canvas.calls.join('|'));
Object.assign(out, { frame: `${r.frameW}x${r.frameH}`, calls: canvas.calls.length, mmcalls: mm.calls.length, golden: h.digest('hex') });
console.log(JSON.stringify(out, null, 1));
