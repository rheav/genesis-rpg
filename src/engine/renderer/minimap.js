import { clamp } from '../../../vendor/pixelfx/src/core/index.js';
import { drawMinimapEvents } from './minimapEvents.js';

let minimapTerrainCanvas = null;

function isMainMinimapNpc(npc) {
  if (!npc) return false;
  const tag = String(npc.role || npc.id || npc.name || '').toLowerCase();
  return (
    tag.includes('blacksmith') ||
    tag.includes('garin') ||
    tag.includes('alchemist') ||
    tag.includes('lyra') ||
    tag.includes('commander') ||
    tag.includes('vane')
  );
}

/**
 * Render a clean, uncluttered minimap with optional golden objective guide arrow.
 * @param {HTMLCanvasElement} targetCanvas
 * @param {object} minimapData
 * @param {{ minimapGuide?: { wx?: number, wz?: number, guideWx?: number, guideWz?: number, label?: string }, showGuideLabel?: boolean }} [opts]
 */
export function drawMinimap(targetCanvas, minimapData = {}, opts = {}) {
  if (!targetCanvas || typeof targetCanvas.getContext !== 'function') return;
  const ctx = targetCanvas.getContext('2d');
  if (!ctx) return;

  const data = minimapData || {};
  const cw = targetCanvas.width || 160;
  const ch = targetCanvas.height || 120;
  const worldW = Math.max(1, Number(data.worldWidth ?? data.width) || 3072);
  const worldH = Math.max(1, Number(data.worldHeight ?? data.height) || 2304);

  ctx.fillStyle = '#090c14';
  ctx.fillRect(0, 0, cw, ch);

  const colors = data.minimapColors || data.colors;
  const cols = Number(data.cols) || 96;
  const rows = Number(data.rows) || 72;
  if (colors && colors.length >= cols * rows && typeof document !== 'undefined' && typeof document.createElement === 'function') {
    if (!minimapTerrainCanvas) {
      minimapTerrainCanvas = document.createElement('canvas');
    }
    if (minimapTerrainCanvas.width !== cols || minimapTerrainCanvas.height !== rows) {
      minimapTerrainCanvas.width = cols;
      minimapTerrainCanvas.height = rows;
    }
    const offCtx = minimapTerrainCanvas.getContext?.('2d');
    if (offCtx) {
      const img = offCtx.createImageData(cols, rows);
      const px = img.data;
      for (let i = 0; i < cols * rows; i++) {
        const c = colors[i] >>> 0;
        const j = i * 4;
        px[j] = c & 0xff;
        px[j + 1] = (c >>> 8) & 0xff;
        px[j + 2] = (c >>> 16) & 0xff;
        px[j + 3] = 255;
      }
      offCtx.putImageData(img, 0, 0);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(minimapTerrainCanvas, 0, 0, cw, ch);
    }
  } else if (Array.isArray(data.regions)) {
    for (let i = 0; i < data.regions.length; i++) {
      const r = data.regions[i];
      if (!r || r.x0 == null || r.z0 == null || r.x1 == null || r.z1 == null) continue;
      const rx = (r.x0 / worldW) * cw;
      const ry = (r.z0 / worldH) * ch;
      const rw = Math.max(2, ((r.x1 - r.x0) / worldW) * cw);
      const rh = Math.max(2, ((r.z1 - r.z0) / worldH) * ch);
      ctx.fillStyle = r.color || 'rgba(46, 62, 92, 0.38)';
      ctx.fillRect(rx, ry, rw, rh);
    }
  }

  const toPx = (wx, wz) => ({
    x: Math.round((clamp(Number(wx) || 0, 0, worldW) / worldW) * cw),
    y: Math.round((clamp(Number(wz) || 0, 0, worldH) / worldH) * ch),
  });

  // 1. Dungeon Portals (overworld entrances + active dungeon return portal)
  const dungeons = data.inDungeon ? [] : data.dungeons || data.dungeonEntrances || []; // overworld positions
  for (let i = 0; i < dungeons.length; i++) {
    const dg = dungeons[i];
    if (!dg) continue;
    const p = toPx(dg.wx, dg.wz);
    const r = 4;
    ctx.fillStyle = '#05060a';
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - r - 1);
    ctx.lineTo(p.x + r + 1, p.y);
    ctx.lineTo(p.x, p.y + r + 1);
    ctx.lineTo(p.x - r - 1, p.y);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = dg.cleared ? '#4be08a' : '#b46cff';
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - r);
    ctx.lineTo(p.x + r, p.y);
    ctx.lineTo(p.x, p.y + r);
    ctx.lineTo(p.x - r, p.y);
    ctx.closePath();
    ctx.fill();
  }

  if (data.portal && data.portal.active !== false) {
    const p = toPx(data.portal.wx, data.portal.wz);
    ctx.strokeStyle = '#63e6ff';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
    ctx.stroke();
  }

  // 2. Main NPCs only (Blacksmith, Alchemist, Commander)
  if (Array.isArray(data.npcs)) {
    for (let i = 0; i < data.npcs.length; i++) {
      const npc = data.npcs[i];
      if (!isMainMinimapNpc(npc)) continue;
      const p = toPx(npc.wx, npc.wz);
      const role = String(npc.role || npc.id || npc.name || '').toLowerCase();
      const color = role.includes('blacksmith') || role.includes('garin')
        ? '#ff9c42'
        : role.includes('alchemist') || role.includes('lyra')
          ? '#3de0c8'
          : '#ffd66b';
      const r = 2.5;
      ctx.fillStyle = '#05060a';
      ctx.fillRect(Math.round(p.x - r - 1), Math.round(p.y - r - 1), Math.round(r * 2 + 2), Math.round(r * 2 + 2));
      ctx.fillStyle = color;
      ctx.fillRect(Math.round(p.x - r), Math.round(p.y - r), Math.round(r * 2), Math.round(r * 2));
      ctx.fillStyle = '#fff5cf';
      ctx.fillRect(p.x - 1, Math.round(p.y - r), 2, 1);
    }
  }

  // 3. Live Bosses only (skip camp/trash monster swarms)
  if (Array.isArray(data.monsters)) {
    for (let i = 0; i < data.monsters.length; i++) {
      const m = data.monsters[i];
      if (!m || !m.isBoss || m.dead || (m.hp !== undefined && m.hp <= 0)) continue;
      const p = toPx(m.wx, m.wz);
      const r = 4;
      ctx.fillStyle = '#05060a';
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - r - 1);
      ctx.lineTo(p.x + r + 1, p.y);
      ctx.lineTo(p.x, p.y + r + 1);
      ctx.lineTo(p.x - r - 1, p.y);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#ff3d63';
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - r);
      ctx.lineTo(p.x + r, p.y);
      ctx.lineTo(p.x, p.y + r);
      ctx.lineTo(p.x - r, p.y);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#ffe680';
      ctx.fillRect(p.x - 1, p.y - 1, 2, 2);
    }
  }

  // 3b. Timed world events (pulsing ring)
  drawMinimapEvents(ctx, data.events, toPx);

  // 4. Player central highlight
  let playerPx = null;
  if (data.player) {
    playerPx = toPx(data.player.wx, data.player.wz);
    const r = 3.5;
    ctx.fillStyle = '#05060a';
    ctx.beginPath();
    ctx.arc(playerPx.x, playerPx.y, r + 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff5b8';
    ctx.beginPath();
    ctx.arc(playerPx.x, playerPx.y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd257';
    ctx.fillRect(playerPx.x - 1, playerPx.y - 1, 2, 2);
  }

  // 5. Current Objective Marker + Golden Directional Arrow
  const guide = opts.minimapGuide ?? data.minimapGuide ?? data.questGuide ?? null;
  const gWx = guide ? Number(guide.wx ?? guide.guideWx) : NaN;
  const gWz = guide ? Number(guide.wz ?? guide.guideWz) : NaN;
  if (guide && Number.isFinite(gWx) && Number.isFinite(gWz)) {
    const rawGx = (gWx / worldW) * cw;
    const rawGy = (gWz / worldH) * ch;
    const mx = clamp(Math.round(rawGx), 6, cw - 6);
    const my = clamp(Math.round(rawGy), 6, ch - 6);
    const pulse = 0.5 + 0.5 * Math.sin(Date.now() * 0.006);

    // Pulsing golden outer ring + target diamond
    ctx.strokeStyle = 'rgba(255, 214, 102, 0.92)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(mx, my, 4.5 + pulse * 2.2, 0, Math.PI * 2);
    ctx.stroke();

    const mr = 3.5;
    ctx.fillStyle = '#05060a';
    ctx.beginPath();
    ctx.moveTo(mx, my - mr - 1);
    ctx.lineTo(mx + mr + 1, my);
    ctx.lineTo(mx, my + mr + 1);
    ctx.lineTo(mx - mr - 1, my);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#ffd257';
    ctx.beginPath();
    ctx.moveTo(mx, my - mr);
    ctx.lineTo(mx + mr, my);
    ctx.lineTo(mx, my + mr);
    ctx.lineTo(mx - mr, my);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#fff9d6';
    ctx.fillRect(mx - 1, my - 1, 2, 2);

    // Directional golden arrow pointing from player toward objective
    if (playerPx) {
      const dx = rawGx - playerPx.x;
      const dy = rawGy - playerPx.y;
      const dist = Math.hypot(dx, dy);
      if (dist >= 8) {
        const ang = Math.atan2(dy, dx);
        const ux = Math.cos(ang);
        const uy = Math.sin(ang);
        const pxVec = -uy;
        const pyVec = ux;
        const arrowDist = Math.min(11, Math.max(8, dist - 5));
        const tipX = playerPx.x + ux * (arrowDist + 4.2);
        const tipY = playerPx.y + uy * (arrowDist + 4.2);
        const baseX = playerPx.x + ux * (arrowDist - 1.2);
        const baseY = playerPx.y + uy * (arrowDist - 1.2);

        ctx.fillStyle = '#05060a';
        ctx.beginPath();
        ctx.moveTo(tipX + ux * 1.3, tipY + uy * 1.3);
        ctx.lineTo(baseX + pxVec * 3.8, baseY + pyVec * 3.8);
        ctx.lineTo(baseX - pxVec * 3.8, baseY - pyVec * 3.8);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#ffd257';
        ctx.beginPath();
        ctx.moveTo(tipX, tipY);
        ctx.lineTo(baseX + pxVec * 2.6, baseY + pyVec * 2.6);
        ctx.lineTo(baseX - pxVec * 2.6, baseY - pyVec * 2.6);
        ctx.closePath();
        ctx.fill();
      }
    }

    const label = typeof guide.label === 'string' ? guide.label.trim() : '';
    if (label && opts.showGuideLabel !== false && cw >= 110 && typeof ctx.fillText === 'function') {
      const shortLabel = label.length > 22 ? `${label.slice(0, 21)}…` : label;
      ctx.font = 'bold 9px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const tw = Math.min(cw - 8, (ctx.measureText?.(shortLabel)?.width || shortLabel.length * 5.5) + 8);
      const lx = Math.round(cw * 0.5);
      const ly = ch - 9;
      ctx.fillStyle = 'rgba(7, 9, 16, 0.78)';
      ctx.fillRect(Math.round(lx - tw * 0.5), ly - 6, Math.round(tw), 12);
      ctx.fillStyle = '#ffe184';
      ctx.fillText(shortLabel, lx, ly + 0.5);
    }
  }
}
