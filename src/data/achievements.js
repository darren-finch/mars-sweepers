// The 100 achievements. Each one is a question from sim/tally.js and the number it has
// to reach. Keys are saved, so reword freely but never change a key.
import { LOST_PROPERTY } from './finds.js';
import { TOOLS } from './kit.js';
import { ADVANCEMENTS, PROJECT_SCALE } from './progression.js';

export const CATEGORIES = {
  regions: 'Cleaning',
  biomes: 'Biomes',
  places: 'Exploration',
  kit: 'Tools and vehicles',
  robots: 'Robots',
  factory: 'Factory',
  power: 'Power and transport',
  colony: 'Colony',
  lore: 'Odd jobs',
};

export const DEEDS = {
  // Checked this often, a quarter of the list at a time.
  hz: 4,
  featured: 3,
  // Seconds before the goal card looks for closer ones.
  refresh: 300,
  // Metres.
  place: 30,
  pole: 15,
  // A rust sector has to be mostly worth the name.
  rustSector: 100,
  // Machines in one line, the share of the time they work, and for how many minutes.
  line: { machines: 6, busy: 0.95, minutes: 10 },
  // Seconds a machine is stuck before it counts as a bottleneck, and works before it is fixed.
  stuck: 30,
  fixed: 10,
  // A grid is short of power below this share.
  full: 0.999,
  // The least of a sol that counts as a night.
  night: 0.25,
  // Minutes to Foundry, by planet size.
  early: [45, 120, 240],
  fleet: 10,
  topMk: 5,
};

// Suit colours: the cloth of the suit and its blue trim. Depot paint: Landfall's blue
// trim and its rust. `null` keeps the original.
export const SUITS = {
  standard: { name: 'Company white', cloth: null, trim: null },
  rust: { name: 'Rust', cloth: 0xf4efe9, trim: 0xc9532a },
  hazard: { name: 'Hazard yellow', cloth: 0xf2b632, trim: 0x33272e },
  basalt: { name: 'Basalt', cloth: 0x4a4651, trim: 0xf2b632 },
  frost: { name: 'Frost', cloth: 0xcfe9f7, trim: 0x2f8fe0 },
  sock: { name: 'Lost sock', cloth: 0xe9a9b8, trim: 0x57c9d3 },
  gold: { name: 'Ride home gold', cloth: 0xe0b04a, trim: 0xf4efe9 },
};
export const PAINTS = {
  standard: { name: 'Company blue', trim: null, base: null },
  foundry: { name: 'Foundry red', trim: 0x8f2f1c, base: 0x33272e },
  glass: { name: 'Glasshouse green', trim: 0x2f9e87, base: 0x24584f },
  night: { name: 'Night shift', trim: 0x3b3f73, base: 0xf2b632 },
  parade: { name: 'Parade', trim: 0xf2b632, base: 0x0b6fc4 },
};

const rows = [];
let category;
// `level` is the colony level it starts to make sense at. `mine` ones belong to one
// contractor, the rest to everybody. `n` may be a list, one number for each planet size.
function add(key, name, ask, n, salvage, text, line, { level = 0, mine = false, unit, suit, paint } = {}) {
  rows.push({ key, name, ask, n, salvage, text, line, level, mine, unit, suit, paint, category });
}
const scaled = n => PROJECT_SCALE.map(scale => n * scale);
const kitOf = mk => TOOLS.filter(tool => tool.mk === mk).length;
const mine = { mine: true };
const percent = { unit: '%' };

