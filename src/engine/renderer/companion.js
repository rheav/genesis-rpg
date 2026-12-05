import { addGlow, putPixel } from './pixel.js';
import { CHEST_GLOW_RGB, CORE_COL, CORE_HI, GEAR, WEATHER_COL } from './palette.js';
import { commitGearPixels, setGear } from './gear/gearCore.js';

export function drawCompanion(frame, comp, player, sx, sy, clock) {
  const kind = comp.kind || player?.id || 'knight';
  const hasFx = Boolean(comp.fx || (Array.isArray(comp.fxList) && comp.fxList.length > 0));
  if (hasFx && kind !== 'seraph' && kind !== 'raven' && kind !== 'dove') return;

  if (kind === 'raven' || kind === 'necromancer') {
    const beat = Math.sin(clock * 12) > 0 ? -1 : 1;
    const face = (comp.face ?? player?.face ?? 1) < 0 ? -1 : 1;
    addGlow(frame, sx, sy, 14, GEAR.blightCore & 0xffffff, 0.32 + 0.08 * Math.sin(clock * 6));
    addGlow(frame, sx, sy, 9, GEAR.soulViolet & 0xffffff, 0.22);

    const ravenMap = new Map();
    for (const side of [-1, 1]) {
      setGear(ravenMap, side * 2, -1 + beat, GEAR.necroHi);
      setGear(ravenMap, side * 3, -2 + beat, GEAR.soulViolet);
      setGear(ravenMap, side * 4, -1 + beat, GEAR.blightCore);
      setGear(ravenMap, side * 2, beat, GEAR.necroMid);
      setGear(ravenMap, side * 3, 1 + beat, GEAR.necroDark);
    }
    setGear(ravenMap, 0, -2, GEAR.necroHi);
    setGear(ravenMap, face, -2, GEAR.boneHi);
    setGear(ravenMap, face * 2, -2, GEAR.boneMid);
    setGear(ravenMap, face, -1, GEAR.blightBright);
    setGear(ravenMap, 0, -1, GEAR.necroMid);
    setGear(ravenMap, 0, 0, GEAR.necroDark);
    setGear(ravenMap, -face, 1, GEAR.blightDark);
    commitGearPixels(frame, ravenMap, sx, sy, 1, null);
    return;
  }

  if (kind === 'dove' || kind === 'cleric') {
    const beat = Math.sin(clock * 11) > 0 ? -1 : 1;
    const face = (comp.face ?? player?.face ?? 1) < 0 ? -1 : 1;
    addGlow(frame, sx, sy, 15, GEAR.palHaloMid & 0xffffff, 0.36 + 0.08 * Math.sin(clock * 6));
    addGlow(frame, sx, sy, 8, GEAR.azureHi & 0xffffff, 0.22);

    const doveMap = new Map();
    for (let dx = -1; dx <= 1; dx++) {
      setGear(doveMap, dx, -4, dx === 0 ? GEAR.palHaloCore : GEAR.palHaloMid);
    }
    for (const side of [-1, 1]) {
      setGear(doveMap, side * 2, -1 + beat, GEAR.ivoryHi);
      setGear(doveMap, side * 3, -2 + beat, GEAR.ivoryHi);
      setGear(doveMap, side * 4, -1 + beat, GEAR.palHaloCore);
      setGear(doveMap, side * 2, beat, GEAR.ivoryMid);
      setGear(doveMap, side * 3, 1 + beat, GEAR.palHaloMid);
    }
    setGear(doveMap, 0, -2, GEAR.ivoryHi);
    setGear(doveMap, face, -1, GEAR.palHaloCore);
    setGear(doveMap, face * 2, -1, GEAR.palHaloMid);
    setGear(doveMap, 0, -1, GEAR.ivoryHi);
    setGear(doveMap, 0, 0, GEAR.azureHi);
    setGear(doveMap, -face, 1, GEAR.ivoryMid);
    commitGearPixels(frame, doveMap, sx, sy, 1, null);
    return;
  }

  if (kind === 'seraph') {
    const beat = Math.sin(clock * 11) > 0 ? -1 : 1;
    const face = (comp.face ?? player?.face ?? 1) < 0 ? -1 : 1;
    addGlow(frame, sx, sy, 15, GEAR.palHaloMid & 0xffffff, 0.36 + 0.08 * Math.sin(clock * 6));
    addGlow(frame, sx, sy, 7, GEAR.palCoreMid & 0xffffff, 0.25);

    const seraphMap = new Map();
    for (let dx = -2; dx <= 2; dx++) {
      setGear(seraphMap, dx, -4, Math.abs(dx) <= 1 ? GEAR.palHaloCore : GEAR.palHaloMid);
    }
    for (const side of [-1, 1]) {
      setGear(seraphMap, side * 2, -1 + beat, GEAR.palHaloCore);
      setGear(seraphMap, side * 3, -2 + beat, GEAR.palHaloCore);
      setGear(seraphMap, side * 4, -1 + beat, GEAR.palHaloMid);
      setGear(seraphMap, side * 2, beat, GEAR.palHaloMid);
      setGear(seraphMap, side * 3, 1 + beat, GEAR.palHaloDark);
    }
    setGear(seraphMap, 0, -2, GEAR.palHaloCore);
    setGear(seraphMap, 0, -1, GEAR.palTabardHi);
    setGear(seraphMap, face, -1, GEAR.palHaloCore);
    setGear(seraphMap, 0, 0, GEAR.palCoreHi);
    setGear(seraphMap, 0, 1, GEAR.palHaloMid);
    setGear(seraphMap, 0, 2, GEAR.palHaloDark);
    commitGearPixels(frame, seraphMap, sx, sy, 1, null);
    return;
  }

  if (kind === 'ranger' || kind === 'bird' || kind === 'hawk') {
    const flap = Math.sin(clock * 14) > 0 ? -2 : 2;
    const face = (comp.face ?? player?.face ?? 1) < 0 ? -1 : 1;
    // Hawk body + flapping emerald/amber wings
    putPixel(frame, sx, sy, GEAR.leatherHi, 1, null, true);
    putPixel(frame, sx + face, sy, GEAR.leatherMid, 1, null, true);
    putPixel(frame, sx + face * 2, sy, GEAR.gold, 1, null, true);
    putPixel(frame, sx - face, sy, GEAR.rangerHi, 1, null, true);
    putPixel(frame, sx - face * 2, sy + 1, GEAR.rangerDark, 1, null, true);
    putPixel(frame, sx - 1, sy + flap, GEAR.rangerHi, 1, null, true);
    putPixel(frame, sx - 2, sy + flap, GEAR.leatherHi, 1, null, true);
    putPixel(frame, sx + 1, sy - 1, GEAR.rangerMid, 1, null, true);
    addGlow(frame, sx, sy, 9, WEATHER_COL.fireflyGlow, 0.22);
  } else if (kind === 'mage' || kind === 'wisp' || kind === 'arcane-orb') {
    addGlow(frame, sx, sy, 14, CORE_COL & 0xffffff, 0.36 + 0.08 * Math.sin(clock * 6));
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        if (dx * dx + dy * dy > 5) continue;
        const c = dx === 0 && dy === 0 ? CORE_HI : Math.abs(dx) + Math.abs(dy) <= 2 ? CORE_COL : GEAR.crystDark;
        putPixel(frame, sx + dx, sy + dy, c, 1, null, true);
      }
    }
    const mx = Math.round(sx + Math.cos(clock * 5) * 5);
    const my = Math.round(sy + Math.sin(clock * 5) * 3);
    putPixel(frame, mx, my, WEATHER_COL.shrineRune, 0.9);
  } else {
    // Knight squire radiant golden mini shield + floating halo
    addGlow(frame, sx, sy, 13, CHEST_GLOW_RGB, 0.34);
    for (let dx = -2; dx <= 2; dx++) {
      putPixel(frame, sx + dx, sy - 4, Math.abs(dx) <= 1 ? GEAR.goldHi : GEAR.gold, 1, null, true);
    }
    for (let dy = -2; dy <= 2; dy++) {
      const hw = dy === 2 ? 1 : 2;
      for (let dx = -hw; dx <= hw; dx++) {
        const edge = Math.abs(dx) === hw || dy === -2 || dy === 2;
        putPixel(frame, sx + dx, sy + dy, edge ? GEAR.steelHi : dx === 0 ? GEAR.gold : GEAR.shieldRed, 1, null, true);
      }
    }
  }
}
