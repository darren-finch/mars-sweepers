import { ITEMS } from '../data/factory.js';
import { RAW_DUST, TOOLS } from '../data/kit.js';
import { keyName, settings } from './settings.js';

const format = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });
const num = n => (n > 0 && n < 0.01 ? '&lt;0.01' : format.format(n));
const count = (item, n) => `${num(n)}${RAW_DUST.includes(item) ? ' kg' : ''}`;
const contents = stock => Object.keys(ITEMS).filter(id => stock[id] > 0);

// Enamel illustrations: silhouette, then the seams and fittings on the front.
const powder = 'M3 29l7-7 6-10 7-3 5 6 3 8 6 6-8 4H12Z';
const slab = 'M3 17l21-9 13 6v10l-21 9-13-6Zm0 0 13 6 21-9m-21 9v10';
const panel = 'M3 10l29-4 5 24-29 4Zm2 12 29-4M13 9l5 24M22 7l5 24';
const art = {
  red: ['#eb794a', powder, 'M9 25h7l5-5m5 7h4M8 13h2m20-6h2'],
  iron: ['#c95730', powder, 'M11 24l6-4 4 4 5-6m-7-4 3-1m6 14h3'],
  basalt: ['#687288', powder, 'M9 26l7-4 5 7 4-6h4m-12-8 5 3'],
  glassSand: ['#ffcc74', powder, 'M21 16l-3 6m4 4 5-2M8 6v8m-4-4h8'],
  frost: ['#ade4ff', powder, 'M21 14v14m-6-10 12 7m-12 0 12-7'],
  salvage: ['#f6b435', 'M5 29l4-21 13 3-1 6 14-2-3 17H7Z', 'M12 14l-2 11m9-3h9l-2 5h-7Z'],
  brick: ['#df6c41', slab, 'M10 17l5-2m2 5 5-2m-4-4 5-2m1 5 5-2'],
  ingot: ['#abbac6', 'M4 22l4-10 17-6 8 4 4 10-22 11-11-5Zm4-10 8 5 17-7m-17 7-1 14'],
  plate: ['#b9c9d8', slab, 'M5 22l11 6 19-8'],
  gear: [
    '#95a5b4',
    'M16 4h8v5l4 2 5-2 4 7-5 3v3l5 3-4 7-5-3-4 2v5h-8v-5l-4-2-5 3-4-7 5-3v-3l-5-3 4-7 5 2 4-2ZM14 20a6 6 0 1 0 12 0 6 6 0 1 0-12 0',
  ],
  wire: ['#e9914e', 'M9 8h20v24H9zM5 6h5v28H5zm24 0h5v28h-5Z', 'M14 10v20m5-20v20m5-20v20'],
  photocell: ['#56adf6', 'M7 7h26v26H7ZM12 12h16v16H12Z', 'M19 16l-3 6h7l-3 4'],
  panel2: ['#6496d2', panel],
  tile: ['#667287', slab, 'M10 14l13 6m-13 0 14-9'],
  fiber: ['#8a95ab', 'M5 22L29 5l7 12-24 18Z', 'M8 26 31 9M10 30l23-17M15 15l8 12'],
  motor: ['#639ec2', 'M3 16h7v-6h20v4h6v13h-6v4H10v-6H3Z', 'M11 14v13m6-12h9m-9 5h9m-9 5h9'],
  frame: ['#acbccc', 'M5 5h30v30H5ZM11 11v18h18V11ZM5 5l6 6m18 18 6 6M5 35l6-6m18-18 6-6'],
  glass: ['#9cdcf1', 'M6 11l28-6v25L6 36Z', 'M11 22l10-11m-3 16 11-13'],
  silicon: ['#8694ca', 'M7 29A16 16 0 1 1 33 29l-6 5H13Z', 'M7 15h26M6 23h28M15 6v26m10-26v26'],
  circuit: ['#62b6a6', 'M5 6h30v28H5Zm9 8h12v12H14Z', 'M9 16h5m-5 7h5m12-7h5m-5 7h5M20 9v5m0 12v5'],
  panel4: ['#9876d7', panel, 'M8 16l23-3M10 28l24-3'],
  water: ['#77c8ff', 'M20 3Q7 17 7 24a13 13 0 0 0 26 0Q33 17 20 3Z', 'M13 23q0 6 5 7'],
  hydrogen: ['#b3e7ea', 'M16 4h8v5q5 1 5 6v19H11V15q0-5 5-6Z', 'M12 16h16M12 28h16'],
  concrete: ['#b1a9a8', slab, 'M11 17l6-3 4 2-6 3Zm9-4 5-2 4 2-5 2Z'],
  core: ['#7dcffe', 'M20 3l15 8v18l-15 8-15-8V11ZM20 9l9 6v10l-9 6-9-6V15Z', 'M20 15v10m-4-5h8'],
  habitat: ['#f4efe9', 'M4 31V17l9-9h14l9 9v14Z', 'M5 20h30M16 31V19h8v12M15 13h10'],
  satellite: ['#699bdd', 'M3 11h10v18H3Zm24 0h10v18H27ZM13 15h14v10H13Z', 'M4 20h8m16 0h8m-12-9-4 4m0 10v9'],
  parcel: ['#f6bf3e', 'M4 11h32v23H4ZM4 18h32M14 11V7h12v4', 'M10 12v21m20-21v21M15 22h10v7H15Z'],
  backpack: [
    '#e69359',
    'M8 33V14a6 6 0 0 1 6-6h12a6 6 0 0 1 6 6v19ZM15 8V4h10v4M4 32V19h4m24 0h4v13',
    'M8 21h24M15 25v4m10-4v4M17 14h6',
  ],
  tank: ['#8ac8ee', 'M16 8V4h8v4M10 11q10-6 20 0v20q-10 6-20 0Z', 'M10 14h20M10 28h20M16 18v6m9-6h-3m3 6h-3'],
  hub: ['#e7b38c', 'M4 33V17L20 7l16 10v16ZM4 17h32', 'M12 32V21h16v11M12 25h16m-16 4h16'],
};

