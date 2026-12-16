// Anterior head: rostral plate, the movable antennular and ophthalmic somites,
// stalked compound eyes, antennules (A1) and antennae (A2).
import * as THREE from 'three';
import { FlexChain } from '../core/rig.js';
import { loft, article, rod, blade, bladeOutline, fringe, ellipsoid, along, deform, mixRgb, smooth, clamp, lerp, vnoise, merge } from '../core/geo.js';
import { K, grad } from './bio/paint.js';
import { CL } from './trunk.js';
import { SIDES, limbSeg } from './util.js';

// Cornea ~4.7 mm wide x 5.2 mm long at CL 31 mm (Manning 1967); eyestalk short.
export const EYE = { rx: 2.35, ry: 2.6, rz: 2.35, centre: 5.0 };
// Antennular peduncle 0.67-0.87 CL (Ahyong 2001, 2012); here 0.8 CL.
export const A1 = { p1: 9.2, p2: 8.6, p3: 7.0, stalk: 1.5, flMed: 20, flLat: 18, flAes: 11 };
// Antennal scale 0.77-0.87 CL in adults (Manning 1967; Ahyong 2001); here 0.8 CL.
export const A2 = { proto1: 3.2, proto2: 3.4, scale1: 3, scale: 24.8, endo1: 5, endo2: 5.5, flag: 30 };

/** Multi-annulate flagellum as a FlexChain with one small annulus mesh per link. */
export function addFlagellum(ctx, seg, o) {
  const { rig, mat, M } = ctx;
  const chain = new FlexChain(rig, { id: `${o.id}.${seg.side}`, seg, at: o.at, dir: o.dir, up: o.up ?? [0, 1, 0], n: o.n, len: o.len, limit: o.limit ?? 140 });
  const unit = rod(chain.segLen * 1.06, 1, 0.96, { radial: 6, color: () => o.color });
  const setaGeo = o.aesthetascs
    ? fringe(
        [0, 0.5, 1].map((t) => new THREE.Vector3(t * chain.segLen, 0, 0)),
        () => new THREE.Vector3(-0.25, 1, 0).normalize(), // aesthetascs stand on the dorsal surface
        0.85,
        { density: 1.6 },
      )
    : null;
  for (let i = 0; i < chain.n; i++) {
    const t = i / (chain.n - 1);
    const r = lerp(o.r0, o.r1, t);
    const m = M(unit, mat.cuticle);
    m.scale.set(1, r, r);
    rig.part(seg, 'bio', o.key, m, { host: chain.bio[i] });
    if (setaGeo && t > 0.25) {
      const s = M(setaGeo, mat.setaePale);
      s.position.y = r * 0.6;
      rig.part(seg, 'bio', o.key, s, { host: chain.bio[i], shadow: false, fringe: true });
    }
  }
  return chain;
}

function eyestalkGeometry() {
  const c = (u, v, p) => {
    const n = vnoise(p.x * 1.6, p.y * 1.6, p.z * 1.6 + 5);
    let col = mixRgb(K.stalk, K.blue, 0.25 + 0.35 * n);
    col = mixRgb(col, K.white, smooth(0.66, 0.8, n) * 0.5);
    col = mixRgb(col, [0.35, 0.85, 0.95], smooth(0.86, 0.98, u) * 0.8); // pale cyan rim at the cornea
    return col;
  };
  return loft(
    [
      { x: 0, a: 1.1, b: 1.1 },
      { x: 1.2, a: 1.2, b: 1.25 },
      { x: 2.4, a: 1.5, b: 1.6 },
      { x: 3.4, a: 2.05, b: 2.2 },
      { x: 4.0, a: 2.33, b: 2.55 },
      { x: 4.35, a: 2.42, b: 2.66 },
      { x: 4.45, a: 2.2, b: 2.4 },
    ],
    { radial: 22, color: c },
  );
}

