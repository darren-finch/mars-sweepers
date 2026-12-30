# Mars Sweepers: briefing for coding agents

Read this file first, every session. It tells you what the project is, where everything lives, the rules for changing it, and how to finish each stage.

## 1. What you are building

Mars Sweepers is a first-person 3D cleaning and factory game that runs in a web browser.
The player cleans an entire round planet of Mars, region by region, across five biomes of dust. They start with a toothbrush and grow to a planet-wide factory with unlimited robots.
There is no money: everything is built from resources.

The full design is in `plan/`. It is the source of truth. If the code and the plan disagree, the plan wins, unless the owner has changed a decision (see section 9).

| Read this | When |
|---|---|
| `plan/00-overview.md` | Always, first |
| `plan/10-stages.md` | Always: it defines your current stage, its tasks and its acceptance tests |
| `plan/11-open-questions.md` | Before starting a stage. Each question has a default answer the plan assumes |
| `plan/09-technical.md` | Before writing any code: architecture, data model, performance budgets, file layout |
| `plan/02` to `plan/08` | The design detail for whatever your stage touches |
| `plan/12-capsule-controls-hud.md` | Before changing inventory, the hammer, the HUD or the backpack. Open every HUD URL in that file |
| `plan/13-finish-panels-belts.md` | Before changing finish, sweeping look, building panels, storage, the shop, the research lab, the resources monitor, the goal HUD, the build grid or belts. Open every HUD URL in that file |
| `plan/14-babylon.md` | Stage 10: Babylon.js renderer |
| `plan/15-live-site.md` | Stage 11: public website |
| `plan/16-coop.md` | Stage 12: co-op |
| `plan/17-global-servers.md` | Stage 13: OCI Always Free co-op servers with Terraform |
| `plan/18-kit-models.md` | Stage 4A: Kenney kit models, the contractor model and colony ruins |
| `plan/19-recorded-sound.md` | Stage 4B: recorded sound |
| `plan/20-coop-polish.md` | After co-op: preview ghosts, crew models, tick feel, belts, menus, chat, voice, vehicles, dust and weather |
| `plan/21-main-menu.md` | Before changing the title screen or main menu. Open every picture in that file |

## 2. Current state of the code

`current-build/` holds the last working version, made before this plan. It is a reference and a parts bin, not the final structure.

| File | What it is |
|---|---|
| `current-build/index.html` | Page, HUD, panels and all CSS. Loads three.js r160 (UMD build, global `THREE`) from `cdn.jsdelivr.net`, then `data.js`, then `game.js` |
| `current-build/data.js` | Every balance number of the old design: planets, soils, items, machines, tools, vehicles, upgrades, robots. Exposes `DATA` |
| `current-build/game.js` | The whole game in one 109 KB file of dense, very long lines, in sections marked `/* ---------- Name ---------- */` |
| `current-build/tools/balance-sim.js` | Node script that simulates a player buying upgrades and prints time to finish each planet. Run `node current-build/tools/balance-sim.js` |
| `current-build/tools/harness.py` | Playwright (Python) harness that boots the game headless and exposes `window.marsSweepers` for scripted tests |

**Sections of `game.js`:** Names and goals · State · Terrain · Dust grid · Renderer, sky, light · Model kit · Shop pictures · Base camp · Particles · Sound · Messages · Hoppers, belts, capsules · Robots · Player and vehicles · Weather · Progress · Shop · Panels · Input · Saving · Loop.

**Worth reusing:**
- The icosahedral hex lookup (`ICO`, `hexAt`, `layHexes`), which already builds a 10F²+2 Goldberg grid.
- The procedural models: tools, vehicles, machines and robots made from simple three.js shapes, in Model kit, `cars4`, `machModel` and `botModel`.
- The vehicle digging speed limit, which makes vehicles leave a clean path.
- The orbit view.
- The capsule rendering, which uses an InstancedMesh.

**Must be replaced** (see `plan/09-technical.md`):
- The cube-map dust texture. It cannot scale to the new planet sizes.
- Money and every money price.
- The single-file layout.

**Claude-specific code to remove.** The old build ran as a hosted Claude artifact and has two hooks that do nothing elsewhere:
- `window.claude.use('db')` and `use('user')` for cloud saves.
- `window.claude.hot` for keeping state across reloads.

Both are written to fail safely when missing. In the new build, use IndexedDB saves only, unless the owner asks for cloud saves.

