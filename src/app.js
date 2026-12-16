// Application core: owns the model, the stage, the animator and the UI-facing
// state. The DOM UI (src/ui) talks to this object only.
import * as THREE from 'three';
import { Stage } from './view/stage.js';
import { buildModel } from './model/build.js';
import { Animator } from './anim/animator.js';
import { makeClips, STRIKE } from './anim/clips.js';
import { eyeOverlay, antennuleOverlay } from './anim/overlays.js';
import { StrikeFX } from './anim/fx.js';
import { Blueprint } from './view/blueprint.js';
import { Picker } from './view/picking.js';

export const SKINS = ['bio', 'robot'];
export const RENDERS = ['shaded', 'blueprint'];
export const VIEWS = ['iso', 'side', 'top', 'front', 'bottom'];

export class App {
  constructor(canvas, initial = {}) {
    this.canvas = canvas;
    this.listeners = new Set();
    this.state = {
      skin: 'bio',
      render: 'shaded',
      anim: 'idle',
      playing: true,
      speed: 1,
      view: 'iso',
      skeleton: false,
      xray: false,
      selected: null, // { uid, sub }
      hovered: null,
    };
    this.reducedMotion = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

    this.stage = new Stage(canvas);
    this.model = buildModel();
    this.rig = this.model.rig;
    this.stage.scene.add(this.rig.root);
    this.rig.root.position.set(0, this.model.stanceHeight, 0);
    this.stage.setGround(0);
    this.stage.target.set(-14, this.model.stanceHeight * 0.8, 0);
    this.stage.controls.target.copy(this.stage.target);

    this.animator = new Animator(this.model);
    this.clips = makeClips(this.model);
    for (const c of Object.values(this.clips)) this.animator.add(c);
    this.animator.addOverlay(eyeOverlay(this.model)).addOverlay(antennuleOverlay(this.model));
    this.animator.play('idle', { immediate: true });
    this.fx = new StrikeFX(this.model, this.animator, this.clips);
    this.stage.scene.add(this.fx.group);

    this.picker = new Picker(this);
    this.blueprint = new Blueprint(this);
    this.plugins = [this.picker, this.blueprint]; // { onState, update(dt), render() }
    this.blueprint.setDimensions(this.model.dimensions, -this.model.stanceHeight, 26);
    this.travel = 0;
    this._last = performance.now();
    this._raf = null;
    this.ready = false;

    this.set({ ...initial, ...(this.reducedMotion && initial.playing === undefined ? { playing: false } : {}) }, true);
    for (const p of this.plugins) p.onState?.(this.state, { skin: true, render: true, selected: true, hovered: true, skeleton: true });
    this.stage.setView(this.state.view, true);
    this.animator.update(0);
    this.ready = true;
  }

