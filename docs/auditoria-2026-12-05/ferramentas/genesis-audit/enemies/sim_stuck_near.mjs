import { makeWorld, makePlayer, stepPlayer, spawn } from './harness.mjs';
import { DUNGEON_DEFS, DUNGEON_TILE_SIZE as TS } from './snap/src/world/dungeons.js';
const DT = 1/60;
let seed = 12345; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
function floorCells(layout) { const c = []; layout.forEach((r, ri) => [...r].forEach((ch, ci) => { if (ch !== '#') c.push([ci, ri]); })); return c; }
function bfs(layout, a, b) { const H = layout.length, W = layout[0].length; const dist = new Map(); const q = [a]; dist.set(a.join(), 0); while (q.length) { const [x, y] = q.shift(); if (x === b[0] && y === b[1]) return dist.get(`${x},${y}`); for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]]) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue; const ch = layout[ny][nx]; if (ch === '#' ) continue; const k = `${nx},${ny}`; if (dist.has(k)) continue; dist.set(k, dist.get(`${x},${y}`) + 1); q.push([nx, ny]); } } return Infinity; }
const results = { trials: 0, arrived: 0, stuck: 0, unreachable: 0, examples: [] };
for (const dg of ['crypt_courtyard', 'frozen_catacombs', 'storm_sanctum']) {
  const layout = DUNGEON_DEFS[dg].layout; const cells = floorCells(layout);
  for (let trial = 0; trial < 400; trial++) {
    const a = cells[Math.floor(rnd() * cells.length)], b = cells[Math.floor(rnd() * cells.length)];
    const pathTiles = bfs(layout, a, b); if (!Number.isFinite(pathTiles)) { results.unreachable++; continue; }
    const straight = Math.hypot(a[0] - b[0], a[1] - b[1]);
    if (straight < 3 || straight > 8.4 || pathTiles / straight < 1.3) continue;
    const { mgr, ctx, scene } = makeWorld({ dungeon: dg });
    scene.gateUnlocked = false; scene.openGate(ctx);
    const p = makePlayer(b[0] * TS + TS / 2, b[1] * TS + TS / 2); p.invulnTimer = 1e9;
    const m = spawn(mgr, ctx, 'skeleton', a[0] * TS + TS / 2, a[1] * TS + TS / 2); m.hp = m.maxHp = 1e9;
    const expected = (pathTiles * TS) / m.speed; const limit = Math.max(8, expected * 2.5);
    let arrived = false, t = 0;
    for (; t < limit; t += DT) { stepPlayer(p, DT, ctx, null); p.invulnTimer = 1e9; mgr.update(DT, p, ctx); if (Math.hypot(m.wx - p.wx, m.wz - p.wz) < 70) { arrived = true; break; } }
    results.trials++;
    const detour = pathTiles / straight;
    if (arrived) results.arrived++; else { results.stuck++; if (results.examples.length < 8) results.examples.push({ dg, from: a, to: b, pathTiles, straight: +straight.toFixed(1), detour: +detour.toFixed(2), endDist: Math.round(Math.hypot(m.wx - p.wx, m.wz - p.wz)), endTile: [Math.floor(m.wx / TS), Math.floor(m.wz / TS)] }); }
  }
}
console.log(JSON.stringify({ trials: results.trials, arrived: results.arrived, stuck: results.stuck, stuckPct: +(100 * results.stuck / results.trials).toFixed(1) }));
for (const e of results.examples) console.log(JSON.stringify(e));
