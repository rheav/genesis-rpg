import { clamp } from '../../../../vendor/pixelfx/src/core/index.js';
import { drawBackCloak, drawPauldron, setGear, tintGearCol } from './gearCore.js';
import { GEAR } from '../palette.js';
import { addGlow } from '../pixel.js';
import { drawKiteShield, drawQuiver, drawRecurveBow, drawWarlockSleeve } from './legacyHeroParts.js';

export function drawWarlockRobeAndGear(frame, map, pose, joints, sx, sy, aim3d, opts) {
  const vis = opts._vis;
  const robeHi = tintGearCol(GEAR.robeHi, vis?.capeTint, 0.52);
  const robeMid = tintGearCol(GEAR.robeMid, vis?.capeTint, 0.6);
  const robeDark = tintGearCol(GEAR.robeDark, vis?.capeTint, 0.65);
  const robeDeep = tintGearCol(GEAR.robeDeep, vis?.capeTint, 0.7);
  const hoodHi = tintGearCol(robeHi, vis?.helmTint, 0.58);
  const hoodMid = tintGearCol(robeMid, vis?.helmTint, 0.62);
  const hoodDark = tintGearCol(robeDark, vis?.helmTint, 0.65);
  const frontVisible = aim3d.fwdZ >= -0.24;
  const cloakInFront = aim3d.fwdZ < -0.22;

  const waistX = joints.waist[0];
  const waistY = joints.waist[1];
  const pelvisX = joints.pelvis[0];
  const ankleMidX = (joints.ankleN[0] + joints.ankleF[0]) * 0.5;
  const stride = clamp(joints.ankleN[0] - joints.ankleF[0], -8, 8);
  const hemY = Math.min(-2, Math.round(Math.max(joints.ankleN[1], joints.ankleF[1]) + 1));
  const topY = Math.round(waistY) - 1;
  const height = Math.max(10, hemY - topY);

  for (let py = topY; py <= hemY; py++) {
    const u = (py - topY) / height;
    const cx = waistX + (ankleMidX - waistX) * u * 0.45 + (pelvisX - waistX) * (1 - u) * 0.5;
    const hw = 4.2 + u * (3.2 + Math.abs(stride) * 0.22);
    const foldA = Math.round(cx - hw * 0.35 + stride * 0.1 * u);
    const foldB = Math.round(cx + hw * 0.28 + stride * 0.08 * u);
    for (let dx = -Math.ceil(hw); dx <= Math.ceil(hw); dx++) {
      const lx = Math.round(cx + dx);
      if (py === hemY && Math.abs(dx) > hw - 0.8) continue;
      let c;
      if (py >= hemY - 1) {
        c = dx < 0 ? robeMid : robeDeep;
      } else if (Math.abs(lx - foldA) <= 0.6 || Math.abs(lx - foldB) <= 0.6) {
        c = robeDeep;
      } else if (dx < -hw * 0.35) {
        c = robeHi;
      } else if (dx > hw * 0.45) {
        c = robeDark;
      } else {
        c = robeMid;
      }
      setGear(map, lx, py, c);
    }
  }
  const bootOff = Math.round(aim3d.fwdX * 1.3);
  setGear(map, joints.ankleN[0] + bootOff, hemY + 1, GEAR.beltMid);
  setGear(map, joints.ankleN[0] + bootOff * 2, hemY + 1, GEAR.beltDark);
  setGear(map, joints.ankleF[0] + bootOff, hemY + 1, GEAR.beltDark);

  const beltY = Math.round(waistY);
  for (let dx = -4; dx <= 4; dx++) {
    setGear(map, waistX + dx, beltY - 1, dx < 0 ? GEAR.beltHi : GEAR.beltMid);
    setGear(map, waistX + dx, beltY, dx > 1 ? GEAR.beltDark : GEAR.beltMid);
  }
  if (frontVisible) {
    for (let dy = 1; dy <= 5; dy++) {
      setGear(map, waistX + aim3d.fwdX * 2, beltY + dy, dy > 3 ? GEAR.beltDark : GEAR.beltMid);
      if (dy <= 4) {
        setGear(map, waistX + aim3d.fwdX * 1, beltY + dy, GEAR.beltHi);
      }
    }
    const bx = Math.round(waistX + aim3d.fwdX * 1.1);
    setGear(map, bx - 1, beltY - 1, GEAR.buckleHi);
    setGear(map, bx, beltY - 1, GEAR.buckleHi);
    setGear(map, bx + 1, beltY - 1, GEAR.buckleMid);
    setGear(map, bx - 1, beltY, GEAR.buckleHi);
    setGear(map, bx, beltY, GEAR.buckleMid);
    setGear(map, bx + 1, beltY, GEAR.buckleMid);
  }

  const hx = joints.head[0];
  const hy = joints.head[1];
  const cy = joints.crown[1];
  const nx = joints.neck[0];
  const ny = joints.neck[1];

  if (cloakInFront) {
    drawBackCloak(map, joints, aim3d, robeDark, robeDeep, 13, 0);
  }

  for (let dx = -5; dx <= 5; dx++) {
    setGear(map, nx + dx, ny + 1, dx < -1 ? robeHi : dx > 2 ? robeDark : robeMid);
    if (Math.abs(dx) <= 4) {
      setGear(map, nx + dx, ny + 2, dx < 0 ? robeMid : robeDark);
    }
  }

  const sideMode = Math.abs(aim3d.fwdX) >= 0.4;
  for (let row = -2; row <= 5; row++) {
    const ly = cy + row;
    const hw = row <= -2 ? 1.5 : row <= -1 ? 2.5 : row <= 1 ? 3.8 : 4.2;
    const backShift = row <= 0 ? -aim3d.fwdX * 0.8 : -aim3d.fwdX * 0.5;
    for (let dx = -Math.ceil(hw); dx <= Math.ceil(hw); dx++) {
      const gx = hx + backShift + dx;
      if (frontVisible && row >= 1 && row <= 4) {
        if (sideMode) {
          const forward = (gx - hx) * aim3d.faceSign;
          if (forward >= 0 && forward <= 2.5) {
            if (row === 1) setGear(map, gx, ly, robeDeep);
            continue;
          }
        } else if (Math.abs(gx - (hx + aim3d.fwdX * 1.1)) <= 2.1) {
          if (row === 1) setGear(map, gx, ly, robeDeep);
          continue;
        }
      }
      let c = hoodMid;
      if (!frontVisible && Math.abs(dx) <= 0.6 && row >= 1) c = hoodDark;
      else if (row <= 0 && dx <= 0) c = hoodHi;
      else if (dx * aim3d.faceSign < -1.5 || row >= 4) c = hoodDark;
      setGear(map, gx, ly, c);
    }
  }

  if (frontVisible) {
    const eyeY = hy - 0.2;
    if (Math.abs(aim3d.fwdX) < 0.45 && aim3d.fwdZ > 0.4) {
      const exC = hx + aim3d.fwdX * 0.8;
      setGear(map, exC - 1.2, eyeY - 1, GEAR.beardHi);
      setGear(map, exC + 1.2, eyeY - 1, GEAR.beardHi);
      setGear(map, exC - 1.2, eyeY, GEAR.crystBright);
      setGear(map, exC + 1.2, eyeY, GEAR.crystBright);
      addGlow(frame, sx + exC, sy + eyeY, 5, GEAR.crystBright & 0xffffff, 0.4);
    } else {
      const eyeX = hx + aim3d.fwdX * 1.8;
      setGear(map, eyeX - aim3d.faceSign, eyeY - 1, GEAR.beardHi);
      setGear(map, eyeX, eyeY - 1, GEAR.beardMid);
      setGear(map, eyeX, eyeY, GEAR.crystBright);
      setGear(map, eyeX + aim3d.faceSign * 0.8, eyeY, GEAR.crystCore);
      addGlow(frame, sx + eyeX, sy + eyeY, 5, GEAR.crystBright & 0xffffff, 0.42);
    }

    const beardTop = Math.round(hy + 1);
    const beardBot = Math.min(Math.round(waistY) - 2, beardTop + 8);
    const beardSpan = 2.2 + Math.abs(aim3d.fwdZ) * 0.45;
    for (let py = beardTop; py <= beardBot; py++) {
      const u = (py - beardTop) / Math.max(1, beardBot - beardTop);
      const hw = u < 0.25 ? beardSpan : (beardSpan + 0.2) * (1 - (u - 0.25) / 0.88);
      const sway = Math.round(aim3d.fwdX * (0.8 - u * 0.6));
      for (let dx = -Math.ceil(hw); dx <= Math.ceil(hw); dx++) {
        const gx = Math.round(hx + sway + dx);
        let c;
        if (u < 0.2 && Math.abs(dx) <= 1) c = GEAR.beardHi;
        else if (dx < 0) c = GEAR.beardHi;
        else if (dx === Math.ceil(hw)) c = GEAR.beardDark;
        else c = (py + dx) % 3 === 0 ? GEAR.beardDark : GEAR.beardMid;
        setGear(map, gx, py, c);
      }
    }
  }

  if (joints.handF[2] >= joints.chest[2] - 0.6) {
    drawWarlockSleeve(map, joints.elbowF, joints.handF, aim3d, false, vis);
  }
  if (joints.handN[2] >= joints.chest[2] - 0.9) {
    drawWarlockSleeve(map, joints.elbowN, joints.handN, aim3d, false, vis);
  }
  if (opts.defending) {
    addGlow(frame, sx + joints.handF[0], sy + joints.handF[1], 11, GEAR.crystBright & 0xffffff, 0.48);
  }
  void pose;
}

