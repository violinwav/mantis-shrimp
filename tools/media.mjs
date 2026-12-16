// Regenerates the README screenshots and animation GIFs in docs/media/.
// usage: node tools/media.mjs [baseUrl] [--only=name,name]
// Needs the dev server (npm run dev), Google Chrome and ffmpeg on the PATH.
import puppeteer from 'puppeteer-core';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const args = process.argv.slice(2);
const base = args.find((a) => !a.startsWith('--')) ?? 'http://localhost:5173/';
const only = args.find((a) => a.startsWith('--only='))?.slice(7).split(',');
const chrome = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const OUT = 'docs/media';
mkdirSync(OUT, { recursive: true });

// Stills. clip 'page' = whole UI, 'view' = the 3D viewport only (camera buttons hidden).
const STILLS = [
  { name: 'ui-bio', clip: 'page', query: '?view=iso&sel=bio:rap.dactyl@R&t=2' },
  { name: 'ui-robot', clip: 'page', query: '?skin=robot&view=iso&xray&sel=robot:r.rap.vlever@R&t=2' },
  { name: 'ui-blueprint', clip: 'page', query: '?render=blueprint&view=side&t=2' },
  { name: 'bio-iso', clip: 'view', query: '?view=iso&t=2' },
  { name: 'bio-threat', clip: 'view', query: '?anim=threat&view=front&t=2.5' },
  { name: 'bio-top', clip: 'view', query: '?view=top&t=2' },
  { name: 'robot-iso', clip: 'view', query: '?skin=robot&view=iso&t=2' },
  { name: 'robot-xray', clip: 'view', query: '?skin=robot&view=side&xray&t=2' },
  { name: 'blueprint-robot', clip: 'view', query: '?skin=robot&render=blueprint&view=side&t=2' },
  { name: 'blueprint-top', clip: 'view', query: '?render=blueprint&view=top&t=2' },
];

// Animations: frames are rendered at exact clip times, so every GIF is deterministic.
const GIFS = [
  { name: 'strike', query: '?anim=strike&view=side', t0: 0, dur: 4.91, fps: 20, focus: 'bio:rap.merus@R' },
  { name: 'swim', query: '?anim=swim&view=iso', t0: 1, dur: 2.5, fps: 20 },
  { name: 'walk', query: '?anim=walk&view=iso', t0: 1, dur: 3, fps: 20 },
  { name: 'threat', query: '?anim=threat&view=front', t0: 0, dur: 5.8, fps: 15 },
  { name: 'robot-strike', query: '?skin=robot&anim=strike&view=side', t0: 0, dur: 4.91, fps: 20, focus: 'robot:r.rap.frame@R' },
  { name: 'blueprint-swim', query: '?render=blueprint&anim=swim&view=side', t0: 1, dur: 2.5, fps: 20 },
];

const want = (n) => !only || only.includes(n);
const settle = (page) => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))));

const browser = await puppeteer.launch({
  executablePath: chrome,
  headless: true,
  args: ['--enable-webgl', '--ignore-gpu-blocklist', '--use-angle=metal', '--hide-scrollbars', '--window-size=1440,900'],
});

async function open(query, viewport, bare) {
  const page = await browser.newPage();
  await page.setViewport(viewport);
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]); // camera jumps, no tweens
  page.on('pageerror', (e) => console.log('[pageerror]', e.message));
  await page.goto(base + query, { waitUntil: 'load' });
  await page.waitForFunction('window.__app && window.__app.ready === true', { timeout: 30000 });
  await page.evaluate(() => document.fonts.ready);
  if (bare) await page.addStyleTag({ content: '.viewtools{display:none!important}' });
  return page;
}

const viewRect = (page) =>
  page.evaluate(() => {
    const r = document.getElementById('viewer').getBoundingClientRect();
    return { x: r.x, y: r.y, width: Math.floor(r.width), height: Math.floor(r.height) };
  });

try {
  for (const s of STILLS.filter((s) => want(s.name))) {
    const page = await open(s.query, { width: 1440, height: 900, deviceScaleFactor: 2 }, s.clip === 'view');
    await new Promise((r) => setTimeout(r, 600));
    await settle(page);
    const path = join(OUT, `${s.name}.webp`);
    const opts = { path, type: 'webp', quality: 90 };
    await page.screenshot(s.clip === 'view' ? { ...opts, clip: await viewRect(page) } : opts);
    console.log('saved', path);
    await page.close();
  }

  for (const g of GIFS.filter((g) => want(g.name))) {
    const page = await open(g.query, { width: 1440, height: 900, deviceScaleFactor: 1 }, true);
    await page.evaluate((uid) => {
      const app = window.__app;
      app.set({ playing: false });
      if (!uid) return;
      // close-up: frame the raptorial appendage and its target, slightly from the front
      app.seek(0);
      app.stage.focus(app.picker.bounds(uid).center, 30, true);
      app.stage.orbit(0.45, -0.12);
    }, g.focus ?? null);
    const clip = await viewRect(page);
    const dir = mkdtempSync(join(tmpdir(), 'mantis-'));
    const n = Math.round(g.dur * g.fps);
    for (let i = 0; i < n; i++) {
      await page.evaluate((t) => window.__app.seek(t), g.t0 + i / g.fps);
      await settle(page);
      await page.screenshot({ path: join(dir, `${String(i).padStart(4, '0')}.png`), clip });
    }
    await page.close();
    const path = join(OUT, `${g.name}.gif`);
    execFileSync('ffmpeg', [
      '-y', '-loglevel', 'error', '-framerate', String(g.fps), '-i', join(dir, '%04d.png'),
      '-vf', 'scale=640:-2:flags=lanczos,split[a][b];[a]palettegen=max_colors=128:stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle',
      '-loop', '0', path,
    ]);
    rmSync(dir, { recursive: true, force: true });
    console.log('saved', path, `(${n} frames)`);
  }
} finally {
  await browser.close();
}
