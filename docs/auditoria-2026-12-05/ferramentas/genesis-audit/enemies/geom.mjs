// Compare drawn telegraph region vs actual hit region (zScale=1, attack facing +x)
function compare(name, drawn, hit, R = 140, step = 0.5) {
  let inDraw = 0, inHit = 0, hitOutside = 0, drawnNoHit = 0;
  for (let x = -R; x <= R; x += step) for (let z = -R; z <= R; z += step) {
    const d = drawn(x, z), h = hit(x, z);
    if (d) inDraw++; if (h) inHit++; if (h && !d) hitOutside++; if (d && !h) drawnNoHit++;
  }
  const a = step * step;
  console.log(name.padEnd(22), 'drawn', Math.round(inDraw * a), 'px²  hit', Math.round(inHit * a), 'px²  hit-outside-telegraph', Math.round(hitOutside * a), `px² (${(100 * hitOutside / inHit).toFixed(0)}% of hit area)`, ' telegraph-but-safe', Math.round(drawnNoHit * a), 'px²');
}
const cone = (R, ha) => (x, z) => { const d = Math.hypot(x, z); if (d < 2 || d > R) return false; return Math.acos(Math.max(-1, Math.min(1, x / d))) <= ha; };
// player radius is NOT added in any hit test, so compare center points
compare('skeleton cleave', cone(56, 0.68), (x, z) => x >= -8 && x <= 58 && Math.abs(z) <= 28);
compare('boss sweeping-cone', cone(90, 0.92), (x, z) => Math.hypot(x, z) <= 90 && Math.abs(Math.atan2(z, x)) <= 0.98);
// skull: line length 76 width 22 (half 11); dash 56px then hitbox |dx|<=22 |dz|<=18 swept
compare('skull dash', (x, z) => x >= 0 && x <= 76 && Math.abs(z) <= 11, (x, z) => x >= -22 && x <= 56 + 22 && Math.abs(z) <= 18);
// slime: circle r42 drawn; hit d <= 42+8
compare('slime splat', (x, z) => Math.hypot(x, z) <= 42, (x, z) => Math.hypot(x, z) <= 50);
// cultist void circle drawn r38, hit r42
compare('cultist void-circle', (x, z) => Math.hypot(x, z) <= 38, (x, z) => Math.hypot(x, z) <= 42);
// meteor: circle 56 drawn at OLD target; strike at player pos r50 (crater visual rx 36)
compare('meteor (crater vs dmg)', (x, z) => Math.hypot(x / 36, z / 6) <= 1, (x, z) => Math.hypot(x, z) <= 50);
