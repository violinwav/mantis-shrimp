// Blueprint view: no shaded surfaces, only a line drawing of every part plus
// the kinematic skeleton (joint centres, links, joint axes).
//
// The line drawing is view-dependent hidden-line art: the model is rendered
// once into an off-screen buffer holding view-space normal, depth and a
// per-component id; a full-screen pass then draws a line wherever the id, the
// depth or the normal changes abruptly (silhouettes, part boundaries, creases).
import * as THREE from 'three';
import { FRINGE_LAYER } from '../core/rig.js';

export const BP = {
  paper: '#0b3d91',
  fill: '#0e459f',
  line: '#eef5ff',
  grid: '#3d6fc4',
  gridMajor: '#6f9be0',
  bone: '#7fe9ff',
  joint: '#ffffff',
  select: '#ffc94a',
  hover: '#9fd2ff',
  axis: ['#ff8a80', '#b9f6a5', '#ffd27a'],
};

const G_VERT = /* glsl */ `
  varying vec3 vN;
  varying float vDepth;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vN = normalMatrix * normal;
    vDepth = -mv.z;
    gl_Position = projectionMatrix * mv;
  }
`;
const G_FRAG = /* glsl */ `
  uniform float uId;
  varying vec3 vN;
  varying float vDepth;
  void main() {
    vec3 n = normalize(vN);
    if (!gl_FrontFacing) n = -n;
    gl_FragColor = vec4(n.xy * 0.5 + 0.5, vDepth, uId);
  }
`;

const FS_VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';

const EDGE_FRAG = /* glsl */ `
  precision highp float;
  varying vec2 vUv;
  uniform sampler2D tG;
  uniform vec2 uTexel;
  uniform vec3 uLine;
  uniform vec3 uFill;
  uniform vec3 uSelect;
  uniform vec3 uHover;
  uniform float uSelId;
  uniform float uHovId;
  uniform float uWidth;
  uniform float uDepthRef;   // > 0 for orthographic cameras: fixed depth scale

  vec3 nrm(vec4 g) {
    vec2 xy = g.rg * 2.0 - 1.0;
    return vec3(xy, sqrt(max(0.0, 1.0 - dot(xy, xy))));
  }
  float same(float a, float b) { return step(abs(a - b), 0.5); }

  // edge strength between the centre sample and one neighbour
  float edgeTo(vec4 c, vec2 o, out float selEdge, out float hovEdge) {
    vec4 s = texture2D(tG, vUv + o * uTexel);
    float idDiff = 1.0 - same(s.a, c.a);
    selEdge = idDiff * max(same(c.a, uSelId), same(s.a, uSelId));
    hovEdge = idDiff * max(same(c.a, uHovId), same(s.a, uHovId));
    float cBg = step(c.a, 0.5);
    float sBg = step(s.a, 0.5);
    if (cBg > 0.5 && sBg > 0.5) return 0.0;
    if (cBg > 0.5) return 0.0;                 // draw outlines on the object side only
    if (sBg > 0.5) return 1.0;
    float scale = uDepthRef > 0.0 ? uDepthRef : min(c.b, s.b);
    float dd = (s.b - c.b) / max(scale, 1.0);  // > 0: the neighbour is farther
    float depthEdge = smoothstep(0.006, 0.014, dd);
    float normEdge = smoothstep(0.45, 0.8, 1.0 - dot(nrm(c), nrm(s)));
    float idEdge = idDiff * step(-0.004, dd);  // nearer part owns the shared boundary
    return max(idEdge, max(depthEdge, normEdge));
  }

  void main() {
    vec4 c = texture2D(tG, vUv);
    float e = 0.0;
    float sel = 0.0;
    float hov = 0.0;
    float se;
    float he;
    for (int i = 0; i < 8; i++) {
      float a = float(i) * 0.7853982;
      vec2 o = vec2(cos(a), sin(a)) * uWidth;
      e = max(e, edgeTo(c, o, se, he));
      sel = max(sel, se);
      hov = max(hov, he);
      // wider ring so the selected part gets a heavier outline (weight, not colour alone)
      edgeTo(c, o * 2.6, se, he);
      sel = max(sel, se);
    }
    float inside = 1.0 - step(c.a, 0.5);
    float isSel = same(c.a, uSelId) * inside;
    float isHov = same(c.a, uHovId) * inside;
    vec3 col = uFill;
    col = mix(col, uHover, isHov * 0.22);
    col = mix(col, uSelect, isSel * 0.2);
    col = mix(col, uLine, e);
    col = mix(col, uHover, hov * (1.0 - sel));
    col = mix(col, uSelect, sel);
    float alpha = max(inside, max(e, sel));
    if (alpha < 0.01) discard;
    gl_FragColor = vec4(col, alpha);
    #include <colorspace_fragment>
  }
`;

