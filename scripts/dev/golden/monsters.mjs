// Golden: src/game/monsters.js. Arena waves, overworld camps + events, a dungeon run and boss rush,
// with scripted damage/statuses and a seeded Math.random; one sha1 per scenario + a combined hash.
// usage: node monsters.mjs [projectRoot] [--no-cursed]
// Two variants run as separate processes (module-level id counters must start fresh):
//  - default: statuses include 'cursed'. Curse contagion hits the ps.fx.stop?.() bug (fx: null), so
//    arena5 and dungeon record frameErrors; that is today's behaviour and it is locked as is.
//  - --no-cursed: the same run without 'cursed', so the dungeon reaches gate -> boss -> kills.
import { createHash } from 'node:crypto';
import { rootArg, hasFlag, imp } from './lib.mjs';

const root = rootArg();
const mod = await imp(root, 'src/game/monsters.js');
const skills = await imp(root, 'src/game/skills.js');
const STATUSES = hasFlag('--no-cursed')
  ? ['burning', 'frozen', 'poisoned', 'bleeding', 'stunned']
  : ['burning', 'frozen', 'poisoned', 'cursed', 'bleeding', 'stunned'];

function makePlayer(wx = 400, wz = 220) {
  return {
    id: 'knight', wx, wz, wy: 0, vx: 0, vz: 0, hp: 900, maxHp: 900, resource: 50, maxResource: 100,
    radius: 10, invulnTimer: 0, kills: 0, inventory: [], quests: [],
    takeDamage(d) { this.hp = Math.max(1, this.hp - d); return true; },
  };
}
const out = {};
function run(name, setup, frames) {
  let seed = 987654321;
  const realRandom = Math.random;
  Math.random = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  const events = [];
  const log = (k) => (...a) => events.push(k + ':' + JSON.stringify(a).slice(0, 80));
  const mm = mod.createMonsterManager();
  const player = makePlayer();
  const ctx = {
    showBanner: log('banner'), onWaveCleared: log('cleared'), onEnterPortal: log('portal'), onBossRushCleared: log('rush'),
    playSfx() {}, addShake() {}, addHitstop() {}, mgr: mm, monsterManager: mm, player,
  };
  const roll = createHash('sha1'); let err = null; const errs = []; let errCount = 0;
  try {
    setup(mm, ctx, player);
    for (let f = 0; f < frames; f++) {
      if (f % 9 === 0) {
        const alive = mm.monsters.filter((x) => x.kind !== 'dummy' && x.hp > 0);
        const m = alive[f % Math.max(1, alive.length)];
        if (m) {
          skills.applyDamageToMonster(m, 35, { knockback: 20 }, ctx);
          if (f % 45 === 0) skills.applyStatusToMonster(m, STATUSES[(f / 45) % STATUSES.length], 2.5, ctx);
          // walk the player toward it so melee AI, projectiles and pickups all engage
          player.wx += Math.sign(m.wx - player.wx) * 6; player.wz += Math.sign(m.wz - player.wz) * 3;
        }
      }
      if (f % 120 === 60 && mm.destructibles.length) mm.damageDestructible(mm.destructibles[(f / 120 | 0) % mm.destructibles.length], 5, ctx);
      if (f % 60 === 30) { const t = mm.getTargetEnemy(player); const b = mm.getBossSnapshot?.(); events.push('tgt:' + (t?.id || '-') + ':' + (b ? JSON.stringify(b).slice(0, 60) : '-')); }
      if (f % 30 === 0) roll.update(JSON.stringify([mm.monsters.map((m) => [m.id, Math.round(m.hp), +m.wx.toFixed(2), +m.wz.toFixed(2), m.skin, m.alpha, m.attackState?.phase || '']), mm.destructibles.map((d) => [d.id, d.hp, +(d.flashTimer || 0).toFixed(3)]), mm.pickups.map((p) => [p.id, +p.wx.toFixed(1)]), mm.projectiles.length, mm.worldFx.length, mm.floatingTexts.length, mm.timedEvents.length, player.hp]));
      try { mm.update(1 / 60, player, ctx); } catch (e) { const msg = String(e).slice(0, 90); if (!errs.includes(msg)) errs.push(msg); errCount++; }
    }
  } catch (e) { err = e?.message ?? String(e); } // message only: stack line numbers move with every split
  Math.random = realRandom;
  const snap = JSON.stringify({
    roll: roll.digest('hex'), err, errs, errCount, wave: mm.wave, kills: mm.kills, mode: mm.mode, biome: mm.biome, portal: !!mm.portal,
    rush: [mm.bossRushWave, mm.bossRushDone, +(mm.bossRushElapsed || 0).toFixed(3)],
    monsters: mm.monsters.map((m) => [m.id, m.kind, Math.round(m.hp), +m.wx.toFixed(2), +m.wz.toFixed(2), m.isElite || false, (m.affixes || []).join('+'), m.statuses?.join?.('|')]),
    projectiles: mm.projectiles.map((p) => [p.owner, +(p.wx || 0).toFixed(1)]), pickups: mm.pickups.map((p) => [p.id, p.kind, p.materialId || '']),
    destructibles: mm.destructibles.map((d) => [d.id, d.hp, +(d.flashTimer || 0).toFixed(3)]), timed: mm.timedEvents.length,
    player: [player.hp, player.kills, +player.wx.toFixed(1)], events,
  });
  const h = createHash('sha1').update(snap).digest('hex');
  out[name] = `${h}${err ? ' ERR ' + err : ''}${errCount ? ` frameErrors=${errCount} ${errs.join(';')}` : ''} wave=${mm.wave} kills=${mm.kills} mon=${mm.monsters.length} pk=${mm.pickups.length} ev=${events.length}`;
  return h;
}

