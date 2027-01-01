import { RAW_DUST } from './kit.js';

export const DUST = RAW_DUST;

export const BELT_RATES = [0, 15, 40, 100, 250, 600]; // kg/s by Mk
// Belts run at whole-metre heights. One gantry carries up to this many.
export const DECKS = 4;
// Belt prices are for this many metres of belt.
export const BELT_SECTION = 12;
export const FACTORY = {
  hz: 10,
  beltSpeed: 0.15,
  mkSpeed: 0.5,
  machineSpeed: 0.1,
  kilnBonus: 0.25,
  machineBonus: 0.1,
  efficiency: 0.05,
  maxEfficiency: 0.25,
  trapRate: 0.3,
  stormMultiplier: 3,
  trapBonus: 0.25,
  reclaimSeconds: 10,
  reclaimShare: 0.5,
  crateSlots: 20,
  crateSlot: 250,
  siloCapacity: 100000,
  hopperCapacity: 1000,
  junctionCapacity: 120,
  receiverCapacity: 6000,
  inputPerItem: 60,
  outputCapacity: 1000,
  historyMinutes: 10,
};

export const ITEMS = {
  red: 'Red dust',
  iron: 'Iron sand',
  basalt: 'Basalt grit',
  glassSand: 'Glass sand',
  frost: 'Deep frost',
  salvage: 'Salvage',
  brick: 'Brick',
  ingot: 'Iron ingot',
  plate: 'Iron plate',
  gear: 'Gear',
  wire: 'Wire',
  photocell: 'Photocell',
  panel2: 'Solar panel Mk.2',
  tile: 'Basalt tile',
  fiber: 'Basalt fiber',
  motor: 'Motor',
  frame: 'Frame',
  glass: 'Glass',
  silicon: 'Silicon',
  circuit: 'Circuit',
  panel4: 'Solar panel Mk.4',
  water: 'Water',
  hydrogen: 'Hydrogen',
  concrete: 'Concrete',
  core: 'Cryo core',
  habitat: 'Habitat module',
  satellite: 'Halo satellite',
};

// How goods read in the middle of a sentence: "Making gears." but "Making wire."
const counted = [
  'brick',
  'ingot',
  'plate',
  'gear',
  'photocell',
  'tile',
  'motor',
  'frame',
  'circuit',
  'core',
  'habitat',
  'satellite',
];
export function goods(item) {
  const name = ITEMS[item];
  if (item === 'panel2' || item === 'panel4') return name.replace('Solar panel', 'solar panels');
  const text = name.startsWith('Halo') ? name : name.charAt(0).toLowerCase() + name.slice(1);
  return counted.includes(item) ? `${text}s` : text;
}

function recipe(machine, tier, inputs, seconds, amount = 1) {
  return { machine, tier, inputs, amount, seconds };
}

export const RECIPES = {
  brick: recipe('kiln', 1, { red: 2 }, 2),
  ingot: recipe('smelter', 2, { iron: 3 }, 3),
  plate: recipe('press', 2, { ingot: 1 }, 2),
  gear: recipe('press', 2, { ingot: 2 }, 3),
  wire: recipe('press', 2, { ingot: 1 }, 2, 2),
  photocell: recipe('recycler', 2, { salvage: 4 }, 6),
  panel2: recipe('press', 2, { plate: 2, photocell: 1 }, 8),
  tile: recipe('kiln', 3, { basalt: 3 }, 3),
  fiber: recipe('spinner', 3, { basalt: 2 }, 3),
  motor: recipe('assembler', 3, { gear: 2, wire: 3, plate: 1 }, 6),
  frame: recipe('assembler', 3, { plate: 2, tile: 2 }, 5),
  glass: recipe('smelter', 4, { glassSand: 3 }, 3),
  silicon: recipe('refinery', 4, { glassSand: 4 }, 5),
  circuit: recipe('assembler', 4, { silicon: 1, wire: 3 }, 6),
  panel4: recipe('assembler', 4, { glass: 2, silicon: 1, frame: 1 }, 8),
  water: recipe('melter', 5, { frost: 2 }, 2),
  hydrogen: recipe('electrolyzer', 5, { water: 2 }, 4),
  concrete: recipe('mixer', 5, { brick: 2, water: 1, fiber: 1 }, 4, 2),
  core: recipe('fabricator', 5, { circuit: 2, hydrogen: 2, frame: 1 }, 10),
  habitat: recipe('fabricator', 5, { concrete: 4, glass: 2, frame: 1 }, 12),
  satellite: recipe('rocket', 5, { circuit: 6, panel4: 6, core: 2, hydrogen: 20 }, 60),
};

// Sizes are metres across on the 1 m build grid.
function building(name, tier, advancement, description, size = 4, power = 'No', category = 'Logistics') {
  return { name, tier, advancement, description, size, power, category };
}

function machine(name, tier, advancement, description, power, size) {
  return building(name, tier, advancement, description, size, power, 'Production');
}

// The depot itself. Nobody can build, move or take these down.
export const isFixed = kind => kind === 'hub' || kind === 'earth';

