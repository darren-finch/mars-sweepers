import { BUILDINGS, ITEMS, RECIPES } from '../data/factory.js';
import { LANDING } from '../data/landing.js';
import { ADVANCEMENTS } from '../data/progression.js';
import { buildingPicture } from '../render/factory.js';
import { affordable, costOf, frameAt, placement, route, unlocked, upgradeCost } from '../sim/layout.js';
import { controlText, keyName, settings } from './settings.js';

const tools = { inspect: 'Inspect', copy: 'Copy', paste: 'Paste', remove: 'Demolish' };
const catalogue = Object.keys(BUILDINGS).filter(k => k !== 'hub' && k !== 'rocket');
const unlocks = new Map(ADVANCEMENTS.flat().map(row => [row.key, row.name]));
const button = (label, action) => `<button data-action="${action}">${label}</button>`;
const options = (entries, value) =>
  entries
    .map(([k, text]) => `<option value="${k}" ${k === value ? 'selected' : ''}>${text}</option>`)
    .join('');
const cargo = (value, all = true) =>
  options([...(all ? [['', 'Any item']] : []), ...Object.entries(ITEMS)], value ?? '');
const nameOf = obj => (obj.kind === 'hub' ? 'Landfall' : BUILDINGS[obj.kind].name);
const costText = (cost, hub) =>
  Object.entries(cost)
    .map(([key, n]) => `${ITEMS[key]} ${n} / ${Math.floor(hub[key] || 0)}`)
    .join(' · ');

// Two points on the ground define a box in the first region's local plane.
// This stays put when the contractor walks, even across a longitude seam.
function inBox(state, start, end, remove) {
  const frame = frameAt(state.world, start);
  const corner = frame.offset(end);
  function inside(id) {
    if (start === end) return id === start;
    const [x, y, z] = frame.offset(id);
    return (
      z > 0 &&
      [x, y].every((v, i) => v >= Math.min(0, corner[i]) - 1e-6 && v <= Math.max(0, corner[i]) + 1e-6)
    );
  }
  const ids = state.colony.buildings.filter(b => b.kind !== 'hub' && b.cells.some(inside)).map(b => b.id);
  if (remove) for (const b of state.colony.belts) if (b.path.some(inside)) ids.push(b.id);
  return ids;
}

// Project the entire saved group onto the local surface. Earlier ghosts
// reserve cells just as earlier placements do in the worker.
function previewLayout(state, blueprint, region, rotation) {
  const frame = frameAt(state.world, region, rotation);
  const buildings = [],
    belts = [];
  const colony = { ...state.colony, buildings: [...state.colony.buildings], belts: [...state.colony.belts] };
  const projected = { world: state.world, colony };
  for (const b of blueprint.buildings) {
    const placementInfo = placement(projected, b.kind, frame.at(b.offset), (b.rotation + rotation) % 6);
    const model = { ...placementInfo, mk: b.mk, id: -b.id };
    if (model.kind === 'trap' && state.world.biome[model.region] > b.mk) model.colors.fill('red');
    buildings.push(model);
    colony.buildings.push(model);
  }
  for (const b of blueprint.belts) {
    const path = route(projected, -b.from, -b.to);
    if (!path) {
      buildings.find(obj => obj.id === -b.to).colors.fill('red');
      continue;
    }
    const line = { path, mk: b.mk };
    belts.push(line);
    colony.belts.push(line);
  }
  return {
    buildings,
    belts,
    cells: buildings.flatMap(b => b.cells),
    colors: buildings.flatMap(b => b.colors),
    path: [],
  };
}

