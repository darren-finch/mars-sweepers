import { ITEMS } from '../data/factory.js';
import { rackOf } from '../sim/slots.js';
import { describeSlot, icon } from './icons.js';
import { cap } from './keycap.js';
import { settings } from './settings.js';

const places = ['backpack', 'hotbar'];
const DRAG = 6; // Pixels of travel that turn a press into a drag.
const other = place => (place === 'backpack' ? 'hotbar' : 'backpack');
const same = (a, b) => a?.place === b?.place && a?.index === b?.index;

// Move focus to the closest button in the direction of an arrow key.
export function moveFocus(dialog, code) {
  const [dx, dy] = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[code];
  const middle = node => {
    const r = node.getBoundingClientRect();
    return [r.left + r.width / 2, r.top + r.height / 2];
  };
  const [x, y] = middle(document.activeElement);
  let best = Infinity,
    next;
  for (const button of dialog.querySelectorAll('button:enabled')) {
    if (!button.offsetParent) continue;
    const [u, v] = middle(button);
    const ahead = (u - x) * dx + (v - y) * dy;
    const aside = Math.abs((u - x) * dy) + Math.abs((v - y) * dx);
    if (ahead < 4) continue;
    const score = ahead + 3 * aside;
    if (score < best) {
      best = score;
      next = button;
    }
  }
  next?.focus();
}

