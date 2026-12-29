import { BUILDINGS, ITEMS } from '../data/factory.js';
import { KIT, TOOLS, VEHICLES } from '../data/kit.js';
import { LEVELS, ADVANCEMENTS } from '../data/progression.js';
import { rackOf } from '../sim/slots.js';
import { regionOf } from '../world/lattice.js';
import { controlText } from './settings.js';

const tabs = {
  advancements: 'Advancements',
  project: 'Colony project',
  research: 'Research',
  kit: 'Suit and fleet',
  inventory: 'Hub stock',
  stats: 'Production',
};
const moduleNames = Object.fromEntries(
  ADVANCEMENTS.flat()
    .filter(a => a.ability)
    .map(a => [a.ability, a.name]),
);
const format = new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 });
const num = n => format.format(n || 0);
const card = (title, body, action = '') => `<article><div><h3>${title}</h3>${body}</div>${action}</article>`;
const badge = text => `<span class="tag">${text}</span>`;

function historyGraph(history) {
  const peak = Math.max(1, ...history.flat());
  const points = i =>
    history
      .map(([made, used], j) => `${(j + 10 - history.length) * 20},${38 - (36 * (i ? used : made)) / peak}`)
      .join(' ');
  return `<svg viewBox="0 0 185 40" aria-label="Made and used over ten minutes" role="img">
    <path d="M0 2H185M0 20H185M0 38H185" stroke="#ead9d5"/>
    <polyline points="${points(0)}" stroke="#0b6fc4" stroke-width="3" fill="none"/>
    <polyline points="${points(1)}" stroke="#b4481f" stroke-width="2" fill="none"/>
  </svg>`;
}

