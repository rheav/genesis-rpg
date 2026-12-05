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

import * as chestOpenMod from '../../vendor/pixelfx/src/fx/pickups/chest-open.js';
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
import { advanceQuests } from './inventory.js';
import { mSeed } from './monsters/ids.js';
import { updateMonsterStatuses } from './monsters/statuses.js';
import { computeEnemyIdlePose, computeEnemyWalkPose } from './monsters/poses.js';
import { sceneSpawnMethods, updateWorldHazards } from './monsters/manager/sceneSpawns.js';
import { pickupMethods, resolveMonsterMaterialDrop, updatePickups } from './monsters/pickups.js';
import { destructibleMethods, updateDestructibles } from './monsters/manager/destructibles.js';
import { updateWaveDirector, waveMethods } from './monsters/manager/waveDirector.js';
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

      updateWorldHazards(manager, dt, player, ctx, scene, zScale);

      // Advance timed world events
      for (let i = manager.timedEvents.length - 1; i >= 0; i--) {
        const ev = manager.timedEvents[i];
        ev.timer -= dt;
        if (ev.timer <= 0) {
          manager.timedEvents.splice(i, 1);
          ev.fn(ctx);
        }
      }

      updateDestructibles(manager, dt);
      updatePickups(manager, dt, player, ctx, zScale);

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

      updateWaveDirector(manager, dt, player, ctx, scene, zScale);
    },
  };

  Object.assign(manager, pickupMethods(manager), sceneSpawnMethods(manager), waveMethods(manager), destructibleMethods(manager));
  return manager;
}
export { getBiomeForWave } from './monsters/manager/waveDirector.js';
export { ELITE_AFFIXES, applyEliteAffix, applyTormentScaling } from './monsters/elites.js';