const GRID_FRAG = /* glsl */ `
  precision highp float;
  varying vec2 vUv;
  uniform vec2 uRes;       // drawing buffer size in px
  uniform vec2 uOrigin;    // px position of a world anchor
  uniform float uPxPerMm;  // px per model millimetre at the target distance
  uniform vec3 uPaper;
  uniform vec3 uMinor;
  uniform vec3 uMajor;
  float gridLine(vec2 p, float spacing, float w) {
    vec2 g = abs(fract(p / spacing - 0.5) - 0.5) * spacing;
    return 1.0 - smoothstep(w * 0.5, w * 0.5 + 1.0, min(g.x, g.y));
  }
  void main() {
    vec2 p = vUv * uRes - uOrigin;
    float minorPx = 10.0 * uPxPerMm;
    float majorPx = 50.0 * uPxPerMm;
    float fadeMinor = smoothstep(5.0, 14.0, minorPx);
    vec3 col = uPaper;
    col = mix(col, uMinor, gridLine(p, minorPx, 1.0) * 0.55 * fadeMinor);
    col = mix(col, uMajor, gridLine(p, majorPx, 1.4) * 0.7);
    // subtle vignette, like an unevenly exposed cyanotype
    float v = distance(vUv, vec2(0.5));
    col *= 1.0 - 0.22 * smoothstep(0.35, 0.85, v);
    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }
`;

const POINT_VERT = /* glsl */ `
  attribute float size;
  attribute vec3 aColor;
  varying vec3 vColor;
  uniform float uDpr;
  void main() {
    vColor = aColor;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = size * uDpr;
  }
`;
const POINT_FRAG = /* glsl */ `
  precision highp float;
  varying vec3 vColor;
  uniform vec3 uCore;
  void main() {
    vec2 p = gl_PointCoord * 2.0 - 1.0;
    float r = length(p);
    if (r > 1.0) discard;
    float ring = smoothstep(0.52, 0.62, r);
    gl_FragColor = vec4(mix(uCore, vColor, ring), 1.0);
    #include <colorspace_fragment>
  }
`;

