// The locker: skins that belong to an account and are worn in every world.
// `unlock` names what opens one: an account achievement, or a world achievement that has
// been earned on any signed-in world. Keys are saved on the account. Never change one.
//
// `about` is the line the locker shows. `look` is what the contractor wears:
//   cloth, trim, helmet, legs, sleeve, boots, glove, cuff, band, collar, belt, sole, pack, visor
//             a colour or one of the paints in render/form.js. Anything left out follows
//             the cloth or the trim, as listed in render/suits.js.
//   finish    matte, gloss or metal. Left out, it is ordinary worn paint.
//   patterns  painted into the cloth by render/skins/patterns.js
//   extras    parts from render/skins/hats.js and clothes.js, with their options
//   chest     false takes the blue control box off the chest
//   shows     the one small part a mystery skin gives away while it is still a secret
const skin = (name, kind, key, more = {}) => ({ name, unlock: { kind, key }, ...more });
const account = (name, key, more) => skin(name, 'account', key, more);
const world = (name, key, more) => skin(name, 'world', key, more);

export const PLAIN = 'companyWhite';
export const DEVELOPER = 'developer';

const GOLD = 0xf0a83a;
const LEATHER = 0x8a5330;
const LINEN = 0xfdf4e6;
// The three wardens share one uniform. The bigger the planet, the more of it there is.
const WARDEN = { cloth: 0xcdb27c, legs: 0x4c6b3c, boots: 0x5d3f2b, glove: 0x8a6040, belt: 0x5d3f2b };

