// Read-only rendering benchmark for Genesis RPG (imports project modules, never writes to the project).
const P = '/Users/rheavictor/Code/apps/genesis-rpg/';
const { createRenderer, blitPosed } = await import(P + 'src/engine/renderer.js');
const { createCamera } = await import(P + 'src/engine/camera.js');
const core = await import(P + 'vendor/pixelfx/src/core/index.js');
const { createFx, READY, STAND, posed, skeleton, createFrame, clearFrame, composite } = core;
const { PALETTE_MAPS } = await import(P + 'src/game/skills.js');
const { createPlayer } = await import(P + 'src/game/heroes.js');
const { renderOrganicHero } = await import(P + 'src/engine/organicSprites.js');
const mod = async (p) => import(P + 'vendor/pixelfx/src/fx/' + p + '.js');
const slimeMod = await mod('critters/slime');
const skullMod = await mod('critters/flying-skull');
const ghostMod = await mod('critters/ghost');
const burningMod = await mod('status/burning');
const hitSparkMod = await mod('impacts/hit-spark');
const smallExplosionMod = await mod('explosions/small-explosion');
const heavyCleaveMod = await mod('melee/heavy-cleave');
const arrowMod = await mod('projectiles/arrow');
const darkExplosionMod = await mod('shadow/dark-explosion');
const fireballMod = await mod('fire/fireball');
const coinMod = await mod('pickups/coin-spin');
const xpOrbMod = await mod('pickups/xp-orb');

const args = Object.fromEntries(process.argv.slice(2).map((a) => a.split('=')));
const FRAMES = Number(args.frames || 300);
const W = Number(args.w || 800);
const N_MON = Number(args.mon ?? 60);
const NIGHT = args.night === '1';
const ROT = Number(args.rot ?? 4);
const HS = Number(args.hs ?? 20), SE = Number(args.se ?? 4), DE = Number(args.de ?? 0); const SPARKS = HS + SE + DE;
const PROJ = Number(args.proj ?? 14);
const PICK = Number(args.pick ?? 20);
const STATUS = Number(args.status ?? 15);
const TEL = Number(args.tel ?? 4);
const ORGANIC = args.organic !== '0';

// ---- mocks
const canvas = {
  width: 0, height: 0,
  getContext() {
    return {
      imageSmoothingEnabled: false,
      createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h }),
      putImageData() {},
    };
  },
};
const renderer = createRenderer(canvas);
renderer.resize(W, 450);
const camera = createCamera({ worldWidth: 3072, worldHeight: 2304, frameW: W, frameH: 450, zScale: 1, horizonY: 0 });
camera.x = 1000; camera.y = 800;

// overworld-like background: a pre-baked 3072x2304 buffer copied row by row (same as overworld.fillBackground)
const BW = 3072, BH = 2304;
const bgBuf = new Uint32Array(BW * BH);
for (let i = 0; i < bgBuf.length; i++) bgBuf[i] = 0xff000000 | ((i * 2654435761) & 0x3f3f3f);
const scene = {
  props: [], pillars: [], npcs: [], chests: [],
  fillBackground(bg, vx, vy, fw, fh) {
    for (let y = 0; y < fh; y++) {
      const sRow = (vy + y) * BW;
      bg.set(bgBuf.subarray(sRow + vx, sRow + vx + fw), y * fw);
    }
  },
};