category = 'regions';
add(
  'firstSweep',
  'First Sweep',
  ['swept'],
  1,
  2,
  'Sweep up a kilogram of dust.',
  'One kilogram down. I have updated the total.',
);
add(
  'cleanSlate',
  'Clean Slate',
  ['finished'],
  1,
  3,
  'Finish your first region.',
  'A clean region. Please do not stand on it.',
);
add(
  'ten',
  'Ten Tidy Tiles',
  ['finished'],
  10,
  5,
  'Finish {n} regions.',
  'Ten. We are into double figures and I am into overtime.',
);
add(
  'plots',
  'Plot Holder',
  ['finished'],
  scaled(100),
  15,
  'Finish {n} regions.',
  'You could hold a small fete on that.',
);
add(
  'watch',
  'Neighbourhood Watch',
  ['finished'],
  scaled(1000),
  60,
  'Finish {n} regions.',
  'The neighbourhood is spotless. There are no neighbours.',
  { level: 1 },
);
add(
  'district',
  'District Manager',
  ['finished'],
  scaled(10000),
  200,
  'Finish {n} regions.',
  'You have been promoted. The pay is unchanged, as there is none.',
  { level: 2 },
);
add(
  'quarter',
  'Quarter Planet',
  ['share'],
  25,
  200,
  'Finish a quarter of the planet.',
  'A quarter done. The rest has noticed.',
  { ...percent, level: 2 },
);
add(
  'half',
  'Halfway There',
  ['share'],
  50,
  300,
  'Finish half of the planet.',
  'More clean than dirty. I never doubted you on paper.',
  { ...percent, level: 3 },
);
add(
  'three',
  'Three Quarters',
  ['share'],
  75,
  400,
  'Finish three quarters of the planet.',
  'The dust is running out of places to be.',
  { ...percent, level: 4 },
);
add(
  'spotless',
  'Spotless',
  ['share'],
  100,
  500,
  'Finish every region on Mars.',
  'Inspected and passed. All of it.',
  { ...percent, level: 4, paint: 'parade' },
);
add(
  'sector',
  'Sector Certified',
  ['bestSector'],
  100,
  40,
  'Finish every region in one sector.',
  'Sector certificate issued. Frame not included.',
  { ...percent, level: 0 },
);
add(
  'sectors',
  'Ten Sectors',
  ['sectors'],
  10,
  120,
  'Certify {n} sectors.',
  'Ten certificates. I am running low on ribbon.',
  { level: 1 },
);
add(
  'north',
  'Northern Lights',
  ['north'],
  100,
  400,
  'Certify every sector in the northern hemisphere.',
  'The top half is done. Mind the drips.',
  { ...percent, level: 4 },
);
add(
  'marker',
  'Survey Marker',
  ['markers'],
  1,
  10,
  'Stand on one of the ten five-sided survey regions.',
  'Five sides. The surveyor said it was unavoidable.',
  mine,
);
add(
  'allMarkers',
  'All Twelve',
  ['allMarkers'],
  12,
  150,
  'Stand on all twelve five-sided regions, poles included.',
  'All twelve. Nobody has asked you to do this, and yet.',
  { mine: true, level: 2 },
);

category = 'biomes';
add(
  'red',
  'Red Stripper',
  ['biome', 1],
  scaled(1000),
  60,
  'Finish {n} red plains regions.',
  'The plains are now merely plain.',
  { level: 1 },
);
add(
  'iron',
  'Magnetic Personality',
  ['swept', 'iron'],
  1,
  10,
  'Sweep up your first iron sand.',
  'It sticks to the magnet, the suit and the coffee.',
  { level: 1 },
);
add(
  'basalt',
  'Rock Bottom',
  ['swept', 'basalt'],
  1,
  15,
  'Sweep up your first basalt grit.',
  'Grit. The dust that dusts back.',
  { level: 2 },
);
add(
  'glass',
  'Through the Looking Glass',
  ['swept', 'glassSand'],
  1,
  20,
  'Sweep up your first glass sand.',
  'Very pretty. Do not eat it.',
  { level: 3 },
);
add(
  'frost',
  'Cold Feet',
  ['swept', 'frost'],
  1,
  25,
  'Sweep up your first deep frost.',
  'Technically this is defrosting. It is a different form.',
  { level: 4 },
);
add(
  'tourist',
  'Tourist',
  ['within', 'dust'],
  5,
  100,
  'Sweep in all five biomes within one sol.',
  'Five biomes in a day. I hope you took pictures.',
  { mine: true, level: 4 },
);
add(
  'rockGarden',
  'Rock Garden',
  ['sights'],
  3,
  30,
  'Visit a basalt column cluster, a glass crystal cluster and an ice spire.',
  'Three rocks inspected. All of them are rocks.',
  { mine: true, level: 1 },
);
add(
  'notRed',
  'Not So Red Planet',
  ['biomeShare', 1],
  100,
  300,
  'Finish every red plains region on the planet.',
  'It is known as the Red Planet. We may hear from marketing.',
  { ...percent, level: 2 },
);
add(
  'ironCurtain',
  'Iron Curtain',
  ['rustSector'],
  100,
  80,
  'Finish every rust field in one sector.',
  'That sector will never rust again. Neither will I.',
  { ...percent, level: 1 },
);
add(
  'noFrost',
  'Permafrost No More',
  ['frostCap'],
  100,
  300,
  'Clear one whole frost cap.',
  'The word permanent was doing a lot of work there.',
  { ...percent, level: 4, suit: 'frost' },
);

