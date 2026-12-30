// Founding Day, over the picture from render/ending.js: three lines, the credits, the
// figures, and a reply from Earth at last.
import { FOUNDING } from '../data/memos.js';
import { figureList } from './base-panels.js';

const LINES_FROM = 3;

export function createFounding({ view, cue, close }) {
  const node = document.createElement('section');
  node.id = 'founding';
  node.hidden = true;
  node.setAttribute('aria-label', 'Founding Day');
  node.innerHTML = `<p class="line" role="status"></p><div class="credits"></div>
    <div class="card" hidden></div><button class="skip">Skip</button>`;
  document.body.append(node);
  const [line, credits, card, skip] = node.children;
  const { lines, credits: names, reply } = FOUNDING;
  let from = LINES_FROM;
  const beats = lines.map(([text, seconds]) => {
    const beat = { text, from, to: from + seconds };
    from += seconds;
    return beat;
  });
  const CREDIT = 2.6;
  const creditsFrom = from + 1;
  const end = creditsFrom + names.length * CREDIT + 1.5;
  let start = null,
    skipped = 0,
    party = false,
    state;

  function figures() {
    card.innerHTML = `<h2>Founding Day</h2><p>The colony of Mars, population 340 and one contractor.</p>
      ${figureList(state)}<button data-next>Open the message from Earth</button>`;
    card.hidden = false;
    card.querySelector('button').focus();
  }
  function bill() {
    card.innerHTML = `<h2>${reply.title}</h2><p>${reply.text}</p>
      <dl>${reply.bill.map(([item, note]) => `<div><dt>${item}</dt><dd>${note}</dd></div>`).join('')}</dl>
      <p><b>${reply.total}</b></p>
      <p>You can stay as long as you like. There is always something to build.</p>
      <button data-done>Keep playing</button>`;
    card.querySelector('button').focus();
  }
  const time = () => (performance.now() - start) / 1000 + skipped;

  function stop() {
    if (start === null) return;
    start = null;
    node.hidden = true;
    view().ending(null);
    close();
  }
  node.addEventListener('click', event => {
    if (event.target.closest('[data-next]')) return bill();
    if (event.target.closest('[data-done]')) return stop();
    if (event.target === skip) skipped += Math.max(0, end - time());
  });
  window.addEventListener(
    'keydown',
    event => {
      if (start === null || event.code !== 'Escape') return;
      event.preventDefault();
      event.stopPropagation();
      if (card.hidden) skipped += Math.max(0, end - time());
      else stop();
    },
    true,
  );

  return {
    get playing() {
      return start !== null;
    },
    start(next) {
      state = next;
      start = performance.now();
      skipped = 0;
      party = false;
      node.hidden = false;
      card.hidden = true;
      skip.hidden = false;
      line.textContent = credits.textContent = '';
      cue('founding');
      view().ending(0);
      skip.focus();
    },
    update(next) {
      if (start === null) return;
      state = next;
      const t = time();
      view().ending(t);
      const beat = beats.find(b => t >= b.from && t < b.to);
      if (line.textContent !== (beat?.text ?? '')) line.textContent = beat?.text ?? '';
      if (!party && t >= beats.at(-1).from) {
        party = true;
        view().confetti();
        cue('celebrate');
      }
      const n = Math.floor((t - creditsFrom) / CREDIT);
      const credit = n >= 0 && t < end ? names[n] : null;
      const html = credit ? `<small>${credit[0]}</small><b>${credit[1]}</b>` : '';
      if (credits.dataset.html !== html) credits.innerHTML = credits.dataset.html = html;
      if (t >= end && card.hidden) {
        skip.hidden = true;
        figures();
      }
    },
    stop,
  };
}
