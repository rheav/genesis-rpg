import { ORGANIC_MODEL_META } from '../../data/visualModels.js';
import { CLASS_PRESETS } from '../../data/organicClassPresets.js';
import { MAT, pSet, pDisk, pLineThick } from './grid.js';
import { drawOpenHardcoverBook, drawSolidStaffFinial, drawSolidSword, drawSolidMaul, drawSolidScythe, drawSolidKiteShield, drawSolidBow, drawFetishSkull } from './props.js';
import { drawHeadgearAndHair } from './headgear.js';

// ---- Main Organic Layered Builder ----

export function drawOrganicHeroToGrid(g, heroId, modelId, dir, animMode, weaponStance, clock) {
  const modelCfg = ORGANIC_MODEL_META[modelId] || ORGANIC_MODEL_META.hd_tactics;
  const classPreset = CLASS_PRESETS[heroId] || CLASS_PRESETS.knight;
  const spec = classPreset[modelId] || classPreset.hd_tactics;
  const P = spec.pal;
  const stance = weaponStance || classPreset.defaultStance;
  const isIceMage = heroId === 'mage' && stance === 'ice';

  const cx = Math.floor(g.w * 0.5);
  const baseY = g.h - 6;

  const isWalk = animMode === 'walk';
  const isCast = animMode === 'cast';
  const isAtk = animMode === 'attack';
  const isGuard = animMode === 'guard';
  const walkPh = isWalk ? Math.sin(clock * 7.8) : 0;
  const walkAbs = isWalk ? Math.abs(walkPh) : 0;
  // idle breathing: the upper body rises and falls 1 px, legs and hips stay planted
  const breath = animMode === 'idle' ? Math.round(Math.sin(clock * 2.6) * 1.4) : 0;
  const bobY = isWalk ? -Math.round(walkAbs * 1.25) : isGuard ? 2 : 0;

  const legLen = modelCfg.legRows;
  const torsoLen = modelCfg.torsoRows;
  const hipY = baseY - legLen + bobY;
  const waistY = hipY - 2 + breath;
  const shoulderY = waistY - torsoLen + 2;
  const headCy = shoulderY - Math.round(7.2 * modelCfg.headScale);

  const wScale = modelCfg.widthScale;
  const hScale = modelCfg.headScale;
  const shoulderHW = 8.4 * wScale;
  const waistHW = 5.6 * wScale;
  const hipHW = 7.4 * wScale;

  const isBack = dir === 'N' || dir === 'NE' || dir === 'NW';
  const isLeft = dir === 'W' || dir === 'SW' || dir === 'NW';
  const isSide = dir === 'E' || dir === 'W';
  const sideSign = isLeft ? -1 : 1;
  const profileX = isSide ? sideSign * 1.4 : dir === 'SE' || dir === 'NE' ? 0.9 : dir === 'SW' || dir === 'NW' ? -0.9 : 0;
  const stridePx = isWalk ? walkPh * 3.1 : 0;

  // 1. Legs & Leather Boots
  const legSpread = isSide ? 1.4 : 3.4 * wScale;
  const legLx = cx - legSpread + (isSide ? -stridePx : stridePx * 0.35);
  const legRx = cx + legSpread + (isSide ? stridePx : -stridePx * 0.35);
  const liftL = isWalk ? Math.max(0, -walkPh) * 1.8 : 0;
  const liftR = isWalk ? Math.max(0, walkPh) * 1.8 : 0;

  const drawLeg = (lx, lift, isBackLeg) => {
    const footY = baseY - lift;
    pLineThick(g, lx, hipY, lx, footY - 3, 2.2, () => P.trouser, MAT.BOOT);
    const toeDir = isSide ? sideSign * 2.2 : lx < cx ? -0.9 : 0.9;
    pDisk(g, lx + toeDir * 0.6, footY - 1.3, 2.8, 2.0, (dx, dy) => (isBackLeg || dy > 0.25 ? P.bootDark : P.bootHi), MAT.BOOT);
    pLineThick(g, lx - 1.6, footY - 3.6, lx + 1.6, footY - 3.6, 0.85, () => P.bootHi, MAT.BOOT);
  };
  if (isSide && stridePx > 0) {
    drawLeg(legLx, liftL, true);
    drawLeg(legRx, liftR, false);
  } else {
    drawLeg(legRx, liftR, false);
    drawLeg(legLx, liftL, true);
  }

  // 2. Back Cape / Cloak peeking from behind on non-back views
  if (!isBack) {
    const cloakEnd = hipY + (spec.cloakStyle === 'scarf_flow' ? 2 : 7);
    for (let y = shoulderY + 1; y <= cloakEnd; y++) {
      const u = (y - shoulderY) / Math.max(1, cloakEnd - shoulderY);
      const backShift = isSide ? -sideSign * (2.5 + u * 3.8) : 0;
      const cw = (isSide ? 4.2 : shoulderHW + 0.9) + u * 2.1;
      const sway = isWalk ? Math.sin(clock * 7.5 - u * 1.6) * 1.2 : Math.sin(clock * 1.8 - u) * 0.35;
      for (let dx = -cw; dx <= cw; dx += 0.5) {
        if (!isSide && Math.abs(dx) < shoulderHW * 0.72) continue;
        if (spec.cloakStyle === 'tattered_shroud' && y > cloakEnd - 2 && (Math.round(dx) & 1) === 1) continue;
        pSet(g, cx + backShift + dx + sway, y, dx < 0 ? P.capeMid : P.capeDark, MAT.CAPE);
      }
    }
  }

  // 3. Torso Armor / Vestments + Inverted-V Skirt / Tunic Hem
  const skirtBot = hipY + Math.round(legLen * classPreset.skirtRatio);
  const armorHi = isIceMage ? '#285e8c' : P.armorHi;
  const armorMid = isIceMage ? '#1b4166' : P.armorMid;
  const armorDark = isIceMage ? '#102640' : P.armorDark;

  for (let y = shoulderY; y <= skirtBot; y++) {
    const isSkirt = y > waistY;
    let hw;
    if (!isSkirt) {
      const u = (y - shoulderY) / Math.max(1, waistY - shoulderY);
      hw = shoulderHW * (1 - u * 0.28) + waistHW * (u * 0.28);
      if (y - shoulderY < 2) hw *= 0.68 + (y - shoulderY) * 0.18;
    } else {
      const u = (y - waistY) / Math.max(1, skirtBot - waistY);
      hw = waistHW + (hipHW - waistHW) * Math.min(1, u * 1.25) + u * 1.4;
    }
    if (isSide) hw *= 0.68;

    const sway = isSkirt && isWalk ? walkPh * ((y - waistY) / 8) * 0.9 : 0;
    const splitHalf = !isSide && !isBack && isSkirt ? Math.max(0, (y - waistY - 2) * 0.35 + (isWalk ? walkAbs * 0.9 : 0)) : 0;

    for (let dx = -hw; dx <= hw; dx += 0.5) {
      if (splitHalf > 0 && Math.abs(dx) < splitHalf) continue;
      if (spec.cloakStyle === 'tattered_shroud' && y >= skirtBot - 1 && (Math.round(dx) & 1) === 1) continue;
      let c = dx < -hw * 0.22 ? armorHi : dx > hw * 0.35 ? armorDark : armorMid;
      if (isSkirt && Math.abs(Math.sin(dx * 1.35)) > 0.85 && y < skirtBot - 2) c = armorDark;
      if (y >= skirtBot - 1.5) c = P.trimMid;
      pSet(g, cx + dx + sway, y, c, MAT.ARMOR);
    }
  }

  // Class Mantle, Tabard, Cleric Stole, or North Back-Cape Overlay
  if (isBack) {
    const backLen = spec.cloakStyle === 'full_mantle' || spec.cloakStyle === 'tattered_shroud' || spec.cloakStyle === 'back_heavy' ? skirtBot - 1 : waistY + 5;
    for (let y = shoulderY; y <= backLen; y++) {
      const u = (y - shoulderY) / Math.max(1, backLen - shoulderY);
      const cw = shoulderHW * (1 - u * 0.12) + u * 1.2;
      for (let dx = -cw; dx <= cw; dx += 0.5) {
        if (spec.cloakStyle === 'tattered_shroud' && y > backLen - 2 && (Math.round(dx) & 1) === 1) continue;
        const isEdge = y >= backLen - 1.2 || Math.abs(dx) > cw - 1.2;
        pSet(g, cx + dx, y, isEdge ? P.trimMid : dx < 0 ? P.capeHi : P.capeMid, MAT.CAPE);
      }
    }
  } else {
    if (spec.hasTabard === 'cleric_stole') {
      for (let y = shoulderY; y <= waistY + 5; y++) {
        const u = (y - shoulderY) / Math.max(1, waistY + 5 - shoulderY);
        if (y <= shoulderY + 5) {
          const shawW = (isSide ? 5.8 : shoulderHW + 0.2) * (1 - u * 0.45);
          for (let dx = -shawW; dx <= shawW; dx += 0.5) {
            if (!isSide && Math.abs(dx) < Math.max(0, 2.2 - (y - shoulderY) * 0.3)) continue;
            pSet(g, cx + dx, y, dx < 0 ? P.capeHi : P.capeMid, MAT.CAPE);
          }
        }
        if (!isSide && y > shoulderY + 3) {
          for (const sSide of [-2.4, 2.4]) {
            pSet(g, cx + sSide, y, y > waistY + 3.5 ? P.trimHi : P.capeMid, MAT.CAPE);
            pSet(g, cx + sSide + 0.6, y, y > waistY + 3.5 ? P.trimMid : P.capeDark, MAT.CAPE);
          }
        }
      }
      if (!isSide) pDisk(g, cx, shoulderY + 4, 1.6, 1.3, () => P.trimHi, MAT.TRIM);
    } else if (spec.hasTabard === 'white_cross' || spec.hasTabard === 'azure_cross' || spec.hasTabard === 'crimson_cross') {
      const tabBg = spec.hasTabard === 'crimson_cross' ? P.capeMid : P.metalHi;
      const tabDark = spec.hasTabard === 'crimson_cross' ? P.capeDark : P.armorMid;
      for (let y = shoulderY + 1; y <= skirtBot; y++) {
        const hw = isSide ? 1.8 : 2.8;
        for (let dx = -hw; dx <= hw; dx += 0.5) {
          pSet(g, cx + profileX * 0.8 + dx, y, dx > 0.8 ? tabDark : tabBg, MAT.CAPE);
        }
      }
      const crX = cx + profileX * 0.8;
      const crY = shoulderY + 4;
      for (let dy = -2; dy <= 2; dy += 0.5) pSet(g, crX, crY + dy, P.trimHi, MAT.TRIM);
      for (let dx = -2; dx <= 2; dx += 0.5) pSet(g, crX + dx, crY - 0.5, P.trimHi, MAT.TRIM);
    } else if (spec.hasTabard === 'leather_strap') {
      pLineThick(g, cx - shoulderHW * 0.5, shoulderY + 1, cx + waistHW * 0.6, waistY, 0.9, () => P.trimHi, MAT.TRIM);
    } else if (spec.hasTabard === 'bone_ribcage') {
      for (let ry = shoulderY + 2; ry <= shoulderY + 6; ry += 2) {
        pLineThick(g, cx - 3.5, ry, cx + 3.5, ry + 0.5, 0.65, () => P.trimHi, MAT.TRIM);
      }
    }
  }

  // Ranger back quiver on non-front views (N, E, W, SE, SW)
  if (heroId === 'ranger' && dir !== 'S') {
    const qx = cx - sideSign * (isBack ? 2.5 : 5.2);
    const qy = shoulderY + 1;
    pLineThick(g, qx, qy, qx + sideSign * 3.5, qy + 7, 1.5, () => P.trimMid, MAT.CAPE);
    pSet(g, qx - sideSign * 1.0, qy - 1.5, P.capeHi, MAT.CAPE);
    pSet(g, qx - sideSign * 0.2, qy - 2.0, P.trimHi, MAT.TRIM);
  }

  // Sculpted Waist Belt & Clasp
  for (let dx = -waistHW; dx <= waistHW; dx += 0.5) {
    const isCenter = !isBack && Math.abs(dx) <= 1.4;
    pSet(g, cx + dx, waistY, isCenter ? P.trimHi : P.bootDark, MAT.TRIM);
    pSet(g, cx + dx, waistY + 1, isCenter ? P.trimMid : P.bootHi, MAT.TRIM);
  }
  if (spec.beltStyle === 'skull_clasp' && !isBack) {
    pDisk(g, cx + profileX * 0.6, waistY, 1.8, 1.5, () => P.trimHi, MAT.TRIM);
    pSet(g, cx + profileX * 0.6, waistY + 0.5, P.gem, MAT.EYE);
  }

  // Cleric Rolled Hood Behind Shoulders (Model 2)
  if (spec.hoodOnShoulder) {
    pDisk(g, cx - (isSide ? sideSign * 2.5 : 0), shoulderY + 1.2, 5.4, 2.2, (dx, dy) => (dy < 0 ? P.capeHi : P.capeDark), MAT.CAPE);
  }

  // Shoulder Pauldrons (Knight, Paladin, Necromancer Bone Ribs)
  if (spec.shoulderPlate) {
    for (const s of [-1, 1]) {
      const sxP = cx + s * (isSide ? 1.8 : shoulderHW - 0.8);
      if (spec.shoulderPlate === 'bone_ribs') {
        pDisk(g, sxP, shoulderY + 1.2, 2.8, 2.0, (dx, dy) => (dy < 0 ? P.trimHi : P.trimMid), MAT.TRIM);
        pLineThick(g, sxP + s * 1.2, shoulderY + 0.5, sxP + s * 3.0, shoulderY - 2.5, 0.85, () => P.trimHi, MAT.TRIM);
      } else {
        pDisk(g, sxP, shoulderY + 1.4, 3.2, 2.4, (dx, dy) => (dy < -0.2 ? P.armorHi : dy > 0.4 ? P.armorDark : P.armorMid), MAT.TRIM);
        pSet(g, sxP, shoulderY - 0.8, P.trimHi, MAT.TRIM);
      }
    }
  }

  // 4. Neck, Human Face, Hair & Class Headgear
  const neckW = 2.4 * hScale;
  for (let y = shoulderY - 3; y <= shoulderY + 1; y++) {
    for (let dx = -neckW; dx <= neckW; dx += 0.5) {
      pSet(g, cx + dx, y, y === shoulderY - 2 ? P.skinShade : P.skinMid, MAT.SKIN);
    }
  }
  drawHeadgearAndHair(g, cx, headCy, 5.4 * hScale, 5.8 * hScale, profileX, isBack, isSide, sideSign, P, spec, modelCfg);

  // 5. Arms & Tangible Stance-Aware Equipment (NO glowing floating noise!)
  const armSway = isWalk ? walkPh * 1.5 : 0;
  const swingPh = isAtk ? Math.sin((clock * 12) % Math.PI) : 0;
  const atkRot = isAtk ? (0.8 - swingPh * 1.8) : 0;
  const castLift = isCast ? -4.5 : 0;
  const sleeveHi = P.armorHi;
  const sleeveMid = P.armorMid;

  const drawMainHandAndOffhand = (hxR, hyR, hxL, hyL) => {
    // Back order vs front order by direction!
    if (heroId === 'cleric') {
      // Cleric ALWAYS carries solid staff + open book, ONLY conjuring light bow during cast/attack!
      const conjuringBow = stance === 'holy_bow' && (isCast || isAtk);
      const staffBaseX = conjuringBow
        ? hxR - (isSide ? sideSign * 2.5 : 2.2)
        : hxR + (isSide ? sideSign * 1.2 : -0.5);
      const staffTopY = conjuringBow ? headCy - 4 : headCy - 6 + castLift;
      const staffTilt = conjuringBow
        ? (isSide ? -sideSign * 4.0 : -4.2)
        : (isSide ? sideSign * 2.2 : isBack ? 1.5 : -2.2);
      drawSolidStaffFinial(g, staffBaseX, staffTopY, baseY - 2, staffTilt, P, spec.staffTop || 'sun', isCast);
      if (conjuringBow) {
        drawSolidBow(g, hxL + (isSide ? sideSign * 2 : 1.5), hyL - 1, dir, P, isCast, true);
      } else {
        drawOpenHardcoverBook(g, hxL + (isSide ? sideSign * 1.2 : isBack ? -1.5 : 1.2), hyL + 1, P, isBack ? 'back' : isSide ? 'side' : 'front', isCast, sideSign);
      }
      return;
    }

    if (heroId === 'mage') {
      drawSolidStaffFinial(g, hxR + (isSide ? sideSign * 1.2 : -0.5), headCy - 6 + castLift, baseY - 2, isSide ? sideSign * 2.2 : isBack ? 1.5 : -2.2, P, isIceMage ? 'crystal' : spec.headgear === 'shadow_cowl_hat' ? 'crescent' : 'sun', isCast, isIceMage);
      return;
    }

    if (heroId === 'necromancer') {
      if (stance === 'staff' || stance === 'fetish') {
        drawSolidStaffFinial(g, hxR + (isSide ? sideSign * 1.2 : -0.5), headCy - 6 + castLift, baseY - 2, isSide ? sideSign * 2.2 : isBack ? 1.5 : -2.2, P, 'skull', isCast);
        drawFetishSkull(g, hxL, hyL, P, clock);
      } else {
        drawSolidScythe(g, hxR, hyR + castLift, isSide ? sideSign : isBack ? 1 : -1, atkRot, P, true);
      }
      return;
    }

    if (heroId === 'ranger') {
      if (stance === 'dagger') {
        const dx = isSide ? sideSign * 1.0 : 0.6;
        const dy = isAtk ? 0.5 : -0.9;
        drawSolidSword(g, hxR, hyR, dx, dy, 10, 0.9, P);
        drawSolidSword(g, hxL, hyL, isSide ? sideSign * 0.9 : -0.6, dy, 9, 0.85, P);
      } else {
        drawSolidBow(g, hxL + (isSide ? sideSign * 1.2 : 1.5), hyL - 1, dir, P, isAtk || isCast, false);
      }
      return;
    }

    if (heroId === 'paladin') {
      if (stance === 'sword_shield') {
        const sDx = isSide ? sideSign * (isAtk ? 1.1 : 0.7) : isAtk ? 0.8 : -0.45;
        const sDy = isAtk ? -0.2 + swingPh * 0.9 : -0.88;
        drawSolidSword(g, hxR, hyR, sDx, sDy, 15.5, 1.35, P);
        const shCx = isGuard ? cx + profileX * 3.5 : hxL;
        const shCy = isGuard ? waistY - 2 : hyL;
        drawSolidKiteShield(g, shCx, shCy, sideSign, isSide, P, true);
      } else {
        const mDx = isSide ? sideSign * (isAtk ? 1.0 : 0.55) : isAtk ? 0.75 : -0.5;
        const mDy = isAtk ? -0.3 + swingPh * 1.1 : -0.9;
        drawSolidMaul(g, hxR, hyR, mDx, mDy, 16.5, P);
        if (isGuard) drawSolidKiteShield(g, cx + profileX * 3.5, waistY - 2, sideSign, isSide, P, true);
      }
      return;
    }

    // Knight
    if (stance === 'greatsword') {
      const gDx = isSide ? sideSign * (isAtk ? 1.1 : 0.62) : isAtk ? 0.9 : -0.52;
      const gDy = isAtk ? -0.42 + swingPh * 0.72 : -0.9;
      drawSolidSword(g, hxR, hyR, gDx, gDy, 22.0, 1.85, P);
    } else {
      const kDx = isSide ? sideSign * (isAtk ? 1.1 : 0.7) : isAtk ? 0.8 : -0.45;
      const kDy = isAtk ? -0.2 + swingPh * 0.95 : -0.88;
      drawSolidSword(g, hxR, hyR, kDx, kDy, 15.5, 1.35, P);
      const shCx = isGuard ? cx + profileX * 3.5 : hxL;
      const shCy = isGuard ? waistY - 2 : hyL;
      drawSolidKiteShield(g, shCx, shCy, sideSign, isSide, P, false);
    }
  };

  if (isBack) {
    const shR = cx + shoulderHW;
    const hRx = shR + 2.2;
    const hRy = waistY + 1 + castLift;
    pLineThick(g, shR - 1, shoulderY + 2, hRx, hRy, 1.8, () => sleeveMid, MAT.ARMOR);
    pDisk(g, hRx, hRy, 1.5, 1.5, () => P.skinMid, MAT.SKIN);

    const shL = cx - shoulderHW;
    const hLx = shL - 2.4;
    const hLy = waistY - 1;
    pLineThick(g, shL + 1, shoulderY + 2, hLx, hLy, 1.8, () => sleeveMid, MAT.ARMOR);
    pDisk(g, hLx, hLy, 1.4, 1.4, () => P.skinMid, MAT.SKIN);
    drawMainHandAndOffhand(hRx, hRy, hLx, hLy);
  } else if (isSide) {
    const dirM = sideSign;
    const hRx = cx - dirM * 2.0 + armSway * 0.4;
    const hRy = waistY - 1 + castLift;
    const hLx = cx + dirM * 8.6;
    const hLy = waistY + 0.5 + (isCast ? -2.5 : 0);

    // Draw arms cleanly + equipment
    pLineThick(g, cx - dirM * 1.5, shoulderY + 2.5, hRx, hRy, 1.9, () => sleeveHi, MAT.ARMOR);
    pDisk(g, hRx, hRy, 1.6, 1.6, () => P.skinHi, MAT.SKIN);
    pLineThick(g, cx + dirM * 2.5, shoulderY + 3, cx + dirM * 5.2, waistY - 2, 1.9, () => sleeveMid, MAT.ARMOR);
    pLineThick(g, cx + dirM * 5.2, waistY - 2, hLx, hLy, 1.7, () => sleeveHi, MAT.ARMOR);
    pDisk(g, hLx, hLy, 1.5, 1.5, () => P.skinMid, MAT.SKIN);
    drawMainHandAndOffhand(hRx, hRy, hLx, hLy);
  } else {
    const hRx = cx - shoulderHW - 2.6 - armSway * 0.4;
    const hRy = waistY - 0.5 + castLift;
    const hLx = cx + shoulderHW + 2.2 + armSway * 0.4;
    const hLy = waistY + 0.5 + (isCast ? -2.5 : 0);
    pLineThick(g, cx - shoulderHW + 1.0, shoulderY + 2.5, hRx, hRy, 1.9, () => sleeveHi, MAT.ARMOR);
    pDisk(g, hRx, hRy, 1.6, 1.6, () => P.skinHi, MAT.SKIN);
    pLineThick(g, cx + shoulderHW - 1.0, shoulderY + 2.5, hLx, hLy, 1.9, () => sleeveMid, MAT.ARMOR);
    pDisk(g, hLx, hLy, 1.6, 1.6, () => P.skinMid, MAT.SKIN);
    drawMainHandAndOffhand(hRx, hRy, hLx, hLy);
  }
}
