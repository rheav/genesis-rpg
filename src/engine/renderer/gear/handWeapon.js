import { computeWeaponDir, setGear, tintGearCol } from './gearCore.js';
import { GEAR } from '../palette.js';
import { addGlow } from '../pixel.js';

export function drawHandWeapon(frame, map, kind, pose, joints, sx, sy, aim3d, isBack, vis, opts) {
  const hx = joints.handN[0];
  const hy = joints.handN[1];
  const wTint = vis?.weaponTint || vis?.elemAura?.edge || 0;
  const eCore = vis?.elemAura?.core || vis?.weaponTint || 0;

  if (kind === 'paladin') {
    const stance = opts?.weaponStance || 'hammer';
    if (stance === 'sword_shield') {
      // Glowing golden-white Sunblade
      const { dx, dy, sx: px, sy: py, lenScale } = computeWeaponDir(pose, joints, aim3d, -0.92);
      const L = Math.round(20 * lenScale);
      const edgeHi = tintGearCol(GEAR.palHaloCore, eCore, 0.45);
      const bladeMid = tintGearCol(GEAR.palHaloMid, wTint, 0.55);
      const bladeDark = tintGearCol(GEAR.palHaloDark, wTint, 0.55);
      for (let i = -3; i <= 1; i += 0.5) {
        setGear(map, hx + dx * i, hy + dy * i, i < -2 ? GEAR.palHaloCore : GEAR.palCrimsonMid);
      }
      for (let k = -3.0; k <= 3.0; k += 0.5) {
        setGear(map, hx + dx * 2 + px * k, hy + dy * 2 + py * k, Math.abs(k) > 2 ? GEAR.palHaloDark : GEAR.palHaloCore);
      }
      for (let i = 3; i <= L; i += 0.45) {
        const u = (i - 3) / Math.max(1, L - 3);
        const w = u > 0.78 ? (1 - (u - 0.78) / 0.22) * 1.45 : 1.45;
        for (let k = -w; k <= w; k += 0.45) {
          const c = Math.abs(k) < 0.4 ? edgeHi : k > 0 ? edgeHi : u > 0.6 ? bladeMid : bladeDark;
          setGear(map, hx + dx * i + px * k, hy + dy * i + py * k, c);
        }
      }
      if (!isBack) {
        const gCol = vis?.elemAura?.glow ?? (wTint ? (wTint & 0xffffff) : (GEAR.palHaloMid & 0xffffff));
        addGlow(frame, sx + hx + dx * (L * 0.65), sy + hy + dy * (L * 0.65), 14, gCol, 0.38);
      }
      return;
    }

    // Towering 2H Celestial Warhammer (wrapped leather shaft, winged gold collar, twin silver heads & glowing cyan orbs)
    const { dx, dy, sx: px, sy: py, lenScale } = computeWeaponDir(pose, joints, aim3d, -1.08);
    const top = Math.round(16 * lenScale);
    for (let i = -9; i <= top - 4; i += 0.45) {
      const gripStripe = (Math.floor(i + 12) & 1) === 0;
      for (let k = -0.7; k <= 0.7; k += 0.45) {
        setGear(map, hx + dx * i + px * k, hy + dy * i + py * k, gripStripe ? GEAR.leatherHi : GEAR.leatherDark);
      }
    }
    // Golden pommel with cyan core gem
    setGear(map, hx + dx * -10, hy + dy * -10, GEAR.palCoreMid);
    setGear(map, hx + dx * -10 + px, hy + dy * -10 + py, GEAR.palHaloDark);
    setGear(map, hx + dx * -10 - px, hy + dy * -10 - py, GEAR.palHaloDark);

    // Winged gold collar below hammerhead
    for (let k = -3.6; k <= 3.6; k += 0.45) {
      const ak = Math.abs(k);
      const wingUp = ak > 1.8 ? (ak - 1.8) * 0.55 : 0;
      setGear(map, hx + dx * (top - 3 + wingUp) + px * k, hy + dy * (top - 3 + wingUp) + py * k, ak > 2.4 ? GEAR.palHaloCore : GEAR.palHaloMid);
      setGear(map, hx + dx * (top - 2 + wingUp) + px * k, hy + dy * (top - 2 + wingUp) + py * k, GEAR.palHaloDark);
    }

    // Twin broad silver-steel warhammer head blocks + cyan celestial core orbs
    const cOrbHi = tintGearCol(GEAR.palCoreHi, eCore, 0.45);
    const cOrbMid = tintGearCol(GEAR.palCoreMid, wTint, 0.55);
    const cOrbDark = tintGearCol(GEAR.palCoreDark, wTint, 0.6);
    for (let i = top - 1; i <= top + 4; i += 0.45) {
      const u = (i - (top - 1)) / 5;
      for (let k = -5.2; k <= 5.2; k += 0.45) {
        const ak = Math.abs(k);
        if (ak > 4.6 && (u < 0.12 || u > 0.88)) continue;
        let c;
        if (ak <= 1.7 && u >= 0.2 && u <= 0.8) {
          c = ak < 0.85 && u > 0.3 && u < 0.7 ? cOrbHi : cOrbMid;
        } else if (ak <= 2.3 && u >= 0.15 && u <= 0.85) {
          c = GEAR.palHaloMid;
        } else if (ak >= 3.2 && ak <= 4.3 && u >= 0.25 && u <= 0.75) {
          c = ak < 3.8 && u > 0.35 && u < 0.65 ? cOrbHi : cOrbDark;
        } else {
          c = ak > 4.2 ? GEAR.steelHi : u > 0.65 ? GEAR.steelA : GEAR.steelB;
        }
        setGear(map, hx + dx * i + px * k, hy + dy * i + py * k, c);
      }
    }
    if (!isBack) {
      const headX = sx + hx + dx * (top + 1.5);
      const headY = sy + hy + dy * (top + 1.5);
      addGlow(frame, headX, headY, 17, cOrbMid & 0xffffff, 0.46);
      addGlow(frame, headX, headY, 12, GEAR.palHaloMid & 0xffffff, 0.3);
    }
    return;
  }

  if (kind === 'knight' || kind === 'npc_commander') {
    const { dx, dy, sx: px, sy: py, lenScale } = computeWeaponDir(pose, joints, aim3d, -0.92);
    const L = Math.round((kind === 'npc_commander' ? 22 : 20) * lenScale);
    const edgeHi = tintGearCol(GEAR.steelHi, eCore, 0.5);
    const bladeMid = tintGearCol(GEAR.steelA, wTint, 0.62);
    const bladeDark = tintGearCol(GEAR.steelD, wTint, 0.55);
    for (let i = -3; i <= 1; i += 0.5) {
      setGear(map, hx + dx * i, hy + dy * i, i < -2 ? GEAR.gold : GEAR.grip);
    }
    for (let k = -2.8; k <= 2.8; k += 0.5) {
      setGear(map, hx + dx * 2 + px * k, hy + dy * 2 + py * k, Math.abs(k) > 2 ? GEAR.goldD : GEAR.gold);
    }
    for (let i = 3; i <= L; i += 0.45) {
      const u = (i - 3) / Math.max(1, L - 3);
      const w = u > 0.78 ? (1 - (u - 0.78) / 0.22) * 1.4 : 1.4;
      for (let k = -w; k <= w; k += 0.45) {
        const c = k > 0.35 ? edgeHi : k < -0.35 ? bladeDark : bladeMid;
        setGear(map, hx + dx * i + px * k, hy + dy * i + py * k, c);
      }
    }
    if (!isBack && vis?.elemAura) {
      addGlow(frame, sx + hx + dx * (L * 0.7), sy + hy + dy * (L * 0.7), 11, vis.elemAura.glow, 0.36);
    }
  } else if (kind === 'mage') {
    const { dx, dy, sx: px, sy: py, lenScale } = computeWeaponDir(pose, joints, aim3d, -1.36);
    const top = Math.round(16 * lenScale);
    for (let i = -12; i <= top - 1; i += 0.45) {
      const twist = Math.sin(i * 0.48) * 0.65;
      const w = i > top - 4 ? 1.05 : 0.78;
      for (let k = -w; k <= w; k += 0.45) {
        const c = k < -0.25 ? GEAR.gnarlHi : k > 0.3 ? GEAR.gnarlDark : GEAR.gnarlMid;
        setGear(map, hx + dx * i + px * (k + twist), hy + dy * i + py * (k + twist), c);
      }
    }
    setGear(map, hx + dx * (top - 1) + px * 2.2, hy + dy * (top - 1) + py * 2.2, GEAR.gnarlHi);
    setGear(map, hx + dx * top + px * 2.6, hy + dy * top + py * 2.6, GEAR.gnarlMid);
    setGear(map, hx + dx * (top - 1) - px * 2.2, hy + dy * (top - 1) - py * 2.2, GEAR.gnarlMid);
    setGear(map, hx + dx * top - px * 2.6, hy + dy * top - py * 2.6, GEAR.gnarlDark);

    const cCore = tintGearCol(GEAR.crystCore, eCore, 0.45);
    const cBright = tintGearCol(GEAR.crystBright, wTint, 0.65);
    const cMid = tintGearCol(GEAR.crystMid, wTint, 0.68);
    const cDark = tintGearCol(GEAR.crystDark, wTint, 0.72);
    const stampShard = (baseI, tipI, offK, baseW) => {
      for (let i = baseI; i <= tipI; i += 0.42) {
        const u = (i - baseI) / Math.max(1, tipI - baseI);
        const w = baseW * (1 - u * 0.88);
        for (let k = -w; k <= w; k += 0.42) {
          let c = cMid;
          if (u > 0.72 || k < -w * 0.35) c = cCore;
          else if (k < w * 0.25) c = cBright;
          else c = cDark;
          setGear(map, hx + dx * i + px * (offK + k), hy + dy * i + py * (offK + k), c);
        }
      }
    };
    stampShard(top, top + 5.5, -2.1, 1.35);
    stampShard(top, top + 6.0, 2.0, 1.35);
    stampShard(top + 0.5, top + 8.5, 0.0, 1.8);

    const ox = hx + dx * (top + 4.5);
    const oy = hy + dy * (top + 4.5);
    if (!isBack) {
      const gCol = vis?.elemAura?.glow ?? (wTint ? (wTint & 0xffffff) : (GEAR.crystBright & 0xffffff));
      addGlow(frame, sx + ox, sy + oy, 16, gCol, 0.52);
      addGlow(frame, sx + ox, sy + oy, 7, cCore & 0xffffff, 0.42);
    }
  } else if (kind === 'ranger') {
    const { dx, dy, sx: px, sy: py, lenScale } = computeWeaponDir(pose, joints, aim3d, -0.58);
    const L = Math.round(11 * lenScale);
    const edgeHi = tintGearCol(GEAR.steelHi, eCore, 0.52);
    const bladeMid = tintGearCol(GEAR.steelB, wTint, 0.65);
    const bladeDark = tintGearCol(GEAR.steelD, wTint, 0.65);
    for (let i = -2; i <= 1; i += 0.5) {
      setGear(map, hx + dx * i, hy + dy * i, i === 1 ? GEAR.gold : GEAR.leatherDark);
    }
    for (let i = 2; i <= L; i += 0.45) {
      const u = (i - 2) / Math.max(1, L - 2);
      const curve = u * u * 1.4;
      const w = (1 - u * 0.72) * 1.1;
      for (let k = -w; k <= w; k += 0.45) {
        const c = k > 0.25 ? edgeHi : k < -0.25 ? bladeDark : bladeMid;
        setGear(map, hx + dx * i + px * (k + curve), hy + dy * i + py * (k + curve), c);
      }
    }
    if (!isBack && vis?.elemAura) {
      addGlow(frame, sx + hx + dx * 6, sy + hy + dy * 6, 8, vis.elemAura.glow, 0.34);
    }
  } else if (kind === 'necromancer') {
    const stance = opts?.weaponStance || 'scythe';
    if (stance === 'staff') {
      const { dx, dy, sx: px, sy: py, lenScale } = computeWeaponDir(pose, joints, aim3d, -1.32);
      const top = Math.round(16 * lenScale);
      for (let i = -11; i <= top - 2; i += 0.48) {
        const w = i > top - 5 ? 0.95 : 0.72;
        for (let k = -w; k <= w; k += 0.48) {
          setGear(map, hx + dx * i + px * k, hy + dy * i + py * k, k > 0 ? GEAR.boneDark : GEAR.boneMid);
        }
      }
      setGear(map, hx + dx * (top - 1) + px * 2.2, hy + dy * (top - 1) + py * 2.2, GEAR.boneHi);
      setGear(map, hx + dx * (top - 1) - px * 2.2, hy + dy * (top - 1) - py * 2.2, GEAR.boneHi);
      setGear(map, hx + dx * (top + 0.5) + px * 2.6, hy + dy * (top + 0.5) + py * 2.6, GEAR.necroHi);
      setGear(map, hx + dx * (top + 0.5) - px * 2.6, hy + dy * (top + 0.5) - py * 2.6, GEAR.necroHi);
      const ox = hx + dx * (top + 2.8);
      const oy = hy + dy * (top + 2.8);
      const core = tintGearCol(GEAR.blightBright, eCore, 0.45);
      const mid = tintGearCol(GEAR.blightCore, wTint, 0.55);
      for (let dy0 = -2; dy0 <= 2; dy0++) {
        for (let dx0 = -2; dx0 <= 2; dx0++) {
          const d = Math.hypot(dx0, dy0);
          if (d > 2.2) continue;
          setGear(map, ox + dx0, oy + dy0, d < 0.9 ? core : d < 1.6 ? mid : GEAR.soulViolet);
        }
      }
      if (!isBack) {
        const gCol = vis?.elemAura?.glow ?? (wTint ? (wTint & 0xffffff) : (GEAR.blightCore & 0xffffff));
        addGlow(frame, sx + ox, sy + oy, 15, gCol, 0.5);
      }
    } else {
      const { dx, dy, sx: px, sy: py, lenScale } = computeWeaponDir(pose, joints, aim3d, -1.16);
      const top = Math.round(17 * lenScale);
      for (let i = -11; i <= top; i += 0.45) {
        const rib = ((Math.round(i + 15) % 3) === 0);
        for (let k = -0.7; k <= 0.7; k += 0.45) {
          setGear(map, hx + dx * i + px * k, hy + dy * i + py * k, rib ? GEAR.boneHi : k > 0 ? GEAR.boneDark : GEAR.boneMid);
        }
      }
      setGear(map, hx + dx * top, hy + dy * top, GEAR.boneHi);
      setGear(map, hx + dx * top + px, hy + dy * top + py, GEAR.blightCore);
      const edgeHi = tintGearCol(GEAR.necroCyan, eCore, 0.45);
      const bladeMid = tintGearCol(GEAR.blightCore, wTint, 0.55);
      const bladeDark = GEAR.necroHi;
      for (let s = 0; s <= 15; s += 0.45) {
        const u = s / 15;
        const backDrop = -u * u * 7.5 + 1.2;
        const w = (1 - u * 0.72) * 2.2;
        for (let k = -w; k <= w; k += 0.45) {
          const bx = hx + dx * (top + backDrop + k * 0.4) + px * s;
          const by = hy + dy * (top + backDrop + k * 0.4) + py * s;
          const c = k > w * 0.3 ? edgeHi : k > -w * 0.2 ? bladeMid : bladeDark;
          setGear(map, bx, by, c);
        }
      }
      if (!isBack) {
        const gx = sx + hx + dx * (top - 1) + px * 7;
        const gy = sy + hy + dy * (top - 1) + py * 7;
        const gCol = vis?.elemAura?.glow ?? (wTint ? (wTint & 0xffffff) : (GEAR.blightCore & 0xffffff));
        addGlow(frame, gx, gy, 15, gCol, 0.46);
      }
    }
  } else if (kind === 'cleric') {
    const stance = opts?.weaponStance || 'holy_bow';
    if (stance === 'holy_bow') {
      setGear(map, hx, hy, GEAR.palHaloCore);
      setGear(map, hx + Math.round(aim3d.fwdX), hy, GEAR.azureHi);
    } else {
      const clock = opts?.clock ?? 0;
      const { dx, dy, sx: px, sy: py, lenScale } = computeWeaponDir(pose, joints, aim3d, -1.24);
      const top = Math.round(16 * lenScale);
      const goldHi = tintGearCol(GEAR.palHaloCore, eCore, 0.45);
      const goldMid = tintGearCol(GEAR.palHaloMid, wTint, 0.55);
      for (let i = -10; i <= top; i += 0.45) {
        const wrap = i > top - 4;
        for (let k = -0.65; k <= 0.65; k += 0.45) {
          setGear(map, hx + dx * i + px * k, hy + dy * i + py * k, wrap ? goldMid : k > 0 ? GEAR.ivoryDark : GEAR.ivoryHi);
        }
      }
      setGear(map, hx + dx * (top + 1) + px * 1.4, hy + dy * (top + 1) + py * 1.4, goldHi);
      setGear(map, hx + dx * (top + 2) + px * 2.5, hy + dy * (top + 2) + py * 2.5, goldMid);
      setGear(map, hx + dx * (top + 1.5) + px * 3.5, hy + dy * (top + 1.5) + py * 3.5, goldMid);
      const sway = Math.sin(clock * 3.8) * 0.6;
      const cx = hx + dx * (top - 0.5) + px * (3.6 + sway);
      const cy = hy + dy * (top - 0.5) + py * (3.6 + sway) + 2;
      setGear(map, cx, cy - 2, GEAR.palHaloDark);
      setGear(map, cx - 1, cy - 1, goldMid);
      setGear(map, cx, cy - 1, GEAR.holyWhite);
      setGear(map, cx + 1, cy - 1, goldMid);
      setGear(map, cx - 1, cy, GEAR.azureMid);
      setGear(map, cx, cy, goldHi);
      setGear(map, cx + 1, cy, GEAR.azureMid);
      setGear(map, cx, cy + 1, goldMid);
      if (!isBack) {
        const gCol = vis?.elemAura?.glow ?? (wTint ? (wTint & 0xffffff) : (GEAR.palHaloMid & 0xffffff));
        addGlow(frame, sx + cx, sy + cy, 15, gCol, 0.48);
      }
    }
  } else if (kind === 'npc_blacksmith') {
    const { dx, dy, sx: px, sy: py, lenScale } = computeWeaponDir(pose, joints, aim3d, -1.05);
    const top = Math.round(13 * lenScale);
    for (let i = -3; i <= top; i += 0.5) {
      setGear(map, hx + dx * i, hy + dy * i, GEAR.woodD);
    }
    for (let i = top - 2; i <= top + 2; i += 0.45) {
      for (let k = -3.4; k <= 3.4; k += 0.45) {
        const hot = Math.abs(k) > 2.3;
        setGear(map, hx + dx * i + px * k, hy + dy * i + py * k, hot ? GEAR.emberMid : k > 0 ? GEAR.steelB : GEAR.steelD);
      }
    }
    if (!isBack) addGlow(frame, sx + hx + dx * top, sy + hy + dy * top, 12, GEAR.emberMid & 0xffffff, 0.42);
  } else if (kind === 'npc_alchemist') {
    const fxOff = Math.round(aim3d.fwdX * 2);
    setGear(map, hx + fxOff, hy - 3, GEAR.leatherHi);
    for (let dy = -2; dy <= 2; dy++) {
      const hw = dy <= -1 ? 1 : 2.2;
      for (let dx0 = -Math.ceil(hw); dx0 <= Math.ceil(hw); dx0++) {
        const c = dy <= -1 ? GEAR.alchFlaskHi : dx0 < 0 ? GEAR.alchFlaskHi : GEAR.alchFlask;
        setGear(map, hx + fxOff + dx0, hy + dy, c);
      }
    }
    if (!isBack) addGlow(frame, sx + hx + fxOff, sy + hy, 11, GEAR.alchFlask & 0xffffff, 0.45);
  } else if (kind === 'axe') {
    const { dx, dy, sx: px, sy: py, lenScale } = computeWeaponDir(pose, joints, aim3d, -0.82);
    const top = Math.round(16 * lenScale);
    for (let i = -5; i <= top; i += 0.5) {
      setGear(map, hx + dx * i, hy + dy * i, i > top - 4 ? GEAR.steelD : GEAR.woodD);
    }
    for (let i = top - 5; i <= top + 1; i += 0.45) {
      const u = (i - (top - 5)) / 6;
      const reach = 4.8 + Math.sin(u * Math.PI) * 2.4;
      for (let k = 0; k <= reach; k += 0.45) {
        if (u > 0.35 && u < 0.62 && k > reach - 1.6) continue;
        let c = GEAR.steelD;
        if (k > reach - 1.3) c = GEAR.steelHi;
        else if (k > reach - 2.4) c = GEAR.steelB;
        else if (u < 0.25) c = GEAR.rust;
        setGear(map, hx + dx * i + px * k, hy + dy * i + py * k, c);
      }
    }
  } else if (kind === 'staff') {
    const { dx, dy, sx: px, sy: py, lenScale } = computeWeaponDir(pose, joints, aim3d, -1.3);
    const top = Math.round(16 * lenScale);
    for (let i = -9; i <= top - 2; i += 0.5) {
      setGear(map, hx + dx * i, hy + dy * i, i > top - 5 ? GEAR.steelD : GEAR.gripD);
    }
    setGear(map, hx + dx * (top - 1) + px * 2, hy + dy * (top - 1) + py * 2, GEAR.steelB);
    setGear(map, hx + dx * (top - 1) - px * 2, hy + dy * (top - 1) - py * 2, GEAR.steelB);
    setGear(map, hx + dx * (top + 1) + px * 2.2, hy + dy * (top + 1) + py * 2.2, GEAR.steelD);
    setGear(map, hx + dx * (top + 1) - px * 2.2, hy + dy * (top + 1) - py * 2.2, GEAR.steelD);
    const ox = hx + dx * (top + 1.2);
    const oy = hy + dy * (top + 1.2);
    for (let oy0 = -1.5; oy0 <= 1.5; oy0++) {
      for (let ox0 = -1.5; ox0 <= 1.5; ox0++) {
        const d = Math.hypot(ox0, oy0);
        if (d > 1.8) continue;
        setGear(map, ox + ox0, oy + oy0, d < 0.8 ? GEAR.emberHi : d < 1.3 ? GEAR.emberMid : GEAR.emberDark);
      }
    }
    if (!isBack) addGlow(frame, sx + ox, sy + oy, 14, GEAR.emberMid & 0xffffff, 0.45);
  }
}
