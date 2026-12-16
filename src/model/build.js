// Assembles the complete articulated model: one kinematic rig, two skins.
import * as THREE from 'three';
import { Rig } from '../core/rig.js';
import { makeBioMaterials } from './bio/materials.js';
import { buildTrunk, CL } from './trunk.js';
import { buildHead } from './head.js';
import { buildRaptorial } from './raptorial.js';
import { buildThoracopods, PEREIOPOD, epipod } from './thoracopods.js';
import { buildPleopods, buildUropods } from './abdomenLimbs.js';
import { buildRobotSkin } from './robot/skin.js';

export function buildModel(opts = {}) {
  const rig = new Rig();
  const mat = makeBioMaterials();
  const ctx = {
    rig,
    mat,
    M: (g, m) => new THREE.Mesh(g, m),
    segs: {},
    epipod,
  };
  Object.assign(ctx.segs, buildTrunk(ctx));
  ctx.head = buildHead(ctx);
  ctx.rap = buildRaptorial(ctx);
  ctx.thor = buildThoracopods(ctx);
  ctx.pleopods = buildPleopods(ctx);
  ctx.uropods = buildUropods(ctx);
  buildRobotSkin(ctx);
  rig.setSkin(opts.skin ?? 'bio');
  rig.rest();
  rig.applyAll();
  levelFeet(rig, ctx);
  return { rig, ctx, stanceHeight: stanceHeight(rig, ctx), dimensions: bodyDimensions(rig) };
}

/** Spans along the body axis (rig coordinates, rest pose) used for the blueprint's dimension lines. */
function bodyDimensions(rig) {
  rig.root.updateMatrixWorld(true);
  const box = (uid) => {
    const b = new THREE.Box3();
    for (const m of rig.components.get(uid).meshes) {
      m.geometry.computeBoundingBox();
      b.union(m.geometry.boundingBox.clone().applyMatrix4(m.matrixWorld));
    }
    return b;
  };
  const ox = rig.root.position.x;
  const front = box('bio:rostral').max.x - ox;
  const back = box('bio:telson').min.x - ox;
  return [
    { key: 'TL', name: 'Total length', x0: back, x1: front, mm: front - back },
    // carapace length is measured on the midline, excluding the rostral plate
    { key: 'CL', name: 'Carapace length', x0: 0, x1: CL, mm: CL },
  ];
}

/**
 * The three leg pairs point forwards, sideways and backwards, which leaves
 * their tips at slightly different heights. Trim each hip's resting levation
 * so that all six tips touch the ground in the rest pose.
 */
function levelFeet(rig, ctx) {
  const tip = new THREE.Vector3();
  const tipY = (leg) => {
    rig.applyAll();
    rig.root.updateMatrixWorld(true);
    tip.set(PEREIOPOD.w2, 0, 0);
    return leg.w2.joint.localToWorld(tip).y;
  };
  const legs = [1, 2, 3].map((n) => ctx.thor.per[n]);
  const target = Math.min(...legs.map((l) => tipY(l.R)));
  for (const l of legs) {
    const p1 = l.R.p1;
    const i = p1.dofIndex('levate');
    for (let k = 0; k < 8; k++) {
      const y = tipY(l.R);
      if (Math.abs(y - target) < 1e-4) break;
      const q0 = p1.q[i];
      p1.q[i] = q0 + 0.5;
      const slope = (tipY(l.R) - y) / 0.5;
      p1.q[i] = q0 - (y - target) / slope;
    }
    for (const side of ['R', 'L']) {
      l[side].p1.dofs[i].rest = p1.q[i];
      l[side].p1.q[i] = p1.q[i];
    }
  }
  rig.applyAll();
}

/** Height of the body frame above the ground when standing on the six walking-leg tips (rest pose). */
export function stanceHeight(rig, ctx) {
  rig.root.updateMatrixWorld(true);
  const tip = new THREE.Vector3();
  let minY = Infinity;
  for (const n of [1, 2, 3]) {
    for (const side of ['R', 'L']) {
      const w2 = ctx.thor.per[n][side].w2;
      tip.set(PEREIOPOD.w2, 0, 0);
      w2.joint.localToWorld(tip);
      minY = Math.min(minY, tip.y - rig.root.position.y);
    }
  }
  return -minY;
}
