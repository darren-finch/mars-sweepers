import assert from 'node:assert/strict';
import { test } from 'node:test';
import { KIT } from '../src/data/kit.js';
import { LANDING } from '../src/data/landing.js';
import { ADVANCEMENTS } from '../src/data/progression.js';
import { RETIRED } from '../src/data/memos.js';
import { SAVE_VERSION, upgrade } from '../src/save/migrate.js';
import { act, begin, predict } from '../src/sim/commands.js';
import { blocked, standHeight } from '../src/sim/collide.js';
import { equipment } from '../src/sim/kit.js';
import { memoOf } from '../src/sim/memos.js';
import { sheltered } from '../src/sim/modules.js';
import { generate } from '../src/world/generate.js';
import { neighbours } from '../src/world/grid.js';
import { rockSolid } from '../src/world/rocks.js';
import { direction, dot, mix, unit } from '../src/world/surface.js';

const planet = generate(0);
const { hz } = LANDING;
const metres = (world, a, b) => Math.hypot(...mix(a, b, 1, -1)) * world.radius;

function setup(level, ...modules) {
  const state = begin(structuredClone(planet));
  const { world, colony } = state;
  const [p] = state.players;
  colony.level = level;
  p.abilities.push(...modules);
  p.modules.push(...modules);
  const step = (input = {}, ticks = 1) => act(state, { id: 1, type: 'step', input, ticks });
  const stand = (at, towards) => {
    p.p = unit(at);
    p.forward = unit(mix(towards, p.p, 1, -dot(towards, p.p)));
    p.altitude = p.velocity = 0;
    p.pitch = 0;
  };
  const equip = tool => {
    p.owned.push(tool);
    p.hotbar[p.slot] = tool;
    act(state, { id: 1, type: 'select', slot: p.slot });
  };
  return { state, world, colony, p, step, stand, equip };
}

// A region of one biome with plain neighbours of the same kind.
const plain = (world, biome) =>
  world.biome.findIndex(
    (b, id) =>
      id > 11 &&
      [id, ...neighbours(world, id)].every(
        n =>
          world.biome[n] === biome && !world.features[n] && !world.flags[n] && world.remaining[n] === 65535,
      ),
  );

test('there are twelve modules, each sold once, and Recall is not one of them', () => {
  const sold = ADVANCEMENTS.map(rows => rows.filter(row => row.ability).map(row => row.ability));
  assert.deepEqual(sold.flat().toSorted(), KIT.modules.toSorted());
  assert.equal(KIT.modules.length, 12);
  assert.ok(!KIT.modules.includes('recall'));
  assert.deepEqual(
    sold.map(rows => rows.length),
    [0, 3, 3, 3, 3],
  );
  assert.deepEqual(sold[4].toSorted(), ['aura', 'sender', 'wire']);
});

test('an older save trades Recall for the Grapple line and keeps the memo it was sent', () => {
  const { state, p, colony } = setup(3, 'jets', 'recall');
  p.readyAt = { recall: 900, pound: 5 };
  colony.advancements.push('jets', 'recall');
  const next = upgrade(structuredClone({ version: 18, world: state.world, colony, players: [p] }));
  assert.equal(next.version, SAVE_VERSION);
  assert.deepEqual(next.players[0].abilities, ['jets', 'grapple']);
  assert.deepEqual(next.players[0].modules, ['jets', 'grapple']);
  assert.deepEqual(next.players[0].readyAt, { pound: 5 });
  assert.ok(next.colony.advancements.includes('grapple') && !next.colony.advancements.includes('recall'));
  for (const memo of RETIRED) assert.equal(memoOf(memo.key), memo);

  const creative = structuredClone({ version: 18, world: state.world, colony, players: [p] });
  creative.colony.creative = true;
  upgrade(creative);
  assert.deepEqual(creative.players[0].abilities.toSorted(), KIT.modules.toSorted());
});

test('the packing arm packs while the brush keeps working, and stops for a full backpack', () => {
  const { world, p, step, stand } = setup(1, 'packer');
  const id = plain(world, 1);
  stand(direction(world, id), direction(world, neighbours(world, id)[0]));
  p.backpack.fill(null);
  let swept = 0;
  for (let i = 0; i < 12 * hz; i++) {
    swept += step({ sweep: true, move: 0.3 });
    assert.ok(!p.packing);
  }
  const packed = () =>
    [...p.backpack, ...p.hotbar].reduce((n, entry) => n + (entry?.item === 'red' ? entry.n : 0), 0);
  assert.ok(packed() >= 2, `${packed()} capsules`);
  assert.ok(Math.abs(packed() + p.tank - swept) < 0.02);
  p.backpack = p.backpack.map(() => ({ item: 'plate', n: 1e6 }));
  p.hotbar = p.hotbar.map((entry, i) => (i === p.slot ? entry : { item: 'plate', n: 1e6 }));
  const before = packed();
  p.cargo = { red: 2 };
  p.tank = 2;
  step({}, 5 * hz);
  assert.equal(packed(), before);
  assert.equal(p.tank, 2);
});

