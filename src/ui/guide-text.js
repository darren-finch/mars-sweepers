// What the Guide may say right now. Every tree grows as the game reveals it: what the shop
// and the lab offer, the phase being worked on, and the next of each run of achievements.
// What is still to come never leaves this file, not even its name.
import { ACCOUNT_ACHIEVEMENTS, ACCOUNT_CATEGORIES } from '../data/account.js';
import { ACHIEVEMENTS, achievementsFor, CATEGORIES, PAINTS, SUITS } from '../data/achievements.js';
import { BASES, LAST_REGIONS } from '../data/colonies.js';
import { EMOTE_GROUPS, EMOTE_KEYS, EMOTES, FREE_EMOTES, REWARD_EMOTES } from '../data/emotes.js';
import { BUILDINGS, isFixed, ITEMS, RECIPES } from '../data/factory.js';
import { FINDS } from '../data/finds.js';
import { FINE, memoWhen, STAGES } from '../data/guide.js';
import { PACKS, TOOL_BELTS } from '../data/inventory.js';
import { TOOLS, VEHICLES } from '../data/kit.js';
import { LOCAL_WEATHER, WEATHERS } from '../data/local-weather.js';
import { LOG, LOGS } from '../data/memos.js';
import { BIOMES } from '../data/planet.js';
import {
  ADVANCEMENTS,
  LEVELS,
  PROJECT_SCALE,
  PROJECTS,
  SPECIALS,
  TOOL_RESEARCH,
} from '../data/progression.js';
import { ROBOT, ROBOTS } from '../data/robots.js';
import { DEVELOPER, SKINS } from '../data/skins.js';
import { memoOf } from '../sim/memos.js';
import { achievementText, num } from './goal.js';
import { chain, list, price } from './guide-tree.js';
import { accountGroups, unlockOf, emoteUnlock, SECRET, unseen } from './profile-text.js';

const unknown = text => ({ name: SECRET, look: 'secret', text });
const has = (map, key) => Object.hasOwn(map ?? {}, key);
const plural = (n, one, many = `${one}s`) => `${num(n)} ${n === 1 ? one : many}`;
export const keepsScore = ({ colony }) => !colony.creative && !colony.testing;

/* Progress */

const levelOf = new Map();
ADVANCEMENTS.forEach((rows, level) => rows.forEach(row => levelOf.set(row.key, level)));
for (const row of TOOL_RESEARCH) levelOf.set(row.key, TOOLS[row.tool].mk - 1);

function opens(row, level) {
  const buildings = Object.values(BUILDINGS).filter(b => b.advancement === row.key && b.tier - 1 <= level);
  const robots = Object.values(ROBOTS).filter(r => r.advancement === row.key);
  const names = [...buildings, ...robots].map(({ name }) => name).filter(name => name !== row.name);
  return names.length ? [`Opens: ${list(names)}`] : [];
}

function kitNode(row, rows, now, kin) {
  const { waits } = row;
  const look = row.tool != null ? 'tool' : row.ability ? 'suit' : row.vehicle ? 'drive' : 'lab';
  const kind = { tool: 'Tool', suit: 'Suit module', drive: 'Vehicle', lab: row.base ? 'Base' : 'Blueprint' };
  const parent = row.after && !kin.includes(rows.get(row.after)) ? rows.get(row.after) : null;
  return {
    name: row.name,
    kind: kind[look],
    look: `${look}${row.done ? ' done' : waits ? ' locked' : ''}`,
    tags: [row.done ? 'Yours' : waits ? '' : 'You can get this now'],
    need: row.done
      ? []
      : [
          price(row.cost),
          waits?.phase && `Opens at ${waits.name}`,
          parent && !parent.done && `First get ${parent.name}`,
          waits?.site && `Clear the middle region of ${waits.name}`,
        ],
    text: row.description,
    extra: opens(row, now),
    children: kin.filter(next => next.after === row.key).map(next => kitNode(next, rows, now, kin)),
  };
}

