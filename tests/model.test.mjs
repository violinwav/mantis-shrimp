// Invariant checks on the model: anatomy counts, published proportions, joint
// limits under every animation, metadata completeness and the robot parts list.
// Runs headless in Node: `npm test`.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { buildModel } from '../src/model/build.js';
import { Animator } from '../src/anim/animator.js';
import { makeClips, STRIKE, SWIM } from '../src/anim/clips.js';
import { eyeOverlay, antennuleOverlay } from '../src/anim/overlays.js';
import { CL, TELSON, TRUNK } from '../src/model/trunk.js';
import { A1, A2 } from '../src/model/head.js';
import { URO } from '../src/model/abdomenLimbs.js';
import { BIO } from '../src/info/bio.js';
import { ROBOT_INFO, ROBOT_DRIVE, PARTS } from '../src/info/robot.js';
import { SOURCES } from '../src/info/sources.js';
import { infoOf, nameOf, partsOf, buildTree, billOfMaterials } from '../src/info/names.js';
import { REAL, SCALE } from '../src/model/robot/parts.js';

const model = buildModel();
const { rig, ctx } = model;
const segIds = [...rig.segs.keys()];
const count = (re) => segIds.filter((id) => re.test(id)).length;

function animator() {
  const a = new Animator(model);
  const clips = makeClips(model);
  for (const c of Object.values(clips)) a.add(c);
  a.addOverlay(eyeOverlay(model)).addOverlay(antennuleOverlay(model));
  return { a, clips };
}

function worldBox(uid) {
  rig.root.updateMatrixWorld(true);
  const box = new THREE.Box3();
  for (const m of rig.components.get(uid).meshes) {
    m.geometry.computeBoundingBox();
    box.union(m.geometry.boundingBox.clone().applyMatrix4(m.matrixWorld));
  }
  return box;
}

test('tagmosis: 8 thoracic and 6 abdominal somites plus telson', () => {
  assert.deepEqual(TRUNK.filter((d) => d.thoracic).map((d) => d.id), ['th5', 'th6', 'th7', 'th8']);
  assert.deepEqual(TRUNK.filter((d) => !d.thoracic).map((d) => d.id), ['as1', 'as2', 'as3', 'as4', 'as5', 'as6']);
  assert.ok(rig.segs.has('telson'));
  // thoracic somites 1-4 lie under the carapace; five pairs of maxillipeds belong to somites 1-5
  for (const side of ['L', 'R']) {
    for (const limb of ['mxp1.coxa', 'rap.coxa', 'mxp3.coxa', 'mxp4.coxa', 'mxp5.coxa']) assert.ok(rig.segs.has(`${limb}.${side}`), `${limb}.${side}`);
  }
});

test('maxillipeds (thoracopods 1-5) have six articles each', () => {
  for (const side of ['L', 'R']) {
    assert.equal(count(new RegExp(`^mxp1\\.(coxa|ischium|merus|carpus|propodus|dactyl)\\.${side}$`)), 6);
    assert.equal(count(new RegExp(`^rap\\.(coxa|ischium|merus|carpus|propodus|dactyl)\\.${side}$`)), 6);
    for (const n of [3, 4, 5]) assert.equal(count(new RegExp(`^mxp${n}\\.(coxa|ischium|merus|carpus|propodus|dactyl)\\.${side}$`)), 6);
  }
});

test('pereiopods: 3 pairs, 3-article protopod, 2-article walking ramus, 2-article slender ramus', () => {
  for (const side of ['L', 'R']) {
    for (const n of [1, 2, 3]) {
      assert.equal(count(new RegExp(`^per${n}\\.p[123]\\.${side}$`)), 3);
      assert.equal(count(new RegExp(`^per${n}\\.w[12]\\.${side}$`)), 2);
      assert.equal(count(new RegExp(`^per${n}\\.s[12]\\.${side}$`)), 2);
    }
  }
  assert.equal(ctx.thor.per[1].R.p1.parent.id, 'th6');
  assert.equal(ctx.thor.per[3].R.p1.parent.id, 'th8');
});

