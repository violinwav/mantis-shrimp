// Abdominal appendages: five pairs of pleopods (swimmerets, bearing the gills)
// and the uropods, which with the telson form the tail fan.
import * as THREE from 'three';
import { loft, article, blade, bladeOutline, fringe, tubeAlong, rod, mixRgb, smooth, clamp, lerp, vnoise, merge, along } from '../core/geo.js';
import { K, grad } from './bio/paint.js';
import { TRUNK } from './trunk.js';
import { SIDES, limbSeg } from './util.js';

const PL_SCALE = [0.94, 1.0, 1.03, 1.0, 0.94];

function lamellaColor(halfW, zc, len, base, rimCol) {
  return (u, v, p) => {
    const edge = Math.min(halfW(u) - Math.abs(p.z - zc(u)), (1 - u) * len);
    const n = vnoise(p.x * 0.9, 2, p.z * 0.9);
    let c = mixRgb(base, K.redDark, 0.25 + 0.4 * n);
    c = mixRgb(c, rimCol, 1 - smooth(0.25, 0.75, edge));
    // suture between the two articles of the ramus
    c = mixRgb(c, K.redDark, Math.exp(-(((u - 0.56) / 0.02) ** 2)) * 0.6);
    return c;
  };
}

function ramus(len, w, lateral, base, rimCol) {
  const halfW = (t) => w * (0.42 * (1 - t) ** 2 + Math.sin(Math.PI * clamp(t) ** 0.9) ** 0.62);
  const zc = (t) => lateral * w * 0.18 * Math.sin(Math.PI * t * 0.8);
  const geo = blade(len, halfW, (t) => 0.3 * (1 - 0.55 * t), { n: 20, radial: 18, zc, color: lamellaColor(halfW, zc, len, base, rimCol) });
  const o = bladeOutline(len, halfW, { n: 26, t0: 0.12, t1: 1, zc });
  const fr = fringe(o.pts, o.out, (t) => 2.5 - 1.1 * Math.abs(t * 2 - 1) ** 2, { density: 1.5 });
  return { geo, fr, halfW, zc };
}

/** Gill: a tuft of branched tubular filaments on the anterior face of the pleopod exopod. */
function gillGeometry(k) {
  const tubes = [];
  const N = 11;
  for (let i = 0; i < N; i++) {
    const a = (i / (N - 1) - 0.5) * 1.5;
    const L = (3.6 + 1.2 * Math.cos(a * 1.4)) * k;
    const pts = [];
    for (let j = 0; j <= 6; j++) {
      const t = j / 6;
      pts.push(new THREE.Vector3(0.6 + Math.cos(a) * L * t, 0.35 + 0.9 * Math.sin(Math.PI * t) + 0.15 * Math.sin(t * 9 + i), Math.sin(a) * L * t));
    }
    tubes.push(tubeAlong(pts, (t) => 0.22 * (1 - 0.6 * t) * k, { radial: 5 }));
  }
  const g = merge(tubes);
  g.rotateY(Math.PI / 2); // the stem runs horizontally inwards (towards the endopod)
  g.translate(1.6 * k, 0, 0.6 * k);
  return g;
}