export function createInventory({ send, close }) {
  const dialog = document.createElement('dialog');
  dialog.id = 'inventoryPanel';
  dialog.setAttribute('aria-labelledby', 'inventoryTitle');
  dialog.innerHTML = `
    <header>
      <h2 id="inventoryTitle">Backpack</h2><b class="inv-count"></b>
      <button data-close></button>
    </header>
    <div class="inv-body">
      <div class="inv-slots" data-place="backpack" role="group" aria-label="Backpack"></div>
      <h3>Hotbar</h3>
      <div class="inv-slots" data-place="hotbar" role="group" aria-label="Hotbar"></div>
      <div class="inv-detail">
        <p></p>
        <button class="quiet" data-action="across"></button>
        <button class="quiet" data-action="split">Split</button>
        <button class="quiet" data-action="drop">Drop</button>
      </div>
      <div class="inv-upgrades">
        <div data-part="pack"><p></p><button>Upgrade</button></div>
        <div data-part="slots"><p></p><button>Upgrade</button></div>
      </div>
      <p class="inv-rack"></p>
    </div>
    <footer role="status"></footer>`;
  document.body.append(dialog);
  const find = selector => dialog.querySelector(selector);
  const status = find('footer');
  const action = name => find(`[data-action="${name}"]`);
  const ghost = document.createElement('div');
  ghost.className = 'inv-ghost';
  ghost.hidden = true;
  dialog.append(ghost);

  let state, picked, press;
  let hovered = null;
  let dragged = false,
    busy = false;
  const player = () => state.players[0];
  const entryAt = ref => (ref ? (player()[ref.place][ref.index] ?? null) : null);
  const refOf = node => {
    const button = node?.closest?.('[data-index]');
    return button && dialog.contains(button)
      ? { place: button.parentElement.dataset.place, index: Number(button.dataset.index) }
      : null;
  };

  // Keep every button in place. A delivery or a refund must not replace the
  // slot under the pointer in the middle of a drag.
  function renderSlots(place) {
    const box = find(`[data-place="${place}"]`);
    const slots = player()[place];
    while (box.children.length > slots.length) box.lastChild.remove();
    while (box.children.length < slots.length) {
      const button = document.createElement('button');
      button.dataset.index = box.children.length;
      box.append(button);
    }
    slots.forEach((entry, index) => {
      const button = box.children[index];
      const { name, picture, count, help } = describeSlot(entry);
      const key = JSON.stringify(entry);
      if (button.dataset.key !== key) {
        button.dataset.key = key;
        button.innerHTML = `${place === 'hotbar' ? `<i>${index + 1}</i>` : ''}${picture}<b>${count}</b>`;
        const label = `${place === 'hotbar' ? 'Hotbar' : 'Backpack'} slot ${index + 1}: ${name}`;
        button.setAttribute('aria-label', count ? `${label}, ${count}` : label);
        button.title = help || name;
      }
      button.setAttribute('aria-pressed', String(same(picked, { place, index })));
      button.classList.toggle('inhand', place === 'hotbar' && index === player().slot);
    });
  }

  function renderDetail() {
    const ref = picked ?? hovered;
    const entry = entryAt(ref);
    const { name, count } = describeSlot(entry);
    let text = 'Drag to move things. Right-click a stack to take half.';
    if (document.body.classList.contains('touch')) text = 'Tap something, then tap where it should go.';
    if (entry !== null) {
      const amount = picked?.amount ?? count;
      text = amount ? `${name} × ${amount}` : name;
      const help = describeSlot(entry).help;
      if (help && !picked) text = `${name}. ${help}`;
      if (picked) text += '. Choose a slot for it.';
    }
    find('.inv-detail p').textContent = text;
    const stack = entry !== null && typeof entry === 'object';
    for (const name of ['across', 'split', 'drop']) action(name).hidden = !picked;
    action('across').textContent = `Move to ${picked ? other(picked.place) : 'hotbar'}`;
    action('split').disabled = !stack || entry.n <= 1;
    action('drop').disabled = !stack;
  }

  function renderUpgrade(part, upgrade) {
    const box = find(`[data-part="${part}"]`);
    box.hidden = !upgrade;
    if (!upgrade) return;
    const { hub } = state.colony;
    const costs = Object.entries(upgrade.cost);
    const html = `<strong>${part === 'pack' ? 'Backpack' : 'Hotbar'}: ${player()[part === 'pack' ? 'backpack' : 'hotbar'].length} slots now, ${upgrade.slots} next.</strong>${costs
      .map(([id, n]) => {
        const have = Math.floor(hub[id] || 0);
        return `<span class="${have >= n ? 'met' : ''}">${icon(id)}${ITEMS[id]}: ${Math.min(have, n)} of ${n}</span>`;
      })
      .join('')}`;
    const text = box.querySelector('p');
    if (text.dataset.html !== html) text.innerHTML = text.dataset.html = html;
    const button = box.querySelector('button');
    const near = state.inventory.canUpgrade;
    button.disabled = !near || costs.some(([id, n]) => (hub[id] || 0) < n);
    button.textContent = near ? 'Upgrade' : 'At Landfall';
  }

  function render() {
    if (!dialog.open || !state.inventory) return;
    if (picked && JSON.stringify(entryAt(picked)) !== picked.key) picked = null;
    const p = player();
    places.forEach(renderSlots);
    const used = p.backpack.filter(entry => entry !== null).length;
    find('.inv-count').textContent = `${used} of ${p.backpack.length} slots used`;
    renderDetail();
    renderUpgrade('pack', state.inventory.packUpgrade);
    renderUpgrade('slots', state.inventory.slotUpgrade);
    const racked = rackOf(p).length;
    find('.inv-rack').textContent = racked
      ? `${racked} more ${racked === 1 ? 'tool is' : 'tools are'} on the shop rack at Landfall.`
      : '';
  }

  function pick(ref, amount) {
    const entry = entryAt(ref);
    picked = entry === null ? null : { ...ref, amount, key: JSON.stringify(entry) };
    render();
  }

  function half(ref) {
    const entry = entryAt(ref);
    if (entry && typeof entry === 'object' && entry.n > 1) pick(ref, Math.ceil(entry.n / 2));
  }

  async function run(command) {
    if (busy) return;
    busy = true;
    picked = null;
    status.textContent = '';
    try {
      await send(command);
    } catch (error) {
      status.textContent = error.message;
    } finally {
      busy = false;
      render();
    }
  }

  const bare = ({ place, index }) => ({ place, index });
  const move = (from, to) =>
    run({ type: 'moveItem', from: bare(from), to: to && bare(to), amount: from.amount });

  function endDrag() {
    press = null;
    ghost.hidden = true;
    for (const node of dialog.querySelectorAll('.over')) node.classList.remove('over');
  }
  dialog.addEventListener('pointerdown', event => {
    dragged = false;
    const ref = refOf(event.target);
    if (event.button !== 0 || !ref || entryAt(ref) === null) return;
    press = { ref, x: event.clientX, y: event.clientY };
  });
  dialog.addEventListener('pointermove', event => {
    const { clientX: x, clientY: y } = event;
    if (!press) {
      const ref = refOf(event.target);
      if (same(ref, hovered)) return;
      hovered = ref;
      return renderDetail();
    }
    if (!dragged) {
      if (Math.hypot(x - press.x, y - press.y) < DRAG) return;
      dragged = true;
      if (!same(picked, press.ref)) pick(press.ref);
      ghost.innerHTML = describeSlot(entryAt(press.ref)).picture;
      ghost.hidden = false;
      dialog.setPointerCapture(event.pointerId);
    }
    ghost.style.translate = `${x}px ${y}px`;
    for (const node of dialog.querySelectorAll('.over')) node.classList.remove('over');
    document.elementFromPoint(x, y)?.closest?.('[data-index]')?.classList.add('over');
  });
  dialog.addEventListener('pointerup', event => {
    if (!press) return;
    endDrag();
    if (!dragged || !picked) return;
    const target = document.elementFromPoint(event.clientX, event.clientY);
    const to = refOf(target);
    if (to && !same(to, picked)) return move(picked, to);
    // Letting go outside the window drops the stack on the ground.
    const box = dialog.getBoundingClientRect();
    const outside =
      event.clientX < box.left ||
      event.clientX > box.right ||
      event.clientY < box.top ||
      event.clientY > box.bottom;
    if (outside && typeof entryAt(picked) === 'object') return run({ type: 'drop', from: bare(picked) });
    picked = null;
    render();
  });
  dialog.addEventListener('pointercancel', endDrag);
  dialog.addEventListener('contextmenu', event => {
    event.preventDefault();
    const ref = refOf(event.target);
    if (ref) half(ref);
  });

  dialog.onclick = event => {
    if (dragged) {
      dragged = false;
      return;
    }
    const button = event.target.closest('button');
    if (!button || button.disabled) return;
    if ('close' in button.dataset) return close();
    if (busy) return;
    const ref = refOf(button);
    if (ref) {
      if (event.shiftKey && entryAt(ref) !== null) return move(ref);
      if (!picked) return pick(ref);
      if (!same(ref, picked)) return move(picked, ref);
      if (event.detail === 2) return move(ref);
      picked = null;
      return render();
    }
    const part = button.closest('[data-part]')?.dataset.part;
    if (part) {
      const upgrade = part === 'pack' ? state.inventory.packUpgrade : state.inventory.slotUpgrade;
      return run({ type: 'upgradeBag', part, rank: upgrade.slots });
    }
    if (!picked) return;
    if (button.dataset.action === 'across') return move(bare(picked));
    if (button.dataset.action === 'split') return half(picked);
    if (button.dataset.action === 'drop') return run({ type: 'drop', from: bare(picked) });
  };
  dialog.oncancel = event => {
    event.preventDefault();
    close();
  };
  dialog.onkeydown = event => {
    const { code } = event;
    if (code.startsWith('Arrow')) {
      event.preventDefault();
      return moveFocus(dialog, code);
    }
    if (code === settings.keys.pack) {
      const ref = picked ?? refOf(document.activeElement);
      const entry = entryAt(ref);
      if (entry && typeof entry === 'object' && !event.repeat) run({ type: 'drop', from: bare(ref) });
      return;
    }
    if (code !== 'Escape' && code !== settings.keys.inventory) return;
    event.preventDefault();
    event.stopPropagation();
    if (!event.repeat) close(code !== 'Escape');
  };
  return {
    show(s) {
      state = s;
      picked = hovered = null;
      status.textContent = '';
      find('[data-close]').innerHTML = `${cap('inventory')}Close`;
      dialog.showModal();
      render();
      find('.inv-body').scrollTop = 0;
      find(`[data-place="hotbar"] [data-index="${player().slot}"]`)?.focus();
    },
    hide() {
      endDrag();
      dialog.close();
      if (dialog.contains(document.activeElement)) document.activeElement.blur();
    },
    update(s) {
      state = s;
      render();
    },
  };
}