export const BUILDINGS = {
  hub: building(
    'Hub',
    1,
    null,
    'Hold E at the hub station to unload every tool and your backpack into shared storage.',
    3,
    'No',
    'Colony',
  ),
  // Put down beside Landfall by its advancement, never with the hammer.
  earth: building(
    'Earth rocket',
    5,
    'earthRocket',
    'Your ride home. It flies when every region on Mars is clean.',
    9,
    'No',
    'Colony',
  ),
  belt: building('Belt', 1, 'logistics', 'Move goods between buildings. Longer routes cost more.', 1),
  hopper: building(
    'Hopper',
    1,
    'logistics',
    'Hold E to empty every tool and your backpack. A belt carries the goods away.',
  ),
  ramp: building(
    'Ramp tower',
    1,
    'logistics',
    'Lifts or lowers one belt by 1 m. Run the belt straight through it. It does not cross another belt.',
    1,
  ),
  splitter: building('Splitter', 1, 'splitter', 'Send each load to the next open belt, up to three.', 3),
  merger: building('Merger', 1, 'splitter', 'Feed up to three belts into one.', 3),
  filter: building(
    'Filter splitter',
    2,
    'filter',
    'Pick one item and the output it leaves by. Everything else takes the other two.',
    3,
  ),
  priority: building(
    'Priority splitter',
    2,
    'filter',
    'Pick the output to fill first. Any extra goes down the other two.',
    3,
  ),
  bridge: building(
    'Belt bridge',
    3,
    'bridge',
    'Lets one belt hop over another at the same height. It does not change a belt’s height.',
    2,
  ),
  unloader: building('Unloader', 3, 'bridge', 'Choose what to take from a hub, crate or silo.', 3),
  crate: building(
    'Storage crate',
    1,
    'crate',
    'Hold E to unload. It has 20 slots of 250 kg, one kind of goods in each.',
    4,
    'No',
    'Storage',
  ),
  silo: building('Silo', 3, 'silo', 'Store up to 100,000 kg of a single item.', 4, 'No', 'Storage'),
  dock: building(
    'Robot dock',
    1,
    'crumb',
    'Home for Crumbs, and the middle of the area for any bigger robots you ask for. A belt must carry the dust away.',
    4,
    'Small',
    'Robots',
  ),
  beacon: building(
    'Priority beacon',
    1,
    'crumb',
    'Robots that can reach this spot sweep around it before anywhere else.',
    1,
    'No',
    'Robots',
  ),
  fence: building(
    'Static fence',
    3,
    'fence',
    'Keeps storm dust off every region within 100 m.',
    2,
    'Small',
    'Robots',
  ),
  solar: {
    ...building(
      'Solar panel',
      2,
      'solar',
      'Makes power while the sun is up. Storms cut it by 70%.',
      2,
      'No',
      'Power',
    ),
    max: 2,
  },
  array: building(
    'Solar array',
    4,
    'solar',
    'Glass and silicon panels that make far more power than Mk.2.',
    4,
    'No',
    'Power',
  ),
  battery: building(
    'Battery bank',
    2,
    'solar',
    'Stores spare power by day and gives it back at night.',
    4,
    'No',
    'Power',
  ),
  pylon: {
    ...building(
      'Pylon',
      2,
      'solar',
      'Joins every building within 40 m into one power grid. It can stand over dust.',
      1,
      'No',
      'Power',
    ),
    max: 2,
  },
  tower: {
    ...building(
      'Transmission tower',
      4,
      'tower',
      'Links to other towers up to 1 km away, and to buildings within 40 m. It can stand over dust.',
      8,
      'No',
      'Power',
    ),
    max: 4,
  },
  launcher: building(
    'Capsule launcher',
    2,
    'launcher',
    'Fires goods to a receiver, or to a hopper Mk.3 or better. Link the pair once both are built.',
    4,
    'Medium',
    'Transport',
  ),
  receiver: building(
    'Receiver',
    2,
    'launcher',
    'Catches everything that is fired: by launchers, Mother Mops, Orbital sweepers and you. A belt carries it away.',
    4,
    'No',
    'Transport',
  ),
  pad: {
    ...building(
      'Transit pad',
      4,
      'pads',
      'A pod stop anywhere you like. Ride from here to any other pad or base.',
      4,
      'Small',
      'Transport',
    ),
    max: 4,
  },
  kiln: machine('Kiln', 1, 'kiln', 'Bake red dust into bricks. Mk.3 also fires basalt tiles.', 'Small'),
  smelter: machine('Smelter', 2, 'smelter', 'Smelt iron sand into ingots. Mk.4 also makes glass.', 'Medium'),
  press: machine(
    'Press',
    2,
    'smelter',
    'Make plates, gears and wire. Add photocells to plates for solar panels.',
    'Small',
  ),
  recycler: machine('Recycler', 2, 'smelter', 'Turn salvage into photocells for solar panels.', 'Small'),
  trap: machine('Dust trap', 2, 'recovery', 'Catch local dust from the air. Storms triple the catch.', 'No'),
  reclaimer: machine(
    'Reclaimer',
    2,
    'recovery',
    'Break down spare goods to get half their raw materials back.',
    'Small',
  ),
  spinner: machine('Spinner', 3, 'assembler', 'Spin basalt grit into fiber.', 'Small'),
  assembler: machine(
    'Assembler',
    3,
    'assembler',
    'Build motors and frames. Mk.4 adds circuits and solar panels.',
    'Medium',
    8,
  ),
  refinery: machine('Refinery', 4, 'refinery', 'Extract silicon from glass sand.', 'Large', 8),
  melter: machine('Melter', 5, 'melter', 'Melt deep frost into water.', 'Medium'),
  electrolyzer: machine('Electrolyzer', 5, 'melter', 'Split water to get hydrogen.', 'Large', 8),
  mixer: machine('Mixer', 5, 'melter', 'Mix bricks, water and basalt fiber into concrete.', 'Small'),
  fabricator: machine('Fabricator', 5, 'fabricator', 'Build cryo cores and habitat modules.', 'Large', 8),
  rocket: machine(
    'Rocket works',
    5,
    'rocket',
    'Builds Halo satellites and launches them. It has to stand at the Vault.',
    'Very large',
    12,
  ),
};

