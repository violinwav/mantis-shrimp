// DOM user interface. Everything here goes through the App object; the 3D view
// is one of three equivalent ways to reach a part (canvas, tree, deep link).
import * as THREE from 'three';
import { nameOf, termOf, infoOf, partsOf, buildTree, billOfMaterials } from '../info/names.js';
import { SPECIES } from '../info/bio.js';
import { ROBOT, ROBOT_INFO, ROBOT_DRIVE } from '../info/robot.js';
import { SOURCES } from '../info/sources.js';

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === 'class') node.className = v;
    else if (k === 'text') node.textContent = v;
    else if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
    else node.setAttribute(k, v === true ? '' : v);
  }
  for (const c of children.flat(Infinity)) {
    if (c == null || c === false) continue;
    node.append(c.nodeType ? c : document.createTextNode(String(c)));
  }
  return node;
}

/** Append children, flattening arrays and skipping empty values. */
function put(parent, ...kids) {
  for (const c of kids.flat(Infinity)) {
    if (c == null || c === false) continue;
    parent.append(c.nodeType ? c : document.createTextNode(String(c)));
  }
  return parent;
}

const VIEW_NAMES = { iso: 'Isometric', side: 'Side', top: 'Top', front: 'Front', bottom: 'Bottom' };
const SKIN_NAMES = { bio: 'Biological', robot: 'Robotic' };
const degText = (v, unit) => {
  const n = Math.round(v);
  if (unit === 'deg') return `${n < 0 ? 'minus ' : ''}${Math.abs(n)} degrees`;
  if (unit === '%') return `${n} percent`;
  return `${n < 0 ? 'minus ' : ''}${Math.abs(n)} millimetres`;
};
const unitShort = (unit) => (unit === 'deg' ? '°' : unit === '%' ? ' %' : ' mm');

