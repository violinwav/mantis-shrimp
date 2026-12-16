// Turns rig components into display names, tree groups and catalogue lookups.
import { BIO } from './bio.js';
import { ROBOT_INFO, PARTS } from './robot.js';

const SIDE = { L: 'Left', R: 'Right' };
const fill = (s, comp) => s.replace('{n}', comp.index ?? '').replace('{m}', comp.index != null ? comp.index + 5 : '');
const lowerFirst = (s) => (/^[A-Z][a-z]/.test(s) ? s[0].toLowerCase() + s.slice(1) : s);

export function infoOf(comp) {
  return comp.skin === 'bio' ? BIO[comp.key] : ROBOT_INFO[comp.key];
}

/** "Left raptorial merus", "Right pleopod 3, exopod", "Eye servo 2 (left)" ... */
export function nameOf(comp, sub = null) {
  const info = infoOf(comp);
  let name = info ? fill(info.name, comp) : comp.key;
  if (sub && info?.sub?.[sub]) name = `${name}: ${lowerFirst(info.sub[sub].name)}`;
  return comp.side ? `${SIDE[comp.side]} ${lowerFirst(name)}` : name;
}

/** Formal anatomical term of a biological part. */
export function termOf(comp) {
  const info = infoOf(comp);
  return info?.term ? fill(info.term, comp) : '';
}

export function groupOf(comp) {
  const info = infoOf(comp);
  return (info?.group ?? ['Other']).map((g) => fill(g, comp));
}

/** Catalogue entries used by a robot component: [{ part, qty }]. */
export function partsOf(comp) {
  const info = ROBOT_INFO[comp.key];
  if (!info) return [];
  const id = typeof info.part === 'function' ? info.part(comp) : info.part;
  const out = [];
  if (id && PARTS[id]) out.push({ id, part: PARTS[id], qty: info.qty ?? 1 });
  for (const e of info.extra ?? []) out.push({ id: e.part, part: PARTS[e.part], qty: e.qty ?? 1 });
  return out;
}

const ORDER = {
  bio: ['Head', 'Mouthparts', 'Thorax', 'Raptorial appendages', 'Walking legs', 'Abdomen', 'Tail fan'],
  robot: ['Chassis and electronics', 'Head', 'Feeding and grooming arms', 'Raptorial arms', 'Walking legs', 'Trunk', 'Pleopods', 'Tail fan'],
};

/**
 * Tree of the components of one skin:
 * [{ label, children: [ { label, children } | { label, uid } ] }]
 */
export function buildTree(rig, skin) {
  const root = { label: 'root', children: [], map: new Map() };
  const keyOrder = Object.keys(skin === 'bio' ? BIO : ROBOT_INFO);
  for (const c of rig.components.values()) {
    if (c.skin !== skin || !infoOf(c)) continue;
    let node = root;
    for (const g of groupOf(c)) {
      if (!node.map.has(g)) {
        const child = { label: g, children: [], map: new Map() };
        node.map.set(g, child);
        node.children.push(child);
      }
      node = node.map.get(g);
    }
    node.children.push({ label: nameOf(c), uid: c.uid, sort: [c.index ?? 0, keyOrder.indexOf(c.key), c.side === 'R' ? 1 : 0] });
  }
  const order = ORDER[skin];
  const rank = (label) => (order.indexOf(label) < 0 ? 99 : order.indexOf(label));
  root.children.sort((a, b) => rank(a.label) - rank(b.label));
  const tidy = (n) => {
    const groups = n.children.filter((ch) => ch.children);
    const leaves = n.children.filter((ch) => !ch.children);
    leaves.sort((a, b) => a.sort[0] - b.sort[0] || a.sort[1] - b.sort[1] || a.sort[2] - b.sort[2]);
    leaves.forEach((l) => delete l.sort);
    n.children = [...groups, ...leaves];
    groups.forEach(tidy);
    delete n.map;
  };
  tidy(root);
  return root.children;
}

/** Bill of materials of the robot: catalogue part -> quantity and mass. */
export function billOfMaterials(rig) {
  const rows = new Map();
  for (const c of rig.components.values()) {
    if (c.skin !== 'robot') continue;
    for (const { id, part, qty } of partsOf(c)) {
      const r = rows.get(id) ?? { id, part, qty: 0 };
      r.qty += qty;
      rows.set(id, r);
    }
  }
  return [...rows.values()];
}
