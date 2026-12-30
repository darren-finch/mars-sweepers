# 15. Live website

**Since 29 December 2026** the co-op machine in 17-global-servers.md also serves the game, so there is a public site before this stage. This stage still adds self-hosted Babylon and fonts, and moves the page to Cloudflare if the owner still wants that. Moving changes the address, and single-player saves belong to an address.

Stage 11. This stage puts the single-player game on a public HTTPS address. Co-op servers come later. The live site at this stage is still a static game: the browser downloads the files, runs the simulation in a worker, and saves in IndexedDB.

Do not start this stage until Stage 10 has passed, unless the owner asks to publish the Stage 9 three.js build first. The same hosting steps work for either renderer.

## Defaults this plan assumes

- Host the static game on Cloudflare, using Workers static assets or Pages, whichever the Cloudflare dashboard currently offers for a new static site.
- Serve every file from that one origin: HTML, CSS, game modules, Babylon, and the Barlow fonts. Do not leave the live site depending on jsDelivr or Google Fonts.
- Keep the no-bundler layout. A deploy copies the playable files; it does not rewrite the game.
- The owner supplies the Cloudflare account and, if they want one, a custom domain. Until a domain exists, the `*.workers.dev` or `*.pages.dev` address is enough.
- Saves stay in the player's browser. Changing the site address creates a new IndexedDB origin, so the title screen must say that clearly.
- Scripts and commands work in PowerShell.

## What to publish

Publish only what the browser needs to play:

```
index.html
styles.css
src/
media/             imported models and sounds, from Stage 4 on
vendor/babylon/
vendor/fonts/
```

Leave `plan/`, `tests/`, `tools/`, `legacy/`, `CHANGELOG.md` and agent notes off the public site. The source packs in `assets/` must never be published. Keep all of these out, or behind a path the game never links to.

## Headers and caching

- JavaScript modules must be served as `text/javascript`, and sounds in `media/sound/` as `audio/ogg`.
- `index.html` uses a short cache so a new deploy shows up.
- Versioned files under `vendor/` can cache for a long time.
- SharedArrayBuffer stays optional. Add cross-origin isolation headers only if a later measurement needs them, and then self-host every font and script so the isolation headers do not block them.

## Deploy steps

1. Add `tools/pack-site.js`, which copies the playable files into `dist/`.
2. Add `npm run pack` and `npm run deploy`. Deploy uses Wrangler from PowerShell.
3. Put cache and content-type rules in the Cloudflare config.
4. Open the live URL on desktop and phone widths. Create a world, sweep, save, reload, and confirm the world is still there.
5. Point the autopilot at the live URL for one smoke run on the small planet.

## Title screen and address

The live title screen keeps Play, New world, Multiplayer, Settings and Quit. Play opens saved worlds. Add one short sentence: this browser keeps the saves for this address. A second sentence can wait until Stage 12, when co-op worlds live on a server.

## Done when

- A public HTTPS URL loads the game with no console errors on all three planet sizes.
- A new world can be created, saved, reloaded and continued on that URL.
- Babylon and the fonts load from the same origin.
- `npm test` still passes, and the live smoke run passes on the small planet.
- `README.md` explains how to pack and deploy from PowerShell.
- `CHANGELOG.md` records the live URL used for the check. If the owner has not given an account yet, the stage stops after a local `dist/` pack and a documented deploy dry run, and says so.

## Risks

| Risk | Plan |
|---|---|
| The owner has no Cloudflare account yet | Finish the pack script and local `dist/` check; deploy as soon as the account exists |
| A custom domain is missing | Ship on the host's default HTTPS address first |
| Old cached `index.html` hides a deploy | Short cache on HTML, long cache on pinned vendor files |
| Players lose local saves when the address changes | Keep one canonical URL, and say on the title screen that saves belong to this address |
