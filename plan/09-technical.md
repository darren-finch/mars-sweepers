# 09. Technical plan

**31 December 2026:** only the Windows app will be released. Phone and browser targets below no longer apply. The app opens in full screen, and remembers if the player turns that off.

The current build stores dust in a fine texture wrapped around the planet. At the new planet sizes that would need hundreds of millions of cells, so the world model has to change. This document is the architecture for that.

## Targets

| | Desktop | Phone |
|---|---|---|
| Frame rate | 60 fps | 30 fps |
| Simulation time per frame | ≤ 4 ms | ≤ 6 ms |
| Memory, large planet | ≤ 500 MB | ≤ 350 MB |
| Robots without slowdown | 2,000 | 500 |
| Open a large planet save | ≤ 3 s | ≤ 6 s |

## Project layout

Plain ES modules, no build step, so files stay readable and editable. Through Stage 9, three.js is loaded from a CDN through an import map, pinned to an exact version. Stage 10 replaces that with pinned, self-hosted `@babylonjs/core` modules. See 14-babylon.md.

```
Mars Sweepers/
  index.html
  styles.css
  src/
    main.js            boot, title screen, game loop
    data/              every tunable number: planets, biomes, tools, vehicles, robots, machines, recipes, research, projects, achievements
    world/             regions.js, biomes.js, features.js, terrain.js, colonies.js, storms.js
    render/            planet-lod.js, dust-slabs.js, sweep-masks.js, models/, sky.js, orbit-view.js
    sim/               commands.js, player.js, tools.js, vehicles.js, robots.js, robot-motion.js, paths.js, factory.js, power.js, launchers.js, progression.js
    ui/                hud.js, build-menu.js, hub-panel.js, research.js, projects.js, stats.js, achievements.js, memos.js
    save/              save.js, migrate.js, cloud.js
  tools/
    balance-sim.js     simulator: plays a planet with a model player and reports the unlock timeline and gaps
    autopilot.js       drives the real game headless for measured rates
    desktop-prepare.js copies the game into desktop/dist for the Windows wrap
  src-tauri/           Tauri shell for the Windows desktop window. The game stays in src/
  media/               imported kit models and sounds, from Stage 4. Committed and published
  assets/              source packs. Ignored by Git, never published or loaded by the game
  tests/               region math, biomes, factory flow, power, saves
  plan/                these documents
  current-build/       the version before this plan, for reference
```

## World data

| Array | Type | Per region | Large planet |
|---|---|---|---|
| Biome (1–5) | Uint8 | 1 byte | 0.7 MB |
| Remaining dust | Uint16 | 2 bytes | 1.4 MB |
| Flags: building, colony, ruin, large feature, beacon | Uint8 | 1 byte | 0.7 MB |
| Sector | Uint16 | 2 bytes | 1.4 MB |
| Ground height | Float32 | 4 bytes | 2.7 MB |
| Centre position | Float32 × 3 | 12 bytes | 8.1 MB |

- **Neighbours** are worked out from the grid's indices whenever needed, so no table is stored. That saves 15 MB on the large planet.
- **Biomes** are generated once from the planet seed, using latitude and two scales of noise, then adjusted until the distance rules and shares in 02-world.md hold.
- **Biome features** are placed from the same seed, stored as a compact list per sector and drawn only near the player.
- **Region lookup:** finding the region under a point uses the icosahedron face and triangle coordinates, as the current build already does.

### Sweep masks

- **Detail only where it's needed:** the fine brush-mark detail exists only for regions being worked near the player. Each one gets a 72 × 72 byte mask of its dust, about 21 MB if all 4,096 are in use.
- **Up to 4,096 masks** are kept, and the least recently touched is folded back into the region's single "remaining dust" number when space runs out.
- **Far work skips masks:** robots far away change only the remaining-dust number.

## Rendering

- **Look:** carry the Stage 0 and Stage 1 lighting, sky, ground colours, Landfall depot and procedural models through every stage. Enrich models and textures in the same style as the game expands. Do not replace those models with simpler stand-ins.
- **Planet surface:** quadtree chunks on the 20 icosahedron faces, at three levels of detail. Everything is drawn relative to the camera, so precision holds on the 2.6 km planet.
- **Dust near the player** (about 250 m):
  - A 22.5 cm dust layer, coloured and textured by biome.
  - Neighbouring regions meet with no gaps, cracks or floating outlines, including the 12 pentagons. A continuous near-ground mesh is fine. Separate slabs are fine only if they share edges or overlap so the seams stay closed.
  - **Partly swept dust** is drawn from the 72 × 72 masks as one smooth height texture around the player, so marks have rounded edges and soft banks. Square or stepped edges are a fail.
  - **Finished regions** show bare ground with blue survey lines at the edges.
