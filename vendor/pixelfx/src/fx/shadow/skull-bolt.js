import { rng, fit, cycle, mix, TAU, WHITE } from "../../core/index.js";
import { VOID } from "./_lib.js";

export const meta = {
  name: "Skull bolt",
  desc: "A flying spectral cranium oriented nose-right (+X) with bone-lilac highlights, sharp teeth and blazing plague-emerald eyes trailing a crackling zig-zag curse-lightning ray and ghost sparks.",
  tags: ["shadow", "necromancy", "skull", "projectile", "ray", "bolt", "directional", "loop"],
  size: [112, 36],
  origin: [88, 18],
  duration: 0.9,
  loop: true,
  fps: 30,
  bg: "dark",
  options: {
    palette: VOID,
    plague: ["#0d2e22", "#1e6e4a", "#45c47a", "#6ae696", "#d8ffeb"],
    bone: ["#160c26", "#4b386e", "#9484ba", "#d9cdf5", "#f6efff"],
    speed: 220,
    seed: 13,
  },
};

const SKULL_RIGHT = [
  "..kkkkkk....",
  ".khhhhllkk..",
  "khhhlllllkk.",
  "khllllmmmmkk",
  "khllmleeemlk",
  "kllmmleeednk",
  ".klmmlllmmk.",
  ".kmmmmmmmk..",
  "..kmttgtgk..",
  "..ktgtgtk...",
  "...kkkkk....",
];

export function draw(p, t, o) {
  const C = fit(o.palette, 8);
  const PL = fit(o.plague, 5);
  const BN = fit(o.bone, 5);
  const D = meta.duration;
  const S = o.seed ?? 13;
  const V = o.speed ?? 220;
  const w = (TAU * t) / D;
  const bobX = Math.cos(w * 2) * 0.4;
  const bobY = Math.sin(w * 3) * 0.9;
  const left = -meta.origin[0] + 4;

  // 1. Trailing spectral ghost fumes behind the skull (-6..-64px)
  for (let i = 10; i >= 1; i--) {
    const u = i / 10;
    const tx = -4 - u * 56 + bobX * 0.5;
    const ty = Math.sin(w * 2 - i * 0.75) * (1.2 + u * 3.4) + bobY * (1 - u * 0.5);
    const rad = 5.4 * (1 - u * 0.68);
    const col = i <= 3 ? C[5] : i <= 6 ? C[4] : PL[1];
    p.disc(tx, ty, rad, col, (1 - u * 0.78) * 0.46);
  }

  // 2. Twin crackling curse-lightning zig-zag rays (-5..-64px)
  const fr = Math.floor(t * 30 + 1e-6);
  const segs = 12;
  const raySpan = 60;
  let prevAx = bobX - 3;
  let prevAy = bobY;
  let prevBx = bobX - 3;
  let prevBy = bobY + 1;
  for (let i = 1; i <= segs; i++) {
    const u = i / segs;
    const x = bobX - 3 - u * raySpan;
    const taper = Math.sin(u * Math.PI) * 3.8 + 0.6;
    const jitterA = (rng(S, fr, i * 3 + 1).next() - 0.5) * 2 * taper;
    const jitterB = (rng(S, fr + 7, i * 5 + 2).next() - 0.5) * 2 * taper;
    const ay = Math.sin(u * 5 - w * 3) * 1.8 + jitterA;
    const by = -Math.sin(u * 4 - w * 2.4) * 2.1 + jitterB;
    const alpha = 1 - u * 0.82;
    p.line(prevBx, prevBy, x, by, u < 0.45 ? PL[3] : PL[2], alpha * 0.8);
    p.line(prevAx, prevAy, x, ay, u < 0.3 ? WHITE : u < 0.65 ? C[6] : C[5], alpha);
    prevAx = x;
    prevAy = ay;
    prevBx = x;
    prevBy = by;
  }

  // 3. Trailing shed sparks & curse embers along ray
  cycle(
    t,
    D,
    18,
    S + 41,
    (r) => r.range(0.18, 0.38),
    (age, life, r) => {
      const u = age / life;
      const sx = -4 - (V * 0.24 + r.range(20, 75)) * age;
      const sy = r.range(-5, 5) + r.range(-14, 14) * age;
      if (sx < left) return;
      const col = r.chance(0.5) ? PL[3] : C[6];
      p.dot(sx, sy, u < 0.3 ? WHITE : col, (1 - u) * 0.9);
      p.glow(sx, sy, 3.5, col, (1 - u) * 0.28);
    }
  );

  // 4. Spectral cranium oriented nose-right (+X) at origin
  const sx = Math.round(bobX) - 6;
  const sy = Math.round(bobY) - 5;
  const pal = {
    k: BN[0],
    h: BN[4],
    l: BN[3],
    m: BN[2],
    d: BN[1],
    t: BN[4],
    g: C[1],
    n: PL[0],
    e: PL[3],
  };
  p.glow(bobX + 1, bobY, 13, C[5], 0.42);
  p.glow(bobX + 2, bobY, 8, PL[3], 0.35);
  p.sprite(SKULL_RIGHT, pal, sx, sy);

  // Blazing plague-emerald eye socket gleam + front leading spark
  const eyePulse = 0.72 + 0.28 * Math.sin(w * 4);
  p.px(sx + 7, sy + 4, WHITE);
  p.px(sx + 8, sy + 4, PL[4]);
  p.px(sx + 7, sy + 5, PL[3]);
  p.glow(sx + 7.5, sy + 4.5, 6.5, PL[3], 0.65 * eyePulse);
  p.px(sx + 11, sy + 4, mix(WHITE, C[6], 0.35));
}
