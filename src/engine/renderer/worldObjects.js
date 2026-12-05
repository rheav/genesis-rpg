import { rand } from '../../../vendor/pixelfx/src/core/index.js';
import { DESTR, EVENT_RIFT_COL, GEAR, HP_FILL, HP_HI, KEYCAP_INK, MINE_GLOW_RGB, PIL_THEMES, WEATHER_COL } from './palette.js';
import { addGlow, putPixel, resolveSkin, tintColor } from './pixel.js';
import { drawTinyBar } from './overlays.js';

const PILLAR_CACHE = new WeakMap();
const DESTR_CACHE = new Map();

function buildPillarSprite(p) {
  const PIL = PIL_THEMES[p.theme] || PIL_THEMES.courtyard;
  const r = p.radius || 14;
  const h = p.height || 64;
  const seed = p.seed || 11;
  const capRy = Math.max(3, Math.round(r * 0.42));
  const shaftTop = -h;

  const xs = [];
  const ys = [];
  const cs = [];
  const push = (lx, ly, c) => {
    xs.push(lx);
    ys.push(ly);
    cs.push(c);
  };

  const topR = r + 2;
  for (let py = shaftTop - capRy; py <= shaftTop + 5; py++) {
    for (let dx = -topR - 1; dx <= topR + 1; dx++) {
      if (py <= shaftTop + capRy) {
        const dy = (py - shaftTop) / capRy;
        const d2 = (dx / topR) ** 2 + dy * dy;
        if (d2 > 1.15) continue;
        if (p.broken && dx > 2 && py < shaftTop + (dx - 2) * 0.45) continue;
        const onOutline = d2 > 0.88 || (p.broken && dx > 1 && Math.abs(py - (shaftTop + (dx - 2) * 0.45)) < 1.1);
        if (onOutline) {
          push(dx, py, PIL.ink);
        } else {
          const lit = -dx / topR;
          push(dx, py, lit > 0.35 ? PIL.hi : lit > -0.1 ? PIL.lit : lit > -0.5 ? PIL.mid : PIL.dark);
        }
      } else {
        const cw = topR - (py - (shaftTop + capRy));
        if (Math.abs(dx) > cw) continue;
        if (Math.abs(dx) >= cw - 0.9 || py === shaftTop + 5) push(dx, py, PIL.ink);
        else push(dx, py, dx < -cw * 0.3 ? PIL.lit : dx < cw * 0.25 ? PIL.mid : PIL.dark);
      }
    }
  }

  const shaftStart = shaftTop + 6;
  const baseStart = -6;
  for (let py = shaftStart; py <= 0; py++) {
    const isBase = py >= baseStart;
    const curR = isBase ? r + (py > -3 ? 2 : 1) : r;
    const ryFoot = Math.max(3, Math.round(curR * 0.42));
    const bandRow = Math.floor((py - shaftStart) / 14);
    const isRuneBand = py >= shaftTop + Math.round(h * 0.45) && py <= shaftTop + Math.round(h * 0.54);

    for (let dx = -curR; dx <= curR; dx++) {
      if (py > -ryFoot) {
        const ell = (dx / curR) ** 2 + ((py + ryFoot * 0.25) / ryFoot) ** 2;
        if (ell > 1.05) continue;
        if (ell > 0.82 && py >= -1) {
          push(dx, py, PIL.ink);
          continue;
        }
      }

      if (Math.abs(dx) === curR || (isBase && py === baseStart && Math.abs(dx) <= curR)) {
        push(dx, py, PIL.ink);
        continue;
      }

      if (p.broken && Math.abs(dx) > curR - 2 && rand(Math.floor(py / 4), dx, seed) > 0.72) {
        push(dx, py, PIL.ink);
        continue;
      }

      const nx = dx / curR;
      let col;
      if ((py - shaftStart) % 14 === 0 && !isBase) {
        col = PIL.deep;
      } else if (isRuneBand && Math.abs(dx) < curR - 2 && (Math.abs(dx) % 4 === 1) && py % 2 === 0) {
        col = PIL.rune;
      } else {
        const flute = Math.sin(nx * Math.PI * 3.5) * 0.14;
        const shade = -nx * 0.75 + flute + (rand(dx, py, seed) - 0.5) * 0.08;
        col = shade > 0.48 ? PIL.hi : shade > 0.12 ? PIL.lit : shade > -0.24 ? PIL.mid : shade > -0.58 ? PIL.dark : PIL.deep;
        if (rand(Math.floor(dx / 2), bandRow, seed + 5) > 0.9 && (py % 3 === 0)) {
          col = PIL.deep;
        }
      }

      if (py > -10 && rand(dx, py, seed + 17) > 0.68 && nx < 0.4) {
        col = py > -5 ? PIL.mossD : PIL.moss;
      }

      push(dx, py, col);
    }
  }

  return {
    n: xs.length,
    xs: new Int16Array(xs),
    ys: new Int16Array(ys),
    color: new Uint32Array(cs),
  };
}

