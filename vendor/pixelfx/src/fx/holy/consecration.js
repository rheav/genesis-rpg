import { Particles, Lights, P, Rng, fit, sparkle, band, clamp, smooth, seg, ease, TAU, WHITE } from "../../core/index.js";
import { GOLD, oval, feather } from "./_lib.js";

export const meta = {
  name: "Consecration",
  desc: "An expanding golden stained-glass cathedral sigil and octagonal sun mandala on the ground, pulsing warm golden-cyan rays while holy sparks, motes and feathers rise and fade.",
  tags: ["holy", "aoe", "ground", "sigil", "one-shot"],
  size: [240, 160],
  origin: [120, 110],
  duration: 4.0,
  loop: false,
  fps: 30,
  bg: "ground",
  options: {
    palette: GOLD,
    cyan: ["#0e2a4c", "#1f689e", "#56c4f0", "#c8f4ff"],
    radius: 82,
    seed: 11,
  },
};

const SY = 0.48;
const OPEN = 0.44;
const FADE_START = 3.25;
const FADE_END = 3.95;
const PI8 = Math.PI / 8;
const PI4 = Math.PI / 4;

export function create(o) {
  const C = fit(o.palette, 8);
  const CY = fit(o.cyan, 4);
  const RMAX = clamp(o.radius ?? 82, 44, 90);
  const D = meta.duration;
  const WING = [C[2], C[3], C[4], C[5], C[6], WHITE];

  const R = new Rng(o.seed);
  const ps = new Particles({ rng: R, ground: () => 0, sparks: [WHITE, C[6], C[5], CY[2]] });
  const lights = new Lights();

  // Rising golden motes & feathers of light anchored across the mandala
  const motes = Array.from({ length: 64 }, (_, i) => {
    const a = R.range(0, TAU);
    const fracR = Math.sqrt(R.range(0.05, 0.94));
    return {
      a,
      fracR,
      v: R.range(18, 34),
      amp: R.range(0.8, 2.5),
      f: R.range(1.6, 3.4),
      ph: R.range(0, TAU),
      cyan: i % 4 === 0,
      delay: 0.1 + fracR * 0.25 + R.range(0, 0.45),
      period: R.range(0.85, 1.35),
    };
  });

  const feathers = [];
  let t = 0;
  let ignited = false;
  let nextFeather = 0.35;

  const radiusAt = (tt) => RMAX * ease.outCubic(seg(tt, 0, OPEN));
  const masterFade = (tt) => {
    if (tt >= D - 1e-6) return 0;
    return smooth(0, 0.08, tt) * (1 - smooth(FADE_START, FADE_END, tt));
  };

  function floorMandala(p, fade) {
    const rNow = radiusAt(t);
    if (rNow < 2 || fade <= 0.005) return;

    const spin = t * 0.14;
    const pulse = 0.5 + 0.5 * Math.sin(t * 4.2);
    const wave = (t * 0.72) % 1;
    const waveR = rNow * wave;
    const expandFlash = Math.max(0, 1 - t / 0.22);

    // Base warm golden-cyan floor glow behind the cathedral stained glass
    p.glow(0, 0, rNow * 1.18, C[4], (0.28 + 0.08 * pulse) * fade);
    p.glow(0, 0, rNow * 0.52, CY[1], (0.18 + 0.06 * pulse) * fade);

    // Stained-glass octagonal cathedral rose mandala in 2.5D ground perspective (SY = 0.48)
    const rx = rNow + 2;
    const ry = rNow * SY + 2;
    p.shade(-rx, -ry, rx, ry, (x, y, out) => {
      const gx = x;
      const gy = y / SY;
      const d = Math.hypot(gx, gy);
      if (d > rNow) return;

      const u = d / rNow;
      const ang = Math.atan2(gy, gx);
      const aRot = ang - spin;

      // 8-fold and 16-fold cathedral symmetry angles
      const sec8 = Math.abs((((aRot % PI4) + PI4) % PI4) - PI8);
      const sec4 = Math.abs((((aRot % (Math.PI / 2)) + Math.PI / 2) % (Math.PI / 2)) - Math.PI / 4);
      const cos8 = Math.cos(8 * aRot);
      const cos4 = Math.cos(4 * aRot);

      // Octagram (two interlocking squares rotated by 45 deg): r = r_out * cos(pi/4) / cos(sec4)
      const octA = (rNow * 0.87 * Math.SQRT1_2) / Math.max(0.7, Math.cos(sec4));
      const starR = rNow * (0.58 + 0.3 * Math.pow(Math.max(0, Math.cos(4 * aRot)), 1.35));
      const innerOct = rNow * (0.31 + 0.04 * Math.cos(8 * aRot));

      const outerLead = Math.abs(d - rNow * 0.96) < 1.35;
      const innerBezel = Math.abs(d - rNow * 0.88) < 1.05;
      const roseRing = Math.abs(d - rNow * 0.57) < 1.1;
      const hubRing = Math.abs(d - innerOct) < 1.05;
      const starLead = Math.abs(d - starR) < 1.15;
      const octALead = Math.abs(d - octA) < 0.95;
      const spokeLead = d > rNow * 0.16 && d < rNow * 0.95 && (sec8 < 0.032 || Math.abs(sec8 - PI8) < 0.025);
      const radialRay = Math.max(0, cos8) > 0.78 && d > rNow * 0.15;
      const pulseWave = Math.exp(-Math.pow((d - waveR) / (rNow * 0.12), 2));
      const isLead = outerLead || innerBezel || roseRing || hubRing || starLead || octALead || spokeLead;

      // Distance from front rim gives subtle depth lighting (near edge brighter)
      const near = Math.sin(ang) >= 0;
      const sectorIdx = Math.floor((((aRot + Math.PI) / PI4) % 8 + 8) % 8);

      if (d < rNow * 0.16) {
        // Central celestial sun hub
        const coreK = 1 - d / (rNow * 0.16);
        out.c = coreK > 0.55 || expandFlash > 0.4 ? WHITE : CY[3];
        out.a = fade;
        out.l = CY[2];
        out.k = 0.4 * fade * (0.6 + 0.4 * pulse);
        return;
      }

      if (isLead) {
        const hot = outerLead && pulseWave > 0.55 ? 1 : starLead && pulse > 0.6 ? 0.8 : 0;
        if (expandFlash > 0.5) {
          out.c = WHITE;
        } else if (hot > 0.7 || (outerLead && near)) {
          out.c = C[6];
        } else {
          out.c = near ? C[5] : C[4];
        }
        out.a = fade * (outerLead || starLead ? 1 : 0.92);
        out.l = C[5];
        out.k = (0.22 + 0.24 * pulseWave) * fade;
        return;
      }

      // Stained-glass jewel panes between the golden leading
      const cool = (d - rNow * 0.57) > 0 ? sectorIdx % 2 === 0 : sectorIdx % 2 === 1;
      const paneGlow = 0.35 + 0.45 * pulseWave + (radialRay ? 0.25 * pulse : 0);
      if (d > rNow * 0.96) return;

      if (d > starR && d < rNow * 0.88) {
        // Outer stained-glass lancets: jewel cyan alternating with warm amber gold
        const cPane = cool ? (paneGlow > 0.72 ? CY[2] : CY[1]) : paneGlow > 0.72 ? C[4] : C[3];
        out.c = cPane;
        out.a = fade * (0.36 + 0.24 * paneGlow);
        out.l = cool ? CY[2] : C[4];
        out.k = 0.16 * paneGlow * fade;
      } else if (d > rNow * 0.88) {
        // Outer scalloped border band
        const petal = cos4 > 0 ? CY[1] : C[2];
        out.c = petal;
        out.a = fade * (0.42 + 0.2 * pulse);
      } else {
        // Inner rose mandala: warm amber-gold glass with cyan diamond accents
        const diamond = Math.abs(cos4) > 0.65 && d < rNow * 0.56;
        const cInner = diamond ? (paneGlow > 0.68 ? CY[3] : CY[2]) : paneGlow > 0.7 ? C[5] : C[3];
        out.c = cInner;
        out.a = fade * (0.32 + 0.28 * paneGlow);
        out.l = diamond ? CY[2] : C[5];
        out.k = (0.14 + 0.2 * paneGlow) * fade;
      }
    });

    // Crisp pixel-art rim + outer ticks on the ground
    oval(p, 0, 0, rNow, rNow * SY, (g) => (Math.sin(g * 8 - spin * 8) > 0.65 ? WHITE : Math.sin(g) >= 0 ? C[6] : C[4]), fade * 0.92);

    // Pulsing warm golden-cyan rays radiating across the consecrated floor
    for (let i = 0; i < 8; i++) {
      const a = spin + i * PI4;
      const isCard = i % 2 === 0;
      const rayPulse = 0.45 + 0.55 * Math.sin(t * 5.2 - i * 0.75);
      const r0 = rNow * 0.18;
      const r1 = rNow * (isCard ? 0.94 : 0.78);
      const x0 = Math.cos(a) * r0, y0 = Math.sin(a) * r0 * SY;
      const x1 = Math.cos(a) * r1, y1 = Math.sin(a) * r1 * SY;
      const col = isCard ? (rayPulse > 0.7 ? WHITE : C[6]) : CY[2];
      p.line(x0, y0, x1, y1, col, fade * (0.45 + 0.45 * rayPulse));
      p.glowLine(x0, y0, x1, y1, isCard ? 6 : 4, isCard ? C[5] : CY[2], 0.18 * rayPulse * fade);
    }

    // Subtle ascending cathedral rays rising off the perimeter in drawBack
    const shaftFade = fade * smooth(0.18, 0.55, t);
    if (shaftFade > 0.02) {
      for (let i = 0; i < 6; i++) {
        const a = spin * 0.6 + (i / 6) * TAU;
        if (Math.sin(a) > 0.35) continue;
        const bx = Math.cos(a) * rNow * 0.68;
        const by = Math.sin(a) * rNow * 0.68 * SY;
        const h = (38 + 18 * Math.sin(t * 2.8 + i * 1.4)) * shaftFade;
        const isCyan = i % 2 === 1;
        const col = isCyan ? CY[2] : C[5];
        p.line(bx, by, bx, by - h, col, (u) => shaftFade * 0.45 * (1 - u));
        p.glowLine(bx, by, bx, by - h * 0.85, 7, isCyan ? CY[1] : C[4], 0.12 * shaftFade);
      }
    }

    // Initial expanding consecration shock ring
    const ringU = seg(t, 0, OPEN + 0.14);
    if (ringU > 0 && ringU < 1) {
      const rr = 6 + (RMAX - 4) * ease.outCubic(ringU);
      const rk = (1 - ringU) * fade;
      band(p, 0, 0, rr, SY, Math.max(1.5, 4.5 * (1 - ringU)), rk * 1.1, [C[3], C[4], C[6], WHITE], () => true, ringU < 0.2);
      p.glowRing(0, 0, rr * 0.85, 6, CY[2], 0.22 * rk);
    }
  }

  function drawMotes(p, fade, far) {
    if (fade <= 0.01) return;
    for (const m of motes) {
      if (t < m.delay) continue;
      const localT = t - m.delay;
      const age = localT % m.period;
      // Stop wrapping new cycles close to the fade-out tail so motes never pop
      const cycleStart = t - age;
      if (cycleStart > FADE_END - 0.35) continue;
      const life = Math.min(m.period, FADE_END - cycleStart);
      if (life <= 0.1 || age >= life) continue;

      const u = age / life;
      const g = m.a + t * 0.14 + u * 0.45;
      if (Math.sin(g) < 0 !== far) continue;

      const rr = Math.min(radiusAt(t) * 0.94, RMAX * m.fracR);
      const x = Math.cos(g) * rr + Math.sin(age * m.f + m.ph) * m.amp;
      const y = Math.sin(g) * rr * SY - 2 - ease.outQuad(u) * (m.v * life);
      if (y < -104) continue;

      const a = Math.sin(u * Math.PI) * fade * (far ? 0.72 : 1);
      if (a <= 0.02) continue;
      const col = m.cyan ? (u < 0.4 ? CY[3] : CY[2]) : u < 0.3 ? WHITE : u < 0.7 ? C[6] : C[5];
      p.dot(x, y, col, a);
      p.dot(x, y + 1, m.cyan ? CY[1] : C[4], a * 0.55);
      p.glow(x, y, 4, m.cyan ? CY[2] : C[5], 0.26 * a);
    }
  }

  function drawFeathers(p, fade, back) {
    if (fade <= 0.01) return;
    for (const f of feathers) {
      if (f.back !== back) continue;
      const u = f.age / f.life;
      if (u >= 1) continue;
      const a = Math.sin(u * Math.PI) * fade * (back ? 0.78 : 1);
      if (a <= 0.02) continue;
      feather(p, f.x, f.y, f.ang, f.len, f.wid, WING, a, f.side, f.age < 0.08 ? 1 : 0, 0.12);
      p.glow(f.x + Math.cos(f.ang) * f.len * 0.4, f.y + Math.sin(f.ang) * f.len * 0.4, 5, C[5], 0.22 * a);
    }
  }

  return {
    update(dt) {
      t += dt;
      if (t >= D) {
        ps.list.length = 0;
        lights.list.length = 0;
        feathers.length = 0;
        return;
      }

      if (!ignited && t >= 0.04) {
        ignited = true;
        lights.add(0, -10, RMAX * 0.95, C[5], 0.85, 0.55);
        lights.add(0, -4, 34, CY[3], 0.75, 0.24);
        for (let i = 0; i < 20; i++) {
          const a = (i / 20) * TAU + R.range(-0.12, 0.12);
          const sp = R.range(50, 145);
          ps.spawn(
            i % 4 === 0 ? P.STAR : P.SPARK,
            Math.cos(a) * 4,
            Math.sin(a) * 4 * SY - 1,
            Math.cos(a) * sp,
            Math.sin(a) * sp * SY - R.range(30, 85),
            R.range(0.28, 0.58),
            i % 4 === 0 ? (R.chance(0.5) ? WHITE : CY[3]) : C[6],
            R.range(0.7, 1.8)
          );
        }
      }

      // Golden & cyan rising sparks while consecrated ground holds (strictly ending before FADE_END)
      const rem = FADE_END - t;
      if (t > 0.15 && t < FADE_START - 0.1 && rem > 0.3 && R.chance(0.58)) {
        const g = R.range(0, TAU);
        const rr = radiusAt(t) * Math.sqrt(R.range(0.05, 0.92));
        const life = Math.min(R.range(0.5, 0.95), rem - 0.06);
        const isStar = R.chance(0.38);
        const col = R.chance(0.24) ? CY[3] : R.chance(0.5) ? WHITE : C[6];
        if (life > 0.15) {
          ps.spawn(
            isStar ? P.STAR : P.MOTE,
            Math.cos(g) * rr,
            Math.sin(g) * rr * SY - 2,
            R.range(-10, 10),
            -R.range(26, 62),
            life,
            col,
            isStar ? R.range(0.8, 1.9) : R.range(0.7, 1.15),
            0,
            Math.sin(g) < -0.2 ? 4 : 0
          );
        }
      }

      // Golden feathers of light lifting gracefully off the consecrated floor
      if (t >= nextFeather && t < FADE_START - 0.15 && rem > 0.6) {
        nextFeather += R.range(0.14, 0.24);
        const g = R.range(0, TAU);
        const rr = radiusAt(t) * R.range(0.22, 0.86);
        const life = Math.min(R.range(0.85, 1.35), rem - 0.08);
        if (life > 0.35) {
          feathers.push({
            x: Math.cos(g) * rr,
            y: Math.sin(g) * rr * SY - 3,
            vx: R.range(-10, 10),
            vy: -R.range(18, 32),
            ang: -Math.PI / 2 + R.range(-0.6, 0.6),
            len: R.range(6.5, 9),
            wid: R.range(1.8, 2.3),
            side: R.sign(),
            ph: R.range(0, TAU),
            w: R.range(4, 6),
            amp: R.range(8, 14),
            back: Math.sin(g) < -0.35,
            age: 0,
            life,
          });
        }
      }

      for (let i = feathers.length - 1; i >= 0; i--) {
        const f = feathers[i];
        f.age += dt;
        if (f.age >= f.life) {
          feathers.splice(i, 1);
          continue;
        }
        const ph = f.age * f.w + f.ph;
        f.x += (f.vx + Math.sin(ph) * f.amp) * dt;
        f.y += f.vy * dt;
        f.vx -= f.vx * 1.4 * dt;
        f.ang = -Math.PI / 2 + Math.sin(ph) * 0.45;
      }

      ps.update(dt);
      lights.update(dt);
    },

    drawBack(p, tt) {
      const cur = tt ?? t;
      if (cur >= D - 1e-6 || t >= D - 1e-6) return;
      const fade = masterFade(cur);
      if (fade <= 0) return;

      floorMandala(p, fade);
      drawMotes(p, fade, true);
      drawFeathers(p, fade, true);
      ps.draw(p, "back");
    },

    draw(p, tt) {
      const cur = tt ?? t;
      if (cur >= D - 1e-6 || t >= D - 1e-6) return;
      const fade = masterFade(cur);
      if (fade <= 0) return;

      // Ignition cross-flare at ground center
      if (cur < 0.24) {
        const k = 1 - cur / 0.24;
        sparkle(p, 0, -2, 2 + 9 * k, WHITE, CY[3], 0.65 * k);
      }

      drawMotes(p, fade, false);
      drawFeathers(p, fade, false);
      ps.draw(p, "front");
      lights.draw(p);
    },
  };
}