// How high a contractor can stand on each building, in metres. A ramp uses the
// upper deck: ROOFS.ramp is added to the tower's own deck.
export const ROOFS = {
  hub: 4,
  earth: 12,
  hopper: 2.1,
  ramp: 1.5,
  bridge: 2.9,
  beacon: 2.6,
  fence: 3.7,
  pylon: 5.5,
  tower: 12.6,
  splitter: 1.7,
  merger: 1.7,
  filter: 1.75,
  priority: 1.9,
  unloader: 2.1,
  crate: 2.2,
  silo: 5.4,
  dock: 2.2,
  solar: 1.6,
  array: 2.2,
  battery: 1.8,
  launcher: 2.4,
  receiver: 2.2,
  pad: 1.4,
  kiln: 2.7,
  smelter: 2.3,
  press: 3.4,
  recycler: 2.5,
  trap: 2.4,
  reclaimer: 2.3,
  spinner: 2.2,
  assembler: 2.6,
  refinery: 6.4,
  melter: 2.4,
  electrolyzer: 4.2,
  mixer: 2.4,
  fabricator: 2.8,
  rocket: 4.2,
};

// One visible input slot for each ingredient of a machine's longest recipe,
// stacked at 1 m, 2 m and so on.
export const SLOTS = { reclaimer: 1 };
for (const { machine, inputs } of Object.values(RECIPES))
  SLOTS[machine] = Math.max(SLOTS[machine] ?? 0, Object.keys(inputs).length);

// Each blueprint must be buildable without any of its own products.
const baseCost = {
  hub: {},
  earth: {},
  belt: { red: 2 },
  hopper: { red: 20 },
  kiln: { red: 30 },
  crate: { red: 25 },
  ramp: { red: 6 },
  splitter: { red: 12 },
  merger: { red: 12 },
  dock: { brick: 60, red: 120 },
  beacon: { brick: 15 },
  fence: { tile: 40, wire: 30 },
  solar: { panel2: 2, iron: 12 },
  array: { panel4: 4, frame: 2 },
  battery: { plate: 10, wire: 16 },
  pylon: { iron: 12, wire: 4 },
  tower: { frame: 8, wire: 60, circuit: 4 },
  launcher: { plate: 30, wire: 40, gear: 10 },
  receiver: { plate: 16, gear: 4 },
  pad: { frame: 10, glass: 40, circuit: 6 },
  smelter: { iron: 40, brick: 12 },
  press: { iron: 30, brick: 8 },
  recycler: { iron: 25, brick: 6 },
  trap: { iron: 30, brick: 8 },
  reclaimer: { iron: 50, brick: 10 },
  filter: { plate: 4, wire: 3 },
  priority: { plate: 4, gear: 1 },
  bridge: { basalt: 30, plate: 10 },
  unloader: { basalt: 10, gear: 3 },
  silo: { basalt: 120, plate: 30 },
  spinner: { basalt: 40, gear: 8 },
  assembler: { basalt: 80, plate: 20, gear: 8 },
  refinery: { glassSand: 100, frame: 6 },
  melter: { frost: 50, frame: 3 },
  electrolyzer: { frost: 100, frame: 6, circuit: 4 },
  mixer: { frost: 50, motor: 4 },
  fabricator: { frost: 100, circuit: 8, frame: 6 },
  rocket: { habitat: 10, core: 2, frame: 20 },
};
const upgrades = [null, null, { iron: 25 }, { basalt: 35 }, { glassSand: 45 }, { frost: 55 }];
// For each section of belt.
const beltCost = [null, baseCost.belt, { plate: 1 }, { tile: 1 }, { glass: 1 }, { concrete: 1 }];

export function buildCost(kind, mk = BUILDINGS[kind].tier) {
  if (kind === 'belt') return { ...beltCost[mk] };
  const cost = { ...baseCost[kind] };
  for (let tier = BUILDINGS[kind].tier + 1; tier <= mk; tier++) Object.assign(cost, upgrades[tier]);
  return cost;
}
