import { clamp } from '../../../vendor/pixelfx/src/core/index.js';
import { BUTTON_BLUE_RGB, BUTTON_RED_RGB, CHEST_GLOW_RGB, LAVA_GLOW_RGB, MINE_GLOW_RGB, SHADOW_RGB, SLIME_GLOW_RGB } from './palette.js';
import { AUTO_ANIM_FPS, FLAT_GROUND_SPRITES, NO_SHADOW_SPRITES } from './spriteTables.js';
import { blitBuffer, getSprite } from '../assets.js';
import { addGlow, toUint32Color } from './pixel.js';

export function drawGroundShadow(frame, sx, sy, rx, ry, maxAlpha = 128) {
  if (rx <= 0 || ry <= 0) return;
  const W = frame.w;
  const H = frame.h;
  const C = frame.color;
  const x0 = Math.max(0, Math.floor(sx - rx));
  const x1 = Math.min(W - 1, Math.ceil(sx + rx));
  const y0 = Math.max(0, Math.floor(sy - ry));
  const y1 = Math.min(H - 1, Math.ceil(sy + ry));

  for (let py = y0; py <= y1; py++) {
    const ny = (py + 0.25 - sy) / ry;
    const ny2 = ny * ny;
    if (ny2 > 1) continue;
    for (let px = x0; px <= x1; px++) {
      const nx = (px + 0.25 - sx) / rx;
      const d2 = nx * nx + ny2;
      if (d2 > 1) continue;
      const idx = py * W + px;
      const existing = C[idx];
      if ((existing >>> 24) === 255) continue;
      const a = d2 < 0.56 ? maxAlpha : (maxAlpha * 0.58) | 0;
      if (a > (existing >>> 24)) {
        C[idx] = (a << 24) | SHADOW_RGB;
      }
    }
  }
}

export function drawPillarShadow(frame, p, sx, sy) {
  const rx = (p.radius || 14) + 2;
  const ry = Math.max(4, Math.round(rx * 0.46));
  drawGroundShadow(frame, sx, sy + 1, rx, ry, 140);

  const W = frame.w;
  const H = frame.h;
  const C = frame.color;
  const castLen = Math.round((p.height || 64) * 0.36);
  for (let d = 1; d <= castLen; d++) {
    const cx = sx + d * 0.72;
    const cy = sy + d * 0.26;
    const hw = rx * (1 - (d / castLen) * 0.45);
    const a = Math.round(92 * (1 - (d / castLen) * 0.5));
    const py = Math.round(cy);
    if (py < 0 || py >= H) continue;
    const ix0 = Math.max(0, Math.floor(cx - hw));
    const ix1 = Math.min(W - 1, Math.ceil(cx + hw));
    for (let px = ix0; px <= ix1; px++) {
      const idx = py * W + px;
      const existing = C[idx];
      if ((existing >>> 24) === 255) continue;
      if (a > (existing >>> 24)) C[idx] = (a << 24) | SHADOW_RGB;
    }
  }
}

function resolveDoorSpriteId(spriteId, d) {
  let id = spriteId;
  if (!id && d) {
    if (d.arched) id = d.open || d.opened ? 'dungeon_door_arch_open' : 'dungeon_door_arch_closed';
    else id = d.open || d.opened ? 'dungeon_door_open' : 'dungeon_door_closed';
  }
  if (!id) return null;
  if (d && (d.open || d.opened)) {
    if (id === 'dungeon_door_closed') return 'dungeon_door_open';
    if (id === 'dungeon_door_arch_closed') return 'dungeon_door_arch_open';
  } else if (d && (d.open === false || d.opened === false)) {
    if (id === 'dungeon_door_open') return 'dungeon_door_closed';
    if (id === 'dungeon_door_arch_open') return 'dungeon_door_arch_closed';
  }
  return id;
}

function resolveSpriteFrame(spriteId, d, clock) {
  if (typeof d.frame === 'number') return d.frame | 0;
  const animFps = AUTO_ANIM_FPS[spriteId];
  if (animFps && d.animated !== false) {
    const fps = d.fps ?? d.animSpeed ?? animFps;
    const phase = d.animPhase ?? ((d.wx || 0) * 0.031 + (d.wz || 0) * 0.019);
    return Math.floor(clock * fps + phase);
  }
  if (spriteId.startsWith('dungeon_chest_')) {
    if (d.opened || d.open || d.aggro) return 2;
    if (d.opening || d.peeking) return 1;
    return 0;
  }
  if (spriteId === 'dungeon_lever') {
    return d.active || d.on || d.pulled || d.open ? 1 : 0;
  }
  if (spriteId.startsWith('dungeon_button_')) {
    return d.pressed || d.active ? 1 : 0;
  }
  if (spriteId === 'dungeon_spikes') {
    if (d.active || d.extended) return 3;
    if (d.warn || d.peeking) return 1;
    return 0;
  }
  if (spriteId === 'ts_pine_tree_hit') {
    return Math.floor(clock * 12) & 1;
  }
  return 0;
}

export function isGroundOverlayProp(pr) {
  return Boolean(pr && (pr.ground === true || pr.layer === 'ground' || FLAT_GROUND_SPRITES.has(pr.spriteId)));
}

