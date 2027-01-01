import { TOOLS, VEHICLES } from '../data/kit.js';
import { STARTERS } from '../data/progression.js';
import { equipment, suitSlots } from '../sim/kit.js';
import { rackOf } from '../sim/slots.js';
import { createInspector } from '../render/kit-preview.js';
import { robotCards, robotDetail } from './fleet-page.js';
import { icon, kitIcon, toolIcon } from './icons.js';
import { cap } from './keycap.js';
import { controlText } from './settings.js';
import { covers, createStation, needs, num, waiting } from './station.js';

const one = new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 });
const num1 = n => one.format(n);
const offers = ({ progress }) => [...progress.advancements, ...progress.research].filter(row => row.kit);
const price = cost =>
  Object.entries(cost)
    .map(([item, n]) => `${icon(item)}${n}`)
    .join('');

// Where a tool the player owns is right now.
function placeOf(p, tool) {
  const slot = p.hotbar.indexOf(tool);
  if (slot === p.slot) return { text: 'In your hand', carried: true, from: { place: 'hotbar', index: slot } };
  if (slot >= 0)
    return { text: `In hotbar slot ${slot + 1}`, carried: true, from: { place: 'hotbar', index: slot } };
  const index = p.backpack.indexOf(tool);
  if (index >= 0) return { text: 'In your backpack', carried: true, from: { place: 'backpack', index } };
  return { text: 'On the shop rack', carried: false };
}