export const SKINS = {
  companyWhite: account('Company white', 'clockedIn', {
    about: 'The suit everyone gets, in the colour that shows everything.',
    look: {},
  }),
  firstBroom: account('First broom', 'lifetimeKilo', {
    about: 'One kilo swept, so the company let you keep a broom in your pocket.',
    look: {
      cloth: 0xe6c078,
      trim: 0x9b5a34,
      band: 0x8a4a2a,
      belt: 0x6b4128,
      glove: 0xa8693c,
      finish: 'matte',
      patterns: [
        // Straw, from the knees down and the elbows down.
        {
          kind: 'stripes',
          on: ['shin', 'foreArm'],
          way: [1, 0.35, 0],
          bands: [
            [0xe6c078, 0.022],
            [0xc99a4e, 0.014],
          ],
        },
      ],
      extras: ['pocketBroom', ['bristleCuffs', { color: 0xdca94c }]],
    },
  }),
  lapRust: world('Lap rust', 'lap', {
    about: 'Worn once around the planet, and it was not washed on arrival.',
    look: {
      cloth: 0xc9532a,
      trim: LINEN,
      band: LINEN,
      collar: LINEN,
      glove: LINEN,
      belt: 0x4a2c22,
      patterns: [
        {
          kind: 'stripes',
          on: ['head', 'torso'],
          way: [1, 0, 0],
          shift: 0.045,
          bands: [
            [LINEN, 0.09],
            [0xc9532a, 0.8],
          ],
        },
        {
          kind: 'rise',
          on: ['shin'],
          jag: 0.12,
          bands: [
            [0x8d4a30, 0.17],
            [0xc9532a, 9],
          ],
        },
      ],
      extras: [['sweatband', { color: LINEN, line: 0x2a78bd }], 'raceBib'],
    },
  }),
  hazardHopper: world('Hazard hopper', 'boom', {
    about: 'Please do not tip dust into the hat while somebody is using it.',
    look: {
      cloth: 0x37302f,
      trim: 0xf6b21f,
      band: 0xf6b21f,
      collar: 0xf6b21f,
      glove: 0xf6b21f,
      cuff: 0x37302f,
      helmet: 0xf6b21f,
      patterns: [
        {
          kind: 'stripes',
          on: ['torso', 'thigh', 'upperArm'],
          way: [0.7, 0, 0.7],
          bands: [
            [0xf6b21f, 0.055],
            [0x37302f, 0.055],
          ],
        },
      ],
      extras: ['hopperHat', ['earCups', { color: 0xd0402a }]],
    },
  }),
  frostbite: world('Frostbite', 'noFrost', {
    about: 'Permanent frost, removed by hand and then worn home by accident.',
    look: {
      cloth: 0x4fa8ea,
      trim: 0x1f4f8f,
      band: 0x1f4f8f,
      collar: 0x1f4f8f,
      belt: 0x24425f,
      glove: LINEN,
      finish: 'gloss',
      patterns: [
        {
          kind: 'rise',
          on: ['shin'],
          jag: 0.18,
          bands: [
            [LINEN, 0.3],
            [0x4fa8ea, 9],
          ],
        },
        {
          kind: 'rise',
          on: ['foreArm'],
          jag: 0.1,
          bands: [
            [LINEN, 0.9],
            [0x4fa8ea, 9],
          ],
        },
        {
          kind: 'rise',
          on: ['head'],
          jag: 0.1,
          bands: [
            [0x4fa8ea, 1.66],
            [LINEN, 9],
          ],
        },
      ],
      extras: ['icicles'],
    },
  }),
  foundryApron: account('Foundry apron', 'foundryAccount', {
    about: 'Leather, rivets and a mask, for looking at hot things professionally.',
    look: {
      cloth: 0x6b2c22,
      trim: 0xe97c39,
      band: 0x33272e,
      collar: 0x33272e,
      glove: LEATHER,
      cuff: LEATHER,
      belt: 0x33272e,
      helmet: 0x4a3a38,
      finish: 'matte',
      extras: [['apron', { color: LEATHER, edge: 0xb06c3c, rivets: GOLD }], 'weldMask', 'gauntlets'],
    },
  }),
  quarryGrit: world('Quarry grit', 'quarry', {
    about: 'Mostly stone by now, and slightly better in meetings.',
    look: {
      cloth: 0x8f8378,
      trim: 0xf6b21f,
      band: 0x54483f,
      collar: 0x54483f,
      belt: 0x4a3f38,
      glove: 0x54483f,
      boots: 0x5f544b,
      finish: 'matte',
      patterns: [{ kind: 'facets', colors: [0x8f8378, 0xb8ab9b, 0x6f6359, 0xa39688, 0x54493f, 0xa8865e] }],
      extras: ['minerLamp', 'shoulderRocks'],
    },
  }),
  basaltScholar: world('Basalt scholar', 'professor', {
    about: 'Has nothing left to learn about dust, and will tell you about it.',
    look: {
      cloth: 0x3d3635,
      trim: GOLD,
      band: GOLD,
      collar: GOLD,
      glove: 0x6a5d55,
      belt: 0x5d3f2b,
      extras: [['hexCap', { color: 0x2f2928, tassel: GOLD }], 'spectacles', ['stole', { color: GOLD }]],
    },
  }),
  lostSock: account('Lost sock', 'lostClerk', {
    about: 'Everything else was claimed, and nobody has asked about this.',
    look: {
      cloth: 0xf09ab4,
      trim: 0x2fb3b0,
      band: 0xc65a80,
      collar: 0xc65a80,
      glove: 0x2fb3b0,
      belt: 0x8a3f5c,
      finish: 'matte',
      patterns: [
        {
          kind: 'stripes',
          on: ['shinR'],
          way: [0, 0, 1],
          bands: [
            [0x2fb3b0, 0.045],
            [LINEN, 0.045],
          ],
        },
      ],
      extras: [
        ['sockHat', { color: 0x2fb3b0, other: LINEN, toe: 0xc65a80 }],
        ['sockTop', { color: 0xc65a80 }],
      ],
    },
  }),
  rideHomeGold: world('Ride-home gold', 'founding', {
    animated: true,
    about: 'Dressed as the way home, in case nobody sends another one.',
    look: {
      cloth: 0xffc040,
      trim: 0xb8492a,
      band: LINEN,
      collar: 0xb8492a,
      glove: LINEN,
      belt: 0x6b3a24,
      boots: 0xb8492a,
      finish: 'metal',
      extras: ['noseCone', 'fins', 'landingLights'],
    },
  }),
  crumbCrew: account('Crumb crew', 'crumbHundred', {
    about: 'A hundred colleagues chose one of you to stand on.',
    look: {
      cloth: 0x2a9a94,
      trim: LINEN,
      band: LINEN,
      collar: LINEN,
      legs: LINEN,
      boots: 0x2a9a94,
      glove: 0x2a9a94,
      belt: 0x24504e,
      extras: ['crumbPassenger', 'crumbSash'],
    },
  }),
  nightShift: world('Night shift', 'nightShift', {
    about: 'Reflective tape, a flask and a sleep mask, in order of use.',
    look: {
      cloth: 0x2b3566,
      trim: 0x8d7bd0,
      band: 'planline',
      collar: 0x1d2445,
      belt: 0x1d2445,
      glove: 0x4b5590,
      cuff: 'planline',
      stripe: 'planline',
      patterns: [{ kind: 'spots', on: ['head'], color: 'planline', size: 0.012, share: 0.4 }],
      extras: ['sleepMask', 'tapes', 'moonPatch', 'flask'],
    },
  }),
  glasshouse: world('Glasshouse', 'glassworks', {
    about: 'Grows one plant, which has asked for the window seat.',
    look: {
      cloth: 0x2f9e6d,
      trim: LINEN,
      band: 0x1f6b4d,
      collar: LINEN,
      glove: 0x8a5330,
      belt: 0x6b4128,
      boots: 0x6b4128,
      finish: 'gloss',
      patterns: [
        {
          kind: 'check',
          on: ['torso', 'hips', 'thigh', 'shin', 'upperArm'],
          every: 0.09,
          share: 0.17,
          colors: [0x3fae7c, LINEN, LINEN],
        },
      ],
      extras: ['cloche', 'leaves'],
    },
  }),
  toothbrushHero: account('Toothbrush hero', 'frostBrush', {
    mystery: true,
    about: 'Bristles up, towel on, and two full minutes on every region.',
    look: {
      cloth: 0x8fe0c4,
      trim: 0x2a78bd,
      band: 0x2a78bd,
      collar: 0x2a78bd,
      glove: LINEN,
      belt: 0x2a78bd,
      boots: 0x2a78bd,
      helmet: LINEN,
      finish: 'gloss',
      patterns: [
        // Toothpaste.
        {
          kind: 'stripes',
          on: ['foreArm', 'upperArm', 'thigh', 'shin'],
          way: [0.5, 0.2, 0.8],
          bands: [
            [LINEN, 0.05],
            [0x2a78bd, 0.022],
            [LINEN, 0.05],
            [0x34a893, 0.022],
          ],
        },
      ],
      extras: ['bristleCrest', 'towel'],
      shows: { joints: ['foreArmR'] },
    },
  }),
  stormSlicker: account('Storm slicker', 'fiveWeathers', {
    mystery: true,
    about: 'Waterproof, on a planet with no rain and strong opinions.',
    look: {
      cloth: 0xffc41e,
      trim: 0x24425f,
      band: 0x24425f,
      collar: 0x24425f,
      legs: 0x24425f,
      boots: 0xffc41e,
      glove: 0x24425f,
      cuff: 0xffc41e,
      belt: 0x1b2f45,
      finish: 'gloss',
      extras: ['souwester', ['coat', { color: 0xffc41e, hem: 0x24425f }], ['toggles', { color: 0x24425f }]],
      shows: { paints: ['boots'] },
    },
  }),
  poleParka: world('Pole parka', 'poles', {
    about: 'Both poles, one coat, and a flag for each to prove it.',
    look: {
      cloth: 0x74418f,
      trim: 0xf08a3c,
      band: 0x57306c,
      collar: 0x57306c,
      legs: 0x453a4c,
      boots: 0xe9dcc6,
      glove: 0xf08a3c,
      belt: 0x3a2a44,
      finish: 'matte',
      extras: [
        ['furHood', { color: 0x74418f, fur: 0xf3e2c8 }],
        ['puffs', { color: 0x74418f }],
        ['coat', { color: 0x74418f, hem: 0xf3e2c8, fur: true }],
        'poleFlags',
      ],
    },
  }),
  mothersHelper: world('Mother’s helper', 'mother', {
    about: 'Gingham and rubber gloves, and she still found a spot you missed.',
    look: {
      cloth: 0xf7ead8,
      trim: 0xd84b4b,
      band: 0xd84b4b,
      collar: 0xd84b4b,
      glove: 0xf5b92e,
      cuff: 0xf5b92e,
      belt: LINEN,
      boots: 0xd84b4b,
      patterns: [
        {
          kind: 'check',
          on: ['torso', 'hips', 'thigh', 'shin', 'upperArm', 'foreArm'],
          every: 0.11,
          share: 0.5,
          colors: [0xf7ead8, 0x8db4d8, 0x3f77b5],
        },
      ],
      extras: [
        ['apron', { color: LINEN, edge: 0xd84b4b, frill: true }],
        ['kerchief', { color: 0xd84b4b, dots: LINEN }],
        ['bow', { color: LINEN }],
      ],
    },
  }),
  haloRing: account('Halo ring', 'skyShift', {
    mystery: true,
    about: 'Something bright overhead at last, and it is attached to you.',
    look: {
      cloth: 0x6a5fae,
      trim: 0xffd27a,
      band: 'towerlit',
      collar: 0xffd27a,
      belt: 0x4a3f7a,
      glove: 0xffd9b0,
      patterns: [
        // A Martian evening, from the boots to the helmet.
        {
          kind: 'rise',
          bands: [
            [0xf08a4c, 0.3],
            [0xf0a878, 0.52],
            [0xe08c94, 0.82],
            [0xb573a4, 1.08],
            [0x7f63ae, 1.36],
            [0x4c4c96, 1.62],
            [0x32386e, 9],
          ],
        },
        { kind: 'spots', on: ['head', 'upperArm'], color: 'planline', size: 0.011, share: 0.45 },
      ],
      extras: ['halo', 'moonlet'],
      shows: { extras: ['moonlet'] },
    },
  }),
  firehoseCoat: account('Firehose coat', 'stormHose', {
    mystery: true,
    animated: true,
    about: 'The wall held, so nobody has asked for the hose back.',
    look: {
      cloth: 0x9c1f22,
      trim: GOLD,
      band: 0xe8e04a,
      collar: 0x2f2624,
      legs: 0x332b2c,
      boots: 0x2f2624,
      glove: 0x2f2624,
      cuff: 0xe8e04a,
      belt: 0x2f2624,
      helmet: 0x9c1f22,
      chest: false,
      extras: ['fireHelmet', ['coat', { color: 0x9c1f22, hem: 0xe8e04a }], 'hose', 'nozzle', 'sprayTrim'],
      shows: { extras: ['nozzle'] },
    },
  }),
  diaryClerk: account('Diary clerk', 'fullStoryAccount', {
    about: 'Has read all of it, filed all of it, and would like a sit down.',
    look: {
      cloth: 0x9b6f42,
      trim: 0x5d8752,
      band: 0x6b4a2c,
      collar: LINEN,
      legs: 0x54463c,
      boots: 0x6b4128,
      glove: 0xd9a37a,
      cuff: LINEN,
      belt: 0x6b4128,
      helmet: 0xe6d6bc,
      finish: 'matte',
      chest: false,
      patterns: [
        {
          kind: 'check',
          on: ['torso', 'upperArm', 'foreArm'],
          every: 0.06,
          share: 0.28,
          colors: [0x9b6f42, 0x7d5632, 0xc49a62],
        },
      ],
      extras: [
        ['eyeshade', { color: 0x3f8f4f }],
        ['shirtAndTie', { tie: 0x3f6f4a }],
        'elbowPatches',
        'pencils',
        'notebooks',
      ],
    },
  }),
  smallWarden: account('Small warden', 'spotlessSmall', {
    about: 'A small planet, a small hat, and a very small amount of authority.',
    look: {
      ...WARDEN,
      trim: 0xb0703a,
      band: 0x4c6b3c,
      collar: 0x4c6b3c,
      extras: [
        ['wardenHat', { size: 0 }],
        ['wardenBadge', { size: 0 }],
      ],
    },
  }),
  mediumWarden: account('Medium warden', 'spotlessMedium', {
    about: 'More planet, more hat, and a sash to keep them both together.',
    look: {
      ...WARDEN,
      cloth: 0x5a8048,
      sleeve: 0xcdb27c,
      helmet: 0xcdb27c,
      trim: 0xb9b3a4,
      band: 0x4c6b3c,
      collar: 0xb9b3a4,
      extras: [
        ['wardenHat', { size: 1 }],
        ['sash', { color: 0xc9532a, edge: 0xe9dcc6 }],
        ['wardenBadge', { size: 1 }],
        ['epaulettes', { color: 0xc9532a, fringe: 0xe9dcc6 }],
      ],
    },
  }),
  largeLegend: account('Large legend', 'spotlessLarge', {
    animated: true,
    about: 'The hat is so large that the planet has started orbiting it.',
    look: {
      ...WARDEN,
      cloth: 0x234a34,
      legs: LINEN,
      sleeve: 0x234a34,
      helmet: 0xcdb27c,
      boots: 0x3a2620,
      glove: LINEN,
      cuff: GOLD,
      trim: GOLD,
      band: GOLD,
      collar: GOLD,
      belt: GOLD,
      extras: [
        ['wardenHat', { size: 2 }],
        ['sash', { color: 0xc22f2f, edge: GOLD }],
        ['wardenBadge', { size: 2 }],
        ['epaulettes', { color: GOLD, fringe: GOLD, grand: true }],
        'medals',
        'hatPlanet',
        ['coat', { color: 0x234a34, hem: GOLD }],
      ],
    },
  }),
  beltPlanet: account('Belt planet', 'lateBelt', {
    mystery: true,
    animated: true,
    about: 'Mars, with a belt around it, going round at company speed.',
    look: {
      cloth: 0x4b4340,
      trim: 0xd0602f,
      band: 0xd0602f,
      collar: 0x2a78bd,
      glove: 0xd0602f,
      cuff: 0x2a78bd,
      belt: 0x2a2528,
      helmet: 0xc4683c,
      patterns: [
        {
          kind: 'facets',
          on: ['head'],
          colors: [0xc4683c, 0xa9502e, 0xd5814f, 0xb85a34, 0x8c4430],
        },
      ],
      extras: ['iceCap', 'planetBelt', 'beltLights', 'cargoStrap'],
      shows: { extras: ['beltLights'] },
    },
  }),
  superSenior: account('Super Senior', 'threePostings', {
    animated: true,
    about: 'Three promotions, one tie, and exactly the same broom.',
    look: {
      cloth: 0x34363f,
      trim: GOLD,
      band: 0x34363f,
      collar: LINEN,
      glove: LINEN,
      cuff: LINEN,
      belt: 0x2a2020,
      boots: 0x2a2020,
      helmet: 0xf4e9d8,
      visor: 0xffa41c,
      chest: false,
      patterns: [
        {
          kind: 'stripes',
          on: ['torso', 'hips', 'thigh', 'shin', 'upperArm', 'foreArm'],
          way: [1, 0, 0],
          bands: [
            [0x34363f, 0.034],
            [0xb8b0a4, 0.005],
          ],
        },
      ],
      extras: ['combOver', ['shirtAndTie', { tie: 0xc22f2f, pin: GOLD }], 'nameLamp', 'deskMug'],
    },
  }),
  // Only for accounts the owner has marked as developers. Not one of the 25.
  developer: {
    name: 'Playtest hi-vis',
    unlock: { kind: 'developer' },
    animated: true,
    about: 'Highly visible, so that nobody can say they were not warned.',
    look: {
      cloth: 0xc6f01e,
      trim: 0xf07a1e,
      band: 0xe9e4d8,
      collar: 0xf07a1e,
      legs: 0x3c4a63,
      glove: 0xf07a1e,
      cuff: 0xc6f01e,
      belt: 0x2a2528,
      boots: 0x9b6a43,
      helmet: 0xc6f01e,
      chest: false,
      extras: ['hiVis', 'hardHat', 'clipboard', 'badgeLamp'],
    },
  },
};
