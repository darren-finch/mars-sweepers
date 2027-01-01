// Every goal as a plain sentence. No drawing here, so the wording can be tested.
import { DUST, goods, ITEMS } from '../data/factory.js';
import { LEVELS } from '../data/progression.js';
import { ACHIEVEMENTS, DEEDS, targetOf } from '../data/achievements.js';
import { ACCOUNT_ACHIEVEMENTS } from '../data/account.js';
import { EMOTES } from '../data/emotes.js';
import { SKINS } from '../data/skins.js';

const format = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
export const num = n => format.format(Math.floor((n || 0) + 1e-6));
const PLACES = { shop: 'the shop', lab: 'the research lab', backpack: 'your backpack at Landfall' };
export const placeName = station => PLACES[station];

const list = parts =>
  parts.length < 2 ? parts.join('') : `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}`;
export function amounts(cost, have) {
  return list(
    Object.entries(cost).map(([item, n]) => {
      const name = DUST.includes(item) ? `kg ${ITEMS[item].toLowerCase()}` : goods(item);
      return `${num(Math.min(n, have[item] || 0))} of ${num(n)} ${name}`;
    }),
  );
}

export function goalLine(goal, modules = null) {
  if (!goal) return 'You have every upgrade. Keep the regions coming.';
  const { action, name, station, cost, have, ready } = goal;
  if (action === 'take') return `${name} is a gift from the colony. Take it at the shop.`;
  if (action === 'fit')
    return `${name} is yours. Fit it at the shop.${modules ? ` Suit slots: ${modules.used} of ${modules.slots} filled.` : ''}`;
  if (action === 'find') return searchLine(name, goal.search);
  const progress = `${name}: ${amounts(cost, have)}.`;
  if (!ready) return progress;
  return `${progress} ${station === 'backpack' ? 'Open your backpack at Landfall to add it.' : `Get it at ${placeName(station)}.`}`;
}

// Where a buried base is. The first words say what to do, the rest how it is going.
function searchLine(name, { metres, way, share }) {
  if (share > 0) return `Clear the dust over ${name}. ${Math.floor(share * 100)}% of it is gone.`;
  const away = metres >= 1000 ? `${(metres / 1000).toFixed(1)} km` : `${num(Math.ceil(metres / 10) * 10)} m`;
  return `Find ${name}. It is buried ${away} to the ${way}.`;
}

// After the last colony project: clean the planet, then go home.
function homeLine({ promoted, buildings, finished }, count) {
  if (promoted) return { title: 'Super Senior Janitor', detail: 'Mars is clean. Keep building.', share: 1 };
  if (finished < count)
    return {
      title: 'Clean the planet',
      detail: `${num(finished)} of ${num(count)} regions are clean.`,
      share: finished / count,
    };
  return buildings?.some(b => b.kind === 'earth')
    ? { title: 'The ride home', detail: 'The Earth rocket is ready beside Landfall.', share: 1 }
    : {
        title: 'The ride home',
        detail: 'Mars is clean. Build the Earth rocket at the research lab.',
        share: 1,
      };
}

// The long-term goal, for the bar at the top of the screen.
export function projectLine({ phase }, colony, count) {
  if (!phase) return homeLine(colony, count);
  const rows = Object.entries(phase.cost);
  const share =
    rows.reduce((sum, [item, n]) => sum + Math.min(1, (phase.delivered[item] || 0) / n), 0) / rows.length;
  const tail = phase.active ? '' : ' Start the project at the research lab.';
  return {
    title: `${LEVELS[colony.level + 1]}, phase ${phase.index + 1} of 3: ${phase.name}`,
    detail: `${amounts(phase.cost, phase.delivered)} ready.${tail}`,
    share,
  };
}

// One achievement: what it is called, what to do, and how far along it is.
export function achievementText(row, now, size) {
  const target = targetOf(row, size);
  const minutes = DEEDS.early[size];
  const unit = row.unit ?? '';
  return {
    title: row.name,
    text: row.text.replace('{n}', num(target)).replace('{minutes}', num(minutes)),
    // A yes or no needs no count.
    progress:
      target > 1 && row.ask[0] !== 'level' ? `${num(Math.min(now, target))} of ${num(target)}${unit}` : '',
    share: Math.min(1, now / target),
  };
}

