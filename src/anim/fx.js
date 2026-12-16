// Scene props for the strike clip: a target placed exactly where the dactyl
// heel arrives, and the cavitation bubble that forms between heel and target.
import * as THREE from 'three';
import { STRIKE } from './clips.js';

const HEEL_LOCAL = new THREE.Vector3(0.5, 4.25, 0); // outer (impact) face of the dactyl heel
const HEEL_DIR = new THREE.Vector3(0, 1, 0);

function shellGeometry() {
  // simple turbinate snail shell: whorls of decreasing size along a tilted axis
  const geos = [];
  let r = 4.6;
  let y = 0;
  for (let i = 0; i < 5; i++) {
    const g = new THREE.SphereGeometry(r, 20, 14);
    g.scale(1, 0.8, 1);
    g.translate(0, y, 0);
    geos.push(g);
    y += r * 0.72;
    r *= 0.66;
  }
  return geos;
}

export class StrikeFX {
  constructor(model, animator, clips) {
    this.model = model;
    this.animator = animator;
    this.clips = clips;
    this.group = new THREE.Group();
    this.group.name = 'strike-fx';
    this.group.visible = false;

    // biological target: a snail on a small rock
    this.snail = new THREE.Group();
    const shellMat = new THREE.MeshPhysicalMaterial({ color: '#d9c7a2', roughness: 0.5, clearcoat: 0.3 });
    for (const g of shellGeometry()) {
      const m = new THREE.Mesh(g, shellMat);
      m.castShadow = true;
      m.receiveShadow = true;
      this.snail.add(m);
    }
    this.snail.rotation.set(0.5, 0.3, -0.9);
    // robotic target: a strike plate on a load-cell post
    this.plate = new THREE.Group();
    const steel = new THREE.MeshStandardMaterial({ color: '#9aa3ad', metalness: 0.85, roughness: 0.35 });
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(5.5, 5.5, 1.6, 32), steel);
    disc.rotation.z = Math.PI / 2;
    const cell = new THREE.Mesh(new THREE.BoxGeometry(5, 6, 6), new THREE.MeshStandardMaterial({ color: '#2b3a4a', metalness: 0.5, roughness: 0.5 }));
    cell.position.x = 3.4;
    this.plate.add(disc, cell);
    this.plate.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });
    this.post = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 2.2, 1, 16), new THREE.MeshStandardMaterial({ color: '#6b7078', roughness: 0.8 }));
    this.post.castShadow = true;
    this.post.receiveShadow = true;
    this.targetGroup = new THREE.Group();
    this.targetGroup.add(this.snail, this.plate);
    this.group.add(this.targetGroup, this.post);

    this.bubble = new THREE.Mesh(
      new THREE.SphereGeometry(1, 24, 16),
      new THREE.MeshPhysicalMaterial({ color: '#e8fbff', transparent: true, opacity: 0.42, roughness: 0.05, metalness: 0, depthWrite: false, envMapIntensity: 1.5 }),
    );
    this.bubble.visible = false;
    this.group.add(this.bubble);

    this.impact = {};
    this.prepare();
  }

  /** Forward-kinematic solve of where the heel is at the moment of impact, for each side. */
  prepare() {
    const rig = this.model.rig;
    const save = rig.snapshot();
    rig.root.updateMatrixWorld(true);
    ['R', 'L'].forEach((side, i) => {
      rig.rest();
      this.clips.strike.pose(STRIKE.tImpact + i * STRIKE.total - 1e-4, null);
      rig.applyAll();
      rig.root.updateMatrixWorld(true);
      const dactyl = this.model.ctx.rap[side].dactyl.joint;
      const p = HEEL_LOCAL.clone();
      dactyl.localToWorld(p);
      const q = HEEL_LOCAL.clone().add(HEEL_DIR);
      dactyl.localToWorld(q);
      // positions are kept relative to the rig root so the props follow the stance height
      const dir = q.sub(p).normalize();
      this.impact[side] = { point: rig.root.worldToLocal(p.clone()), dir };
    });
    rig.restore(save);
    rig.applyAll();
  }

  update(skin) {
    const anim = this.animator;
    const st = anim.strike;
    const on = anim.name === 'strike' && !!st;
    this.group.visible = on;
    if (!on) return;
    const rigRoot = this.model.rig.root;
    const imp = this.impact[st.side];
    const p = rigRoot.localToWorld(imp.point.clone());
    const since = st.sinceImpact;
    const jolt = since > 0 ? 0.9 * Math.exp(-since * 9) * Math.cos(since * 40) : 0;
    this.snail.visible = skin === 'bio';
    this.plate.visible = skin !== 'bio';
    const r = skin === 'bio' ? 4.4 : 0.8;
    this.targetGroup.position.copy(p).addScaledVector(imp.dir, r + jolt);
    if (skin !== 'bio') {
      // face the plate towards the incoming heel
      this.plate.quaternion.setFromUnitVectors(new THREE.Vector3(-1, 0, 0), imp.dir.clone().negate());
    }
    const groundY = rigRoot.position.y - this.model.stanceHeight;
    const top = this.targetGroup.position.y - (skin === 'bio' ? 3.4 : 3.2);
    const h = Math.max(0.5, top - groundY);
    this.post.scale.set(skin === 'bio' ? 2.6 : 1, h, skin === 'bio' ? 2.2 : 1);
    this.post.position.set(this.targetGroup.position.x + (skin === 'bio' ? 0 : 3.4 * imp.dir.x), groundY + h / 2, this.targetGroup.position.z + (skin === 'bio' ? 0 : 3.4 * imp.dir.z));
    // cavitation bubble: grows for ~0.2 ms after impact, collapses by ~0.45 ms
    let br = 0;
    if (since > 0 && since < STRIKE.bubble) {
      const u = since / STRIKE.bubble;
      br = 3.0 * Math.sin(Math.PI * Math.min(1, u / 0.9)) ** 0.7;
    }
    this.bubble.visible = br > 0.02;
    this.bubble.scale.setScalar(Math.max(br, 0.001));
    this.bubble.position.copy(p).addScaledVector(imp.dir, 0.4);
  }
}
