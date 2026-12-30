// The kit parts the game uses, and how each is painted. Run `npm run import-kit`
// after changing this file. Sizes stay as the kit made them; the game scales them.
//
//   split    keep every node as its own jointed piece
//   joints   like split, but merge nodes that always move together
//   only     just these nodes, in the pose the kit ships them
//   without  everything except these nodes
//   pivot    put the origin at this node's own origin instead of the base centre
//   paint    repaint a kit colour differently for this part

// The palette in src/render/models.js, plus the few extra tones the kits need.
export const COLORS = {
  white: 0xf4efe9,
  blue: 0x2f8fe0,
  rust: 0xc9532a,
  dark: 0x33272e,
  steel: 0x9aa0ab,
  yellow: 0xf2b632,
  slate: 0x565b6b,
  visor: 0x183949,
  glow: 0x7cc8ff,
  wood: 0xd9b07c,
  card: 0xd18d2c,
  tape: 0xe9c07a,
  skin: 0xe9b08f,
  skinTan: 0xc48a60,
  skinDark: 0x8a583c,
  hair: 0x3a241c,
  hairFair: 0xc99a52,
  hairGrey: 0xa39c98,
  sky: 0x6fb4e8,
  rock: 0x9a4e34,
  rockDark: 0x7a3f2e,
  rockLight: 0xb0603d,
  crystal: 0x9ccad3,
};
export const LIT = ['glow'];

// Factory Kit colours, by pair of columns and row in its swatch picture.
export const SWATCHES = {
  '0,3': 'steel',
  '1,3': 'slate',
  '2,3': 'white',
  '3,3': 'dark',
  '4,3': 'shell',
  '5,3': 'trim',
  '6,3': 'stripe',
  '7,3': 'glow',
  '0,2': 'dark',
  '4,2': 'white',
  '5,2': 'card',
  '7,2': 'tape',
  '3,1': 'rust',
  '4,1': 'rust',
  '5,1': 'blue',
};

// Space Kit and Factory Kit names, and what they become. Kit orange is never
// used beside a belt port, where orange means input and blue means output.
export const PAINT = {
  shell: 'white',
  trim: 'steel',
  stripe: 'yellow',
  'material-glass': 'visor',
  metal: 'white',
  metalDark: 'steel',
  metalRed: 'yellow',
  _defaultMat: 'white',
  bone: 'white',
  rockTrack: 'rockLight',
};

const FACTORY = 'assets/kenney_factory-kit_3.0/Models/GLB format/';
const SPACE = 'assets/kenney_spaceKit/Models/GLTF format/';
const factory = (file, options) => ({ file: `${FACTORY}${file}.glb`, ...options });
const space = (file, options) => ({ file: `${SPACE}${file}.glb`, ...options });
const blueTrim = { paint: { metalRed: 'blue' } };
const rustTrim = { paint: { metalRed: 'rust' } };

const colonist = (cloth, trim, skin, hair) =>
  space('astronautA', {
    split: true,
    paint: { metal: cloth, metalRed: trim, metalDark: 'dark', skin, rock: hair, rockDark: hair },
  });

