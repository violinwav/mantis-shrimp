// Robotic skin: a 5:1 scale kinematic twin (690 mm long) built on exactly the
// same joint skeleton as the animal. Off-the-shelf parts are drawn at their
// true (scaled) size; see src/info/robot.js for part numbers and data.
//
// Actuation summary (all DYNAMIXEL X-series on one 11.1 V TTL bus):
//  - trunk: XM430 on abdominal joints 1-5, XL430 on abdominal joint 6 and telson
//  - pleopods: one XL430 per pair through a cross-shaft, rami on passive hinges
//  - walking legs: 3 x XC330 each (hip promotion, hip levation, knee)
//  - raptorial: XM430 yaw + XM430 lift + XL430 ischium + XM430 merus elevation,
//    and an XM430 winder loading the spring of the latch-mediated strike joint
//  - eyes: tendon-driven 3-axis gimbal, 3 x XC330 per eye in the carapace bay
//  - antennules, antennal scales, maxillipeds, uropods: XC330
import * as THREE from 'three';
import { makeRobotMaterials, servo, servoDim, orient, tube, block, disc, bearing, plate, raspberryPi5, pcbModule, batteryPack, REAL } from './parts.js';
import { MERUS_RINGS, RAP } from '../raptorial.js';
import { EYE, A1, A2 } from '../head.js';
import { MXP1, MXP, PEREIOPOD } from '../thoracopods.js';
import { TRUNK, CL } from '../trunk.js';
import { SIDES } from '../util.js';

