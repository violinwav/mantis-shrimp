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

![The app with the biological model: component tree on the left, 3D view in the middle, details and joint sliders for the selected raptorial club on the right](docs/media/ui-bio.webp)

## Gallery

| The strike, 400 times slower than life | Metachronal swimming |
|---|---|
| ![Close-up animation of the raptorial appendage loading, releasing and hitting a snail shell](docs/media/strike.gif) | ![Animation of the swimming model: the pleopods beat in a wave that runs from tail to head](docs/media/swim.gif) |
| **Threat display (meral spread)** | **Walking** |
| ![Front-view animation of the model rearing up and spreading its raptorial appendages and antennal scales](docs/media/threat.gif) | ![Animation of the model walking across the sand on its three pairs of walking legs](docs/media/walk.gif) |
| **Robotic twin: spring-loaded strike module** | **Blueprint view in motion** |
| ![Close-up animation of the robot's four-bar strike linkage hitting a load-cell target](docs/media/robot-strike.gif) | ![Animated hidden-line drawing of the swimming animal with its kinematic skeleton](docs/media/blueprint-swim.gif) |

| Biological model | Robotic twin |
|---|---|
| ![Biological model in three-quarter view on the sea floor](docs/media/bio-iso.webp) | ![Robotic twin in three-quarter view on a lab floor](docs/media/robot-iso.webp) |
| ![Biological model from above, showing the segmented trunk and tail fan](docs/media/bio-top.webp) | ![Robotic twin from the side with transparent shells, showing servos and electronics](docs/media/robot-xray.webp) |
| ![Biological model from the front in full threat display](docs/media/bio-threat.webp) | ![Robot inspector: the V-lever of the strike module selected, with material, joint range and drive](docs/media/ui-robot.webp) |

| Blueprint: animal, top view | Blueprint: robot, side view |
|---|---|
| ![Orthographic hidden-line drawing of the animal from above with dimension lines](docs/media/blueprint-top.webp) | ![Orthographic hidden-line drawing of the robot from the side with title block](docs/media/blueprint-robot.webp) |

![The app in blueprint mode with title block, millimetre grid and dimension lines](docs/media/ui-blueprint.webp)

All images are rendered from the running app by `node tools/media.mjs`; the animation frames are
taken at exact clip times, so the GIFs are reproducible.

## Run

```sh
npm install
npm run dev        # http://localhost:5173
npm run build      # static site in dist/
npm test           # model invariants (headless, Node)
node tools/e2e.mjs # browser smoke test; needs the dev server and Google Chrome
node tools/media.mjs # re-render docs/media (needs the dev server, Chrome and ffmpeg)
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

## Research

The peacock mantis shrimp is a hand-sized reef crustacean that keeps turning up in physics,
materials science, optics and robotics papers. It belongs to the stomatopods, an old side branch
of the crustaceans whose raptorial apparatus can be followed through
[Mesozoic fossils](https://pmc.ncbi.nlm.nih.gov/articles/PMC2955030/), and almost every part of
it has been somebody's research programme. This model is an attempt to put those results back
into one animal.

**The strike is a spring, not a punch.** No muscle can contract fast enough to do what the club
does: it reaches 14-23 m/s in under three milliseconds, with accelerations of 65-104 km/s2
([Patek et al. 2004](https://doi.org/10.1038/428819a)). The animal gets there by separating
slow work from fast release. A large extensor muscle spends about 0.7 s bending a stiff part of
its own exoskeleton - the meral-V and the saddle - while a latch holds the arm folded
([Burrows 1969](https://link.springer.com/article/10.1007/BF00299261),
[Zack et al. 2009](https://doi.org/10.1242/jeb.034801),
[Tadayon et al. 2018](https://doi.org/10.1016/j.isci.2018.08.022)). When the latch lets go, the
stored energy returns through a four-bar linkage that turns nine degrees of spring recoil into
the sweep of the whole forelimb ([Patek et al. 2007](https://doi.org/10.1242/jeb.006486)). The
blow lands with up to 1500 N, more than a thousand times the animal's weight, and the water
between club and shell is torn open: a cavitation bubble forms and collapses about 0.4 ms later
as a second impact ([Patek & Caldwell 2005](https://doi.org/10.1242/jeb.01831)). Water also
sets the limit. Gearing the linkage for more speed does not make the strike faster, because
drag grows with it ([McHenry et al. 2012](https://doi.org/10.1242/jeb.061465)).

**The hammer survives its own work.** A tool that hits this hard thousands of times between
moults should shatter. The club does not, because it is a graded composite: a hard, highly
mineralised impact surface sits on layers of chitin fibres stacked in a helix, which force
cracks to twist and stop instead of running through
([Weaver et al. 2012](https://doi.org/10.1126/science.1218764)). The same animals fight each
other, and for that they carry the matching armour: the telson, presented coiled like a shield,
takes a rival's blows and dissipates most of their energy
([Taylor & Patek 2010](https://doi.org/10.1242/jeb.047233)).

**The eyes scan the world instead of photographing it.** Each eye is split by a midband of six
rows of specialised ommatidia that hold a dozen colour channels reaching into the ultraviolet,
plus detectors for polarised light ([Cronin et al. 2014](https://doi.org/10.1098/rstb.2013.0032),
[Kleinlogel & Marshall 2009](https://pmc.ncbi.nlm.nih.gov/articles/PMC2780600/)). The midband
sees only a thin strip of space, so the eyes sweep it across the scene in slow scans, each eye
on its own, in yaw, pitch and roll ([Land et al. 1990](https://doi.org/10.1007/BF00188107),
[Marshall et al. 2014](https://doi.org/10.1098/rstb.2013.0042)). Rolling the eye is itself a
measurement: it lines the polarisation receptors up with the light they are looking at
([Daly et al. 2016](https://doi.org/10.1038/ncomms12140)). The animal also signals in this
channel. Its antennal scales carry a layer of the pigment astaxanthin that works as a polariser,
tilted to tune the signal ([Chiou et al. 2012](https://doi.org/10.1242/jeb.066019)). Smell is
sampled just as actively, with flicks of the antennules that drive water between the sensory
hairs and then hold it there ([Mead & Koehl 2000](https://doi.org/10.1242/jeb.203.24.3795)).

**It swims on a wave.** Five pairs of paddles under the abdomen beat one after the other, the
rearmost first, each pair a fixed fraction of a cycle behind its neighbour, folding on the way
back to cut drag ([Garayev & Murphy 2021](https://doi.org/10.1093/icb/icab052)). The same
metachronal pattern carries krill across oceans and gives mantis shrimps a fast escape
([Campos et al. 2012](https://doi.org/10.1163/193724011X615596)); it is efficient, scalable and
needs nothing more than simple paddles with the right timing.

**Each of these ideas has already left the animal.** Ninjabot reproduced the strike's kinematics
and cavitation on a bench ([Cox et al. 2014](https://doi.org/10.1088/1748-3182/9/1/016014)), a
1.5 g robot showed how the linkage geometry alone can act as the latch
([Steinhardt et al. 2021](https://doi.org/10.1073/pnas.2026833118)), Pleobot rebuilt the
swimming paddles ([Oliveira Santos et al. 2023](https://doi.org/10.1038/s41598-023-36185-2)),
and camera chips now copy the stacked colour and polarisation filters of the midband
([Garcia et al. 2017](https://doi.org/10.1364/OPTICA.4.001263)). What has not been built is the
whole animal. The robotic twin in this project is a sketch of that: one skeleton, every joint
where the animal has it, the spring, the scanning eyes and the paddle wave on the same body.

The full reference list, with the measurements taken from each paper, is in the app under
*About and sources* and in [`src/info/sources.js`](src/info/sources.js).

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
tools/       screenshot, probe, media and browser smoke-test scripts
docs/media/  screenshots and animation GIFs used in this README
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
