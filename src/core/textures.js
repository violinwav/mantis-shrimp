// Procedural canvas textures. All guarded so the model can be built headless
// (Node tests) where no DOM exists.
import * as THREE from 'three';

export const hasDOM = typeof document !== 'undefined';

/** Small deterministic PRNG so the model looks identical on every load. */
export function prng(seed = 1) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function finish(c, { repeat = true, srgb = true, aniso = 4 } = {}) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = aniso;
  return t;
}

/** Tileable value-noise greyscale (used as bump / roughness detail). */
export function noiseTexture(size = 256, octaves = 4, seed = 7) {
  if (!hasDOM) return null;
  const c = canvas(size, size);
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(size, size);
  const rnd = prng(seed);
  const grids = [];
  for (let o = 0; o < octaves; o++) {
    const n = 4 << o;
    const g = new Float32Array(n * n);
    for (let i = 0; i < g.length; i++) g[i] = rnd();
    grids.push({ n, g });
  }
  const sm = (t) => t * t * (3 - 2 * t);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let v = 0;
      let amp = 0.5;
      for (const { n, g } of grids) {
        const fx = (x / size) * n;
        const fy = (y / size) * n;
        const x0 = Math.floor(fx);
        const y0 = Math.floor(fy);
        const tx = sm(fx - x0);
        const ty = sm(fy - y0);
        const a = g[(y0 % n) * n + (x0 % n)];
        const b = g[(y0 % n) * n + ((x0 + 1) % n)];
        const cc = g[((y0 + 1) % n) * n + (x0 % n)];
        const d = g[((y0 + 1) % n) * n + ((x0 + 1) % n)];
        v += amp * (a + (b - a) * tx + (cc - a) * ty + (a - b - cc + d) * tx * ty);
        amp *= 0.5;
      }
      const k = Math.max(0, Math.min(255, Math.round(v * 255)));
      const i = (y * size + x) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = k;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return finish(c, { srgb: false });
}

/** Alpha strands for setal fringes: opaque hairs on a transparent ground. */
export function strandTexture(seed = 3) {
  if (!hasDOM) return null;
  const w = 256;
  const h = 128;
  const c = canvas(w, h);
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, w, h);
  const rnd = prng(seed);
  for (let i = 0; i < 46; i++) {
    const x = (i + 0.5) * (w / 46) + (rnd() - 0.5) * 2.5;
    const len = h * (0.72 + rnd() * 0.28);
    const lean = (rnd() - 0.5) * 7;
    const g = ctx.createLinearGradient(0, 0, 0, len);
    const shade = 200 + Math.round(rnd() * 55);
    g.addColorStop(0, `rgba(${shade},${shade},${shade},1)`);
    g.addColorStop(0.7, `rgba(${shade},${shade},${shade},0.95)`);
    g.addColorStop(1, `rgba(${shade},${shade},${shade},0)`);
    ctx.strokeStyle = g;
    ctx.lineWidth = 2.1 + rnd() * 1.1;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.quadraticCurveTo(x + lean * 0.4, len * 0.5, x + lean, len);
    ctx.stroke();
  }
  const t = finish(c, { srgb: true });
  t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}

/**
 * Carapace colour map. u (canvas x) runs posterior -> anterior, v (canvas y)
 * runs across the carapace from the left margin to the right margin.
 * Paints the olive ground colour and the reticulated "leopard" patches on the
 * anterolateral plates (dark polygons separated by white lines).
 */