export const rowOf = key => ACHIEVEMENTS.find(row => row.key === key);

// The two beats of a milestone, and the bigger one for a colony level.
// What an achievement has opened on the account, by name.
export function giftText({ skin, emote }) {
  if (skin && emote)
    return `The ${skin} skin and the ${emote} emote are yours. They are on your Profile page.`;
  if (skin) return `The ${skin} skin is yours. It is on your Profile page.`;
  return emote ? `The ${emote} emote is yours. It is on your Profile page.` : '';
}

// What was done to earn something, for anyone who was not trying to.
function doneText(row, size) {
  const { text } = achievementText(row, 0, size);
  return `Done: ${text.charAt(0).toLowerCase()}${text.slice(1)}`;
}

export function milestoneText(event) {
  const { type, kind, name, station } = event;
  if (kind === 'found')
    return {
      title: `You found ${name}`,
      text: 'The control room is clear. Its controls are by the door.',
      cue: 'found',
    };
  if (kind === 'online')
    return {
      title: `${name} is online`,
      text: 'It shares the hub, and transit pods run to it.',
      cue: 'online',
    };
  if (kind === 'account') {
    const skin = Object.values(SKINS).find(
      ({ unlock }) => unlock.kind === 'account' && unlock.key === event.key,
    );
    const emote = Object.values(EMOTES).find(({ unlock }) =>
      unlock.some(([from, deed]) => from === 'account' && deed === event.key),
    );
    const row = ACCOUNT_ACHIEVEMENTS.find(({ key }) => key === event.key);
    const gift = giftText({ skin: skin?.name, emote: emote?.name }) || 'It is on your Profile page.';
    return {
      title: `Account achievement: ${name}`,
      text: `${doneText(row, 0)} ${gift}`,
      cue: 'award',
    };
  }
  if (kind === 'achievement') {
    const row = rowOf(event.key);
    if (type === 'assigned')
      return {
        title: `Next achievement: ${name}`,
        text: achievementText(row, 0, event.size ?? 0).text,
        cue: 'assigned',
      };
    const pay = event.salvage ? ` ${num(event.salvage)} salvage is in the hub.` : '';
    const prize = row.suit ? ' You won a suit colour.' : row.paint ? ' You won depot paint.' : '';
    return {
      title: `Achievement: ${name}`,
      text: `${doneText(row, event.size ?? 0)}${pay}${prize}`,
      cue: 'award',
    };
  }
  if (kind === 'level') return { title: `${name} is open!`, text: `${event.reward}.`, cue: 'celebrate' };
  if (type === 'assigned') {
    if (kind === 'phase')
      return {
        title: `New colony goal: ${name}`,
        text: `Phase ${event.index + 1} of 3 toward ${event.level}.`,
        cue: 'assigned',
      };
    const text =
      event.action === 'find'
        ? 'It is under the dust. Clear the middle of it and the door will show.'
        : event.action === 'take'
          ? 'It is waiting for you at the shop.'
          : event.action === 'fit'
            ? 'Fit it to your suit at the shop.'
            : event.ready
              ? `You already have what it takes. Go to ${placeName(station)}.`
              : `You can get it at ${placeName(station)}.`;
    return { title: `New goal: ${name}`, text, cue: 'assigned' };
  }
  if (kind === 'ready')
    return {
      title: `Goal reached: ${name}`,
      text: `You have enough. Go to ${placeName(station)}.`,
      cue: 'achieved',
    };
  if (kind === 'phase')
    return { title: `Phase complete: ${name}`, text: `${event.reward}.`, cue: 'achieved' };
  const text = {
    vehicle: 'It is on a pad outside the shop.',
    module: 'It is yours. Fit it to your suit.',
    tool: 'It is yours.',
    upgrade: 'The upgrade is done.',
    lab: 'It is ready to use.',
    bag: 'The extra slots are yours.',
  }[event.what];
  return { title: name, text, cue: 'achieved' };
}
