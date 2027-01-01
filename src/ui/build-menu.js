import {
  BELT_SECTION,
  buildCost,
  BUILDINGS,
  DECKS,
  goods,
  ITEMS,
  RECIPES,
  isFixed,
} from '../data/factory.js';
import { BUILD_KEYS, PORT_SNAP } from '../data/interface.js';
import { LANDING } from '../data/landing.js';
import { ADVANCEMENTS } from '../data/progression.js';
import { buildingPicture } from '../render/factory.js';
import {
  affordable,
  aimedMouth,
  beltAt,
  beltClick,
  beltStart,
  buildingAt,
  costOf,
  docksOf,
  INSERTABLE,
  JUNCTIONS,
  mouthNear,
  pasted,
  placement,
  route,
  topMk,
  unlocked,
  upgradeCost,
} from '../sim/layout.js';
import { catches, linkMetres, linkProblem } from '../sim/launchers.js';
import { isMachine, neededIn } from '../sim/flow.js';
import { linksAt, makesPower, usesPower } from '../sim/power.js';
import { cellPoint, cellRing, sameHeading } from '../world/lattice.js';
import { cross, dot, mix, unit } from '../world/surface.js';
import { icon } from './icons.js';
import { moveFocus } from './inventory.js';
import { cap } from './keycap.js';
import { controlText, settings } from './settings.js';
import { powerText, siteName } from './site-panel.js';
import { laneName } from './machine-slots.js';

// Tools for what is already on the ground. They share the window with the blueprints.
const LAYOUT = {
  move: {
    name: 'Move/Rotate',
    verb: 'Pick up',
    description:
      'Pick up a building, move it to where you aim, and scroll to rotate it. It keeps its goods, and its belts follow.',
    art: '<path d="M32 8v48M8 32h48M24 16l8-8 8 8M24 48l8 8 8-8M16 24l-8 8 8 8M48 24l8 8-8 8"/>',
  },
  link: {
    name: 'Link launcher',
    verb: 'Choose',
    description:
      'Click a launcher, then click the receiver it should fire at. A hopper Mk.3 or better works too. You can walk between the two.',
    art: '<path d="M8 50C16 12 48 12 56 50M46 42l10 8 4-12"/>',
  },
  upgrade: {
    name: 'Upgrade',
    verb: 'Upgrade',
    description:
      'Click anything you have built to raise it one Mk, and keep clicking. Hold and sweep the view to upgrade a group.',
    art: '<path d="M14 34l18-18 18 18M14 52l18-18 18 18"/>',
  },
  copy: {
    name: 'Copy',
    verb: 'Copy',
    description: 'Click one building, or hold and sweep the view across a group.',
    art: '<path d="M10 10h30v30H10zM24 40v14h30V24H40"/>',
  },
  paste: {
    name: 'Paste',
    verb: 'Place',
    description: 'Place the last layout you copied, belts and settings included.',
    art: '<path d="M14 12h36v44H14zM24 6h16v12H24zM32 26v20M22 36h20"/>',
  },
  remove: {
    name: 'Demolish',
    verb: 'Demolish',
    description: 'Click one piece, or hold and sweep the view across a group. You get everything back.',
    art: '<path d="M14 14l36 36M50 14L14 50"/>',
  },
};
const tabs = [
  ...new Set(
    Object.keys(BUILDINGS)
      .filter(kind => !isFixed(kind))
      .map(kind => BUILDINGS[kind].category),
  ),
  'Layout',
];
const unlocks = new Map(ADVANCEMENTS.flat().map(row => [row.key, row.name]));
// How what is aimed at lights up, for the tools that change it.
const SHADES = { remove: 'red', upgrade: 'green' };
const WALKING = ['forward', 'back', 'left', 'right', 'run', 'jump'];

const drawing = id =>
  `<svg viewBox="0 0 64 64" aria-hidden="true" fill="none" stroke="#b4481f" stroke-width="5"
    stroke-linecap="round" stroke-linejoin="round">${LAYOUT[id].art}</svg>`;
const picture = id => (LAYOUT[id] ? drawing(id) : `<img alt="" src="${buildingPicture(id)}">`);
const nameOf = siteName;
const options = (entries, value) =>
  entries
    .map(([key, text]) => `<option value="${key}" ${key === value ? 'selected' : ''}>${text}</option>`)
    .join('');
const cargo = (value, all = true) =>
  options([...(all ? [['', 'Any item']] : []), ...Object.entries(ITEMS)], value ?? '');
const button = (text, action, style = '') =>
  `<button class="${style}" data-action="${action}">${text}</button>`;

// Two points on the ground define a box, lined up with the player's view when the
// sweep began. It stays put when the contractor walks.
function inBox(state, start, end, forward, withBelts) {
  const up = cellPoint(state.world, start);
  const y = unit(mix(forward, up, 1, -dot(forward, up)));
  const x = cross(y, up);
  const offset = cell => {
    const p = cellPoint(state.world, cell);
    return [dot(p, x), dot(p, y), dot(p, up)];
  };
  const corner = offset(end);
  const slack = 0.4 / state.world.radius;
  function inside(cell) {
    const [u, v, w] = offset(cell);
    return (
      w > 0 &&
      [u, v].every((n, i) => n >= Math.min(0, corner[i]) - slack && n <= Math.max(0, corner[i]) + slack)
    );
  }
  const found = state.colony.buildings.filter(b => !isFixed(b.kind) && b.cells.some(inside));
  if (withBelts) found.push(...state.colony.belts.filter(b => b.path.some(inside)));
  return found;
}

// Tint things that already exist, using the same ghosts as a new placement.
function highlight(objects, shade) {
  return {
    buildings: objects
      .filter(obj => obj.cells && !isFixed(obj.kind))
      .map(obj => ({ ...obj, colors: obj.cells.map(() => shade) })),
    belts: objects.filter(obj => obj.path).map(obj => ({ ...obj, shade })),
    colors: [],
  };
}

// Lay the entire saved group out on the grid. Earlier ghosts take up space just
// as earlier placements do in the worker.
function previewLayout(state, blueprint, cell, rotation) {
  const buildings = [],
    belts = [];
  const colony = { ...state.colony, buildings: [...state.colony.buildings], belts: [...state.colony.belts] };
  const projected = { world: state.world, colony };
  for (const b of blueprint.buildings) {
    const place = pasted(state.world, cell, rotation, b);
    if (place.cell === null) continue;
    const spot = placement(projected, b.kind, place.cell, place.rotation, { deck: b.deck, insert: false });
    const model = { ...spot, mk: b.mk, id: -b.id };
    if (model.kind === 'trap' && state.world.biome[model.region] > b.mk) model.colors.fill('red');
    buildings.push(model);
    colony.buildings.push(model);
  }
  for (const b of blueprint.belts) {
    const { path, decks } = route(projected, { ...b, from: -b.from, to: -b.to });
    if (!path) {
      buildings.find(obj => obj.id === -b.to)?.colors.fill('red');
      continue;
    }
    const line = { path, decks, mk: b.mk, from: -b.from, to: -b.to };
    belts.push(line);
    colony.belts.push(line);
  }
  return {
    colony,
    buildings,
    belts,
    regions: buildings.flatMap(b => b.regions),
    colors: buildings.flatMap(b => b.colors),
  };
}

