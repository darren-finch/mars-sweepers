# Mars Sweepers: design summary and stage prompts

28 December 2026, with Stages 10 to 13 added on 29 December 2026. A one-page review of the major design changes, then a ready-to-paste prompt for each build stage. Full detail is in `plan/`.

## Design summary

### Goal and story
- **The end condition** is every region on Mars cleaned.
- **The player** is Red Planet Sanitation's last contractor. Earth has gone silent, and the contract says the colony site, which is the whole planet, must be clean before the sleeping colonists can be woken.
- **Four colony bases:**
  - Landfall, the start, on the equator in red plains.
  - Westgate, buried in basalt flats, 90° west.
  - Eastreach, buried in glass dunes, 90° east.
  - The Vault, under the south frost cap.
- **Ledger,** the cheerful contract computer, voices goals and milestones.
- **The player is a human,** never a robot.

### World
- **Planet sizes:** small, medium and large take 15, 30 and 60 minutes to walk around. Their radii are 645 m, 1,289 m and 2,578 m.
- **Regions** are the planet's hexagonal cells, always called "regions" in the game. They are 12 m across on every planet: 42,252, 169,002 and 676,002 of them.
- **Dust:** each region holds one dust layer, 22.5 cm deep (1/8 of the player's height), of one kind. A region is finished at 99% clean.
- **Biomes:**

  | Biome | Dust | Share |
  |---|---|---|
  | Red plains | Red dust | 30% |
  | Rust fields | Iron sand | 22% |
  | Basalt flats | Basalt grit | 19% |
  | Glass dunes | Glass sand | 15% |
  | Frost caps | Deep frost, at both poles | 14% |

  Each biome has its own scenery. Distance rules keep iron, basalt and glass close to Landfall.
- **Gravity** is true Mars gravity, so steps never block movement.
- **Day, night and storms:** a 12-minute sol, with a real day side and night side. Storms add drift to unfinished regions only.

### Progression
- **No money and no selling.** Everything costs resources, and the hub stores an unlimited amount of each.
- **Five colony levels,** one per dust: Landing, Foundry, Quarry, Glassworks, Frostline.
- **Mk tiers:** every tool, vehicle, robot and building comes in Mk.1 to Mk.5, matching the dust tier. A Mk.N item can only handle dust up to tier N.
- **Three sizes of step:**
  - Colony projects in three phases each.
  - 59 advancements that unlock specific things. Tools, vehicles and suit modules are bought in the shop; the research lab keeps colony projects, advancements and research. Both open only at the hub. A handheld resource monitor tool can show stock and production from the field. Right click with it in hand opens the GUI.
  - Research, always available, for speed and efficiency.
- **100 achievements.**
- **No-grind rules:** the next unlock is never more than 10, 15 or 20 minutes away on small, medium or large.
- **Pacing targets:** about 10 h, 35 h and 75 h for a decent factory. Efficient players can be up to 40% faster.

### Tools and vehicles
- **Tools:** 20 core tools, in five families of four: brushes, magnets, breakers, sonics, thermals. Each dust needs its own family.
- **Special tools:** the build hammer (bought first; it builds anything), leaf blower, vacuum bomb and survey scanner.
- **Abilities:** each colony level brings two abilities that each remove a chore.

  | Level | Abilities |
  |---|---|
  | Landing | Leaf blower, build hammer |
  | Foundry | Dust tether (drains your tank into a nearby hopper), jump jets |
  | Quarry | Ground pound (clears a whole region), tidy drone (finishes the last crumbs) |
  | Glassworks | Sonic pulse (clears a 15 m cone), recall (teleport to a hub or pad) |
  | Frostline | Heat aura (clears dust as you move), orbital strike |

  Some abilities are tools you hold. The rest are suit modules: you get 1 slot at Foundry and 1 more each level after, so you choose 4 of the 6 modules.
- **Ten vehicles,** from the Scuttle ride-on to the Titan harvester, all upgradable through the Mk tiers.

### Robots
- **No limit on numbers, flat prices, no upkeep.** Fleet size is limited only by logistics.
- **Crumb:** many small robots. Each needs a slot in a robot dock.
  - Docks have 8 slots at Mk.1, up to 24 at Mk.5, plus Dock capacity research.
  - A dock needs power and an output belt or launcher.
  - Its Crumbs work within about 300 m of it.
- **Mother Mop:** fires capsules at catcher hoppers up to 500 m away.
- **Orbital sweeper:** powered by satellites. Only a few are needed, it fires up to 2 km, and it is only available at Frostline.
- **Upgrades:** robots only get a new Mk after the colony reaches it. Each robot then drives to a hub to be refitted on its own.
- **No cheesing:** more robots always means more docks, catchers, power and belts, so a bigger factory supports a bigger fleet.

### Factory, power and transport
- **Building:** only on finished regions. Belts and pylons can cross dirty regions on stilts, and removing anything refunds 100%.
- **Logistics:**
  - Belts Mk.1 to Mk.5, each with a capacity.
  - Splitters, mergers, filter splitters and priority splitters.
  - Belt bridges, unloaders, crates and silos.
- **Machines:** 12 of them, with ratio-based recipes from bricks to satellites. A production stats screen shows bottlenecks.
- **Power:** solar output follows each panel's own sunlight. Batteries, pylons and planet-spanning transmission towers. Overloaded grids slow down rather than stop.
- **Transport:**
  - Capsule launchers, from 300 m range to anywhere on the planet.
  - Transit pads: fast travel for the player only. Each colony base gets one when it comes online, and you can build your own from Glassworks.

### Never running out
- **Budget rule:** everything required to finish the game uses at most 35% of each dust, tested by the simulator.
- **Biome regrowth:** if a required resource still runs out, a third of all finished regions of that biome type, planet-wide, regrow, and Ledger tells the player. Other biome types are never touched.
- **Optional extras:** the reclaimer and dust traps.

### Ready for co-op later
- Co-op is built in Stages 12 and 13, after the single-player game is finished.
- **Upgrade groups:**
  - Colony items and all research: shared.
  - Tools, the hammer and suit upgrades: personal, paid from the shared hub.
- **Code rules:** players are a list, every change is a command, and every object has a permanent ID.
- **Stage 4** improves the models and sound already in the game, before robots are added. Every later stage uses the same asset packs.
- **After Stage 9:** Stage 10 moves the renderer to Babylon.js, Stage 11 publishes the game, Stage 12 adds co-op, Stage 13 puts co-op on OCI Always Free with Terraform and leaves room to add more servers.

### Technology
- **No full WebAssembly rewrite.** The game is JavaScript, with the simulation running in a background thread (a Web Worker) so drawing stays smooth.
- **WebAssembly only where needed:** Rust-to-WebAssembly is used only for a hot spot that measurements prove needs it, such as pathfinding or far-away robot crews.

## Stage prompts

Paste one prompt per stage. Each assumes the agent can read `AGENTS.md` and `plan/`. Review the result and the agent's report before moving to the next stage.

### Stage 0: setup

```
Read AGENTS.md, then plan/00-overview.md, plan/09-technical.md and the Stage 0 section of plan/10-stages.md.

Set up the project in this folder:
1. Create the folder layout from plan/09-technical.md (index.html, styles.css, src/ with data, world, render, sim, ui, save; tools/; tests/). Use plain ES modules with an import map that pins three.js 0.160.0. No build step.
2. Port current-build/ into this layout with no change in behaviour. Split game.js into modules by its sections, move every balance number from data.js and game.js into src/data/, and rewrite the dense code into readable functions. Remove the Claude-only hooks (window.claude.use and window.claude.hot); keep localStorage saving for now.
3. Keep a window.marsSweepers debug object with the same features as before.
4. Port current-build/tools/balance-sim.js to tools/balance-sim.js and current-build/tools/harness.py to a Node Playwright autopilot in tools/autopilot/. Add a tests/ runner and an npm script for each (npm test, npm run sim, npm run autopilot). Everything must work in PowerShell on Windows.
5. Add a README with how to run the game locally (npx serve .) and how to run the tools.

Do not change gameplay. Leave current-build/ untouched.
Done when: the ported game plays the same as current-build on all three planets, npm test, npm run sim and npm run autopilot all run, and CHANGELOG.md is updated. Stop and report.
```

### Stage 1: the new world

```
Read AGENTS.md, then plan/00-overview.md, plan/02-world.md, plan/09-technical.md and the Stage 1 section of plan/10-stages.md.

Build the new world. This stage replaces the old dust grid and resets saves for the last time.

Keep the current art style. The Stage 0 game in this folder is the look to keep: lighting, sky, ground colours, the Landfall depot, and the procedural models in src/render/. Add a little detail where a model looks sparse. Do not replace those models with simpler stand-ins, and do not invent a new low-poly style. The old single-file game in legacy/ is the same look, for reference.

1. Run world state and generation in a Web Worker from the start, driven by commands from the main thread (see "Threads and WebAssembly" in plan/09-technical.md). Prove the large planet can be generated (F = 260, 676,002 regions, radius 2,578 m) with the typed-array data model, then measure frame time. Performance work must still meet the look rules in this prompt.
2. Region grid for all three planets (F = 65, 130, 260), with sectors of about 500 regions and the 12 pentagons. Regions, never hexes, in anything a player sees.
3. Biome generation with the shares and distance rules in plan/02-world.md, seeded and deterministic. Each region is exactly one biome for gameplay. Drawing must blend biome colours across neighbouring regions so the ground still looks like continuous Mars, with ragged edges and no hard hex colour steps. Landfall sits on the equator in red plains, using the current depot, on a 37-region clean plaza. Westgate, Eastreach and the Vault placed in their biomes with ruins under the dust. The crashed supply drop opposite Landfall.
4. Biome scenery for all five biomes, drawn near the player; large features fill their region. Scenery uses the same art style as the current rocks and depot.
5. The 22.5 cm dust layer near the player, with 72 x 72 sweep masks and smooth, rounded brush edges, clearing to bare ground with blue survey lines. Dust must meet cleanly at every region edge, including pentagons: no gaps, cracks or floating outlines. A continuous near-ground mesh is fine. Separate slabs are fine only if they share edges or overlap so the seams stay closed. A region finishes at 99%.
6. Sweeping with the four Mk.1 brush tools only (temporary money-free costs are fine), using the current toothbrush, hand scrubber, push broom and wide broom models. Add the survey scanner and Mars gravity (3.71 m/s2). Storm drift on unfinished regions only.
7. Rebuild the orbit view and minimap for the new data, keeping the current orbit look. Far ground and the orbit globe blend biome colours the same way as the near ground.
8. New save format version 3 in IndexedDB with CompressionStream, split into world, colony and per-player parts, and delete saves from before Stage 1. Follow the co-op rules in plan/09-technical.md: players as a list, changes as commands, stable ids.
9. Tests for region math and biomes; autopilot lap test.
10. Open the game in a browser on all three planets and inspect Landfall, the starting tools, nearby dust, a pentagon, a biome edge, and the orbit view. Fix any gaps, hard colour steps, or models that look worse than the current Stage 0 build.

Done when: autopilot laps on foot measure 15, 30 and 60 minutes within 5%, frame time and memory budgets pass on all three planets, a large save loads in under 3 s, biome tests pass, and the browser check in step 10 passes. Update CHANGELOG.md. Stop and report, including measured frame times and what you saw in the browser.
```

**For Stage 5 and every later prompt:** Look in assets/ first for new models and sounds, following the rows for that stage in plan/18-kit-models.md and plan/19-recorded-sound.md. Import them with the Stage 4 scripts. If nothing fits, make the model with a Blender script in tools/models/.

**For Stage 2 and every later prompt:** Keep the Stage 1 art direction. Preserve the lighting, terrain, sky, Landfall and detailed procedural models. Add compatible detail to models and textures as the game grows, and check new equipment alongside existing pieces.

### Stage 2: resources and progression

```
Read AGENTS.md, then plan/03-progression.md, plan/04-tools-and-vehicles.md, plan/07-resources.md and the Stage 2 section of plan/10-stages.md.

Replace money with resources and build the progression system.
1. Remove money everywhere: HUD, data, saves, messages, shop. There is no sell option.
2. Hub inventory: unlimited per resource, one inventory shared by all hubs. Salvage from finished regions (1 to 5 by biome tier).
3. All 20 core tools and the vacuum bomb and survey scanner, with Mk tiers, tool families per dust and the over-tier bonus. A Mk.N tool sweeps dust tiers 1 to N only. The build hammer comes in Stage 3.
3b. Abilities and suit modules from plan/04-tools-and-vehicles.md: Leaf blower, Dust tether, Jump jets, Ground pound, Tidy drone, Sonic pulse, Recall (to Landfall until other pads exist) and Heat aura. Module slots: 1 at Foundry, +1 per later level, swapped at any hub. Ability tuning research. Orbital strike comes in Stage 7. Abilities are personal kit (co-op groups).
4. Colony levels with three-phase colony projects, the advancements list and every research line from plan/03-progression.md, all driven by files in src/data/. Partial deliveries count. Use the shared and personal upgrade groups.
5. Existing vehicles moved onto Mk tiers.
6. Screens: colony project, advancements and research at the hub; the HUD goal card showing the next unlock with current progress, written as sentences; a large colony project bar at the top middle of the screen.
7. Extend tools/balance-sim.js for the new progression and report the longest gap between unlocks.

Done when: a small planet can be played from the toothbrush to Frostline with tools alone (temporary costs are fine before the factory exists), the simulator shows no gap over 10 minutes, and saves from Stage 1 still load. Update CHANGELOG.md. Stop and report.
```

### Stage 3: factory and build menu

```
Read AGENTS.md, then plan/06-factory.md, plan/07-resources.md and the Stage 3 section of plan/10-stages.md.

Build the factory.
1. The build hammer as the first Landing advancement. Holding it (F, or Build on touch screens) opens the build menu.
2. Build menu: categories, search, recent items on number keys, region-snapped ghost previews coloured by buildability, rotate, upgrade (single or whole line), copy and paste, box demolish with 100% refunds, planned ghosts that build themselves when the hub has the materials.
3. Build rules: buildings only on finished regions; belts, pylons and towers may cross unfinished regions on stilts.
4. Belts Mk.1 to Mk.5 with capacity, moving amounts per segment (not one object per item); draw capsules only near the camera. Drag-to-route belts with a route preview and total cost.
5. Splitter, merger, filter splitter, priority splitter, belt bridge, unloader, storage crate, silo, hopper.
6. Every machine and recipe in plan/07-resources.md, with Mk upgrades and recipe choice.
7. Production stats screen with problem flags that fly the camera to the building.
8. "Never running out" from plan/06-factory.md: reclaimer, dust traps and biome regrowth, with a test that forces a shortage and checks regrowth fires and unblocks the project.
9. Switch advancements and colony projects to real factory costs.

Done when: factory tests pass (no items lost, fair splitters, capacities respected), the regrowth test passes, and a full Landing-to-Quarry run on the small planet works through the factory. Update CHANGELOG.md. Stop and report.
```

### Stage 4A: kit models

```
Read AGENTS.md, then plan/00-overview.md, plan/09-technical.md, plan/18-kit-models.md and the Stage 4A section of plan/10-stages.md. Check questions 34, 35 and 38 in plan/11-open-questions.md and use the suggested defaults unless the owner has answered.

Make everything already in the game look good, using parts from the two Kenney kits in assets/ in the game's own colours. Add no gameplay.
1. Record current screenshots and the busy-factory frame time, draw calls and triangles on the large planet.
2. Add tools/import-kit.js, tools/kit-manifest.js and npm run import-kit. Bake chosen parts into media/models/ with position, normal, colour and glow. Apply node transforms, re-centre, scale and repaint. Ignore Space Kit metalness. Commit the output, never assets/.
3. Add src/render/kit.js. If the file is missing, draw the current models.
4. Finish the press as a sample with a moving piston and a warning light. Show before and after screenshots, then stop and wait for the owner's approval.
5. After approval, do the other current machines, the hopper, crate and silo. Skip rows marked with a later stage. Never cover or recolour a port. Keep the current belts. Compare tools and vehicles side by side and remake only those that look out of place.
6. Put the approved contractor from tools/models/contractor.py in the Scuttle's seat and match the first-person gloves to it.
7. Add details to Landfall, the shop, the research lab, the supply drop and red plains. Rebuild the outside of Westgate, Eastreach and the Vault with hexagonal domes and corridors that still rise from the dust in steps.
8. Credit Kenney on the credits screen.

Done when: every item in the plan's "Done when" list passes, including the look check on all three planets and before and after performance numbers. Update CHANGELOG.md. Stop and report. Do not start Stage 4B.
```

### Stage 4B: recorded sound

```
Read AGENTS.md, then plan/19-recorded-sound.md and the Stage 4B section of plan/10-stages.md. Check questions 35 to 37 in plan/11-open-questions.md and use the suggested defaults unless the owner has answered.

Mix recorded sounds with the game's current code-made sounds.
1. Use the Sonniss bundle and Kenney Impact Sounds in assets/.
2. Add tools/audition.html, which plays each candidate beside the current sound and saves the owner's choice. Stop and let the owner choose by ear.
3. Add tools/import-sound.js, tools/sound-manifest.js and npm run import-sound, using ffmpeg. Write short Opus files to media/sound/ under the game's own names. Commit the output, never the original recordings.
4. Add a sample layer to src/ui/sound.js. Keep the current sound as the fallback for every cue. Load in groups and stay inside the size and memory limits.
5. Work in this order: sweeping, footsteps and placing; interface and milestones; factory; tools and abilities; weather and vehicles.
6. Keep the current music. Keep Ledger and the audio logs as text with radio noises.
7. Add a sound credits line. Do not send any Sonniss sound to an AI audio tool.

Done when: every item in the plan's "Done when" list passes, including owner approval of the main sounds. Update CHANGELOG.md with what was replaced, layered or kept. Stop and report. Do not start Stage 5.
```

### Stage 5: robots

```
Read AGENTS.md, then plan/05-robots.md, plan/09-technical.md and the Stage 5 section of plan/10-stages.md.

Build robots that clean the planet on their own.
1. Crumb robots Mk.1 to Mk.5 with flat costs, no limit and no upkeep. Fleet size is limited only by logistics.
1b. Robot docks Mk.1 to Mk.5 (slots, buffer, power, work radius, output by belt or launcher) as in plan/05-robots.md. Crumbs without a dock slot wait at the hub; a blocked dock output stops its Crumbs. Dock capacity research. Idle robots can be moved to docks with work in one click or automatically.
2. Fleet upgrades unlocked by colony level, then automatic per-robot retrofits at the nearest hub as parts arrive. Robots never sweep dust above their Mk.
3. Two-level pathfinding on the region graph; priority beacons; robots prefer regions near hoppers and catchers.
4. Far-away robot crews simulated per sector, built together with near robots, with smooth handover when the player arrives.
5. Catcher hoppers (Mk.3 and up) with capsule limits per minute. Mother Mop firing capsules up to 500 m; slows to 10% with no catcher in range. Ranges grow 20% per Mk.
6. Fleet screen: counts, Mk progress, where robots are working.

Done when: 2,000 Crumbs run at 60 fps on desktop, a test with a blocked dock output shows its Crumbs stopping, robots alone can finish every red plains region on the small planet, and near and far simulations agree within 10%. Update CHANGELOG.md. Stop and report with measured performance.
```

### Stage 6: power and long-distance transport

```
Read AGENTS.md, then the power and launcher sections of plan/06-factory.md and the Stage 6 section of plan/10-stages.md.

Add solar power and planet-wide freight.
1. Solar panels Mk.2, Mk.4 and Mk.5, with output from each panel's own sunlight (always a night side) and a 70% cut in storms.
2. Battery banks, pylons (40 m), transmission towers (1 km, after Eastreach is online) and the hub's baseline power.
3. Power use on every machine; brownouts slow every building on a grid by the same share, never stop them.
4. Capsule launchers Mk.2 to Mk.5 and receivers, linked by clicking, with arcs shown in the world and on the orbit map.
5. Power and launchers on the production stats screen.

Done when: power tests pass, a planet-wide grid stays powered through a whole sol, and a Mk.5 launcher link works across the planet. Update CHANGELOG.md. Stop and report.
```

### Stage 7: colonies, lore and the ending

```
Read AGENTS.md, then plan/01-lore.md, the colony sites in plan/02-world.md, plan/05-robots.md and the Stage 7 section of plan/10-stages.md.

Add the story and the end game.
1. Westgate, Eastreach and the Vault: ruins that rise as their dust is cleared, discovery when the centre region finishes, bring-online projects, transit pads between online hubs.
1b. Buildable transit pads (Glassworks advancement, need power, players only) and Recall to any pad.
2. Ledger's memo system and all the writing in plan/01-lore.md: memos, 24 audio logs, 24 buried objects, the north-cap weather station with two logs.
3. New vehicles: Dash buggy, Twin-brush quad (rebuilt), Skim plow, Crater crab, Hover skimmer, Titan harvester.
4. Rocket works at the Vault, Halo satellites, Orbital sweepers (fire range 2 km, two per satellite) and the Orbital strike ability.
5. End-game help: unfinished regions glow on the orbit map from 90%, robot bonus from 90%.
6. The Founding Day ending.

Done when: a small planet can be played from start to Founding Day. Update CHANGELOG.md. Stop and report.
```

### Stage 8: achievements and milestones

```
Read AGENTS.md, then plan/08-achievements.md, the no-grind rules in plan/03-progression.md and the Stage 8 section of plan/10-stages.md.

Add all 100 achievements and the milestone flow.
1. Every achievement in plan/08-achievements.md, data-driven, with tracking, rewards (salvage, suit colours, depot paint) and colony or personal ownership for co-op later. Counts tied to planet size scale with it.
2. Achievement screen with categories and progress bars.
3. HUD goal panel showing the next unlock and the three closest achievements, written as sentences, each with current progress. Milestone feedback plays when an achievement is earned and again when a new priority goal is assigned.
4. Pop-ups, sounds and Ledger lines for milestones.

Done when: every achievement can be earned in a test save, and the simulator shows an unlock or achievement at least every 10 minutes on the small planet. Update CHANGELOG.md. Stop and report.
```

### Stage 9: balance and polish

```
Read AGENTS.md, then plan/03-progression.md, the budget rule in plan/06-factory.md, plan/09-technical.md and the Stage 9 section of plan/10-stages.md.

Balance and finish the game.
1. Run tools/balance-sim.js and autopilot playtests on all three planets. Tune only files in src/data/ (move any hard-coded number there first).
2. Targets: small 10 h, medium 30-40 h, large 60-90 h for a decent factory; an efficient factory up to 40% faster.
3. All no-grind rules pass; the budget rule passes for every dust on every planet (required use at most 35% of supply).
4. Phone controls for the build menu, belt routing and fleet screen.
5. Performance pass against the budgets in plan/09-technical.md.
6. Accessibility: readable text sizes, reduced motion respected.

Done when: simulator totals land inside the targets, no gap breaks the no-grind rules, the budget rule passes, and frame-rate targets pass on all three planets. Report the final timeline per planet and every value you changed. Update CHANGELOG.md.
```

Stages 10 to 13 start only after Stage 9 is done. Paste one prompt per stage. Questions 24 to 32 are answered. For Stage 13, use the suggested default for question 33 unless the owner has answered.

### Stage 10: Babylon.js

```
Read AGENTS.md, then plan/00-overview.md, plan/09-technical.md, plan/14-babylon.md and the Stage 10 section of plan/10-stages.md. Check questions 24 and 25 in plan/11-open-questions.md and use the suggested defaults unless the owner has answered.

Replace three.js with Babylon.js. Keep the Stage 9 game, look, saves and performance budgets.
1. Pin @babylonjs/core to one exact version. Load it as native ES modules with granular .pure.js imports. Self-host the files under vendor/babylon/. Keep no bundler.
2. Change only the renderer, the import map, and any file the renderer split requires. Move src/render/belt-stream.js to src/sim/ if the worker still imports it from render.
3. Port sky, lights, fog, shadows, far ground, near dust, Landfall, tools, vehicles, factory, belts, cargo, orbit, weather and effects. Keep camera-relative drawing. Keep dust joins, blended biome colours and the current procedural models.
4. Stay on WebGL. Do not start a WebGPU rewrite in this stage.
5. Remove every three.js import from src/, index.html and package.json.
6. Open the game in a browser on all three planets and inspect Landfall, the starting tools, nearby dust, a pentagon, a biome edge, a factory with belts, and the orbit view. Compare with Stage 9 screenshots. Fix any look regression, dust gap or hard biome colour step.

Done when: no three.js remains, the look check passes, performance budgets still pass, Stage 9 saves still load, and npm test, npm run sim and npm run autopilot pass. Update CHANGELOG.md with measured frame times. Stop and report. Do not start Stage 11.
```

### Stage 11: live website

```
Read AGENTS.md, then plan/15-live-site.md and the Stage 11 section of plan/10-stages.md. Check questions 26 and 27 in plan/11-open-questions.md and use the suggested defaults unless the owner has answered.

Publish the single-player game on a public HTTPS address.
1. Add tools/pack-site.js and npm run pack. Copy only the playable files into dist/: index.html, styles, src/, media/, vendor/babylon/ and self-hosted Barlow fonts.
2. Add npm run deploy for Cloudflare static hosting. Commands must work in PowerShell.
3. Serve JavaScript as text/javascript. Cache HTML briefly and pinned vendor files for a long time. Serve Babylon and fonts from the same origin as the game.
4. Add one title-screen sentence: this browser keeps the saves for this address.
5. If the owner has given a Cloudflare account, deploy and open the live URL. Create a world, sweep, save, reload and continue. Run one small-planet autopilot smoke check against that URL. If there is no account yet, finish the local dist/ check and stop with a dry-run report.

Done when: the live URL, or the local dist/ if no account exists, loads all three planets with no console errors, a world can be saved and continued, and README.md explains pack and deploy from PowerShell. Update CHANGELOG.md. Stop and report. Do not start Stage 12.
```

### Stage 12: co-op

```
Read AGENTS.md, then plan/03-progression.md, plan/09-technical.md, plan/16-coop.md and the Stage 12 section of plan/10-stages.md. Check questions 28 to 31 in plan/11-open-questions.md and use the suggested defaults unless the owner has answered.

Add co-op for up to 4 players on one dedicated server.
1. Split save storage so the browser still uses IndexedDB and Node can pack and unpack the same save format on disk. Keep src/sim/ free of IndexedDB, document and window.
2. Add npm run server. The Node server runs the same simulation, accepts the existing commands, and sends the existing snapshot shape.
3. Single player still uses the local worker and never needs the server.
4. Title screen: Play alone, and Play together. Play together requires email sign-in through Supabase, then create or join by invite code, and a display name. Player-facing text never names Supabase. Single player needs no account.
5. Replace leftover players[0] reads so the HUD, shop, backpack and camera follow the local player. Draw other contractors as suited figures with names, and mark them on the radar and orbit map.
6. Shared colony, personal kit, one driver per vehicle. Pause does not stop a co-op world.
7. Tests: two signed-in clients share hub stock; personal tools stay personal; research is shared; a vehicle has one driver; a server save reloads; a bad code, a missing account, a fifth player and a wrong save version are refused.

Done when: two signed-in browsers can share a world, four signed-in browsers can share a small planet, single player still works with the server stopped and without signing in, and Stage 11 saves still load as single-player worlds. Update CHANGELOG.md. Stop and report. Do not start Stage 13.
```

### Stage 13: co-op servers on OCI

```
Read AGENTS.md, then plan/16-coop.md, plan/17-global-servers.md and the Stage 13 section of plan/10-stages.md. Question 32 is answered: OCI Always Free with Terraform. Check question 33 and use the suggested default unless the owner has answered.

Put co-op on OCI Always Free, and keep the layout ready to add more servers.
1. Read Oracle's current Always Free page and size the machine to that day's allowance. As of 29 December 2026 that is 2 OCPUs and 12 GB in the home region.
2. Add infra/terraform with a reusable game-server module. Commands must work in PowerShell: npm run infra-plan and npm run infra-apply.
3. Create one home-region A1 machine. Run two Node processes on it by default, each with its own port, behind Caddy HTTPS.
4. Add a tiny directory on the website host. It lists every live process from Terraform output and health, not a hard-coded set of eight hosts.
5. Title screen: show the live servers, let the signed-in player choose, and offer Find a server. If only one server is healthy, Play together can use it directly.
6. A world stays on the process that created it. The invite code names that process. A code for one process never connects to another.
7. Keep the Stage 12 Node server. Each process autosaves locally and copies co-op saves to OCI Object Storage. A restart reloads those saves.
8. README.md: apply Terraform, add a process or a machine, deploy from PowerShell, and read the health list. Adding capacity must be a tfvars change.
9. If the owner has not given OCI credentials yet, finish terraform plan with example vars and a local two-process check, then stop and say so.

Done when: the free machine or the dry run is in place, a signed-in player can create and join a world on a chosen process, a restart keeps the world, adding a process needs no client rewrite, and single player plus local Stage 12 co-op still work. Update CHANGELOG.md with the machine size, process count and home region. Stop and report.
```


