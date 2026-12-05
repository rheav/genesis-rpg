import { PAL } from '../../../../vendor/pixelfx/src/core/index.js';
import * as smallExplosionMod from '../../../../vendor/pixelfx/src/fx/explosions/small-explosion.js';
import { getWorldBounds, resolveIncomingProjectileOnPlayer, spawnWorldFx } from '../../skills.js';

export function updateProjectiles(manager, dt, player, ctx, scene) {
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
}
