import { BUILDINGS, DUST, FACTORY, goods, ITEMS, RECIPES } from '../data/factory.js';
import { STACK } from '../data/inventory.js';
import { ROBOT } from '../data/robots.js';
import { crateSlots, isMachine } from '../sim/flow.js';
import { affordable, upgradeCost } from '../sim/layout.js';
import { describeSlot, icon } from './icons.js';
import { moveFocus } from './inventory.js';
import { cap } from './keycap.js';
import { controlText, settings } from './settings.js';

const format = new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 });
const whole = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
const num = n => format.format(n || 0);
const total = stock => Object.values(stock).reduce((n, v) => n + v, 0);
const unitOf = item => (DUST.includes(item) ? ' kg' : '');
const POWER = { No: 'None', Small: 'Small', Medium: 'Medium', Large: 'Large', 'Very large': 'Very large' };
const REASONS = {
  'Starved of input': 'Waiting for ingredients.',
  'Blocked output': 'The output is full. Connect a belt to carry it away.',
  'Catcher full': 'This is full. Connect a belt to carry the goods away.',
  'Belt at capacity': 'This belt is carrying all it can.',
};
export const problemOf = reason => REASONS[reason] ?? (reason ? `${reason}.` : '');
const isStorage = kind => kind === 'crate' || kind === 'silo';
export const siteName = b => (b.kind === 'hub' ? 'Landfall' : BUILDINGS[b.kind].name);

export function beltBlockage(colony, belt) {
  if (belt.to == null && !colony.belts.some(b => b.from === belt.id && b.port === belt.path.length - 1))
    return 'Goods are waiting at the open end. Connect another belt to carry them on.';
  return 'The belt is backed up. Check the next connection.';
}

// Everything this colony could have by now. Later goods only make the lists longer.
function known(colony) {
  const tier = colony.level + 1;
  return Object.keys(ITEMS).filter(
    item => item === 'salvage' || (RECIPES[item] ? RECIPES[item].tier <= tier : DUST.indexOf(item) <= tier),
  );
}