test('head appendages: 3-article antennular peduncle with 3 flagella, biramous antenna, 3-axis eyes', () => {
  for (const side of ['L', 'R']) {
    assert.equal(count(new RegExp(`^a1\\.p[123]\\.${side}$`)), 3);
    assert.equal([...rig.flexMap.keys()].filter((k) => k.startsWith('a1.fl') && k.endsWith(`.${side}`)).length, 3);
    assert.ok(rig.segs.has(`a2.scale.${side}`) && rig.segs.has(`a2.endo2.${side}`));
    const eye = rig.get(`eye.${side}`);
    assert.deepEqual(eye.dofs.map((d) => d.key), ['yaw', 'pitch', 'roll']);
    for (const d of eye.dofs) assert.ok(d.max - d.min >= 90, 'each eye axis spans more than 90 degrees');
  }
});

test('abdomen: 5 pairs of biramous pleopods with gills, uropods with 2-article exopod', () => {
  assert.equal(ctx.pleopods.length, 5);
  for (let n = 1; n <= 5; n++) {
    for (const side of ['L', 'R']) {
      for (const part of ['proto', 'exo', 'endo']) assert.ok(rig.segs.has(`pl${n}.${part}.${side}`));
      assert.ok(rig.components.has(`bio:pl.gill@${side}#${n}`));
      assert.ok(rig.components.has(`bio:pl.appendixInterna@${side}#${n}`));
    }
  }
  for (const side of ['L', 'R']) for (const part of ['proto', 'exo1', 'exo2', 'endo']) assert.ok(rig.segs.has(`uro.${part}.${side}`));
  assert.ok(URO.spines >= 10 && URO.spines <= 12, 'movable spines on the uropod exopod');
});

test('proportions fall inside the published ranges for O. scyllarus', () => {
  rig.rest();
  rig.applyAll();
  const front = worldBox('bio:rostral').max.x;
  const back = worldBox('bio:telson').min.x;
  const TL = front - back;
  assert.ok(Math.abs(TL - 138) < 0.5, `total length ${TL.toFixed(1)} mm`);
  assert.ok(Math.abs(model.dimensions[0].mm - TL) < 1e-6 && model.dimensions[1].mm === CL, 'blueprint dimensions report the same lengths');
  // carapace length is the median length: hind margin at x = 0 on the midline, front margin at x = CL
  const cg0 = rig.components.get('bio:carapace').meshes[0].geometry.attributes.position;
  let x0 = Infinity;
  let x1 = -Infinity;
  for (let i = 0; i < cg0.count; i++) {
    if (Math.abs(cg0.getZ(i)) > 0.05) continue;
    x0 = Math.min(x0, cg0.getX(i));
    x1 = Math.max(x1, cg0.getX(i));
  }
  assert.ok(Math.abs(x1 - x0 - CL) < 0.05, `median carapace length ${(x1 - x0).toFixed(2)} mm`);
  const inRange = (v, a, b, what) => assert.ok(v >= a && v <= b, `${what} = ${v.toFixed(3)} not in ${a}-${b}`);
  inRange(CL / TL, 0.22, 0.26, 'carapace length / total length');
  const as5 = TRUNK.find((d) => d.id === 'as5');
  inRange((2 * as5.a) / CL, 0.93, 1.02, 'abdominal somite 5 width / CL');
  inRange(TELSON.len / CL, 0.7, 0.82, 'telson length / CL');
  inRange((2 * TELSON.halfW) / TELSON.len, 1.01, 1.16, 'telson width / length');
  inRange(A2.scale / CL, 0.77, 0.87, 'antennal scale / CL');
  inRange((A1.p1 + A1.p2 + A1.p3) / CL, 0.67, 0.87, 'antennular peduncle / CL');
  inRange(URO.exo1 / URO.exo2, 1.39, 1.89, 'uropod exopod proximal / distal article');
  const cg = rig.components.get('bio:eye.cornea@R').meshes[0].geometry;
  cg.computeBoundingBox();
  const size = cg.boundingBox.getSize(new THREE.Vector3());
  inRange(Math.min(size.x, size.y, size.z), 3.9, 5.5, 'cornea width (mm)');
  inRange(Math.max(size.x, size.y, size.z) / Math.min(size.x, size.y, size.z), 1.04, 1.22, 'cornea length / width');
});

