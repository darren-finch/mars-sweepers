// Extra window behaviour for the Tauri wrap. The browser page never sees __TAURI__.
export const isDesktop = () => !!globalThis.__TAURI__;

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
