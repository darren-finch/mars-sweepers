// Everything on the screen while a story scene plays: the black bars, the fade, the
// credits and the way out. The pictures come from render/story.js.
import { calm } from '../core/util.js';
import { CREDITS, LINES, PLAYER_NAME } from '../data/story.js';
import { createStory } from '../render/story.js';
import { cap } from './keycap.js';

const CREDIT = 1.5; // Seconds between names.

export function createCinema({ dialogue, cue, onEnd }) {
  const node = document.createElement('section');
  node.id = 'cinema';
  node.hidden = true;
  node.setAttribute('aria-label', 'Story');
  node.innerHTML = `<div class="shade"></div><div class="credits" aria-live="off"></div>
    <button type="button" class="skip">${cap('esc')} Skip</button>`;
  document.body.append(node);
  const [shade, credits, skip] = node.children;
  let story = null,
    last = 0,
    after,
    player = PLAYER_NAME,
    roll = null; // When the credits started.

  const out = {
    fade(level) {
      shade.style.opacity = level;
    },
    cue,
    say: id => dialogue.now([{ ...LINES[id], id, place: 'scene' }]),
    credits() {
      roll = performance.now();
      cue('founding');
    },
    done() {
      story = null;
      node.hidden = true;
      credits.replaceChildren();
      roll = null;
      dialogue.clear();
      const run = after;
      after = null;
      onEnd();
      run?.();
    },
    get speaker() {
      return dialogue.speaker;
    },
    get busy() {
      return (
        dialogue.busy || (roll !== null && (performance.now() - roll) / 1000 < CREDITS.length * CREDIT + 3)
      );
    },
  };
  function rollCredits() {
    if (roll === null) return;
    const due = calm
      ? CREDITS.length
      : Math.min(CREDITS.length, Math.floor((performance.now() - roll) / 1000 / CREDIT));
    while (credits.children.length < due) {
      const [job, name] = CREDITS[credits.children.length];
      const row = document.createElement('p');
      row.append(Object.assign(document.createElement('small'), { textContent: job }));
      row.append(Object.assign(document.createElement('b'), { textContent: name ?? player }));
      credits.append(row);
    }
    if (!out.busy && story?.set !== 'cleanView') {
      credits.replaceChildren();
      roll = null;
    }
  }
  // Finish the line, or move on.
  function advance() {
    if (!dialogue.press()) story?.hurry();
    else if (!dialogue.busy) story?.hurry();
  }
  node.addEventListener('click', event => {
    if (event.target.closest('.skip')) story?.stop();
    else advance();
  });
  window.addEventListener(
    'keydown',
    event => {
      if (!story) return;
      const key = event.code;
      if (['F5', 'F11', 'F12'].includes(key)) return;
      // Nothing behind the scene should hear a key.
      event.preventDefault();
      event.stopPropagation();
      if (event.repeat) return;
      if (key === 'Escape') story.stop();
      else if (['Space', 'Enter', 'KeyE', 'NumpadEnter'].includes(key)) advance();
    },
    true,
  );

  return {
    get playing() {
      return !!story;
    },
    get story() {
      return story;
    },
    // `frame` is where the scene stands on Mars. `then` runs once it is over. `who` is the
    // player's name, if they have one.
    start(name, { state, view, frame, who, then }) {
      if (story) return;
      after = then;
      player = who || PLAYER_NAME;
      node.hidden = false;
      out.fade(1);
      dialogue.clear();
      last = performance.now();
      story = createStory({ story: name, state, view, out, frame, name: player });
      skip.blur();
    },
    stop: () => story?.stop(),
    // Ends it without doing what should have come after.
    cancel() {
      after = null;
      story?.stop();
    },
    update() {
      if (!story) return false;
      const now = performance.now();
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      rollCredits();
      story.update(dt);
      return true;
    },
  };
}