export function drawPillar(frame, p, sx, sy) {
  let sprite = PILLAR_CACHE.get(p);
  if (!sprite) {
    sprite = buildPillarSprite(p);
    PILLAR_CACHE.set(p, sprite);
  }
  const W = frame.w;
  const H = frame.h;
  const C = frame.color;
  const L = frame.light;
  const { n, xs, ys, color } = sprite;
  for (let i = 0; i < n; i++) {
    const px = sx + xs[i];
    const py = sy + ys[i];
    if (px < 0 || py < 0 || px >= W || py >= H) continue;
    const idx = py * W + px;
    C[idx] = color[i];
    L[idx] = 0;
  }
}

function buildDestructibleSprite(kind) {
  const xs = [];
  const ys = [];
  const cs = [];
  const push = (lx, ly, c) => {
    xs.push(lx);
    ys.push(ly);
    cs.push(c);
  };

  if (kind === 'barrel') {
    // 2.5D explosive iron-bound red barrel (18w x 22h, feet at y=0)
    for (let ly = -21; ly <= 0; ly++) {
      const v = (ly + 21) / 21;
      const bulge = Math.sin(v * Math.PI);
      const hw = Math.round(6.2 + bulge * 2.2);
      const isTopRim = ly === -20 || ly === -19;
      const isBand = ly === -16 || ly === -15 || ly === -6 || ly === -5;

      for (let dx = -hw; dx <= hw; dx++) {
        if (ly === -21 || ly === 0 || Math.abs(dx) === hw) {
          push(dx, ly, DESTR.ink);
          continue;
        }
        const nx = dx / Math.max(1, hw);
        if (isTopRim) {
          push(dx, ly, ly === -20 ? DESTR.ironHi : DESTR.woodDark);
          continue;
        }
        if (isBand) {
          const rivet = Math.abs(dx) % 4 === 1;
          push(dx, ly, rivet ? DESTR.ironHi : nx < 0 ? DESTR.ironMid : DESTR.ironDark);
          continue;
        }
        // Explosive flame rune badge on center
        if (ly >= -12 && ly <= -9 && Math.abs(dx) <= 2) {
          push(dx, ly, Math.abs(dx) <= 1 && ly >= -11 && ly <= -10 ? DESTR.hazardHi : DESTR.hazardGlow);
          continue;
        }
        const stave = Math.abs(dx) % 3 === 0;
        let c = nx < -0.25 ? DESTR.barrelHi : nx < 0.35 ? DESTR.barrelMid : DESTR.barrelDark;
        if (stave && nx > -0.5) c = DESTR.barrelDark;
        push(dx, ly, c);
      }
    }
  } else {
    // 2.5D reinforced wooden supply crate (20w x 20h, feet at y=0)
    const hw = 9;
    for (let ly = -19; ly <= 0; ly++) {
      for (let dx = -hw; dx <= hw; dx++) {
        const isBorder = ly === -19 || ly === 0 || Math.abs(dx) === hw;
        if (isBorder) {
          push(dx, ly, DESTR.ink);
          continue;
        }
        if (ly === -13) {
          push(dx, ly, DESTR.ink);
          continue;
        }
        // Corner iron brackets
        const nearCorner = (Math.abs(dx) >= hw - 2) && (ly <= -16 || (ly <= -11 && ly >= -13) || ly >= -3);
        if (nearCorner) {
          push(dx, ly, dx < 0 ? DESTR.ironHi : DESTR.ironDark);
          continue;
        }
        if (ly < -13) {
          // Top lit lid face
          const plank = Math.abs(dx) % 5 === 0;
          push(dx, ly, plank ? DESTR.woodMid : DESTR.woodHi);
          continue;
        }
        // Front face with frame & diagonal crossbrace
        const frameEdge = ly === -12 || ly === -1 || Math.abs(dx) === hw - 1;
        const diag = Math.abs((ly + 6.5) - dx * 0.68) < 1.2;
        if (frameEdge) {
          push(dx, ly, ly === -12 || dx < 0 ? DESTR.woodLit : DESTR.woodMid);
        } else if (diag) {
          push(dx, ly, dx < 0 ? DESTR.woodHi : DESTR.woodLit);
        } else {
          const plank = (ly + 12) % 4 === 0;
          push(dx, ly, plank ? DESTR.woodDark : DESTR.woodMid);
        }
      }
    }
  }

  return {
    n: xs.length,
    xs: new Int16Array(xs),
    ys: new Int16Array(ys),
    color: new Uint32Array(cs),
  };
}

