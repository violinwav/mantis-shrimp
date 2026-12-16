// Kinematic rig shared by the biological and the robotic model.
//
// A Seg is one rigid body (an article / somite) plus the joint that attaches it
// to its parent. Its local frame is: +X distal (along the article), +Y the
// "extensor / dorsal" side, +Z completing a right-handed frame. Joint degrees of
// freedom are rotations about axes given in that local frame, applied in order.
//
// The body frame is +X anterior, +Y dorsal, +Z the animal's right. Left-side
// appendages are built once (as right-side) and attached through a mirror group
// (scale z = -1), so identical joint angles give mirror-symmetric poses.
import * as THREE from 'three';

const DEG = Math.PI / 180;
const _q = new THREE.Quaternion();
const _q2 = new THREE.Quaternion();
const _ax = new THREE.Vector3();
const _x = new THREE.Vector3();
const _y = new THREE.Vector3();
const _z = new THREE.Vector3();
const _m = new THREE.Matrix4();

const AXES = { x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] };

/** Layer for setal fringes: drawn in shaded views, skipped by picking and the blueprint pass. */
export const FRINGE_LAYER = 3;

export class Seg {
  /**
   * def: { id, name, parent, at:[x,y,z], dir:[..], up:[..], dofs:[{key,label,axis,min,max,rest}],
   *        len, side, key, jointType, note }
   */
  constructor(rig, def) {
    this.rig = rig;
    this.id = def.id;
    this.key = def.key ?? def.id; // side-less key into the info tables
    this.name = def.name ?? def.id;
    this.side = def.side ?? null;
    this.parent = def.parent ?? null;
    this.len = def.len ?? 0;
    this.jointType = def.jointType ?? (def.dofs?.length ? 'hinge' : 'fixed');
    this.note = def.note ?? '';
    this.children = [];
    this.dofs = (def.dofs ?? []).map((d) => ({
      key: d.key,
      label: d.label ?? d.key,
      axis: new THREE.Vector3(...(typeof d.axis === 'string' ? AXES[d.axis] : (d.axis ?? [1, 0, 0]))).normalize(),
      min: d.min,
      max: d.max,
      rest: d.rest ?? 0,
      type: d.type ?? 'rot', // 'rot' = rotation in degrees; 'morph' = non-rotational (e.g. spring load in %)
      unit: d.unit ?? (d.type === 'morph' ? '%' : 'deg'),
      src: d.src ?? 'est', // 'lit' = from literature, 'est' = estimated from morphology
    }));
    this.onApply = def.onApply ?? null;
    this.q = new Float32Array(this.dofs.length);
    this.dofs.forEach((d, i) => (this.q[i] = d.rest));

    this.root = new THREE.Group();
    this.root.name = `${this.id}:root`;
    this.root.position.fromArray(def.at ?? [0, 0, 0]);
    if (def.dir) {
      _x.fromArray(def.dir).normalize();
      _y.fromArray(def.up ?? [0, 1, 0]);
      _z.crossVectors(_x, _y);
      if (_z.lengthSq() < 1e-10) _z.set(0, 0, 1);
      _z.normalize();
      _y.crossVectors(_z, _x).normalize();
      _m.makeBasis(_x, _y, _z);
      this.root.quaternion.setFromRotationMatrix(_m);
    }
    this.joint = new THREE.Group();
    this.joint.name = this.id;
    this.root.add(this.joint);
    this.bio = new THREE.Group();
    this.bio.name = `${this.id}:bio`;
    this.robot = new THREE.Group();
    this.robot.name = `${this.id}:robot`;
    this.joint.add(this.bio, this.robot);
    this.joint.userData.seg = this;

    const host = def.attach ?? (this.parent ? this.parent.joint : rig.root);
    host.add(this.root);
    if (this.parent) this.parent.children.push(this);
    this.apply();
  }

  dofIndex(key) {
    if (typeof key === 'number') return key;
    const i = this.dofs.findIndex((d) => d.key === key);
    if (i < 0) throw new Error(`Seg ${this.id}: no DOF "${key}"`);
    return i;
  }

  /** Set a DOF in degrees. Values are clamped to the joint limits. */
  set(key, deg) {
    const i = this.dofIndex(key);
    const d = this.dofs[i];
    if (deg < d.min - 1e-6 || deg > d.max + 1e-6) this.rig.limitHits.add(`${this.id}.${d.key}`);
    this.q[i] = Math.min(d.max, Math.max(d.min, deg));
  }

  get(key) {
    return this.q[this.dofIndex(key)];
  }