export function buildPleopods(ctx) {
  const { rig, mat, M, segs } = ctx;
  const out = [];
  const maroon = mixRgb(K.red, K.redDark, 0.5);
  TRUNK.filter((d) => /^as[1-5]$/.test(d.id)).forEach((d, i) => {
    const k = PL_SCALE[i];
    const n = i + 1;
    const pair = {};
    for (const side of SIDES) {
      // Rest = retracted: protopod ~35 deg to the body axis, lamellae shingled under the abdomen.
      // 'swing' is measured from there, so the stroke spans roughly -8 .. +108 deg
      // (protopod-to-body angle 27 .. 143 deg; Garayev & Murphy 2021, O. scyllarus).
      const proto = limbSeg(rig, side, segs[d.id], {
        id: `pl${n}.proto`,
        key: 'pl.proto',
        at: [-d.len * 0.28, -d.b2 + 0.9, 6.3],
        dir: [-0.819, -0.574, 0],
        up: [1, 0, 0],
        len: 7 * k,
        dofs: [{ key: 'swing', label: 'Protraction (stroke angle from retracted rest)', axis: 'z', min: -10, max: 110, src: 'lit' }],
      });
      const pw = (t) => 6.1 * k * (0.8 + 0.2 * Math.sin(Math.PI * t));
      rig.part(
        proto,
        'bio',
        'pl.proto',
        M(blade(7.2 * k, pw, 0.8, { n: 8, radial: 16, exp: 2.6, color: (u, v, p) => mixRgb(maroon, K.blueBright, 1 - smooth(0.2, 0.9, pw(u) - Math.abs(p.z))) }), mat.cuticle),
        { index: n },
      );

      const exo = limbSeg(rig, side, proto, {
        id: `pl${n}.exo`,
        key: 'pl.exo',
        at: [7 * k, 0.3, 2.6 * k],
        dir: [1, 0, 0.1],
        up: [0, 1, 0],
        len: 11.5 * k,
        dofs: [
          { key: 'fold', label: 'Fold back (recovery stroke)', axis: 'z', min: -15, max: 80, src: 'lit' },
          { key: 'spread', label: 'Spread', axis: [0, -1, 0], min: -15, max: 25 },
        ],
      });
      const re = ramus(11.5 * k, 4.5 * k, 1, maroon, K.blueBright);
      rig.part(exo, 'bio', 'pl.exo', M(re.geo, mat.lamella), { index: n });
      rig.part(exo, 'bio', 'pl.exo', M(re.fr, mat.setaeRed), { index: n, shadow: false, fringe: true });
      rig.part(exo, 'bio', 'pl.gill', M(gillGeometry(k * 1.35), mat.gill), { index: n });

      const endo = limbSeg(rig, side, proto, {
        id: `pl${n}.endo`,
        key: 'pl.endo',
        at: [7 * k, -0.3, -3.1 * k],
        dir: [1, 0, -0.06],
        up: [0, 1, 0],
        len: 10.5 * k,
        dofs: [
          { key: 'fold', label: 'Fold back (recovery stroke)', axis: 'z', min: -15, max: 80, src: 'lit' },
          { key: 'spread', label: 'Spread', axis: 'y', min: -15, max: 25 },
        ],
      });
      const rn = ramus(10.5 * k, 3.9 * k, -1, maroon, K.blueBright);
      rig.part(endo, 'bio', 'pl.endo', M(rn.geo, mat.lamella), { index: n });
      rig.part(endo, 'bio', 'pl.endo', M(rn.fr, mat.setaeRed), { index: n, shadow: false, fringe: true });
      // appendix interna: hooked rod on the medial margin that couples the left and right pleopods
      const ai = along(rod(2.1 * k, 0.3, 0.22, { radial: 6, color: () => K.cream }), [4.6 * k, 0, -3.4 * k], [5.0 * k, 0, -5.6 * k]);
      rig.part(endo, 'bio', 'pl.appendixInterna', M(ai, mat.cuticle), { index: n });
      pair[side] = { proto, exo, endo };
    }
    out.push(pair);
  });
  return out;
}

// Uropod: forked protopod (outer primary spine the longer), 2-segmented exopod
// whose proximal article is 1.4-1.9x the distal (Manning 1967) and carries
// 10-12 flattened movable spines, and an unsegmented ovate endopod ~3x as long
// as wide with two low dorsal carinae (Ahyong 2012).
export const URO = { proto: 6.2, exo1: 9.0, exo2: 5.3, endo: 9.4, spines: 11 };

