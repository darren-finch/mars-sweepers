// Shows which version this is on the main menu and the pause menu, so a bug report can
// say. version.json is written by whatever serves or packs the game: see tools/version.js.
try {
  const { version } = await (await fetch('version.json', { cache: 'no-store' })).json();
  if (version)
    for (const node of document.querySelectorAll('.version')) node.textContent = `Version ${version}`;
} catch {
  // The game plays the same without it.
}
