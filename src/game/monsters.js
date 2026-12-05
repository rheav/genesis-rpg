import {
  createFx,
  poseAt,
  STAND,
  PAL,
} from '../../vendor/pixelfx/src/core/index.js';

import * as acidSplashMod from '../../vendor/pixelfx/src/fx/nature/acid-splash.js';
import * as smallExplosionMod from '../../vendor/pixelfx/src/fx/explosions/small-explosion.js';
import * as darkExplosionMod from '../../vendor/pixelfx/src/fx/shadow/dark-explosion.js';
import * as poofMod from '../../vendor/pixelfx/src/fx/spawn/poof.js';
import * as hitSparkMod from '../../vendor/pixelfx/src/fx/impacts/hit-spark.js';

import * as collectBurstMod from '../../vendor/pixelfx/src/fx/pickups/collect-burst.js';
import * as chestOpenMod from '../../vendor/pixelfx/src/fx/pickups/chest-open.js';
import * as barrelExplosionMod from '../../vendor/pixelfx/src/fx/explosions/barrel-explosion.js';
import * as portalMod from '../../vendor/pixelfx/src/fx/arcane/portal.js';
import * as cursedMod from '../../vendor/pixelfx/src/fx/status/cursed.js';

import {
  HURT_POSE_TRACK,
  VOID_PAL,
  buildActorFromPose,
  applyDamageToMonster,
  clampPosSafe,
  emitSfx,
  getWorldBounds,
  getZScale,
  resolveIncomingProjectileOnPlayer,
  snapYaw,
  spawnFloatingText,
  spawnWorldFx,
} from './skills.js';
import { grantPlayerXp } from './upgrades.js';
import {
  FARM_MATERIALS,
  RARITY_META,
  addFarmMaterial,
  advanceQuests,
  giveItemToPlayer,
  rollLootItem,
} from './inventory.js';
import { BIOMES } from '../engine/arena.js';
import { mSeed, takeDestructibleId } from './monsters/ids.js';
import { updateMonsterStatuses } from './monsters/statuses.js';
import { computeEnemyIdlePose, computeEnemyWalkPose } from './monsters/poses.js';
import { makeDummy, makeGhost, makeSkull, makeSlime } from './monsters/factories/critters.js';
import { makeArcher, makeCultist, makeSkeleton, makeSummoner } from './monsters/factories/humanoids.js';
import { makeBoss, makeMimic } from './monsters/factories/bosses.js';
import { createPickupEntry, resolveMonsterMaterialDrop } from './monsters/pickups.js';
import { applyEliteAffix, applyTormentScaling } from './monsters/elites.js';
import { chooseClearSpawn, getBiomeForWave } from './monsters/manager/waveDirector.js';
import { updateMonsterAI } from './monsters/ai/monsterAI.js';

