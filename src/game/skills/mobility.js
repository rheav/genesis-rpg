import { PAL, STAND, createFx, poseAt } from '../../../vendor/pixelfx/src/core/index.js';
import * as blinkOutMod from '../../../vendor/pixelfx/src/fx/arcane/blink-out.js';
import * as blinkInMod from '../../../vendor/pixelfx/src/fx/arcane/blink-in.js';
import * as hitSparkMod from '../../../vendor/pixelfx/src/fx/impacts/hit-spark.js';
import * as poofMod from '../../../vendor/pixelfx/src/fx/spawn/poof.js';
import * as hasteMod from '../../../vendor/pixelfx/src/fx/status/haste.js';
import { DEFENSE_POSES, buildActorFromPose, cleanPose } from './actors.js';
import { applyStatusToMonster } from './status.js';
import { clampPosSafe, emitSfx, getCombatWorld, getZScale, seed, spawnFloatingText, spawnWorldFx, syncPlayerYawFromAim } from './world.js';

export function setPlayerSprint(player, active, ctx = null) {
  if (!player) return false;
  const next = Boolean(active);
  if (player.sprinting === next) return next;
  player.sprinting = next;
  if (!next && Array.isArray(player.fxList)) {
    for (const e of player.fxList) {
      if (e.tag === 'sprint-haste') e.fx?.stop?.();
    }
    player.fxList = player.fxList.filter((e) => e.tag !== 'sprint-haste');
  } else if (next && Array.isArray(player.fxList)) {
    const actor = buildActorFromPose(player.pose || STAND, player.paletteMap);
    const fx = createFx(hasteMod, { x: 0, y: 0, actor, light: 0.35, seed: seed() });
    player.fxList.push({ fx, tag: 'sprint-haste' });
    ctx?.playSfx?.('dash', { wx: player.wx });
  }
  return next;
}

