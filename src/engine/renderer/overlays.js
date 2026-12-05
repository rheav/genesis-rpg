import { FONTS, clamp, mix, textWidth } from '../../../vendor/pixelfx/src/core/index.js';
import { AIM_CORE, HP_BG, HP_FILL, HP_HI, HP_INK, POSTURE_FILL, POSTURE_HI, STAGGER_FILL, STAGGER_HI, TEXT_DEFAULT_GOLD, TEXT_DEFAULT_WHITE, TEXT_OUTLINE_DEFAULT } from './palette.js';
import { putPixel, toUint32Color } from './pixel.js';
import { TEXT_OUTLINE_OFFSETS } from './spriteTables.js';

export function drawTinyBar(frame, sx, y0, val, maxVal, fillCol, hiCol, barH = 4) {
  const barW = 22;
  const x0 = clamp(Math.round(sx - barW * 0.5), 2, frame.w - barW - 2);
  const ry0 = clamp(Math.round(y0), 3, frame.h - barH - 2);
  const ratio = clamp((val || 0) / Math.max(1, maxVal || 1), 0, 1);
  const fillW = val > 0 ? Math.max(1, Math.round((barW - 2) * ratio)) : 0;

  for (let py = 0; py < barH; py++) {
    for (let px = 0; px < barW; px++) {
      const gx = x0 + px;
      const gy = ry0 + py;
      const idx = gy * frame.w + gx;
      if (px === 0 || px === barW - 1 || py === 0 || py === barH - 1) {
        frame.color[idx] = HP_INK;
      } else if (px - 1 < fillW) {
        frame.color[idx] = py === 1 && barH >= 4 ? hiCol : fillCol;
      } else {
        frame.color[idx] = HP_BG;
      }
      frame.light[idx] = 0;
    }
  }
}

export function drawMonsterBars(frame, sx, sy, m, clock) {
  const maxHp = Math.max(1, m.maxHp || 1);
  const hp = clamp(m.hp || 0, 0, maxHp);
  const headOffset = m.barOffset ?? (m.targetObj ? 56 : m.kind === 'skull' ? 64 : m.kind === 'slime' ? 32 : 46);
  const y0 = clamp(Math.round(sy - headOffset), 3, frame.h - 10);

  drawTinyBar(frame, sx, y0, hp, maxHp, HP_FILL, HP_HI, 4);

  if (m.maxPosture > 0) {
    const staggered = (m.staggeredTimer || 0) > 0;
    const flash = staggered && (Math.floor(clock * 14) & 1) === 0;
    const fill = staggered ? (flash ? STAGGER_HI : STAGGER_FILL) : POSTURE_FILL;
    const hi = staggered ? STAGGER_HI : POSTURE_HI;
    const val = staggered ? m.maxPosture : clamp(m.posture || 0, 0, m.maxPosture);
    drawTinyBar(frame, sx, y0 + 4, val, m.maxPosture, fill, hi, 3);
  }
}

export function blitTransitionFrame(destFrame, transFrame) {
  const tw = transFrame.w;
  const th = transFrame.h;
  const dw = destFrame.w;
  const dh = destFrame.h;
  const sC = transFrame.color;
  const sL = transFrame.light;
  const dC = destFrame.color;
  const dL = destFrame.light;

  for (let y = 0; y < dh; y++) {
    const sy = ((y * th) / dh) | 0;
    const sRow = sy * tw;
    const dRow = y * dw;
    for (let x = 0; x < dw; x++) {
      const sx = ((x * tw) / dw) | 0;
      const si = sRow + sx;
      const di = dRow + x;
      const tc = sC[si];
      if (tc) {
        const ta = tc >>> 24;
        if (ta === 255) {
          dC[di] = tc;
        } else if (ta > 0) {
          const da = (dC[di] >>> 24) / 255;
          const fa = ta / 255;
          const oa = fa + da * (1 - fa);
          if (oa > 0.004) {
            const k = fa / oa;
            const d = dC[di];
            const r = (((tc & 255) * k + (d & 255) * (1 - k)) & 255);
            const g = ((((tc >>> 8) & 255) * k + ((d >>> 8) & 255) * (1 - k)) & 255);
            const b = ((((tc >>> 16) & 255) * k + ((d >>> 16) & 255) * (1 - k)) & 255);
            dC[di] = (((oa * 255) & 255) << 24) | (b << 16) | (g << 8) | r;
          }
        }
      }
      const tl = sL[si];
      if (tl & 0xffffff) {
        const dl = dL[di];
        const r = Math.min(255, (dl & 255) + (tl & 255));
        const g = Math.min(255, ((dl >>> 8) & 255) + ((tl >>> 8) & 255));
        const b = Math.min(255, ((dl >>> 16) & 255) + ((tl >>> 16) & 255));
        dL[di] = (255 << 24) | (b << 16) | (g << 8) | r;
      }
    }
  }
}

