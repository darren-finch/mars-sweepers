# 10. Build stages

Each stage ends with a playable build, a balance-simulator run and a short changelog. Stage 1 resets saves once; every later stage keeps them. Stages 0 to 9 finish the single-player game. Stages 10 to 13 then move the renderer, publish the site, and add co-op.

Every stage follows the co-op rules in 09-technical.md (players as a list, changes as commands, stable ids), even though co-op itself comes later.

## Stage 0: setup

**Goal:** the project lives in this folder and can be tested.

- Set up the folder structure in 09-technical.md, starting from `current-build/`.
- Move every tunable number into `src/data`.
- Write the balance simulator, based on the current `sim.js` approach: a model player who buys the best next item and reports an unlock timeline, the longest gap and the total time.
- Write the autopilot, a headless browser that plays scripted routines and measures real rates. One already exists from the current build's testing.
- A local test page that runs every test in `tests/`.

**Done when:** the current game runs from this folder, and the simulator and autopilot run against it.

## Stage 1: the new world

**Goal:** big planets of biomes, covered in 3D dust regions you can sweep.

- Goldberg region grid at F = 65, 130 and 260, with sectors and the 12 pentagons. Regions average 12 m across.
- Planet radii of 645 m, 1,289 m and 2,578 m.
- Biome generation with the shares and distance rules in 02-world.md, biome scenery, colony sites in their biomes, and Landfall's clean plaza on the equator.
- New world data model and sweep masks.
- The simulation worker: world state and generation run in a Web Worker from the start, driven by commands from the main thread (see "Threads and WebAssembly" in 09-technical.md).
- Terrain with quadtree detail levels, a gap-free 22.5 cm dust layer near the player, and the far-region data texture.
- Sweeping with Mk.1 tools: masks, the 22.5 cm dust layer clearing to bare ground, finished regions showing survey lines.
- True Mars gravity (3.71 m/s²) and the survey scanner.
- Orbit view rebuilt for the new data.
- New save format in IndexedDB. Saves from before Stage 1 are deleted.
- A pause menu on Escape with display, graphics, sound and control settings.
- Keep the current art style: lighting, sky, Landfall depot, and the existing tool models. Add a little detail where a model looks sparse. Do not replace those models with simpler stand-ins.
- Dust meets cleanly at every region edge, including pentagons. Biome colours blend across neighbouring regions, with no hard hex colour steps.

**Done when:**
- Measured laps on foot are 15, 30 and 60 minutes, within 5%.
- Frame time targets are met on all three planets.
- A large planet saves and loads in under 3 s.
- Biome tests pass.
- A browser check on all three planets shows Landfall, the starting tools, nearby dust, a pentagon, a biome edge and the orbit view, with no dust gaps, no hard biome colour steps, and no models that look worse than the Stage 0 build.

**Risks:** the biggest stage, and the one most likely to need rendering rework. Keep the large planet behind a setting until frame rates pass. Performance work still has to meet the look rules above.

## Stage 2: resources and progression

**Goal:** no money; the colony levels and Mk tiers drive everything.

- Hub inventory, unlimited per resource and shared by all hubs.
- Slot-grid backpack on Tab, with backpack and hotbar upgrades. A tank for each tool, and 1 kg capsules that stack 10 to a slot. Hold E at the station for manual deposits. See 12-capsule-controls-hud.md.
- Every cost moved to resources. Money is removed from the HUD and the data.
- Salvage from finished regions.
- All 20 core tools and the special tools except the build hammer, with the over-tier bonus.
- Abilities and suit modules from 04-tools-and-vehicles.md, with module slots and the Ability tuning research: Leaf blower, Dust tether, Jump jets, Ground pound, Tidy drone, Sonic pulse, Recall (to Landfall until other pads exist) and Heat aura. Orbital strike comes in Stage 7.
- Colony levels, colony projects with three phases each, advancements and research, all driven by data files.
- The project, advancement and research screens at the research lab; the shop for tools, vehicles and suit modules; upgrades only at those stations; the HUD goal card written as sentences, with current progress on every HUD and tree goal, a large colony project bar at the top middle, and keycap icons on control hints.
- Vehicles moved to Mk tiers. Only the vehicles from the current build are included at this stage; new ones come in Stage 7.

**Done when:** a full small planet can be played from the toothbrush to Frostline with tools alone (no factory yet, using temporary costs), and the simulator shows no gap over 10 minutes.

## Stage 3: factory and build menu

**Goal:** a real factory game.

- The first-person build hammer, a hotbar tool bought as the first advancement, with B for build mode. A hopper empties every tool and the backpack, and a belt carries the goods home. Aim full-sized 3D previews at the ground. Demolition returns goods to the backpack and any excess to a persistent package.
- Building on the 1 m hex grid, the finished-region rule and gantries for belts.
- The build menu: categories, search, ghost previews, route preview with cost, rotate, upgrade, copy and paste, box demolish with full refunds. A building or belt goes down only when the hub already has the materials.
- Belts Mk.1 to Mk.5 with capacity, moving treads and identifiable goods; splitter, merger, filter splitter, priority splitter, belt bridge, unloader.
- Storage crate and silo.
- Every machine and every recipe in 07-resources.md, with Mk upgrades.
- Production stats screen with problem flags, on the shop resources monitor and on the handheld resource monitor after it is bought. Right click with that tool in hand opens the stats.
- The reclaimer, dust traps and biome regrowth ("Never running out" in 06-factory.md), with a test that forces a shortage and checks that regrowth fires and unblocks the project.
- Advancements and projects switched to the real factory costs.

