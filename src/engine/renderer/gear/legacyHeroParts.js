import { setGear, tintGearCol } from './gearCore.js';
import { GEAR } from '../palette.js';
import { addGlow, addLightPixel, putPixel } from '../pixel.js';

export function drawQuiver(map, joints, aim3d) {
  const nx = joints.neck[0];
  const ny = joints.neck[1];
  const qx0 = nx - aim3d.fwdX * 2.4 + aim3d.rightX * 1.4;
  const stepX = -aim3d.fwdX * 0.36 - aim3d.rightX * 0.65;
  const backTip = -aim3d.fwdX * 0.8 + aim3d.rightX * 0.5;
  for (let i = 0; i < 6; i++) {
    const qx = qx0 + stepX * i;
    const qy = ny + i;
    setGear(map, qx, qy, i < 2 ? GEAR.leatherHi : GEAR.leatherMid);
    setGear(map, qx - aim3d.fwdX, qy, GEAR.leatherDark);
  }
  for (let a = 0; a < 3; a++) {
    const ax = qx0 + stepX * (a * 1.1) - aim3d.fwdX * 0.6;
    const ay = ny - 1 - (a === 1 ? 1 : 0);
    setGear(map, ax, ay, GEAR.leatherMid);
    setGear(map, ax + backTip, ay - 1, a === 1 ? GEAR.gold : GEAR.featherRed);
  }
}

export function drawRecurveBow(frame, map, handPos, aim3d, vis, isBack, sx, sy) {
  const ax = aim3d.fwdX;
  const ay = aim3d.fwdZ * 0.72;
  const alen = Math.hypot(ax, ay) || 1;
  const ux = ax / alen;
  const uy = ay / alen;
  const px = -uy;
  const py = ux;

  const hx = handPos[0] + ux * 2;
  const hy = handPos[1] - 3 + uy * 2;
  const bowWood = GEAR.leatherHi;
  const bowMid = GEAR.leatherMid;
  const hornCol = tintGearCol(GEAR.gold, vis?.weaponTint || vis?.elemAura?.edge, 0.55);
  const stringCol = tintGearCol(GEAR.bowString, vis?.weaponTint || vis?.elemAura?.core, 0.5);
  const limbSpan = 7 - Math.abs(aim3d.fwdZ) * 1.4;
  const curveScale = 1 - Math.abs(aim3d.fwdZ) * 0.28;

  for (let s = -limbSpan; s <= limbSpan; s += 0.5) {
    const ady = Math.abs(s) * (7 / limbSpan);
    const curve = (ady <= 2 ? 4.2 : ady <= 5 ? 3.2 - (ady - 2) * 0.7 : 0.8 - (ady - 5) * 0.9) * curveScale;
    const bx = hx + ux * curve + px * s;
    const by = hy + uy * curve + py * s;
    const c = ady >= 6 ? hornCol : s < 0 ? bowWood : bowMid;
    setGear(map, bx, by, c);
    if (ady <= 4) setGear(map, bx - ux, by - uy, GEAR.leatherDark);
  }
  for (let s = -limbSpan + 1; s <= limbSpan - 1; s += 0.5) {
    setGear(map, hx - ux * 0.8 + px * s, hy - uy * 0.8 + py * s, stringCol);
  }
  for (let t = 0; t <= 6; t += 0.65) {
    setGear(
      map,
      hx + ux * (t - 0.5),
      hy + uy * (t - 0.5),
      t >= 5 ? tintGearCol(GEAR.steelHi, vis?.weaponTint, 0.55) : GEAR.goldD
    );
  }
  if (!isBack && vis?.elemAura) {
    addGlow(frame, sx + hx + ux * 3, sy + hy + uy * 3, 10, vis.elemAura.glow, 0.34);
  }
}

