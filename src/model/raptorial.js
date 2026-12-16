// Second thoracopod = raptorial appendage ("smasher" type, Odontodactylus scyllarus).
//
// Six articles (stomatopod maxillipeds have one fewer than other eumalacostracans
// and the identity of the proximal ones is unsettled): a basal article (coxa),
// then - in taxonomic usage - ischium, merus, carpus, propodus, dactylus.
// At rest the limb is Z-folded: the merus points antero-dorsally beside the
// carapace, the carpus turns ventrally, the propodus lies back along the
// underside of the merus and the dactyl folds forward again along the outer
// side of the propodus, so the inflated dactyl heel (the "club") sits low and
// in front, near the proximal end of the merus.
//
// The strike joint is merus-carpus. Elastic energy is stored in the merus
// exoskeleton (saddle + meral-V + ventral bars) by the lateral extensor muscle
// while flexor-held sclerites latch the carpus; on release the meral-V rotates
// distally and drives the carpus through a four-bar linkage.
import * as THREE from 'three';
import { loft, article, sheet, tubeAlong, surfacePoint, ringAt, along, mixRgb, smooth, clamp, vnoise, merge } from '../core/geo.js';
import { K, grad } from './bio/paint.js';
import { SIDES, limbSeg } from './util.js';

export const RAP = { merusJoint: 17.2, carpus: 3.6, propodus: 17.5, dactyl: 15.5 };

/** Merus cross-sections in its own frame (X distal, Y extensor/dorsal side, Z lateral). */
export const MERUS_RINGS = [
  { x: -4.0, a: 1.1, b: 1.4, b2: 1.4 },
  { x: -2.4, a: 2.2, b: 2.9, b2: 2.7 },
  { x: 1.5, a: 2.85, b: 4.1, b2: 3.5 },
  { x: 7, a: 3.0, b: 4.5, b2: 3.6 },
  { x: 12, a: 2.7, b: 4.0, b2: 3.1 },
  { x: 15.5, a: 2.35, b: 3.3, b2: 2.7 },
  { x: 17.0, a: 1.9, b: 2.6, b2: 2.3 },
  { x: 17.6, a: 1.2, b: 1.7, b2: 1.6 },
];

// Heel leading-surface width 3.7-5.6 mm at CL 27-36 mm (Patek & Caldwell 2005).
const DACTYL_RINGS = [
  { x: -2.6, a: 1.0, b: 1.3, b2: 0.8, y: 1.0 },
  { x: -1.6, a: 1.9, b: 2.8, b2: 1.3, y: 0.9 },
  { x: 0.5, a: 2.3, b: 3.6, b2: 1.6, y: 0.65 },
  { x: 2.4, a: 2.1, b: 3.0, b2: 1.5, y: 0.4 },
  { x: 4.0, a: 1.45, b: 1.7, b2: 1.3, y: 0.15 },
  { x: 5.4, a: 1.05, b: 1.15, b2: 1.05, y: 0.0 },
  { x: 8.0, a: 0.85, b: 0.9, b2: 0.85, y: -0.1 },
  { x: 11, a: 0.7, b: 0.75, b2: 0.7, y: -0.25 },
  { x: 14, a: 0.42, b: 0.46, b2: 0.42, y: -0.5 },
  { x: 15.5, a: 0.06, b: 0.08, b2: 0.06, y: -0.85 },
];

const SADDLE = { x0: 12.2, x1: 16.4, half: (40 * Math.PI) / 180 };
const MERAL_V = { apex: [11.6, (-20 * Math.PI) / 180], dorsalEnd: [17.1, (10 * Math.PI) / 180], ventralEnd: [17.1, (-52 * Math.PI) / 180] };

function merusGeometry() {
  return loft(MERUS_RINGS, {
    radial: 26,
    color: (u, v, p, i, th) => {
      let c = [1, 1, 1];
      // orange flush on the proximal lobe and along the ventral (propodus) groove
      c = mixRgb(c, K.orange, smooth(1.5, -3.5, p.x) * 0.55);
      c = mixRgb(c, K.pink, smooth(-0.4, -0.95, Math.sin(th)) * 0.5);
      return c;
    },
  });
}

