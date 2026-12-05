import { drawBackCloak, drawPauldron, setGear, tintGearCol } from './gearCore.js';
import { GEAR } from '../palette.js';
import { drawBoneRibPauldron, drawHolyGreatbow, drawPhylacterySkull, drawSacredChaliceOrTome } from './legacyHeroParts.js';
import { addGlow } from '../pixel.js';

export function drawNecroFrontGear(frame, map, pose, joints, sx, sy, aim3d, opts) {
  const vis = opts._vis;
  const clock = opts.clock ?? 0;
  const stance = opts.weaponStance || 'scythe';
  const frontVisible = aim3d.fwdZ >= -0.24;
  const cloakInFront = aim3d.fwdZ < -0.22;

  const shroudHi = tintGearCol(GEAR.necroHi, vis?.capeTint, 0.45);
  const shroudMid = tintGearCol(GEAR.necroMid, vis?.capeTint, 0.55);
  const shroudDark = tintGearCol(GEAR.necroDark, vis?.capeTint, 0.62);
  const shroudRim = tintGearCol(GEAR.blightDark, vis?.capeTint, 0.35);
  const hoodHi = tintGearCol(shroudHi, vis?.helmTint, 0.45);
  const hoodMid = tintGearCol(shroudMid, vis?.helmTint, 0.5);

  const waistX = joints.waist[0];
  const waistY = joints.waist[1];
  const hemY = Math.min(-2, Math.round(Math.max(joints.ankleN[1], joints.ankleF[1]) + 1));
  const topY = Math.round(waistY) - 1;
  const height = Math.max(10, hemY - topY);
  for (let py = topY; py <= hemY; py++) {
    const u = (py - topY) / height;
    const hw = 4.0 + u * 3.4;
    for (let dx = -Math.ceil(hw); dx <= Math.ceil(hw); dx++) {
      if (py >= hemY - 1 && (Math.abs(dx) & 1) === 1) continue;
      const c = py >= hemY - 2 ? shroudRim : dx < -1 ? shroudHi : dx > 2 ? shroudDark : shroudMid;
      setGear(map, waistX + dx, py, c);
    }
  }

  if (cloakInFront) {
    drawBackCloak(map, joints, aim3d, shroudMid, shroudDark, 15, 0, {
      hiCol: shroudHi,
      rimCol: shroudRim,
      ragged: true,
    });
  }

  for (const sh of [joints.shoulderN, joints.shoulderF]) {
    if (sh && sh[2] >= joints.chest[2] - 0.5) drawBoneRibPauldron(map, sh, aim3d, vis);
  }

  const beltY = Math.round(waistY);
  for (let dx = -4; dx <= 4; dx++) {
    setGear(map, waistX + dx, beltY, GEAR.necroDeep);
  }
  if (frontVisible) {
    const bx = Math.round(waistX + aim3d.fwdX * 1.1);
    setGear(map, bx - 1, beltY - 1, GEAR.boneHi);
    setGear(map, bx, beltY - 1, GEAR.boneHi);
    setGear(map, bx + 1, beltY - 1, GEAR.boneMid);
    setGear(map, bx, beltY, GEAR.blightCore);
    setGear(map, bx - 1, beltY, GEAR.boneDark);
    setGear(map, bx + 1, beltY, GEAR.boneDark);
  }

  const hx = joints.head[0];
  const hy = joints.head[1];
  const cy = joints.crown[1];
  const sideMode = Math.abs(aim3d.fwdX) >= 0.4;
  for (let row = -2; row <= 5; row++) {
    const ly = cy + row;
    const hw = row <= -2 ? 1.5 : row <= -1 ? 2.6 : row <= 1 ? 3.8 : 4.1;
    const backShift = -aim3d.fwdX * (row <= 0 ? 0.8 : 0.4);
    for (let dx = -Math.ceil(hw); dx <= Math.ceil(hw); dx++) {
      const gx = hx + backShift + dx;
      if (frontVisible && row >= 1 && row <= 4) {
        if (sideMode) {
          const forward = (gx - hx) * aim3d.faceSign;
          if (forward >= 0 && forward <= 2.4) continue;
        } else if (Math.abs(gx - (hx + aim3d.fwdX * 1.1)) <= 2.0) {
          continue;
        }
      }
      const c = !frontVisible && Math.abs(dx) <= 0.6 ? shroudDark : row <= 0 && dx <= 0 ? hoodHi : hoodMid;
      setGear(map, gx, ly, c);
    }
  }

  const hornSpread = 2.4 + Math.abs(aim3d.rightX) * 1.4;
  for (const s of [-1, 1]) {
    const baseX = hx + s * hornSpread - aim3d.fwdX * 0.7;
    setGear(map, baseX, cy + 1, GEAR.boneDark);
    setGear(map, baseX + s * 0.9, cy, GEAR.boneMid);
    setGear(map, baseX + s * 1.2 - aim3d.fwdX * 0.5, cy - 1, GEAR.boneHi);
    setGear(map, baseX + s * 0.7 - aim3d.fwdX * 0.9, cy - 2, hoodHi);
  }

  if (frontVisible) {
    const eyeCol = tintGearCol(GEAR.blightBright, vis?.helmTint, 0.4);
    if (Math.abs(aim3d.fwdX) < 0.45 && aim3d.fwdZ > 0.4) {
      setGear(map, hx - 1.2 + aim3d.fwdX * 0.7, hy, eyeCol);
      setGear(map, hx + 1.2 + aim3d.fwdX * 0.7, hy, eyeCol);
      addGlow(frame, sx + hx, sy + hy, 6, GEAR.blightCore & 0xffffff, 0.44);
    } else {
      const ex = hx + aim3d.fwdX * 1.8;
      setGear(map, ex, hy, eyeCol);
      addGlow(frame, sx + ex, sy + hy, 6, GEAR.blightCore & 0xffffff, 0.44);
    }
    for (let dx = -2; dx <= 2; dx += 2) {
      setGear(map, joints.neck[0] + dx + aim3d.fwdX * 0.6, joints.neck[1] + 2, GEAR.boneMid);
    }
  }

  if (opts.defending && frontVisible) {
    const wx = joints.chest[0] + aim3d.fwdX * 6;
    const wy = joints.chest[1] + 2 + aim3d.fwdZ * 2.5;
    for (let dy = -4; dy <= 4; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        setGear(map, wx + dx, wy + dy, Math.abs(dx) === 2 ? GEAR.boneHi : dy === 0 && dx === 0 ? GEAR.blightBright : GEAR.necroHi);
      }
    }
    addGlow(frame, sx + wx, sy + wy, 13, GEAR.blightCore & 0xffffff, 0.42);
  } else if (!opts.defending && stance === 'staff' && joints.handF[2] >= joints.chest[2] - 0.6) {
    drawPhylacterySkull(frame, map, joints.handF, clock, sx, sy, false, vis);
  }
  void pose;
}

