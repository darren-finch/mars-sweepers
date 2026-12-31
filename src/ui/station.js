import { ITEMS } from '../data/factory.js';
import { icon } from './icons.js';
import { moveFocus } from './inventory.js';
import { cap } from './keycap.js';
import { settings } from './settings.js';

const whole = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
export const num = n => whole.format(Math.floor(n || 0));

// Progress toward a price: what is there now, what is needed, and a bar.
export function needs(cost, stock) {
  return `<ul class="needs">${Object.entries(cost)
    .map(([item, n]) => {
      const have = Math.min(n, Math.floor(stock[item] || 0));
      return `<li class="${have >= n ? 'met' : ''}">${icon(item)}<span>${ITEMS[item]}</span><b>${num(have)} of ${num(n)}</b>
        <progress value="${have}" max="${n}"></progress></li>`;
    })
    .join('')}</ul>`;
}
export const covers = (cost, stock) => Object.entries(cost).every(([item, n]) => (stock[item] || 0) >= n);

// What a locked card is waiting for, and how far along that is.
export function waiting(row, state) {
  const { waits } = row;
  if (!waits) return '';
  if (waits.phase) {
    const { phase } = state.progress;
    return `<p class="waits">This opens at the next colony level, ${waits.name}.</p>${phase ? needs(phase.cost, phase.delivered) : ''}`;
  }
  if (waits.site)
    return `<p class="waits">${waits.name} is still under the dust. Clear the middle of it first.</p>`;
  return `<p class="waits">First, ${waits.kit ? 'buy' : 'unlock'} the ${waits.name.toLowerCase()} at the ${waits.kit ? 'shop' : 'research lab'}.</p>${needs(waits.cost, state.colony.hub)}`;
}

// One dialog with tabs and a status line. Pages return markup; commands are kept
// in a list so a button only carries its number.
export function createStation({
  id,
  title,
  tabs,
  pages,
  close,
  closeKey = 'interact',
  onCommand,
  afterDraw,
}) {
  const dialog = document.createElement('dialog');
  dialog.id = id;
  dialog.className = 'station';
  dialog.setAttribute('aria-labelledby', `${id}Title`);
  dialog.innerHTML = `<header><h2 id="${id}Title">${title}</h2><button data-close></button></header>
    <nav aria-label="${title}">${Object.entries(tabs)
      .map(([key, text]) => `<button data-tab="${key}">${text}</button>`)
      .join('')}</nav>
    <section tabindex="-1"></section><footer role="status"></footer>`;
  document.body.append(dialog);
  const page = dialog.querySelector('section'),
    status = dialog.querySelector('footer');
  let state,
    current = Object.keys(tabs)[0],
    drawn,
    actions = [],
    busy = false;

  const button = (text, command, { disabled = false, style = '' } = {}) =>
    `<button class="${style}" data-cmd="${actions.push(command) - 1}" ${disabled ? 'disabled' : ''}>${text}</button>`;

  function draw() {
    if (!dialog.open || !state.progress) return;
    actions = [];
    const html = pages[current]({ state, button });
    if (html === drawn) return;
    const last = document.activeElement;
    const { cmd, pick } = last?.dataset ?? {};
    const scrolls = [page, ...page.querySelectorAll('[data-scroll]')].map(node => node.scrollTop);
    page.innerHTML = drawn = html;
    [page, ...page.querySelectorAll('[data-scroll]')].forEach(
      (node, i) => (node.scrollTop = scrolls[i] ?? 0),
    );
    afterDraw?.(page, current);
    if (dialog.contains(document.activeElement)) return;
    const again = pick ? `[data-pick="${pick}"]` : cmd && `[data-cmd="${cmd}"]:enabled`;
    ((again && page.querySelector(again)) || dialog.querySelector('[data-close]')).focus({
      preventScroll: true,
    });
  }
  function select(key) {
    current = key;
    status.textContent = '';
    drawn = null;
    for (const tab of dialog.querySelectorAll('[data-tab]'))
      tab.setAttribute('aria-pressed', String(tab.dataset.tab === key));
    draw();
    page.scrollTop = 0;
  }

  dialog.addEventListener('click', async event => {
    const node = event.target.closest('button');
    if (!node || node.disabled) return;
    if ('close' in node.dataset) return close();
    if (node.dataset.tab) return select(node.dataset.tab);
    if (node.dataset.cmd === undefined || busy) return;
    busy = true;
    status.textContent = '';
    try {
      status.textContent = (await onCommand(actions[node.dataset.cmd], state)) ?? '';
    } catch (error) {
      status.textContent = error.message;
    } finally {
      busy = false;
      draw();
    }
  });
  dialog.addEventListener('cancel', event => {
    event.preventDefault();
    close();
  });
  dialog.addEventListener('keydown', event => {
    const { code } = event;
    if (code.startsWith('Arrow')) {
      event.preventDefault();
      return moveFocus(dialog, code);
    }
    if (code !== 'Escape' && code !== settings.keys[closeKey]) return;
    event.preventDefault();
    event.stopPropagation();
    if (!event.repeat) close(code !== 'Escape');
  });

  return {
    dialog,
    redraw() {
      drawn = null;
      draw();
    },
    show(next, tab = current) {
      state = next;
      dialog.querySelector('[data-close]').innerHTML = `${cap(closeKey)}Close`;
      dialog.showModal();
      select(tab);
      dialog.querySelector('[data-close]').focus();
    },
    hide: () => dialog.close(),
    update(next) {
      state = next;
      draw();
    },
  };
}
