import { clamp } from '../../../vendor/pixelfx/src/core/index.js';
import { Z_SCALE } from '../camera.js';
import { addGlow, addLightPixel, blendTelegraphPixel, putPixel, toUint32Color } from './pixel.js';
import { BUTTON_BLUE_RGB, CORE_COL, CORE_HI, CORE_MID, EVENT_AMBUSH_COL, EVENT_AMBUSH_HI, EVENT_RIFT_COL, EVENT_RIFT_HI, GEAR, INTERACT_RING_CORE, INTERACT_RING_DEFAULT, KEYCAP_FACE, KEYCAP_GLOW_RGB, KEYCAP_GLYPH, KEYCAP_HI, KEYCAP_INK, KEYCAP_SHADE, LAVA_GLOW_RGB, RARITY_COLORS } from './palette.js';
import { KEY_GLYPHS, NPC_BADGE_GLYPHS } from './spriteTables.js';

export function drawGroundRing(frame, target, camera, shakeX, shakeY, clock) {
  const pos = camera.worldToScreen(target.wx, target.wz, 0);
  const sx = pos.sx + shakeX;
  const sy = pos.sy + shakeY;
  const zScale = camera.zScale ?? Z_SCALE;
  const pulse = Math.sin(clock * 6);
  const rx = Math.max(10, (target.interactRadius ?? target.radius ?? 22) + pulse * 2);
  const ry = Math.max(6, rx * (zScale >= 0.9 ? 0.56 : 0.42));
  if (sx + rx < 0 || sx - rx >= frame.w || sy + ry < 0 || sy - ry >= frame.h) return;

  const col = target.highlightColor ? toUint32Color(target.highlightColor) : INTERACT_RING_DEFAULT;
  const rgb = col & 0xffffff;
  const coreRgb = INTERACT_RING_CORE & 0xffffff;
  const x0 = Math.max(0, Math.floor(sx - rx - 1));
  const x1 = Math.min(frame.w - 1, Math.ceil(sx + rx + 1));
  const y0 = Math.max(0, Math.floor(sy - ry - 1));
  const y1 = Math.min(frame.h - 1, Math.ceil(sy + ry + 1));

  for (let py = y0; py <= y1; py++) {
    const ny = (py - sy) / ry;
    const ny2 = ny * ny;
    if (ny2 > 1) continue;
    const half = rx * Math.sqrt(1 - ny2) + 1;
    const xa = Math.max(x0, Math.floor(sx - half));
    const xb = Math.min(x1, Math.ceil(sx + half));
    for (let px = xa; px <= xb; px++) {
      const nx = (px - sx) / rx;
      const d = Math.sqrt(nx * nx + ny2);
      if (d > 1) continue;
      if (d >= 1 - 2.1 / rx) {
        const hi = pulse > 0 && d >= 1 - 1.1 / rx;
        putPixel(frame, px, py, hi ? INTERACT_RING_CORE : col, 0.92);
        addLightPixel(frame, px, py, hi ? coreRgb : rgb, 0.32 + 0.12 * pulse);
      } else {
        blendTelegraphPixel(frame, px, py, rgb, 0.11 + 0.04 * pulse, 0.06);
      }
    }
  }
  addGlow(frame, sx, sy, rx * 1.1, rgb, 0.18 + 0.07 * pulse);
}

