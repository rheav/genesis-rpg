import { createFx, READY, PAL, clamp } from '../../../../vendor/pixelfx/src/core/index.js';
import * as poofMod from '../../../../vendor/pixelfx/src/fx/spawn/poof.js';
import { clampPosSafe, emitSfx } from '../../skills.js';
import { Z_SCALE } from '../../../engine/camera.js';
import { mSeed } from '../ids.js';
import { steerMonsterYaw, steerMonsterYawToAngle, stepChaseWithSlide } from '../steering.js';
import {
  monsterHasAffix,
  dealMonsterDamage,
  executeSkeletonCleave,
  executeArcherShot,
  executeSummonerSpell,
  executeSlimeSplat,
  executeCultistSpell,
} from './attacks.js';
import { executeBossPattern } from './bossPatterns.js';
import { aiSkull, aiGhost, aiSlime, aiSkeletonOrMimic, aiArcher, aiSummoner, aiCultist, aiBoss } from './behaviours.js';

export function updateMonsterAI(m, dt, speedScale, player, ctx, manager, zScale = Z_SCALE) {
  const zMoveRatio = zScale >= 0.9 ? 1.0 : 0.78;

  // Handle Overworld Return-Home Leashing & Healing
  if (m.returningHome && m.homeWx !== undefined) {
    m.telegraph = null;
    m.attackState = null;
    m.moving = false;
    const hdx = m.homeWx - m.wx;
    const hdz = m.homeWz - m.wz;
    const distHome = Math.hypot(hdx, hdz / zScale);
    // a wall can still block the slide: after 2 s without getting closer it blinks home instead of
    // healing there forever (returnTimer counts the time since the last real progress)
    if (distHome < (m.returnBest ?? Infinity) - 1) {
      m.returnBest = distHome;
      m.returnTimer = 0;
    } else {
      m.returnTimer = (m.returnTimer || 0) + dt;
    }
    if (distHome > 20 && m.returnTimer > 2) {
      m.wx = m.homeWx;
      m.wz = m.homeWz;
      manager.worldFx.push({ wx: m.wx, wz: m.wz + 1, wy: 0, fx: createFx(poofMod, { x: 0, y: 0, palette: PAL.shadow, seed: mSeed() }) });
    } else if (distHome > 20) {
      steerMonsterYaw(m, hdx, hdz, dt, zScale, 12);
      const homeSpeed = m.speed * 1.35 * speedScale;
      m.moving = stepChaseWithSlide(m, m.homeWx, m.homeWz, homeSpeed, homeSpeed * zMoveRatio, dt, ctx);
      // no regen while the player is still hitting it
      if ((m.lastHitAge ?? 99) > 2) m.hp = Math.min(m.maxHp, m.hp + m.maxHp * 0.14 * dt);
      return;
    }
    m.returningHome = false;
    m.returnTimer = 0;
    m.returnBest = undefined;
    m.aggroed = false;
    m.hp = m.maxHp;
    m.posture = 0;
    m.lastHitAge = 99;
    return;
  }

  // Handle Aggro & Camp Patrol in Overworld/Dungeon
  if (manager.mode !== 'arena') {
    const scene = manager.activeScene;
    const homeDist =
      m.homeWx !== undefined ? Math.hypot(m.wx - m.homeWx, (m.wz - m.homeWz) / zScale) : 0;

    if (m.isBoss && manager.mode === 'dungeon' && scene && !scene.gateUnlocked && m.lastHitAge > 5) {
      m.moving = false;
      return;
    }

    const distToPlayer =
      player && player.hp > 0 ? Math.hypot(player.wx - m.wx, (player.wz - m.wz) / zScale) : Infinity;

    // Aggro activation
    if (!m.aggroed) {
      const triggeredByHit = m.lastHitAge < 3.0;
      const triggeredByProximity =
        player && player.hp > 0 && distToPlayer <= (m.aggroRadius || 155);
      if (triggeredByHit || triggeredByProximity) {
        m.aggroed = true;
        if (m.isBoss && !m._bossAnnounced) {
          m._bossAnnounced = true;
          manager.markTarget(m);
          emitSfx(ctx, 'bossIntro', m.wx, 0);
          ctx?.showBanner?.(`BOSS: ${m.name.toUpperCase()}`, 2000);
        }
        // Alert camp allies nearby
        if (m.campId) {
          for (const ally of manager.monsters) {
            if (!ally || ally.id === m.id || ally.aggroed || ally.returningHome) continue;
            if (ally.campId === m.campId && Math.hypot(ally.wx - m.wx, ally.wz - m.wz) <= 135) {
              ally.aggroed = true;
            }
          }
        }
      } else if (m.homeWx !== undefined && !m.isBoss) {
        // Gentle camp patrol around (homeWx, homeWz)
        m.moving = false;
        if (!m.patrolTarget) {
          m.patrolWait = (m.patrolWait || 0) - dt;
          if (m.patrolWait <= 0) {
            const ang = Math.random() * Math.PI * 2;
            const rad = 18 + Math.random() * 24;
            m.patrolTarget = clampPosSafe(
              m.homeWx + Math.cos(ang) * rad,
              m.homeWz + Math.sin(ang) * rad * 0.85,
              m.radius || 10,
              ctx
            );
            m.patrolWait = 1.4 + Math.random() * 1.8;
          }
        } else {
          const pdx = m.patrolTarget.wx - m.wx;
          const pdz = m.patrolTarget.wz - m.wz;
          const pd = Math.hypot(pdx, pdz);
          if (pd <= 6) {
            m.patrolTarget = null;
          } else {
            steerMonsterYaw(m, pdx, pdz, dt, zScale, 10);
            m.wx += (pdx / pd) * m.speed * 0.42 * speedScale * dt;
            m.wz += (pdz / pd) * m.speed * 0.42 * speedScale * dt;
            m.moving = true;
          }
        }
        return;
      } else {
        m.moving = false;
        return;
      }
    }

    // Overworld Leash Disengage
    if (manager.mode === 'overworld' && m.leashRadius > 0 && homeDist > m.leashRadius) {
      m.aggroed = false;
      m.returningHome = true;
      m.telegraph = null;
      m.attackState = null;
      return;
    }

    if (!player || player.hp <= 0) {
      if (m.homeWx !== undefined && !m.isBoss) {
        m.aggroed = false;
        m.returningHome = true;
        m.telegraph = null;
        m.attackState = null;
      }
      return;
    }
  } else if (!player || player.hp <= 0) {
    return;
  }

  const dx = player.wx - m.wx;
  const dz = player.wz - m.wz;
  m.moving = false;

  if (m.attackState) {
    const st = m.attackState;
    st.elapsed += dt;

    if (st.phase === 'telegraph') {
      const progress = clamp(st.elapsed / st.duration, 0, 1);
      if (m.telegraph) m.telegraph.progress = progress;
      if (Number.isFinite(st.yawAngle)) {
        steerMonsterYawToAngle(m, st.yawAngle, dt, 14);
      } else {
        steerMonsterYaw(m, dx, dz, dt, zScale, 9);
      }

      if (m.kind === 'skeleton' || m.kind === 'warden' || m.kind === 'overlord' || m.kind === 'mimic') {
        const raise = Math.min(1, progress * 1.4);
        m.attackState.pose = {
          ...READY,
          face: 1,
          yaw: m.yaw,
          crouch: 2 + raise * 2,
          lean: -3 * raise,
          fx: 10 - raise * 9,
          fy: -21 - raise * 20,
          bx: 9 - raise * 3,
          by: -22 - raise * 8,
          ffx: 8,
          ffy: -4,
          fbx: -8,
          fby: -4,
          sa: -0.8 - raise * 1.65,
        };
      } else if (m.kind === 'cultist' || m.kind === 'summoner' || m.kind === 'lich') {
        const up = Math.sin(progress * Math.PI * 0.5);
        m.attackState.pose = {
          ...READY,
          face: 1,
          yaw: m.yaw,
          crouch: 3,
          lean: -2 * up,
          fx: 9 - up * 3,
          fy: -22 - up * 17,
          bx: 5,
          by: -20 - up * 8,
          sa: -1.35 - up * 0.4,
        };
      } else if (m.kind === 'archer') {
        m.attackState.pose = {
          ...READY,
          face: 1,
          yaw: m.yaw,
          crouch: 3,
          lean: -1.5,
          fx: 12,
          fy: -23,
          bx: 3 - progress * 6,
          by: -23,
          sa: -1.1,
        };
      }

      if (st.elapsed >= st.duration) {
        m.telegraph = null;
        if (m.kind === 'skull' || m.kind === 'ghost') {
          st.phase = 'dash';
          st.elapsed = 0;
          st.duration = m.kind === 'ghost' ? 0.32 : 0.28;
          st.hitPlayer = false;
          if (m.kind === 'ghost') {
            m.ghostPhasing = true;
            emitSfx(ctx, 'ghost', m.wx, 0);
          }
        } else if (m.kind === 'skeleton' || m.kind === 'mimic') {
          executeSkeletonCleave(m, st, player, ctx);
          st.phase = 'recover';
          st.elapsed = 0;
          st.duration = m.kind === 'mimic' ? 0.52 : 0.62;
        } else if (m.kind === 'cultist') {
          executeCultistSpell(m, st, player, ctx, manager, zScale);
          st.phase = 'recover';
          st.elapsed = 0;
          st.duration = 0.66;
        } else if (m.kind === 'archer') {
          executeArcherShot(m, st, player, ctx, manager, zScale);
          st.phase = 'recover';
          st.elapsed = 0;
          st.duration = 0.58;
        } else if (m.kind === 'summoner') {
          executeSummonerSpell(m, st, player, ctx, manager, zScale);
          st.phase = 'recover';
          st.elapsed = 0;
          st.duration = 0.76;
        } else if (m.kind === 'slime') {
          executeSlimeSplat(m, st, player, ctx, zScale);
          st.phase = 'recover';
          st.elapsed = 0;
          st.duration = 0.62;
        } else if (m.isBoss) {
          executeBossPattern(m, st, player, ctx, manager, zScale);
          st.phase = 'recover';
          st.elapsed = 0;
          st.duration = m.enraged ? 0.55 : 0.74;
        }
      }
      return;
    }

    if (st.phase === 'dash') {
      const lungeSpeed = (m.kind === 'ghost' ? 225 : 200) * speedScale;
      if (m.kind === 'ghost' && Number.isFinite(st.dirX) && Number.isFinite(st.dirZ)) {
        m.wx += st.dirX * lungeSpeed * dt;
        m.wz += st.dirZ * lungeSpeed * 0.72 * dt;
      } else {
        m.wx += st.dir * lungeSpeed * dt;
      }
      if (!st.hitPlayer && player.hp > 0) {
        if (
          Math.abs(player.wx - m.wx) <= 22 &&
          Math.abs(player.wz - m.wz) <= 18 &&
          (player.wy || 0) < 28
        ) {
          st.hitPlayer = true;
          const dmg = Math.round((m.kind === 'ghost' ? 16 : 14) * (m.damageMult || 1));
          dealMonsterDamage(m, dmg, m.wx, m.wz, ctx, player);
        }
      }
      if (st.elapsed >= st.duration) {
        m.ghostPhasing = false;
        m.attackState = null;
        m.aiCooldown = monsterHasAffix(m, 'swift') ? 1.1 : 1.55;
      }
      return;
    }

    if (st.phase === 'recover') {
      if (m.kind === 'skeleton' || m.kind === 'warden' || m.kind === 'overlord' || m.kind === 'mimic') {
        m.attackState.pose = {
          ...READY,
          face: 1,
          yaw: m.yaw,
          crouch: 6,
          lean: 5,
          fx: 17,
          fy: -19,
          bx: -6,
          by: -22,
          ffx: 10,
          ffy: -4,
          fbx: -9,
          fby: -4,
          sa: 0.65,
        };
      } else {
        m.attackState.pose = {
          ...READY,
          face: 1,
          yaw: m.yaw,
          crouch: 4,
          lean: 4,
          fx: 17,
          fy: -22,
          bx: -4,
          by: -20,
          sa: -0.45,
        };
      }
      if (st.elapsed >= st.duration) {
        m.attackState = null;
        const swiftFactor = monsterHasAffix(m, 'swift') ? 0.75 : 1;
        if (m.isBoss) {
          m.aiCooldown = m.enraged ? 1.05 : 1.55;
        } else {
          const baseCd =
            m.kind === 'cultist' || m.kind === 'summoner'
              ? 2.0
              : m.kind === 'archer'
                ? 1.75
                : m.kind === 'mimic'
                  ? 1.2
                  : 1.48;
          m.aiCooldown = Number((baseCd * swiftFactor).toFixed(2));
        }
      }
      return;
    }
  }

  steerMonsterYaw(m, dx, dz, dt, zScale, 12);

  if (m.kind === 'skull') {
    aiSkull(m, dt, speedScale, player, ctx, manager, zScale, zMoveRatio, dx, dz);
    return;
  }

  if (m.kind === 'ghost') {
    aiGhost(m, dt, speedScale, player, ctx, manager, zScale, zMoveRatio, dx, dz);
    return;
  }

  if (m.kind === 'slime') {
    aiSlime(m, dt, speedScale, player, ctx, manager, zScale, zMoveRatio, dx, dz);
    return;
  }

  if (m.kind === 'skeleton' || m.kind === 'mimic') {
    aiSkeletonOrMimic(m, dt, speedScale, player, ctx, manager, zScale, zMoveRatio, dx, dz);
    return;
  }

  if (m.kind === 'archer') {
    aiArcher(m, dt, speedScale, player, ctx, manager, zScale, zMoveRatio, dx, dz);
    return;
  }

  if (m.kind === 'summoner') {
    aiSummoner(m, dt, speedScale, player, ctx, manager, zScale, zMoveRatio, dx, dz);
    return;
  }

  if (m.kind === 'cultist') {
    aiCultist(m, dt, speedScale, player, ctx, manager, zScale, zMoveRatio, dx, dz);
    return;
  }

  // ---- Boss AI (Obsidian Warden, Glacial Arch-Lich, Tempest Overlord)
  if (m.isBoss) {
    aiBoss(m, dt, speedScale, player, ctx, manager, zScale, zMoveRatio, dx, dz);
  }
}
