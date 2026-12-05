import { createMonsterManager } from './snap/src/game/monsters.js';
import { createOverworld } from './snap/src/world/overworld.js';
import { makePlayer, stepPlayer } from './harness.mjs';
const ow = createOverworld();
const mgr = createMonsterManager();
const sceneManager = { activeScene: ow, tormentLevel: 0, clampPos: (x, z, r) => ow.clampPos(x, z, r), isWallBlocked: ow.isWallBlocked };
const ctx = { sceneManager, monsterManager: mgr, camera: { zScale: 1 } };
const p = makePlayer(ow.spawnPoint.wx, ow.spawnPoint.wz); p.invulnTimer = 1e9;
mgr.syncWithScene(ow, ctx, p);
console.log('monsters loaded in overworld:', mgr.monsters.length, 'kinds:', JSON.stringify(mgr.monsters.reduce((a, m) => (a[m.kind] = (a[m.kind] || 0) + 1, a), {})));
const DT = 1 / 60; for (let i = 0; i < 600; i++) { stepPlayer(p, DT, ctx); mgr.update(DT, p, ctx); }
const N = 3000; const t0 = performance.now(); for (let i = 0; i < N; i++) { p.invulnTimer = 1e9; mgr.update(DT, p, ctx); } const t1 = performance.now();
console.log('manager.update idle overworld: ms/frame =', ((t1 - t0) / N).toFixed(3));
// aggro everyone onto the player to measure worst case
for (const m of mgr.monsters) { if (m.kind === 'dummy') continue; m.wx = p.wx + (Math.random() - 0.5) * 300; m.wz = p.wz + (Math.random() - 0.5) * 200; m.aggroed = true; m.leashRadius = 0; m.hp = m.maxHp = 1e9; }
const t2 = performance.now(); for (let i = 0; i < N; i++) { p.invulnTimer = 1e9; mgr.update(DT, p, ctx); } const t3 = performance.now();
console.log('manager.update all aggroed (', mgr.monsters.length, 'mobs incl. summons): ms/frame =', ((t3 - t2) / N).toFixed(3), 'projectiles', mgr.projectiles.length, 'worldFx', mgr.worldFx.length);
