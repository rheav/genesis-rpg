const N = 130 * 130;
function a(sx, sy) { let s = 0; for (let py = 0; py < 130; py++) { const dz = (py - sy) / 0.68; for (let px = 0; px < 130; px++) { const d = Math.hypot(px - sx, dz) / 64; if (d <= 1) s += d; } } return s; }
function b(sx, sy) { let s = 0; for (let py = 0; py < 130; py++) { const dz = (py - sy) / 0.68; for (let px = 0; px < 130; px++) { const dx = px - sx; const d = Math.sqrt(dx * dx + dz * dz) / 64; if (d <= 1) s += d; } } return s; }
for (const [n, f] of [['Math.hypot', a], ['Math.sqrt', b]]) { for (let i = 0; i < 300; i++) f(65, 65); const t = performance.now(); for (let i = 0; i < 3000; i++) f(65 + (i & 3), 65); console.log(n, ((performance.now() - t) / 3000 * 1000).toFixed(1), 'us per 130x130 telegraph box'); }