export function drawKeyPrompt(frame, target, camera, shakeX, shakeY, clock) {
  const pos = camera.worldToScreen(target.wx, target.wz, target.wy || 0);
  const sx = pos.sx + shakeX;
  const sy = pos.sy + shakeY;

  let heightOffset = target.promptY ?? target.heightOffset;
  if (heightOffset === undefined) {
    const id = target.spriteId || '';
    if (
      id.startsWith('ts_castle_') ||
      id.startsWith('ts_watchtower_') ||
      id.startsWith('ts_house_') ||
      id.startsWith('ts_tower_') ||
      id.startsWith('ts_mine_') ||
      id.startsWith('ts_pine_tree')
    ) {
      heightOffset = 58;
    } else if (id.startsWith('dungeon_chest_') || id === 'dungeon_lever') {
      heightOffset = 38;
    } else {
      heightOffset = 44;
    }
  }

  const bob = Math.round(Math.sin(clock * 5.2) * 1.5);
  const cx = clamp(sx, 10, frame.w - 10);
  const cy = clamp(sy - heightOffset + bob, 10, frame.h - 10);
  const x0 = cx - 6;
  const y0 = cy - 6;

  addGlow(frame, cx, cy, 13, KEYCAP_GLOW_RGB, 0.25);

  for (let dy = 0; dy < 13; dy++) {
    for (let dx = 0; dx < 13; dx++) {
      if ((dx === 0 || dx === 12) && (dy === 0 || dy === 12)) continue;
      let c = KEYCAP_FACE;
      if (dx === 0 || dx === 12 || dy === 0 || dy === 12) {
        c = KEYCAP_INK;
      } else if (dy >= 10) {
        c = KEYCAP_SHADE;
      } else if (dy === 1) {
        c = KEYCAP_HI;
      }
      putPixel(frame, x0 + dx, y0 + dy, c, 1, null, true);
    }
  }

  const ch = String(target.promptKey || target.key || 'E').trim().charAt(0).toUpperCase() || 'E';
  const glyph = KEY_GLYPHS[ch] || KEY_GLYPHS.E;
  for (let gy = 0; gy < 5; gy++) {
    const row = glyph[gy];
    for (let gx = 0; gx < 5; gx++) {
      if (row[gx] === '1') {
        putPixel(frame, cx - 2 + gx, cy - 3 + gy, KEYCAP_GLYPH, 1, null, true);
      }
    }
  }
}

export function drawNpcBadge(frame, npc, sx, sy, clock, raised = false) {
  const icon = npc.questIndicator || npc.questIcon || npc.role || 'quest';
  const bob = Math.round(Math.sin(clock * 4.2 + (npc.wx || 0) * 0.04) * 1.5);
  const cx = clamp(sx, 8, frame.w - 8);
  const cy = clamp(sy - (raised ? 60 : 46) + bob, 8, frame.h - 8);

  if (icon === 'anvil') {
    addGlow(frame, cx, cy, 11, LAVA_GLOW_RGB, 0.28);
    const hitAnvil = (dx, dy) =>
      (dy === -2 && Math.abs(dx) <= 3) ||
      (dy === -1 && Math.abs(dx) <= 2) ||
      (dy === 0 && Math.abs(dx) <= 1) ||
      (dy === 1 && Math.abs(dx) <= 2);
    for (let dy = -3; dy <= 2; dy++) {
      for (let dx = -4; dx <= 4; dx++) {
        if (hitAnvil(dx, dy)) {
          putPixel(frame, cx + dx, cy + dy, dy === -2 ? GEAR.steelHi : GEAR.steelB, 1, null, true);
        } else if (
          hitAnvil(dx - 1, dy) ||
          hitAnvil(dx + 1, dy) ||
          hitAnvil(dx, dy - 1) ||
          hitAnvil(dx, dy + 1)
        ) {
          putPixel(frame, cx + dx, cy + dy, KEYCAP_INK, 1, null, true);
        }
      }
    }
    return;
  }

  if (icon === 'potion') {
    addGlow(frame, cx, cy, 11, BUTTON_BLUE_RGB, 0.3);
    const hitFlask = (dx, dy) =>
      (dy === -3 && dx === 0) ||
      (dy === -2 && Math.abs(dx) <= 1) ||
      (dy === -1 && Math.abs(dx) <= 1) ||
      (dy >= 0 && dy <= 3 && Math.abs(dx) <= 2 && !(dy === 3 && Math.abs(dx) === 2));
    for (let dy = -4; dy <= 4; dy++) {
      for (let dx = -3; dx <= 3; dx++) {
        if (hitFlask(dx, dy)) {
          const c = dy === -3 ? GEAR.leatherHi : dy <= -1 ? GEAR.steelHi : dx < 0 ? GEAR.alchFlaskHi : GEAR.alchFlask;
          putPixel(frame, cx + dx, cy + dy, c, 1, null, true);
        } else if (
          hitFlask(dx - 1, dy) ||
          hitFlask(dx + 1, dy) ||
          hitFlask(dx, dy - 1) ||
          hitFlask(dx, dy + 1)
        ) {
          putPixel(frame, cx + dx, cy + dy, KEYCAP_INK, 1, null, true);
        }
      }
    }
    return;
  }

  const isClaim = icon === '?' || icon === 'claim' || Boolean(npc.questClaimable);
  const ch = isClaim ? '?' : '!';
  const bg = isClaim ? GEAR.alchFlask : GEAR.gold;
  const gRgb = bg & 0xffffff;
  addGlow(frame, cx, cy, 11, gRgb, 0.3);

  for (let dy = -4; dy <= 4; dy++) {
    for (let dx = -3; dx <= 3; dx++) {
      if ((dx === -3 || dx === 3) && (dy === -4 || dy === 4)) continue;
      const border = Math.abs(dx) === 3 || Math.abs(dy) === 4;
      putPixel(frame, cx + dx, cy + dy, border ? KEYCAP_INK : bg, 1, null, true);
    }
  }
  const pat = NPC_BADGE_GLYPHS[ch];
  for (let gy = 0; gy < 5; gy++) {
    for (let gx = 0; gx < 3; gx++) {
      if (pat[gy][gx] === '1') {
        putPixel(frame, cx - 1 + gx, cy - 2 + gy, KEYCAP_INK, 1, null, true);
      }
    }
  }
}