function scaleGeometry(mat) {
  const L = A2.scale;
  const w = (t) => 1.0 * (1 - t) ** 3 + 4.8 * Math.sin(Math.PI * clamp(t) ** 1.15) ** 0.7;
  const yellowGreen = [0.7, 0.55, 0.04];
  const green = [0.13, 0.4, 0.05];
  const geo = blade(L, w, (t) => 0.42 * (1 - 0.5 * t), {
    n: 44,
    radial: 44,
    color: (u, v, p) => {
      const edge = Math.min(w(u) - Math.abs(p.z), (1 - u) * L * 0.9);
      let c = mixRgb(yellowGreen, green, smooth(0.05, 0.62, u));
      const n = vnoise(p.x * 3.3, 1.5, p.z * 3.3);
      c = mixRgb(c, [0.75, 0.78, 0.25], smooth(0.7, 0.8, n) * 0.55 * (1 - smooth(0.5, 0.66, u)));
      c = mixRgb(c, K.black, smooth(0.64, 0.82, u) * (1 - 0.5 * smooth(1.2, 3.4, 4.8 - Math.abs(p.z))));
      c = mixRgb(c, [0.85, 0.42, 0.02], (1 - smooth(1.3, 1.9, edge)) * 0.95);
      c = mixRgb(c, K.red, 1 - smooth(0.85, 1.2, edge));
      return c;
    },
  });
  const o = bladeOutline(L, w, { n: 44, t0: 0.07, t1: 1 });
  const fr = fringe(o.pts, o.out, (t) => 2.9 - 1.2 * Math.abs(t * 2 - 1) ** 3, { density: 1.3 });
  return { geo, fr };
}

