// Timed world events on the HUD minimap: a pulsing ring with a gold diamond (same look as the old HUD
// minimap), so an announced event can be found without opening the world map.
export function drawMinimapEvents(ctx, events, toPx) {
  if (!Array.isArray(events) || events.length === 0) return;
  const pulse = 0.5 + 0.5 * Math.sin(Date.now() * 0.006);
  for (let i = 0; i < events.length; i++) {
    const ev = events[i];
    if (!ev || ev.active === false || ev.resolved === true || ev.completed === true) continue;
    const p = toPx(ev.wx, ev.wz);
    ctx.strokeStyle = '#ff4fd8';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 4 + pulse * 2, 0, Math.PI * 2);
    ctx.stroke();
    const d = 2.5;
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
