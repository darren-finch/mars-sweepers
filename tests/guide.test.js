// The Guide grows as the game reveals things, and never names what is still to come.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ACCOUNT_ACHIEVEMENTS } from '../src/data/account.js';
import { ACHIEVEMENTS, achievementsFor } from '../src/data/achievements.js';
import { BASES } from '../src/data/colonies.js';
import { EMOTES, FREE_EMOTES } from '../src/data/emotes.js';
import { BUILDINGS, isFixed } from '../src/data/factory.js';
import { FINDS } from '../src/data/finds.js';
import { WEATHERS } from '../src/data/local-weather.js';
import { MEMOS } from '../src/data/memos.js';
import { STAGES } from '../src/data/guide.js';
import { ACTIONS } from '../src/data/interface.js';
import { TUTORIAL } from '../src/data/tutorial.js';
import { ADVANCEMENTS, LEVELS, PROJECTS, TOOL_RESEARCH } from '../src/data/progression.js';
import { ROBOTS } from '../src/data/robots.js';
import { SKINS } from '../src/data/skins.js';
import { TOOLS } from '../src/data/kit.js';
import { initProgress, progressView } from '../src/sim/progression.js';
import { emptyProfile, mergeRecord, profileView, settle } from '../server/progress.js';
import { GUIDE_TABS, guideSections } from '../src/ui/guide-text.js';
import { SECRET } from '../src/ui/profile-text.js';

const PAGES = Object.keys(GUIDE_TABS).filter(key => key !== 'briefing' && key !== 'controls');

// A world that has just reached a level, with everything before it done.
function worldAt(level, { size = 0, phase = 0, ...more } = {}) {
  const state = {
    world: { size, count: 1000, findSites: Array(20) },
    colony: { hub: {} },
    players: [{ id: 1 }],
  };
  initProgress(state);
  Object.assign(state.colony, {
    level,
    finished: 0,
    vehicles: [],
    buildings: [],
    belts: [],
    earned: {},
    logs: [],
    basesFound: [],
    finds: { found: [] },
    memos: { read: [] },
    ...more,
  });
  state.players[0].earned ??= {};
  state.colony.advancements = ADVANCEMENTS.slice(0, level)
    .flat()
    .map(row => row.key);
  state.colony.project.index = phase;
  return show(state);
}
function show(state) {
  state.progress = progressView(state, state.players[0]);
  state.fleet = {
    kinds: Object.fromEntries(
      Object.entries(ROBOTS).map(([key, r]) => [
        key,
        { open: state.colony.advancements.includes(r.advancement), top: r.mk, next: null },
      ]),
    ),
  };
  return state;
}
function accountOf(record = {}) {
  const profile = { ...emptyProfile({ id: 'a', name: 'Finch' }), is_developer: false };
  mergeRecord(profile, {
    run: 'first',
    size: 0,
    seconds: 60,
    kg: 1,
    regions: 0,
    weather: 0,
    dusts: [1],
    senior: 0,
    earned: [],
    mystery: {},
    ...record,
  });
  settle(profile, 1);
  return profileView(profile);
}

function everyNode(nodes = []) {
  return nodes.flatMap(node => [node, ...everyNode(node.children)]);
}
const guide = (state, view) => PAGES.flatMap(page => guideSections(page, state, view));
const namesIn = sections =>
  new Set(
    sections.flatMap(({ nodes, rows, trees = [] }) => [
      ...trees.flatMap(tree => everyNode(tree.nodes)).map(n => n.name),
      ...everyNode(nodes).map(n => n.name),
      ...(rows ?? []).map(([name]) => name),
    ]),
  );
const wordsIn = sections => JSON.stringify(sections);

function future(level, phase = 0) {
  return [
    ...ADVANCEMENTS.slice(level + 1)
      .flat()
      .map(row => row.name),
    ...TOOL_RESEARCH.filter(row => TOOLS[row.tool].mk - 1 > level).map(row => row.name),
    ...Object.entries(BUILDINGS)
      .filter(([kind, b]) => !isFixed(kind) && b.tier - 1 > level)
      .map(([, b]) => b.name),
    ...PROJECTS.flatMap((rows, l) =>
      rows.filter((_, i) => l > level || (l === level && i > phase)).map(row => row.name),
    ),
    ...LEVELS.slice(level + 2),
    ...WEATHERS.slice(level + 2).map(w => w.name),
  ];
}

