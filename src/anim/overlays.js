// Always-on behaviours layered over every clip (except Manual pose).
import { prng } from '../core/textures.js';

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const DEG = Math.PI / 180;

/**
 * Independent eye movements. Each eye runs its own sequence of
 *  - saccades (fast gaze relocations),
 *  - scans: slow (~40 deg/s), small (~8-12 deg), ~0.3 s movements made
 *    perpendicular to the midband, which sweep the six-row midband across the
 *    scene (Land et al. 1990),
 *  - torsional rotations about the stalk axis (roll), used for example to align
 *    the polarisation-sensitive midband rows with a stimulus (Daly et al. 2016).
 * Left and right eyes are uncorrelated.
 */
class EyeBehaviour {
  constructor(seg, seed, roll0) {
    this.seg = seg;
    this.seed = seed;
    this.roll0 = roll0;
    this.reset();
  }

  reset() {
    this.rnd = prng(this.seed);
    this.cur = [0, 0, this.roll0];
    this.from = [0, 0, this.roll0];
    this.to = [0, 0, this.roll0];
    this.t = 0;
    this.dur = 0.01;
    this.hold = 0.2 + this.rnd() * 0.4;
    this.mode = 'fixate';
  }

  next(bias) {
    const r = this.rnd();
    const rand = (a, b) => a + (b - a) * this.rnd();
    this.from = [...this.cur];
    this.to = [...this.cur];
    const range = bias.range;
    if (r < 0.4) {
      this.mode = 'saccade';
      this.to[0] = clamp(bias.yaw + rand(-range, range), -46, 46);
      this.to[1] = clamp(bias.pitch + rand(-range * 0.8, range * 0.8), -46, 46);
      const d = Math.hypot(this.to[0] - this.from[0], this.to[1] - this.from[1]);
      this.dur = clamp(d / 320, 0.04, 0.16);
    } else if (r < 0.82) {
      this.mode = 'scan';
      const a = (8 + 4 * this.rnd()) * (this.rnd() < 0.5 ? -1 : 1);
      const roll = this.cur[2] * DEG;
      this.to[0] = clamp(this.cur[0] - a * Math.sin(roll), -46, 46);
      this.to[1] = clamp(this.cur[1] + a * Math.cos(roll), -46, 46);
      if (this.rnd() < 0.35) this.to[2] = clamp(this.cur[2] + rand(-8, 8), -48, 48);
      this.dur = 0.3;
    } else {
      this.mode = 'torsion';
      this.to[2] = clamp(rand(-45, 45), -48, 48);
      this.dur = clamp(Math.abs(this.to[2] - this.from[2]) / 45, 0.15, 1.6);
    }
    this.t = 0;
    this.hold = this.mode === 'scan' ? rand(0.05, 0.35) : rand(0.2, 1.0);
  }

  update(dt, bias) {
    this.t += dt;
    if (this.t >= this.dur + this.hold) this.next(bias);
    const u = clamp(this.t / this.dur, 0, 1);
    const k = this.mode === 'scan' ? u : u * u * (3 - 2 * u);
    for (let i = 0; i < 3; i++) this.cur[i] = this.from[i] + (this.to[i] - this.from[i]) * k;
    this.seg.set('yaw', this.cur[0]);
    this.seg.set('pitch', this.cur[1]);
    this.seg.set('roll', this.cur[2]);
  }
}

export function eyeOverlay(model) {
  const eyes = model.ctx.head.eyes;
  const list = [new EyeBehaviour(eyes.R, 101, 28), new EyeBehaviour(eyes.L, 757, -36)];
  return {
    name: 'eyes',
    reset: () => list.forEach((e) => e.reset()),
    update(time, dt, anim) {
      const bias = anim.eyeBias ?? { yaw: 6, pitch: -4, range: 30 };
      for (const e of list) e.update(dt, bias);
    },
  };
}

/**
 * Antennule flicking: the aesthetasc-bearing branch of the lateral flagellum
 * is flicked rapidly outwards and returned at about half the speed (Stacey,
 * Mead & Koehl 2002), sampling odour. Plus a slow searching sway of all
 * flagella.
 */
export function antennuleOverlay(model) {
  const sides = ['R', 'L'];
  const a1 = model.ctx.head.a1;
  const a2 = model.ctx.head.a2;
  const st = {};
  const reset = () => {
    sides.forEach((s, i) => {
      st[s] = { rnd: prng(31 + i * 17), t: 0, next: 0.4 + i * 0.37, flick: -1 };
    });
  };
  reset();
  const wob = (t, seed) => (Math.sin(1.3 * t + seed) + 0.5 * Math.sin(2.9 * t + 1.7 * seed) + 0.25 * Math.sin(5.3 * t + 0.3 * seed)) / 1.75;
  return {
    name: 'antennules',
    reset,
    update(time, dt) {
      sides.forEach((s, i) => {
        const o = st[s];
        o.t += dt;
        if (o.flick < 0 && o.t >= o.next) o.flick = 0;
        let f = 0;
        if (o.flick >= 0) {
          o.flick += dt;
          const out = 0.06;
          const back = 0.12;
          if (o.flick < out) f = o.flick / out;
          else if (o.flick < out + back) f = 1 - (o.flick - out) / back;
          else {
            o.flick = -1;
            o.t = 0;
            o.next = o.rnd() < 0.55 ? 0.12 + o.rnd() * 0.15 : 0.6 + o.rnd() * 1.4; // bursts
          }
        }
        const fl = a1[s].fl;
        const k = i * 2.3;
        fl.aes.set(-34 * f + 5 * wob(time * 0.8, 1 + k), 6 * wob(time * 0.7, 2 + k));
        fl.lat.set(7 * wob(time * 0.6, 3 + k) - 6 * f, 6 * wob(time * 0.5, 4 + k), 10, time * 2.2 + k);
        fl.med.set(7 * wob(time * 0.55, 5 + k), 7 * wob(time * 0.45, 6 + k), 10, time * 2.0 + k + 1);
        a2[s].flag.set(10 * wob(time * 0.4, 7 + k) - 8, 8 * wob(time * 0.35, 8 + k) - 4, 16, time * 1.6 + k);
      });
    },
  };
}
