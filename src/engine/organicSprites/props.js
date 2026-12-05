import { MAT, pSet, pDisk, pLineThick } from './grid.js';

// ---- Cleric's Approved Open Hardcover Book & Solid Weapons ----

export function drawOpenHardcoverBook(g, bx, by, P, spec, facingSide = 'front', isCast = false, sideSign = 1) {
  const cover = spec.bookCover || '#8a2335';
  const coverD = spec.bookCoverDark || '#52111d';
  const pageHi = spec.pageHi || '#fff9e6';
  const pageMid = spec.pageMid || '#e8d7b2';
  const pageEdge = spec.pageEdge || '#b89f74';
  const inkText = spec.inkText || '#5e462d';

  if (facingSide === 'side') {
    const f = sideSign;
    for (let px = -3; px <= 5; px += 0.5) {
      const slope = px * -0.35 * f;
      for (let py = 0; py <= 6.2; py += 0.5) {
        const x = bx + px;
        const y = by - py + slope;
        const isCover = py < 1.5 || px * f > 3.8;
        if (isCover) pSet(g, x, y, py < 1.2 ? coverD : cover, MAT.OFFHAND);
        else if (py < 2.6) pSet(g, x, y, pageEdge, MAT.OFFHAND);
        else pSet(g, x, y, py > 5.0 ? pageHi : pageMid, MAT.OFFHAND);
      }
    }
    pSet(g, bx + f * 4.5, by - 1.2, P.trimHi, MAT.TRIM);
    pSet(g, bx + f * 4.5, by - 6.0, P.trimHi, MAT.TRIM);
    pSet(g, bx - f * 1.5, by - 4.2, inkText, MAT.OFFHAND);
    pSet(g, bx + f * 0.5, by - 4.0, isCast ? P.gem : inkText, MAT.OFFHAND);
    pSet(g, bx, by + 1.5, cover, MAT.OFFHAND);
    return;
  }

  const halfW = 6.2;
  const bookH = 6.5;
  for (const side of [-1, 1]) {
    for (let px = 0; px <= halfW; px += 0.5) {
      const x = bx + side * px;
      const curve = Math.sin((px / halfW) * 1.1) * 1.6;
      for (let py = 0; py <= bookH; py += 0.5) {
        const y = by - curve - py;
        const isBottom = py < 1.2 || px > halfW - 1.1;
        const isGoldCorner = px > halfW - 1.3 && (py < 1.5 || py > bookH - 1.2);
        if (isGoldCorner) pSet(g, x, y, P.trimHi, MAT.TRIM);
        else if (isBottom) pSet(g, x, y, side > 0 ? coverD : cover, MAT.OFFHAND);
        else {
          const isPageEdge = py < 2.2;
          let col = isPageEdge ? pageEdge : py > bookH - 1.5 ? pageHi : pageMid;
          if (px < 0.9) col = inkText;
          pSet(g, x, y, col, MAT.OFFHAND);
        }
      }
    }
  }
  pSet(g, bx, by + 1, cover, MAT.OFFHAND);
  pSet(g, bx, by + 2, cover, MAT.OFFHAND);
  pSet(g, bx + 0.5, by + 3, coverD, MAT.OFFHAND);

  if (facingSide !== 'back') {
    pSet(g, bx - 3.5, by - 4.8, cover, MAT.OFFHAND);
    pSet(g, bx - 2.5, by - 4.8, P.trimMid, MAT.TRIM);
    for (let row = 0; row < 3; row++) {
      const ly = by - 2.8 - row * 1.2;
      pSet(g, bx - 4.2, ly, inkText, MAT.OFFHAND);
      pSet(g, bx - 3.0, ly, inkText, MAT.OFFHAND);
      pSet(g, bx - 2.0, ly, inkText, MAT.OFFHAND);
      pSet(g, bx + 1.8, ly, inkText, MAT.OFFHAND);
      pSet(g, bx + 2.8, ly, inkText, MAT.OFFHAND);
      pSet(g, bx + 3.8, ly, isCast ? P.gem : inkText, MAT.OFFHAND);
    }
  }
}