**Testing hook:** the old build exposes `window.marsSweepers` with getters for state and functions such as `step(dt)`, `sweep`, `setup`, `state` and `choose`. Keep an equivalent debug object in the new build. Every automated test depends on it.

## 3. Glossary

| Term | Meaning |
|---|---|
| Region | One hexagonal cell of the planet's grid, 12 m across. 12 of them are pentagons. Players never see the word "hex" |
| Biome | A large patch of one kind of dust: red plains, rust fields, basalt flats, glass dunes, frost caps (at the poles) |
| Dust layer | The single 22.5 cm layer covering a region, of its biome's dust |
| Finished region | At least 99% of its dust removed; blue survey lines show. Only finished regions can be built on |
| Landfall | The starting base, on the equator in red plains |
| Colony level | Landing, Foundry, Quarry, Glassworks, Frostline. Each one unlocks one new kind of dust |
| Mk.1 to Mk.5 | Technology generation, equal to dust tier. A Mk.N item can sweep dust tiers 1 to N |
| Colony project | The three-phase delivery that raises the colony level |
| Advancement | A smaller delivery that unlocks one thing within a level |
| Research | Small speed and efficiency upgrades, capped per colony level |
| Hub | Colony base storage: unlimited per resource, one inventory shared across all hubs |
| Salvage | Resource earned by finishing regions |
| Catcher hopper | Hopper Mk.3 or above. Catches capsules fired by Mother Mops, Orbital sweepers and launchers |
| Job | One timed thing a robot is doing: drive, sweep, unload or refit. Near and far robots use the same jobs |
| Crew | The Crumbs that belong to one robot dock |
| Ledger | The depot's contract computer. The voice of memos, goals and the tutorial |
| Robot dock | Home for Crumb robots: slots, buffer, power, an output. Fleet size is limited by docks, not price |
| Ability | A level's signature tool or suit module, such as Dust tether or Ground pound |
| Suit module | An ability slotted into the suit. 1 slot at Foundry, +1 per later level |
| Transit pad | Player fast travel between pads: colony pads and, from Glassworks, buildable ones |

## 4. Rules

### Architecture
- **Simulation in a Web Worker.** World state, robots, factory, power and progression run in a worker; the main thread renders and sends commands. JavaScript only; use WebAssembly (Rust) only for a hot spot that profiling proves needs it. See `plan/09-technical.md`. From Stage 12, co-op worlds run that same simulation on a dedicated Node server.
- **No build step.** Plain ES modules loaded by the browser, using the folder layout in `plan/09-technical.md`.
- **three.js** is pinned to an exact version through an import map, and only upgraded on purpose. Stage 10 replaces it with pinned, self-hosted `@babylonjs/core`.
- **Every tunable number** lives in `src/data/`: prices, rates, recipes, research, projects, achievements and planet sizes. No balance numbers in logic files. This is what makes Stage 9 balancing possible.
- **Deterministic simulation:** same save and same inputs give the same result. Use a seeded random generator for world generation and simulation, never `Math.random()` there. Visual effects can use `Math.random()`.
- **No dead ends.** A player must never be able to lock themselves out of progress by using up a resource. Keep the budget rule test passing (see "Never running out" in `plan/06-factory.md`).
- **No per-region objects.** Region state lives in typed arrays. Never create a JavaScript object or engine object per region. There are up to 676,002 of them.
- **Built for co-op:** players live in a list, every change goes through a command, ids are stable, and upgrades follow the shared and personal groups. See `plan/09-technical.md`, `plan/03-progression.md` and, from Stage 12, `plan/16-coop.md`.
- **Readable code.** Normal line lengths, named functions, short comments that say why. Do not imitate the dense style of `current-build/game.js`.

### Performance budgets

These are acceptance tests, not goals:
- **Frame rate:** 60 fps desktop, 30 fps phone.
- **Simulation:** at most 4 ms per frame.
- **Memory:** at most 500 MB on the large planet.
- **Robots:** 2,000 without slowdown.
- **Loading:** a large save opens in at most 3 s.