/** The saddle: an anticlastic (saddle-shaped) flexible patch on the dorsal distal merus. */
function saddleGeometry() {
  const p = new THREE.Vector3();
  return sheet(
    (u, v, out) => {
      const x = SADDLE.x0 + (SADDLE.x1 - SADDLE.x0) * u;
      const th = Math.PI / 2 + (v * 2 - 1) * SADDLE.half;
      const s = v * 2 - 1;
      // concave along the limb axis, convex across it
      const off = 0.16 - 0.5 * Math.sin(Math.PI * u) * (1 - 0.55 * s * s) + 0.14 * s * s;
      surfacePoint(MERUS_RINGS, x, th, off, p);
      out.copy(p);
    },
    14,
    12,
    {
      color: (u, v) => {
        const s = Math.abs(v * 2 - 1);
        return mixRgb(mixRgb(K.cream, K.orange, 0.35 + 0.4 * Math.sin(Math.PI * u)), K.white, smooth(0.6, 1, s) * 0.5);
      },
    },
  );
}

/** Meral-V: V-shaped sclerite on the lateral distal merus; its open end articulates with the carpus. */
function meralVGeometry(pivot) {
  const path = (from, to, n = 10) => {
    const pts = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const x = from[0] + (to[0] - from[0]) * t;
      const th = from[1] + (to[1] - from[1]) * t;
      pts.push(surfacePoint(MERUS_RINGS, x, th, 0.16).sub(pivot));
    }
    return pts;
  };
  const col = () => K.orange;
  const bar1 = tubeAlong(path(MERAL_V.apex, MERAL_V.dorsalEnd), (t) => 0.3 + 0.12 * t, { radial: 6, color: col });
  const bar2 = tubeAlong(path(MERAL_V.apex, MERAL_V.ventralEnd), (t) => 0.3 + 0.16 * t, { radial: 6, color: col });
  const p = new THREE.Vector3();
  const web = sheet(
    (u, v, out) => {
      const x = MERAL_V.apex[0] + (MERAL_V.dorsalEnd[0] - MERAL_V.apex[0]) * u;
      const thA = MERAL_V.apex[1] + (MERAL_V.dorsalEnd[1] - MERAL_V.apex[1]) * u;
      const thB = MERAL_V.apex[1] + (MERAL_V.ventralEnd[1] - MERAL_V.apex[1]) * u;
      surfacePoint(MERUS_RINGS, x, thA + (thB - thA) * v, 0.1, p);
      out.copy(p).sub(pivot);
    },
    10,
    6,
    { flip: true, color: () => mixRgb(K.cream, K.orange, 0.3) },
  );
  return merge([bar1, bar2, web]);
}

function dactylGeometry() {
  const body = loft(DACTYL_RINGS, {
    radial: 22,
    color: (u, v, p, i, th) => {
      const heel = smooth(4.6, 2.2, p.x);
      let c = mixRgb(K.redDark, K.orange, heel * 0.85);
      // pale impact surface on the outer face of the heel
      c = mixRgb(c, K.pink, heel * smooth(0.1, 0.9, Math.sin(th)) * 0.85);
      c = mixRgb(c, K.red, (1 - heel) * 0.35);
      const n = vnoise(p.x * 1.2, p.y * 1.2, p.z * 1.2);
      return mixRgb(c, K.white, heel * smooth(0.68, 0.8, n) * 0.35);
    },
  });
  // two small, short teeth on the inner (occlusal) margin
  const teeth = [7.2, 9.6].map((x) => {
    const r = ringAt(DACTYL_RINGS, x);
    const y0 = r.y - r.b2 + 0.1;
    return tubeAlong([new THREE.Vector3(x - 0.2, y0, 0), new THREE.Vector3(x + 0.25, y0 - 0.75, 0)], (t) => 0.3 * (1 - t) + 0.03, { radial: 6, color: () => K.redDark });
  });
  return merge([body, ...teeth]);
}