export function drawEventBeaconGround(frame, ev, camera, shakeX, shakeY, clock) {
  if (!ev || ev.completed || ev.wx === undefined) return;
  const pos = camera.worldToScreen(ev.wx, ev.wz, 0);
  const sx = pos.sx + shakeX;
  const sy = pos.sy + shakeY;
  const zScale = camera.zScale ?? Z_SCALE;
  const pulse = Math.sin(clock * 4.5);
  const rx = Math.max(18, (ev.radius ?? 44) * 0.72 + pulse * 3);
  const ry = Math.max(10, rx * (zScale >= 0.9 ? 0.62 : 0.44));
  if (sx + rx < 0 || sx - rx >= frame.w || sy + ry < 0 || sy - ry >= frame.h) return;

  const isRift = ev.kind === 'unstable_rift';
  const mainCol = isRift ? EVENT_RIFT_COL : EVENT_AMBUSH_COL;
  const hiCol = isRift ? EVENT_RIFT_HI : EVENT_AMBUSH_HI;
  const rgb = mainCol & 0xffffff;

  const x0 = Math.max(0, Math.floor(sx - rx - 1));
  const x1 = Math.min(frame.w - 1, Math.ceil(sx + rx + 1));
  const y0 = Math.max(0, Math.floor(sy - ry - 1));
  const y1 = Math.min(frame.h - 1, Math.ceil(sy + ry + 1));
  for (let py = y0; py <= y1; py++) {
    const ny = (py - sy) / ry;
    const ny2 = ny * ny;
    if (ny2 > 1) continue;
    const half = rx * Math.sqrt(1 - ny2) + 1;
    const xa = Math.max(x0, Math.floor(sx - half));
    const xb = Math.min(x1, Math.ceil(sx + half));
    for (let px = xa; px <= xb; px++) {
      const nx = (px - sx) / rx;
      const d = Math.sqrt(nx * nx + ny2);
      if (d > 1) continue;
      if (d >= 1 - 2.4 / rx) {
        const hi = d >= 1 - 1.2 / rx && pulse > -0.2;
        putPixel(frame, px, py, hi ? hiCol : mainCol, 0.88);
        addLightPixel(frame, px, py, rgb, 0.3 + 0.14 * pulse);
      } else {
        blendTelegraphPixel(frame, px, py, rgb, 0.08 + 0.03 * pulse, 0.05);
      }
    }
  }
  addGlow(frame, sx, sy, rx * 1.15, rgb, 0.24 + 0.08 * pulse);
}

