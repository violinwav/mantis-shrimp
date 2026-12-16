// Browser smoke test of the real app: picking, tree keyboard model, joint
// sliders, model/render switches, dialogs and canvas keyboard control.
// usage: node tools/e2e.mjs [baseUrl]   (needs the dev or preview server running)
import puppeteer from 'puppeteer-core';
import assert from 'node:assert/strict';

const base = process.argv[2] ?? 'http://127.0.0.1:5173/';
const browser = await puppeteer.launch({ executablePath: process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--enable-webgl', '--ignore-gpu-blocklist', '--use-angle=metal', '--window-size=1500,900'] });
const page = await browser.newPage();
await page.setViewport({ width: 1500, height: 900 });
const problems = [];
page.on('console', (m) => ['error', 'warning'].includes(m.type()) && problems.push(`[console.${m.type()}] ${m.text()}`));
page.on('pageerror', (e) => problems.push(`[pageerror] ${e.message}`));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const state = () => page.evaluate(() => ({ ...window.__app.state }));
const text = (sel) => page.$eval(sel, (e) => e.textContent.trim());
let step = 0;
const ok = (name) => console.log(`ok ${++step} - ${name}`);

try {
  await page.goto(`${base}?paused`, { waitUntil: 'load' });
  await page.waitForFunction('window.__app && window.__app.ready === true');
  await sleep(600);

  // 1. picking: click the middle of the carapace (projected from its world position)
  const pt = await page.evaluate(() => {
    const app = window.__app;
    const s = app.picker.bounds('bio:carapace');
    const p = app.project(s.center);
    const r = app.canvas.getBoundingClientRect();
    return { x: r.left + p.x, y: r.top + p.y };
  });
  await page.mouse.click(pt.x, pt.y);
  await sleep(200);
  let s = await state();
  assert.ok(s.selected, 'a canvas click selects a part');
  assert.match(await text('#details-body h3'), /\w+/);
  assert.match(await text('#live'), /selected\.$/);
  assert.equal(await page.$eval('#tree [aria-selected="true"]', (e) => e.dataset.uid), s.selected.uid);
  assert.notEqual(await page.evaluate(() => document.activeElement.id), 'details', 'selection does not move focus');
  ok(`canvas click selects "${await text('#details-body h3')}" and syncs tree, details and live region`);

  // 2. dragging must not select
  await page.evaluate(() => window.__app.select(null));
  await page.mouse.move(pt.x, pt.y);
  await page.mouse.down();
  await page.mouse.move(pt.x + 80, pt.y + 10, { steps: 5 });
  await page.mouse.up();
  await sleep(150);
  assert.equal((await state()).selected, null, 'a drag orbits instead of selecting');
  ok('dragging orbits the view without selecting');

  // 3. tree keyboard model
  await page.focus('#tree [role="treeitem"][tabindex="0"]');
  await page.keyboard.press('Home');
  await page.keyboard.press('ArrowRight'); // expand Head
  assert.equal(await page.evaluate(() => document.activeElement.getAttribute('aria-expanded')), 'true');
  await page.keyboard.press('ArrowRight'); // into first child
  await page.keyboard.press('ArrowRight'); // expand it
  await page.keyboard.press('ArrowDown');
  const label = await page.evaluate(() => document.activeElement.querySelector('.label').textContent);
  await page.keyboard.press('Enter');
  await sleep(150);
  s = await state();
  assert.ok(s.selected, 'Enter selects the focused tree item');
  assert.equal(await text('#details-body h3'), label);
  assert.equal(await page.evaluate(() => document.querySelectorAll('#tree [tabindex="0"]').length), 1, 'exactly one tab stop in the tree');
  await page.keyboard.press('ArrowLeft');
  assert.equal(await page.evaluate(() => document.activeElement.getAttribute('aria-expanded')), 'true', 'ArrowLeft on a leaf moves to its parent');
  await page.keyboard.press('ArrowLeft');
  assert.equal(await page.evaluate(() => document.activeElement.getAttribute('aria-expanded')), 'false', 'ArrowLeft collapses');
  ok(`tree: arrows expand, move and collapse; Enter selected "${label}"`);

  // 4. filter
  await page.type('#filter', 'dactyl');
  await sleep(500);
  assert.match(await text('#filter-status'), /^\d+ of \d+ parts shown$/);
  const shown = await page.evaluate(() => [...document.querySelectorAll('#tree [data-uid]')].filter((li) => !li.hidden).length);
  assert.ok(shown > 0 && shown < 20);
  await page.$eval('#filter', (e) => { e.value = ''; e.dispatchEvent(new Event('input')); });
  ok(`filter narrows the tree (${shown} parts match "dactyl")`);

  // 5. joint slider switches to manual pose and moves the joint
  await page.evaluate(() => window.__app.select('bio:rap.carpus@R'));
  await sleep(150);
  const before = await page.evaluate(() => window.__app.rig.get('rap.carpus.R').get('extend'));
  await page.focus('#details-body input[type="range"]');
  for (let i = 0; i < 12; i++) await page.keyboard.press('ArrowRight');
  await sleep(150);
  s = await state();
  const after = await page.evaluate(() => window.__app.rig.get('rap.carpus.R').get('extend'));
  assert.equal(s.anim, 'manual');
  assert.ok(after > before + 5, `carpus moved from ${before} to ${after}`);
  assert.match(await page.$eval('#details-body input[type="range"]', (e) => e.getAttribute('aria-valuetext')), /degrees$/);
  assert.equal(await page.$eval('#anim', (e) => e.value), 'manual');
  ok(`joint slider enters manual pose and moves the carpus (${before} -> ${after} deg)`);

  // 6. model switch keeps the counterpart selected
  await page.click('input[name="skin"][value="robot"]');
  await sleep(250);
  s = await state();
  assert.equal(s.skin, 'robot');
  assert.ok(s.selected?.uid.startsWith('robot:'), 'selection maps to the robot counterpart');
  assert.ok(await page.$('#details-body table'));
  ok(`switching to the robot selects the counterpart "${await text('#details-body h3')}"`);

  // 7. blueprint
  await page.click('input[name="render"][value="blueprint"]');
  await sleep(300);
  s = await state();
  assert.equal(s.render, 'blueprint');
  assert.equal(await page.$eval('#titleblock', (e) => e.hidden), false);
  assert.equal(await page.evaluate(() => window.__app.stage.camera.isOrthographicCamera), true);
  assert.equal(await page.$eval('#skeleton', (e) => e.getAttribute('aria-pressed')), 'true');
  ok('blueprint view: orthographic camera, title block and skeleton on');

  // 8. dialogs
  await page.click('#open-bom');
  await sleep(150);
  assert.equal(await page.$eval('#bom', (e) => e.open), true);
  const rows = await page.$$eval('#bom tbody tr', (r) => r.length);
  assert.ok(rows >= 12);
  assert.match(await text('#bom-body'), /65 servos/);
  await page.keyboard.press('Escape');
  await sleep(100);
  assert.equal(await page.$eval('#bom', (e) => e.open), false);
  assert.equal(await page.evaluate(() => document.activeElement.id), 'open-bom', 'focus returns to the opener');
  ok(`bill of materials dialog lists ${rows} off-the-shelf components and returns focus`);

  // 9. canvas keyboard control
  await page.click('input[name="render"][value="shaded"]');
  await page.focus('#view');
  const cam0 = await page.evaluate(() => window.__app.stage.camera.position.toArray());
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowLeft');
  const cam1 = await page.evaluate(() => window.__app.stage.camera.position.toArray());
  assert.ok(Math.hypot(cam0[0] - cam1[0], cam0[2] - cam1[2]) > 5, 'arrow keys orbit');
  await page.keyboard.press('2');
  await sleep(100);
  assert.equal((await state()).view, 'side');
  assert.match(await text('#live'), /Side view/);
  const playing = (await state()).playing;
  await page.keyboard.press('Space');
  assert.equal((await state()).playing, !playing, 'Space toggles play');
  await page.keyboard.press('Escape');
  assert.equal((await state()).selected, null, 'Escape clears the selection');
  await page.keyboard.press('Tab');
  assert.notEqual(await page.evaluate(() => document.activeElement.id), 'view', 'Tab leaves the canvas');
  ok('canvas keyboard: orbit, view presets, play/pause, Escape, Tab not trapped');

  // 9b. accessibility review items
  await page.evaluate(() => window.__app.set({ skin: 'bio', render: 'shaded', anim: 'idle', playing: false }));
  await sleep(200);
  const tgt0 = await page.evaluate(() => window.__app.stage.controls.target.toArray());
  await page.click('[data-cam="panLeft"]');
  const tgt1 = await page.evaluate(() => window.__app.stage.controls.target.toArray());
  assert.ok(Math.hypot(tgt0[0] - tgt1[0], tgt0[1] - tgt1[1], tgt0[2] - tgt1[2]) > 1, 'pan button moves the view without dragging');
  await page.evaluate(() => window.__app.select('bio:eye.cornea@R'));
  await sleep(150);
  const eyeText = await text('#details-body');
  for (const region of ['Dorsal hemisphere.', 'Midband.', 'Ventral hemisphere.']) assert.ok(eyeText.includes(region), `eye region text "${region}" is shown without a pointer pick`);
  await page.type('#filter', 'dactyl');
  await sleep(500);
  await page.evaluate(() => window.__app.select('bio:carapace')); // a part the filter hides
  await sleep(150);
  const stops = await page.evaluate(() => Array.from(document.querySelectorAll('#tree [tabindex="0"]')).map((li) => !li.closest('li[hidden], ul[hidden]')));
  assert.deepEqual(stops, [true], 'the tree keeps exactly one visible tab stop while filtered');
  await page.$eval('#filter', (e) => {
    e.value = '';
    e.dispatchEvent(new Event('input'));
  });
  await page.select('#anim', 'swim'); // while paused
  await sleep(400);
  assert.match(await text('#status-line'), /Metachronal/, 'changing the animation while paused updates pose and status');
  await page.evaluate(() => window.__app.select(null));
  await sleep(150);
  assert.match(await text('#live'), /Selection cleared/);
  const names = await page.$$eval('.viewtools button', (bs) => bs.map((b) => b.getAttribute('aria-label') ?? b.textContent.trim()));
  assert.equal(new Set(names).size, names.length, 'view buttons have unique names');
  ok('review items: pan buttons, eye regions without pointer, tree tab stop under filter, paused animation change, announcements');

  // 9c. narrow layout: overlays do not cover the canvas, nothing scrolls sideways
  await page.setViewport({ width: 360, height: 800 });
  await page.evaluate(() => window.__app.set({ render: 'blueprint' }));
  await sleep(400);
  const narrow = await page.evaluate(() => {
    const r = (sel) => document.querySelector(sel).getBoundingClientRect();
    const c = r('#view');
    const h = r('#hud');
    return { canvasBottom: c.bottom, hudTop: h.top, scrollW: document.documentElement.scrollWidth, innerW: window.innerWidth, canvasH: c.height };
  });
  assert.ok(narrow.hudTop >= narrow.canvasBottom - 1, 'status text sits below the canvas on narrow screens');
  assert.ok(narrow.scrollW <= narrow.innerW + 1, `no horizontal scrolling at 360 px (${narrow.scrollW} vs ${narrow.innerW})`);
  assert.ok(narrow.canvasH >= 300);
  await page.setViewport({ width: 1500, height: 900 });
  await page.evaluate(() => window.__app.set({ render: 'shaded' }));
  await sleep(300);
  ok('narrow layout: overlays below the view, no horizontal scroll at 360 px');

  // 10. every animation renders in both models and both render modes without errors
  for (const skin of ['bio', 'robot']) {
    for (const render of ['shaded', 'blueprint']) {
      for (const anim of ['idle', 'walk', 'swim', 'strike', 'threat']) {
        await page.evaluate((st) => { window.__app.set({ ...st, playing: true }); }, { skin, render, anim });
        await sleep(120);
      }
    }
  }
  ok('all animations render in both models and both render modes');

  assert.deepEqual(problems.filter((p) => !/iridescenceThickness/.test(p)), [], 'no console errors or warnings');
  ok('no console errors or warnings');
  console.log(`\n${step} checks passed`);
} catch (e) {
  console.log('FAILED:', e.message);
  if (problems.length) console.log(problems.join('\n'));
  process.exitCode = 1;
} finally {
  await browser.close();
}
