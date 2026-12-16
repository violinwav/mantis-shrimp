# Mantis shrimp: articulated 3D model, robotic twin and blueprint

Interactive, animated 3D model of the peacock mantis shrimp (*Odontodactylus scyllarus*) in
plain JavaScript and three.js. Everything is generated procedurally; there are no mesh assets.

- **Biological model**: 138 mm reference specimen with all body somites and appendages as
  separate, jointed parts.
- **Robotic twin**: a 5:1 concept design (690 mm) on exactly the same joint skeleton, built
  from off-the-shelf components drawn at their real, scaled size.
- **Blueprint view**: no shaded surfaces, only a hidden-line drawing of every part plus the
  kinematic skeleton, in orthographic projection on a millimetre grid.
- Click any part (or pick it in the component list) for a description, its joint ranges with
  sliders, its sources and - for robot parts - manufacturer data.

## Run

```sh
npm install
npm run dev        # http://localhost:5173
npm run build      # static site in dist/
npm test           # model invariants (headless, Node)
node tools/e2e.mjs # browser smoke test; needs the dev server and Google Chrome
```

## Controls

| Action | Mouse / touch | Keyboard (3D view focused) |
|---|---|---|
| Orbit | drag | arrow keys |
| Pan | right-drag / two-finger drag | Shift + arrow keys |
| Zoom | wheel / pinch | `+` and `-` |
| Select a part | click | pick it in the component list |
| Frame a part | double-click | select it in the component list |
| View presets | toolbar buttons | `1` to `5` |
| Play / pause | toolbar button | Space |
| Clear selection | click empty space | Escape |

Moving a joint slider switches to **Manual pose**; the pose is then yours to set joint by joint.
The address bar follows the current model, render mode, animation and selection, so a view can
be shared as a link.

## How it is built

```
src/
  core/      geometry helpers (lofts, blades, tubes), kinematic rig, procedural textures
  model/     skeleton and biological skin, one file per body region
  model/robot/  parts library (servos, bearings, electronics) and the robotic skin
  anim/      joint-space animation clips, eye and antennule behaviours, strike effects
  view/      stage and lighting, blueprint renderer, picking and highlighting
  info/      part descriptions, robot parts catalogue, literature sources
  ui/        toolbar, component tree, details panel
tests/       invariants: anatomy counts, published proportions, joint limits, parts list
tools/       screenshot, probe and browser smoke-test scripts
```

One rig drives everything. A segment is a rigid body plus the joint that attaches it to its
parent; every degree of freedom has an axis and limits. Animations only write joint angles, so
the animal, the robot and the blueprint always move identically. Left appendages are the right
ones mirrored.

## Accuracy

What follows the literature (sources are listed in the app under *About and sources* and cited
per part):

- Body plan, article counts of every appendage, telson and uropod armature, colour pattern:
  Manning 1967, Ahyong 2001 and 2012, Calman 1909, Haug et al. 2010 and 2012.
- Proportions: Manning's measurement table (carapace 0.22-0.26 of total length, abdominal
  somite 5 about as wide as the carapace is long, telson, antennal scale, cornea).
- Strike: spring loading over ~0.7 s, meral-V rotation of 9 degrees, 0.9 ms slide and 1.8 ms
  sweep, impact after roughly 36 degrees of sweep, cavitation collapse ~0.4 ms later (Patek et
  al. 2004, 2005, 2007). The release is shown 400 times slower than life.
- Eyes: independent yaw, pitch and torsion over more than 90 degrees each, slow scans across
  the midband, three pseudopupils (Land et al. 1990, Daly et al. 2016-2018, Marshall et al. 2014).
- Swimming: 3.6 Hz beat, stroke from 27-40 to 126-143 degrees, 15 % phase lag running tail to
  head, rami folding on recovery (Garayev & Murphy 2021).

What is an estimate:

- Shapes are reconstructions fitted to the descriptions and to field photographs, not a scan.
- Joint ranges without a published measurement are tagged "estimated" in the app.
- The walking gait is illustrative; stomatopod gait has not been quantified.
- Mouthparts are simplified; male-specific structures are not modelled.

## The robot

A concept, not a validated design. It keeps the animal's joints and uses 65 DYNAMIXEL servos
(43 XC330-T288-T, 9 XL430-W250-T, 13 XM430-W350-T) on 11.1 V buses, a Raspberry Pi 5, two
miniature cameras as eyes and standard bearings, springs and Dyneema line. Two assemblies are
original designs made from catalogue parts:

- **Strike module**: a four-bar, latch-mediated spring joint with the link proportions of the
  animal's merus. A winder servo plays the extensor muscle, torsion springs and a leaf spring
  play the meral-V and saddle, and an over-centre geometry releases the strike without a latch
  actuator.
- **Eye gimbal**: a tendon-driven three-axis mount, so each camera can yaw, pitch and roll like
  the animal's eye while its servos stay in the body. With a linear polariser in front of the
  lens, rolling the eye analyses polarisation.

Component data in `src/info/robot.js` were copied from the manufacturers' pages (checked
2026-11-11). Known limits - leg torque in air, waterproofing, tight packaging in the carapace -
are listed in the app under *Bill of materials*.
