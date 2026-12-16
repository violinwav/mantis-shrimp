// Thoracopods other than the raptorial claw, and the mouthparts.
//
//  - Maxilliped 1 (thoracopod 1): long, slender grooming limb with a setal brush.
//  - Maxillipeds 3-5 (thoracopods 3-5): small subchelate limbs with an ovate
//    propodus and a sickle-shaped dactylus, used to handle food.
//    All maxillipeds have six articles and a lobate epipod, no exopod.
//  - Pereiopods 1-3 (thoracopods 6-8): walking legs. Three-article protopod
//    (second article elongated), a stout two-article ramus on which the animal
//    walks and a slender two-article ramus.
//  - Mouthparts: labrum, mandibles (with 3-article palp), maxillules, maxillae.
import * as THREE from 'three';
import { loft, article, blade, bladeOutline, fringe, tubeAlong, ellipsoid, along, rod, mixRgb, smooth, clamp, vnoise, merge } from '../core/geo.js';
import { K, grad } from './bio/paint.js';
import { TRUNK } from './trunk.js';
import { SIDES, limbSeg } from './util.js';

const D = Math.PI / 180;
const bend = (deg) => [Math.cos(deg * D), Math.sin(deg * D), 0];
const banded = (seed, a = K.red, b = K.white) => grad([[0, b], [0.18, a], [0.75, a], [0.9, b], [1, a]], { mottle: K.white, amount: 0.35, scale: 2.2, seed });

const tube = (len, r0, r1, color) => article(len, [[0, r0 * 0.7, r0 * 0.7], [0.1, r0, r0], [0.88, r1, r1], [0.97, r1 * 1.12, r1 * 1.12], [1, r1 * 0.6, r1 * 0.6]], { radial: 10, color });

/** Row of setae along one side of an article (in its XY plane, on the -Y side by default). */
function brush(len, t0, t1, length, side = -1, r = 0.5) {
  const n = 10;
  const pts = [];
  for (let i = 0; i <= n; i++) pts.push(new THREE.Vector3(len * (t0 + ((t1 - t0) * i) / n), side * r * 0.8, 0));
  return fringe(pts, () => new THREE.Vector3(0.25, side, 0).normalize(), length, { density: 2.4 });
}

export function epipod(M, mat) {
  const g = ellipsoid(0.95, 0.22, 0.6, { w: 10, h: 6, color: () => mixRgb(K.pink, K.cream, 0.5) });
  g.rotateX(0.5);
  g.translate(0.5, 0.3, 1.25);
  return M(g, mat.cuticle);
}

export const MXP1 = { coxa: 1.8, ischium: 2.6, merus: 8.5, carpus: 7.0, propodus: 4.6, dactyl: 1.2 };
export const MXP = { coxa: 1.6, ischium: 2.4, merus: 6.0, carpus: 2.6, propodus: 4.8, dactyl: 3.6 };
export const PEREIOPOD = { p1: 2.4, p2: 9.0, p3: 3.0, w1: 8.6, w2: 6.2, s1: 4.6, s2: 3.2 };