  on(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  emit(changed) {
    for (const fn of this.listeners) fn(this.state, changed);
  }

  /** Update state; applies side effects and notifies listeners with the changed keys. */
  set(patch, silent = false) {
    const changed = {};
    for (const [k, v] of Object.entries(patch)) {
      if (!(k in this.state) || this.state[k] === v) continue;
      changed[k] = true;
      this.state[k] = v;
    }
    const s = this.state;
    if (changed.skin) {
      this.rig.setSkin(s.skin);
      if (this.animator) {
        this.animator.skin = s.skin;
        if (this.ready) this.animator.update(0); // refresh the model-specific status text even while paused
      }
    }
    if (changed.skin || changed.render) this.stage.setTheme(s.render === 'blueprint' ? 'blueprint' : s.skin === 'bio' ? 'reef' : 'lab');
    if (changed.render) this.stage.setProjection(s.render === 'blueprint' ? 'ortho' : 'persp');
    if (changed.xray || changed.skin) {
      // x-ray: make the robot's shells nearly transparent to expose the mechanics
      for (const m of this.model.ctx.rmat.shells) {
        m.transparent = s.xray;
        m.opacity = s.xray ? 0.14 : 1;
        m.depthWrite = !s.xray;
        m.needsUpdate = true;
      }
    }
    if (changed.anim) {
      // while paused there is no time to cross-fade in: show the new clip's pose and status at once
      this.animator.play(s.anim, { immediate: this.reducedMotion || !s.playing });
      if (this.ready && !s.playing) this.animator.update(0);
    }
    if (changed.view) this.stage.setView(s.view, this.reducedMotion);
    for (const p of this.plugins) p.onState?.(s, changed);
    if (!silent && Object.keys(changed).length) this.emit(changed);
    return changed;
  }

  start() {
    const loop = (now) => {
      this._raf = requestAnimationFrame(loop);
      const dt = Math.min(0.05, (now - this._last) / 1000);
      this._last = now;
      this.frame(dt);
    };
    this._last = performance.now();
    this._raf = requestAnimationFrame(loop);
  }

  frame(dt) {
    const s = this.state;
    const adt = s.playing ? dt * s.speed : 0;
    this.animator.skin = s.skin;
    if (adt > 0 || this.animator.name === 'manual') this.animator.update(adt);
    // with reduced motion requested, the strike plays through once and then stops
    if (this.reducedMotion && s.playing && s.anim === 'strike' && this.animator.t >= STRIKE.total) this.set({ playing: false });
    // ground "treadmill" for locomotion clips
    const v = s.playing ? (this.animator.current?.groundSpeed ?? 0) * (this.animator.fade ?? 1) : 0;
    this.travel += v * adt;
    this.stage.scroll(this.travel, v * adt);
    this.stage.update(dt, s.playing);
    this.fx.update(s.skin);
    for (const p of this.plugins) p.update?.(dt);
    let handled = false;
    for (const p of this.plugins) handled = p.render?.() || handled;
    if (!handled) this.stage.render();
    this.onFrame?.(dt);
  }

  /** Select a component (or clear with null). `sub` names a sub-region such as the eye's midband. */
  select(uid, sub = null, opts = {}) {
    const cur = this.state.selected;
    if (!uid) return this.set({ selected: null });
    if (cur && cur.uid === uid && cur.sub === sub) return {};
    const changed = this.set({ selected: { uid, sub } });
    if (opts.focus) this.focus(uid);
    return changed;
  }

  focus(uid) {
    const s = this.picker.bounds(uid);
    if (s.radius > 0) this.stage.focus(s.center, Math.max(6, s.radius), this.reducedMotion);
  }

  /** Canvas-relative CSS px position of a world point (for HTML overlays). */
  project(world) {
    const v = world.clone().project(this.stage.camera);
    return { x: (v.x * 0.5 + 0.5) * this.stage.width, y: (-v.y * 0.5 + 0.5) * this.stage.height, visible: v.z < 1 };
  }

  /** Deterministic time jump (tests / screenshots). */
  seek(t) {
    this.animator.seek(t);
    this.frame(0);
  }

  resize() {
    this.stage.resize();
  }
}

/**
 * Fallback used when WebGL cannot start: the model, its metadata, selection and
 * manual joint posing still work, so the component list and details stay usable.
 */
export function createHeadlessApp(canvas, initial = {}) {
  const model = buildModel();
  const animator = new Animator(model);
  const clips = makeClips(model);
  for (const c of Object.values(clips)) animator.add(c);
  animator.play('idle', { immediate: true });
  const listeners = new Set();
  const app = {
    canvas,
    model,
    rig: model.rig,
    animator,
    clips,
    stage: null,
    picker: null,
    blueprint: null,
    reducedMotion: true,
    ready: true,
    state: { skin: 'bio', render: 'shaded', anim: 'idle', playing: false, speed: 1, view: 'iso', skeleton: false, xray: false, selected: null, hovered: null, ...initial },
    on(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    set(patch) {
      const changed = {};
      for (const [k, v] of Object.entries(patch)) {
        if (!(k in app.state) || app.state[k] === v) continue;
        changed[k] = true;
        app.state[k] = v;
      }
      if (changed.skin) app.rig.setSkin(app.state.skin);
      if (changed.anim) animator.play(app.state.anim, { immediate: true });
      if (Object.keys(changed).length) for (const fn of listeners) fn(app.state, changed);
      return changed;
    },
    select(uid, sub = null) {
      return app.set({ selected: uid ? { uid, sub } : null });
    },
    focus() {},
    project: () => ({ x: 0, y: 0, visible: false }),
    seek: (t) => animator.seek(t),
    resize() {},
    start() {},
  };
  app.rig.setSkin(app.state.skin);
  return app;
}

export { THREE };