function projectTree(state, level) {
  const { colony, world, progress } = state;
  const at = level < colony.level ? 3 : (progress.phase?.index ?? 0);
  const nodes = PROJECTS[level].slice(0, at + 1).map(({ name, cost, reward }, i) => ({
    name,
    kind: `Phase ${i + 1} of 3`,
    look: i < at ? 'project done' : 'project',
    tags: [i < at ? 'Finished' : 'Now'],
    need:
      i < at
        ? ''
        : price(
            Object.fromEntries(
              Object.entries(cost).map(([k, n]) => [k, Math.ceil(n * PROJECT_SCALE[world.size])]),
            ),
          ),
    text: `${reward}.`,
  }));
  if (at < 2) nodes.push(unknown('Finish the phase before it.'));
  nodes.push({
    name: LEVELS[level + 1],
    kind: 'Next stage',
    look: 'goal',
    text: at < 3 ? 'Finish all three phases.' : `It opened ${BIOMES[level + 2].dust.toLowerCase()}.`,
  });
  return [chain(nodes)];
}

// Known from the start of Frostline, once the last colony project is done.
function homeTree({ colony, world, progress }) {
  const share = colony.finished / world.count;
  const rocket = progress.advancements.find(row => row.key === 'earthRocket');
  const step = (done, node) => ({
    look: `project${done ? ' done' : ''}`,
    tags: [done ? 'Done' : ''],
    ...node,
  });
  return [
    chain([
      step(rocket?.done, { name: 'Earth rocket', text: 'You can build it before or after Mars is clean.' }),
      share >= LAST_REGIONS || colony.promoted
        ? step(share >= 1, {
            name: 'The last stretch',
            text: `The regions that are left glow on the map, and robots work ${ROBOT.endgameBonus * 100}% faster.`,
          })
        : unknown('Keep cleaning.'),
      step(share >= 1, { name: 'Mars is clean', need: 'Finish every region' }),
      step(!!colony.promoted, {
        name: 'The ride home',
        need: 'Climb into the Earth rocket',
        text: colony.promoted ? 'You are a Super Senior Janitor.' : 'There was talk of a promotion.',
      }),
    ]),
  ];
}

// A section is { title, count, note, open } with cards in `nodes`, a plain list in `rows`, or
// for a stage, `about` in paragraphs, a `todo` list and several `trees`.
function stagesPage(state) {
  const { colony, world, progress } = state;
  const offered = [...progress.advancements, ...progress.research.filter(row => !row.cap)];
  const rows = new Map(offered.map(row => [row.key, row]));
  return LEVELS.slice(0, colony.level + 1)
    .map((name, level) => {
      // The smelter can be previewed a level early. It hangs from what it follows.
      const kin = offered.filter(row => Math.min(levelOf.get(row.key), colony.level) === level);
      const roots = kin.filter(row => !kin.some(other => other.key === row.after));
      const { about, steps, project } = STAGES[level];
      const last = level === LEVELS.length - 1;
      const over = last ? colony.finished >= world.count : level < colony.level;
      const trees = [];
      if (last) trees.push({ title: 'The way home', nodes: homeTree(state) });
      else if (!colony.creative) trees.push({ title: 'Colony project', nodes: projectTree(state, level) });
      trees.push({
        title: 'What you can unlock',
        nodes: roots.map(row => kitNode(row, rows, colony.level, kin)),
      });
      return {
        title: name,
        count: over ? 'Finished' : level === colony.level ? 'You are here' : '',
        open: level === colony.level,
        about,
        todo: [...steps.map(([key, text]) => [text, !!rows.get(key)?.done]), [project, over]],
        trees,
      };
    })
    .reverse();
}

/* Upgrades */

// Ranks already bought, the next one, and a hint that there are more.
function ranks(rows, at, name, next = true) {
  const nodes = rows.slice(0, at + 1 + next).map((row, i) => ({
    name: name(row, i),
    look: i <= at ? 'lab done' : 'lab',
    tags: [i <= at ? 'Yours' : 'Next'],
    need: i > at && row.cost ? price(row.cost) : '',
  }));
  if (rows.length > nodes.length)
    nodes.push(unknown(next ? 'Get the one before it.' : 'This comes with a later stage.'));
  return chain(nodes);
}
function marks(name, first, now, cost) {
  const rows = Array.from({ length: 6 - first }, (_, i) => ({ mk: first + i, cost }));
  return ranks(rows, now - first, ({ mk }) => `${name} Mk.${mk}`, !!cost);
}