function buildMaxilliped1(ctx, side) {
  const { rig, mat, M, segs } = ctx;
  const L = MXP1;
  const coxa = limbSeg(rig, side, segs.carapace, {
    id: 'mxp1.coxa',
    at: [20.5, -5.3, 3.0],
    dir: [Math.cos(-60 * D), Math.sin(-60 * D), 0.12],
    len: L.coxa,
    jointType: 'universal',
    dofs: [
      { key: 'elevate', label: 'Elevation', axis: 'z', min: -30, max: 60 },
      { key: 'abduct', label: 'Abduction (lateral +)', axis: [0, -1, 0], min: -15, max: 45 },
    ],
  });
  rig.part(coxa, 'bio', 'mxp1.coxa', M(tube(L.coxa, 0.95, 0.85, grad([[0, K.cream], [1, K.pink]])), mat.cuticle));
  rig.part(coxa, 'bio', 'mxp.epipod', epipod(M, mat), { index: 1 });
  const isch = limbSeg(rig, side, coxa, { id: 'mxp1.ischium', at: [L.coxa, 0, 0], dir: bend(40), len: L.ischium, dofs: [{ key: 'flex', label: 'Flexion (dorsal +)', axis: 'z', min: -30, max: 40 }] });
  rig.part(isch, 'bio', 'mxp1.ischium', M(tube(L.ischium, 0.8, 0.72, banded(1)), mat.cuticle));
  const merus = limbSeg(rig, side, isch, { id: 'mxp1.merus', at: [L.ischium, 0, 0], dir: bend(30), len: L.merus, dofs: [{ key: 'flex', label: 'Flexion (dorsal +)', axis: 'z', min: -35, max: 60 }] });
  rig.part(merus, 'bio', 'mxp1.merus', M(tube(L.merus, 0.72, 0.6, banded(2)), mat.cuticle));
  const carpus = limbSeg(rig, side, merus, { id: 'mxp1.carpus', at: [L.merus, 0, 0], dir: bend(40), len: L.carpus, dofs: [{ key: 'flex', label: 'Flexion (dorsal +)', axis: 'z', min: -40, max: 100 }] });
  rig.part(carpus, 'bio', 'mxp1.carpus', M(tube(L.carpus, 0.6, 0.5, banded(3)), mat.cuticle));
  const prop = limbSeg(rig, side, carpus, { id: 'mxp1.propodus', at: [L.carpus, 0, 0], dir: bend(45), len: L.propodus, dofs: [{ key: 'flex', label: 'Flexion (dorsal +)', axis: 'z', min: -45, max: 80 }] });
  rig.part(prop, 'bio', 'mxp1.propodus', M(tube(L.propodus, 0.55, 0.45, banded(4)), mat.cuticle));
  // dense grooming brush on the propodus
  rig.part(prop, 'bio', 'mxp1.propodus', M(brush(L.propodus, 0.1, 1, 1.5, 1), mat.setaePale), { shadow: false, fringe: true });
  rig.part(prop, 'bio', 'mxp1.propodus', M(brush(L.propodus, 0.3, 1, 1.1, -1), mat.setaePale), { shadow: false, fringe: true });
  const dact = limbSeg(rig, side, prop, { id: 'mxp1.dactyl', at: [L.propodus, 0, 0], dir: bend(30), len: L.dactyl, dofs: [{ key: 'flex', label: 'Closing of minute claw', axis: 'z', min: -20, max: 70 }] });
  rig.part(dact, 'bio', 'mxp1.dactyl', M(article(L.dactyl, [[0, 0.4, 0.4], [0.5, 0.3, 0.3], [1, 0.05, 0.05]], { radial: 8, color: () => K.redDark }), mat.cuticle));
  return { coxa, isch, merus, carpus, prop, dact };
}

