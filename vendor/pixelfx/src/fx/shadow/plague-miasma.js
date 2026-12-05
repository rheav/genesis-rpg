import {
  Particles,
  Lights,
  P,
  Rng,
  fit,
  clamp,
  smooth,
  seg,
  ease,
  noise,
  TAU,
  hex,
} from "../../core/index.js";
import { VOID, Puffs, PK, Drops, unlight } from "./_lib.js";

export const meta = {
  name: "Plague miasma",
  desc: "An expanding necrotic void pool rimmed in toxic emerald blight with a cracked rune ring, popping blight blisters, ink droplets, rising cursed skull wisps and dark unlight shadow.",
  tags: ["shadow", "plague", "poison", "dot", "ground", "aoe", "one-shot"],
  size: [200, 130],
  origin: [100, 94],
  duration: 3.2,
  loop: false,
  fps: 30,
  bg: "ground",
  options: {
    palette: VOID,
    plague: ["#0c1f1a", "#1a4a3a", "#2d855c", "#6ae696"],
    radius: 72,
    seed: 19,
  },
};

const SY = 0.45;
const OPEN = 0.38;
const FADE_START = 2.65;
const END = 3.15;

export function create(o) {
  const C = fit(o.palette, 8);
  const PL = fit(o.plague, 4);
  const RMAX = clamp(o.radius ?? 72, 40, 74);
  const R = new Rng(o.seed ?? 19);

  const ps = new Particles({
    rng: R,
    ground: () => 0,
    sparks: [PL[3], PL[2], C[6], C[5]],
    haze: PL[2],
  });
  const puffs = new Puffs({
    rng: R,
    flame: [PL[3], C[6], C[5], C[4], C[3], C[2], C[1], C[0], C[0]],
    soot: [C[1], C[0]],
    cap: PL[1],
    rim: [PL[3], C[5], C[3]],
    floor: () => 2,
  });
  const ripples = [];
  const drops = new Drops({
    floor: () => R.range(-2, 4),
    g: 0.55,
    onLand(x, y) {
      ripples.push({ x, y, t0: t, life: 0.42, maxR: 7 });
      ps.spawn(P.SPARK, x, y, R.range(-18, 18), R.range(-22, -6), 0.2, PL[3]);
    },
  });
  const lights = new Lights();

  const bubbles = Array.from({ length: 14 }, (_, i) => ({
    ang: (i / 14) * TAU + R.range(-0.18, 0.18),
    frac: R.range(0.18, 0.84),
    phase: R.range(0, 1.4),
    period: R.range(0.75, 1.25),
    maxR: R.range(2.2, 4.0),
    poppedCount: 0,
  }));

  const skullWisps = Array.from({ length: 6 }, (_, i) => ({
    ang: (i / 6) * TAU + 0.4,
    frac: R.range(0.2, 0.72),
    t0: 0.35 + i * 0.36,
    life: R.range(1.1, 1.55),
    wobble: R.range(2.5, 4.2),
    ph: R.range(0, TAU),
  }));

  let t = 0;

  const radiusAt = (cur) => {
    const openU = ease.outCubic(seg(cur, 0, OPEN));
    const closeU = 1 - smooth(FADE_START, END, cur);
    return RMAX * openU * closeU;
  };

  function drawPoolSurface(p, cur, fade) {
    const rNow = radiusAt(cur);
    if (rNow < 2 || fade <= 0.01) return;

    const rx = rNow + 3;
    const ry = rNow * SY + 3;
    const pulse = 0.5 + 0.5 * Math.sin(cur * 4.5);

    p.glow(0, 0, rNow * 1.06, PL[2], (0.22 + 0.06 * pulse) * fade);

    // Isometric ground necrotic void + emerald blight puddle
    p.shade(-rx, -ry, rx, ry, (x, y, out) => {
      const gx = x;
      const gy = y / SY;
      const dist = Math.hypot(gx, gy);
      const ang = Math.atan2(gy, gx);
      const warp = 1 + 0.075 * noise(Math.cos(ang) * 2.4 + cur * 0.4, Math.sin(ang) * 2.4);
      const u = dist / (rNow * warp);
      if (u > 1.04) return;

      out.a = fade;
      if (u > 0.93) {
        const edgeMix = noise(x * 0.25 + cur * 0.8, y * 0.25);
        return edgeMix > 0.1 ? PL[3] : PL[2];
      }
      if (u > 0.82) {
        return noise(x * 0.18 - cur * 0.6, y * 0.18) > 0.18 ? PL[1] : C[3];
      }
      // Cracked purple-emerald rune circle embedded inside pool
      if (Math.abs(u - 0.68) < 0.045) {
        const crack = Math.sin(ang * 6 + cur * 0.55) + noise(x * 0.15, y * 0.15);
        if (crack > 0.2) {
          out.k = 0.25 * fade;
          out.l = hex(C[5]);
          return crack > 0.85 ? PL[3] : C[5];
        }
      }
      // Inner necrotic void swirling bands
      const swirl = noise(gx * 0.09 + Math.cos(cur) * 0.6, gy * 0.09 + Math.sin(cur) * 0.6);
      if (u > 0.56) return swirl > 0.28 ? C[2] : C[1];
      return swirl > 0.45 ? C[1] : C[0];
    });

    // Cracked tilted outer rune ring oval around rim
    const ringR = rNow * 0.91;
    const steps = Math.ceil(ringR * TAU * 1.15);
    for (let i = 0; i < steps; i++) {
      const g = (i / steps) * TAU;
      const crackMask = Math.sin(g * 8 - cur * 0.7) * 0.6 + noise(Math.cos(g) * 3, Math.sin(g) * 3);
      if (crackMask < -0.15) continue;
      const ox = Math.cos(g) * ringR;
      const oy = Math.sin(g) * ringR * SY;
      p.dot(ox, oy, crackMask > 0.55 ? PL[3] : C[4], fade * 0.88);
    }

    // Expanding surface ripples from dropped plague blobs
    for (const r of ripples) {
      const age = cur - r.t0;
      if (age < 0 || age >= r.life) continue;
      const u = age / r.life;
      const rr = 1.5 + r.maxR * u;
      const ra = (1 - u) * fade * 0.85;
      const rn = Math.ceil(rr * TAU);
      for (let j = 0; j < rn; j++) {
        const g = (j / rn) * TAU;
        p.dot(r.x + Math.cos(g) * rr, r.y + Math.sin(g) * rr * SY, PL[3], ra);
      }
    }

    // Bubbling blight blisters pulsing on surface
    if (cur > 0.25 && cur < FADE_START) {
      for (const b of bubbles) {
        const bx = Math.cos(b.ang) * rNow * b.frac;
        const by = Math.sin(b.ang) * rNow * b.frac * SY;
        const cyc = ((cur + b.phase) % b.period) / b.period;
        if (cyc < 0.78) {
          const br = b.maxR * Math.sin((cyc / 0.78) * Math.PI * 0.65);
          if (br >= 0.7) {
            p.circle(bx, by, br, (d) => (d < 0.45 ? PL[3] : d < 0.82 ? PL[2] : PL[0]), fade * 0.9);
          }
        }
      }
    }

    // Ink-dark unlight mask keeps inner pool core genuinely dark against ambient glow
    unlight(
      p,
      -rx,
      -ry,
      rx,
      ry,
      (x, y) => (x / Math.max(4, rNow * 0.62)) ** 2 + (y / Math.max(2, rNow * SY * 0.62)) ** 2 < 1,
      0.2
    );
  }

  function drawSkullWisps(p, cur, fade) {
    const rNow = Math.max(12, radiusAt(cur));
    for (const w of skullWisps) {
      const age = cur - w.t0;
      if (age <= 0 || age >= w.life) continue;
      const u = age / w.life;
      const wa = Math.sin(clamp(u) * Math.PI) * fade;
      if (wa <= 0.04) continue;
      const wx = Math.cos(w.ang) * rNow * w.frac + Math.sin(age * w.wobble + w.ph) * 4.5;
      const baseY = Math.sin(w.ang) * rNow * w.frac * SY;
      const wy = baseY - age * 30;

      // Miniature cursed skull/wisp head (3x3 pixel skull + emerald eye pinpoints + trailing wisp)
      p.circle(wx, wy, 2.7, (d) => (d < 0.55 ? C[6] : C[4]), wa * 0.82);
      p.dot(wx - 1, wy, PL[3], wa);
      p.dot(wx + 1, wy, PL[3], wa);
      p.dot(wx, wy + 2.4, C[3], wa * 0.7);
      p.dot(wx + Math.sin(age * 6 + w.ph) * 1.2, wy + 4.5, PL[2], wa * 0.55);
      p.glow(wx, wy, 7, C[5], 0.25 * wa);
    }
  }

  return {
    update(dt) {
      if (!dt || dt <= 0) return;
      t += dt;
      const rNow = radiusAt(t);
      const rem = END - t;

      // Pop bubbles into droplets & toxic sparks
      if (t > 0.3 && t < FADE_START && rem > 0.4) {
        for (const b of bubbles) {
          const count = Math.floor((t + b.phase) / b.period);
          if (count > b.poppedCount) {
            b.poppedCount = count;
            const bx = Math.cos(b.ang) * rNow * b.frac;
            const by = Math.sin(b.ang) * rNow * b.frac * SY;
            ripples.push({ x: bx, y: by, t0: t, life: 0.48, maxR: 9 });
            drops.add(bx, by - 1, R.range(-16, 16), -R.range(24, 48), R.range(1.1, 1.7));
            ps.spawn(P.SPARK, bx, by, R.range(-22, 22), -R.range(22, 46), 0.28, PL[3]);
          }
        }
      }

      // Rising blight fumes & toxic spores across surface
      if (t > 0.14 && t < FADE_START && rem > 0.35 && R.chance(dt * 18)) {
        const g = R.range(0, TAU);
        const rr = rNow * Math.sqrt(R.range(0.05, 0.92));
        const px = Math.cos(g) * rr;
        const py = Math.sin(g) * rr * SY;
        puffs.spawn(PK.FLAME, px, py, R.range(-8, 8), -R.range(14, 28), Math.min(0.75, rem - 0.1), R.range(2.6, 4.4), 0, true);
      }

      if (t > 0.18 && t < END - 0.18 && R.chance(dt * 22)) {
        const g = R.range(0, TAU);
        const rr = rNow * Math.sqrt(R.range(0.08, 0.95));
        ps.spawn(
          P.MOTE,
          Math.cos(g) * rr,
          Math.sin(g) * rr * SY - 2,
          R.range(-6, 6),
          -R.range(16, 36),
          Math.min(0.65, Math.max(0.1, rem - 0.08)),
          R.chance(0.55) ? PL[3] : C[6],
          R.range(0.7, 1.3)
        );
      }

      for (let i = ripples.length - 1; i >= 0; i--) {
        if (t - ripples[i].t0 >= ripples[i].life) ripples.splice(i, 1);
      }

      drops.update(dt);
      puffs.update(dt);
      ps.update(dt);
      lights.update(dt);
    },

    drawBack(p, tt) {
      const cur = tt ?? t;
      if (cur <= 1e-6 || cur >= END - 1e-6) return;
      const fade = smooth(0.02, 0.12, cur) * (1 - smooth(FADE_START, END, cur));
      if (fade <= 0.005) return;

      drawPoolSurface(p, cur, fade);
      ps.draw(p, "back");
    },

    draw(p, tt) {
      const cur = tt ?? t;
      if (cur <= 1e-6 || cur >= END - 1e-6) return;
      const fade = smooth(0.02, 0.12, cur) * (1 - smooth(FADE_START, END, cur));
      if (fade <= 0.005) return;

      puffs.draw(p, PK.SOOT, { x: 0, y: -12, k: 0.45 * fade, reach: 68 });
      puffs.draw(p, PK.FLAME);
      drops.draw(p, PL[0], PL[3]);
      drawSkullWisps(p, cur, fade);
      ps.draw(p, "front");
      lights.draw(p);
    },

    done() {
      return t >= meta.duration;
    },
  };
}
