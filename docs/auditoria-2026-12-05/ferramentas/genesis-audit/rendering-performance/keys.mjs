const P = '/Users/rheavictor/Code/apps/genesis-rpg/';
const { READY, STAND } = await import(P + 'vendor/pixelfx/src/core/index.js');
const keyOf = (p) => { let s = (p.y ?? 0) < -0.5 ? 'air,' : ''; for (const k of Object.keys(p).sort()) { const v = p[k]; if (v === undefined || k === 'x' || k === 'y' || k === 'ghost') continue; s += k + (typeof v === 'number' ? (k === 'sa' || k === 'sb' || k === 'wl' || k === 'yaw' || k === 'turn' ? Math.round(v * 20) : Math.round(v)) : v) + ','; } return s; };
function walk(heavy, t) { const w = t * 7.8, s = Math.sin(w), c = Math.cos(w); return { ...READY, face: 1, crouch: 3 + Math.abs(s) * 1.6, lean: (heavy ? 5 : 3) + Math.abs(c), fx: (heavy ? 10 : 8) - s * 3.5, fy: -20 + Math.abs(c) * 1.4, bx: (heavy ? 7 : -2) + s * 4.5, by: -20 + Math.abs(s) * 1.4, ffx: s * 5.8, ffy: -4 - Math.max(0, c) * 3.2, fbx: -s * 5.8, fby: -4 - Math.max(0, -c) * 3.2, sa: (heavy ? -0.82 : -1.24) + s * 0.14 }; }
function idle(heavy, t) { const b = Math.sin(t * 2.4); return heavy ? { ...READY, face: 1, crouch: 3 + b * 0.8, lean: 2 + b * 0.5, fx: 10, fy: -20 + b, bx: 9, by: -22 + b * 0.8, ffx: 6, ffy: -4, fbx: -6, fby: -4, sa: -0.92 + b * 0.05 } : { ...STAND, face: 1, crouch: 2 + b * 0.7, lean: -0.5 + b * 0.4, fx: 8, fy: -22 + b * 1.1, bx: -3, by: -18 - b * 0.8, ffx: 4, ffy: -4, fbx: -4 }; }
const keys = new Set();
const YAW = (Math.PI * 2) / 24;
for (const heavy of [true, false]) for (let yi = 0; yi < 24; yi++) for (let f = 0; f < 600; f++) { const t = f / 60 + Math.random() * 0.016; keys.add(keyOf({ ...walk(heavy, t), yaw: (yi - 12) * YAW })); keys.add(keyOf({ ...idle(heavy, t), yaw: (yi - 12) * YAW })); }
console.log('unique rig pose keys (walk+idle, 2 body types, 24 yaws):', keys.size, ' CACHE limit = 6000 → full clear when exceeded');
