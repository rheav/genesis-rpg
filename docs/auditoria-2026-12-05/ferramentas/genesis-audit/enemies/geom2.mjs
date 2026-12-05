// Same as geom.mjs, but a hit only counts as "unfair" when the player's BODY (radius 10) does not touch the drawn telegraph.
const PR = 10;
function dilate(fn) { const offs = []; for (let a = 0; a < 16; a++) offs.push([Math.cos(a * Math.PI / 8) * PR, Math.sin(a * Math.PI / 8) * PR]); offs.push([0, 0]); for (let a = 0; a < 8; a++) offs.push([Math.cos(a * Math.PI / 4) * PR / 2, Math.sin(a * Math.PI / 4) * PR / 2]); return (x, z) => offs.some(([ox, oz]) => fn(x + ox, z + oz)); }
function compare(name, drawn, hit, R = 140, step = 0.5) {
  const dd = dilate(drawn); let inHit = 0, unfair = 0, maxOut = 0;
  for (let x = -R; x <= R; x += step) for (let z = -R; z <= R; z += step) { const h = hit(x, z); if (!h) continue; inHit++; if (!dd(x, z)) { unfair++; } }
  console.log(name.padEnd(22), 'hit area', Math.round(inHit * step * step), 'px² | hit with body fully outside telegraph:', Math.round(unfair * step * step), `px² (${(100 * unfair / inHit).toFixed(0)}%)`);
}
const cone = (R, ha) => (x, z) => { const d = Math.hypot(x, z); if (d < 2 || d > R) return false; return Math.acos(Math.max(-1, Math.min(1, x / d))) <= ha; };
compare('skeleton cleave', cone(56, 0.68), (x, z) => x >= -8 && x <= 58 && Math.abs(z) <= 28);
compare('boss sweeping-cone', cone(90, 0.92), (x, z) => Math.hypot(x, z) <= 90 && Math.abs(Math.atan2(z, x)) <= 0.98);
compare('skull dash', (x, z) => x >= 0 && x <= 76 && Math.abs(z) <= 11, (x, z) => x >= -22 && x <= 78 && Math.abs(z) <= 18);
compare('slime splat', (x, z) => Math.hypot(x, z) <= 42, (x, z) => Math.hypot(x, z) <= 50);
compare('cultist void-circle', (x, z) => Math.hypot(x, z) <= 38, (x, z) => Math.hypot(x, z) <= 42);
compare('expanding-ring 108', (x, z) => Math.hypot(x, z) <= 108, (x, z) => Math.hypot(x, z) <= 108);
