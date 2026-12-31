// The box people talk in. It types each line out, letter by letter. In a scene, or face
// to face in the hall, it sits at the bottom of the screen. Outside it is the suit radio,
// and stays at the side, clear of what the player is doing.
import { calm } from '../core/util.js';
import { LOGS } from '../data/memos.js';
import { SPEAKERS } from '../data/story.js';
import { memoOf } from '../sim/memos.js';

const TYPE = 42; // Letters a second.
const readingTime = text => 1500 + text.length * 42;

// Ledger's face, so a glance is enough to know who is on the radio.
const FACE = `<svg viewBox="0 0 40 40" aria-hidden="true">
  <rect x="16" y="1" width="8" height="6" rx="2" fill="#3fa4ff"/>
  <rect x="2" y="7" width="36" height="32" rx="4" fill="#b8492a"/>
  <rect x="5" y="10" width="30" height="26" rx="2" fill="#f6f1e8"/>
  <rect x="8" y="13" width="24" height="15" rx="2" fill="#1b2b36"/>
  <g class="open" fill="#7cc8ff"><rect x="12.500" y="17" width="4.500" height="7" rx="1"/><rect x="23" y="17" width="4.500" height="7" rx="1"/></g>
  <g class="happy" fill="none" stroke="#7cc8ff" stroke-width="2.400" stroke-linecap="round"><path d="M12 23l3-4 3 4M22 23l3-4 3 4"/></g>
</svg>`;

export function createDialogue({ cue }) {
  const node = document.createElement('div');
  node.id = 'talk';
  node.hidden = true;
  node.innerHTML = `<button type="button" class="box"><i>${FACE}</i><span><small></small><b></b><em></em></span></button>
    <button type="button" class="more" hidden></button><p class="hidden" aria-live="polite"></p>`;
  document.body.append(node);
  const [box, more, spoken] = node.children;
  const [from, title, words] = box.lastElementChild.children;
  let queue = [],
    line = null,
    shown = 0,
    started = 0,
    timer;

  function next() {
    clearTimeout(timer);
    timer = undefined;
    line = queue.shift() ?? null;
    node.hidden = !line;
    if (!line) return;
    from.textContent = line.from ?? SPEAKERS[line.who];
    title.textContent = line.title ?? '';
    title.hidden = !line.title;
    words.textContent = '';
    // Read out whole. Nobody wants to hear it one letter at a time.
    spoken.textContent = `${from.textContent}. ${line.title ? `${line.title}. ` : ''}${line.text}`;
    node.className = `${line.who} ${line.place}`;
    more.hidden = !line.more;
    more.innerHTML = line.more?.label ?? '';
    shown = 0;
    started = performance.now();
    // Start the entrance again when one line follows another.
    node.style.animation = 'none';
    void node.offsetWidth;
    node.style.animation = '';
    type();
  }
  const typing = () => !!line && shown < line.text.length;
  function finish() {
    shown = line.text.length;
    words.textContent = line.text;
    clearTimeout(timer);
    timer = setTimeout(next, line.hold ?? readingTime(line.text));
  }
  function type() {
    if (calm) return finish();
    const reach = Math.min(line.text.length, Math.floor(((performance.now() - started) / 1000) * TYPE));
    // A soft tick for every few letters, higher for Ledger than for people.
    if (Math.floor(reach / 4) !== Math.floor(shown / 4) && line.text[reach - 1] !== ' ')
      cue(line.who === 'ledger' ? 'typeLedger' : 'typeVoice');
    shown = reach;
    words.textContent = line.text.slice(0, shown);
    if (typing()) timer = setTimeout(type, 24);
    else finish();
  }
  // The first press finishes the line. The next one moves on.
  function press() {
    if (!line) return false;
    if (typing()) finish();
    else next();
    return true;
  }
  box.addEventListener('click', press);
  more.addEventListener('click', () => {
    const run = line?.more?.run;
    queue = [];
    next();
    run?.();
  });

  function say(entry) {
    queue.push({ place: 'radio', ...entry });
    if (!line) next();
  }
  return {
    say,
    press,
    // A memo from Ledger, or a survey log, as it arrives in the field.
    radio({ type, key, log }) {
      const memo = type === 'memo' ? memoOf(key) : LOGS[log];
      if (!memo) return;
      say(
        type === 'memo'
          ? { who: 'ledger', title: memo.title, text: memo.text }
          : { who: 'log', from: 'Survey log', title: memo.who, text: memo.text },
      );
    },
    // Say this at once, in place of anything still waiting in the same spot.
    now(entries) {
      queue = entries.map(entry => ({ place: 'face', ...entry }));
      next();
    },
    get busy() {
      return !!line;
    },
    get place() {
      return line?.place;
    },
    get more() {
      return line?.more ?? null;
    },
    clear() {
      queue = [];
      next();
    },
  };
}