function upgradesPage({ colony, progress, fleet, players: [player] }) {
  const { level } = colony;
  const upgrade = (key, target) =>
    progress.upgrades.find(row => row.key === key && row.command.target === target)?.cost;
  const vehicles = colony.vehicles.map(v =>
    marks(VEHICLES[v.kind].name, VEHICLES[v.kind].mk, v.mk, upgrade(v.kind, v.id)),
  );
  const special = Object.entries(SPECIALS)
    .filter(([, id]) => player.owned.includes(id))
    .map(([key, id]) => marks(TOOLS[id].name, TOOLS[id].mk, player.specialMk[key], upgrade(key)));
  const robots = Object.entries(fleet?.kinds ?? {})
    .filter(([, kind]) => kind.open)
    .map(([key, { top, next }]) => marks(ROBOTS[key].name, ROBOTS[key].mk, top, next));
  const slots = LEVELS.map((_, i) => i);
  return [
    {
      title: 'Research',
      note: 'You buy these at the research lab, and you can take each one further every time the colony reaches a new stage.',
      nodes: progress.research
        .filter(line => line.cap)
        .map(line => ({
          name: line.name,
          kind: `Rank ${line.rank} of ${line.cap}`,
          look: line.done ? 'lab done' : 'lab',
          need: line.done ? '' : price(line.cost),
          text: line.description,
        })),
    },
    {
      title: 'Backpack, hotbar and suit',
      note: 'You can buy more backpack and hotbar slots by opening your backpack at Landfall. Suit slots come free with each new stage.',
      nodes: [
        ranks(PACKS, player.packRank, row => `Backpack, ${row.slots} slots`),
        ranks(TOOL_BELTS, player.beltRank, row => `Hotbar, ${row.slots} slots`),
        ranks(slots, level, n => (n ? plural(n, 'suit slot') : 'No suit slots'), false),
      ],
    },
    ...[
      ['Tools and vehicles', [...special, ...vehicles], 'You can upgrade these at the shop.'],
      [
        'Robots',
        robots,
        'An upgrade from the shop covers the whole fleet, though each robot still needs its own parts before it can refit.',
      ],
    ]
      .filter(([, nodes]) => nodes.length)
      .map(([title, nodes, note]) => ({ title, note, nodes })),
  ];
}

/* Buildings */

function buildingsPage({ colony, progress }) {
  const { level } = colony;
  const nameOf = new Map(progress.advancements.map(row => [row.key, row]));
  const sections = [];
  for (let tier = level + 1; tier >= 1; tier--) {
    const kinds = Object.entries(BUILDINGS).filter(([kind, b]) => b.tier === tier && !isFixed(kind));
    sections.push({
      title: LEVELS[tier - 1],
      open: tier === level + 1,
      nodes: kinds.map(([kind, b]) => {
        const row = nameOf.get(b.advancement);
        const open = colony.creative || !!row?.done;
        return {
          name: b.name,
          kind: b.category,
          look: open ? 'lab' : 'lab locked',
          tags: [open ? 'You can build this' : ''],
          need: open ? '' : `Unlock ${row?.name}`,
          text: b.description,
          children: Object.entries(RECIPES)
            .filter(([, r]) => r.machine === kind && r.tier - 1 <= level)
            .map(([item, r]) => ({
              name: ITEMS[item],
              kind: `At Mk.${r.tier}`,
              need: `${price(r.inputs)}${r.amount > 1 ? ` make ${r.amount}` : ''}`,
            })),
        };
      }),
    });
  }
  return sections;
}

/* Achievements */

