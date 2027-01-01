import { BASES, STRIKE } from './colonies.js';
import { CONTROLLER, HAMMER, MONITOR, RAW_DUST, TOOLS } from './kit.js';

export const LEVELS = ['Landing', 'Foundry', 'Quarry', 'Glassworks', 'Frostline'];
export const STARTERS = [0, 4, 8, 12, 16];
export const DUST = RAW_DUST.slice(1);
export const PROJECT_SCALE = [1, 4, 14];

function phase(name, cost, reward, effect) {
  return { name, cost, reward, effect };
}

export const PROJECTS = [
  [
    phase('Clear the furnace hall', { red: 20000 }, 'You can preview the smelter plans', 'smelterRevealed'),
    phase('Fire bricks', { brick: 6000 }, 'Your Mk.1 kilns run 25% faster', 'kilnBonus'),
    phase(
      'Restart the foundry',
      { brick: 4000, salvage: 60 },
      'Foundry gives you a Mk.2 Fridge magnet for iron sand',
    ),
  ],
  [
    phase('Survey the beds', { iron: 60000, brick: 10000 }, 'Your map shows the basalt flats', 3),
    phase(
      'Forge the frames',
      { plate: 8000, gear: 4000 },
      'You can take Landing and Foundry research one rank further',
      'capBonus',
    ),
    phase(
      'Open the quarry',
      { wire: 6000, gear: 3000, salvage: 300 },
      'Quarry gives you a Mk.3 Grit pick for basalt grit',
    ),
  ],
  [
    phase('Haul the stone', { basalt: 120000, plate: 20000 }, 'Your map shows the glass dunes', 4),
    phase('Build the kilns', { tile: 12000, frame: 8000 }, 'All machines run 10% faster', 'machineBonus'),
    phase(
      'Light the glassworks',
      { motor: 4000, fiber: 6000, salvage: 1000 },
      'Glassworks gives you a Mk.4 Sonic wand for glass sand',
    ),
  ],
  [
    phase('Melt test', { glassSand: 150000, frame: 10000 }, 'Your map shows both frost caps', 5),
    phase(
      'Wire the colony',
      { circuit: 8000, panel4: 6000 },
      'Solar panels produce 15% more power',
      'solarBonus',
    ),
    phase(
      'Thaw the line',
      { motor: 4000, circuit: 4000, salvage: 2500 },
      'Frostline gives you a Mk.5 Heat gun for deep frost',
    ),
  ],
];

// Required is the shortest path to every recipe used by a project. Optional
// branches stay available after promotion without delaying the next factory.
function blueprint(key, name, description, cost, after, required = false) {
  return { key, name, description, cost, after, required, factory: true };
}
function tool(key, id, cost, description, after) {
  return { key, tool: id, name: TOOLS[id].name, description, cost, after };
}
function suit(key, name, description, cost, after) {
  return { key, name, description, cost, after, ability: key };
}
// Restoring a buried base. It waits until someone has cleared its middle region.
function base(site, description, cost, after) {
  const { key, name } = BASES[site];
  return { ...blueprint(key, `${name} online`, description, cost, after), base: site };
}
function vehicle(key, name, description, cost, after) {
  return { key, name, description, cost, after, vehicle: key };
}

