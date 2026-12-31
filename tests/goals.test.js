import assert from 'node:assert/strict';
import { test } from 'node:test';
import { HAMMER, MONITOR } from '../src/data/kit.js';
import { goalView, updateGoals } from '../src/sim/goals.js';
import { act, begin } from '../src/sim/commands.js';
import { progress, progressCommand } from '../src/sim/progression.js';
import { stash } from '../src/sim/slots.js';
import { goalLine, milestoneText, projectLine } from '../src/ui/goal.js';
import { progressView } from '../src/sim/progression.js';
import { arrange } from '../src/ui/milestones.js';
import { generate } from '../src/world/generate.js';

const world = generate(0);
function setup() {
  const state = begin(structuredClone(world));
  const [player] = state.players;
  const { colony } = state;
  updateGoals(state);
  const events = () => state.events.splice(0);
  const goal = () => goalView(state, player);
  const refresh = () => {
    updateGoals(state);
    return events();
  };
  function own(...tools) {
    for (const tool of tools) {
      player.owned.push(tool);
      stash(player, tool);
    }
  }
  function buy(type, key) {
    const { advancements, research } = progressView(state, player);
    const row = [...advancements, ...research].find(r => r.key === key && r.command);
    Object.assign(colony.hub, row.cost);
    progressCommand(state, player, row.command);
    return refresh();
  }
  return { state, player, colony, events, goal, refresh, own, buy };
}
const brief = events => events.map(e => `${e.type} ${e.kind} ${e.name}`);

test('a new contractor is given the build hammer as a first goal, once', () => {
  const { events, refresh, goal } = setup();
  assert.deepEqual(brief(events()), ['assigned goal Build hammer']);
  assert.deepEqual(refresh(), []);
  assert.equal(goal().station, 'shop');
});

test('the card counts the hub and everything being carried, and says when it is enough', () => {
  const { state, player, colony, events, goal, refresh } = setup();
  events();
  colony.hub.red = 5;
  player.cargo = { red: 4.5 };
  player.tank = 4.5;
  player.tanks[1] = { cargo: { red: 2 }, tank: 2 };
  player.backpack[0] = { item: 'red', n: 3 };
  assert.equal(goal().have.red, 14.5);
  assert.equal(goalLine(goal()), 'Build hammer: 14 of 20 kg red dust.');
  assert.deepEqual(refresh(), []);
  player.backpack[1] = { item: 'red', n: 6 };
  assert.deepEqual(brief(refresh()), ['achieved ready Build hammer']);
  assert.deepEqual(refresh(), [], 'the same goal was announced twice');
  assert.equal(goalLine(goal()), 'Build hammer: 20 of 20 kg red dust. Get it at the shop.');
  const car = { id: 1, kind: 'scuttle', mk: 1, driver: 1, tank: 9, cargo: { red: 9 }, p: player.p };
  colony.vehicles.push(car);
  player.vehicle = 1;
  colony.hub.red = 0;
  assert.equal(goalView(state, player).have.red, 20);
});

test('required work comes first, then kit, then blueprints, then research and slots', () => {
  const { player, colony, events, goal, own, refresh } = setup();
  own(HAMMER);
  colony.advancements.push('hammer');
  refresh();
  assert.equal(goal().name, 'Hand scrubber');
  // The monitor costs the same and is just as open, but nothing depends on it.
  own(1);
  colony.advancements.push('scrubber', 'logistics', 'kiln');
  refresh();
  assert.equal(goal().name, 'Resource monitor');
  own(MONITOR, 2, 3, 20);
  colony.vehicles.push({ id: 1, kind: 'scuttle', mk: 1, driver: null, tank: 0, cargo: {}, p: player.p });
  colony.advancements.push('monitor', 'broom', 'wide', 'blower', 'scuttle');
  refresh();
  assert.equal(goal().name, 'Storage crate');
  colony.advancements.push('crate', 'splitter', 'crumb');
  refresh();
  assert.match(goal().name, /slots|rank/);
  assert.ok(events().every(e => e.type === 'assigned'));
});

test('a goal is kept while stock changes, until something more important opens', () => {
  const { colony, goal, own, refresh, player } = setup();
  own(HAMMER, 1, MONITOR);
  colony.advancements.push('hammer', 'scrubber', 'monitor', 'logistics', 'kiln');
  refresh();
  const first = goal().key;
  Object.assign(colony.hub, { brick: 90, salvage: 2, red: 900 });
  assert.ok(refresh().every(e => e.type === 'achieved'));
  assert.equal(goal().key, first);
  player.gifts = [4];
  player.owned.push(4);
  assert.deepEqual(brief(refresh()), ['assigned goal Fridge magnet']);
  assert.equal(goalLine(goal()), 'Fridge magnet is a gift from the colony. Take it at the shop.');
});

