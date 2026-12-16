// Evaluate an expression in the running app (debug helper).
// usage: node tools/probe.mjs <url> "<js expression>" [waitMs]
import puppeteer from 'puppeteer-core';
const [url, expr, wait = '900'] = process.argv.slice(2);
const browser = await puppeteer.launch({ executablePath: process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--enable-webgl', '--ignore-gpu-blocklist', '--use-angle=metal', '--window-size=1500,900'] });
const page = await browser.newPage();
await page.setViewport({ width: 1500, height: 900 });
page.on('console', (m) => ['error', 'warning'].includes(m.type()) && console.log(`[console.${m.type()}]`, m.text()));
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
await page.goto(url, { waitUntil: 'load' });
await page.waitForFunction('window.__app && window.__app.ready === true', { timeout: 30000 });
await new Promise((r) => setTimeout(r, Number(wait)));
console.log(JSON.stringify(await page.evaluate(expr), null, 1));
await browser.close();
