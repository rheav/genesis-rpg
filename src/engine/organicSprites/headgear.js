import { MAT, pSet, pDisk, pLineThick } from './grid.js';

// ---- Headgear & Hair Layer ----

export function drawHeadgearAndHair(g, cx, headCy, headRX, headRY, profileX, isBack, isSide, sideSign, P, spec, modelCfg) {
  const gear = spec.headgear;
  const isFullHelmet = gear === 'greathelm_visor' || gear === 'winged_greathelm';

  // Back hair layer behind head (when not wearing closed greathelm)
  if (!isFullHelmet) {
    pDisk(
      g,
      cx - profileX * 0.8,
      headCy + 0.5,
      headRX + 1.2,
      headRY + 0.8,
      (dx, dy) => (dy > 0.2 ? P.hairDark : dx + dy < 0 ? P.hairHi : P.hairMid),
      MAT.HAIR
    );
  }

  // Tapered organic human face
  if (!isBack && !isFullHelmet) {
    pDisk(
      g,
      cx + profileX * 0.9,
      headCy + 0.8,
      isSide ? headRX * 0.86 : headRX * 0.92,
      headRY * 0.88,
      (dx, dy) => {
        if (dy > 0.55 && Math.abs(dx) > 0.65) return 0;
        if (dy > 0.62) return P.skinShade;
        return dx - profileX * 0.15 < -0.15 && dy < 0.2 ? P.skinHi : P.skinMid;
      },
      MAT.SKIN
    );
    if (!isSide) {
      pSet(g, cx - headRX * 0.9, headCy + 1, P.skinShade, MAT.SKIN);
      pSet(g, cx + headRX * 0.9, headCy + 1, P.skinShade, MAT.SKIN);
    } else {
      pSet(g, cx - sideSign * 1.8, headCy + 1.2, P.skinShade, MAT.SKIN);
      pSet(g, cx + sideSign * (headRX * 0.88 + 0.6), headCy + 1.0, P.skinMid, MAT.SKIN);
    }

    // Crisp expressive eyes, brows, nose & mouth
    const eyeY = Math.round(headCy + 0.6);
    if (isSide) {
      const ex = cx + sideSign * 3.1;
      pSet(g, ex, eyeY - 1.5, P.hairDark, MAT.HAIR);
      pSet(g, ex - sideSign * 0.8, eyeY, P.eyeWhite, MAT.EYE);
      pSet(g, ex, eyeY, P.eyeIris, MAT.EYE);
      pSet(g, ex, eyeY + 0.6, P.eyeIris, MAT.EYE);
      pSet(g, ex, eyeY + 1.6, P.lipShade, MAT.SKIN);
    } else {
      const lookOff = profileX * 1.1;
      for (const side of [-1, 1]) {
        const ex = cx + side * 2.1 + lookOff;
        pSet(g, ex - 0.3, eyeY - 1.6, P.hairDark, MAT.HAIR);
        pSet(g, ex + 0.4, eyeY - 1.6, P.hairDark, MAT.HAIR);
        pSet(g, ex - side * 0.5, eyeY, P.eyeWhite, MAT.EYE);
        pSet(g, ex + side * 0.2, eyeY, P.eyeIris, MAT.EYE);
        pSet(g, ex + side * 0.2, eyeY + 0.6, P.eyeIris, MAT.EYE);
        pSet(g, ex, eyeY + 1.3, P.skinShade, MAT.SKIN);
      }
      pSet(g, cx + lookOff * 0.8, eyeY + 1.7, P.skinShade, MAT.SKIN);
      pSet(g, cx + lookOff * 0.7, eyeY + 3.0, P.lipShade, MAT.SKIN);
    }
  }

  // Beard variants (Wizard / Scholar / Executioner)
  if (!isBack && (gear === 'wizard_hat_beard' || gear === 'scholar_cap_beard' || gear === 'executioner_hood_beard')) {
    const bLen = gear === 'wizard_hat_beard' ? 7 : 5.5;
    for (let dy = 0; dy <= bLen; dy += 0.5) {
      const hw = (gear === 'scholar_cap_beard' ? 4.4 : 3.6) * (1 - (dy / (bLen + 2)) * 0.7);
      for (let dx = -hw; dx <= hw; dx += 0.5) {
        pSet(g, cx + profileX * 1.0 + dx, headCy + 3.2 + dy, dx < -0.5 ? P.hairHi : dy > bLen - 1.5 ? P.hairDark : P.hairMid, MAT.HAIR);
      }
    }
  }

  // Hair crown + bangs (except full helmet & closed hoods)
  if (!isFullHelmet && gear !== 'shadow_cowl_hat' && gear !== 'horned_skull_cowl' && gear !== 'scout_hood') {
    pDisk(
      g,
      cx - profileX * 0.5,
      headCy - 2.4,
      headRX + 1.1,
      headRY * 0.65,
      (dx, dy) => {
        if (dy > 0.35 && Math.abs(dx) < 0.35) return 0;
        return dy < -0.2 ? P.hairHi : dx > 0.35 ? P.hairDark : P.hairMid;
      },
      MAT.HAIR
    );
    if (!isBack) {
      pSet(g, cx - 3.6 + profileX * 0.5, headCy - 0.6, P.hairMid, MAT.HAIR);
      pSet(g, cx + 3.6 + profileX * 0.5, headCy - 0.6, P.hairDark, MAT.HAIR);
      pSet(g, cx + 0.8 + profileX * 0.6, headCy - 2.0, P.hairHi, MAT.HAIR);
    }
  }

  // Headgear specializations
  if (gear === 'hair_headband' || gear === 'circlet_hair' || gear === 'hunter_headband') {
    for (let dx = -headRX; dx <= headRX; dx += 0.5) {
      pSet(g, cx + dx, headCy - 2.3, Math.abs(dx) < 1.2 ? P.trimHi : P.trimMid, MAT.TRIM);
    }
    if (gear === 'circlet_hair') {
      pSet(g, cx + profileX * 1.1, headCy - 2.6, P.gem, MAT.TRIM);
    }
  } else if (gear === 'barbute_plume' || gear === 'open_helm_crown') {
    // Open-face armored helm framing human cheeks & eyes + top crest/plume!
    pDisk(
      g,
      cx - profileX * 0.3,
      headCy - 1.8,
      headRX + 1.2,
      headRY * 0.72,
      (dx, dy) => (dy > 0.42 && !isBack && Math.abs(dx - profileX * 0.2) < 0.55 ? 0 : dy < -0.1 ? P.armorHi : P.armorMid),
      MAT.TRIM
    );
    if (!isBack) {
      for (const s of [-1, 1]) {
        pLineThick(g, cx + s * (headRX * 0.75) + profileX * 0.3, headCy - 1, cx + s * (headRX * 0.55) + profileX * 0.4, headCy + 4.2, 1.1, () => P.armorMid, MAT.TRIM);
      }
    }
    const trimCol = gear === 'open_helm_crown' ? P.trimHi : P.capeHi;
    pLineThick(g, cx - profileX * 0.4, headCy - headRY - 2.2, cx - sideSign * 4.5, headCy - 1.2, 1.4, (u) => (u < 0.4 ? trimCol : P.capeMid), MAT.TRIM);
  } else if (gear === 'winged_diadem') {
    for (let dx = -headRX; dx <= headRX; dx += 0.5) {
      pSet(g, cx + dx, headCy - 2.4, Math.abs(dx) < 1.4 ? P.gem : P.trimHi, MAT.TRIM);
    }
    for (const s of [-1, 1]) {
      pLineThick(g, cx + s * headRX, headCy - 2, cx + s * (headRX + 3.2), headCy - 4.8, 1.0, () => P.trimHi, MAT.TRIM);
    }
  } else if (gear === 'greathelm_visor' || gear === 'winged_greathelm') {
    pDisk(
      g,
      cx,
      headCy - 0.2,
      headRX + 1.2,
      headRY + 0.6,
      (dx, dy) => (dx < -0.2 ? P.armorHi : dy > 0.5 ? P.armorDark : P.armorMid),
      MAT.TRIM
    );
    for (let dx = -headRX; dx <= headRX; dx += 0.5) {
      pSet(g, cx + dx, headCy - 2.0, P.trimMid, MAT.TRIM);
    }
    if (!isBack) {
      const vx = cx + profileX * 1.4;
      for (let dx = -3; dx <= 3; dx += 0.5) pSet(g, vx + dx, headCy + 0.2, '#15101a', MAT.EYE);
      for (let dy = 0.2; dy <= 3.6; dy += 0.5) pSet(g, vx, headCy + dy, '#15101a', MAT.EYE);
    }
    if (gear === 'winged_greathelm') {
      for (const s of [-1, 1]) {
        pLineThick(g, cx + s * headRX, headCy - 1.5, cx + s * (headRX + 3.5), headCy - 5.2, 1.1, () => P.trimHi, MAT.TRIM);
      }
    } else {
      pLineThick(g, cx, headCy - headRY - 2.4, cx - sideSign * 4, headCy - 1.5, 1.5, () => P.trimHi, MAT.TRIM);
    }
  } else if (gear === 'wizard_hat_beard' || gear === 'shadow_cowl_hat') {
    // Classic wide-brim pointed wizard hat (with solid fabric brim + curving peak)
    const brimW = headRX + 4.4;
    pDisk(g, cx, headCy - 2.2, brimW, 2.2, (dx, dy) => (dy > 0.2 ? P.armorDark : P.armorMid), MAT.TRIM);
    for (let row = 0; row <= 7.5; row += 0.5) {
      const w = Math.max(0.8, (headRX + 0.4) * (1 - row / 8.2));
      const tilt = -sideSign * (row > 2 ? (row - 2) * 0.65 : 0);
      for (let dx = -w; dx <= w; dx += 0.5) {
        pSet(g, cx + tilt + dx, headCy - 3.0 - row, row < 1.2 ? P.trimMid : dx < 0 ? P.armorHi : P.armorDark, MAT.TRIM);
      }
    }
    if (gear === 'shadow_cowl_hat' && !isBack) {
      for (const s of [-1, 1]) {
        pDisk(g, cx + s * 2.1 + profileX, headCy + 0.8, 1.0, 1.0, () => P.eyeIris, MAT.EYE);
      }
    }
  } else if (gear === 'scholar_cap_beard') {
    pDisk(g, cx, headCy - 3.0, headRX + 2.5, 3.2, (dx, dy) => (dy > 0.35 ? P.trimMid : dx < 0 ? P.armorHi : P.armorDark), MAT.TRIM);
  } else if (gear === 'scout_hood' || gear === 'necro_high_cowl' || gear === 'horned_skull_cowl' || gear === 'executioner_hood_beard') {
    const colHi = gear === 'scout_hood' ? P.armorHi : P.armorHi;
    const colMid = P.armorMid;
    const colDark = P.armorDark;
    pDisk(
      g,
      cx - profileX * 0.4,
      headCy - 0.6,
      headRX + 1.8,
      headRY + 1.0,
      (dx, dy) => {
        if (!isBack && dy > -0.25 && dy < 0.72 && Math.abs(dx - profileX * 0.2) < (isSide ? 0.6 : 0.65)) return 0;
        return dy < -0.2 ? colHi : dx > 0.2 ? colDark : colMid;
      },
      MAT.TRIM
    );
    // Pointed hood crest trailing backward
    pLineThick(g, cx - profileX * 0.4, headCy - headRY, cx - sideSign * (headRX + 3.2), headCy - 1.5, 1.6, () => colDark, MAT.TRIM);
    if (gear === 'horned_skull_cowl' || gear === 'necro_high_cowl') {
      for (const s of [-1, 1]) {
        pLineThick(g, cx + s * (headRX * 0.7), headCy - 3, cx + s * (headRX + 2.4), headCy - headRY - 2.6, 1.0, (u) => (u > 0.6 ? P.trimHi : P.trimMid), MAT.TRIM);
      }
    }
    if (gear === 'horned_skull_cowl' && !isBack) {
      // Glowing emerald eyes inside deep skull shadow
      for (const s of [-1, 1]) {
        pDisk(g, cx + s * 2.0 + profileX * 0.9, headCy + 0.5, 1.1, 0.9, () => P.eyeIris, MAT.EYE);
      }
    }
  } else if (gear === 'feathered_beret') {
    pDisk(g, cx - sideSign * 0.8, headCy - 3.4, headRX + 2.4, 2.5, (dx, dy) => (dy < 0 ? P.capeHi : P.capeDark), MAT.TRIM);
    pLineThick(g, cx + sideSign * 2.5, headCy - 4.2, cx - sideSign * 4.5, headCy - 7.5, 0.95, () => P.trimHi, MAT.TRIM);
  }
  void modelCfg;
}