function icon(id) {
  const [color, shape, detail] = art[id];
  return `<svg viewBox="0 0 40 40" aria-hidden="true" stroke="#39212a" stroke-width="1.8"
    stroke-linejoin="round" stroke-linecap="round">
    <path fill="${color}" fill-rule="evenodd" d="${shape}"/>
    ${detail ? `<path fill="none" d="${detail}"/>` : ''}
  </svg>`;
}

const stores = {
  backpack: [
    'Backpack',
    'Nothing packed. Move dust here from your tank or take supplies at a hub.',
    'Choose an item to move it or drop a package.',
  ],
  tank: ['Dust tank', 'Your next sweep goes here.', 'Choose dust to move to your backpack.'],
  hub: ['Hub stock', 'The hub has no supplies yet.', 'Choose supplies to take from the hub.'],
};
const transfers = {
  pack: ['Move to backpack', 'Moved to backpack'],
  unpack: ['Move to tank', 'Moved to tank'],
  drop: ['Drop package', 'Dropped at your feet'],
  withdraw: ['Take from hub', 'Taken from hub'],
};

function storage([id, [name]]) {
  return `<section data-source="${id}">
    <div class="inv-heading"><h3>${name}</h3><b></b></div>
    ${id === 'hub' ? '' : `<progress aria-label="${name} capacity"></progress>`}
    <div class="inv-help">${icon(id)}<p></p></div><div class="inv-grid"></div>
  </section>`;
}

function toolDescription(tool) {
  if (tool.special === 'blower') return 'Blow dust ahead without filling your tank.';
  if (tool.special === 'bomb') return 'Throw to clear a patch and send the dust to a hopper.';
  if (tool.special === 'pulse') return 'Charge up to clear a fan of dust ahead.';
  const rate = Number.isFinite(tool.rate) ? `${tool.rate} kg/s` : 'One pass';
  return `${rate} · ${tool.width} m wide · ${tool.reach} m reach · ${num(tool.tank)} kg tank`;
}