/** Mineralised ventral bar running proximally from the base of the meral-V. */
function ventralBarGeometry() {
  const pts = [];
  for (let k = 0; k <= 10; k++) pts.push(surfacePoint(MERUS_RINGS, 2.5 + (12.4 - 2.5) * (k / 10), (-58 * Math.PI) / 180, 0.1));
  return tubeAlong(pts, (t) => 0.2 + 0.14 * t, { radial: 6, color: () => mixRgb(K.cream, K.orange, 0.55) });
}

export function buildRaptorial(ctx) {
  const { rig, mat, M, segs } = ctx;
  const out = {};
  const white = () => [1, 1, 1];
  for (const side of SIDES) {
    // --- basal article and ischium: short articles, body-aligned joint frames ---
    const coxa = limbSeg(rig, side, segs.carapace, {
      id: 'rap.coxa',
      at: [15.5, -4.9, 4.8],
      len: 4.6,
      jointType: 'universal',
      dofs: [
        { key: 'yaw', label: 'Lateral spread (abduction)', axis: [0, -1, 0], min: -15, max: 85 },
        { key: 'levate', label: 'Levation (lateral lift)', axis: [-1, 0, 0], min: -15, max: 50 },
      ],
    });
    const cv = [0.7, -4.2, 1.9];
    rig.part(coxa, 'bio', 'rap.coxa', M(along(article(4.9, [[0, 2.0, 2.0], [0.35, 2.25, 2.25], [0.75, 2.0, 2.0], [1, 1.75, 1.75]], { radial: 14, color: grad([[0, K.cream], [0.5, K.pink], [1, K.cream]]) }), [0, 0.2, 0], cv), mat.cuticle));

    const ep = ctx.epipod(M, mat);
    ep.position.set(0.2, -0.6, 0.9);
    rig.part(coxa, 'bio', 'mxp.epipod', ep, { index: 2 });

    const ischium = limbSeg(rig, side, coxa, {
      id: 'rap.ischium',
      at: cv,
      len: 3.3,
      dofs: [{ key: 'flex', label: 'Protraction / retraction', axis: 'z', min: -25, max: 25 }],
    });
    const iv = [3.0, 1.0, 0.5];
    const ischGeo = merge([
      along(article(3.6, [[0, 1.7, 1.8], [0.5, 1.8, 2.0], [1, 1.5, 1.7]], { radial: 14, color: grad([[0, K.cream], [1, K.orange]], { mottle: K.white, amount: 0.4 }) }), [-0.3, -0.1, 0], iv),
      // ventrally directed triangular lobe (family character of Odontodactylidae)
      tubeAlong([new THREE.Vector3(1.2, -0.9, 0.25), new THREE.Vector3(1.5, -2.2, 0.3), new THREE.Vector3(1.6, -3.1, 0.3)], (t) => 1.0 * (1 - t) ** 0.9 + 0.05, { radial: 8, color: () => K.cream }),
    ]);
    rig.part(ischium, 'bio', 'rap.ischium', M(ischGeo, mat.cuticle));

    // --- merus ---
    const elev = (52 * Math.PI) / 180;
    const yaw = (8 * Math.PI) / 180;
    const merus = limbSeg(rig, side, ischium, {
      id: 'rap.merus',
      at: iv,
      dir: [Math.cos(elev) * Math.cos(yaw), Math.sin(elev), Math.cos(elev) * Math.sin(yaw)],
      up: [-Math.sin(elev), Math.cos(elev), 0],
      len: RAP.merusJoint,
      dofs: [{ key: 'flex', label: 'Elevation of merus (ischio-meral hinge)', axis: 'z', min: -45, max: 55 }],
    });
    rig.part(merus, 'bio', 'rap.merus', M(merusGeometry(), mat.blotch));
    rig.part(merus, 'bio', 'rap.ventralBar', M(ventralBarGeometry(), mat.cuticle));

    // saddle: flexes (compresses) while the extensor loads the spring
    const saddleMesh = M(saddleGeometry(), mat.cuticleDS);
    const saddle = limbSeg(rig, side, merus, {
      id: 'rap.saddle',
      at: [SADDLE.x1, 0, 0],
      jointType: 'flexure',
      dofs: [{ key: 'load', label: 'Spring load', type: 'morph', unit: '%', min: 0, max: 100, rest: 0 }],
      onApply: (seg) => {
        const k = seg.q[0] / 100;
        // loading shortens the saddle along the limb axis and deepens its curvature
        seg.bio.scale.set(1 - 0.1 * k, 1 - 0.05 * k, 1 + 0.03 * k);
        seg.robot.scale.set(1 - 0.1 * k, 1 + 0.1 * k, 1);
      },
    });
    saddleMesh.geometry.translate(-SADDLE.x1, 0, 0);
    rig.part(saddle, 'bio', 'rap.saddle', saddleMesh);

    // meral-V: input link of the four-bar linkage (rotates proximally on loading)
    const pivot = surfacePoint(MERUS_RINGS, 12.4, (-58 * Math.PI) / 180, 0);
    const meralV = limbSeg(rig, side, merus, {
      id: 'rap.meralV',
      at: pivot.toArray(),
      // loading rotates the meral-V proximally by 9 +/- 5 deg (range 3-17; Patek et al. 2007)
      dofs: [{ key: 'rot', label: 'Meral-V rotation (loading +)', axis: 'z', min: -2, max: 17, src: 'lit' }],
    });
    rig.part(meralV, 'bio', 'rap.meralV', M(meralVGeometry(pivot), mat.cuticleDS));

    // --- carpus (strike joint) ---
    const carpus = limbSeg(rig, side, merus, {
      id: 'rap.carpus',
      at: [RAP.merusJoint, -1.2, 0],
      dir: [0, -1, 0],
      up: [1, 0, 0],
      len: RAP.carpus,
      dofs: [{ key: 'extend', label: 'Extension (strike)', axis: 'z', min: 0, max: 125, rest: 6 }],
    });
    rig.part(
      carpus,
      'bio',
      'rap.carpus',
      M(
        loft(
          [
            { x: -1.5, a: 1.5, b: 1.5, b2: 1.6 },
            { x: 0, a: 2.1, b: 2.2, b2: 2.3 },
            { x: 2.2, a: 2.15, b: 2.5, b2: 2.2 },
            { x: 3.6, a: 1.9, b: 2.3, b2: 1.7 },
            { x: 4.4, a: 1.2, b: 1.5, b2: 1.0 },
          ],
          { radial: 16, color: grad([[0, K.white], [0.6, K.orange], [1, K.white]], { mottle: K.orange, amount: 0.4, scale: 1.2 }) },
        ),
        mat.cuticle,
      ),
    );

    // --- propodus ---
    const propodus = limbSeg(rig, side, carpus, {
      id: 'rap.propodus',
      at: [RAP.carpus, 0, 0],
      dir: [0, -1, 0],
      up: [1, 0, 0],
      len: RAP.propodus,
      dofs: [{ key: 'flex', label: 'Carpo-propodal flexion', axis: 'z', min: -8, max: 20 }],
    });
    rig.part(
      propodus,
      'bio',
      'rap.propodus',
      M(
        article(RAP.propodus, [[-0.04, 1.2, 1.4, 1.4, 0.8], [0.05, 1.75, 2.05, 2.0, 0.8], [0.3, 1.95, 2.25, 2.1, 0.8], [0.75, 1.7, 2.0, 1.9, 0.8], [0.97, 1.5, 1.75, 1.7, 0.9], [1.03, 1.0, 1.2, 1.2, 1.0]], { radial: 20, color: white }),
        mat.blotch,
      ),
    );

    // --- dactyl with inflated heel (club) ---
    const dactyl = limbSeg(rig, side, propodus, {
      id: 'rap.dactyl',
      at: [RAP.propodus, 3.1, 0],
      dir: [-1, 0, 0],
      up: [0, 1, 0],
      len: RAP.dactyl,
      dofs: [{ key: 'open', label: 'Opening of dactyl', axis: 'z', min: 0, max: 150, rest: 3 }],
    });
    rig.part(dactyl, 'bio', 'rap.dactyl', M(dactylGeometry(), mat.cuticle));

    out[side] = { coxa, ischium, merus, saddle, meralV, carpus, propodus, dactyl };
  }
  return out;
}
