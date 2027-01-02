// How each sound of the emotes is put together from real recordings in assets/. Read by
// sound-manifest.js, so `npm run import-sound` makes them along with everything else.
//
// A sound is a list of takes, used in turn so that no two in a row are the same. A take is a
// list of parts: [part of the file name, from, how long, loudness, speed, when, lowest Hz,
// fade in, highest Hz]. Each part is brought to the same height before its loudness is applied.
//
// There is no sound of sleeves or cloth moving: it was tried, and it only sounded like hiss.
import { DUST } from './dust-sounds.js';

const five = take => [0, 1, 2, 3, 4].map(take);
const PAT = 'FOLYClth_SinglePats04';
const [BASKET, SWEEP] = ['WashingBasket_Pats&Movement', 'Broom Sweeping Up Snacks'];
export const EMOTE_SOUNDS = {
  // No pack has a hand clap. A sharp pat gives the smack, a shirt pat the cupped air, a soft hit the glove.
  clap: five(n => [
    [`${BASKET}12`, 4.705, 0.13, 1, 1 + 0.03 * n, 0, 350],
    [PAT, 0.095, 0.16, 0.8, 1.3 - 0.04 * n, 0.002, 120],
    [`impactSoft_medium_00${n}`, 0, 0.1, 0.25, 1.5, 0],
  ]),
  pat: five(n => [[PAT, 0.095, 0.25, 0.7, 0.92 + 0.06 * n, 0]]),
  // A gloved pat on a Crumb's hard shell.
  shell: five(n => [
    [`${BASKET}43`, n % 2 ? 1.1 : 0.2, 0.22, 0.45, 1.1, 0],
    [PAT, 0.095, 0.2, 0.5, 1.2 + 0.05 * n, 0],
  ]),
  // A glove closing on itself.
  fist: [[[PAT, 0.095, 0.2, 0.45, 1.6, 0]]],

  // Boots on dust, which the world uses as well. The stamps are on ice.
  step: DUST.step,
  stamp: five(n => [
    [`footstep_snow_00${n}`, 0, 0.35, 0.6, 1.15, 0, 200],
    [`footstep_concrete_00${n}`, 0, 0.1, 0.5, 0.95, 0],
  ]),
  land: DUST.land,
  palms: [[[PAT, 0.095, 0.25, 0.7, 0.9, 0], ...DUST.press]],
  glide: [0, 1].map(n => [[SWEEP, n ? 3.8 : 0.5, 0.45, 0.3, 0.9, 0], DUST.drag(n)]),
  grit: [
    [
      ['footstep_grass_001', 0, 0.3, 0.3, 1.4, 0, 500],
      ['footstep_grass_003', 0, 0.3, 0.2, 1.6, 0.05, 500],
    ],
  ],

  // A glove laid on a visor, a finger on a watch, a mug against a visor.
  glass: [
    [
      ['impactGlass_medium_001', 0, 0.45, 0.45, 0.85, 0],
      [PAT, 0.095, 0.2, 0.7, 1.1, 0],
    ],
  ],
  watch: five(n => [
    [`impactGlass_light_00${n}`, 0, 0.15, 0.25, 1.35, 0],
    [PAT, 0.095, 0.12, 0.35, 1.7, 0],
  ]),
  clock: [[["CLOCKTick_You're Running Late", 0, 3.6, 0.16, 1, 0]]],
  mug: [
    [
      ['impactGlass_light_002', 0, 0.2, 0.5, 1.15, 0],
      ['impactPlate_light_001', 0, 0.4, 0.3, 1.5, 0],
    ],
    [
      ['impactGlass_light_004', 0, 0.2, 0.5, 1.1, 0],
      ['impactPlate_light_003', 0, 0.4, 0.3, 1.45, 0],
    ],
  ],
  squeak: [[['Dry Ice Squeak Metal Animal Mouse', 0.78, 0.24, 0.25, 0.8, 0]]],
  wipe: [[['ScratchCard_SurfaceWipe_04', 0.02, 0.16, 0.25, 0.4, 0]]],

  // Things that are held, set down or swept.
  bucket: [
    [
      ['CaseDown_Concrete12', 0, 0.4, 0.6, 1, 0],
      ['impactTin_medium_001', 0, 0.2, 0.5, 0.7, 0],
    ],
  ],
  seat: [[[`${BASKET}43`, 0.2, 0.3, 0.4, 0.8, 0]]],
  sweep: [[[SWEEP, 1.29, 0.58, 0.5, 1, 0]], [[SWEEP, 3.92, 0.45, 0.5, 1, 0]], [[SWEEP, 0.5, 0.5, 0.5, 1, 0]]],
  slip: [
    [
      [SWEEP, 1.29, 0.4, 0.5, 1.2, 0],
      ['impactPlank_medium_001', 0, 0.5, 0.5, 1.3, 0.09],
    ],
  ],
  board: [
    [
      ['impactPlank_medium_003', 0, 0.3, 0.2, 1.7, 0],
      ['A4 Printing Paper', 0.05, 0.5, 0.35, 1, 0.03],
    ],
  ],
  tick: [
    [
      ['ScratchCard_SurfaceWipe_04', 0.02, 0.14, 0.4, 1, 0],
      ['ScratchCard_SurfaceWipe_04', 0.36, 0.13, 0.6, 1, 0.1],
    ],
  ],
  // A tick leaves the form: a struck bell, raised in steps by the emote.
  chime: [
    [
      ['impactBell_heavy_001', 0, 1.1, 0.5, 2, 0, 300],
      ['Ting Coins', 0, 0.5, 0.2, 1, 0, 800],
    ],
  ],
  // The work is recognised: a low hit, bells, and light that goes on shining.
  glory: [
    [
      ['impactSoft_heavy_001', 0, 0.35, 0.7, 0.6, 0, 30],
      ['DSGNStngr_Power Up Bright Positive', 0, 3, 0.6, 1, 0, 80],
      ['impactBell_heavy_000', 0, 1.2, 0.35, 1.5, 0.02, 200],
      ['MAGShim_Shimmer Loop Small Bell', 1, 2.6, 0.2, 1, 0.2, 400, 0.4],
    ],
  ],
  paper: [[['A4 Printing Paper', 0.05, 1.1, 0.5, 1, 0]], [['Newspaper Static', 1.05, 0.6, 0.4, 1.1, 0]]],
  memo: [
    [['Cards Dry Show Flip', 0, 0.16, 0.45, 0.8, 0]],
    [['Encyclopedia Glossy', 0.13, 0.2, 0.5, 1.2, 0]],
    [['Flicking Through Pages', 0.28, 0.2, 0.5, 1.1, 0]],
    [['A4 Printing Paper', 0.07, 0.3, 0.5, 1.2, 0]],
  ],
  // A real cracker, then its paper coming down.
  bang: [
    [
      ['CrackerPull_WithBang', 0.08, 0.14, 0.95, 1, 0],
      ['Cofetti Whoosh', 0.3, 1.6, 0.25, 1, 0.1],
    ],
  ],
  // What a suit would sound like if it were a robot: a small motor, then a stop.
  motor: five(n => [
    ['Wahl Sterling Trimmer', 3 + n * 0.5, 0.18, 0.3, 1 + 0.12 * ((n * 2) % 5), 0],
    [`impactMetal_light_00${n}`, 0, 0.12, 0.25, 1.3, 0.165],
  ]),

  // Air.
  whirl: [
    [
      ['Strong Gusts Hurricane', 4, 4.2, 0.55, 1.15, 0, 120, 1],
      [SWEEP, 1.2, 0.7, 0.14, 0.8, 1.1],
      [SWEEP, 3.7, 0.7, 0.14, 0.8, 1.9],
    ],
  ],
  lonely: [[['ChimneyWind05', 1, 4, 0.3, 1.1, 0, 60, 0.8]]],
  breath: [[['HMNBrth_Panting Male', 1.74, 0.36, 0.4, 1, 0]]],
  sneeze: [[['Cough Vocal Male', 0.19, 0.4, 1, 1.15, 0]]],
};
