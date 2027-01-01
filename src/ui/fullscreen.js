// Full screen. The Windows app changes its own window, so Escape still only opens the menu,
// and it remembers the choice. A browser has its own full screen, which Escape leaves.
import { isDesktop } from '../desktop.js';
import { change, onSettings } from './settings.js';

export const canFullscreen = () => isDesktop() || document.fullscreenEnabled;

export function setFullscreen(on) {
  if (isDesktop()) return change('fullscreen', on);
  const request = on ? document.documentElement.requestFullscreen?.() : document.exitFullscreen?.();
  request?.catch(() => {
    // The browser refused. The fullscreenchange listener keeps the switch honest.
  });
}

export function bindFullscreen() {
  if (!isDesktop()) {
    document.addEventListener('fullscreenchange', () => change('fullscreen', !!document.fullscreenElement));
    return;
  }
  const appWindow = window.__TAURI__.window?.getCurrentWindow?.();
  if (!appWindow) return;
  // Following the setting means that resetting the page works too.
  let applied;
  onSettings(({ fullscreen }) => {
    if (fullscreen === applied) return;
    applied = fullscreen;
    appWindow.setFullscreen(fullscreen).catch(error => console.error('Full screen did not change.', error));
  });
}