category = 'places';
add(
  'lap',
  'First Lap',
  ['lap'],
  4,
  100,
  'Set off from Landfall, go all the way around Mars and come back from the other side.',
  'All the way around. The view was dust.',
  { mine: true, unit: ' quarters', suit: 'rust' },
);
add(
  'northStar',
  'North Star',
  ['been', 'north'],
  1,
  40,
  'Reach the north pole.',
  'You cannot go further north. Please stop trying.',
  { mine: true },
);
add(
  'poles',
  'Pole to Pole',
  ['within', 'pole'],
  2,
  120,
  'Visit both poles within one sol.',
  'Both poles before tea. There is no tea.',
  { mine: true, level: 2 },
);
add(
  'upsideDown',
  'Upside Down',
  ['been', 'drop'],
  1,
  40,
  'Find the crashed supply drop on the far side of the planet.',
  'So that is where the biscuits went.',
  { mine: true },
);
add(
  'westFound',
  'Westgate Found',
  ['found', 1],
  1,
  40,
  'Clear the middle of Westgate.',
  'A door. I had it filed under missing.',
  { level: 2 },
);
add(
  'westOnline',
  'Westgate Online',
  ['online', 1],
  1,
  60,
  'Bring Westgate back online.',
  'Lights on at Westgate. Somebody left them that way for years.',
  { level: 2 },
);
add(
  'eastFound',
  'Eastreach Found',
  ['found', 2],
  1,
  50,
  'Clear the middle of Eastreach.',
  'Eastreach. It is a bit of a reach.',
  { level: 3 },
);
add(
  'eastOnline',
  'Eastreach Online',
  ['online', 2],
  1,
  80,
  'Bring Eastreach back online.',
  'Three bases running. I have doubled my own workload.',
  { level: 3 },
);
add(
  'vaultFound',
  'The Vault',
  ['found', 3],
  1,
  60,
  'Clear the middle of the Vault.',
  'Eleven years of filing. Walk softly.',
  { level: 4 },
);
add(
  'vaultOnline',
  'Vault Online',
  ['online', 3],
  1,
  120,
  'Bring the Vault back online.',
  'Heating restored. The paperwork has stopped shivering.',
  { level: 4 },
);
add(
  'commuter',
  'Commuter',
  ['mine', 'rides'],
  10,
  40,
  'Ride a transit pod {n} times.',
  'Ten rides. Your season ticket has been declined.',
  { mine: true, level: 2 },
);
add(
  'corners',
  'Four Corners',
  ['within', 'base'],
  4,
  120,
  'Visit all four bases within one sol.',
  'Four bases in a sol. It is a sphere, but well done.',
  { mine: true, level: 4 },
);