export const ADVANCEMENTS = [
  [
    {
      ...blueprint(
        'hammer',
        'Build hammer',
        'Take it in hand, then right click or press B to build.',
        { red: 20 },
        null,
        true,
      ),
      tool: HAMMER,
    },
    {
      ...tool('scrubber', 1, { red: 50 }, 'Twice the tank space. The toothbrush is now a spare.', 'hammer'),
      required: true,
    },
    tool(
      'monitor',
      MONITOR,
      { red: 50 },
      'Hold it and right click to check hub stock and production from anywhere.',
      'hammer',
    ),
    blueprint(
      'logistics',
      'Hopper and belts',
      'Hold E at a hopper to empty every tool and your backpack. Run a belt back to the hub.',
      { red: 125 },
      'scrubber',
      true,
    ),
    blueprint(
      'kiln',
      'Kiln',
      'Feed it red dust to make bricks for the Foundry.',
      { red: 240 },
      'logistics',
      true,
    ),
    tool('broom', 2, { brick: 100 }, 'Sweep a wider path and carry more dust per trip.', 'kiln'),
    tool(
      'blower',
      20,
      { brick: 160, salvage: 3 },
      'Hold Sweep and face a hopper or Landfall within 60 m. Dust goes there. There is no tank.',
      'broom',
    ),
    blueprint('crate', 'Storage crate', 'Hold E to unload here. Add a belt later.', { brick: 180 }, 'kiln'),
    blueprint(
      'crumb',
      'Crumb robot and dock',
      'Crumbs live in a robot dock, sweep the regions around it and bring the dust back.',
      { brick: 220, salvage: 6 },
      'crate',
    ),
    tool('wide', 3, { brick: 260, salvage: 5 }, 'Sweep a whole region of red dust on one tank.', 'broom'),
    blueprint(
      'splitter',
      'Splitter and merger',
      'Share a load across three belts or bring three lines together.',
      { brick: 300 },
      'crate',
    ),
    vehicle(
      'scuttle',
      'Scuttle ride-on',
      'Sweep as you drive. Hold Run to lift the brushes and pick up speed.',
      { brick: 450, salvage: 10 },
      'wide',
    ),
  ],
  [
    blueprint(
      'smelter',
      'Smelter, press and recycler',
      'Turn iron sand into plates, gears and wire. These machines need power. Landfall can run the first ones.',
      { iron: 300, brick: 200 },
      'kiln',
      true,
    ),
    suit(
      'tether',
      'Dust tether',
      'Your tank empties automatically as you sweep near a hopper or hub.',
      { wire: 70, plate: 20 },
      'smelter',
    ),
    blueprint(
      'solar',
      'Solar power',
      'Build panels, batteries and pylons. Landfall’s own supply only reaches machines beside the hub.',
      { photocell: 12, plate: 30, wire: 30 },
      'smelter',
    ),
    blueprint(
      'recovery',
      'Reclaimer and dust trap',
      'Get raw materials back from spare parts or collect dust from the air.',
      { gear: 40, brick: 80 },
      'smelter',
    ),
    tool(
      'rake',
      5,
      { plate: 60, wire: 40 },
      'Pick up iron sand twice as fast as the Fridge magnet.',
      'smelter',
    ),
    suit(
      'jets',
      'Jump jets',
      'Hold Jump to climb, steer in the air, and press H to hover.',
      { gear: 35, wire: 90 },
      'tether',
    ),
    tool(
      'bomb',
      21,
      { plate: 100, gear: 40 },
      'Blast dust from several regions into a receiver, a hopper or a hub.',
      'rake',
    ),
    blueprint(
      'nightvision',
      'Night vision',
      'See in the dark with N. Every visor gets it, and it takes no suit slot.',
      { photocell: 8, wire: 50, plate: 20 },
      'smelter',
    ),
    suit(
      'packer',
      'Packing arm',
      'Packs your tank into capsules while you keep sweeping, until your backpack is full.',
      { gear: 30, plate: 50 },
      'tether',
    ),
    blueprint(
      'launcher',
      'Capsule launcher',
      'Fire goods over the horizon to a receiver, with no belt in between.',
      { plate: 90, wire: 120, gear: 40 },
      'solar',
    ),
    vehicle(
      'dash',
      'Dash buggy',
      'Get anywhere fast. Small brushes, and room for 2,500 kg.',
      { gear: 90, plate: 160, wire: 60 },
      'rake',
    ),
    vehicle(
      'quad',
      'Twin-brush quad',
      'Two arms sweep out past the wheels, 4.6 m from side to side.',
      { gear: 140, plate: 220, wire: 120 },
      'dash',
    ),
    blueprint(
      'filter',
      'Filter and priority splitters',
      'Sort goods by type or feed one belt before the others.',
      { wire: 120, gear: 80 },
      'smelter',
    ),
    tool('magVac', 7, { plate: 180, gear: 90 }, 'Pull in iron sand from up to 5 m away.', 'magSweeper'),
  ],
  [
    blueprint(
      'assembler',
      'Spinner and assembler',
      'Spin basalt grit into fiber and assemble frames and motors.',
      { basalt: 400, gear: 60 },
      'smelter',
      true,
    ),
    suit(
      'pound',
      'Ground pound',
      'Jump, then slam down to clear the region you land on.',
      { tile: 60, gear: 40 },
      'assembler',
    ),
    blueprint(
      'bridge',
      'Belt bridge and unloader',
      'Run one belt over another and send stored goods back to your machines.',
      { tile: 90, gear: 35 },
      'assembler',
    ),
    tool(
      'rotary',
      9,
      { tile: 120, fiber: 60 },
      'Cut a path nearly twice as wide as the Grit pick.',
      'assembler',
    ),
    vehicle(
      'roller',
      'Dune roller',
      'Roll through basalt grit with a wide drum and a 5,000 kg tank.',
      { frame: 80, motor: 35 },
      'assembler',
    ),
    vehicle(
      'plow',
      'Skim plow',
      'Skim 9 m at a time at speed. Made for wide open ground.',
      { frame: 130, motor: 60, tile: 200 },
      'roller',
    ),
    base(
      1,
      'A second hub in the basalt flats, with a transit pod and the plans for Mother Mops.',
      { frame: 40, motor: 20, plate: 120 },
      'assembler',
    ),
    blueprint(
      'mop',
      'Mother Mop',
      'A big sweeper that never goes home. It fires its dust at a receiver.',
      { motor: 60, fiber: 200, frame: 60 },
      'westgate',
    ),
    tool(
      'controller',
      CONTROLLER,
      { motor: 15, fiber: 60, wire: 80 },
      'Hold it and right click to see your robots from above, buy more and give orders to every dock.',
      'assembler',
    ),
    blueprint(
      'fence',
      'Static fence',
      'Keep storm dust from drifting back over half-swept regions.',
      { tile: 160, wire: 120 },
      'assembler',
    ),
    blueprint(
      'silo',
      'Silo',
      'Stockpile one item or let it pass straight through.',
      { tile: 200, frame: 60 },
      'bridge',
    ),
    suit(
      'drone',
      'Tidy drone',
      'Once you’ve cleared over 80% of a nearby region, the drone finishes it.',
      { motor: 40, fiber: 180 },
      'pound',
    ),
    suit(
      'skates',
      'Dust skates',
      'Glide almost twice as fast over clean ground while your brush is at rest.',
      { tile: 90, motor: 25 },
      'assembler',
    ),
    tool(
      'crusher',
      11,
      { motor: 60, frame: 140 },
      'Vacuum up basalt grit from up to 6 m away.',
      'breakerBroom',
    ),
  ],
  [
    blueprint(
      'refinery',
      'Refinery',
      'Turn glass sand into silicon for circuits and solar panels.',
      { glassSand: 600, frame: 50 },
      'assembler',
      true,
    ),
    tool(
      'pulse',
      22,
      { silicon: 100, motor: 30 },
      'Hold for 2 seconds to blast away the dust ahead.',
      'refinery',
    ),
    tool(
      'sonicBroom',
      13,
      { glass: 160, silicon: 90 },
      'Sweep more than twice the width of the Sonic wand.',
      'refinery',
    ),
    tool(
      'longShot',
      15,
      { circuit: 150, glass: 180 },
      'Reach dust on crater walls from 25 m away.',
      'sonicVac',
    ),
    vehicle(
      'hauler',
      'Olympus hauler',
      'Carry 14,000 kg of dust on six wheels.',
      { circuit: 110, frame: 100 },
      'refinery',
    ),
    vehicle(
      'crab',
      'Crater crab',
      'Six legs and no respect for boulders. Walk straight over them.',
      { circuit: 140, frame: 120, motor: 50 },
      'hauler',
    ),
    base(
      2,
      'A third hub in the glass dunes, with the plans for transmission towers and long-range launchers.',
      { circuit: 60, glass: 160, frame: 40 },
      'refinery',
    ),
    blueprint(
      'pads',
      'Transit pad',
      'Build pod stops of your own, and ride between them and the bases.',
      { circuit: 60, glass: 120, frame: 30 },
      'refinery',
    ),
    blueprint(
      'tower',
      'Transmission tower',
      'Join power grids up to 1 km apart. Somewhere on Mars, it is always day.',
      { circuit: 70, frame: 60 },
      'eastreach',
    ),
    blueprint(
      'longRange',
      'Long-range launcher',
      'Launchers can go past Mk.3, to reach 2 km and later the whole planet.',
      { circuit: 90, motor: 60 },
      'tower',
    ),
    suit(
      'grapple',
      'Grapple line',
      'Look at a rock, a ruin or a building within 60 m and press R. The line pulls you on top.',
      { circuit: 120, silicon: 90 },
      'pulse',
    ),
    suit(
      'shadow',
      'Shadow shift',
      'A hologram of you sweeps the lane on your right. Its dust goes in your tank.',
      { circuit: 90, glass: 140 },
      'refinery',
    ),
    suit(
      'coat',
      'Storm coat',
      'Storms put no dust back within 40 m of you, and the dust they carry fills your tank.',
      { silicon: 110, fiber: 160 },
      'refinery',
    ),
  ],
  [
    blueprint(
      'melter',
      'Melter, electrolyzer and mixer',
      'Melt deep frost into water, then use it to make hydrogen or concrete.',
      { frost: 800, circuit: 50 },
      'refinery',
    ),
    suit(
      'aura',
      'Heat aura',
      'Your suit clears dust around you as you walk or drive.',
      { hydrogen: 100, circuit: 60 },
      'melter',
    ),
    suit(
      'wire',
      'Cheese wire',
      'Run with your brush at rest and a hot wire cuts a thin line behind you. Close a big loop and it all caves in.',
      { hydrogen: 90, circuit: 80 },
      'aura',
    ),
    suit(
      'sender',
      'Return to sender',
      'A full tank is fired home by itself, to a receiver, a hopper or a hub up to 1,200 m away. Recharges in 20 seconds.',
      { water: 160, circuit: 80 },
      'melter',
    ),
    tool('lance', 17, { water: 300, hydrogen: 120 }, 'Thaw deep frost from up to 10 m away.', 'melter'),
    blueprint(
      'fabricator',
      'Fabricator',
      'Build cryo cores and habitat modules.',
      { concrete: 240, hydrogen: 150 },
      'melter',
    ),
    vehicle(
      'skimmer',
      'Hover skimmer',
      'Floats over rocks and ruins at 26 m/s, sweeping 7 m as it goes.',
      { circuit: 180, hydrogen: 220, frame: 120 },
      'melter',
    ),
    base(
      3,
      'The last hub, at the south pole. BCI’s survey archive is here, and the satellite uplink still works.',
      { concrete: 120, circuit: 80, water: 200 },
      'melter',
    ),
    blueprint(
      'rocket',
      'Rocket works',
      'Build it at the Vault. It makes Halo satellites and launches each one when it is ready.',
      { habitat: 6, core: 20, concrete: 200 },
      'vault',
    ),
    {
      ...blueprint(
        'earthRocket',
        'Earth rocket',
        'Your ride home, on its own pad beside Landfall. It flies when every region on Mars is clean.',
        { frame: 240, glass: 300, circuit: 200, hydrogen: 300, habitat: 2 },
        'fabricator',
        true,
      ),
      rocket: true,
    },
    vehicle(
      'titan',
      'Titan harvester',
      'A factory on tracks, 12 m wide. It fires its dust to a receiver as it drives.',
      { core: 30, circuit: 240, frame: 260, habitat: 4 },
      'fabricator',
    ),
    blueprint(
      'orbital',
      'Orbital sweeper',
      'Robots that hover anywhere on Mars. Each satellite powers two.',
      { core: 30, hydrogen: 240, circuit: 160 },
      'rocket',
    ),
    tool(
      'strike',
      STRIKE.tool,
      { core: 25, circuit: 200 },
      'Mark a spot up to 200 m away and a satellite clears it.',
      'rocket',
    ),
  ],
];