export function drawRangerGear(frame, map, joints, sx, sy, aim3d, opts) {
  const vis = opts._vis;
  const hi = tintGearCol(GEAR.rangerHi, vis?.helmTint || vis?.capeTint, 0.5);
  const mid = tintGearCol(GEAR.rangerMid, vis?.helmTint || vis?.capeTint, 0.56);
  const dark = tintGearCol(GEAR.rangerDark, vis?.capeTint, 0.62);
  const deep = tintGearCol(GEAR.rangerDeep, vis?.capeTint, 0.68);
  const frontVisible = aim3d.fwdZ >= -0.24;
  const cloakInFront = aim3d.fwdZ < -0.22;

  const hx = joints.head[0];
  const hy = joints.head[1];
  const cy = joints.crown[1];
  const nx = joints.neck[0];
  const ny = joints.neck[1];
  const wx = joints.waist[0];
  const wy = joints.waist[1];

  if (cloakInFront) {
    drawBackCloak(map, joints, aim3d, dark, deep, 13, -1);
    drawQuiver(map, joints, aim3d);
  }

  const sideMode = Math.abs(aim3d.fwdX) >= 0.4;
  for (let row = -2; row <= 4; row++) {
    const ly = cy + row;
    const hw = row <= -2 ? 1.4 : row <= -1 ? 2.4 : row <= 1 ? 3.5 : 3.8;
    const backShift = -aim3d.fwdX * (row <= 0 ? 0.9 : 0.4);
    for (let dx = -Math.ceil(hw); dx <= Math.ceil(hw); dx++) {
      const gx = hx + backShift + dx;
      if (frontVisible && row >= 2 && row <= 4) {
        if (sideMode) {
          const forward = (gx - hx) * aim3d.faceSign;
          if (forward >= 0 && forward <= 2.4) continue;
        } else if (Math.abs(gx - (hx + aim3d.fwdX * 1.1)) <= 2.0) {
          continue;
        }
      }
      const c = !frontVisible && Math.abs(dx) <= 0.6 ? dark : row <= 0 && dx <= 0 ? hi : dx * aim3d.faceSign < -1.4 ? dark : mid;
      setGear(map, gx, ly, c);
    }
  }
  setGear(map, hx - aim3d.fwdX * 3.5, cy + (cloakInFront ? 1 : 0), dark);
  setGear(map, hx - aim3d.fwdX * 4.5, cy + (cloakInFront ? 2 : 1), deep);

  if (frontVisible) {
    if (Math.abs(aim3d.fwdX) < 0.45 && aim3d.fwdZ > 0.4) {
      setGear(map, hx - 1.1 + aim3d.fwdX * 0.8, hy, GEAR.eyeEmerald);
      setGear(map, hx + 1.1 + aim3d.fwdX * 0.8, hy, GEAR.eyeEmerald);
    } else {
      setGear(map, hx + aim3d.fwdX * 1.8, hy, GEAR.eyeEmerald);
    }
  }

  for (let dx = -4; dx <= 4; dx++) {
    setGear(map, nx + dx, ny + 1, dx < 0 ? hi : dx > 2 ? dark : mid);
    if (Math.abs(dx) <= 3) setGear(map, nx + dx, ny + 2, dx <= 0 ? mid : dark);
  }
  if (frontVisible) {
    for (let s = 0; s <= 6; s++) {
      const u = s / 6;
      const sxOff = Math.abs(aim3d.fwdX) >= 0.35 ? -aim3d.fwdX * 2 + aim3d.fwdX * u * 4 : -2 + u * 4;
      setGear(map, nx + sxOff, ny + 2 + (wy - ny - 2) * u, GEAR.leatherMid);
    }
  }
  for (let dx = -4; dx <= 4; dx++) {
    setGear(map, wx + dx, Math.round(wy), frontVisible && Math.abs(dx) <= 1 ? GEAR.gold : GEAR.leatherDark);
  }

  const toeDir = Math.round(aim3d.fwdX);
  for (const foot of [joints.ankleN, joints.ankleF]) {
    for (let dy = -3; dy <= 0; dy++) {
      setGear(map, foot[0], foot[1] + dy, dy === -3 ? GEAR.leatherHi : GEAR.leatherMid);
      setGear(map, foot[0] + toeDir, foot[1] + dy, dy === 0 ? GEAR.leatherDark : GEAR.leatherMid);
    }
  }

  if (opts.defending || joints.handF[2] >= joints.chest[2] - 0.6) {
    drawRecurveBow(frame, map, joints.handF, aim3d, vis, false, sx, sy);
    if (opts.defending) {
      addGlow(frame, sx + joints.chest[0], sy + joints.chest[1], 13, GEAR.rangerHi & 0xffffff, 0.34);
    }
  }
}

