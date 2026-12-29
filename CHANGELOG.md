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

## 28 December 2026: Stage 1 prompt rewritten

- The Stage 1 prompt, and the matching notes in `plan/02-world.md`, `plan/09-technical.md`, `plan/10-stages.md` and `AGENTS.md`, now require the current art style.
- Dust must meet cleanly at region edges, including pentagons. Separate slabs are allowed only if the seams stay closed.
- Biome colours must blend across neighbouring regions. Hard hex colour steps are a fail.
- Landfall and the four Mk.1 brush tools reuse the current models, with a little extra detail if needed.
- Stage 1 is not done until a browser check on all three planets confirms Landfall, the starting tools, nearby dust, a pentagon, a biome edge and the orbit view.

## 29 December 2026: Stage 1 — the new world

- Replaced the Stage 0 runtime with a fixed-tick simulation worker, command interface, typed region arrays and a seeded world generator. The three grids contain 39,692, 158,762 and 635,042 regions, with 12 pentagons each. Added five biomes, sector scenery, the clean Landfall plaza, buried sites, survey monuments, the weather station and the crashed drop. `legacy/` remains untouched.
- Kept the depot, brush models, sky and lighting. Added camera-relative terrain, shared corners, a blended regional texture for orbit, 22.5 cm dust and 24 × 24 brush masks. Sweeping finishes at 95% with a chime and survey lines. Added Mars gravity, day/night, drifting storms, the scanner, minimap and orbit controls.
- Four Mk.1 brushes are free for this stage. Only red dust can be removed. Tanks unload near Landfall. The economy, higher-tier tools, factory and robots belong to later stages.
- Saves now use gzip-compressed version 3 IndexedDB records with world, colony and separate player parts. Each size has its own slot. Old saves trigger a notice and remain untouched.
- `npm test`: 29 passed, including all-size topology and biome checks, exact brush-cell walking heights, deterministic storm replay, mask eviction and save restoration. `npm run sim` reports starting dust totals and brush contact times; the previous economy is labelled as a reference only.
- `npm run autopilot -- --shots`: all three desktop runs passed in Chrome 159 at 1280 × 720 on an RTX 4070 SUPER, with no console errors. The accelerated walking test crossed both poles in 15.01, 30.00 and 59.99 minutes. During walking, scanning and sweeping, mean frame intervals were 4.17 ms for each size (p95 4.30, 4.30 and 4.20 ms). Maximum sampled simulation time was 0.20 ms. Estimated page + worker heaps and backing storage were 65.1, 85.2 and 81.2 MB, excluding native and GPU allocations. Large saved in 19 ms and reopened in 432 ms; swept masks matched byte for byte.
- Reviewed all three desktop contact sheets: the depot and four tools retained their detail, pentagon ground met cleanly, and biome edges blended in first person and orbit. Corrected speckling on exposed dust walls. Screenshots and JSON reports are generated in `tools/autopilot/out/`.
- `npm run autopilot -- --mobile --shots --offline` passed all sizes in Chrome touch emulation. Also checked live CDN boot, touch navigation, scanner bearings, old-contract notice and save-and-quit. Physical phone performance remains unverified.

## 29 December 2026: Stage 1 — smoother dust, a livelier orbit and a pause menu

- **Dust:** brushes leave smooth, rounded marks with soft banks. Masks grew from 24 × 24 to 72 × 72 cells, and the dust near the player is one continuous surface instead of a slab per region.
- **Large rocks:** their regions now hold dust around the rock. Before, those regions started bare and counted as finished. Dust under the rock is not counted.
- **Orbit:** added relief, craters, about 1,100 oversized rocks at their real places, Landfall, the buried colonies, the supply drop, weather station and survey monuments, with shadows. Dragging now moves the ground with the pointer.
- **Pause menu:** Escape pauses the game and opens Display, Graphics, Sound, Controls and Help. Keys can be changed. P no longer does anything. Switching windows also pauses. Added brush, wind and finish sounds with volume controls.
- **Saves:** leftovers from the game before Stage 1 are deleted when the page opens. Save version 4 upgrades version 3 saves. "Start this planet over" is under Help.
- **Fixed:** a pointer capture error when clicking to take the mouse.
- **Checked:**
  - 33 unit tests pass.
  - The autopilot passes on all three planets, on desktop and in touch emulation, with new checks for Escape, P and the orbit drag direction. Laps were 15.01, 30.00 and 59.99 minutes.
  - On an RTX 4070 SUPER at 1280 × 720, mean frame time was 4.17 ms on every size and simulation time peaked at 0.60 ms. Large used about 129 MB (page and worker, without GPU memory) and reopened in 0.62 s.
- **Left over:** large rocks can still be walked through. Performance on a physical phone is unverified.

## 29 December 2026: Stage 1 — full-height sweeping, brush ring and solid props

- **Sweeping:** every Mk.1 brush clears the full dust height in one pass. Walking or running no longer leaves a thin film. Width and tank size still differ between brushes.
- **Brush ring:** a circle on the ground shows where the current brush will clean.
- **Collision:** large boulders, colony buildings, survey monuments, the weather station and the supply drop stop the player. Small rocks can still be walked through.
- **Ledger:** the opening hint stays until you have collected red dust. After that it asks you to keep sweeping.
- **Checked:** 35 unit tests, including a full-height pass at a run and walking into a large rock. The autopilot passed on small, medium and large. In the browser, the brush ring showed on the dust, a second pass over the same spot collected nothing, and medium and large loaded with no console errors.
- **Left over:** performance on a physical phone is unverified. Brush-speed research will need a new effect for Mk.1 brushes when Stage 2 adds it.
