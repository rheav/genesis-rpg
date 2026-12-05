import { Particles, Lights, P, Rng, fit, hex, sparkle, flare, band, bolt, forks, clamp, smooth, seg, ease, rng, TAU, WHITE, READY } from "../../core/index.js";
import { swing, onSwing, smear, trace, glowAlong, star, sliver } from "../melee/_lib.js";
import { GOLD, oval, FAR, NEAR } from "./_lib.js";

export const meta = {
  name: "Celestial cleave",
  desc: "A two-handed hammer sweeps overhead in a golden-white crescent smear, striking the ground with radiant golden lightning sparks and a consecrated shock ring.",
  tags: ["holy", "melee", "hammer", "one-shot"],
  size: [184, 124],
  origin: [68, 96],
  duration: 1.1,
  loop: false,
  fps: 30,
  bg: "ground",
  actor: 2,
  options: {
    palette: GOLD,
    lightning: ["#b8741a", "#ffd25e", "#fffbe0", "#ffffff"],
    cyan: "#6ed4ff",
    seed: 14,
  },
};

const REST_ = { ...READY, weapon: "hammer", two: true, sa: 0.62, fx: 11, fy: -21, crouch: 3 };
const OVER = { ...REST_, x: -4, crouch: 0, lean: -3, fx: 3, fy: -41, sa: -2.15, ffx: 8, ffy: -6, fbx: -6, toeB: true };
const SLAM = { ...REST_, x: 0, crouch: 7, lean: 6, fx: 16, fy: -20, sa: 0.65, ffx: 11, fbx: -10, toeB: true };

export const act = {
  target: { x: 64 },
  poses: [
    [-0.38, { ...REST_, x: -4 }],
    [-0.24, { ...REST_, x: -3, crouch: 4, lean: -1, fx: 13, fy: -29, sa: -1.1 }],
    [-0.08, { ...OVER, crouch: 1, fy: -40 }],
    [0.12, { ...OVER, crouch: 1, fy: -40 }],
    [0.16, { ...REST_, x: -1, y: -2, crouch: 0, lean: 2, fx: 11, fy: -41, sa: -1.35, ffx: 10, ffy: -7, ghost: 1 }, "snap"],
    [0.21, { ...REST_, x: 0, y: -1, crouch: 3, lean: 4, fx: 18, fy: -32, sa: -0.3, ffx: 12, ghost: 1 }, "snap"],
    [0.24, SLAM, "snap"],
    [0.52, { ...SLAM, crouch: 6, lean: 5 }],
    [0.82, { ...REST_, x: -2, crouch: 4, lean: 2, fx: 14, fy: -23, sa: 0.15 }],
    [1.06, { ...REST_, x: -4 }],
  ],
  hits: [{ t: 0.24, stop: 0.16, shake: 0.28, amp: 3, push: 3.2, straw: 26, y: -8, skin: "holy" }],
  dust: [{ t: 0.24, x: 18, n: 8, dir: 1 }, { t: 0.24, x: -12, n: 5, dir: -1 }],
};

const RAISE = 0.12;
const SWING = 0.12;
const HIT = RAISE + SWING;
const HOLD = 0.04;
const TRAIL = 0.22;
const RING_LIFE = 0.44;
const SCAR_END = 1.02;
const SY = 0.24;

const headFrac = (tt) => ease.inQuad(clamp((tt - RAISE) / SWING));
const passedAt = (f) => RAISE + SWING * Math.sqrt(clamp(f));