### Saves
- **Format:** every save has a version number. Version 15 clears unpaid building and belt plans. Version 14 adds achievements. Version 13 adds restored bases, satellites, memos and the ending. Version 12 adds power and launcher links. Version 11 adds robots. Version 10 migrates version 9 belts to exterior hub ports and adds open belts and discoveries. Version 9 rebuilt every region id, so only saves older than 9 are deleted when the game opens.
- **No breaking changes** to the save format after Stage 1 without a migration in `src/save/migrate.js` and a test for it.
- **Storage:** IndexedDB, compressed with the browser's `CompressionStream`. Each world has its own save. Autosave every 5 minutes overwrites that world's current save. From Stage 12, co-op worlds save on the dedicated server, using the same versioned format.

### Game content
- **The player is a human contractor, never a robot.** A lone cleaning robot on an abandoned planet is the premise of a well-known film.
- **Nothing from Moon Sweepers:** do not use its names or wording, including R.O.N.I., J.O.O.N.A.S., Capsule Catcher, Upgrade Matrix, Building Tool, Lunar Surface Department and LSD. Use this project's names from the plan.
- **No real brands, companies or people** anywhere in the game.
- **Source asset packs** live in `assets/`, which Git ignores. Never commit or publish them, and never load them from the game. Import chosen parts into `media/` with the scripts in `tools/`. From Stage 4 on, look in the packs first for any new model or sound; if nothing fits, make the model with a Blender script in `tools/models/` in the same style. Do not use the Sonniss sounds with any AI audio tool; their licence forbids it.
- **Tone:** dry comedy (Ledger, the contract, the toothbrush) over a quiet mystery (the buried colony). See `plan/01-lore.md`.

### Interface and look

Keep the current build's look:

| Element | Value |
|---|---|
| Fonts | Barlow Condensed (headings, big numbers) and Barlow (text), from Google Fonts |
| Ink | `#2b1216` |
| Blue accent | `#0b6fc4` |
| Sky accent | `#7cc8ff` |
| Rust | `#b4481f` |
| White | `#f4efe9` |

- Panels are white cards with a rust header. The HUD is white text on translucent ink.
- Labels are in sentence case, written in plain words a player understands, with no developer jargon. HUD goals and look-at lines are short sentences. Control hints show a keycap icon for the bound key.
- Buttons are at least 44 px tall. Everything must work by mouse and keyboard and on a phone touch screen.
- Respect `prefers-reduced-motion`.
- Keep the current 3D look in every stage: lighting, sky, ground colours, Landfall depot, and the procedural models in `src/render/`. Enrich models and textures as you go, matching the established materials, markings and level of detail. Do not replace those models with simpler stand-ins. Stage 4 may rebuild a model with kit or Blender parts when a side-by-side picture shows it is better.
- Dust meets cleanly at region edges, including pentagons. Biome colours blend across neighbouring regions. Hard hex colour steps are a fail.

## 5. How to work through a stage

1. Read `plan/10-stages.md` for your stage, then the plan documents it touches.
2. Check `plan/11-open-questions.md` for questions marked as needed by your stage. If the owner has not answered, use the suggested default and say so in your summary.
3. Write or extend tests first where the stage has testable rules (region math, factory flow, power, saves).
4. Build the stage in small, working steps. The game must load and run after every step.
5. Run the full test suite, the autopilot and the balance simulator.
6. Check every "Done when" item in `plan/10-stages.md`. A stage is not done until all of them pass.
7. Update `CHANGELOG.md` with what changed, what was tested and anything left over.
8. Commit each stage, and each major feature within or between stages, as soon as it works and its tests pass. Don't start the next one on top of uncommitted work.
9. Stop and report to the owner before starting the next stage.

## 6. Testing

| Tool | Purpose | Notes |
|---|---|---|
| `tests/` | Unit tests for region math, biomes, factory, power, saves | Runs in Node or a test page; created in Stage 0 |
| `tools/autopilot` | Plays the real game headless, measures lap times, sweep rates and frame time | Port `current-build/tools/harness.py`, or rewrite with Playwright for Node |
| `tools/balance-sim.js` | Simulates a whole game per planet and reports the unlock timeline, the longest gap between unlocks and the total time | Port and extend `current-build/tools/balance-sim.js` for the new design |
| `npm run look` | Photographs every building and the main places from fixed spots, to compare art before and after | Use `-- --tag=name` and `-- --only=gallery,factory` |
| `npm run coop-check` | Plays co-op in four Chrome windows with a slow network and a server restart | Run it after changing the simulation, the snapshot, the server or `src/net/` |
| `npm run listen` | Plays the game in Chrome and measures the loudness of each moment | Run it after changing any sound. It cannot judge how something sounds; `tools/audition.html` lets the owner do that |
| Local server | Run the game from files | Any static server, for example `npx serve .` or `python -m http.server 8000`, then open `http://localhost:8000` |