category = 'kit';
add(
  'approved',
  'Budget Approved',
  ['owns', 1],
  1,
  3,
  'Replace the toothbrush.',
  'Spending approved. Do not get used to it.',
  mine,
);
add(
  'kit1',
  'Full Brush Kit',
  ['kit', 1],
  kitOf(1),
  30,
  'Own every Mk.1 tool.',
  'A complete set. The toothbrush counts.',
  mine,
);
add(
  'kit2',
  'Magnet Collector',
  ['kit', 2],
  kitOf(2),
  60,
  'Own every Mk.2 tool.',
  'Keep them away from my memory.',
  { mine: true, level: 1 },
);
add(
  'kit3',
  'Rock Breaker',
  ['kit', 3],
  kitOf(3),
  90,
  'Own every Mk.3 tool.',
  'You could break rocks in half. Please sweep instead.',
  { mine: true, level: 2 },
);
add(
  'kit4',
  'Sound Engineer',
  ['kit', 4],
  kitOf(4),
  120,
  'Own every Mk.4 tool.',
  'The glass dunes have asked you to turn it down.',
  { mine: true, level: 3 },
);
add(
  'kit5',
  'Thermal Expert',
  ['kit', 5],
  kitOf(5),
  150,
  'Own every Mk.5 tool.',
  'You are now the warmest thing on the planet.',
  { mine: true, level: 4 },
);
add(
  'boom',
  'Boom',
  ['mine', 'bombed'],
  50,
  50,
  'Clear {n} regions with vacuum bombs.',
  'Fifty regions and one eardrum.',
  { mine: true, level: 1, suit: 'hazard' },
);
add(
  'blown',
  'Blown Away',
  ['mine', 'blown'],
  2000,
  40,
  'Blow {n} kg of dust with the leaf blower.',
  'There are no leaves. There were never any leaves.',
  { mine: true },
);
add(
  'wheels',
  'Wheels',
  ['vehicles'],
  1,
  20,
  'Own your first vehicle.',
  'Seat belts are advised. There are no seat belts.',
);
add(
  'pool',
  'Motor Pool',
  ['vehicles'],
  6,
  120,
  'Own {n} vehicles.',
  'Six vehicles, one driver. I have questions.',
  { level: 2 },
);
add(
  'skim',
  'Skim Milk',
  ['mine', 'plowed'],
  1000,
  120,
  'Finish {n} regions with the Skim plow.',
  'Skimmed to perfection.',
  { mine: true, level: 2 },
);
add(
  'bigIron',
  'Big Iron',
  ['mine', 'titan'],
  1,
  100,
  'Drive the Titan harvester.',
  'It has its own weather.',
  { mine: true, level: 4 },
);

category = 'robots';
add(
  'crumb',
  'Crumb Crew',
  ['robots', 'crumb'],
  1,
  10,
  'Buy your first Crumb.',
  'A colleague. It does not talk either.',
);
add(
  'squad',
  'Crumb Squad',
  ['robots', 'crumb'],
  25,
  40,
  'Own {n} Crumbs.',
  'Twenty five of them. They have started a queue.',
  { level: 1 },
);
add(
  'army',
  'Crumb Army',
  ['robots', 'crumb'],
  100,
  120,
  'Own {n} Crumbs.',
  'A hundred. I have stopped naming them.',
  { level: 2 },
);
add(
  'swarm',
  'Crumb Swarm',
  ['robots', 'crumb'],
  400,
  300,
  'Own {n} Crumbs.',
  'It is less a fleet and more a carpet.',
  { level: 3 },
);
add(
  'refit',
  'Refit',
  ['tally', 'refits'],
  1,
  30,
  'Refit a robot with new parts.',
  'New parts, same attitude.',
  { level: 1 },
);
add(
  'artRobots',
  'State of the Art',
  ['topRobots'],
  100,
  300,
  'Own at least ten robots, every one of them Mk.5.',
  'All of them Mk.5. They look down on me now.',
  { ...percent, level: 4 },
);
add(
  'mother',
  'Mother’s Day',
  ['robots', 'mop'],
  1,
  60,
  'Buy your first Mother Mop.',
  'She is very large and she is very disappointed in the floor.',
  { level: 2 },
);
add(
  'bullseye',
  'Bullseye',
  ['tally', 'caught'],
  5000,
  150,
  'Have robots land {n} capsules in hoppers.',
  'Five thousand caught. None dropped. I checked.',
  { level: 2 },
);
add(
  'eye',
  'Eye in the Sky',
  ['satellites'],
  1,
  150,
  'Launch your first Halo satellite.',
  'It can see everything. It is mostly dust.',
  { level: 4 },
);
add(
  'janitor',
  'Orbital Janitor',
  ['robots', 'orbital'],
  1,
  150,
  'Buy your first Orbital sweeper.',
  'Cleaning from above. The dust never looks up.',
  { level: 4 },
);

