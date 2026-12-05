import { createFx, PAL } from '../../../../vendor/pixelfx/src/core/index.js';
import * as darkExplosionMod from '../../../../vendor/pixelfx/src/fx/shadow/dark-explosion.js';
import * as poofMod from '../../../../vendor/pixelfx/src/fx/spawn/poof.js';
import * as portalMod from '../../../../vendor/pixelfx/src/fx/arcane/portal.js';
import { clampPosSafe, emitSfx, spawnWorldFx } from '../../skills.js';
import { BIOMES } from '../../../engine/arena.js';
import { mSeed, takeDestructibleId } from '../ids.js';
import { makeDummy, makeGhost, makeSkull, makeSlime } from '../factories/critters.js';
import { makeArcher, makeCultist, makeSkeleton, makeSummoner } from '../factories/humanoids.js';
import { makeBoss } from '../factories/bosses.js';
import { applyEliteAffix, applyTormentScaling } from '../elites.js';

export const BIOME_CYCLE = ['courtyard', 'crypt', 'sanctum'];

export function getBiomeForWave(wave = 1) {
  const idx = Math.floor((Math.max(1, Math.floor(wave)) - 1) / 3) % BIOME_CYCLE.length;
  return BIOME_CYCLE[idx];
}

export function chooseClearSpawn(baseWx, baseWz, radius, player, ctx) {
  let pos = clampPosSafe(baseWx, baseWz, radius, ctx);
  if (player) {
    const dx = pos.wx - player.wx;
    const dz = pos.wz - player.wz;
    if (Math.hypot(dx, dz) < 90) {
      const pushDir = pos.wx >= 720 ? -1 : 1;
      pos = clampPosSafe(pos.wx + pushDir * 110, pos.wz, radius, ctx);
    }
  }
  return pos;
}

export function waveMethods(manager) {
  return {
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
  };
}

export function updateWaveDirector(manager, dt, player, ctx, scene, zScale) {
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
}
