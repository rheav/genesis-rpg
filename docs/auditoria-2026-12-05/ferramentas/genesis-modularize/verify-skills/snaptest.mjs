const round = (v) => (typeof v === 'number' ? Math.round(v * 1000) / 1000 : v);
function snap(obj, depth = 0) {
  if (obj == null || typeof obj !== 'object') return round(obj);
  if (depth > 3) return '[deep]';
  if (Array.isArray(obj)) return obj.map((x) => snap(x, depth + 1));
  if (obj instanceof Map || obj instanceof Set) return `[${obj.constructor.name} ${obj.size}]`;
  const out = {};
  for (const k of Object.keys(obj).sort()) { const v = obj[k]; if (typeof v === 'function') continue; if (k === 'fx') { out[k] = v ? [v.meta?.name ?? v.meta?.id ?? '?', v.options?.seed, round(v.t), v.options?.palette ? String(v.options.palette).slice(0, 40) : null] : v; continue; }
    if (k === 'actor' || k === 'paletteMap') { out[k] = v ? '[obj]' : v; continue; } out[k] = snap(v, depth + 1); }
  return out;
}
const fxA = { meta: { name: 'sword-slash' }, options: { seed: 107 }, t: 0.1 };
const fxB = { meta: { name: 'fireball' }, options: { seed: 9999 }, t: 0.5 };
const player = { fxList: [{ fx: fxA, tag: 'x' }] }, worldFx = [{ fx: fxA, wx: 1 }];
const player2 = { fxList: [{ fx: fxB, tag: 'y' }, { fx: fxB }] }, worldFx2 = [{ fx: fxB, wx: 1 }];
const m = [{ hp: 3, fxList: [{ fx: fxA }], statusesMap: { burn: { t: 1 } } }];
const m2 = [{ hp: 3, fxList: [{ fx: fxB }, { fx: fxB }], statusesMap: { burn: { t: 2 } } }];
const f1 = JSON.stringify(snap({ fx: snap(player.fxList), wfx: snap(worldFx), mon: snap(m) }));
const f2 = JSON.stringify(snap({ fx: snap(player2.fxList), wfx: snap(worldFx2), mon: snap(m2) }));
console.log(f1); console.log(f2); console.log('identical despite different fx:', f1 === f2);
const pA = { fxList: [{ fx: fxA, tag: 'x' }] }, pB = { fxList: [{ fx: fxB, tag: 'zzz' }, { fx: fxB, tag: 'q' }, { fx: fxA }] };
const wA = [{ fx: fxA, wx: 1 }], wB = [{ fx: fxB, wx: 1 }];
const mA = [{ hp: 3, fxList: [{ fx: fxA }], statusesMap: { burn: { t: 1 } } }], mB = [{ hp: 3, fxList: [{ fx: fxB }], statusesMap: { burn: { t: 9 } } }];
const g1 = JSON.stringify(snap({ fx: snap(pA.fxList), wfx: snap(wA), mon: snap(mA) }));
const g2 = JSON.stringify(snap({ fx: snap(pB.fxList), wfx: snap(wB), mon: snap(mB) }));
console.log('player fx 1 vs 3 entries, different names/seeds/tags, world fx name+seed differ, status timer differs -> identical:', g1 === g2);
