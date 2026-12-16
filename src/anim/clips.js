// Animation clips. Every clip is a pure function of time that writes joint
// angles (degrees) into the shared rig, starting from the rest pose.
//
// Values tagged [lit] come from the literature (see src/info/sources.js);
// everything else is an illustrative reconstruction within the joint limits.
import * as THREE from 'three';
import { SIDES } from '../model/util.js';

const TAU = Math.PI * 2;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const sm = (a, b, x) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const lerp = (a, b, t) => a + (b - a) * t;
const frac = (x) => x - Math.floor(x);
const wob = (t, seed) => (Math.sin(1.3 * t + seed) + 0.5 * Math.sin(2.9 * t + 1.7 * seed) + 0.25 * Math.sin(5.3 * t + 0.3 * seed)) / 1.75;

/** Strike timeline in display seconds. The release is shown 400x slower than life. */
export const STRIKE = {
  slowMo: 400,
  aim: 0.8,
  load: 0.7, // [lit] spring loading takes on the order of 700 ms
  slide: 0.36, // [lit] 0.9 ms: carpus slides/rotates first
  sweep: 0.72, // [lit] 1.8 ms: carpus + propodus + dactyl sweep as one striking body
  bubble: 0.18, // [lit] cavitation bubble collapses ~0.39-0.48 ms after impact
  hold: 0.45,
  recover: 0.9,
  pause: 0.8,
  meralV: 9, // [lit] meral-V rotation 9 +/- 5 deg
  latched: 3,
  slideTo: 9,
  impact: 39, // [lit] excursion of the striking body before impact 25 +/- 9 deg (max 42)
};
STRIKE.tLoad = STRIKE.aim;
STRIKE.tSlide = STRIKE.tLoad + STRIKE.load;
STRIKE.tSweep = STRIKE.tSlide + STRIKE.slide;
STRIKE.tImpact = STRIKE.tSweep + STRIKE.sweep;
STRIKE.tHold = STRIKE.tImpact + STRIKE.bubble;
STRIKE.tRecover = STRIKE.tHold + STRIKE.hold;
STRIKE.tPause = STRIKE.tRecover + STRIKE.recover;
STRIKE.total = STRIKE.tPause + STRIKE.pause;

/** Pleopod stroke [lit: Garayev & Murphy 2021, O. scyllarus]. */
export const SWIM = {
  freq: 3.6, // Hz at ~0.2 m/s
  lag: 0.15, // phase lag between adjacent pairs, as a fraction of the cycle
  duty: 0.43, // power stroke fraction of the cycle
  max: [91, 95, 100, 104, 108], // stroke amplitude of pairs 1..5 (deg from the retracted rest)
  foldRecovery: 77, // rami fold back to ~103 deg from the protopod during recovery
  foldPower: -10, // ~190 deg (slightly hyper-extended) during the power stroke
  speed: 200, // mm/s
};