export function createSitePanel({ send, close, feedback }) {
  const dialog = document.createElement('dialog');
  dialog.id = 'sitePanel';
  dialog.setAttribute('aria-labelledby', 'siteTitle');
  dialog.innerHTML = `
    <section class="s-bag" aria-label="Backpack">
      <header><h2>Backpack</h2></header>
      <div class="s-slots" data-bag="backpack"></div>
      <h3>Hotbar</h3>
      <div class="s-slots" data-bag="hotbar"></div>
      <p>Choose a stack to put it in.</p>
    </section>
    <section class="s-site">
      <header><h2 id="siteTitle"></h2><b class="s-tag"></b><button data-act="close"></button></header>
      <div class="s-body"></div>
      <footer role="status"></footer>
    </section>`;
  document.body.append(dialog);
  const find = selector => dialog.querySelector(selector);
  const body = find('.s-body'),
    status = find('footer');
  let state,
    id,
    busy = false;

  const byId = key =>
    state.colony.buildings.find(b => b.id === key) ?? state.colony.belts.find(b => b.id === key);
  const live = () => state.sites?.find(s => s.id === id) ?? { output: {}, input: [], reason: '' };

  // Rewriting unchanged markup would drop the focus and any click in progress.
  function paint(node, html) {
    if (node.dataset.html !== html) node.innerHTML = node.dataset.html = html;
  }
  // Numbers change several times a second. Update them in place.
  function fill(name, text, share) {
    const node = body.querySelector(`[data-live="${name}"]`);
    if (!node) return;
    if (text !== undefined && node.textContent !== text) node.textContent = text;
    if (share !== undefined) node.value = share;
  }

  const costRow = cost =>
    Object.entries(cost)
      .map(([item, n]) => {
        const have = Math.floor(state.colony.hub[item] || 0);
        return `<span class="${have >= n ? 'met' : ''}">${icon(item)}${ITEMS[item]}: ${whole.format(Math.min(have, n))} of ${whole.format(n)}</span>`;
      })
      .join('');

  function upgradeHtml(b) {
    const mk = `<b>Mk.${b.mk}</b>`;
    if (b.mk > state.colony.level)
      return `<div class="s-mk">${mk}<p>Raise the colony level to upgrade this.</p></div>`;
    const cost = upgradeCost(b);
    const ready = affordable(state.colony.hub, cost);
    return `<div class="s-mk">${mk}<div class="s-cost">${costRow(cost)}</div>
      <button data-act="upgrade" ${ready ? '' : 'disabled'}>${b.path ? 'Upgrade the whole belt' : 'Upgrade'} to Mk.${b.mk + 1}</button></div>`;
  }

  function choices(field, value, label) {
    const rows = [['', 'Any'], ...known(state.colony).map(item => [item, ITEMS[item]])];
    if (value && !rows.some(([item]) => item === value)) rows.push([value, ITEMS[value]]);
    return `<fieldset class="s-pick"><legend>${label}<b>${value ? ITEMS[value] : 'Any'}</b></legend><div>${rows
      .map(
        ([item, text]) =>
          `<button data-field="${field}" data-value="${item}" aria-pressed="${(value ?? '') === item}">${text}${item ? icon(item) : ''}</button>`,
      )
      .join('')}</div></fieldset>`;
  }

  function slotHtml(entry, attributes, label) {
    const { name, picture, count, help } = describeSlot(entry);
    return `<button ${attributes} aria-label="${label}: ${name}${count && `, ${count}`}" title="${help || name}" ${entry === null ? 'disabled' : ''}>${picture}<b>${count}</b></button>`;
  }

  /* Machines */

  function machineHtml(b) {
    const recipes = Object.entries(RECIPES).filter(
      ([, r]) => b.kind === 'reclaimer' || (r.machine === b.kind && r.tier <= b.mk),
    );
    const { item } = live();
    const rule = RECIPES[item];
    const buttons =
      recipes.length > 1
        ? `<div class="s-recipes" role="group" aria-label="Recipe">${[
            ['auto', 'Auto'],
            ...recipes.map(([key]) => [key, ITEMS[key]]),
          ]
            .map(
              ([key, name]) =>
                `<button data-field="recipe" data-value="${key}" aria-pressed="${(b.recipe ?? 'auto') === key}">${key === 'auto' ? '' : icon(key)}${name}</button>`,
            )
            .join('')}</div>`
        : '';
    // Until a machine on Auto has made something, any of its ingredients may arrive.
    const slots = b.kind === 'reclaimer' ? [item].filter(Boolean) : Object.keys(rule?.inputs ?? {});
    const count = live().input?.length ?? slots.length;
    const takes = Array.from({ length: count }, (_, k) => {
      const key = slots[k];
      const spare = item && !key;
      return `<li class="${spare ? 'idle' : ''}">
        <i>${key ? icon(key) : ''}</i>
        <div><b data-live="in${k}-name">${key ? ITEMS[key] : spare ? 'Not needed' : 'Any ingredient'}</b><small>Slot at ${k + 1} m</small>
        <progress data-live="in${k}-bar" max="1"></progress></div>
        <span data-live="in${k}"></span></li>`;
    }).join('');
    const makes = b.kind === 'reclaimer' ? 'Half its raw materials' : item ? ITEMS[item] : 'Nothing yet';
    return `${buttons}
      <div class="s-status"><p data-live="status"></p><progress data-live="work" max="1"></progress></div>
      <dl class="s-facts">
        <div><dt>Output rate</dt><dd data-live="rate"></dd></div>
        <div><dt>One batch</dt><dd data-live="batch"></dd></div>
        <div><dt>Power</dt><dd>${POWER[BUILDINGS[b.kind].power]}</dd></div>
      </dl>
      <div class="s-flow">
        <section><h3>Takes</h3><ul>${takes}</ul></section>
        <span aria-hidden="true">›</span>
        <section><h3>Makes</h3><ul><li><i>${item && b.kind !== 'reclaimer' ? icon(item) : ''}</i>
          <div><b>${makes}</b><small>Output at 1 m</small><progress data-live="out-bar" max="1"></progress></div>
          <span data-live="out"></span></li></ul></section>
      </div>`;
  }

  function machineLive() {
    const now = live();
    const unit = unitOf(now.item);
    fill(
      'status',
      problemOf(now.reason) || (now.working ? `Making ${goods(now.item)}.` : 'Ready for ingredients.'),
    );
    body.querySelector('.s-status')?.classList.toggle('bad', !!now.reason);
    fill('work', undefined, now.progress || 0);
    fill('rate', now.perMinute ? `${num(now.perMinute)}${unit} a minute` : 'Not running');
    fill('batch', now.seconds ? `${num(now.seconds)} s` : 'Not chosen');
    (now.input ?? []).forEach((slot, k) => {
      const held = Object.entries(slot).filter(([, n]) => n > 0);
      const most = Math.max(0, ...held.map(([, n]) => n));
      fill(`in${k}`, `${num(most)} of ${FACTORY.inputPerItem}${unitOf(held[0]?.[0])}`);
      fill(`in${k}-bar`, undefined, most / FACTORY.inputPerItem);
    });
    const made = total(now.output);
    fill('out', `${num(made)} of ${whole.format(FACTORY.outputCapacity)}${unit}`);
    fill('out-bar', undefined, made / FACTORY.outputCapacity);
  }

  /* Storage */

  function storageHtml(b) {
    const { output } = live();
    const crate = b.kind === 'crate';
    const slots = crate ? crateSlots(output) : Object.entries(output).map(([item, n]) => ({ item, n }));
    const size = crate ? FACTORY.crateSlots : 1;
    const cells = Array.from({ length: size }, (_, i) => {
      const slot = slots[i] ?? null;
      return slotHtml(slot, `data-take="${slot?.item ?? ''}"`, `Slot ${i + 1}`);
    }).join('');
    const mode = crate
      ? ''
      : `<div class="s-recipes" role="group" aria-label="When to send">${[
          ['pass', 'Send as it arrives'],
          ['fill', 'Fill up first'],
        ]
          .map(
            ([key, text]) =>
              `<button data-field="mode" data-value="${key}" aria-pressed="${b.mode === key}">${text}</button>`,
          )
          .join('')}</div>`;
    return `<div class="s-status"><p data-live="status"></p><progress data-live="full" max="1"></progress></div>
      <h3>${crate ? `${slots.length} of ${size} slots used` : 'One kind of goods at a time'}</h3>
      <div class="s-slots ${crate ? '' : 'one'}">${cells}</div>${mode}
      <div class="s-picks">${choices('filterIn', b.filterIn, 'Lets in')}${choices('filterOut', b.filterOut, 'Sends out')}</div>
      <div class="s-actions"><button data-act="store">Put all in</button><button class="quiet" data-act="take">Take all</button></div>`;
  }

  function storageLive(b) {
    const { output, reason } = live();
    const limit = b.kind === 'crate' ? FACTORY.crateSlots * FACTORY.crateSlot : FACTORY.siloCapacity;
    const held = total(output);
    const sends = state.colony.belts.some(line => line.from === id && !line.planned);
    const tail = reason ? problemOf(reason) : sends ? '' : 'Connect a belt to the output to send goods on.';
    fill('status', `Holds ${whole.format(held)} of ${whole.format(limit)} kg. ${tail}`.trim());
    fill('full', undefined, held / limit);
  }

  /* Robot docks */

  const crewOf = b => state.fleet?.docks.find(dock => dock.id === b.id);

  function dockHtml(b) {
    const dock = crewOf(b);
    const others = (state.fleet?.docks.length ?? 0) > 1;
    return `<div class="s-status"><p data-live="status"></p><progress data-live="full" max="1"></progress></div>
      <dl class="s-facts">
        <div><dt>Crumbs</dt><dd data-live="crew"></dd></div>
        <div><dt>Waiting for work</dt><dd data-live="idle"></dd></div>
        <div><dt>Regions left</dt><dd data-live="open"></dd></div>
        <div><dt>Works within</dt><dd>${ROBOT.radius[b.mk]} m</dd></div>
        <div><dt>Power</dt><dd>${POWER[BUILDINGS.dock.power]}</dd></div>
        <div><dt>Crumbs are built at</dt><dd>Mk.${state.fleet?.kinds.crumb.top ?? 1}</dd></div>
      </dl>
      <p>Buy Crumbs at the shop, on the Robots tab. New ones go to the nearest dock with a free slot.</p>
      ${dock?.idle && others ? '<div class="s-actions"><button data-act="moveCrew">Send waiting Crumbs to another dock</button></div>' : ''}`;
  }

  function dockLive(b) {
    const dock = crewOf(b);
    if (!dock) return;
    const { reason } = live();
    const sends = state.colony.belts.some(line => line.from === id && !line.planned);
    const tail = reason
      ? problemOf(reason)
      : sends
        ? ''
        : 'Connect a belt to the blue output to send the dust home.';
    body.querySelector('.s-status')?.classList.toggle('bad', !!reason);
    fill('status', `Holds ${whole.format(dock.held)} of ${whole.format(dock.buffer)} kg. ${tail}`.trim());
    fill('full', undefined, dock.held / dock.buffer);
    fill('crew', `${dock.crew} of ${dock.slots}`);
    fill('idle', String(dock.idle));
    fill('open', whole.format(dock.open));
  }

  function smallHtml(b) {
    let html = `<p>${controlText(BUILDINGS[b.kind].description)}</p>`;
    if (b.path) html += `<div class="s-status"><p data-live="status"></p></div>`;
    else if (b.reason) html += `<div class="s-status bad"><p>${problemOf(b.reason)}</p></div>`;
    if (b.path) html += choices('filter', b.filter, 'Carries');
    if (b.kind === 'filter' || b.kind === 'unloader') html += choices('filter', b.filter, 'Picks out');
    return html;
  }

  function beltLive() {
    const now = live();
    const held = Object.entries(now.output ?? {}).filter(([, n]) => n > 0);
    const blocked = now.reason === 'Blocked output';
    body.querySelector('.s-status')?.classList.toggle('bad', blocked);
    if (blocked) return fill('status', beltBlockage(state.colony, byId(id)));
    if (!held.length) return fill('status', 'This belt is empty.');
    const cargo = held
      .map(([item, n]) =>
        DUST.includes(item) ? `${num(n)} kg of ${goods(item)}` : `${num(n)} ${goods(item)}`,
      )
      .join(' and ');
    const full = now.reason === 'Belt at capacity' ? ' It is carrying all it can.' : '';
    fill('status', `This belt is carrying ${cargo}.${full}`);
  }

  function renderBag() {
    const p = state.players[0];
    const storage = isStorage(byId(id).kind);
    dialog.classList.toggle('wide', storage);
    find('.s-bag').hidden = !storage;
    if (!storage) return;
    for (const place of ['backpack', 'hotbar'])
      paint(
        find(`[data-bag="${place}"]`),
        p[place]
          .map((entry, i) => {
            const stack = entry !== null && typeof entry === 'object';
            const html = slotHtml(entry, stack ? `data-store="${entry.item}"` : 'disabled', `Slot ${i + 1}`);
            return html;
          })
          .join(''),
      );
  }

  // Redrawing can remove the button that was just used. Put the focus on its
  // replacement, or on Close, so the keys keep working.
  function keepFocus(draw) {
    const last = document.activeElement;
    const { act, field, value } = last?.dataset ?? {};
    draw();
    if (!dialog.open || dialog.contains(document.activeElement)) return;
    const again = field
      ? `[data-field="${field}"][data-value="${value}"]`
      : act && `[data-act="${act}"]:enabled`;
    ((again && find(again)) || find('[data-act="close"]')).focus({ preventScroll: true });
  }
  const render = () => keepFocus(draw);
  function draw() {
    if (!dialog.open) return;
    const b = byId(id);
    if (!b) return close();
    const title = `${siteName(b)} Mk.${b.mk}`;
    if (find('h2#siteTitle').textContent !== title) find('h2#siteTitle').textContent = title;
    find('.s-tag').textContent = b.path ? `${b.path.length} m long` : '';
    renderBag();
    const machine = isMachine(b.kind);
    if (b.planned)
      return paint(body, `<p>This is waiting for supplies.</p><div class="s-cost">${costRow(b.cost)}</div>`);
    const page = machine
      ? machineHtml
      : isStorage(b.kind)
        ? storageHtml
        : b.kind === 'dock'
          ? dockHtml
          : smallHtml;
    const main = page(b);
    paint(body, main + upgradeHtml(b));
    if (machine) machineLive();
    else if (isStorage(b.kind)) storageLive(b);
    else if (b.kind === 'dock') dockLive(b);
    else if (b.path) beltLive();
  }

  async function run(command) {
    if (busy) return;
    busy = true;
    status.textContent = '';
    try {
      await send(command);
    } catch (error) {
      feedback({ type: 'deny' });
      status.textContent = error.message;
    } finally {
      busy = false;
      if (dialog.open) render();
    }
  }

  dialog.onclick = event => {
    const button = event.target.closest('button');
    if (!button || button.disabled) return;
    const { act, field, value, store, take } = button.dataset;
    if (act === 'close') return close();
    if (act === 'upgrade') return run({ type: 'upgrade', target: id });
    if (act === 'store') return run({ type: 'store', target: id });
    if (act === 'moveCrew') return run({ type: 'moveCrew', dock: id });
    if (act === 'take') return run({ type: 'take', target: id });
    if (field) return run({ type: 'configure', target: id, [field]: value || null });
    if (store) return run({ type: 'store', target: id, item: store });
    if (take) return run({ type: 'take', target: id, item: take, amount: STACK });
  };
  dialog.oncancel = event => {
    event.preventDefault();
    close();
  };
  dialog.onkeydown = event => {
    const { code } = event;
    if (code.startsWith('Arrow')) {
      event.preventDefault();
      return moveFocus(dialog, code);
    }
    if (code !== 'Escape' && code !== settings.keys.interact) return;
    event.preventDefault();
    event.stopPropagation();
    if (!event.repeat) close(code !== 'Escape');
  };

  return {
    // The building whose contents the worker should keep reporting.
    get target() {
      return dialog.open ? id : null;
    },
    show(next, target) {
      state = next;
      id = target;
      status.textContent = '';
      body.dataset.html = '';
      find('[data-act="close"]').innerHTML = `${cap('interact')}Close`;
      dialog.showModal();
      render();
      body.scrollTop = 0;
      find('[data-act="close"]').focus();
    },
    hide() {
      dialog.close();
    },
    update(next) {
      state = next;
      render();
    },
  };
}