export function drawPaladinFrontGear(frame, map, pose, joints, sx, sy, aim3d, opts) {
  const vis = opts._vis;
  const stance = opts.weaponStance || 'hammer';
  const hx = joints.head[0];
  const hy = joints.head[1];
  const cx = joints.crown[0];
  const cy = joints.crown[1];
  const chestX = joints.chest[0];
  const chestY = joints.chest[1];
  const wy = joints.waist[1];
  const goldHi = tintGearCol(GEAR.palHaloCore, vis?.helmTint, 0.45);
  const goldMid = tintGearCol(GEAR.palHaloMid, vis?.helmTint, 0.55);
  const goldDark = tintGearCol(GEAR.palHaloDark, vis?.helmTint, 0.6);
  const frontVisible = aim3d.fwdZ >= -0.24;
  const cloakInFront = aim3d.fwdZ < -0.22;

  if (cloakInFront) {
    const cloakMid = tintGearCol(GEAR.palCrimsonMid, vis?.capeTint, 0.68);
    const cloakDark = tintGearCol(GEAR.palCrimsonDark, vis?.capeTint, 0.74);
    drawBackCloak(map, joints, aim3d, cloakMid, cloakDark, 14, 1);
  }

  setGear(map, cx - aim3d.fwdX, cy - 1, goldDark);
  setGear(map, cx, cy - 1, goldMid);
  setGear(map, cx + aim3d.fwdX, cy - 1, goldHi);
  setGear(map, cx, cy - 2, goldHi);
  if (frontVisible) {
    if (Math.abs(aim3d.fwdX) < 0.45 && aim3d.fwdZ > 0.4) {
      for (let dx = -1; dx <= 1; dx++) {
        setGear(map, hx + dx, hy, GEAR.ink);
        setGear(map, hx + dx, hy - 1, dx === 0 ? GEAR.palCoreHi : goldMid);
      }
    } else {
      setGear(map, hx + aim3d.fwdX * 1.1, hy, GEAR.ink);
      setGear(map, hx + aim3d.fwdX * 2.0, hy, GEAR.ink);
      setGear(map, hx + aim3d.fwdX * 1.1, hy - 1, goldMid);
      setGear(map, hx + aim3d.fwdX * 2.0, hy - 1, GEAR.palCoreHi);
    }
  } else {
    for (let dx = -2; dx <= 2; dx++) {
      setGear(map, hx + dx, hy, Math.abs(dx) <= 1 ? goldMid : GEAR.steelB);
      setGear(map, hx + dx, hy + 1, GEAR.steelD);
    }
  }

  for (const sh of [joints.shoulderN, joints.shoulderF]) {
    if (sh && sh[2] >= joints.chest[2] - 0.5) drawPauldron(map, sh, goldHi, goldMid, goldDark, aim3d);
  }

  if (frontVisible) {
    const ankleMidX = (joints.ankleN[0] + joints.ankleF[0]) * 0.5;
    const hemY = Math.min(-4, Math.round(Math.max(joints.ankleN[1], joints.ankleF[1]) - 1));
    const topY = Math.round(chestY);
    const tabardH = Math.max(8, hemY - topY);
    const widthScale = 0.7 + 0.3 * Math.abs(aim3d.fwdZ);
    for (let py = topY; py <= hemY; py++) {
      const u = (py - topY) / tabardH;
      const tx = chestX + (ankleMidX - chestX) * u * 0.35 + aim3d.fwdX * 0.4;
      const hw = Math.max(1, Math.round((u < 0.35 ? 3 : 2) * widthScale));
      for (let dx = -hw; dx <= hw; dx++) {
        let c = dx < 0 ? GEAR.palTabardHi : dx === hw ? GEAR.palTabardDark : GEAR.palTabardMid;
        if (py >= hemY - 1 || (Math.abs(dx) === hw && u > 0.35)) {
          c = py === hemY ? goldMid : goldDark;
        }
        setGear(map, tx + dx, py, c);
      }
    }

    for (let dx = -3; dx <= 3; dx++) {
      setGear(map, joints.waist[0] + dx, Math.round(wy), Math.abs(dx) <= 1 ? goldHi : GEAR.palCrimsonMid);
    }

    const crX = Math.round(chestX + aim3d.fwdX * 0.6);
    const crY = Math.round(chestY + 2);
    for (let dy = -2; dy <= 2; dy++) setGear(map, crX, crY + dy, dy < 0 ? goldHi : goldMid);
    for (let dx = -2; dx <= 2; dx++) setGear(map, crX + dx, crY - 1, dx <= 0 ? goldHi : goldDark);
  }

  const defFront = opts.defending && frontVisible;
  const activeFrontShield = !opts.defending && stance === 'sword_shield' && !pose.two && joints.handF[2] >= joints.chest[2] - 0.6;
  if (defFront || activeFrontShield) {
    const shX = opts.defending ? joints.chest[0] + aim3d.fwdX * 6 : joints.handF[0];
    const shY = opts.defending ? joints.chest[1] + 2 + aim3d.fwdZ * 2.5 : joints.handF[1] + 1;
    drawKiteShield(map, shX, shY, aim3d, vis?.capeTint, true);
    if (opts.defending) {
      addGlow(frame, sx + shX, sy + shY, 15, GEAR.palHaloMid & 0xffffff, 0.38);
      addGlow(frame, sx + shX, sy + shY, 8, GEAR.palCoreMid & 0xffffff, 0.25);
    }
  }
}