export function buildHead(ctx) {
  const { rig, mat, M, segs } = ctx;
  const carapace = segs.carapace;

  // --- Rostral plate: small movable plate hinged on the front of the carapace ---
  const rostral = rig.seg({
    id: 'rostral',
    key: 'rostral',
    parent: carapace,
    at: [CL - 0.5, 7.35, 0],
    dir: [1, -0.16, 0],
    len: 5,
    dofs: [{ key: 'pitch', label: 'Elevation', axis: 'z', min: -10, max: 25 }],
  });
  const rostralGeo = blade(4.6, (t) => 3.3 * (1 - clamp(t) ** 1.25) ** 0.85 + 0.03, (t) => 0.5 * (1 - 0.6 * t), {
    n: 16,
    radial: 16,
    color: grad([[0, K.olive], [0.7, K.oliveDark], [1, K.teal]]),
  });
  deform(rostralGeo, (p) => {
    p.y -= 0.06 * p.x * p.x; // apex deflexed
    p.y -= 0.22 * Math.exp(-((p.z / 0.5) ** 2)) * smooth(1.8, 3.2, p.x); // anterior half sulcate
  });
  rig.part(rostral, 'bio', 'rostral', M(rostralGeo, mat.cuticle));

  // --- Antennular somite (2nd cephalic somite; articulated, carries the antennules) ---
  const antennular = rig.seg({
    id: 'antennularSomite',
    key: 'antennularSomite',
    parent: carapace,
    at: [CL + 0.2, 2.7, 0],
    len: 5,
    dofs: [
      { key: 'pitch', label: 'Elevation', axis: 'z', min: -12, max: 18 },
      { key: 'yaw', label: 'Lateral swing', axis: 'y', min: -10, max: 10 },
    ],
  });
  rig.part(
    antennular,
    'bio',
    'antennularSomite',
    M(
      loft(
        [
          { x: -1.2, a: 3.9, b: 2.2, b2: 2.0, n: 2.4 },
          { x: 1.5, a: 3.9, b: 2.2, b2: 2.0, n: 2.4 },
          { x: 3.6, a: 3.5, b: 2.0, b2: 1.7, n: 2.4 },
          { x: 5.0, a: 2.6, b: 1.5, b2: 1.3, n: 2.4 },
        ],
        { radial: 18, color: grad([[0, K.teal], [1, K.stalk]], { mottle: K.white, amount: 0.35, scale: 1.3 }) },
      ),
      mat.cuticle,
    ),
  );

  // --- Ophthalmic somite (1st cephalic somite; articulated, carries the eyes) ---
  const ophthalmic = rig.seg({
    id: 'ophthalmicSomite',
    key: 'ophthalmicSomite',
    parent: antennular,
    at: [2.4, 2.3, 0],
    len: 3.6,
    dofs: [{ key: 'pitch', label: 'Elevation', axis: 'z', min: -15, max: 20 }],
  });
  const ophGeo = merge([
    loft(
      [
        { x: -0.8, a: 2.5, b: 1.6, n: 2.3 },
        { x: 1.2, a: 2.9, b: 1.7, n: 2.3 },
        { x: 3.0, a: 3.0, b: 1.6, n: 2.3 },
        { x: 3.8, a: 2.2, b: 1.1, n: 2.3 },
      ],
      { radial: 16, color: grad([[0, K.stalk], [1, K.blue]], { mottle: K.white, amount: 0.3, scale: 1.4 }) },
    ),
    // ocular scales: paired small dorsal lobes behind the eyestalks
    ...[-1, 1].map((s) => {
      // ocular scales: small triangular plates, oblique to the midline, medially appressed
      const g = blade(1.9, (t) => 0.85 * (1 - t) + 0.05, 0.16, { n: 5, radial: 8, color: () => K.teal });
      g.rotateY(-s * 0.45);
      g.translate(0.9, 1.72, s * 0.75);
      return g;
    }),
  ]);
  rig.part(ophthalmic, 'bio', 'ophthalmicSomite', M(ophGeo, mat.cuticle));

  const out = { rostral, antennular, ophthalmic, eyes: {}, a1: {}, a2: {} };

  for (const side of SIDES) {
    // ---------------- Eye ----------------
    const eye = limbSeg(rig, side, ophthalmic, {
      id: 'eye',
      key: 'eye',
      at: [2.1, 0.9, 1.7],
      dir: [0.55, 0.66, 0.51],
      up: [-0.5, 0.72, -0.3],
      len: EYE.centre + EYE.rx,
      jointType: 'ball',
      dofs: [
        { key: 'yaw', label: 'Yaw (azimuth)', axis: 'y', min: -48, max: 48, src: 'lit' },
        { key: 'pitch', label: 'Pitch (elevation)', axis: 'z', min: -48, max: 48, src: 'lit' },
        { key: 'roll', label: 'Torsion (roll about the stalk axis)', axis: 'x', min: -50, max: 50, src: 'lit' },
      ],
    });
    rig.part(eye, 'bio', 'eye.stalk', M(eyestalkGeometry(), mat.cuticle));
    const cornea = M(ellipsoid(EYE.rx, EYE.ry, EYE.rz, { w: 40, h: 28 }), mat.cornea);
    cornea.userData.cornea = true;
    cornea.position.x = EYE.centre;
    cornea.userData.subKey = (p) => {
      const lat = p.y / Math.hypot(p.x, p.y, p.z);
      if (Math.abs(lat) < 0.11) return 'midband';
      return lat > 0 ? 'dorsal' : 'ventral';
    };
    rig.part(eye, 'bio', 'eye.cornea', cornea);
    out.eyes[side] = eye;

    // ---------------- Antennule (first antenna) ----------------
    const pedColor = (stops, seed) => grad(stops, { mottle: K.white, amount: 0.45, scale: 1.7, seed });
    const p1 = limbSeg(rig, side, antennular, {
      id: 'a1.p1',
      at: [4.3, 0.1, 2.3],
      dir: [0.86, 0.22, 0.46],
      len: A1.p1,
      jointType: 'universal',
      dofs: [
        { key: 'yaw', label: 'Abduction (lateral +)', axis: [0, -1, 0], min: -30, max: 40 },
        { key: 'pitch', label: 'Elevation', axis: 'z', min: -30, max: 45 },
      ],
    });
    rig.part(p1, 'bio', 'a1.p1', M(article(A1.p1, [[0, 0.75, 0.75], [0.12, 0.95, 0.95], [0.85, 0.82, 0.82], [0.96, 0.92, 0.92], [1, 0.6, 0.6]], { radial: 12, color: pedColor([[0, K.blue], [0.55, K.stalk], [0.9, K.teal], [1, K.white]], 3) }), mat.cuticle));
    const p2 = limbSeg(rig, side, p1, {
      id: 'a1.p2',
      at: [A1.p1, 0, 0],
      len: A1.p2,
      dofs: [{ key: 'flex', label: 'Flexion', axis: 'z', min: -30, max: 40 }],
    });
    rig.part(p2, 'bio', 'a1.p2', M(article(A1.p2, [[0, 0.6, 0.6], [0.1, 0.78, 0.78], [0.86, 0.7, 0.7], [0.96, 0.82, 0.82], [1, 0.5, 0.5]], { radial: 12, color: pedColor([[0, K.teal], [0.25, K.yellow], [0.8, K.yellow], [0.9, K.white], [1, K.orange]], 9) }), mat.cuticle));
    const p3 = limbSeg(rig, side, p2, {
      id: 'a1.p3',
      at: [A1.p2, 0, 0],
      len: A1.p3,
      jointType: 'universal',
      dofs: [
        { key: 'flex', label: 'Flexion', axis: 'z', min: -30, max: 40 },
        { key: 'yaw', label: 'Lateral swing', axis: 'y', min: -20, max: 20 },
      ],
    });
    rig.part(p3, 'bio', 'a1.p3', M(article(A1.p3, [[0, 0.55, 0.55], [0.12, 0.7, 0.7], [0.85, 0.66, 0.66], [0.95, 0.78, 0.78], [1, 0.5, 0.5]], { radial: 12, color: pedColor([[0, K.orange], [0.2, K.yellow], [0.75, K.yellow], [0.88, K.white], [1, K.red]], 15) }), mat.cuticle));
    const tip = [A1.p3, 0, 0];
    // The two outer flagella spring from a common unsegmented stalk; the inner one arises separately.
    const stalkEnd = [A1.p3 + A1.stalk, 0.25, 0.3];
    rig.part(p3, 'bio', 'a1.flStalk', M(along(rod(A1.stalk + 0.2, 0.42, 0.4, { radial: 8, color: () => K.red }), [A1.p3 - 0.1, 0.05, 0.1], stalkEnd), mat.cuticle));
    const fl = {
      med: addFlagellum(ctx, p3, { id: 'a1.flMed', key: 'a1.flMed', at: tip, dir: [1, -0.1, -0.22], len: A1.flMed, n: 14, r0: 0.32, r1: 0.07, color: K.red }),
      lat: addFlagellum(ctx, p3, { id: 'a1.flLat', key: 'a1.flLat', at: stalkEnd, dir: [1, 0.02, 0.2], len: A1.flLat, n: 13, r0: 0.3, r1: 0.07, color: K.red }),
      aes: addFlagellum(ctx, p3, { id: 'a1.flAes', key: 'a1.flAes', at: stalkEnd, dir: [1, 0.3, 0.0], len: A1.flAes, n: 9, r0: 0.34, r1: 0.14, color: K.redDark, aesthetascs: true }),
    };
    out.a1[side] = { p1, p2, p3, fl };

    // ---------------- Antenna (second antenna) ----------------
    const banded = (seed) => grad([[0, K.white], [0.3, K.red], [0.55, K.white], [0.8, K.red], [1, K.white]], { mottle: K.cream, amount: 0.3, scale: 2, seed });
    const proto1 = limbSeg(rig, side, carapace, {
      id: 'a2.proto1',
      at: [CL - 1.6, 0.4, 6.3],
      dir: [0.74, -0.05, 0.67],
      len: A2.proto1,
      dofs: [{ key: 'yaw', label: 'Lateral swing', axis: [0, -1, 0], min: -15, max: 20 }],
    });
    rig.part(proto1, 'bio', 'a2.proto1', M(article(A2.proto1, [[0, 1.5, 1.5], [0.5, 1.75, 1.7], [1, 1.5, 1.45]], { radial: 12, color: grad([[0, K.cream], [1, K.teal]], { mottle: K.white, amount: 0.4, scale: 1.5 }) }), mat.cuticle));
    const proto2 = limbSeg(rig, side, proto1, {
      id: 'a2.proto2',
      at: [A2.proto1, 0, 0],
      len: A2.proto2,
      dofs: [{ key: 'flex', label: 'Flexion', axis: 'z', min: -15, max: 20 }],
    });
    rig.part(proto2, 'bio', 'a2.proto2', M(article(A2.proto2, [[0, 1.4, 1.4], [0.5, 1.6, 1.55], [1, 1.35, 1.25]], { radial: 12, color: grad([[0, K.teal], [1, K.white]], { mottle: K.white, amount: 0.4, scale: 1.5, seed: 4 }) }), mat.cuticle));

    // exopod = antennal scale (scaphocerite): short proximal article + large blade
    const scale1 = limbSeg(rig, side, proto2, {
      id: 'a2.scale1',
      at: [A2.proto2 - 0.5, 0.5, 0.9],
      dir: [0.93, 0.12, 0.35],
      len: A2.scale1,
      jointType: 'universal',
      dofs: [
        { key: 'sweep', label: 'Sweep (lateral +)', axis: [0, -1, 0], min: -45, max: 55 },
        { key: 'elevate', label: 'Elevation', axis: 'z', min: -30, max: 45 },
      ],
    });
    rig.part(scale1, 'bio', 'a2.scale1', M(article(A2.scale1, [[0, 1.0, 0.9], [0.5, 1.15, 0.95], [1, 1.0, 0.7]], { radial: 12, color: grad([[0, K.white], [1, K.teal]], { mottle: K.white, amount: 0.4, scale: 2 }) }), mat.cuticle));
    const scale = limbSeg(rig, side, scale1, {
      id: 'a2.scale',
      at: [A2.scale1, 0, 0],
      len: A2.scale,
      dofs: [{ key: 'twist', label: 'Rotation about long axis', axis: 'x', min: -20, max: 100, rest: 62 }],
    });
    const sg = scaleGeometry(mat);
    rig.part(scale, 'bio', 'a2.scale', M(sg.geo, mat.iridescent));
    rig.part(scale, 'bio', 'a2.scale', M(sg.fr, mat.setaeRed), { shadow: false, fringe: true });

    // endopod: slender peduncle + long flagellum
    const endo1 = limbSeg(rig, side, proto2, {
      id: 'a2.endo1',
      at: [A2.proto2, -0.35, -0.5],
      dir: [0.97, -0.1, -0.2],
      len: A2.endo1,
      jointType: 'universal',
      dofs: [
        { key: 'flex', label: 'Flexion', axis: 'z', min: -25, max: 30 },
        { key: 'yaw', label: 'Lateral swing', axis: 'y', min: -25, max: 25 },
      ],
    });
    rig.part(endo1, 'bio', 'a2.endo1', M(article(A2.endo1, [[0, 0.62, 0.62], [0.15, 0.75, 0.75], [0.9, 0.68, 0.68], [1, 0.5, 0.5]], { radial: 10, color: banded(2) }), mat.cuticle));
    const endo2 = limbSeg(rig, side, endo1, {
      id: 'a2.endo2',
      at: [A2.endo1, 0, 0],
      len: A2.endo2,
      dofs: [{ key: 'flex', label: 'Flexion', axis: 'z', min: -25, max: 30 }],
    });
    rig.part(endo2, 'bio', 'a2.endo2', M(article(A2.endo2, [[0, 0.52, 0.52], [0.15, 0.62, 0.62], [0.9, 0.55, 0.55], [1, 0.42, 0.42]], { radial: 10, color: banded(6) }), mat.cuticle));
    const flag = addFlagellum(ctx, endo2, { id: 'a2.flag', key: 'a2.flag', at: [A2.endo2, 0, 0], dir: [1, 0, 0], len: A2.flag, n: 18, r0: 0.36, r1: 0.06, color: K.red });
    out.a2[side] = { proto1, proto2, scale1, scale, endo1, endo2, flag };
  }
  return out;
}
