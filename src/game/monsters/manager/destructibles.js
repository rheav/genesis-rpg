import { PAL } from '../../../../vendor/pixelfx/src/core/index.js';
import * as poofMod from '../../../../vendor/pixelfx/src/fx/spawn/poof.js';
import * as hitSparkMod from '../../../../vendor/pixelfx/src/fx/impacts/hit-spark.js';
import * as barrelExplosionMod from '../../../../vendor/pixelfx/src/fx/explosions/barrel-explosion.js';
import { applyDamageToMonster, emitSfx, spawnWorldFx } from '../../skills.js';

export function destructibleMethods(manager) {
  return {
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
  };
}

export function updateDestructibles(manager, dt) {
  // Advance destructibles hit flash
  for (let i = manager.destructibles.length - 1; i >= 0; i--) {
    const d = manager.destructibles[i];
    if (d.flashTimer > 0) d.flashTimer = Math.max(0, d.flashTimer - dt);
  }
}
