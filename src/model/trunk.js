// Trunk: carapace (cephalothoracic shield), ventral cephalothorax, exposed
// thoracic somites 5-8, abdominal somites 1-6 and the telson.
//
// Reference specimen: adult Odontodactylus scyllarus, total length (TL, rostral
// plate apex to submedian telson teeth) ~138 mm, carapace length (CL) 31 mm.
// Proportions follow Manning's (1967) measurement table: CL/TL 0.22-0.26,
// abdominal somite 5 width ~1.0 CL, telson length ~0.76 CL and slightly wider
// than long. All lengths in millimetres.
// Body frame: +X anterior, +Y dorsal, +Z right. x = 0 is the posterior margin
// of the carapace; y = 0 is the level of the intersegmental hinge axes.
import * as THREE from 'three';
import { loft, sheet, pillow, tubeAlong, surfacePoint, rgb, mixRgb, smooth, clamp, lerp, vnoise, merge } from '../core/geo.js';
import { PAL } from './bio/materials.js';

export const CL = 31; // carapace length (median, excluding rostral plate)
export const TL = 138; // total length of the reference specimen

/**
 * Somites behind the carapace-covered thorax: length, half-width (posterior),
 * dorsal and ventral half-heights. Thoracic somite 5 is short and normally
 * concealed under the hind edge of the carapace; 6-8 are exposed.
 */
export const TRUNK = [
  { id: 'th5', len: 2.4, a: 10.2, b: 7.8, b2: 5.4, thoracic: true },
  { id: 'th6', len: 4.6, a: 11.9, b: 8.6, b2: 5.7, thoracic: true },
  { id: 'th7', len: 4.9, a: 12.9, b: 9.0, b2: 5.9, thoracic: true },
  { id: 'th8', len: 5.0, a: 13.6, b: 9.4, b2: 6.0, thoracic: true },
  { id: 'as1', len: 11.3, a: 14.2, b: 9.8, b2: 6.2 },
  { id: 'as2', len: 11.6, a: 14.7, b: 10.0, b2: 6.3 },
  { id: 'as3', len: 11.8, a: 15.1, b: 10.1, b2: 6.3 },
  { id: 'as4', len: 11.8, a: 15.4, b: 10.0, b2: 6.2, spine: true },
  { id: 'as5', len: 11.5, a: 15.5, b: 9.7, b2: 6.0, spine: true },
  { id: 'as6', len: 9.3, a: 13.6, b: 8.3, b2: 5.2 },
];
export const TELSON = { len: 23.5, halfW: 12.5 };

const C = {
  olive: rgb(PAL.olive),
  oliveLight: rgb(PAL.oliveLight),
  oliveDark: rgb(PAL.oliveDark),
  band: rgb(PAL.band),
  rim: rgb(PAL.rim),
  teal: rgb(PAL.teal),
  blue: rgb(PAL.blueBright),
  cream: rgb(PAL.cream),
  membrane: rgb(PAL.membrane),
  red: rgb(PAL.red),
  redDark: rgb(PAL.redDark),
  orange: rgb(PAL.orange),
  white: rgb(PAL.white),
  spine: rgb(PAL.spine),
};

/**
 * Colour of a tergite: olive-green ground with diffuse banding, a dark lateral
 * spot, a dark sub-marginal band and the orange-red posterior margin.
 */
