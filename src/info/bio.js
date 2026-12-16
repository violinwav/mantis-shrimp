// Descriptions of the biological parts (Odontodactylus scyllarus).
// name: display name ({n} = serial number of the appendage); group: path in the
// component tree; term: formal anatomical term; refs: keys into sources.js.
export const SPECIES = {
  name: 'Peacock mantis shrimp',
  latin: 'Odontodactylus scyllarus',
  authority: '(Linnaeus, 1758)',
  taxonomy: 'Crustacea: Malacostraca: Stomatopoda: Gonodactyloidea: Odontodactylidae',
  specimen: 'Reference specimen: total length 138 mm, carapace length 31 mm (adult; proportions after Manning 1967).',
};

export const BIO = {
  // ------------------------------------------------------------------ trunk
  carapace: {
    name: 'Carapace',
    group: ['Thorax', 'Body'],
    term: 'Carapace (cephalothoracic shield)',
    text: 'Short dorsal shield covering the rear of the head and the first four thoracic somites - only about a third of the body. Margins rounded, no carinae. In life the anterolateral plates carry large dark-brown spots outlined in white (the "leopard" pattern); similar spots usually sit near the rear corners.',
    facts: [['Length', '31 mm (0.22-0.26 of total length)']],
    refs: ['ahyong2012', 'manning1967', 'caldwell'],
  },
  cephalothorax: {
    name: 'Ventral cephalothorax',
    group: ['Thorax', 'Body'],
    term: 'Sternal region of head and thoracic somites 1-4',
    text: 'Underside of the body beneath the carapace. It carries the mouth field and, crowded behind it, the bases of the five pairs of maxillipeds. The ventral surface is red in life.',
    refs: ['haug2012', 'ahyong2001'],
  },
  th5: {
    name: 'Thoracic somite 5',
    group: ['Thorax', 'Body'],
    term: 'Fifth thoracomere',
    text: 'Short somite bearing the fifth maxillipeds. In this species it has no distinct lateral process and is usually completely concealed under the hind edge of the carapace.',
    refs: ['manning1967'],
  },
  th6: { name: 'Thoracic somite 6', group: ['Thorax', 'Body'], term: 'Sixth thoracomere', text: 'First of the three exposed thoracic somites; bears the first pair of walking legs. Lateral process irregularly rounded.', refs: ['manning1967', 'ahyong2012'] },
  th7: { name: 'Thoracic somite 7', group: ['Thorax', 'Body'], term: 'Seventh thoracomere', text: 'Exposed thoracic somite bearing the second pair of walking legs. Lateral process rounded.', refs: ['manning1967', 'ahyong2012'] },
  th8: { name: 'Thoracic somite 8', group: ['Thorax', 'Body'], term: 'Eighth thoracomere', text: 'Last thoracic somite; bears the third pair of walking legs (and, in males, the paired penes at their bases). Sternal keel low and rounded.', refs: ['manning1967', 'calman1909'] },
  as1: { name: 'Abdominal somite 1', group: ['Abdomen', 'Body'], term: 'First pleomere', text: 'The abdomen is subcylindrical and strongly convex, with a compact articulation between somites. Each of somites 1-5 carries a pair of pleopods and has only a marginal carina; the hind margins are orange-red in life.', refs: ['ahyong2001', 'ahyong2012'] },
  as2: { name: 'Abdominal somite 2', group: ['Abdomen', 'Body'], term: 'Second pleomere', text: 'Abdominal somite with a pair of pleopods. The dorsum is olive to bottle green (large males) or reddish brown, often with diffuse banding and a dark lateral spot on each somite.', refs: ['ahyong2001'] },
  as3: { name: 'Abdominal somite 3', group: ['Abdomen', 'Body'], term: 'Third pleomere', text: 'Abdominal somite with a pair of pleopods. The intersegmental joints allow the tight ventral flexion used to turn in the burrow and in the escape response.', refs: ['heitler2000', 'ahyong2001'] },
  as4: { name: 'Abdominal somite 4', group: ['Abdomen', 'Body'], term: 'Fourth pleomere', text: 'Abdominal somite with a pair of pleopods; ends in a small posterolateral spine.', refs: ['ahyong2012'] },
  as5: { name: 'Abdominal somite 5', group: ['Abdomen', 'Body'], term: 'Fifth pleomere', text: 'Widest abdominal somite (about as wide as the carapace is long); ends in a posterolateral spine and bears the last pair of pleopods.', facts: [['Width', '~31 mm (0.93-1.02 carapace lengths)']], refs: ['manning1967', 'ahyong2012'] },
  as6: { name: 'Abdominal somite 6', group: ['Tail fan'], term: 'Sixth pleomere', text: 'Short last somite bearing the uropods. Its dorsal surface has submedian, intermediate and lateral carinae, each ending in a posterior spine.', refs: ['ahyong2012'] },
  telson: {
    name: 'Telson',
    group: ['Tail fan'],
    term: 'Telson',
    text: 'Heavily calcified tail plate, slightly wider than long, not fused to the abdomen. A median carina ends in a spine and is flanked on each side by double accessory median carinae and the submedian, intermediate, lateral and marginal carinae. The hind margin has three pairs of primary teeth (submedian with movable tips, intermediate, lateral), 11-14 small submedian denticles, two intermediate denticles and one lateral denticle per side. In fights it is presented, coiled, as a shield that absorbs an opponent\'s strikes.',
    facts: [['Length', '23.5 mm (0.70-0.82 carapace lengths)'], ['Width : length', '1.01-1.16']],
    refs: ['ahyong2012', 'manning1967', 'taylor2010'],
  },

  // ------------------------------------------------------------------- head
  rostral: { name: 'Rostral plate', group: ['Head', 'Anterior somites'], term: 'Rostral plate', text: 'Small triangular plate, wider than long, movably articulated with the front edge of the carapace and overlying the antennular somite. The apex is sharp and deflexed; the anterior half is grooved.', refs: ['ahyong2012', 'manning1967', 'calman1909'] },
  antennularSomite: { name: 'Antennular somite', group: ['Head', 'Anterior somites'], term: 'Antennular somite', text: 'Stomatopods are unusual in that the two foremost head somites are not covered by the carapace but form separate, movably articulated segments. This one carries the antennules.', refs: ['calman1909', 'haug2012'] },
  ophthalmicSomite: { name: 'Ophthalmic somite', group: ['Head', 'Anterior somites'], term: 'Ophthalmic (ocular) somite', text: 'The most anterior, movably articulated head somite; it carries the two stalked eyes and, dorsally, a pair of small triangular ocular scales.', refs: ['calman1909', 'ahyong2012'] },
  'eye.stalk': { name: 'Eyestalk', group: ['Head', 'Eyes'], term: 'Eyestalk (ocular peduncle)', text: 'Short stalk on which the whole eye is rotated by eight eyecup muscles arranged in six functional groups. Each eye moves independently of the other in yaw, pitch and torsion (roll about the stalk axis), each over more than 90 degrees.', refs: ['jones1994', 'daly2017', 'land1990'] },
  'eye.cornea': {
    name: 'Compound eye',
    group: ['Head', 'Eyes'],
    term: 'Cornea of the apposition compound eye',
    text: 'Nearly spherical ("subglobular") cornea, a little longer than wide, set obliquely on the stalk. An equatorial midband of six rows of enlarged ommatidia divides it into a dorsal and a ventral hemisphere. The optical axes of the two hemispheres are skewed towards each other, so both hemispheres and the midband look at the same narrow strip of space - which is why three dark pseudopupils line up across the eye, and why even a single eye could in principle judge distance.',
    facts: [['Cornea', '~4.7 mm wide x 5.2 mm long'], ['Midband', '6 ommatidial rows']],
    refs: ['manning1967', 'kleinlogel2009', 'marshall2014', 'cronin2014'],
    sub: {
      dorsal: { name: 'Dorsal hemisphere', text: 'Upper half of the eye. Its ommatidia provide spatial and linear-polarisation vision; their axes are skewed down towards the midband so that its acute zone overlaps the field of view of the ventral hemisphere.' },
      midband: { name: 'Midband', text: 'Six rows of large, specialised ommatidia. Rows 1-4 hold the colour channels (twelve narrow-band photoreceptor classes from the UV to the red, tuned by coloured filters); rows 5-6 analyse polarised light, including circular polarisation. The band views a strip only about 10 degrees wide, so the eye scans slowly at right angles to it to build up an image.' },
      ventral: { name: 'Ventral hemisphere', text: 'Lower half of the eye; mirror counterpart of the dorsal hemisphere, its ommatidial axes skewed up towards the midband.' },
    },
  },
  'a1.p1': { name: 'Antennule peduncle, article 1', group: ['Head', 'Antennules'], term: 'First article of the antennular peduncle', text: 'The antennule (first antenna) has a peduncle of three slender articles, in this species 0.67-0.87 carapace lengths in total. The eyes reach to about the end of this first article.', refs: ['ahyong2001', 'ahyong2012', 'manning1967'] },
  'a1.p2': { name: 'Antennule peduncle, article 2', group: ['Head', 'Antennules'], term: 'Second article of the antennular peduncle', text: 'Middle article of the antennular peduncle.', refs: ['calman1909'] },
  'a1.p3': { name: 'Antennule peduncle, article 3', group: ['Head', 'Antennules'], term: 'Third article of the antennular peduncle', text: 'Distal article of the peduncle; it carries the three flagella.', refs: ['calman1909'] },
  'a1.flStalk': { name: 'Common stalk of the outer flagella', group: ['Head', 'Antennules'], term: 'Unsegmented base of the lateral flagella', text: 'The two outer flagella arise together from this short unsegmented stalk; the inner flagellum arises separately. Three flagella per antennule is unique to stomatopods.', refs: ['calman1909'] },
  'a1.flMed': { name: 'Medial flagellum', group: ['Head', 'Antennules'], term: 'Medial (inner) antennular flagellum', text: 'Slender, multi-annulate inner flagellum; mechano- and chemosensory.', refs: ['calman1909'] },
  'a1.flLat': { name: 'Lateral flagellum', group: ['Head', 'Antennules'], term: 'Lateral antennular flagellum', text: 'Second branch of the outer pair of flagella; it arises with the aesthetasc flagellum from the common stalk.', refs: ['calman1909'] },
  'a1.flAes': { name: 'Aesthetasc flagellum', group: ['Head', 'Antennules'], term: 'Aesthetasc-bearing branch of the lateral flagellum', text: 'Olfactory branch: rows of aesthetascs (chemosensory hairs) stand on its distal part. The animal smells by flicking it - a fast outward stroke, in which water penetrates between the hairs, and a return at about half the speed, which holds the sampled water there.', refs: ['mead2000', 'stacey2002'] },
  'a2.proto1': { name: 'Antenna protopod, article 1', group: ['Head', 'Antennae'], term: 'First article of the antennal protopod', text: 'The antenna (second antenna) has a two-article protopod carrying an outer branch - the antennal scale - and an inner branch ending in a flagellum.', refs: ['calman1909'] },
  'a2.proto2': { name: 'Antenna protopod, article 2', group: ['Head', 'Antennae'], term: 'Second article of the antennal protopod', text: 'Distal protopod article; both antennal branches articulate on it.', refs: ['calman1909', 'ahyong2001'] },
  'a2.scale1': { name: 'Antennal scale, basal article', group: ['Head', 'Antennae'], term: 'Proximal article of the antennal exopod', text: 'Small basal article forming the flexible joint on which the scale is swung and tilted.', refs: ['calman1909', 'chiou2012'] },
  'a2.scale': {
    name: 'Antennal scale',
    group: ['Head', 'Antennae'],
    term: 'Antennal scale (scaphocerite; distal article of the exopod)',
    text: 'Large ovate blade, 0.77-0.87 carapace lengths long, fringed all round with red setae; orange-yellow with a dark apex. It works like a submarine bow plane, steering in pitch while swimming, and is a signalling organ: a layer of the carotenoid astaxanthin makes it a polariser whose signal the animal adjusts by tilting the scale.',
    facts: [['Length', '24.8 mm']],
    refs: ['manning1967', 'ahyong2001', 'chiou2012'],
  },
  'a2.endo1': { name: 'Antenna endopod, article 1', group: ['Head', 'Antennae'], term: 'First peduncular article of the antennal endopod', text: 'First of the two elongated proximal articles of the inner antennal branch.', refs: ['calman1909'] },
  'a2.endo2': { name: 'Antenna endopod, article 2', group: ['Head', 'Antennae'], term: 'Second peduncular article of the antennal endopod', text: 'Second elongated article; carries the antennal flagellum. (Some authors count three peduncular articles.)', refs: ['calman1909', 'haug2012'] },
  'a2.flag': { name: 'Antennal flagellum', group: ['Head', 'Antennae'], term: 'Flagellum of the antennal endopod', text: 'Single multi-annulate tactile flagellum.', refs: ['calman1909'] },

  // ------------------------------------------------------------- mouthparts
  labrum: { name: 'Labrum', group: ['Mouthparts'], term: 'Labrum', text: 'Small lip-like lobe at the rear of the hypostome, closing the mouth from in front. Mouthparts are shown simplified.', refs: ['haug2012'] },
  mandible: { name: 'Mandible', group: ['Mouthparts'], term: 'Mandible', text: 'Stout jaw with a toothed incisor process and a molar process that works inside the mouth.', refs: ['haug2012'] },
  'mandible.palp': { name: 'Mandibular palp', group: ['Mouthparts'], term: 'Mandibular palp', text: 'Three-article palp on the mandible.', refs: ['ahyong2012'] },
  maxillule: { name: 'Maxillule', group: ['Mouthparts'], term: 'Maxillule (first maxilla)', text: 'Small mouthpart of two elements (coxa and basipod), each with a biting endite.', refs: ['haug2012'] },
  maxilla: { name: 'Maxilla', group: ['Mouthparts'], term: 'Maxilla (second maxilla)', text: 'Flat, lobed mouthpart of four elements that closes the mouth field from behind.', refs: ['haug2012'] },

  // ------------------------------------------------------------ maxilliped 1
  'mxp1.coxa': { name: 'Maxilliped 1, basal article', group: ['Thorax', 'Maxilliped 1 (grooming limb)'], term: 'Basal article of thoracopod 1', text: 'Thoracopods 1-5 are maxillipeds: each has six articles (one fewer than in other malacostracans, the identity of the proximal ones being unsettled), is subchelate and lacks an exopod. The first is the long, slender cleaning limb.', refs: ['haug2012', 'haug2010', 'calman1909'] },
  'mxp1.ischium': { name: 'Maxilliped 1, ischium', group: ['Thorax', 'Maxilliped 1 (grooming limb)'], term: 'Second article of thoracopod 1', text: 'Second article of the grooming limb.', refs: ['haug2012'] },
  'mxp1.merus': { name: 'Maxilliped 1, merus', group: ['Thorax', 'Maxilliped 1 (grooming limb)'], term: 'Merus of thoracopod 1', text: 'Long third article of the grooming limb.', refs: ['haug2012'] },
  'mxp1.carpus': { name: 'Maxilliped 1, carpus', group: ['Thorax', 'Maxilliped 1 (grooming limb)'], term: 'Carpus of thoracopod 1', text: 'Long fourth article of the grooming limb.', refs: ['haug2012'] },
  'mxp1.propodus': { name: 'Maxilliped 1, propodus', group: ['Thorax', 'Maxilliped 1 (grooming limb)'], term: 'Propodus of thoracopod 1', text: 'Carries a dense brush of fine setae with which the animal wipes its eyes, antennules and other body surfaces.', refs: ['haug2012', 'calman1909'] },
  'mxp1.dactyl': { name: 'Maxilliped 1, dactylus', group: ['Thorax', 'Maxilliped 1 (grooming limb)'], term: 'Dactylus of thoracopod 1', text: 'Minute terminal claw.', refs: ['calman1909'] },
  'mxp.epipod': { name: 'Epipod of maxilliped {n}', group: ['Thorax', 'Maxilliped epipods'], term: 'Epipod', text: 'Lobate epipod on the outer side of the limb base; each of the five maxillipeds has one.', refs: ['haug2012', 'ahyong2012'] },

  // ------------------------------------------------------------- raptorial
  'rap.coxa': { name: 'Raptorial basal article', group: ['Raptorial appendages'], term: 'Basal article (coxa) of thoracopod 2', text: 'The raptorial appendage is the greatly enlarged second thoracopod. Like the other maxillipeds it has six articles. The proximal joints swing the whole limb outwards in the threat display ("meral spread").', refs: ['haug2012', 'haug2010'] },
  'rap.ischium': { name: 'Raptorial ischium', group: ['Raptorial appendages'], term: 'Ischium of thoracopod 2', text: 'Short article with a ventrally directed triangular lobe. It joins the merus short of its proximal end (a "subterminal" ischiomeral articulation, typical of smashers), so the merus projects backwards beyond the joint.', refs: ['ahyong2001'] },
  'rap.merus': {
    name: 'Raptorial merus',
    group: ['Raptorial appendages'],
    term: 'Merus of thoracopod 2',
    text: 'Large swollen article that houses the engine of the strike: the big lateral extensor muscle and the smaller flexors. Its exoskeleton is the spring - stiff on the medial side, thin and flexible on the lateral and dorsal sides, where the saddle, meral-V and ventral bars lie. The muscle is far too slow to power the strike directly; it deforms this spring over about 0.7 s and the energy is released in under 3 ms.',
    refs: ['patek2004', 'patek2007', 'zack2009', 'patek2013'],
  },
  'rap.ventralBar': { name: 'Ventral bar of the merus', group: ['Raptorial appendages'], term: 'Ventral bar', text: 'Mineralised strut running proximally from the base of the meral-V. Together with the meral-V it is the main store of elastic energy.', refs: ['patek2007', 'zack2009'] },
  'rap.saddle': {
    name: 'Saddle',
    group: ['Raptorial appendages'],
    term: 'Meral saddle',
    text: 'Saddle-shaped (hyperbolic-paraboloid) patch of poorly mineralised cuticle on top of the distal merus, with no muscles attached. It becomes more concave as the spring is loaded and springs back on release. Measured in a related species it supplies roughly a tenth of the spring force; the meral-V and ventral bars store most of the energy.',
    refs: ['patek2004', 'patek2007', 'zack2009', 'tadayon2018'],
  },
  'rap.meralV': {
    name: 'Meral-V',
    group: ['Raptorial appendages'],
    term: 'Meral-V',
    text: 'Thick triangular sclerite on the lateral side of the distal merus; its open end bears against the carpus. Loading rotates it proximally by 9 degrees (3-17) about its ventral base; on release it snaps back and pushes the carpus. It is the input link of a four-bar linkage (merus, meral-V, carpus, contracted extensor muscle) that turns this small rotation into the sweep of the striking body.',
    facts: [['Input rotation', '9 +/- 5 deg'], ['Kinematic transmission', '1.9 measured (3.6 modelled)']],
    refs: ['patek2007', 'mchenry2012'],
  },
  'rap.carpus': {
    name: 'Raptorial carpus',
    group: ['Raptorial appendages'],
    term: 'Carpus of thoracopod 2',
    text: 'Small wedge between merus and propodus, and the coupler of the linkage. While the spring is loaded two sclerites in the flexor tendons brace it; when the flexors relax it slides distally (0.9 ms) and then rotates together with propodus and dactylus as one rigid striking body.',
    facts: [['Sweep before impact', '25 +/- 9 deg (max 42)'], ['Angular velocity', '670-990 rad/s']],
    refs: ['patek2007', 'burrows1969', 'patek2004'],
  },
  'rap.propodus': { name: 'Raptorial propodus', group: ['Raptorial appendages'], term: 'Propodus of thoracopod 2', text: 'Folds back beneath the merus at rest. Its opposable margin is irregular, without the spines, pectinations or movable spine of spearing species; the dactylus folds against it.', refs: ['ahyong2012', 'ahyong2001'] },
  'rap.dactyl': {
    name: 'Raptorial dactylus (club)',
    group: ['Raptorial appendages'],
    term: 'Dactylus of thoracopod 2 with inflated heel',
    text: 'The hammer. The base of the dactylus is inflated into a blunt heel which, with the dactylus kept folded, strikes the prey: peak speed 14-23 m/s, acceleration 65-104 km/s2, impact force 400-1500 N (over a thousand body weights), followed about 0.4 ms later by a second blow when the cavitation bubble between heel and target collapses. The heel is a layered composite - a hard hydroxyapatite impact surface over helicoidally wound chitin - that survives thousands of strikes. The inner margin carries two or three small teeth; opened, the dactylus is used to stab soft prey.',
    facts: [['Peak speed', '14-23 m/s'], ['Strike duration', '2.7 ms'], ['Impact force', '400-1501 N'], ['Heel width', '3.7-5.6 mm at CL 27-36 mm']],
    refs: ['patek2004', 'patek2005', 'weaver2012', 'ahyong2012'],
  },

  // ------------------------------------------------------- maxillipeds 3-5
  'mxp.coxa': { name: 'Maxilliped {n}, basal article', group: ['Thorax', 'Maxillipeds 3-5'], term: 'Basal article of thoracopod {n}', text: 'Maxillipeds 3-5 are small subchelate limbs clustered behind the mouth; they hold, turn and tear food.', refs: ['haug2012', 'calman1909'] },
  'mxp.ischium': { name: 'Maxilliped {n}, ischium', group: ['Thorax', 'Maxillipeds 3-5'], term: 'Second article of thoracopod {n}', text: 'Second of the six articles.', refs: ['haug2012'] },
  'mxp.merus': { name: 'Maxilliped {n}, merus', group: ['Thorax', 'Maxillipeds 3-5'], term: 'Merus of thoracopod {n}', text: 'Longest article of the limb.', refs: ['haug2012'] },
  'mxp.carpus': { name: 'Maxilliped {n}, carpus', group: ['Thorax', 'Maxillipeds 3-5'], term: 'Carpus of thoracopod {n}', text: 'Short article before the hand.', refs: ['haug2012'] },
  'mxp.propodus': { name: 'Maxilliped {n}, propodus', group: ['Thorax', 'Maxillipeds 3-5'], term: 'Propodus of thoracopod {n}', text: 'Ovate "hand", longer than broad and neither ribbed nor beaded in this superfamily. The dactylus closes against it (a subchela). On the fifth maxilliped it carries a small distal grooming brush.', refs: ['ahyong2001', 'ahyong1997'] },
  'mxp.dactyl': { name: 'Maxilliped {n}, dactylus', group: ['Thorax', 'Maxillipeds 3-5'], term: 'Dactylus of thoracopod {n}', text: 'Sickle-shaped finger without spines, folding back against the propodus.', refs: ['haug2012'] },

  // ----------------------------------------------------------- pereiopods
  'per.p1': { name: 'Walking leg {n}, protopod article 1', group: ['Walking legs', 'Pereiopod {n}'], term: 'First protopod article of thoracopod {m}', text: 'The three pairs of walking legs (pereiopods) are thoracopods 6-8. Each has a three-article protopod, unarmed in this species, and two branches. This short first article swings the leg forwards and backwards and lifts it.', refs: ['ahyong1997', 'calman1909', 'ahyong2012'] },
  'per.p2': { name: 'Walking leg {n}, protopod article 2', group: ['Walking legs', 'Pereiopod {n}'], term: 'Second protopod article of thoracopod {m}', text: 'The elongated second article of the protopod - the "thigh" of the leg.', refs: ['calman1909'] },
  'per.p3': { name: 'Walking leg {n}, protopod article 3', group: ['Walking legs', 'Pereiopod {n}'], term: 'Third protopod article of thoracopod {m}', text: 'Short third article; both branches of the leg articulate on it.', refs: ['calman1909', 'ahyong1997'] },
  'per.w1': { name: 'Walking leg {n}, walking branch article 1', group: ['Walking legs', 'Pereiopod {n}'], term: 'Proximal article of the stout ramus', text: 'First article of the stout two-article branch on which the animal walks. By position it is usually called the exopod, although developmental evidence suggests the two branches are reversed compared with other crustaceans.', refs: ['ahyong1997', 'calman1909'] },
  'per.w2': { name: 'Walking leg {n}, walking branch article 2', group: ['Walking legs', 'Pereiopod {n}'], term: 'Distal article of the stout ramus', text: 'Setose tip of the walking branch that contacts the ground.', refs: ['ahyong1997'] },
  'per.s1': { name: 'Walking leg {n}, slender branch article 1', group: ['Walking legs', 'Pereiopod {n}'], term: 'Proximal article of the slender ramus ("endopod" of taxonomic usage)', text: 'The second branch of the leg is slender and linear and, in this species, of two articles. It takes no part in walking.', refs: ['ahyong2012', 'calman1909'] },
  'per.s2': { name: 'Walking leg {n}, slender branch article 2', group: ['Walking legs', 'Pereiopod {n}'], term: 'Distal article of the slender ramus', text: 'Tip of the slender branch.', refs: ['ahyong2012'] },

  // -------------------------------------------------------------- pleopods
  'pl.proto': { name: 'Pleopod {n}, protopod', group: ['Abdomen', 'Pleopod {n}'], term: 'Protopod of pleopod {n}', text: 'Broad flat base of the swimmeret. The five pairs of pleopods are the swimming organs and carry the gills. In swimming the protopod sweeps through about 110 degrees, from 27-40 degrees to the body axis (retracted) to 126-143 degrees (protracted).', facts: [['Stroke', '~27-143 deg to body axis'], ['Beat frequency', '3.6-13 Hz (0.2-1.9 m/s)']], refs: ['garayev2021', 'calman1909'] },
  'pl.exo': { name: 'Pleopod {n}, exopod', group: ['Abdomen', 'Pleopod {n}'], term: 'Exopod of pleopod {n}', text: 'Outer lamella, obscurely two-segmented and fringed with setae. Held straight (about 190 degrees to the protopod) in the power stroke, it folds back to about 103 degrees during recovery, which lowers drag.', refs: ['garayev2021', 'calman1909'] },
  'pl.endo': { name: 'Pleopod {n}, endopod', group: ['Abdomen', 'Pleopod {n}'], term: 'Endopod of pleopod {n}', text: 'Inner lamella, obscurely two-segmented, fringed with setae. In males the endopod of the first pleopod is modified as a copulatory petasma (not modelled).', refs: ['calman1909', 'ahyong2001'] },
  'pl.gill': { name: 'Gill of pleopod {n}', group: ['Abdomen', 'Pleopod {n}'], term: 'Pleopodal gill', text: 'Stomatopod gills sit on the pleopods, not in a thoracic gill chamber: a stem arising from the anterior face of the exopod near its base runs inwards and bears tufts of tubular filaments. The beating pleopods ventilate them.', refs: ['calman1909'] },
  'pl.appendixInterna': { name: 'Appendix interna of pleopod {n}', group: ['Abdomen', 'Pleopod {n}'], term: 'Appendix interna', text: 'Small process on the inner edge of the endopod bearing a group of coupling hooks. It links the left and right pleopod of a pair, so the two beat together as one paddle.', refs: ['calman1909'] },

  // -------------------------------------------------------------- uropods
  'uro.proto': { name: 'Uropod protopod', group: ['Tail fan', 'Uropods'], term: 'Protopod of the uropod', text: 'Base of the uropod - the sixth abdominal appendage - which with the telson forms the tail fan. Pale at the base in life.', refs: ['ahyong1997', 'ahyong2001'] },
  'uro.prolongation': { name: 'Basal prolongation of the uropod', group: ['Tail fan', 'Uropods'], term: 'Basal prolongation of the uropodal protopod', text: 'Flattened ventral fork of the protopod, ending in two primary spines of which the outer is the longer.', refs: ['ahyong2012'] },
  'uro.exo1': { name: 'Uropod exopod, proximal article', group: ['Tail fan', 'Uropods'], term: 'Proximal article of the uropodal exopod', text: 'First of the two articles of the outer branch, 1.4-1.9 times as long as the distal one. Blue in life.', refs: ['manning1967', 'ahyong2012'] },
  'uro.spines': { name: 'Movable spines of the uropod exopod', group: ['Tail fan', 'Uropods'], term: 'Movable spines on the outer margin of the exopod', text: 'Row of 10-12 flattened, movable, overlapping spines on the outer margin, graded longer distally, the last tapering to a sharp point; a slender ventral spine stands on the distal margin.', refs: ['ahyong2012', 'ahyong2001', 'manning1967'] },
  'uro.exo2': { name: 'Uropod exopod, distal article', group: ['Tail fan', 'Uropods'], term: 'Distal article of the uropodal exopod', text: 'Ovate paddle, its whole margin fringed with red setae; blue with an iridescent blue outline.', refs: ['ahyong2001', 'ahyong2012'] },
  'uro.endo': { name: 'Uropod endopod', group: ['Tail fan', 'Uropods'], term: 'Uropodal endopod', text: 'Unsegmented ovate inner branch, about three times as long as wide, with two low dorsal carinae; dark blue with an iridescent outline and red marginal setae.', refs: ['ahyong2012', 'ahyong2001'] },
};