export function drawSolidStaffFinial(g, sx, topY, botY, tiltDx, P, staffTop, isCast, isIceMage = false) {
  const bx = sx - tiltDx * 0.45;
  const tx = sx + tiltDx;
  pLineThick(
    g,
    bx,
    botY,
    tx,
    topY + 4,
    1.15,
    (u, dx) => (u > 0.72 && u < 0.8 ? P.trimMid : dx < -0.2 ? P.woodHi : dx > 0.25 ? P.woodDark : P.woodMid),
    MAT.WEAPON
  );
  pDisk(g, tx, topY + 3.5, 1.8, 1.2, () => P.trimMid, MAT.TRIM);
  pSet(g, tx - 0.8, topY + 3.5, P.trimHi, MAT.TRIM);

  const fx = tx + tiltDx * 0.1;
  const fy = topY - 0.5;
  const gemCol = isIceMage ? '#6be8ff' : P.gem;
  if (staffTop === 'crescent') {
    pDisk(g, fx, fy, 4.1, 4.1, (dx, dy) => (dy > -0.25 && dx * dx + dy * dy > 0.32 ? P.trimMid : 0), MAT.WEAPON);
    pSet(g, fx - 3.2, fy - 1.8, P.trimHi, MAT.WEAPON);
    pSet(g, fx + 3.2, fy - 1.8, P.trimHi, MAT.WEAPON);
    pDisk(g, fx, fy - 1.2, 1.7, 1.7, (dx, dy) => (dx + dy < -0.5 ? '#ffffff' : gemCol), MAT.WEAPON);
  } else if (staffTop === 'lantern') {
    for (let y = fy - 4; y <= fy + 2; y++) {
      for (let x = fx - 3; x <= fx + 3; x++) {
        const edge = Math.abs(x - fx) >= 2.2 || y === fy - 4 || y === fy + 2;
        pSet(g, x, y, edge ? (y < fy ? P.trimHi : P.trimDark) : Math.abs(x - fx) < 1 ? P.trimHi : gemCol, MAT.WEAPON);
      }
    }
    pSet(g, fx, fy - 5, P.trimHi, MAT.WEAPON);
  } else if (staffTop === 'skull') {
    pDisk(g, fx, fy + 1, 2.7, 2.4, (dx, dy) => (dx < 0 && dy < 0 ? P.woodHi : P.woodMid), MAT.WEAPON);
    pSet(g, fx - 2.6, fy - 1.8, P.woodHi, MAT.WEAPON);
    pSet(g, fx + 2.6, fy - 1.8, P.woodHi, MAT.WEAPON);
    pDisk(g, fx, fy - 1.5, 1.8, 1.8, (dx, dy) => (dx + dy < -0.3 ? P.metalHi : P.gem), MAT.WEAPON);
  } else if (staffTop === 'crystal') {
    for (let dy = -5; dy <= 2; dy += 0.5) {
      const w = dy < -2 ? (dy + 5.5) * 0.7 : (2.6 - dy) * 0.55;
      for (let dx = -w; dx <= w; dx += 0.5) {
        pSet(g, fx + dx, fy + dy, dx < -0.2 ? '#ffffff' : isCast ? '#d8ffff' : gemCol, MAT.WEAPON);
      }
    }
  } else {
    pDisk(g, fx, fy, 4.0, 4.0, (dx, dy) => (Math.hypot(dx, dy) > 0.62 ? (dx + dy < 0 ? P.trimHi : P.trimMid) : 0), MAT.WEAPON);
    pSet(g, fx, fy - 5, P.trimHi, MAT.WEAPON);
    pSet(g, fx - 5, fy, P.trimHi, MAT.WEAPON);
    pSet(g, fx + 5, fy, P.trimMid, MAT.WEAPON);
    pDisk(g, fx, fy, 2.0, 2.0, (dx, dy) => (dx < -0.25 && dy < -0.25 ? '#ffffff' : isCast ? '#aef0ff' : gemCol), MAT.WEAPON);
  }
}