export function drawPaladinHalo(frame, joints, sx, sy, aim3d, alpha, skinInfo, vis) {
  const cx = joints.head[0] - aim3d.fwdX * 0.7;
  const cy = joints.head[1] - 2.0;
  const isNorth = aim3d.fwdZ < -0.25;
  const core = tintGearCol(GEAR.palHaloCore, vis?.helmTint, 0.42);
  const mid = tintGearCol(GEAR.palHaloMid, vis?.helmTint, 0.55);
  const dark = tintGearCol(GEAR.palHaloDark, vis?.helmTint, 0.58);

  addGlow(frame, sx + cx, sy + cy, 15, mid & 0xffffff, isNorth ? 0.24 : 0.34);

  const degStart = isNorth ? -168 : -205;
  const degEnd = isNorth ? -12 : 25;
  for (let deg = degStart; deg <= degEnd; deg += 10) {
    const a = (deg * Math.PI) / 180;
    const ux = Math.cos(a);
    const uy = Math.sin(a);
    for (let r = 5.4; r <= 6.5; r += 0.55) {
      const px = Math.round(sx + cx + ux * r);
      const py = Math.round(sy + cy + uy * r);
      const c = r < 5.9 ? core : mid;
      putPixel(frame, px, py, c, alpha, skinInfo, false);
      addLightPixel(frame, px, py, mid & 0xffffff, isNorth ? 0.2 : 0.32);
    }
  }

  for (const deg of [-178, -135, -90, -45, -2]) {
    if (isNorth && (deg === -178 || deg === -2)) continue;
    const a = (deg * Math.PI) / 180;
    const ux = Math.cos(a);
    const uy = Math.sin(a);
    for (let s = 0; s < 3; s++) {
      const r = 7.0 + s * 1.1;
      const px = Math.round(sx + cx + ux * r);
      const py = Math.round(sy + cy + uy * r);
      const c = s === 0 ? core : s === 1 ? mid : dark;
      putPixel(frame, px, py, c, alpha, skinInfo, false);
      addLightPixel(frame, px, py, mid & 0xffffff, (isNorth ? 0.24 : 0.36) * (1 - s * 0.25));
    }
  }
}

export function drawBoneRibPauldron(map, sh, aim3d, vis) {
  if (!sh) return;
  const sideDir = Math.sign(sh[0] - aim3d.fwdX * 0.2) || aim3d.faceSign;
  const ribHi = tintGearCol(GEAR.boneHi, vis?.helmTint, 0.35);
  const ribMid = tintGearCol(GEAR.boneMid, vis?.helmTint, 0.35);
  const ribDark = GEAR.boneDark;
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      setGear(map, sh[0] + dx, sh[1] + dy, dy === -1 ? ribHi : dx === 1 ? ribDark : ribMid);
    }
  }
  setGear(map, sh[0] + sideDir * 2, sh[1] - 1, ribMid);
  setGear(map, sh[0] + sideDir * 2, sh[1] - 2, ribHi);
  setGear(map, sh[0] + sideDir * 1, sh[1] - 2, ribDark);
}

export function drawPhylacterySkull(frame, map, handPos, clock, sx, sy, isBack, vis) {
  const bob = Math.sin(clock * 4.2) * 1.4;
  const ox = handPos[0];
  const oy = handPos[1] - 4 + bob;
  const eyeCol = tintGearCol(GEAR.blightBright, vis?.weaponTint || vis?.elemAura?.core, 0.45);
  for (let dy = -2; dy <= 1; dy++) {
    const hw = dy === 1 ? 1 : 2;
    for (let dx = -hw; dx <= hw; dx++) {
      const c = dy < 0 && dx <= 0 ? GEAR.boneHi : dy === 1 ? GEAR.boneDark : GEAR.boneMid;
      setGear(map, ox + dx, oy + dy, c);
    }
  }
  setGear(map, ox - 1, oy, GEAR.necroDeep);
  setGear(map, ox + 1, oy, GEAR.necroDeep);
  setGear(map, ox, oy, eyeCol);
  if (!isBack) {
    const gCol = vis?.elemAura?.glow ?? (vis?.weaponTint ? (vis.weaponTint & 0xffffff) : (GEAR.blightCore & 0xffffff));
    addGlow(frame, sx + ox, sy + oy, 9, gCol, 0.46);
  }
}

