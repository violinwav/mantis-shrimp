// Headless screenshot helper for visual checks.
// usage: node tools/shot.mjs <baseUrl> <out.png> "<query>" [<out2.png> "<query2>" ...] [--size=1400x900] [--eval="js"]
import puppeteer from 'puppeteer-core';

const args = process.argv.slice(2);
const flags = Object.fromEntries(args.filter((a) => a.startsWith('--')).map((a) => a.slice(2).split(/=(.*)/s).slice(0, 2)));
const rest = args.filter((a) => !a.startsWith('--'));
const base = rest.shift();
const [w, h] = (flags.size ?? '1400x900').split('x').map(Number);
const chrome = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

const browser = await puppeteer.launch({
  executablePath: chrome,
  headless: true,
  args: ['--enable-webgl', '--ignore-gpu-blocklist', '--use-angle=metal', '--hide-scrollbars', `--window-size=${w},${h}`],
});
let failed = false;
try {
  const page = await browser.newPage();
  await page.setViewport({ width: w, height: h, deviceScaleFactor: Number(flags.dpr ?? 1) });
  page.on('console', (m) => {
    const t = m.type();
    if (t === 'error' || t === 'warn' || flags.verbose) console.log(`[console.${t}]`, m.text());
  });
  page.on('pageerror', (e) => {
    failed = true;
    console.log('[pageerror]', e.message);
  });
  for (let i = 0; i < rest.length; i += 2) {
    const out = rest[i];
    const query = rest[i + 1] ?? '';
    await page.goto(base + query, { waitUntil: 'load' });
    await page.waitForFunction('window.__app && window.__app.ready === true', { timeout: 30000 });
    if (flags.eval) await page.evaluate(flags.eval);
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r, Number(new URLSearchParams(location.search).get('wait') ?? 500))))));
    await page.screenshot({ path: out });
    console.log('saved', out);
  }
} catch (e) {
  failed = true;
  console.log('[shot error]', e.message);
} finally {
  await browser.close();
}
process.exit(failed ? 1 : 0);