function tergiteColor(len, opts = {}) {
  return (u, v, p, i, th) => {
    const t = clamp(-p.x / len); // 0 anterior .. 1 posterior margin
    const up = Math.sin(th); // +1 dorsal .. -1 ventral
    const n = vnoise(p.x * 0.55 + 31, p.y * 0.55, p.z * 0.55);
    let c = mixRgb(C.olive, C.oliveLight, clamp(0.05 + 0.4 * n + 0.12 * up));
    c = mixRgb(c, C.oliveDark, smooth(0.35, -0.25, up) * 0.55);
    // teal sheen low on the pleura
    c = mixRgb(c, C.teal, smooth(0.1, -0.35, up) * smooth(-0.95, -0.5, up) * 0.45);
    if (opts.lateralSpot) {
      const a = (t - 0.42) / 0.13;
      const b = (up - 0.16) / 0.17;
      c = mixRgb(c, C.band, Math.exp(-(a * a + b * b)) * 0.85);
    }
    if (opts.blueDash) {
      const dz = Math.abs(p.z) / 1.6;
      const dx = (t - 0.5) / 0.09;
      c = mixRgb(c, C.blue, Math.exp(-(dz * dz + dx * dx)) * 0.6 * smooth(0.6, 0.95, up));
    }
    c = mixRgb(c, C.band, smooth(0.74, 0.84, t) * (1 - smooth(0.93, 0.96, t)) * 0.9);
    c = mixRgb(c, C.rim, smooth(0.93, 0.965, t));
    // sternite (ventral) is pale
    c = mixRgb(c, C.cream, smooth(-0.55, -0.85, up) * 0.85);
    // the anterior articulating facet (normally hidden under the preceding tergite)
    if (p.x > 0) c = mixRgb(c, C.membrane, 0.55);
    return c;
  };
}

function somiteRings(d, prev, collar) {
  const a0 = prev.a;
  const b0 = prev.b;
  const L = d.len;
  const n = d.thoracic ? 2.15 : 2.3;
  const ring = (x, ka, kb, kb2 = kb) => ({ x, a: lerp(a0, d.a, clamp(-x / L)) * ka, b: lerp(b0, d.b, clamp(-x / L)) * kb, b2: lerp(prev.b2, d.b2, clamp(-x / L)) * kb2, n });
  return [
    ring(collar, 0.9, 0.88, 0.9),
    ring(collar * 0.5, 0.93, 0.9, 0.93),
    ring(0, 0.955, 0.93, 0.96),
    ring(-0.1 * L, 0.985, 0.975, 0.99),
    ring(-0.3 * L, 1.0, 1.0),
    ring(-0.62 * L, 1.004, 1.004),
    ring(-0.9 * L, 1.006, 1.006),
    ring(-1.0 * L, 1.006, 1.004, 0.98),
    { ...ring(-1.0 * L, 0.92, 0.9, 0.9), x: -L + 0.25 },
  ].reverse(); // loft frames assume rings ordered towards +X
}

function somiteGeometry(d, prev, collar) {
  const L = d.len;
  const rings = somiteRings(d, prev, collar);
  const geos = [loft(rings, { radial: 28, color: tergiteColor(L, { blueDash: !d.thoracic && d.id !== 'as6', lateralSpot: !d.thoracic && d.id !== 'as6' }) })];
  const outer = rings.slice(1); // skip the inner closing ring
  const spineCol = (t) => mixRgb(C.oliveDark, C.spine, smooth(0.55, 1, t));
  if (d.spine) {
    // posterolateral spine of abdominal somites 4-5
    for (const sgn of [-1, 1]) {
      const th = sgn > 0 ? (-24 * Math.PI) / 180 : Math.PI + (24 * Math.PI) / 180;
      const p0 = surfacePoint(outer, -L * 0.82, th, -0.05);
      const p1 = surfacePoint(outer, -L, th, 0.05);
      const p2 = p1.clone().add(new THREE.Vector3(-1.5, -0.1, sgn * 0.25));
      geos.push(tubeAlong([p0, p1, p2], (t) => 0.5 * (1 - t) ** 0.8 + 0.04, { radial: 6, color: spineCol }));
    }
  }
  if (d.id === 'as6') {
    // armed submedian, intermediate and lateral carinae
    for (const deg of [12, 38, 63]) {
      for (const sgn of [-1, 1]) {
        const th = Math.PI / 2 + (sgn * deg * Math.PI) / 180;
        const pts = [];
        for (let k = 0; k <= 5; k++) pts.push(surfacePoint(outer, -L * (0.3 + 0.7 * (k / 5)), th, 0.12));
        const tip = pts[pts.length - 1].clone().add(new THREE.Vector3(-1.3, 0.15, 0));
        pts.push(tip);
        geos.push(tubeAlong(pts, (t) => 0.42 * Math.sin(Math.PI * Math.min(1, t * 1.15)) ** 0.5 * (1 - 0.75 * smooth(0.8, 1, t)) + 0.03, { radial: 6, color: spineCol }));
      }
    }
  }
  return merge(geos);
}

