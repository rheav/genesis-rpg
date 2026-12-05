import { commitGearPixels, drawBackCloak, drawBuckler, drawPauldron, setGear, tintGearCol } from './gearCore.js';
import { GEAR } from '../palette.js';
import { drawKiteShield } from './legacyHeroParts.js';
import { addGlow, putPixel } from '../pixel.js';
import { drawPaladinFrontGear, drawRangerGear, drawWarlockRobeAndGear } from './legacyHeroFrontA.js';
import { drawClericFrontGear, drawNecroFrontGear } from './legacyHeroFrontB.js';
import { drawNpcFrontGear } from './npcGear.js';
import { drawHandWeapon } from './handWeapon.js';

export function drawFrontAttachments(frame, pose, joints, sx, sy, opts) {
  const kind = opts.attachment;
  if (!kind) return;
  const alpha = opts.alpha ?? 1;
  const skinInfo = opts._skinInfo;
  const vis = opts._vis;
  const aim3d = opts._aim3d;
  const map = new Map();
  const frontVisible = aim3d.fwdZ >= -0.24;
  const cloakInFront = aim3d.fwdZ < -0.22;

  const hx = joints.head[0];
  const hy = joints.head[1];
  const cx = joints.crown[0];
  const cy = joints.crown[1];

  if (kind === 'knight') {
    if (cloakInFront && vis?.capeTint) {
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
    const phHi = tintGearCol(GEAR.steelHi, vis?.helmTint, 0.45);
    const phMid = tintGearCol(GEAR.steelB, vis?.helmTint, 0.55);
    const phDark = tintGearCol(GEAR.steelD, vis?.helmTint, 0.6);
    for (const sh of [joints.shoulderN, joints.shoulderF]) {
      if (sh && sh[2] >= joints.chest[2] - 0.5) drawPauldron(map, sh, phHi, phMid, phDark, aim3d);
    }

    const pHi = tintGearCol(GEAR.plumeHi, vis?.helmTint, 0.72);
    const pMid = tintGearCol(GEAR.plumeMid, vis?.helmTint, 0.72);
    const pDark = tintGearCol(GEAR.plumeDark, vis?.helmTint, 0.72);
    setGear(map, cx, cy - 1, tintGearCol(GEAR.gold, vis?.helmTint, 0.55));
    setGear(map, cx - aim3d.fwdX, cy - 2, pHi);
    setGear(map, cx, cy - 2, pHi);
    setGear(map, cx - aim3d.fwdX * 2, cy - 2, pMid);
    setGear(map, cx - aim3d.fwdX * 3, cy - 1, pMid);
    setGear(map, cx - aim3d.fwdX * 4, cy + (cloakInFront ? 1 : 0), pDark);
    setGear(map, cx - aim3d.fwdX * 4, cy + (cloakInFront ? 2 : 1), pDark);
    if (frontVisible) {
      if (Math.abs(aim3d.fwdX) < 0.45 && aim3d.fwdZ > 0.4) {
        for (let dx = -1; dx <= 1; dx++) {
          setGear(map, hx + dx, hy, GEAR.ink);
          setGear(map, hx + dx, hy - 1, dx === 0 ? GEAR.steelHi : tintGearCol(GEAR.gold, vis?.helmTint, 0.5));
        }
      } else {
        setGear(map, hx + aim3d.fwdX * 2, hy, GEAR.ink);
        setGear(map, hx + aim3d.fwdX * 1.1, hy, GEAR.ink);
        setGear(map, hx + aim3d.fwdX * 1.1, hy - 1, tintGearCol(GEAR.gold, vis?.helmTint, 0.5));
        setGear(map, hx + aim3d.fwdX * 2, hy - 1, GEAR.steelHi);
      }
    } else {
      for (let dx = -2; dx <= 2; dx++) {
        setGear(map, hx + dx, hy, GEAR.steelB);
        setGear(map, hx + dx, hy + 1, GEAR.steelD);
      }
    }
    const defFront = opts.defending && frontVisible;
    const armFront = !opts.defending && joints.handF[2] >= joints.chest[2] - 0.6;
    if (defFront || armFront) {
      const shX = opts.defending ? joints.chest[0] + aim3d.fwdX * 6 : joints.handF[0];
      const shY = opts.defending ? joints.chest[1] + 2 + aim3d.fwdZ * 2.5 : joints.handF[1] + 1;
      drawKiteShield(map, shX, shY, aim3d, vis?.capeTint, false);
      if (opts.defending) addGlow(frame, sx + shX, sy + shY, 13, GEAR.gold & 0xffffff, 0.25);
    }
  } else if (kind === 'paladin') {
    drawPaladinFrontGear(frame, map, pose, joints, sx, sy, aim3d, opts);
  } else if (kind === 'necromancer') {
    drawNecroFrontGear(frame, map, pose, joints, sx, sy, aim3d, opts);
  } else if (kind === 'cleric') {
    drawClericFrontGear(frame, map, pose, joints, sx, sy, aim3d, opts);
  } else if (kind === 'mage') {
    drawWarlockRobeAndGear(frame, map, pose, joints, sx, sy, aim3d, opts);
  } else if (kind === 'ranger') {
    drawRangerGear(frame, map, joints, sx, sy, aim3d, opts);
  } else if (kind === 'npc_blacksmith' || kind === 'npc_alchemist' || kind === 'npc_commander') {
    drawNpcFrontGear(frame, map, kind, joints, sx, sy, aim3d);
  } else if (kind === 'axe') {
    for (const side of [-1, 1]) {
      setGear(map, cx + side * 2, cy, GEAR.boneDark);
      setGear(map, cx + side * 3, cy - 1, GEAR.boneMid);
      setGear(map, cx + side * 3, cy - 2, GEAR.boneHi);
    }
    if (frontVisible) {
      if (Math.abs(aim3d.fwdX) < 0.45 && aim3d.fwdZ > 0.4) {
        putPixel(frame, sx + Math.round(hx - 1.2 + aim3d.fwdX * 0.8), sy + Math.round(hy), GEAR.plumeHi, alpha, skinInfo, true);
        putPixel(frame, sx + Math.round(hx + 1.2 + aim3d.fwdX * 0.8), sy + Math.round(hy), GEAR.plumeHi, alpha, skinInfo, true);
      } else {
        putPixel(frame, sx + Math.round(hx + aim3d.fwdX * 2), sy + Math.round(hy), GEAR.plumeHi, alpha, skinInfo, true);
      }
    }
    if (joints.handF[2] >= joints.chest[2] - 0.6) {
      drawBuckler(map, joints.handF[0], joints.handF[1]);
    }
  } else if (kind === 'staff') {
    for (let dx = -4; dx <= 4; dx++) {
      setGear(map, hx + dx, cy + 1, Math.abs(dx) > 2 ? GEAR.cowlDark : GEAR.cowlMid);
    }
    for (let row = 0; row <= 4; row++) {
      const w = Math.max(0, 3 - Math.floor(row * 0.65));
      const tilt = -aim3d.fwdX * (row > 1 ? row * 0.65 : 0);
      for (let dx = -w; dx <= w; dx++) {
        setGear(map, cx + dx + tilt, cy - row, dx <= 0 ? GEAR.cowlHi : GEAR.cowlDark);
      }
    }
    if (frontVisible) {
      if (Math.abs(aim3d.fwdX) < 0.45 && aim3d.fwdZ > 0.4) {
        putPixel(frame, sx + Math.round(hx - 1.1 + aim3d.fwdX * 0.8), sy + Math.round(hy), GEAR.emberHi, alpha, skinInfo, true);
        putPixel(frame, sx + Math.round(hx + 1.1 + aim3d.fwdX * 0.8), sy + Math.round(hy), GEAR.emberHi, alpha, skinInfo, true);
        addGlow(frame, sx + hx, sy + hy, 5, GEAR.emberMid & 0xffffff, 0.35);
      } else {
        putPixel(frame, sx + Math.round(hx + aim3d.fwdX * 2), sy + Math.round(hy), GEAR.emberHi, alpha, skinInfo, true);
        addGlow(frame, sx + hx + aim3d.fwdX * 2, sy + hy, 5, GEAR.emberMid & 0xffffff, 0.35);
      }
    }
  }

  if (!pose.weapon && joints.handN[2] >= joints.chest[2] - 0.9) {
    drawHandWeapon(frame, map, kind, pose, joints, sx, sy, aim3d, false, vis, opts);
  } else if (kind === 'mage' && pose.weapon) {
    const glowCol = vis?.weaponTint ? (vis.weaponTint & 0xffffff) : (vis?.elemAura?.glow ?? (GEAR.crystBright & 0xffffff));
    addGlow(frame, sx + joints.handN[0], sy + joints.handN[1], 10, glowCol, 0.4);
  } else if (kind === 'paladin' && pose.weapon) {
    const glowCol = vis?.weaponTint ? (vis.weaponTint & 0xffffff) : (GEAR.palCoreMid & 0xffffff);
    addGlow(frame, sx + joints.handN[0], sy + joints.handN[1], 14, glowCol, 0.42);
    addGlow(frame, sx + joints.handN[0], sy + joints.handN[1], 10, GEAR.palHaloMid & 0xffffff, 0.28);
  }

  if (map.size > 0) commitGearPixels(frame, map, sx, sy, alpha, skinInfo);
}
