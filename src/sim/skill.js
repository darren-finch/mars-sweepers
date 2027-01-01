// Sweeping well: flow, and patches of dust that cave in once they are cut off. The numbers
// are in src/data/skill.js.
import { RAW_DUST } from '../data/kit.js';
import { LANDING } from '../data/landing.js';
import { CAVE, FLOW } from '../data/skill.js';
import { neighbours, regionAt } from '../world/grid.js';
import { cross, dustShare, mix, unit } from '../world/surface.js';
import { collect, rings, samples, touch, update } from './brush.js';
import { caveArea, skillOn, skillRank } from './kit.js';
import { leave } from './packages.js';
import { put } from './slots.js';
import { count } from './tally.js';

const { abs, ceil, exp, floor, hypot, max, min, sqrt } = Math;
const dt = 1 / LANDING.hz;
const cells = LANDING.maskSize ** 2;
const kgPerUnit = LANDING.kg / (cells * 255);

/* Flow */

// Is the brush running along an edge? One side of it should be clean and the rest dusty.
function onEdge({ world }, at, heading, width) {
  const side = cross(heading, at);
  const dusty = across => {
    const p = unit(
      mix(mix(at, heading, 1, (0.5 * width + 0.15) / world.radius), side, 1, across / world.radius),
    );
    return dustShare(world, regionAt(world, ...p), p) > 0.5;
  };
  if (!dusty(0)) return false;
  const out = 0.5 * width + 0.3;
  const well = 0.3 * width;
  return (!dusty(out) && dusty(-well)) || (!dusty(-out) && dusty(well));
}

// One tick. `target` is where the brush is, and `kg` what it has just picked up.
export function trackFlow(state, player, kit, target, kg) {
  const { colony, world } = state;
  const byHand = player.vehicle == null && player.tool != null && !kit.special && kit.tank > 0;
  if (!byHand || !skillOn(colony, 'flow')) {
    player.flow = 0;
    player.stroke = null;
    return;
  }
  const flow = player.flow || 0;
  if (!(kg > 0)) {
    const stroke = (player.stroke ??= { rest: 0 });
    if (!player.packing) stroke.rest += dt;
    stroke.at = null;
    if (stroke.rest > FLOW.grace) player.flow = max(0, flow - dt / FLOW.fade);
    return;
  }
  const { stroke } = player;
  if (!stroke?.at) {
    player.stroke = { rest: 0, at: target, way: null, pace: 0, turn: 0, edge: false };
    return;
  }
  stroke.rest = 0;
  const moved = mix(target, stroke.at, 1, -1);
  const metres = hypot(...moved) * world.radius;
  stroke.at = target;
  const share = 1 - exp(-dt / FLOW.smooth);
  stroke.pace += (metres / dt - stroke.pace) * share;
  if (metres > 1e-4) {
    const now = unit(moved);
    const before = stroke.way ?? now;
    const way = unit(mix(before, now, 1 - share, share + 1e-6));
    const turned = hypot(...mix(way, before, 1, -1)) / dt;
    stroke.turn += (turned - stroke.turn) * share;
    stroke.way = way;
  }
  if (stroke.way && colony.ticks % FLOW.look === player.id % FLOW.look)
    stroke.edge = onEdge(state, target, stroke.way, kit.width);
  const pace = max(0, min(1, (stroke.pace - FLOW.slow) / (FLOW.brisk - FLOW.slow)));
  const ease = 1 + FLOW.easier * skillRank(colony, 'flow');
  const bend = max(0, min(1, (stroke.turn / ease - FLOW.easy) / (FLOW.hard - FLOW.easy)));
  const gain = ((1 - bend) * pace) / (stroke.edge ? FLOW.edge : FLOW.fill);
  const loss = max(bend > 0.5 ? 2 * bend - 1 : 0, pace ? 0 : 0.5) / FLOW.spill;
  player.flow = max(0, min(1, flow + (gain - loss) * dt));
}

/* Cave-ins */

const OPEN = 0, // Clean ground, rock, or dust too thin to hold anything.
  DUST = 1,
  HELD = 2, // Dust that still reaches the rest of the planet.
  CUT = 3;

// Remember that something was cut here, so that it is looked at on the next turn.
// `mk` is the hardest dust it can bring down.
export function markCut(player, target, width, mk, stretch = 1) {
  player.cut = { p: target, width, mk, stretch };
}

