import { createFx, READY, PAL, clamp } from '../../../../vendor/pixelfx/src/core/index.js';
import * as poofMod from '../../../../vendor/pixelfx/src/fx/spawn/poof.js';
import { clampPosSafe, emitSfx } from '../../skills.js';
import { Z_SCALE } from '../../../engine/camera.js';
import { mSeed } from '../ids.js';
import { findChaseTarget, steerMonsterYaw, steerMonsterYawToAngle, stepChaseWithSlide } from '../steering.js';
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
    const chase = findChaseTarget(m, player, manager, player.wx - m.face * 56, player.wz);
    if (Math.hypot(chase.wx - m.wx, chase.wz - m.wz) > 8) {
      m.moving = stepChaseWithSlide(
        m,
        chase.wx,
        chase.wz,
        m.speed * speedScale,
        m.speed * zMoveRatio * speedScale,
        dt,
        ctx
      );
    }
    if (!chase.throughDoor && m.aiCooldown <= 0 && Math.abs(dx) <= 86 && Math.abs(dz) <= 22) {
      const dir = dx >= 0 ? 1 : -1;
      m.face = dir;
      m.attackState = { phase: 'telegraph', elapsed: 0, duration: 0.82, dir };
      m.telegraph = {
        kind: 'line',
        wx: m.wx,
        wz: m.wz,
        length: 76,
        width: 22,
        dir,
        progress: 0,
      };
    }
    return;
  }

  if (m.kind === 'ghost') {
    const chase = findChaseTarget(m, player, manager, player.wx - m.face * 64, player.wz);
    if (Math.hypot(chase.wx - m.wx, chase.wz - m.wz) > 10) {
      m.moving = stepChaseWithSlide(
        m,
        chase.wx,
        chase.wz,
        m.speed * speedScale,
        m.speed * zMoveRatio * speedScale,
        dt,
        ctx
      );
    }
    const dist = Math.hypot(dx, dz / zScale);
    if (!chase.throughDoor && m.aiCooldown <= 0 && dist <= 102) {
      const len = Math.hypot(dx, dz) || 1;
      m.attackState = {
        phase: 'telegraph',
        elapsed: 0,
        duration: 0.78,
        dir: dx >= 0 ? 1 : -1,
        dirX: dx / len,
        dirZ: dz / len,
      };
      m.telegraph = {
        kind: 'line',
        wx: m.wx,
        wz: m.wz,
        toWx: player.wx,
        toWz: player.wz,
        width: 18,
        progress: 0,
        color: '#a3b8e2',
      };
    }
    return;
  }

  if (m.kind === 'slime') {
    const chase = findChaseTarget(m, player, manager, player.wx, player.wz);
    if (Math.hypot(chase.wx - m.wx, chase.wz - m.wz) > 14) {
      m.moving = stepChaseWithSlide(
        m,
        chase.wx,
        chase.wz,
        m.speed * speedScale,
        m.speed * zMoveRatio * speedScale,
        dt,
        ctx
      );
    }
    if (!chase.throughDoor && m.aiCooldown <= 0 && Math.abs(dx) <= 62 && Math.abs(dz) <= 30) {
      const spot = clampPosSafe(player.wx, player.wz, 10, ctx);
      m.attackState = {
        phase: 'telegraph',
        elapsed: 0,
        duration: 0.84,
        targetWx: spot.wx,
        targetWz: spot.wz,
        radius: 42,
      };
      m.telegraph = {
        kind: 'circle',
        wx: spot.wx,
        wz: spot.wz,
        radius: 42,
        progress: 0,
        color: '#6aae1c',
      };
    }
    return;
  }

  if (m.kind === 'skeleton' || m.kind === 'mimic') {
    const chase = findChaseTarget(m, player, manager, player.wx - m.face * 36, player.wz);
    if (Math.hypot(chase.wx - m.wx, chase.wz - m.wz) > 7) {
      m.moving = stepChaseWithSlide(
        m,
        chase.wx,
        chase.wz,
        m.speed * speedScale,
        m.speed * zMoveRatio * speedScale,
        dt,
        ctx
      );
    }
    if (!chase.throughDoor && m.aiCooldown <= 0 && Math.abs(dx) <= 52 && Math.abs(dz) <= 24) {
      const dir = dx >= 0 ? 1 : -1;
      const yawAngle = steerMonsterYaw(m, dx, dz, 1, zScale, 99);
      const coneAngle = Math.atan2(dz, dx);
      m.attackState = {
        phase: 'telegraph',
        elapsed: 0,
        duration: m.kind === 'mimic' ? 0.78 : 0.92,
        dir,
        angle: coneAngle,
        yawAngle,
      };
      m.telegraph = {
        kind: 'cone',
        wx: m.wx,
        wz: m.wz,
        radius: 56,
        halfAngle: 0.68,
        angle: coneAngle,
        progress: 0,
      };
    }
    return;
  }

  if (m.kind === 'archer') {
    const chase = findChaseTarget(m, player, manager, player.wx, player.wz);
    if (chase.throughDoor) {
      m.moving = stepChaseWithSlide(
        m,
        chase.wx,
        chase.wz,
        m.speed * speedScale,
        m.speed * zMoveRatio * speedScale,
        dt,
        ctx
      );
      return;
    }

    const absDx = Math.abs(dx);
    const desiredDist = 178;
    let moveX = 0;
    let moveZ = 0;
    if (absDx < 88) moveX = -m.face;
    else if (absDx > 235) moveX = m.face;
    else if (Math.abs(absDx - desiredDist) > 20) moveX = absDx < desiredDist ? -m.face * 0.5 : m.face * 0.55;
    if (Math.abs(dz) > 26) moveZ = Math.sign(dz) * 0.75;
    const mag = Math.hypot(moveX, moveZ);
    if (mag > 0.1) {
      m.moving = stepChaseWithSlide(
        m,
        m.wx + (moveX / mag) * 42,
        m.wz + (moveZ / mag) * 42,
        m.speed * speedScale,
        m.speed * zMoveRatio * speedScale,
        dt,
        ctx
      );
    }

    if (m.aiCooldown <= 0 && absDx <= 300 && Math.abs(dz) <= 125) {
      m.attackState = {
        phase: 'telegraph',
        elapsed: 0,
        duration: 0.82,
        targetWx: player.wx,
        targetWz: player.wz,
      };
      m.telegraph = {
        kind: 'line',
        wx: m.wx,
        wz: m.wz,
        toWx: player.wx,
        toWz: player.wz,
        width: 10,
        progress: 0,
        color: '#a3e635',
      };
    }
    return;
  }

  if (m.kind === 'summoner') {
    const chase = findChaseTarget(m, player, manager, player.wx, player.wz);
    if (chase.throughDoor) {
      m.moving = stepChaseWithSlide(
        m,
        chase.wx,
        chase.wz,
        m.speed * speedScale,
        m.speed * zMoveRatio * speedScale,
        dt,
        ctx
      );
      return;
    }

    const absDx = Math.abs(dx);
    const desiredDist = 165;
    let moveX = 0;
    let moveZ = 0;
    if (absDx < 85) moveX = -m.face;
    else if (absDx > 220) moveX = m.face;
    if (Math.abs(dz) > 26) moveZ = Math.sign(dz) * 0.7;
    const mag = Math.hypot(moveX, moveZ);
    if (mag > 0.1) {
      m.moving = stepChaseWithSlide(
        m,
        m.wx + (moveX / mag) * 38,
        m.wz + (moveZ / mag) * 38,
        m.speed * speedScale,
        m.speed * zMoveRatio * speedScale,
        dt,
        ctx
      );
    }

    if (m.aiCooldown <= 0 && absDx <= 290 && Math.abs(dz) <= 115) {
      const aliveMinions = manager.monsters.filter((x) => x && x.hp > 0 && x.summonOwnerId === m.id).length;
      // At most 6 summons per summoner life, so it cannot feed an endless minion farm
      if (aliveMinions < 2 && (m.summonsLeft ?? 6) > 0) {
        const spot = clampPosSafe(m.wx + m.face * 44, m.wz + (Math.random() < 0.5 ? -18 : 18), 12, ctx);
        m.attackState = {
          phase: 'telegraph',
          spell: 'summon',
          elapsed: 0,
          duration: 0.96,
          targetWx: spot.wx,
          targetWz: spot.wz,
        };
        m.telegraph = {
          kind: 'circle',
          wx: spot.wx,
          wz: spot.wz,
          radius: 32,
          progress: 0,
          color: '#c084fc',
        };
      } else {
        m.attackState = {
          phase: 'telegraph',
          spell: 'void-bolt',
          elapsed: 0,
          duration: 0.82,
          targetWx: player.wx,
          targetWz: player.wz,
        };
        m.telegraph = {
          kind: 'line',
          wx: m.wx,
          wz: m.wz,
          toWx: player.wx,
          toWz: player.wz,
          width: 14,
          progress: 0,
          color: '#e879f9',
        };
      }
    }
    return;
  }

  if (m.kind === 'cultist') {
    const chase = findChaseTarget(m, player, manager, player.wx, player.wz);
    if (chase.throughDoor) {
      m.moving = stepChaseWithSlide(
        m,
        chase.wx,
        chase.wz,
        m.speed * speedScale,
        m.speed * zMoveRatio * speedScale,
        dt,
        ctx
      );
      return;
    }

    const absDx = Math.abs(dx);
    const desiredDist = 148;
    let moveX = 0;
    let moveZ = 0;
    if (absDx < 80) moveX = -m.face;
    else if (absDx > 195) moveX = m.face;
    else if (Math.abs(absDx - desiredDist) > 18) moveX = absDx < desiredDist ? -m.face * 0.45 : m.face * 0.6;
    if (Math.abs(dz) > 22) moveZ = Math.sign(dz) * 0.8;
    const mag = Math.hypot(moveX, moveZ);
    if (mag > 0.1) {
      m.moving = stepChaseWithSlide(
        m,
        m.wx + (moveX / mag) * 40,
        m.wz + (moveZ / mag) * 40,
        m.speed * speedScale,
        m.speed * zMoveRatio * speedScale,
        dt,
        ctx
      );
    }

    if (m.aiCooldown <= 0 && absDx <= 265 && Math.abs(dz) <= 85) {
      m.castToggle = (m.castToggle + 1) % 2;
      if (m.castToggle === 0) {
        const target = clampPosSafe(player.wx, player.wz, 8, ctx);
        m.attackState = {
          phase: 'telegraph',
          spell: 'void-circle',
          elapsed: 0,
          duration: 0.92,
          targetWx: target.wx,
          targetWz: target.wz,
        };
        m.telegraph = {
          kind: 'circle',
          wx: target.wx,
          wz: target.wz,
          radius: 38,
          progress: 0,
        };
      } else {
        m.attackState = {
          phase: 'telegraph',
          spell: 'fire-bolt',
          elapsed: 0,
          duration: 0.8,
          targetWx: player.wx,
          targetWz: player.wz,
        };
        m.telegraph = {
          kind: 'line',
          wx: m.wx,
          wz: m.wz,
          toWx: player.wx,
          toWz: player.wz,
          width: 14,
          progress: 0,
        };
      }
    }
    return;
  }

  // ---- Boss AI (Obsidian Warden, Glacial Arch-Lich, Tempest Overlord)
  if (m.isBoss) {
    const prefDist = m.bossType === 'lich' ? 140 : 48;
    const chase = findChaseTarget(m, player, manager, player.wx - m.face * prefDist, player.wz);
    if (Math.hypot(chase.wx - m.wx, chase.wz - m.wz) > 10) {
      m.moving = stepChaseWithSlide(
        m,
        chase.wx,
        chase.wz,
        m.speed * speedScale,
        m.speed * zMoveRatio * speedScale,
        dt,
        ctx
      );
    }

    const totalDist = Math.hypot(dx, dz / zScale);
    if (!chase.throughDoor && m.aiCooldown <= 0 && totalDist <= 310) {
      m.castToggle = (m.castToggle + 1) % 3;
      const haste = m.enraged ? 0.76 : 1.0;

      if (m.bossType !== 'lich' && m.castToggle === 0 && totalDist <= 105) {
        const angle = Math.atan2(dz, dx);
        const yawAngle = steerMonsterYaw(m, dx, dz, 1, zScale, 99);
        m.attackState = {
          phase: 'telegraph',
          pattern: 'sweeping-cone',
          elapsed: 0,
          duration: 0.92 * haste,
          angle,
          yawAngle,
          radius: 90,
        };
        m.telegraph = {
          kind: 'cone',
          wx: m.wx,
          wz: m.wz,
          radius: 90,
          halfAngle: 0.92,
          angle,
          progress: 0,
          color: m.enraged ? '#ff3a48' : undefined,
        };
      } else if (m.castToggle === 1 && totalDist <= 135) {
        const ringRad = m.bossType === 'overlord' ? 116 : 108;
        m.attackState = {
          phase: 'telegraph',
          pattern: 'expanding-ring',
          elapsed: 0,
          duration: 1.05 * haste,
          radius: ringRad,
        };
        m.telegraph = {
          kind: 'circle',
          wx: m.wx,
          wz: m.wz,
          radius: ringRad,
          progress: 0,
          color: m.bossType === 'lich' ? '#4ad4ff' : m.bossType === 'overlord' ? '#a67cff' : '#ff6830',
        };
      } else if (m.bossType === 'lich' && m.castToggle === 0) {
        const angle = Math.atan2(dz, dx);
        m.attackState = {
          phase: 'telegraph',
          pattern: 'frost-volley',
          elapsed: 0,
          duration: 0.9 * haste,
          angle,
          targetWx: player.wx,
          targetWz: player.wz,
        };
        m.telegraph = {
          kind: 'cone',
          wx: m.wx,
          wz: m.wz,
          radius: 170,
          halfAngle: 0.55,
          angle,
          progress: 0,
          color: '#5ae0ff',
        };
      } else {
        const target = clampPosSafe(player.wx, player.wz, 14, ctx);
        const pattern =
          m.bossType === 'overlord'
            ? 'storm-barrage'
            : m.bossType === 'lich'
              ? 'pillar-barrage'
              : 'meteor-barrage';
        m.attackState = {
          phase: 'telegraph',
          pattern,
          elapsed: 0,
          duration: 0.86 * haste,
          targetWx: target.wx,
          targetWz: target.wz,
        };
        m.telegraph = {
          kind: 'circle',
          wx: target.wx,
          wz: target.wz,
          radius: 56,
          progress: 0,
          color: m.bossType === 'lich' ? '#5ae0ff' : m.bossType === 'overlord' ? '#ffe052' : '#ff6428',
        };
      }
    }
  }
}