export function drawSolidSword(g, hx, hy, dirVecX, dirVecY, len, width, P) {
  const l = Math.hypot(dirVecX, dirVecY) || 1;
  const ux = dirVecX / l;
  const uy = dirVecY / l;
  const px = -uy;
  const py = ux;
  pLineThick(g, hx - ux * 3, hy - uy * 3, hx + ux * 1.5, hy + uy * 1.5, 1.0, () => P.woodMid, MAT.WEAPON);
  pSet(g, hx - ux * 3.5, hy - uy * 3.5, P.trimHi, MAT.WEAPON);
  pLineThick(g, hx + ux * 2 - px * (width + 1.8), hy + uy * 2 - py * (width + 1.8), hx + ux * 2 + px * (width + 1.8), hy + uy * 2 + py * (width + 1.8), 1.0, () => P.trimMid, MAT.WEAPON);
  pLineThick(
    g,
    hx + ux * 3,
    hy + uy * 3,
    hx + ux * len,
    hy + uy * len,
    width,
    (u, dx, dy) => {
      if (u > 0.85 && Math.hypot(dx, dy) > 0.65) return 0;
      return dx * px + dy * py < 0 ? P.metalHi : u > 0.65 ? P.metalMid : P.metalDark;
    },
    MAT.WEAPON
  );
}

export function drawSolidMaul(g, hx, hy, dirVecX, dirVecY, len, P) {
  const l = Math.hypot(dirVecX, dirVecY) || 1;
  const ux = dirVecX / l;
  const uy = dirVecY / l;
  const px = -uy;
  const py = ux;
  pLineThick(g, hx - ux * 8, hy - uy * 8, hx + ux * len, hy + uy * len, 1.15, () => P.woodMid, MAT.WEAPON);
  pDisk(g, hx - ux * 9, hy - uy * 9, 1.4, 1.4, () => P.trimHi, MAT.WEAPON);
  const mx = hx + ux * (len - 2);
  const my = hy + uy * (len - 2);
  pLineThick(
    g,
    mx - px * 5.2,
    my - py * 5.2,
    mx + px * 5.2,
    my + py * 5.2,
    2.8,
    (u, dx, dy) => (Math.abs(u - 0.5) < 0.16 ? P.trimMid : dx + dy < 0 ? P.metalHi : P.metalMid),
    MAT.WEAPON
  );
  pDisk(g, mx, my, 1.5, 1.5, () => P.gem, MAT.WEAPON);
}

export function drawSolidScythe(g, hx, hy, tiltSign, swingAngle, P, wide = false) {
  const bx = hx - tiltSign * 3.5;
  const by = hy + 11;
  const tx = hx + tiltSign * (wide ? 4.5 : 3.0) + Math.sin(swingAngle) * 5;
  const ty = hy - 14 + Math.abs(swingAngle) * 3;
  pLineThick(g, bx, by, tx, ty, 1.1, (u) => (Math.floor(u * 10) % 2 === 0 ? P.woodHi : P.woodMid), MAT.WEAPON);
  pDisk(g, tx, ty, 1.7, 1.5, () => P.woodHi, MAT.WEAPON);
  // Wide curved ghost-steel scythe crescent curving opposite to face/behind grip
  const curveDir = -tiltSign;
  for (let s = 0; s <= 12; s += 0.45) {
    const u = s / 12;
    const rx = tx + curveDir * s * (wide ? 1.1 : 0.95);
    const ry = ty - Math.sin(u * Math.PI * 0.75) * 3.0 + u * u * 7.2;
    const thickness = Math.max(0.75, (1 - u * 0.72) * (wide ? 2.4 : 2.0));
    pDisk(
      g,
      rx,
      ry,
      thickness,
      thickness,
      (dx, dy) => (dy > 0.25 ? P.metalHi : u > 0.6 ? P.metalMid : P.metalDark),
      MAT.WEAPON
    );
  }
}