export function makeClips(model) {
  const { ctx } = model;
  const { segs, head, rap, thor, pleopods, uropods } = ctx;
  const AS = ['as1', 'as2', 'as3', 'as4', 'as5'].map((id) => segs[id]);
  const both = (obj, fn) => SIDES.forEach((s) => fn(obj[s], s));

  const { rig } = model;
  const _hip = new THREE.Vector3();
  const _tip = new THREE.Vector3();
  /**
   * Keep the walking legs on the ground: after a pose is written, trim each
   * hip's levation so the leg tip sits at ground height (plus an optional
   * per-leg lift for swing phases). One Newton step is enough for the few
   * millimetres involved.
   */
  function plantFeet(lift = null) {
    rig.applyAll();
    rig.root.updateMatrixWorld(true);
    const ground = rig.root.position.y - model.stanceHeight;
    for (const n of [1, 2, 3]) {
      both(thor.per[n], (leg, s) => {
        const up = lift ? lift(n, s) : 0;
        if (up === null) return; // leg deliberately off the ground
        const d = leg.p1.dofs[1];
        for (let it = 0; it < 3; it++) {
          leg.p1.joint.getWorldPosition(_hip);
          _tip.set(leg.w2.len, 0, 0);
          leg.w2.joint.localToWorld(_tip);
          const r = Math.hypot(_tip.x - _hip.x, _tip.z - _hip.z);
          const err = _tip.y - (ground + up);
          if (r < 1 || Math.abs(err) < 0.05) break;
          leg.p1.set('levate', clamp(leg.p1.get('levate') - (err / r) * (180 / Math.PI), d.min, d.max));
          leg.p1.apply();
          leg.p1.root.updateMatrixWorld(true);
        }
      });
    }
  }

  // ---- shared building blocks -------------------------------------------
  // Pitching happens about the carapace's hind margin; the walking legs sit ~7 mm
  // behind it, so the body is raised a little to keep the leg bases at their height.
  const LEG_ARM = 7.2;
  const levateRest = (leg) => leg.p1.dofs[1].rest;
  function stand(pitch = 5, heave = 0) {
    segs.body.set('pitch', pitch);
    segs.body.set('heave', heave + LEG_ARM * Math.sin((pitch * Math.PI) / 180));
    AS.forEach((s) => s.set('flex', 2));
    segs.as6.set('flex', 3);
    segs.telson.set('flex', -4);
    both(uropods, (u) => {
      u.proto.set('spread', 12);
      u.exo1.set('fan', 8);
      u.endo.set('fan', 6);
    });
  }

  /**
   * Metachronal pleopod beat. phase 0..1; pair 5 leads and each pair in front
   * of it lags by `lag` of a cycle, so the wave travels tail -> head.
   */
  function beatPleopods(phase, amp, o = {}) {
    const duty = o.duty ?? SWIM.duty;
    const base = o.base ?? 0;
    pleopods.forEach((pair, i) => {
      const p = frac(phase - (o.lag ?? SWIM.lag) * (4 - i));
      const max = Array.isArray(amp) ? amp[i] : amp;
      let swing;
      let fold;
      let spread;
      if (p < duty) {
        const u = p / duty; // power stroke: protracted -> retracted
        swing = (max * (1 + Math.cos(Math.PI * u))) / 2;
        fold = (o.foldPower ?? SWIM.foldPower) * Math.sin(Math.PI * u);
        spread = 10 * Math.sin(Math.PI * u);
      } else {
        const u = (p - duty) / (1 - duty); // recovery: rami fold back
        swing = (max * (1 - Math.cos(Math.PI * u))) / 2;
        fold = (o.foldRecovery ?? SWIM.foldRecovery) * Math.sin(Math.PI * u) ** 0.8;
        spread = -8 * Math.sin(Math.PI * u);
      }
      both(pair, (pl) => {
        pl.proto.set('swing', base + swing);
        pl.exo.set('fold', fold);
        pl.endo.set('fold', fold);
        pl.exo.set('spread', spread);
        pl.endo.set('spread', spread);
      });
    });
  }

  function fidget(t, amount = 1) {
    // small autonomous movements of the feeding maxillipeds and antennal scales
    for (const n of [3, 4, 5]) {
      both(thor.mxp[n], (m, s) => {
        const k = n * 1.7 + (s === 'L' ? 2.1 : 0);
        m.merus.set('flex', 4 * amount * wob(t * 0.9, k));
        m.carpus.set('flex', 5 * amount * wob(t * 1.1, k + 1));
        m.dact.set('open', 12 + 10 * amount * (0.5 + 0.5 * wob(t * 0.8, k + 2)));
      });
    }
    both(head.a2, (a, s) => {
      const k = s === 'L' ? 1.3 : 0;
      a.scale1.set('sweep', 4 * amount * wob(t * 0.5, 4 + k));
      a.scale.set('twist', 62 + 5 * amount * wob(t * 0.45, 5 + k));
    });
    both(head.a1, (a, s) => {
      const k = s === 'L' ? 2.6 : 0;
      a.p1.set('yaw', 6 * amount * wob(t * 0.42, 6 + k));
      a.p1.set('pitch', 6 * amount * wob(t * 0.37, 7 + k));
      a.p2.set('flex', 6 * amount * wob(t * 0.5, 8 + k));
      a.p3.set('flex', 6 * amount * wob(t * 0.55, 9 + k));
    });
    both(thor.mxp1, (m, s) => {
      const k = s === 'L' ? 0.9 : 0;
      m.merus.set('flex', 3 * amount * wob(t * 0.6, 10 + k));
      m.carpus.set('flex', 4 * amount * wob(t * 0.7, 11 + k));
    });
  }

  // ---- clips --------------------------------------------------------------
  const idle = {
    name: 'idle',
    label: 'Idle (standing, ventilating)',
    eval(t, dt, anim) {
      anim.eyeBias = null;
      stand(5 + 0.5 * Math.sin(t * 0.9), 0.35 * Math.sin(t * 1.1));
      beatPleopods(t * 1.4, 22, { duty: 0.5, foldRecovery: 26, foldPower: -4, base: 2 });
      fidget(t, 1);
      // periodic eye grooming with the first maxilliped (right side)
      const g = frac(t / 9);
      const reach = sm(0.62, 0.7, g) * (1 - sm(0.9, 0.97, g));
      if (reach > 0) {
        const m = thor.mxp1.R;
        const stroke = Math.sin(t * 9) * reach;
        m.coxa.set('elevate', 22 * reach);
        m.coxa.set('abduct', 6 * reach);
        m.merus.set('flex', 16 * reach);
        m.carpus.set('flex', 18 * reach + 8 * stroke);
        m.prop.set('flex', 14 * reach + 10 * stroke);
      }
      plantFeet();
    },
    status: (t, anim) => (anim.skin === 'robot' ? 'Standing on the six legs; the pleopod paddles sweep gently in a tail-to-head wave.' : 'Standing on the three pairs of pereiopods; pleopods beat gently to ventilate the gills.'),
  };

  const TRIPOD = { R: [0, 0.5, 0], L: [0.5, 0, 0.5] };
  const walk = {
    name: 'walk',
    label: 'Walk',
    groundSpeed: 34,
    eval(t, dt, anim) {
      anim.eyeBias = { yaw: 10, pitch: -8, range: 20 };
      const f = 2.6;
      const duty = 0.6;
      const A = 17;
      stand(4, 0.5 * Math.sin(t * f * TAU * 2));
      segs.body.set('roll', 1.2 * Math.sin(t * f * TAU));
      segs.body.set('yaw', 1.0 * Math.sin(t * f * TAU + 0.6));
      const lifts = { R: [0, 0, 0], L: [0, 0, 0] };
      for (const n of [1, 2, 3]) {
        both(thor.per[n], (leg, s) => {
          const p = frac(t * f + TRIPOD[s][n - 1]);
          const rest = leg.p1.dofs[0].rest;
          let pro;
          let lift = 0;
          if (p < duty) pro = lerp(A, -A, p / duty);
          else {
            const u = (p - duty) / (1 - duty);
            pro = lerp(-A, A, u * u * (3 - 2 * u));
            lift = Math.sin(Math.PI * u);
          }
          lifts[s][n - 1] = lift;
          leg.p1.set('promote', rest + pro);
          leg.w1.set('flex', -18 * lift);
          leg.w2.set('flex', 8 * lift);
        });
      }
      beatPleopods(t * 1.4, 16, { duty: 0.5, foldRecovery: 20, foldPower: -4, base: 2 });
      fidget(t, 0.6);
      both(head.a1, (a) => a.p1.set('pitch', 8));
      // stance legs stay on the ground, swing legs clear it by up to 4 mm
      plantFeet((n, s) => 4 * lifts[s][n - 1]);
    },
    status: (t, anim) => (anim.skin === 'robot' ? 'Walking: alternating-tripod gait on the three leg pairs (three servos per leg).' : 'Walking on the pereiopods (alternating-tripod stepping shown; stomatopod gait is not quantified in the literature).'),
  };

  const swim = {
    name: 'swim',
    label: 'Swim (pleopod rowing)',
    groundSpeed: SWIM.speed,
    eval(t, dt, anim) {
      anim.eyeBias = { yaw: 12, pitch: -6, range: 16 };
      segs.body.set('pitch', -2 + 1.2 * Math.sin(t * SWIM.freq * TAU));
      segs.body.set('heave', 34 + 1.5 * Math.sin(t * 1.7));
      AS.forEach((s, i) => s.set('flex', 1 + 1.2 * Math.sin(t * SWIM.freq * TAU - i * 0.7)));
      segs.telson.set('flex', -2);
      beatPleopods(t * SWIM.freq, SWIM.max);
      // legs trail backwards, tucked against the body
      for (const n of [1, 2, 3]) {
        both(thor.per[n], (leg) => {
          leg.p1.set('promote', -32 - 4 * n);
          leg.p1.set('levate', levateRest(leg) + 22);
          leg.p3.set('flex', 12);
          leg.w1.set('flex', 18);
          leg.w2.set('flex', 10);
        });
      }
      // antennal scales held out as bow planes, tail fan spread
      both(head.a2, (a) => {
        a.scale1.set('sweep', 22);
        a.scale1.set('elevate', -4);
        a.scale.set('twist', 8 + 4 * Math.sin(t * 2.1));
      });
      both(head.a1, (a) => {
        a.p1.set('yaw', -8);
        a.p1.set('pitch', -6);
      });
      both(uropods, (u) => {
        u.proto.set('spread', 30);
        u.exo1.set('fan', 18);
        u.endo.set('fan', 14);
      });
      for (const n of [3, 4, 5]) both(thor.mxp[n], (m) => m.coxa.set('elevate', 14));
    },
    status: () => `Metachronal pleopod rowing at ${SWIM.freq} Hz: pair 5 leads, each pair ahead lags by ${Math.round(SWIM.lag * 100)}% of the cycle; rami fold on the recovery stroke.`,
  };

  function strikePose(t, anim) {
    const k = Math.floor(t / STRIKE.total);
    const side = k % 2 === 0 ? 'R' : 'L';
    const u = t - k * STRIKE.total;
    const r = rap[side];
    stand(5 - 3 * sm(0, STRIKE.aim, u) * (1 - sm(STRIKE.tRecover, STRIKE.tPause, u)));
    const aim = sm(0, STRIKE.aim, u) * (1 - sm(STRIKE.tRecover, STRIKE.tPause, u));
    segs.body.set('surge', 2.5 * aim);
    r.merus.set('flex', -34 * aim);
    r.ischium.set('flex', 9 * aim);
    r.coxa.set('yaw', -5 * aim);
    // spring loading: extensor contracts against the latch
    const load = sm(STRIKE.tLoad, STRIKE.tSlide, u);
    let meralV = STRIKE.meralV * load;
    let saddle = 100 * load;
    let carpus = lerp(6, STRIKE.latched, load);
    if (u >= STRIKE.tSlide && u < STRIKE.tSweep) {
      const s = (u - STRIKE.tSlide) / STRIKE.slide;
      carpus = lerp(STRIKE.latched, STRIKE.slideTo, s * s);
      meralV = lerp(STRIKE.meralV, 6.5, s);
      saddle = lerp(100, 72, s);
    } else if (u >= STRIKE.tSweep && u < STRIKE.tImpact) {
      const s = (u - STRIKE.tSweep) / STRIKE.sweep;
      carpus = lerp(STRIKE.slideTo, STRIKE.impact, s * s); // angular velocity rises until impact
      meralV = lerp(6.5, 0, s);
      saddle = lerp(72, 0, s);
    } else if (u >= STRIKE.tImpact && u < STRIKE.tRecover) {
      const s = sm(STRIKE.tImpact, STRIKE.tImpact + 0.14, u);
      carpus = lerp(STRIKE.impact, STRIKE.impact - 6, s); // rebound off the target
      meralV = 0;
      saddle = 0;
    } else if (u >= STRIKE.tRecover) {
      carpus = lerp(STRIKE.impact - 6, 6, sm(STRIKE.tRecover, STRIKE.tPause, u));
      meralV = 0;
      saddle = 0;
    }
    r.meralV.set('rot', meralV);
    r.saddle.set('load', saddle);
    r.carpus.set('extend', carpus);
    if (anim) {
      anim.strike = {
        side,
        u,
        loading: u >= STRIKE.tLoad && u < STRIKE.tSlide,
        releasing: u >= STRIKE.tSlide && u < STRIKE.tImpact,
        sinceImpact: u - STRIKE.tImpact,
      };
    }
    return { side, u };
  }

  const strike = {
    name: 'strike',
    label: 'Strike (smash)',
    STRIKE,
    eval(t, dt, anim) {
      anim.eyeBias = { yaw: 22, pitch: -22, range: 6 };
      strikePose(t, anim);
      beatPleopods(t * 1.4, 14, { duty: 0.5, foldRecovery: 18, foldPower: -4, base: 2 });
      fidget(t, 0.4);
      plantFeet();
    },
    exit(anim) {
      anim.strike = null;
    },
    pose: strikePose,
    status(t, anim) {
      const u = t % STRIKE.total;
      const robot = anim.skin === 'robot';
      if (u < STRIKE.tLoad) return robot ? 'Aiming: shoulder and elevation servos lower the merus towards the target.' : 'Aiming: the merus is lowered towards the target.';
      if (u < STRIKE.tSlide) return robot ? 'Loading: the winder servo reels in the tendon for ~0.7 s; the V-lever turns 9 degrees against its torsion springs and the leaf spring bows, while the linkage holds the striking beam.' : 'Loading: the lateral extensor muscle contracts for ~0.7 s; the saddle and meral-V flex and store elastic energy while the flexor-held sclerites latch the carpus.';
      if (u < STRIKE.tSweep) return robot ? 'Release: the linkage passes over centre and the carpus coupler starts to turn.' : 'Release: flexors relax, the latch frees and the carpus slides distally (0.9 ms).';
      if (u < STRIKE.tImpact) return robot ? 'Sweep: the springs drive the V-lever back and the four-bar linkage swings the striking beam.' : 'Sweep: the meral-V springs back and drives carpus, propodus and dactyl as one striking body (1.8 ms, up to 23 m/s).';
      if (u < STRIKE.tHold) return robot ? 'Impact on the load-cell target. In the animal a cavitation bubble collapses ~0.4 ms later with a second force peak.' : 'Impact (up to ~1500 N), then the cavitation bubble between heel and target collapses ~0.4 ms later with a second force peak.';
      if (u < STRIKE.tRecover) return 'Rebound.';
      return robot ? 'Recovery: the winder pays out and the arm re-folds.' : 'Recovery: the flexor muscles re-fold the appendage.';
    },
    timeScale(t) {
      const u = t % STRIKE.total;
      return u >= STRIKE.tSlide && u < STRIKE.tHold ? `Slow motion 1:${STRIKE.slowMo} (the animal's strike lasts 2.7 ms)` : '';
    },
  };

  const THREAT = { rise: 1.0, hold: 2.6, fall: 1.0, pause: 1.2 };
  THREAT.total = THREAT.rise + THREAT.hold + THREAT.fall + THREAT.pause;
  const threat = {
    name: 'threat',
    label: 'Threat display (meral spread)',
    eval(t, dt, anim) {
      const u = t % THREAT.total;
      const k = sm(0, THREAT.rise, u) * (1 - sm(THREAT.rise + THREAT.hold, THREAT.rise + THREAT.hold + THREAT.fall, u));
      const tremor = k * Math.sin(t * 31) * 0.6;
      anim.eyeBias = { yaw: lerp(6, 24, k), pitch: lerp(-4, -14, k), range: lerp(30, 5, k) };
      stand(5 + 26 * k);
      // the thorax is raised while the abdomen stays on the ground: the free
      // thoracic somites bend dorsally
      segs.th5.set('flex', -5 * k);
      segs.th6.set('flex', -7 * k);
      segs.th7.set('flex', -7 * k);
      segs.th8.set('flex', -7 * k);
      both(rap, (r) => {
        r.coxa.set('yaw', 68 * k + tremor);
        r.coxa.set('levate', 14 * k);
        r.merus.set('flex', -8 * k);
        r.ischium.set('flex', 6 * k);
      });
      both(head.a2, (a) => {
        a.scale1.set('sweep', 40 * k);
        a.scale1.set('elevate', 14 * k);
        a.scale.set('twist', 62 + 34 * k);
      });
      both(head.a1, (a) => {
        a.p1.set('yaw', 30 * k);
        a.p1.set('pitch', 26 * k);
        a.p2.set('flex', 6 * k);
      });
      for (const n of [1, 2, 3]) {
        both(thor.per[n], (leg) => {
          const rest = leg.p1.dofs[0].rest;
          leg.p1.set('promote', rest + [14, 0, -10][n - 1] * k);
          leg.w1.set('flex', [12, 6, 0][n - 1] * k);
          if (n === 1) leg.p1.set('levate', levateRest(leg) + 8 * k);
        });
      }
      for (const n of [3, 4, 5]) {
        both(thor.mxp[n], (m) => {
          m.coxa.set('abduct', 26 * k);
          m.coxa.set('elevate', 10 * k);
          m.dact.set('open', 12 + 30 * k);
        });
      }
      both(thor.mxp1, (m) => m.coxa.set('abduct', 22 * k));
      both(uropods, (u2) => {
        u2.proto.set('spread', 12 + 18 * k);
        u2.exo1.set('fan', 8 + 12 * k);
      });
      beatPleopods(t * 1.4, 14, { duty: 0.5, foldRecovery: 18, foldPower: -4, base: 2 });
      // the animal rears up on the hind legs and abdomen; the first pair is spread clear of the ground
      plantFeet((n) => (n === 1 ? (k > 0.35 ? null : 0) : 0));
    },
    status: (t, anim) => (anim.skin === 'robot' ? 'Display posture: front raised, raptorial arms and antennal scale blades spread wide.' : 'Meral spread: the thorax is raised and the raptorial appendages, antennal scales, antennules and pereiopods are spread wide.'),
  };

  const manual = {
    name: 'manual',
    label: 'Manual pose (joint sliders)',
    eval() {},
    status: () => 'Manual pose: select a part and move its joint sliders. Animation is frozen.',
  };

  return { idle, walk, swim, strike, threat, manual };
}
