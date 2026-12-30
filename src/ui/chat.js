// Co-op chat. Lines stay in the log for a short time, then fade. Nothing is filtered.
const KEEP = 8;
const FADE_MS = 12000;

export function createChat({ send, openMic }) {
  const root = document.getElementById('chat');
  const log = document.getElementById('chatLog');
  const form = document.getElementById('chatForm');
  const text = document.getElementById('chatText');
  const button = document.getElementById('bChat');
  const lines = [];

  function paint() {
    const now = performance.now();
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
    text.value = '';
    text.focus();
    paint();
  }

  function close() {
    form.hidden = true;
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

  return {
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
    openMic,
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
