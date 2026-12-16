// Joint-space animation: clips write joint angles into the rig, the animator
// cross-fades between clips and layers always-on behaviours (eyes, antennules).
// Both the biological and the robotic skin are driven by the same angles.
import { prng } from '../core/textures.js';

const smooth = (t) => t * t * (3 - 2 * t);

export class Animator {
  constructor(model) {
    this.model = model;
    this.rig = model.rig;
    this.clips = new Map();
    this.overlays = [];
    this.current = null;
    this.previous = null;
    this.t = 0; // time within the current clip (s)
    this.tPrev = 0;
    this.time = 0; // global time (s)
    this.fade = 1;
    this.fadeTime = 0.6;
    this.snapA = new Map();
    this.snapB = new Map();
    this.manual = new Map(); // manual pose store
    this.status = '';
    this.timeScaleLabel = '';
    this.skin = 'bio'; // which model is shown (status texts differ)
  }

  add(clip) {
    this.clips.set(clip.name, clip);
    return this;
  }

  addOverlay(o) {
    this.overlays.push(o);
    return this;
  }

  get name() {
    return this.current?.name ?? null;
  }

  play(name, { immediate = false } = {}) {
    const clip = this.clips.get(name);
    if (!clip) throw new Error(`unknown clip ${name}`);
    if (clip === this.current) return;
    if (name === 'manual') this.rig.snapshot(this.manual);
    this.previous = immediate ? null : this.current;
    this.tPrev = this.t;
    this.current = clip;
    this.t = 0;
    this.fade = this.previous ? 0 : 1;
    clip.enter?.(this);
  }

  /** Write one DOF of the manual pose (used by the joint sliders). */
  setManual(segId, dofIndex, value) {
    const seg = this.rig.segs.get(segId);
    if (!seg) return;
    if (this.name !== 'manual') this.play('manual', { immediate: true });
    seg.set(dofIndex, value);
    this.manual.get(segId)[dofIndex] = seg.q[dofIndex];
    seg.apply();
  }

  resetManual() {
    this.rig.rest();
    this.rig.snapshot(this.manual);
    this.rig.applyAll();
  }

  /** Advance by dt seconds (already scaled by playback speed). */
  update(dt) {
    const rig = this.rig;
    this.time += dt;
    this.t += dt;
    const cur = this.current;
    if (!cur) return;
    rig.rest();
    if (cur.name === 'manual') rig.restore(this.manual);
    else cur.eval(this.t, dt, this);
    if (this.fade < 1 && this.previous) {
      rig.snapshot(this.snapB);
      rig.rest();
      this.tPrev += dt;
      if (this.previous.name === 'manual') rig.restore(this.manual);
      else this.previous.eval(this.tPrev, dt, this, true);
      rig.snapshot(this.snapA);
      this.fade = Math.min(1, this.fade + dt / this.fadeTime);
      rig.blend(this.snapA, this.snapB, smooth(this.fade));
      if (this.fade >= 1) {
        this.previous.exit?.(this);
        this.previous = null;
      }
    }
    if (cur.name !== 'manual') for (const o of this.overlays) o.update(this.time, dt, this);
    this.status = cur.status?.(this.t, this) ?? '';
    this.timeScaleLabel = cur.timeScale?.(this.t, this) ?? '';
    rig.applyAll();
  }

  /** Deterministically jump to time t of the current clip (used by tests and screenshots). */
  seek(t, step = 1 / 120) {
    for (const o of this.overlays) o.reset?.();
    this.previous = null;
    this.fade = 1;
    this.t = 0;
    this.time = 0;
    this.current?.enter?.(this);
    let left = t;
    while (left > 1e-9) {
      const d = Math.min(step, left);
      this.update(d);
      left -= d;
    }
    if (t === 0) this.update(0);
  }
}

export { prng };