function buildMaxilliped(ctx, side, n, host, at, k) {
  const { rig, mat, M } = ctx;
  const L = Object.fromEntries(Object.entries(MXP).map(([key, v]) => [key, v * k]));
  const id = `mxp${n}`;
  const coxa = limbSeg(rig, side, host, {
    id: `${id}.coxa`,
    key: 'mxp.coxa',
    at,
    dir: [Math.cos(-70 * D), Math.sin(-70 * D), 0.2],
    len: L.coxa,
    jointType: 'universal',
    dofs: [
      { key: 'elevate', label: 'Elevation', axis: 'z', min: -35, max: 55 },
      { key: 'abduct', label: 'Abduction (lateral +)', axis: [0, -1, 0], min: -15, max: 50 },
    ],
  });
  rig.part(coxa, 'bio', 'mxp.coxa', M(tube(L.coxa, 1.0 * k, 0.9 * k, grad([[0, K.cream], [1, K.pink]])), mat.cuticle), { index: n });
  rig.part(coxa, 'bio', 'mxp.epipod', epipod(M, mat), { index: n });
  const isch = limbSeg(rig, side, coxa, { id: `${id}.ischium`, key: 'mxp.ischium', at: [L.coxa, 0, 0], dir: bend(35), len: L.ischium, dofs: [{ key: 'flex', label: 'Flexion (dorsal +)', axis: 'z', min: -30, max: 40 }] });
  rig.part(isch, 'bio', 'mxp.ischium', M(tube(L.ischium, 0.9 * k, 0.8 * k, banded(n)), mat.cuticle), { index: n });
  const merus = limbSeg(rig, side, isch, { id: `${id}.merus`, key: 'mxp.merus', at: [L.ischium, 0, 0], dir: bend(30), len: L.merus, dofs: [{ key: 'flex', label: 'Flexion (dorsal +)', axis: 'z', min: -35, max: 60 }] });
  rig.part(merus, 'bio', 'mxp.merus', M(tube(L.merus, 0.85 * k, 0.75 * k, banded(n + 3)), mat.cuticle), { index: n });
  const carpus = limbSeg(rig, side, merus, { id: `${id}.carpus`, key: 'mxp.carpus', at: [L.merus, 0, 0], dir: bend(40), len: L.carpus, dofs: [{ key: 'flex', label: 'Flexion (dorsal +)', axis: 'z', min: -40, max: 70 }] });
  rig.part(carpus, 'bio', 'mxp.carpus', M(tube(L.carpus, 0.8 * k, 0.85 * k, banded(n + 6)), mat.cuticle), { index: n });
  // ovate propodus, longer than broad, flattened in the plane of the limb
  const prop = limbSeg(rig, side, carpus, { id: `${id}.propodus`, key: 'mxp.propodus', at: [L.carpus, 0, 0], dir: bend(45), len: L.propodus, dofs: [{ key: 'flex', label: 'Flexion (dorsal +)', axis: 'z', min: -40, max: 70 }] });
  const propGeo = loft(
    [0, 0.12, 0.3, 0.5, 0.72, 0.9, 1].map((t) => {
      const w = Math.sin(Math.PI * clamp(0.1 + 0.85 * t)) ** 0.7;
      return { x: t * L.propodus, a: 0.85 * k * (0.5 + 0.5 * w), b: 1.65 * k * w + 0.25, b2: 1.35 * k * w + 0.25 };
    }),
    { radial: 16, color: grad([[0, K.white], [0.2, K.red], [0.85, K.red], [1, K.orange]], { mottle: K.white, amount: 0.3, scale: 1.8, seed: n }) },
  );
  rig.part(prop, 'bio', 'mxp.propodus', M(propGeo, mat.cuticle), { index: n });
  if (n === 5) rig.part(prop, 'bio', 'mxp.propodus', M(brush(L.propodus, 0.45, 1, 1.0, -1, 1.2 * k), mat.setaePale), { index: n, shadow: false, fringe: true });
  // sickle-shaped dactylus folding back against the propodus (subchela)
  const dact = limbSeg(rig, side, prop, {
    id: `${id}.dactyl`,
    key: 'mxp.dactyl',
    at: [L.propodus, -0.3 * k, 0],
    dir: bend(-155),
    up: [0, -1, 0],
    len: L.dactyl,
    dofs: [{ key: 'open', label: 'Opening of dactylus', axis: 'z', min: 0, max: 130, rest: 12 }],
  });
  const pts = [];
  for (let i = 0; i <= 8; i++) {
    const t = i / 8;
    pts.push(new THREE.Vector3(t * L.dactyl, -0.9 * k * Math.sin(Math.PI * t) * 0.6, 0));
  }
  rig.part(dact, 'bio', 'mxp.dactyl', M(tubeAlong(pts, (t) => 0.42 * k * (1 - t) ** 0.7 + 0.04, { radial: 7, color: (t) => mixRgb(K.red, K.redDark, t) }), mat.cuticle), { index: n });
  return { coxa, isch, merus, carpus, prop, dact };
}

