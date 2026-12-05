// Read-only simulation harness: imports snapshot modules, simulates skills vs stationary targets.
globalThis.localStorage = { _m:{}, getItem(k){return this._m[k]??null}, setItem(k,v){this._m[k]=String(v)}, removeItem(k){delete this._m[k]} };
const S = new URL('./snap/src/game/', import.meta.url).href;
export const he = await import(S + 'heroes.js');
export const sk = await import(S + 'skills.js');
export const up = await import(S + 'upgrades.js');
const { applyDamageToMonster, VOID_PAL } = sk;

let rngSeed = 12345;
export function setRandom(mode) {
  if (mode === 'nocrit') Math.random = () => 0.999;
  else { rngSeed = 12345; Math.random = () => { rngSeed = (rngSeed * 16807) % 2147483647; return (rngSeed - 1) / 2147483646; }; }
}

let mid = 0;
export function makeTarget(wx, wz, o = {}) {
  return { id: 'T' + (mid++), kind: 'golem', name: 'Golem', wx, wz, wy: 0, vx: 0, vz: 0, face: -1, radius: 12,
    hp: 1e7, maxHp: 1e7, posture: 0, maxPosture: o.maxPosture ?? 0, staggeredTimer: 0, fxList: [], statusesMap: {},
    hurtTimer: 0, flashTimer: 0, skinTimer: 0, lastHitAge: 99, isUndead: !!o.undead, isBoss: !!o.boss, aggroed: false, pose: null };
}

// copy of monsters.js updateMonsterStatuses DoT logic (lines ~2555-2709), instrumented
function tickStatuses(m, dt, ctx, acc) {
  const map = m.statusesMap; if (!map) return;
  const curseMult = map.cursed ? 1.35 : 1.0;
  const dot = (amt, opts) => { const h0 = m.hp; applyDamageToMonster(m, amt, { knockback: 0, isDot: true, silent: true, ...opts }, ctx); acc.dot += h0 - m.hp; };
  if (map.burning) { const b = map.burning; b.timer -= dt; b.tickTimer -= dt; if (b.tickTimer <= 0) { b.tickTimer = 0.6; dot(Math.round(6 * curseMult), {}); } if (b.timer <= 0) { b.fx?.stop?.(); delete map.burning; } }
  if (map.frozen) { const f = map.frozen; f.timer -= dt; if (f.solidTimer > 0) f.solidTimer = Math.max(0, f.solidTimer - dt); if (f.timer <= 0) { f.fx?.stop?.(); delete map.frozen; } }
  if (map.stunned) { const s = map.stunned; s.timer -= dt; if (s.timer <= 0) { delete map.stunned; } }
  if (map.bleeding) { const bl = map.bleeding; bl.timer -= dt; bl.tickTimer -= dt; if (bl.tickTimer <= 0) { bl.tickTimer = 0.5; dot(Math.max(4, Math.round(4 * (bl.stacks || 1) * curseMult)), {}); } if (bl.timer <= 0) delete map.bleeding; }
  if (map.poisoned) { const ps = map.poisoned; ps.timer -= dt; ps.tickTimer -= dt; if (ps.tickTimer <= 0) { ps.tickTimer = 0.55; dot(Math.max(5, Math.round(5 * (ps.stacks || 1) * curseMult)), {}); } if (ps.timer <= 0) delete map.poisoned; }
  if (map.blighted) { const g = map.blighted; g.timer -= dt; g.tickTimer -= dt; if (g.tickTimer <= 0) { g.tickTimer = 0.5; dot(Math.max(5, Math.round(5 * (g.stacks || 1) * curseMult)), { palette: VOID_PAL }); } if (g.timer <= 0) delete map.blighted; }
  if (map.cursed) { const c = map.cursed; c.timer -= dt; if (c.timer <= 0) delete map.cursed; }
  if (map.searing) { const c = map.searing; c.timer -= dt; if (c.timer <= 0) delete map.searing; }
}