- **The owner works on Windows.** Scripts and commands must work in PowerShell. Use Node for scripts, not Bash-only shell tricks.
- **Pacing targets** (from `plan/03-progression.md`): small 10 h, medium 30–40 h, large 60–90 h for a decent factory. A very efficient factory should be up to 40% faster.
- **No-grind rule:** the next unlock is never more than 10, 15 or 20 minutes away on small, medium or large.

## 7. Stage notes

These are pitfalls the plan does not spell out.

- **Stage 0:** port the current build into the new folder layout with no change in behaviour, so later stages start from working code. Keep `current-build/` untouched as the reference.
- **Stage 1 rendering:**
  - **Precision:** draw relative to the camera; the large planet is 2.6 km in radius.
  - **Near dust** is a 22.5 cm layer that meets cleanly at region edges, including pentagons. Far regions are a shader reading a per-region data texture, with biome colours blended across neighbours.
  - **Look:** keep the Stage 0 lighting, sky, depot and models. Check Landfall, the starting tools, nearby dust, a pentagon, a biome edge and the orbit view in the browser on all three planets.
  - **Gravity** is true Mars gravity, 3.71 m/s².
  - **Prove performance early:** build the large planet first and test frame rates. Performance work still has to meet the look rules.
- **Stage 1 lap test:** the autopilot walks a great circle through both poles at 4.5 m/s. The result must be 15, 30 or 60 minutes, within 5%.
- **Stage 2:** remove money completely, including from the HUD, the data, saves and messages.
- **Stage 3:** belts carry amounts per segment, not one object per item. Draw individual capsules only near the camera.
- **Stage 4:** improve what exists; add no gameplay. Repaint every kit part, keep orange for inputs and blue for outputs, and keep the current 60° belts. Stop for the owner's approval of the contractor, the sample machine and the main sounds.
- **Stage 5:** near and far robots run the same timed jobs in `src/sim/robots.js`. Keep the test that the two agree within 10%.
- **Stage 6:** sunlight depends on each panel's position on the planet, so one side is always at night.
- **Stage 9:** balance only by changing `src/data/`. If a number cannot be tuned there, move it there first.
- **Co-op came early.** Stages 12 and 13 were built on 29 December 2026, before Stage 5, at the owner's request. Every later stage must keep co-op working: put new state in the world, colony or player it belongs to, add new commands to the list in `server/room.js`, send what the screen needs through `src/sim/snapshot.js`, and run `npm run coop-check`. Raise `PROTOCOL` in `src/net/protocol.js` when an old page could misread the server.
- **Stages 10 and 11:** start only after Stage 9. Keep each stage separate. Stage 10 swaps the renderer and keeps the look. Stage 11 publishes the static game. Use the defaults in `plan/11-open-questions.md` unless the owner has answered.

## 8. Definition of done for any change

- The game loads with no console errors on all three planet sizes.
- All tests pass, and the autopilot runs.
- Performance budgets still pass on the large planet.
- Existing saves still load (from Stage 1 onward).
- New player-facing text follows the tone and wording rules.
- `CHANGELOG.md` is updated.

## 9. Decisions log

When the owner changes a design decision, record it here and update the matching plan document in the same change.