test('nothing from a later colony level is named', () => {
  for (let level = 0; level < LEVELS.length; level++) {
    const sections = guide(worldAt(level), accountOf());
    const names = namesIn(sections);
    for (const name of future(level)) assert.ok(!names.has(name), `${LEVELS[level]} gives away ${name}`);
    // Nor in passing, inside the words of another card.
    const words = wordsIn(sections);
    for (const name of LEVELS.slice(level + 2))
      assert.ok(!words.includes(name), `${LEVELS[level]} mentions ${name}`);
    for (const row of achievementsFor(0).filter(row => row.level > level))
      assert.ok(!words.includes(`"${row.name}"`), `${LEVELS[level]} gives away ${row.name}`);
  }
});

test('a phase is shown when its turn comes', () => {
  for (let phase = 0; phase < 3; phase++) {
    const names = namesIn(guideSections('stages', worldAt(1, { phase })));
    PROJECTS[1].forEach(({ name }, i) => assert.equal(names.has(name), i <= phase, name));
    assert.equal(names.has(SECRET), phase < 2);
  }
});

test('everything the shop and the lab offer is on the Stages page, once', () => {
  for (let level = 0; level < LEVELS.length; level++) {
    const state = worldAt(level);
    const names = guideSections('stages', state)
      .flatMap(s => s.trees.filter(tree => tree.title === 'What you can unlock'))
      .flatMap(tree => everyNode(tree.nodes))
      .map(n => n.name);
    const offered = [...state.progress.advancements, ...state.progress.research.filter(row => !row.cap)];
    for (const { name } of offered) assert.equal(names.filter(n => n === name).length, 1, name);
  }
});

test('a run of achievements shows what is earned, and the next one', () => {
  const rows = longestRun();
  const state = worldAt(4);
  const seen = () => rows.filter(row => namesIn(guideSections('achievements', state)).has(row.name)).length;
  assert.equal(seen(), 1);
  state.colony.earned[rows[0].key] = 1;
  state.players[0].earned[rows[0].key] = 1;
  assert.equal(seen(), 2);
});
function longestRun() {
  const runs = Map.groupBy(achievementsFor(0), row => JSON.stringify([row.ask, row.size]));
  const least = ({ n }) => (Array.isArray(n) ? n[0] : n);
  return [...runs.values()].sort((a, b) => b.length - a.length)[0].sort((a, b) => least(a) - least(b));
}

test('a secret keeps its name, its rule and its prizes until its clue is earned', () => {
  const view = accountOf();
  const words = wordsIn(guide(worldAt(4), view));
  const hidden = view.deeds.filter(deed => deed.hidden).map(deed => deed.key);
  assert.ok(hidden.length > 5);
  for (const row of ACCOUNT_ACHIEVEMENTS.filter(row => hidden.includes(row.key))) {
    assert.ok(!words.includes(row.name), row.name);
    assert.ok(!words.includes(row.text), row.text);
  }
  for (const { key } of view.skins.filter(skin => skin.hidden))
    assert.ok(!words.includes(SKINS[key].name), key);
  for (const { key } of view.emotes.filter(emote => emote.hidden))
    assert.ok(!words.includes(EMOTES[key].name), key);
  // A mystery is never named before it is earned, even beside its achievement.
  for (const { key, earned } of view.skins)
    if (SKINS[key].mystery && !earned) {
      assert.ok(!words.includes(`"${SKINS[key].name}"`), key);
      assert.ok(!words.includes(`Skin: ${SKINS[key].name}"`), key);
    }
  for (const { key, earned } of view.emotes)
    if (EMOTES[key].mystery && !earned) assert.ok(!words.includes(EMOTES[key].name), key);
});

