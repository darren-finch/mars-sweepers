import { BUILDINGS, ITEMS } from '../data/factory.js';
import { regionOf } from '../world/lattice.js';
import { icon } from './icons.js';
import { cap, withKeys } from './keycap.js';
import { problemOf } from './site-panel.js';
import { createStation, num } from './station.js';

const one = new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 });
const rate = n => one.format(n || 0);

function graph(history) {
  const peak = Math.max(1, ...history.flat());
  const points = i =>
    history
      .map(([made, used], j) => `${(j + 10 - history.length) * 20},${38 - (36 * (i ? used : made)) / peak}`)
      .join(' ');
  return `<svg viewBox="0 0 185 40" aria-label="Made and used over the last ten minutes" role="img">
    <path d="M0 2H185M0 20H185M0 38H185" stroke="#ead9d5"/>
    <polyline points="${points(0)}" stroke="#0b6fc4" stroke-width="3" fill="none"/>
    <polyline points="${points(1)}" stroke="#b4481f" stroke-width="2" fill="none"/></svg>`;
}

function stock({ state }) {
  const made = new Map(state.stats.items.map(row => [row.id, row]));
  return `<p>${withKeys('Every hub shares these supplies. {hold interact}at the deposit station to add what you carry.')}</p>
    <div class="stock">${Object.entries(ITEMS)
      .map(([item, name]) => {
        const { made: up = 0, used = 0 } = made.get(item) ?? {};
        const net = up - used;
        const change =
          Math.abs(net) < 0.05
            ? ''
            : `<small class="${net > 0 ? 'up' : 'down'}">${net > 0 ? '+' : '−'}${rate(Math.abs(net))} a minute</small>`;
        return `<div>${icon(item)}<span>${name}${change}</span><b>${num(state.colony.hub[item])}</b></div>`;
      })
      .join('')}</div>`;
}

function production({ state, button }) {
  const { stats, colony } = state;
  const sites = new Map([...colony.buildings, ...colony.belts].map(b => [b.id, b]));
  const label = id =>
    `${sites.get(id)?.kind === 'hub' ? 'Landfall' : (BUILDINGS[sites.get(id)?.kind]?.name ?? 'Landfall')} ${id}`;
  let html = '';
  const flags = stats.flags.filter(flag => sites.has(flag.id));
  if (flags.length) html += '<h3 class="heading">Needs attention</h3>';
  for (const { id, reason } of flags) {
    const b = sites.get(id);
    const region = b.region ?? regionOf(state.world, b.path[0]);
    html += `<article><div><h3>${label(id)}</h3><p>${problemOf(reason)}</p></div>${button('View site', { view: region }, { style: 'quiet' })}</article>`;
  }
  const active = stats.items.filter(row => row.made || row.used || row.makers.length || row.users.length);
  html += '<h3 class="heading">Made and used each minute</h3>';
  if (!active.length) return `${html}<p>Nothing is being made yet. Build a kiln to get started.</p>`;
  html += '<p>Blue shows goods made and rust shows goods used, over the last ten minutes.</p>';
  for (const { id, made, used, history, makers, users } of active)
    html += `<article><div><h3>${icon(id)}${ITEMS[id]}</h3><p><b>${rate(made)} made</b> and <b>${rate(used)} used</b>.</p>
      ${makers.length ? `<p>Made by ${makers.map(label).join(', ')}.</p>` : ''}${users.length ? `<p>Used by ${users.map(label).join(', ')}.</p>` : ''}</div>${graph(history)}</article>`;
  return html;
}

// The same screen hangs in the shop and sits in the contractor's hand.
export function createMonitor({ close, focus }) {
  const station = createStation({
    id: 'monitorPanel',
    title: 'Resources monitor',
    tabs: { stock: 'Hub stock', production: 'Production' },
    pages: { stock, production },
    close,
    async onCommand({ view }) {
      focus(view);
    },
  });
  let handheld = false;
  // Right click opens the handheld monitor, so right click also puts it away. Act on
  // the press: letting go of the opening click also sends a contextmenu event here.
  station.dialog.addEventListener('contextmenu', event => event.preventDefault());
  station.dialog.addEventListener('pointerdown', event => {
    if (handheld && event.button === 2) close();
  });
  return {
    ...station,
    show(state, inHand) {
      handheld = inHand;
      station.show(state);
      if (inHand) station.dialog.querySelector('[data-close]').innerHTML = `${cap('rightClick')}Close`;
    },
  };
}
