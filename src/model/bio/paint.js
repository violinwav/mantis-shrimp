// Vertex-colour painters for limb articles.
import { rgb, mixRgb, clamp, vnoise, smooth } from '../../core/geo.js';
import { PAL } from './materials.js';

export const K = Object.fromEntries(Object.entries(PAL).map(([k, v]) => [k, rgb(v)]));

/**
 * Gradient along the article (u = 0 proximal .. 1 distal) through colour stops
 * [[t, rgb], ...], with optional mottling.
 * o: { mottle: rgb, amount, scale, seed, belly: rgb (ventral tint), bellyAmt }
 */
export function grad(stops, o = {}) {
  const scale = o.scale ?? 0.9;
  const seed = o.seed ?? 0;
  return (u, v, p, i, th) => {
    let c = stops[stops.length - 1][1];
    if (u <= stops[0][0]) c = stops[0][1];
    else {
      for (let k = 0; k < stops.length - 1; k++) {
        const [t0, c0] = stops[k];
        const [t1, c1] = stops[k + 1];
        if (u <= t1) {
          c = mixRgb(c0, c1, clamp((u - t0) / (t1 - t0 || 1)));
          break;
        }
      }
    }
    if (o.mottle) {
      const n = vnoise(p.x * scale + seed, p.y * scale + 3.1, p.z * scale + 7.7);
      c = mixRgb(c, o.mottle, smooth(0.5, 0.72, n) * (o.amount ?? 0.6));
    }
    if (o.belly && th !== undefined) {
      c = mixRgb(c, o.belly, smooth(-0.2, -0.9, Math.sin(th)) * (o.bellyAmt ?? 0.6));
    }
    return c;
  };
}

/** One flat colour with light mottling. */
export function flat(c, o = {}) {
  return grad([[0, c], [1, c]], o);
}
