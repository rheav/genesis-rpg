import { createFx, PAL } from '../../../../vendor/pixelfx/src/core/index.js';
import * as darkExplosionMod from '../../../../vendor/pixelfx/src/fx/shadow/dark-explosion.js';
import * as poofMod from '../../../../vendor/pixelfx/src/fx/spawn/poof.js';
import * as hitSparkMod from '../../../../vendor/pixelfx/src/fx/impacts/hit-spark.js';
import * as portalMod from '../../../../vendor/pixelfx/src/fx/arcane/portal.js';
import { clampPosSafe, emitSfx, spawnWorldFx } from '../../skills.js';
import { mSeed } from '../ids.js';
import { makeDummy, makeGhost, makeSkull, makeSlime } from '../factories/critters.js';
import { makeArcher, makeCultist, makeSkeleton, makeSummoner } from '../factories/humanoids.js';
import { makeBoss, makeMimic } from '../factories/bosses.js';
import { applyEliteAffix, applyTormentScaling } from '../elites.js';

export function sceneSpawnMethods(manager) {
  return {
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
  };
}

export function updateWorldHazards(manager, dt, player, ctx, scene, zScale) {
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
}