const least = ({ n }) => (Array.isArray(n) ? n[0] : n);
// Rows that ask the same thing of a bigger number are one run. `open` says whether the
// colony has got far enough to hear of one. Only the first unearned one of a run is told.
function told(rows, isDone, open) {
  const lines = new Map();
  for (const row of rows) {
    const key = JSON.stringify([row.ask, row.size, row.gates && row.key]);
    lines.set(key, [...(lines.get(key) ?? []), row]);
  }
  return [...lines.values()].map(line => {
    line.sort((a, b) => least(a) - least(b));
    const next = line.find(row => !isDone(row));
    return { line, seen: line.filter(row => isDone(row) || (row === next && open(row))) };
  });
}
function runs(lines, node) {
  return lines
    .filter(({ seen }) => seen.length)
    .map(({ line, seen }) =>
      chain([...seen.map(node), ...(seen.length < line.length ? [unknown('There is more of this.')] : [])]),
    );
}
const later = lines => {
  const n = lines.filter(({ seen }) => !seen.length).length;
  return n ? `${plural(n, 'more kind')} will turn up as you play.` : '';
};

const worldDone =
  ({ colony, players: [player] }) =>
  row =>
    has(row.mine ? player.earned : colony.earned, row.key);
const worldOpen =
  ({ colony }) =>
  row =>
    row.level <= colony.level;
const worldLines = (state, rows = achievementsFor(state.world.size)) =>
  told(rows, worldDone(state), worldOpen(state));

// The level this account has seen in any world, so that one world cannot spoil another.
const LATE = [
  'seniorSmall',
  'seniorMedium',
  'seniorLarge',
  'threePostings',
  'fourBases',
  'fiveDusts',
  'crewSpotless',
];
const LEVEL_DEEDS = ['foundry', 'quarry', 'glassworks', 'frostline'];
function accountLines(state, view) {
  const known = new Map(view.deeds.map(deed => [deed.key, deed]));
  const reached = Math.max(
    state.colony.level,
    ...LEVEL_DEEDS.map((key, i) => (view.badges.includes(key) ? i + 1 : 0)),
  );
  const isDone = row => !!known.get(row.key)?.done;
  const worldRows = new Map(ACHIEVEMENTS.map(row => [row.key, row]));
  const worldSeen = new Set(worldLines(state).flatMap(({ seen }) => seen.map(row => row.key)));
  const open = ({ key, ask: [kind, deed], gates }) => {
    if (gates) return known.get(key)?.hidden === false;
    if (LATE.includes(key)) return reached >= LEVELS.length - 1;
    if (kind !== 'earned') return true;
    return worldSeen.has(deed) || (worldRows.get(deed).size == null && worldRows.get(deed).level < reached);
  };
  return {
    lines: category =>
      told(
        ACCOUNT_ACHIEVEMENTS.filter(r => r.category === category),
        isDone,
        open,
      ),
    known,
  };
}

// What an achievement opens. A mystery is only said to be one.
function prizes(kind, key, view) {
  const told = (row, entries, id) =>
    unseen(
      row,
      entries.find(entry => entry.key === id),
      view,
    )
      ? SECRET
      : row.name;
  const from = ([a, b]) => a === kind && b === key;
  return [
    ...Object.entries(SKINS)
      .filter(([, { unlock }]) => from([unlock.kind, unlock.key]))
      .map(([id, row]) => `Skin: ${told(row, view.skins, id)}`),
    ...Object.entries(EMOTES)
      .filter(([, { unlock }]) => unlock.some(from))
      .map(([id, row]) => `Emote: ${told(row, view.emotes, id)}`),
  ];
}