// A flat grid over the ground around a point. squareAt says which square something is in.
function gridAround({ world }, { p, width }, most) {
  const g = max(CAVE.grid[0], min(CAVE.grid[1], 0.3 * width));
  const half = CAVE.reach * sqrt(most) + 0.5 * width + 1;
  const n = ceil((2 * half) / g);
  const east = unit(cross(abs(p[1]) > 0.9 ? [0, 0, 1] : [0, 1, 0], p));
  const north = cross(p, east);
  const across = (x, y, z, way) => x * way[0] + y * way[1] + z * way[2];
  function squareAt(x, y, z) {
    const column = floor((across(x, y, z, east) + half) / g);
    const row = floor((across(x, y, z, north) + half) / g);
    return column < 0 || row < 0 || column >= n || row >= n ? -1 : row * n + column;
  }
  return { g, half, n, east, north, squareAt, squares: new Uint8Array(n * n), radius: world.radius };
}

// Nobody has touched this region, so its dust is even. Fill in the squares that are nearer
// to its middle than to any of its neighbours, a row at a time, without looking at 5,000
// brush cells.
function fillWhole(world, id, grid, mark) {
  const { g, half, n, east, north, squares, radius } = grid;
  const flat = other => {
    const k = 3 * other;
    const c = world.centres;
    const on = way => radius * (c[k] * way[0] + c[k + 1] * way[1] + c[k + 2] * way[2]) + half;
    return [on(east), on(north)];
  };
  const [x0, y0] = flat(id);
  // The line halfway to each neighbour: its direction, and how far along that it lies. A
  // little over the line, so there is never a seam between two of them.
  const sides = neighbours(world, id).map(other => {
    const [x, y] = flat(other);
    const [dx, dy] = [x - x0, y - y0];
    const long = sqrt(dx * dx + dy * dy);
    return [dx / long, dy / long, 0.5 * long + 0.5 * g];
  });
  const wide = 8.5;
  const last = min(n - 1, floor((y0 + wide) / g));
  for (let row = max(0, floor((y0 - wide) / g)); row <= last; row++) {
    const y = (row + 0.5) * g - y0;
    let from = -wide,
      to = wide;
    for (const [dx, dy, reach] of sides) {
      const left = reach - y * dy;
      if (dx > 1e-9) to = min(to, left / dx);
      else if (dx < -1e-9) from = max(from, left / dx);
      else if (left < 0) to = -Infinity;
    }
    const end = min(n - 1, floor((x0 + to) / g - 0.5));
    for (let column = max(0, ceil((x0 + from) / g - 0.5)); column <= end; column++) {
      const at = row * n + column;
      if (squares[at] < mark) squares[at] = mark;
    }
  }
}

// Lay out all the dust around a cut, and what of it this brush is able to move.
function survey(state, cut, most, mk) {
  const { world } = state;
  const grid = gridAround(state, cut, most);
  const { squares, squareAt, half } = grid;
  const { p } = cut;
  const corner = half * Math.SQRT2;
  const regions = [];
  for (const id of rings(world, regionAt(world, ...p), ceil((corner + 7) / 10.4))) {
    if (!world.remaining[id]) continue;
    const k = 3 * id;
    const c = world.centres;
    if (hypot(c[k] - p[0], c[k + 1] - p[1], c[k + 2] - p[2]) * world.radius > corner + 8) continue;
    const mark = world.biome[id] > mk ? HELD : DUST;
    const mask = world.masks.get(id);
    if (mark === DUST) regions.push(id);
    if (!mask) {
      fillWhole(world, id, grid, mark);
      continue;
    }
    const { points } = samples(state, id);
    for (let i = 0; i < cells; i++) {
      if (mask[i] <= CAVE.stands) continue;
      const at = squareAt(points[3 * i], points[3 * i + 1], points[3 * i + 2]);
      if (at >= 0 && squares[at] < mark) squares[at] = mark;
    }
  }
  return { ...grid, regions };
}

// Everything joined to the first `count` squares of the list gets the same mark, and goes on
// the list. Returns how many there are.
function spread(squares, n, list, count, mark) {
  const visit = at => {
    if (squares[at] !== DUST) return;
    squares[at] = mark;
    list[count++] = at;
  };
  for (let i = 0; i < count; i++) squares[list[i]] = mark;
  for (let i = 0; i < count; i++) {
    const at = list[i];
    const x = at % n;
    if (x) visit(at - 1);
    if (x < n - 1) visit(at + 1);
    visit(at - n);
    visit(at + n);
  }
  return count;
}

// The narrowest a patch is, in metres, measured from a few directions.
function narrowest(patch, { n, g }) {
  let least = Infinity;
  for (let way = 0; way < CAVE.ways; way++) {
    const angle = (Math.PI * way) / CAVE.ways;
    const [c, s] = [Math.cos(angle), Math.sin(angle)];
    let low = Infinity,
      high = -Infinity;
    for (const at of patch) {
      const along = (at % n) * c + floor(at / n) * s;
      low = min(low, along);
      high = max(high, along);
    }
    least = min(least, (high - low + 1) * g);
  }
  return least;
}

