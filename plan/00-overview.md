# Mars Sweepers: implementation plan

Version 2, 28 December 2026. This folder holds the full plan for the next version of Mars Sweepers.
The current playable build is in `current-build/` and is the starting point for Stage 0.

## The game in one paragraph

You are Red Planet Sanitation's last contractor on Mars. Earth stopped answering years ago, but your contract still runs, and it says the colony site must be completely clean before anyone moves in.
The whole planet is divided into hexagonal regions, each covered in a layer of dust. The kind of dust depends on the biome: red plains, rust fields, basalt flats, glass dunes and the frost caps at the poles.
You start with a toothbrush and no money, because there is no money: everything is built from the dust you sweep and the goods your factory makes from it.
Each kind of dust is a colony level with its own generation of technology, Mk.1 to Mk.5. Along the way you uncover three buried colony bases: Westgate, Eastreach and the Vault at the south pole.
The game ends when every region on Mars is clean.

## Decisions made so far

| Topic | Decision | Detail in |
|---|---|---|
| End condition | Every region on the planet cleaned | 01, 03 |
| Lore | Last contractor; four colony bases; the colonists wake on Founding Day | 01 |
| Money | Removed, with no sell option. Everything costs resources from the hub | 03, 07 |
| Planet size | Small 15 min, medium 30 min, large 60 min to walk a full lap | 02 |
| Regions | Hexagonal cells called regions, the same size on every planet (12 m across): 42,252, 169,002 and 676,002 | 02 |
| Dust | One layer per region, 1/8 of the player's height, one kind per region set by its biome | 02 |
| Biomes | Five biomes with their own scenery; deep frost at the poles; the start is always in red plains on the equator | 02 |
| Gravity | True Mars gravity; steps never block movement; large props do | 02 |
| Colony levels | Landing (red dust), Foundry (iron sand), Quarry (basalt grit), Glassworks (glass sand), Frostline (deep frost) | 03 |
| Technology | Every tool, vehicle, robot and building comes in Mk.1 to Mk.5, one Mk per dust tier | 03 |
| Between levels | Smaller advancements unlock buildings and systems; the shop sells tools, vehicles and suit modules; research adds speed and efficiency. Upgrades happen at the hub. A handheld monitor tool can show stock and production from the field | 03, 13 |
| Tools | A required tool family for every dust, four sizes per family | 04 |
| Abilities | Two per colony level that each remove a chore (Dust tether, Ground pound, Recall, Heat aura and more); suit modules in limited slots | 04 |
| Buried colonies | Westgate in the basalt flats, Eastreach in the glass dunes, the Vault under the south frost cap | 02 |
| Robots | No limit on numbers; flat costs; limited by logistics (robot docks, catchers, power, belts); no upkeep; upgraded with the colony and never before | 05 |
| Mother Mop and Orbital sweepers | Fire dust capsules at catcher hoppers over long ranges; Orbital sweepers only at Frostline | 05 |
| Hub | Stores an unlimited amount of every resource; field storage for buffering | 06 |
| Building | With a build hammer the player buys early; snaps to a 1 m hex grid; only on finished regions; belts and pylons may cross unfinished ones on gantries; full refunds | 06, 13 |
| Factory | Belts with capacity, splitters, mergers, filters, storage, machines, production stats, build menu | 06 |
| Power and transport | Solar with real day and night, batteries, grid links, capsule launchers; transit pads for the player, buildable from Glassworks | 06 |
| Technology | JavaScript with the simulation in a Web Worker; WebAssembly only for measured hot spots. After Stage 9 the renderer moves to Babylon.js | 09, 14 |
| Milestones | 100 achievements, colony projects, advancements, research; no long grind | 03, 08 |
| Multiplayer | Designed in from the start. Built after Stage 9: email accounts, co-op for up to 4 players, then OCI servers created with Terraform, starting on Always Free and able to grow | 03, 09, 16, 17 |
| Live site | After Stage 9 the single-player game is published on a public HTTPS address | 15 |

## Documents

| File | What it covers |
|---|---|
| 01-lore.md | Story, the four colonies, tone, how lore supports every system |
| 02-world.md | Planet sizes, regions, dust, biomes and their scenery, colony sites, storms |
| 03-progression.md | Colony levels, Mk tiers, projects, advancements, research, shared and personal upgrades, pacing, the no-grind rules |
| 04-tools-and-vehicles.md | All 20 core tools, abilities and suit modules, special tools, 10 vehicles |
| 05-robots.md | Crumb, Mother Mop, Orbital sweeper, retrofits, pathfinding, limits that stop cheese |
| 06-factory.md | Hub, storage, belts, logistics, machines, power, launchers, build menu, build rules |
| 07-resources.md | All raw and processed resources, recipes, what each is used for |
| 08-achievements.md | The 100 achievements |
| 09-technical.md | Architecture for 676,000 regions, unlimited robots and later co-op |
| 10-stages.md | The build order in fourteen stages, with tasks, acceptance tests and risks |
| 11-open-questions.md | Answered questions and the few still open |
| 12-capsule-controls-hud.md | Capsule inventory, hammer as a tool, Moon Sweepers HUD references |
| 13-finish-panels-belts.md | 99% finish, sweep dust, machine and storage panels, shop, research lab, resources monitor, goal HUD, 12 m regions, 1 m hex building, gantries and stacked machine slots |
| 14-babylon.md | Stage 10: replace three.js with Babylon.js and keep the look |
| 15-live-site.md | Stage 11: publish the single-player game on a public HTTPS address |
| 16-coop.md | Stage 12: dedicated-server co-op for up to 4 players |
| 17-global-servers.md | Stage 13: OCI Always Free co-op servers with Terraform, ready to add more servers later |
| 18-kit-models.md | Stage 4A: repainted Kenney kit parts, moving machines and the contractor, and which parts later stages use |
| 19-recorded-sound.md | Stage 4B: mix recorded sounds with the current code-made ones |
| 20-coop-polish.md | After co-op: bugs from play, belt tools, menus, chat, voice, vehicles, dust and weather |
| 21-main-menu.md | Main menu layout and flow, with Moon Sweepers references and Mars mockups. Keeps the live globe. Large is always available |

## Stages at a glance

| Stage | Result | Save reset? |
|---|---|---|
| 0 | Project set up in this folder; test and balance tools | No |
| 1 | New world: big planets, biomes, 3D dust regions, Mars gravity | Yes, the last one |
| 2 | Resources instead of money, hub, tools Mk.1 to Mk.5, colony levels and research | No |
| 3 | Factory: build hammer, build menu, belts, logistics, machines, production stats | No |
| 4 | Models and sound: better machines, Landfall, ruins, contractor and recorded sounds | No |
| 5 | Robots: unlimited Crumbs, retrofits, pathfinding, Mother Mop | No |
| 6 | Solar power and long-distance capsule launchers | No |
| 7 | Buried colonies, lore, Orbital sweepers, the ending | No |
| 8 | 100 achievements and the milestone screens | No |
| 9 | Full balance pass on all three planets, phone support, polish | No |
| 10 | Babylon.js renderer, same look and saves | No |
| 11 | Single-player game on a public HTTPS site | No |
| 12 | Co-op for up to 4 players on one dedicated server | No |
| 13 | Co-op servers on OCI Always Free, with Terraform ready to add more | No |

Stage 1 changes the save format completely, so current saves cannot carry over. Every later stage keeps saves working. Stages 10 to 13 start only after Stage 9 is done.

All numbers in these documents are first-pass values. Stage 0 builds a balance simulator, and every stage ends by checking pacing with it.
