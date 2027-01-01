// The emote wheel. Hold the key to open it, move the mouse towards an emote or press its
// number, and let go to play it. A quick tap plays the last one again.
import { EMOTE_RULES as rules } from '../data/emote-rules.js';
import { EMOTES, FREE_EMOTES } from '../data/emotes.js';

const LAST = 'mars-sweepers-emote';

// Which of the places the mouse points at, or -1 near the middle. The first is at the top,
// and they go round like a clock.
export function placeAt(x, y, count = 8) {
  if (Math.hypot(x, y) < rules.deal) return -1;
  const turn = Math.atan2(x, -y) / (2 * Math.PI);
  return Math.round(((turn + 1) % 1) * count) % count;
}

function remembered() {
  try {
    return localStorage.getItem(LAST);
  } catch {
    return null;
  }
}

export function createEmoteWheel({ wheel, allowed, play, cue, signedIn }) {
  const host = document.getElementById('emoteWheel');
  let keys = [];
  let chosen = -1;
  let isOpen = false;
  let timer;
  let down = false;
  let x = 0,
    y = 0;
  let last = remembered();

  function describe() {
    const emote = EMOTES[keys[chosen]];
    const note = signedIn() ? 'Point at an emote, then let go.' : 'Sign in to open the other 26.';
    host.querySelector('.middle b').textContent = emote?.name ?? 'Emotes';
    host.querySelector('.middle small').textContent =
      emote?.about ?? (chosen >= 0 ? 'Nothing here yet. Fill it on your Profile page.' : note);
  }
  function choose(place) {
    if (place === chosen) return;
    chosen = place;
    host.querySelectorAll('.place').forEach((node, n) => node.classList.toggle('on', n === place));
    describe();
    if (keys[place]) cue('menuHover');
  }

  function open() {
    keys = wheel();
    isOpen = true;
    x = y = 0;
    chosen = -1;
    host.replaceChildren(
      ...keys.map((key, n) => {
        const node = document.createElement('div');
        node.className = `place${key ? '' : ' empty'}`;
        node.style.setProperty('--turn', `${(n * 360) / keys.length}deg`);
        const number = document.createElement('i');
        number.textContent = n + 1;
        node.append(number, key ? EMOTES[key].name : 'Empty');
        // With the mouse free, it can simply be pointed at.
        node.onpointerenter = () => choose(n);
        node.onclick = () => pick(n);
        return node;
      }),
    );
    const middle = document.createElement('div');
    middle.className = 'middle';
    middle.append(document.createElement('b'), document.createElement('small'));
    host.append(middle);
    describe();
    host.hidden = false;
  }
  function shut() {
    clearTimeout(timer);
    down = isOpen = false;
    host.hidden = true;
  }
  function start(key) {
    if (!key) return;
    last = key;
    try {
      localStorage.setItem(LAST, key);
    } catch {
      // It is only forgotten when the game closes.
    }
    play(key);
  }
  function pick(place) {
    const key = keys[place];
    shut();
    start(key);
  }

  return {
    press() {
      if (down || !allowed()) return;
      down = true;
      timer = setTimeout(open, rules.hold);
    },
    release() {
      if (!down) return;
      if (isOpen) return pick(chosen);
      shut();
      // One that has been taken off the account since is not played.
      const mine = wheel().filter(Boolean);
      start(last && (mine.includes(last) || FREE_EMOTES.includes(last)) ? last : mine[0]);
    },
    shut,
    // The mouse belongs to the wheel while it is open.
    steer(dx, dy) {
      if (!isOpen) return false;
      x += dx;
      y += dy;
      // Never so far out that it takes a long way to come back.
      const far = Math.hypot(x, y) / (rules.deal * 3);
      if (far > 1) [x, y] = [x / far, y / far];
      const place = placeAt(x, y, keys.length);
      if (place >= 0) choose(place);
      return true;
    },
    // Number keys and a click.
    number(n) {
      if (!isOpen) return false;
      if (keys[n]) pick(n);
      return true;
    },
    click() {
      if (!isOpen) return false;
      if (chosen >= 0) pick(chosen);
      return true;
    },
    get open() {
      return isOpen;
    },
    // Has this player ever found the key?
    get known() {
      return !!last;
    },
  };
}
