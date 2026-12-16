// Pointer picking, hover and selection highlighting of model components.
import * as THREE from 'three';
import { FRINGE_LAYER } from '../core/rig.js';

const OUTLINE_VERT = /* glsl */ `
  uniform float uPx;
  uniform vec2 uRes;
  void main() {
    vec4 clip = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    vec3 n = normalize(normalMatrix * normal);
    vec2 dir = (projectionMatrix * vec4(n, 0.0)).xy;
    float l = length(dir);
    if (l > 1e-5) clip.xy += (dir / l) * uPx * 2.0 / uRes * clip.w;
    gl_Position = clip;
  }
`;

export class Picker {
  constructor(app) {
    this.app = app;
    this.stage = app.stage;
    this.rig = app.rig;
    this.ray = new THREE.Raycaster();
    this.lists = { bio: [], robot: [] };
    for (const c of this.rig.components.values()) {
      for (const m of c.meshes) if (!m.userData.noPick) this.lists[c.skin].push(m);
    }
    this.tint = new THREE.MeshBasicMaterial({ color: '#ffc94a', transparent: true, opacity: 0.34, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    this.hoverTint = new THREE.MeshBasicMaterial({ color: '#bfe6ff', transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    this.outline = new THREE.ShaderMaterial({
      uniforms: { uPx: { value: 2.2 }, uRes: { value: new THREE.Vector2(1, 1) }, uColor: { value: new THREE.Color('#ffc94a') } },
      vertexShader: OUTLINE_VERT,
      fragmentShader: 'uniform vec3 uColor; void main(){ gl_FragColor = vec4(uColor, 1.0);\n#include <colorspace_fragment>\n}',
      side: THREE.BackSide,
    });
    this.overlays = { selected: [], hovered: [] };
    this._v = new THREE.Vector2();
    this._box = new THREE.Box3();
  }

  /** Component under a client-space point, or null. */
  pick(clientX, clientY) {
    const r = this.stage.canvas.getBoundingClientRect();
    this._v.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    this.ray.setFromCamera(this._v, this.stage.camera);
    this.rig.root.updateMatrixWorld(true);
    const hits = this.ray.intersectObjects(this.lists[this.rig.skin], false);
    for (const h of hits) {
      if (!this._visible(h.object)) continue;
      const uid = h.object.userData.comp;
      let sub = null;
      if (h.object.userData.subKey) sub = h.object.userData.subKey(h.object.worldToLocal(h.point.clone()));
      return { uid, sub };
    }
    return null;
  }

  _visible(o) {
    for (let p = o; p; p = p.parent) if (!p.visible) return false;
    return true;
  }

  _clear(kind) {
    for (const o of this.overlays[kind]) {
      o.parent?.remove(o);
    }
    this.overlays[kind] = [];
  }

  _decorate(kind, uid) {
    this._clear(kind);
    const comp = uid ? this.rig.components.get(uid) : null;
    if (!comp) return;
    for (const m of comp.meshes) {
      if (m.userData.fringe) continue;
      const add = (mat) => {
        const o = new THREE.Mesh(m.geometry, mat);
        o.layers.set(FRINGE_LAYER); // not picked, not part of the blueprint buffer
        o.renderOrder = 5;
        o.userData.overlay = true;
        m.add(o);
        this.overlays[kind].push(o);
      };
      add(kind === 'selected' ? this.tint : this.hoverTint);
      if (kind === 'selected') add(this.outline);
    }
  }

  onState(s, changed) {
    if (changed.selected || changed.skin) this._decorate('selected', s.selected?.uid);
    if (changed.hovered || changed.skin) this._decorate('hovered', s.hovered && s.hovered.uid !== s.selected?.uid ? s.hovered.uid : null);
    const shaded = s.render !== 'blueprint';
    for (const k of ['selected', 'hovered']) for (const o of this.overlays[k]) o.visible = shaded;
  }

  update() {
    const r = this.stage.renderer;
    r.getDrawingBufferSize(this.outline.uniforms.uRes.value);
    this.outline.uniforms.uPx.value = 2.2 * r.getPixelRatio();
  }

  /** World-space bounding sphere of a component (for camera focus and tooltip anchoring). */
  bounds(uid, target = new THREE.Sphere()) {
    const comp = this.rig.components.get(uid);
    this._box.makeEmpty();
    if (comp) {
      this.rig.root.updateMatrixWorld(true);
      for (const m of comp.meshes) {
        if (m.userData.fringe) continue;
        if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
        const b = m.geometry.boundingBox.clone().applyMatrix4(m.matrixWorld);
        this._box.union(b);
      }
    }
    return this._box.getBoundingSphere(target);
  }
}