export function drawClericHalo(frame, joints, sx, sy, aim3d, alpha, skinInfo, clock, vis) {
  const cx = joints.head[0] - aim3d.fwdX * 0.6;
  const cy = joints.head[1] - 2.6;
  const isNorth = aim3d.fwdZ < -0.25;
  const spin = clock * 0.6;
  const goldHi = tintGearCol(GEAR.palHaloCore, vis?.helmTint, 0.42);
  const goldMid = tintGearCol(GEAR.palHaloMid, vis?.helmTint, 0.48);
  const azNode = tintGearCol(GEAR.azureHi, vis?.helmTint, 0.42);

  addGlow(frame, sx + cx, sy + cy, 15, goldMid & 0xffffff, isNorth ? 0.24 : 0.34);

  for (let k = 0; k < 6; k++) {
    const a0 = spin + (k * Math.PI) / 3;
    const a1 = spin + ((k + 1) * Math.PI) / 3;
    const x0 = Math.cos(a0) * 7.4;
    const y0 = Math.sin(a0) * 7.4;
    const x1 = Math.cos(a1) * 7.4;
    const y1 = Math.sin(a1) * 7.4;
    for (let s = 0; s <= 5; s++) {
      const u = s / 5;
      const rx = x0 + (x1 - x0) * u;
      const ry = y0 + (y1 - y0) * u;
      if (isNorth && ry > 1.2) continue;
      const px = Math.round(sx + cx + rx);
      const py = Math.round(sy + cy + ry);
      const isCorner = s === 0 || s === 5;
      const col = isCorner ? ((k & 1) === 0 ? azNode : goldHi) : goldMid;
      putPixel(frame, px, py, col, alpha, skinInfo, false);
      addLightPixel(frame, px, py, col & 0xffffff, isNorth ? 0.24 : 0.35);
    }
  }
}

export function drawHolyGreatbow(frame, map, handPos, aim3d, isBack, sx, sy, clock, vis) {
  const ax = aim3d.fwdX;
  const ay = aim3d.fwdZ * 0.72;
  const alen = Math.hypot(ax, ay) || 1;
  const ux = ax / alen;
  const uy = ay / alen;
  const px = -uy;
  const py = ux;

  const hx = handPos[0] + ux * 2.5;
  const hy = handPos[1] - 3 + uy * 2.5;
  const limbSpan = 8.4 - Math.abs(aim3d.fwdZ) * 1.5;
  const curveScale = 1 - Math.abs(aim3d.fwdZ) * 0.26;
  const wTint = vis?.weaponTint || vis?.elemAura?.edge || 0;
  const goldPrism = tintGearCol(GEAR.palHaloCore, vis?.elemAura?.core || wTint, 0.42);
  const goldBody = tintGearCol(GEAR.palHaloMid, wTint, 0.45);
  const cyanCore = tintGearCol(GEAR.azureHi, vis?.elemAura?.core, 0.4);

  for (let s = -limbSpan; s <= limbSpan; s += 0.45) {
    const u = Math.abs(s) / limbSpan;
    const curve = (1 - u * u) * 5.2 * curveScale;
    const bx = hx + ux * curve + px * s;
    const by = hy + uy * curve + py * s;
    const c = u < 0.22 ? cyanCore : u > 0.8 ? goldPrism : goldBody;
    setGear(map, bx, by, c);
    setGear(map, bx + ux * 0.8, by + uy * 0.8, u > 0.6 ? goldBody : goldPrism);
  }
  const strPull = 1.6 + 0.6 * Math.sin(clock * 4);
  for (let s = -limbSpan + 0.8; s <= limbSpan - 0.8; s += 0.45) {
    const drawBack = (1 - Math.abs(s) / limbSpan) * strPull;
    setGear(map, hx - ux * (0.9 + drawBack) + px * s, hy - uy * (0.9 + drawBack) + py * s, GEAR.bowLightStr);
  }
  for (let t = -2; t <= 8; t += 0.55) {
    setGear(map, hx + ux * t, hy + uy * t, t >= 6 ? GEAR.holyWhite : t < 0 ? cyanCore : goldPrism);
  }
  if (!isBack) {
    const gCol = vis?.elemAura?.glow ?? (wTint ? (wTint & 0xffffff) : (GEAR.palHaloMid & 0xffffff));
    addGlow(frame, sx + hx + ux * 5, sy + hy + uy * 5, 13, gCol, 0.44);
    addGlow(frame, sx + hx + ux * 7, sy + hy + uy * 7, 7, GEAR.azureHi & 0xffffff, 0.32);
  }
}