**Done when:**
- Factory tests pass: no items lost, splitters fair, capacities respected.
- A full Landing-to-Quarry run on the small planet works using the factory.

## Stage 4: models and sound

**Goal:** everything already in the game looks and sounds good before more is added.

The source packs are in `assets/`, which Git ignores. Chosen parts are imported into `media/`, which is committed. The stage has two parts, each finished and approved on its own.

### Stage 4A: models

- An import script that repaints and bakes chosen Kenney parts. See 18-kit-models.md.
- The contractor, built with a Blender script, first seen driving the Scuttle.
- Kit detail, moving parts and state lights on every current machine, hopper, crate and silo.
- Landfall, the shop, the research lab, the buried ruins, the supply drop and the rocks.
- A side-by-side check of current tools and vehicles, remaking only those that look out of place.
- Keep the current belts, planet surface, lighting and sky.

**Done when:**
- The owner has approved the contractor, one sample machine, and the finished set.
- The look check in 18-kit-models.md passes on all three planets, and orange inputs and blue outputs are still clear.
- Performance budgets pass, existing saves load, and a clone without `assets/` runs with the new models.

### Stage 4B: sound

- An import script that trims and compresses chosen recordings. See 19-recorded-sound.md.
- Recordings mixed with the current code-made sounds, which stay as the fallback.
- Sweeping, footsteps, placing, milestones, current machines, tools, abilities, weather and vehicles.
- Keep the current music.

**Done when:**
- The owner has approved the sweeping, footstep, placing and milestone sounds by ear.
- The size and memory limits in 19-recorded-sound.md pass.
- The game still plays every sound with the recordings missing.

**Risks:** the kits looking like a different game, and recordings chosen by measurement before anyone has heard them. Repaint every part, and keep any current model or sound that is better.

**From here on,** every stage builds its new models and sounds from these packs first, through the same import scripts. If a pack has nothing suitable, make the model with a Blender script in the same style.

## Stage 5: robots

**Goal:** unlimited robots that clean the whole planet on their own.

- Crumb robots at Mk.1 to Mk.5 with flat costs and no limit.
- Robot docks Mk.1 to Mk.5 with slots, buffers, power and work radius; Dock capacity research; idle robots moved to docks with work.
- Fleet upgrades and automatic per-robot retrofits at the hub.
- Region-graph pathfinding in two levels; priority beacons.
- Robot crews for far sectors, with smooth handover when the player arrives.
- Catcher hoppers and capsule firing; the Mother Mop.
- Fleet screen showing counts, Mk progress and where robots are working.
- Dock, catcher and beacon models, and robot sounds, from the packs. See the Stage 5 rows in 18 and 19.

**Done when:**
- 2,000 Crumbs run at 60 fps on desktop.
- Fleet size is limited only by docks, power and output: a test with blocked dock output shows its Crumbs stopping.
- Robots alone can finish every red dust region on a small planet.
- Far and near simulations give matching progress within 10%.

## Stage 6: power and long-distance transport

**Goal:** solar power with real day and night, and freight that crosses the planet.

- Solar panels Mk.2, Mk.4 and Mk.5; battery banks; pylons; transmission towers; brownouts; the hub's baseline power.
- Day and night per position; storms cutting solar.
- Capsule launchers Mk.2 to Mk.5 and receivers, with link arcs shown in the world and on the orbit map.
- Power use added to every machine; power shown on the stats screen.
- Solar panel, battery, pylon, tower, launcher and receiver models, and their sounds. See the Stage 6 rows in 18 and 19.

**Done when:**
- Power tests pass.
- A planet-wide grid stays powered through a whole sol.
- A Mk.5 launcher link works across the planet.

## Stage 7: colonies, lore and the ending

**Goal:** the story and the end game.

- Westgate, Eastreach and the Vault: ruins that rise as the dust around them is cleared, discovery, the bring-online projects and transit pads.
- Buildable transit pads (Glassworks advancement) and Recall to any pad.
- Orbital strike.
- Ledger's memo system and all writing in 01-lore.md: memos and 24 audio logs. Keep the 20/40/80 buried objects introduced after Stage 3.
- The six new vehicles: Dash buggy, Twin-brush quad (rebuilt), Skim plow, Crater crab, Hover skimmer and Titan harvester.
- Rocket works, Halo satellites and Orbital sweepers.
- End-game help: glowing last regions and the robot bonus from 90%.
- The Founding Day ending.
- Colony interiors, transit pads, cryo pods, colonists, rocket, satellite and the new vehicles, using the packs and Blender scripts. See the Stage 7 rows in 18 and 19.

