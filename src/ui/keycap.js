import { BUILD_KEYS } from '../data/interface.js';
import { keyName, settings } from './settings.js';

const mouse = side => `<svg class="cap mouse" viewBox="0 0 24 28" role="img" aria-label="${side}">
  <rect x="3" y="2" width="18" height="24" rx="9"/>
  ${side === 'Scroll' ? '' : `<path class="on" d="${side === 'Left click' ? 'M11 3.2V12H4v-1a8 8 0 0 1 7-7.8Z' : 'M13 3.2V12h7v-1a8 8 0 0 0-7-7.8Z'}"/>`}
  <rect class="${side === 'Scroll' ? 'on' : 'wheel'}" x="10.6" y="6" width="2.8" height="6" rx="1.4"/>
</svg>`;
export const escape = text => text.replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
const fixed = {
  // Not "left" and "right": those are walking keys.
  leftClick: mouse('Left click'),
  rightClick: mouse('Right click'),
  scroll: mouse('Scroll'),
  esc: 'Esc',
};

// One key as a drawn cap. Takes an action the player can remap, a build key, or
// one of the fixed names above.
export function cap(id) {
  const label = fixed[id] ?? keyName(settings.keys[id] ?? BUILD_KEYS[id] ?? id);
  return label.startsWith('<svg') ? label : `<kbd class="cap">${escape(label)}</kbd>`;
}

// Sentences with keys in them: "{interact} Open the kiln." or "{hold interact} Deposit."
export const withKeys = text =>
  text.replace(/\{(hold )?(\w+)\}/g, (_, hold, id) => (hold ? '<em class="hold">Hold</em>' : '') + cap(id));