test('a skin or an emote is named only along with the achievement that opens it', () => {
  const state = worldAt(0);
  const view = accountOf();
  const names = namesIn(guideSections('rewards', state, view));
  const deeds = namesIn(guideSections('achievements', state, view));
  const nameOf = ([kind, key]) =>
    (kind === 'world' ? ACHIEVEMENTS : ACCOUNT_ACHIEVEMENTS).find(row => row.key === key)?.name;
  for (const { key, earned } of view.skins)
    if (!earned && names.has(SKINS[key].name)) {
      const { kind, key: deed } = SKINS[key].unlock;
      assert.ok(deeds.has(nameOf([kind, deed])), key);
    }
  for (const { key, earned } of view.emotes)
    if (!earned && names.has(EMOTES[key].name))
      assert.ok(
        EMOTES[key].unlock.some(u => deeds.has(nameOf(u))),
        key,
      );
  assert.ok(!names.has(SKINS.developer.name));
  for (const key of FREE_EMOTES) assert.ok(names.has(EMOTES[key].name), key);
});

test('memos, finds, logs and bases are listed only once they turn up', () => {
  const state = worldAt(2);
  const bare = wordsIn(guideSections('found', state).map(({ title, ...rest }) => rest));
  for (const { title } of MEMOS) assert.ok(!bare.includes(`"${title}"`), title);
  for (const { name } of FINDS) assert.ok(!bare.includes(`"${name}"`), name);
  for (const { name } of BASES.slice(1)) assert.ok(!bare.includes(name), name);
  state.colony.memos.read = [MEMOS[0].key];
  state.colony.finds.found = [3];
  state.colony.basesFound = [1];
  const now = wordsIn(guideSections('found', state));
  for (const name of [MEMOS[0].title, FINDS[3].name, BASES[1].name]) assert.ok(now.includes(name), name);
});

test('a guest and a creative world each get a whole Guide', () => {
  const state = worldAt(4, { creative: true });
  for (const account of [null, accountOf()])
    for (const world of [state, worldAt(0), worldAt(4, { promoted: 1, finished: 1000 })])
      for (const page of PAGES) {
        world.achievements = achievementsFor(0).map(row => ({ key: row.key, now: 0 }));
        const words = wordsIn(guideSections(page, world, account));
        assert.doesNotMatch(words, /undefined|NaN|\[object|\{n\}|\{minutes\}/, page);
      }
  const guest = wordsIn(guide(worldAt(0), null));
  assert.ok(!guest.includes('Account:') && !guest.includes('Skin: '));
  assert.equal(guideSections('achievements', state, null).length, 0);
});

test('each stage says what it is for, and ticks off what has been done', () => {
  for (let level = 0; level < LEVELS.length; level++) {
    const state = worldAt(level);
    const stages = guideSections('stages', state);
    assert.deepEqual(
      stages.map(s => s.title),
      LEVELS.slice(0, level + 1).reverse(),
    );
    const [now, ...before] = stages;
    assert.ok(now.about.length && now.todo.length > 3 && now.todo.every(([, done]) => !done), now.title);
    // Tools, vehicles and modules belong to whoever bought them, and nobody here has any.
    before.reverse().forEach((stage, i) => {
      assert.equal(stage.todo.at(-1)[1], true, stage.title);
      STAGES[i].steps.forEach(([key], n) => {
        const { factory, tool } = ADVANCEMENTS[i].find(row => row.key === key);
        if (factory && tool == null) assert.equal(stage.todo[n][1], true, key);
      });
    });
  }
  // Every job names something its own stage can unlock.
  STAGES.forEach(({ steps }, level) => {
    for (const [key] of steps)
      assert.ok(
        ADVANCEMENTS[level].some(row => row.key === key),
        key,
      );
  });
});

test('the tutorial covers the job, the next step and the Guide, and every key in it exists', () => {
  const known = new Set(['leftClick', 'pause', 'hammer', ...ACTIONS.map(({ id }) => id)]);
  for (const { text } of TUTORIAL)
    for (const [, id] of text.matchAll(/\{(\w+)\}/g)) assert.ok(known.has(id), id);
  assert.match(TUTORIAL.at(-1).text, /Guide/);
  // Somebody joining a crew is not sent to buy a hammer the crew already has.
  assert.ok(TUTORIAL.filter(lesson => !lesson.host).every(({ text }) => !text.includes('hammer')));
});