export function initUI(app) {
  const rig = app.rig;
  const live = $('#live');
  let liveTimer = 0;
  const announce = (msg) => {
    clearTimeout(liveTimer);
    live.textContent = '';
    liveTimer = setTimeout(() => (live.textContent = msg), 60);
  };

  // ================================================================= toolbar
  const animSel = $('#anim');
  for (const c of Object.values(app.clips)) animSel.append(el('option', { value: c.name, text: c.label }));
  animSel.addEventListener('change', () => {
    app.set({ anim: animSel.value });
    announce(animSel.value === 'manual' ? 'Manual pose: joint sliders enabled.' : `${app.clips[animSel.value].label} animation.`);
  });

  const counterpartIn = (comp, skin) => {
    // the matching part of the other model: same joint segment, preferring an explicit mapping
    const info = infoOf(comp);
    const same = [...rig.components.values()].filter((c) => c.skin === skin && c.seg === comp.seg);
    if (skin === 'bio' && info?.bio) {
      const hit = [...rig.components.values()].find((c) => c.skin === 'bio' && c.key === info.bio && c.side === comp.side && (c.index ?? null) === (comp.index ?? null));
      if (hit) return hit;
      const loose = [...rig.components.values()].find((c) => c.skin === 'bio' && c.key === info.bio && c.side === comp.side);
      if (loose) return loose;
    }
    if (skin === 'robot') {
      const mapped = [...rig.components.values()].find((c) => c.skin === 'robot' && ROBOT_INFO[c.key]?.bio === comp.key && c.side === comp.side && (c.index ?? null) === (comp.index ?? null));
      if (mapped) return mapped;
    }
    return same[0] ?? null;
  };

  const setSkin = (skin, selectUid = null) => {
    const cur = app.state.selected ? rig.components.get(app.state.selected.uid) : null;
    let next = selectUid ? rig.components.get(selectUid) : null;
    if (!next && cur && cur.skin !== skin) next = counterpartIn(cur, skin);
    app.set({ skin, selected: next ? { uid: next.uid, sub: null } : null, hovered: null });
    announce(`${SKIN_NAMES[skin]} model shown.${next ? ` ${nameOf(next)} selected.` : ''}`);
  };
  $$('input[name="skin"]').forEach((r) => r.addEventListener('change', () => r.checked && setSkin(r.value)));
  $$('input[name="render"]').forEach((r) =>
    r.addEventListener('change', () => {
      if (!r.checked) return;
      app.set({ render: r.value });
      announce(r.value === 'blueprint' ? 'Blueprint view: line drawing and skeleton, orthographic projection.' : 'Shaded view.');
    }),
  );

  const playBtn = $('#play');
  const togglePlay = () => {
    app.set({ playing: !app.state.playing }); // announced by the state listener
  };
  playBtn.addEventListener('click', togglePlay);

  const speed = $('#speed');
  speed.addEventListener('input', () => {
    const v = Number(speed.value);
    app.set({ speed: v });
    speed.setAttribute('aria-valuetext', `${v.toFixed(1)} times`);
    $('#speed-val').textContent = `${v.toFixed(1)}x`;
  });

  const setView = (name, say = false) => {
    app.state.view = name;
    app.stage?.setView(name, app.reducedMotion);
    syncTitleBlock();
    if (say) announce(`${VIEW_NAMES[name]} view.`);
  };
  $$('[data-view]').forEach((b) => b.addEventListener('click', () => setView(b.dataset.view, true)));

  const skelBtn = $('#skeleton');
  const xrayBtn = $('#xray');
  skelBtn.addEventListener('click', () => app.set({ skeleton: !app.state.skeleton }));
  xrayBtn.addEventListener('click', () => app.set({ xray: !app.state.xray }));

  // ==================================================================== tree
  const treeEl = $('#tree');
  const filter = $('#filter');
  const filterStatus = $('#filter-status');
  let items = []; // all treeitems in document order
  let leafByUid = new Map();

  const isShown = (li) => !li.closest('li[hidden], ul[role="group"][hidden]');
  const visibleItems = () => items.filter(isShown);
  /** Bring a row into view by scrolling the tree's own scroll container, never the page. */
  const revealRow = (row) => {
    const scroller = treeEl.scrollHeight > treeEl.clientHeight + 1 ? treeEl : $('#components');
    if (scroller.scrollHeight <= scroller.clientHeight + 1) return;
    const r = row.getBoundingClientRect();
    const c = scroller.getBoundingClientRect();
    if (r.top < c.top) scroller.scrollTop -= c.top - r.top + 6;
    else if (r.bottom > c.bottom) scroller.scrollTop += r.bottom - c.bottom + 6;
  };
  const setTab = (li) => {
    for (const it of items) it.tabIndex = -1;
    if (li) li.tabIndex = 0;
  };
  const setExpanded = (li, open) => {
    li.setAttribute('aria-expanded', String(open));
    const g = li.querySelector(':scope > ul[role="group"]');
    if (g) g.hidden = !open;
  };

  function renderTree() {
    treeEl.textContent = '';
    items = [];
    leafByUid = new Map();
    const count = (n) => (n.children ? n.children.reduce((a, c) => a + count(c), 0) : 1);
    const build = (nodes, level) =>
      nodes.map((n) => {
        if (n.children) {
          const group = el('ul', { role: 'group', hidden: true }, build(n.children, level + 1));
          const li = el('li', { role: 'treeitem', 'aria-expanded': 'false', 'aria-level': level, tabindex: -1 }, el('div', { class: 'row' }, el('span', { class: 'twisty', 'aria-hidden': 'true' }), el('span', { class: 'label', text: n.label }), el('span', { class: 'count', text: count(n), 'aria-hidden': 'true' })), group);
          return li;
        }
        const li = el('li', { role: 'treeitem', 'aria-selected': 'false', 'aria-level': level, tabindex: -1, 'data-uid': n.uid }, el('div', { class: 'row' }, el('span', { class: 'twisty', 'aria-hidden': 'true', style: 'visibility:hidden' }), el('span', { class: 'label', text: n.label })));
        leafByUid.set(n.uid, li);
        return li;
      });
    treeEl.append(...build(buildTree(rig, app.state.skin), 1));
    items = $$('[role="treeitem"]', treeEl);
    setTab(items[0]);
    applyFilter(false);
    syncTreeSelection(false);
  }

  function syncTreeSelection(scroll = true) {
    for (const li of leafByUid.values()) li.setAttribute('aria-selected', 'false');
    const uid = app.state.selected?.uid;
    const li = uid ? leafByUid.get(uid) : null;
    if (!li) return;
    li.setAttribute('aria-selected', 'true');
    for (let p = li.parentElement.closest('[role="treeitem"]'); p; p = p.parentElement.closest('[role="treeitem"]')) setExpanded(p, true);
    // the roving tab stop follows the selection (if it is visible), but focus itself is never moved
    if (!treeEl.contains(document.activeElement)) setTab(isShown(li) ? li : visibleItems()[0]);
    if (scroll && isShown(li)) revealRow(li.querySelector('.row'));
  }

  let filterTimer = 0;
  function applyFilter(report = true) {
    const q = filter.value.trim().toLowerCase();
    let shown = 0;
    for (const li of leafByUid.values()) {
      const hit = !q || li.textContent.toLowerCase().includes(q);
      li.hidden = !hit;
      if (hit) shown++;
    }
    // groups: hidden when empty; expanded while filtering
    for (const li of [...items].reverse()) {
      if (li.dataset.uid) continue;
      const any = $$(':scope > ul > li', li).some((c) => !c.hidden);
      li.hidden = !any;
      if (q && any) setExpanded(li, true);
    }
    if (!items.some((li) => li.tabIndex === 0 && isShown(li))) setTab(visibleItems()[0]);
    if (!report) filterStatus.textContent = q ? `${shown} of ${leafByUid.size} parts shown` : '';
    if (report) {
      clearTimeout(filterTimer);
      filterTimer = setTimeout(() => {
        const msg = q ? `${shown} of ${leafByUid.size} parts shown` : '';
        filterStatus.textContent = msg;
        announce(msg || 'Filter cleared, all parts shown.');
      }, 350);
    }
  }
  filter.addEventListener('input', () => applyFilter(true));

  const activate = (li) => {
    if (li.dataset.uid) {
      app.select(li.dataset.uid, null, { focus: true });
      setTab(li);
    } else setExpanded(li, li.getAttribute('aria-expanded') !== 'true');
  };
  treeEl.addEventListener('click', (e) => {
    const li = e.target.closest('[role="treeitem"]');
    if (!li) return;
    setTab(li);
    li.focus();
    activate(li);
  });
  let typeahead = '';
  let typeTimer = 0;
  treeEl.addEventListener('keydown', (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return; // leave browser shortcuts (e.g. Alt+Left) alone
    const li = e.target.closest('[role="treeitem"]');
    if (!li) return;
    const vis = visibleItems();
    const i = vis.indexOf(li);
    const search = (ch) => {
      typeahead += ch;
      clearTimeout(typeTimer);
      typeTimer = setTimeout(() => (typeahead = ''), 700);
      // a longer buffer keeps refining from the current item; a single letter jumps to the next match
      const start = typeahead.length > 1 ? i : i + 1;
      const order = [...vis.slice(start), ...vis.slice(0, start)];
      go(order.find((t) => t.querySelector('.label').textContent.toLowerCase().startsWith(typeahead)));
    };
    const go = (t) => {
      if (!t) return;
      setTab(t);
      t.focus();
    };
    const isGroup = !li.dataset.uid;
    const open = li.getAttribute('aria-expanded') === 'true';
    switch (e.key) {
      case 'ArrowDown': go(vis[i + 1]); break;
      case 'ArrowUp': go(vis[i - 1]); break;
      case 'Home': go(vis[0]); break;
      case 'End': go(vis[vis.length - 1]); break;
      case 'ArrowRight':
        if (isGroup && !open) setExpanded(li, true);
        else if (isGroup) go(visibleItems()[i + 1]);
        break;
      case 'ArrowLeft':
        if (isGroup && open) setExpanded(li, false);
        else go(li.parentElement.closest('[role="treeitem"]'));
        break;
      case 'Enter':
        activate(li);
        break;
      case ' ':
        // most names start with "Left " or "Right ": while typing a name, Space is part of the search
        if (typeahead) search(' ');
        else activate(li);
        break;
      default:
        if (e.key.length === 1 && /\S/.test(e.key)) search(e.key.toLowerCase());
        else return;
    }
    e.preventDefault();
  });

  // ================================================================= details
  const body = $('#details-body');
  let sliderRefs = []; // { seg, i, input, out }
  let detailsUid = null;

  const refList = (ids) =>
    el(
      'ul',
      { class: 'refs' },
      ids
        .filter((id) => SOURCES[id])
        .map((id) => {
          const src = SOURCES[id];
          const short = (src.cite.match(/^.*?\(\d{4}\)/) ?? [src.cite.replace(/\.$/, '')])[0];
          return el('li', {}, src.cite, ' ', src.url ? el('a', { href: src.url, target: '_blank', rel: 'noopener' }, 'Open source', el('span', { class: 'vh', text: `: ${short} (opens in a new tab)` })) : null);
        }),
    );

  function jointSection(comp) {
    const seg = comp.seg;
    if (!seg || !seg.dofs.length || seg.id === 'body') return [];
    const robot = comp.skin === 'robot';
    const drive = ROBOT_DRIVE[seg.key] ?? {};
    const parentName = seg.parent && seg.parent.id !== 'body' ? seg.parent.id : null;
    const typeText = { hinge: 'Hinge joint', universal: 'Two-axis joint', ball: 'Three-axis joint', flexure: 'Elastic flexure' }[seg.jointType] ?? 'Joint';
    const rows = seg.dofs.map((d) =>
      el(
        'tr',
        {},
        el('th', { scope: 'row' }, d.label),
        el('td', { class: 'num' }, `${d.min}${unitShort(d.unit)} to ${d.max}${unitShort(d.unit)}`),
        el('td', {}, el('span', { class: 'tag', text: d.src === 'lit' ? 'published' : 'estimated' })),
        robot ? el('td', {}, drive[d.key] ?? 'see part') : null,
      ),
    );
    const table = el(
      'table',
      {},
      el('caption', {}, `${typeText} with ${seg.dofs.length} degree${seg.dofs.length > 1 ? 's' : ''} of freedom${parentName ? '' : ''}. Ranges tagged "estimated" are read from morphology, not measured.`),
      el('thead', {}, el('tr', {}, el('th', { scope: 'col' }, 'Movement'), el('th', { scope: 'col', class: 'num' }, 'Range'), el('th', { scope: 'col' }, 'Basis'), robot ? el('th', { scope: 'col' }, 'Robot drive') : null)),
      el('tbody', {}, rows),
    );
    sliderRefs = [];
    const sliders = el(
      'fieldset',
      { class: 'sliders' },
      el('legend', {}, `Articulate: ${nameOf(comp)}`),
      seg.dofs.map((d, i) => {
        const id = `dof-${i}`;
        const out = el('span', { class: 'num', text: `${Math.round(seg.q[i])}${unitShort(d.unit)}` });
        const input = el('input', { type: 'range', id, min: d.min, max: d.max, step: 1, value: Math.round(seg.q[i]), 'aria-valuetext': degText(seg.q[i], d.unit) });
        input.addEventListener('input', () => {
          const first = app.animator.name !== 'manual';
          app.animator.setManual(seg.id, i, Number(input.value));
          if (first) {
            app.set({ anim: 'manual' });
            announce('Manual pose: animation frozen, joint sliders enabled.');
            refreshSliders(true);
          }
          out.textContent = `${Math.round(seg.q[i])}${unitShort(d.unit)}`;
          input.setAttribute('aria-valuetext', degText(seg.q[i], d.unit));
        });
        sliderRefs.push({ seg, i, input, out, unit: d.unit });
        return el('div', { class: 'slider' }, el('label', { for: id }, d.label), input, out);
      }),
      el('button', {
        type: 'button',
        class: 'btn',
        text: 'Reset whole pose',
        onclick: () => {
          app.animator.resetManual();
          if (app.animator.name !== 'manual') app.set({ anim: 'manual' });
          refreshSliders(true);
          announce('Pose reset to rest.');
        },
      }),
    );
    return [el('h4', { class: 'sub', text: 'Joint' }), el('div', { class: 'tablewrap' }, table), sliders];
  }

  function refreshSliders(force = false) {
    for (const s of sliderRefs) {
      if (!force && document.activeElement === s.input) continue;
      const v = Math.round(s.seg.q[s.i]);
      if (Number(s.input.value) !== v) {
        s.input.value = v;
        s.input.setAttribute('aria-valuetext', degText(v, s.unit));
      }
      const t = `${v}${unitShort(s.unit)}`;
      if (s.out.textContent !== t) s.out.textContent = t;
    }
  }

  function renderDetails() {
    const sel = app.state.selected;
    const comp = sel ? rig.components.get(sel.uid) : null;
    const hadFocus = body.contains(document.activeElement);
    body.textContent = '';
    sliderRefs = [];
    detailsUid = comp?.uid ?? null;
    if (!comp) {
      const robot = app.state.skin === 'robot';
      put(body, 
        el('p', { class: 'empty' }, 'Select a part in the 3D view or in the component list to see what it is, how its joint moves and - for the robot - which component it is.'),
        el('h3', { text: robot ? ROBOT.name : SPECIES.name }),
        robot ? null : el('p', { class: 'term' }, el('i', { lang: 'la', text: SPECIES.latin }), ` ${SPECIES.authority}`),
        el('p', { class: 'prose', text: robot ? ROBOT.summary : `${SPECIES.taxonomy}. ${SPECIES.specimen}` }),
        robot ? el('ul', { class: 'plain' }, ROBOT.caveats.map((c) => el('li', { text: c }))) : null,
      );
      return;
    }
    const info = infoOf(comp);
    const robot = comp.skin === 'robot';
    const parts = robot ? partsOf(comp) : [];
    const kindText = { cots: 'Off-the-shelf component', custom: 'Own design', stock: 'Cut from stock material' }[info.kind];
    const other = counterpartIn(comp, robot ? 'bio' : 'robot');
    put(body, 
      el('h3', { text: nameOf(comp, sel.sub) }),
      robot ? el('p', { class: 'kind', text: kindText }) : el('p', { class: 'term', text: termOf(comp) }),
      el('p', { class: 'prose', text: info.text }),
      // sub-regions (eye hemispheres, midband) are always listed, so they do not depend on a pointer pick
      info.sub ? Object.values(info.sub).map((r) => el('p', { class: 'prose' }, el('strong', { text: `${r.name}. ` }), r.text)) : null,
      info.facts ? el('table', {}, el('caption', { text: 'Key figures' }), el('tbody', {}, info.facts.map(([k, v]) => el('tr', {}, el('th', { scope: 'row', text: k }), el('td', { text: v }))))) : null,
      parts.map(({ part, qty }) => [
        el('h4', { class: 'sub', text: `${qty > 1 ? `${qty} x ` : ''}${part.name}` }),
        el('table', {}, el('caption', { text: part.maker ? `Maker: ${part.maker}` : '' }), el('tbody', {}, part.specs.map(([k, v]) => el('tr', {}, el('th', { scope: 'row', text: k }), el('td', { text: v }))))),
        part.url ? el('p', {}, el('a', { href: part.url, target: '_blank', rel: 'noopener' }, `Manufacturer data for ${part.name}`, el('span', { class: 'vh', text: ' (opens in a new tab)' }))) : null,
      ]),
      jointSection(comp),
      other
        ? [
            el('h4', { class: 'sub', text: robot ? 'Biological counterpart' : 'Robot implementation' }),
            el('div', { class: 'chips' }, el('button', { type: 'button', class: 'btn', text: `Show ${nameOf(other).replace(/^(Left|Right) /, (m) => m.toLowerCase())}`, onclick: () => { setSkin(other.skin, other.uid); syncRadios(); } })),
          ]
        : null,
      info.refs?.length ? [el('h4', { class: 'sub', text: 'Sources' }), refList(info.refs)] : null,
    );
    if (hadFocus) $('#details').focus();
  }

  // ============================================================ canvas input
  const canvas = app.canvas;
  const tooltip = $('#tooltip');
  let down = null;
  let hoverPending = null;
  let tooltipDismissed = null;
  let swapTimer = 0;
  let swapUid;
  const cancelSwap = () => {
    clearTimeout(swapTimer);
    swapTimer = 0;
    swapUid = undefined;
  };
  /**
   * Set the hovered part. While a label is showing, a change is delayed ~300 ms
   * so the pointer can travel from the part onto its label without losing it.
   */
  const hover = (uid, sub, immediate = false) => {
    const cur = app.state.hovered;
    const next = uid ?? null;
    if ((cur?.uid ?? null) === next) return cancelSwap();
    const apply = () => {
      cancelSwap();
      app.set({ hovered: uid ? { uid, sub } : null });
      if (!uid) tooltipDismissed = null;
    };
    if (immediate || !cur || tooltip.hidden) return apply();
    if (swapTimer && swapUid === next) return;
    cancelSwap();
    swapUid = next;
    swapTimer = setTimeout(apply, 300);
  };
  if (app.picker) {
    canvas.addEventListener('pointerdown', (e) => {
      down = { x: e.clientX, y: e.clientY, t: performance.now() };
      hover(null, null, true);
    });
    canvas.addEventListener('pointermove', (e) => {
      if (e.buttons) return;
      hoverPending = { x: e.clientX, y: e.clientY };
    });
    canvas.addEventListener('pointerleave', (e) => {
      hoverPending = null;
      if (e.relatedTarget === tooltip) return; // moving onto the label keeps it open
      hover(null);
    });
    tooltip.addEventListener('pointerenter', () => {
      hoverPending = null;
      cancelSwap();
    });
    tooltip.addEventListener('pointerleave', (e) => {
      if (e.relatedTarget !== canvas) hover(null, null, true);
    });
    canvas.addEventListener('click', (e) => {
      // a click selects only if the pointer did not drag (dragging orbits the view)
      if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 5) return;
      const hit = app.picker.pick(e.clientX, e.clientY);
      if (hit) app.select(hit.uid, hit.sub);
      else app.select(null);
    });
    canvas.addEventListener('dblclick', (e) => {
      const hit = app.picker.pick(e.clientX, e.clientY);
      if (hit) app.focus(hit.uid);
    });
  }
  const camAction = (a) => {
    const st = app.stage;
    if (!st) return;
    const step = Math.PI / 18;
    if (a === 'left') st.orbit(-step, 0);
    else if (a === 'right') st.orbit(step, 0);
    else if (a === 'up') st.orbit(0, -step * 0.8);
    else if (a === 'down') st.orbit(0, step * 0.8);
    else if (a === 'in') st.zoom(1.18);
    else if (a === 'out') st.zoom(1 / 1.18);
    else if (a === 'panLeft') st.pan(0.06, 0);
    else if (a === 'panRight') st.pan(-0.06, 0);
    else if (a === 'panUp') st.pan(0, -0.06);
    else if (a === 'panDown') st.pan(0, 0.06);
    else if (a === 'reset') setView(app.state.view);
  };
  $$('[data-cam]').forEach((b) => {
    b.addEventListener('click', () => camAction(b.dataset.cam));
    if (b.hasAttribute('aria-label')) b.title = b.getAttribute('aria-label'); // same text for mouse users
  });
  canvas.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const st = app.stage;
    const k = e.key;
    if (k === 'ArrowLeft' || k === 'ArrowRight' || k === 'ArrowUp' || k === 'ArrowDown') {
      if (e.shiftKey) camAction({ ArrowLeft: 'panLeft', ArrowRight: 'panRight', ArrowUp: 'panUp', ArrowDown: 'panDown' }[k]);
      else camAction({ ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down' }[k]);
    } else if (k === '+' || k === '=') camAction('in');
    else if (k === '-' || k === '_') camAction('out');
    else if (k === 'Home') {
      camAction('reset');
      announce('View reset.');
    } else if (k >= '1' && k <= '5') setView(['iso', 'side', 'top', 'front', 'bottom'][Number(k) - 1], true);
    else if (k === ' ') togglePlay();
    else if (k === 'Escape') {
      if (app.state.hovered && !tooltip.hidden) {
        tooltipDismissed = app.state.hovered.uid;
        tooltip.hidden = true;
      } else if (app.state.selected) {
        app.select(null);
        announce('Selection cleared.');
      }
    } else return;
    e.preventDefault();
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && app.state.hovered && !tooltip.hidden && e.target !== canvas) {
      tooltipDismissed = app.state.hovered.uid;
      tooltip.hidden = true;
    }
  });

  // ================================================================== dialogs
  const bom = $('#bom');
  const about = $('#about');
  $$('dialog [data-close]').forEach((b) => b.addEventListener('click', () => b.closest('dialog').close()));
  $('#open-bom').addEventListener('click', () => {
    const rows = billOfMaterials(rig);
    const cots = rows.filter((r) => r.part.url);
    const made = rows.filter((r) => !r.part.url);
    const servoMass = cots.reduce((a, r) => a + (r.part.name.startsWith('DYNAMIXEL') ? r.part.mass * r.qty : 0), 0);
    const servos = cots.reduce((a, r) => a + (r.part.name.startsWith('DYNAMIXEL') ? r.qty : 0), 0);
    const known = cots.reduce((a, r) => a + (r.part.mass ? r.part.mass * r.qty : 0), 0);
    const bb = $('#bom-body');
    bb.textContent = '';
    put(bb, 
      el('p', { class: 'prose', text: `${ROBOT.summary} Scale ${ROBOT.scale}:1, length ${ROBOT.length} mm, ${servos} servos (${(servoMass / 1000).toFixed(2)} kg of actuators).` }),
      el(
        'div',
        { class: 'tablewrap' },
        el(
          'table',
          {},
          el('caption', { text: 'Off-the-shelf components. Quantities are counted from the model; masses are manufacturer figures.' }),
          el('thead', {}, el('tr', {}, el('th', { scope: 'col', text: 'Component' }), el('th', { scope: 'col', text: 'Maker' }), el('th', { scope: 'col', class: 'num', text: 'Qty' }), el('th', { scope: 'col', class: 'num', text: 'Unit mass' }), el('th', { scope: 'col', class: 'num', text: 'Total mass' }), el('th', { scope: 'col', text: 'Data' }))),
          el(
            'tbody',
            {},
            cots.map((r) =>
              el('tr', {}, el('th', { scope: 'row', text: r.part.name }), el('td', { text: r.part.maker ?? '' }), el('td', { class: 'num', text: r.qty }), el('td', { class: 'num', text: r.part.mass ? `${r.part.mass} g` : 'not published' }), el('td', { class: 'num', text: r.part.mass ? `${Math.round(r.part.mass * r.qty)} g` : '' }), el('td', {}, el('a', { href: r.part.url, target: '_blank', rel: 'noopener' }, `Data sheet: ${r.part.name}`, el('span', { class: 'vh', text: ' (opens in a new tab)' })))),
            ),
          ),
          el('tfoot', {}, el('tr', {}, el('th', { scope: 'row', text: 'Total of listed masses' }), el('td', {}), el('td', {}), el('td', {}), el('td', { class: 'num', text: `${(known / 1000).toFixed(2)} kg` }), el('td', { text: 'excludes structure and parts without published mass' }))),
        ),
      ),
      el('h3', { class: 'sub', text: 'Own-design and stock-material parts' }),
      el('ul', { class: 'plain' }, made.map((r) => el('li', { text: `${r.part.name}: ${r.qty} item${r.qty > 1 ? 's' : ''} in the model (${r.part.specs.map((s) => s.join(' ')).join('; ')})` }))),
      el('h3', { class: 'sub', text: 'Design limits' }),
      el('ul', { class: 'plain' }, ROBOT.caveats.map((c) => el('li', { text: c }))),
    );
    bom.showModal();
  });
  $('#open-about').addEventListener('click', () => {
    const ab = $('#about-body');
    ab.textContent = '';
    put(ab, 
      el('p', { class: 'prose' }, el('i', { lang: 'la', text: SPECIES.latin }), ` ${SPECIES.authority}, the ${SPECIES.name.toLowerCase()}. ${SPECIES.taxonomy}. ${SPECIES.specimen}`),
      el('h3', { class: 'sub', text: 'What is and is not exact' }),
      el(
        'ul',
        { class: 'plain' },
        [
          'Segment counts, appendage articles, proportions, telson and uropod armature and colour pattern follow the taxonomic literature listed below. Shapes are procedural reconstructions fitted to those descriptions and to field photographs, not a scan of a specimen.',
          'Strike kinematics (9 degree meral-V rotation, 2.7 ms strike, sweep before impact), eye movement ranges, antennule flicking and the pleopod stroke (amplitude, 15 % phase lag, tail-to-head wave, folding rami) use published measurements.',
          'Joint ranges marked "estimated" have no published measurement and are read from morphology. The walking gait is illustrative: stomatopod gait has not been quantified.',
          'Mouthparts are simplified, and sex-specific structures (male petasma and penes) are not modelled.',
          'The robot is a concept design: its kinematics match the animal, component data are manufacturer figures, but loads, packaging and sealing are not validated.',
        ].map((t) => el('li', { text: t })),
      ),
      el('h3', { class: 'sub', text: 'Sources' }),
      refList(Object.keys(SOURCES)),
    );
    about.showModal();
  });

  // =============================================================== state sync
  const syncRadios = () => {
    $$('input[name="skin"]').forEach((r) => (r.checked = r.value === app.state.skin));
    $$('input[name="render"]').forEach((r) => (r.checked = r.value === app.state.render));
  };
  function syncTitleBlock() {
    const bp = app.state.render === 'blueprint';
    $('#titleblock').hidden = !bp;
    if (!bp) return;
    const robot = app.state.skin === 'robot';
    $('#tb-title').textContent = robot ? 'Robotic twin of O. scyllarus' : 'Odontodactylus scyllarus';
    $('#tb-scale').textContent = robot ? '5:1 (dimensions = grid x 5)' : '1:1';
    $('#tb-length').textContent = robot ? '690 mm' : '138 mm total, carapace 31 mm';
    $('#tb-view').textContent = `${VIEW_NAMES[app.state.view]}, orthographic`;
  }
  function syncControls() {
    const s = app.state;
    syncRadios();
    animSel.value = s.anim;
    playBtn.classList.toggle('paused', !s.playing);
    playBtn.querySelector('.txt').textContent = s.playing ? 'Pause animation' : 'Play animation';
    speed.value = s.speed;
    speed.setAttribute('aria-valuetext', `${Number(s.speed).toFixed(1)} times`);
    $('#speed-val').textContent = `${Number(s.speed).toFixed(1)}x`;
    const bp = s.render === 'blueprint';
    skelBtn.setAttribute('aria-pressed', String(bp || s.skeleton));
    skelBtn.disabled = bp || !app.stage;
    xrayBtn.setAttribute('aria-pressed', String(s.xray));
    xrayBtn.disabled = s.skin !== 'robot' || !app.stage;
    $('#viewer').style.background = bp ? '#0b3d91' : s.skin === 'bio' ? '#0c4a63' : '#dfe3e8';
    syncTitleBlock();
  }

  app.on((s, changed) => {
    if (changed.skin) renderTree();
    if (changed.selected) {
      syncTreeSelection();
      const comp = s.selected ? rig.components.get(s.selected.uid) : null;
      if (comp) announce(`${nameOf(comp, s.selected.sub)} selected.`);
      else announce('Selection cleared.');
    }
    if (changed.playing) announce(s.playing ? 'Animation playing.' : 'Animation paused.');
    if (changed.selected || changed.skin) renderDetails();
    syncControls();
  });

  // per-frame overlays: tooltip, HUD text, scale bar, slider read-back
  const statusLine = $('#status-line');
  const timescale = $('#timescale');
  const scaleLine = $('#scale-line');
  const scaleText = $('#scale-text');
  const sphere = new THREE.Sphere();
  const dimEls = (app.model.dimensions ?? []).map(() => $('#viewer').appendChild(el('div', { class: 'dim', hidden: true })));
  let acc = 1;
  app.onFrame = (dt) => {
    if (hoverPending && app.picker) {
      const hit = app.picker.pick(hoverPending.x, hoverPending.y);
      hover(hit?.uid ?? null, hit?.sub ?? null);
      hoverPending = null;
    }
    const hov = app.state.hovered;
    if (hov && hov.uid !== tooltipDismissed && app.picker) {
      const comp = rig.components.get(hov.uid);
      app.picker.bounds(hov.uid, sphere);
      const top = sphere.center.clone();
      top.y += sphere.radius * 0.6;
      const p = app.project(top);
      tooltip.hidden = !p.visible;
      tooltip.textContent = nameOf(comp, hov.sub);
      // keep the whole label inside the view (it is centred on its anchor)
      const half = tooltip.offsetWidth / 2;
      tooltip.style.left = `${Math.min(app.stage.width - 8 - half, Math.max(8 + half, p.x))}px`;
      tooltip.style.top = `${Math.max(tooltip.offsetHeight + 16, p.y)}px`;
    } else tooltip.hidden = true;

    // blueprint dimension labels follow their lines
    const bpOn = app.state.render === 'blueprint' && app.blueprint;
    dimEls.forEach((d, i) => {
      const dim = bpOn ? app.blueprint.dims[i] : null;
      const p = dim ? app.project(dim.world) : null;
      d.hidden = !p || !p.visible;
      if (!p) return;
      const span = app.model.dimensions[i];
      const mm = span.mm * (app.state.skin === 'robot' ? ROBOT.scale : 1);
      const t = `${span.name} ${Math.round(mm)} mm`;
      if (d.textContent !== t) d.textContent = t;
      d.style.left = `${p.x}px`;
      d.style.top = `${p.y}px`;
    });

    acc += dt;
    if (acc < 0.2) return;
    acc = 0;
    const st = app.animator.status;
    if (statusLine.textContent !== st) statusLine.textContent = st;
    const ts = app.animator.timeScaleLabel;
    timescale.hidden = !ts;
    if (ts && timescale.textContent !== ts) timescale.textContent = ts;
    if (app.blueprint) {
      const pxPerMm = app.blueprint._screenScale() / (app.blueprint.dpr || 1);
      const nice = [1, 2, 5, 10, 20, 50, 100].find((v) => v * pxPerMm >= 56) ?? 100;
      scaleLine.style.width = `${Math.round(nice * pxPerMm)}px`;
      const t = app.state.skin === 'robot' ? `${nice * ROBOT.scale} mm (robot, 5:1)` : `${nice} mm`;
      if (scaleText.textContent !== t) scaleText.textContent = t;
    }
    if (app.animator.name !== 'manual' && app.state.playing) refreshSliders();
  };

  if (!app.stage) {
    // WebGL unavailable: hide the view overlays and disable everything that only affects the 3D view
    for (const n of $$('.viewtools, #hud')) n.hidden = true;
    for (const n of $$('#render-group, #anim, #play, #speed, [data-view]')) n.disabled = true;
  }
  renderTree();
  renderDetails();
  syncControls();
  return { announce, renderTree, renderDetails };
}