export const TOOL_RESEARCH = [
  tool('magSweeper', 6, { plate: 110, wire: 100 }, 'Sweep a 50% wider path than the Magnet rake.', 'rake'),
  tool(
    'breakerBroom',
    10,
    { tile: 180, fiber: 120 },
    'Clear a wider strip of basalt grit on each pass.',
    'rotary',
  ),
  tool('sonicVac', 14, { silicon: 160, glass: 120 }, 'Pull in glass sand from up to 7 m away.', 'sonicBroom'),
  tool(
    'thermalBroom',
    18,
    { water: 400, hydrogen: 160 },
    'Trade the Steam lance’s reach for a 50% wider sweep.',
    'lance',
  ),
  tool(
    'plasma',
    19,
    { core: 50, hydrogen: 180 },
    'Our fastest hand tool reaches frost 12 m away.',
    'thermalBroom',
  ),
];

function line(key, name, description, ranks, from = 0) {
  return { key, name, description, ranks, from };
}
export const RESEARCH = [
  line(
    'speed',
    'Brush speed',
    'Sweep 12% faster with Mk.2 tools and up. Mk.1 brushes already clear a full pass.',
    3,
  ),
  line(
    'flow',
    'Flow',
    'Keep sweeping smoothly, along a clean edge if you can, and your brush grows wider and faster. Each rank adds 2% at full flow and allows tighter turns.',
    2,
  ),
  line(
    'cave',
    'Cave-ins',
    'Sweep a loop around a whole region or more and the dust inside caves in. Each rank lets you bring down a 9% larger patch.',
    2,
  ),
  line('width', 'Bristle width', 'Sweep a 6% wider path with your hand tools.', 2),
  line('tank', 'Tank size', 'Tool and vehicle tanks hold 20% more dust.', 3),
  line('packing', 'Packing speed', 'Pack a tank into capsules 12% sooner.', 1),
  line('servos', 'Suit servos', 'Walk and run 8% faster.', 2),
  line('jets', 'Jump jets', 'Climb 20% higher and carry 20% more fuel.', 1, 1),
  line('tuning', 'Ability tuning', 'Cut recharge times by 10% and extend ability range by 10%.', 2, 2),
  line('docks', 'Dock capacity', 'Fit one more Crumb in each dock.', 2),
  line('engines', 'Engines', 'Drive 8% faster and sweep 6% faster.', 3),
  line('belt', 'Belt speed', 'Each belt carries 15% more per second.', 2),
  line('machine', 'Machine speed', 'Machines finish each batch 10% faster.', 3),
  line('efficiency', 'Machine efficiency', 'Use 5% less material per batch, up to 25% less in total.', 1),
  line('traps', 'Dust traps', 'Collect 25% more dust from the air.', 1, 1),
  line('robotSpeed', 'Robot speed', 'Robots move and sweep 10% faster.', 3),
  line('robotTank', 'Robot tanks', 'Crumbs hold 20% more dust.', 2),
  line('capsule', 'Capsule rate', 'Launchers and Mother Mops fire 10% more capsules per minute.', 2, 1),
  line('solar', 'Solar efficiency', 'Each solar panel produces 8% more power.', 2, 1),
  line('battery', 'Battery density', 'Store 20% more energy for the night.', 2, 1),
  line('fence', 'Static fence', 'Keep drifting dust out of a wider area during storms.', 1, 2),
];

