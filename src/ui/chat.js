// Co-op chat. Lines stay in the log for a short time, then fade. Nothing is filtered.
const KEEP = 8;
const FADE_MS = 12000;
const GAP = 10; // Pixels kept clear above and below.
const LEAST = 84; // Less room than this and the chat moves to the middle.
const LINE = 40; // Two rows of text.

export function createChat({ send }) {
  const root = document.getElementById('chat');
  const log = document.getElementById('chatLog');
  const form = document.getElementById('chatForm');
  const text = document.getElementById('chatText');
  const button = document.getElementById('bChat');
  const lines = [];

  // Everything on the left of the screen changes height, so look before settling there.
  const edge = (id, side) => {
    const node = document.getElementById(id);
    const box = node?.getBoundingClientRect();
    return box?.height ? box[side] : null;
  };
  function noteTop() {
    const box = document.querySelector('.b-note')?.getBoundingClientRect();
    return box?.height && box.left < innerWidth / 4 && box.top > innerHeight / 2 ? box.top : null;
  }
  let room = 0,
    measured = -Infinity;
  function settle(now) {
    if (now - measured < 250) return;
    measured = now;
    const top = (edge('goal', 'bottom') ?? edge('mini', 'bottom') ?? 0) + GAP;
    // While building, the placement note stands where the tank was.
    const lows = [edge('tank', 'top'), edge('stick', 'top'), noteTop()].filter(y => y !== null);
    const bottom = (lows.length ? Math.min(...lows) : (edge('dock', 'top') ?? innerHeight)) - GAP;
    const middle = bottom - top < LEAST;
    root.classList.toggle('middle', middle);
    // On a phone held sideways the buttons sit under the colony bar too.
    const buttons = edge('btns', 'top') < innerHeight / 3 ? edge('btns', 'bottom') : 0;
    const under = Math.max(edge('project', 'bottom') ?? 0, buttons ?? 0, edge('toasts', 'bottom') ?? 0) + GAP;
    root.style.top = middle ? `${under}px` : 'auto';
    root.style.bottom = middle ? 'auto' : `${innerHeight - bottom}px`;
    // The box you type in, or the button on a phone, needs its own row.
    const typing = form.hidden && button.hidden ? 0 : 50;
    room = Math.min(210, middle ? 2 * LINE : bottom - top - typing);
    log.style.maxHeight = `${Math.max(0, room)}px`;
  }

  function paint() {
    const now = performance.now();
    if (!root.hidden) settle(now);
    log.replaceChildren(
      ...lines.slice(-KEEP).map(line => {
        const item = document.createElement('li');
        item.textContent = line.text;
        item.classList.toggle('faded', !form.hidden ? false : now - line.at > FADE_MS);
        return item;
      }),
    );
  }

  function show(on) {
    root.hidden = !on;
    button.hidden = !on || !matchMedia('(pointer: coarse)').matches;
    if (!on) close();
  }

  function open() {
    if (root.hidden) return;
    form.hidden = false;
    measured = -Infinity;
    text.value = '';
    text.focus();
    paint();
  }

  function close() {
    form.hidden = true;
    measured = -Infinity;
    text.blur();
    paint();
  }

  form.onsubmit = event => {
    event.preventDefault();
    const line = text.value;
    close();
    if (line.trim()) send(line);
  };
  text.onkeydown = event => {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      close();
    }
  };
  button.onclick = () => (form.hidden ? open() : close());

  let since = null; // When the chat went out of sight behind a story scene.

  return {
    // Lines that came while nobody could see them start fading when they can.
    hide(on) {
      if (on === (since !== null)) return;
      const now = performance.now();
      if (on) close();
      else for (const line of lines) if (line.at >= since) line.at = now;
      since = on ? now : null;
    },
    show,
    open,
    close,
    get typing() {
      return !form.hidden;
    },
    add(line) {
      lines.push({ text: line, at: performance.now() });
      if (lines.length > 40) lines.shift();
      root.hidden = false;
      paint();
    },
    clear() {
      lines.length = 0;
      show(false);
    },
    tick: paint,
  };
}

export function chatLine(message) {
  if (message.kind === 'talk') return `${message.name}: ${message.text}`;
  if (message.kind === 'join') return `${message.name} joined the crew.`;
  if (message.kind === 'leave') return `${message.name} left the crew.`;
  if (message.kind === 'kick') return `${message.name} was asked to leave.`;
  if (message.kind === 'ban') return `${message.name} was banned.`;
  return '';
}