export function drawDestructible(frame, d, sx, sy, clock) {
  const kind = d.kind === 'barrel' ? 'barrel' : 'crate';
  let sprite = DESTR_CACHE.get(kind);
  if (!sprite) {
    sprite = buildDestructibleSprite(kind);
    DESTR_CACHE.set(kind, sprite);
  }
  const skinInfo = d.flashTimer > 0 ? resolveSkin('flash', Math.min(1, d.flashTimer * 12)) : null;
  const W = frame.w;
  const H = frame.h;
  const C = frame.color;
  const L = frame.light;
  const { n, xs, ys, color } = sprite;

  for (let i = 0; i < n; i++) {
    const px = sx + xs[i];
    const py = sy + ys[i];
    if (px < 0 || py < 0 || px >= W || py >= H) continue;
    const idx = py * W + px;
    C[idx] = tintColor(color[i], skinInfo);
    L[idx] = 0;
  }

  if (kind === 'barrel') {
    const pulse = 0.25 + 0.1 * Math.sin(clock * 6 + (d.wx || 0) * 0.1);
    addGlow(frame, sx, sy - 10, 14, DESTR.hazardGlow, pulse);
  }

  if (d.hp > 0 && d.maxHp > 0 && d.hp < d.maxHp) {
    drawTinyBar(frame, sx, sy - 25, d.hp, d.maxHp, HP_FILL, HP_HI);
  }
}

export function drawStashOverlay(frame, d, sx, sy, clock) {
  addGlow(frame, sx, sy - 10, 20, MINE_GLOW_RGB, 0.32 + 0.08 * Math.sin(clock * 5));
  for (let i = 0; i < 3; i++) {
    const u = (clock * 0.65 + i * 0.33) % 1;
    const px = Math.round(sx + Math.sin(clock * 3 + i * 2.1) * 9);
    const py = Math.round(sy - 14 - u * 12);
    putPixel(frame, px, py, i === 0 ? GEAR.goldHi : GEAR.gold, 1 - u * 0.6);
  }
}

export function drawBossRushShrine(frame, d, sx, sy, clock) {
  const hasBase = Boolean(d.spriteId || d.fx);
  if (!hasBase) {
    // Obsidian Boss-Rush obelisk with glowing violet-gold rune core
    for (let dy = -24; dy <= 0; dy++) {
      const hw = dy >= -3 ? 6 : dy >= -7 ? 5 : dy <= -21 ? 2 : 4;
      for (let dx = -hw; dx <= hw; dx++) {
        const edge = Math.abs(dx) === hw || dy === -24 || dy === 0;
        let c = edge ? KEYCAP_INK : dx < 0 ? WEATHER_COL.shrineHi : dx > 2 ? WEATHER_COL.shrineDark : WEATHER_COL.shrineMid;
        if (!edge && Math.abs(dx) <= 1 && dy <= -8 && dy >= -18) {
          c = (dy & 1) === 0 ? WEATHER_COL.shrineRune : WEATHER_COL.shrineRuneHi;
        }
        putPixel(frame, sx + dx, sy + dy, c, 1, null, true);
      }
    }
    const floatY = Math.round(-29 + Math.sin(clock * 4) * 1.5);
    for (let dy = -2; dy <= 2; dy++) {
      const hw = Math.abs(dy) === 2 ? 0 : Math.abs(dy) === 1 ? 1 : 2;
      for (let dx = -hw; dx <= hw; dx++) {
        putPixel(frame, sx + dx, sy + floatY + dy, dx === 0 && dy === 0 ? WEATHER_COL.shrineRuneHi : WEATHER_COL.shrineRune, 1, null, true);
      }
    }
  }
  const pulse = Math.sin(clock * 4.5);
  addGlow(frame, sx, sy - 18, 28, EVENT_RIFT_COL & 0xffffff, 0.36 + 0.1 * pulse);
  addGlow(frame, sx, sy - 26, 14, MINE_GLOW_RGB, 0.25);
  for (let i = 0; i < 4; i++) {
    const a = clock * 2.5 + i * Math.PI * 0.5;
    const ox = Math.round(sx + Math.cos(a) * 13);
    const oy = Math.round(sy - 18 + Math.sin(a) * 5);
    putPixel(frame, ox, oy, (i & 1) === 0 ? WEATHER_COL.shrineRuneHi : WEATHER_COL.shrineRune, 0.9);
  }
}