export function create(o) {
  const C = fit(o.palette, 8);
  const LT = fit(o.lightning, 4);
  const CY = hex(o.cyan ?? "#6ed4ff");
  const D = meta.duration;
  const R = new Rng(o.seed);
  const ps = new Particles({ rng: R, ground: () => 0, sparks: [WHITE, C[6], C[5], C[3]] });
  const lights = new Lights();

  // Overhead hammer arc from behind the head down into the floor in front
  const A = swing({ cx: 4, cy: -23, R: 38, sy: 0.9, rot: 0.28, a0: -2.35, dir: 1 });
  let U1 = 0;
  while (onSwing(A, A.R, U1)[1] < -0.5 && U1 < 4) U1 += 0.005;
  const E = { ...A, R: A.R * 0.76 };
  const W = 15, WE = 5;
  const [X] = onSwing(A, A.R - 2, U1);
  const GLINT = onSwing(A, A.R - 3, 0);

  // Impact star spikes & shock slivers
  const spikes = [-Math.PI, -2.65, -2.1, -1.58, -1.04, -0.45, 0].map((a, i) => ({
    a: a + R.range(-0.07, 0.07),
    len: (i === 0 || i === 6 ? 19 : i === 3 ? 15 : 9) + R.range(0, 3.5),
    w: 1.5 + R.range(0, 0.55),
  }));
  const shards = [-2.5, -1.9, -1.25, -0.6].map((a) => ({
    a: a + R.range(-0.14, 0.14),
    r: 8 + R.range(0, 3),
    v: R.range(80, 130),
    arc: R.range(0.35, 0.6),
  }));

  // Pre-planned golden lightning bolts shooting out on contact
  const bolts = Array.from({ length: 5 }, (_, i) => {
    const side = i === 0 ? -1 : i === 4 ? 1 : i % 2 === 0 ? 1 : -1;
    const ang = -Math.PI / 2 + (i - 2) * 0.56 + R.range(-0.12, 0.12);
    const L = i === 2 ? R.range(34, 46) : R.range(24, 38);
    return {
      x1: X + Math.cos(ang) * L + side * 4,
      y1: Math.min(-2, Math.sin(ang) * L),
      delay: i * 0.015,
      life: R.range(0.22, 0.34),
    };
  });

  let t = 0;
  let hit = false;

  function drawArc(p, s, w0, lag, rim, tt) {
    const tLocal = tt - lag;
    const U = U1 * headFrac(tLocal);
    const T = U1 * smooth(HIT + HOLD, HIT + HOLD + TRAIL, tLocal);
    if (U < 0.02 || T >= U - 0.02) return;
    const gone = smooth(HIT + HOLD, HIT + HOLD + TRAIL, tLocal);
    const shrink = 1 - 0.72 * gone;
    const n = C.length;

    smear(p, s, T, U, w0, (u, r, out) => {
      const age = Math.max(0, tLocal - passedAt(u / U1));
      const v = (u - T) / (U - T);
      const w = w0 * shrink * Math.pow(Math.sin(Math.PI * Math.pow(v, 2.1)), 0.6);
      if (w < 0.4) return;
      const q = (s.R - r) / w;
      if (q < 0 || q > 1) return;
      const ci = rim && q < 0.26 && age < 0.14
        ? 0
        : Math.round(q * (n - 1) * 0.58 + age * 6.5 + Math.max(0, tLocal - HIT) * 9.5 - v * 0.8 + (rim ? 0.4 : 1.5));
      out.c = C[n - 1 - clamp(ci, 0, n - 1)];
      out.a = Math.min(1, v / 0.32) * (1.15 - gone);
    });

    if (rim) {
      glowAlong(
        p,
        s,
        s.R - w0 * 0.4,
        T,
        U,
        7 + w0 * 0.45,
        C[5],
        (u) => 0.28 * Math.exp(-Math.max(0, tLocal - passedAt(u / U1)) / 0.2) * ((u - T) / (U - T))
      );
    }
  }

  function drawLightningSparks(p, tt) {
    const q = tt - HIT;
    if (q < 0 || q > 0.38) return;
    const f = Math.floor(q * 30 + 1e-4);

    for (let i = 0; i < bolts.length; i++) {
      const b = bolts[i];
      const age = q - b.delay;
      if (age < 0 || age >= b.life) continue;
      const k = 1 - age / b.life;
      const r = rng(o.seed, 23 + i, f >> 1);
      const main = bolt(r, X, -2, b.x1, b.y1, { jag: 0.26, depth: 4 });
      const br = forks(r, main, { count: 2, len: 13, jag: 0.3, spread: 0.85 });

      for (const path of [main, ...br]) {
        const isMain = path === main;
        for (let j = 0; j < path.length - 1; j++) {
          const [ax, ay] = path[j], [bx, by] = path[j + 1];
          const c = isMain ? (k > 0.45 ? LT[3] : LT[2]) : LT[1];
          p.line(ax, ay, bx, by, c, Math.min(1, k * 1.4));
          if (isMain && k > 0.35) {
            p.dot((ax + bx) * 0.5, (ay + by) * 0.5 + 1, LT[0], k * 0.7);
          }
          if (isMain && j % 2 === 0) {
            p.glow(ax, ay, 5, LT[1], 0.26 * k);
          }
        }
      }
    }
  }

  function drawShockRing(p, tt, back) {
    const q = tt - HIT;
    if (q < 0) return;
    const k = q / RING_LIFE;
    if (k >= 1) return;
    const r = 7 + 46 * ease.outCubic(k);
    const keep = back ? FAR : NEAR;
    const fade = 1 - k;

    band(p, X, 0.5, r, SY, Math.max(1.2, 4.2 * (1 - k * 0.75)), fade * 1.15, [C[2], C[4], C[5], WHITE], keep, k < 0.14);
    oval(p, X, 0.5, r + 1, (r + 1) * SY, (g) => (Math.sin(g * 8) > 0.35 ? WHITE : C[6]), fade * 0.9, keep);

    // 8 consecrated glyphs/ticks riding the shock perimeter
    for (let i = 0; i < 8; i++) {
      const g = (i / 8) * TAU;
      if (keep(g)) {
        const rx0 = X + Math.cos(g) * (r - 2), ry0 = 0.5 + Math.sin(g) * (r - 2) * SY;
        const rx1 = X + Math.cos(g) * (r + 2.5), ry1 = 0.5 + Math.sin(g) * (r + 2.5) * SY;
        p.line(rx0, ry0, rx1, ry1, i % 2 ? CY : WHITE, fade);
      }
    }
    if (!back) {
      for (const s of [-1, 1]) p.glow(X + s * r, -1, 14, C[5], 0.34 * fade);
      p.glow(X, 0, 18, CY, 0.2 * fade);
    }
  }

  function drawConsecratedScar(p, tt) {
    const q = tt - HIT;
    if (q < 0 || tt >= SCAR_END) return;
    const heat = Math.pow(clamp(1 - q / 0.65), 1.3);
    const fade = 1 - smooth(0.62, SCAR_END - HIT, q);
    if (fade <= 0) return;

    const rScar = 20;
    oval(p, X, 0.5, rScar, rScar * SY, heat > 0.5 ? C[6] : C[4], fade * 0.85);
    oval(p, X, 0.5, rScar * 0.58, rScar * 0.58 * SY, heat > 0.4 ? WHITE : C[5], fade * 0.8);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU;
      p.line(
        X + Math.cos(a) * 4,
        0.5 + Math.sin(a) * 4 * SY,
        X + Math.cos(a) * rScar,
        0.5 + Math.sin(a) * rScar * SY,
        heat > 0.55 ? WHITE : C[5],
        fade * 0.78
      );
    }
    p.glow(X, 0, 24, C[4], 0.3 * (0.35 + 0.65 * heat) * fade);
  }

  return {
    update(dt) {
      t += dt;
      if (t >= D) {
        ps.list.length = 0;
        lights.list.length = 0;
        return;
      }

      const rem = D - 0.05 - t;
      // Glint gathers atop the hammer before the drop
      if (t < RAISE && rem > 0.2 && R.chance(0.42)) {
        const a = R.range(0, TAU);
        const dist0 = R.range(12, 22);
        const T = Math.min(R.range(0.1, 0.16), rem);
        const v = (dist0 * 3) / (Math.exp(3 * T) - 1);
        ps.spawn(P.STREAK, GLINT[0] + Math.cos(a) * dist0, GLINT[1] + Math.sin(a) * dist0, -Math.cos(a) * v, -Math.sin(a) * v, T, R.chance(0.5) ? WHITE : C[6]);
      }

      // Golden lightning sparks peel off the descending arc
      if (t > RAISE && t < HIT && rem > 0.25 && R.chance(0.75)) {
        const u = U1 * headFrac(t) * R.range(0.55, 1);
        const [sx, sy] = onSwing(A, A.R - R.range(0, 6), u);
        ps.spawn(P.STAR, sx, sy, R.range(-25, 25), -R.range(10, 45), Math.min(R.range(0.18, 0.38), rem), R.chance(0.5) ? WHITE : C[6], R.range(0.7, 1.5));
      }

      if (!hit && t >= HIT) {
        hit = true;
        lights.add(X, -6, 26, WHITE, 0.9, 0.09);
        lights.add(X, -12, 64, C[5], 0.62, 0.52);

        // Radiant golden sparks erupting off contact
        for (let i = 0; i < 28; i++) {
          const a = -Math.PI / 2 + R.range(-1.3, 1.35);
          const sp = R.range(130, 320);
          const life = Math.min(R.range(0.22, 0.52), D - HIT - 0.06);
          ps.spawn(P.SPARK, X + R.range(-3, 3), -2, Math.cos(a) * sp, Math.sin(a) * sp - 30, life);
        }

        // Consecrated star sparkles & skimming floor motes
        for (let i = 0; i < 14; i++) {
          const a = -Math.PI / 2 + R.range(-1.15, 1.15);
          const sp = R.range(45, 140);
          const life = Math.min(R.range(0.32, 0.65), D - HIT - 0.06);
          ps.spawn(P.STAR, X + R.range(-5, 5), -3, Math.cos(a) * sp, Math.sin(a) * sp, life, R.chance(0.55) ? WHITE : C[6], R.range(0.8, 2.1));
        }

        for (let i = 0; i < 14; i++) {
          const s = i % 2 ? -1 : 1;
          const sp = R.range(105, 220);
          const life = Math.min(R.range(0.22, 0.42), D - HIT - 0.06);
          ps.spawn(P.MOTE, X + s * 5, -R.range(1, 4), s * sp, -R.range(0, 22), life, R.chance(0.5) ? C[6] : C[5], 0.85, R.range(0.01, 0.04));
        }
      }

      ps.update(dt);
      lights.update(dt);
    },

    drawBack(p, tt) {
      const cur = tt ?? t;
      if (cur >= D - 1e-6 || t >= D - 1e-6) return;
      drawConsecratedScar(p, cur);
      drawShockRing(p, cur, true);
      ps.draw(p, "back");
    },

    draw(p, tt) {
      const cur = tt ?? t;
      if (cur >= D - 1e-6 || t >= D - 1e-6) return;

      // Overhead glint before the drop
      if (cur < RAISE + 0.03) {
        const g = ease.outBack(clamp(cur / 0.07), 1.8) * (cur > RAISE ? 1 - (cur - RAISE) / 0.03 : 1);
        sparkle(p, GLINT[0], GLINT[1], 1 + 6 * g, WHITE, C[5], 0.55);
        p.glow(GLINT[0], GLINT[1], 20, C[5], 0.35 * g);
      }

      // Golden-white overhead hammer arc & echo + dotted trail trace
      drawArc(p, E, WE, 0.018, false, cur);
      drawArc(p, A, W, 0, true, cur);
      const tail = U1 * smooth(HIT + HOLD, HIT + HOLD + TRAIL, cur);
      const th = 0.78 * (1 - clamp((cur - HIT - HOLD) / (TRAIL + 0.2)));
      if (tail > 0.02 && th > 0) {
        trace(p, A, A.R - 0.5, 0, tail, C[4], (u) => th * (0.4 + (0.6 * u) / U1));
      }

      if (cur > RAISE && cur < HIT + 0.05) {
        const [hx, hy] = onSwing(A, A.R - 5, U1 * headFrac(cur));
        p.glow(hx, hy, 34, C[5], 0.48);
      }

      // Impact flash, star burst, shock slivers, golden lightning sparks, and near shock ring
      const q = cur - HIT;
      if (q >= 0) {
        if (q < 0.035) star(p, X, -1, spikes, 1, 1, WHITE, C[6], C[7], C[5]);
        else if (q < 0.075) star(p, X, -1, spikes, 1.22, 0.55, C[7], C[6], C[6], C[4]);

        if (q < 0.14) {
          const k = q / 0.14;
          for (const s of shards) {
            sliver(p, X, -1, s.a, s.r + s.v * q, s.arc * (1 - 0.35 * k), k < 0.4 ? WHITE : k < 0.7 ? C[6] : C[5], 1 - k);
          }
        }

        if (q < 0.2) {
          const pop = Math.exp(-q / 0.055);
          flare(p, X, -3, 22 * pop, pop, C.slice(3));
          p.glow(X, -5, 28, C[5], 0.65 * pop);
          p.glow(X, -2, 11, WHITE, 0.6 * pop);
        }

        // Air shock dome rising over the impact
        const domeU = (q - 0.03) / 0.32;
        if (domeU >= 0 && domeU < 1) {
          const dr = 10 + 28 * ease.outCubic(domeU);
          p.arc(X, 0, dr, Math.max(1, 2.8 * (1 - domeU)), Math.PI, TAU, (u, v) => (domeU < 0.2 || v > 0.65 ? WHITE : C[6]), 1 - domeU);
        }

        drawLightningSparks(p, cur);
        drawShockRing(p, cur, false);
      }

      ps.draw(p, "front");
      lights.draw(p);
    },
  };
}