test('geometry is finite and the two sides are mirror images', () => {
  for (const c of rig.components.values()) {
    for (const m of c.meshes) {
      const p = m.geometry.attributes.position.array;
      for (let i = 0; i < p.length; i++) assert.ok(Number.isFinite(p[i]), `NaN in ${c.uid}`);
    }
  }
  rig.rest();
  rig.applyAll();
  rig.root.updateMatrixWorld(true);
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  let pairs = 0;
  for (const [id, seg] of rig.segs) {
    if (seg.side !== 'R') continue;
    const left = rig.segs.get(id.replace(/\.R$/, '.L'));
    assert.ok(left, `no left counterpart of ${id}`);
    assert.deepEqual(left.dofs.map((d) => [d.key, d.min, d.max]), seg.dofs.map((d) => [d.key, d.min, d.max]));
    seg.joint.getWorldPosition(a);
    left.joint.getWorldPosition(b);
    assert.ok(Math.abs(a.x - b.x) < 1e-4 && Math.abs(a.y - b.y) < 1e-4 && Math.abs(a.z + b.z) < 1e-4, `${id} not mirrored`);
    pairs++;
  }
  assert.ok(pairs > 80);
});

test('joint limits are consistent and rest poses lie inside them', () => {
  for (const seg of rig.segs.values()) {
    for (const d of seg.dofs) {
      assert.ok(d.min < d.max, `${seg.id}.${d.key}`);
      assert.ok(d.rest >= d.min && d.rest <= d.max, `${seg.id}.${d.key} rest outside limits`);
    }
  }
});

test('every animation stays inside the joint limits and produces finite poses', () => {
  const { a, clips } = animator();
  for (const name of Object.keys(clips)) {
    rig.limitHits.clear();
    a.play(name, { immediate: true });
    a.seek(0);
    for (let i = 0; i < 60 * 12; i++) a.update(1 / 60);
    assert.deepEqual([...rig.limitHits], [], `${name} exceeded limits`);
    for (const seg of rig.segs.values()) for (const q of seg.q) assert.ok(Number.isFinite(q), `${name}: ${seg.id}`);
  }
});

test('animations are deterministic (same time, same pose)', () => {
  const { a } = animator();
  a.play('idle', { immediate: true });
  a.seek(3.21);
  const first = rig.snapshot();
  a.seek(3.21);
  for (const [id, q] of rig.snapshot()) assert.deepEqual([...q], [...first.get(id)], id);
});

test('standing: all six walking-leg tips rest on the ground', () => {
  rig.rest();
  rig.applyAll();
  rig.root.position.set(0, model.stanceHeight, 0);
  rig.root.updateMatrixWorld(true);
  const tip = new THREE.Vector3();
  for (const n of [1, 2, 3]) {
    for (const side of ['L', 'R']) {
      tip.set(ctx.thor.per[n][side].w2.len, 0, 0);
      ctx.thor.per[n][side].w2.joint.localToWorld(tip);
      assert.ok(Math.abs(tip.y) < 0.02, `leg ${n}${side} tip at y=${tip.y.toFixed(3)}`);
    }
  }
  // standing (idle) pose: the body pitch must not lift or bury the feet
  const { a } = animator();
  for (const [clip, t] of [['idle', 0.4], ['threat', 2.2], ['strike', 2.0]]) {
    a.play(clip, { immediate: true });
    a.seek(t);
    rig.root.updateMatrixWorld(true);
    for (const n of [1, 2, 3]) {
      if (clip === 'threat' && n === 1) continue; // first pair is raised in the display
      for (const side of ['L', 'R']) {
        tip.set(ctx.thor.per[n][side].w2.len, 0, 0);
        ctx.thor.per[n][side].w2.joint.localToWorld(tip);
        assert.ok(Math.abs(tip.y) < 0.25, `${clip}: leg ${n}${side} tip at y=${tip.y.toFixed(2)}`);
      }
    }
  }
  // walking: stance legs on the ground, swing legs never below it
  a.play('walk', { immediate: true });
  a.seek(0);
  let minY = Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < 120; i++) {
    a.update(1 / 60);
    rig.root.updateMatrixWorld(true);
    for (const n of [1, 2, 3]) {
      tip.set(ctx.thor.per[n].R.w2.len, 0, 0);
      ctx.thor.per[n].R.w2.joint.localToWorld(tip);
      minY = Math.min(minY, tip.y);
      maxY = Math.max(maxY, tip.y);
    }
  }
  assert.ok(minY > -0.3, `walk: a foot sinks to y=${minY.toFixed(2)}`);
  assert.ok(maxY > 2.5 && maxY < 5, `walk: swing clearance ${maxY.toFixed(2)} mm`);
});