export function tryStartBlink(player, input, ctx) {
  if (
    player.id === 'mage' ||
    player.id === 'ranger' ||
    player.id === 'necromancer' ||
    player.id === 'cleric'
  ) {
    // A skill wind-up cannot be blinked out of before its cancel window (same rule as guard below)
    if (
      player.action &&
      player.action.kind !== 'atk' &&
      player.action.elapsed < (player.action.cancelAt ?? Infinity)
    ) {
      return false;
    }
    const move = input?.getMoveVector?.() || { moveX: 0, moveZ: 0 };
    const moveMag = Math.hypot(move.moveX, move.moveZ);
    const mods = player.mods || {};
    const baseCost = player.id === 'necromancer' || player.id === 'cleric' ? 12 : 10;
    const blinkCost = Math.max(4, Math.round(baseCost * (mods.mobilityCostMult ?? 1)));
    const baseBlinkCd = player.id === 'necromancer' || player.id === 'cleric' ? 0.9 : 0.85;
    const blinkCd = Number(
      (baseBlinkCd * (mods.mobilityCdMult ?? 1) * (player.cooldownMult ?? 1)).toFixed(2)
    );
    if (moveMag > 0.15 && player.blinkCooldown <= 0 && player.resource >= blinkCost) {
      player.resource -= blinkCost;
      player.blinkCooldown = blinkCd;
      player.action = null;
      player.defending = false;
      player.invulnTimer = Math.max(player.invulnTimer, 0.44);
      const zs = getZScale(ctx);
      const dashYaw = syncPlayerYawFromAim(player, Math.atan2(move.moveZ * zs, move.moveX));
      const dist =
        player.id === 'ranger'
          ? 92
          : player.id === 'necromancer'
          ? 94
          : 96;
      const stepDx = (move.moveX / moveMag) * dist;
      const stepDz = (move.moveZ / moveMag) * dist * (zs >= 0.9 ? 1.0 : 0.72);
      const steps = 6;
      let curX = player.wx;
      let curZ = player.wz;
      const rad = player.radius || 10;
      const wallBlocked = ctx?.sceneManager?.isWallBlocked || ctx?.scene?.isWallBlocked;
      const cursePassed = new Set();

      if (player.id === 'ranger' || player.id === 'cleric') {
        // Minimal mobility departure (finish FX handles arrival cleanly)
      } else {
        const outPose = cleanPose(
          player.pose || DEFENSE_POSES[player.id] || DEFENSE_POSES.mage,
          1,
          dashYaw
        );
        const actorOut = buildActorFromPose(outPose, player.paletteMap);
        spawnWorldFx(ctx, blinkOutMod, player.wx, player.wz, 0, {
          actor: actorOut,
          flip: false,
          light: 0.36,
          ...(player.id === 'necromancer'
            ? { palette: ['#090412', '#1d0d36', '#3d196e', '#6c2cb8', '#b678ff', '#6ae696', '#d8ffeb', '#ffffff'] }
            : {}),
        });
      }

      const startWx = player.wx;
      const startWz = player.wz;
      for (let st = 1; st <= steps; st++) {
        const nx = startWx + (stepDx * st) / steps;
        const nz = startWz + (stepDz * st) / steps;
        if (typeof wallBlocked === 'function' && wallBlocked(nx, nz, rad)) {
          break;
        }
        const clampedStep = clampPosSafe(nx, nz, rad, ctx);
        curX = clampedStep.wx;
        curZ = clampedStep.wz;
        if (player.id === 'necromancer') {
          for (const m of getCombatWorld(ctx).monsters) {
            if (!m || m.hp <= 0 || cursePassed.has(m.id)) continue;
            if (Math.hypot(m.wx - curX, (m.wz - curZ) / zs) <= 62 + (m.radius || 10)) {
              cursePassed.add(m.id);
              applyStatusToMonster(m, 'cursed', 4.0, ctx);
              applyStatusToMonster(m, 'blighted', 3.5, ctx);
            }
          }
        }
        if ((player.id === 'ranger' || player.id === 'cleric') && (st === 3 || st === 6) && Array.isArray(player.ghosts) && player.ghosts.length < 2) {
          const defPose = DEFENSE_POSES[player.id] || DEFENSE_POSES.ranger;
          player.ghosts.push({
            pose: { ...defPose, weapon: undefined, face: 1, yaw: dashYaw },
            face: 1,
            yaw: dashYaw,
            wx: curX,
            wz: curZ,
            wy: 2,
            alpha: 0.35,
            life: 0.22,
            maxLife: 0.22,
            tint: player.id === 'cleric' ? '#ffd859' : '#1d4a34',
          });
        }
      }
      player.wx = curX;
      player.wz = curZ;

      if (player.id === 'ranger') {
        spawnWorldFx(ctx, poofMod, player.wx, player.wz, 4, { size: 0.65, light: 0.35 });
        emitSfx(ctx, 'blink', player.wx, player.combo || 0);
        ctx?.addShake?.(0.65, 0.1);
      } else if (player.id === 'cleric') {
        spawnWorldFx(ctx, hitSparkMod, player.wx, player.wz + 1, 16, { height: 14, light: 0.36, palette: PAL.gold });
        const prevHp = player.hp;
        player.hp = Math.min(player.maxHp, player.hp + 10);
        const healed = Math.max(0, Math.round(player.hp - prevHp));
        if (healed > 0) {
          spawnFloatingText(ctx, player.wx, player.wz, 24, `+${healed} HP`, false, '#ffe468');
        }
        emitSfx(ctx, 'holyChime', player.wx, player.combo || 0);
        ctx?.addShake?.(0.6, 0.1);
      } else {
        const landPose = { ...poseAt(blinkInMod.act.poses, 0.48), weapon: undefined, face: 1, yaw: dashYaw };
        const actorIn = buildActorFromPose(landPose, player.paletteMap);
        const blinkInFx = createFx(blinkInMod, {
          x: 0,
          y: 0,
          actor: actorIn,
          flip: false,
          light: 0.36,
          ...(player.id === 'necromancer'
            ? { palette: ['#090412', '#1d0d36', '#3d196e', '#6c2cb8', '#b678ff', '#6ae696', '#d8ffeb', '#ffffff'] }
            : {}),
        });
        blinkInFx.update(0.16);
        player.fxList.push({ fx: blinkInFx, tag: 'blink-in' });
        player.blinkHideTimer = 0.24;
        emitSfx(ctx, player.id === 'necromancer' ? 'curseHex' : 'blink', player.wx, player.combo || 0);
        ctx?.addShake?.(0.7, 0.1);
      }
      return true;
    }
  }
  return false;
}
