import { PAL, clamp, createFx } from '../../../../vendor/pixelfx/src/core/index.js';
import * as blessedHammerMod from '../../../../vendor/pixelfx/src/fx/holy/blessed-hammer.js';
import * as consecrationMod from '../../../../vendor/pixelfx/src/fx/holy/consecration.js';
import { clampPosSafe, emitSfx, getCombatWorld, getZScale, seed, spawnFloatingText } from '../world.js';
import { applyDamageToMonster, hitDestructiblesInBox, hitMonstersInBox } from '../damage.js';

// ---- Paladin Attacks & Skills

export function spawnConsecrationZone(player, wx, wz, ctx) {
  const { worldFx } = getCombatWorld(ctx);
  const clamped = clampPosSafe(wx, wz, 18, ctx);
  const aoeRad = player.mods?.aoeRadiusMult || 1;
  const zoneRad = Math.round(108 * aoeRad);
  const consFx = createFx(consecrationMod, {
    x: 0,
    y: 0,
    radius: 78,
    light: 0.36,
    seed: seed(),
  });
  const origUpdate = consFx.update.bind(consFx);
  const origDone = consFx.done ? consFx.done.bind(consFx) : () => false;
  let age = 0;
  let pulseTimer = 0.08;
  let healAccum = 0;
  consFx.update = (dtStep) => {
    age += dtStep;
    origUpdate(dtStep);
    pulseTimer -= dtStep;
    if (pulseTimer <= 0 && age <= 2.65) {
      pulseTimer = 0.34;
      hitMonstersInBox(
        player,
        clamped.wx,
        clamped.wz,
        108,
        108 * 0.65,
        13,
        {
          critChance: 0.14,
          knockback: 0,
          element: 'heavy',
          isAoe: true,
          isSpell: true,
          allowUndeadBane: true,
          postureDmg: 9,
          palette: PAL.gold,
          silent: true,
        },
        ctx
      );
    }
    if (player && player.hp > 0 && age <= 2.7) {
      const zs = getZScale(ctx);
      const dist = Math.hypot(player.wx - clamped.wx, (player.wz - clamped.wz) / zs);
      if (dist <= zoneRad + (player.radius || 10)) {
        const missing = Math.max(0, player.maxHp - player.hp);
        const hAmt = 9 * dtStep;
        player.hp = Math.min(player.maxHp, player.hp + hAmt);
        healAccum += Math.min(missing, hAmt);
        if (healAccum >= 4.5) {
          const shown = Math.round(healAccum);
          healAccum = 0;
          spawnFloatingText(ctx, player.wx, player.wz, 22, `+${shown} HP`, false, PAL.gold);
        }
      }
    }
  };
  consFx.done = () => age >= 2.75 || Boolean(origDone());
  worldFx.push({ wx: clamped.wx, wz: clamped.wz, wy: 0, fx: consFx });
  emitSfx(ctx, 'consecration', clamped.wx, player.combo || 0);
  return consFx;
}

export function spawnBlessedHammers(player, aim, variant = 'base', ctx = {}) {
  const { projectiles } = getCombatWorld(ctx);
  const aoeRad = player.mods?.aoeRadiusMult || 1;
  const zs = getZScale(ctx);
  const count = variant === 'orbiting' ? 5 : 3;
  const duration = variant === 'orbiting' ? 2.6 : variant === 'radiant' ? 2.2 : 2.1;
  const maxRadius = (variant === 'orbiting' ? 210 : 165) * aoeRad;
  const damage = variant === 'orbiting' ? 24 : variant === 'radiant' ? 23 : 20;
  const postureDmg = variant === 'orbiting' ? 28 : 22;
  const radius = variant === 'orbiting' ? 18 : 14;
  const baseAngle = aim ? Math.atan2((aim.dirZ || 0), (aim.dirX ?? player.face)) : 0;
  let lastRadiantHealAt = -1;

  for (let i = 0; i < count; i++) {
    const startAngle = baseAngle + (i * Math.PI * 2) / count;
    const fx = createFx(blessedHammerMod, {
      x: 0,
      y: 0,
      light: 0.36,
      seed: seed(),
    });
    let centerWx = player.wx;
    let centerWz = player.wz;
    let age = 0;

    projectiles.push({
      owner: 'player',
      kind: variant === 'orbiting' ? 'orbiting-hammer' : 'blessed-hammer',
      pierce: true,
      ignoreWalls: true,
      ignoreBounds: true,
      hitInterval: 0.48,
      hitCooldowns: new Map(),
      wx: centerWx + Math.cos(startAngle) * 24,
      wz: centerWz + Math.sin(startAngle) * 24 * zs,
      wy: 18,
      vx: -Math.sin(startAngle) * 140,
      vz: Math.cos(startAngle) * 140 * zs,
      radius,
      shadowRadius: variant === 'orbiting' ? 9 : 7,
      traveled: 0,
      maxDist: 9999,
      fxList: [{ fx }],
      customUpdate(dtStep) {
        age += dtStep;
        if (age >= duration) return 'expire';
        const follow = 1 - Math.exp(-1.4 * dtStep);
        centerWx += (player.wx - centerWx) * follow;
        centerWz += (player.wz - centerWz) * follow;
        const frac = clamp(age / duration, 0, 1);
        const r = 24 + (maxRadius - 24) * frac;
        const spinRate = variant === 'orbiting' ? 5.6 : 4.8;
        const theta = startAngle + age * spinRate;
        const prevWx = this.wx;
        const prevWz = this.wz;
        this.wx = centerWx + Math.cos(theta) * r;
        this.wz = centerWz + Math.sin(theta) * r * zs;
        this.vx = (this.wx - prevWx) / Math.max(0.001, dtStep);
        this.vz = (this.wz - prevWz) / Math.max(0.001, dtStep);
        return null;
      },
      onHit(target, c) {
        if (target && (target.kind === 'barrel' || target.kind === 'crate' || target.kind === 'mimic')) {
          hitDestructiblesInBox(
            this.wx,
            this.wz,
            16,
            14,
            damage,
            { player, fromWx: centerWx, fromWz: centerWz },
            c
          );
          return;
        }
        if (!target) return;
        const res = applyDamageToMonster(
          target,
          damage,
          {
            player,
            fromWx: centerWx,
            fromWz: centerWz,
            critChance: 0.15,
            knockback: 85,
            postureDmg,
            element: 'heavy',
            isAoe: true,
            palette: PAL.gold,
          },
          c
        );
        if (res.hit) {
          player.combo = (player.combo || 0) + 1;
          player.comboTimer = 3.2;
          c?.addHitstop?.(res.isCrit ? 0.05 : 0.02);
          c?.addShake?.(res.isCrit ? 1.0 : 0.5, 0.12);
          if (variant === 'radiant') {
            hitMonstersInBox(
              player,
              this.wx,
              this.wz,
              54,
              36,
              12,
              {
                critChance: 0.14,
                knockback: 55,
                element: 'heavy',
                isAoe: true,
                postureDmg: 9,
                palette: PAL.gold,
                noProc: true,
                silent: true,
              },
              c
            );
            if (age - lastRadiantHealAt >= 0.35 && player.hp > 0) {
              lastRadiantHealAt = age;
              const prevHp = player.hp;
              player.hp = Math.min(player.maxHp, player.hp + 5);
              const healed = Math.max(0, Math.round(player.hp - prevHp));
              if (healed > 0) {
                spawnFloatingText(c, player.wx, player.wz, 22, `+${healed} HP`, false, PAL.gold);
              }
            }
          }
        }
      },
    });
  }
  emitSfx(ctx, 'blessedHammer', player.wx, player.combo || 0);
}