export function buildRobotSkin(ctx) {
  const { rig, segs, head, rap, thor, pleopods, uropods } = ctx;
  const mats = makeRobotMaterials();
  ctx.rmat = mats;
  const P = (seg, key, obj, opts) => rig.part(seg, 'robot', key, obj, opts);
  const V = (a) => new THREE.Vector3(...a);

  /** Re-use the geometry of a biological part as a robot shell / blade in another material. */
  const reuse = (seg, bioKey, mat, index) => {
    const uid = `bio:${bioKey}${seg.side ? `@${seg.side}` : ''}${index != null ? `#${index}` : ''}`;
    const comp = rig.components.get(uid);
    if (!comp) throw new Error(`reuse: no component ${uid}`);
    return comp.meshes
      .filter((m) => !m.userData.fringe && m.parent === seg.bio)
      .map((m) => {
        const r = new THREE.Mesh(m.geometry, mat);
        r.position.copy(m.position);
        r.quaternion.copy(m.quaternion);
        r.scale.copy(m.scale);
        return r;
      });
  };
  const shell = (seg, bioKey, key, mat, opts = {}) => {
    const bioIndex = 'bioIndex' in opts ? opts.bioIndex : opts.index;
    for (const m of reuse(seg, bioKey, mat, bioIndex)) P(seg, key, m, { index: opts.index });
  };

  /** Group in the parent that hosts parts belonging to a child's joint. */
  const hostOf = (child) => (child.side && !child.parent.side ? rig.skinHost(child.parent, child.side, 'robot') : child.parent.robot);

  /**
   * Direct-drive servo on DOF `dof` of `child`. The servo body sits in the
   * parent (or, for the 2nd axis of a universal joint, on the intermediate
   * frame); its output axis is the joint axis.
   */
  const jointServo = (child, dof, kind, key, o = {}) => {
    const d = child.dofs[dof];
    const s = servo(kind, mats);
    let host;
    let axis;
    let pos;
    if (o.inChild) {
      host = child.robot; // body rides on the child, horn fixed to the parent side
      axis = d.axis.clone();
      pos = new THREE.Vector3();
    } else if (dof > 0) {
      host = child.frame(dof - 1);
      axis = d.axis.clone();
      pos = new THREE.Vector3();
    } else {
      host = hostOf(child);
      axis = d.axis.clone().applyQuaternion(child.root.quaternion);
      pos = child.root.position.clone();
    }
    if (o.flip) axis.multiplyScalar(-1);
    pos.addScaledVector(axis, o.shift ?? 0);
    orient(s, pos.toArray(), axis.toArray(), o.body ?? [0, 1, 0]);
    return P(child, key, s, { host, index: o.index });
  };

  const link = (seg, key, from, to, r, mat, opts) => P(seg, key, tube(from, to, r, mat), opts);

  // ===================================================================== TRUNK
  shell(segs.carapace, 'carapace', 'r.shell.carapace', mats.shell);
  shell(segs.carapace, 'cephalothorax', 'r.pan', mats.shellDark);
  P(segs.carapace, 'r.chassis', block([13.5, 0.9, 0], [27, 0.4, 14.5], mats.carbon, 0.1));
  const pi = raspberryPi5(mats);
  pi.position.set(11.5, 1.3, 0);
  P(segs.carapace, 'r.sbc', pi);
  [-1, 1].forEach((s, i) => {
    const b = batteryPack(mats);
    b.position.set(12.5, 6.0, s * 3.7);
    P(segs.carapace, 'r.battery', b, { index: i + 1 });
  });
  for (let i = 0; i < 3; i++) {
    const hub = pcbModule(REAL.hub, mats, 'pcbBlue');
    hub.position.set(3.2 + i * 0.01, -0.2 - i * 1.5, 0);
    hub.rotation.y = Math.PI / 2;
    P(segs.carapace, 'r.hub', hub, { index: i + 1 });
    const u = block([22.6, 1.6 + 0.01 * i, -4.6 + i * 4.6], [mmv(REAL.u2d2.l), mmv(REAL.u2d2.t), mmv(REAL.u2d2.w)], mats.chip, 0.08);
    P(segs.carapace, 'r.u2d2', u, { index: i + 1 });
  }
  const imu = pcbModule(REAL.imu, mats, 'pcbPurple');
  imu.position.set(4.6, 1.3, 4.6);
  P(segs.carapace, 'r.imu', imu);
  const buck = pcbModule(REAL.buck, mats, 'pcb');
  buck.position.set(4.6, 1.3, -4.6);
  P(segs.carapace, 'r.buck', buck);

  const d430 = servoDim('xm430');
  let prev = null;
  for (const d of TRUNK) {
    const seg = segs[d.id];
    const n = Number(d.id.slice(2));
    shell(seg, d.id, d.thoracic ? 'r.shell.thorax' : 'r.shell.abdomen', mats.shell, { index: n, bioIndex: null });
    if (!d.thoracic) {
      // pitch servo in the segment in front, horn on the joint axis; U-bracket on this segment
      jointServo(seg, 0, d.id === 'as6' ? 'xl430' : 'xm430', 'r.as.servo', { index: n, body: [1, 0, 0], shift: 3.9 });
      const arm = (z) => block([-2.2, 0, z], [5.6, 2.2, 0.4], mats.alu, 0.08);
      const g = new THREE.Group();
      g.add(arm(3.9 + d430.d / 2 + 0.55), arm(-(d.a - 2.2)), block([-4.8, 0, (3.9 + d430.d / 2 + 0.55 - (d.a - 2.2)) / 2], [0.4, 2.2, d.a + 5.5], mats.alu, 0.08));
      g.add(bearing([0, 0, -(d.a - 2.2)], 10, 5, 4, mats));
      P(seg, 'r.as.bracket', g, { index: n });
    }
    prev = d;
  }
  shell(segs.telson, 'telson', 'r.shell.telson', mats.shellDark);
  jointServo(segs.telson, 0, 'xl430', 'r.as.servo', { index: 7, body: [1, 0, 0], shift: 2.0 });

  // ================================================================== PLEOPODS
  pleopods.forEach((pair, i) => {
    const n = i + 1;
    const seg = segs[`as${n}`];
    const d = TRUNK.find((t) => t.id === `as${n}`);
    const pr = pair.R.proto;
    const pos = pr.root.position.clone();
    // one servo per pair: left and right pleopods are mechanically coupled, as the
    // appendix interna hooks couple them in the animal
    const s = servo('xl430', mats);
    orient(s, [pos.x, pos.y + 0.2, -3.3], [0, 0, 1], [0.35, -1, 0].map((v) => -v));
    P(seg, 'r.pl.servo', s, { index: n });
    P(seg, 'r.pl.shaft', tube([pos.x, pos.y, -pos.z - 0.6], [pos.x, pos.y, pos.z + 0.6], 0.32, mats.steel), { index: n });
    for (const side of SIDES) {
      const pl = pair[side];
      shell(pl.proto, 'pl.proto', 'r.pl.arm', mats.printed, { index: n });
      shell(pl.exo, 'pl.exo', 'r.pl.blade', mats.blue, { index: n });
      shell(pl.endo, 'pl.endo', 'r.pl.blade', mats.blue, { index: n });
      // passive spring hinges: blades stay flat in the power stroke and fold back in recovery
      P(pl.exo, 'r.pl.hinge', tube([0, 0, -2.6], [0, 0, 2.6], 0.22, mats.steel, 8), { index: n });
      P(pl.endo, 'r.pl.hinge', tube([0, 0, -2.3], [0, 0, 2.3], 0.22, mats.steel, 8), { index: n });
    }
  });

  // =================================================================== UROPODS
  for (const side of SIDES) {
    const u = uropods[side];
    jointServo(u.proto, 0, 'xc330', 'r.uro.servo', { body: [1, 0.15, 0], shift: 0.6 });
    shell(u.proto, 'uro.proto', 'r.uro.arm', mats.printed);
    shell(u.proto, 'uro.prolongation', 'r.uro.arm', mats.printed);
    shell(u.exo1, 'uro.exo1', 'r.uro.blade', mats.carbon);
    shell(u.exo1, 'uro.spines', 'r.uro.blade', mats.alu);
    shell(u.exo2, 'uro.exo2', 'r.uro.blade', mats.blue);
    shell(u.endo, 'uro.endo', 'r.uro.blade', mats.blue);
    // fan linkage: the rami spread as the protopod abducts
    P(u.exo1, 'r.uro.linkage', tube([0.6, 0.5, 0.4], [0.6, 0.5, 3.0], 0.16, mats.steel, 6));
  }

  // ====================================================================== LEGS
  for (const n of [1, 2, 3]) {
    for (const side of SIDES) {
      const leg = thor.per[n][side];
      const L = PEREIOPOD;
      jointServo(leg.p1, 0, 'xc330', 'r.leg.hipYaw', { index: n, body: [0, 0.25, -1], shift: 1.2 });
      jointServo(leg.p1, 1, 'xc330', 'r.leg.hipLift', { index: n, body: [-0.35, 1, 0], shift: 0 });
      // femur: the three protopod articles form one rigid link in the robot
      link(leg.p1, 'r.leg.femur', [0.6, 0, 0], [L.p1, 0, 0], 0.62, mats.alu, { index: n });
      link(leg.p2, 'r.leg.femur', [0, 0, 0], [L.p2, 0, 0], 0.55, mats.carbon, { index: n });
      link(leg.p3, 'r.leg.femur', [0, 0, 0], [L.p3 - 0.6, 0, 0], 0.55, mats.carbon, { index: n });
      jointServo(leg.w1, 0, 'xc330', 'r.leg.knee', { index: n, body: [-1, 0.2, 0] });
      link(leg.w1, 'r.leg.tibia', [0.8, 0, 0], [L.w1, 0, 0], 0.5, mats.carbon, { index: n });
      const foot = new THREE.Group();
      foot.add(tube([0, 0, 0], [L.w2 - 1.2, 0, 0], 0.42, mats.carbon));
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.62, 1.8, 14), mats.rubber);
      tip.rotation.z = -Math.PI / 2;
      tip.position.x = L.w2 - 0.9;
      foot.add(tip);
      P(leg.w2, 'r.leg.foot', foot, { index: n });
    }
  }

  // =============================================================== MAXILLIPEDS
  for (const side of SIDES) {
    const m1 = thor.mxp1[side];
    jointServo(m1.coxa, 0, 'xc330', 'r.mxp1.servo', { body: [-0.5, 1, 0], shift: -1.2 });
    for (const [seg, len, r] of [[m1.coxa, MXP1.coxa, 0.5], [m1.isch, MXP1.ischium, 0.45], [m1.merus, MXP1.merus, 0.42], [m1.carpus, MXP1.carpus, 0.4], [m1.prop, MXP1.propodus, 0.36]]) {
      const g = new THREE.Group();
      g.add(tube([0, 0, 0], [len, 0, 0], r, mats.carbon, 8));
      g.add(disc([0, 0, 0], r * 1.7, r * 2.6, mats.alu, [0, 0, 1], 14)); // tendon pulley at the joint
      P(seg, 'r.mxp1.link', g);
    }
    // lens wiper: the grooming limb cleans the camera domes
    const wiper = new THREE.Group();
    wiper.add(block([MXP1.propodus * 0.6, 0.55, 0], [MXP1.propodus * 0.7, 0.7, 0.9], mats.printedLight, 0.2));
    wiper.add(tube([0, 0, 0], [MXP1.dactyl, 0, 0], 0.22, mats.alu, 6));
    P(m1.prop, 'r.mxp1.wiper', wiper);
    for (const n of [3, 4, 5]) {
      const m = thor.mxp[n][side];
      const k = [1.0, 0.92, 0.82][n - 3];
      jointServo(m.coxa, 0, 'xc330', 'r.mxp.servo', { index: n, body: [-0.6, 1, 0], shift: -1.4 });
      for (const [seg, len] of [[m.coxa, MXP.coxa * k], [m.isch, MXP.ischium * k], [m.merus, MXP.merus * k], [m.carpus, MXP.carpus * k]]) {
        const g = new THREE.Group();
        g.add(tube([0, 0, 0], [len, 0, 0], 0.48 * k, mats.carbon, 8));
        g.add(disc([0, 0, 0], 0.8 * k, 1.2 * k, mats.alu, [0, 0, 1], 14));
        P(seg, 'r.mxp.link', g, { index: n });
      }
      shell(m.prop, 'mxp.propodus', 'r.mxp.gripper', mats.printedLight, { index: n });
      shell(m.dact, 'mxp.dactyl', 'r.mxp.gripper', mats.orange, { index: n });
    }
  }

  // ================================================================= RAPTORIAL
  const merusOutline = [...MERUS_RINGS.map((r) => [r.x, (r.y ?? 0) + r.b]), ...[...MERUS_RINGS].reverse().map((r) => [r.x, (r.y ?? 0) - r.b2])];
  for (const side of SIDES) {
    const r = rap[side];
    const cv = r.ischium.root.position.toArray();
    const iv = r.merus.root.position.toArray();
    jointServo(r.coxa, 0, 'xm430', 'r.rap.yaw', { body: [-0.55, 0, -0.85], shift: -3.2 });
    jointServo(r.coxa, 1, 'xm430', 'r.rap.lift', { body: cv.map((v) => v), shift: 0 });
    link(r.coxa, 'r.rap.shoulder', [0, 0, 0], cv, 0.9, mats.alu);
    jointServo(r.ischium, 0, 'xl430', 'r.rap.ischium', { body: cv.map((v) => -v), shift: -0.4 });
    link(r.ischium, 'r.rap.shoulder', [0, 0, 0], iv, 0.85, mats.alu);
    // merus: two carbon side plates carrying the elevation servo and the strike module
    const frame = new THREE.Group();
    // medial plate only: the lateral plate is left off so the strike module stays visible
    const pl = plate(merusOutline, 0.3, mats.carbonDS);
    pl.position.z = -3.75;
    frame.add(pl);
    for (const [x, y] of [[-2.6, 0], [4, 3.6], [10.5, 3.3], [16.4, 1.2], [6, -3.0]]) frame.add(tube([x, y, -3.75], [x, y, 3.75], 0.3, mats.alu, 8));
    P(r.merus, 'r.rap.frame', frame);
    jointServo(r.merus, 0, 'xm430', 'r.rap.elev', { inChild: true, body: [1, 0, 0] });
    // --- latch-mediated spring actuation (LaMSA) module: own design -------------
    const winder = servo('xm430', mats);
    orient(winder, [14.2, 1.0, 0], [0, 0, 1], [-1, 0.05, 0]);
    // (hosted on the merus, but listed under the joint they act on: the V-lever)
    P(r.meralV, 'r.rap.winder', winder, { host: r.merus.robot });
    P(r.meralV, 'r.rap.spool', disc([14.2, 1.0, d430.d / 2 + 0.75], 1.3, 0.8, mats.alu, [0, 0, 1]), { host: r.merus.robot });
    P(r.meralV, 'r.rap.tendon', tube([14.2, 2.3, d430.d / 2 + 0.75], [RAP.merusJoint - 0.2, 0.9, d430.d / 2 + 0.75], 0.1, mats.tendon, 6), { host: r.merus.robot });
    const stop = new THREE.Group();
    stop.add(tube([15.9, -2.3, -3.75], [15.9, -2.3, 3.75], 0.22, mats.steel, 8));
    stop.add(bearing([15.9, -2.3, 0], 6, 3, 2.5, mats));
    P(r.carpus, 'r.rap.latch', stop, { host: r.merus.robot });
    // saddle analogue: pre-curved spring-steel leaf on the dorsal rail (compresses with 'load')
    const leaf = new THREE.Group();
    const pts = [];
    for (let i = 0; i <= 12; i++) {
      const t = i / 12;
      pts.push(new THREE.Vector3(-4.2 + 4.2 * t, 3.6 - 0.2 * t + 0.9 * Math.sin(Math.PI * t), 0));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const leafGeo = new THREE.TubeGeometry(curve, 24, 0.16, 6);
    leafGeo.scale(1, 1, 14);
    leaf.add(new THREE.Mesh(leafGeo, mats.spring));
    P(r.saddle, 'r.rap.leaf', leaf);
    // meral-V analogue: V-shaped input lever on a pivot with two torsion springs
    const pv = r.meralV.root.position;
    const vl = new THREE.Group();
    const tipA = [RAP.merusJoint - 0.2 - pv.x, -1.0 - pv.y, 0];
    const tipB = [RAP.merusJoint - 0.6 - pv.x, 1.6 - pv.y, 0];
    for (const z of [-3.3, 3.3]) {
      vl.add(tube([0, 0, z], [tipA[0], tipA[1], z], 0.36, mats.alu, 8));
      vl.add(tube([0, 0, z], [tipB[0], tipB[1], z], 0.3, mats.alu, 8));
    }
    vl.add(tube([tipA[0], tipA[1], -3.3], [tipA[0], tipA[1], 3.3], 0.26, mats.steel, 8));
    vl.position.z = -pv.z;
    P(r.meralV, 'r.rap.vlever', vl);
    const springs = new THREE.Group();
    for (const z of [-1.5, 1.5]) {
      const helix = [];
      for (let i = 0; i <= 78; i++) {
        const a = (i / 12) * Math.PI * 2;
        helix.push(new THREE.Vector3(Math.cos(a) * 1.6, Math.sin(a) * 1.6, z - 1.3 + (i / 78) * 2.6));
      }
      springs.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(helix), 160, 0.2, 6), mats.spring));
    }
    springs.add(tube([0, 0, -3.75], [0, 0, 3.75], 0.5, mats.steel, 10));
    springs.position.set(pv.x, pv.y, 0);
    P(r.meralV, 'r.rap.springs', springs, { host: r.merus.robot });
    // carpus coupler, propodus beam, fixed dactyl blade with replaceable striker
    const carpus = new THREE.Group();
    carpus.add(block([RAP.carpus * 0.5, 0, 0], [RAP.carpus + 1.2, 3.2, 5.6], mats.alu, 0.3));
    carpus.add(tube([0, 0, -3.75], [0, 0, 3.75], 0.5, mats.steel, 10));
    carpus.add(bearing([0, 0, 3.2], 10, 5, 4, mats));
    carpus.add(bearing([0, 0, -3.2], 10, 5, 4, mats));
    P(r.carpus, 'r.rap.carpus', carpus);
    P(r.propodus, 'r.rap.propodus', block([RAP.propodus * 0.5, 0.8, 0], [RAP.propodus, 3.0, 2.6], mats.carbon, 0.25));
    shell(r.dactyl, 'rap.dactyl', 'r.rap.dactyl', mats.alu);
    const club = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), mats.orange);
    club.scale.set(2.2, 1.5, 2.45);
    club.position.set(0.5, 3.1, 0);
    P(r.dactyl, 'r.rap.club', club);
  }

  // ====================================================================== HEAD
  shell(head.rostral, 'rostral', 'r.rostral', mats.shell);
  shell(head.antennular, 'antennularSomite', 'r.head.frame', mats.printed);
  shell(head.ophthalmic, 'ophthalmicSomite', 'r.head.frame', mats.printed);
  jointServo(head.antennular, 0, 'xc330', 'r.head.servo', { body: [-1, -0.25, 0], shift: 0 });
  for (const side of SIDES) {
    const bay = rig.skinHost(segs.carapace, side, 'robot');
    // --- eye: camera pod on a tendon-driven 3-axis gimbal -----------------------
    const eye = head.eyes[side];
    const fork = new THREE.Group();
    fork.add(disc([0, 0, 0], 1.25, 0.35, mats.alu, [0, 1, 0]));
    for (const z of [-1.55, 1.55]) fork.add(block([0.75, 0, z], [1.9, 0.5, 0.3], mats.alu, 0.08));
    P(eye, 'r.eye.gimbal', fork, { host: eye.frame(0) });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.45, 0.17, 8, 28), mats.steel);
    ring.rotation.y = Math.PI / 2;
    ring.position.x = 1.5;
    P(eye, 'r.eye.gimbal', ring, { host: eye.frame(1) });
    P(eye, 'r.eye.gimbal', bearing([1.5, 0, 0], 10, 5, 4, mats, [1, 0, 0]), { host: eye.frame(1) });
    const pod = new THREE.Group();
    pod.add(tube([1.2, 0, 0], [EYE.centre - 1.2, 0, 0], 0.75, mats.carbon, 14));
    const housing = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 20, 0, Math.PI * 2, Math.PI * 0.42, Math.PI * 0.58), mats.printed);
    housing.scale.set(EYE.ry, EYE.rx, EYE.rz);
    housing.rotation.z = -Math.PI / 2; // open towards +X
    housing.position.x = EYE.centre;
    pod.add(housing);
    P(eye, 'r.eye.pod', pod);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 16, 0, Math.PI * 2, 0, Math.PI * 0.42), mats.glass);
    dome.scale.set(EYE.ry * 0.985, EYE.rx * 0.985, EYE.rz * 0.985);
    dome.rotation.z = -Math.PI / 2;
    dome.position.x = EYE.centre;
    const cam = new THREE.Group();
    cam.add(dome);
    cam.add(block([EYE.centre + 0.2, 0, 0], [0.9, 2.26, 1.7], mats.pcb, 0.05));
    cam.add(disc([EYE.centre + 1.0, 0, 0], 0.74, 0.9, mats.chip, [1, 0, 0]));
    P(eye, 'r.eye.camera', cam);
    // linear polariser: rolling the pod about its axis turns it into a polarisation analyser
    const pol = new THREE.Mesh(new THREE.RingGeometry(0.78, 1.75, 28), mats.polar);
    pol.rotation.y = Math.PI / 2;
    pol.position.x = EYE.centre + 1.52;
    const polBar = block([EYE.centre + 1.53, 0, 0], [0.05, 0.16, 3.4], mats.alu, 0.01);
    const polG = new THREE.Group();
    polG.add(pol, polBar);
    P(eye, 'r.eye.polariser', polG);
    for (let i = 0; i < 3; i++) {
      const s = servo('xc330', mats);
      orient(s, [27 - i * 4.3, 4.4, 2.95], [0, 0, 1], [0, -1, 0]);
      P(eye, 'r.eye.servo', s, { host: bay, index: i + 1 });
    }
    P(eye, 'r.eye.tendons', tube([27, 6.6, 2.4], [CL + 4.4, 6.0, 1.7], 0.28, mats.tendon, 8), { host: bay });

    // --- antennule ----------------------------------------------------------------
    const a = head.a1[side];
    for (let i = 0; i < 2; i++) {
      const s = servo('xc330', mats);
      orient(s, [14.1 - i * 4.3, 4.4, 2.95], [0, 0, 1], [0, -1, 0]);
      P(a.p1, 'r.a1.servo', s, { host: bay, index: i + 1 });
    }
    for (const [seg, len, r] of [[a.p1, A1.p1, 0.55], [a.p2, A1.p2, 0.5], [a.p3, A1.p3, 0.45]]) {
      const g = new THREE.Group();
      g.add(tube([0.3, 0, 0], [len, 0, 0], r, mats.carbon, 10));
      g.add(disc([0, 0, 0], r * 1.6, r * 2.4, mats.alu, [0, 0, 1], 14));
      P(seg, 'r.a1.link', g);
    }
    for (const f of Object.values(a.fl)) {
      for (let i = 0; i < f.n; i++) {
        const w = tube([0, 0, 0], [f.segLen * 1.04, 0, 0], 0.11, mats.wire, 5);
        P(a.p3, 'r.a1.whisker', w, { host: f.robot[i] });
      }
    }

    // --- antenna and antennal scale ------------------------------------------------
    const b = head.a2[side];
    shell(b.proto1, 'a2.proto1', 'r.a2.base', mats.printed);
    shell(b.proto2, 'a2.proto2', 'r.a2.base', mats.printed);
    jointServo(b.scale1, 0, 'xc330', 'r.a2.sweep', { body: [-1, 0, 0.1], shift: 1.6 });
    link(b.scale1, 'r.a2.arm', [0, 0, 0], [A2.scale1, 0, 0], 0.6, mats.alu);
    const tw = servo('xc330', mats);
    orient(tw, [A2.scale1 - 2.6, 0, 0], [1, 0, 0], [0, 1, 0]);
    P(b.scale, 'r.a2.twist', tw, { host: b.scale1.robot });
    shell(b.scale, 'a2.scale', 'r.a2.scale', mats.orange);
    link(b.endo1, 'r.a2.link', [0, 0, 0], [A2.endo1, 0, 0], 0.42, mats.carbon);
    link(b.endo2, 'r.a2.link', [0, 0, 0], [A2.endo2, 0, 0], 0.38, mats.carbon);
    for (let i = 0; i < b.flag.n; i++) {
      P(b.endo2, 'r.a2.whisker', tube([0, 0, 0], [b.flag.segLen * 1.04, 0, 0], 0.11, mats.wire, 5), { host: b.flag.robot[i] });
    }
  }
  return mats;
}

function mmv(v) {
  return v / 5;
}
