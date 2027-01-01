import { BUILDINGS, DUST, FACTORY, goods, ITEMS, RECIPES } from '../data/factory.js';
import { BASES } from '../data/colonies.js';
import { STACK } from '../data/inventory.js';
import { NAME_LENGTH, NAMED } from '../data/interface.js';
import { drawOf, LAUNCHER, SOLAR } from '../data/power.js';
import { ROBOT } from '../data/robots.js';
import { crateSlots, isMachine, laneOf } from '../sim/flow.js';
import { rateOf, targetsFor } from '../sim/launchers.js';
import { affordable, topMk, upgradeCost } from '../sim/layout.js';
import { capacityOf, gridsOf, groundMetres, isConnector, peakOf, sunlight } from '../sim/power.js';
import { siteOf } from '../world/lattice.js';
import { describeSlot, icon } from './icons.js';
import { moveFocus } from './inventory.js';
import { cap, escape } from './keycap.js';
import { heldIn, laneName, slotLine, slotMismatch, slotTitle } from './machine-slots.js';
import { pace, whole } from './numbers.js';
import { controlText, settings } from './settings.js';

export { slotLine, slotMismatch, slotTitle };

const format = new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 });
const num = n => format.format(n || 0);
const total = stock => Object.values(stock).reduce((n, v) => n + v, 0);
const unitOf = item => (DUST.includes(item) ? ' kg' : '');
const batchAmount = (item, n) =>
  DUST.includes(item)
    ? `${whole(n)} kg ${goods(item)}`
    : `${whole(n)} ${n === 1 ? ITEMS[item].toLowerCase() : goods(item)}`;
const recipeLine = (item, rule) => {
  const takes = Object.entries(rule.inputs)
    .map(([key, n]) => batchAmount(key, n))
    .join(' and ');
  return `${takes} makes ${batchAmount(item, rule.amount)} in ${num(rule.seconds)} seconds.`;
};
// Rated draw, and what share of it the grid can give right now.
export function powerText(kind, mk, share) {
  const kw = drawOf(kind, mk);
  if (!kw) return 'None';
  if (share === undefined || share >= 0.995) return `${num(kw)} kW`;
  return share > 0 ? `${num(kw)} kW, getting ${Math.round(100 * share)}%` : `${num(kw)} kW, not connected`;
}
const REASONS = {
  'Starved of input': 'Waiting for ingredients.',
  'Blocked output': 'The output is full. Connect a belt to carry it away.',
  'Catcher full': 'This is full. Connect a belt to carry the goods away.',
  'Belt at capacity': 'This belt is carrying all it can.',
  'No power':
    'There is no power here. Landfall powers machines within 60 m. Unlock Solar power to build panels and pylons.',
  'Not linked': 'Choose where this launcher sends its capsules.',
  'Receiver full': 'The receiver is full. Connect a belt there to carry the goods away.',
  'Out of range': 'The receiver is out of range. Move one of them closer or upgrade this launcher.',
};
export const problemOf = reason => REASONS[reason] ?? (reason ? `${reason}.` : '');
const isPower = kind => SOLAR.includes(kind) || kind === 'battery' || isConnector(kind);
const isStorage = kind => kind === 'crate' || kind === 'silo';
// What the crew call it, or else what it is with its number.
export const titleOf = b => b.label ?? `${siteName(b)} ${b.id}`;
export const siteName = b => (b.kind === 'hub' ? BASES[b.site ?? 0].name : BUILDINGS[b.kind].name);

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