/** Carapace: an arched shield, open ventrally, covering the head and thoracic somites 1-4. */
function carapaceGeometry() {
  const phiM = (97 * Math.PI) / 180;
  const n = 2.5;
  const e = 2 / n;
  const w = (u) => lerp(13.6, 10.2, smooth(0.0, 1.0, u)) + 0.9 * Math.sin(u * Math.PI); // half width
  const yTop = (u) => lerp(9.5, 7.6, smooth(0.15, 1.0, u)) + 0.5 * Math.sin(u * Math.PI);
  const yMargin = (u) => lerp(-2.6, -0.4, smooth(0.45, 1.0, u)) - 1.4 * Math.sin(u * Math.PI);
  // hind margin slightly concave: x = 0 on the midline (so the median length is CL), lobes reaching a little further back
  const xPost = (s) => -1.0 * s * s + 1.7 * smooth(0.78, 1.0, Math.abs(s));
  const xAnt = (s) => CL - 1.7 * Math.abs(s) ** 2.2 - 2.4 * smooth(0.74, 1.0, Math.abs(s));
  return sheet(
    (u, v, out) => {
      const s = v * 2 - 1;
      const x = lerp(xPost(s), xAnt(s), u);
      const uu = clamp(x / CL);
      const phi = s * phiM;
      const sn = Math.sin(phi);
      const cs = Math.cos(phi);
      const H = yTop(uu) - yMargin(uu);
      const z = w(uu) * Math.sign(sn) * Math.abs(sn) ** e;
      let y = yMargin(uu) + H * Math.sign(cs) * Math.abs(cs) ** e;
      // gastric grooves: paired longitudinal furrows
      const g = (Math.abs(s) - 0.33) / 0.03;
      y -= 0.22 * Math.exp(-g * g);
      out.set(x, y, z);
    },
    44,
    56,
    { flip: true },
  );
}

/** Ventral body under the carapace (sternites of the cephalothorax, epistome region). */
function cephalothoraxGeometry() {
  const c = (u, v, p, i, th) => {
    const up = Math.sin(th);
    const n = vnoise(p.x * 0.4, p.y * 0.4, p.z * 0.4);
    let col = mixRgb(C.cream, rgb(PAL.pink), 0.25 + 0.3 * n);
    col = mixRgb(col, C.red, smooth(-0.2, -0.9, up) * 0.35);
    col = mixRgb(col, C.oliveDark, smooth(0.1, 0.7, up) * 0.9);
    return col;
  };
  return loft(
    [
      { x: -0.5, a: 9.6, b: 7.6, b2: 5.2, n: 2.2 },
      { x: 3, a: 10.4, b: 8.2, b2: 5.7, n: 2.2 },
      { x: 9, a: 10.4, b: 8.3, b2: 6.0, n: 2.2 },
      { x: 17, a: 9.2, b: 7.7, b2: 5.9, n: 2.2 },
      { x: 24, a: 7.6, b: 6.6, b2: 4.9, n: 2.2 },
      { x: 29, a: 6.0, b: 5.6, b2: 3.5, n: 2.2 },
      { x: 31.2, a: 4.6, b: 4.4, b2: 2.2, n: 2.2 },
    ],
    { radial: 24, color: c },
  );
}