// view is the signed-in account's profile, or null.
function achievementsPage(state, view) {
  const sections = [];
  if (keepsScore(state)) {
    const { size } = state.world;
    const known = new Map((state.achievements ?? []).map(entry => [entry.key, entry]));
    const isDone = worldDone(state);
    const node = row => {
      const { now, late } = known.get(row.key) ?? {};
      const done = isDone(row);
      const { title, text, progress } = achievementText(row, now ?? 0, size);
      return {
        name: title,
        look: done ? 'deed done' : 'deed',
        tags: [done ? 'Earned' : late ? 'Too late here' : '', row.mine ? 'Yours alone' : ''],
        need: [text, !done && !late && now !== undefined ? progress : ''],
        text: FINE[row.key],
        extra: [
          `${num(row.salvage)} salvage`,
          ...(row.suit ? [`Suit colour: ${SUITS[row.suit].name}`] : []),
          ...(row.paint ? [`Depot paint: ${PAINTS[row.paint].name}`] : []),
          ...(view ? prizes('world', row.key, view) : []),
        ],
      };
    };
    for (const [category, title] of Object.entries(CATEGORIES)) {
      const rows = achievementsFor(size).filter(row => row.category === category);
      const lines = worldLines(state, rows);
      sections.push({
        title,
        count: `${rows.filter(isDone).length} earned`,
        note: later(lines),
        nodes: runs(lines, node),
      });
    }
  }
  if (!view) return sections;
  const { lines: linesOf, known } = accountLines(state, view);
  // The Profile page already has the words and the progress of each one.
  const words = new Map(accountGroups(view).flatMap(({ rows }) => rows.map(row => [row.title, row])));
  for (const [category, title] of Object.entries(ACCOUNT_CATEGORIES)) {
    const lines = linesOf(category);
    const node = row => {
      const { done, progress } = words.get(row.name);
      const { n } = known.get(row.key);
      return {
        name: row.name,
        look: done ? 'account done' : 'account',
        tags: [done ? 'Earned' : ''],
        need: [row.text.replace('{n}', num(n)), progress],
        text: FINE[row.key],
        extra: prizes('account', row.key, view),
      };
    };
    const count = lines.reduce((n, { line }) => n + line.filter(row => known.get(row.key)?.done).length, 0);
    sections.push({
      title: category === 'account' ? 'Your account' : `Account: ${title.toLowerCase()}`,
      count: `${count} earned`,
      note:
        category === 'mystery'
          ? 'Nobody will tell you how to earn these until you’ve found the right clue.'
          : later(lines),
      nodes: runs(lines, node),
    });
  }
  return sections;
}

/* Skins, emotes and colours */

function rewardsPage(state, view) {
  const scored = keepsScore(state);
  const world = new Set(worldLines(state).flatMap(({ seen }) => seen.map(row => `world ${row.key}`)));
  const account = view
    ? Object.keys(ACCOUNT_CATEGORIES)
        .flatMap(accountLines(state, view).lines)
        .flatMap(({ seen }) => seen.map(row => `account ${row.key}`))
    : [];
  const heard = new Set([...world, ...account]);
  const node = (name, done, unlock, text) => ({
    name,
    look: done ? 'deed done' : 'deed',
    tags: [done ? 'Yours' : ''],
    need: done || !unlock ? '' : [unlock.name, unlock.rule],
    text,
  });
  const prize = (row, entry, unlock) =>
    unseen(row, entry, view)
      ? { ...node(SECRET, false, unlock), look: 'secret' }
      : node(row.name, !!entry?.earned, unlock, row.about);
  const more = (all, nodes) =>
    all > nodes.length ? `${num(all - nodes.length)} more will turn up as you play.` : '';
  const sections = [];
  if (view) {
    const skins = view.skins.filter(({ key }) => key !== DEVELOPER);
    const skinNodes = skins
      .filter(
        ({ key, earned, hidden }) =>
          earned || (!hidden && heard.has(`${SKINS[key].unlock.kind} ${SKINS[key].unlock.key}`)),
      )
      .map(entry => prize(SKINS[entry.key], entry, unlockOf(entry.key)));
    const emotes = new Map(view.emotes.map(entry => [entry.key, entry]));
    // What playtesters get is not earned by playing. The locker says how.
    const played = EMOTE_KEYS.filter(key => !REWARD_EMOTES.includes(key));
    const emoteNodes = EMOTE_GROUPS.flatMap(([, keys]) => keys.filter(key => played.includes(key)))
      .filter(key => {
        const { earned, hidden } = emotes.get(key) ?? {};
        return earned || (!hidden && EMOTES[key].unlock.some(([kind, deed]) => heard.has(`${kind} ${deed}`)));
      })
      .map(key => prize(EMOTES[key], emotes.get(key), emoteUnlock(key)));
    sections.push(
      { title: 'Skins', note: more(skins.length, skinNodes), nodes: skinNodes },
      {
        title: 'Emotes',
        note: more(played.length, emoteNodes),
        nodes: emoteNodes,
      },
    );
  } else {
    sections.push({
      title: 'Emotes',
      note: 'Sign in on the Profile page if you’d like to earn skins and more emotes.',
      nodes: FREE_EMOTES.map(key => node(EMOTES[key].name, true, null, EMOTES[key].about)),
    });
  }
  const isDone = worldDone(state);
  for (const [title, field, all] of [
    ['Suit colours', 'suit', SUITS],
    ['Depot paint', 'paint', PAINTS],
  ]) {
    const nodes = Object.entries(all).flatMap(([key, { name }]) => {
      const row = achievementsFor(state.world.size).find(entry => entry[field] === key);
      const done = !row || !scored || isDone(row);
      if (!done && !world.has(`world ${row.key}`)) return [];
      return [
        node(name, done, row && { name: row.name, rule: achievementText(row, 0, state.world.size).text }),
      ];
    });
    sections.push({ title, note: more(Object.keys(all).length, nodes), nodes });
  }
  return sections;
}