function pasteCost(blueprint, ghost) {
  const cost = {};
  const add = extra => {
    for (const [item, n] of Object.entries(extra)) cost[item] = (cost[item] || 0) + n;
  };
  for (const b of blueprint.buildings) add(costOf(b.kind, b.mk));
  for (const line of ghost.belts ?? []) add(costOf('belt', line.mk, line.path.length));
  return cost;
}

export function createBuilder(hooks) {
  const { send, close, view, message, feedback, controls, select, cycle, openBag } = hooks;
  const panel = document.createElement('section');
  panel.id = 'builder';
  panel.hidden = true;
  panel.innerHTML = `
    <div class="b-window" role="dialog" aria-label="Build">
      <header><h2>Build</h2>
        <nav aria-label="Categories">${tabs.map(name => `<button data-tab="${name}">${name}</button>`).join('')}</nav>
      </header>
      <div class="b-columns">
        <div class="b-cards"></div>
        <aside>
          <div class="b-about"></div><div class="b-cost"></div>
          ${button('Build', 'start')}
        </aside>
      </div>
      <footer>
        ${button('<i data-key></i><span></span>', 'toggle', 'quiet')}
        ${button(`${cap('esc')}Stop building`, 'close', 'quiet')}
      </footer>
    </div>
    <div class="b-sheet" role="dialog" aria-label="Details"><header><h2></h2>${button('Close', 'back')}</header><div></div></div>
    <div class="b-aim">
      <div class="reticle" aria-hidden="true"></div>
      <div class="b-note"><i></i><div><h3></h3><div role="status"></div><small></small></div></div>
      <div class="b-prompts"></div>
      ${button('Place', 'main', 'b-place')}
    </div>`;
  document.body.append(panel);
  const find = selector => panel.querySelector(selector);
  const ground = document.getElementById('view');
  const cards = find('.b-cards'),
    about = find('.b-about'),
    costs = find('.b-cost'),
    prompts = find('.b-prompts'),
    sheetBody = find('.b-sheet > div'),
    note = find('[role=status]'),
    noteCost = find('.b-note small');

  let state, version;
  let page = 'menu'; // 'menu' is the window, 'aim' is placing, 'sheet' asks a question.
  let tab = tabs[0],
    chosen = 'belt';
  let tool = null,
    held = null; // What to go back to when Demolish or Upgrade is switched off.
  let mk = 1;
  const graded = new Map(); // The Mk the player chose for a blueprint, and the best there was then.
  let rotation = 0,
    deck = 1; // The height belts are laid at, in metres.
  let cursor, look, hit, ghost, press, sheet, problem;
  let mouth = null; // The port a belt would use, going by where the player is looking.
  let bearing = null; // Which way a belt from open ground leaves, once the player has turned it.
  let anchor = null, // The first click fixes a cell, an optional sender and a deck.
    moving = null, // The building being carried to a new spot.
    linking = null; // The launcher waiting for something to fire at.
  let selected = [];
  let busy = false;

  const player = () => state.players[0];
  const maxMk = (kind = tool ?? chosen) => topMk(state.colony, kind);
  const byId = id =>
    state.colony.buildings.find(b => b.id === id) ?? state.colony.belts.find(b => b.id === id);
  const catalogue = () => Object.keys(BUILDINGS).filter(kind => !isFixed(kind));
  const canUse = kind =>
    kind === 'link'
      ? unlocked(state.colony, 'launcher')
      : LAYOUT[kind]
        ? kind !== 'paste' || !!player().blueprint
        : unlocked(state.colony, kind);
  // Belts, ramps and junctions can sit at any of the four heights.
  const canRaise = () => moving === null && (tool === 'belt' || tool === 'ramp' || JUNCTIONS.includes(tool));
  // A port decides which way its belt leaves. On the ground, or off another belt, the player does.
  const canTurnBelt = () =>
    tool === 'belt' &&
    (anchor ? !anchor.sink && !byId(anchor.from)?.kind?.match(/^(?!belt)/) : !hit || !!hit.path);
  const canRotate = () =>
    tool === 'belt'
      ? canTurnBelt()
      : !ghost?.splice && (tool === 'paste' || moving !== null || !!BUILDINGS[tool]);
  const canUpgrade = obj => !!obj && !isFixed(obj.kind) && !obj.planned && obj.mk < maxMk(obj.kind);
  // Belts start at the best Mk the hub can pay for. Everything else starts at its first.
  function firstMk(kind) {
    const { tier = 1 } = BUILDINGS[kind] ?? {};
    const top = maxMk(kind);
    const own = graded.get(kind);
    if (own && own.top === top) return own.mk;
    if (kind !== 'belt') return tier;
    for (let best = top; best > tier; best--)
      if (affordable(state.colony.hub, costOf(kind, best, BELT_SECTION))) return best;
    return tier;
  }
  function setMk(kind, next) {
    mk = Math.max(BUILDINGS[kind].tier, Math.min(maxMk(kind), next));
    graded.set(kind, { mk, top: maxMk(kind) });
  }
  const isTouch = () => document.body.classList.contains('touch');
  const mouse = () => matchMedia('(pointer: fine)').matches && !isTouch();
  const pick = () =>
    view().pick(state.colony, LANDING.hammer, {
      throughGantries:
        tool === 'belt' || moving !== null || tool === 'paste' || (!!BUILDINGS[tool] && tool !== 'belt'),
    });
  const amounts = cost =>
    Object.entries(cost)
      .map(([item, n]) => `${ITEMS[item]}: ${Math.min(n, Math.floor(state.colony.hub[item] || 0))} of ${n}`)
      .join(', ');
  const costRows = cost =>
    Object.entries(cost)
      .map(([item, n]) => {
        const have = Math.floor(state.colony.hub[item] || 0);
        return `<span class="${have >= n ? 'met' : ''}">${icon(item)}${ITEMS[item]}<b>${have} / ${n}</b></span>`;
      })
      .join('');
  // Rewriting unchanged markup would drop the focus and any click in progress.
  function paint(node, html) {
    if (node.dataset.html !== html) node.innerHTML = node.dataset.html = html;
  }

  /* The window */

  function renderMenu() {
    for (const b of panel.querySelectorAll('[data-tab]'))
      b.setAttribute('aria-pressed', String(b.dataset.tab === tab));
    const kinds =
      tab === 'Layout' ? Object.keys(LAYOUT) : catalogue().filter(kind => BUILDINGS[kind].category === tab);
    paint(
      cards,
      kinds
        .map(kind => {
          const tag = LAYOUT[kind]
            ? ''
            : Object.entries(buildCost(kind))
                .map(([item, n]) => `${icon(item)}${n}`)
                .join('');
          return `<button data-card="${kind}" class="${canUse(kind) ? '' : 'locked'}">
            <span class="b-tag">${tag}</span>${picture(kind)}<b>${(LAYOUT[kind] ?? BUILDINGS[kind]).name}</b></button>`;
        })
        .join(''),
    );
    for (const card of cards.children)
      card.setAttribute('aria-pressed', String(card.dataset.card === chosen));
    renderAbout();
  }

  function renderAbout() {
    const rule = BUILDINGS[chosen];
    const ready = canUse(chosen);
    let html = `<div class="b-picture">${picture(chosen)}</div><h3>${(rule ?? LAYOUT[chosen]).name}</h3>`;
    if (rule) {
      if (maxMk(chosen) > rule.tier)
        html += `<div class="b-mk">${button('−', 'lower', 'quiet')}<b>Mk.${mk}</b>${button('+', 'higher', 'quiet')}</div>`;
      html += `<p>${controlText(rule.description)}</p><dl>
        <dt>Size</dt><dd>${rule.size} m across</dd>
        <dt>Power</dt><dd>${powerText(chosen, mk)}</dd></dl>`;
      if (!ready)
        html += `<p class="b-locked">${
          rule.tier > topMk(state.colony)
            ? 'Raise your colony level'
            : `Unlock ${unlocks.get(rule.advancement).toLowerCase()} at the research lab`
        } to build this.</p>`;
    } else {
      html += `<p>${LAYOUT[chosen].description}</p>`;
      if (!ready)
        html += `<p class="b-locked">${chosen === 'link' ? 'Unlock the capsule launcher at the research lab first.' : 'Copy something first.'}</p>`;
    }
    paint(about, html);
    const cost = rule ? costOf(chosen, mk, chosen === 'belt' ? BELT_SECTION : 1) : {};
    paint(
      costs,
      rule
        ? `<h4>In hub / cost${chosen === 'belt' ? ` for ${BELT_SECTION} m` : ''}</h4>${costRows(cost)}`
        : '',
    );
    const start = find('[data-action=start]');
    start.disabled = !ready;
    start.textContent = !rule ? 'Use' : !ready ? 'Locked' : 'Build';
  }

  function choose(kind) {
    if (kind !== chosen) mk = firstMk(kind);
    chosen = kind;
    renderMenu();
  }

  function show(next) {
    page = next;
    press = undefined;
    document.body.dataset.build = page;
    panel.dataset.page = page;
    const aiming = page === 'aim';
    controls().setMode(aiming ? 'build' : 'off', {
      onUnlock: aiming ? () => close() : undefined,
      onWheel: aiming ? turn : undefined,
      liftBrushes: player().vehicle != null,
    });
  }

  function openMenu() {
    drop();
    view().preview(null);
    if (!tool && BUILDINGS[chosen]) mk = firstMk(chosen);
    show('menu');
    find('[data-action=toggle] [data-key]').innerHTML = cap('build');
    find('[data-action=toggle] span').textContent = tool ? 'Back to placing' : 'Close';
    tab = BUILDINGS[chosen]?.category ?? 'Layout';
    renderMenu();
    cards.querySelector('[aria-pressed=true]')?.focus();
  }

  /* Placing */

  function drop() {
    anchor = moving = linking = bearing = null;
    selected = [];
    press = undefined;
  }

  function start(kind = chosen) {
    if (!canUse(kind)) return;
    if (tool && tool !== kind && !MODES.includes(tool)) held = tool;
    drop();
    if (kind !== tool) rotation = 0;
    tool = kind;
    if (BUILDINGS[kind]) mk = firstMk(kind);
    aim();
  }

  function aim() {
    show('aim');
    if (mouse() && !controls().locked()) controls().lock();
    // Landfall's first view is above the horizon. Look a few steps ahead only
    // if there's nothing to aim at; afterwards the player owns the view.
    if (pick() == null) controls().tilt(-Math.atan2(LANDING.eye, 8) - player().pitch);
    refresh();
  }

  function raise(by) {
    if (!canRaise()) return;
    const next = Math.max(1, Math.min(tool === 'ramp' ? DECKS - 1 : DECKS, deck + by));
    if (next === deck) return;
    deck = next;
    feedback({ type: 'rotate' });
    refresh();
  }

  // Point the first metre of a belt another way. Until then the route picks for itself.
  function turnBelt(sign) {
    if (!canTurnBelt()) return;
    const path = ghost?.path ?? [];
    const now = path.length > 1 ? cellRing(state.world, path[0]).indexOf(path[1]) : 0;
    const next = ((anchor ? anchor.heading : bearing) ?? now) + sign;
    if (anchor) anchor.heading = (next + 6) % 6;
    else bearing = (next + 6) % 6;
    feedback({ type: 'rotate' });
    refresh();
  }

  function turn(sign) {
    // The wheel never changes tools halfway through laying a belt.
    if (tool === 'belt') return turnBelt(sign);
    if (canRotate()) {
      rotation = (rotation + sign + 6) % 6;
      feedback({ type: 'rotate' });
      refresh();
      return;
    }
    // Move/Rotate keeps the wheel for turning once a building is picked up.
    if (tool === 'move' || ghost?.splice) return;
    cycle(sign);
  }

  function cancel() {
    if (anchor === null && moving === null && linking === null && !press) return openMenu();
    drop();
    refresh();
  }

  const aimed = () => (look?.id == null ? null : (byId(look.id) ?? null));
  const building = () => {
    const obj = aimed();
    return obj && !obj.path ? obj : null;
  };

  const through = obj => obj && (obj.kind === 'ramp' || obj.kind === 'bridge');
  // A ramp or bridge is a gantry cell. The chosen height wins, so looking at a
  // post does not drop the belt back to the ground.
  const beltDeck = () => (through(aimed()) ? deck : (look?.deck ?? deck));
  const gantryAt = cell => {
    const building = cell == null ? null : buildingAt(state.colony, cell);
    return through(building) ? building : null;
  };

  function endpoints() {
    return {
      ...anchor,
      to: hit?.id ?? null,
      toCell: mouth?.dock.cell ?? cursor,
      end: hit?.path ? beltDeck() : deck,
    };
  }

  const sender = () => ({
    from: hit?.id ?? null,
    fromCell: mouth?.dock.cell ?? cursor,
    start: hit?.path ? beltDeck() : deck,
    ...(canTurnBelt() && { heading: bearing }),
  });

  // The port the player means: the nearest one to where they look on a building, or the
  // one they are looking at the ground in front of.
  function mouthAimed(at) {
    if (!at?.p) return null;
    const which = anchor ? (anchor.sink ? 'outputs' : 'inputs') : null;
    const obj = at.id == null ? beltAt(state.colony, at.cell, at.deck ?? deck) : byId(at.id);
    if (!obj) {
      const near = mouthNear(state, at.p, which, PORT_SNAP);
      return near && near.b.id !== anchor?.from ? near : null;
    }
    // Landfall's ports have cabinets of their own, which say exactly which one is meant.
    if (obj.path || obj.kind === 'hub' || through(obj) || obj.id === anchor?.from) return null;
    return aimedMouth(state, obj, at.p, which);
  }

  function beltHit() {
    const obj = aimed();
    if (through(obj)) return beltAt(state.colony, cursor, deck);
    return obj ?? beltAt(state.colony, cursor, look?.deck ?? deck) ?? mouth?.b ?? null;
  }

  // One metre of ghost belt, before the second click draws the whole route.
  function metreGhost(into) {
    if (cursor == null) return {};
    const ring = cellRing(state.world, cursor);
    const docks = hit && !hit.path ? docksOf(state.world, hit) : null;
    const port = into ?? (mouth?.which === 'outputs' ? mouth.dock : docks?.outputs[0]);
    if (port) {
      // One metre standing in the port itself, so it is plain which port is meant.
      const { cell, outward } = port;
      const outside = cellRing(state.world, cell)[outward];
      if (outside == null) return {};
      const path = into ? [outside, cell] : [cell, outside];
      const level = into?.deck ?? sender().start;
      return { kind: 'belt', path, decks: [level, level], mk, id: -1 };
    }
    const next = ring[bearing ?? 0];
    if (next == null) return {};
    return { kind: 'belt', path: [cursor, next], decks: [sender().start, sender().start], mk, id: -1 };
  }

  function aimBelt() {
    mouth = mouthAimed(look);
    hit = beltHit();
    if (anchor === null) {
      const click = beltClick(state, sender());
      if (click.sink) {
        problem = click.reason ?? null;
        const { dock } = click;
        ghost = {
          buildings: hit ? [{ ...hit, colors: hit.cells?.map(() => 'green') ?? [] }] : [],
          belts: [],
          colors: [],
          docks: dock ? [{ ...dock, heading: dock.inward, lit: true }] : [],
          marks: dock ? [{ cell: dock.cell, deck: dock.deck, role: 'to' }] : [],
          ...(dock && metreGhost(dock)),
        };
        return;
      }
      const { starts, reason } = click.starts ? click : beltStart(state, sender());
      problem = reason ?? null;
      const docks = [];
      if (starts?.length === 1 && hit && !hit.path) {
        const dock = docksOf(state.world, hit).outputs[starts[0].port];
        docks.push({ ...dock, heading: dock.inward, lit: true });
      }
      const gantry = through(aimed()) ? aimed() : null;
      ghost = {
        buildings: [
          ...(hit && !hit.path ? [{ ...hit, colors: hit.cells?.map(() => 'green') ?? [] }] : []),
          ...(gantry ? [{ ...gantry, colors: gantry.cells.map(() => 'green') }] : []),
        ],
        belts: hit?.path ? [{ ...hit, shade: 'green' }] : [],
        colors: [],
        docks,
        marks: cursor == null ? [] : [{ cell: sender().fromCell, deck: sender().start, role: 'from' }],
        ...metreGhost(),
      };
      return;
    }
    const spec = endpoints();
    if (spec.from === spec.to && (spec.from != null || spec.fromCell === spec.toCell)) {
      ghost = {
        buildings: [],
        belts: hit?.path ? [{ ...hit, shade: 'green' }] : [],
        colors: [],
        docks: [],
        marks: [{ cell: spec.fromCell ?? cursor, deck: spec.start, role: 'from' }].filter(
          mark => mark.cell != null,
        ),
      };
      return;
    }
    const plan = route(state, spec);
    problem = plan.reason ?? null;
    const source = byId(spec.from);
    const docks = [];
    function light(b, which, index) {
      if (!b || b.path) return;
      const dock = docksOf(state.world, b)[which].find(
        d => d.cell === plan.path?.at(index) && (d.deck === plan.decks?.at(index) || b.kind === 'hub'),
      );
      if (dock) docks.push({ ...dock, heading: dock.inward, lit: true });
    }
    light(anchor.sink ? hit : source, 'outputs', 0);
    light(anchor.sink ? source : hit, 'inputs', -1);
    const buildings = [source, hit, gantryAt(spec.fromCell), gantryAt(spec.toCell)]
      .filter(obj => obj && !obj.path && !isFixed(obj.kind))
      .filter((obj, index, list) => list.findIndex(other => other.id === obj.id) === index)
      .map(obj => ({ ...obj, colors: obj.cells.map(() => 'green') }));
    const belts = [source, hit].filter(obj => obj?.path).map(obj => ({ ...obj, shade: 'green' }));
    const marks = [
      { cell: spec.fromCell ?? plan.path?.[0], deck: spec.start, role: anchor.sink ? 'to' : 'from' },
      { cell: spec.toCell ?? plan.path?.at(-1), deck: spec.end, role: anchor.sink ? 'from' : 'to' },
    ].filter(mark => mark.cell != null);
    if (!plan.path) {
      ghost = { buildings, belts, colors: [], docks, marks };
      return;
    }
    ghost = { kind: 'belt', ...spec, mk, ...plan, colors: [], docks, buildings, belts, marks };
  }

  function refresh(next = pick()) {
    if (page !== 'aim') return;
    look = next;
    // Keep the ghost facing the same way as it moves over a seam in the grid.
    if (next && cursor != null && next.cell !== cursor) {
      rotation = sameHeading(state.world, cursor, next.cell, rotation);
      if (bearing !== null) bearing = sameHeading(state.world, cursor, next.cell, bearing);
    }
    const id = (cursor = next?.cell ?? null);
    ghost = hit = problem = mouth = null;
    if (id != null) {
      hit = building();
      if (tool === 'belt') aimBelt();
      else if (moving !== null) {
        const obj = byId(moving);
        ghost = { ...placement(state, obj.kind, id, rotation, { deck: obj.deck, moving }), mk: obj.mk };
        if (obj.kind === 'trap' && state.world.biome[ghost.region] > obj.mk) ghost.colors.fill('red');
      } else if (BUILDINGS[tool]) {
        const height = INSERTABLE.includes(tool) ? (next.deck ?? deck) : deck;
        if (tool === 'ramp') {
          const line = beltAt(state.colony, id, deck) ?? beltAt(state.colony, id, deck + 1);
          const i = line?.path.indexOf(id) ?? -1;
          const nextCell = i >= 0 ? (line.path[i + 1] ?? line.path[i - 1]) : null;
          if (nextCell != null) rotation = cellRing(state.world, id).indexOf(nextCell);
        }
        ghost = { ...placement(state, tool, id, rotation, { deck: height }), mk };
        if (tool === 'trap' && state.world.biome[ghost.region] > mk) ghost.colors.fill('red');
      } else if (tool === 'paste') {
        ghost = previewLayout(state, player().blueprint, id, rotation);
      } else {
        if (!['move', 'copy', 'link'].includes(tool)) hit ??= aimed();
        if (hit && isFixed(hit.kind)) hit = null;
        selected =
          press?.start != null && press.start !== id
            ? inBox(state, press.start, id, press.forward, tool === 'remove' || tool === 'upgrade')
            : hit
              ? [hit]
              : [];
        if (tool === 'upgrade') selected = selected.filter(canUpgrade);
        if (selected.length) ghost = highlight(selected, SHADES[tool] ?? 'planned');
      }
    }
    if (ghost) ghost.links = plannedLinks();
    view().preview(ghost);
    describe();
    renderPrompts();
  }

  // The cables this building would have, to draw before it is paid for.
  function plannedLinks() {
    const kind = moving === null ? tool : byId(moving).kind;
    if (!BUILDINGS[kind] || cursor == null || ghost.colors.includes('red')) return null;
    const grade = moving === null ? mk : byId(moving).mk;
    const at = cellPoint(state.world, cursor);
    const links = linksAt(state.world, state.colony, kind, at, { mk: grade, moving });
    const here = { id: -1, kind, cell: cursor };
    return links.length ? links.map(({ b, metres, live }) => ({ a: here, b, metres, live })) : null;
  }

  // preview() schedules a mesh rebuild, so never resend an unchanged footprint.
  function frame() {
    if (panel.hidden || page !== 'aim') return;
    const next = pick();
    const moved = next?.cell !== look?.cell || next?.id !== look?.id || next?.deck !== look?.deck;
    // A building has several ports, and the eye can move between them on one cell.
    if (moved || (tool === 'belt' && mouthAimed(next)?.dock !== mouth?.dock)) refresh(next);
  }

  function status(text, color = '', cost = '') {
    if (note.textContent !== text) note.textContent = text;
    if (noteCost.textContent !== cost) noteCost.textContent = cost;
    panel.dataset.color = color;
  }

  function describe() {
    const carried = moving === null ? null : byId(moving);
    const kind = carried?.kind ?? tool;
    const rule = BUILDINGS[kind];
    const title =
      (rule ? `${rule.name} Mk.${carried?.mk ?? mk}` : LAYOUT[tool].name) +
      (canRaise()
        ? `, ${tool === 'ramp' ? `${deck} to ${deck + 1}` : (ghost?.deck ?? ghost?.end ?? deck)} m high`
        : '') +
      (canRotate() && tool !== 'belt' ? `, turned ${rotation * 60}°` : '');
    const heading = find('.b-note h3');
    if (heading.textContent !== title) heading.textContent = title;
    paint(find('.b-note i'), picture(kind));
    if (cursor == null) return status('The hammer does not reach that far. Look closer.');
    if (tool === 'upgrade') return describeUpgrade();
    if (tool === 'belt') return describeBelt();
    if (ghost && (rule || tool === 'paste')) {
      if (kind === 'trap' && state.world.biome[ghost.region] > (carried?.mk ?? mk))
        return status(`This dust needs a Mk.${state.world.biome[ghost.region]} trap.`, 'red');
      if (hit?.planned && hit !== carried)
        return status(`This ${nameOf(hit).toLowerCase()} is waiting for supplies.`, 'red');
      if (ghost.colors.includes('red')) return status('Something is in the way. Choose another spot.', 'red');
      if (ghost.colors.includes('yellow')) return status('Finish every region under it first.', 'yellow');
      const supply = powerNote(kind, carried?.mk ?? mk);
      if (carried) return status(`Ready to put down. ${supply || 'Scroll to rotate.'}`, 'green');
      if (tool === 'paste') {
        const cost = pasteCost(player().blueprint, ghost);
        return status(
          affordable(state.colony.hub, cost)
            ? `Ready to place ${player().blueprint.buildings.length} buildings.`
            : 'More supplies needed at the hub.',
          affordable(state.colony.hub, cost) ? 'green' : 'red',
          amounts(cost),
        );
      }
      const cost = costOf(tool, mk);
      return status(
        affordable(state.colony.hub, cost)
          ? ghost.splice
            ? 'Ready to join the belt.'
            : `Ready to build. ${supply}`.trim()
          : 'More supplies needed at the hub.',
        affordable(state.colony.hub, cost) ? 'green' : 'red',
        amounts(cost),
      );
    }
    if (press?.start != null && selected.length > 1)
      return status(`${selected.length} selected. Let go to finish.`, tool === 'remove' ? 'red' : 'green');
    if (tool === 'link') return describeLink();
    if (!hit)
      return status(tool === 'move' || tool === 'copy' ? 'Aim at a building.' : 'Aim at a building or belt.');
    status(`${LAYOUT[tool].verb} the ${nameOf(hit).toLowerCase()}.`, tool === 'remove' ? 'red' : 'green');
  }

  // Whether the ghost would be on a grid, said before it is paid for.
  function powerNote(kind, grade) {
    if (!usesPower({ kind, mk: grade })) return '';
    const links = ghost.links ?? [];
    const joins = kind === 'pylon' || kind === 'tower';
    if (!links.length)
      return joins
        ? 'Nothing is close enough to connect to.'
        : unlocked(state.colony, 'solar')
          ? 'No power reaches here yet. Add a pylon within 40 m.'
          : 'No power reaches here. Build within 60 m of Landfall, or unlock Solar power.';
    const nameIt = ({ b }) => (b.kind === 'hub' ? nameOf(b) : `the ${nameOf(b).toLowerCase()}`);
    const live = links.find(link => link.live);
    if (!live)
      return `Connects to ${nameIt(links[0])}${makesPower({ kind }) ? '.' : ', but nothing there makes power yet.'}`;
    if (!joins)
      return live.b.kind === 'hub' ? `${nameIt(live)} powers this spot.` : `Connects to ${nameIt(live)}.`;
    const more = links.length - 1;
    return `Connects to ${nameIt(live)}${more ? ` and ${more} more ${more === 1 ? 'grid' : 'grids'}` : ''}.`;
  }

  function describeUpgrade() {
    const many = press?.start != null && press.start !== cursor;
    if (!selected.length) {
      const obj = many ? null : aimed();
      if (!obj || isFixed(obj.kind)) return status('Aim at anything you have built.');
      return status(
        obj.mk >= (BUILDINGS[obj.kind].max ?? 5)
          ? `This ${nameOf(obj).toLowerCase()} is as good as it gets.`
          : `This ${nameOf(obj).toLowerCase()} is the best you can build for now.`,
      );
    }
    const cost = {};
    for (const obj of selected)
      for (const [item, n] of Object.entries(upgradeCost(obj))) cost[item] = (cost[item] || 0) + n;
    const [one] = selected;
    const ready = affordable(state.colony.hub, cost);
    const words =
      selected.length > 1
        ? `${selected.length} selected. Let go to upgrade them.`
        : `Upgrade this ${nameOf(one).toLowerCase()} from Mk.${one.mk} to Mk.${one.mk + 1}.`;
    status(ready ? words : 'More supplies needed at the hub.', ready ? 'green' : 'red', amounts(cost));
  }

  function describeLink() {
    const launcher = byId(linking);
    if (!launcher)
      return status(
        hit?.kind === 'launcher' ? 'Choose this launcher.' : 'Aim at a launcher.',
        hit?.kind === 'launcher' ? 'green' : '',
      );
    if (!hit || hit === launcher) return status('Now aim at a receiver, or a hopper Mk.3 or better.');
    const problem = linkProblem(state.world, launcher, hit);
    if (problem) return status(problem, 'red');
    status(
      `Send capsules ${Math.round(linkMetres(state.world, launcher, hit))} m to this ${nameOf(hit).toLowerCase()}.`,
      'green',
    );
  }

  // "splitter’s left output", for a building where it matters which.
  function portName(b, dock) {
    const { outputs } = docksOf(state.world, b);
    const index = outputs.indexOf(dock);
    const name = nameOf(b).toLowerCase();
    return b.kind !== 'hub' && outputs.length > 1 && index >= 0
      ? `${name}’s ${laneName(index).toLowerCase()} output`
      : name;
  }
  // "press, slot at 2 m, for photocells", for a machine that is particular.
  function inputName(b, height) {
    const { inputs } = docksOf(state.world, b);
    const name = nameOf(b).toLowerCase();
    const wanted = neededIn(b, height - 1);
    return `${name}${inputs.length > 1 && isMachine(b.kind) ? `, slot at ${height} m` : ''}${wanted ? `, for ${goods(wanted)}` : ''}`;
  }

  function describeBelt() {
    if (problem) return status(problem, 'red');
    const fromName = hit ? portName(hit, mouth?.dock) : 'the ground';
    if (anchor === null) {
      const click = beltClick(state, sender());
      if (click.sink)
        return status(`Bring goods to the ${fromName}. Click, then choose where they come from.`);
      return status(
        hit
          ? `Send goods from the ${fromName}.`
          : through(aimed())
            ? `Start on the ${nameOf(aimed()).toLowerCase()} at ${deck} m.`
            : 'Start on the ground, a building, or the end of a belt.',
      );
    }
    const source = byId(anchor.from);
    const startGantry = gantryAt(anchor.fromCell);
    const startName = source
      ? nameOf(source).toLowerCase()
      : startGantry
        ? nameOf(startGantry).toLowerCase()
        : 'the ground';
    if (!ghost?.path)
      return status(
        anchor.sink
          ? `Into the ${startName}. Aim at an output, the ground or the start of a belt.`
          : `From ${startName}. Aim at the ground, a building or the start of a belt.`,
      );
    const length = ghost.path.length;
    const cost = costOf('belt', mk, length);
    const endGantry = gantryAt(cursor);
    const target = !hit
      ? endGantry
        ? `to the ${nameOf(endGantry).toLowerCase()}`
        : 'to an open end'
      : hit.path
        ? 'to the belt'
        : `to the ${inputName(hit, ghost.decks.at(-1))}`;
    const ready = affordable(state.colony.hub, cost);
    const other = !hit
      ? endGantry
        ? nameOf(endGantry).toLowerCase()
        : 'an open end'
      : nameOf(hit).toLowerCase();
    const words = anchor.sink
      ? `${length} m from ${hit ? 'the ' : ''}${other} to the ${startName}.`
      : `${length} m from ${startName} ${target}.`;
    status(ready ? words : 'More supplies needed at the hub.', ready ? 'green' : 'red', amounts(cost));
  }

  function renderPrompts() {
    const verb =
      tool === 'belt'
        ? anchor === null
          ? 'Start belt'
          : 'Connect'
        : moving !== null
          ? 'Put down'
          : linking !== null
            ? 'Link'
            : (LAYOUT[tool]?.verb ?? 'Place');
    const rows = [[cap('leftClick'), verb, 'main']];
    const turnsBelt = tool === 'belt' && canRotate();
    if (turnsBelt) rows.push([cap('scroll') + cap('move'), 'Turn belt', 'rotate']);
    else if (canRotate()) rows.push([cap('scroll'), 'Rotate', 'rotate']);
    if (canRaise()) rows.push([cap('lower') + cap('higher'), `Height ${deck} m`, 'raise']);
    if (tool !== 'belt' && moving === null && canUse('belt')) rows.push([cap('belt'), 'Belt', 'belt']);
    if (BUILDINGS[tool] && maxMk() > BUILDINGS[tool].tier)
      rows.push([cap('gradeDown') + cap('gradeUp'), `Mk.${mk}`, 'grade']);
    if (moving === null)
      rows.push([cap('upgrade'), tool === 'upgrade' ? 'Stop upgrading' : 'Upgrade', 'upgrade']);
    if (moving === null && !turnsBelt) rows.push([cap('move'), 'Move/Rotate', 'move']);
    rows.push([cap('demolish'), tool === 'remove' ? 'Stop demolishing' : 'Demolish', 'remove']);
    if (anchor !== null || moving !== null || linking !== null)
      rows.push([cap('rightClick'), 'Cancel', 'cancel']);
    rows.push([cap('build'), 'Blueprints', 'toggle'], [cap('esc'), 'Done', 'close']);
    paint(prompts, rows.map(([key, text, action]) => button(`${key}${text}`, action)).join(''));
    find('.b-place').textContent = verb;
  }

  // The button goes round and round. The keys stop at each end.
  function grade(by = 0) {
    if (!BUILDINGS[tool]) return;
    setMk(tool, by ? mk + by : mk >= maxMk() ? BUILDINGS[tool].tier : mk + 1);
    feedback({ type: 'rotate' });
    refresh();
  }

  function pickUp(obj) {
    moving = obj.id;
    rotation = obj.rotation;
    refresh();
  }

  function moveTool() {
    const obj = building();
    start('move');
    if (obj && !isFixed(obj.kind)) pickUp(obj);
  }

  function beltTool() {
    if (!canUse('belt')) return message('Unlock hopper and belts first.');
    if (tool === 'belt') return;
    chosen = 'belt';
    start('belt');
  }

  // Demolish and Upgrade are switched on and off, and give back what was in hand before.
  const MODES = ['remove', 'upgrade'];
  function toggleMode(mode) {
    if (tool !== mode) return start(mode);
    if (!held) return close();
    if (!canUse(held)) return openMenu();
    start(held);
  }

  function copyAimed() {
    const obj = aimed();
    if (!obj || isFixed(obj.kind)) return;
    if (!obj.path) return run({ type: 'copy', ids: [obj.id] });
    chosen = 'belt';
    setMk('belt', obj.mk);
    start('belt');
  }

  // Press and release are separate so a belt can be drawn, or a group swept, in one hold.
  function begin(sweep) {
    if ((busy && tool !== 'upgrade') || page !== 'aim') return;
    frame();
    press = { ...press };
    if (tool === 'belt' && anchor === null && cursor != null) {
      if (problem) {
        press = undefined;
        feedback({ type: 'deny' });
        return message(problem);
      }
      const click = beltClick(state, sender());
      anchor = { ...sender(), sink: !!click.sink, ...(click.sink && { start: click.dock.deck }) };
      deck = anchor.start;
      press.sender = true;
      feedback({ type: 'beltStart' });
      refresh();
    } else if (sweep && ['remove', 'copy', 'upgrade'].includes(tool)) {
      press.start = cursor;
      press.forward = [...player().forward];
    }
  }

  function finish() {
    if (!press) return;
    frame();
    const { sender, start } = press;
    const group = start != null && start !== cursor && selected.length > 1;
    press = undefined;
    if (tool === 'upgrade') return upgradeAll([...selected]);
    if (busy || page !== 'aim' || cursor == null) return;
    if (sender && !ghost?.path) return;
    if (tool === 'belt') return connect();
    if (moving !== null || BUILDINGS[tool] || tool === 'paste') return place();
    if (!selected.length) return refresh();
    if (tool === 'move') return pickUp(hit);
    if (tool === 'link') return pickLink();
    const ids = selected.map(obj => obj.id);
    if (tool === 'copy') return run({ type: 'copy', ids });
    if (group) return openSheet({ kind: 'confirm', cmd: { type: 'remove', ids } });
    run({ type: 'remove', ids });
  }

  // Nothing waits for the last click to be answered, so a row of machines goes as fast as
  // it can be clicked. The simulation still checks and charges for every one.
  function upgradeAll(list) {
    if (page !== 'aim' || cursor == null) return;
    if (!list.length || panel.dataset.color !== 'green') {
      feedback({ type: 'deny' });
      return message(note.textContent);
    }
    Promise.all(list.map(obj => send({ type: 'upgrade', target: obj.id }))).catch(error => {
      feedback({ type: 'deny' });
      message(error.message);
    });
    refresh();
  }

  function connect() {
    if (!anchor || !ghost?.path) {
      feedback({ type: 'deny' });
      return message(problem ?? 'Aim at the ground, a building, or the start or end of a belt.');
    }
    if (panel.dataset.color !== 'green') {
      feedback({ type: 'deny' });
      return message(note.textContent);
    }
    const cmd = { type: 'route', ...endpoints(), mk, filter: null };
    if (byId(ghost.from)?.kind === 'hub') return openSheet({ kind: 'cargo', cmd });
    run(cmd);
  }

  function pickLink() {
    if (linking === null && hit?.kind === 'launcher') {
      linking = hit.id;
      feedback({ type: 'beltStart' });
      return refresh();
    }
    if (linking === null || !catches(hit)) {
      feedback({ type: 'deny' });
      return message(
        linking === null ? 'Aim at a launcher.' : 'Aim at a receiver, or a hopper Mk.3 or better.',
      );
    }
    run({ type: 'link', target: linking, to: hit.id });
  }

  function place() {
    if (panel.dataset.color !== 'green') {
      feedback({ type: 'deny' });
      return message(note.textContent);
    }
    if (moving !== null) return run({ type: 'move', target: moving, cell: cursor, rotation });
    if (tool === 'paste') return run({ type: 'paste', cell: cursor, rotation });
    run({
      type: 'build',
      kind: tool,
      mk,
      cell: cursor,
      rotation,
      ...(canRaise() && { deck: ghost.deck ?? deck }),
    });
  }

  async function run(cmd) {
    if (busy) return;
    busy = true;
    try {
      await send(cmd);
      if (panel.hidden) return;
      if (cmd.type === 'copy') return start('paste');
      drop();
      if (page === 'sheet') aim();
      else refresh();
    } catch (error) {
      feedback({ type: 'deny' });
      message(error.message);
    } finally {
      busy = false;
    }
  }

  /* Sheets: a belt's cargo, or a large demolition */

  function openSheet(next) {
    sheet = next;
    view().preview(null);
    show('sheet');
    renderSheet();
    sheetBody.querySelector('button, select')?.focus();
  }

  function closeSheet() {
    drop();
    aim();
  }

  function renderSheet() {
    const title = find('.b-sheet h2');
    if (sheet.kind === 'cargo') {
      title.textContent = 'Belt cargo';
      return paint(
        sheetBody,
        `<label>Send<select data-cargo>${cargo('red')}</select></label>${button('Connect', 'confirm')}`,
      );
    }
    if (sheet.kind === 'confirm') {
      title.textContent = 'Demolish';
      return paint(
        sheetBody,
        `<p>Demolish ${sheet.cmd.ids.length} pieces and any belts joined to them? You’ll get all the materials back.
          Anything that won’t fit in your backpack stays here in a package.</p>${button('Demolish', 'confirm', 'danger')}`,
      );
    }
  }

  /* Input */

  const actions = {
    start: () => start(),
    toggle() {
      if (page === 'aim') return openMenu();
      if (tool && canUse(tool)) return aim();
      close();
    },
    close: () => close(),
    back: closeSheet,
    cancel,
    lower: () => changeMk(-1),
    higher: () => changeMk(1),
    rotate: () => turn(1),
    grade: () => grade(),
    move: moveTool,
    remove: () => toggleMode('remove'),
    upgrade: () => toggleMode('upgrade'),
    belt: beltTool,
    raise: () => (deck >= (tool === 'ramp' ? DECKS - 1 : DECKS) ? raise(1 - deck) : raise(1)),
    confirm() {
      const { cmd } = sheet;
      if (cmd.type === 'route') cmd.filter = find('[data-cargo]').value || null;
      run(cmd);
    },
  };
  function changeMk(by) {
    setMk(chosen, mk + by);
    renderAbout();
  }

  panel.onclick = event => {
    const node = event.target.closest('button');
    if (!node || node.disabled || busy) return;
    const { card, tab: nextTab, action } = node.dataset;
    if (nextTab) {
      tab = nextTab;
      chosen = null;
      const first = tab === 'Layout' ? 'move' : catalogue().find(kind => BUILDINGS[kind].category === tab);
      cards.scrollTop = 0;
      return choose(first);
    }
    if (card) {
      choose(card);
      if (event.detail === 2) start();
      return;
    }
    if (action === 'main') {
      // Pointers use press and release below. This is Enter or a screen reader.
      if (event.detail) return;
      begin(false);
      return finish();
    }
    actions[action]?.();
    if (page === 'aim' && !panel.hidden) ground.focus({ preventScroll: true });
  };
  panel.addEventListener('pointerdown', event => {
    const main = event.target.closest('[data-action=main]');
    if (!main || event.button !== 0) return;
    main.setPointerCapture(event.pointerId);
    press = {};
    begin(true);
  });
  panel.addEventListener('pointerup', event => {
    if (event.target.closest('[data-action=main]')) finish();
  });
  panel.addEventListener('contextmenu', event => event.preventDefault());

  ground.addEventListener('pointerdown', event => {
    if (panel.hidden || page !== 'aim') return;
    if (event.button === 1 || event.button === 2) {
      event.preventDefault();
      return event.button === 1 ? copyAimed() : cancel();
    }
    // A finger on the ground looks around. The Place button does the work.
    if (event.button !== 0 || event.pointerType === 'touch') return;
    press = { x: event.clientX, y: event.clientY };
    begin(controls().locked());
  });
  ground.addEventListener('pointermove', event => {
    if (!press || press.x === undefined || controls().locked()) return;
    if (Math.hypot(event.clientX - press.x, event.clientY - press.y) > 5) press.drag = true;
  });
  ground.addEventListener('pointerup', event => {
    if (!press || event.button !== 0) return;
    // Without a captured mouse a drag turns the view, so only a still click counts.
    if (press.drag && !press.sender) press = undefined;
    else finish();
  });
  for (const node of [ground, panel])
    node.addEventListener('pointercancel', () => {
      press = undefined;
    });
  // Stop middle click from starting the browser's scroll mode.
  ground.addEventListener('mousedown', event => {
    if (event.button === 1 && !panel.hidden) event.preventDefault();
  });

  function aimKey(code) {
    if (WALKING.some(action => settings.keys[action] === code)) return false;
    if (code === BUILD_KEYS.demolish) toggleMode('remove');
    else if (code === BUILD_KEYS.upgrade) toggleMode('upgrade');
    else if (code === BUILD_KEYS.move) {
      // R turns a belt being laid. Looking at a building, it still picks that up.
      if (canTurnBelt()) turnBelt(1);
      else moveTool();
    } else if (code === BUILD_KEYS.gradeDown) grade(-1);
    else if (code === BUILD_KEYS.gradeUp) grade(1);
    else if (code === BUILD_KEYS.belt) beltTool();
    else if (code === BUILD_KEYS.lower) raise(-1);
    else if (code === BUILD_KEYS.higher) raise(1);
    else if (code === BUILD_KEYS.rotateLeft && canRotate()) turn(-1);
    else if (code === BUILD_KEYS.rotateRight && canRotate()) turn(1);
    else return false;
    return true;
  }

  function menuKey(event) {
    const { code, target } = event;
    if (code.startsWith('Arrow')) {
      moveFocus(panel, code);
      const { card } = document.activeElement.dataset;
      if (card) choose(card);
      return true;
    }
    if (code !== 'Enter' || (target.tagName === 'BUTTON' && !target.dataset.card)) return false;
    start(target.dataset.card ?? chosen);
    return true;
  }

  // Runs before the same key can reach a ground action.
  function onKey(event) {
    if (panel.hidden || event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return;
    const { code, target } = event;
    const { keys } = settings;
    const digit = /^Digit([1-9])$/.exec(code);
    let used = true;
    if (code === 'Escape') {
      if (!event.repeat) {
        if (page === 'aim') {
          controls().keep();
          close();
        } else close('blueprints');
      }
    } else if (target.matches?.('select')) return;
    else if (event.repeat) used = code === keys.inventory || code === keys.build;
    else if (page === 'sheet') {
      if (code.startsWith('Arrow')) moveFocus(find('.b-sheet'), code);
      else if (code === keys.build) closeSheet();
      else used = code === keys.inventory;
    } else if (code === keys.build) actions.toggle();
    else if (code === keys.inventory) openBag();
    else if (digit) select(Number(digit[1]) - 1);
    else if (page === 'menu') used = menuKey(event);
    else if (code === 'Enter' && target.tagName !== 'BUTTON') {
      press = {};
      begin(false);
      finish();
    } else used = aimKey(code);
    if (used) event.preventDefault();
  }
  window.addEventListener('keydown', onKey, true);

  return {
    // The building under the hammer, while it is aiming.
    get looking() {
      if (panel.hidden || page !== 'aim') return null;
      return look?.id ?? linking ?? moving;
    },
    show(next, job) {
      state = next;
      version = state.colony.layoutVersion;
      if (job === 'belt' && !canUse('belt')) {
        message('Unlock hopper and belts first.');
        return false;
      }
      panel.hidden = false;
      tool = held = null;
      if (!canUse(chosen)) choose(canUse('belt') ? 'belt' : 'hopper');
      view().hammer(true);
      if (job === 'belt') beltTool();
      else if (job === 'remove' || job === 'upgrade') start(job);
      else if (job === 'move') moveTool();
      else openMenu();
      return true;
    },
    hide() {
      panel.hidden = true;
      drop();
      delete document.body.dataset.build;
      if (panel.contains(document.activeElement)) document.activeElement.blur();
      view().hammer(false);
      view().preview(null);
    },
    frame,
    update(next) {
      state = next;
      if (page === 'menu') return renderAbout();
      const changed = version !== state.colony.layoutVersion;
      version = state.colony.layoutVersion;
      if (page === 'sheet') return;
      if (changed) {
        if (anchor?.from != null && !byId(anchor.from)) anchor = null;
        if (moving !== null && !byId(moving)) moving = null;
        if (linking !== null && !byId(linking)) linking = null;
        return refresh();
      }
      describe();
    },
  };
}