export function createBuilder({ send, close, view, message, controls }) {
  const panel = document.createElement('section');
  panel.id = 'builder';
  panel.hidden = true;
  panel.innerHTML = `
    <nav aria-label="Build hammer">
      ${button('<kbd>B</kbd>Blueprints', 'browse')}
      ${button('<kbd>R</kbd>Rotate', 'rotate')}
      ${button('', 'grade')}
      ${button('Back', 'back')}
      ${button('<kbd></kbd>Stow', 'close')}
    </nav>
    <div class="reticle" aria-hidden="true"></div>
    <div class="workNote">
      <img alt=""><div><h3></h3><div role="status"></div><small></small>
      <div class="hammerHint">Click or Enter to select · Right click to go back</div></div>
    </div>
    <div class="hammerPad">${button('Place', 'place')}</div>
    <aside hidden>
      <header><h2>Blueprints</h2>${button('Aim', 'dismiss')}</header>
      <div class="catalogue">
        <div class="workTools">${Object.entries(tools)
          .map(([k, n]) => button(n, k))
          .join('')}</div>
        <div class="searchRow">
          <input type="search" placeholder="Find a blueprint" aria-label="Search buildings">
          <select aria-label="Category"><option value="">All categories</option></select>
        </div>
        <div class="costHint">Cost / in hub <span>1–9 · Recent</span></div>
        <div class="cards"></div>
      </div>
      <div class="inspector" hidden></div>
      <div class="confirm" hidden>
        <h3></h3><p></p>
        <label>Send<select aria-label="Belt cargo"></select></label>
        <div>${button('Cancel', 'cancel')}${button('Confirm', 'confirm')}</div>
      </div>
    </aside>`;
  document.body.append(panel);
  const find = s => panel.querySelector(s);
  const action = key => find(`[data-action="${key}"]`);
  const ground = document.getElementById('view');
  const stick = document.getElementById('stick');
  const pad = stick.parentElement;
  const drawer = find('aside');
  const search = find('input');
  const category = find('.catalogue select');
  const cards = find('.cards');
  const info = find('.inspector');
  const filter = find('.confirm select');
  const note = find('[role=status]');
  const details = find('.workNote small');
  for (const name of new Set(catalogue.map(k => BUILDINGS[k].category))) category.add(new Option(name, name));

  let state, tool, mk, rotation, page, version, cursor, ghost, hit, anchor, selected, pending, press;
  let recent = [];
  let busy = false;
  const player = () => state.players[0];
  const at = id => state.colony.buildings.find(b => b.cells.includes(id));
  const byId = id =>
    state.colony.buildings.find(b => b.id === id) ?? state.colony.belts.find(b => b.id === id);
  const price = cost => costText(cost, state.colony.hub);
  const canUse = kind => unlocked(state.colony, kind);
  const pick = () => view().pick(innerWidth / 2, innerHeight / 2);
  const mouse = () => matchMedia('(pointer: fine)').matches && !document.body.classList.contains('touch');

  function list() {
    const term = search.value.trim().toLowerCase();
    cards.replaceChildren();
    const rank = kind => (kind === tool ? 0 : canUse(kind) ? 1 : 2);
    const sorted = catalogue.slice().sort((a, b) => rank(a) - rank(b));
    for (const kind of sorted) {
      const b = BUILDINGS[kind];
      if (category.value && category.value !== b.category) continue;
      if (!`${b.name} ${b.description}`.toLowerCase().includes(term)) continue;
      const entry = document.createElement('button');
      entry.dataset.action = kind;
      entry.disabled = !canUse(kind);
      entry.setAttribute('aria-pressed', String(kind === tool));
      const number = recent.indexOf(kind);
      const tier = kind === tool ? mk : b.tier;
      const tag = entry.disabled ? `Unlock: ${unlocks.get(b.advancement)}` : `${b.power} power`;
      entry.innerHTML = `<img alt=""><b>${number < 0 ? '' : `<kbd>${number + 1}</kbd>`}${b.name} · Mk.${tier}</b>
        <small>${tag}</small><span></span><small>${controlText(b.description)}</small>`;
      entry.querySelector('img').src = buildingPicture(kind);
      cards.append(entry);
    }
    if (!cards.children.length) cards.textContent = 'No blueprints match. Try another name or category.';
    cards.scrollTop = 0;
    costs();
  }

  function costs() {
    for (const entry of cards.children) {
      const kind = entry.dataset.action;
      const text = price(costOf(kind, kind === tool ? mk : BUILDINGS[kind].tier));
      const label = entry.querySelector('span');
      if (label.textContent !== text) label.textContent = text;
    }
  }
  search.oninput = category.onchange = list;

  function inspector() {
    const obj = byId(selected);
    if (!obj) return showPage('');
    const { kind, recipe, id } = obj;
    const belt = !!obj.path;
    let html = `<h3>${nameOf(obj)} · Mk.${obj.mk}</h3><p>${controlText(BUILDINGS[kind].description)}</p>`;
    if (obj.planned) html += `<p>Planned · ${price(obj.cost)}</p>`;
    const recipes = Object.entries(RECIPES)
      .filter(([, r]) => kind === 'reclaimer' || (r.machine === kind && r.tier <= obj.mk))
      .map(([k]) => [k, ITEMS[k]]);
    if (recipes.length) {
      html += `<label>Recipe<select data-field="recipe">${options([['auto', 'Auto'], ...recipes], recipe)}</select></label>`;
      if (kind !== 'reclaimer')
        for (const [item, title] of recipes) {
          const rule = RECIPES[item];
          html += `<p>${Object.entries(rule.inputs)
            .map(([k, n]) => `${n} ${ITEMS[k]}`)
            .join(' + ')}
          → ${rule.amount} ${title}</p>`;
        }
    }
    if (belt || ['filter', 'unloader'].includes(kind))
      html += `<label>Item<select data-field="filter">${cargo(obj.filter, belt)}</select></label>`;
    if (kind === 'silo')
      html += `<label>Storage<select data-field="mode">${options(
        [
          ['pass', 'Pass through'],
          ['fill', 'Fill first'],
        ],
        obj.mode,
      )}</select></label>`;
    if (kind !== 'hub') {
      if (!obj.planned && obj.mk <= state.colony.level)
        html += `<p>${price(upgradeCost(obj))}</p>${button(belt ? 'Upgrade whole line' : 'Upgrade', 'upgrade')}`;
      if (!belt) html += button('Copy building', 'copyOne');
      html += button('Demolish', 'single');
    }
    if (!belt) {
      const lines = state.colony.belts.filter(l => l.from === id || l.to === id);
      if (lines.length) html += '<h3>Connected belts</h3>';
      for (const line of lines) {
        const out = line.from === id;
        const other = byId(out ? line.to : line.from);
        html += button(
          `${out ? 'To' : 'From'} ${nameOf(other)} · ${ITEMS[line.filter] || 'Any item'}`,
          `line:${line.id}`,
        );
      }
    }
    info.innerHTML = html;
  }
  info.onchange = e =>
    run({ type: 'configure', target: selected, [e.target.dataset.field]: e.target.value || null });

  function showPage(next, capture = false) {
    page = next;
    press = null;
    drawer.hidden = !page;
    panel.dataset.page = page;
    for (const section of ['catalogue', 'inspector', 'confirm'])
      find(`.${section}`).hidden = page !== section;
    find('h2').textContent = { catalogue: 'Blueprints', inspector: 'Inspect', confirm: 'Review' }[page] || '';
    action('dismiss').textContent = page === 'confirm' ? 'Back' : 'Aim';
    action('browse').setAttribute('aria-pressed', String(page === 'catalogue'));
    const modal = page === 'inspector' || page === 'confirm';
    controls().setMode(modal ? 'off' : 'build', {
      onUnlock: page ? undefined : escape,
      liftBrushes: player().vehicle != null,
    });
    if (page === 'catalogue') {
      action('paste').disabled = !player().blueprint;
      list();
    } else if (modal) {
      if (page === 'inspector') inspector();
      action(pending?.type === 'route' ? 'confirm' : 'dismiss').focus();
    } else if (capture && mouse() && !document.pointerLockElement) controls().lock();
    refresh();
  }

  function select(kind, capture = true) {
    if (kind !== tool || !capture) mk = BUILDINGS[kind]?.tier;
    tool = kind;
    rotation = 0;
    pending = anchor = selected = null;
    for (const b of find('.workTools').children)
      b.setAttribute('aria-pressed', String(b.dataset.action === kind));
    const image = find('.workNote img');
    image.hidden = !mk;
    if (mk) image.src = buildingPicture(kind);
    showPage(capture ? '' : 'catalogue', capture);
  }

  function back() {
    if (page === 'confirm') {
      pending = null;
      return showPage(typeof selected === 'number' ? 'inspector' : '', true);
    }
    if (page) return showPage('', true);
    if (anchor != null) {
      anchor = null;
      return refresh();
    }
    showPage('catalogue');
  }

  function escape() {
    if (page === 'confirm' || page === 'inspector') return back();
    if (anchor != null) {
      anchor = null;
      return refresh();
    }
    // Native Escape can arrive as either a key event or a lost pointer lock.
    if (document.pointerLockElement) controls().setMode('off');
    close();
  }

  function status(text, color = '', cost = '') {
    if (note.textContent !== text) note.textContent = text;
    if (details.textContent !== cost) details.textContent = cost;
    if (panel.dataset.color !== color) panel.dataset.color = color;
  }

  function describe() {
    if (page === 'confirm' || page === 'inspector') return;
    if (cursor == null) return status('Look down to aim at the ground.');
    if (tool === 'belt') {
      if (!anchor) return status(hit ? `Send from ${nameOf(hit)}` : 'Aim at the sending building.');
      const source = byId(anchor);
      if (!ghost) return status(`${nameOf(source)} → Aim at another building.`);
      const length = ghost.path.length - 1;
      const cost = costOf(tool, mk, length);
      const planned = source.planned || hit.planned || !affordable(state.colony.hub, cost);
      return status(
        `${nameOf(source)} → ${nameOf(hit)} · ${length} ${length === 1 ? 'section' : 'sections'}`,
        'green',
        `${planned ? 'Plan' : 'Build'} · ${price(cost)}`,
      );
    }
    if (mk || tool === 'paste') {
      if (mk && !canUse(tool))
        return status(`Unlock ${unlocks.get(BUILDINGS[tool].advancement)} in Advancements.`, 'red');
      if (tool === 'trap' && state.world.biome[cursor] > mk)
        return status(`This dust needs a Mk.${state.world.biome[cursor]} trap.`, 'red');
      if (hit?.planned) return status(`Planned ${nameOf(hit)} · Waiting for supplies.`, 'red');
      if (ghost.colors.includes('red')) return status('Blocked · Choose another spot.', 'red');
      if (ghost.colors.includes('yellow')) return status('Finish sweeping this spot first.', 'yellow');
      if (!mk) return status(`Paste layout · ${player().blueprint.buildings.length} buildings`, 'green');
      const cost = costOf(tool, mk);
      return status(
        affordable(state.colony.hub, cost) ? 'Ready to build' : 'Plan now · Builds when supplied',
        'green',
        `Cost / in hub · ${price(cost)}`,
      );
    }
    if (tool === 'inspect') return status(hit ? `Inspect ${nameOf(hit)}` : 'Aim at a building or belt.');
    if (anchor == null) return status('Mark the first corner of a group.');
    status(`Mark the opposite corner · ${selected.length} selected`);
  }

  function refresh(id = pick()) {
    if (page === 'confirm' || page === 'inspector') return;
    cursor = id;
    ghost = hit = null;
    const rotate = (mk && tool !== 'belt') || tool === 'paste';
    action('rotate').hidden = !rotate;
    action('grade').hidden = !mk || BUILDINGS[tool].tier > state.colony.level;
    if (mk) action('grade').innerHTML = `<kbd>T</kbd>Mk.${mk}`;
    action('back').hidden = page !== '' || anchor == null;
    action('place').textContent =
      tool === 'inspect' ? 'Inspect' : tool === 'belt' || !rotate ? 'Select' : 'Place';
    find('.workNote h3').textContent =
      (mk ? `${BUILDINGS[tool].name} · Mk.${mk}` : tools[tool]) + (rotate ? ` · ${rotation * 60}°` : '');
    if (id != null) {
      hit = at(id);
      if (tool === 'belt') {
        if (hit?.kind === 'bridge') hit = null;
        if (anchor && hit) {
          const path = route(state, anchor, hit.id);
          if (path) ghost = { kind: tool, mk, rotation, region: id, path, cells: [], colors: [] };
        }
      } else if (mk) {
        ghost = { ...placement(state, tool, id, rotation), mk, path: [] };
        if (!canUse(tool) || (tool === 'trap' && state.world.biome[id] > mk)) ghost.colors.fill('red');
      } else if (tool === 'paste') {
        ghost = previewLayout(state, player().blueprint, id, rotation);
      } else if (tool === 'inspect') hit ??= state.colony.belts.find(l => l.path.includes(id));
      else if (anchor != null) selected = inBox(state, anchor, id, tool === 'remove');
    }
    view().preview(ghost);
    describe();
  }

  function frame() {
    if (panel.hidden || page === 'confirm' || page === 'inspector') return;
    const id = pick();
    // preview() schedules a mesh rebuild, so never resend an unchanged footprint.
    if (id !== cursor) refresh(id);
  }

  function confirm(cmd, title, text) {
    pending = cmd;
    find('.confirm h3').textContent = title;
    find('.confirm p').textContent = text;
    filter.parentElement.hidden = cmd.type !== 'route';
    if (cmd.type === 'route') filter.innerHTML = cargo(byId(cmd.from).kind === 'hub' ? 'red' : '');
    showPage('confirm');
  }

  function demolish(ids) {
    confirm(
      { type: 'remove', ids },
      `Remove ${ids.length} selected and any connected belts?`,
      'You’ll get all the materials back. Anything that won’t fit in your backpack stays here in a package.',
    );
  }

  async function run(cmd) {
    if (busy) return;
    busy = true;
    try {
      await send(cmd);
      if (panel.hidden) return;
      if (cmd.type === 'configure' || cmd.type === 'upgrade') return inspector();
      if (cmd.type === 'copy') return select('paste');
      if (cmd.type === 'build' || cmd.type === 'route')
        recent = [tool, ...recent.filter(k => k !== tool)].slice(0, 9);
      pending = anchor = selected = null;
      if (page) showPage('', true);
      else refresh();
    } catch (error) {
      message(error.message);
    } finally {
      busy = false;
    }
  }

  function choose() {
    if (busy || page) return;
    frame();
    if (cursor == null) return;
    if (tool === 'belt') {
      if (!hit) return;
      if (!anchor) {
        anchor = hit.id;
        return refresh();
      }
      if (!ghost) return message('No route. Choose another building.');
      const length = ghost.path.length - 1;
      confirm(
        { type: 'route', from: anchor, to: hit.id, mk },
        note.textContent,
        `Belt Mk.${mk} · Cost / in hub · ${price(costOf(tool, mk, length))}`,
      );
    } else if (mk || tool === 'paste') {
      if (panel.dataset.color !== 'green') return message(note.textContent);
      if (mk) run({ type: 'build', kind: tool, mk, region: cursor, rotation });
      else run({ type: 'paste', region: cursor, rotation });
    } else if (tool === 'inspect') {
      if (!hit) return;
      selected = hit.id;
      showPage('inspector');
    } else if (anchor == null) {
      anchor = cursor;
      refresh();
    } else if (!selected.length) message('No buildings selected. Try another corner.');
    else if (tool === 'copy') run({ type: 'copy', ids: selected });
    else demolish(selected);
  }

  panel.onclick = e => {
    const key = e.target.closest('button')?.dataset.action;
    if (!key || busy) return;
    if (key.startsWith('line:')) {
      selected = Number(key.split(':')[1]);
      return inspector();
    }
    switch (key) {
      case 'close':
        return close();
      case 'dismiss':
      case 'cancel':
      case 'back':
        return back();
      case 'browse':
        return page ? back() : showPage('catalogue');
      case 'place':
        return choose();
      case 'confirm':
        if (pending.type === 'route') pending.filter = filter.value || null;
        return run(pending);
      case 'upgrade':
        return run({ type: 'upgrade', target: selected });
      case 'single':
        return demolish([selected]);
      case 'copyOne':
        return run({ type: 'copy', ids: [selected] });
      case 'rotate':
        rotation = (rotation + 1) % 6;
        break;
      case 'grade':
        mk = mk > state.colony.level ? BUILDINGS[tool].tier : mk + 1;
        if (page === 'catalogue') list();
        break;
      default:
        return select(key);
    }
    ground.focus();
    refresh();
  };

  panel.oncontextmenu = e => {
    e.preventDefault();
    back();
  };
  ground.addEventListener('pointerdown', e => {
    if (panel.hidden) return;
    if (e.button === 2 || (e.button === 0 && page && e.pointerType !== 'touch')) {
      e.preventDefault();
      return back();
    }
    if (e.button !== 0 || e.pointerType === 'touch') return;
    press = { x: e.clientX, y: e.clientY };
    if (tool === 'belt' && !anchor && hit) {
      choose();
      press.sender = anchor;
    }
  });
  ground.addEventListener('pointermove', e => {
    if (press && !document.pointerLockElement && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 5)
      press.drag = true;
  });
  ground.addEventListener('pointerup', e => {
    if (!press || e.button !== 0) return;
    const { sender, drag } = press;
    press = null;
    if (sender ? ghost?.path.length : !drag) choose();
  });
  ground.addEventListener('pointercancel', () => {
    press = null;
  });

  function hammerKey(e) {
    if (panel.hidden || e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
    const { code } = e;
    if (code === 'Escape') {
      e.preventDefault();
      if (!e.repeat) escape();
      return;
    }
    if (e.target === search && code === 'Enter') {
      e.preventDefault();
      return cards.querySelector('button:enabled')?.click();
    }
    if (e.target.matches?.('input, select') || e.repeat) return;
    if (code === settings.keys.build) {
      e.preventDefault();
      return close();
    }
    if (code === 'Enter' && e.target.tagName !== 'BUTTON') {
      e.preventDefault();
      if (page === 'confirm') return action('confirm').click();
      if (page === 'catalogue') showPage('');
      return choose();
    }
    if (page === 'confirm' || page === 'inspector') return;
    if (code === 'KeyB') action('browse').click();
    else if (code === 'KeyR' && !action('rotate').hidden) action('rotate').click();
    else if (code === 'KeyT' && !action('grade').hidden) action('grade').click();
    else if (/^Digit[1-9]$/.test(code) && recent[code[5] - 1]) select(recent[code[5] - 1]);
    else return;
    e.preventDefault();
  }
  // Handle hammer shortcuts before the same key can reach a rebound ground action.
  window.addEventListener('keydown', hammerKey, true);

  return {
    show(s) {
      state = s;
      panel.hidden = false;
      search.value = category.value = '';
      version = state.colony.layoutVersion;
      recent = recent.filter(canUse);
      action('close').querySelector('kbd').textContent = keyName(settings.keys.build);
      find('.hammerPad').append(stick);
      view().hammer(true);
      select(recent.find(k => k !== 'belt') ?? 'hopper', false);
      // Landfall's initial view is above the horizon. Start one region ahead
      // only if there's no valid target; afterwards the player owns the aim.
      if (cursor == null) {
        const spacing = state.world.radius * Math.sqrt((4 * Math.PI) / state.world.count);
        controls().tilt(-Math.atan2(LANDING.eye, spacing) - player().pitch);
      }
    },
    hide() {
      panel.hidden = true;
      press = null;
      pad.prepend(stick);
      view().hammer(false);
      view().preview(null);
    },
    frame,
    update(s) {
      state = s;
      if (page === 'catalogue') costs();
      if (version !== state.colony.layoutVersion) {
        version = state.colony.layoutVersion;
        if (page === 'inspector') inspector();
        if (tool === 'belt' && anchor && !byId(anchor)) anchor = null;
        refresh();
      } else if (
        ghost?.cells.some((id, i) => {
          const color = ghost.colors[i];
          return color !== 'red' && (color === 'yellow') !== !!state.world.remaining[id];
        })
      )
        refresh();
      else describe();
    },
  };
}