export function makeWorld(player, targets) {
  const mgr = { monsters: targets, projectiles: [], worldFx: [], floatingTexts: [], destructibles: [], pickups: [] };
  const ctx = { monsterManager: mgr, player, camera: { zScale: 0.68 }, addHitstop() {}, addShake() {}, playSfx() {}, showBanner() {} };
  return { mgr, ctx };
}

// copy of monsters.js player-projectile loop (lines ~1937-2094), simplified (no walls/pillars/destructibles)
function stepProjectiles(mgr, dt, ctx) {
  const b = { minX: 48, maxX: 1392, minZ: 28, maxZ: 430 };
  for (let i = mgr.projectiles.length - 1; i >= 0; i--) {
    const p = mgr.projectiles[i]; let cs = null;
    if (typeof p.customUpdate === 'function') cs = p.customUpdate(dt, ctx);
    else { const sx = (p.vx || 0) * dt, sz = (p.vz || 0) * dt; p.wx += sx; p.wz += sz; p.traveled = (p.traveled || 0) + Math.hypot(sx, sz); }
    if (p.hitCooldowns instanceof Map) for (const [eid, rem] of p.hitCooldowns) { const n = rem - dt; if (n <= 0) p.hitCooldowns.delete(eid); else p.hitCooldowns.set(eid, n); }
    for (let k = p.fxList.length - 1; k >= 0; k--) { p.fxList[k].fx.update(dt); if (p.fxList[k].fx.done?.()) p.fxList.splice(k, 1); }
    if (cs === 'expire') { mgr.projectiles.splice(i, 1); continue; }
    const out = typeof p.customUpdate !== 'function' && p.traveled >= (p.maxDist || 320);
    const oob = !p.ignoreBounds && (p.wx < b.minX - 10 || p.wx > b.maxX + 10 || p.wz < b.minZ - 8 || p.wz > b.maxZ + 8);
    if (out || oob) { p.onHit?.(null, ctx); mgr.projectiles.splice(i, 1); continue; }
    if (p.owner !== 'player') continue;
    if (p.pierce && !p.hitIds) p.hitIds = new Set();
    for (const m of mgr.monsters) {
      if (!m || m.hp <= 0) continue;
      if (p.hitCooldowns instanceof Map) { if (p.hitCooldowns.has(m.id)) continue; } else if (p.hitIds && p.hitIds.has(m.id)) continue;
      if (Math.abs(m.wx - p.wx) <= (m.radius || 10) + (p.radius || 8) && Math.abs(m.wz - p.wz) <= 18) {
        if (p.hitCooldowns instanceof Map) p.hitCooldowns.set(m.id, p.hitInterval || 0.55); else if (p.hitIds) p.hitIds.add(m.id);
        p.onHit?.(m, ctx);
        if (!p.pierce) { mgr.projectiles.splice(i, 1); break; }
      }
    }
  }
}

export function stepWorld(world, player, input, dt, acc, opts = {}) {
  const { mgr, ctx } = world;
  player.update(dt, input, ctx);
  for (let i = mgr.worldFx.length - 1; i >= 0; i--) { const wf = mgr.worldFx[i]; wf.fx?.update?.(dt); if (wf.fx?.done?.()) mgr.worldFx.splice(i, 1); }
  stepProjectiles(mgr, dt, ctx);
  for (const m of mgr.monsters) {
    if (m.staggeredTimer > 0) m.staggeredTimer = Math.max(0, m.staggeredTimer - dt);
    tickStatuses(m, dt, ctx, acc);
    for (let k = m.fxList.length - 1; k >= 0; k--) { m.fxList[k].fx.update(dt); if (m.fxList[k].fx.done?.()) m.fxList.splice(k, 1); }
    if (!opts.allowMove) { m.vx = 0; m.vz = 0; }
    if (m.hp <= 0) m.hp = 1; // keep alive
  }
  mgr.floatingTexts.length = 0;
}

export function makeInput(aimWx, aimWz) {
  return { getAimWorld: () => ({ wx: aimWx, wz: aimWz }), isAimActive: () => true, getMoveVector: () => ({ moveX: 0, moveZ: 0 }), isDefendHeld: () => false };
}
export function totalDamage(targets) { return targets.reduce((s, m) => s + (1e7 - m.hp), 0); }