export function createShop({ send, close }) {
  const picked = { tools: null, suit: null, vehicles: null, robots: null };
  const inspector = createInspector();

  // A wall of cards on the left and the chosen one, in full, on the right.
  function wall(tab, cards, detail, heading = '') {
    if (!cards.some(card => card.key === picked[tab]))
      picked[tab] =
        (cards.find(card => card.ready && card.row?.command) ?? cards.find(card => card.ready) ?? cards[0])
          ?.key ?? null;
    const chosen = cards.find(card => card.key === picked[tab]);
    if (!chosen) return `${heading}<p>Nothing here yet. Keep building the colony.</p>`;
    return `${heading}<div class="shop"><div class="wall" data-scroll>${cards
      .map(
        card =>
          `<button data-pick="${card.key}" aria-pressed="${card.key === chosen.key}" class="${card.locked ? 'locked' : ''} ${card.ready ? 'ready' : ''}" title="${card.help || card.name}">
            <span class="b-tag">${card.tag}</span>${card.picture}<b>${card.name}</b></button>`,
      )
      .join(
        '',
      )}</div><aside data-scroll><div class="inspect" data-inspect="${chosen.preview}"><p>Drag to turn</p></div>${detail(chosen)}</aside></div>`;
  }
  const about = (card, note) =>
    `<div class="about"><div><h3>${card.name}</h3><small>${note}</small></div></div>`;

  function buy(card, { state, button }) {
    const { row } = card;
    if (row.waits) return waiting(row, state);
    const ready = covers(row.cost, state.colony.hub);
    return needs(row.cost, state.colony.hub) + button('Buy', row.command, { disabled: !ready, style: 'big' });
  }
  function upgrade(key, target, context) {
    const { state, button } = context;
    const row = state.progress.upgrades.find(u => u.key === key && u.command.target === target);
    if (!row) return '';
    const ready = covers(row.cost, state.colony.hub);
    return `<h4>Mk.${row.mk} now, Mk.${row.mk + 1} next</h4>${needs(row.cost, state.colony.hub)}${button(`Upgrade to Mk.${row.mk + 1}`, row.command, { disabled: !ready, style: 'big' })}`;
  }

  function tools(context) {
    const { state, button } = context;
    const p = state.players[0];
    const rows = new Map(
      offers(state)
        .filter(row => row.tool != null)
        .map(row => [row.tool, row]),
    );
    const ids = [...new Set([...p.owned, ...rows.keys()])].sort((a, b) => a - b);
    const cards = ids.map(id => {
      const row = rows.get(id);
      const owned = p.owned.includes(id);
      const place = owned ? placeOf(p, id) : null;
      const affordable = !owned && !row.waits && covers(row.cost, state.colony.hub);
      return {
        key: String(id),
        preview: `tool:${id}`,
        id,
        row,
        owned,
        place,
        name: TOOLS[id].name,
        picture: toolIcon(id),
        help: TOOLS[id].help,
        locked: !owned && !!row.waits,
        ready: affordable || (owned && !place.carried),
        tag: !owned ? price(row.cost) : place.carried ? 'Yours' : 'Take',
      };
    });
    return wall('tools', cards, card => {
      const { id, row, owned, place } = card;
      const kit = equipment(state.colony, { ...p, tool: id, vehicle: null });
      const hand = equipment(state.colony, { ...p, vehicle: null });
      const compare = owned && place.from?.index === p.slot && place.from.place === 'hotbar' ? null : hand;
      const fact = (label, key, unit) => {
        if (!kit[key] || kit[key] === Infinity) return '';
        const change = compare?.mk ? kit[key] - (compare[key] || 0) : 0;
        const shown =
          Math.abs(change) < 0.05
            ? ''
            : `<i class="${change > 0 ? 'up' : ''}">${change > 0 ? '+' : '−'}${num1(Math.abs(change))}</i>`;
        return `<div><dt>${label}</dt><dd>${num1(kit[key])}${unit}${shown}</dd></div>`;
      };
      const gift = STARTERS.indexOf(id) > 0;
      const text =
        row?.description ??
        (gift ? 'A gift from the colony. It is yours to take.' : 'Issued with your contract.');
      const special = { 20: 'blower', 21: 'bomb' }[id];
      let html = `${about(card, owned ? place.text : 'Not yours yet')}<p>${controlText(text)}</p>
        <dl class="facts">${kit.mk ? `<div><dt>Works on dust up to</dt><dd>Mk.${kit.mk}</dd></div>` : ''}${fact('Width', 'width', ' m')}${fact('Tank', 'tank', ' kg')}${kit.mk ? fact('Reach', 'reach', ' m') : ''}</dl>`;
      if (!owned) return html + buy(card, context);
      html += place.carried
        ? button(
            'Put back',
            { type: 'moveItem', from: place.from, to: { place: 'rack' }, name: card.name },
            { style: 'big quiet' },
          )
        : button('Take', { type: 'equip', tool: id }, { style: 'big' });
      return html + (special ? upgrade(special, undefined, context) : '');
    });
  }

  function suit(context) {
    const { state, button } = context;
    const p = state.players[0];
    const { level } = state.colony;
    const slots = suitSlots(state.colony);
    const cards = offers(state)
      .filter(row => row.ability)
      .map(row => {
        const owned = p.abilities.includes(row.ability);
        const fitted = p.modules.includes(row.ability);
        return {
          key: row.key,
          preview: `suit:${row.key}`,
          row,
          owned,
          fitted,
          name: row.name,
          picture: kitIcon(row.key),
          locked: !owned && !!row.waits,
          ready: owned
            ? !fitted && p.modules.length < slots
            : !row.waits && covers(row.cost, state.colony.hub),
          tag: fitted ? 'Fitted' : owned ? 'Yours' : price(row.cost),
        };
      });
    const heading = `<div class="slots"><b>Suit slots: ${p.modules.length} of ${slots} filled.</b><progress value="${p.modules.length}" max="${Math.max(1, slots)}"></progress>
      <span>${level < 4 ? 'Every colony level adds one.' : 'Your suit has every slot.'}</span></div>`;
    return wall(
      'suit',
      cards,
      card => {
        const { row, owned, fitted } = card;
        const html = `${about(card, fitted ? 'Fitted to your suit' : owned ? 'Not fitted' : 'Not yours yet')}<p>${controlText(row.description)}</p>`;
        if (!owned) return html + buy(card, context);
        const full = !fitted && p.modules.length >= slots;
        return `${html}${full ? '<p class="waits">Your slots are full. Remove a module first.</p>' : ''}${button(
          fitted ? 'Remove' : 'Fit to suit',
          { type: 'slot', module: row.ability },
          { disabled: full, style: fitted ? 'big quiet' : 'big' },
        )}`;
      },
      heading,
    );
  }

  function vehicles(context) {
    const { state, button } = context;
    const { colony } = state;
    const cards = offers(state)
      .filter(row => row.vehicle)
      .map(row => {
        const car = colony.vehicles.find(v => v.kind === row.vehicle);
        return {
          key: row.key,
          preview: `vehicle:${row.vehicle}`,
          row,
          car,
          name: row.name,
          picture: kitIcon(row.key),
          locked: !car && !!row.waits,
          ready: !car && !row.waits && covers(row.cost, colony.hub),
          tag: car ? `Mk.${car.mk}` : price(row.cost),
        };
      });
    return wall('vehicles', cards, card => {
      const { car, row } = card;
      const base = VEHICLES[row.vehicle];
      const note = !car ? 'Not yours yet' : car.driver != null ? 'Someone is driving it' : 'Parked';
      const kit = car ? equipment(colony, { vehicle: car.id }) : base;
      const html = `${about(card, note)}<p>${controlText(row.description)}</p><dl class="facts">
        <div><dt>Works on dust up to</dt><dd>Mk.${kit.mk}</dd></div><div><dt>Width</dt><dd>${num1(kit.width)} m</dd></div>
        <div><dt>Tank</dt><dd>${car ? `${num(car.tank)} of ` : ''}${num(kit.tank)} kg</dd></div><div><dt>Top speed</dt><dd>${num1(kit.speed)} m/s</dd></div></dl>`;
      if (!car) return html + buy(card, context);
      return `${html}${button('Recall to the shop', { type: 'recallVehicle', vehicle: car.id }, { disabled: car.driver != null, style: 'big quiet' })}
        <p>Walk up to it outside and press ${cap('interact')} to drive.</p>${upgrade(row.vehicle, car.id, context)}`;
    });
  }

  const robots = context =>
    context.state.fleet
      ? wall('robots', robotCards(context.state), card => robotDetail(card, context))
      : '<p>Counting the robots…</p>';

  const station = createStation({
    id: 'shopPanel',
    title: 'Shop',
    tabs: { tools: 'Tools', suit: 'Suit', vehicles: 'Vehicles', robots: 'Robots' },
    pages: { tools, suit, vehicles, robots },
    close,
    afterDraw(page) {
      const mount = page.querySelector('[data-inspect]');
      if (mount) inspector.mount(mount, mount.dataset.inspect);
      else inspector.stop();
    },
    async onCommand(command, state) {
      const { name, ...order } = command;
      await send(order);
      const p = state.players[0];
      if (order.type === 'buyRobot')
        return order.kind === 'crumb'
          ? 'Built. It is on its way to a dock.'
          : 'Built. It is already looking for dust.';
      if (order.type === 'upgradeFleet') return 'Unlocked. Your robots will come in for their parts.';
      if (order.type === 'moveCrew') return 'They are on their way.';
      if (order.type === 'fleetAuto')
        return order.on ? 'Crumbs will move to a dock with work.' : 'Crumbs will stay at their docks.';
      if (order.type === 'equip') return `${TOOLS[order.tool].name} is in your hand.`;
      if (order.type === 'moveItem') return `${name} is back on the rack. Its dust is safe.`;
      if (order.type === 'recallVehicle') return 'It is on a pad outside the shop.';
      if (order.type === 'slot')
        return p.modules.includes(order.module) ? 'Fitted. It works right away.' : 'Removed.';
      if (order.type === 'upgradeKit') return `Upgraded to Mk.${order.mk}.`;
      const row = offers(state).find(r => r.key === order.key);
      if (row?.vehicle) return `The ${row.name} is on a pad outside the shop.`;
      if (row?.ability) return `${row.name} is yours. Fit it to your suit here.`;
      if (row?.tool == null) return '';
      const place = placeOf(p, row.tool);
      return `${row.name} is yours. ${place.text}.`;
    },
  });
  station.dialog.addEventListener('close', () => inspector.stop());
  station.dialog.addEventListener('click', event => {
    const { pick } = event.target.closest('button')?.dataset ?? {};
    const tab = station.dialog.querySelector('[data-tab][aria-pressed="true"]').dataset.tab;
    if (!pick) return;
    picked[tab] = pick;
    station.redraw();
  });
  return station;
}
