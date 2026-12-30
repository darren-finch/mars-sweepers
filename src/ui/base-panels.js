// Small windows for the outlying bases and the way between them, and the colony's
// records: memos, recordings and statistics.
import { BASES } from '../data/colonies.js';
import { LOGS } from '../data/memos.js';
import { memoOf } from '../sim/memos.js';
import { rideSeconds, stopNear, stopsOf } from '../sim/transit.js';
import { controlText } from './settings.js';
import { covers, createStation, needs, num } from './station.js';

const row = (title, body, action = '') => `<article><div><h3>${title}</h3>${body}</div>${action}</article>`;

export function createControlsPanel({ send, close, site }) {
  const offer = state => state.progress.advancements.find(r => r.base === site());
  return createStation({
    id: 'controlsPanel',
    title: 'Base controls',
    tabs: { power: 'Power' },
    pages: {
      power({ state, button }) {
        const base = offer(state);
        if (!base) return '<p>These controls need plans from a later colony level.</p>';
        if (base.done) return `<p>${base.name} has power again. Go in.</p>`;
        const ready = base.command && covers(base.cost, state.colony.hub);
        return `<article><div><h3>${base.name}</h3><p>${controlText(base.description)}</p>
          ${needs(base.cost, state.colony.hub)}
          <p>Supplies come straight from the hub, however far away it is.</p></div></article>
          ${button('Turn the power on', base.command ?? {}, { disabled: !ready, style: 'big' })}`;
      },
    },
    close,
    async onCommand(command) {
      await send(command);
      close();
    },
  });
}

const seconds = n => `${Math.round(n)} seconds`;

export function createTransitPanel({ send, close }) {
  return createStation({
    id: 'transitPanel',
    title: 'Transit pods',
    tabs: { stops: 'Stops' },
    pages: {
      stops({ state, button }) {
        const { world, colony } = state;
        const [player] = state.players;
        const here = stopNear(state, player);
        const others = stopsOf(world, colony).filter(s => s.id !== here?.id);
        if (!here) return '<p>Walk up to a transit pod first.</p>';
        if (!others.length)
          return '<p>There is nowhere to go yet. Restore a base or build a transit pad.</p>';
        return `<p>You are at ${here.name}. Pods take people, not vehicles.</p>${others
          .map(stop =>
            row(
              stop.name,
              `<p>${seconds(rideSeconds(world, here.p, stop.p))}${stop.site === null ? '. Pads need power' : ''}.</p>`,
              button('Ride', { type: 'ride', to: stop.id }),
            ),
          )
          .join('')}`;
      },
    },
    close,
    async onCommand(command) {
      await send(command);
      close();
    },
  });
}

export function createRecallPanel({ send, close }) {
  return createStation({
    id: 'recallPanel',
    title: 'Recall',
    tabs: { stops: 'Stops' },
    closeKey: 'recall',
    pages: {
      stops: ({ state, button }) =>
        `<p>Recall works from anywhere on foot, then recharges for three minutes.</p>${stopsOf(
          state.world,
          state.colony,
        )
          .map(stop => row(stop.name, '', button('Go', { type: 'recall', to: stop.id })))
          .join('')}`,
    },
    close,
    async onCommand(command) {
      await send(command);
      close();
    },
  });
}

/* Records */

function memos({ state }) {
  const read = state.colony.memos?.read ?? [];
  if (!read.length) return '<p>Ledger has not written to you yet. Enjoy it.</p>';
  return [...read]
    .reverse()
    .map(memoOf)
    .filter(Boolean)
    .map(memo => `<article class="memo"><div><h3>${memo.title}</h3><p>${memo.text}</p></div></article>`)
    .join('');
}

function recordings({ state }) {
  const heard = state.colony.logs ?? [];
  const parts = BASES.map(({ name }, base) => {
    const ids = LOGS.map((entry, id) => ({ ...entry, id })).filter(entry => entry.base === base);
    const have = ids.filter(({ id }) => heard.includes(id));
    const where = base
      ? 'The rest are on recorders beside the outer domes.'
      : 'The rest turn up with buried objects, one for every three.';
    return `<h3 class="heading">${name}</h3><p>${have.length} of ${ids.length} recordings.${
      have.length < ids.length ? ` ${where}` : ''
    }</p>${have
      .map(entry => `<article class="memo"><div><h3>${entry.who}</h3><p>${entry.text}</p></div></article>`)
      .join('')}`;
  });
  return parts.join('');
}

const clock = s => {
  const hours = Math.floor(s / 3600);
  const minutes = Math.floor(s / 60) % 60;
  return hours ? `${num(hours)} h ${minutes} min` : `${minutes} min`;
};

// Also the last screen of the ceremony, so it only says what a player can check.
export function figures({ colony, world, players: [player], fleet }) {
  const built = colony.buildings.filter(b => !b.planned && b.kind !== 'hub').length;
  const belts = colony.belts.reduce((n, b) => n + (b.planned ? 0 : b.path.length), 0);
  const robots = Object.values(fleet?.kinds ?? {}).reduce((n, kind) => n + kind.total, 0);
  return [
    ['Time on the contract', clock(colony.founded?.time ?? colony.time)],
    ['Regions clean', `${num(colony.finished)} of ${num(world.count)}`],
    ['Buildings standing', num(built)],
    ['Belts laid', `${num(belts)} m`],
    ...(robots ? [['Robots on the payroll', num(robots)]] : []),
    ['Satellites in orbit', num(colony.satellites)],
    ['Lost property found', `${colony.finds.found.length} of ${world.findSites.length}`],
    ['Recordings heard', `${colony.logs?.length ?? 0} of ${LOGS.length}`],
    ['Memos from Ledger', num(colony.memos?.read.length)],
    ['Storms sat through', num(colony.tally?.storms)],
    ['Pod rides', num(player.tally?.rides)],
  ];
}

export const figureList = state =>
  `<div class="stock">${figures(state)
    .map(([label, value]) => `<div><span>${label}</span><b>${value}</b></div>`)
    .join('')}</div>`;

export function createRecords({ close, watch }) {
  return createStation({
    id: 'recordsPanel',
    title: 'Colony records',
    tabs: { memos: 'Memos', recordings: 'Recordings', statistics: 'Statistics' },
    closeKey: 'records',
    pages: {
      memos,
      recordings,
      statistics: ({ state, button }) =>
        `${figureList(state)}${
          state.colony.founded
            ? `<p></p>${button('Watch Founding Day again', { type: 'watch' }, { style: 'big' })}`
            : ''
        }`,
    },
    close,
    async onCommand() {
      close();
      watch();
    },
  });
}
