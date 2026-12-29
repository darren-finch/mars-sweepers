import { ACTIONS, QUALITY, RETIRED_KEYS, SETTINGS } from '../data/interface.js';

// Preferences for this device. They are separate from planet saves.
const KEY = 'mars-sweepers-settings';
const EARLIER_KEY = 'mars-sweepers-controls';
const touch = matchMedia('(pointer: coarse)').matches;
const fields = new Map(SETTINGS.flatMap(({ fields }) => fields).map(field => [field.id, field]));
const initial = field => (touch && field.touch !== undefined ? field.touch : field.value);
const listeners = [];

export const settings = { allowLarge: false, keys: {} };
for (const field of fields.values()) settings[field.id] = initial(field);
for (const { id, key } of ACTIONS) settings.keys[id] = key;

function valid(field, value) {
  if (typeof value !== typeof field.value) return false;
  if (field.options) return field.options.some(([option]) => option === value);
  return typeof value !== 'number' || (value >= field.min && value <= field.max);
}

function read(key) {
  try {
    return JSON.parse(localStorage.getItem(key));
  } catch {
    return null;
  }
}

function load() {
  let stored = read(KEY);
  const earlier = read(EARLIER_KEY);
  if (!stored && earlier) {
    const { sens, tips, invert, allowLarge } = earlier;
    stored = { lookSpeed: Number(sens), hints: tips, invert, allowLarge };
  }
  if (!stored) return;
  for (const [id, field] of fields) if (!field.session && valid(field, stored[id])) settings[id] = stored[id];
  settings.allowLarge = stored.allowLarge === true;
  // Migrate the old E / I defaults without resetting customized controls.
  const old = stored.keys && !stored.keys.interact;
  const used = new Set();
  const restored = new Set();
  for (const { id } of ACTIONS) {
    const code = stored.keys?.[id];
    if (old && ((id === 'sweep' && code === 'KeyE') || (id === 'stats' && code === 'KeyI'))) continue;
    if (!stored.keys?.pack && RETIRED_KEYS[id] === code) continue;
    // Ground pound moved from G to V, then to Ctrl. Keep a key the player chose.
    if (id === 'pound' && (code === 'KeyG' || code === 'KeyV')) continue;
    if (typeof code !== 'string' || used.has(code)) continue;
    settings.keys[id] = code;
    used.add(code);
    restored.add(id);
  }
  for (const { id, key } of ACTIONS) {
    if (restored.has(id)) continue;
    const available = [key, ...ACTIONS.map(a => a.key)].find(k => !used.has(k));
    settings.keys[id] = available;
    used.add(available);
  }
}
load();

function store() {
  const { fullscreen, ...rest } = settings;
  try {
    localStorage.setItem(KEY, JSON.stringify(rest));
    localStorage.removeItem(EARLIER_KEY);
  } catch {
    // Storage may be blocked. Settings still work until the page closes.
  }
  for (const listener of listeners) listener(settings);
}

export function change(id, value) {
  settings[id] = value;
  // A quality level sets the options below it. Changing one of those makes it custom.
  if (id === 'quality') Object.assign(settings, QUALITY[value]);
  else if (id in QUALITY.high) {
    const match = Object.entries(QUALITY).find(([, q]) => Object.keys(q).every(k => q[k] === settings[k]));
    settings.quality = match ? match[0] : 'custom';
  }
  store();
}

// Two actions never share a key: the other one takes the key this action had.
export function bind(action, code) {
  const { keys } = settings;
  const other = Object.keys(keys).find(id => keys[id] === code);
  if (other) keys[other] = keys[action];
  keys[action] = code;
  store();
}

export function restore(page) {
  for (const field of SETTINGS.find(p => p.page === page).fields)
    if (!field.session) settings[field.id] = initial(field);
  if (page === 'Controls') for (const { id, key } of ACTIONS) settings.keys[id] = key;
  store();
}

export function onSettings(listener) {
  listeners.push(listener);
  listener(settings);
}

const NAMES = {
  Space: 'Space',
  ShiftLeft: 'Shift',
  ShiftRight: 'Right Shift',
  ControlLeft: 'Ctrl',
  ControlRight: 'Right Ctrl',
  AltLeft: 'Alt',
  AltRight: 'Right Alt',
  Backquote: '`',
  Minus: '-',
  Equal: '=',
  BracketLeft: '[',
  BracketRight: ']',
  Semicolon: ';',
  Quote: '’',
  Comma: ',',
  Period: '.',
  Slash: '/',
  Backslash: '\\',
};
export const keyName = code => NAMES[code] ?? code.replace(/^(Key|Digit)/, '').replace(/^Numpad/, 'Num ');

// The same descriptions appear on the workshop cards and in Advancements.
export function controlText(description) {
  const safeKey = id => keyName(settings.keys[id]).replace(/[<>&]/g, '');
  return description
    .replaceAll('Hold E ', `Hold ${safeKey('interact')} `)
    .replaceAll('press B ', `press ${safeKey('build')} `);
}