export class Blueprint {
  constructor(app) {
    this.app = app;
    const { stage, rig } = app;
    this.stage = stage;
    this.rig = rig;
    this.enabled = false;
    this.selId = -1;
    this.hovId = -1;
    this.selSeg = null;

    // component ids
    this.ids = new Map();
    let n = 1;
    for (const comp of rig.components.values()) {
      this.ids.set(comp.uid, n);
      const gMat = () => this.gMat;
      for (const m of comp.meshes) {
        m.userData.bpId = n;
        m.onBeforeRender = function (renderer, scene, camera, geometry, material) {
          if (material === gMat()) {
            material.uniforms.uId.value = this.userData.bpId;
            material.uniformsNeedUpdate = true;
          }
        };
      }
      n++;
    }

    this.gMat = new THREE.ShaderMaterial({ uniforms: { uId: { value: 0 } }, vertexShader: G_VERT, fragmentShader: G_FRAG, side: THREE.DoubleSide });
    this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: true });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
    this.quadScene = new THREE.Scene();
    this.quadScene.add(this.quad);
    this.quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.edgeMat = new THREE.ShaderMaterial({
      uniforms: {
        tG: { value: this.rt.texture },
        uTexel: { value: new THREE.Vector2() },
        uLine: { value: new THREE.Color(BP.line) },
        uFill: { value: new THREE.Color(BP.fill) },
        uSelect: { value: new THREE.Color(BP.select) },
        uHover: { value: new THREE.Color(BP.hover) },
        uSelId: { value: -1 },
        uHovId: { value: -1 },
        uWidth: { value: 1 },
        uDepthRef: { value: 0 },
      },
      vertexShader: FS_VERT,
      fragmentShader: EDGE_FRAG,
      transparent: true,
      depthTest: false,
      depthWrite: false,
    });
    this.gridMat = new THREE.ShaderMaterial({
      uniforms: {
        uRes: { value: new THREE.Vector2() },
        uOrigin: { value: new THREE.Vector2() },
        uPxPerMm: { value: 1 },
        uPaper: { value: new THREE.Color(BP.paper) },
        uMinor: { value: new THREE.Color(BP.grid) },
        uMajor: { value: new THREE.Color(BP.gridMajor) },
      },
      vertexShader: FS_VERT,
      fragmentShader: GRID_FRAG,
      depthTest: false,
      depthWrite: false,
    });

    this._buildSkeleton();
    stage.onResize = (w, h, dpr) => this.resize(w, h, dpr);
    this.resize(stage.width, stage.height, stage.renderer.getPixelRatio());
  }

  _buildSkeleton() {
    const rig = this.rig;
    this.skel = new THREE.Scene();
    this.bones = [];
    for (const seg of rig.segs.values()) {
      if (!seg.parent || seg.id === 'carapace') continue;
      this.bones.push({ a: seg.parent.joint, b: seg.joint, seg });
    }
    // rigid link from each joint to the distal end of its segment
    this.tips = [];
    for (const seg of rig.segs.values()) {
      if (seg.len > 0 && seg.children.length === 0 && seg.dofs.length) this.tips.push(seg);
    }
    this.chainLinks = [];
    for (const f of rig.flex) {
      for (let i = 0; i < f.links.length; i += 2) this.chainLinks.push({ a: f.links[i], b: f.links[Math.min(i + 2, f.links.length - 1)], f });
    }
    const nSeg = this.bones.length + this.tips.length + this.chainLinks.length;
    const lg = new THREE.BufferGeometry();
    lg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(nSeg * 6), 3));
    lg.setAttribute('lineDistance', new THREE.BufferAttribute(new Float32Array(nSeg * 2), 1));
    this.lineMat = new THREE.LineDashedMaterial({ color: BP.bone, dashSize: 2.2, gapSize: 1.1, depthTest: false, depthWrite: false, transparent: true });
    this.lines = new THREE.LineSegments(lg, this.lineMat);
    this.lines.frustumCulled = false;
    this.skel.add(this.lines);

    this.joints = [...rig.segs.values()].filter((s) => s.dofs.length && s.id !== 'body');
    const pg = new THREE.BufferGeometry();
    pg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.joints.length * 3), 3));
    pg.setAttribute('size', new THREE.BufferAttribute(new Float32Array(this.joints.length), 1));
    pg.setAttribute('aColor', new THREE.BufferAttribute(new Float32Array(this.joints.length * 3), 3));
    this.pointMat = new THREE.ShaderMaterial({ uniforms: { uDpr: { value: 1 }, uCore: { value: new THREE.Color(BP.paper) } }, vertexShader: POINT_VERT, fragmentShader: POINT_FRAG, depthTest: false, depthWrite: false, transparent: true });
    this.points = new THREE.Points(pg, this.pointMat);
    this.points.frustumCulled = false;
    this.skel.add(this.points);

    // dimension lines: total length and carapace length, taken from the rest pose
    this.dimGroup = new THREE.Group();
    this.dims = [];
    this.skel.add(this.dimGroup);

    // joint axes of the selected segment
    const ag = new THREE.BufferGeometry();
    ag.setAttribute('position', new THREE.BufferAttribute(new Float32Array(3 * 6), 3));
    ag.setAttribute('color', new THREE.BufferAttribute(new Float32Array(3 * 6), 3));
    this.axes = new THREE.LineSegments(ag, new THREE.LineBasicMaterial({ vertexColors: true, depthTest: false, depthWrite: false, transparent: true }));
    this.axes.frustumCulled = false;
    this.axes.visible = false;
    this.skel.add(this.axes);
  }

  /**
   * Define the dimension lines. spans: [{ x0, x1, label }] along the body axis
   * (rig-root coordinates), drawn beside the animal at ground level.
   */
  setDimensions(spans, groundY, zSide) {
    this.dimGroup.clear();
    this.dims = [];
    const pts = [];
    spans.forEach((sp, i) => {
      const z = zSide + i * 9;
      const y = groundY;
      const t = 2.2;
      pts.push(sp.x0, y, z, sp.x1, y, z); // dimension line
      pts.push(sp.x0, y, z - t, sp.x0, y, z + t, sp.x1, y, z - t, sp.x1, y, z + t); // end ticks (top view)
      pts.push(sp.x0, y - t, z, sp.x0, y + t, z, sp.x1, y - t, z, sp.x1, y + t, z); // end ticks (side view)
      this.dims.push({ local: new THREE.Vector3((sp.x0 + sp.x1) / 2, y, z), world: new THREE.Vector3(), label: sp.label });
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    const lines = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: BP.line, depthTest: false, depthWrite: false, transparent: true }));
    lines.frustumCulled = false;
    this.dimGroup.add(lines);
  }

  resize(w, h, dpr) {
    const W = Math.max(2, Math.round(w * dpr));
    const H = Math.max(2, Math.round(h * dpr));
    this.rt.setSize(W, H);
    this.edgeMat.uniforms.uTexel.value.set(1 / W, 1 / H);
    this.edgeMat.uniforms.uWidth.value = dpr >= 1.5 ? 1.25 : 0.9;
    this.gridMat.uniforms.uRes.value.set(W, H);
    this.pointMat.uniforms.uDpr.value = dpr;
    this.dpr = dpr;
  }

  onState(s, changed) {
    this.enabled = s.render === 'blueprint';
    this.showSkeleton = this.enabled || s.skeleton;
    const sel = s.selected ? this.rig.components.get(s.selected.uid) : null;
    this.selId = sel ? this.ids.get(sel.uid) : -1;
    this.selSeg = sel ? sel.seg : null;
    const hov = s.hovered ? this.rig.components.get(s.hovered.uid) : null;
    this.hovId = hov ? this.ids.get(hov.uid) : -1;
    const dark = this.enabled || s.skin === 'bio';
    this.lineMat.color.set(this.enabled ? BP.bone : dark ? '#bff4ff' : '#0b4f7a');
    this.pointMat.uniforms.uCore.value.set(this.enabled ? BP.paper : dark ? '#07222e' : '#ffffff');
  }

  _updateDims() {
    this.dimGroup.visible = this.enabled;
    this.dimGroup.position.copy(this.rig.root.position);
    for (const d of this.dims) d.world.copy(d.local).add(this.rig.root.position);
  }

  _updateSkeleton() {
    const pos = this.lines.geometry.attributes.position;
    const dist = this.lines.geometry.attributes.lineDistance;
    const a = new THREE.Vector3();
    const b = new THREE.Vector3();
    let k = 0;
    const put = (pa, pb) => {
      pos.setXYZ(k * 2, pa.x, pa.y, pa.z);
      pos.setXYZ(k * 2 + 1, pb.x, pb.y, pb.z);
      dist.setX(k * 2, 0);
      dist.setX(k * 2 + 1, pa.distanceTo(pb));
      k++;
    };
    const skin = this.rig.skin;
    for (const bn of this.bones) {
      bn.a.getWorldPosition(a);
      bn.b.getWorldPosition(b);
      put(a, b);
    }
    for (const seg of this.tips) {
      seg.joint.getWorldPosition(a);
      b.set(seg.len, 0, 0);
      seg.joint.localToWorld(b);
      put(a, b);
    }
    for (const c of this.chainLinks) {
      c.a.getWorldPosition(a);
      c.b.getWorldPosition(b);
      put(a, b);
    }
    pos.needsUpdate = true;
    dist.needsUpdate = true;

    const pp = this.points.geometry.attributes.position;
    const ps = this.points.geometry.attributes.size;
    const pc = this.points.geometry.attributes.aColor;
    const cJoint = new THREE.Color(this.enabled ? BP.joint : skin === 'bio' ? '#e8fbff' : '#0b4f7a');
    const cSel = new THREE.Color(BP.select);
    this.joints.forEach((seg, i) => {
      seg.joint.getWorldPosition(a);
      pp.setXYZ(i, a.x, a.y, a.z);
      const isSel = seg === this.selSeg;
      ps.setX(i, isSel ? 13 : seg.side ? 5 : 7);
      const c = isSel ? cSel : cJoint;
      pc.setXYZ(i, c.r, c.g, c.b);
    });
    pp.needsUpdate = true;
    ps.needsUpdate = true;
    pc.needsUpdate = true;

    // rotation axes of the selected joint
    const seg = this.selSeg;
    const ax = this.axes;
    ax.visible = !!seg && seg.dofs.some((d) => d.type === 'rot');
    if (ax.visible) {
      const p = ax.geometry.attributes.position;
      const c = ax.geometry.attributes.color;
      const q = new THREE.Quaternion();
      seg.root.getWorldQuaternion(q);
      seg.joint.getWorldPosition(a);
      const col = new THREE.Color();
      let j = 0;
      const acc = new THREE.Quaternion();
      const tmpQ = new THREE.Quaternion();
      for (let i = 0; i < 3; i++) {
        const d = seg.dofs[i];
        if (d && d.type === 'rot') {
          // axis i is carried by the rotations of the DOFs before it
          const dir = d.axis.clone().applyQuaternion(acc).applyQuaternion(q);
          if (seg.side === 'L') dir.multiplyScalar(1); // mirrored subtree already reflected in world matrices
          const L = 7;
          p.setXYZ(j * 2, a.x - dir.x * L, a.y - dir.y * L, a.z - dir.z * L);
          p.setXYZ(j * 2 + 1, a.x + dir.x * L, a.y + dir.y * L, a.z + dir.z * L);
          col.set(BP.axis[i]);
          c.setXYZ(j * 2, col.r, col.g, col.b);
          c.setXYZ(j * 2 + 1, col.r, col.g, col.b);
          tmpQ.setFromAxisAngle(d.axis, (seg.q[i] * Math.PI) / 180);
          acc.multiply(tmpQ);
          j++;
        }
      }
      for (; j < 3; j++) {
        p.setXYZ(j * 2, a.x, a.y, a.z);
        p.setXYZ(j * 2 + 1, a.x, a.y, a.z);
      }
      p.needsUpdate = true;
      c.needsUpdate = true;
    }
  }

  /** px per model millimetre at the orbit target, and the px position of a world point. */
  _screenScale() {
    const cam = this.stage.camera;
    const H = this.rt.height;
    if (cam.isOrthographicCamera) return (H * cam.zoom) / (cam.top - cam.bottom);
    const d = cam.position.distanceTo(this.stage.controls.target);
    return H / (2 * d * Math.tan((cam.fov * Math.PI) / 360));
  }

  render() {
    if (!this.enabled && !this.showSkeleton) return false;
    const { renderer, scene, camera } = this.stage;
    this.rig.root.updateMatrixWorld(true);
    if (this.showSkeleton) this._updateSkeleton();
    this._updateDims();
    if (!this.enabled) {
      // shaded view with the skeleton drawn over it
      this.stage.render();
      const auto = renderer.autoClear;
      renderer.autoClear = false;
      renderer.render(this.skel, camera);
      renderer.autoClear = auto;
      return true;
    }
    // 1. geometry buffer
    const bg = scene.background;
    const fog = scene.fog;
    scene.background = null;
    scene.fog = null;
    scene.overrideMaterial = this.gMat;
    camera.layers.disable(FRINGE_LAYER);
    const fxVisible = this.app.fx.group.visible;
    this.app.fx.group.visible = false;
    renderer.setRenderTarget(this.rt);
    renderer.setClearColor(0x000000, 0);
    renderer.clear();
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    scene.overrideMaterial = null;
    scene.background = bg;
    scene.fog = fog;
    camera.layers.enable(FRINGE_LAYER);
    this.app.fx.group.visible = fxVisible;

    // 2. paper + grid, 3. line drawing, 4. skeleton
    const anchor = this.stage.target.clone().project(camera);
    const gu = this.gridMat.uniforms;
    gu.uOrigin.value.set((anchor.x * 0.5 + 0.5) * this.rt.width, (anchor.y * 0.5 + 0.5) * this.rt.height);
    gu.uPxPerMm.value = this._screenScale();
    const eu = this.edgeMat.uniforms;
    eu.uSelId.value = this.selId;
    eu.uHovId.value = this.hovId;
    eu.uDepthRef.value = camera.isOrthographicCamera ? 600 : 0;
    const auto = renderer.autoClear;
    renderer.autoClear = false;
    renderer.clear();
    this.quad.material = this.gridMat;
    renderer.render(this.quadScene, this.quadCam);
    this.quad.material = this.edgeMat;
    renderer.render(this.quadScene, this.quadCam);
    renderer.render(this.skel, camera);
    renderer.autoClear = auto;
    return true;
  }
}
