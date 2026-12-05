// Golden, complement of world.mjs: identity (aliasing, $ref), tables shared between calls, post-puzzle runtime (150 frames).
// usage: node world-extra.mjs [projectRoot]
import { createHash } from 'node:crypto';
import { rootArg, imp } from './lib.mjs';
const ROOT = rootArg();
const ow = await imp(ROOT, 'src/world/overworld.js');
const dg = await imp(ROOT, 'src/world/dungeons.js');
const h = (x) => createHash('sha1').update(typeof x === 'string' ? x : Buffer.from(x.buffer ?? x)).digest('hex').slice(0, 12);
const isFx = (v) => v && typeof v.update === 'function' && 'options' in v && 'meta' in v;
// Fingerprint que codifica quem aponta para o mesmo objeto ($ref), não só o conteúdo.
function aliasFp(root) {
  const ids = new Map(); let n = 0;
  const enc = (v) => {
    if (v === null || typeof v !== 'object') return typeof v === 'function' ? 'fn' : v;
    if (ids.has(v)) return { $ref: ids.get(v) };
    ids.set(v, n++);
    if (ArrayBuffer.isView(v)) return { $ta: h(v) };
    if (Array.isArray(v)) return v.map(enc);
    if (isFx(v)) return { $fx: JSON.stringify(v.options), t: v.t };
    const o = {}; for (const k of Object.keys(v)) if (k !== 'bgBuffer') o[k] = enc(v[k]); return o;
  };
  return h(JSON.stringify(enc(root)));
}
// Caminhos de objetos alcançáveis a partir de duas cenas que são o MESMO objeto (estado vazando entre chamadas).
function shared(a, b) {
  const seen = new Set(); const out = new Set();
  const visit = (v, cb, path) => { if (!v || typeof v !== 'object' || ArrayBuffer.isView(v)) return; cb(v, path); if (isFx(v)) return;
    for (const k of Object.keys(v)) if (k !== 'bgBuffer') visit(v[k], cb, path + '.' + (Array.isArray(v) ? '[]' : k)); };
  const mark = new WeakSet(); visit(a, (v) => mark.add(v), '');
  const once = new WeakSet(); visit(b, (v, p) => { if (mark.has(v) && !once.has(v)) { once.add(v); out.add(p); } }, '');
  return [...out].sort();
}
const res = { ow: {}, dg: {} };
const A = ow.createOverworld(), B = ow.createOverworld();
res.ow.alias = aliasFp(A);
res.ow.sharedBetweenCalls = shared(A, B);
for (let i = 0; i < 60; i++) A.update(1 / 60);
res.ow.aliasAfterUpdate = aliasFp(A);
for (const id of Object.keys(dg.DUNGEON_DEFS)) {
  const s = dg.createDungeonScene(id), s2 = dg.createDungeonScene(id);
  const r = (res.dg[id] = { alias: aliasFp(s), sharedBetweenCalls: shared(s, s2) });
  const b0 = s.buttons[0];
  r.pressFirstButton = b0 ? s.checkPuzzleButtons({ hp: 10, wx: b0.wx, wz: b0.wz, radius: 10 }, {}) : null;
  const pts = [];
  const probe = () => { for (let x = 0; x < s.width; x += 37) for (let z = 0; z < s.height; z += 41) { const c = s.clampPos(x, z, 12); pts.push(Math.round(c.wx * 100), Math.round(c.wz * 100), +s.isWalkBlocked(x, z, 6), +s.isWallBlocked(x, z, 6)); } };
  s.openGate({}); for (const b of s.buttons) s.checkPuzzleButtons({ hp: 10, wx: b.wx, wz: b.wz, radius: 10 }, {});
  s.solvePuzzle({}); s.activateExitPortal({});
  for (let i = 0; i < 150; i++) s.update(1 / 60); // 2.5 s: cai na fase ativa do espinho se o runtime ignorar spikesDisabled
  probe();
  r.afterPuzzleAlias = aliasFp(s);
  r.afterPuzzleCollision = h(JSON.stringify(pts));
  r.flags = { gate: s.gateUnlocked, puzzle: s.puzzleSolved, spikesOff: s.spikesDisabled, boss: s.bossDefeated, portal: !!s.portal };
}
console.log(JSON.stringify(res, null, 1));
