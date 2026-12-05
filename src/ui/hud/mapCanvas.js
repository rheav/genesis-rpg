import { clamp } from './format.js';

// Draws the minimap and world map terrain (via one offscreen canvas kept per HUD) and their markers.
export function createMapCanvasRenderer() {
  let terrainOffscreen = null;

  function renderMapCanvas(canvas, data, isWorldMap = false) {
    if (!canvas || !data || typeof canvas.getContext !== 'function') return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const cw = canvas.width || 160;
    const ch = canvas.height || 120;
    const worldW = Math.max(1, Number(data.worldWidth ?? data.width) || 3072);
    const worldH = Math.max(1, Number(data.worldHeight ?? data.height) || 2304);

    ctx.fillStyle = '#090c14';
    ctx.fillRect(0, 0, cw, ch);

    const colors = data.minimapColors || data.colors;
    const cols = Number(data.cols) || 96;
    const rows = Number(data.rows) || 72;
    if (colors && colors.length >= cols * rows && typeof document !== 'undefined' && document.createElement) {
      if (!terrainOffscreen) {
        terrainOffscreen = document.createElement('canvas');
      }
      if (terrainOffscreen.width !== cols || terrainOffscreen.height !== rows) {
        terrainOffscreen.width = cols;
        terrainOffscreen.height = rows;
      }
      const offCtx = terrainOffscreen.getContext?.('2d');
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
        ctx.drawImage(terrainOffscreen, 0, 0, cw, ch);
      }
    } else if (Array.isArray(data.regions)) {
      for (const r of data.regions) {
        if (r.x0 == null || r.z0 == null || r.x1 == null || r.z1 == null) continue;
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

    if (isWorldMap && Array.isArray(data.regions)) {
      ctx.font = 'bold 10px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (const r of data.regions) {
        if (r.x0 == null || r.z0 == null || r.x1 == null || r.z1 == null) continue;
        const name = String(r.name || '');
        if (!name) continue;
        const cx = ((r.x0 + r.x1) * 0.5 / worldW) * cw;
        const spanZ = r.z1 - r.z0;
        const labelWz = r.z0 < worldH * 0.35
          ? r.z0 + Math.min(135, spanZ * 0.14)
          : r.z1 - Math.min(140, spanZ * 0.14);
        const cy = (labelWz / worldH) * ch;
        const tw = ctx.measureText(name).width + 10;
        ctx.fillStyle = 'rgba(7, 9, 16, 0.72)';
        ctx.fillRect(Math.round(cx - tw * 0.5), Math.round(cy - 8), Math.round(tw), 16);
        ctx.fillStyle = 'rgba(246, 232, 198, 0.94)';
        ctx.fillText(name, cx, cy);
      }
    }

    if (Array.isArray(data.chests)) {
      const sz = isWorldMap ? 5 : 3;
      for (const chst of data.chests) {
        if (chst?.opened) continue;
        const p = toPx(chst.wx, chst.wz);
        ctx.fillStyle = '#05060a';
        ctx.fillRect(p.x - 1, p.y - 1, sz + 2, sz + 2);
        ctx.fillStyle = '#ffd257';
        ctx.fillRect(p.x, p.y, sz, sz);
      }
    }

    // Campfires and dungeon entrances are overworld positions: inside a dungeon they would be ghosts
    const campfires = data.inDungeon ? [] : data.campfires || [];
    for (const cf of campfires) {
      const p = toPx(cf.wx, cf.wz);
      const r = isWorldMap ? 5 : 3;
      ctx.fillStyle = '#05060a';
      ctx.fillRect(p.x - r - 1, p.y - r - 1, r * 2 + 2, r * 2 + 2);
      ctx.fillStyle = cf.unlocked === false ? '#656c80' : '#ff9a36';
      ctx.fillRect(p.x - r, p.y - r, r * 2, r * 2);
    }

    const dungeons = data.inDungeon ? [] : data.dungeons || data.dungeonEntrances || [];
    for (const dg of dungeons) {
      const p = toPx(dg.wx, dg.wz);
      const r = isWorldMap ? 6 : 4;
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
      ctx.lineWidth = isWorldMap ? 2 : 1.5;
      ctx.beginPath();
      ctx.arc(p.x, p.y, isWorldMap ? 6 : 4, 0, Math.PI * 2);
      ctx.stroke();
    }

    if (Array.isArray(data.npcs)) {
      for (const npc of data.npcs) {
        if (!npc) continue;
        const p = toPx(npc.wx, npc.wz);
        const role = String(npc.role || npc.id || npc.name || '').toLowerCase();
        const color = role.includes('blacksmith') || role.includes('garin')
          ? '#ff9c42'
          : role.includes('alchemist') || role.includes('lyra')
            ? '#3de0c8'
            : '#ffd66b';
        const r = isWorldMap ? 3.5 : 2;
        ctx.fillStyle = '#05060a';
        ctx.fillRect(p.x - r - 1, p.y - r - 1, r * 2 + 2, r * 2 + 2);
        ctx.fillStyle = color;
        ctx.fillRect(p.x - r, p.y - r, r * 2, r * 2);
        ctx.fillStyle = '#fff5cf';
        ctx.fillRect(p.x - 1, p.y - r, 2, 1);
      }
    }

    const stashMarker = data.stash || data.stashChest;
    if (stashMarker && stashMarker.wx != null && stashMarker.wz != null) {
      const p = toPx(stashMarker.wx, stashMarker.wz);
      const r = isWorldMap ? 3.5 : 2;
      ctx.fillStyle = '#05060a';
      ctx.fillRect(p.x - r - 1, p.y - r - 1, r * 2 + 2, r * 2 + 2);
      ctx.fillStyle = '#f5c74c';
      ctx.fillRect(p.x - r, p.y - r, r * 2, r * 2);
    }

    const bossShrineMarker = data.bossShrine || data.shrine;
    if (bossShrineMarker && bossShrineMarker.wx != null && bossShrineMarker.wz != null) {
      const p = toPx(bossShrineMarker.wx, bossShrineMarker.wz);
      const r = isWorldMap ? 4.5 : 2.5;
      ctx.strokeStyle = '#ff4d7d';
      ctx.lineWidth = isWorldMap ? 2 : 1.2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r + 1.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#ffd66b';
      ctx.fillRect(p.x - 1.5, p.y - 1.5, 3, 3);
    }

    const eventsList = Array.isArray(data.events)
      ? data.events
      : data.activeEvent
        ? [data.activeEvent]
        : [];
    if (eventsList.length > 0) {
      const pulse = 0.5 + 0.5 * Math.sin(Date.now() * 0.006);
      for (const ev of eventsList) {
        if (!ev || ev.active === false || ev.resolved === true || ev.completed === true) continue;
        const p = toPx(ev.wx, ev.wz);
        const ringR = isWorldMap ? 7 + pulse * 3.5 : 4 + pulse * 2;
        ctx.strokeStyle = '#ff4fd8';
        ctx.lineWidth = isWorldMap ? 2 : 1.3;
        ctx.beginPath();
        ctx.arc(p.x, p.y, ringR, 0, Math.PI * 2);
        ctx.stroke();

        const d = isWorldMap ? 4 : 2.5;
        ctx.fillStyle = '#05060a';
        ctx.beginPath();
        ctx.moveTo(p.x, p.y - d - 1);
        ctx.lineTo(p.x + d + 1, p.y);
        ctx.lineTo(p.x, p.y + d + 1);
        ctx.lineTo(p.x - d - 1, p.y);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#ffd86b';
        ctx.beginPath();
        ctx.moveTo(p.x, p.y - d);
        ctx.lineTo(p.x + d, p.y);
        ctx.lineTo(p.x, p.y + d);
        ctx.lineTo(p.x - d, p.y);
        ctx.closePath();
        ctx.fill();
      }
    }

    if (Array.isArray(data.monsters) && isWorldMap) {
      for (const m of data.monsters) {
        if (m.dead || (m.hp !== undefined && m.hp <= 0)) continue;
        const p = toPx(m.wx, m.wz);
        const r = m.isBoss ? 5 : 3;
        ctx.fillStyle = '#05060a';
        ctx.fillRect(p.x - r - 1, p.y - r - 1, r * 2 + 2, r * 2 + 2);
        ctx.fillStyle = m.isBoss ? '#ff3d63' : '#eb5252';
        ctx.fillRect(p.x - r, p.y - r, r * 2, r * 2);
      }
    }

    if (data.player) {
      const p = toPx(data.player.wx, data.player.wz);
      const r = isWorldMap ? 5 : 3;
      ctx.fillStyle = '#05060a';
      ctx.beginPath();
      ctx.arc(p.x, p.y, r + 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff5b8';
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  return renderMapCanvas;
}
