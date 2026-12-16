// Renderer, cameras, lights and the three environments (reef, lab, blueprint).
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { sandTextures, hasDOM } from '../core/textures.js';

const CAUSTIC_FRAG = /* glsl */ `
  precision highp float;
  varying vec2 vUv;
  uniform float uTime;
  // Layered sine "caustic" pattern (cheap, tileable enough for a light cookie).
  float caustic(vec2 p, float t) {
    float c = 0.0;
    vec2 i = p;
    float inten = 0.005;
    for (int n = 0; n < 4; n++) {
      float tt = t * (1.0 - (3.5 / float(n + 1)));
      i = p + vec2(cos(tt - i.x) + sin(tt + i.y), sin(tt - i.y) + cos(tt + i.x));
      c += 1.0 / length(vec2(p.x / (sin(i.x + tt) / inten), p.y / (cos(i.y + tt) / inten)));
    }
    c /= 4.0;
    c = 1.17 - pow(c, 1.4);
    return pow(abs(c), 8.0);
  }
  void main() {
    vec2 p = mod(vUv * 6.2831853 * 2.0, 6.2831853) - 250.0;
    float c = caustic(p, uTime * 0.45);
    float vign = smoothstep(0.5, 0.15, distance(vUv, vec2(0.5)));
    gl_FragColor = vec4(vec3(0.28 + c * 2.4) * vign, 1.0);
  }
`;