// --- Telson ----------------------------------------------------------------
const spike = (s, s0, w, h) => h * Math.max(0, 1 - Math.abs(s - s0) / w) ** 1.4;
/** Relative length of the telson outline at lateral position sa (0 midline .. 1 lateral edge). */
export function telsonOutline(sa) {
  const base = lerp(0.9, 0.62, smooth(0.0, 1.0, sa) ** 1.3);
  return (
    base +
    spike(sa, 0.075, 0.075, 0.16) + // submedian teeth, appressed either side of a V-shaped notch
    spike(sa, 0.34, 0.03, 0.03) + // two fixed intermediate denticles
    spike(sa, 0.4, 0.03, 0.03) +
    spike(sa, 0.52, 0.1, 0.13) + // intermediate tooth
    spike(sa, 0.655, 0.03, 0.03) + // fixed lateral denticle
    spike(sa, 0.79, 0.09, 0.1) // lateral tooth
  );
}
const telsonHalfW = (t) => TELSON.halfW * (0.94 + 0.1 * Math.sin(clamp(t / 0.7) * Math.PI) - 0.06 * t);
const TELSON_CARINAE = [
  [0, 0.05, 1.9], // median (ends in a posterior spine)
  [0.075, 0.03, 0.7], // double accessory median carinae
  [0.125, 0.03, 0.7],
  [0.2, 0.04, 0.8], // anterior submedian, running into the submedian carina
  [0.5, 0.045, 0.8], // intermediate
  [0.77, 0.04, 0.6], // lateral
  [0.92, 0.035, 0.5], // marginal
];

/**
 * Telson of O. scyllarus: slightly wider than long; median carina with a
 * posterior spine, flanked on each side by double accessory median carinae and
 * the submedian, intermediate, lateral and marginal carinae. Three pairs of
 * primary marginal teeth (submedian, intermediate, lateral), 2 intermediate
 * denticles, 1 lateral denticle and a row of small submedian denticles.
 */
function telsonGeometry() {
  const L0 = TELSON.len / telsonOutline(0.075); // so the submedian tooth apex is at TELSON.len
  const carina = (sa, s0, w) => Math.exp(-(((sa - s0) / w) ** 2));
  const top = (s, t) => {
    const sa = Math.abs(s);
    const dome = 4.6 * (1 - sa ** 2.4) * (1 - t ** 2.2) ** 0.8;
    const fade = Math.sin(clamp(t / 0.92) * Math.PI) ** 0.6;
    let ridges = 0;
    for (const [s0, w, h] of TELSON_CARINAE) ridges += h * carina(sa, s0, w) * fade * (s0 === 0 ? smooth(1.0, 0.78, t) : 1);
    return dome * 0.55 + ridges * (0.35 + 0.65 * (1 - sa ** 3));
  };
  const bottom = (s, t) => -1.5 * (1 - Math.abs(s) ** 2) * (1 - t ** 2);
  const edge = (s, t) => (1 - Math.abs(s) ** 6) * (1 - t ** 8) * smooth(0, 0.04, t);
  const P = (s, t, side, out) => {
    const x = -t * L0 * telsonOutline(Math.abs(s));
    const z = s * telsonHalfW(t);
    const k = edge(s, t);
    const y = side > 0 ? top(s, t) * k : bottom(s, t) * k;
    return out.set(x, y + 1.2 * (1 - t), z);
  };
  const plate = pillow((u, v, side, out) => P(v * 2 - 1, u, side, out), 34, 200, {
    flip: true,
    color: (u, v, p, side) => {
      const s = Math.abs(v * 2 - 1);
      const n = vnoise(p.x * 0.5, p.y * 0.5 + 9, p.z * 0.5);
      let c = mixRgb(C.olive, C.teal, 0.25 + 0.3 * n);
      let ridge = 0;
      for (const [s0, w] of TELSON_CARINAE) ridge += carina(s, s0, w * 0.9);
      c = mixRgb(c, C.oliveDark, clamp(ridge) * 0.7);
      c = mixRgb(c, C.redDark, smooth(0.72, 0.98, u) * 0.85);
      c = mixRgb(c, C.rim, smooth(0.9, 1.0, u) * 0.6);
      if (side < 0) c = mixRgb(c, C.cream, 0.6);
      return c;
    },
  });
  const extras = [];
  const tmp = new THREE.Vector3();
  const spineCol = (t) => mixRgb(C.redDark, C.spine, smooth(0.3, 1, t));
  // posterior spine of the median carina
  extras.push(tubeAlong([P(0, 0.7, 1, tmp).clone().add(new THREE.Vector3(0, 0.1, 0)), P(0, 0.76, 1, tmp).clone().add(new THREE.Vector3(0, 0.45, 0)), P(0, 0.76, 1, tmp).clone().add(new THREE.Vector3(-1.7, 0.75, 0))], (t) => 0.55 * (1 - t) ** 0.8 + 0.04, { radial: 6, color: spineCol }));
  // 12 small submedian denticles on each side, between the submedian tooth and the intermediate denticles
  for (const sgn of [-1, 1]) {
    for (let k = 0; k < 12; k++) {
      const sa = 0.155 + (0.15 * k) / 11;
      const a = P(sgn * sa, 1, 1, tmp).clone();
      const b = a.clone().add(new THREE.Vector3(-0.55, 0, 0));
      extras.push(tubeAlong([a.add(new THREE.Vector3(0.25, 0, 0)), b], (t) => 0.17 * (1 - t) + 0.02, { radial: 4, color: spineCol }));
    }
  }
  return merge([plate, ...extras]);
}

