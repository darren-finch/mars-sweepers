// Toasts and money earned.
import { $ } from '../core/util.js';
import { shared } from '../core/shared.js';

function toast(h, t, ms = 4200) {
  const d = document.createElement('div'),
    b = document.createElement('b');
  b.textContent = h;
  d.append(b, t || '');
  $('toasts').append(d);
  while ($('toasts').children.length > (innerWidth < 600 ? 1 : 3)) $('toasts').firstChild.remove();
  setTimeout(() => d.remove(), ms);
}
shared.earn = n => {
  shared.G.money += n;
};

export { toast };
