import { ITEMS } from '../data/factory.js';
import { LEVELS } from '../data/progression.js';
import { icon } from './icons.js';
import { controlText } from './settings.js';
import { covers, createStation, needs, num, waiting } from './station.js';

const card = (title, body, action = '', style = '') =>
  `<article class="${style}"><div><h3>${title}</h3>${body}</div>${action}</article>`;

// The share of a phase the hub already covers, counting each item equally.
export function phaseShare({ cost, delivered }) {
  const rows = Object.entries(cost);
  return rows.reduce((sum, [item, n]) => sum + Math.min(1, (delivered[item] || 0) / n), 0) / rows.length;
}

function project({ state, button }) {
  const { phase } = state.progress;
  if (!phase)
    return card(
      'Every colony level is open',
      `<p>Every kind of dust is within reach. ${num(state.colony.finished)} of ${num(state.world.count)} regions are clean.</p>
        <progress value="${state.colony.finished}" max="${state.world.count}"></progress>`,
    );
  const share = phaseShare(phase);
  let html = card(
    `${LEVELS[state.colony.level + 1]}, phase ${phase.index + 1} of 3: ${phase.name}`,
    `<p>${phase.reward}.</p><progress class="wide" value="${share}" max="1"></progress>`,
    button(phase.active ? 'Hold the project' : 'Start the project', {
      type: 'project',
      active: !phase.active,
    }),
  );
  html +=
    '<p>Everything in the hub counts, and you can still build with it. The goods are only used when the whole phase is ready. Hold an item to stop the phase from using it.</p>';
  for (const [item, n] of Object.entries(phase.cost)) {
    const paid = phase.delivered[item] || 0;
    html += card(
      `${icon(item)}${ITEMS[item]}`,
      `<p><b>${num(paid)} of ${num(n)}</b> ready. The hub holds ${num(state.colony.hub[item])}.</p>
        <progress value="${paid}" max="${n}"></progress>`,
      button(
        phase.paused.includes(item) ? 'Use it' : 'Hold',
        { type: 'pauseItem', item },
        { style: 'quiet' },
      ),
    );
  }
  return html;
}

function offers(rows, label, { state, button }) {
  const { hub } = state.colony;
  const order = row => (row.done ? 2 : row.command ? 0 : 1);
  return [...rows]
    .sort((a, b) => order(a) - order(b))
    .map(row => {
      const rank = row.cap
        ? `<p><b>Rank ${row.rank} of ${row.cap}</b></p><progress value="${row.rank}" max="${row.cap}"></progress>`
        : '';
      const action = row.done
        ? `<span class="tag">${row.cap ? 'At its limit for now' : 'Done'}</span>`
        : row.command
          ? button(label, row.command, { disabled: !covers(row.cost, hub) })
          : '<span class="tag">Locked</span>';
      const progress = row.done ? '' : row.command ? needs(row.cost, hub) : waiting(row, state);
      return card(
        row.name,
        `<p>${controlText(row.description)}</p>${rank}${progress}`,
        action,
        row.done ? 'done' : '',
      );
    })
    .join('');
}

export function createLab({ send, close }) {
  return createStation({
    id: 'labPanel',
    title: 'Research lab',
    tabs: { project: 'Colony project', advancements: 'Advancements', research: 'Research' },
    pages: {
      project,
      advancements: context =>
        offers(
          context.state.progress.advancements.filter(r => !r.kit),
          'Unlock',
          context,
        ),
      research: context =>
        offers(
          context.state.progress.research.filter(r => !r.kit),
          'Research',
          context,
        ),
    },
    close,
    async onCommand(command, state) {
      const { progress } = state;
      const row = [...progress.advancements, ...progress.research].find(r => r.command === command);
      await send(command);
      if (row) return row.cap ? `${row.name} is now rank ${command.rank}.` : `${row.name} is unlocked.`;
      const { phase } = state.progress;
      if (command.type === 'project')
        return phase?.active ? 'The project is running.' : 'The project is on hold.';
      const paused = phase?.paused.includes(command.item);
      return paused ? `${ITEMS[command.item]} is on hold.` : `${ITEMS[command.item]} counts again.`;
    },
  });
}
