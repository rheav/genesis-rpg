import { cycle, fit, sparkle, clamp, TAU, WHITE } from "../../core/index.js";
import { GOLD } from "./_lib.js";

export const meta = {
  name: "Blessed hammer",
  desc: "A spinning celestial warhammer with golden wings, twin silver hammerheads, a glowing cyan core orb, and a wrapped leather hilt trailing golden sparkles.",
  tags: ["holy", "hammer", "projectile", "loop"],
  size: [64, 64],
  origin: [32, 32],
  duration: 0.8,
  loop: true,
  fps: 30,
  bg: "dark",
  options: {
    palette: GOLD,
    core: ["#0a1d44", "#1b589c", "#34a4f4", "#7ee4ff", "#d8f8ff"],
    steel: ["#242a3a", "#586680", "#a6b4cc", "#e8f0ff", "#ffffff"],
    hilt: ["#2e1612", "#683222", "#9e5436"],
    seed: 7,
  },
};

// 26x30 celestial warhammer, upright, pivot at (13, 13) near the winged collar.
// k: ink, W/G/g/d: gold wings & trim, L/l/S/s: silver hammerheads, w/B/b/c: cyan core orb, H/r: leather hilt
const HAMMER = [
  "............kk............",
  "...........kWWk...........",
  ".....kkk..kGWWGk..kkk.....",
  "....kLLlkkdGGGGdkklLLk....",
  "...kLLlSSkGGGGGGkSSlLLk...",
  "...kLlSSSkbBwwBbkSSSlLk...",
  "...kLlSSSkBwwwwBkSSSlLk...",
  "...kLlSSSkBwwwwBkSSSlLk...",
  "...kLLlSSkcBBBBckSSlLLk...",
  ".kdkLLSkkkdgBBgdkkkSLLkdk.",
  "kWWgdddkkkGGGGGGkkkdddgWWk",
  "kWWWGGgdkkgGWWGgkkdggGWWWk",
  ".kWWGGGgdkgGGGGgkdgggGWWk.",
  "..kkWWGGgdkGGGGkdggGGWWkk.",
  "....kkGGgdkGggGkdggGGkk...",
  "......kkdddkGGkdddkk......",
  "..........kGggGk..........",
  "..........kdkkdk..........",
  "...........kHrk...........",
  "...........kHHk...........",
  "...........kHrk...........",
  "...........kHHk...........",
  "...........kHrk...........",
  "...........kHHk...........",
  "...........kHrk...........",
  "...........kGGk...........",
  "..........kGwwGk..........",
  "..........kGbBGk..........",
  "...........kddk...........",
  "............kk............",
];

function drawRotatedSprite(p, rows, pal, x, y, ang, px, py) {
  const H = rows.length, W = rows[0].length;
  const cs = Math.cos(ang), sn = Math.sin(ang);
  const R = Math.hypot(Math.max(px, W - px), Math.max(py, H - py)) + 1;
  p.shade(x - R, y - R, x + R, y + R, (lx, ly, out) => {
    const dx = lx - x, dy = ly - y;
    const i = Math.floor(dx * cs + dy * sn + px);
    const j = Math.floor(-dx * sn + dy * cs + py);
    if (i < 0 || j < 0 || i >= W || j >= H) return;
    const c = pal[rows[j][i]];
    if (c) out.c = c;
  });
}

export function draw(p, t, o) {
  const C = fit(o.palette, 8);
  const CORE = fit(o.core, 5);
  const ST = fit(o.steel, 5);
  const HT = fit(o.hilt, 3);
  const D = meta.duration;
  const ph = (((t % D) + D) % D) / D;
  const rot = ph * TAU * 2;
  const pulse = 0.5 + 0.5 * Math.sin(ph * TAU * 4);

  const headAng = rot - Math.PI / 2;
  const pomAng = rot + Math.PI / 2;
  const orbX = 6.5 * Math.sin(rot);
  const orbY = -6.5 * Math.cos(rot);

  // Soft cyan-gold ambient bloom behind the spinning hammer
  p.glow(0, 0, 26, C[4], 0.28 + 0.06 * pulse);
  p.glow(orbX, orbY, 15, CORE[2], 0.42 + 0.1 * pulse);

  // Sweeping golden-white smear crescent behind the twin hammerheads & cyan-gold arc behind the pommel
  p.arc(0, 0, 17, (u) => 5.5 * Math.pow(u, 1.3), headAng - 1.55, headAng - 0.1, (u, v) => {
    if (u > 0.85 && v > 0.55) return WHITE;
    if (u > 0.6 && v > 0.35) return C[6];
    if (u > 0.35) return C[5];
    return C[4];
  }, (u) => clamp(u * 1.15) * 0.78);

  p.arc(0, 0, 15, (u) => 2.6 * Math.pow(u, 1.4), pomAng - 1.15, pomAng - 0.12, (u, v) => (u > 0.7 && v > 0.5 ? CORE[4] : u > 0.45 ? C[5] : C[4]), (u) => u * 0.62);

  // Faint dotted motion trace along the wingtips
  for (let i = 0; i < 14; i++) {
    const u = i / 13;
    const a = headAng - 0.2 - u * 1.8;
    const r = 13 + Math.sin(u * Math.PI) * 1.5;
    p.dot(Math.cos(a) * r, Math.sin(a) * r, u < 0.4 ? C[6] : C[4], (1 - u) * 0.65);
  }

  // Trailing golden sparkles and spinning motes in a seamless loop
  cycle(ph * D, D, 16, o.seed, (g) => g.range(0.18, 0.36), (age, life, r) => {
    const k = age / life;
    const spawnRot = rot - age * TAU * 2.5;
    const wing = r.chance(0.35);
    const baseAng = spawnRot - Math.PI / 2 + (wing ? r.sign() * r.range(0.6, 1.1) : r.range(-0.35, 0.35));
    const rad = (wing ? 13 : 15) + k * r.range(4, 11);
    const sx = Math.cos(baseAng) * rad;
    const sy = Math.sin(baseAng) * rad;
    const fade = Math.sin(k * Math.PI);
    if (r.chance(0.45)) {
      sparkle(p, sx, sy, 1 + 1.8 * fade, k < 0.35 ? WHITE : C[6], C[5], 0.35 * fade);
    } else {
      const c = r.chance(0.25) ? CORE[3] : k < 0.4 ? C[6] : C[4];
      p.dot(sx, sy, c, Math.min(1, fade * 1.3));
      p.glow(sx, sy, 3.5, c, 0.3 * fade);
    }
  });

  // Pixel-art two-handed Celestial Warhammer sprite
  const pal = {
    k: C[0],
    d: C[2],
    g: C[4],
    G: C[5],
    W: C[6],
    s: ST[1],
    S: ST[2],
    l: ST[3],
    L: ST[4],
    c: CORE[1],
    b: CORE[2],
    B: CORE[3],
    w: pulse > 0.55 ? WHITE : CORE[4],
    H: HT[1],
    r: HT[2],
  };
  drawRotatedSprite(p, HAMMER, pal, 0, 0, rot, 13, 13);

  // Cyan-gold light bloom centered on the core orb and catching the leading hammerhead + wingtips
  p.glow(orbX, orbY, 7, CORE[4], 0.42 + 0.14 * pulse);
  p.glow(Math.cos(headAng) * 10, Math.sin(headAng) * 10, 9, C[6], 0.32);
  if (pulse > 0.65) {
    sparkle(p, orbX, orbY, 2, WHITE, CORE[3], 0.38);
  }
}