export function drawSpriteEntity(frame, d, sx, sy, clock, defaultSpriteId = null, isGround = false) {
  let rawId = d.spriteId || defaultSpriteId;
  if (!rawId && d.color && d.pressed !== undefined) {
    rawId = d.color === 'blue' ? 'dungeon_button_blue' : 'dungeon_button_red';
  }
  const spriteId = resolveDoorSpriteId(rawId, d);
  if (!spriteId) return null;
  const frameIdx = resolveSpriteFrame(spriteId, d, clock);
  const buf = getSprite(spriteId, frameIdx, d.scale);
  if (!buf) return null;

  const flash = d.flashTimer > 0 ? clamp(d.flashTimer * 10, 0.25, 0.9) : d.flash;
  const flipX = Boolean(d.flipX !== undefined ? d.flipX : (d.face !== undefined && d.face < 0));

  blitBuffer(frame, buf, sx, sy, {
    flipX,
    anchor: d.anchor,
    alpha: d.alpha ?? 1,
    dither: Boolean(d.dither),
    flash,
    tint: d.tint,
    tintAlpha: d.tintAlpha,
    clearLight: d.clearLight ?? !isGround,
  });

  if (d.glow) {
    const g = d.glow;
    addGlow(
      frame,
      sx + (g.dx || 0),
      sy + (g.dy ?? -12),
      g.r ?? 24,
      toUint32Color(g.color || '#ffb84d') & 0xffffff,
      g.k ?? 0.3
    );
  } else if (spriteId === 'dungeon_spout_lava' || spriteId === 'dungeon_spout_lava_compact') {
    addGlow(frame, sx, sy - 16, 26, LAVA_GLOW_RGB, 0.24 + 0.08 * Math.sin(clock * 7 + (d.wx || 0)));
  } else if (spriteId === 'dungeon_spout_slime') {
    addGlow(frame, sx, sy - 14, 22, SLIME_GLOW_RGB, 0.22);
  } else if (spriteId === 'ts_mine_active') {
    addGlow(frame, sx, sy - 20, 32, MINE_GLOW_RGB, 0.24);
  } else if (spriteId === 'dungeon_chest_treasure' && !d.opened && !d.open) {
    addGlow(frame, sx, sy - 10, 14, CHEST_GLOW_RGB, 0.16 + 0.06 * Math.sin(clock * 4 + (d.wx || 0)));
  } else if (spriteId === 'dungeon_button_blue') {
    addGlow(frame, sx, sy - 4, d.pressed ? 16 : 11, BUTTON_BLUE_RGB, d.pressed ? 0.34 : 0.16);
  } else if (spriteId === 'dungeon_button_red') {
    addGlow(frame, sx, sy - 4, d.pressed ? 16 : 11, BUTTON_RED_RGB, d.pressed ? 0.34 : 0.16);
  }

  return buf;
}

export function drawEntityShadow(frame, item, sx, sy, defaultRx = 12, defaultRy = 4, defaultAlpha = 110) {
  if (!item || item.noShadow || item.shadow === false) return;

  if (item.useTileShadow || item.shadowSpriteId) {
    const sBuf = getSprite(item.shadowSpriteId || 'ts_tile_shadow', 0, item.shadowScale);
    if (sBuf) {
      blitBuffer(frame, sBuf, sx + (item.shadowDx || 0), sy + (item.shadowDy || 0), {
        alpha: item.shadowAlpha ?? 0.65,
        clearLight: false,
      });
      return;
    }
  }

  const id = item.spriteId;
  if (id && item.shadowRx === undefined && NO_SHADOW_SPRITES.has(id)) return;

  let rx = defaultRx;
  let ry = defaultRy;
  let alpha = defaultAlpha;

  if (item.shadowRx !== undefined) {
    rx = item.shadowRx;
    ry = item.shadowRy ?? Math.max(3, Math.round(rx * 0.35));
    alpha = item.shadowAlpha ?? defaultAlpha;
  } else if (id) {
    if (id.startsWith('ts_castle_')) {
      rx = 84;
      ry = 18;
      alpha = 95;
    } else if (id.startsWith('ts_watchtower_')) {
      rx = 46;
      ry = 12;
      alpha = 95;
    } else if (
      id.startsWith('ts_house_') ||
      id.startsWith('ts_tower_') ||
      id === 'ts_goblin_tent' ||
      id.startsWith('ts_mine_')
    ) {
      rx = 36;
      ry = 10;
      alpha = 95;
    } else if (id.startsWith('ts_pine_tree')) {
      rx = 22;
      ry = 7;
      alpha = 105;
    } else if (id === 'ts_rock_l' || id === 'ts_bush_l') {
      rx = 15;
      ry = 5;
      alpha = 100;
    } else if (
      id === 'ts_rock_m' ||
      id === 'ts_bush_m' ||
      id === 'ts_scarecrow' ||
      id === 'ts_wood_rubble'
    ) {
      rx = 11;
      ry = 4;
      alpha = 100;
    } else if (id === 'ts_sheep') {
      rx = 9;
      ry = 3;
      alpha = 105;
    } else if (id.startsWith('dungeon_pillar')) {
      rx = 13;
      ry = 5;
      alpha = 115;
    } else if (id.startsWith('dungeon_chest_')) {
      rx = 11;
      ry = 4;
      alpha = 110;
    }
  }

  drawGroundShadow(frame, sx, sy, rx, ry, alpha);
}