export function createInventory({ send, close, toolIcon }) {
  const dialog = document.createElement('dialog');
  dialog.id = 'inventoryPanel';
  dialog.setAttribute('aria-labelledby', 'inventoryTitle');
  dialog.innerHTML = `
    <header>
      <svg viewBox="0 0 40 40" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.5">
        <path d="M15 8V6q0-3 5-3t5 3v2M5 33V19h4m26 14V19h-4"/>
        <rect x="9" y="8" width="22" height="28" rx="5"/>
        <path d="M9 23h22M16 15h8M16 27v4m8-4v4"/>
      </svg>
      <h2 id="inventoryTitle">Inventory</h2>
      <button autofocus data-close>Close <span aria-hidden="true">×</span></button>
    </header>
    <nav aria-label="Inventory sections">
      <button data-page="pack">Backpack</button><button data-page="tools">Hotbar &amp; tools</button>
    </nav>
    <div class="inv-columns">
      <div class="inv-pack">
        <div class="inv-scroll" tabindex="0" role="region" aria-label="Storage">
          <aside hidden></aside>
          ${Object.entries(stores).map(storage).join('')}
          <p class="inv-hint">Close inventory and hold <kbd></kbd> at a hub station to unload everything.</p>
        </div>
        <div class="inv-upgrade" data-part="pack">
          <div></div><button data-upgrade="pack" aria-label="Upgrade backpack">Upgrade</button>
        </div>
      </div>
      <div class="inv-tools">
        <div class="inv-scroll" tabindex="0" role="region" aria-label="Tools">
          <section class="inv-bar">
            <div class="inv-heading"><h3>Hotbar</h3><b></b></div>
            <div class="inv-slots" role="group" aria-label="Choose a hotbar slot"></div>
            <div class="inv-heading"><strong></strong><button class="quiet" data-clear>Clear slot</button></div>
          </section>
          <h3>Tool rack</h3>
          <p>Pick a slot, then assign a tool to equip it. Replaced tools stay on the rack.</p>
          <div class="inv-rack"></div>
        </div>
        <div class="inv-upgrade" data-part="slots">
          <div></div><button data-upgrade="slots" aria-label="Upgrade hotbar">Upgrade</button>
        </div>
      </div>
    </div>
    <footer role="status"></footer>`;
  document.body.append(dialog);

  const find = selector => dialog.querySelector(selector);
  const status = find('footer');
  const editor = document.createElement('div');
  editor.className = 'inv-transfer';
  editor.innerHTML = `<strong></strong>
    <div class="inv-amount"><label for="inventoryAmount">Amount</label>
      <input id="inventoryAmount" type="number" inputmode="decimal" min="0" step="any">
      <button class="quiet" data-max>Max</button>
    </div>
    <div class="inv-actions">${Object.entries(transfers)
      .map(([action, [name]]) => `<button data-action="${action}">${name}</button>`)
      .join('')}</div>
    <p></p>`;
  const amount = editor.querySelector('input');
  let state,
    slot,
    source,
    item,
    last,
    lastTools,
    busy = false;

  function stock(id) {
    if (id === 'hub') return state.inventory.atHub ? state.colony.hub : {};
    return id === 'tank' ? state.players[0].cargo : state.players[0].backpack;
  }

  function limits() {
    const { capacity, used, tankCapacity } = state.inventory;
    const available = stock(source)[item];
    const room = source === 'backpack' ? tankCapacity - state.players[0].tank : capacity - used;
    const fits = Math.max(0, Math.min(available, room));
    if (source === 'hub') return { withdraw: fits };
    if (source === 'tank') return { pack: fits };
    return RAW_DUST.includes(item) ? { drop: available, unpack: fits } : { drop: available };
  }

  function checkAmount() {
    const limit = limits();
    const n = amount.valueAsNumber;
    const max = Math.max(...Object.values(limit));
    amount.max = max;
    for (const button of editor.querySelectorAll('[data-action]')) {
      const action = button.dataset.action;
      button.hidden = !(action in limit);
      button.disabled = !(n > 0 && n <= limit[action]);
    }
    let hint = '';
    if (!max) hint = 'Your backpack is full.';
    else if (!(n > 0 && n <= max)) hint = `Choose an amount up to ${count(item, max)}.`;
    else if (n > limit.unpack)
      hint = limit.unpack ? `Room in tank: ${num(limit.unpack)} kg.` : 'No room in the tank.';
    editor.querySelector('p').innerHTML = hint;
    editor.querySelector('[data-max]').disabled = !max;
  }

  function renderStore(id) {
    const section = find(`[data-source="${id}"]`);
    const inv = state.inventory;
    const values = stock(id);
    const ids = contents(values);
    let hint = ids.length ? stores[id][2] : stores[id][1];
    if (id === 'hub') {
      section.querySelector('b').textContent = inv.atHub ? 'At station' : 'Out of reach';
      if (!inv.atHub) hint = 'Stand at a hub station to take supplies.';
    } else {
      const load = id === 'tank' ? state.players[0].tank : inv.used;
      const max = id === 'tank' ? inv.tankCapacity : inv.capacity;
      section.querySelector('b').innerHTML = `${num(load)} / ${num(max)}${id === 'tank' ? ' kg' : ''}`;
      const meter = section.querySelector('progress');
      meter.max = max || 1;
      meter.value = load;
    }
    section.querySelector('.inv-help').classList.toggle('empty', !ids.length);
    section.querySelector('p').textContent = hint;
    const grid = section.querySelector('.inv-grid');
    // Stock can change while a key is held. Keep the buttons and numeric input in place.
    if (grid.dataset.ids !== ids.join()) {
      grid.dataset.ids = ids.join();
      grid.innerHTML = ids
        .map(k => `<button data-item="${k}">${icon(k)}<span>${ITEMS[k]}</span><b></b></button>`)
        .join('');
    }
    for (const button of grid.children) {
      const k = button.dataset.item;
      button.setAttribute('aria-pressed', String(id === source && k === item));
      button.querySelector('b').innerHTML = count(k, values[k]);
    }
  }

  function renderTools(p) {
    // Factory deliveries must not replace a rack button between pointer-down and click.
    const revision = JSON.stringify([slot, p.tool, p.hotbar, p.owned, p.specialMk, state.colony.level]);
    if (revision === lastTools) return;
    lastTools = revision;
    const target = p.hotbar[slot];
    find('.inv-bar b').textContent = p.tool == null ? 'Empty hands' : `In hand: ${TOOLS[p.tool].name}`;
    find('.inv-slots').innerHTML = p.hotbar
      .map((id, i) => {
        const name = id == null ? 'Empty' : TOOLS[id].name;
        return `<button data-slot="${i}" aria-pressed="${i === slot}" title="${name}"
        aria-label="Slot ${i + 1}: ${name}">${id == null ? `<span>${i + 1}</span>+` : toolIcon(id, i)}</button>`;
      })
      .join('');
    find('.inv-bar strong').textContent =
      `Slot ${slot + 1} · ${target == null ? 'Empty' : TOOLS[target].name}`;
    find('[data-clear]').disabled = target == null;
    find('.inv-rack').innerHTML = [...p.owned]
      .sort((a, b) => a - b)
      .map(id => {
        const t = TOOLS[id];
        const mk = p.specialMk[t.special] ?? (t.special === 'pulse' ? state.colony.level + 1 : t.mk);
        const at = p.hotbar.indexOf(id);
        let verb = at < 0 ? 'Assign' : target == null ? 'Move' : 'Swap';
        if (at === slot) verb = id === p.tool ? 'Equipped' : 'Equip';
        return `<article>
        <div class="inv-thumb">${toolIcon(id, Math.max(0, at))}</div>
        <div><strong>${t.name}</strong> <small>Mk.${mk}${at < 0 ? '' : ` · Slot ${at + 1}`}</small>
          <p>${toolDescription(t)}</p></div>
        <button data-tool="${id}" ${id === p.tool && at === slot ? 'disabled' : ''}
          aria-label="${verb} ${t.name}, slot ${slot + 1}">${verb}</button>
      </article>`;
      })
      .join('');
  }

  function renderUpgrade(part, upgrade) {
    const panel = find(`[data-part="${part}"]`);
    const description = panel.querySelector('div');
    const button = panel.querySelector('button');
    const name = part === 'pack' ? 'Backpack' : 'Hotbar';
    button.hidden = !upgrade;
    if (!upgrade) {
      description.textContent = `${name} fully upgraded`;
      button.disabled = true;
      return;
    }
    const next =
      part === 'pack'
        ? `${num(state.inventory.capacity)} → ${num(upgrade.capacity)} capacity`
        : `${upgrade.slots} tool slots`;
    const hub = state.colony.hub;
    const costs = Object.entries(upgrade.cost);
    button.disabled = costs.some(([id, n]) => (hub[id] || 0) < n);
    description.innerHTML = `<strong>${name} · ${next}</strong>
      <p>Hub stock: ${costs
        .map(
          ([id, n]) =>
            `<span class="${(hub[id] || 0) >= n ? 'met' : ''}">${ITEMS[id]} ${num(hub[id] || 0)} / ${num(n)}</span>`,
        )
        .join(' · ')}</p>`;
  }

  function render() {
    if (!dialog.open || !state.inventory) return;
    const inv = state.inventory;
    const p = state.players[0];
    const focus = document.activeElement;
    const key = focus.dataset;
    const origin = focus.closest('[data-source]')?.dataset.source;
    renderTools(p);
    const revision = JSON.stringify([inv, p.backpack, p.cargo, p.tank, state.colony.hub, source, item]);
    if (last !== revision) {
      last = revision;
      renderStorage(inv);
    }
    if (!focus.isConnected || focus.disabled) {
      let next;
      if (origin) {
        const section = find(`[data-source="${origin}"]`);
        next =
          section.querySelector(`[data-item="${key.item || item}"]`) ||
          section.querySelector('button') ||
          find('.inv-pack .inv-scroll');
      } else if (key.upgrade) next = find(`[data-part="${key.upgrade}"]`).previousElementSibling;
      else next = find(`[data-tool="${key.tool}"]:enabled`) || find(`[data-slot="${slot}"]`);
      next.focus({ preventScroll: true });
    }
  }

  function renderStorage(inv) {
    if (source && !(stock(source)[item] > 0)) {
      source = item = null;
      editor.remove();
    }
    for (const id of Object.keys(stores)) renderStore(id);
    if (source) checkAmount();
    const aside = find('aside');
    aside.hidden = !inv.parcel;
    if (inv.parcel) {
      const goods = inv.parcel.contents;
      aside.innerHTML = `${icon('parcel')}<div><strong>Nearby package</strong>
        <p>${contents(goods)
          .map(k => `${ITEMS[k]} ${count(k, goods[k])}`)
          .join(' · ')}</p>
        Close inventory and hold <kbd></kbd> to pick it up.</div>`;
    }
    for (const kbd of dialog.querySelectorAll('kbd'))
      kbd.textContent = keyName(settings.keys.interact ?? 'KeyE');
    renderUpgrade('pack', inv.packUpgrade);
    renderUpgrade('slots', inv.slotUpgrade);
  }

  function selectItem(button, keyboard) {
    source = button.closest('[data-source]').dataset.source;
    item = button.dataset.item;
    button.closest('section').append(editor);
    editor.querySelector('strong').textContent = ITEMS[item];
    amount.value = Math.min(1, Math.max(...Object.values(limits()))) || 1;
    last = null;
    render();
    if (keyboard) amount.focus({ preventScroll: true });
    editor.scrollIntoView({ block: 'nearest' });
  }

  function selectPage(page) {
    dialog.dataset.page = page;
    for (const button of dialog.querySelectorAll('nav button'))
      button.setAttribute('aria-pressed', String(button.dataset.page === page));
  }

  async function run(command, message) {
    busy = true;
    try {
      await send(command);
      status.textContent = message;
      render();
    } catch (error) {
      status.textContent = error.message;
    } finally {
      busy = false;
    }
  }

  amount.oninput = checkAmount;
  dialog.onclick = event => {
    const button = event.target.closest('button');
    if (!button || button.disabled) return;
    const data = button.dataset;
    if ('close' in data) return close();
    if (busy) return;
    status.textContent = '';
    if (data.page) return selectPage(data.page);
    if (data.item) return selectItem(button, !event.detail);
    if ('max' in data) {
      amount.value = amount.max;
      return checkAmount();
    }
    if (data.action) {
      const action = data.action;
      const n = amount.valueAsNumber;
      if (!(n > 0 && n <= limits()[action])) return checkAmount();
      return run({ type: 'transfer', action, item, amount: n }, `${transfers[action][1]} · ${ITEMS[item]}`);
    }
    if (data.slot != null) {
      slot = Number(data.slot);
      return render();
    }
    if ('clear' in data) return run({ type: 'unequip', slot }, `Slot ${slot + 1} cleared.`);
    if (data.tool != null) {
      const tool = Number(data.tool);
      return run({ type: 'equip', tool, slot }, `${TOOLS[tool].name} equipped in slot ${slot + 1}.`);
    }
    if (data.upgrade) {
      const part = data.upgrade;
      const rank = part === 'pack' ? state.inventory.packUpgrade.capacity : state.inventory.slotUpgrade.slots;
      return run(
        { type: 'upgradeBag', part, rank },
        part === 'pack' ? 'Backpack expanded.' : 'Hotbar expanded.',
      );
    }
  };
  dialog.oncancel = event => {
    event.preventDefault();
    close();
  };
  dialog.onkeydown = event => {
    if (event.code !== 'Escape' && event.code !== (settings.keys.inventory ?? 'KeyI')) return;
    event.preventDefault();
    event.stopPropagation();
    if (!event.repeat) close();
  };
  return {
    show(s, selectedSlot) {
      state = s;
      const p = s.players[0];
      slot = selectedSlot ?? Math.max(0, p.hotbar.indexOf(p.tool));
      last = source = item = null;
      editor.remove();
      status.textContent = '';
      selectPage(selectedSlot == null ? 'pack' : 'tools');
      dialog.showModal();
      render();
      for (const scroller of dialog.querySelectorAll('.inv-scroll, .inv-pack, .inv-tools'))
        scroller.scrollTop = 0;
    },
    hide() {
      dialog.close();
      if (dialog.contains(document.activeElement)) document.activeElement.blur();
    },
    update(s) {
      state = s;
      render();
    },
  };
}