- **Far regions:** the terrain shader reads a per-region data texture holding biome, remaining dust and finished state, so far ground shows the right colours and heights without separate objects. Biome colours blend across neighbouring regions. Hard hex colour steps are a fail.
- **Orbit view:** a low-detail globe coloured from the same data texture, with the same blended biome colours. It has raised relief, craters, oversized rocks at their real places and models of the landmarks, so it never looks flat. Dragging moves the ground with the pointer. Buildings, belts, launcher arcs and robots are drawn as icons.
- **Capsules and robots** are drawn individually near the player and as map dots elsewhere.

- **Regions toggle:** use the orbit mesh and a compact status texture updated from remaining dust. The depot map opens this same globe.
- **Sound:** synthesize the belt start, nearby working machines and a quiet score in the browser. Stage 4B adds recorded layers and keeps these as the fallback. The main menu loops its own track. In a world, ten space tracks of about two to three minutes play one at a time, at random, with silence between them. Limit simultaneous machine voices, fade with distance and pause, and keep music volume independent of effects and wind.

**Movement** is worked out for every picture, never played back. `src/render/pose.js` moves a whole contractor with springs: the feet follow the ground, the tool is carried, and the arms bend to reach it. `strokes.js` holds how each kind of tool works, and `handling.js` does the same for the tool in first person. The numbers are in `src/data/motion.js`. Posing one contractor costs about 0.01 ms, or 0.08 ms with a backpack vac's hose.

## Threads and WebAssembly

- **Plain JavaScript:** the game is written in JavaScript, not WebAssembly. Most of the work is drawing, which runs on the graphics card whatever language drives it, and typed arrays make the simulation fast in JavaScript.
- **Two threads:**
  - **Main thread:** rendering, input, the interface and the player's own movement.
  - **Simulation worker (a Web Worker):** world state, robots, factory, power, launchers, storms, progression and world generation.
- **Talking between them:**
  - The main thread sends commands, the same commands the co-op rules require.
  - The worker sends back compact change lists each tick: changed regions, building states, new robot jobs near the player, inventory changes.
  - Where the page is served with cross-origin isolation headers, both threads can share the region arrays through SharedArrayBuffer instead. The game must work without them.
- **WebAssembly only where measured:** if profiling shows a hot spot the worker can't keep up with, rewrite that piece in Rust compiled to WebAssembly, behind the same interface. Likely candidates are pathfinding, robots and world generation. Nothing else should be WebAssembly.

## Simulation

| System | Rate | Notes |
|---|---|---|
| Player, tools, vehicles | Every frame | |
| Robots | When a job ends | The same timed jobs near and far |
| Brush marks of nearby robots | 5 Hz | Within 90 m of a player |
| Factory flows | 10 Hz | Each belt segment holds the goods actually on that metre. Nearby loads are drawn from those contents and travel with them. Capsules are drawn only near the camera |
| Power | 2 Hz | Grids found with union-find over pylons and towers |
| Progression and achievements | 2 Hz | |

- **Pathfinding:** A* on the region graph, in two levels. First it finds a route between sectors, then a path inside each sector. Results are cached per sector pair and refreshed when buildings change.
- **Factory model:** buildings are nodes and belt runs are links with a capacity. Each tick moves amounts along links, fills buffers and runs recipes. A run is deterministic for a given save, which keeps tests stable.
- **Brownouts:** every grid works out a supply ratio each tick, and every building on it runs at that share of its speed.

## After Stage 9

Stages 10 to 13 are planned in 14-babylon.md, 15-live-site.md, 16-coop.md and 17-global-servers.md. Stage 4, models and sound, is in archive/18-kit-models.md and archive/19-recorded-sound.md. Their import scripts are authoring tools: the output is committed, so there is still no build step. The renderer may change. The command list, player list, stable ids and save split stay. A co-op server runs the same simulation in Node; single player keeps the browser worker.

## Built for co-op later

Until Stage 12, co-op is not built, but the code must not rule it out.

- **Players are a list.** All player state lives in a `players` array with stable ids, never in single global variables. Single player is a list of one.
- **State is split** into world (regions, biomes, features), colony (hub, levels, research, buildings, robots, vehicles) and per player (position, tools owned, personal kit), following the groups in 03-progression.md.
- **Every change is a command.** Sweeping, building, buying, upgrading and driving go through one function (for example `act({type: 'build', ...})`) that checks and applies the change. Later the host can receive commands from other players and send results back.
- **Deterministic simulation,** with seeded random numbers and a fixed tick, so the host's world and a joining player's copy can be checked against each other.
- **Stable ids** for buildings, robots, vehicles and capsules, never array positions.
- **The interface reads state and sends commands.** It never changes state directly.
- **Vehicles** have one driver at a time. Buildings and robots belong to the colony.

## Saving

