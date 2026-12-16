// Robot parts library. The robot is a 5:1 scale kinematic twin of the animal
// (total length 690 mm), so off-the-shelf components are drawn at one fifth of
// their real size in model units (model millimetre = animal millimetre).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const SCALE = 5; // robot : animal
const mm = (v) => v / SCALE; // real millimetres -> model units

/** Real dimensions (mm) of the off-the-shelf parts that are drawn to scale. */
export const REAL = {
  xc330: { w: 20, h: 34, d: 26, axis: 9.5 },
  x430: { w: 28.5, h: 46.5, d: 34, axis: 11.25 },
  pi5: { l: 85, w: 56, t: 17 },
  u2d2: { l: 48, w: 18, t: 14.9 },
  hub: { l: 57, w: 48, t: 12 },
  imu: { l: 25.6, w: 22.7, t: 4.6 },
  buck: { l: 25.4, w: 25.4, t: 9.5 },
  battery: { l: 105, w: 34, t: 23 },
  camera: { l: 11.3, w: 8.5, lens: 7.4 },
};

export function makeRobotMaterials() {
  const std = (o) => new THREE.MeshStandardMaterial(o);
  const phys = (o) => new THREE.MeshPhysicalMaterial(o);
  const m = {
    shell: phys({ color: '#1f8f84', roughness: 0.38, metalness: 0.05, clearcoat: 0.6, clearcoatRoughness: 0.25, side: THREE.DoubleSide }),
    shellDark: phys({ color: '#2e3b40', roughness: 0.5, metalness: 0.1, clearcoat: 0.3, side: THREE.DoubleSide }),
    printed: std({ color: '#3b4149', roughness: 0.78, metalness: 0.05 }),
    printedLight: std({ color: '#c9cdd3', roughness: 0.7, metalness: 0.05 }),
    alu: std({ color: '#b8bfc8', roughness: 0.34, metalness: 0.92 }),
    steel: std({ color: '#8d98a4', roughness: 0.22, metalness: 1.0 }),
    carbon: phys({ color: '#15171a', roughness: 0.42, metalness: 0.35, clearcoat: 0.6, clearcoatRoughness: 0.3 }),
    carbonDS: phys({ color: '#15171a', roughness: 0.42, metalness: 0.35, clearcoat: 0.6, clearcoatRoughness: 0.3, side: THREE.DoubleSide }),
    orange: phys({ color: '#f26a1b', roughness: 0.45, metalness: 0.05, clearcoat: 0.4 }),
    blue: phys({ color: '#2f74e0', roughness: 0.4, metalness: 0.05, clearcoat: 0.5, side: THREE.DoubleSide }),
    red: std({ color: '#c8281e', roughness: 0.6 }),
    rubber: std({ color: '#1a1a1c', roughness: 0.95 }),
    servoXC: std({ color: '#2c3138', roughness: 0.55, metalness: 0.2 }),
    servoXL: std({ color: '#22262c', roughness: 0.6, metalness: 0.1 }),
    servoXM: std({ color: '#101215', roughness: 0.4, metalness: 0.6 }),
    horn: std({ color: '#d5d9de', roughness: 0.3, metalness: 0.9 }),
    hornPlastic: std({ color: '#3d434b', roughness: 0.6 }),
    pcb: std({ color: '#0d6b3c', roughness: 0.55, metalness: 0.1 }),
    pcbBlue: std({ color: '#16335e', roughness: 0.55, metalness: 0.1 }),
    pcbPurple: std({ color: '#3b1d5e', roughness: 0.55, metalness: 0.1 }),
    chip: std({ color: '#111214', roughness: 0.5 }),
    battery: std({ color: '#1d2a44', roughness: 0.65 }),
    label: std({ color: '#e8c33a', roughness: 0.7 }),
    glass: phys({ color: '#0a1a22', roughness: 0.05, metalness: 0.0, clearcoat: 1, transmission: 0.0, envMapIntensity: 1.6 }),
    polar: phys({ color: '#6b5a7a', roughness: 0.15, metalness: 0.2, transparent: true, opacity: 0.6, side: THREE.DoubleSide }),
    wire: std({ color: '#c9ced6', roughness: 0.3, metalness: 0.9 }),
    tendon: std({ color: '#f1f1ea', roughness: 0.8 }),
    spring: std({ color: '#4f7fb5', roughness: 0.25, metalness: 0.9 }),
  };
  m.shells = [m.shell, m.shellDark];
  for (const [k, v] of Object.entries(m)) if (v.isMaterial) v.name = `robot:${k}`;
  return m;
}

const box = (w, h, d, mat, r = 0.12) => new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 4, h / 4, d / 4)), mat);
const cyl = (r, len, mat, seg = 20) => new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, seg), mat);

/**
 * DYNAMIXEL X-series servo. Local frame: output axis = +Z through the origin,
 * the body's long side runs towards -Y. kind: 'xc330' | 'xl430' | 'xm430'.
 */