test('skates are fast on bare ground, and rest on dust or while sweeping', () => {
  const run = (bare, input) => {
    const { world, p, step, stand } = setup(2, 'skates');
    const id = plain(world, 1);
    const near = [id, ...neighbours(world, id)];
    if (bare) for (const n of near) world.remaining[n] = 0;
    stand(direction(world, id), direction(world, near[1]));
    const from = p.p;
    step({ move: 1, ...input }, hz);
    return metres(world, from, p.p);
  };
  const walk = run(false, {});
  assert.ok(Math.abs(walk - LANDING.walk) < 0.1, `${walk}`);
  assert.ok(run(true, {}) > walk * 1.35);
  assert.ok(Math.abs(run(true, { sweep: true }) - walk) < 0.1);
});

test('the grapple pulls someone on top of a rock, and never through one', () => {
  const { state, world, p, step, stand } = setup(3, 'grapple');
  let landed = 0,
    tried = 0;
  for (const id of world.featureIds) {
    if (world.features[id] !== 2 || Math.abs(world.centres[3 * id + 1]) > 0.8) continue;
    if (++tried > 24) break;
    const rock = rockSolid(world, id);
    const near = direction(world, neighbours(world, id)[0]);
    const away = unit(mix(near, rock.up, 1, -dot(near, rock.up)));
    stand(mix(rock.up, away, 1, 22 / world.radius), rock.up);
    if (blocked(world, p.p)) continue;
    p.pitch = -0.02;
    p.readyAt = {};
    step({ grapple: true });
    if (!p.reel) continue;
    const from = p.p;
    for (let i = 0; i < 6 * hz && (p.reel || p.altitude > standHeight(world, p.p, p.altitude) + 0.01); i++) {
      step({});
      assert.ok(!blocked(world, p.p, p.altitude), `inside rock ${id}`);
    }
    assert.equal(p.reel, null);
    if (metres(world, from, p.p) > 8 && p.altitude > 0.5) landed++;
  }
  assert.ok(landed >= 10, `${landed} of ${tried}`);
  assert.ok(p.readyAt.grapple > 0);

  // Open ground and sky hold nothing, and a miss costs nothing.
  const open = plain(world, 1);
  stand(direction(world, open), direction(world, neighbours(world, open)[0]));
  p.pitch = 1.2;
  p.readyAt = {};
  step({ grapple: true });
  assert.equal(p.reel, null);
  assert.equal(p.readyAt.grapple, undefined);
  assert.match(state.notice, /Nothing to hold/);
});

test('the grapple goes over Landfall’s roof from outside, and indoors it stops at the wall', () => {
  const { world, p, step, stand } = setup(3, 'grapple');
  for (const [aside, pitch] of [
    [0, 0],
    [2, 0.05],
    [9, 0.05],
    [0, 0.15],
  ]) {
    stand([aside / world.radius, 40 / world.radius, 1], [0, -1, 0]);
    p.pitch = pitch;
    p.readyAt = {};
    step({ grapple: true });
    assert.ok(p.reel);
    step({}, 8 * hz);
    assert.equal(p.reel, null);
    assert.ok(!blocked(world, p.p, p.altitude));
    assert.ok(p.altitude > 2, `${aside} m aside: ${p.altitude} m up`);
  }

  stand([0.001, 0.001, 1], [1, 1, 0]);
  p.pitch = 0.2;
  p.readyAt = {};
  const inside = () => Math.hypot(p.p[0], p.p[1]) * world.radius;
  step({ grapple: true });
  step({}, 6 * hz);
  assert.equal(p.reel, null);
  assert.ok(inside() < 14, `${inside()} m`);
});

test('a co-op browser guesses the same grapple as the server', () => {
  const { state, world, colony, p, step, stand } = setup(3, 'grapple');
  const id = [...world.featureIds].find(
    n => world.features[n] === 2 && Math.abs(world.centres[3 * n + 1]) < 0.5,
  );
  const rock = rockSolid(world, id);
  stand(mix(rock.up, [0, 1, 0], 1, 24 / world.radius), rock.up);
  const mine = structuredClone(p);
  step({ grapple: true });
  predict({ world, colony }, mine, { grapple: true }, 1);
  for (let i = 0; i < 90; i++) {
    step({ move: 1 });
    predict({ world, colony }, mine, { move: 1 }, 1);
  }
  assert.ok(metres(world, mine.p, p.p) < 1e-6);
  assert.equal(mine.altitude, p.altitude);
  assert.equal(state.players.length, 1);
});

