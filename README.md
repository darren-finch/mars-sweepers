# Mars Sweepers

A first-person planet-cleaning and factory game for the browser, built with three.js. The design and the build plan are in `plan/`; coding agents start with `AGENTS.md`.

## Run the game

You need [Node.js](https://nodejs.org) 20 or newer.

```powershell
npm install
npm start
```

Then open http://localhost:8000. Any static server works too, for example `npx serve .`. The game must be served over http, not opened as a file, because it uses ES modules.

## Surveying Mars and building a factory

Choose a planet. For large, first check **Enable large planet**. You start looking at Landfall from its clean plaza. Turn around or walk backwards past the blue survey lines, look down and hold the mouse button or X while moving the brush over red dust. Return to the marked deposit station inside Landfall and hold E to unload.

- WASD moves, Shift runs, Space jumps. Use the mouse or arrow keys to look.
- Tab opens your backpack. Drag tools and stacks between it and your hotbar, right-click a stack to take half, or drag it outside to drop it. Number keys and scrolling choose a hotbar slot. Upgrade both here.
- Each tool has its own tank. Q packs its dust into 1 kg capsules, ten to a slot, or drops the stack in your hand. F picks up capsules and packages.
- C opens Colony for advancements, research, vehicles and projects. Pause an ingredient if you need it for construction.
- Take the build hammer in hand and press B to build. Pick a card, aim at a clean spot, scroll to rotate and click or press Enter to place. R moves a building, X demolishes, T changes Mk or upgrades, middle click copies and right click goes back. Under **Layout**, use Inspect to change recipes and belt filters. For bricks, connect Landfall to a kiln with a red dust belt, then run a return belt to the hub.
- Far from Landfall, hold E at a hopper to empty every tool and your backpack. A belt carries the goods home. A storage crate takes only the tool in hand.
- Demolition packs the refunded materials and cargo. Anything that won’t fit stays in a package. Press F to take what fits, and come back after depositing.
- Y opens production stats. Select a problem to inspect the line; return to your suit when finished.
- Hold jump with Jump jets equipped. Ctrl uses Ground pound in midair and R uses Recall when those modules are fitted. Hold Shift when driving to lift the brushes.
- G scans nearby regions and shows bearings to the five biomes. M opens orbit; drag to spin the planet and scroll to zoom.
- Escape pauses and opens the menu, with display, graphics, sound and control settings. Every key can be changed there.
- Touch controls include a movement stick, drag to look, a sweep toggle and pinch to zoom in orbit.

Each planet has its own compressed IndexedDB save (version 8; versions 3–7 are upgraded). The game saves automatically, or use the menu to save and quit. Keep using the same browser profile and server address. To wipe a planet, use **Start this planet over** under Help in the menu. Saves from the game before Stage 1 are deleted when the page opens.

## Tools

| Command | What it does |
|---|---|
| `npm test` | Grid topology, biomes, masks, movement, storms, saves, equipment, progression, construction, recovery and factory flow |
| `npm run sim` | Progression timeline, unlock gaps and resource budgets |
| `npm run autopilot` | Chromium checks laps, active frame times, memory estimates, sweeping and reloads on all sizes. Options: `-- --planet=large`, `-- --shots` (contact sheets), `-- --mobile` (emulation), `-- --headed`, `-- --offline`. Reports and images go to `tools/autopilot/out/` |
| `npm run format` | Formats the code with Prettier |

Before the first autopilot run, install the test browser once:

```powershell
npx playwright install chromium
```

## Project layout

| Path | What it holds |
|---|---|
| `index.html`, `styles.css` | The page and its styles |
| `src/main.js` | Page loop, worker messages, autosaving and the `window.marsSweepers` test hook |
| `src/data/` | Planet, biome, equipment, recipes, progression, movement, weather, scenery and UI settings |
| `src/world/` | Seeded generation, Goldberg grid and shared surface math |
| `src/render/` | Camera-relative terrain, dust, sky, models, depot and orbit |
| `src/sim/` | Worker, fixed ticks, player commands, brushes and storms |
| `src/ui/` | Controls, HUD, scanner, minimap, title, pause menu, settings and sound |
| `src/save/` | Versioned IndexedDB storage and migration checks |
| `tests/` | Node unit tests |
| `tools/` | Static server, balance simulator, autopilot |
| `plan/` | Design and build plan |
| `legacy/` | The previous single-file build, kept for comparison |
