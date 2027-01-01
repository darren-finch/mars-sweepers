// The Robots tab at the shop: buying, refitting and keeping an eye on the fleet.
import { LEVELS } from '../data/progression.js';
import { ROBOT, ROBOTS } from '../data/robots.js';
import { icon, kitIcon } from './icons.js';
import { escape } from './keycap.js';
import { pace } from './numbers.js';
import { covers, needs, num } from './station.js';

const one = new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 });
const BATCH = [1, 5, 10];
const FIXES = {
  'Waiting for a dock': 'Build another robot dock, upgrade one, or let a dock ask for more.',
  'The dock is full': 'Run a belt from the dock’s blue output to Landfall.',
  'Nothing left to sweep':
    'Build a dock near unfinished regions, pick more dusts at the dock, or raise the fleet’s Mk.',
  'No receiver in range': 'Build a receiver nearby. Until then they crawl.',
  'Every receiver is full': 'Add receivers, or clear the belts leading away from them.',
  'Needs a satellite': 'Each Halo satellite runs two Orbital sweepers.',
};
const several = (n, { name, plural }) => `${num(n)} ${n === 1 ? name : plural}`;
const times = (cost, n) => Object.fromEntries(Object.entries(cost).map(([item, v]) => [item, v * n]));

function facts(kind) {
  const { rate, tank, shot, range, speed } = ROBOTS[kind];
  const rows = [
    ['Sweeps', `${pace(rate)} kg/s`],
    tank ? ['Tank', `${num(tank)} kg`] : ['Capsule', `${num(shot)} kg`],
    range ? ['Fires up to', `${num(range)} m`] : ['Works within', `${ROBOT.radius[1]} m of its dock`],
    ['Top speed', `${one.format(speed)} m/s`],
  ];
  return `<dl class="facts">${rows.map(([name, text]) => `<div><dt>${name}</dt><dd>${text}</dd></div>`).join('')}</dl>`;
}

function crewHtml(kind, row) {
  if (!row.total) return '';
  const doing = [
    [row.working, 'working'],
    [row.idle, 'waiting'],
    [row.refitting, 'getting new parts'],
  ].filter(([n]) => n);
  const problems = Object.entries(row.notes)
    .filter(([note]) => FIXES[note])
    .map(([note, n]) => `<p class="waits">${note}: ${num(n)}. ${FIXES[note]}</p>`)
    .join('');
  return `<h4>${several(row.total, ROBOTS[kind])}: ${doing.map(([n, text]) => `${num(n)} ${text}`).join(', ')}</h4>
    <progress value="${row.working}" max="${row.total}"></progress>${problems}`;
}

function refitHtml(kind, row, { state, button }) {
  const { top, next, byMk, total } = row;
  const { name, plural, mk } = ROBOTS[kind];
  let html = '';
  if (total && top > mk && byMk[top] < total)
    html += `<h4>${num(byMk[top])} of ${num(total)} ${plural} are at Mk.${top}</h4>
      <progress value="${byMk[top]}" max="${total}"></progress>
      <p>The rest come in for parts by themselves, a few at a time, as the hub can pay for them.</p>`;
  if (next) {
    const ready = covers(next, state.colony.hub);
    html += `<h4>${name} Mk.${top + 1}</h4><p>Lets every ${name} sweep Mk.${top + 1} dust. Each one then needs its own parts.</p>
      ${needs(next, state.colony.hub)}${button(`Unlock ${name} Mk.${top + 1}`, { type: 'upgradeFleet', kind }, { disabled: !ready, style: 'big' })}`;
  }
  return html;
}

