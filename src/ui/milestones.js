import { milestoneText } from './goal.js';

const SECONDS = { achieved: 1.9, award: 3.6, assigned: 1.9, celebrate: 4.5, found: 3.4, online: 3.4 };

// Achievements all count, and come first. Of the new goals, only the newest of each
// kind still matters: one delivery can finish several phases at once.
export function arrange(events) {
  const goals = new Map();
  for (const event of events) if (event.type === 'assigned') goals.set(event.kind, event);
  return [...events.filter(event => event.type === 'achieved'), ...goals.values()];
}

// What a banner says. event.skin names a skin that a world achievement has just opened.
export function bannerText(event) {
  const words = milestoneText(event);
  if (!event.skin) return words;
  return { ...words, text: `${words.text} The ${event.skin} skin is yours. It is on your Profile page.` };
}

// Shows one banner at a time: what was achieved first, then what comes next. The
// sound plays with its banner, so the two beats never talk over each other.
export function createMilestones({ cue, assigned }) {
  const node = document.createElement('div');
  node.id = 'banner';
  node.setAttribute('role', 'status');
  // A popover sits above open panels, so buying something in the shop shows too.
  const floats = 'popover' in node;
  if (floats) node.popover = 'manual';
  node.hidden = true;
  node.innerHTML = '<b></b><span></span>';
  document.body.append(node);
  let queue = [],
    held = false, // A story scene is on. The banners wait for it.
    timer;

  function next() {
    clearTimeout(timer);
    timer = undefined;
    const event = held ? null : queue.shift();
    if (floats && node.matches(':popover-open')) node.hidePopover();
    node.hidden = true;
    if (!event) return;
    const { title, text, cue: name } = bannerText(event);
    node.className = name;
    node.children[0].textContent = title;
    node.children[1].textContent = text;
    node.hidden = false;
    if (floats) node.showPopover();
    cue(name);
    if (event.type === 'assigned') assigned(event.kind);
    timer = setTimeout(next, SECONDS[name] * 1000);
  }

  return {
    add(events) {
      if (!events.length) return;
      queue = arrange([...queue, ...events]);
      if (timer === undefined) next();
    },
    hold(on) {
      held = on;
      if (!on && timer === undefined) next();
    },
    clear() {
      held = false;
      queue = [];
      next();
    },
  };
}