category = 'factory';
add('belt', 'Conveyor Belt', ['belts'], 1, 5, 'Build your first belt.', 'It goes round and round. So do I.');
add(
  'brick',
  'Brick by Brick',
  ['made', 'brick'],
  1,
  5,
  'Make your first brick.',
  'A brick. The most honest of the building materials.',
);
add(
  'ingot',
  'Ingot We Trust',
  ['made', 'ingot'],
  1,
  10,
  'Make your first iron ingot.',
  'Heavier than it looks. It looks heavy.',
  { level: 1 },
);
add(
  'splitter',
  'Splitting Hairs',
  ['built', 'splitter'],
  1,
  10,
  'Build a splitter.',
  'Some for you, some for you, and some for you.',
);
add(
  'sorted',
  'Sorted',
  ['built', 'filter'],
  1,
  25,
  'Build a filter splitter.',
  'Everything in its place. I may cry.',
  { level: 1 },
);
add(
  'mile',
  'Mile of Belt',
  ['belts'],
  1600,
  80,
  'Own {n} m of belts.',
  'A mile of belt. Walking it is not exercise if it is moving.',
  { level: 1 },
);
add(
  'beltPlanet',
  'Belt Planet',
  ['beltLap'],
  100,
  300,
  'Own enough belt to go around the planet.',
  'You have put a belt on Mars. It did need one.',
  { ...percent, level: 2 },
);
add(
  'motor',
  'Assembly Required',
  ['made', 'motor'],
  1,
  20,
  'Make your first motor.',
  'It turns. That is all it has to do.',
  { level: 2 },
);
add(
  'circuit',
  'Chip Off the Old Block',
  ['made', 'circuit'],
  1,
  30,
  'Make your first circuit.',
  'A distant relative of mine.',
  { level: 3 },
);
add(
  'concrete',
  'Concrete Plans',
  ['made', 'concrete'],
  1,
  30,
  'Make your first concrete.',
  'My favourite kind of plan.',
  { level: 4 },
);
add(
  'ratio',
  'Ratio Master',
  ['line'],
  6,
  150,
  'Keep a line of {n} machines busy for ten minutes.',
  'Nothing waited and nothing spilled. I watched it twice.',
  { level: 1, unit: ' machines', paint: 'foundry' },
);
add(
  'bottleneck',
  'Bottleneck Breaker',
  ['tally', 'fixed'],
  1,
  15,
  'Get a stuck machine working again.',
  'It was the thing in front of it. It is always the thing in front of it.',
);
add(
  'steady',
  'Steady Stream',
  ['intake'],
  [100, 250, 600],
  120,
  'Bring {n} kg a second into the hubs by belt for a minute.',
  'I can hear the floor creaking.',
  { level: 1, unit: ' kg a second' },
);
add(
  'firehose',
  'Firehose',
  ['intake'],
  [1000, 2500, 5000],
  300,
  'Bring {n} kg a second into the hubs by belt for a minute.',
  'Please tell me the hub has a back wall.',
  { level: 3, unit: ' kg a second' },
);

category = 'power';
add(
  'light',
  'Let There Be Light',
  ['built', 'solar'],
  1,
  15,
  'Build your first solar panel.',
  'Free energy. I have checked the small print twice.',
  { level: 1 },
);
add(
  'nightShift',
  'Night Shift',
  ['tally', 'nights'],
  1,
  50,
  'Run machines on a solar grid through a whole night without a brownout.',
  'All night, and not one flicker.',
  { level: 1, paint: 'night' },
);
add(
  'charged',
  'Battery Included',
  ['charged'],
  100,
  25,
  'Fill a battery bank.',
  'Full. I know the feeling, in a filing sense.',
  { ...percent, level: 1 },
);
add(
  'gridLock',
  'Grid Lock',
  ['hubsJoined'],
  2,
  120,
  'Join two bases on one power grid.',
  'Two bases, one switch. Nobody touch it.',
  { level: 3 },
);
add(
  'neverSets',
  'The Sun Never Sets',
  ['allSol'],
  100,
  250,
  'For a whole sol, run a grid with panels in daylight and in the dark, and no brownout.',
  'It is always noon somewhere, and now it is useful.',
  { ...percent, level: 3 },
);
add(
  'stormProof',
  'Storm Proof',
  ['tally', 'stormProof'],
  1,
  60,
  'Get through a storm without a brownout anywhere.',
  'The storm has left a complaint.',
  { level: 1 },
);
add(
  'plant',
  'Power Plant',
  ['kilowatts'],
  1000,
  100,
  'Produce {n} kW.',
  'A whole megawatt. The kettle would be instant.',
  { level: 2, unit: ' kW' },
);
add(
  'powerPlanet',
  'Power Planet',
  ['kilowatts'],
  50000,
  400,
  'Produce {n} kW.',
  'You could be seen from Earth, if head office were looking.',
  { level: 4, unit: ' kW' },
);
add(
  'longShot',
  'Long Shot',
  ['linked'],
  1,
  25,
  'Link your first capsule launcher.',
  'Goods, by air. What could be left to go wrong?',
  { level: 1 },
);
add(
  'horizon',
  'Over the Horizon',
  ['linkFar'],
  1000,
  100,
  'Link a launcher to something {n} m away.',
  'It is out of sight. It is not out of mind. It is on the ledger.',
  { level: 3, unit: ' m' },
);
add(
  'airMail',
  'Air Mail',
  ['launched'],
  10000,
  200,
  'Send {n} capsules by launcher.',
  'Ten thousand parcels. No returns.',
  { level: 2 },
);

