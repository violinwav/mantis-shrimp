import '@fontsource/spectral/400.css';
import '@fontsource/spectral/400-italic.css';
import '@fontsource/spectral/600.css';
import '@fontsource/barlow-semi-condensed/400.css';
import '@fontsource/barlow-semi-condensed/500.css';
import '@fontsource/barlow-semi-condensed/600.css';
import './styles.css';
import { App, createHeadlessApp } from './app.js';
import { initUI } from './ui/ui.js';

const canvas = document.getElementById('view');
const q = new URLSearchParams(location.search);
const pick = (key, allowed) => (allowed.includes(q.get(key)) ? q.get(key) : undefined);
const initial = {
  skin: pick('skin', ['bio', 'robot']),
  render: pick('render', ['shaded', 'blueprint']),
  anim: pick('anim', ['idle', 'walk', 'swim', 'strike', 'threat', 'manual']),
  view: pick('view', ['iso', 'side', 'top', 'front', 'bottom']),
  playing: q.has('paused') ? false : undefined,
  speed: q.get('speed') ? Math.min(2, Math.max(0.1, Number(q.get('speed')) || 1)) : undefined,
  skeleton: q.has('skeleton') ? true : undefined,
  xray: q.has('xray') ? true : undefined,
};
for (const k of Object.keys(initial)) if (initial[k] === undefined) delete initial[k];

let app;
try {
  app = new App(canvas, initial);
} catch (err) {
  // No WebGL: the component list and the part details still work without the 3D view.
  console.error(err);
  const box = document.getElementById('webgl-error');
  box.hidden = false;
  box.textContent = 'The 3D view could not start because WebGL is not available in this browser. The component list and part details still work.';
  canvas.hidden = true;
  app = createHeadlessApp(canvas, initial);
}

initUI(app);
window.addEventListener('resize', () => app.resize());
if (typeof ResizeObserver === 'function') new ResizeObserver(() => app.resize()).observe(canvas.parentElement);

if (q.get('sel') && app.rig.components.has(q.get('sel'))) app.select(q.get('sel'), q.get('sub'));
if (q.has('t')) {
  app.set({ playing: false });
  app.seek(Number(q.get('t')) || 0);
}

// keep the address bar in step with the view so a state can be shared as a link
let urlTimer = 0;
app.on((s) => {
  clearTimeout(urlTimer);
  urlTimer = setTimeout(() => {
    const p = new URLSearchParams();
    if (s.skin !== 'bio') p.set('skin', s.skin);
    if (s.render !== 'shaded') p.set('render', s.render);
    if (s.anim !== 'idle') p.set('anim', s.anim);
    if (s.selected) p.set('sel', s.selected.uid);
    if (s.selected?.sub) p.set('sub', s.selected.sub);
    const str = p.toString();
    history.replaceState(null, '', str ? `?${str}` : location.pathname);
  }, 300);
});

app.start();
window.__app = app;
