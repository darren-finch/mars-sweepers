// Extra window behaviour for the Tauri wrap. The browser page never sees __TAURI__.
import { REPORTS } from './data/reports.js';

export const isDesktop = () => !!globalThis.__TAURI__;

// Opens the page for bug reports and suggestions. The app hands it to the player's own
// browser, where they are signed in.
export async function openReports() {
  try {
    if (isDesktop()) return await window.__TAURI__.core.invoke('open_reports');
  } catch (error) {
    console.warn('The app could not open the browser.', error);
  }
  window.open(REPORTS.url, '_blank', 'noopener');
}

export function bindDesktop() {
  const api = window.__TAURI__;
  if (!api?.window?.getCurrentWindow) return;
  document.documentElement.classList.add('desktop');
  const quit = document.getElementById('bQuit');
  if (!quit) return;
  quit.addEventListener(
    'click',
    event => {
      event.preventDefault();
      event.stopImmediatePropagation();
      api.window.getCurrentWindow().close();
    },
    true,
  );
}
