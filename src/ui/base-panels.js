// Small windows for the outlying bases and the way between them, and the colony's
// records: memos, recordings and statistics.
import { isFixed } from '../data/factory.js';
import { achievementsFor, CATEGORIES, PAINTS, SUITS } from '../data/achievements.js';
import { BASES } from '../data/colonies.js';
import { LOGS } from '../data/memos.js';
import { canUse } from '../sim/achievements.js';
import { memoOf } from '../sim/memos.js';
import { rideSeconds, stopNear, stopsOf } from '../sim/transit.js';
import { achievementText } from './goal.js';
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
  const built = colony.buildings.filter(b => !b.planned && !isFixed(b.kind)).length;
  const belts = colony.belts.reduce((n, b) => n + (b.planned ? 0 : b.path.length), 0);
  const robots = Object.values(fleet?.kinds ?? {}).reduce((n, kind) => n + kind.total, 0);
  return [
    ['Time on Mars', clock(colony.promoted?.time ?? colony.time)],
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

const rowsOf = (category, size) =>
  achievementsFor(size).filter(row => !category || row.category === category);

function achievementRow(row, { now = 0, done, late } = {}, size) {
  const { title, text, progress, share } = achievementText(row, now, size);
  const prize = row.suit
    ? `Suit colour: ${SUITS[row.suit].name}`
    : row.paint
      ? `Depot paint: ${PAINTS[row.paint].name}`
      : '';
  const reward = `${row.salvage} salvage${prize ? `. ${prize}` : ''}`;
  const state = done
    ? '<span class="tag">Earned</span>'
    : late
      ? '<span class="tag">Too late here</span>'
      : `<b>${progress}</b>`;
  return `<article class="award${done ? ' done' : ''}"><div><h3>${title}</h3><p>${done ? row.line : text}</p>
    ${done || late ? '' : `<progress max="1" value="${share.toFixed(3)}" aria-label="${title}"></progress>`}
    <small>${reward}${row.mine ? '. Yours alone' : ''}</small></div>${state}</article>`;
}

function achievements({ state, button }, chosen) {
  const { size } = state.world;
  const { creative, testing } = state.colony;
  if (creative || testing)
    return `<p>${testing ? 'Testing' : 'Creative'} worlds keep no score. Every colour is open to you.</p>`;
  const known = new Map((state.achievements ?? []).map(entry => [entry.key, entry]));
  const earned = rows => rows.filter(row => known.get(row.key)?.done).length;
  const chip = (key, name) =>
    button(
      `${name} ${earned(rowsOf(key, size))}/${rowsOf(key, size).length}`,
      { type: 'show', category: key },
      {
        style: key === chosen ? 'chip on' : 'chip',
      },
    );
  // What is still to do comes first, nearest to done at the top.
  const share = row => {
    const entry = known.get(row.key);
    return !entry ? 0 : entry.done ? -1 : achievementText(row, entry.now, size).share;
  };
  const rows = rowsOf(chosen, size).sort((a, b) => share(b) - share(a));
  return `<div class="chips">${chip('', 'All')}${Object.entries(CATEGORIES)
    .map(([key, name]) => chip(key, name))
    .join('')}</div>${rows.map(row => achievementRow(row, known.get(row.key), size)).join('')}`;
}

const css = hex => `#${hex.toString(16).padStart(6, '0')}`;
const swatch = (...colours) =>
  `<span class="swatch">${colours.map(c => `<i style="background:${css(c)}"></i>`).join('')}</span>`;

function colours({ state, button }, signedIn) {
  const [player] = state.players;
  function list(field, all, type, current, plain) {
    return Object.entries(all)
      .map(([key, { name, ...tints }]) => {
        const [a, b] = Object.values(tints);
        const source = achievementsFor(state.world.size).find(row => row[field] === key);
        const open = canUse(state, player, field, key);
        const label = key === current ? 'In use' : 'Use';
        return `<article>${swatch(a ?? plain[0], b ?? plain[1])}<div><h3>${name}</h3>${
          open ? '' : `<p>Earn ${source.name} to open it.</p>`
        }</div>${open ? button(label, { type, key }, { disabled: key === current }) : ''}</article>`;
      })
      .join('');
  }
  // A signed-in contractor wears a skin from the account instead.
  const suits =
    signedIn || player.skin
      ? '<p>You are signed in, so you wear a skin. Pause and open Profile to change it.</p>'
      : list('suit', SUITS, 'wear', player.suit ?? 'standard', [0xf4efe9, 0x2f8fe0]);
  return `<h3 class="heading">Suit colours</h3>${suits}
    <h3 class="heading">Depot paint</h3>${list('paint', PAINTS, 'paint', state.colony.paint ?? 'standard', [0x2f8fe0, 0xc9532a])}`;
}

export function createRecords({ close, watch, send, profile = () => null }) {
  let category = '';
  const station = createStation({
    id: 'recordsPanel',
    title: 'Colony records',
    tabs: {
      achievements: 'Achievements',
      memos: 'Memos',
      recordings: 'Survey logs',
      statistics: 'Statistics',
      colours: 'Colours',
    },
    closeKey: 'records',
    pages: {
      achievements: page => achievements(page, category),
      colours: page => colours(page, !!profile()?.signedIn),
      memos,
      recordings,
      statistics: ({ state, button }) =>
        `${figureList(state)}${
          state.colony.promoted
            ? `<p></p>${button('Watch your promotion again', { type: 'watch' }, { style: 'big' })}`
            : ''
        }`,
    },
    close,
    async onCommand(command) {
      if (command.type === 'show') {
        category = command.category;
        station.redraw();
        return;
      }
      if (command.type !== 'watch') return send(command);
      close();
      watch();
    },
  });
  return station;
}