category = 'colony';
add(
  'foundry',
  'Foundry Founded',
  ['level'],
  1,
  30,
  'Reach Foundry.',
  'The foundry is lit. I had a speech, but it is loud in there.',
);
add(
  'quarry',
  'Quarry Opened',
  ['level'],
  2,
  60,
  'Reach Quarry.',
  'The quarry is open. It is a hole. Congratulations.',
  { level: 1 },
);
add(
  'glassworks',
  'Glassworks Lit',
  ['level'],
  3,
  100,
  'Reach Glassworks.',
  'We make windows now. Something to clean.',
  { level: 2, paint: 'glass' },
);
add(
  'frostline',
  'Frostline Crossed',
  ['level'],
  4,
  150,
  'Reach Frostline.',
  'The last level. Wear a second pair of socks.',
  { level: 3 },
);
add(
  'founding',
  'Ride Home',
  ['built', 'earth'],
  1,
  500,
  'Build the Earth rocket.',
  'It has one seat and one direction. I have packed you a sandwich.',
  { level: 4, suit: 'gold' },
);
add(
  'scholar',
  'Scholar',
  ['research'],
  10,
  40,
  'Complete {n} ranks of research.',
  'Ten ranks. You are now overqualified to sweep.',
);
add(
  'professor',
  'Professor',
  ['research'],
  60,
  250,
  'Complete {n} ranks of research.',
  'There is nothing left to teach you about dust.',
  { level: 2, suit: 'basalt' },
);
add(
  'early',
  'Ahead of Schedule',
  ['early'],
  1,
  60,
  'Reach Foundry within {minutes} minutes.',
  'Early. I had not finished drawing up the schedule.',
);
add(
  'ticked',
  'Every Box Ticked',
  ['advanced'],
  ADVANCEMENTS.flat().length,
  250,
  'Complete every advancement.',
  'Every box. I may need more boxes.',
  { level: 4 },
);

category = 'lore';
add(
  'junk',
  'Junk Drawer',
  ['finds'],
  1,
  10,
  'Dig up your first buried object.',
  'Finders keepers does not apply. It has been filed.',
);
add(
  'lostFound',
  'Lost and Found',
  ['finds'],
  LOST_PROPERTY.count,
  250,
  'Collect all {n} buried objects.',
  'Everything has been found. Nobody has claimed it.',
  { level: 2, suit: 'sock' },
);
add(
  'diary',
  'Dear Diary',
  ['logs'],
  1,
  15,
  'Find your first survey log.',
  'I did not read it. I filed it. Then I read it.',
);
add(
  'fullStory',
  'The Full Story',
  ['logs'],
  24,
  250,
  'Find all {n} survey logs.',
  'Now you know everything they knew. They did not know much.',
  { level: 4 },
);
add(
  'memos',
  'Memo Received',
  ['memos'],
  50,
  60,
  'Receive {n} memos from Ledger.',
  'You read them. Nobody has ever read them.',
  { level: 1 },
);
add(
  'chaser',
  'Storm Chaser',
  ['weather'],
  10,
  80,
  'Catch {n} local weather events.',
  'You ran at it. The manual says to run from it.',
  mine,
);
add(
  'purist',
  'Toothbrush Purist',
  ['mine', 'toothbrush'],
  100,
  100,
  'Finish {n} regions with the toothbrush.',
  'A hundred regions. By hand. By toothbrush. By choice.',
  mine,
);

export const ACHIEVEMENTS = rows;
export const targetOf = ({ n }, size) => (Array.isArray(n) ? n[size] : n);