| Date | Decision | Plan files updated |
|---|---|---|
| 28 Dec 2026 | Plan version 1 written | All |
| 28 Dec 2026 | Flat robot costs with fleets limited by robot docks, catchers and power; Dock capacity research; two abilities per colony level with suit modules; buildable transit pads; simulation in a Web Worker | 00, 03, 04, 05, 06, 09, 10, 11 |
| 28 Dec 2026 | Colony reserve removed. Biome regrowth added as the guarantee against running out | 02, 06, 10, 11 |
| 28 Dec 2026 | Open questions 14 to 18 accepted as suggested. Added safeguards against running out of a resource: budget rule, colony reserve, reclaimer, dust traps | 03, 06, 07, 10, 11 |
| 28 Dec 2026 | Plan version 2: one dust layer with biomes, equal-size regions ("regions", not "hexes"), start on the equator in red plains, Mars gravity, build hammer, no sell option, long robot firing ranges, upgrade groups ready for co-op | All plan files |
| 28 Dec 2026 | Stage 1 keeps the current art style. Dust meets with no gaps at region edges. Biome colours blend across neighbours. Landfall and the Mk.1 tools reuse the current models, with a little extra detail if needed | 02, 09, 10, REVIEW-AND-PROMPTS, AGENTS |
| 29 Dec 2026 | Dust clears with smooth, rounded edges (72 × 72 masks). Regions with large rocks hold dust around the rock. Orbit has relief, rocks and landmarks, and dragging moves the ground with the pointer. Escape is the only menu key and opens a pause menu with display, graphics, sound and control settings. Saves from before Stage 1 are deleted | 02, 09, 10, REVIEW-AND-PROMPTS, AGENTS |
| 29 Dec 2026 | Mk.1 brushes clear the full dust height in one pass. A ring shows the brush footprint. Large boulders and large props block walking | 02, 03, 04 |
| 29 Dec 2026 | Keep the Stage 1 art direction throughout all future stages; add compatible detail to models and textures as equipment and scenery expand | 09, REVIEW-AND-PROMPTS, AGENTS |
| 29 Dec 2026 | First-person hammer and 3D ghosts replace the overhead planner. Separate personal inventory, upgradable backpack and assignable tool slots. Hold E at a station to unload; demolition refunds go to the backpack, then persistent packages. Moving conveyor treads carry recognizable goods. | 03, 04, 06, 09, 10 |
| 29 Dec 2026 | The build hammer is an ordinary hotbar tool and B enters build mode with it in hand. Tab opens a slot-grid backpack. Every cleaning tool has its own tank, shown on the HUD and hotbar only. Q packs dust into 1 kg capsules, 10 to a slot, and F picks things up. Capsules reach the hub by hand. A hopper empties every tool and the backpack, and a belt carries the goods home. The HUD and Build window follow the Moon Sweepers layout in Mars colours. Scan moves to G and Ground pound to V. Replaces the inventory and key choices in the row above | 03, 04, 06, 09, 10, 12 |
| 29 Dec 2026 | The packager is removed. A hub or a hopper empties every tool tank and everything stacked in the hotbar and backpack. A storage crate still takes only the tool in hand. Saved packagers become hoppers | 00, 03, 04, 06, 09, 10 |
| 29 Dec 2026 | Ground pound uses Ctrl. Either Ctrl key works. V is free on foot | 12, 13 |
| 29 Dec 2026 | Regions average 12 m across. Building snaps to a 1 m hex grid. Belts use gantries at 1 m, 2 m, 3 m and 4 m, with ramp towers. Machines have stacked input slots, one per ingredient. Factory footprints are whole metres | 00, 01, 02, 06, 09, 10, 11, 13, AGENTS |
| 29 Dec 2026 | The shop and research lab are separate stations. The shop sells tools, suit modules and vehicles, takes tools back, and parks or recalls vehicles without stacking them. The lab holds colony projects, advancements and research, minus kit purchases. A resources monitor in the shop shows hub stock and production | 00, 01, 03, 04, 06, 09, 10, 12, 13 |
| 29 Dec 2026 | HUD text is written as sentences, and control hints use keycap icons. C no longer opens upgrades; the player returns to the shop or research lab. A remote resource monitor costs 50 kg of red dust on Landing and shows hub stock and production rates. Milestones play distinct visual and audio feedback when achieved and when received | 00, 01, 03, 04, 06, 08, 10, 12, 13, AGENTS |
| 29 Dec 2026 | Every goal on the HUD and in the progression trees shows current progress toward that goal | 03, 08, 10, 12, 13, AGENTS |
| 29 Dec 2026 | The remote resource monitor is a hotbar tool like the build hammer. With it in hand, right click opens hub stock and production rates. Y no longer opens production | 00, 01, 04, 06, 10, 12, 13, AGENTS |
| 29 Dec 2026 | Milestone feedback plays when a goal is achieved, and again when a new priority milestone or advancement is assigned to the player or colony | 08, 10, 13, AGENTS |
| 29 Dec 2026 | Built plan 13. Details settled while building: a goal is kept until it is finished or something more important opens, so the HUD never flips between goals; gifts to take and modules to fit come first; backpack and hotbar slots can only be bought at Landfall; tools cannot be sent to the shop rack from the field; belts are priced for every 12 m; the research lab stands outside the north door and the vehicle pads outside the west door | 13 |
| 29 Dec 2026 | The colony project is a large progress bar at the top middle of the screen. A colony level-up plays a celebration sound and rains confetti around the player. Colony project phases use the normal advancement sounds | 03, 10, 12, 13, AGENTS |
| 29 Dec 2026 | With the hammer in hand, right click opens the blueprints. R is Move/Rotate: the building follows the cursor and the scroll wheel turns it. New placements also rotate with the wheel. The wheel still cycles hotbar slots when the hammer is idle | 06, 12, 13, AGENTS |
| 29 Dec 2026 | Six exterior Landfall belt deposits, distinct in/out ports, free-standing belts and direct joins, junctions placed on existing runs. Keep the 1 m grid and indoor hand chute. Escape returns to mouse look from blueprints. Belt start cue, distinct working noises and quiet space music with a separate slider. | 06, 09, 12, 13 |
| 29 Dec 2026 | Restore the coffee, bunk and globe at Landfall. Toggle region progress on the rotatable globe. Discover 20/40/80 unique objects and chase local weather specific to each biome alongside crossing storms. | 01, 02, 03, 07, 08, 09, 10 |
| 29 Dec 2026 | Splitters and mergers use every free port. The title screen lists as many worlds as the player wants, each with its own size and one overwritten save. Creative worlds unlock every tool, vehicle, building and research line. Autosave every 5 minutes. Hub outputs have no stacked slots. Orange is always input and blue is always output. | 06, 09, 13, AGENTS |
| 29 Dec 2026 | Belt cargo is the goods actually on each metre. Nearby loads travel with that cargo. A splitter or merger waits until a load reaches it, then a splitter sends each load to the next open output. | 06, 09, AGENTS |
| 29 Dec 2026 | After Stage 8, four further stages are planned: Babylon.js renderer, live website, co-op for up to 4 players, and up to 8 regional servers. Suggested defaults are in open questions 24 to 33 until the owner answers | 00, 03, 09, 10, 11, 14, 15, 16, 17, REVIEW-AND-PROMPTS, AGENTS |
| 29 Dec 2026 | Stages 9 to 11 defaults accepted, except co-op uses Supabase email accounts. Pause does not stop a co-op world. Single player needs no account. Questions 32 and 33 stay open: suggested VM host is Vultr; suggested rule is that a world stays in the region that created it | 00, 10, 11, 16, 17, REVIEW-AND-PROMPTS, AGENTS |
| 29 Dec 2026 | Co-op servers start on OCI Always Free, created with Terraform. First live setup is one home-region A1 machine with two Node processes. More processes, machines or OCI regions can be added later with the same module. Question 33 stays open | 00, 10, 11, 17, REVIEW-AND-PROMPTS, AGENTS |
| 29 Dec 2026 | Kit models (Stage 9A) and recorded sound (Stage 9B) are planned between Babylon.js and co-op, from two Kenney kits and the Sonniss bundle the owner added. The source folders are ignored by Git. Suggested defaults are in open questions 34 to 37 until the owner answers | 00, 09, 10, 11, 14, 15, 16, 18, 19, REVIEW-AND-PROMPTS, AGENTS |
| 29 Dec 2026 | Models and sound become Stage 4, before robots, so everything already in the game looks and sounds good first. Later stages move up by one: robots 5, power 6, colonies 7, achievements 8, balance 9, Babylon.js 10, live site 11, co-op 12, OCI servers 13. Rows above this one use the old numbers. Source packs live in `assets/` (ignored); imported parts live in `media/` (committed). Later stages use the packs first for new models and sounds | 00, 03, 09, 10, 11, 14 to 19, REVIEW-AND-PROMPTS, AGENTS |
| 29 Dec 2026 | The owner approved the contractor and asked for the rest of Stage 4 to continue without stopping for each approval | 18, 19 |
| 29 Dec 2026 | The owner asked for co-op on servers as soon as possible, so Stages 12 and 13 were built before Stage 5. For now the OCI machine also serves the website, which needs no Cloudflare account. It pulls `main` from the public GitHub repo every minute, so a push is a deploy | 10, 15, 16, 17, AGENTS |
| 29 Dec 2026 | Built Stage 5. Every robot is a timed job, near or far, so there are no per-sector crews. Up to six robots refit at once. Robots that fire capsules keep ten and then stop when no hopper has room, and crawl at 10% with no hopper in range. Robots are bought on a Robots tab in the shop | 05, 09, AGENTS |
| 29 Dec 2026 | Built Stage 6. Details settled while building: Mk.1 kilns and docks need no power; the Mk.2 solar panel and the Mk.4 and Mk.5 solar array are separate buildings; a grid with any source never falls below 10%; launchers are linked from their panel or with the hammer; older factories get free solar plans and parts when they load | 06, 09 |
| 29 Dec 2026 | Built Stage 7. Details settled while building: a base is restored by an advancement that opens once its middle region is clean and is paid for at its controls; Orbital strike clears the marked region and two rings around it; satellites launch themselves; the rocket works stands within 130 m of the Vault; Founding Day needs the Vault online as well as every region clean; Recall reaches any base or pad; J opens colony records | 01, 03, 04, 05, 06, 09 |
| 29 Dec 2026 | Stage 8 details settled while building: Steady Stream and Firehose need 100/250/600 and 1,000/2,500/5,000 kg/s on small, medium and large, because belts and hub ports do not grow with the planet; "Ahead of Schedule" is the only one that can be missed; State of the Art needs at least ten robots; a personal achievement pays the colony its salvage only the first time; the goal card's three achievements are hidden on phones | 03, 08, 09, AGENTS |
| 29 Dec 2026 | After co-op play: invite, crew, kick and ban live on a Co-op pause page. Join and leave go in chat. Co-op has text and voice chat, with no censoring. Vehicles steer and show a speedometer. Belts clear ramp and bridge posts, show a first-metre preview, can be laid from either end, and accept a through-building dropped onto a run. Detail is in plan 20 | 04, 06, 13, 16, 20, AGENTS |
| 30 Dec 2026 | A building or belt can be placed only when the hub already has the materials. The hammer still shows a preview while aiming. Older saves pay unpaid plans the hub can afford and remove the rest | 06, 09, 10, 20, AGENTS |
| 30 Dec 2026 | Main menu rebuild keeps today’s globe as the background. Enable large planet is removed; Large is a normal size choice. Detail is in plan 21 | 21, AGENTS |
| 30 Dec 2026 | Built plan 21. Home lists Play, New world, Multiplayer, Settings and Quit. Inner pages use the same big square menu rows and rust highlight. Title Settings is a panel page. Pause in a world stays the card | 09, 16, 20, 21, AGENTS |