export function createHub({ send, close, focus }) {
  const dialog = document.createElement('dialog');
  dialog.id = 'colonyPanel';
  dialog.setAttribute('aria-labelledby', 'colonyName');
  dialog.innerHTML = `<header><h2 id="colonyName"></h2><button>Back to work</button></header>
    <nav>${Object.entries(tabs)
      .map(([k, title]) => `<button data-tab="${k}">${title}</button>`)
      .join('')}</nav>
    <section tabindex="0"></section><footer role="status"></footer>`;
  document.body.append(dialog);
  const page = dialog.querySelector('section'),
    status = dialog.querySelector('footer');
  let state,
    pageKey,
    last,
    actions,
    busy = false;
  function button(title, command, disabled = false) {
    const id = actions.push(command) - 1;
    return `<button data-cmd="${id}" ${disabled ? 'disabled' : ''}>${title}</button>`;
  }
  function offers(rows, label) {
    const hub = state.colony.hub;
    return [...rows]
      .sort((a, b) => Number(!!a.done) - Number(!!b.done))
      .map(row => {
        const cost = Object.entries(row.cost);
        const available = cost.every(([k, n]) => (hub[k] || 0) >= n);
        const amounts = cost
          .map(
            ([k, n]) =>
              `<span class="${(hub[k] || 0) >= n ? 'met' : ''}">${ITEMS[k]} ${num(hub[k])} / ${num(n)}</span>`,
          )
          .join('');
        const rank = row.cap ? ` · ${row.rank} / ${row.cap}` : '';
        const action = row.done
          ? badge('Complete')
          : !row.command
            ? badge('Locked')
            : button(label, row.command, !available);
        return card(
          row.name + rank,
          `<p>${controlText(row.description)}</p>${row.done ? '' : `<div class="parts">${amounts}</div>`}`,
          action,
        );
      })
      .join('');
  }
  function project() {
    const phase = state.progress.phase;
    if (!phase) return card('Frostline', 'Every kind of dust is now within reach. Finish the survey.');
    let html = card(
      `${LEVELS[state.colony.level + 1]} · ${phase.index + 1} of 3`,
      `<p>${phase.name}</p><p>Reward: ${phase.reward}.</p>`,
      button(phase.active ? 'Stop deliveries' : 'Start deliveries', {
        type: 'project',
        active: !phase.active,
      }),
    );
    html +=
      '<p>While deliveries are on, the project takes goods from the hub automatically. Pause an item to keep it for construction.</p>';
    for (const [item, n] of Object.entries(phase.cost)) {
      const paid = phase.delivered[item] || 0;
      html += card(
        ITEMS[item],
        `<p>${num(paid)} / ${num(n)} delivered · ${num(state.colony.hub[item])} in hub</p>
        <progress value="${paid}" max="${n}"></progress>`,
        button(
          phase.paused.includes(item) ? 'Resume item' : 'Pause item',
          { type: 'pauseItem', item },
          paid >= n,
        ),
      );
    }
    return html;
  }
  function kit() {
    const p = state.players[0],
      { colony, progress } = state;
    let html = `<h2>Suit modules · ${p.modules.length} / ${colony.level}</h2>
      <p>Change modules within ${KIT.hubRange} m of a hub. Foundry gives you your first slot.</p>`;
    for (const module of p.abilities)
      html += card(
        moduleNames[module],
        '',
        button(p.modules.includes(module) ? 'Remove' : 'Fit module', { type: 'slot', module }),
      );
    const racked = rackOf(p);
    if (racked.length)
      html += '<h2>Tool rack</h2><p>Tools that aren’t on your hotbar or in your backpack.</p>';
    for (const tool of racked)
      html += card(TOOLS[tool].name, '', button('Take in hand', { type: 'equip', tool }));
    if (colony.vehicles.length)
      html += '<h2>Vehicles</h2><p>Collect a vehicle near the hub. Hold Run to travel without sweeping.</p>';
    for (const v of colony.vehicles) {
      const active = p.vehicle === v.id;
      html += card(
        `${VEHICLES[v.kind].name} Mk.${v.mk}`,
        `${num(v.tank)} kg aboard`,
        button(active ? 'Get out' : 'Drive', { type: 'drive', vehicle: active ? null : v.id }),
      );
    }
    if (progress.upgrades.length) html += '<h2>Mk upgrades</h2>' + offers(progress.upgrades, 'Upgrade');
    return html;
  }
  function production() {
    const { stats, colony } = state;
    const sites = new Map(colony.buildings.map(b => [b.id, b]));
    for (const line of colony.belts) sites.set(line.id, line);
    const label = id => `${BUILDINGS[sites.get(id)?.kind]?.name ?? 'Landfall'} ${id}`;
    let html = stats.flags.length ? '<h2>Needs attention</h2>' : '';
    for (const flag of stats.flags) {
      const b = sites.get(flag.id);
      if (b)
        html += card(
          label(flag.id),
          flag.reason,
          button('View site', { region: b.region ?? regionOf(state.world, b.path[0]) }),
        );
    }
    html +=
      '<h2>Throughput</h2><p>Per minute · Last ten minutes. Blue shows goods made, rust shows goods used.</p>';
    for (const item of stats.items) {
      const { makers, users } = item;
      html += card(
        ITEMS[item.id],
        `<p>${num(item.made)} made · ${num(item.used)} used</p>
        ${makers.length ? `<p>Made by ${makers.map(label).join(', ')}</p>` : ''}
        ${users.length ? `<p>Used by ${users.map(label).join(', ')}</p>` : ''}`,
        historyGraph(item.history),
      );
    }
    return html;
  }
  function render() {
    if (!dialog.open || !state.progress) return;
    actions = [];
    const { progress, colony } = state;
    dialog.querySelector('h2').textContent = `${progress.levelName} · ${tabs[pageKey]}`;
    let html;
    switch (pageKey) {
      case 'inventory':
        html =
          controlText(
            '<p>All hubs share these supplies. Hold E at the deposit station to add what you’re carrying.</p>',
          ) +
          '<div class="stock">' +
          Object.entries(ITEMS)
            .map(([k, name]) => `<div>${name}<b>${num(colony.hub[k])}</b></div>`)
            .join('') +
          '</div>';
        break;
      case 'advancements':
        html = offers(progress.advancements, 'Unlock');
        break;
      case 'research':
        html = offers(progress.research, 'Research');
        break;
      case 'project':
        html = project();
        break;
      case 'kit':
        html = kit();
        break;
      case 'stats':
        html = production();
        break;
    }
    if (html === last) return;
    const active = document.activeElement.dataset.cmd;
    const scroll = page.scrollTop;
    page.innerHTML = last = html;
    page.scrollTop = scroll;
    if (active) page.querySelector(`[data-cmd="${active}"]`)?.focus({ preventScroll: true });
  }
  function select(key) {
    pageKey = key;
    status.textContent = '';
    for (const b of dialog.querySelectorAll('[data-tab]'))
      b.setAttribute('aria-pressed', String(b.dataset.tab === key));
    page.scrollTop = 0;
    render();
  }
  dialog.oncancel = e => {
    e.preventDefault();
    close();
  };
  dialog.querySelector('header button').onclick = close;
  dialog.onclick = async e => {
    const { cmd, tab } = e.target.dataset;
    if (tab) return select(tab);
    if (cmd == null || busy) return;
    const action = actions[cmd];
    if (action.region != null) return focus(action.region);
    const offer = [
      ...state.progress.advancements,
      ...state.progress.research,
      ...state.progress.upgrades,
    ].find(row => row.command === action);
    busy = true;
    try {
      await send(action);
      if (['equip', 'drive'].includes(action.type)) return close();
      if (offer?.tool != null) {
        const p = state.players[0];
        const slot = p.hotbar.indexOf(offer.tool);
        const place =
          slot >= 0
            ? `in hotbar slot ${slot + 1}`
            : p.backpack.includes(offer.tool)
              ? 'in your backpack'
              : 'on the rack in Suit and fleet';
        status.textContent = `${offer.name} unlocked. It’s ${place}.`;
      } else if (offer) status.textContent = `${offer.name} unlocked.`;
      else if (action.type === 'project')
        status.textContent = state.progress.phase?.active ? 'Deliveries started.' : 'Deliveries stopped.';
      else if (action.type === 'pauseItem')
        status.textContent = `${ITEMS[action.item]} deliveries ${state.progress.phase?.paused.includes(action.item) ? 'paused' : 'resumed'}.`;
      else status.textContent = '';
      render();
    } catch (err) {
      status.textContent = err.message;
    } finally {
      busy = false;
    }
  };
  return {
    show(key) {
      dialog.showModal();
      select(key);
    },
    hide() {
      dialog.close();
    },
    update(s) {
      state = s;
      render();
    },
  };
}
