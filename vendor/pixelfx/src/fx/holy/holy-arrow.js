import {
  Particles,
  Lights,
  P,
  Rng,
  fit,
  sparkle,
  clamp,
  smooth,
  seg,
  ease,
  TAU,
  WHITE,
} from "../../core/index.js";
import { GOLD, feather } from "./_lib.js";

export const meta = {
  name: "Holy arrow",
  desc: "Conjures a radiant hard-light bow and mandala prism at the caster, draws a golden arrow of pure light, and looses a blinding piercing solar bolt 220px along +X with halo rings and crystalline sparks.",
  tags: ["holy", "bow", "arrow", "beam", "pierce", "one-shot"],
  size: [280, 96],
  origin: [36, 76],
  duration: 1.35,
  loop: false,
  fps: 30,
  bg: "ground",
  options: {
    palette: GOLD,
    cyan: ["#0e2a4c", "#1f689e", "#56c4f0", "#c8f4ff"],
    range: 220,
    seed: 7,
  },
};

const CY = -20;
const DRAW_END = 0.36;
const BOLT_END = 0.56;
const END = 1.32;
const RING_STOPS = [46, 102, 158, 210];

export function create(o) {
  const C = fit(o.palette, 8);
  const CYAN = fit(o.cyan, 4);
  const RANGE = clamp(o.range ?? 220, 120, 238);
  const WING = [C[2], C[3], C[4], C[5], C[6], WHITE];

  const R = new Rng(o.seed ?? 7);
  const ps = new Particles({ rng: R, ground: () => 0, sparks: [WHITE, C[6], C[5], CYAN[3], CYAN[2]] });
  const lights = new Lights();

  let t = 0;
  let released = false;
  let lastMoteX = 16;
  const hitRings = new Set();

  function tipAt(cur) {
    if (cur < DRAW_END) return 14;
    const u = ease.outCubic(seg(cur, DRAW_END, BOLT_END));
    return 14 + (RANGE - 14) * u;
  }

  function drawBow(p, cur, fade) {
    const bowFade = cur < DRAW_END ? smooth(0.02, 0.14, cur) : 1 - smooth(DRAW_END, 0.72, cur);
    const a = bowFade * fade;
    if (a <= 0.02) return;

    const drawPull = cur < DRAW_END ? ease.outCubic(seg(cur, 0.06, 0.34)) * 9.5 : Math.max(0, 1 - (cur - DRAW_END) / 0.12) * 3;
    const bowX = 6;
    const tipTopY = CY - 15;
    const tipBotY = CY + 15;
    const apexX = 15;

    // Prism mandala halo around the caster grip
    const rMandala = 8 + 4 * smooth(0.02, 0.3, cur);
    p.ring(bowX + 3, CY, rMandala, 1.4, (v) => (v > 0.5 ? CYAN[2] : C[5]), a * 0.65);
    for (let k = 0; k < 4; k++) {
      const ang = cur * 2.4 + (k * Math.PI) / 2;
      p.line(
        bowX + 3 + Math.cos(ang) * (rMandala - 2),
        CY + Math.sin(ang) * (rMandala - 2),
        bowX + 3 + Math.cos(ang) * (rMandala + 2),
        CY + Math.sin(ang) * (rMandala + 2),
        k % 2 === 0 ? WHITE : CYAN[3],
        a * 0.7
      );
    }

    // Recurve hard-light limbs
    const nSeg = 14;
    for (let i = 0; i < nSeg; i++) {
      const u0 = i / nSeg;
      const u1 = (i + 1) / nSeg;
      const p0 = [
        bowX + Math.sin(u0 * Math.PI) * (apexX - bowX) + Math.sin(u0 * Math.PI * 2) * 1.4,
        tipTopY + (tipBotY - tipTopY) * u0,
      ];
      const p1 = [
        bowX + Math.sin(u1 * Math.PI) * (apexX - bowX) + Math.sin(u1 * Math.PI * 2) * 1.4,
        tipTopY + (tipBotY - tipTopY) * u1,
      ];
      const nearCenter = Math.abs(u0 - 0.5) < 0.25;
      p.line(p0[0], p0[1], p1[0], p1[1], nearCenter ? WHITE : C[6], a);
      p.line(p0[0] - 1, p0[1], p1[0] - 1, p1[1], CYAN[2], a * 0.72);
    }

    // Glowing taut prism bowstring snapping at release
    const notchX = bowX - drawPull;
    const notchY = CY;
    p.line(bowX, tipTopY, notchX, notchY, CYAN[3], a * 0.9);
    p.line(bowX, tipBotY, notchX, notchY, CYAN[3], a * 0.9);

    // Charged nocked Solar Arrow prior to release
    if (cur < DRAW_END) {
      const headX = 18 - drawPull * 0.25;
      p.line(notchX, CY, headX, CY, WHITE, a);
      p.line(notchX, CY - 1, headX - 2, CY - 1, C[5], a * 0.8);
      p.line(notchX, CY + 1, headX - 2, CY + 1, CYAN[2], a * 0.7);
      p.glow(headX, CY, 11, C[5], 0.48 * a);
      sparkle(p, headX + 1, CY, 3 + 4 * seg(cur, 0.14, 0.35), WHITE, CYAN[3], 0.85 * a);
    }
  }

  function drawSolarBolt(p, cur, fade) {
    if (cur < DRAW_END) return;
    const tailFade = 1 - smooth(BOLT_END + 0.08, 1.24, cur);
    const a = fade * tailFade;
    if (a <= 0.015) return;

    const tipX = tipAt(cur);
    const tailX = 12 + ease.inQuad(seg(cur, 0.62, 1.24)) * (RANGE * 0.72);
    const beamStart = Math.min(tailX, tipX - 6);
    const beamWidth = cur < BOLT_END ? 5.2 : Math.max(1.2, 5.0 * (1 - seg(cur, BOLT_END, 1.18)));

    // Long piercing solar beam corridor
    p.glow((beamStart + tipX) * 0.5, CY, 18, C[4], 0.28 * a);
    p.beam(
      beamStart,
      CY,
      tipX - 3,
      CY,
      beamWidth,
      (u, v) => (v < 0.28 ? WHITE : v < 0.62 ? (u > 0.7 ? WHITE : C[6]) : CYAN[2]),
      (u, v) => (1 - v * 0.75) * (0.45 + 0.55 * u) * a
    );
    if (cur < 0.96) {
      p.line(beamStart, CY, tipX - 2, CY, WHITE, clamp(a * 1.15));
    }

    // Piercing vertical halo rings along the trajectory showing line penetration
    for (let i = 0; i < RING_STOPS.length; i++) {
      const rxStop = RING_STOPS[i];
      if (tipX < rxStop || rxStop > RANGE) continue;
      const ringAge = clamp((cur - (DRAW_END + ((rxStop - 14) / (RANGE - 14)) * 0.16)) / 0.55);
      if (ringAge >= 1) continue;
      const ra = (1 - ease.outQuad(ringAge)) * a;
      const rrY = 7 + ringAge * 9;
      const rrX = 2.4 + ringAge * 2.2;
      for (let s = 0; s < 22; s++) {
        const g = (s / 22) * TAU;
        p.dot(
          rxStop + Math.cos(g) * rrX,
          CY + Math.sin(g) * rrY,
          s % 3 === 0 ? CYAN[3] : C[6],
          ra * 0.85
        );
      }
      p.glow(rxStop, CY, 12, CYAN[2], ra * 0.32);
    }

    // Sculpted crystalline Solar Arrow spearhead + feather fins while travelling / flashing
    const headAlpha = cur < BOLT_END + 0.24 ? a * (1 - smooth(BOLT_END + 0.04, BOLT_END + 0.24, cur)) : 0;
    if (headAlpha > 0.04) {
      const headLen = 14;
      p.shade(tipX - headLen, CY - 7, tipX + 4, CY + 7, (x, y, out) => {
        const u = (x - (tipX - headLen)) / headLen;
        if (u < 0 || u > 1.1) return;
        const half = u < 0.35 ? (u / 0.35) * 4.8 : (1.1 - u) * 6.4;
        const av = Math.abs(y - CY);
        if (av > half) return;
        out.a = headAlpha;
        if (av < 1.2 || u > 0.72) return WHITE;
        if (av > half - 1.1) return CYAN[3];
        return C[5];
      });
      // Fletching feathers near trailing pulse while fast-moving
      if (cur < BOLT_END + 0.08 && tipX > 36) {
        feather(p, tipX - 18, CY - 1, Math.PI + 0.36, 7.5, 2.0, WING, headAlpha * 0.9, 1, 0.6);
        feather(p, tipX - 18, CY + 1, Math.PI - 0.36, 7.5, 2.0, WING, headAlpha * 0.9, -1, 0.6);
      }
      p.glow(tipX, CY, 16, C[6], 0.55 * headAlpha);
      sparkle(p, tipX, CY, 5 + 5 * (1 - seg(cur, DRAW_END, BOLT_END + 0.14)), WHITE, CYAN[3], headAlpha);
    }
  }

  return {
    update(dt) {
      if (!dt || dt <= 0) return;
      const prevT = t;
      t += dt;

      if (t >= 0.05 && t < DRAW_END && R.chance(dt * 42)) {
        const ang = R.range(0, TAU);
        const rad = R.range(16, 26);
        const speed = R.range(45, 75);
        ps.spawn(
          P.STREAK,
          12 + Math.cos(ang) * rad,
          CY + Math.sin(ang) * rad,
          -Math.cos(ang) * speed,
          -Math.sin(ang) * speed,
          0.16,
          R.chance(0.4) ? CYAN[3] : C[6]
        );
      }

      if (!released && t >= DRAW_END) {
        released = true;
        lights.add(14, CY, 44, WHITE, 1.15, 0.18);
        lights.add(18, CY, 62, C[5], 0.9, 0.36);
        for (let i = 0; i < 16; i++) {
          const a = R.range(-0.65, 0.65);
          const sp = R.range(50, 140);
          ps.spawn(P.SPARK, 12, CY, Math.cos(a) * sp, Math.sin(a) * sp, R.range(0.16, 0.34), i % 3 === 0 ? CYAN[3] : WHITE);
        }
      }

      if (t >= DRAW_END && t <= BOLT_END) {
        const curTip = tipAt(t);
        for (let i = 0; i < RING_STOPS.length; i++) {
          const rx = RING_STOPS[i];
          if (curTip >= rx && !hitRings.has(i) && rx <= RANGE) {
            hitRings.add(i);
            lights.add(rx, CY, 32, CYAN[2], 0.85, 0.24);
            for (let k = 0; k < 6; k++) {
              const a = R.range(0, TAU);
              ps.spawn(P.STAR, rx, CY, Math.cos(a) * 32, Math.sin(a) * 32, R.range(0.24, 0.45), k % 2 === 0 ? WHITE : C[6], R.range(0.9, 1.7));
            }
          }
        }
        while (lastMoteX + 16 <= curTip) {
          lastMoteX += 16;
          ps.spawn(
            P.MOTE,
            lastMoteX,
            CY + R.range(-5, 5),
            R.range(-8, 12),
            R.range(-20, -6),
            R.range(0.28, 0.56),
            R.chance(0.45) ? CYAN[3] : C[6],
            R.range(0.8, 1.35)
          );
        }
      }

      if (prevT < END && t >= 0.45 && t < 0.92 && R.chance(dt * 24)) {
        const mx = R.range(24, RANGE);
        const rem = Math.max(0.1, END - t - 0.08);
        ps.spawn(
          R.chance(0.4) ? P.STAR : P.MOTE,
          mx,
          CY + R.range(-8, 8),
          R.range(-6, 8),
          R.range(-24, -8),
          Math.min(0.42, rem),
          R.chance(0.35) ? CYAN[3] : WHITE,
          R.range(0.7, 1.3)
        );
      }

      ps.update(dt);
      lights.update(dt);
    },

    drawBack(p, tt) {
      const cur = tt ?? t;
      if (cur <= 1e-6 || cur >= END - 1e-6) return;
      ps.draw(p, "back");
    },

    draw(p, tt) {
      const cur = tt ?? t;
      if (cur <= 1e-6 || cur >= END - 1e-6) return;
      const fade = smooth(0.01, 0.06, cur) * (1 - smooth(1.08, END, cur));
      if (fade <= 0.005) return;

      drawBow(p, cur, fade);
      drawSolarBolt(p, cur, fade);
      ps.draw(p, "front");
      lights.draw(p);
    },

    done() {
      return t >= meta.duration;
    },
  };
}