  apply() {
    const out = this.joint.quaternion.identity();
    for (let i = 0; i < this.dofs.length; i++) {
      if (this.dofs[i].type === 'morph') continue;
      _ax.copy(this.dofs[i].axis);
      _q.setFromAxisAngle(_ax, this.q[i] * DEG);
      out.multiply(_q);
    }
    if (this.onApply) this.onApply(this);
    if (this._frames) {
      // intermediate frames: frame(i) carries only the rotations of DOFs 0..i
      const f = _q2.identity();
      for (let i = 0; i < this.dofs.length; i++) {
        if (this.dofs[i].type !== 'morph') {
          _ax.copy(this.dofs[i].axis);
          _q.setFromAxisAngle(_ax, this.q[i] * DEG);
          f.multiply(_q);
        }
        if (this._frames[i]) this._frames[i].quaternion.copy(f);
      }
    }
  }

  /**
   * Group that follows this joint's first (i+1) DOFs only - the intermediate
   * body of a multi-axis joint (gimbal ring, universal-joint cross, servo that
   * rides on the first axis). Its children are shown with the given skin.
   */
  frame(i, skin = 'robot') {
    this._frames ??= [];
    if (!this._frames[i]) {
      const g = new THREE.Group();
      g.name = `${this.id}:frame${i}`;
      g.userData.skin = skin;
      g.visible = this.rig.skin ? this.rig.skin === skin : skin === 'bio';
      this.root.add(g);
      this._frames[i] = g;
      this.apply();
    }
    return this._frames[i];
  }
}

export class Rig {
  constructor() {
    this.root = new THREE.Group();
    this.root.name = 'rig';
    this.segs = new Map();
    this.components = new Map(); // compId -> { id, key, side, seg, skin, meshes[] }
    this.limitHits = new Set();
    this.flex = []; // FlexChain instances (flagella)
    this.flexMap = new Map();
  }

  seg(def) {
    if (this.segs.has(def.id)) throw new Error(`duplicate seg id ${def.id}`);
    const s = new Seg(this, def);
    this.segs.set(s.id, s);
    return s;
  }

  get(id) {
    const s = this.segs.get(id);
    if (!s) throw new Error(`no seg "${id}"`);
    return s;
  }

  /** Group under `seg` in which a child limb of the given side should be built. */
  sideHost(seg, side) {
    if (side !== 'L') return seg.joint;
    if (!seg._mirror) {
      seg._mirror = new THREE.Group();
      seg._mirror.name = `${seg.id}:mirror`;
      seg._mirror.scale.set(1, 1, -1);
      seg.joint.add(seg._mirror);
    }
    return seg._mirror;
  }

  /**
   * Skin-specific group in the frame that hosts a limb of the given side under
   * `seg` (the segment itself for right/unpaired parts, its mirror group for
   * left ones). Used for robot parts that sit in the parent but drive a child.
   */
  skinHost(seg, side, skin) {
    if (side !== 'L') return seg[skin];
    const mirror = this.sideHost(seg, 'L');
    seg._mirrorSkin ??= {};
    if (!seg._mirrorSkin[skin]) {
      const g = new THREE.Group();
      g.name = `${seg.id}:mirror:${skin}`;
      g.userData.skin = skin;
      g.visible = this.skin ? this.skin === skin : skin === 'bio';
      mirror.add(g);
      seg._mirrorSkin[skin] = g;
    }
    return seg._mirrorSkin[skin];
  }

  /**
   * Attach a mesh (or group) to a segment as part of a named, pickable component.
   * skin: 'bio' | 'robot'. key: side-less info key. Returns the object.
   */
  part(seg, skin, key, object, opts = {}) {
    const id = seg.side ? `${key}@${seg.side}` : key;
    const compId = opts.index != null ? `${id}#${opts.index}` : id;
    let comp = this.components.get(`${skin}:${compId}`);
    if (!comp) {
      comp = { id: compId, uid: `${skin}:${compId}`, key, side: seg.side, seg, skin, meshes: [], index: opts.index ?? null };
      this.components.set(comp.uid, comp);
    }
    object.traverse((o) => {
      if (o.isMesh || o.isLine || o.isPoints) {
        o.userData.comp = comp.uid;
        if (opts.pick === false || opts.fringe) o.userData.noPick = true;
        if (opts.fringe) {
          o.userData.fringe = true;
          o.layers.set(FRINGE_LAYER);
        }
        if (o.isMesh) {
          o.castShadow = opts.shadow !== false;
          o.receiveShadow = true;
          comp.meshes.push(o);
        }
      }
    });
    (opts.host ?? seg[skin]).add(object);
    return object;
  }

  applyAll() {
    for (const s of this.segs.values()) s.apply();
    for (const f of this.flex) f.apply();
  }