export function createMonsterManager() {
  const manager = {
    monsters: [],
    projectiles: [],
    destructibles: [],
    pickups: [],
    worldFx: [],
    floatingTexts: [],
    timedEvents: [],
    portal: null,
    activeScene: null,
    mode: 'arena',
    biome: 'courtyard',
    wave: 1,
    kills: 0,
    lastTargetId: null,
    lastTargetTimer: 0,
    waveClearTimer: 0,
    waveClearedNotified: false,
    poisonPoolTimer: 0.3,
    bossRushWave: 0,
    bossRushElapsed: 0,
    bossRushDone: false,

    getTorment(ctx = null) {
      return Math.max(
        0,
        Math.min(3, Math.floor(ctx?.sceneManager?.tormentLevel ?? ctx?.tormentLevel ?? 0))
      );
    },

    markTarget(m) {
      if (!m) return;
      manager.lastTargetId = m.id;
      manager.lastTargetTimer = 5.0;
    },

    spawnPickup(kind, wx, wz, value = 0, ctx = null) {
      const safe = clampPosSafe(wx, wz, 8, ctx);
      const entry = createPickupEntry(kind, safe.wx, safe.wz, value);
      manager.pickups.push(entry);
      return entry;
    },

    spawnGearDrop(wx, wz, rarityHint = null, ctx = null, heroId = null) {
      const torment = manager.getTorment(ctx);
      const item = rollLootItem(rarityHint, heroId, torment);
      return manager.spawnPickup('gear', wx, wz, item, ctx);
    },

    spawnCoreDrop(wx, wz, count = 1, ctx = null) {
      return manager.spawnPickup('core', wx, wz, count, ctx);
    },

    spawnMaterialDrop(wx, wz, materialId = 'slime_gel', amount = 1, ctx = null) {
      return manager.spawnPickup('material', wx, wz, { materialId, amount }, ctx);
    },

    spawnFromCampSpec(s, ctx = null, player = null, spawnPoof = false) {
      const torment = manager.getTorment(ctx);
      const pos = clampPosSafe(s.wx, s.wz, 12, ctx);
      const approxWave = Math.max(1, Math.round(((s.levelScale || 1) - 1) * 4) + 1);
      const opts = {
        id: s.id,
        name: s.name,
        levelScale: s.levelScale || 1,
      };
      let m;
      if (s.kind === 'skull') m = makeSkull(pos.wx, pos.wz, approxWave, opts);
      else if (s.kind === 'skeleton') m = makeSkeleton(pos.wx, pos.wz, approxWave, opts);
      else if (s.kind === 'archer') m = makeArcher(pos.wx, pos.wz, approxWave, opts);
      else if (s.kind === 'summoner') m = makeSummoner(pos.wx, pos.wz, approxWave, opts);
      else if (s.kind === 'slime') m = makeSlime(pos.wx, pos.wz, approxWave, opts);
      else if (s.kind === 'ghost') m = makeGhost(pos.wx, pos.wz, approxWave, opts);
      else m = makeCultist(pos.wx, pos.wz, approxWave, opts);

      m.spawnId = s.id;
      m.spawnSpec = s;
      m.campId = s.campId || null;
      m.homeWx = pos.wx;
      m.homeWz = pos.wz;
      m.aggroRadius = s.aggroRadius ?? 155;
      m.leashRadius = s.leashRadius ?? 310;
      m.aggroed = Boolean(s.aggroed);
      m.returningHome = false;
      m.isVanguard = Boolean(s.isVanguard);
      if (s.eventId) m.eventId = s.eventId;
      m.patrolTarget = null;
      m.patrolWait = 0.5 + Math.random() * 1.4;
      if (player) m.face = player.wx >= m.wx ? 1 : -1;

      if (s.elite || s.isElite) {
        applyEliteAffix(m, s.affix || null, torment);
      }
      applyTormentScaling(m, torment);

      manager.monsters.push(m);

      if (spawnPoof) {
        const spawnFx = createFx(poofMod, {
          x: 0,
          y: 0,
          palette: s.kind === 'cultist' || s.kind === 'summoner' ? PAL.arcane : PAL.shadow,
          seed: mSeed(),
        });
        manager.worldFx.push({ wx: m.wx, wz: m.wz + 1, wy: 0, fx: spawnFx });
      }
      return m;
    },

    spawnDynamicEventEncounters(event, ctx = null, player = null) {
      if (!event || event.spawned || event.completed) return [];
      event.spawned = true;
      const isRift = event.kind === 'unstable_rift';
      const specs = isRift
        ? [
            { kind: 'summoner', dx: 0, dz: -24, elite: true, name: 'Rift Weaver' },
            { kind: 'ghost', dx: -44, dz: 14, name: 'Rift Phantom' },
            { kind: 'slime', dx: 44, dz: 14, name: 'Void Ooze' },
          ]
        : [
            { kind: 'skeleton', dx: 0, dz: -20, elite: true, name: 'Raider Captain' },
            { kind: 'archer', dx: -46, dz: 12, name: 'Ambush Deadeye' },
            { kind: 'archer', dx: 46, dz: 12, name: 'RaiderMarksman' },
          ];

      if (isRift) {
        const pfx = spawnWorldFx(ctx, portalMod, event.wx, event.wz - 10, 0, {
          palette: PAL.arcane,
          width: 17,
          height: 29,
        });
        // the portal loops forever: fade it out once the rift is cleared or expires
        const upd = pfx.update;
        pfx.update = (dt) => {
          if (event.completed) pfx.stop();
          return upd(dt);
        };
      }
      spawnWorldFx(ctx, darkExplosionMod, event.wx, event.wz, 0, {});

      const spawned = [];
      for (let i = 0; i < specs.length; i++) {
        const sp = specs[i];
        const m = manager.spawnFromCampSpec(
          {
            id: `${event.id}_mob_${i}`,
            kind: sp.kind,
            name: sp.name,
            wx: event.wx + sp.dx,
            wz: event.wz + sp.dz,
            aggroRadius: 420,
            leashRadius: 0,
            levelScale: 1.3,
            elite: sp.elite,
            aggroed: true,
            eventId: event.id,
          },
          ctx,
          player,
          true
        );
        spawned.push(m);
      }
      emitSfx(ctx, 'event', event.wx, 0);
      ctx?.showBanner?.(`EVENT: ${(event.title || 'WORLD ENCOUNTER').toUpperCase()}!`, 2200);
      return spawned;
    },

    spawnMimicAmbush(chest, ctx = null, player = null) {
      if (!chest) return null;
      const mimic = makeMimic(chest, player);
      const safe = clampPosSafe(mimic.wx, mimic.wz, mimic.radius, ctx);
      mimic.wx = safe.wx;
      mimic.wz = safe.wz;
      mimic.homeWx = safe.wx;
      mimic.homeWz = safe.wz;
      manager.monsters.push(mimic);
      manager.markTarget(mimic);
      return mimic;
    },

    syncWithScene(scene, ctx = null, player = null) {
      if (!scene) return;
      manager.activeScene = scene;
      manager.waveClearTimer = 0;
      manager.waveClearedNotified = false;

      // Clear transient scene combat state in place to keep array identities stable
      manager.monsters.length = 0;
      manager.projectiles.length = 0;
      manager.destructibles.length = 0;
      manager.pickups.length = 0;
      manager.worldFx.length = 0;
      manager.floatingTexts.length = 0;
      manager.timedEvents.length = 0;
      manager.lastTargetId = null;
      manager.lastTargetTimer = 0;

      // Mirror surviving destructibles directly so broken barrels/crates stay broken persistently
      if (Array.isArray(scene.destructibles)) {
        for (let i = 0; i < scene.destructibles.length; i++) {
          const d = scene.destructibles[i];
          if (d && d.hp > 0) {
            if (d.flashTimer === undefined) d.flashTimer = 0;
            manager.destructibles.push(d);
          }
        }
      }

      if (scene.id === 'overworld' || Array.isArray(scene.campSpawns)) {
        manager.mode = 'overworld';
        manager.biome = 'courtyard';
        manager.portal = null;
        manager.bossRushWave = 0;
        manager.bossRushDone = false;

        if (!(scene._campCooldowns instanceof Map)) {
          scene._campCooldowns = new Map();
        }

        const spawns = scene.campSpawns || [];
        for (let i = 0; i < spawns.length; i++) {
          const s = spawns[i];
          if (s.kind === 'dummy') {
            manager.monsters.push(makeDummy(s.wx, s.wz, s.id));
            continue;
          }
          const cd = scene._campCooldowns.get(s.id) || 0;
          if (cd > 0) continue;
          manager.spawnFromCampSpec(s, ctx, player, false);
        }
        return;
      }

      // Boss Rush Arena mode
      if (scene.isBossRush || scene.id === 'boss_rush') {
        manager.startBossRushWave(1, ctx, player);
        return;
      }

      // Dungeon mode
      manager.mode = 'dungeon';
      manager.biome = scene.id || 'dungeon';
      manager.bossRushWave = 0;
      manager.bossRushDone = false;
      manager.portal = scene.exitPortal?.active ? scene.exitPortal : null;
      if (!(scene._killedVanguardIds instanceof Set)) {
        scene._killedVanguardIds = new Set();
      }

      if (!scene.vanguardCleared && Array.isArray(scene.vanguardSpawns)) {
        for (let i = 0; i < scene.vanguardSpawns.length; i++) {
          const s = scene.vanguardSpawns[i];
          if (scene._killedVanguardIds.has(s.id)) continue;
          const vanguardSpec = {
            ...s,
            aggroRadius: s.aggroRadius ?? 180,
            leashRadius: s.leashRadius ?? 0,
            isVanguard: true,
          };
          if (s.spawnDelaySec > 0) {
            manager.timedEvents.push({
              timer: s.spawnDelaySec,
              isVanguardWave: true,
              fn(evCtx) {
                const activeScene = evCtx?.sceneManager?.activeScene || manager.activeScene;
                if (activeScene !== scene || scene.vanguardCleared || scene._killedVanguardIds?.has?.(s.id)) {
                  return;
                }
                const delayed = manager.spawnFromCampSpec(
                  vanguardSpec,
                  evCtx || ctx,
                  evCtx?.player || player,
                  true
                );
                delayed.isVanguard = true;
              },
            });
          } else {
            const m = manager.spawnFromCampSpec(vanguardSpec, ctx, player, false);
            m.isVanguard = true;
          }
        }
      }

      if (!scene.bossDefeated && scene.bossSpawn) {
        const bs = scene.bossSpawn;
        const bossWave = bs.kind === 'warden' ? 3 : bs.kind === 'lich' ? 6 : 9;
        const boss = makeBoss(bs.kind, bs.wx, bs.wz, bossWave, bs.levelScale || 1);
        applyTormentScaling(boss, manager.getTorment(ctx));
        boss.homeWx = bs.wx;
        boss.homeWz = bs.wz;
        boss.aggroRadius = 350;
        boss.aggroed = Boolean(scene.gateUnlocked);
        if (player) boss.face = player.wx >= boss.wx ? 1 : -1;
        manager.monsters.push(boss);
      }
    },

    startBossRushWave(waveNum = 1, ctx = null, player = null) {
      const sc = ctx?.sceneManager?.activeScene || manager.activeScene;
      manager.mode = 'boss_rush';
      manager.biome = 'boss_rush';
      manager.bossRushWave = waveNum;
      if (waveNum <= 1) {
        manager.bossRushElapsed = 0;
        manager.bossRushDone = false;
      }
      manager.portal = null;
      manager.waveClearTimer = 0;
      manager.waveClearedNotified = false;

      const bossOrder = ['warden', 'lich', 'overlord'];
      const idx = Math.max(0, Math.min(2, waveNum - 1));
      const bossKind = bossOrder[idx];
      const spawnWx = sc?.bossSpawn?.wx ?? 560;
      const spawnWz = sc?.bossSpawn?.wz ?? 300;
      const pos = chooseClearSpawn(spawnWx, spawnWz, 14, player, ctx);
      const bossWave = idx === 0 ? 3 : idx === 1 ? 6 : 9;
      const boss = makeBoss(bossKind, pos.wx, pos.wz, bossWave, 1.15 + idx * 0.15);
      applyTormentScaling(boss, manager.getTorment(ctx));
      boss.homeWx = pos.wx;
      boss.homeWz = pos.wz;
      boss.aggroRadius = 600;
      boss.aggroed = true;
      if (player) boss.face = player.wx >= boss.wx ? 1 : -1;
      manager.monsters.push(boss);
      manager.markTarget(boss);

      spawnWorldFx(ctx, darkExplosionMod, boss.wx, boss.wz, 0, {});
      emitSfx(ctx, 'bossIntro', boss.wx, 0);
      ctx?.showBanner?.(`BOSS RUSH ${waveNum}/3: ${boss.name.toUpperCase()}`, 2200);
      return boss;
    },

    damageDestructible(d, damage, ctx = null, opts = {}) {
      if (!d || d.hp <= 0) return false;
      d.hp = Math.max(0, d.hp - Math.max(1, Math.round(damage)));
      d.flashTimer = 0.14;
      spawnWorldFx(ctx, hitSparkMod, d.wx, d.wz + 1, 10, {
        palette: d.kind === 'barrel' ? PAL.fire : PAL.gold,
      });

      if (d.hp > 0) {
        emitSfx(ctx, 'hit', d.wx, 0);
        return true;
      }

      const idx = manager.destructibles.indexOf(d);
      if (idx !== -1) manager.destructibles.splice(idx, 1);
      const scDest = manager.activeScene?.destructibles;
      if (Array.isArray(scDest)) {
        const sIdx = scDest.indexOf(d);
        if (sIdx !== -1) scDest.splice(sIdx, 1);
      }

      if (d.kind === 'barrel') {
        const bFx = spawnWorldFx(ctx, barrelExplosionMod, d.wx, d.wz, 0, {});
        bFx.update(0.76);
        emitSfx(ctx, 'barrel', d.wx, 0);
        ctx?.addHitstop?.(0.09);
        ctx?.addShake?.(5.0, 0.36);

        const blastRadX = 96;
        const blastRadZ = 62;
        for (let mi = manager.monsters.length - 1; mi >= 0; mi--) {
          const m = manager.monsters[mi];
          if (!m || m.hp <= 0) continue;
          if (Math.abs(m.wx - d.wx) <= blastRadX + (m.radius || 10) && Math.abs(m.wz - d.wz) <= blastRadZ) {
            applyDamageToMonster(
              m,
              54,
              {
                player: ctx?.player || opts?.player || null,
                fromWx: d.wx,
                fromWz: d.wz,
                forceCrit: true,
                knockback: 210,
                status: 'burning',
                statusDuration: 3.4,
                skin: 'char',
                palette: PAL.fire,
                element: 'fire',
                isAoe: true,
                postureDmg: 36,
              },
              ctx
            );
          }
        }

        // Chain detonation of nearby barrels & crates
        for (let di = manager.destructibles.length - 1; di >= 0; di--) {
          const other = manager.destructibles[di];
          if (!other || other.hp <= 0) continue;
          if (Math.abs(other.wx - d.wx) <= blastRadX && Math.abs(other.wz - d.wz) <= blastRadZ) {
            manager.damageDestructible(other, 40, ctx, opts);
          }
        }
      } else {
        spawnWorldFx(ctx, poofMod, d.wx, d.wz, 0, { palette: PAL.gold });
        emitSfx(ctx, 'crateBreak', d.wx, 0);
        ctx?.addShake?.(1.8, 0.14);

        manager.spawnPickup('coin', d.wx - 8, d.wz, 14, ctx);
        const bonusRoll = Math.random();
        if (bonusRoll < 0.38) {
          manager.spawnPickup('heart', d.wx + 10, d.wz + 4, 24, ctx);
        } else if (bonusRoll < 0.72) {
          manager.spawnPickup('mana', d.wx + 10, d.wz + 4, 24, ctx);
        } else {
          manager.spawnPickup('xp', d.wx + 10, d.wz + 4, 15, ctx);
        }
      }

      return true;
    },

    getBossEnemy() {
      const boss = manager.monsters.find((m) => m.isBoss && m.hp > 0) || null;
      if (!boss) return null;
      if (manager.mode === 'dungeon' && manager.activeScene && !manager.activeScene.gateUnlocked) {
        if (!boss.aggroed && boss.lastHitAge > 10) return null;
      }
      return boss;
    },

    getBossSnapshot() {
      const b = manager.getBossEnemy();
      if (!b) return null;
      return {
        id: b.id,
        name: b.name,
        title: b.title,
        hp: Math.max(0, Math.round(b.hp)),
        maxHp: b.maxHp,
        posture: Math.round(b.posture || 0),
        maxPosture: b.maxPosture || 0,
        enraged: Boolean(b.enraged),
        staggered: (b.staggeredTimer || 0) > 0,
        statuses: b.statuses,
      };
    },

    getTargetEnemy(player = null) {
      if (manager.lastTargetId && manager.lastTargetTimer > 0) {
        const t = manager.monsters.find((m) => m.id === manager.lastTargetId && m.hp > 0);
        if (t) return t;
      }
      const boss = manager.getBossEnemy();
      if (boss) return boss;
      // overworld: idle full-HP monsters are scenery, not targets (keeps the target frame off while exploring)
      const engaged = (m) => manager.mode !== 'overworld' || m.aggroed || m.hp < m.maxHp;
      if (player) {
        let nearest = null;
        let bestD = 360;
        for (const m of manager.monsters) {
          if (!m || m.hp <= 0 || m.kind === 'dummy' || !engaged(m)) continue;
          const d = Math.hypot(m.wx - player.wx, m.wz - player.wz);
          if (d < bestD) {
            bestD = d;
            nearest = m;
          }
        }
        if (nearest) return nearest;
      }
      const hostile = manager.monsters.find((m) => m.kind !== 'dummy' && m.hp > 0 && engaged(m));
      if (manager.mode === 'overworld') {
        const dummy = manager.monsters.find((m) => m.kind === 'dummy');
        if (dummy && player && Math.hypot(dummy.wx - player.wx, dummy.wz - player.wz) <= 240) {
          return dummy;
        }
        return hostile && Math.hypot(hostile.wx - (player?.wx ?? hostile.wx), hostile.wz - (player?.wz ?? hostile.wz)) <= 420
          ? hostile
          : null;
      }
      return hostile || manager.monsters[0] || null;
    },

    spawnWave(n = 1, ctx = null, player = null) {
      manager.mode = 'arena';
      manager.activeScene = null;
      manager.wave = Math.max(1, Math.round(n));
      manager.biome = getBiomeForWave(manager.wave);
      manager.waveClearTimer = 0;
      manager.waveClearedNotified = false;
      manager.portal = null;

      for (let i = manager.monsters.length - 1; i >= 0; i--) {
        if (manager.monsters[i].kind !== 'dummy') manager.monsters.splice(i, 1);
      }
      for (let i = manager.projectiles.length - 1; i >= 0; i--) {
        if (manager.projectiles[i].owner !== 'player') manager.projectiles.splice(i, 1);
      }
      manager.destructibles.length = 0;

      let dummy = manager.monsters.find((m) => m.kind === 'dummy');
      if (!dummy) {
        dummy = makeDummy(420, 215);
        manager.monsters.push(dummy);
      }

      const destSpots = [
        [340, 128],
        [560, 326],
        [820, 128],
        [880, 326],
        [1060, 175],
        [680, 108],
        [740, 348],
      ];
      const destCount = 4;
      const startIdx = (manager.wave * 2) % destSpots.length;
      for (let di = 0; di < destCount; di++) {
        const spot = destSpots[(startIdx + di) % destSpots.length];
        const kind = di % 2 === 0 ? 'barrel' : 'crate';
        const pos = chooseClearSpawn(spot[0], spot[1], 14, player, ctx);
        manager.destructibles.push({
          id: `dest-${takeDestructibleId()}`,
          kind,
          wx: pos.wx,
          wz: pos.wz,
          radius: 14,
          hp: kind === 'barrel' ? 24 : 20,
          maxHp: kind === 'barrel' ? 24 : 20,
          flashTimer: 0,
        });
      }

      const w = manager.wave;
      const isBossWave = w % 3 === 0;
      const spawns = [];

      if (isBossWave) {
        const cycleBoss = Math.floor((w - 3) / 3) % 3;
        const bossKind = cycleBoss === 0 ? 'warden' : cycleBoss === 1 ? 'lich' : 'overlord';
        const bossPos = chooseClearSpawn(1020, 220, 14, player, ctx);
        const boss = makeBoss(bossKind, bossPos.wx, bossPos.wz, w);
        boss.aggroed = true;
        if (player) boss.face = player.wx >= boss.wx ? 1 : -1;
        manager.monsters.push(boss);
        manager.markTarget(boss);

        spawnWorldFx(ctx, darkExplosionMod, boss.wx, boss.wz, 0, {});
        emitSfx(ctx, 'bossIntro', boss.wx, 0);
        ctx?.showBanner?.(`BOSS: ${boss.name.toUpperCase()}`, 2200);

        spawns.push(
          { kind: 'skull', wx: 860, wz: 135 },
          { kind: 'skeleton', wx: 910, wz: 310 }
        );
        if (w >= 6) {
          spawns.push({ kind: 'cultist', wx: 1120, wz: 150 });
        }
      } else if (w === 1) {
        spawns.push(
          { kind: 'skull', wx: 820, wz: 155 },
          { kind: 'skull', wx: 870, wz: 300 },
          { kind: 'skeleton', wx: 930, wz: 220 }
        );
      } else if (w === 2) {
        spawns.push(
          { kind: 'skull', wx: 320, wz: 175 },
          { kind: 'skull', wx: 960, wz: 160 },
          { kind: 'skeleton', wx: 910, wz: 255 },
          { kind: 'skeleton', wx: 455, wz: 325 },
          { kind: 'cultist', wx: 1050, wz: 225 }
        );
      } else {
        const numSkulls = Math.min(4, 1 + Math.floor(w / 2));
        const numSkeletons = Math.min(4, 1 + Math.floor((w + 1) / 2));
        const numCultists = Math.min(3, Math.floor(w / 2));
        const spots = [
          [240, 145],
          [1120, 145],
          [260, 325],
          [1100, 325],
          [860, 175],
          [440, 315],
          [940, 260],
          [740, 108],
        ];
        let sIdx = 0;
        const nextSpot = () => spots[sIdx++ % spots.length];
        for (let i = 0; i < numSkulls; i++) {
          const [wx, wz] = nextSpot();
          spawns.push({ kind: 'skull', wx, wz });
        }
        for (let i = 0; i < numSkeletons; i++) {
          const [wx, wz] = nextSpot();
          spawns.push({ kind: 'skeleton', wx, wz });
        }
        for (let i = 0; i < numCultists; i++) {
          const [wx, wz] = nextSpot();
          spawns.push({ kind: 'cultist', wx, wz });
        }
      }

      for (const s of spawns) {
        const pos = chooseClearSpawn(s.wx, s.wz, 12, player, ctx);
        let monster;
        if (s.kind === 'skull') monster = makeSkull(pos.wx, pos.wz, w);
        else if (s.kind === 'skeleton') monster = makeSkeleton(pos.wx, pos.wz, w);
        else if (s.kind === 'archer') monster = makeArcher(pos.wx, pos.wz, w);
        else if (s.kind === 'summoner') monster = makeSummoner(pos.wx, pos.wz, w);
        else if (s.kind === 'slime') monster = makeSlime(pos.wx, pos.wz, w);
        else if (s.kind === 'ghost') monster = makeGhost(pos.wx, pos.wz, w);
        else monster = makeCultist(pos.wx, pos.wz, w);

        monster.aggroed = true;
        if (s.elite) applyEliteAffix(monster, s.affix || null);
        if (player) monster.face = player.wx >= monster.wx ? 1 : -1;
        manager.monsters.push(monster);

        const spawnFx = createFx(poofMod, {
          x: 0,
          y: 0,
          palette: s.kind === 'cultist' || s.kind === 'summoner' ? PAL.arcane : PAL.shadow,
          seed: mSeed(),
        });
        manager.worldFx.push({ wx: monster.wx, wz: monster.wz + 1, wy: 0, fx: spawnFx });
      }
    },

    resetArena(ctx = null, player = null) {
      manager.monsters.length = 0;
      manager.projectiles.length = 0;
      manager.destructibles.length = 0;
      manager.pickups.length = 0;
      manager.worldFx.length = 0;
      manager.floatingTexts.length = 0;
      manager.timedEvents.length = 0;
      manager.portal = null;
      manager.kills = 0;
      manager.lastTargetId = null;
      manager.lastTargetTimer = 0;
      manager.waveClearTimer = 0;
      manager.waveClearedNotified = false;
      ctx?.arena?.setBiome?.('courtyard');
      manager.spawnWave(1, ctx, player);
    },

    update(dt, player, ctx) {
      if (!dt || dt <= 0) return;

      const zScale = getZScale(ctx);
      const scene = ctx?.sceneManager?.activeScene || manager.activeScene;
      if (scene && manager.mode !== 'arena') {
        manager.activeScene = scene;
      }

      if (manager.lastTargetTimer > 0) {
        manager.lastTargetTimer = Math.max(0, manager.lastTargetTimer - dt);
      }

      // Overworld Camp Respawn Timers
      if (manager.mode === 'overworld' && scene?._campCooldowns instanceof Map) {
        for (const [spawnId, rem] of scene._campCooldowns.entries()) {
          const nextRem = rem - dt;
          if (nextRem <= 0) {
            const spec = scene.campSpawns?.find((s) => s.id === spawnId);
            if (spec) {
              // wait until the player is out of aggro range, so a camp never refills on top of them
              const playerClose =
                player && Math.hypot(player.wx - spec.wx, player.wz - spec.wz) < (spec.aggroRadius ?? 155) + 60;
              if (playerClose) {
                scene._campCooldowns.set(spawnId, 2.0);
              } else {
                scene._campCooldowns.delete(spawnId);
                manager.spawnFromCampSpec(spec, ctx, player, true);
              }
            } else {
              scene._campCooldowns.delete(spawnId);
            }
          } else {
            scene._campCooldowns.set(spawnId, nextRem);
          }
        }
      }

      // Dungeon Timed Floor Spikes Hazard
      if (
        manager.mode === 'dungeon' &&
        scene?.getActiveSpikeAt &&
        player &&
        player.hp > 0 &&
        (player.wy || 0) < 16 &&
        player.invulnTimer <= 0
      ) {
        const sp = scene.getActiveSpikeAt(player.wx, player.wz, player.radius || 10);
        if (sp) {
          const hit = player.takeDamage(sp.damage || 12, sp.centerWx, sp.centerWz, ctx, null);
          if (hit) {
            ctx?.playSfx?.('spikes', { wx: player.wx, combo: 0 });
          }
        }
      }

      // Overworld Toxic Mire Poison Pools Hazard
      if (
        manager.mode === 'overworld' &&
        Array.isArray(scene?.poisonPools) &&
        player &&
        player.hp > 0 &&
        (player.wy || 0) < 16
      ) {
        let inPool = null;
        for (let i = 0; i < scene.poisonPools.length; i++) {
          const pl = scene.poisonPools[i];
          if (!pl) continue;
          const d = Math.hypot(player.wx - pl.wx, (player.wz - pl.wz) / zScale);
          if (d <= (pl.radius || 46)) {
            inPool = pl;
            break;
          }
        }
        if (inPool) {
          manager.poisonPoolTimer -= dt;
          if (manager.poisonPoolTimer <= 0) {
            manager.poisonPoolTimer = 1.05;
            const torment = manager.getTorment(ctx);
            const poolDmg = Math.round((inPool.damage || 9) * (1 + 0.25 * torment));
            const hit = player.takeDamage(poolDmg, inPool.wx, inPool.wz, ctx, null);
            if (hit) {
              spawnWorldFx(ctx, hitSparkMod, player.wx, player.wz, 10, { palette: PAL.poison });
              ctx?.playSfx?.('slime', { wx: player.wx, combo: 0 });
            }
          }
        } else {
          manager.poisonPoolTimer = Math.min(manager.poisonPoolTimer, 0.25);
        }
      }

      // Advance timed world events
      for (let i = manager.timedEvents.length - 1; i >= 0; i--) {
        const ev = manager.timedEvents[i];
        ev.timer -= dt;
        if (ev.timer <= 0) {
          manager.timedEvents.splice(i, 1);
          ev.fn(ctx);
        }
      }

      // Advance destructibles hit flash
      for (let i = manager.destructibles.length - 1; i >= 0; i--) {
        const d = manager.destructibles[i];
        if (d.flashTimer > 0) d.flashTimer = Math.max(0, d.flashTimer - dt);
      }

      // Advance pickups (bounce, magnetism, collection)
      for (let i = manager.pickups.length - 1; i >= 0; i--) {
        const pk = manager.pickups[i];
        pk.age += dt;
        pk.fx?.update?.(dt);

        if (Math.abs(pk.vx) > 0.5 || Math.abs(pk.vz) > 0.5) {
          pk.wx += pk.vx * dt;
          pk.wz += pk.vz * dt;
          const damp = Math.exp(-7 * dt);
          pk.vx *= damp;
          pk.vz *= damp;
        }
        pk.wy = Math.abs(Math.sin(pk.age * 7.5)) * Math.max(0, 1 - pk.age / 0.5) * 14;

        const safe = clampPosSafe(pk.wx, pk.wz, 6, ctx);
        pk.wx = safe.wx;
        pk.wz = safe.wz;

        if (player && player.hp > 0 && pk.age >= 0.14) {
          const dx = player.wx - pk.wx;
          const dz = player.wz - pk.wz;
          const dist = Math.hypot(dx, dz / zScale);
          if (dist <= 72 && dist > 1) {
            const pull = (230 + (72 - dist) * 3.4) * dt;
            pk.wx += (dx / dist) * pull;
            pk.wz += ((dz / zScale) / dist) * pull * zScale;
          }
          const postDist = Math.hypot(player.wx - pk.wx, (player.wz - pk.wz) / zScale);
          if (pk.age >= 0.16 && postDist <= 22) {
            if (pk.kind === 'coin') {
              const gain = pk.value || 10;
              player.gold = (player.gold || 0) + gain;
              spawnFloatingText(ctx, player.wx, player.wz, 20, `+${gain}G`, false, PAL.gold);
              emitSfx(ctx, 'coin', player.wx, 0);
            } else if (pk.kind === 'xp') {
              const gain = pk.value || 20;
              if (player.gainXp) {
                player.gainXp(gain, ctx);
              } else {
                grantPlayerXp(player, gain, ctx);
              }
              spawnFloatingText(ctx, player.wx, player.wz, 18, `+${gain} XP`, false, PAL.arcane);
              emitSfx(ctx, 'xp', player.wx, 0);
            } else if (pk.kind === 'heart') {
              const heal = pk.value || 22;
              player.hp = Math.min(player.maxHp, player.hp + heal);
              spawnFloatingText(ctx, player.wx, player.wz, 20, `+${heal} HP`, false, PAL.poison);
              emitSfx(ctx, 'heal', player.wx, 0);
            } else if (pk.kind === 'mana') {
              const resGain = pk.value || 22;
              player.resource = Math.min(player.maxResource, player.resource + resGain);
              const unit = player.id === 'mage' ? 'MP' : player.id === 'ranger' ? 'FOC' : 'STA';
              spawnFloatingText(ctx, player.wx, player.wz, 20, `+${resGain} ${unit}`, false, PAL.ice);
              emitSfx(ctx, 'powerup', player.wx, 0);
            } else if (pk.kind === 'core') {
              const amt = Number.isFinite(pk.value) ? pk.value : 1;
              player.crystalCores = (player.crystalCores || 0) + amt;
              advanceQuests(player, 'core_pickup', { amount: amt }, ctx);
              spawnFloatingText(ctx, player.wx, player.wz, 22, `+${amt} CORE`, true, PAL.arcane);
              emitSfx(ctx, 'crystal', player.wx, 0);
            } else if (pk.kind === 'material') {
              const matId = pk.materialId || 'slime_gel';
              const amt = pk.amount || pk.value || 1;
              addFarmMaterial(player, matId, amt, null);
              const matMeta = FARM_MATERIALS[matId];
              const label = matMeta ? `+${amt} ${matMeta.name}` : `+${amt} Material`;
              spawnFloatingText(ctx, player.wx, player.wz, 22, label, true, matMeta?.color || PAL.gold);
              emitSfx(ctx, 'crystal', player.wx, 0);
            } else if (pk.kind === 'gear') {
              const item = pk.item || pk.value;
              if (item) {
                const gearRes = giveItemToPlayer(player, item, ctx);
                const rLbl = RARITY_META[item.rarity]?.label || 'Gear';
                spawnFloatingText(
                  ctx,
                  player.wx,
                  player.wz,
                  24,
                  gearRes.salvaged ? `+${gearRes.gold}G` : `+${item.name}`,
                  item.rarity === 'epic' || item.rarity === 'legendary',
                  PAL.gold
                );
                if (!gearRes.salvaged) {
                  ctx?.showBanner?.(`LOOT: ${item.name} (${rLbl})`, 1800);
                }
              }
            }
            spawnWorldFx(ctx, collectBurstMod, pk.wx, pk.wz, 6, {
              palette:
                pk.kind === 'coin' || pk.kind === 'gear'
                  ? PAL.gold
                  : pk.kind === 'mana'
                    ? PAL.ice
                    : PAL.arcane,
            });
            manager.pickups.splice(i, 1);
          }
        }
      }

      // Advance worldFx & floatingTexts
      for (let i = manager.worldFx.length - 1; i >= 0; i--) {
        const item = manager.worldFx[i];
        item.fx.update(dt);
        if (item.fx.done?.()) manager.worldFx.splice(i, 1);
      }
      for (let i = manager.floatingTexts.length - 1; i >= 0; i--) {
        const item = manager.floatingTexts[i];
        item.fx.update(dt);
        if (item.fx.done?.()) manager.floatingTexts.splice(i, 1);
      }

      // Advance projectiles
      const bounds = getWorldBounds(ctx);
      const isWallBlocked = ctx?.sceneManager?.isWallBlocked || scene?.isWallBlocked;
      const pillars = scene?.pillarColliders || ctx?.arena?.pillars || [];

      for (let i = manager.projectiles.length - 1; i >= 0; i--) {
        const p = manager.projectiles[i];
        let customStatus = null;
        if (typeof p.customUpdate === 'function') {
          customStatus = p.customUpdate(dt, ctx);
        } else {
          const stepX = (p.vx || 0) * dt;
          const stepZ = (p.vz || 0) * dt;
          p.wx += stepX;
          p.wz += stepZ;
          p.traveled = (p.traveled || 0) + Math.hypot(stepX, stepZ);
        }

        if (p.hitCooldowns instanceof Map) {
          for (const [eid, rem] of p.hitCooldowns) {
            const nextRem = rem - dt;
            if (nextRem <= 0) p.hitCooldowns.delete(eid);
            else p.hitCooldowns.set(eid, nextRem);
          }
        }

        for (let k = p.fxList.length - 1; k >= 0; k--) {
          p.fxList[k].fx.update(dt);
          if (p.fxList[k].fx.done?.()) p.fxList.splice(k, 1);
        }

        if (customStatus === 'expire') {
          p.onExpire?.(ctx);
          manager.projectiles.splice(i, 1);
          continue;
        }

        let hitHandled = false;

        // Bounds, wall collision, or max distance
        const outOfMaxDist = typeof p.customUpdate !== 'function' && p.traveled >= (p.maxDist || 320);
        const outOfArena =
          !p.ignoreBounds &&
          (p.wx < bounds.minX - 10 ||
            p.wx > bounds.maxX + 10 ||
            p.wz < bounds.minZ - 8 ||
            p.wz > bounds.maxZ + 8);
        const blockedByWall =
          !p.ignoreWalls && typeof isWallBlocked === 'function' && isWallBlocked(p.wx, p.wz, 4);

        if (outOfMaxDist || outOfArena || blockedByWall) {
          p.onHit?.(null, ctx);
          manager.projectiles.splice(i, 1);
          continue;
        }

        // Pillar collisions
        if (!p.ignoreWalls) {
          for (let pi = 0; pi < pillars.length; pi++) {
            const pil = pillars[pi];
            if (Math.hypot(p.wx - pil.wx, p.wz - pil.wz) <= pil.radius + (p.radius || 6) * 0.45) {
              p.onHit?.(null, ctx);
              manager.projectiles.splice(i, 1);
              hitHandled = true;
              break;
            }
          }
        }
        if (hitHandled) continue;

        // Entity, destructible & Mimic chest collisions
        if (p.owner === 'player') {
          if (p.pierce && !p.hitIds) p.hitIds = new Set();
          for (let mi = 0; mi < manager.monsters.length; mi++) {
            const m = manager.monsters[mi];
            if (!m || m.hp <= 0) continue;
            if (p.hitCooldowns instanceof Map) {
              if (p.hitCooldowns.has(m.id)) continue;
            } else if (p.hitIds && p.hitIds.has(m.id)) {
              continue;
            }
            if (
              Math.abs(m.wx - p.wx) <= (m.radius || 10) + (p.radius || 8) &&
              Math.abs(m.wz - p.wz) <= 18
            ) {
              if (p.hitCooldowns instanceof Map) {
                p.hitCooldowns.set(m.id, p.hitInterval || 0.55);
              } else if (p.hitIds) {
                p.hitIds.add(m.id);
              }
              p.onHit?.(m, ctx);
              if (!p.pierce) {
                manager.projectiles.splice(i, 1);
                hitHandled = true;
                break;
              }
            }
          }
          if (!hitHandled) {
            for (let di = 0; di < manager.destructibles.length; di++) {
              const d = manager.destructibles[di];
              if (!d || d.hp <= 0) continue;
              const did = d.id || `dest_${di}`;
              if (p.hitCooldowns instanceof Map && p.hitCooldowns.has(did)) continue;
              if (p.hitIds && p.hitIds.has(did)) continue;
              if (
                Math.abs(d.wx - p.wx) <= (d.radius || 14) + (p.radius || 8) &&
                Math.abs(d.wz - p.wz) <= 16
              ) {
                if (p.hitCooldowns instanceof Map) p.hitCooldowns.set(did, p.hitInterval || 0.55);
                else if (p.hitIds) p.hitIds.add(did);
                p.onHit?.(d, ctx);
                if (!p.pierce) {
                  manager.projectiles.splice(i, 1);
                  hitHandled = true;
                  break;
                }
              }
            }
          }
          if (!hitHandled && Array.isArray(scene?.chests)) {
            for (let ci = 0; ci < scene.chests.length; ci++) {
              const ch = scene.chests[ci];
              if (!ch || ch.opened || ch.kind !== 'mimic') continue;
              const chId = ch.id || `chest_${ci}`;
              if (p.hitCooldowns instanceof Map && p.hitCooldowns.has(chId)) continue;
              if (p.hitIds && p.hitIds.has(chId)) continue;
              if (
                Math.abs(ch.wx - p.wx) <= (ch.radius || 14) + (p.radius || 8) &&
                Math.abs(ch.wz - p.wz) <= 16
              ) {
                if (p.hitCooldowns instanceof Map) p.hitCooldowns.set(chId, p.hitInterval || 0.55);
                else if (p.hitIds) p.hitIds.add(chId);
                p.onHit?.(ch, ctx);
                if (!p.pierce) {
                  manager.projectiles.splice(i, 1);
                  hitHandled = true;
                  break;
                }
              }
            }
          }
        } else if (p.owner === 'enemy' && player && player.hp > 0) {
          if (
            Math.abs(player.wx - p.wx) <= (player.radius || 10) + (p.radius || 8) + (player.defending ? 10 : 0) &&
            Math.abs(player.wz - p.wz) <= 18 &&
            (player.wy || 0) < 24
          ) {
            if (player.invulnTimer > 0 && !player.defending) {
              continue;
            }
            const res = resolveIncomingProjectileOnPlayer(p, player, ctx);
            if (res.reflected) {
              continue;
            }
            spawnWorldFx(ctx, smallExplosionMod, p.wx, p.wz, 0, {
              size: 0.45,
              palette: p.palette || PAL.fire,
            });
            manager.projectiles.splice(i, 1);
          }
        }
      }

      // Advance each monster
      for (let i = manager.monsters.length - 1; i >= 0; i--) {
        const m = manager.monsters[i];
        m.animClock = (m.animClock || 0) + dt;
        if (m.lastHitAge !== undefined) m.lastHitAge += dt;
        if (m.hurtTimer > 0) m.hurtTimer = Math.max(0, m.hurtTimer - dt);
        if (m.flashTimer > 0) m.flashTimer = Math.max(0, m.flashTimer - dt);
        if (m.skinTimer > 0) m.skinTimer = Math.max(0, m.skinTimer - dt);
        if (m.aiCooldown > 0) m.aiCooldown = Math.max(0, m.aiCooldown - dt);

        // Posture stagger & recovery
        if (m.staggeredTimer > 0) {
          m.staggeredTimer = Math.max(0, m.staggeredTimer - dt);
          m.telegraph = null;
          m.attackState = null;
          if (m.staggeredTimer === 0) {
            m.posture = 0;
          }
        } else if (m.maxPosture > 0 && m.posture > 0) {
          m.postureDecayDelay = Math.max(0, (m.postureDecayDelay || 0) - dt);
          if (m.postureDecayDelay <= 0) {
            m.posture = Math.max(0, m.posture - 8 * dt);
          }
        }

        // Boss Phase 2 Enrage at < 50% HP
        if (m.isBoss && !m.enraged && m.hp > 0 && m.hp <= m.maxHp * 0.5) {
          m.enraged = true;
          m.speed = Math.round(m.speed * 1.24);
          m.aiCooldown = Math.min(m.aiCooldown, 0.3);
          spawnWorldFx(ctx, smallExplosionMod, m.wx, m.wz, 0, {
            size: 0.9,
            palette: PAL.blood,
          });
          if (!m.fxList.some((e) => e.tag === 'boss-enraged-cursed')) {
            const bossActor = buildActorFromPose(m.pose || computeEnemyIdlePose(m.kind, 0, m.face), m.paletteMap);
            const curseFx = createFx(cursedMod, {
              x: 0,
              y: 0,
              actor: bossActor,
              palette: ['#12050a', '#2b0914', '#4d1120', '#7a192c', '#b82538', '#ef4646', '#ff9888', '#ffffff'],
              seed: mSeed(),
            });
            m.fxList.push({ fx: curseFx, tag: 'boss-enraged-cursed' });
          }
          spawnFloatingText(ctx, m.wx, m.wz, 36, 'ENRAGED!', true, PAL.blood);
          emitSfx(ctx, 'bossIntro', m.wx, 0);
          ctx?.addShake?.(4.2, 0.3);
          ctx?.showBanner?.(`${m.name.toUpperCase()} ENRAGED!`, 1400);
        }

        if ((m.graspingSlowTimer || 0) > 0) {
          m.graspingSlowTimer = Math.max(0, m.graspingSlowTimer - dt);
        }

        // Update statuses
        updateMonsterStatuses(m, dt, player && ctx?.player !== player ? { ...ctx, player } : ctx);

        // Update attached FX
        for (let k = m.fxList.length - 1; k >= 0; k--) {
          const entry = m.fxList[k];
          entry.fx.update(dt);
          if (entry.fx.done?.()) m.fxList.splice(k, 1);
        }

        // Death handling + Pickup Loot Drops + World/Dungeon Progression
        if (m.kind !== 'dummy' && m.hp <= 0) {
          manager.kills += 1;
          if (player) player.kills = (player.kills || 0) + 1;

          // Necromancer Curse Contagion on death
          if (m.statusesMap?.cursed) {
            const cRadius = 88;
            const spreadBlight = Math.max(1, Math.ceil((m.statusesMap.blighted?.stacks || 1) * 0.5));
            const spreadPoison = m.statusesMap.poisoned ? Math.max(1, Math.ceil((m.statusesMap.poisoned.stacks || 1) * 0.5)) : 0;
            spawnWorldFx(ctx, darkExplosionMod, m.wx, m.wz, 0, {
              budget: true,
              size: 0.78,
              palette: ['#090412', '#26104a', '#522296', '#8d48e6', '#b678ff', '#6ae696', '#e8ffef'],
            });
            spawnFloatingText(ctx, m.wx, m.wz, 32, 'CONTAGION!', true, '#b678ff');
            const spreadCtx = player ? { ...ctx, player } : ctx;
            for (const other of manager.monsters) {
              if (!other || other.id === m.id || other.hp <= 0) continue;
              const dSpread = Math.hypot(other.wx - m.wx, (other.wz - m.wz) / zScale);
              if (dSpread <= cRadius + (other.radius || 10)) {
                applyDamageToMonster(
                  other,
                  14,
                  {
                    player,
                    fromWx: m.wx,
                    fromWz: m.wz,
                    knockback: 45,
                    critChance: 0.1,
                    isAoe: true,
                    isSpell: true,
                    noProc: true,
                    palette: VOID_PAL,
                  },
                  spreadCtx
                );
                if (other.hp > 0) {
                  if (!other.statusesMap) other.statusesMap = {};
                  other.statusesMap.cursed = other.statusesMap.cursed || { timer: 4.0, fx: null };
                  other.statusesMap.cursed.timer = Math.max(other.statusesMap.cursed.timer, 4.0);
                  other.statusesMap.blighted = other.statusesMap.blighted || { timer: 3.5, tickTimer: 0.45, stacks: spreadBlight, fx: null };
                  other.statusesMap.blighted.stacks = Math.min(4, Math.max(other.statusesMap.blighted.stacks || 1, spreadBlight));
                  other.statusesMap.blighted.timer = Math.max(other.statusesMap.blighted.timer, 3.5);
                  if (spreadPoison > 0) {
                    other.statusesMap.poisoned = other.statusesMap.poisoned || { timer: 3.5, tickTimer: 0.5, stacks: spreadPoison, fx: null };
                    other.statusesMap.poisoned.stacks = Math.min(3, Math.max(other.statusesMap.poisoned.stacks || 1, spreadPoison));
                    other.statusesMap.poisoned.timer = Math.max(other.statusesMap.poisoned.timer, 3.5);
                  }
                }
              }
            }
          }

          // Volatile Elite death explosion
          if (
            m.isElite &&
            (m.affix === 'volatile' || (Array.isArray(m.affixes) && m.affixes.includes('volatile')))
          ) {
            spawnWorldFx(ctx, smallExplosionMod, m.wx, m.wz, 0, { size: 1.05, palette: PAL.fire });
            emitSfx(ctx, 'explosion', m.wx, 0);
            ctx?.addShake?.(3.2, 0.22);
            if (player && player.hp > 0) {
              const dExp = Math.hypot(player.wx - m.wx, (player.wz - m.wz) / zScale);
              if (dExp <= 68 && (player.wy || 0) < 28) {
                player.takeDamage(Math.round(22 * (m.damageMult || 1)), m.wx, m.wz, ctx, m);
              }
            }
          }

          if (m.isBoss) {
            spawnWorldFx(ctx, chestOpenMod, m.wx, m.wz, 0, { palette: PAL.gold });
            spawnWorldFx(ctx, darkExplosionMod, m.wx, m.wz, 0, {});
            for (let k = 0; k < 3; k++) {
              manager.spawnPickup('xp', m.wx + (k - 1) * 16, m.wz - 6, 26, ctx);
              manager.spawnPickup('coin', m.wx + (k - 1) * 18, m.wz + 8, 28, ctx);
            }
            manager.spawnPickup('heart', m.wx - 12, m.wz, 36, ctx);
            manager.spawnPickup('mana', m.wx + 12, m.wz, 36, ctx);
            manager.spawnGearDrop(
              m.wx - 14,
              m.wz + 4,
              m.bossType === 'overlord' ? 'legendary' : 'epic+',
              ctx,
              player?.id
            );
            manager.spawnCoreDrop(m.wx + 14, m.wz + 4, 1, ctx);
            manager.spawnMaterialDrop(
              m.wx,
              m.wz + 12,
              resolveMonsterMaterialDrop(m, ctx, manager),
              m.bossType === 'overlord' ? 3 : 2,
              ctx
            );
            emitSfx(ctx, 'victory', m.wx, 0);
            ctx?.addHitstop?.(0.14, { major: true });
            ctx?.addShake?.(4.8, 0.36);

            advanceQuests(
              player,
              'kill',
              {
                kind: m.kind,
                name: m.name,
                bossType: m.bossType,
                isBoss: true,
                isOverworld: manager.mode === 'overworld',
                sceneId: scene?.id || manager.mode,
              },
              ctx
            );

            if (manager.mode === 'dungeon' && scene) {
              scene.bossDefeated = true;
              ctx?.sceneManager?.markDungeonCleared?.(scene.id, ctx);
              manager.portal = scene.exitPortal?.active ? scene.exitPortal : null;
              advanceQuests(
                player,
                'dungeon_clear',
                {
                  dungeonId: scene.id,
                  clearedDungeons: ctx?.sceneManager?.clearedDungeons,
                },
                ctx
              );
              ctx?.onDungeonCleared?.(scene.id, m);
            }
          } else if (m.isMimic) {
            spawnWorldFx(ctx, chestOpenMod, m.wx, m.wz, 0, { palette: PAL.gold });
            const loot = m.loot || { coins: 85, xp: 95, heart: true, mana: true };
            manager.spawnPickup('coin', m.wx - 10, m.wz, Math.round((loot.coins || 85) * 0.5), ctx);
            manager.spawnPickup('coin', m.wx + 10, m.wz, Math.round((loot.coins || 85) * 0.5), ctx);
            manager.spawnPickup('xp', m.wx, m.wz - 6, Math.round((loot.xp || 95) * 0.55), ctx);
            if (loot.heart) manager.spawnPickup('heart', m.wx - 12, m.wz + 8, 28, ctx);
            if (loot.mana) manager.spawnPickup('mana', m.wx + 12, m.wz + 8, 28, ctx);
            manager.spawnGearDrop(m.wx, m.wz + 10, 'rare+', ctx, player?.id);
            emitSfx(ctx, 'chestOpen', m.wx, 0);
          } else {
            if (m.kind === 'cultist' || m.kind === 'summoner') {
              spawnWorldFx(ctx, darkExplosionMod, m.wx, m.wz, 0, { budget: true });
            } else if (m.kind === 'slime') {
              spawnWorldFx(ctx, acidSplashMod, m.wx, m.wz, 0, {});
            } else {
              spawnWorldFx(ctx, poofMod, m.wx, m.wz, 0, {
                palette: PAL.shadow,
                stars: PAL.ember,
              });
            }
            const scale = m.damageMult || 1;
            const eliteBonus = m.isElite ? 1.85 : 1;
            // Summoned minions are endless, so they pay a sliver and never drop hearts or mana
            const summonedMult = m.isSummoned ? 0.15 : 1;
            // XP grows with the zone level (levelScale) on top of the monster's power, so higher bands pay more per clear
            const zoneXp = m.spawnSpec?.levelScale || 1;
            const xpVal = Math.round(
              (m.kind === 'skeleton' || m.kind === 'summoner' ? 18 : m.kind === 'cultist' ? 17 : 12) *
                scale *
                zoneXp *
                eliteBonus *
                summonedMult
            );
            const coinVal = Math.round(
              (m.kind === 'skeleton' || m.kind === 'summoner' ? 14 : 10) * scale * eliteBonus * summonedMult
            );
            manager.spawnPickup('xp', m.wx - 4, m.wz, xpVal, ctx);
            manager.spawnPickup('coin', m.wx + 4, m.wz + 2, coinVal, ctx);
            const dropRoll = m.isSummoned ? 1 : Math.random();
            if (dropRoll < 0.22) {
              manager.spawnPickup('heart', m.wx, m.wz - 4, 22, ctx);
            } else if (dropRoll < 0.44) {
              manager.spawnPickup('mana', m.wx, m.wz - 4, 22, ctx);
            }

            if (m.isElite) {
              manager.spawnGearDrop(m.wx - 8, m.wz + 4, 'rare+', ctx, player?.id);
              manager.spawnCoreDrop(m.wx + 8, m.wz + 4, 1, ctx);
              manager.spawnMaterialDrop(
                m.wx,
                m.wz - 6,
                resolveMonsterMaterialDrop(m, ctx, manager),
                Math.random() < 0.5 ? 2 : 1,
                ctx
              );
            } else if (!m.isSummoned) {
              if (Math.random() < 0.35) {
                manager.spawnMaterialDrop(
                  m.wx - 5,
                  m.wz + 6,
                  resolveMonsterMaterialDrop(m, ctx, manager),
                  1,
                  ctx
                );
              }
              if (Math.random() < 0.18 + manager.getTorment(ctx) * 0.06) {
                manager.spawnGearDrop(m.wx, m.wz + 5, null, ctx, player?.id);
              }
            }

            advanceQuests(
              player,
              'kill',
              {
                kind: m.kind,
                name: m.name,
                isBoss: false,
                isOverworld: manager.mode === 'overworld',
                sceneId: scene?.id || manager.mode,
              },
              ctx
            );

            if (manager.mode === 'overworld' && !m.isSummoned && !m.eventId && m.spawnId && scene?._campCooldowns instanceof Map) {
              const respawnSec = m.spawnSpec?.campRespawnSec > 0 ? m.spawnSpec.campRespawnSec : 38.0;
              scene._campCooldowns.set(m.spawnId, respawnSec);
            }
            if (manager.mode === 'dungeon' && m.isVanguard && scene) {
              scene._killedVanguardIds?.add?.(m.spawnId || m.id);
            }
          }
          manager.monsters.splice(i, 1);
          continue;
        }

        // Training Dummy update
        if (m.kind === 'dummy') {
          m.targetObj?.step(dt);
          m.outOfCombatTimer += dt;
          if (m.outOfCombatTimer >= 4.0 && m.hp < m.maxHp) {
            m.hp = Math.min(m.maxHp, m.hp + 45 * dt);
            if (m.hp >= m.maxHp) {
              m.showHpBar = false;
            }
          }
          const activeSkin = m.statusesMap?.frozen
            ? 'ice'
            : m.statusesMap?.burning
              ? 'char'
              : m.skinTimer > 0 && m.skin
                ? m.skin
                : null;
          m.skin = activeSkin;
          m.skinAlpha = activeSkin ? 0.65 : 0;
          if (m.targetObj) {
            m.targetObj.skin = activeSkin;
          }
          continue;
        }

        // Status control check
        const frozenSolid = Boolean(m.statusesMap?.frozen && m.statusesMap.frozen.solidTimer > 0);
        const chilledSlow = Boolean(m.statusesMap?.frozen && m.statusesMap.frozen.solidTimer <= 0);
        const stunned = Boolean(m.statusesMap?.stunned) || m.staggeredTimer > 0;

        if (frozenSolid || stunned) {
          m.telegraph = null;
          m.attackState = null;
        }

        // Knockback velocity integration
        if (Math.abs(m.vx) > 0.5 || Math.abs(m.vz) > 0.5) {
          m.wx += m.vx * dt;
          m.wz += m.vz * dt;
          const decay = Math.exp(-9 * dt);
          m.vx *= decay;
          m.vz *= decay;
        } else {
          m.vx = 0;
          m.vz = 0;
        }

        // AI & movement when not CC'd or hurt
        if (!frozenSolid && !stunned && m.hurtTimer <= 0) {
          let speedScale = chilledSlow ? 0.45 : 1.0;
          if (m.statusesMap?.cursed) speedScale *= 0.7;
          if ((m.graspingSlowTimer || 0) > 0) speedScale *= 0.6;
          updateMonsterAI(m, dt, speedScale, player, ctx, manager, zScale);
        }

        // Clamp inside active scene/arena
        const clamped = clampPosSafe(m.wx, m.wz, m.radius, ctx);
        m.wx = clamped.wx;
        m.wz = clamped.wz;

        // Visual skin / alpha
        if (frozenSolid) {
          m.alpha = m.statusesMap.frozen.solidTimer > 0.25 ? 0 : 1;
          m.skin = 'ice';
          m.skinAlpha = 0.7;
        } else {
          m.alpha = 1;
          if (m.flashTimer > 0) {
            m.skin = 'flash';
            m.skinAlpha = 0.85;
          } else if (m.staggeredTimer > 0) {
            m.skin = Math.floor(m.animClock * 12) % 2 === 0 ? 'ice' : null;
            m.skinAlpha = 0.55;
          } else if (chilledSlow) {
            m.skin = 'ice';
            m.skinAlpha = 0.45;
          } else if (m.skinTimer > 0 && m.skin) {
            m.skinAlpha = 0.55;
          } else {
            m.skin = null;
            m.skinAlpha = 0;
          }
        }

        // Update humanoid poses & critter sprites
        if (
          m.kind === 'skeleton' ||
          m.kind === 'cultist' ||
          m.kind === 'archer' ||
          m.kind === 'summoner' ||
          m.kind === 'mimic' ||
          m.isBoss
        ) {
          const mYaw = snapYaw(Number.isFinite(m.yaw) ? m.yaw : m.face < 0 ? Math.PI : 0);
          m.yaw = mYaw;
          if (frozenSolid) {
            m.pose = { ...computeEnemyIdlePose(m.kind, 0, 1), crouch: 2, face: 1, yaw: mYaw };
          } else if (stunned) {
            const daze = Math.sin(m.animClock * 5) * 3;
            m.pose = { ...STAND, face: 1, yaw: mYaw, lean: daze, hx: daze * 0.4, crouch: 4, sa: -1.1 };
          } else if (m.hurtTimer > 0) {
            const hp = poseAt(HURT_POSE_TRACK, Math.min(0.35, 0.24 - m.hurtTimer));
            m.pose = { ...hp, weapon: undefined, x: 0, y: 0, face: 1, yaw: mYaw };
          } else if (m.attackState?.pose) {
            m.pose = { ...m.attackState.pose, face: 1, yaw: mYaw };
          } else if (m.moving) {
            m.walkClock = (m.walkClock || 0) + dt * (chilledSlow ? 0.5 : 1);
            m.pose = { ...computeEnemyWalkPose(m.kind, m.walkClock, 1), face: 1, yaw: mYaw };
          } else {
            m.pose = { ...computeEnemyIdlePose(m.kind, m.animClock, 1), face: 1, yaw: mYaw };
          }
        } else if (m.kind === 'skull' && m.bodyFx) {
          m.bodyFx.options.flip = m.face < 0;
        } else if (m.kind === 'ghost' && m.ghostPhasing) {
          m.alpha = 0.42;
        }
      }

      // Soft monster-monster separation
      for (let i = 0; i < manager.monsters.length; i++) {
        const a = manager.monsters[i];
        if (a.kind === 'dummy') continue;
        for (let j = i + 1; j < manager.monsters.length; j++) {
          const b = manager.monsters[j];
          if (b.kind === 'dummy') continue;
          const dx = b.wx - a.wx;
          const dz = (b.wz - a.wz) * (zScale >= 0.9 ? 1.0 : 1.4);
          const minDist = (a.radius || 10) + (b.radius || 10) + 4;
          const d2 = dx * dx + dz * dz;
          if (d2 > 0 && d2 < minDist * minDist) {
            const d = Math.sqrt(d2);
            const push = (minDist - d) * 0.5;
            const nx = dx / d;
            const nz = (b.wz - a.wz) / d;
            a.wx -= nx * push;
            a.wz -= nz * push * 0.5;
            b.wx += nx * push;
            b.wz += nz * push * 0.5;
          }
        }
      }

      // Dungeon Vanguard clear -> unlock Boss Gate (respecting pending delayed vanguard waves)
      if (manager.mode === 'dungeon' && scene && !scene.vanguardCleared) {
        const remainingVanguard = manager.monsters.some((m) => m.isVanguard && m.hp > 0);
        const pendingVanguardWave = manager.timedEvents.some((ev) => ev.isVanguardWave);
        if (!remainingVanguard && !pendingVanguardWave) {
          scene.vanguardCleared = true;
          if (!scene.gateUnlocked) {
            scene.openGate?.(ctx);
          }
        }
      }

      // Portal animation & entry check (Arena Boss Wave mode only; Dungeon uses [E]/sceneManager)
      if (manager.mode === 'arena' && manager.portal && manager.portal.active) {
        manager.portal.fx?.update?.(dt);
        if (player && player.hp > 0) {
          const pd = Math.hypot(player.wx - manager.portal.wx, (player.wz - manager.portal.wz) / zScale);
          if (pd <= 36) {
            const nextBiomeId = manager.portal.nextBiomeId;
            const nextWave = manager.portal.nextWave;
            manager.portal = null;
            emitSfx(ctx, 'portal', player.wx, 0);
            if (ctx?.onEnterPortal) {
              ctx.onEnterPortal(nextBiomeId, nextWave);
            } else {
              ctx?.arena?.setBiome?.(nextBiomeId);
              manager.spawnWave(nextWave, ctx, player);
            }
            return;
          }
        }
      }

      // Boss Rush Gauntlet Progression (1 Warden -> 2 Arch-Lich -> 3 Tempest Overlord)
      if (manager.mode === 'boss_rush') {
        if (!manager.bossRushDone) {
          manager.bossRushElapsed += dt;
        }
        const aliveBosses = manager.monsters.filter((m) => m.kind !== 'dummy' && m.hp > 0).length;
        if (aliveBosses === 0 && !manager.bossRushDone) {
          if (manager.waveClearTimer <= 0 && !manager.waveClearedNotified) {
            manager.waveClearTimer = 1.45;
            manager.waveClearedNotified = true;
            if (manager.bossRushWave < 3) {
              ctx?.showBanner?.(`GAUNTLET STAGE ${manager.bossRushWave}/3 CLEARED!`, 1400);
            } else {
              manager.bossRushDone = true;
              if (scene) {
                scene.bossDefeated = true;
                if (scene.exitPortal) {
                  scene.exitPortal.active = true;
                  manager.portal = scene.exitPortal;
                }
              }
              if (player) {
                manager.spawnGearDrop(player.wx - 16, player.wz + 10, 'legendary', ctx, player.id);
                manager.spawnCoreDrop(player.wx + 16, player.wz + 10, 2, ctx);
              }
              emitSfx(ctx, 'victory', player?.wx ?? 560, 0);
              ctx?.showBanner?.(
                `BOSS RUSH CONQUERED IN ${manager.bossRushElapsed.toFixed(1)}S!`,
                2800
              );
              ctx?.onBossRushCleared?.(manager.bossRushElapsed);
            }
          } else if (manager.bossRushWave < 3) {
            manager.waveClearTimer -= dt;
            if (manager.waveClearTimer <= 0) {
              if (player && player.hp > 0) {
                player.hp = Math.min(player.maxHp, Math.round(player.hp + player.maxHp * 0.35));
                player.resource = Math.min(
                  player.maxResource,
                  Math.round(player.resource + player.maxResource * 0.5)
                );
              }
              manager.startBossRushWave(manager.bossRushWave + 1, ctx, player);
            }
          }
        }
        return;
      }

      // Wave clear / Portal / Draft callback handling (Arena mode only)
      if (manager.mode === 'arena') {
        const aliveHostiles = manager.monsters.filter((m) => m.kind !== 'dummy' && m.hp > 0).length;
        if (aliveHostiles === 0) {
          const wasBossWave = manager.wave % 3 === 0;
          if (manager.waveClearTimer <= 0 && !manager.waveClearedNotified) {
            manager.waveClearTimer = 1.65;
            ctx?.showBanner?.(`WAVE ${manager.wave} CLEARED!`, 1400);
          } else if (manager.waveClearTimer > 0) {
            manager.waveClearTimer -= dt;
            if (!manager.waveClearedNotified && manager.waveClearTimer <= 0.9) {
              manager.waveClearedNotified = true;
              if (wasBossWave && !manager.portal) {
                const nextWave = manager.wave + 1;
                const nextBiomeId = getBiomeForWave(nextWave);
                manager.portal = {
                  active: true,
                  wx: 1260,
                  wz: 220,
                  nextBiomeId,
                  nextWave,
                  fx: createFx(portalMod, {
                    x: 0,
                    y: 0,
                    palette: PAL.arcane,
                    width: 17,
                    height: 29,
                    seed: mSeed(),
                  }),
                };
                emitSfx(ctx, 'portal', 1260, 0);
                ctx?.showBanner?.(
                  `PORTAL TO ${(BIOMES[nextBiomeId]?.name || nextBiomeId).toUpperCase()}`,
                  2200
                );
              }
              ctx?.onWaveCleared?.(manager.wave, wasBossWave);
            }
            if (!wasBossWave && manager.waveClearTimer <= 0) {
              manager.spawnWave(manager.wave + 1, ctx, player);
              emitSfx(ctx, 'wave', player?.wx ?? 640, 0);
              ctx?.showBanner?.(`WAVE ${manager.wave}`, 1600);
            }
          }
        }
      }
    },
  };

  return manager;
}
export { getBiomeForWave } from './monsters/manager/waveDirector.js';
export { ELITE_AFFIXES, applyEliteAffix, applyTormentScaling } from './monsters/elites.js';