export function buildTrunk(ctx) {
  const { rig, mat, M } = ctx;

  // Free 'joint' that places the whole animal (used by animations for posture).
  const body = rig.seg({
    id: 'body',
    key: 'body',
    name: 'Whole body',
    at: [0, 0, 0],
    jointType: 'free',
    dofs: [
      { key: 'pitch', label: 'Body pitch (head up +)', axis: 'z', min: -45, max: 70 },
      { key: 'yaw', label: 'Body yaw', axis: 'y', min: -180, max: 180 },
      { key: 'roll', label: 'Body roll', axis: 'x', min: -35, max: 35 },
      { key: 'heave', label: 'Height above stance', type: 'morph', unit: 'mm', min: -20, max: 90 },
      { key: 'surge', label: 'Fore-aft shift', type: 'morph', unit: 'mm', min: -60, max: 60 },
    ],
    onApply: (seg) => seg.joint.position.set(seg.q[4], seg.q[3], 0),
  });
  const carapace = rig.seg({ id: 'carapace', key: 'carapace', name: 'Carapace', parent: body, at: [0, 0, 0], jointType: 'fixed' });
  rig.part(carapace, 'bio', 'carapace', M(carapaceGeometry(), mat.carapace));
  rig.part(carapace, 'bio', 'cephalothorax', M(cephalothoraxGeometry(), mat.cuticle));

  let parent = carapace;
  let prev = { a: 9.6, b: 7.6, b2: 5.2 };
  const segs = { body, carapace };
  for (const d of TRUNK) {
    const thor = !!d.thoracic;
    const seg = rig.seg({
      id: d.id,
      key: d.id,
      parent,
      // somite 5 lies under the carapace, so that somite 6 starts at the carapace's hind margin (x = 0)
      at: [parent === carapace ? TRUNK[0].len : -prev.len, 0, 0],
      len: d.len,
      jointType: 'hinge',
      dofs: thor
        ? [
            { key: 'flex', label: 'Flexion (ventral +)', axis: 'z', min: -8, max: 14 },
            { key: 'yaw', label: 'Lateral bend (right +)', axis: 'y', min: -5, max: 5 },
          ]
        : [
            { key: 'flex', label: 'Flexion (ventral +)', axis: 'z', min: -14, max: 40 },
            { key: 'yaw', label: 'Lateral bend (right +)', axis: 'y', min: -7, max: 7 },
          ],
    });
    const collar = thor ? 2.0 : 6.8;
    rig.part(seg, 'bio', d.id, M(somiteGeometry(d, prev, collar), mat.cuticle));
    segs[d.id] = seg;
    parent = seg;
    prev = d;
  }

  const telson = rig.seg({
    id: 'telson',
    key: 'telson',
    parent,
    at: [-prev.len, 0, 0],
    len: TELSON.len,
    jointType: 'hinge',
    dofs: [{ key: 'flex', label: 'Flexion (ventral +)', axis: 'z', min: -30, max: 45 }],
  });
  const tg = telsonGeometry();
  tg.translate(2.0, 0, 0);
  rig.part(telson, 'bio', 'telson', M(tg, mat.cuticle));
  segs.telson = telson;
  return segs;
}
