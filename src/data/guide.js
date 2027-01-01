// What the Guide adds to an achievement whose own words leave something out, and what makes
// each of Ledger's memos arrive.
import { DEEDS } from './achievements.js';
import { BASES } from './colonies.js';
import { BUILDINGS, goods, ITEMS } from './factory.js';
import { TOOLS } from './kit.js';
import { LOCAL_WEATHER } from './local-weather.js';
import { ADVANCEMENTS, LEVELS, PROJECTS, TOOL_RESEARCH } from './progression.js';
import { ROBOTS } from './robots.js';

const num = n => n.toLocaleString('en-US');
const rowOf = new Map([...ADVANCEMENTS.flat(), ...TOOL_RESEARCH].map(row => [row.key, row]));

// How the game really measures the ones whose text leaves something out.
export const FINE = {
  cleanSlate: 'A region is finished once 99% of its dust is gone.',
  marker: 'The ten away from the poles.',
  rockGarden: 'Stand on or next to each one.',
  lap: 'Riding a transit pod starts the lap again.',
  northStar: `Within ${DEEDS.pole} m of it.`,
  upsideDown: `Within ${DEEDS.place} m of it.`,
  corners: `Within ${DEEDS.place} m of the middle of each.`,
  tourist: 'One sol is 12 minutes.',
  poles: 'One sol is 12 minutes.',
  ironCurtain: 'It has to be one of the rustier sectors.',
  ratio: `Joined by belts, each working ${DEEDS.line.busy * 100}% of the time. The hub does not join a line.`,
  bottleneck: `It must have stood still for ${DEEDS.stuck} seconds, then work for ${DEEDS.fixed}.`,
  nightShift: 'The grid needs panels and something using power.',
  stormProof: 'Needs at least one solar grid that is running something.',
  blown: 'Counts only dust you blow yourself.',
  purist: 'The toothbrush must take the last of the dust.',
  chaser: `Stay within ${LOCAL_WEATHER.catchRange} m for ${LOCAL_WEATHER.catchSeconds} seconds.`,
  early: 'The only one that can be missed.',
  otherWay: 'Set off from Landfall, roughly opposite to your first lap.',
  poleNight: 'Arrive in daylight. Sleeping through the night at Landfall does not count.',
  quietSol: '12 minutes. A new memo or achievement starts the count again.',
  fullTanks: 'Every backpack slot has to hold a full stack or a tool.',
  skyShift: 'They must keep working from the start of the storm to the end.',
  lateBelt: 'Goods must be moving on enough belt to go around the planet, for 12 minutes.',
  stormHose: 'The rate is the one in Does the Hub Have a Back Wall.',
  frostBrush: 'Starts counting once both of its clues are earned.',
};

/* Memos */

const allPhases = PROJECTS.flat();
const plural = (n, one, many = `${one}s`) => `${num(n)} ${n === 1 ? one : many}`;
const WHEN = {
  hours: (_, n) => (n ? `The world has been played for ${plural(n, 'hour')}` : 'A new world begins'),
  finished: (_, n) => `Finish ${plural(n, 'region')}`,
  has: key => `Get the ${rowOf.get(key).name}`,
  made: (item, n) =>
    n === 1 ? `Make the first ${ITEMS[item].toLowerCase()}` : `Make ${num(n)} ${goods(item)}`,
  owns: id => `Own the ${TOOLS[id].name}`,
  robots: (kind, n) => `Own ${kind ? plural(n, ROBOTS[kind].name, ROBOTS[kind].plural) : plural(n, 'robot')}`,
  tally: (key, n) =>
    key === 'storms'
      ? `${n === 1 ? 'The first storm begins' : `${n} storms have begun`}`
      : `Use ${plural(n, 'vacuum bomb')}`,
  finds: (_, n) => `Collect ${plural(n, 'buried object')}`,
  phase: (_, n) => `Finish the project phase ${allPhases[n - 1].name}`,
  level: (_, n) => `Reach ${LEVELS[n]}`,
  built: kind => `Build a ${BUILDINGS[kind].name.toLowerCase()}`,
  launched: (_, n) => `Send ${plural(n, 'capsule')} by launcher`,
  research: (_, n) => `Complete ${n} ranks of research`,
  mine: (key, n) =>
    ({
      pounds: `Ground pound ${n} times`,
      rides: `Ride a transit pod ${n === 1 ? 'once' : `${n} times`}`,
      grapples: `Use the Grapple line ${n} times`,
    })[key],
  found: site => `Clear the middle region of ${BASES[site].name}`,
  online: site => `Bring ${BASES[site].name} online`,
  logs: (_, n) => `Find ${plural(n, 'survey log')}`,
  share: (_, n) => `Finish ${n}% of the planet`,
  satellites: () => 'Launch the first Halo satellite',
  promoted: () => 'Become Super Senior Janitor',
};
// What a memo waits for, in words.
export const memoWhen = ({ ask: [kind, key], n }) => WHEN[kind]?.(key, n);

/* Stages */

