import { commitGearPixels, drawBackCloak, drawBuckler, drawPauldron, setGear, tintGearCol } from './gearCore.js';
import { GEAR } from '../palette.js';
import { drawBoneRibPauldron, drawClericHalo, drawHolyGreatbow, drawKiteShield, drawPaladinHalo, drawPhylacterySkull, drawQuiver, drawRecurveBow, drawSacredChaliceOrTome, drawWarlockSleeve } from './legacyHeroParts.js';
import { drawHandWeapon } from './handWeapon.js';

export function drawBackAttachments(frame, pose, joints, sx, sy, opts) {
  const kind = opts.attachment;
  if (!kind) return;
  const alpha = opts.alpha ?? 1;
  const skinInfo = opts._skinInfo;
  const vis = opts._vis;
  const aim3d = opts._aim3d;
  const stance = opts.weaponStance || 'hammer';
  const map = new Map();
  const cloakInFront = aim3d.fwdZ < -0.22;
  const frontVisible = aim3d.fwdZ >= -0.24;

  if (kind === 'knight') {
    if (!cloakInFront && vis?.capeTint) {
      drawBackCloak(
        map,
        joints,
        aim3d,
        tintGearCol(GEAR.shieldRed, vis.capeTint, 0.72),
        tintGearCol(GEAR.shieldRedD, vis.capeTint, 0.8),
        13,
        0
      );
    }
    const pHi = tintGearCol(GEAR.steelHi, vis?.helmTint, 0.45);
    const pMid = tintGearCol(GEAR.steelB, vis?.helmTint, 0.55);
    const pDark = tintGearCol(GEAR.steelD, vis?.helmTint, 0.6);
    for (const sh of [joints.shoulderN, joints.shoulderF]) {
      if (sh && sh[2] < joints.chest[2] - 0.5) drawPauldron(map, sh, pHi, pMid, pDark, aim3d);
    }
    if (opts.defending && !frontVisible) {
      const shX = joints.chest[0] + aim3d.fwdX * 6;
      const shY = joints.chest[1] + 2 + aim3d.fwdZ * 2.5;
      drawKiteShield(map, shX, shY, aim3d, vis?.capeTint, false);
    } else if (!opts.defending && joints.handF[2] < joints.chest[2] - 0.6) {
      drawKiteShield(map, joints.handF[0], joints.handF[1] + 1, aim3d, vis?.capeTint, false);
    }
  } else if (kind === 'paladin') {
    if (!cloakInFront) {
      const cloakMid = tintGearCol(GEAR.palCrimsonMid, vis?.capeTint, 0.68);
      const cloakDark = tintGearCol(GEAR.palCrimsonDark, vis?.capeTint, 0.74);
      drawBackCloak(map, joints, aim3d, cloakMid, cloakDark, 14, 1);
    }
    const goldHi = tintGearCol(GEAR.palHaloCore, vis?.helmTint, 0.45);
    const goldMid = tintGearCol(GEAR.palHaloMid, vis?.helmTint, 0.55);
    const goldDark = tintGearCol(GEAR.palHaloDark, vis?.helmTint, 0.6);
    for (const sh of [joints.shoulderN, joints.shoulderF]) {
      if (sh && sh[2] < joints.chest[2] - 0.5) drawPauldron(map, sh, goldHi, goldMid, goldDark, aim3d);
    }
    if (opts.defending && !frontVisible) {
      const shX = joints.chest[0] + aim3d.fwdX * 6;
      const shY = joints.chest[1] + 2 + aim3d.fwdZ * 2.5;
      drawKiteShield(map, shX, shY, aim3d, vis?.capeTint, true);
    } else if (stance === 'sword_shield' && !pose.two && !opts.defending && joints.handF[2] < joints.chest[2] - 0.6) {
      drawKiteShield(map, joints.handF[0], joints.handF[1] + 1, aim3d, vis?.capeTint, true);
    }
  } else if (kind === 'mage') {
    if (!cloakInFront) {
      const cloakMid = tintGearCol(GEAR.robeDark, vis?.capeTint, 0.65);
      const cloakDeep = tintGearCol(GEAR.robeDeep, vis?.capeTint, 0.72);
      drawBackCloak(map, joints, aim3d, cloakMid, cloakDeep, 14, 0);
    }
    if (joints.handF[2] < joints.chest[2] - 0.6) {
      drawWarlockSleeve(map, joints.elbowF, joints.handF, aim3d, true, vis);
    }
    if (joints.handN[2] < joints.chest[2] - 0.9) {
      drawWarlockSleeve(map, joints.elbowN, joints.handN, aim3d, true, vis);
    }
  } else if (kind === 'ranger') {
    if (!cloakInFront) {
      const cloakMid = tintGearCol(GEAR.rangerDark, vis?.capeTint, 0.65);
      const cloakDeep = tintGearCol(GEAR.rangerDeep, vis?.capeTint, 0.72);
      drawBackCloak(map, joints, aim3d, cloakMid, cloakDeep, 13, -1);
      drawQuiver(map, joints, aim3d);
    }
    if (!opts.defending && joints.handF[2] < joints.chest[2] - 0.6) {
      drawRecurveBow(frame, map, joints.handF, aim3d, vis, true, sx, sy);
    }
  } else if (kind === 'npc_commander') {
    if (!cloakInFront) {
      drawBackCloak(map, joints, aim3d, GEAR.cmdMid, GEAR.cmdDark, 14, 0);
    }
    for (const sh of [joints.shoulderN, joints.shoulderF]) {
      if (sh && sh[2] < joints.chest[2] - 0.5) drawPauldron(map, sh, GEAR.gold, GEAR.cmdHi, GEAR.cmdDark, aim3d);
    }
  } else if (kind === 'necromancer') {
    const necroStance = opts.weaponStance || 'scythe';
    const cloakHi = tintGearCol(GEAR.necroHi, vis?.capeTint, 0.45);
    const cloakMid = tintGearCol(GEAR.necroMid, vis?.capeTint, 0.55);
    const cloakDark = tintGearCol(GEAR.necroDark, vis?.capeTint, 0.62);
    const cloakRim = tintGearCol(GEAR.blightDark, vis?.capeTint, 0.35);
    if (!cloakInFront) {
      drawBackCloak(map, joints, aim3d, cloakMid, cloakDark, 15, 0, {
        hiCol: cloakHi,
        rimCol: cloakRim,
        ragged: true,
      });
    }
    for (const sh of [joints.shoulderN, joints.shoulderF]) {
      if (sh && sh[2] < joints.chest[2] - 0.5) drawBoneRibPauldron(map, sh, aim3d, vis);
    }
    if (opts.defending && !frontVisible) {
      const wx = joints.chest[0] + aim3d.fwdX * 6;
      const wy = joints.chest[1] + 2 + aim3d.fwdZ * 2.5;
      for (let dy = -4; dy <= 4; dy++) {
        for (let dx = -2; dx <= 2; dx++) {
          setGear(map, wx + dx, wy + dy, Math.abs(dx) === 2 ? GEAR.boneMid : GEAR.necroHi);
        }
      }
    } else if (!opts.defending && necroStance === 'staff' && joints.handF[2] < joints.chest[2] - 0.6) {
      drawPhylacterySkull(frame, map, joints.handF, opts.clock ?? 0, sx, sy, true, vis);
    }
  } else if (kind === 'cleric') {
    const clericStance = opts.weaponStance || 'holy_bow';
    const capeHi = tintGearCol(GEAR.azureHi, vis?.capeTint, 0.45);
    const capeMid = tintGearCol(GEAR.azureMid, vis?.capeTint, 0.55);
    const capeDark = tintGearCol(GEAR.azureDark, vis?.capeTint, 0.62);
    const goldTrim = tintGearCol(GEAR.palHaloMid, vis?.helmTint, 0.45);
    if (!cloakInFront) {
      drawBackCloak(map, joints, aim3d, capeMid, capeDark, 15, 1, {
        hiCol: capeHi,
        rimCol: goldTrim,
      });
    }
    const gHi = tintGearCol(GEAR.palHaloCore, vis?.helmTint, 0.42);
    const gMid = tintGearCol(GEAR.palHaloMid, vis?.helmTint, 0.48);
    for (const sh of [joints.shoulderN, joints.shoulderF]) {
      if (sh && sh[2] < joints.chest[2] - 0.5) drawPauldron(map, sh, gHi, gMid, capeMid, aim3d);
    }
    if (!opts.defending && joints.handF[2] < joints.chest[2] - 0.6) {
      if (clericStance === 'holy_bow') {
        drawHolyGreatbow(frame, map, joints.handF, aim3d, true, sx, sy, opts.clock ?? 0, vis);
      } else {
        drawSacredChaliceOrTome(frame, map, joints.handF, aim3d, true, sx, sy, vis);
      }
    }
  } else if (kind === 'axe' && joints.handF[2] < joints.chest[2] - 0.6) {
    drawBuckler(map, joints.handF[0], joints.handF[1]);
  }

  if (!pose.weapon && joints.handN[2] < joints.chest[2] - 0.9) {
    drawHandWeapon(frame, map, kind, pose, joints, sx, sy, aim3d, true, vis, opts);
  }
  if (map.size > 0) commitGearPixels(frame, map, sx, sy, alpha, skinInfo);

  if (kind === 'paladin') {
    drawPaladinHalo(frame, joints, sx, sy, aim3d, alpha, skinInfo, vis);
  } else if (kind === 'cleric') {
    drawClericHalo(frame, joints, sx, sy, aim3d, alpha, skinInfo, opts.clock ?? 0, vis);
  }
}
