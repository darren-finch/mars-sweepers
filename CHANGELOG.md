# Changelog

## 28 December 2026

- Plan version 1 written (plan/).
- Last version before the plan copied to current-build/, with its balance simulator and test harness in current-build/tools/.
- AGENTS.md briefing added for coding agents.

## 28 December 2026 (later)

- Plan version 2: one dust layer per region with biomes, equal-size regions, start on the equator, Mars gravity, build hammer, no sell option, co-op-ready upgrade groups. Hexes are now called regions.
- Open questions 14 to 18 accepted. Added the safeguards against running out of a resource (budget rule, colony reserve, reclaimer, dust traps).
- Colony reserve removed. Biome regrowth added: if a required resource runs out, a third of that biome's finished regions regrow and Ledger tells the player.
- Added REVIEW-AND-PROMPTS.md: design summary and a prompt for each build stage.
- Robots: flat costs, fleets limited by robot docks, catchers and power. Added Dock capacity research, two abilities per colony level with suit modules, buildable transit pads, and the Web Worker simulation plan.

## 28 December 2026: Stage 0

- **New layout:** the game is split into 24 ES modules under `src/`, loaded by `src/main.js`. three.js 0.160.0 is pinned through an import map, with no build step. Styles moved to `styles.css`.
- **Same gameplay:** the code was converted with a parser, not rewritten by hand. Each name is either imported from the module that defines it or kept on `shared` (22 names that other modules reassign, 28 needed by earlier modules). The code is formatted with Prettier.
- **Data:** balance tables are in `src/data/balance.js`. World constants (`DAY`, `HALL`, `WALL`, `DOORS`) and the destructured tables are in `src/data/index.js`. Names and buried objects are in `src/data/content.js`.
- **Claude-only hooks removed:** cloud saves and hot reload. Saving uses localStorage only, as before.
- **Tools:**
  - `tools/serve.js` (`npm start`).
  - `tools/balance-sim.js` (`npm run sim`), with the same results as before: small 9.8 h, medium 31.6 h, large 69.0 h.
  - A Node Playwright autopilot (`npm run autopilot`), which can also run `current-build` for comparison.
  - Unit tests (`npm test`, 14 tests).
- **Checked:**
  - All 14 unit tests pass.
  - All three planets load and reach play with no errors.
  - All 10 autopilot checks pass on the small planet: sweeping, hex bonus, selling, buying every tool and five vehicles, driving, a full factory line, robots, simulation speed (0.5 ms a step), orbit view and saving.
- **Known gaps, left for later stages:**
  - Variable names are still the old short ones (`G`, `P`, `M`).
  - Some tuning numbers (storm timing, dust devils, tool feel) are still written inside logic files instead of `src/data/`.
  - The medium and large planets were not put through the full autopilot after its checks were fixed.

## 28 December 2026: Stage 0 restored

- **Missing modules rebuilt** from `legacy/game.js` to match the surviving Stage 0 files. The six files that were still here (`util.js`, `terrain.js`, `models.js`, `player.js`, `panels.js`, `save.js`) were left as they were.
- **Claude-only hooks stay removed.** Saving uses localStorage only.
- **Module test** now reads `export { ... }` lists, destructured exports, and multi-line imports, which the rebuilt files use.
- **Checked:**
  - All 14 unit tests pass.
  - Balance simulator: small 9.8 h, medium 31.6 h, large 69.0 h.
  - The title screen starts a game. Small, medium and large planets load. Sweeping, the shop and the orbit map work, with no console errors besides a missing favicon.
  - All 10 autopilot checks pass on all three planets. Simulation speed was 0.36 ms, 0.31 ms and 0.30 ms a step.
- **Known gaps, left for later stages:** the same as the original Stage 0 notes above. README and the autopilot still mention `current-build/`; this copy keeps the old game in `legacy/`.