## 10. Starting prompts

Detailed prompts for every stage are in `REVIEW-AND-PROMPTS.md`. The short versions below also work.

**Stage 0**
> Read AGENTS.md, then plan/00-overview.md, plan/09-technical.md and the Stage 0 section of plan/10-stages.md. Set up the project structure and port current-build into it with no behaviour change. Set up the tests folder, the autopilot and the balance simulator. Stop when every "Done when" item for Stage 0 passes and report back.

**Any later stage (replace N)**
> Read AGENTS.md, then plan/00-overview.md, the Stage N section of plan/10-stages.md, and every plan document it refers to. Check plan/11-open-questions.md for questions needed by Stage N and use the suggested defaults unless the decisions log in AGENTS.md says otherwise. Implement Stage N in small working steps, keep the performance budgets and save rules, and update CHANGELOG.md. Stop when every "Done when" item passes and report what you tested.

**Balance check (any time)**
> Read AGENTS.md and plan/03-progression.md. Run tools/balance-sim.js for all three planets and report total time, time per colony level and the longest gap between unlocks against the targets. Suggest changes to src/data only.

**Stages 10 to 13**
> Read AGENTS.md, then plan/00-overview.md, the Stage N section of plan/10-stages.md, and plan/14, 15, 16 or 17 for that stage. Questions 24 to 32 are answered. For Stage 13, check question 33 and use the suggested default unless the owner has answered. Stop when every "Done when" item passes and report what you tested. Do not start the next of these stages in the same run.

**Stage 4 (models, then sound)**
> Read AGENTS.md, then plan/00-overview.md, the Stage 4A or 4B section of plan/10-stages.md, and plan/18-kit-models.md or plan/19-recorded-sound.md. Check questions 34 to 38 and use the suggested defaults unless the owner has answered. Stop for owner approval where the plan says so. Stop when every "Done when" item passes and report what you tested. Do not start the next stage in the same run.