const kinds = ['skull', 'skeleton', 'archer', 'summoner', 'slime', 'ghost', 'cultist'];
const hashes = [];
for (const w of [1, 2, 3, 5, 6, 9]) hashes.push(run('arena' + w, (mm, ctx, p) => mm.spawnWave(w, ctx, p), 2400));
hashes.push(run('overworld', (mm, ctx, p) => {
  ctx.tormentLevel = 2;
  const scene = {
    id: 'overworld',
    campSpawns: kinds.map((k, i) => ({ id: `cp_${k}`, kind: k, wx: 300 + i * 70, wz: 200 + (i % 3) * 40, levelScale: 1 + i * 0.1, campId: i < 4 ? 'ec_a' : 'fr_b', elite: i % 3 === 0 })).concat([{ id: 'dm', kind: 'dummy', wx: 200, wz: 200 }]),
    poisonPools: [{ wx: 420, wz: 230, radius: 50, damage: 9 }],
  };
  mm.syncWithScene(scene, ctx, p);
  mm.spawnDynamicEventEncounters({ kind: 'unstable_rift', wx: 600, wz: 260 }, ctx, p);
  mm.spawnMimicAmbush?.({ wx: 500, wz: 240 }, ctx, p);
}, 2400));
hashes.push(run('dungeon', (mm, ctx, p) => {
  ctx.tormentLevel = 1;
  const scene = {
    id: 'frozen_catacombs', gateUnlocked: true,
    vanguardSpawns: kinds.slice(0, 5).map((k, i) => ({ id: `vg_${k}`, kind: k, wx: 350 + i * 60, wz: 210, spawnDelaySec: i % 2 ? 1.5 : 0 })),
    bossSpawn: { kind: 'lich', wx: 700, wz: 230 },
    getActiveSpikeAt: (x) => (Math.floor(x) % 50 < 5 ? { damage: 12, centerWx: x, centerWz: 220 } : null),
    openGate() {}, exitPortal: { active: false, wx: 900, wz: 220 },
  };
  mm.syncWithScene(scene, ctx, p);
}, 3000));
hashes.push(run('bossrush', (mm, ctx, p) => {
  ctx.tormentLevel = 1;
  mm.syncWithScene({ id: 'boss_rush', isBossRush: true, exitPortal: { active: false } }, ctx, p);
}, 3000));
out.COMBINED = createHash('sha1').update(hashes.join()).digest('hex');
console.log(JSON.stringify(out, null, 1));
