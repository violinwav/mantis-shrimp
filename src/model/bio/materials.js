// Materials for the biological skin. Colour comes mostly from vertex colours
// painted by the geometry builders, plus a few procedural canvas maps.
import * as THREE from 'three';
import { noiseTexture, strandTexture, carapaceTexture, blotchTexture } from '../../core/textures.js';

/** Palette sampled from field photographs of Odontodactylus scyllarus. */
export const PAL = {
  olive: '#4c5e30',
  oliveLight: '#6f7f42',
  oliveDark: '#3b4a28',
  band: '#1d2a1c',
  rim: '#c9521c',
  teal: '#1f9a96',
  blue: '#1c62c9',
  blueBright: '#2f8cff',
  stalk: '#1b93b8',
  red: '#b3201a',
  redDark: '#6e1210',
  orange: '#e0672a',
  pink: '#f3b9a6',
  cream: '#efe6d6',
  white: '#f4f1e8',
  yellow: '#d8b525',
  black: '#101010',
  cornea: '#b98fa0',
  membrane: '#d9cbb4',
  spine: '#e9d9b0',
};

export function makeBioMaterials() {
  const bump = noiseTexture(256, 4, 7);
  if (bump) bump.repeat.set(3, 3);
  const strands = strandTexture();
  const common = { roughness: 0.5, metalness: 0, clearcoat: 0.4, clearcoatRoughness: 0.35, bumpMap: bump, bumpScale: 0.7 };

  const cuticle = new THREE.MeshPhysicalMaterial({ ...common, vertexColors: true });
  cuticle.name = 'cuticle';
  const cuticleDS = cuticle.clone();
  cuticleDS.side = THREE.DoubleSide;
  cuticleDS.name = 'cuticleDS';

  const carapaceMap = carapaceTexture();
  const carapace = new THREE.MeshPhysicalMaterial({ ...common, map: carapaceMap, color: carapaceMap ? '#ffffff' : PAL.olive, side: THREE.DoubleSide });
  carapace.name = 'carapace';

  const blotchMap = blotchTexture();
  if (blotchMap) blotchMap.repeat.set(1.6, 1.2);
  const blotch = new THREE.MeshPhysicalMaterial({ ...common, map: blotchMap, color: blotchMap ? '#ffffff' : PAL.cream, vertexColors: true });
  blotch.name = 'blotch';

  // Iridescent blades (antennal scales, uropods): structural colour.
  const iridescent = new THREE.MeshPhysicalMaterial({
    ...common,
    vertexColors: true,
    roughness: 0.3,
    iridescence: 0.7,
    iridescenceIOR: 1.6,
    iridescenceThicknessMinimum: 180,
    iridescenceThicknessMaximum: 420,
    clearcoat: 0.8,
  });
  iridescent.name = 'iridescent';

  const membrane = new THREE.MeshPhysicalMaterial({ color: PAL.membrane, roughness: 0.75, clearcoat: 0.1 });
  membrane.name = 'membrane';

  const lamella = new THREE.MeshPhysicalMaterial({
    ...common,
    vertexColors: true,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.93,
    roughness: 0.5,
  });
  lamella.name = 'lamella';

  const setae = (hex) => {
    const m = new THREE.MeshStandardMaterial({
      color: hex,
      // setae are thin and translucent: a little self-illumination stands in for light passing through
      emissive: new THREE.Color(hex).multiplyScalar(0.22),
      map: strands,
      alphaTest: strands ? 0.35 : 0,
      transparent: false,
      side: THREE.DoubleSide,
      roughness: 0.85,
      metalness: 0,
    });
    m.name = `setae:${hex}`;
    return m;
  };

  const gill = new THREE.MeshStandardMaterial({ color: '#e7a59a', roughness: 0.9 });
  gill.name = 'gill';

  return {
    cuticle,
    cuticleDS,
    carapace,
    blotch,
    iridescent,
    membrane,
    lamella,
    gill,
    setaeRed: setae('#cf2a20'),
    setaeDark: setae('#5a1512'),
    setaePale: setae('#d9b9a0'),
    cornea: makeCorneaMaterial(),
  };
}

/**
 * Compound-eye cornea. Adds, on top of a physical material:
 *  - the six-row midband as a slightly darker, ridged equatorial stripe,
 *  - a facet lattice,
 *  - three view-dependent pseudopupils (dorsal hemisphere, midband, ventral
 *    hemisphere). Ommatidial axes in the two hemispheres are skewed towards the
 *    midband, so all three regions look at the same strip of space - which is
 *    why a mantis shrimp eye shows three pseudopupils in a line.
 * Object space of the cornea mesh: +X is the optical (stalk) axis, +Y is the
 * dorsal-hemisphere pole, the midband lies in the XZ plane.
 */
export function makeCorneaMaterial() {
  const m = new THREE.MeshPhysicalMaterial({
    color: PAL.cornea,
    roughness: 0.22,
    metalness: 0,
    clearcoat: 1,
    clearcoatRoughness: 0.08,
    iridescence: 0.35,
    iridescenceIOR: 1.4,
    sheen: 0.4,
    sheenColor: new THREE.Color('#ffd0e6'),
  });
  m.name = 'cornea';
  m.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vObjPos;\nvarying vec3 vObjCam;')
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvObjPos = position;\nvObjCam = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz;',
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vObjPos;\nvarying vec3 vObjCam;')
      .replace(
        '#include <color_fragment>',
        /* glsl */ `#include <color_fragment>
        {
          vec3 n = normalize(vObjPos);
          vec3 toCam = normalize(vObjCam - vObjPos);
          float lat = n.y;                       // -1 ventral pole .. +1 dorsal pole
          float band = 1.0 - smoothstep(0.085, 0.11, abs(lat));
          // facet lattice (hexagonal-ish hatch), finer than the midband rows
          float lon = atan(n.z, n.x);
          float hatch = 0.5 + 0.5 * sin(lon * 90.0 + lat * 52.0) * sin(lon * 90.0 - lat * 52.0);
          diffuseColor.rgb *= mix(0.86, 1.0, hatch);
          // six midband rows
          float rows = 0.5 + 0.5 * cos((lat / 0.11) * 3.14159 * 6.0);
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.72, 0.66, 0.74) * (0.75 + 0.25 * rows), band);
          // pseudopupils: where the (skewed) ommatidial axis points at the camera
          float skew = 0.55;
          vec3 axisH = normalize(n - vec3(0.0, sign(lat) * skew * smoothstep(0.1, 0.5, abs(lat)), 0.0));
          float hemi = smoothstep(0.985, 0.996, dot(axisH, toCam)) * (1.0 - band);
          float mid = smoothstep(0.93, 0.99, dot(normalize(vec3(n.x, 0.0, n.z)), normalize(vec3(toCam.x, 0.0, toCam.z)))) * band
                    * smoothstep(-0.2, 0.3, dot(n, toCam));
          float pupil = clamp(hemi + mid, 0.0, 1.0);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.02, 0.012, 0.015), pupil * 0.92);
        }`,
      );
  };
  return m;
}