test('the shadow sweeps a second lane into the same tank', () => {
  const sweep = (...modules) => {
    const { world, stand, step, equip } = setup(3, ...modules);
    equip(3);
    const id = plain(world, 1);
    stand(direction(world, id), direction(world, neighbours(world, id)[0]));
    return step({ sweep: true, move: 1 }, hz / 2);
  };
  const alone = sweep(),
    both = sweep('shadow');
  assert.ok(both > alone * 1.6 && both < alone * 2.2, `${alone} and ${both}`);
});

test('a storm coat shelters the ground around it and fills the tank from the wind', () => {
  const { state, world, colony, p, step, stand, equip } = setup(3, 'coat');
  equip(15);
  const id = plain(world, 1);
  stand(direction(world, id), direction(world, neighbours(world, id)[0]));
  assert.ok(sheltered(state, direction(world, id), [p]));
  assert.ok(!sheltered(state, unit(mix(p.p, p.forward, 1, 60 / world.radius)), [p]));
  const swept = colony.tally?.swept ?? 0;
  step({}, hz);
  assert.equal(p.tank, 0);
  const { p: at } = p;
  colony.weather = {
    y: at[1],
    r: Math.hypot(at[0], at[2]),
    angle: Math.atan2(at[0], at[2]),
    start: colony.ticks,
  };
  for (const n of [id, ...neighbours(world, id)]) world.remaining[n] = 30000;
  step({}, 60 * hz);
  assert.ok(Math.abs(p.tank - 60 * KIT.coat.rate) < 1, `${p.tank}`);
  assert.equal(p.cargo.red, p.tank);
  for (const n of [id, ...neighbours(world, id)]) assert.equal(world.remaining[n], 30000);
  assert.equal(colony.tally?.swept ?? 0, swept);
});

test('the cheese wire cuts a lane behind a runner, and a loop of it brings down a region', () => {
  const { state, world, p, step, stand, equip } = setup(4, 'wire');
  equip(18);
  const id = plain(world, 1);
  const middle = direction(world, id);
  const north = unit(mix([0, 1, 0], middle, 1, -dot([0, 1, 0], middle)));
  const east = unit(mix(direction(world, neighbours(world, id)[0]), middle, 1, -1));
  const side = unit(mix(east, north, 1, -dot(east, north)));
  const at = angle =>
    unit(
      mix(
        mix(middle, side, 1, (7 * Math.cos(angle)) / world.radius),
        north,
        1,
        (7 * Math.sin(angle)) / world.radius,
      ),
    );
  stand(at(0), at(0.2));
  step({}, hz / 2);
  assert.equal(p.tank, 0); // It only cuts on the move.
  for (let angle = 0; angle < 2 * Math.PI + 0.3; angle += 0.012) {
    stand(at(angle), at(angle + 0.1));
    step({ move: 1, run: true });
  }
  step({}, hz);
  assert.ok(state.events.some(event => event.type === 'cave'));
  assert.equal(world.remaining[id], 0);
});

test('a full tank is posted to a hub in range, then waits to recharge', () => {
  const { world, colony, p, step, stand, equip } = setup(4, 'sender');
  equip(18);
  const home = direction(world, world.sites[0].id);
  const metresAway = far => unit([Math.sin(far / world.radius), 0, Math.cos(far / world.radius)]);
  assert.ok(dot(home, metresAway(0)) > 0.99);
  const fill = () => {
    p.tank = equipment(colony, p).tank;
    p.cargo = { red: p.tank };
  };
  const before = colony.hub.red ?? 0;
  const { range } = KIT.sender;
  stand(metresAway(Math.min(range * 0.8, 2 * world.radius)), [0, 1, 0]);
  fill();
  const load = p.tank;
  step();
  assert.equal(p.tank, 0);
  assert.ok(Math.abs(colony.hub.red - before - load) < 1e-6);
  fill();
  step({}, 2 * hz);
  assert.equal(p.tank, load);
  step({}, KIT.cooldown.sender * hz);
  assert.equal(p.tank, 0);
});

test('an older save trades Domino and Overtime for the modules that replaced them', () => {
  const { state, p, colony } = setup(4, 'domino', 'overtime');
  Object.assign(p, { overtime: 0.4, rush: 20, rest: 3 });
  colony.advancements.push('domino', 'overtime');
  const next = upgrade(structuredClone({ version: 19, world: state.world, colony, players: [p] }));
  const [player] = next.players;
  assert.deepEqual(player.modules, ['wire', 'sender']);
  assert.deepEqual(player.abilities, ['wire', 'sender']);
  assert.ok(!('overtime' in player) && !('rush' in player) && !('rest' in player));
  assert.ok(next.colony.advancements.includes('wire') && !next.colony.advancements.includes('domino'));
});