export class Stage {
  constructor(canvas) {
    this.canvas = canvas;
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: false });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer = renderer;

    this.scene = new THREE.Scene();
    this.persp = new THREE.PerspectiveCamera(32, 1, 2, 6000);
    this.ortho = new THREE.OrthographicCamera(-100, 100, 100, -100, -4000, 8000);
    this.persp.layers.enable(3); // setal fringes
    this.ortho.layers.enable(3);
    this.camera = this.persp;
    this.target = new THREE.Vector3(-18, 2, 0);
    this.persp.position.set(160, 90, 190);

    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.target.copy(this.target);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.09;
    this.controls.minDistance = 25;
    this.controls.maxDistance = 1400;
    this.controls.zoomToCursor = true;
    this.controls.update();

    this.themes = {};
    this._buildEnvMaps();
    this._buildReef();
    this._buildLab();
    this.theme = null;
    this.time = 0;
    this.setTheme('reef');
    this.resize();
  }

  _buildEnvMaps() {
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envLab = pmrem.fromScene(new RoomEnvironment(), 0.03).texture;
    // Underwater environment: bright surface above, blue water column, sandy floor.
    const env = new THREE.Scene();
    const geo = new THREE.SphereGeometry(50, 32, 16);
    const col = [];
    const p = geo.attributes.position;
    const top = new THREE.Color('#7cc4dc');
    const mid = new THREE.Color('#1d6f93');
    const low = new THREE.Color('#0d3348');
    const sand = new THREE.Color('#8b7d5a');
    const c = new THREE.Color();
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i) / 50;
      if (y > 0.25) c.copy(mid).lerp(top, Math.min(1, (y - 0.25) / 0.6));
      else if (y > -0.15) c.copy(low).lerp(mid, (y + 0.15) / 0.4);
      else c.copy(low).lerp(sand, Math.min(1, (-0.15 - y) / 0.5));
      col.push(c.r, c.g, c.b);
    }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    env.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
    const sun = new THREE.Mesh(new THREE.SphereGeometry(9, 16, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 5, 4.6) }));
    sun.position.set(12, 44, 8);
    env.add(sun);
    const fill = new THREE.Mesh(new THREE.SphereGeometry(6, 16, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.5, 3, 3.2) }));
    fill.position.set(-30, 25, -25);
    env.add(fill);
    this.envReef = pmrem.fromScene(env, 0.02).texture;
    pmrem.dispose();
  }

  _buildReef() {
    const g = new THREE.Group();
    g.name = 'theme:reef';
    const hemi = new THREE.HemisphereLight('#c8ecff', '#6a5f48', 1.5);
    g.add(hemi);
    const sun = new THREE.DirectionalLight('#fff4dc', 1.25);
    sun.position.set(90, 260, 120);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    const sc = sun.shadow.camera;
    sc.left = -170;
    sc.right = 170;
    sc.top = 170;
    sc.bottom = -170;
    sc.near = 50;
    sc.far = 600;
    sun.shadow.bias = -0.0006;
    sun.shadow.normalBias = 0.6;
    sun.shadow.radius = 5;
    g.add(sun, sun.target);
    const rim = new THREE.DirectionalLight('#7fd4ff', 1.1);
    rim.position.set(-160, 60, -140);
    g.add(rim);

    // Caustics: an animated light cookie projected by a spot light from above.
    this.causticRT = new THREE.WebGLRenderTarget(256, 256, { depthBuffer: false });
    this.causticRT.texture.wrapS = this.causticRT.texture.wrapT = THREE.RepeatWrapping;
    this.causticMat = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: CAUSTIC_FRAG,
      depthTest: false,
      depthWrite: false,
    });
    this.fsQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.causticMat);
    this.fsScene = new THREE.Scene();
    this.fsScene.add(this.fsQuad);
    this.fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const spot = new THREE.SpotLight('#dff6ff', 3.2, 0, 0.62, 0.6, 0);
    spot.position.set(30, 420, 40);
    spot.target.position.set(-10, 0, 0);
    spot.map = this.causticRT.texture;
    g.add(spot, spot.target);
    this.causticSpot = spot;

    // Seabed
    const { map, bump } = sandTextures();
    if (map) map.repeat.set(9, 9);
    if (bump) bump.repeat.set(5, 5);
    const sand = new THREE.Mesh(
      new THREE.CircleGeometry(1500, 72),
      new THREE.MeshStandardMaterial({ color: '#b9ad8c', map: map ?? null, bumpMap: bump ?? null, bumpScale: 1.6, roughness: 0.96, metalness: 0 }),
    );
    sand.rotation.x = -Math.PI / 2;
    sand.receiveShadow = true;
    sand.name = 'seabed';
    g.add(sand);
    this.seabed = sand;

    // Marine snow
    const N = 420;
    const pts = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) {
      pts[i * 3] = (Math.random() - 0.5) * 900;
      pts[i * 3 + 1] = Math.random() * 320;
      pts[i * 3 + 2] = (Math.random() - 0.5) * 900;
    }
    const snowGeo = new THREE.BufferGeometry();
    snowGeo.setAttribute('position', new THREE.BufferAttribute(pts, 3));
    // soft round sprite so the particles do not render as squares
    let dot = null;
    if (hasDOM) {
      const c = document.createElement('canvas');
      c.width = c.height = 32;
      const g = c.getContext('2d');
      const grad = g.createRadialGradient(16, 16, 0, 16, 16, 16);
      grad.addColorStop(0, 'rgba(255,255,255,1)');
      grad.addColorStop(0.5, 'rgba(255,255,255,0.6)');
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = grad;
      g.fillRect(0, 0, 32, 32);
      dot = new THREE.CanvasTexture(c);
    }
    const snow = new THREE.Points(snowGeo, new THREE.PointsMaterial({ color: '#d8f2ff', map: dot, size: 1.3, sizeAttenuation: true, transparent: true, opacity: 0.55, depthWrite: false }));
    snow.name = 'snow';
    g.add(snow);
    this.snow = snow;

    this.themes.reef = {
      group: g,
      background: new THREE.Color('#0c4a63'),
      fog: new THREE.FogExp2('#0f5a74', 0.00115),
      env: this.envReef,
      envIntensity: 0.75,
      toneMapping: THREE.ACESFilmicToneMapping,
      exposure: 1.0,
    };
    this.scene.add(g);
  }

  _buildLab() {
    const g = new THREE.Group();
    g.name = 'theme:lab';
    g.add(new THREE.HemisphereLight('#ffffff', '#b8bcc4', 0.9));
    const key = new THREE.DirectionalLight('#ffffff', 2.4);
    key.position.set(140, 300, 180);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    const sc = key.shadow.camera;
    sc.left = -170;
    sc.right = 170;
    sc.top = 170;
    sc.bottom = -170;
    sc.near = 50;
    sc.far = 700;
    key.shadow.bias = -0.0005;
    key.shadow.normalBias = 0.5;
    key.shadow.radius = 6;
    g.add(key, key.target);
    const fill = new THREE.DirectionalLight('#cfe0ff', 0.8);
    fill.position.set(-200, 120, -120);
    g.add(fill);
    const floor = new THREE.Mesh(new THREE.CircleGeometry(1500, 64), new THREE.ShadowMaterial({ color: '#1b2430', opacity: 0.22 }));
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    floor.name = 'floor';
    g.add(floor);
    const grid = new THREE.GridHelper(1000, 100, '#8f98a6', '#c3c9d2');
    grid.material.transparent = true;
    grid.material.opacity = 0.55;
    grid.position.y = 0.05;
    grid.name = 'labgrid';
    g.add(grid);
    this.labGrid = grid;
    this.themes.blueprint = {
      group: new THREE.Group(),
      background: new THREE.Color('#0b3d91'),
      fog: null,
      env: this.envLab,
      envIntensity: 0.9,
      toneMapping: THREE.NoToneMapping,
      exposure: 1.0,
    };
    this.themes.lab = {
      group: g,
      background: new THREE.Color('#dfe3e8'),
      fog: new THREE.Fog('#dfe3e8', 900, 2600),
      env: this.envLab,
      envIntensity: 0.9,
      toneMapping: THREE.NeutralToneMapping,
      exposure: 1.0,
    };
    this.scene.add(g);
  }

  setTheme(name) {
    if (this.theme === name) return;
    this.theme = name;
    for (const [k, t] of Object.entries(this.themes)) t.group.visible = k === name;
    const t = this.themes[name] ?? this.themes.blueprint;
    this.scene.background = t.background;
    this.scene.fog = t.fog;
    this.scene.environment = t.env;
    this.scene.environmentIntensity = t.envIntensity;
    this.renderer.toneMapping = t.toneMapping;
    this.renderer.toneMappingExposure = t.exposure;
  }

  /** Treadmill: scroll the ground under the animal by the distance travelled (mm). */
  scroll(travel, d) {
    const m = this.seabed.material;
    if (m.map) m.map.offset.x = (travel / (3000 / m.map.repeat.x)) % 1;
    if (m.bumpMap) m.bumpMap.offset.x = (travel / (3000 / m.bumpMap.repeat.x)) % 1;
    if (this.labGrid) this.labGrid.position.x = -(travel % 10);
    this._drift = d;
  }

  /** Ground height (world Y of the floor) so the model's feet rest on it. */
  setGround(y) {
    this.seabed.position.y = y;
    for (const t of Object.values(this.themes)) {
      t.group.traverse((o) => {
        if (o.name === 'floor') o.position.y = y;
        if (o.name === 'labgrid') o.position.y = y + 0.05;
      });
    }
    this.groundY = y;
  }

  setProjection(kind) {
    const from = this.camera;
    const to = kind === 'ortho' ? this.ortho : this.persp;
    if (from === to) return;
    const dist = from.position.distanceTo(this.controls.target);
    to.position.copy(from.position);
    to.quaternion.copy(from.quaternion);
    if (to.isOrthographicCamera) {
      // match apparent size at the target distance
      const h = 2 * dist * Math.tan((this.persp.fov * Math.PI) / 360);
      this._orthoHeight = h;
      to.zoom = 1.25;
    } else if (from.isOrthographicCamera) {
      const h = this._orthoHeight / from.zoom;
      const d = h / (2 * Math.tan((this.persp.fov * Math.PI) / 360));
      const dir = new THREE.Vector3().subVectors(from.position, this.controls.target).normalize();
      to.position.copy(this.controls.target).addScaledVector(dir, d);
    }
    this.camera = to;
    this.controls.object = to;
    this.resize();
    this.controls.update();
  }

  /** Move the camera to a named view. dir is the direction from target to camera. */
  setView(name, immediate = false) {
    const views = {
      iso: [0.62, 0.42, 0.66],
      side: [0, 0.02, 1],
      sideL: [0, 0.02, -1],
      top: [0.0001, 1, 0],
      bottom: [0.0001, -1, 0],
      front: [1, 0.04, 0],
      back: [-1, 0.06, 0],
    };
    const d = new THREE.Vector3(...(views[name] ?? views.iso)).normalize();
    const dist = name === 'front' || name === 'back' ? 200 : 300;
    const to = this.target.clone().addScaledVector(d, dist);
    this._tween = { from: this.camera.position.clone(), to, t: immediate ? 1 : 0, tFrom: this.controls.target.clone(), tTo: this.target.clone() };
    if (this.camera.isOrthographicCamera) {
      this._orthoHeight = 2 * dist * Math.tan((this.persp.fov * Math.PI) / 360);
      this.camera.zoom = 1;
      this.resize();
    }
    this.view = name;
    if (immediate) this._stepTween(0);
  }

  /** Orbit the camera about the target by the given angles (radians). */
  orbit(dAzimuth, dPolar) {
    this._tween = null;
    const off = new THREE.Vector3().subVectors(this.camera.position, this.controls.target);
    const sph = new THREE.Spherical().setFromVector3(off);
    sph.theta += dAzimuth;
    sph.phi = Math.min(Math.PI - 0.02, Math.max(0.02, sph.phi + dPolar));
    off.setFromSpherical(sph);
    this.camera.position.copy(this.controls.target).add(off);
    this.camera.lookAt(this.controls.target);
    this.controls.update();
  }

  /** Zoom by a factor (> 1 zooms in). */
  zoom(factor) {
    this._tween = null;
    if (this.camera.isOrthographicCamera) {
      this.camera.zoom = Math.min(12, Math.max(0.3, this.camera.zoom * factor));
      this.camera.updateProjectionMatrix();
    } else {
      const off = new THREE.Vector3().subVectors(this.camera.position, this.controls.target);
      const d = Math.min(this.controls.maxDistance, Math.max(this.controls.minDistance, off.length() / factor));
      this.camera.position.copy(this.controls.target).add(off.setLength(d));
    }
    this.controls.update();
  }

  /** Pan in the view plane by a fraction of the view height. */
  pan(dx, dy) {
    this._tween = null;
    const cam = this.camera;
    const dist = cam.position.distanceTo(this.controls.target);
    const h = cam.isOrthographicCamera ? (cam.top - cam.bottom) / cam.zoom : 2 * dist * Math.tan((cam.fov * Math.PI) / 360);
    const right = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 0);
    const up = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 1);
    const move = right.multiplyScalar(dx * h).add(up.multiplyScalar(dy * h));
    cam.position.add(move);
    this.controls.target.add(move);
    this.controls.update();
  }

  /** Frame a world-space sphere (used when focusing a selected component). */
  focus(center, radius, immediate = false) {
    const dir = new THREE.Vector3().subVectors(this.camera.position, this.controls.target).normalize();
    const dist = Math.max(40, (radius / Math.tan((this.persp.fov * Math.PI) / 360)) * 1.6);
    this._tween = { from: this.camera.position.clone(), to: center.clone().addScaledVector(dir, dist), t: immediate ? 1 : 0, tFrom: this.controls.target.clone(), tTo: center.clone() };
    if (this.camera.isOrthographicCamera) {
      this._zoomTween = { from: this.camera.zoom, to: (this._orthoHeight ?? 260) / (radius * 3.2) };
    }
    if (immediate) this._stepTween(0);
  }

  _stepTween(dt) {
    const tw = this._tween;
    if (!tw) return;
    tw.t = Math.min(1, tw.t + dt / 0.55);
    const k = tw.t * tw.t * (3 - 2 * tw.t);
    this.camera.position.lerpVectors(tw.from, tw.to, k);
    this.controls.target.lerpVectors(tw.tFrom, tw.tTo, k);
    if (this._zoomTween && this.camera.isOrthographicCamera) {
      this.camera.zoom = this._zoomTween.from + (this._zoomTween.to - this._zoomTween.from) * k;
      this.camera.updateProjectionMatrix();
    }
    if (tw.t >= 1) {
      this._tween = null;
      this._zoomTween = null;
    }
  }

  resize() {
    const w = this.canvas.clientWidth || this.canvas.parentElement?.clientWidth || 800;
    const h = this.canvas.clientHeight || this.canvas.parentElement?.clientHeight || 600;
    this.renderer.setSize(w, h, false);
    this.persp.aspect = w / h;
    this.persp.updateProjectionMatrix();
    const oh = (this._orthoHeight ?? 260) / 2;
    this.ortho.left = -oh * (w / h);
    this.ortho.right = oh * (w / h);
    this.ortho.top = oh;
    this.ortho.bottom = -oh;
    this.ortho.updateProjectionMatrix();
    this.width = w;
    this.height = h;
    this.onResize?.(w, h, this.renderer.getPixelRatio());
  }

  update(dt, animate = true) {
    if (animate) this.time += dt;
    this._stepTween(dt);
    this.controls.update();
    if (this.theme === 'reef') {
      this.causticMat.uniforms.uTime.value = this.time;
      const prev = this.renderer.getRenderTarget();
      this.renderer.setRenderTarget(this.causticRT);
      this.renderer.render(this.fsScene, this.fsCam);
      this.renderer.setRenderTarget(prev);
      if (animate) {
        const p = this.snow.geometry.attributes.position;
        for (let i = 0; i < p.count; i++) {
          let y = p.getY(i) - dt * 3.2;
          if (y < this.groundY) y += 320;
          p.setY(i, y);
          let x = p.getX(i) + Math.sin(this.time * 0.4 + i) * dt * 1.5 - (this._drift ?? 0);
          if (x < -450) x += 900;
          p.setX(i, x);
        }
        p.needsUpdate = true;
      }
    }
  }

  render() {
    this.renderer.setRenderTarget(null);
    this.renderer.render(this.scene, this.camera);
  }
}

export { hasDOM };