export const PARTS = {
  // The contractor comes from tools/models/contractor.py.
  contractor: { file: 'tools/models/out/contractor.glb', split: true },

  // The people who have been waiting. Four of them, repeated where it's crowded.
  settlerA: colonist('blue', 'yellow', 'skin', 'hair'),
  settlerB: colonist('rust', 'white', 'skinDark', 'hair'),
  settlerC: colonist('yellow', 'blue', 'skinTan', 'hairGrey'),
  settlerD: colonist('sky', 'rust', 'skin', 'hairFair'),

  // Moving machinery.
  armGrip: factory('robot-arm-a', {
    joints: {
      base: ['robot-arm-a', 'element-a'],
      lower: ['element-b', 'element-c'],
      upper: ['element-d', 'element-e'],
      hand: ['element-f', 'claw-a', 'claw-b'],
    },
  }),
  armTool: factory('robot-arm-b', {
    joints: {
      base: ['robot-arm-b', 'element-a'],
      lower: ['element-b', 'element-c'],
      upper: ['element-d', 'element-e'],
      hand: ['element-f'],
    },
  }),
  crane: factory('crane', { split: true, paint: { stripe: 'rust' } }),
  hoist: factory('crane-lift'),
  pistonBody: factory('piston-round', { without: ['arm', 'top'] }),
  pistonRod: factory('piston-round', { only: ['arm', 'top'] }),
  cogC: factory('cog-c', { paint: { steel: 'yellow', white: 'yellow' } }),
  cogE: factory('cog-e'),

  // Plumbing and process gear.
  pipe: factory('pipe-large'),
  pipeLong: factory('pipe-large-long'),
  pipeBend: factory('pipe-large-bend'),
  pipeValve: factory('pipe-large-valve', { paint: { stripe: 'rust' } }),
  glassPipe: factory('pipe-glass-large'),
  glassPipeLong: factory('pipe-glass-large-long'),
  funnel: factory('hopper-round', { paint: { shell: 'steel', trim: 'white' } }),
  funnelSquare: factory('hopper-square', { paint: { shell: 'blue', trim: 'white' } }),
  funnelHigh: factory('hopper-high-round', { paint: { shell: 'steel', trim: 'white' } }),
  hood: factory('machine'),
  hoodWindow: factory('machine-window'),
  hoodStrong: factory('machine-fortified', { paint: { trim: 'blue' } }),
  scanner: factory('scanner-high', { paint: { trim: 'blue', shell: 'white' } }),
  tankSmall: space('machine_barrel', rustTrim),
  tankLarge: space('machine_barrelLarge', blueTrim),
  generator: space('machine_generator'),
  generatorLarge: space('machine_generatorLarge'),
  wireless: space('machine_wireless', blueTrim),

  // Walkways, lights and yard clutter.
  walkway: factory('catwalk-straight'),
  walkwayStairs: factory('catwalk-stairs'),
  beacon: factory('warning-orange', { paint: { rust: 'yellow' } }),
  cone: factory('cone'),
  boxLarge: factory('box-large'),
  boxWide: factory('box-wide'),
  boxLong: factory('box-long'),
  boxSmall: factory('box-small'),
  barrel: space('barrel', rustTrim),
  barrels: space('barrels', blueTrim),

  // Rooms.
  deskScreen: space('desk_computerScreen'),
  chair: space('desk_chairArms', blueTrim),
  stool: space('desk_chairStool', rustTrim),

  // Colonies. Each keeps its own trim: rust, yellow, blue.
  domeRust: space('hangar_roundA', rustTrim),
  domeTallRust: space('hangar_roundB', rustTrim),
  domeYellow: space('hangar_roundA'),
  domeGlassYellow: space('hangar_roundGlass', { paint: { dark: 'visor' } }),
  domeBlue: space('hangar_roundA', blueTrim),
  domeTallBlue: space('hangar_roundB', blueTrim),
  corridorRust: space('corridor_window', rustTrim),
  corridorYellow: space('corridor_window'),
  corridorBlue: space('corridor_window', blueTrim),
  corridorEndRust: space('corridor_end', rustTrim),
  corridorEndYellow: space('corridor_end'),
  corridorEndBlue: space('corridor_end', blueTrim),
  dishLarge: space('satelliteDish_large', { paint: { dark: 'blue' } }),
  frame: space('structure_detailed', blueTrim),

  // Robots, power and transport.
  shed: space('hangar_smallA', { paint: { metalRed: 'blue', dark: 'slate' } }),
  dish: space('satelliteDish', { paint: { metalRed: 'blue' } }),
  funnelTall: factory('hopper-high-square', { paint: { shell: 'blue', trim: 'white' } }),
  coilPipe: space('pipe_open', { paint: { metalDark: 'blue' } }),
  coilRing: space('pipe_ringHigh', blueTrim),
  coilStand: space('pipe_ringSupport', blueTrim),
  supports: space('supports_high', rustTrim),
  gate: space('gate_complex', blueTrim),
  platform: space('platform_large', blueTrim),
  pod: space('monorail_trainPassenger', { paint: { metalRed: 'blue', dark: 'visor' } }),
  craftCargo: space('craft_cargoB', { paint: { metalRed: 'blue', dark: 'visor' } }),
  craftRacer: space('craft_racer', { paint: { metalRed: 'blue', dark: 'visor' } }),

  // The supply rocket.
  rocketTop: space('rocket_topA', rustTrim),
  rocketSides: space('rocket_sidesA', rustTrim),
  rocketFuel: space('rocket_fuelA', rustTrim),
  rocketFins: space('rocket_finsA', { paint: { metalDark: 'rust' } }),

  // Red plains.
  rockTall: space('rock_largeA'),
  rockWide: space('rock_largeB'),
  meteor: space('meteor_detailed'),
};
