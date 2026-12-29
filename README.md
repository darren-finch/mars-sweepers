# Mars Sweepers

A first-person planet-cleaning and factory game for the browser, built with three.js. The design and the build plan are in `plan/`; coding agents start with `AGENTS.md`.

## Run the game

You need [Node.js](https://nodejs.org) 20 or newer.

```powershell
npm install
npm start
```

Then open http://localhost:8000. Any static server works too, for example `npx serve .`. The game must be served over http, not opened as a file, because it uses ES modules.

## Tools

| Command | What it does |
|---|---|
| `npm test` | Unit tests: balance tables, module structure, simulator pacing |
| `npm run sim` | Balance simulator. Prints how long each planet takes and when each purchase happens. Options: `npm run sim -- small 0.6` (planet, player efficiency) |
| `npm run autopilot` | Plays the real game in a headless browser on all three planets and checks the main systems. Options: `-- --planets=small`, `-- --build=current-build` (the old build, for comparison), `-- --headed` (watch it), `-- --offline` (three.js from node_modules, no other network). Screenshots and a report go to `tools/autopilot/out/` |
| `npm run format` | Formats the code with Prettier |

Before the first autopilot run, install the test browser once:

```powershell
npx playwright install chromium
```

## Project layout

| Path | What it holds |
|---|---|
| `index.html`, `styles.css` | The page and its styles |
| `src/main.js` | Entry point. Loads every module in a fixed order |
| `src/core/` | Helpers (`util.js`) and the shared state object (`shared.js`) |
| `src/data/` | Balance tables (`balance.js`), world constants (`index.js`), names and buried objects (`content.js`) |
| `src/world/` | Terrain, the dust grid and hexes, weather |
| `src/render/` | Renderer, sky, models, shop pictures, base camp, particles |
| `src/sim/` | Game state, player, robots, factory, progress, goals and the main loop |
| `src/ui/` | Input, shop, panels, messages, sound |
| `src/save/` | Saving and loading (localStorage) |
| `tests/` | Node unit tests |
| `tools/` | Static server, balance simulator, autopilot |
| `plan/` | Design and build plan |
| `current-build/` | The last single-file build, kept for comparison |