export function drawSacredChaliceOrTome(frame, map, handPos, aim3d, isBack, sx, sy, vis) {
  const cx = handPos[0] + aim3d.fwdX * 0.8;
  const cy = handPos[1];
  const goldHi = tintGearCol(GEAR.palHaloCore, vis?.weaponTint, 0.4);
  const goldMid = tintGearCol(GEAR.palHaloMid, vis?.weaponTint, 0.45);
  setGear(map, cx - 1, cy - 2, goldHi);
  setGear(map, cx, cy - 2, GEAR.azureHi);
  setGear(map, cx + 1, cy - 2, goldMid);
  setGear(map, cx, cy - 1, goldMid);
  setGear(map, cx - 1, cy, GEAR.palHaloDark);
  setGear(map, cx, cy, goldMid);
  setGear(map, cx + 1, cy, GEAR.palHaloDark);
  if (!isBack) {
    addGlow(frame, sx + cx, sy + cy - 2, 10, GEAR.azureHi & 0xffffff, 0.42);
  }
}

export function drawWarlockSleeve(map, elbow, hand, aim3d, isBack, vis) {
  const ex = elbow[0];
  const ey = elbow[1];
  const hx = hand[0];
  const hy = hand[1];
  const hiCol = tintGearCol(GEAR.robeHi, vis?.capeTint, 0.55);
  const midCol = tintGearCol(GEAR.robeMid, vis?.capeTint, 0.62);
  const darkCol = tintGearCol(GEAR.robeDark, vis?.capeTint, 0.65);
  const deepCol = tintGearCol(GEAR.robeDeep, vis?.capeTint, 0.7);
  for (let s = 0; s <= 5; s++) {
    const u = s / 5;
    const ax = ex + (hx - ex) * u;
    const ay = ey + (hy - ey) * u;
    const drop = Math.round(1.5 + u * 4.5);
    for (let dy = 0; dy <= drop; dy++) {
      const c = isBack ? deepCol : dy <= 1 ? hiCol : dy >= drop - 1 ? darkCol : midCol;
      setGear(map, ax, ay + dy, c);
      if (u > 0.55) {
        setGear(map, ax - aim3d.faceSign, ay + dy, isBack ? deepCol : midCol);
      }
    }
  }
}

export function drawKiteShield(map, cx, cy, aim3d, capeTint = 0, isPaladin = false) {
  const red = tintGearCol(GEAR.shieldRed, capeTint, 0.55);
  const redD = tintGearCol(GEAR.shieldRedD, capeTint, 0.62);
  const xScale = 0.68 + 0.32 * (1 - Math.abs(aim3d.fwdZ));
  for (let dy = -5; dy <= 5; dy++) {
    const baseHw = dy < 0 ? 3 : Math.max(0, 3 - (dy / 5) * 2.5);
    const hw = Math.max(dy === 5 ? 0 : 1, Math.round(baseHw * xScale));
    for (let dx = -hw; dx <= hw; dx++) {
      const isEdge = Math.abs(dx) === hw || dy === -5 || dy === 5;
      let c;
      if (isPaladin) {
        if (isEdge) c = dx * aim3d.faceSign >= 0 ? GEAR.steelHi : GEAR.steelB;
        else if (dx === 0 || dy === -1) c = dy === -1 && dx === 0 ? GEAR.palHaloCore : GEAR.palHaloMid;
        else c = dx < 0 ? GEAR.palTabardHi : GEAR.palTabardDark;
      } else {
        if (isEdge) c = dx * aim3d.faceSign >= 0 ? GEAR.steelHi : GEAR.steelB;
        else if (dx === 0 || dy === -1) c = GEAR.gold;
        else c = dx < 0 ? red : redD;
      }
      setGear(map, cx + dx, cy + dy, c);
    }
  }
}
