import { PAL } from '../../../../vendor/pixelfx/src/core/index.js';
import * as acidSplashMod from '../../../../vendor/pixelfx/src/fx/nature/acid-splash.js';
import * as smallExplosionMod from '../../../../vendor/pixelfx/src/fx/explosions/small-explosion.js';
import * as darkExplosionMod from '../../../../vendor/pixelfx/src/fx/shadow/dark-explosion.js';
import * as poofMod from '../../../../vendor/pixelfx/src/fx/spawn/poof.js';
import * as chestOpenMod from '../../../../vendor/pixelfx/src/fx/pickups/chest-open.js';
import { VOID_PAL, applyDamageToMonster, emitSfx, spawnFloatingText, spawnWorldFx } from '../../skills.js';
import { advanceQuests } from '../../inventory.js';
import { resolveMonsterMaterialDrop } from '../pickups.js';

export function handleMonsterDeath(manager, m, player, ctx, scene, zScale) {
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
}