export function drawEventBeaconColumn(frame, ev, sx, sy, clock) {
  if (!ev || ev.completed) return;
  const isRift = ev.kind === 'unstable_rift';
  const col = isRift ? EVENT_RIFT_COL : EVENT_AMBUSH_COL;
  const hiCol = isRift ? EVENT_RIFT_HI : EVENT_AMBUSH_HI;
  const rgb = col & 0xffffff;

  for (let h = 2; h <= 46; h++) {
    const alpha = 0.55 * (1 - h / 50);
    putPixel(frame, sx, sy - h, h < 18 ? hiCol : col, alpha);
    addLightPixel(frame, sx, sy - h, rgb, alpha * 0.65);
  }
  for (let i = 0; i < 6; i++) {
    const u = ((clock * 0.7 + i / 6) % 1);
    const my = Math.round(sy - u * 44);
    const mx = Math.round(sx + Math.sin(clock * 4 + i * 1.9) * (6 - u * 4));
    putPixel(frame, mx, my, hiCol, 0.85 * (1 - u * 0.6));
    addLightPixel(frame, mx, my, rgb, 0.45);
  }
  addGlow(frame, sx, sy - 16, 20, rgb, 0.24 + 0.08 * Math.sin(clock * 6));
}

export function drawSpecialPickup(frame, pk, sx, sy, clock, hasBaseVisual) {
  if (pk.kind === 'core') {
    const glowRgb = CORE_COL & 0xffffff;
    addGlow(frame, sx, sy - 8, 16, glowRgb, 0.34 + 0.1 * Math.sin(clock * 6));
    if (!hasBaseVisual) {
      for (let dy = -5; dy <= 4; dy++) {
        const hw = Math.max(1, 3 - Math.abs(dy + 0.5) * 0.55);
        for (let dx = -Math.floor(hw); dx <= Math.floor(hw); dx++) {
          const c = dx < 0 && dy < 0 ? CORE_HI : Math.abs(dx) === Math.floor(hw) ? CORE_MID : CORE_COL;
          putPixel(frame, sx + dx, sy - 8 + dy, c, 1, null, true);
        }
      }
    }
    return;
  }

  if (pk.kind === 'gear') {
    const rar = RARITY_COLORS[pk.rarity] || RARITY_COLORS.rare;
    const beamH = pk.rarity === 'legendary' ? 32 : pk.rarity === 'epic' ? 26 : 20;
    for (let h = 2; h <= beamH; h++) {
      const a = 0.65 * (1 - h / (beamH + 2));
      putPixel(frame, sx, sy - h, h < 10 ? rar.hi : rar.main, a);
      addLightPixel(frame, sx, sy - h, rar.glow, a * 0.6);
    }
    addGlow(frame, sx, sy - 9, 15, rar.glow, 0.32 + 0.08 * Math.sin(clock * 5));
    if (!hasBaseVisual) {
      for (let dy = -4; dy <= 3; dy++) {
        for (let dx = -4; dx <= 4; dx++) {
          const edge = Math.abs(dx) === 4 || dy === -4 || dy === 3;
          const c = edge ? KEYCAP_INK : dy === -1 ? rar.hi : dy < 0 ? GEAR.leatherHi : rar.main;
          putPixel(frame, sx + dx, sy - 6 + dy, c, 1, null, true);
        }
      }
    }
  }
}
