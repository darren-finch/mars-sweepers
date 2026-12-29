import { BELT_SECTION, buildCost, BUILDINGS, DECKS, ITEMS, RECIPES } from '../data/factory.js';
import { BUILD_KEYS } from '../data/interface.js';
import { LANDING } from '../data/landing.js';
import { ADVANCEMENTS } from '../data/progression.js';
import { buildingPicture } from '../render/factory.js';
import {
  affordable,
  costOf,
  docksOf,
  JUNCTIONS,
  pasted,
  placement,
  route,
  unlocked,
  upgradeCost,
} from '../sim/layout.js';
import { cellPoint, sameHeading } from '../world/lattice.js';
import { cross, dot, mix, unit } from '../world/surface.js';
import { icon } from './icons.js';
import { moveFocus } from './inventory.js';
import { controlText, keyName, settings } from './settings.js';

// Tools for what is already on the ground. They share the window with the blueprints.
const LAYOUT = {
  inspect: {
    name: 'Inspect',
    verb: 'Inspect',
    description: 'Check a building, choose what it makes or see where its belts go.',
    art: '<circle cx="27" cy="27" r="15"/><path d="M38 38l15 15"/>',
  },
  move: {
    name: 'Move',
    verb: 'Pick up',
    description:
      'Pick up a building and put it down somewhere else. It keeps its goods, and its belts follow.',
    art: '<path d="M32 8v48M8 32h48M24 16l8-8 8 8M24 48l8 8 8-8M16 24l-8 8 8 8M48 24l8 8-8 8"/>',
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
const catalogue = Object.keys(BUILDINGS).filter(kind => kind !== 'hub' && kind !== 'rocket');
const tabs = [...new Set(catalogue.map(kind => BUILDINGS[kind].category)), 'Layout'];
const unlocks = new Map(ADVANCEMENTS.flat().map(row => [row.key, row.name]));
const WALKING = ['forward', 'back', 'left', 'right', 'run', 'jump'];

const drawing = id =>
  `<svg viewBox="0 0 64 64" aria-hidden="true" fill="none" stroke="#b4481f" stroke-width="5"
    stroke-linecap="round" stroke-linejoin="round">${LAYOUT[id].art}</svg>`;
const picture = id => (LAYOUT[id] ? drawing(id) : `<img alt="" src="${buildingPicture(id)}">`);
const nameOf = obj => (obj.kind === 'hub' ? 'Landfall' : BUILDINGS[obj.kind].name);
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
  const found = state.colony.buildings.filter(b => b.kind !== 'hub' && b.cells.some(inside));
  if (withBelts) found.push(...state.colony.belts.filter(b => b.path.some(inside)));
  return found;
}

// Tint things that already exist, using the same ghosts as a new placement.
function highlight(objects, shade) {
  return {
    buildings: objects
      .filter(obj => obj.cells && obj.kind !== 'hub')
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
    const spot = placement(projected, b.kind, place.cell, place.rotation, { deck: b.deck });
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
        ${button('<kbd></kbd><span></span>', 'toggle', 'quiet')}
        ${button('<kbd>Esc</kbd>Stop building', 'close', 'quiet')}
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
    previous = null;
  let mk = 1,
    rotation = 0,
    deck = 1; // The height belts are laid at, in metres.
  let cursor, look, hit, ghost, press, sheet, problem;
  let anchor = null, // The building a new belt starts from.
    moving = null; // The building being carried to a new spot.
  let selected = [];
  let busy = false;

  const player = () => state.players[0];
  const maxMk = () => state.colony.level + 1;
  const byId = id =>
    state.colony.buildings.find(b => b.id === id) ?? state.colony.belts.find(b => b.id === id);
  const canUse = kind =>
    LAYOUT[kind] ? kind !== 'paste' || !!player().blueprint : unlocked(state.colony, kind);
  // Belts, ramps and junctions can sit at any of the four heights.
  const canRaise = () => moving === null && (tool === 'belt' || tool === 'ramp' || JUNCTIONS.includes(tool));
  const canRotate = () => tool === 'paste' || moving !== null || (!!BUILDINGS[tool] && tool !== 'belt');
  const canUpgrade = obj => !!obj && obj.kind !== 'hub' && !obj.planned && obj.mk < maxMk();
  const isTouch = () => document.body.classList.contains('touch');
  const mouse = () => matchMedia('(pointer: fine)').matches && !isTouch();
  const pick = () => view().pick(state.colony);
  const amounts = cost =>
    Object.entries(cost)
      .map(([item, n]) => `${ITEMS[item]}: ${Math.floor(state.colony.hub[item] || 0)} of ${n}`)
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
      tab === 'Layout' ? Object.keys(LAYOUT) : catalogue.filter(kind => BUILDINGS[kind].category === tab);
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
      if (maxMk() > rule.tier)
        html += `<div class="b-mk">${button('−', 'lower', 'quiet')}<b>Mk.${mk}</b>${button('+', 'higher', 'quiet')}</div>`;
      html += `<p>${controlText(rule.description)}</p><dl>
        <dt>Size</dt><dd>${rule.size} m across</dd>
        <dt>Power</dt><dd>${rule.power}</dd></dl>`;
      if (!ready)
        html += `<p class="b-locked">${
          rule.tier > maxMk()
            ? 'Raise your colony level'
            : `Unlock ${unlocks.get(rule.advancement)} in Colony`
        } to build this.</p>`;
    } else {
      html += `<p>${LAYOUT[chosen].description}</p>`;
      if (!ready) html += '<p class="b-locked">Copy something first.</p>';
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
    start.textContent = !rule
      ? 'Use'
      : !ready
        ? 'Locked'
        : affordable(state.colony.hub, cost)
          ? 'Build'
          : 'Plan';
  }

  function choose(kind) {
    if (kind !== chosen) mk = BUILDINGS[kind]?.tier ?? 1;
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
      onUnlock: aiming ? () => close(false) : undefined,
      onWheel: aiming ? turn : undefined,
      liftBrushes: player().vehicle != null,
    });
  }

  function openMenu() {
    drop();
    view().preview(null);
    show('menu');
    find('[data-action=toggle] kbd').textContent = keyName(settings.keys.build);
    find('[data-action=toggle] span').textContent = tool ? 'Back to placing' : 'Close';
    tab = BUILDINGS[chosen]?.category ?? 'Layout';
    renderMenu();
    cards.querySelector('[aria-pressed=true]')?.focus();
  }

  /* Placing */

  function drop() {
    anchor = moving = null;
    selected = [];
    press = undefined;
  }

  function start(kind = chosen) {
    if (!canUse(kind)) return;
    if (tool !== kind) previous = tool;
    drop();
    if (kind !== tool) rotation = 0;
    tool = kind;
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

  function turn(sign) {
    if (!canRotate()) return cycle(sign);
    rotation = (rotation + sign + 6) % 6;
    feedback({ type: 'rotate' });
    refresh();
  }

  function cancel() {
    if (anchor === null && moving === null && !press) return openMenu();
    drop();
    refresh();
  }

  const aimed = () => (look?.id == null ? null : (byId(look.id) ?? null));
  const building = () => {
    const obj = aimed();
    return obj && !obj.path ? obj : null;
  };

  // Aiming anywhere on a building that takes belts sends the belt to it.
  function aimBelt() {
    if (hit && ['bridge', 'ramp'].includes(hit.kind)) hit = null;
    if (anchor === null) return;
    const target = hit && hit.id !== anchor ? { to: hit.id } : { cell: cursor };
    if (hit?.id === anchor) return;
    const plan = route(state, { from: anchor, deck, ...target });
    problem = plan.reason ?? null;
    const lit = target.to ? dockAt(hit, plan) : [];
    if (plan.path) ghost = { kind: 'belt', from: anchor, to: hit?.id, mk, ...plan, colors: [], docks: lit };
    else if (lit.length) ghost = { buildings: [], belts: [], docks: lit, colors: [] };
  }
  // Show every slot at the back of a machine, and light the one this belt fills.
  function dockAt(b, { path, slot }) {
    if (b.kind === 'hub') return [];
    const cell = path?.at(-1);
    return docksOf(state.world, b).inputs.map(d => ({
      cell: d.cell,
      heading: d.inward,
      deck: d.deck,
      lit: !!path && d.cell === cell && d.slot === slot,
    }));
  }

  function refresh(next = pick()) {
    if (page !== 'aim') return;
    look = next;
    // Keep the ghost facing the same way as it moves over a seam in the grid.
    if (next && cursor != null && next.cell !== cursor)
      rotation = sameHeading(state.world, cursor, next.cell, rotation);
    const id = (cursor = next?.cell ?? null);
    ghost = hit = problem = null;
    if (id != null) {
      hit = building();
      if (tool === 'belt') aimBelt();
      else if (moving !== null) {
        const obj = byId(moving);
        ghost = { ...placement(state, obj.kind, id, rotation, { deck: obj.deck, moving }), mk: obj.mk };
        if (obj.kind === 'trap' && state.world.biome[ghost.region] > obj.mk) ghost.colors.fill('red');
      } else if (BUILDINGS[tool]) {
        ghost = { ...placement(state, tool, id, rotation, { deck }), mk };
        if (tool === 'trap' && state.world.biome[ghost.region] > mk) ghost.colors.fill('red');
      } else if (tool === 'paste') {
        ghost = previewLayout(state, player().blueprint, id, rotation);
      } else {
        if (tool !== 'move' && tool !== 'copy') hit ??= aimed();
        if (tool !== 'inspect' && hit?.kind === 'hub') hit = null;
        selected =
          press?.start != null && press.start !== id
            ? inBox(state, press.start, id, press.forward, tool === 'remove')
            : hit
              ? [hit]
              : [];
        if (selected.length) ghost = highlight(selected, tool === 'remove' ? 'red' : 'planned');
      }
    }
    view().preview(ghost);
    describe();
    renderPrompts();
  }

  // preview() schedules a mesh rebuild, so never resend an unchanged footprint.
  function frame() {
    if (panel.hidden || page !== 'aim') return;
    const next = pick();
    if (next?.cell !== look?.cell || next?.id !== look?.id) refresh(next);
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
      (canRaise() ? `, ${tool === 'ramp' ? `${deck} to ${deck + 1}` : deck} m high` : '') +
      (canRotate() ? `, turned ${rotation * 60}°` : '');
    const heading = find('.b-note h3');
    if (heading.textContent !== title) heading.textContent = title;
    paint(find('.b-note i'), picture(kind));
    if (cursor == null) return status('Look down to aim at the ground.');
    if (tool === 'belt') return describeBelt();
    if (ghost && (rule || tool === 'paste')) {
      if (kind === 'trap' && state.world.biome[ghost.region] > (carried?.mk ?? mk))
        return status(`This dust needs a Mk.${state.world.biome[ghost.region]} trap.`, 'red');
      if (hit?.planned && hit !== carried)
        return status(`This ${nameOf(hit).toLowerCase()} is waiting for supplies.`, 'red');
      if (ghost.colors.includes('red')) return status('Something is in the way. Choose another spot.', 'red');
      if (ghost.colors.includes('yellow')) return status('Finish every region under it first.', 'yellow');
      if (carried) return status('Ready to put down.', 'green');
      if (tool === 'paste')
        return status(`Ready to place ${player().blueprint.buildings.length} buildings.`, 'green');
      const cost = costOf(tool, mk);
      return status(
        affordable(state.colony.hub, cost)
          ? 'Ready to build.'
          : 'Plan it now. It gets built when supplies arrive.',
        'green',
        amounts(cost),
      );
    }
    if (press?.start != null && selected.length > 1)
      return status(`${selected.length} selected. Let go to finish.`, tool === 'remove' ? 'red' : 'green');
    if (!hit)
      return status(tool === 'move' || tool === 'copy' ? 'Aim at a building.' : 'Aim at a building or belt.');
    status(`${LAYOUT[tool].verb} the ${nameOf(hit).toLowerCase()}.`, tool === 'remove' ? 'red' : 'green');
  }

  function describeBelt() {
    if (anchor === null)
      return status(
        hit
          ? `Send goods from the ${nameOf(hit).toLowerCase()}.`
          : 'Aim at the building that sends the goods.',
      );
    const source = byId(anchor);
    if (!ghost?.path) return status(problem ?? 'Aim where the belt should go.', problem ? 'red' : '');
    const length = ghost.path.length;
    const cost = costOf('belt', mk, length);
    if (!ghost.to)
      return status(`${length} m so far. Aim at the building that receives the goods.`, '', amounts(cost));
    const planned = source.planned || hit.planned || !affordable(state.colony.hub, cost);
    status(
      `${length} m to the ${nameOf(hit).toLowerCase()}, slot at ${ghost.decks.at(-1)} m.${planned ? ' It gets built when supplies arrive.' : ''}`,
      'green',
      amounts(cost),
    );
  }

  function renderPrompts() {
    const verb =
      tool === 'belt'
        ? anchor === null
          ? 'Start belt'
          : 'Connect'
        : moving !== null
          ? 'Put down'
          : (LAYOUT[tool]?.verb ?? 'Place');
    const rows = [['Left click', verb, 'main']];
    if (canRotate()) rows.push(['Scroll', 'Rotate', 'rotate']);
    if (canRaise())
      rows.push([`${keyName(BUILD_KEYS.lower)} ${keyName(BUILD_KEYS.higher)}`, `Height ${deck} m`, 'raise']);
    if (tool !== 'belt' && moving === null && canUse('belt'))
      rows.push([keyName(BUILD_KEYS.belt), 'Belt', 'belt']);
    if (upgradeTarget()) rows.push([keyName(BUILD_KEYS.grade), 'Upgrade', 'grade']);
    else if (BUILDINGS[tool] && maxMk() > BUILDINGS[tool].tier)
      rows.push([keyName(BUILD_KEYS.grade), `Mk.${mk}`, 'grade']);
    if (moving === null) rows.push([keyName(BUILD_KEYS.move), 'Move', 'move']);
    rows.push([keyName(BUILD_KEYS.demolish), tool === 'remove' ? 'Stop demolishing' : 'Demolish', 'remove']);
    if (anchor !== null || moving !== null) rows.push(['Right click', 'Cancel', 'cancel']);
    rows.push([keyName(settings.keys.build), 'Blueprints', 'toggle'], ['Esc', 'Done', 'close']);
    paint(prompts, rows.map(([key, text, action]) => button(`<kbd>${key}</kbd>${text}`, action)).join(''));
    find('.b-place').textContent = verb;
  }

  // T upgrades what is under the reticle, unless a blueprint is about to be placed there.
  function upgradeTarget() {
    if (moving !== null || tool === 'paste' || (BUILDINGS[tool] && tool !== 'belt')) return null;
    const obj = tool === 'belt' && (anchor !== null || hit) ? null : aimed();
    return canUpgrade(obj) ? obj : null;
  }

  function grade() {
    const target = upgradeTarget();
    if (target) return run({ type: 'upgrade', target: target.id });
    if (!BUILDINGS[tool]) return;
    mk = mk >= maxMk() ? BUILDINGS[tool].tier : mk + 1;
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
    if (obj && obj.kind !== 'hub') pickUp(obj);
  }

  function beltTool() {
    if (!canUse('belt')) return message('Unlock hopper and belts first.');
    if (tool === 'belt') return;
    if (chosen !== 'belt') mk = BUILDINGS.belt.tier;
    chosen = 'belt';
    start('belt');
  }

  function demolishTool() {
    if (tool !== 'remove') return start('remove');
    const back = previous && previous !== 'remove' && canUse(previous) ? previous : null;
    if (!back) return openMenu();
    start(back);
  }

  function copyAimed() {
    const obj = aimed();
    if (!obj || obj.kind === 'hub') return;
    if (!obj.path) return run({ type: 'copy', ids: [obj.id] });
    chosen = 'belt';
    mk = obj.mk;
    start('belt');
  }

  // Press and release are separate so a belt can be drawn, or a group swept, in one hold.
  function begin(sweep) {
    if (busy || page !== 'aim') return;
    frame();
    press = { ...press };
    if (tool === 'belt' && anchor === null && hit) {
      anchor = hit.id;
      press.sender = true;
      refresh();
    } else if (sweep && (tool === 'remove' || tool === 'copy')) {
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
    if (busy || page !== 'aim' || cursor == null) return;
    if (sender && !ghost?.to) return;
    if (tool === 'belt') return connect();
    if (moving !== null || BUILDINGS[tool] || tool === 'paste') return place();
    if (!selected.length) return refresh();
    if (tool === 'inspect') return openSheet({ kind: 'site', id: hit.id });
    if (tool === 'move') return pickUp(hit);
    const ids = selected.map(obj => obj.id);
    if (tool === 'copy') return run({ type: 'copy', ids });
    if (group) return openSheet({ kind: 'confirm', cmd: { type: 'remove', ids } });
    run({ type: 'remove', ids });
  }

  function connect() {
    if (hit?.id === anchor) return;
    if (!ghost?.to) {
      feedback({ type: 'deny' });
      return message(problem ?? 'Finish the belt at a building.');
    }
    const cmd = { type: 'route', from: anchor, to: hit.id, mk, deck, filter: null };
    if (byId(anchor).kind === 'hub') return openSheet({ kind: 'cargo', cmd });
    run(cmd);
  }

  function place() {
    if (panel.dataset.color !== 'green') {
      feedback({ type: 'deny' });
      return message(note.textContent);
    }
    if (moving !== null) return run({ type: 'move', target: moving, cell: cursor, rotation });
    if (tool === 'paste') return run({ type: 'paste', cell: cursor, rotation });
    run({ type: 'build', kind: tool, mk, cell: cursor, rotation, ...(canRaise() && { deck }) });
  }

  async function run(cmd) {
    if (busy) return;
    busy = true;
    try {
      await send(cmd);
      if (panel.hidden) return;
      if (page === 'sheet' && (cmd.type === 'configure' || cmd.type === 'upgrade')) return renderSheet();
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

  /* Sheets: a belt's cargo, a large demolition, or a building's settings */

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
    const obj = byId(sheet.id);
    if (!obj) return closeSheet();
    title.textContent = `${nameOf(obj)}${obj.kind === 'hub' ? '' : ` Mk.${obj.mk}`}`;
    paint(sheetBody, siteHtml(obj));
  }

  function siteHtml(obj) {
    const { kind, recipe, id } = obj;
    const belt = !!obj.path;
    let html = `<p>${controlText(BUILDINGS[kind].description)}</p>`;
    if (obj.planned) html += `<p>This is waiting for supplies. ${amounts(obj.cost)}.</p>`;
    const recipes = Object.entries(RECIPES)
      .filter(([, r]) => kind === 'reclaimer' || (r.machine === kind && r.tier <= obj.mk))
      .map(([key]) => [key, ITEMS[key]]);
    if (recipes.length) {
      html += `<label>Recipe<select data-field="recipe">${options([['auto', 'Auto'], ...recipes], recipe)}</select></label>`;
      if (kind !== 'reclaimer')
        for (const [item, name] of recipes) {
          const rule = RECIPES[item];
          const inputs = Object.entries(rule.inputs).map(([key, n]) => `${n} ${ITEMS[key]}`);
          html += `<p>${inputs.join(' + ')} → ${rule.amount} ${name}</p>`;
        }
    }
    if (belt || ['filter', 'unloader'].includes(kind))
      html += `<label>Item<select data-field="filter">${cargo(obj.filter, belt)}</select></label>`;
    if (kind === 'silo') {
      const modes = [
        ['pass', 'Pass through'],
        ['fill', 'Fill first'],
      ];
      html += `<label>Storage<select data-field="mode">${options(modes, obj.mode)}</select></label>`;
    }
    if (kind !== 'hub') {
      if (canUpgrade(obj))
        html += `<p>${amounts(upgradeCost(obj))}</p>${button(belt ? 'Upgrade whole line' : 'Upgrade', 'upgrade')}`;
      html += '<div class="b-row">';
      if (!belt) html += button('Move', 'moveSite', 'quiet') + button('Copy', 'copySite', 'quiet');
      html += `${button('Demolish', 'removeSite', 'quiet')}</div>`;
    }
    const lines = belt ? [] : state.colony.belts.filter(line => line.from === id || line.to === id);
    if (lines.length) html += '<h3>Connected belts</h3>';
    for (const line of lines) {
      const out = line.from === id;
      const other = byId(out ? line.to : line.from);
      html += button(
        `${out ? 'To' : 'From'} ${nameOf(other)}: ${ITEMS[line.filter] || 'any item'}`,
        `line:${line.id}`,
        'quiet',
      );
    }
    return html;
  }

  sheetBody.onchange = ({ target }) => {
    if (target.dataset.field)
      run({ type: 'configure', target: sheet.id, [target.dataset.field]: target.value || null });
  };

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
    grade,
    move: moveTool,
    remove: demolishTool,
    belt: beltTool,
    raise: () => (deck >= (tool === 'ramp' ? DECKS - 1 : DECKS) ? raise(1 - deck) : raise(1)),
    confirm() {
      const { cmd } = sheet;
      if (cmd.type === 'route') cmd.filter = find('[data-cargo]').value || null;
      run(cmd);
    },
    upgrade: () => run({ type: 'upgrade', target: sheet.id }),
    removeSite: () => run({ type: 'remove', ids: [sheet.id] }),
    copySite: () => run({ type: 'copy', ids: [sheet.id] }),
    moveSite() {
      const obj = byId(sheet.id);
      start('move');
      pickUp(obj);
    },
  };
  function changeMk(by) {
    mk = Math.max(BUILDINGS[chosen].tier, Math.min(maxMk(), mk + by));
    renderAbout();
  }

  panel.onclick = event => {
    const node = event.target.closest('button');
    if (!node || node.disabled || busy) return;
    const { card, tab: nextTab, action } = node.dataset;
    if (nextTab) {
      tab = nextTab;
      chosen = null;
      const first = tab === 'Layout' ? 'inspect' : catalogue.find(kind => BUILDINGS[kind].category === tab);
      cards.scrollTop = 0;
      return choose(first);
    }
    if (card) {
      choose(card);
      if (event.detail === 2) start();
      return;
    }
    if (action?.startsWith('line:')) return openSheet({ kind: 'site', id: Number(action.slice(5)) });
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
    if (code === BUILD_KEYS.demolish) demolishTool();
    else if (code === BUILD_KEYS.move) moveTool();
    else if (code === BUILD_KEYS.grade) grade();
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
      if (!event.repeat) page === 'sheet' ? closeSheet() : close(false);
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
    show(next) {
      state = next;
      version = state.colony.layoutVersion;
      panel.hidden = false;
      tool = previous = null;
      if (!canUse(chosen)) choose(canUse('belt') ? 'belt' : 'hopper');
      view().hammer(true);
      openMenu();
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
      if (page === 'sheet') {
        if (changed && sheet.kind === 'site' && !busy) renderSheet();
        return;
      }
      if (changed) {
        if (anchor !== null && !byId(anchor)) anchor = null;
        if (moving !== null && !byId(moving)) moving = null;
        return refresh();
      }
      // A brush or a storm may have changed the dust under the ghost.
      const dusty = (ghost?.regions ?? []).some(id => state.world.remaining[id]);
      if (ghost?.regions && !ghost.colors.includes('red') && ghost.colors.includes('yellow') !== dusty)
        refresh();
      else describe();
    },
  };
}
