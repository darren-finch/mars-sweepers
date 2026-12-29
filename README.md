# Mars Sweepers

A first-person planet-cleaning and factory game for the browser, built with three.js. The design and the build plan are in `plan/`; coding agents start with `AGENTS.md`.

## Run the game

You need [Node.js](https://nodejs.org) 20 or newer.

```powershell
npm install
npm start
```

Then open http://localhost:8000. Any static server works too, for example `npx serve .`. The game must be served over http, not opened as a file, because it uses ES modules.

## Stage 1: surveying Mars

Choose a planet. For large, first check **Enable large planet**. You start looking at Landfall from its clean plaza. Turn around or walk backwards past the blue survey lines, look down and hold the mouse button or E while moving the brush over red dust. Return within 12 m of Landfall to unload.

- WASD moves, Shift runs, Space jumps. Use the mouse or arrow keys to look.
- 1–4 select the four free Mk.1 brushes. A ring shows the brush footprint. One pass clears the dust. Large rocks and landmarks block walking. Other dust types need later equipment.
- Q scans nearby regions and shows bearings to the five biomes. M opens orbit; drag to spin the planet and scroll to zoom.
- Escape pauses and opens the menu, with display, graphics, sound and control settings. Every key can be changed there.
- Touch controls include a movement stick, drag to look, a sweep toggle and pinch to zoom in orbit.

Each planet has its own compressed IndexedDB save (version 4; version 3 saves are upgraded). The game saves automatically, or use the menu to save and quit. Keep using the same browser profile and server address. To wipe a planet, use **Start this planet over** under Help in the menu. Saves from the game before Stage 1 are deleted when the page opens. The Stage 0 shop, factory and robots are not part of this world-only stage.

## Tools

| Command | What it does |
|---|---|
| `npm test` | Grid topology, biomes, masks, walking, storms, saves, module structure and reference balance |
| `npm run sim` | Stage 1 dust totals and brush times, followed by the Stage 0 economy for comparison. Options: `npm run sim -- small 0.6` (planet, reference efficiency) |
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
| `src/data/` | Planet, biome, brush, movement, weather, scenery and UI settings. `balance.js` is the Stage 0 simulator reference |
| `src/world/` | Seeded generation, Goldberg grid and shared surface math |
| `src/render/` | Camera-relative terrain, dust, sky, models, depot and orbit |
| `src/sim/` | Worker, fixed ticks, player commands, brushes and storms |
| `src/ui/` | Controls, HUD, scanner, minimap, title, pause menu, settings and sound |
| `src/save/` | Versioned IndexedDB storage and migration checks |
| `tests/` | Node unit tests |
| `tools/` | Static server, balance simulator, autopilot |
| `plan/` | Design and build plan |
| `legacy/` | The previous single-file build, kept for comparison |