function buildPereiopod(ctx, side, n, host, d) {
  const { rig, mat, M } = ctx;
  const L = PEREIOPOD;
  const id = `per${n}`;
  const red = (seed) => grad([[0, K.red], [0.85, K.red], [1, K.redDark]], { mottle: K.orange, amount: 0.3, scale: 1.6, seed });
  const restPromote = [24, 0, -24][n - 1];
  const p1 = limbSeg(rig, side, host, {
    id: `${id}.p1`,
    key: 'per.p1',
    at: [-d.len * 0.5, -d.b2 + 0.7, d.a * 0.7],
    dir: [0, -Math.sin(22 * D), Math.cos(22 * D)],
    up: [0, 1, 0],
    len: L.p1,
    jointType: 'universal',
    dofs: [
      { key: 'promote', label: 'Promotion (forward +) / remotion', axis: 'y', min: -50, max: 50, rest: restPromote },
      { key: 'levate', label: 'Levation (lift +) / depression', axis: 'z', min: -35, max: 50 },
    ],
  });
  rig.part(p1, 'bio', 'per.p1', M(tube(L.p1, 1.15, 1.0, grad([[0, K.cream], [1, K.red]])), mat.cuticle), { index: n });
  const p2 = limbSeg(rig, side, p1, { id: `${id}.p2`, key: 'per.p2', at: [L.p1, 0, 0], len: L.p2, dofs: [{ key: 'flex', label: 'Levation (lift +)', axis: 'z', min: -25, max: 35 }] });
  rig.part(p2, 'bio', 'per.p2', M(tube(L.p2, 0.95, 0.8, red(n)), mat.cuticle), { index: n });
  const p3 = limbSeg(rig, side, p2, { id: `${id}.p3`, key: 'per.p3', at: [L.p2, 0, 0], dir: bend(-18), len: L.p3, dofs: [{ key: 'flex', label: 'Flexion (lift +)', axis: 'z', min: -25, max: 35 }] });
  rig.part(p3, 'bio', 'per.p3', M(tube(L.p3, 0.82, 0.78, red(n + 3)), mat.cuticle), { index: n });
  // stout two-article ramus: the walking branch
  const w1 = limbSeg(rig, side, p3, { id: `${id}.w1`, key: 'per.w1', at: [L.p3, 0, 0], dir: bend(-28), len: L.w1, dofs: [{ key: 'flex', label: 'Knee extension (+) / flexion', axis: 'z', min: -55, max: 30 }] });
  rig.part(w1, 'bio', 'per.w1', M(tube(L.w1, 0.74, 0.6, red(n + 6)), mat.cuticle), { index: n });
  const w2 = limbSeg(rig, side, w1, { id: `${id}.w2`, key: 'per.w2', at: [L.w1, 0, 0], dir: bend(6), len: L.w2, dofs: [{ key: 'flex', label: 'Flexion of distal article', axis: 'z', min: -35, max: 35 }] });
  rig.part(w2, 'bio', 'per.w2', M(article(L.w2, [[0, 0.5, 0.5], [0.12, 0.6, 0.62], [0.7, 0.45, 0.5], [1, 0.12, 0.14]], { radial: 10, color: red(n + 9) }), mat.cuticle), { index: n });
  rig.part(w2, 'bio', 'per.w2', M(brush(L.w2, 0.15, 1, 1.3, -1, 0.45), mat.setaeDark), { index: n, shadow: false, fringe: true });
  rig.part(w2, 'bio', 'per.w2', M(brush(L.w2, 0.15, 1, 1.1, 1, 0.45), mat.setaeDark), { index: n, shadow: false, fringe: true });
  // slender, linear two-article ramus
  const s1 = limbSeg(rig, side, p3, { id: `${id}.s1`, key: 'per.s1', at: [L.p3 - 0.3, 0.45, -0.55], dir: [Math.cos(-12 * D), Math.sin(-12 * D), -0.16], len: L.s1, dofs: [{ key: 'flex', label: 'Swing', axis: 'z', min: -35, max: 35 }] });
  rig.part(s1, 'bio', 'per.s1', M(tube(L.s1, 0.36, 0.3, red(n + 12)), mat.cuticle), { index: n });
  const s2 = limbSeg(rig, side, s1, { id: `${id}.s2`, key: 'per.s2', at: [L.s1, 0, 0], dir: bend(-8), len: L.s2, dofs: [{ key: 'flex', label: 'Flexion', axis: 'z', min: -30, max: 30 }] });
  rig.part(s2, 'bio', 'per.s2', M(article(L.s2, [[0, 0.28, 0.28], [0.8, 0.22, 0.22], [1, 0.06, 0.06]], { radial: 8, color: red(n + 15) }), mat.cuticle), { index: n });
  return { p1, p2, p3, w1, w2, s1, s2 };
}