export function carapaceTexture() {
  if (!hasDOM) return null;
  const W = 768;
  const H = 768;
  const c = canvas(W, H);
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(W, H);
  const rnd = prng(11);
  // jittered Voronoi sites
  const G = 15;
  const sites = [];
  for (let gy = 0; gy < G; gy++) {
    for (let gx = 0; gx < G; gx++) {
      sites.push([(gx + 0.2 + rnd() * 0.6) / G, (gy + 0.2 + rnd() * 0.6) / G]);
    }
  }
  const mixc = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const olive = [84, 102, 54];
  const oliveDark = [62, 78, 42];
  const brown = [92, 70, 34];
  const white = [236, 238, 226];
  const cell = [58, 62, 30];
  const sm = (a, b, x) => {
    const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
  for (let y = 0; y < H; y++) {
    const v = y / (H - 1);
    const s = Math.abs(v * 2 - 1); // 0 midline .. 1 lateral margin
    for (let x = 0; x < W; x++) {
      const u = x / (W - 1);
      // ground colour: olive, slightly browner towards the midline & front
      let col = mixc(olive, oliveDark, sm(0.2, 1.0, s) * 0.6);
      col = mixc(col, brown, sm(0.55, 1.0, u) * (1 - s) * 0.35);
      // patch mask: anterolateral plates
      const mask = sm(0.36, 0.5, s) * sm(0.34, 0.5, u) * (1 - sm(0.985, 1.0, u));
      if (mask > 0.001) {
        const gx = Math.floor(u * G);
        const gy = Math.floor(v * G);
        let d1 = 9;
        let d2 = 9;
        for (let oy = -1; oy <= 1; oy++) {
          for (let ox = -1; ox <= 1; ox++) {
            const ix = gx + ox;
            const iy = gy + oy;
            if (ix < 0 || iy < 0 || ix >= G || iy >= G) continue;
            const st = sites[iy * G + ix];
            const d = Math.hypot((u - st[0]) * 1.25, v - st[1]);
            if (d < d1) {
              d2 = d1;
              d1 = d;
            } else if (d < d2) d2 = d;
          }
        }
        const edge = d2 - d1; // 0 on cell borders
        const line = 1 - sm(0.006, 0.02, edge);
        let pc = mixc(cell, white, line);
        // cells fade to plain olive at the patch border
        pc = mixc(col, pc, mask);
        col = pc;
      }
      // large dark brown spots outlined in white on the posterolateral carapace
      for (const [su, ss, r] of [[0.19, 0.62, 0.075], [0.09, 0.84, 0.05]]) {
        const d = Math.hypot((u - su) / (r * 0.8), (s - ss) / r);
        col = mixc(col, white, sm(1.45, 1.2, d) * 0.95);
        col = mixc(col, [44, 30, 18], sm(1.08, 0.9, d));
      }
      const i = (y * W + x) * 4;
      img.data[i] = col[0];
      img.data[i + 1] = col[1];
      img.data[i + 2] = col[2];
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return finish(c, { repeat: false });
}

/** Mottled "leopard" blotches for raptorial propodus / merus (white ground, brown-orange blotches). */
export function blotchTexture(seed = 5, ground = [240, 232, 220], blotch = [176, 92, 40], blotch2 = [110, 120, 60]) {
  if (!hasDOM) return null;
  const S = 256;
  const c = canvas(S, S);
  const ctx = c.getContext('2d');
  ctx.fillStyle = `rgb(${ground.join(',')})`;
  ctx.fillRect(0, 0, S, S);
  const rnd = prng(seed);
  for (let i = 0; i < 34; i++) {
    const x = rnd() * S;
    const y = rnd() * S;
    const r = 9 + rnd() * 17;
    const col = rnd() < 0.7 ? blotch : blotch2;
    for (const [ox, oy] of [[0, 0], [S, 0], [-S, 0], [0, S], [0, -S]]) {
      ctx.fillStyle = `rgba(${col.join(',')},0.92)`;
      ctx.beginPath();
      ctx.ellipse(x + ox, y + oy, r, r * (0.6 + rnd() * 0.5), rnd() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(60,34,18,0.55)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }
  return finish(c, {});
}

/** Seabed sand: colour and bump maps. */
export function sandTextures() {
  if (!hasDOM) return {};
  const S = 512;
  const c = canvas(S, S);
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(S, S);
  const rnd = prng(23);
  for (let i = 0; i < S * S; i++) {
    const g = rnd();
    const speck = rnd() < 0.012 ? 60 : 0;
    const dark = rnd() < 0.02 ? -70 : 0;
    const base = 150 + g * 50 + speck + dark;
    img.data[i * 4] = base * 0.95;
    img.data[i * 4 + 1] = base * 0.9;
    img.data[i * 4 + 2] = base * 0.74;
    img.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const map = finish(c, {});
  const bump = noiseTexture(256, 5, 41);
  return { map, bump };
}
