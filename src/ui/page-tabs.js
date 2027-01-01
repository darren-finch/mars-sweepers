// The row of tabs across the top of a page that has several parts.
// `tabs` holds [key, text] pairs, and open(key) is called for the one that is picked.
export function createPageTabs({ id, label, tabs, open }) {
  const bar = document.createElement('div');
  bar.className = 'pageTabs';
  bar.setAttribute('role', 'tablist');
  bar.setAttribute('aria-label', label);
  for (const [key, text] of tabs) {
    const tab = document.createElement('button');
    Object.assign(tab, { type: 'button', id: `${id}-${key}`, textContent: text, onclick: () => open(key) });
    tab.dataset.tab = key;
    tab.setAttribute('role', 'tab');
    bar.append(tab);
  }
  bar.onkeydown = event => {
    const move = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (!move) return;
    event.preventDefault();
    const all = [...bar.children];
    const next = all[(all.indexOf(document.activeElement) + move + all.length) % all.length];
    next.focus();
    next.click();
  };
  return {
    bar,
    choose(key) {
      for (const tab of bar.children) {
        const chosen = tab.dataset.tab === key;
        tab.setAttribute('aria-selected', String(chosen));
        tab.tabIndex = chosen ? 0 : -1;
      }
    },
  };
}