export const RESEARCH_COST = [
  { red: 180 },
  { iron: 240, red: 60 },
  { basalt: 360, iron: 90 },
  { glassSand: 480, basalt: 120 },
  { frost: 640, glassSand: 160 },
];
export const RANK_STEP = 0.25;
export const UPGRADE_COST = [
  null,
  { gear: 35, plate: 80 },
  { motor: 24, tile: 140 },
  { circuit: 60, glass: 160 },
  { core: 25, concrete: 180 },
];
export const SPECIALS = { blower: 20, bomb: 21 };

// Raw-dust-only prices for the Stage 2 regression run. Never selected by a
// worker command or persisted in a save.
export const TOOLS_ONLY = {
  phases: [
    [580, 820, 1100],
    [900, 1400, 2100],
    [1600, 2400, 3200],
    [2200, 3000, 4200],
  ],
  kit: [125, 260, 420, 600, 840],
};

// Model player: fraction of ideal sweep coverage, mean return trip to a
// drop-off in metres, and parallel copies of each factory line by planet.
export const MODEL = {
  coverage: 0.6,
  roundTrip: 40,
  lines: [8, 12, 18],
  beltSegments: 8,
  budget: 0.35,
  hours: [10, 35, 75],
  gapMinutes: [10, 15, 20],
  phaseHours: [1.5, 4, 8],
  handResearch: ['width', 'tank', 'speed', 'servos'],
  factoryResearch: ['efficiency', 'machine', 'engines', 'belt'],
};
