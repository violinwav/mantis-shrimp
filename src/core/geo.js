// Procedural geometry helpers. Everything in the model is generated from these;
// there are no external mesh assets.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const TAU = Math.PI * 2;
const _c = new THREE.Color();

/** Linear-space RGB triple from an sRGB hex (vertex colours are linear). */
export function rgb(hex) {
  _c.set(hex);
  return [_c.r, _c.g, _c.b];
}

export function mixRgb(a, b, t) {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/** Point on a (possibly top/bottom asymmetric) superellipse; returns [z, y]. */
export function superellipse(theta, a, bTop, bBot = bTop, n = 2) {
  const c = Math.cos(theta);
  const s = Math.sin(theta);
  const e = 2 / n;
  const z = a * Math.sign(c) * Math.abs(c) ** e;
  const y = (s >= 0 ? bTop : bBot) * Math.sign(s) * Math.abs(s) ** e;
  return [z, y];
}

/**
 * Loft a closed tube through cross-section rings.
 * ring: { x, y, z, a, b, b2, n, t } - centre (x,y,z); half-width a (local Z),
 * half-height b up / b2 down (local Y), superellipse exponent n, optional
 * explicit tangent t. The seam runs along the ventral (-Y) side. Rings must be
 * ordered so the spine runs towards +X (the frame's up is Z x tangent).
 * opts.color(u, v, p, i, theta) -> [r,g,b] linear.
 */
export function loft(rings, opts = {}) {
  const radial = opts.radial ?? 20;
  const capStart = opts.capStart ?? true;
  const capEnd = opts.capEnd ?? true;
  const nR = rings.length;
  const cols = radial + 1;
  const pos = [];
  const uv = [];
  const col = opts.color ? [] : null;
  const idx = [];
  const C = rings.map((r) => new THREE.Vector3(r.x ?? 0, r.y ?? 0, r.z ?? 0));
  const cum = [0];
  for (let i = 1; i < nR; i++) cum[i] = cum[i - 1] + C[i].distanceTo(C[i - 1]);
  const total = cum[nR - 1] || 1;
  const T = new THREE.Vector3();
  const N = new THREE.Vector3();
  const S = new THREE.Vector3();
  const p = new THREE.Vector3();
  for (let i = 0; i < nR; i++) {
    const r = rings[i];
    if (opts.straight) T.set(1, 0, 0);
    else if (r.t) T.fromArray(r.t).normalize();
    else {
      T.subVectors(C[Math.min(i + 1, nR - 1)], C[Math.max(i - 1, 0)]);
      if (T.lengthSq() < 1e-12) T.set(1, 0, 0);
      T.normalize();
    }
    S.set(0, 0, 1);
    N.crossVectors(S, T);
    if (N.lengthSq() < 1e-8) N.set(0, 1, 0);
    N.normalize();
    S.crossVectors(T, N).normalize();
    const u = cum[i] / total;
    for (let j = 0; j < cols; j++) {
      const v = j / radial;
      const th = -Math.PI / 2 + v * TAU;
      const [zl, yl] = superellipse(th, r.a, r.b, r.b2 ?? r.b, r.n ?? 2);
      p.copy(C[i]).addScaledVector(N, yl).addScaledVector(S, zl);
      pos.push(p.x, p.y, p.z);
      uv.push(u, v);
      if (col) {
        const c = opts.color(u, v, p, i, th);
        col.push(c[0], c[1], c[2]);
      }
    }
  }
  for (let i = 0; i < nR - 1; i++) {
    for (let j = 0; j < radial; j++) {
      const a = i * cols + j;
      const b = a + 1;
      const c = a + cols;
      const d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  }
  const addCap = (ringIndex, flip) => {
    const centre = pos.length / 3;
    const cc = C[ringIndex];
    pos.push(cc.x, cc.y, cc.z);
    uv.push(cum[ringIndex] / total, 0.5);
    if (col) {
      const c = opts.color(cum[ringIndex] / total, 0.5, cc, ringIndex, 0);
      col.push(c[0], c[1], c[2]);
    }
    const base = ringIndex * cols;
    for (let j = 0; j < radial; j++) {
      if (flip) idx.push(centre, base + j + 1, base + j);
      else idx.push(centre, base + j, base + j + 1);
    }
  };
  if (capStart) addCap(0, false);
  if (capEnd) addCap(nR - 1, true);

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  if (col) g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  // weld normals across the seam column
  const nrm = g.attributes.normal;
  for (let i = 0; i < nR; i++) {
    const a = i * cols;
    const b = a + radial;
    const x = nrm.getX(a) + nrm.getX(b);
    const y = nrm.getY(a) + nrm.getY(b);
    const z = nrm.getZ(a) + nrm.getZ(b);
    const l = Math.hypot(x, y, z) || 1;
    nrm.setXYZ(a, x / l, y / l, z / l);
    nrm.setXYZ(b, x / l, y / l, z / l);
  }
  return g;
}

/**
 * Convenience: a tapered limb article along +X from 0 to len.
 * profile: array of [t, a, b, (b2), (y), (z)] with t in 0..1.
 */
export function article(len, profile, opts = {}) {
  const rings = profile.map(([t, a, b, b2, y, z]) => ({
    x: t * len,
    y: y ?? 0,
    z: z ?? 0,
    a,
    b,
    b2: b2 ?? b,
    n: opts.n ?? 2,
  }));
  return loft(rings, opts);
}

/** Simple capsule-ish tapered rod along +X (r0 at base, r1 at tip). */
export function rod(len, r0, r1 = r0, opts = {}) {
  const e = Math.min(len * 0.12, Math.max(r0, r1) * 0.8);
  return loft(
    [
      { x: 0, a: r0 * 0.55, b: r0 * 0.55 },
      { x: e, a: r0, b: r0 },
      { x: len - e, a: r1, b: r1 },
      { x: len, a: r1 * 0.5, b: r1 * 0.5 },
    ],
    { radial: opts.radial ?? 10, ...opts },
  );
}

/**
 * Open grid surface from a parametric function fn(u, v, out:Vector3).
 * Rendered double-sided. opts.color(u, v, p) -> [r,g,b].
 */
export function sheet(fn, nu, nv, opts = {}) {
  const pos = [];
  const uv = [];
  const col = opts.color ? [] : null;
  const idx = [];
  const p = new THREE.Vector3();
  for (let i = 0; i <= nu; i++) {
    for (let j = 0; j <= nv; j++) {
      const u = i / nu;
      const v = j / nv;
      fn(u, v, p);
      pos.push(p.x, p.y, p.z);
      uv.push(u, v);
      if (col) {
        const c = opts.color(u, v, p);
        col.push(c[0], c[1], c[2]);
      }
    }
  }
  const row = nv + 1;
  for (let i = 0; i < nu; i++) {
    for (let j = 0; j < nv; j++) {
      const a = i * row + j;
      const b = a + 1;
      const c = a + row;
      const d = c + 1;
      if (opts.flip) idx.push(a, c, b, b, c, d);
      else idx.push(a, b, c, b, d, c);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  if (col) g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/**
 * Closed "pillow": two surfaces fn(u, v, side, out) (side = +1 top, -1 bottom)
 * that coincide on the border of the unit square, welded along that border.
 */
export function pillow(fn, nu, nv, opts = {}) {
  const pos = [];
  const uv = [];
  const col = opts.color ? [] : null;
  const idx = [];
  const p = new THREE.Vector3();
  const row = nv + 1;
  const top = [];
  const bot = [];
  const push = (u, v, side) => {
    fn(u, v, side, p);
    pos.push(p.x, p.y, p.z);
    uv.push(u, v);
    if (col) {
      const c = opts.color(u, v, p, side);
      col.push(c[0], c[1], c[2]);
    }
    return pos.length / 3 - 1;
  };
  for (let i = 0; i <= nu; i++) {
    for (let j = 0; j <= nv; j++) top[i * row + j] = push(i / nu, j / nv, 1);
  }
  for (let i = 0; i <= nu; i++) {
    for (let j = 0; j <= nv; j++) {
      const border = i === 0 || j === 0 || i === nu || j === nv;
      bot[i * row + j] = border ? top[i * row + j] : push(i / nu, j / nv, -1);
    }
  }
  for (let i = 0; i < nu; i++) {
    for (let j = 0; j < nv; j++) {
      const k = i * row + j;
      const a = top[k];
      const b = top[k + 1];
      const c = top[k + row];
      const d = top[k + row + 1];
      const a2 = bot[k];
      const b2 = bot[k + 1];
      const c2 = bot[k + row];
      const d2 = bot[k + row + 1];
      if (opts.flip) {
        idx.push(a, c, b, b, c, d);
        idx.push(a2, b2, c2, b2, d2, c2);
      } else {
        idx.push(a, b, c, b, d, c);
        idx.push(a2, c2, b2, b2, c2, d2);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  if (col) g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/**
 * Tube along an arbitrary 3D polyline with parallel-transport frames.
 * radius: number | (t) => number. Used for spines, setae, rods, wires.
 */
export function tubeAlong(points, radius, opts = {}) {
  const radial = opts.radial ?? 6;
  const n = points.length;
  const rings = [];
  const T = new THREE.Vector3();
  const N = new THREE.Vector3();
  const B = new THREE.Vector3();
  const prevT = new THREE.Vector3();
  const q = new THREE.Quaternion();
  const pos = [];
  const uv = [];
  const col = opts.color ? [] : null;
  const idx = [];
  const p = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    T.subVectors(points[Math.min(i + 1, n - 1)], points[Math.max(i - 1, 0)]).normalize();
    if (i === 0) {
      N.set(0, 1, 0);
      if (Math.abs(T.y) > 0.9) N.set(0, 0, 1);
      B.crossVectors(T, N).normalize();
      N.crossVectors(B, T).normalize();
    } else {
      q.setFromUnitVectors(prevT, T);
      N.applyQuaternion(q).normalize();
      B.crossVectors(T, N).normalize();
    }
    prevT.copy(T);
    const t = i / (n - 1);
    const r = typeof radius === 'function' ? radius(t) : radius;
    for (let j = 0; j <= radial; j++) {
      const a = (j / radial) * TAU;
      p.copy(points[i])
        .addScaledVector(N, Math.cos(a) * r)
        .addScaledVector(B, Math.sin(a) * r);
      pos.push(p.x, p.y, p.z);
      uv.push(t, j / radial);
      if (col) {
        const c = opts.color(t, j / radial, p);
        col.push(c[0], c[1], c[2]);
      }
    }
    rings.push(i);
  }
  const cols = radial + 1;
  for (let i = 0; i < n - 1; i++) {
    for (let j = 0; j < radial; j++) {
      const a = i * cols + j;
      const b = a + 1;
      const c = a + cols;
      const d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  }
  const cap = (ring, flip) => {
    const centre = pos.length / 3;
    const cc = points[ring];
    pos.push(cc.x, cc.y, cc.z);
    uv.push(ring / (n - 1), 0.5);
    if (col) {
      const c = opts.color(ring / (n - 1), 0.5, cc);
      col.push(c[0], c[1], c[2]);
    }
    const base = ring * cols;
    for (let j = 0; j < radial; j++) {
      if (flip) idx.push(centre, base + j + 1, base + j);
      else idx.push(centre, base + j, base + j + 1);
    }
  };
  cap(0, false);
  cap(n - 1, true);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  if (col) g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/**
 * Fringe of setae: a strip that follows `edge` (Vector3[]) and extends along
 * per-point outward directions by `length(t)`. UV.x repeats along the edge so a
 * strand alpha texture can be tiled; UV.y runs root (1) to tip (0).
 */
export function fringe(edge, outward, length, opts = {}) {
  const n = edge.length;
  const pos = [];
  const uv = [];
  const idx = [];
  const density = opts.density ?? 1.2; // texture repeats per unit length
  let run = 0;
  const p = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    if (i > 0) run += edge[i].distanceTo(edge[i - 1]);
    const t = i / (n - 1);
    const len = typeof length === 'function' ? length(t) : length;
    const o = typeof outward === 'function' ? outward(i, t) : outward[i];
    pos.push(edge[i].x, edge[i].y, edge[i].z);
    p.copy(edge[i]).addScaledVector(o, len);
    pos.push(p.x, p.y, p.z);
    uv.push(run * density, 1, run * density, 0); // v=1 at the root (canvas top), 0 at the tip
  }
  for (let i = 0; i < n - 1; i++) {
    const a = i * 2;
    idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Merge geometries, harmonising attributes (adds white colours / zero uvs where missing). */
export function merge(geos) {
  const list = geos.filter(Boolean).map((g) => (g.index ? g.toNonIndexed() : g));
  if (list.length === 0) return new THREE.BufferGeometry();
  const needColor = list.some((g) => g.attributes.color);
  const needUv = list.some((g) => g.attributes.uv);
  for (const g of list) {
    const n = g.attributes.position.count;
    if (needColor && !g.attributes.color) {
      g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(n * 3).fill(1), 3));
    }
    if (needUv && !g.attributes.uv) {
      g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(n * 2), 2));
    }
    if (!g.attributes.normal) g.computeVertexNormals();
    for (const k of Object.keys(g.attributes)) {
      if (!['position', 'normal', 'uv', 'color'].includes(k)) g.deleteAttribute(k);
    }
  }
  return mergeGeometries(list, false);
}

/** Paint a whole geometry with one vertex colour (so it can be merged with coloured parts). */
export function tint(geo, hex) {
  const n = geo.attributes.position.count;
  const c = rgb(hex);
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) arr.set(c, i * 3);
  geo.setAttribute('color', new THREE.Float32BufferAttribute(arr, 3));
  return geo;
}

/** Apply a transform to a geometry and return it (chainable). */
export function xf(geo, { t, r, s } = {}) {
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  if (r) q.setFromEuler(new THREE.Euler(r[0], r[1], r[2], r[3] ?? 'XYZ'));
  m.compose(
    new THREE.Vector3(...(t ?? [0, 0, 0])),
    q,
    new THREE.Vector3(...(typeof s === 'number' ? [s, s, s] : (s ?? [1, 1, 1]))),
  );
  geo.applyMatrix4(m);
  return geo;
}

export const DEG = Math.PI / 180;

/** Deterministic 3D value noise in 0..1 (for vertex-colour mottling). */
export function vnoise(x, y, z) {
  const h = (i, j, k) => {
    let n = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(k, 2147483647);
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  };
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const zi = Math.floor(z);
  const s = (t) => t * t * (3 - 2 * t);
  const tx = s(x - xi);
  const ty = s(y - yi);
  const tz = s(z - zi);
  const l = (a, b, t) => a + (b - a) * t;
  return l(
    l(l(h(xi, yi, zi), h(xi + 1, yi, zi), tx), l(h(xi, yi + 1, zi), h(xi + 1, yi + 1, zi), tx), ty),
    l(l(h(xi, yi, zi + 1), h(xi + 1, yi, zi + 1), tx), l(h(xi, yi + 1, zi + 1), h(xi + 1, yi + 1, zi + 1), tx), ty),
    tz,
  );
}

/**
 * Flat blade (paddle / lamella) in the local XZ plane, running from x=0 to
 * x=len. halfW(t) is the half-width, thick(t) the half-thickness, zc(t) an
 * optional lateral offset of the midline (for asymmetric outlines).
 */
export function blade(len, halfW, thick, opts = {}) {
  const n = opts.n ?? 22;
  const zc = opts.zc ?? (() => 0);
  const rings = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    rings.push({ x: t * len, z: zc(t), a: Math.max(1e-3, halfW(t)), b: Math.max(1e-3, typeof thick === 'function' ? thick(t) : thick), n: opts.exp ?? 2 });
  }
  return loft(rings, { radial: opts.radial ?? 14, color: opts.color, straight: true });
}

/** Outline of a blade (see blade()) as edge points and outward normals in the XZ plane. */
export function bladeOutline(len, halfW, opts = {}) {
  const n = opts.n ?? 28;
  const zc = opts.zc ?? (() => 0);
  const t0 = opts.t0 ?? 0;
  const t1 = opts.t1 ?? 1;
  const y = opts.y ?? 0;
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const t = t0 + (t1 - t0) * (i / n);
    pts.push(new THREE.Vector3(t * len, y, zc(t) + halfW(t)));
  }
  if (opts.bothSides !== false) {
    for (let i = n; i >= 0; i--) {
      const t = t0 + (t1 - t0) * (i / n);
      pts.push(new THREE.Vector3(t * len, y, zc(t) - halfW(t)));
    }
  }
  const out = pts.map((p, i) => {
    const a = pts[Math.max(0, i - 1)];
    const b = pts[Math.min(pts.length - 1, i + 1)];
    const tx = b.x - a.x;
    const tz = b.z - a.z;
    const l = Math.hypot(tx, tz) || 1;
    // outward = tangent rotated so that it points away from the blade interior
    return new THREE.Vector3(-tz / l, 0, tx / l);
  });
  return { pts, out };
}

/** Displace vertices in place with fn(p: Vector3) and refresh normals. */
export function deform(geo, fn) {
  const p = geo.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    fn(v);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  p.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

/** UV-sphere-like ellipsoid with vertex colours from color(nx, ny, nz). */
export function ellipsoid(rx, ry, rz, opts = {}) {
  const g = new THREE.SphereGeometry(1, opts.w ?? 28, opts.h ?? 18);
  if (opts.color) {
    const p = g.attributes.position;
    const col = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) col.set(opts.color(p.getX(i), p.getY(i), p.getZ(i)), i * 3);
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  }
  g.scale(rx, ry, rz);
  g.computeVertexNormals();
  return g;
}

/** Interpolate loft ring parameters at spine position x (rings ordered by x). */
export function ringAt(rings, x) {
  const full = (r) => ({ y: 0, z: 0, n: 2, ...r, b2: r.b2 ?? r.b });
  if (x <= rings[0].x) return full(rings[0]);
  const last = rings[rings.length - 1];
  if (x >= last.x) return full(last);
  for (let i = 0; i < rings.length - 1; i++) {
    const r0 = rings[i];
    const r1 = rings[i + 1];
    if (x <= r1.x) {
      const t = (x - r0.x) / (r1.x - r0.x || 1);
      const f = (k, d) => (r0[k] ?? d) + ((r1[k] ?? d) - (r0[k] ?? d)) * t;
      return { x, y: f('y', 0), z: f('z', 0), a: f('a', 1), b: f('b', 1), b2: (r0.b2 ?? r0.b) + ((r1.b2 ?? r1.b) - (r0.b2 ?? r0.b)) * t, n: f('n', 2) };
    }
  }
  return full(last);
}

/** Point on a straight (X-aligned) loft surface at spine x and angle theta, pushed out by `offset`. */
export function surfacePoint(rings, x, theta, offset = 0, out = new THREE.Vector3()) {
  const r = ringAt(rings, x);
  const [zl, yl] = superellipse(theta, r.a + offset, r.b + offset, r.b2 + offset, r.n);
  return out.set(x, r.y + yl, r.z + zl);
}

/** Re-orient a +X-aligned geometry so it runs from point `a` towards point `b` (arrays). */
export function along(geo, a, b, up = [0, 1, 0]) {
  const x = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
  const y = new THREE.Vector3(...up);
  const z = new THREE.Vector3().crossVectors(x, y);
  if (z.lengthSq() < 1e-8) z.set(0, 0, 1);
  z.normalize();
  y.crossVectors(z, x).normalize();
  const m = new THREE.Matrix4().makeBasis(x, y, z);
  m.setPosition(a[0], a[1], a[2]);
  geo.applyMatrix4(m);
  return geo;
}

export const dist = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