  /** Reset every DOF to its rest value. */
  rest() {
    for (const s of this.segs.values()) s.dofs.forEach((d, i) => (s.q[i] = d.rest));
    for (const f of this.flex) f.q.set(f.restQ);
  }

  /** Snapshot / restore all joint angles (used for blending and manual posing). */
  snapshot(out = new Map()) {
    for (const s of this.segs.values()) {
      let a = out.get(s.id);
      if (!a) out.set(s.id, (a = new Float32Array(s.q.length)));
      a.set(s.q);
    }
    for (const f of this.flex) {
      let a = out.get(f.id);
      if (!a) out.set(f.id, (a = new Float32Array(f.q.length)));
      a.set(f.q);
    }
    return out;
  }

  restore(snap) {
    for (const s of this.segs.values()) {
      const a = snap.get(s.id);
      if (a) s.q.set(a);
    }
    for (const f of this.flex) {
      const a = snap.get(f.id);
      if (a) f.q.set(a);
    }
  }

  /** this = lerp(a, b, t) for every DOF. */
  blend(a, b, t) {
    const mix = (q, id) => {
      const qa = a.get(id);
      const qb = b.get(id);
      if (!qa || !qb) return;
      for (let i = 0; i < q.length; i++) q[i] = qa[i] + (qb[i] - qa[i]) * t;
    };
    for (const s of this.segs.values()) mix(s.q, s.id);
    for (const f of this.flex) mix(f.q, f.id);
  }

  setSkin(skin) {
    this.skin = skin;
    for (const s of this.segs.values()) {
      s.bio.visible = skin === 'bio';
      s.robot.visible = skin === 'robot';
      if (s._frames) for (const f of s._frames) if (f) f.visible = f.userData.skin === skin;
      if (s._mirrorSkin) for (const g of Object.values(s._mirrorSkin)) g.visible = g.userData.skin === skin;
    }
    for (const f of this.flex) f.setSkin(skin);
  }
}

/**
 * A flexible multi-annulate flagellum, modelled as a chain of short rigid
 * annuli. Its pose is three numbers: bend about local Y, bend about local Z
 * (total degrees, distributed along the chain with a tip-weighted profile),
 * and a wave phase used by animations.
 */
export class FlexChain {
  constructor(rig, { id, seg, at = [0, 0, 0], dir = [1, 0, 0], up = [0, 1, 0], n = 12, len = 10, limit = 120 }) {
    this.id = id;
    this.seg = seg;
    this.n = n;
    this.len = len;
    this.limit = limit;
    this.q = new Float32Array(4); // bendY, bendZ, waveAmp, wavePhase
    this.restQ = new Float32Array(4);
    this.root = new THREE.Group();
    this.root.position.fromArray(at);
    _x.fromArray(dir).normalize();
    _y.fromArray(up);
    _z.crossVectors(_x, _y).normalize();
    _y.crossVectors(_z, _x).normalize();
    _m.makeBasis(_x, _y, _z);
    this.root.quaternion.setFromRotationMatrix(_m);
    seg.joint.add(this.root);
    this.links = [];
    this.bio = [];
    this.robot = [];
    let host = this.root;
    const segLen = len / n;
    for (let i = 0; i < n; i++) {
      const g = new THREE.Group();
      g.position.set(i === 0 ? 0 : segLen, 0, 0);
      host.add(g);
      const b = new THREE.Group();
      const r = new THREE.Group();
      g.add(b, r);
      this.links.push(g);
      this.bio.push(b);
      this.robot.push(r);
      host = g;
    }
    this.segLen = segLen;
    rig.flex.push(this);
    rig.flexMap.set(id, this);
  }

  set(bendY, bendZ, waveAmp = 0, wavePhase = 0) {
    const L = this.limit;
    this.q[0] = Math.min(L, Math.max(-L, bendY));
    this.q[1] = Math.min(L, Math.max(-L, bendZ));
    this.q[2] = waveAmp;
    this.q[3] = wavePhase;
  }

  apply() {
    const n = this.n;
    let wsum = 0;
    for (let i = 0; i < n; i++) wsum += 0.4 + i / n;
    for (let i = 0; i < n; i++) {
      const w = (0.4 + i / n) / wsum;
      const wave = this.q[2] * Math.sin(this.q[3] - (i / n) * Math.PI * 2) * (i / n);
      const ry = (this.q[0] * w + wave / n) * DEG;
      const rz = this.q[1] * w * DEG;
      this.links[i].rotation.set(0, ry, rz);
    }
  }

  setSkin(skin) {
    for (let i = 0; i < this.n; i++) {
      this.bio[i].visible = skin === 'bio';
      this.robot[i].visible = skin === 'robot';
    }
  }
}