// What each colony level is for, told to someone who has never played. `steps` are the jobs
// worth doing, in a sensible order. Each is ticked off once its advancement is owned, and the
// last one of a stage is its colony project. Never mention anything from a later level here.
export const STAGES = [
  {
    about: [
      'You have arrived with a toothbrush, and everything around Landfall is covered in red dust. That dust is also what you build with, so the first thing to learn is the loop you’ll use for the whole game: sweep some up, carry it back to Landfall, and spend it on something that makes the next trip easier.',
      'Carrying it all by hand gets old quickly. By the end of this stage you’ll want belts moving dust for you and a few kilns baking it into bricks, because the colony needs thousands of bricks to get its foundry running again.',
    ],
    steps: [
      ['hammer', 'Sweep up a little red dust, unload it at Landfall and buy the build hammer from the shop.'],
      ['scrubber', 'Swap the toothbrush for a hand scrubber, which holds four times as much.'],
      ['logistics', 'Put a hopper near where you’re sweeping and run a belt from it to Landfall.'],
      ['kiln', 'Build a kiln and feed it red dust so it can start making bricks.'],
      ['crumb', 'Set up a robot dock. The little robots that live there sweep while you’re busy elsewhere.'],
    ],
    project:
      'Work through the colony project at the research lab. It uses goods from the hub, and when its third phase is done you move on to the Foundry stage.',
  },
  {
    about: [
      'The foundry is running, which means you can now work with iron sand. It covers the rust fields, the darker patches of ground away from Landfall, and your old brushes won’t pick it up. You’ve been given a Fridge magnet that will.',
      'A smelter turns iron sand into ingots, and a press turns those into plates, gears and wire. You’ll need a lot of all three, so most of this stage is spent building a proper production line. The machines also need electricity. Landfall can power the first few if you build right beside it, and after that you’ll want solar panels of your own.',
    ],
    steps: [
      [
        'smelter',
        'Bring back enough iron sand to unlock the smelter and press, then get them making plates.',
      ],
      ['solar', 'Build some solar panels so your factory can grow beyond Landfall’s own supply.'],
      [
        'tether',
        'Get your first suit module. The Dust tether empties your tank for you whenever you sweep near a hopper.',
      ],
      ['dash', 'Pick up the Dash buggy from the shop, because the rust fields can be a long walk.'],
      ['launcher', 'Try a capsule launcher for places that are too far away for a belt.'],
    ],
    project:
      'Keep the colony project supplied with iron sand, bricks and parts. Finishing it opens the quarry and the next kind of dust.',
  },
  {
    about: [
      'With the quarry open you can start on the basalt flats. A kiln can bake basalt grit into tiles, and tiles go into the frames that bigger machines are built around. Those machines need motors as well, which you put together from the iron parts you already make.',
      'You’re also about to outgrow Landfall. An old BCI base called Westgate is buried a quarter of the way around the planet. If you dig it out and repair it, you get a second hub, so you no longer have to bring everything home.',
    ],
    steps: [
      ['assembler', 'Unlock the spinner and assembler and start making frames and motors.'],
      ['pound', 'Get Ground pound, then jump and slam down to clear the region you land on.'],
      [
        'westgate',
        'Travel to Westgate, clear the region in the middle of it and bring the base back online.',
      ],
      [
        'mop',
        'Build a Mother Mop. It’s a much bigger robot that stays out in the field and fires its dust to a receiver.',
      ],
      [
        'controller',
        'Get the robot controller. It shows your robots from above, and lets you buy more and tell each dock how many to keep, wherever you are.',
      ],
      ['silo', 'Add a silo so you have stock to fall back on when one of your lines runs short.'],
    ],
    project:
      'The colony project now wants stone, frames and motors. Once you’ve delivered them all, the glassworks can be lit.',
  },
  {
    about: [
      'Glass sand comes from the glass dunes. It can be made into glass, and refined into silicon for circuits. Circuits go into nearly everything from here on, so a steady supply of them is worth setting up early.',
      'By now you probably have factories in more than one place, and this stage helps you join them up. A third base, Eastreach, is buried on the far side from Westgate. Repairing it gives you transmission towers, which let sites share power even when one of them is in the dark.',
    ],
    steps: [
      ['refinery', 'Unlock the refinery and get a circuit line going.'],
      ['eastreach', 'Dig out Eastreach and bring it back online.'],
      ['tower', 'Link your power grids with transmission towers so the sunny side can carry the dark side.'],
      ['pads', 'Build transit pads at the places you visit most, and ride between them.'],
      [
        'hauler',
        'Get a bigger vehicle. The Olympus hauler carries far more than anything you’ve driven so far.',
      ],
    ],
    project:
      'The last colony project asks for glass sand, circuits and motors in large amounts. When it’s done, you can take on the ice at the poles.',
  },
  {
    about: [
      'This is the last stage. Deep frost covers both poles, and you finally have a tool that can melt it. The water, hydrogen and concrete you get from it go into the largest machines on Mars.',
      'There are no more colony projects. What’s left is the job you were sent here for, which is to clean every region on the planet. Everything you unlock now is meant to help you do that faster. You’ll also need to build the Earth rocket, because that’s how you get home to ask about your promotion.',
    ],
    steps: [
      ['melter', 'Bring back some deep frost and start making water, hydrogen and concrete.'],
      ['vault', 'Find the Vault at the south pole and get it running. It’s the last of the four bases.'],
      ['rocket', 'Build the rocket works at the Vault so you can launch satellites.'],
      ['orbital', 'Use those satellites to power Orbital sweepers, which can work anywhere on the planet.'],
      ['earthRocket', 'Build the Earth rocket beside Landfall.'],
    ],
    project: 'Finish every region on Mars, then climb into the rocket and go home.',
  },
];