function buildMouthparts(ctx) {
  const { rig, mat, M, segs } = ctx;
  const c = segs.carapace;
  const pale = (u, v, p) => mixRgb(K.cream, K.pink, 0.3 + 0.4 * vnoise(p.x * 2, p.y * 2, p.z * 2));
  // labrum: lip-like lobe in front of the mouth
  const labrum = rig.seg({ id: 'labrum', key: 'labrum', parent: c, at: [24.4, -4.9, 0], dofs: [{ key: 'swing', label: 'Swing', axis: 'z', min: -12, max: 12 }] });
  const lg = ellipsoid(1.5, 0.75, 1.9, { w: 14, h: 10, color: (x, y, z) => mixRgb(K.cream, K.pink, 0.5 + 0.3 * y) });
  lg.translate(-0.6, -0.5, 0);
  rig.part(labrum, 'bio', 'labrum', M(lg, mat.cuticle));
  const out = { labrum };
  for (const side of SIDES) {
    // mandible with 3-article palp
    const md = limbSeg(rig, side, c, { id: 'md', key: 'mandible', at: [22.6, -5.5, 2.3], dofs: [{ key: 'gape', label: 'Abduction (gape +)', axis: [1, 0, 0], min: -6, max: 16 }] });
    const body = ellipsoid(1.6, 1.5, 1.25, { w: 14, h: 10, color: (x, y, z) => mixRgb(K.cream, K.orange, clamp(0.3 - z * 0.3)) });
    body.translate(0, -0.6, -0.6);
    const incisor = tubeAlong([new THREE.Vector3(0.2, -1.1, -1.2), new THREE.Vector3(0.3, -1.6, -1.9), new THREE.Vector3(0.3, -1.7, -2.25)], (t) => 0.55 * (1 - t) ** 0.8 + 0.05, { radial: 7, color: (t) => mixRgb(K.orange, [0.12, 0.06, 0.03], smooth(0.2, 0.8, t)) });
    rig.part(md, 'bio', 'mandible', M(merge([body, incisor]), mat.cuticle));
    const palp = merge(
      [
        [[0.9, -0.2, 0.3], [2.2, 0.0, 0.5]],
        [[2.2, 0.0, 0.5], [3.3, 0.35, 0.45]],
        [[3.3, 0.35, 0.45], [4.1, 0.85, 0.3]],
      ].map(([a, b], i) => along(rod(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) + 0.05, 0.3 - i * 0.05, 0.26 - i * 0.05, { radial: 6, color: () => (i % 2 ? K.white : K.red) }), a, b)),
    );
    rig.part(md, 'bio', 'mandible.palp', M(palp, mat.cuticle));
    // maxillule: coxa + basis, each with an endite
    const mx1 = limbSeg(rig, side, c, { id: 'mx1', key: 'maxillule', at: [21.0, -5.9, 1.7], dofs: [{ key: 'adduct', label: 'Adduction', axis: [1, 0, 0], min: -10, max: 14 }] });
    const m1 = merge([
      (() => { const g = ellipsoid(0.9, 0.35, 0.8, { w: 10, h: 6, color: pale }); g.translate(0.1, -0.2, -0.3); return g; })(),
      (() => { const g = ellipsoid(0.7, 0.3, 0.9, { w: 10, h: 6, color: pale }); g.translate(-0.5, -0.45, -0.9); return g; })(),
    ]);
    rig.part(mx1, 'bio', 'maxillule', M(m1, mat.cuticle));
    // maxilla: flat, four elements in a row
    const mx2 = limbSeg(rig, side, c, { id: 'mx2', key: 'maxilla', at: [19.6, -6.0, 2.1], dofs: [{ key: 'adduct', label: 'Adduction', axis: [1, 0, 0], min: -10, max: 14 }] });
    const m2 = merge(
      [0, 1, 2, 3].map((i) => {
        const g = ellipsoid(0.75 - i * 0.07, 0.22, 0.62 - i * 0.05, { w: 10, h: 6, color: pale });
        g.translate(-0.15 * i, -0.2 - 0.12 * i, -0.2 - 0.82 * i);
        return g;
      }),
    );
    rig.part(mx2, 'bio', 'maxilla', M(m2, mat.cuticle));
    out[side] = { md, mx1, mx2 };
  }
  return out;
}

export function buildThoracopods(ctx) {
  const { segs } = ctx;
  const out = { mxp1: {}, mxp: { 3: {}, 4: {}, 5: {} }, per: { 1: {}, 2: {}, 3: {} } };
  out.mouth = buildMouthparts(ctx);
  const th = (id) => TRUNK.find((d) => d.id === id);
  for (const side of SIDES) {
    out.mxp1[side] = buildMaxilliped1(ctx, side);
    out.mxp[3][side] = buildMaxilliped(ctx, side, 3, segs.carapace, [11.6, -5.9, 4.6], 1.0);
    out.mxp[4][side] = buildMaxilliped(ctx, side, 4, segs.carapace, [7.6, -6.0, 4.5], 0.92);
    out.mxp[5][side] = buildMaxilliped(ctx, side, 5, segs.th5, [-1.0, -5.3, 4.3], 0.82);
    out.per[1][side] = buildPereiopod(ctx, side, 1, segs.th6, th('th6'));
    out.per[2][side] = buildPereiopod(ctx, side, 2, segs.th7, th('th7'));
    out.per[3][side] = buildPereiopod(ctx, side, 3, segs.th8, th('th8'));
  }
  return out;
}