function docksHtml({ docks, auto }, { button, state }) {
  const labels = new Map(state.colony.buildings.map(b => [b.id, b.label]));
  if (!docks.length) return '<p class="waits">Crumbs need a robot dock. Build one with the hammer.</p>';
  const rows = docks
    .map((dock, i) => {
      const line = dock.reason
        ? 'Its output is blocked.'
        : dock.open
          ? `${num(dock.open)} regions left to sweep.`
          : 'Everything around it is clean.';
      const short = Object.values(dock.asks).some(ask => ask.crew < ask.need)
        ? ' It is waiting for more.'
        : '';
      return `<li><b>${escape(labels.get(dock.id) ?? `Dock ${i + 1}`)}, Mk.${dock.mk}</b><span>${dock.crew} of ${dock.slots} slots filled${dock.idle ? `, ${dock.idle} waiting` : ''}</span>
        <progress value="${dock.crew}" max="${dock.slots}"></progress><small>${line}${short}</small>
        ${dock.idle && docks.length > 1 ? button('Send the waiting ones to another dock', { type: 'moveCrew', dock: dock.id }, { style: 'quiet' }) : ''}</li>`;
    })
    .join('');
  return `<h4>Robot docks</h4><ul class="docks">${rows}</ul>
    ${button(auto ? 'Moving to new work by themselves: on' : 'Moving to new work by themselves: off', { type: 'fleetAuto', on: !auto }, { style: 'quiet' })}`;
}

export function robotCards({ fleet }) {
  return Object.keys(ROBOTS).map(kind => {
    const row = fleet.kinds[kind];
    return {
      key: kind,
      preview: `robot:${kind}`,
      name: ROBOTS[kind].name,
      picture: kitIcon(kind),
      help: ROBOTS[kind].description,
      locked: !row.open,
      ready: false,
      tag: row.total
        ? `${num(row.total)} owned`
        : Object.entries(row.price)
            .slice(0, 3)
            .map(([item, n]) => `${icon(item)}${n}`)
            .join(''),
    };
  });
}

export function robotDetail(card, context, { docks = true } = {}) {
  const { state, button } = context;
  const { key: kind } = card;
  const { fleet, colony, progress } = state;
  const row = fleet.kinds[kind];
  const robot = ROBOTS[kind];
  const head = `<div class="about">${card.picture}<div><h3>${robot.name}</h3><small>${row.open ? `Built at Mk.${row.top}` : 'Not unlocked yet'}</small></div></div>
    <p>${robot.description}</p>`;
  if (!row.open) {
    const unlock = progress.advancements.find(a => a.key === robot.advancement);
    if (!unlock || unlock.waits)
      return `${head}${facts(kind)}<p class="waits">${colony.level + 1 < robot.mk ? `This opens at ${LEVELS[robot.mk - 1]}.` : 'Keep unlocking advancements at the research lab.'}</p>`;
    return `${head}${facts(kind)}<p class="waits">First, unlock it at the research lab.</p>${needs(unlock.cost, colony.hub)}`;
  }
  const buttons = BATCH.map(count =>
    button(
      count === 1 ? 'Buy one' : `Buy ${count}`,
      { type: 'buyRobot', kind, count },
      { disabled: !covers(times(row.price, count), colony.hub), style: count === 1 ? 'big' : 'big quiet' },
    ),
  ).join('');
  // Docks ask for robots. The button that answers them is right here.
  const few = Math.min(row.short, 50);
  const asked = row.short
    ? `<p class="waits">Your docks are waiting for ${several(row.short, robot)}.</p>${
        few > 1 && !BATCH.includes(few)
          ? button(
              `Buy ${few}`,
              { type: 'buyRobot', kind, count: few },
              { disabled: !covers(times(row.price, few), colony.hub), style: 'big' },
            )
          : ''
      }`
    : '';
  const crowd =
    row.total >= ROBOT.comfortable
      ? `<p class="waits">That is a lot of ${robot.plural}. More may slow the game.</p>`
      : '';
  return `${head}${crewHtml(kind, row)}<h4>The price never goes up</h4>${needs(row.price, colony.hub)}${asked}<div class="batch">${buttons}</div>${crowd}${facts(kind)}
    ${kind === 'orbital' ? `<p>${num(fleet.satellites)} Halo satellites in orbit, enough for ${num(2 * fleet.satellites)}.</p>` : ''}
    ${refitHtml(kind, row, context)}${kind === 'crumb' && docks ? docksHtml(fleet, context) : ''}`;
}