export function servo(kind, mats) {
  const is330 = kind === 'xc330';
  const R = is330 ? REAL.xc330 : REAL.x430;
  const w = mm(R.w);
  const h = mm(R.h);
  const d = mm(R.d);
  const e = mm(R.axis);
  const bodyMat = kind === 'xm430' ? mats.servoXM : kind === 'xl430' ? mats.servoXL : mats.servoXC;
  const g = new THREE.Group();
  const body = box(w, h, d, bodyMat, 0.14);
  body.position.set(0, e - h / 2, 0);
  g.add(body);
  const horn = cyl(w * 0.4, 0.34, kind === 'xl430' ? mats.hornPlastic : mats.horn, 24);
  horn.rotation.x = Math.PI / 2;
  horn.position.z = d / 2 + 0.17;
  g.add(horn);
  const idler = cyl(w * 0.3, 0.22, mats.hornPlastic, 20);
  idler.rotation.x = Math.PI / 2;
  idler.position.z = -d / 2 - 0.11;
  g.add(idler);
  // bus connector block and model stripe
  const conn = box(w * 0.55, 0.5, d * 0.45, mats.chip, 0.05);
  conn.position.set(0, e - h - 0.2, 0);
  g.add(conn);
  const stripe = box(w * 1.01, 0.28, d * 0.5, kind === 'xm430' ? mats.alu : kind === 'xl430' ? mats.printedLight : mats.label, 0.02);
  stripe.position.set(0, e - h * 0.62, d * 0.26);
  g.add(stripe);
  g.userData.dim = { w, h, d, e };
  return g;
}
export const servoDim = (kind) => {
  const R = kind === 'xc330' ? REAL.xc330 : REAL.x430;
  return { w: mm(R.w), h: mm(R.h), d: mm(R.d), e: mm(R.axis) };
};

/**
 * Orient an object whose own frame is (Z = axis, -Y = body) so that its axis
 * follows `axis` and its body points along `body` (both in the host frame).
 */
export function orient(obj, pos, axis, body) {
  const z = new THREE.Vector3(...axis).normalize();
  const y = new THREE.Vector3(...body).multiplyScalar(-1);
  const x = new THREE.Vector3().crossVectors(y, z);
  if (x.lengthSq() < 1e-8) x.set(1, 0, 0);
  x.normalize();
  y.crossVectors(z, x).normalize();
  obj.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
  obj.position.set(...pos);
  return obj;
}

/** Tube (carbon, aluminium, wire ...) between two points. */
export function tube(a, b, r, mat, seg = 12) {
  const va = new THREE.Vector3(...a);
  const vb = new THREE.Vector3(...b);
  const len = va.distanceTo(vb);
  const m = cyl(r, len, mat, seg);
  m.position.copy(va).add(vb).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), vb.sub(va).normalize());
  return m;
}

/** Box centred at c. */
export function block(c, size, mat, r = 0.1) {
  const m = box(size[0], size[1], size[2], mat, r);
  m.position.set(...c);
  return m;
}

/** Disc / pulley / bearing with its axis along `axis`. */
export function disc(c, r, t, mat, axis = [0, 0, 1], seg = 24) {
  const m = cyl(r, t, mat, seg);
  m.position.set(...c);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...axis).normalize());
  return m;
}

/** Miniature ball bearing drawn as a steel ring (od, id, width in real mm). */
export function bearing(c, od, id, width, mats, axis = [0, 0, 1]) {
  const shape = new THREE.Shape();
  shape.absarc(0, 0, mm(od) / 2, 0, Math.PI * 2, false);
  const hole = new THREE.Path();
  hole.absarc(0, 0, mm(id) / 2, 0, Math.PI * 2, true);
  shape.holes.push(hole);
  const g = new THREE.ExtrudeGeometry(shape, { depth: mm(width), bevelEnabled: false, curveSegments: 20 });
  g.translate(0, 0, -mm(width) / 2);
  const m = new THREE.Mesh(g, mats.steel);
  m.position.set(...c);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(...axis).normalize());
  return m;
}

/** Flat plate extruded from a 2D outline in the XY plane (thickness along Z, centred). */
export function plate(points, thickness, mat) {
  const shape = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
  const g = new THREE.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false });
  g.translate(0, 0, -thickness / 2);
  return new THREE.Mesh(g, mat);
}

export function raspberryPi5(mats) {
  const g = new THREE.Group();
  const L = mm(REAL.pi5.l);
  const W = mm(REAL.pi5.w);
  const pcb = box(L, 0.32, W, mats.pcb, 0.05);
  g.add(pcb);
  const add = (x, z, sx, sy, sz, mat) => {
    const b = box(sx, sy, sz, mat, 0.04);
    b.position.set(x, 0.16 + sy / 2, z);
    g.add(b);
  };
  add(-1.5, 0.3, 3.4, 0.5, 3.4, mats.alu); // SoC heat spreader
  add(2.2, 1.0, 2.4, 0.3, 2.4, mats.chip);
  add(L / 2 - 1.7, -3.4, 3.4, 2.7, 2.7, mats.alu); // USB
  add(L / 2 - 1.7, 0.2, 3.4, 2.7, 2.7, mats.alu);
  add(L / 2 - 2.1, 3.7, 4.2, 2.6, 3.2, mats.alu); // Ethernet
  add(-1.0, -W / 2 + 0.6, 10.2, 1.7, 1.0, mats.chip); // GPIO header
  return g;
}

export function pcbModule(real, mats, color = 'pcbBlue') {
  const g = new THREE.Group();
  const L = mm(real.l);
  const W = mm(real.w);
  g.add(box(L, 0.3, W, mats[color], 0.04));
  const c = box(L * 0.45, Math.max(0.25, mm(real.t) - 0.3), W * 0.45, mats.chip, 0.03);
  c.position.y = 0.15 + c.geometry.parameters.height / 2;
  g.add(c);
  return g;
}

export function batteryPack(mats) {
  const g = new THREE.Group();
  const b = box(mm(REAL.battery.l), mm(REAL.battery.t), mm(REAL.battery.w), mats.battery, 0.3);
  g.add(b);
  const lab = box(mm(REAL.battery.l) * 0.5, mm(REAL.battery.t) * 1.01, mm(REAL.battery.w) * 0.55, mats.label, 0.02);
  g.add(lab);
  return g;
}