**Done when:** a small planet can be played from start to Founding Day.

## Stage 8: achievements and milestones

**Goal:** 100 achievements and a milestone flow that never goes quiet.

- Every achievement in 08-achievements.md, with tracking, rewards and the achievement screen.
- HUD goal panel showing the next three closest achievements and the next unlock, written as sentences, each with current progress.
- Distinct visual and audio feedback when a milestone is achieved, and again when a new priority goal is assigned. Ledger lines for milestones.

**Done when:** every achievement can be earned in a test save, and the simulator shows an achievement or unlock at least every 10 minutes on the small planet.

## Stage 9: balance and polish

**Goal:** hit the time targets on all three planets, on desktop and phone.

- Simulator runs and autopilot playtests on every planet, then retuning in `src/data`.
- **Targets:** small 10 h, medium 30–40 h, large 60–90 h for a decent factory.
- **No-grind rules:** all checks in 03-progression.md must pass.
- **Budget rule:** required consumption of each dust is at most 35% of the planet's supply, on every planet size.
- Phone controls for the build menu, belt routing and fleet screens.
- Performance pass against 09-technical.md.
- Accessibility pass: readable text sizes and reduced motion.

**Done when:**
- The simulator totals land inside the targets.
- No unlock gap breaks the no-grind rules.
- Frame rate targets pass on all three planets.

Stages 12 and 13 were built early, on 29 December 2026, at the owner's request. They wait only for a live check with the owner's accounts. Stages 10 and 11 still start after Stage 9 is done. They are separate on purpose, so a renderer swap, a public website, local co-op and hosted co-op servers can each be finished and checked on their own. Detail is in 14 to 17.

## Stage 10: Babylon.js

**Goal:** the same Stage 9 game, drawn with Babylon.js.

- Replace three.js in `src/render/` only. Keep simulation, interface, saves and the art direction. See 14-babylon.md.
- Pin `@babylonjs/core` to one exact version. Keep no bundler. Self-host the engine files.
- Port sky, ground, dust, models, factory, orbit and effects. Keep camera-relative drawing.
- Move shared belt cargo math out of `src/render/` if it still lives there.
- Check Landfall, tools, nearby dust, a pentagon, a biome edge, a factory and the orbit view on all three planets.

**Done when:**
- No three.js import remains.
- The look check in 14-babylon.md passes.
- Performance budgets still pass, and Stage 9 saves still load.

**Risks:** custom ground and dust shaders. Port those before models. Keep Stage 9 screenshots beside the new views.

## Stage 11: live website

**Goal:** the single-player game is playable at a public HTTPS address.

- Pack the playable files, including self-hosted Babylon and fonts. See 15-live-site.md.
- Deploy to Cloudflare static hosting. Leave plan, tests and tools off the public site.
- Saves stay in the browser. The title screen says they belong to this address.

**Done when:**
- The live URL loads all three planets with no console errors.
- A world can be created, saved, reloaded and continued on that URL.

**Risks:** the owner may not have a host account or domain yet. Finish the pack step and a local `dist/` check, then deploy when the account exists.

## Stage 12: co-op

**Goal:** two to four contractors share one colony.

- A dedicated Node server runs the same simulation. Browsers send commands and draw snapshots. See 16-coop.md.
- Email accounts through Supabase, invite codes, display names, shared colony, personal kit.
- Single player stays offline, on the local worker, with no account.
- Other contractors are visible in the world, on the radar and on the orbit map.

**Done when:**
- Two signed-in browsers can share a world, and four signed-in browsers can share a small planet.
- Single player still works with the server stopped, and without signing in.
- Stage 11 saves still load as single-player worlds.

**Risks:** leftover `players[0]` reads, and browser-only save code. Split save storage so Node and the browser share the same pack format.

The co-op polish pass after Stage 12, including chat, voice, kick and ban, is in 20-coop-polish.md.

## Stage 13: co-op servers on OCI

**Goal:** co-op worlds run on Terraform-managed OCI servers, starting on Always Free, with a clear path to more servers.

- Create the home-region Always Free machine with Terraform. See 17-global-servers.md.
- Run two Node processes on that machine by default, each listed in the directory.
- Adding a process, a machine or a later OCI region is a Terraform change, not a game rewrite.
- A world stays on the server that created it, unless question 33 is answered otherwise.

**Done when:**
- Terraform can create or dry-run the Always Free machine.
- The live site lists the live processes and can send a player to the chosen one.
- Create, join, save and restart pass on the free machine.

**Risks:** Always Free is 2 OCPUs and 12 GB in the home region only, as of December 2026. Check the live Oracle page before apply. Worldwide regions wait until extra machines exist.

## Rough effort

| Stage | Relative size |
|---|---|
| 0 | Small |
| 1 | Very large |
| 2 | Large |
| 3 | Very large |
| 4 | Large |
| 5 | Large |
| 6 | Medium |
| 7 | Large |
| 8 | Medium |
| 9 | Medium |
| 10 | Very large |
| 11 | Small |
| 12 | Large |
| 13 | Medium |