export function drawClericFrontGear(frame, map, pose, joints, sx, sy, aim3d, opts) {
  const vis = opts._vis;
  const clock = opts.clock ?? 0;
  const stance = opts.weaponStance || 'holy_bow';
  const frontVisible = aim3d.fwdZ >= -0.24;
  const cloakInFront = aim3d.fwdZ < -0.22;

  const capeHi = tintGearCol(GEAR.azureHi, vis?.capeTint, 0.45);
  const capeMid = tintGearCol(GEAR.azureMid, vis?.capeTint, 0.55);
  const capeDark = tintGearCol(GEAR.azureDark, vis?.capeTint, 0.62);
  const goldTrim = tintGearCol(GEAR.palHaloMid, vis?.helmTint, 0.45);
  const goldHi = tintGearCol(GEAR.palHaloCore, vis?.helmTint, 0.42);

  const waistX = joints.waist[0];
  const waistY = joints.waist[1];
  const chestX = joints.chest[0];
  const chestY = joints.chest[1];
  const hemY = Math.min(-2, Math.round(Math.max(joints.ankleN[1], joints.ankleF[1]) + 1));
  const topY = Math.round(waistY) - 1;
  const height = Math.max(10, hemY - topY);
  for (let py = topY; py <= hemY; py++) {
    const u = (py - topY) / height;
    const hw = 4.2 + u * 3.3;
    for (let dx = -Math.ceil(hw); dx <= Math.ceil(hw); dx++) {
      let c = dx < -1 ? GEAR.ivoryHi : dx > 2 ? GEAR.ivoryDark : GEAR.ivoryMid;
      if (py >= hemY - 1) c = goldTrim;
      setGear(map, waistX + dx, py, c);
    }
  }

  if (cloakInFront) {
    drawBackCloak(map, joints, aim3d, capeMid, capeDark, 15, 1, {
      hiCol: capeHi,
      rimCol: goldTrim,
    });
  }

  for (const sh of [joints.shoulderN, joints.shoulderF]) {
    if (sh && sh[2] >= joints.chest[2] - 0.5) drawPauldron(map, sh, goldHi, goldTrim, capeMid, aim3d);
  }

  for (let dx = -4; dx <= 4; dx++) {
    setGear(map, waistX + dx, Math.round(waistY), Math.abs(dx) <= 1 ? goldHi : goldTrim);
  }
  if (frontVisible) {
    const sxC = Math.round(chestX + aim3d.fwdX * 0.7);
    const gap = Math.abs(aim3d.fwdZ) > 0.45 ? 1.5 : 0.8;
    for (let py = Math.round(chestY); py <= Math.round(waistY) + 5; py++) {
      setGear(map, sxC - gap, py, py > waistY + 3 ? goldTrim : capeMid);
      setGear(map, sxC + gap, py, py > waistY + 3 ? goldTrim : capeMid);
    }
    setGear(map, sxC, Math.round(chestY) + 1, goldHi);
  }

  const hx = joints.head[0];
  const hy = joints.head[1];
  const cx = joints.crown[0];
  const cy = joints.crown[1];
  for (let row = -4; row <= 0; row++) {
    const w = row <= -3 ? 1 : row === -2 ? 2 : 3;
    for (let dx = -w; dx <= w; dx++) {
      let c = dx < 0 ? GEAR.ivoryHi : GEAR.ivoryMid;
      if (Math.abs(dx) === w || row === 0) c = goldTrim;
      if (dx === 0 && row === -2) c = GEAR.azureHi;
      setGear(map, cx + dx - aim3d.fwdX * 0.2, cy + row, c);
    }
  }
  if (frontVisible) {
    if (Math.abs(aim3d.fwdX) < 0.45 && aim3d.fwdZ > 0.4) {
      setGear(map, hx - 1.1 + aim3d.fwdX * 0.6, hy, GEAR.ink);
      setGear(map, hx + 1.1 + aim3d.fwdX * 0.6, hy, GEAR.ink);
    } else {
      setGear(map, hx + aim3d.fwdX * 1.8, hy, GEAR.ink);
    }
  } else {
    for (let dy = 1; dy <= 4; dy++) {
      setGear(map, hx - 1.4, hy + dy, dy === 4 ? goldTrim : capeMid);
      setGear(map, hx + 1.4, hy + dy, dy === 4 ? goldTrim : capeMid);
    }
  }

  if (opts.defending && frontVisible) {
    const sxD = joints.chest[0] + aim3d.fwdX * 6;
    const syD = joints.chest[1] + 1 + aim3d.fwdZ * 2.5;
    for (let dy = -5; dy <= 5; dy++) {
      const hw = Math.max(0, 3 - Math.floor(Math.abs(dy) * 0.5));
      for (let dx = -hw; dx <= hw; dx++) {
        const isRim = Math.abs(dx) === hw || Math.abs(dy) === 5;
        setGear(map, sxD + dx, syD + dy, isRim ? goldHi : dx === 0 || dy === 0 ? GEAR.azureHi : GEAR.ivoryHi);
      }
    }
    addGlow(frame, sx + sxD, sy + syD, 15, GEAR.palHaloMid & 0xffffff, 0.44);
  } else if (!opts.defending && joints.handF[2] >= joints.chest[2] - 0.6) {
    if (stance === 'holy_bow') {
      drawHolyGreatbow(frame, map, joints.handF, aim3d, false, sx, sy, clock, vis);
    } else {
      drawSacredChaliceOrTome(frame, map, joints.handF, aim3d, false, sx, sy, vis);
    }
  }
  void pose;
}