export function buildUropods(ctx) {
  const { rig, mat, M, segs } = ctx;
  const d6 = TRUNK.find((d) => d.id === 'as6');
  const out = {};
  for (const side of SIDES) {
    const proto = limbSeg(rig, side, segs.as6, {
      id: 'uro.proto',
      at: [-d6.len * 0.74, -d6.b2 * 0.55, d6.a * 0.72],
      dir: [-0.82, -0.1, 0.56],
      up: [0, 1, 0],
      len: URO.proto,
      jointType: 'universal',
      dofs: [
        { key: 'spread', label: 'Abduction (fan spread)', axis: 'y', min: -28, max: 45 },
        { key: 'elevate', label: 'Elevation', axis: 'z', min: -30, max: 30 },
      ],
    });
    // local frame: X distal (postero-lateral), Y dorsal, Z postero-medial; exopod is on -Z, endopod on +Z
    rig.part(
      proto,
      'bio',
      'uro.proto',
      M(
        loft(
          [
            { x: -0.6, a: 1.4, b: 1.0 },
            { x: 1.0, a: 2.3, b: 1.5 },
            { x: 4.0, a: 2.7, b: 1.6 },
            { x: 6.2, a: 2.9, b: 1.3 },
            { x: 6.9, a: 2.0, b: 0.8 },
          ],
          { radial: 16, color: grad([[0, K.white], [0.6, K.cream], [1, K.teal]], { mottle: K.teal, amount: 0.3 }) },
        ),
        mat.cuticle,
      ),
    );
    // basal prolongation: flattened ventral fork, outer primary spine longer than the inner
    const spineCol = (u) => mixRgb(K.cream, K.red, smooth(0.2, 1, u));
    const prolong = merge([
      tubeAlong([new THREE.Vector3(4.6, -0.9, 0.0), new THREE.Vector3(8.4, -1.0, -0.3), new THREE.Vector3(12.6, -0.9, -0.6)], (t) => 1.0 * (1 - t) ** 0.8 + 0.05, { radial: 7, color: spineCol }),
      tubeAlong([new THREE.Vector3(4.6, -0.9, 0.8), new THREE.Vector3(7.4, -1.0, 1.1), new THREE.Vector3(10.0, -0.9, 1.3)], (t) => 0.8 * (1 - t) ** 0.8 + 0.05, { radial: 7, color: spineCol }),
    ]);
    prolong.scale(1, 0.55, 1);
    prolong.translate(0, -0.45, 0);
    rig.part(proto, 'bio', 'uro.prolongation', M(prolong, mat.cuticle));

    const exo1 = limbSeg(rig, side, proto, {
      id: 'uro.exo1',
      at: [URO.proto, 0.25, -1.5],
      dir: [1, 0, -0.26],
      up: [0, 1, 0],
      len: URO.exo1,
      dofs: [{ key: 'fan', label: 'Fan (lateral +)', axis: 'y', min: -18, max: 35 }],
    });
    const w1 = (t) => 1.55 + 0.45 * Math.sin(Math.PI * t);
    rig.part(exo1, 'bio', 'uro.exo1', M(blade(URO.exo1, w1, (t) => 0.75 - 0.2 * t, { n: 10, radial: 14, color: grad([[0, K.teal], [0.4, K.blue], [1, K.blueBright]], { mottle: K.white, amount: 0.2 }) }), mat.cuticle));
    // flattened movable spines along the outer margin, graded longer distally; the last tapers to a sharp point
    const spines = [];
    for (let i = 0; i < URO.spines; i++) {
      const t = 0.14 + (0.86 * i) / (URO.spines - 1);
      const L = lerp(1.2, 3.9, t ** 1.4);
      const x = t * URO.exo1;
      const z = -w1(t) + 0.15;
      spines.push(
        tubeAlong([new THREE.Vector3(x, 0, z), new THREE.Vector3(x + L * 0.55, 0, z - L * 0.4), new THREE.Vector3(x + L, 0, z - L * 0.58)], (s) => 0.36 * (1 - s) ** 0.7 + 0.03, {
          radial: 6,
          color: (s) => mixRgb(K.blueBright, K.red, smooth(0.1, 0.8, s)),
        }),
      );
    }
    // slender ventral spine on the distal margin of the proximal article
    spines.push(tubeAlong([new THREE.Vector3(URO.exo1 - 0.4, -0.7, 0.5), new THREE.Vector3(URO.exo1 + 1.6, -0.9, 0.6), new THREE.Vector3(URO.exo1 + 3.0, -0.8, 0.7)], (s) => 0.24 * (1 - s) + 0.03, { radial: 5, color: () => K.cream }));
    const spineGeo = merge(spines);
    spineGeo.scale(1, 0.5, 1);
    rig.part(exo1, 'bio', 'uro.spines', M(spineGeo, mat.cuticle));

    const exo2 = limbSeg(rig, side, exo1, {
      id: 'uro.exo2',
      at: [URO.exo1, 0, 0.2],
      dir: [1, 0, 0.1],
      up: [0, 1, 0],
      len: URO.exo2,
      dofs: [{ key: 'flex', label: 'Flexion of distal article', axis: 'y', min: -30, max: 30 }],
    });
    const w2 = (t) => 2.2 * Math.sin(Math.PI * clamp(t * 0.9 + 0.1) ** 0.85) ** 0.6;
    rig.part(
      exo2,
      'bio',
      'uro.exo2',
      M(
        blade(URO.exo2, w2, (t) => 0.4 * (1 - 0.5 * t), {
          n: 18,
          radial: 18,
          color: (u, v, p) => {
            const edge = Math.min(w2(u) - Math.abs(p.z), (1 - u) * URO.exo2);
            let c = mixRgb(K.blue, K.black, smooth(0.25, 0.8, u) * 0.6);
            c = mixRgb(c, K.blueBright, (1 - smooth(0.15, 0.6, edge)) * 0.95);
            return c;
          },
        }),
        mat.iridescent,
      ),
    );
    const o2 = bladeOutline(URO.exo2, w2, { n: 26, t0: 0.05, t1: 1 });
    rig.part(exo2, 'bio', 'uro.exo2', M(fringe(o2.pts, o2.out, (t) => 2.6 - 0.8 * Math.abs(t * 2 - 1) ** 2, { density: 1.5 }), mat.setaeRed), { shadow: false, fringe: true });

    const endo = limbSeg(rig, side, proto, {
      id: 'uro.endo',
      at: [URO.proto - 0.2, -0.1, 1.5],
      dir: [1, 0, 0.2],
      up: [0, 1, 0],
      len: URO.endo,
      dofs: [{ key: 'fan', label: 'Fan (medial +)', axis: [0, -1, 0], min: -20, max: 30 }],
    });
    const we = (t) => 1.6 * Math.sin(Math.PI * clamp(t * 0.94 + 0.06) ** 0.8) ** 0.6;
    const endoGeo = merge([
      blade(URO.endo, we, (t) => 0.42 * (1 - 0.5 * t), {
        n: 20,
        radial: 18,
        color: (u, v, p) => {
          const edge = Math.min(we(u) - Math.abs(p.z), (1 - u) * URO.endo);
          let c = mixRgb(K.blue, K.black, 0.62);
          c = mixRgb(c, K.blueBright, (1 - smooth(0.15, 0.5, edge)) * 0.95);
          return c;
        },
      }),
      // two low dorsal carinae
      ...[-0.45, 0.45].map((z) => tubeAlong([new THREE.Vector3(1.0, 0.3, z), new THREE.Vector3(4.5, 0.3, z * 1.3), new THREE.Vector3(8.0, 0.18, z)], () => 0.13, { radial: 5, color: () => K.blue })),
    ]);
    rig.part(endo, 'bio', 'uro.endo', M(endoGeo, mat.iridescent));
    const oe = bladeOutline(URO.endo, we, { n: 26, t0: 0.05, t1: 1 });
    rig.part(endo, 'bio', 'uro.endo', M(fringe(oe.pts, oe.out, (t) => 2.4 - 0.8 * Math.abs(t * 2 - 1) ** 2, { density: 1.5 }), mat.setaeRed), { shadow: false, fringe: true });

    out[side] = { proto, exo1, exo2, endo };
  }
  return out;
}