/* Memos, logs, lost property and weather */

function foundPage({ world, colony }) {
  const read = (colony.memos?.read ?? []).map(memoOf).filter(Boolean).reverse();
  const heard = colony.logs ?? [];
  const found = colony.finds.found;
  const sections = [
    {
      title: 'Memos from Ledger',
      count: num(read.length),
      note: `You can read these again by pressing {records} once you’ve closed this menu.`,
      rows: read.map(memo => [memo.title, memoWhen(memo) ?? '']),
    },
  ];
  const places = BASES.map((base, site) => ({ ...base, site })).filter(({ site }) =>
    site ? colony.basesFound?.includes(site) : found.length || heard.length,
  );
  if (places.length)
    sections.push({
      title: 'Survey logs',
      count: num(heard.length),
      nodes: places.map(({ name, site }) => {
        const all = LOGS.map((log, id) => ({ ...log, id })).filter(log => log.base === site);
        const have = all.filter(({ id }) => heard.includes(id));
        return {
          name,
          kind: `${have.length} of ${all.length}`,
          look: have.length === all.length ? 'goal done' : 'goal',
          text: site
            ? 'They are on recorders among the ruins. Finish the region one stands in, then walk up to it.'
            : `One comes with every ${LOG.everyFind} buried objects.`,
          children: have.map(({ who, id }) => ({ name: `Log ${id + 1}: ${who}`, look: 'deed done' })),
        };
      }),
    });
  sections.push(
    {
      title: 'Lost property',
      count: `${found.length} of ${world.findSites.length}`,
      note: 'These are buried beside rocks. If you spot one, sweep the dust off it and walk over to pick it up.',
      rows: found.map(id => [FINDS[id].name, `${FINDS[id].salvage} salvage`]),
    },
    {
      title: 'Local weather',
      note: `You catch one by staying within ${LOCAL_WEATHER.catchRange} m of it for ${LOCAL_WEATHER.catchSeconds} seconds. In a vehicle, ${LOCAL_WEATHER.vehicleRange} m is close enough.`,
      rows: WEATHERS.slice(1, colony.level + 2).map((w, i) => [
        w.name,
        `${BIOMES[i + 1].name}. ${w.salvage} salvage`,
      ]),
    },
  );
  return sections;
}

export const GUIDE_TABS = {
  briefing: 'Mission briefing',
  stages: 'Stages',
  controls: 'Control cheat sheet',
  upgrades: 'Upgrades',
  buildings: 'Buildings',
  achievements: 'Achievements',
  rewards: 'Skins and emotes',
  found: 'Memos and finds',
};
const PAGES = {
  stages: stagesPage,
  upgrades: upgradesPage,
  buildings: buildingsPage,
  achievements: achievementsPage,
  rewards: rewardsPage,
  found: foundPage,
};
export const guideSections = (page, state, view = null) => PAGES[page](state, view);
