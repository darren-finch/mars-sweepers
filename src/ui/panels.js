// Opening and closing panels, pointer lock.
import { shared } from '../core/shared.js';
import { $ } from '../core/util.js';
import { flat } from '../world/terrain.js';
import { inp, keys } from '../sim/player.js';
import { shop } from './shop.js';
import { hud } from '../sim/progress.js';
import { master, vol } from './sound.js';

shared.close = close;
shared.open = open;
/* ---------- Panels ---------- */
export const PAN = ['shop', 'map', 'menu', 'end', 'node'];
shared.playing = false;
shared.locked = false;
export const busy = () => PAN.some(p => !$(p).hidden);
function open(p) {
  if (p === 'map') {
    shared.OV.d.copy(shared.P.p);
    shared.OV.u.copy(flat(shared.P.f.clone(), shared.P.p));
    shared.OV.z = 1;
  }
  PAN.forEach(q => ($(q).hidden = q !== p));
  $('hud').style.visibility = p === 'map' ? 'hidden' : '';
  inp.sweep = false;
  for (const k in keys) keys[k] = false;
  if (p !== 'map' && shared.P.build) {
    shared.P.build = false;
    shared.bar();
  }
  if (p === 'shop') shop();
  hud();
  document.exitPointerLock?.();
  $(p).querySelector('button:not(:disabled)')?.focus();
}
function close() {
  $('hud').style.visibility = '';
  PAN.forEach(q => ($(q).hidden = true));
  document.activeElement?.blur();
  lock();
}
export function lock() {
  if (document.body.classList.contains('touch') || !shared.playing) return;
  try {
    const p = $('view').requestPointerLock?.();
    p?.catch?.(() => {});
  } catch (e) {}
}
export const toggle = p => ($(p).hidden ? open(p) : close());
document.querySelectorAll('[data-x]').forEach(b => (b.onclick = close));
$('resume').onclick = close;
$('bShop').onclick = () => toggle('shop');
$('bMap').onclick = () => toggle('map');
$('bMenu').onclick = () => toggle('menu');
$('vol').oninput = () => {
  if (master) master.gain.value = vol();
  prefs();
};
$('sens').oninput = () => prefs();
const prefs = () => {
  try {
    localStorage.setItem('ms-prefs', JSON.stringify([$('sens').value, $('vol').value]));
  } catch (e) {}
};
try {
  const p = JSON.parse(localStorage.getItem('ms-prefs'));
  if (p) {
    $('sens').value = p[0];
    $('vol').value = p[1];
  }
} catch (e) {}

/* ---------- Input ---------- */