- **Where saves live:** in the browser's IndexedDB, because the current localStorage limit of about 5 MB is too small for a large planet. From Stage 12, co-op worlds save on the dedicated server instead.
- **What a save holds:** compressed region arrays (gzip through the browser's built-in compression), buildings, the factory graph, robots and their jobs, inventory, progression and settings.
  - An early large-planet save should be about 1 MB; late saves are smaller because finished regions compress well.
- **Per-player parts** are saved separately from the world and colony, so a co-op guest can keep their personal kit.
- **Cloud copy:** single-player saves stay in IndexedDB. Stage 12 co-op worlds save on the dedicated server. Stage 13 copies those server saves to object storage.
  - **Versions:** every save carries a version number, and loading runs migrations in order. Stage 1 starts version 3; version 4 enlarges the sweep masks. Version 5 moves red dust into hub stock and tank cargo, retains existing tools, and stores progression and factory state. Version 6 adds personal backpack stock, upgrade ranks, assigned hotbar slots and shared ground packages with stable IDs. Version 7 gives each tool its own tank, turns the backpack into slots of tools and stacks, and makes the build hammer a tool; anything that doesn't fit the new slots becomes a ground package. Version 8 turns each packager into a hopper and keeps its stock and belts. Older saves keep their current tool in slot one and all other owned tools on the rack. Version 9 belongs to the plan 13 revision: crate slots, belt decks, and vehicle parking positions outside the shop. Saves from version 2 (the build before Stage 1) cannot be converted and are deleted when the game opens. The 12 m grid in that revision also deletes earlier saves.

- **Version 19:** the Recall module becomes the Grapple line in the suit and the shop. Creative worlds get every new module.
- **Version 18:** hills, grouped rocks and every solid shape are rebuilt from the seed. Dust under a new solid goes to the hub, brush marks are recast, no large rock lands on an existing building, and hidden finds move with their rocks.
- **Testing worlds:** `testing` in the world list and in the colony. They keep no score and never reach a co-op server.
- **Version 17:** medium rocks are solid, so brush marks lose any dust that lay under them.
- **Version 16:** the BCI story. Everyone already on Mars counts as having seen the opening. Brush marks lose any dust that lay under large rocks or the depot, dust under standing buildings goes to the hub, and the old ending is dropped so the Earth rocket can still be flown.
- **Version 15:** unpaid building and belt plans. Loading pays any the hub can afford and removes the rest, returning goods they held.
- **Version 14:** achievements, suit colours, depot paint and lifetime counts. An older save is paid once for what it had already earned.
- **Version 13:** restored bases, satellites, transit pads, memos, recordings and the ending. Any base an older save had already dug out counts as found.
- **Version 12:** power, batteries and launcher links. Older factories receive the solar plans and enough panels, pylons and batteries to keep running.
- **Version 11:** robots.
- **Version 10:** migrate version 9 routes to the six exterior hub pairs, preserving goods and paid costs. Package stranded cargo and materials once. A belt endpoint can be an open cell, a building or a tap on another belt. Save found and exposed ids, active local weather, the sky offset and each player's coffee and catch state.
- **Worlds:** The title screen is Play, New world, Multiplayer, Settings and Quit. Play lists saved worlds. New world chooses Contract or Creative, then small, medium or large. Plan 30 later adds janitor presets and Advanced knobs for wildlife, storms, and unlock mode. Multiplayer needs a guest name or an account. One save belongs to one world. Autosave every 5 minutes overwrites that save. Saves that used to be keyed by planet size become named worlds. After a co-op world loads, its invite code stays on the HUD.
- **Wildlife, later:** nests live in compact lists, never one object per region. Far wildlife ticks as nest counts and raid jobs. Live creatures are capped so 2,000 robots still hold. A new save version migrates old worlds to wildlife off, normal storms, deliveries, full building health, and full player health. Detail is in plan 30.

## Testing

| Test | What it checks |
|---|---|
| Region math tests | Cell count, neighbours, point-to-region, pentagons |
| Biome tests | Shares within ±2 points; the distance rules from Landfall hold; Landfall is in red plains; colony sites sit in the right biome |
| Factory tests | Throughput limits, splitter fairness, filter correctness, no lost items |
| Power tests | Day and night output, brownout behaviour |
| Save tests | Save, load and compare; upgrades from older versions; old saves deleted |
| Autopilot | Headless browser playing scripted routines on each planet: lap time, sweep rates, frame time |
| Balance simulator | Unlock timeline per planet, longest gap between unlocks, total time against the targets |

## Risks

| Risk | Plan |
|---|---|
| The large planet runs too slowly on phones | Lower the near radius and mask count on phones; offer the large planet with a warning |
| Robots look wrong when the player arrives | Near and far robots run the same jobs, so there is nothing to hand over |
| Belt and capsule counts grow huge | Belts move amounts, not objects; only nearby capsules are drawn |
| Save size near the database limits | Chunked cloud save with gzip; local save is the main copy |
| Pacing misses the targets | Every tunable number lives in `src/data`; the simulator runs after every stage |