export function createSitePanel({ send, close, feedback, fromAbove }) {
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
        return `<span class="${have >= n ? 'met' : ''}">${icon(item)}${ITEMS[item]}: ${whole(Math.min(have, n))} of ${whole(n)}</span>`;
      })
      .join('');

  function upgradeHtml(b) {
    const mk = `<b>Mk.${b.mk}</b>`;
    if (b.mk >= topMk(state.colony, b.kind)) {
      const { max = 5 } = BUILDINGS[b.kind];
      const long = b.kind === 'launcher' && b.mk <= state.colony.level;
      const why =
        b.mk >= max
          ? 'This is as good as it gets.'
          : long
            ? 'Unlock the long-range launcher at the research lab to upgrade this.'
            : 'Raise the colony level to upgrade this.';
      return `<div class="s-mk">${mk}<p>${why}</p></div>`;
    }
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
    const rule = RECIPES[item] ?? (recipes.length === 1 ? recipes[0][1] : null);
    const shown = item ?? (recipes.length === 1 ? recipes[0][0] : null);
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
    const slots = b.kind === 'reclaimer' ? [shown].filter(Boolean) : Object.keys(rule?.inputs ?? {});
    const count = live().input?.length ?? slots.length;
    const takes = Array.from({ length: count }, (_, k) => {
      const key = slots[k];
      const spare = shown && !key;
      const need = key && rule?.inputs[key];
      const held = live().input?.[k];
      const title = spare ? 'Not needed' : slotTitle(held, key);
      const picture = heldIn(held)[0]?.[0] ?? key;
      return `<li class="${spare ? 'idle' : ''}">
        <i data-live="in${k}-icon">${picture ? icon(picture) : ''}</i>
        <div><b data-live="in${k}-name">${title}</b><small data-live="in${k}-need">${
          spare ? `Slot at ${k + 1} m` : slotLine(held, key, need, k + 1)
        }</small>
        <progress data-live="in${k}-bar" max="1"></progress></div>
        <span data-live="in${k}"></span></li>`;
    }).join('');
    const makes = b.kind === 'reclaimer' ? 'Half its raw materials' : shown ? ITEMS[shown] : 'Nothing yet';
    const recipe =
      b.kind === 'reclaimer'
        ? `Each batch takes ${FACTORY.reclaimSeconds} seconds and gives back half the raw materials.`
        : rule
          ? recipeLine(shown, rule)
          : 'Pick a recipe to see what each batch takes and how long it runs.';
    return `${buttons}
      <p class="s-recipe">${recipe}</p>
      <div class="s-status"><p data-live="status"></p><progress data-live="work" max="1"></progress></div>
      <dl class="s-facts">
        <div><dt>Output rate</dt><dd data-live="rate"></dd></div>
        <div><dt>One batch</dt><dd data-live="batch"></dd></div>
        <div><dt>Power</dt><dd data-live="power"></dd></div>
      </dl>
      <div class="s-flow">
        <section><h3>Takes</h3><ul>${takes}</ul></section>
        <span aria-hidden="true">›</span>
        <section><h3>Makes</h3><ul><li><i>${shown && b.kind !== 'reclaimer' ? icon(shown) : ''}</i>
          <div><b>${makes}</b><small>${
            rule && b.kind !== 'reclaimer'
              ? `${batchAmount(shown, rule.amount)} each batch · output at 1 m`
              : 'Output at 1 m'
          }</small><progress data-live="out-bar" max="1"></progress></div>
          <span data-live="out"></span></li></ul></section>
      </div>`;
  }

  function machineLive(b) {
    const now = live();
    const unit = unitOf(now.item);
    const needs = Object.keys(RECIPES[now.item]?.inputs ?? {});
    const mismatch = slotMismatch(now.input, needs);
    fill(
      'status',
      mismatch ||
        problemOf(now.reason) ||
        (now.working ? `Making ${goods(now.item)}.` : 'Ready for ingredients.'),
    );
    body.querySelector('.s-status')?.classList.toggle('bad', !!now.reason || !!mismatch);
    fill('work', undefined, now.progress || 0);
    fill('power', powerText(b.kind, b.mk, now.power));
    fill('rate', now.perMinute ? `${pace(now.perMinute)}${unit} a minute` : 'Not running');
    fill('batch', now.seconds ? `${num(now.seconds)} s` : 'Not chosen');
    (now.input ?? []).forEach((slot, k) => {
      const held = heldIn(slot);
      const most = Math.max(0, ...held.map(([, n]) => n));
      const need = needs[k];
      const amount = need && RECIPES[now.item]?.inputs[need];
      fill(`in${k}-name`, slotTitle(slot, need));
      fill(`in${k}-need`, slotLine(slot, need, amount, k + 1));
      const picture = held[0]?.[0] ?? need;
      const mark = body.querySelector(`[data-live="in${k}-icon"]`);
      if (mark && picture && mark.dataset.item !== picture) {
        mark.dataset.item = picture;
        mark.innerHTML = icon(picture);
      }
      fill(`in${k}`, `${whole(most)} of ${FACTORY.inputPerItem}${unitOf(held[0]?.[0])}`);
      fill(`in${k}-bar`, undefined, most / FACTORY.inputPerItem);
    });
    const made = total(now.output);
    fill('out', `${whole(made)} of ${whole(FACTORY.outputCapacity)}${unit}`);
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
    fill('status', `Holds ${whole(held)} of ${whole(limit)} kg. ${tail}`.trim());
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
        <div><dt>Power</dt><dd data-live="power"></dd></div>
        <div><dt>Crumbs are built at</dt><dd>Mk.${state.fleet?.kinds.crumb.top ?? 1}</dd></div>
      </dl>
      ${dock ? dustsHtml(dock) + bringHtml(b, dock) : ''}
      <p>Buy Crumbs at the shop, on the Robots tab. New ones go to the nearest dock with a free slot.</p>
      ${dock?.idle && others ? '<div class="s-actions"><button data-act="moveCrew">Send waiting Crumbs to another dock</button></div>' : ''}`;
  }

  // Which dusts this dock's Crumbs go for. They take the nearest of them.
  const tiersOf = () => DUST.map((_, tier) => tier).filter(tier => tier && tier <= state.colony.level + 1);
  function dustsHtml(dock) {
    const top = state.fleet.kinds.crumb.top;
    const rows = tiersOf().map(tier => {
      const left = dock.byTier[tier];
      const note =
        tier > top ? `Needs Crumb Mk.${tier}` : left ? `${whole(left)} regions left` : 'None in reach';
      const on = !dock.dusts || dock.dusts.includes(tier);
      return `<button data-act="dust" data-value="${tier}" aria-pressed="${on}">${icon(DUST[tier])}${ITEMS[DUST[tier]]}<small>${note}</small></button>`;
    });
    return `<h3>Sweeps</h3><div class="s-recipes s-links" role="group" aria-label="Dusts this dock sweeps">${rows.join('')}</div>`;
  }
  function toggled(tier) {
    const { dusts } = crewOf(byId(id));
    const on = dusts ?? tiersOf();
    const next = on.includes(tier) ? on.filter(t => t !== tier) : [...on, tier];
    // Dusts the colony has not met yet stay wanted only while nothing is left out.
    return tiersOf().every(t => next.includes(t)) ? null : next.filter(t => tiersOf().includes(t));
  }

  function bringHtml(b, dock) {
    const others = state.fleet.docks
      .filter(other => other.id !== b.id && other.crew)
      .map(other => {
        const site = byId(other.id);
        return {
          key: other.id,
          name: escape(titleOf(site)),
          n: other.crew,
          idle: other.idle,
          metres: groundMetres(state.world, siteOf(state.world, site), siteOf(state.world, b)),
        };
      })
      .sort((a, c) => a.metres - c.metres)
      .slice(0, 12);
    if (state.fleet.strays) others.unshift({ key: 'none', name: 'No dock', n: state.fleet.strays, idle: 0 });
    const free = Math.max(0, dock.slots - dock.crew);
    const rows = others.map(({ key, name, n, idle, metres }) => {
      const buttons = [1, 5]
        .filter(count => count === 1 || Math.min(n, free) > 1)
        .map(
          count =>
            `<button data-act="bring" data-value="${key}" data-count="${count}" ${free ? '' : 'disabled'}>Bring ${count === 1 ? 'one' : `up to ${count}`}</button>`,
        );
      const note = [metres && `${farText(metres)} away`, idle && `${idle} waiting`]
        .filter(Boolean)
        .join(', ');
      return `<li><span>${name}: ${n} ${n === 1 ? 'Crumb' : 'Crumbs'}<small>${note}</small></span>${buttons.join('')}</li>`;
    });
    return `${rows.length ? `<h3>Bring Crumbs here</h3><ul class="s-crews">${rows.join('')}</ul>` : ''}
      ${state.fleet.docks.length > 1 ? `<div class="s-actions"><button data-act="stay" aria-pressed="${dock.stay}">${dock.stay ? 'They stay here when the work runs out' : 'They move on when the work runs out'}</button></div>` : ''}`;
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
    fill('status', `Holds ${whole(dock.held)} of ${whole(dock.buffer)} kg. ${tail}`.trim());
    fill('full', undefined, dock.held / dock.buffer);
    fill('crew', `${dock.crew} of ${dock.slots}`);
    fill('idle', String(dock.idle));
    fill('open', whole(dock.open));
    fill('power', powerText(b.kind, b.mk, live().power));
  }

  /* Power */

  // The grid this building is on, as the last report had it.
  function gridOf(b) {
    const root = gridsOf(state.world, state.colony).of.get(b.id);
    return state.stats?.power.grids.find(grid => grid.id === root);
  }
  const minutes = seconds =>
    seconds < 90 ? `${Math.max(1, Math.round(seconds))} seconds` : `${Math.round(seconds / 60)} minutes`;

  function powerHtml(b) {
    const facts = [
      ['Grid makes', 'made'],
      ['Grid needs', 'wanted'],
      ['Stored', 'stored'],
    ];
    if (SOLAR.includes(b.kind)) facts.unshift(['At full sun', 'peak']);
    return `<div class="s-status"><p data-live="status"></p><progress data-live="full" max="1"></progress></div>
      <dl class="s-facts">${facts.map(([name, key]) => `<div><dt>${name}</dt><dd data-live="${key}"></dd></div>`).join('')}</dl>
      <p>${controlText(BUILDINGS[b.kind].description)}</p>`;
  }

  function powerLive(b) {
    const { colony, world } = state;
    const grid = gridOf(b);
    const now = live();
    fill('made', `${num(grid?.made)} kW`);
    fill('wanted', `${num(grid?.wanted)} kW`);
    fill('stored', grid?.capacity ? `${num(grid.stored)} of ${num(grid.capacity)} kWh` : 'No batteries');
    const short = grid && grid.share < 0.995;
    let text, share;
    if (SOLAR.includes(b.kind)) {
      const peak = peakOf(colony, b.mk);
      fill('peak', `${num(peak)} kW`);
      share = (now.made || 0) / peak;
      const storm =
        sunlight({ ...colony, weather: null }, siteOf(world, b)) > sunlight(colony, siteOf(world, b));
      text = !now.made
        ? 'The sun is down here. It makes nothing until morning.'
        : `Making ${num(now.made)} kW.${storm ? ' A storm is blocking most of the sun.' : ''}`;
    } else if (b.kind === 'battery') {
      const most = capacityOf(colony, b.mk);
      share = (now.charge || 0) / most;
      const drain = (grid?.wanted ?? 0) - (grid?.made ?? 0);
      const left = grid?.stored > 0 && drain > 0.05 ? (3600 * grid.stored) / drain : 0;
      text = `Holds ${num(now.charge)} of ${num(most)} kWh. ${
        left
          ? `The grid can run for ${minutes(left)} on its batteries.`
          : share >= 0.995
            ? 'It is full.'
            : drain < -0.05
              ? 'It is charging.'
              : ''
      }`;
    } else {
      share = grid ? grid.share : 0;
      text = !grid
        ? 'Nothing here makes power. Connect Landfall, a panel or a battery.'
        : !grid.users
          ? 'No machine is connected yet.'
          : short
            ? `Every machine on this grid is running at ${Math.round(100 * grid.share)}%. Build more panels or batteries.`
            : `Powering ${grid.users} ${grid.users === 1 ? 'building' : 'buildings'} in full.`;
    }
    body.querySelector('.s-status')?.classList.toggle('bad', !!short);
    fill('status', text.trim());
    fill('full', undefined, share);
  }

  /* Launchers and receivers */

  const siteId = row => escape(titleOf(byId(row.id)));
  const farText = metres => (metres < 1000 ? `${whole(metres)} m` : `${num(metres / 1000)} km`);

  function launcherHtml(b) {
    const targets = targetsFor(state.world, state.colony, b);
    const range = LAUNCHER.range[b.mk];
    return `<div class="s-status"><p data-live="status"></p><progress data-live="full" max="1"></progress></div>
      <dl class="s-facts">
        <div><dt>Reaches</dt><dd>${range === Infinity ? 'Anywhere' : farText(range)}</dd></div>
        <div><dt>One capsule</dt><dd>${LAUNCHER.payload[b.mk]} kg</dd></div>
        <div><dt>Fires</dt><dd data-live="rate"></dd></div>
        <div><dt>Power</dt><dd data-live="power"></dd></div>
      </dl>
      <h3>Sends capsules to</h3>
      <div class="s-actions"><button data-act="above">Choose from above</button></div>
      ${
        targets.length
          ? `<div class="s-recipes s-links" role="group" aria-label="Sends capsules to">${targets
              .slice(0, 40)
              .map(
                row =>
                  `<button data-link="${row.id}" aria-pressed="${b.link === row.id}">${siteId(row)}<small>${farText(row.metres)} away</small></button>`,
              )
              .join('')}</div>`
          : '<p>Nothing in range can catch a capsule. Build a receiver, or a hopper Mk.3 or better.</p>'
      }`;
  }

  function launcherLive(b) {
    const { output, reason, power } = live();
    const held = total(output);
    const payload = LAUNCHER.payload[b.mk];
    fill('rate', `${num(rateOf(state.colony, b, power ?? 1))} a minute`);
    fill('power', powerText(b.kind, b.mk, power));
    fill('full', undefined, Math.min(1, held / payload));
    const bad = !!reason && reason !== 'Starved of input';
    body.querySelector('.s-status')?.classList.toggle('bad', bad);
    fill(
      'status',
      reason
        ? bad
          ? problemOf(reason)
          : 'Waiting for goods. Connect a belt to the orange input.'
        : `Holds ${whole(held)} kg.`,
    );
  }

  function receiverHtml(b) {
    const from = state.colony.buildings.filter(other => other.link === b.id && !other.planned);
    return `<div class="s-status"><p data-live="status"></p><progress data-live="full" max="1"></progress></div>
      <p>${from.length ? `${from.length} ${from.length === 1 ? 'launcher sends' : 'launchers send'} capsules here.` : 'No launcher sends capsules here yet. Open a launcher to choose this receiver.'}</p>
      ${from.length ? '<div class="s-actions"><button data-act="above">See the launchers from above</button></div>' : ''}`;
  }

  function receiverLive() {
    const { output, reason } = live();
    const held = total(output);
    body.querySelector('.s-status')?.classList.toggle('bad', !!reason);
    fill(
      'status',
      `Holds ${whole(held)} of ${whole(FACTORY.receiverCapacity)} kg. ${problemOf(reason)}`.trim(),
    );
    fill('full', undefined, held / FACTORY.receiverCapacity);
  }

  // Which of three outputs is the special one. It has a yellow arrow outside.
  function laneHtml(b, label) {
    const { belts, buildings } = state.colony;
    const ways = [0, 1, 2].map(lane => {
      const belt = belts.find(line => line.from === b.id && line.port === lane);
      const end = belt && buildings.find(other => other.id === belt.to);
      const where = !belt ? 'No belt' : end ? `To the ${siteName(end).toLowerCase()}` : 'Has a belt';
      return `<button data-field="lane" data-value="${lane}" aria-pressed="${laneOf(b) === lane}">${laneName(lane)}<small>${where}</small></button>`;
    });
    return `<h3>${label}</h3><div class="s-recipes s-links" role="group" aria-label="${label}">${ways.join('')}</div>`;
  }

  const nameHtml = b =>
    NAMED.includes(b.kind)
      ? `<label class="s-name">Name <input data-name maxlength="${NAME_LENGTH}" autocomplete="off" spellcheck="false" placeholder="${siteName(b)} ${b.id}" value="${escape(b.label ?? '')}"></label>`
      : '';

  function smallHtml(b) {
    let html = `<p>${controlText(BUILDINGS[b.kind].description)}</p>`;
    if (b.path) html += `<div class="s-status"><p data-live="status"></p></div>`;
    else if (b.reason) html += `<div class="s-status bad"><p>${problemOf(b.reason)}</p></div>`;
    if (b.path) html += choices('filter', b.filter, 'Carries');
    if (b.kind === 'filter') html += laneHtml(b, `${ITEMS[b.filter] ?? 'Your pick'} goes out at the`);
    if (b.kind === 'priority') html += laneHtml(b, 'Fill this output first');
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
        DUST.includes(item) ? `${whole(n)} kg of ${goods(item)}` : `${whole(n)} ${goods(item)}`,
      )
      .join(' and ');
    const full = now.reason === 'Belt at capacity' ? ' It is carrying all it can.' : '';
    fill('status', `This belt is carrying ${cargo}.${full}`);
  }

  const PAGES = {
    dock: [dockHtml, dockLive],
    launcher: [launcherHtml, launcherLive],
    receiver: [receiverHtml, receiverLive],
  };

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
    const { act, field, value, link } = last?.dataset ?? {};
    draw();
    if (!dialog.open || dialog.contains(document.activeElement)) return;
    const again = field
      ? `[data-field="${field}"][data-value="${value}"]`
      : link
        ? `[data-link="${link}"]`
        : act && `[data-act="${act}"]:enabled`;
    ((again && find(again)) || find('[data-act="close"]')).focus({ preventScroll: true });
  }
  const render = () => keepFocus(draw);
  function draw() {
    if (!dialog.open) return;
    const b = byId(id);
    if (!b) return close();
    const title = b.label ?? `${siteName(b)} Mk.${b.mk}`;
    if (find('h2#siteTitle').textContent !== title) find('h2#siteTitle').textContent = title;
    find('.s-tag').textContent = b.path
      ? `${b.path.length} m long`
      : b.label
        ? `${siteName(b)} Mk.${b.mk}`
        : '';
    renderBag();
    const machine = isMachine(b.kind);
    if (b.planned)
      return paint(body, `<p>This is waiting for supplies.</p><div class="s-cost">${costRow(b.cost)}</div>`);
    const page = machine
      ? machineHtml
      : isStorage(b.kind)
        ? storageHtml
        : (PAGES[b.kind]?.[0] ?? (isPower(b.kind) ? powerHtml : smallHtml));
    const main = page(b);
    // Never redraw under someone who is typing.
    if (!body.contains(document.activeElement) || document.activeElement.tagName !== 'INPUT')
      paint(body, main + nameHtml(b) + upgradeHtml(b));
    if (machine) machineLive(b);
    else if (isStorage(b.kind)) storageLive(b);
    else if (PAGES[b.kind]) PAGES[b.kind][1](b);
    else if (isPower(b.kind)) powerLive(b);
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
    const { act, field, value, store, take, link } = button.dataset;
    if (act === 'close') return close();
    if (act === 'upgrade') return run({ type: 'upgrade', target: id });
    if (act === 'store') return run({ type: 'store', target: id });
    if (act === 'moveCrew') return run({ type: 'moveCrew', dock: id });
    if (act === 'above')
      return fromAbove(
        byId(id).kind === 'launcher' ? id : state.colony.buildings.find(b => b.link === id).id,
      );
    if (act === 'stay') return run({ type: 'dockStay', dock: id, on: !crewOf(byId(id)).stay });
    if (act === 'dust') return run({ type: 'dockDusts', dock: id, tiers: toggled(Number(value)) });
    if (act === 'bring')
      return run({
        type: 'bringCrew',
        dock: id,
        from: value === 'none' ? null : Number(value),
        count: Number(button.dataset.count),
      });
    if (act === 'take') return run({ type: 'take', target: id });
    // Choosing the current target again breaks the link.
    if (link)
      return run({ type: 'link', target: id, to: byId(id).link === Number(link) ? null : Number(link) });
    if (field === 'lane') return run({ type: 'configure', target: id, lane: Number(value) });
    if (field) return run({ type: 'configure', target: id, [field]: value || null });
    if (store) return run({ type: 'store', target: id, item: store });
    if (take) return run({ type: 'take', target: id, item: take, amount: STACK });
  };
  dialog.onchange = event => {
    if (event.target.matches('[data-name]')) run({ type: 'name', target: id, text: event.target.value });
  };
  dialog.oncancel = event => {
    event.preventDefault();
    close();
  };
  dialog.onkeydown = event => {
    const { code, target } = event;
    if (target.matches('[data-name]') && code !== 'Escape') {
      event.stopPropagation();
      if (code === 'Enter') target.blur();
      return;
    }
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