// Put a patch where the dust belongs: capsules for a small brush, or else the tank. What
// does not fit waits in a package where it fell, so nothing is ever lost.
function stow(state, player, kit, item, kg, p) {
  player.cargo ??= {};
  const fill = amount => {
    player.cargo[item] = (player.cargo[item] || 0) + amount;
    player.tank += amount;
  };
  let left = kg;
  if (kit.tank >= CAVE.packBelow) {
    const poured = min(left, max(0, kit.tank - player.tank));
    fill(poured);
    left -= poured;
  }
  if (left < 1e-6) return 0;
  // Only whole kilograms make a capsule. The rest goes in the tank, or takes a little out of
  // a full one to make up the last capsule.
  let whole = floor(left);
  let rest = left - whole;
  if (player.tank + rest > kit.tank && (player.cargo[item] || 0) >= 1 - rest) {
    whole++;
    rest--;
  }
  fill(rest);
  const stock = { [item]: whole };
  if (!whole || put(player, stock)) return 0;
  leave(state, p, stock);
  return stock[item];
}

// Look at what was cut last, a few times a second. Returns the kilograms that caved in.
export function caveIn(state, player, kit) {
  const { colony } = state;
  const { cut } = player;
  if (!cut || colony.ticks % CAVE.every !== player.id % CAVE.every) return 0;
  player.cut = null;
  if (player.vehicle != null || !kit.tank || kit.special || !skillOn(colony, 'cave')) return 0;
  const most = caveArea(colony, cut.stretch);
  const found = survey(state, cut, most, cut.mk);
  const { squares, n, g } = found;
  const list = new Int32Array(squares.length);
  let held = 0;
  for (let at = 0; at < squares.length; at++) {
    const x = at % n;
    const rim = at < n || at >= squares.length - n || !x || x === n - 1;
    if (squares[at] === HELD || (rim && squares[at] === DUST)) list[held++] = at;
  }
  spread(squares, n, list, held, HELD);
  let total = 0;
  for (let at = 0; at < squares.length; at++) {
    if (squares[at] !== DUST) continue;
    list[0] = at;
    const patch = list.slice(0, spread(squares, n, list, 1, CUT));
    const area = patch.length * g * g;
    if (area > most || area < 0.6 * CAVE.across ** 2 || narrowest(patch, found) < CAVE.across) continue;
    total += collapse(state, player, kit, patch, found);
  }
  return total;
}

function collapse(state, player, kit, patch, { squares, n, regions, squareAt }) {
  const { world } = state;
  // The thin slope around the patch goes with it.
  const falls = new Set();
  for (const at of patch)
    for (const next of [at, at - 1, at + 1, at - n, at + n, at - n - 1, at - n + 1, at + n - 1, at + n + 1])
      if (next === at || squares[next] === OPEN) falls.add(next);
  const loads = new Map();
  const middle = [0, 0, 0];
  let kg = 0;
  for (const id of regions) {
    if (!world.remaining[id]) continue;
    const { points } = samples(state, id);
    const fresh = !world.masks.has(id);
    const mask = touch(state, id);
    let units = 0;
    for (let i = 0; i < cells; i++) {
      if (!mask[i]) continue;
      const k = 3 * i;
      if (!falls.has(squareAt(points[k], points[k + 1], points[k + 2]))) continue;
      units += mask[i];
      mask[i] = 0;
      for (let axis = 0; axis < 3; axis++) middle[axis] += points[k + axis];
    }
    if (!units) {
      if (fresh) world.masks.delete(id);
      continue;
    }
    const tier = world.biome[id];
    loads.set(tier, (loads.get(tier) || 0) + units * kgPerUnit);
    update(state, id, mask);
  }
  if (!loads.size) return 0;
  const p = unit(middle);
  let dropped = 0;
  for (const [tier, load] of loads) {
    collect(state, { cargo: {}, tank: 0 }, tier, load);
    dropped += stow(state, player, kit, RAW_DUST[tier], load, p);
    kg += load;
  }
  state.stockChanged = true;
  count(player, 'caveIns');
  if (skillOn(state.colony, 'flow')) player.flow = min(1, (player.flow || 0) + CAVE.flow);
  const [tier] = loads.keys();
  // Everyone nearby sees it, but only whoever did it is told what it came to.
  state.events.push({ type: 'cave', all: true, by: player.id, kg, tier, p });
  const rest = dropped ? ` ${dropped} kg would not fit, and is in a package where it fell.` : '';
  state.notice = `Cave-in! ${Math.round(kg)} kg at once.${rest}`;
  return kg;
}