export function drawCompactFloatingText(frame, ft, camera, shakeX, shakeY) {
  const str = String(ft.text).trim();
  if (!str) return;

  const dur = Math.max(0.12, ft.duration || 0.56);
  const age = ft.age ?? ft.fx?.t ?? 0;
  const u = clamp(age / dur, 0, 1);
  const alpha = u > 0.68 ? clamp(1 - (u - 0.68) / 0.32, 0, 1) : 1;
  if (alpha <= 0.04) return;

  const fontKey = !ft.isMinor && (ft.isCrit || ft.isTag || ft.big) ? 'big' : 'mini';
  const font = FONTS[fontKey];
  const totalW = textWidth(str, fontKey);
  if (totalW <= 0) return;

  const pos = camera.worldToScreen(ft.wx ?? 0, ft.wz ?? 0, ft.wy ?? 0);
  const x0 = Math.round(pos.sx + shakeX - totalW * 0.5);
  const y0 = Math.round(pos.sy + shakeY - font.h - (age < 0.045 ? 1 : 0));
  if (x0 + totalW + 2 < 0 || x0 - 2 >= frame.w || y0 + font.h + 2 < 0 || y0 - 2 >= frame.h) return;

  const paletteColor = Array.isArray(ft.palette) && ft.palette.length ? ft.palette[ft.palette.length - 1] : null;
  const fillBase = ft.color
    ? toUint32Color(ft.color)
    : paletteColor
      ? toUint32Color(paletteColor)
      : ft.isCrit
        ? TEXT_DEFAULT_GOLD
        : TEXT_DEFAULT_WHITE;
  const fillCol = age < 0.045 ? (mix(fillBase, AIM_CORE, 0.6) >>> 0) : fillBase;
  const topCol = fontKey === 'big' ? (mix(fillCol, AIM_CORE, 0.32) >>> 0) : fillCol;
  const outlineCol = ft.outline ? toUint32Color(ft.outline) : TEXT_OUTLINE_DEFAULT;
  const glyphs = font.glyphs;

  // Pass 1: crisp 1px dark outline + 1px bottom-right shadow
  let cx = x0;
  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    const g = glyphs[ch] ?? glyphs[ch.toUpperCase()];
    if (!g) {
      cx += font.space + font.gap;
      continue;
    }
    const rows = g.rows;
    for (let r = 0; r < font.h; r++) {
      const row = rows[r];
      for (let c = 0; c < g.w; c++) {
        if (!row[c]) continue;
        const px = cx + c;
        const py = y0 + r;
        for (let o = 0; o < TEXT_OUTLINE_OFFSETS.length; o++) {
          putPixel(frame, px + TEXT_OUTLINE_OFFSETS[o][0], py + TEXT_OUTLINE_OFFSETS[o][1], outlineCol, alpha, null, true);
        }
      }
    }
    cx += g.w + font.gap;
  }

  // Pass 2: bright crisp glyph pixels (zero bloom/starburst)
  cx = x0;
  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    const g = glyphs[ch] ?? glyphs[ch.toUpperCase()];
    if (!g) {
      cx += font.space + font.gap;
      continue;
    }
    const rows = g.rows;
    for (let r = 0; r < font.h; r++) {
      const row = rows[r];
      const col = r === 0 ? topCol : fillCol;
      for (let c = 0; c < g.w; c++) {
        if (row[c]) {
          putPixel(frame, cx + c, y0 + r, col, alpha, null, true);
        }
      }
    }
    cx += g.w + font.gap;
  }
}

export function shouldDrawMonsterBar(d, player) {
  if (!d || !(d.hp > 0) || !(d.maxHp > 0)) return false;
  if (d.showHpBar === false && !d.aggroed) return false; // spawn default hides the bar only until engaged or hit
  if (d.hp < d.maxHp) return true;
  if ((d.staggeredTimer || 0) > 0 || ((d.maxPosture || 0) > 0 && (d.posture || 0) > 0)) return true;
  if (d.isBoss) return true;
  if (!player) return false;
  const dx = (d.wx ?? 0) - (player.wx ?? 0);
  const dz = (d.wz ?? 0) - (player.wz ?? 0);
  if (dx * dx + dz * dz > 145 * 145) return false;
  if (d.kind === 'dummy') {
    return (d.flashTimer || 0) > 0 || (d.lastHitAge != null && d.lastHitAge < 3.5);
  }
  return Boolean(
    d.aggroed ||
    (d.flashTimer || 0) > 0 ||
    d.telegraph ||
    d.state === 'windup' ||
    d.state === 'attack' ||
    d.state === 'chase' ||
    (d.lastHitAge != null && d.lastHitAge < 4.0)
  );
}