export function drawSolidKiteShield(g, cx, cy, faceSign, isSide, P, isPaladin = false) {
  const hwMax = isSide ? 2.6 : 4.2;
  for (let dy = -5; dy <= 6; dy += 0.5) {
    const u = (dy + 5) / 11;
    const hw = dy < -1 ? hwMax : Math.max(0.5, hwMax * (1 - (u - 0.35) * 1.15));
    for (let dx = -hw; dx <= hw; dx += 0.5) {
      const edge = Math.abs(dx) > hw - 1.1 || dy < -4.2 || dy > 5.0;
      let col;
      if (edge) col = dx * faceSign >= 0 ? P.trimHi : P.trimMid;
      else if (Math.abs(dx) < 0.9 || Math.abs(dy + 0.5) < 0.9) col = isPaladin ? P.trimHi : P.trimMid;
      else col = isPaladin ? (dx < 0 ? P.armorHi : P.armorMid) : (dx < 0 ? P.capeHi : P.capeDark);
      pSet(g, cx + dx, cy + dy, col, MAT.OFFHAND);
    }
  }
}

export function drawSolidBow(g, bx, by, dir, P, isCast = false, isHolyCast = false) {
  const isBack = dir === 'N' || dir === 'NE' || dir === 'NW';
  const isLeft = dir === 'W' || dir === 'SW' || dir === 'NW';
  const sign = isLeft ? -1 : 1;
  const span = 8.2;
  const woodH = isHolyCast ? '#fff099' : P.woodHi;
  const woodM = isHolyCast ? '#e6b23a' : P.woodMid;
  const strCol = isHolyCast ? '#aef0ff' : '#ede4cc';

  if (dir === 'S' || dir === 'N') {
    const leanSign = dir === 'S' ? 1 : -1;
    for (let s = -span; s <= span; s += 0.45) {
      const u = Math.abs(s) / span;
      const curve = (1 - u * u) * 4.2;
      pDisk(g, bx + leanSign * (curve - 0.6) + s * 0.16, by + s * 0.95, 1.0, 1.0, () => (u > 0.7 ? woodH : woodM), MAT.WEAPON);
    }
    const drawX = bx - leanSign * (isCast ? 2.6 : 0.4);
    pLineThick(g, bx - leanSign * 0.6 - span * 0.16, by - span * 0.95, drawX, by, 0.55, () => strCol, MAT.WEAPON);
    pLineThick(g, drawX, by, bx - leanSign * 0.6 + span * 0.16, by + span * 0.95, 0.55, () => strCol, MAT.WEAPON);
    if (isCast || isHolyCast) {
      pLineThick(g, drawX, by, bx + leanSign * 7.2, by + (dir === 'S' ? 1.5 : -1.5), 0.75, () => (isHolyCast ? '#ffffff' : P.metalHi), MAT.WEAPON);
    }
    return;
  }

  for (let s = -span; s <= span; s += 0.45) {
    const u = Math.abs(s) / span;
    const curve = (1 - u * u) * 4.6;
    pDisk(g, bx + sign * curve, by + s, 1.0, 1.0, () => (u > 0.7 ? woodH : woodM), MAT.WEAPON);
  }
  pLineThick(g, bx, by - span + 0.5, bx - (isCast ? sign * 2.5 : 0), by, 0.55, () => strCol, MAT.WEAPON);
  pLineThick(g, bx - (isCast ? sign * 2.5 : 0), by, bx, by + span - 0.5, 0.55, () => strCol, MAT.WEAPON);
  if ((isCast || isHolyCast) && !isBack) {
    pLineThick(g, bx - sign * 2.5, by, bx + sign * 8, by, 0.75, () => (isHolyCast ? '#ffffff' : P.metalHi), MAT.WEAPON);
  }
}

export function drawFetishSkull(g, fx, fy, P, clock) {
  const bob = Math.sin(clock * 4) * 1.2;
  const cx = fx;
  const cy = fy - 2 + bob;
  pDisk(g, cx, cy, 2.8, 2.6, (dx, dy) => (dx < 0 && dy < 0 ? P.woodHi : P.woodMid), MAT.OFFHAND);
  pSet(g, cx - 1, cy, '#150b21', MAT.OFFHAND);
  pSet(g, cx + 1, cy, '#150b21', MAT.OFFHAND);
  pSet(g, cx - 1, cy - 0.3, P.gem, MAT.EYE);
  pSet(g, cx + 1, cy - 0.3, P.gem, MAT.EYE);
  pSet(g, cx, cy + 2.2, P.woodDark, MAT.OFFHAND);
}