test('strike follows the published kinematics', () => {
  const real = (s) => (s / STRIKE.slowMo) * 1000; // display seconds -> real milliseconds
  assert.ok(Math.abs(real(STRIKE.slide) - 0.9) < 1e-9, 'slide phase 0.9 ms');
  assert.ok(Math.abs(real(STRIKE.sweep) - 1.8) < 1e-9, 'sweep phase 1.8 ms');
  assert.ok(Math.abs(real(STRIKE.slide + STRIKE.sweep) - 2.7) < 1e-9, 'strike 2.7 ms');
  assert.ok(STRIKE.meralV >= 3 && STRIKE.meralV <= 17);
  const excursion = STRIKE.impact - STRIKE.latched;
  assert.ok(excursion >= 7 && excursion <= 42, `excursion before impact ${excursion} deg`);
  assert.ok(Math.abs(STRIKE.load - 0.7) < 1e-9);
  const { a } = animator();
  a.play('strike', { immediate: true });
  a.seek(STRIKE.tSlide - 0.01);
  assert.ok(rig.get('rap.meralV.R').get('rot') > STRIKE.meralV - 0.5, 'meral-V fully rotated when loaded');
  assert.ok(rig.get('rap.saddle.R').get('load') > 95, 'saddle compressed when loaded');
  assert.ok(rig.get('rap.carpus.R').get('extend') <= 6, 'carpus latched while loading');
  assert.equal(rig.get('rap.dactyl.R').get('open'), rig.get('rap.dactyl.R').dofs[0].rest, 'dactyl stays folded in a smash');
  a.seek(STRIKE.tImpact - 0.001);
  assert.ok(Math.abs(rig.get('rap.carpus.R').get('extend') - STRIKE.impact) < 0.5);
  assert.ok(rig.get('rap.meralV.R').get('rot') < 0.2, 'meral-V has recoiled at impact');
  // the second cycle uses the left appendage
  a.seek(STRIKE.total + STRIKE.tImpact - 0.001);
  assert.ok(Math.abs(rig.get('rap.carpus.L').get('extend') - STRIKE.impact) < 0.5);
});

test('swimming: metachronal wave runs tail to head with a 15 % phase lag', () => {
  assert.ok(SWIM.lag >= 0.1 && SWIM.lag <= 0.21);
  assert.ok(SWIM.freq >= 3.6 && SWIM.freq <= 13);
  assert.deepEqual(SWIM.max, [...SWIM.max].sort((x, y) => x - y), 'stroke amplitude grows towards pair 5');
  const { a } = animator();
  a.play('swim', { immediate: true });
  // time at which each pair starts its power stroke (swing at its maximum)
  const peak = [0, 1, 2, 3, 4].map(() => ({ t: 0, v: -1 }));
  const dt = 1 / 1000;
  a.seek(0);
  for (let i = 0; i < 2 / SWIM.freq / dt; i++) {
    a.update(dt);
    if (a.t < 1 / SWIM.freq) continue; // second cycle only
    ctx.pleopods.forEach((pair, k) => {
      const v = pair.R.proto.get('swing');
      if (v > peak[k].v) peak[k] = { t: a.t, v };
    });
  }
  const T = 1 / SWIM.freq;
  for (let k = 4; k > 0; k--) {
    let lag = (peak[k - 1].t - peak[k].t) / T;
    lag -= Math.floor(lag);
    assert.ok(Math.abs(lag - SWIM.lag) < 0.02, `pair ${k} lags pair ${k + 1} by ${lag.toFixed(3)}`);
  }
  ctx.pleopods.forEach((pair, k) => assert.ok(Math.abs(peak[k].v - SWIM.max[k]) < 1, `pair ${k + 1} amplitude`));
});