test('buying a goal is one event and being given the next is another, in that order', () => {
  const { events, buy } = setup();
  events();
  assert.deepEqual(brief(buy('advance', 'hammer')), [
    'achieved bought Build hammer',
    'assigned goal Hand scrubber',
  ]);
});

test('a bought module that is not fitted becomes the goal, with the slots shown', () => {
  const { player, colony, goal, refresh } = setup();
  colony.level = 1;
  player.abilities.push('tether');
  refresh();
  assert.equal(
    goalLine(goal(), { used: 0, slots: 1 }),
    'Dust tether is yours. Fit it at the shop. Suit slots: 0 of 1 filled.',
  );
  player.modules.push('tether');
  refresh();
  assert.notEqual(goal().action, 'fit');
});

test('a phase uses the normal cue; the third one is a colony level with its own', () => {
  const { state, colony, events, player } = setup();
  events();
  const deliver = () => {
    Object.assign(colony.hub, progressView(state, player).phase.cost);
    progressCommand(state, player, { type: 'project', active: true });
    progress(state);
    return events();
  };
  const first = deliver();
  assert.deepEqual(brief(first), ['achieved phase Clear the furnace hall', 'assigned phase Fire bricks']);
  assert.deepEqual(
    first.map(e => milestoneText(e).cue),
    ['achieved', 'assigned'],
  );
  deliver();
  const level = deliver();
  assert.deepEqual(brief(level), ['achieved level Foundry', 'assigned phase Survey the beds']);
  assert.equal(milestoneText(level[0]).cue, 'celebrate');
  assert.equal(milestoneText(level[0]).title, 'Foundry is open!');
  assert.deepEqual(player.gifts, [4]);
});

test('banners show every achievement first, then only the newest goal of each kind', () => {
  const { state, player, colony, events } = setup();
  events();
  Object.assign(colony.hub, { red: 90000, brick: 90000, salvage: 900 });
  progressCommand(state, player, { type: 'project', active: true });
  progress(state);
  updateGoals(state);
  const shown = brief(arrange(events()));
  assert.deepEqual(shown.slice(0, 4), [
    'achieved phase Clear the furnace hall',
    'achieved phase Fire bricks',
    'achieved level Foundry',
    'assigned phase Survey the beds',
  ]);
  assert.equal(shown.filter(text => text.startsWith('assigned phase')).length, 1);
});

test('the colony bar names the level, the phase and what is delivered, then counts regions', () => {
  const { state, colony, player } = setup();
  colony.project.delivered = { red: 4200 };
  const line = projectLine(progressView(state, player), colony, world.count);
  assert.equal(line.title, 'Foundry, phase 1 of 3: Clear the furnace hall');
  assert.equal(line.detail, '4,200 of 20,000 kg red dust delivered. Start deliveries at the research lab.');
  assert.ok(Math.abs(line.share - 0.21) < 1e-9);
  colony.level = 4;
  const last = projectLine(progressView(state, player), colony, world.count);
  assert.equal(last.title, 'Clean the planet');
  assert.equal(last.detail, '1 of 42,252 regions are clean.');
});

test('backpack slots can only be bought at Landfall, and count as a milestone', () => {
  const { state, colony, events } = setup();
  colony.hub.red = 200;
  events();
  act(state, { id: 1, type: 'visit', label: 'dust' });
  assert.throws(() => act(state, { id: 1, type: 'upgradeBag', part: 'pack', rank: 20 }), /Landfall/);
  act(state, { id: 1, type: 'visit', label: 'landfall' });
  act(state, { id: 1, type: 'upgradeBag', part: 'pack', rank: 20 });
  assert.ok(brief(events()).includes('achieved bought Backpack with 20 slots'));
});

test('no goal or milestone sentence uses a dot separator', () => {
  const { state, player, colony } = setup();
  colony.hub.red = 7;
  const lines = [
    goalLine(goalView(state, player)),
    ...Object.values(projectLine(progressView(state, player), colony, 9)).map(String),
  ];
  for (const event of state.events) lines.push(...Object.values(milestoneText(event)));
  for (const line of lines) assert.doesNotMatch(line, /·/);
});
