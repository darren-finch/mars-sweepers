import { RAW_DUST } from './kit.js';

export const DUST = RAW_DUST;

export const BELT_RATES = [0, 15, 40, 100, 250, 600]; // kg/s by Mk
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
  crateCapacity: 5000,
  crateTypes: 4,
  siloCapacity: 100000,
  hopperCapacity: 1000,
  junctionCapacity: 120,
  packagerCapacity: 100,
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

function building(name, tier, advancement, description, size = 1, power = 'No', category = 'Logistics') {
  return { name, tier, advancement, description, size, power, category };
}

function machine(name, tier, advancement, description, power, size) {
  return building(name, tier, advancement, description, size, power, 'Production');
}

export const BUILDINGS = {
  hub: building(
    'Hub',
    1,
    null,
    'Hold E at the hub station to unload into shared storage.',
    1,
    'No',
    'Colony',
  ),
  belt: building('Belt', 1, 'logistics', 'Move goods between buildings. Longer routes cost more.'),
  hopper: building('Hopper', 1, 'logistics', 'Hold E to empty your tank. A belt carries the dust away.'),
  packager: building(
    'Packager',
    1,
    'logistics',
    'Hold E with a tool to load its dust. Capsules leave on a belt.',
  ),
  splitter: building('Splitter', 1, 'splitter', 'Share goods evenly across up to three belts.'),
  merger: building('Merger', 1, 'splitter', 'Feed up to three belts into one.'),
  filter: building(
    'Filter splitter',
    2,
    'filter',
    'Pick one item for the first belt. The rest go on the second.',
  ),
  priority: building(
    'Priority splitter',
    2,
    'filter',
    'Fill the first belt, then send any extra down the others.',
  ),
  bridge: building('Belt bridge', 3, 'bridge', 'Run one belt over another without mixing goods.'),
  unloader: building('Unloader', 3, 'bridge', 'Choose what to take from a hub, crate or silo.'),
  crate: building(
    'Storage crate',
    1,
    'crate',
    'Hold E to unload. Four kinds of goods, 5,000 kg total.',
    1,
    'No',
    'Storage',
  ),
  silo: building('Silo', 3, 'silo', 'Store up to 100,000 kg of a single item.', 1, 'No', 'Storage'),
  kiln: machine('Kiln', 1, 'kiln', 'Bake red dust into bricks. Mk.3 also fires basalt tiles.', 'No'),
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
    3,
  ),
  refinery: machine('Refinery', 4, 'refinery', 'Extract silicon from glass sand.', 'Large', 3),
  melter: machine('Melter', 5, 'melter', 'Melt deep frost into water.', 'Medium'),
  electrolyzer: machine('Electrolyzer', 5, 'melter', 'Split water to get hydrogen.', 'Large', 3),
  mixer: machine('Mixer', 5, 'melter', 'Mix bricks, water and basalt fiber into concrete.', 'Small'),
  fabricator: machine('Fabricator', 5, 'fabricator', 'Build cryo cores and habitat modules.', 'Large', 3),
  rocket: machine('Rocket works', 5, 'rocket', 'Launch Halo satellites from the Vault.', 'Very large', 7),
};

// Each blueprint must be buildable without any of its own products.
const baseCost = {
  hub: {},
  belt: { red: 2 },
  hopper: { red: 20 },
  packager: { red: 35 },
  kiln: { red: 30 },
  crate: { red: 25 },
  splitter: { red: 12 },
  merger: { red: 12 },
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
const beltCost = [null, baseCost.belt, { plate: 1 }, { tile: 1 }, { glass: 1 }, { concrete: 1 }];

export function buildCost(kind, mk = BUILDINGS[kind].tier) {
  if (kind === 'belt') return { ...beltCost[mk] };
  const cost = { ...baseCost[kind] };
  for (let tier = BUILDINGS[kind].tier + 1; tier <= mk; tier++) Object.assign(cost, upgrades[tier]);
  return cost;
}