test('every part has a description, valid sources and a place in the tree', () => {
  for (const c of rig.components.values()) {
    const info = infoOf(c);
    assert.ok(info, `no info for ${c.uid}`);
    assert.ok(info.text && info.text.length > 20, `no text for ${c.key}`);
    assert.ok(!/\{[nm]\}/.test(nameOf(c)), `unfilled placeholder in ${nameOf(c)}`);
    for (const r of info.refs ?? []) assert.ok(SOURCES[r], `unknown source ${r} in ${c.key}`);
  }
  for (const [key, info] of Object.entries(BIO)) assert.ok(info.refs?.length, `bio part ${key} cites no source`);
  for (const skin of ['bio', 'robot']) {
    const leaves = [];
    const walk = (n) => (n.children ? n.children.forEach(walk) : leaves.push(n.uid));
    buildTree(rig, skin).forEach(walk);
    const all = [...rig.components.values()].filter((c) => c.skin === skin).map((c) => c.uid);
    assert.deepEqual(leaves.sort(), all.sort());
    assert.equal(new Set(leaves.map((u) => nameOf(rig.components.get(u)))).size, leaves.length, `${skin}: duplicate part names`);
  }
});

test('robot: parts catalogue, drive table and bill of materials are consistent', () => {
  for (const c of rig.components.values()) {
    if (c.skin !== 'robot') continue;
    const info = ROBOT_INFO[c.key];
    assert.ok(['cots', 'custom', 'stock'].includes(info.kind), c.key);
    for (const { id, part } of partsOf(c)) assert.ok(part && PARTS[id], `unknown catalogue part in ${c.key}`);
    if (info.bio) assert.ok(BIO[info.bio], `${c.key} maps to unknown biological part ${info.bio}`);
  }
  // every joint of the shared skeleton states how the robot drives it
  for (const seg of rig.segs.values()) {
    if (seg.id === 'body' || !seg.dofs.length) continue;
    for (const d of seg.dofs) assert.ok(ROBOT_DRIVE[seg.key]?.[d.key], `no robot drive stated for ${seg.key}.${d.key}`);
  }
  const bom = Object.fromEntries(billOfMaterials(rig).map((r) => [r.id, r.qty]));
  assert.equal(bom.xc330, 43);
  assert.equal(bom.xl430, 9);
  assert.equal(bom.xm430, 13);
  assert.equal(bom.camera, 2);
  assert.equal(bom.battery, 2);
});

test('robot: servos are drawn at their datasheet size divided by the build scale', () => {
  assert.equal(SCALE, 5);
  const dims = (id) => PARTS[id].specs.find((s) => s[0].startsWith('Size'))[1].match(/[\d.]+/g).slice(0, 3).map(Number);
  assert.deepEqual(dims('xc330'), [REAL.xc330.w, REAL.xc330.h, REAL.xc330.d]);
  assert.deepEqual(dims('xl430'), [REAL.x430.w, REAL.x430.h, REAL.x430.d]);
  assert.deepEqual(dims('xm430'), [REAL.x430.w, REAL.x430.h, REAL.x430.d]);
  const servo = rig.components.get('robot:r.leg.knee@R#1');
  const box = new THREE.Box3();
  rig.root.updateMatrixWorld(true);
  const body = servo.meshes[0];
  body.geometry.computeBoundingBox();
  const size = body.geometry.boundingBox.getSize(new THREE.Vector3());
  const sorted = [size.x, size.y, size.z].sort((x, y) => x - y).map((v) => Math.round(v * SCALE * 10) / 10);
  assert.deepEqual(sorted, [20, 26, 34]);
  assert.ok(box);
});
