// Ledger's memos and the colonists' recordings, one card at a time at the side of the
// screen. They never cover the middle, and a click sends one away.
import { LOGS } from '../data/memos.js';
import { memoOf } from '../sim/memos.js';

const readingTime = text => 4200 + text.length * 48;

export function createMemoCards() {
  const node = document.createElement('button');
  node.id = 'memo';
  node.type = 'button';
  node.hidden = true;
  node.setAttribute('aria-live', 'polite');
  node.innerHTML = '<small></small><b></b><span></span>';
  document.getElementById('hud').append(node);
  let queue = [],
    timer;

  function next() {
    clearTimeout(timer);
    timer = undefined;
    const card = queue.shift();
    node.hidden = !card;
    if (!card) return;
    [card.from, card.title, card.text].forEach((text, i) => (node.children[i].textContent = text));
    node.className = card.kind;
    // Start the entrance again when one card follows another.
    node.style.animation = 'none';
    void node.offsetWidth;
    node.style.animation = '';
    timer = setTimeout(next, readingTime(card.text));
  }
  node.addEventListener('click', next);

  return {
    add({ type, key, log }) {
      const memo = type === 'memo' ? memoOf(key) : LOGS[log];
      if (!memo) return;
      queue.push(
        type === 'memo'
          ? { kind: 'memo', from: 'Memo from Ledger', title: memo.title, text: memo.text }
          : { kind: 'log', from: 'Recording', title: memo.who, text: memo.text },
      );
      if (timer === undefined) next();
    },
    clear() {
      queue = [];
      next();
    },
  };
}
