// Orders for a robot dock: how many robots it asks for, how urgent it is and which dusts it
// sweeps. The dock's own panel and the robot controller share them.
import { DUST, ITEMS } from '../data/factory.js';
import { ROBOTS } from '../data/robots.js';
import { icon } from './icons.js';
import { whole } from './numbers.js';

const RANKS = [
  [2, 'High'],
  [1, 'Normal'],
  [0, 'Low'],
];
const many = (n, { name, plural }) => `${whole(n)} ${n === 1 ? name : plural}`;

// How a dock is doing for one kind, in a sentence or two.
export function askText(kind, ask) {
  const robot = ROBOTS[kind];
  if (!ask) return kind === 'crumb' ? 'None here yet.' : 'None asked for. They go wherever there is dust.';
  const { wanted, need, crew } = ask;
  if (!wanted) return `${many(crew, robot)} here. They leave when another dock asks for them.`;
  if (!need)
    return crew
      ? 'Nothing left to sweep here, so they may leave.'
      : 'Nothing left to sweep here. They come back when there is dust.';
  if (crew < need) return `${whole(crew)} of ${whole(wanted)} here, waiting for ${whole(need - crew)} more.`;
  if (need < wanted)
    return `${whole(crew)} of ${whole(wanted)} here. That is enough for the ${whole(need)} ${need === 1 ? 'region' : 'regions'} left.`;
  return `${whole(crew)} of ${whole(wanted)} here.`;
}

export function asksHtml(dock, { fleet }) {
  const rows = Object.entries(ROBOTS)
    .filter(([kind]) => fleet.kinds[kind].open)
    .map(([kind, { plural }]) => {
      const ask = dock.asks[kind];
      const wanted = ask?.wanted ?? 0;
      const most = kind === 'crumb' ? dock.slots : Infinity;
      const step = (by, text) =>
        `<button data-act="wants" data-kind="${kind}" data-value="${by}" aria-label="${plural} wanted: ${by > 0 ? 'add' : 'remove'} ${Math.abs(by)}" ${(by < 0 ? !wanted : wanted >= most) ? 'disabled' : ''}>${text}</button>`;
      return `<div class="d-ask"><b>${plural}</b><div class="d-steps">${step(-5, '−5')}${step(-1, '−')}<output>${wanted ? whole(wanted) : kind === 'crumb' ? 'Any' : 'None'}</output>${step(1, '+')}${step(5, '+5')}</div><small class="${ask && ask.crew < ask.need ? 'short' : ''}">${askText(kind, ask)}</small></div>`;
    })
    .join('');
  return `<h3>Robots wanted</h3>${rows}
    <h3>Priority</h3><div class="d-ranks" role="group" aria-label="Priority">${RANKS.map(
      ([rank, name]) =>
        `<button data-act="rank" data-value="${rank}" aria-pressed="${dock.rank === rank}">${name}</button>`,
    ).join('')}</div>
    <p>A dock with a higher priority fills first, and can take robots from docks below it.</p>`;
}

// Which dusts this dock's robots go for. They take the nearest of them.
const tiersOf = ({ colony }) => DUST.map((_, tier) => tier).filter(tier => tier && tier <= colony.level + 1);
export function dustsHtml(dock, state) {
  const { top } = state.fleet.kinds.crumb;
  const rows = tiersOf(state).map(tier => {
    const left = dock.byTier[tier];
    const note =
      tier > top ? `Needs Crumb Mk.${tier}` : left ? `${whole(left)} regions left` : 'None in reach';
    const on = !dock.dusts || dock.dusts.includes(tier);
    return `<button data-act="dust" data-value="${tier}" aria-pressed="${on}">${icon(DUST[tier])}${ITEMS[DUST[tier]]}<small>${note}</small></button>`;
  });
  return `<h3>Sweeps</h3><div class="s-recipes s-links" role="group" aria-label="Dusts this dock sweeps">${rows.join('')}</div>`;
}
function toggled(dock, state, tier) {
  const all = tiersOf(state);
  const on = dock.dusts ?? all;
  const next = (on.includes(tier) ? on.filter(t => t !== tier) : [...on, tier]).filter(t => all.includes(t));
  // Dusts the colony has not met yet stay wanted only while nothing is left out.
  return all.every(t => next.includes(t)) ? null : next;
}

// The command behind a button from here, or null when it is not one of these.
export function dockOrder({ act, kind, value }, dock, state) {
  const n = Number(value);
  if (act === 'wants') {
    const most = kind === 'crumb' ? dock.slots : Infinity;
    const count = Math.max(0, Math.min(most, (dock.asks[kind]?.wanted ?? 0) + n));
    return { type: 'dockWants', dock: dock.id, kind, count };
  }
  if (act === 'rank') return { type: 'dockRank', dock: dock.id, rank: n };
  if (act === 'dust') return { type: 'dockDusts', dock: dock.id, tiers: toggled(dock, state, n) };
  if (act === 'moveCrew') return { type: 'moveCrew', dock: dock.id };
  return null;
}
