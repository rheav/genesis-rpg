import { PAL, createFx } from '../../../vendor/pixelfx/src/core/index.js';
import * as smallExplosionMod from '../../../vendor/pixelfx/src/fx/explosions/small-explosion.js';
import * as hitSparkMod from '../../../vendor/pixelfx/src/fx/impacts/hit-spark.js';
import { emitSfx, getCombatWorld, getZScale, seed, spawnFloatingText, spawnWorldFx } from './world.js';
import { makeProjectileAngle } from './aim.js';
import { applyDamageToMonster, hitDestructiblesInBox, hitMonstersInBox, spawnScorchedPool } from './damage.js';
import { applyStatusToMonster } from './status.js';
import { PLAGUE_PAL } from './palettes.js';

export function spawnMageProjectile(player, aim, cfg, ctx) {
  const { projectiles } = getCombatWorld(ctx);
  const aoeRad = player.mods?.aoeRadiusMult || 1;
  const isSpellProj = cfg.isSpell ?? (cfg.element === 'fire' || cfg.element === 'ice' || cfg.element === 'lightning');
  const dirX =
    Number.isFinite(aim?.dirX) && Number.isFinite(aim?.dirZ)
      ? aim.dirX
      : (() => {
          const dx = (aim?.wx ?? player.wx + player.face * 120) - player.wx;
          const dz = (aim?.wz ?? player.wz) - player.wz;
          const d = Math.hypot(dx, dz) || 1;
          return dx / d;
        })();
  const dirZ =
    Number.isFinite(aim?.dirX) && Number.isFinite(aim?.dirZ)
      ? aim.dirZ
      : (() => {
          const dx = (aim?.wx ?? player.wx + player.face * 120) - player.wx;
          const dz = (aim?.wz ?? player.wz) - player.wz;
          const d = Math.hypot(dx, dz) || 1;
          return dz / d;
        })();

  const startWx = player.wx + dirX * 14;
  const startWz = player.wz + dirZ * 10;

  const vx = dirX * cfg.speed;
  const vz = dirZ * cfg.speed;
  const { flip, angle } = makeProjectileAngle(vx, vz, getZScale(ctx));
  const fx = createFx(cfg.mod, {
    x: 0,
    y: 0,
    flip,
    angle,
    light: 0.38,
    seed: seed(),
    ...(cfg.modOpts || {}),
  });

  projectiles.push({
    owner: 'player',
    kind: cfg.kind,
    pierce: Boolean(cfg.pierce),
    wx: startWx,
    wz: startWz,
    wy: 22,
    vx,
    vz,
    radius: cfg.radius || 9,
    shadowRadius: 7,
    traveled: 0,
    maxDist: cfg.maxDist || 320,
    fxList: [{ fx }],
    onHit(target, c) {
      if (cfg.explosive) {
        spawnWorldFx(c, smallExplosionMod, this.wx, this.wz, 0, { size: 0.74 * aoeRad, light: 0.4 });
        const r = hitMonstersInBox(
          player,
          this.wx,
          this.wz,
          cfg.aoeRangeX || 58,
          cfg.aoeRangeZ || 38,
          cfg.damage,
          {
            critChance: cfg.critChance || 0.25,
            knockback: cfg.knockback || 130,
            status: cfg.status || null,
            statusDuration: cfg.statusDuration || 0,
            skin: 'char',
            palette: PAL.fire,
            element: cfg.element || 'fire',
            isAoe: true,
            isSpell: isSpellProj,
            postureDmg: 22,
          },
          c
        );
        if ((player.mods?.scorchedEarth || 0) > 0) {
          spawnScorchedPool(
            player,
            this.wx,
            this.wz,
            (cfg.aoeRangeX || 56) * aoeRad,
            player.mods.scorchedEarth,
            c
          );
        }
        emitSfx(c, 'explosion', this.wx, player.combo || 0);
        c?.addShake?.(1.7, 0.2);
        if (r.hits > 0) c?.addHitstop?.(0.085);
      } else if (target && (target.kind === 'barrel' || target.kind === 'crate' || target.kind === 'mimic')) {
        hitDestructiblesInBox(
          this.wx,
          this.wz,
          14,
          14,
          cfg.damage,
          { player, fromWx: player.wx, fromWz: player.wz },
          c
        );
        emitSfx(c, cfg.hitSfx || 'hit', this.wx, player.combo || 0);
      } else if (target) {
        const res = applyDamageToMonster(
          target,
          cfg.damage,
          {
            player,
            fromWx: this.wx - this.vx * 0.05,
            fromWz: this.wz - this.vz * 0.05,
            critChance: cfg.critChance ?? 0.12,
            knockback: cfg.knockback || 75,
            combo: (player.combo || 0) + 1,
            palette: cfg.palette || PAL.arcane,
            isSpell: isSpellProj,
            skipUpgradeScale: Boolean(cfg.skipUpgradeScale),
            noProc: Boolean(cfg.noProc),
            element: cfg.element || 'physical',
            status: cfg.status || null,
            statusDuration: cfg.statusDuration || 0,
            statusMaxStacks: cfg.statusMaxStacks || 0,
            postureDmg: cfg.postureDmg ?? 9,
          },
          c
        );
        if (res.hit) {
          player.combo = (player.combo || 0) + 1;
          player.comboTimer = 3.2;
          if (cfg.kind === 'skull-bolt') {
            if (target.hp > 0) {
              applyStatusToMonster(target, 'cursed', 4.0, c);
              if ((target.graspingSlowTimer || 0) > 0) {
                applyDamageToMonster(
                  target,
                  6,
                  {
                    player,
                    fromWx: this.wx,
                    fromWz: this.wz,
                    knockback: 0,
                    critChance: 0,
                    noProc: true,
                    silent: true,
                    isSpell: true,
                    palette: PLAGUE_PAL,
                  },
                  c
                );
              }
            }
          }
          if (cfg.manaRefundOnHit) {
            const prevRes = player.resource;
            player.resource = Math.min(player.maxResource, player.resource + cfg.manaRefundOnHit);
            const gained = Math.round(player.resource - prevRes);
            if (gained > 0 && cfg.resourceLabel) {
              spawnFloatingText(
                c,
                player.wx,
                player.wz,
                22,
                `+${gained} ${cfg.resourceLabel}`,
                false,
                cfg.resourceLabel === 'GRACE' ? '#ffe468' : '#b678ff'
              );
            }
          }
          c?.addHitstop?.(res.isCrit ? 0.06 : 0.025);
          c?.addShake?.(res.isCrit ? 1.1 : 0.5, 0.1);
        }
      } else {
        // Hit a wall or pillar
        spawnWorldFx(c, hitSparkMod, this.wx, this.wz, 0, {
          height: 20,
          palette: cfg.palette || PAL.arcane,
        });
      }
    },
  });
}
