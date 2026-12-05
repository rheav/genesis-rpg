// Golden: src/game/skills.js. Every hero x skill key (+ guard/parry, mouse aim, alternate weapon stance)
// and every mastery runs 150 frames with a seeded Math.random; prints one sha1 per scenario.
// usage: node skills.mjs [projectRoot]
import { createHash } from 'node:crypto';
import { rootArg, imp } from './lib.mjs';

const ROOT = rootArg();
const DT = 1 / 60, FRAMES = 150;
function mulberry32(a) { return function () { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const realRandom = Math.random;
const skills = await imp(ROOT, 'src/game/skills.js');
const heroesMod = await imp(ROOT, 'src/game/heroes.js');
const upgrades = await imp(ROOT, 'src/game/upgrades.js');
const round = (v) => (typeof v === 'number' ? Math.round(v * 1000) / 1000 : v);
// fx entries keep only [tag, effect name, seed]; the fx object itself is not walked
const fxRow = (e) => [e?.tag ?? null, e?.fx?.meta?.name ?? null, e?.fx?.options?.seed ?? null];
// Single pass, no nested snap() calls: a second pass used to turn every recorded fx into '?'.
function snap(obj, depth = 0) {
  if (obj == null || typeof obj !== 'object') return round(obj);
  if (depth > 5) return '[deep]';
  if (Array.isArray(obj)) return obj.map((x) => snap(x, depth + 1));
  if (obj instanceof Map || obj instanceof Set) return `[${obj.constructor.name} ${obj.size}]`;
  const out = {};
  for (const k of Object.keys(obj).sort()) {
    const v = obj[k];
    if (typeof v === 'function') continue;
    if (k === 'fxList' && Array.isArray(v)) { out[k] = v.map(fxRow); continue; }
    if (k === 'fx') { out[k] = v ? [v.meta?.name ?? v.meta?.id ?? '?', v.options?.seed ?? null, round(v.t)] : v; continue; }
    if (k === 'actor' || k === 'paletteMap') { out[k] = v ? '[obj]' : v; continue; }
    out[k] = snap(v, depth + 1);
  }
  return out;
}
function makeMonster(i, px, pz) {
  return { id: 'm' + i, kind: i === 2 ? 'skeleton' : 'cultist', hp: 400, maxHp: 400, wx: px + 40 + i * 25, wz: pz + (i - 1) * 18, radius: 10,
    vx: 0, vz: 0, face: -1, posture: 0, maxPosture: 100, staggeredTimer: 0, fxList: [], statusesMap: {}, skin: null, skinTimer: 0,
    hurtTimer: 0, flashTimer: 0, isBoss: false, isUndead: i === 2, eliteShield: 0, attackState: null, lastHitAge: 99, showHpBar: false };
}
function makeCtx(player, log) {
  const mgr = { monsters: [0, 1, 2].map((i) => makeMonster(i, player.wx, player.wz)), projectiles: [], destructibles: [], pickups: [], worldFx: [], floatingTexts: [], timedEvents: null,
    damageDestructible: (...a) => log.push(['damageDestructible', a.length]), markTarget: () => log.push(['markTarget']) };
  return { monsterManager: mgr, player, camera: { zScale: 0.62 },
    playSfx: (cue, o) => log.push(['sfx', cue, round(o?.wx)]), addShake: (a, b) => log.push(['shake', round(a), round(b)]),
    addHitstop: (a) => log.push(['hitstop', round(a)]), showBanner: (t) => log.push(['banner', t]) };
}
const input = { getAimWorld: () => null, isAimActive: () => false, getMoveVector: () => ({ moveX: 0.8, moveZ: 0.2 }) };
const ALT_STANCE = { paladin: 'sword_shield', necromancer: 'staff', cleric: 'censer' }; // paladin-sunblade etc.
const KEYS = ['1', '2', '3', '4', '5', 'atk', 'def'];
const scenarios = [];
for (const hero of Object.keys(heroesMod.HEROES)) {
  for (const key of KEYS) scenarios.push({ hero, key });
  scenarios.push({ hero, key: 'def', enemyShot: true, still: true }); // guard + parry/reflect path
  scenarios.push({ hero, key: '1', aim: true }); // explicit mouse aim path
  if (ALT_STANCE[hero]) for (const key of KEYS) scenarios.push({ hero, key, stance: ALT_STANCE[hero] });
}
for (const def of Object.values(upgrades.MASTERY_BY_ID)) scenarios.push({ hero: def.heroId || def.hero || def.classId, key: def.skillKey, mastery: def });

const results = {};
for (const sc of scenarios) {
  Math.random = mulberry32(1234);
  const log = [];
  const hero = sc.hero || Object.keys(heroesMod.HEROES).find((h) => JSON.stringify(heroesMod.HEROES[h]).includes(sc.mastery.id)) || 'unknown';
  const label = `${hero}:${sc.key}:${sc.mastery?.id || 'base'}${sc.stance ? ':' + sc.stance : ''}${sc.enemyShot ? ':parry' : ''}${sc.aim ? ':aim' : ''}`;
  try {
    const player = heroesMod.createPlayer(hero, 300, 200);
    player.resource = player.maxResource = 999;
    if (sc.stance) player.weaponStance = sc.stance;
    if (sc.mastery) player.masteries = { [sc.mastery.tier]: sc.mastery.id };
    const ctx = makeCtx(player, log);
    const mgr = ctx.monsterManager;
    const shot = () => ({ owner: 'enemy', wx: player.wx + 20, wz: player.wz, vx: -120, vz: 0, radius: 6, damage: 15, life: 2, kind: 'bolt' });
    if (sc.enemyShot) mgr.projectiles.push(shot());
    const inp = sc.still ? { ...input, getMoveVector: () => ({ moveX: 0, moveZ: 0 }) }
      : sc.aim ? { ...input, getAimWorld: () => ({ wx: player.wx + 60, wz: player.wz - 30 }), isAimActive: () => true } : input;
    const started = skills.startPlayerAction(player, sc.key, inp, ctx);
    const incoming = sc.enemyShot ? skills.resolveIncomingProjectileOnPlayer(shot(), player, ctx) : null;
    const frames = [];
    for (let f = 0; f < FRAMES; f++) {
      const pose = skills.updatePlayerAction(player, DT, ctx);
      for (const e of player.fxList) e.fx?.update?.(DT);
      for (const e of mgr.worldFx) e.fx?.update?.(DT);
      const flat = Object.fromEntries(Object.entries(player).filter(([, v]) => typeof v !== 'object' || v === null));
      frames.push(snap({ pose, act: player.action ? { id: player.action.id, el: player.action.elapsed } : null, wx: player.wx, wz: player.wz, yaw: player.yaw,
        res: player.resource, hp: player.hp, pfx: player.fxList.map(fxRow), wfx: mgr.worldFx.map(fxRow), pr: mgr.projectiles.length,
        mon: mgr.monsters, proj: mgr.projectiles, ft: mgr.floatingTexts, player: flat }));
    }
    const def = skills.resolvePlayerDefense(player, 20, player.wx + 30, player.wz, mgr.monsters[0], ctx);
    const comp = player.companion ? (skills.updatePlayerCompanion(player, DT, ctx), snap(player.companion)) : null;
    const body = JSON.stringify({ started, incoming: snap(incoming), frames, log, def: snap(def), comp });
    const fxSeen = new Set(frames.flatMap((fr) => [...fr.pfx, ...fr.wfx].map((r) => r[1]))).size;
    results[label] = createHash('sha1').update(body).digest('hex').slice(0, 12) + ` frames=${frames.length} log=${log.length} fxNames=${fxSeen}`;
  } catch (e) {
    results[label] = 'ERROR ' + (e?.message ?? String(e)); // message only: stack line numbers move with every split
  }
}
Math.random = realRandom;
console.log(JSON.stringify(results, null, 1));
