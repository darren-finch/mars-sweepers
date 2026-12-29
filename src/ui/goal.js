// Every goal as a plain sentence. No drawing here, so the wording can be tested.
import { DUST, goods, ITEMS } from '../data/factory.js';
import { LEVELS } from '../data/progression.js';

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
  const progress = `${name}: ${amounts(cost, have)}.`;
  if (!ready) return progress;
  return `${progress} ${station === 'backpack' ? 'Open your backpack at Landfall to add it.' : `Get it at ${placeName(station)}.`}`;
}

// The long-term goal, for the bar at the top of the screen.
export function projectLine({ phase }, colony, count) {
  if (!phase)
    return {
      title: 'Founding Day',
      detail: `${num(colony.finished)} of ${num(count)} regions are clean.`,
      share: colony.finished / count,
    };
  const rows = Object.entries(phase.cost);
  const share =
    rows.reduce((sum, [item, n]) => sum + Math.min(1, (phase.delivered[item] || 0) / n), 0) / rows.length;
  const tail = phase.active ? '' : ' Start deliveries at the research lab.';
  return {
    title: `${LEVELS[colony.level + 1]}, phase ${phase.index + 1} of 3: ${phase.name}`,
    detail: `${amounts(phase.cost, phase.delivered)} delivered.${tail}`,
    share,
  };
}

// The two beats of a milestone, and the bigger one for a colony level.
export function milestoneText(event) {
  const { type, kind, name, station } = event;
  if (kind === 'level') return { title: `${name} is open!`, text: `${event.reward}.`, cue: 'celebrate' };
  if (type === 'assigned') {
    if (kind === 'phase')
      return {
        title: `New colony goal: ${name}`,
        text: `Phase ${event.index + 1} of 3 toward ${event.level}.`,
        cue: 'assigned',
      };
    const text =
      event.action === 'take'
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