// ---- enemy pose generators (copied from src/game/monsters.js computeEnemyIdlePose / computeEnemyWalkPose)
function walkPose(kind, t, face) {
  const w = t * 7.8, s = Math.sin(w), c = Math.cos(w);
  const heavy = kind === 'skeleton';
  return { ...READY, face, crouch: 3 + Math.abs(s) * 1.6, lean: (heavy ? 5 : 3) + Math.abs(c), fx: (heavy ? 10 : 8) - s * 3.5,
    fy: -20 + Math.abs(c) * 1.4, bx: (heavy ? 7 : -2) + s * 4.5, by: -20 + Math.abs(s) * 1.4, ffx: s * 5.8,
    ffy: -4 - Math.max(0, c) * 3.2, fbx: -s * 5.8, fby: -4 - Math.max(0, -c) * 3.2, sa: (heavy ? -0.82 : -1.24) + s * 0.14 };
}
const YAW_STEP = (Math.PI * 2) / 24;
const rnd = (() => { let s = 12345; return () => ((s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff); })();

const player = createPlayer('knight', 1400, 1025);
player.wy = 0;
const monsters = [];
const kinds = ['skeleton', 'skeleton', 'cultist', 'archer', 'slime', 'skull', 'ghost', 'skeleton', 'cultist', 'archer'];
for (let i = 0; i < N_MON; i++) {
  const kind = kinds[i % kinds.length];
  const m = { kind, wx: 1000 + 40 + rnd() * (W - 80), wz: 800 + 60 + rnd() * 360, wy: 0, face: 1, hp: 80, maxHp: 100,
    maxPosture: 60, posture: 20, fxList: [], aggroed: true, alpha: 1, phase: rnd() * 10, yawI: (rnd() * 24) | 0 };
  if (kind === 'skeleton') { m.weaponType = 'axe'; m.paletteMap = PALETTE_MAPS.skeleton; }
  if (kind === 'cultist') { m.weaponType = 'staff'; m.paletteMap = PALETTE_MAPS.cultist; }
  if (kind === 'archer') { m.weaponType = 'ranger'; m.paletteMap = PALETTE_MAPS.archer || PALETTE_MAPS.cultist; }
  if (kind === 'slime') { const fx = createFx(slimeMod, { x: 0, y: 0, seed: i }); m.fxList.push({ fx }); }
  if (kind === 'skull') { const fx = createFx(skullMod, { x: 0, y: 0, hover: 36, seed: i }); m.fxList.push({ fx }); }
  if (kind === 'ghost') { const fx = createFx(ghostMod, { x: 0, y: 0, hover: 14, seed: i }); m.fxList.push({ fx }); }
  if (i < STATUS) m.fxList.push({ fx: createFx(burningMod, { x: 0, y: 0, seed: i }) });
  if (i < TEL && m.weaponType) m.telegraph = { kind: i % 2 ? 'cone' : 'circle', radius: 64, angle: 0.4, progress: 0.5 };
  monsters.push(m);
}
const worldFx = [];
function refillWorldFx() {
  for (let i = worldFx.length - 1; i >= 0; i--) if (worldFx[i].fx.done()) worldFx.splice(i, 1);
  const cnt = (m) => worldFx.filter((e) => e.mod === m).length;
  for (const [m, want, extra] of [[heavyCleaveMod, ROT, { rotate2d: true, pivotY: -18 }], [hitSparkMod, HS, {}], [smallExplosionMod, SE, {}], [darkExplosionMod, DE, {}]]) {
    let have = cnt(m);
    while (have < want) { worldFx.push({ mod: m, wx: 1000 + 100 + rnd() * (W - 200), wz: 800 + 100 + rnd() * 250, wy: m === hitSparkMod ? 16 : 0, angle: rnd() * 6.28, ...extra, fx: createFx(m, { x: 0, y: 0, seed: (rnd() * 1e6) | 0, light: 0.38 }) }); have++; }
  }
}
const projectiles = [];
for (let i = 0; i < PROJ; i++) {
  const m = i % 2 ? arrowMod : fireballMod;
  projectiles.push({ wx: 1000 + rnd() * W, wz: 800 + rnd() * 400, wy: 14, fxList: [{ fx: createFx(m, { x: 0, y: 0, seed: i }) }] });
}
const pickups = [];
for (let i = 0; i < PICK; i++) pickups.push({ kind: 'gold', wx: 1000 + rnd() * W, wz: 800 + rnd() * 400, wy: 0, fx: createFx(i % 2 ? coinMod : xpOrbMod, { x: 0, y: 0, seed: i }) });

const state = { scene, player, monsters, worldFx, projectiles, pickups, floatingTexts: [], dayTime: NIGHT ? 0.75 : 0.25, weather: args.weather || 'clear' };
if (!ORGANIC) { state.player = null; }

const dt = 1 / 60;
let clockT = 0;
function step() {
  clockT += dt;
  for (const m of monsters) {
    m.pose = m.weaponType ? { ...walkPose(m.kind, clockT + m.phase, 1), face: 1, yaw: ((m.yawI - 12) * YAW_STEP) } : null;
    for (const e of m.fxList) e.fx.update(dt);
  }
  for (const e of worldFx) e.fx.update(dt);
  for (const p of projectiles) for (const e of p.fxList) e.fx.update(dt);
  for (const p of pickups) p.fx.update(dt);
  refillWorldFx();
  player.animClock = clockT;
}

const times = [];
const updTimes = [];
for (let f = 0; f < FRAMES + 60; f++) {
  const u0 = performance.now();
  step();
  const u1 = performance.now();
  renderer.render(state, camera, scene);
  const t1 = performance.now();
  if (f >= 60) { times.push(t1 - u1); updTimes.push(u1 - u0); }
}
times.sort((a, b) => a - b);
const avg = times.reduce((a, b) => a + b, 0) / times.length;
const p50 = times[Math.floor(times.length * 0.5)], p95 = times[Math.floor(times.length * 0.95)], max = times[times.length - 1];
const uavg = updTimes.reduce((a, b) => a + b, 0) / updTimes.length;
console.log(JSON.stringify({ W, N_MON, ROT, HS, SE, DE, PROJ, PICK, STATUS, TEL, NIGHT, ORGANIC, weather: state.weather, render_avg_ms: +avg.toFixed(3), p50: +p50.toFixed(3), p95: +p95.toFixed(3), max: +max.toFixed(3), fxUpdate_avg_ms: +uavg.toFixed(3) }));
