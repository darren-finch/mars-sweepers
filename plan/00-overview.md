# I Want A Promotion: implementation plan

Version 2, 28 December 2026, with the BCI rewrite planned on 30 December 2026. This folder holds the full plan for I Want A Promotion.
The current playable build is in `current-build/` and is the starting point for Stage 0.

Plan 25 is built, so the paragraph below is the story in the game.

## The game in one paragraph

You are a janitor for Big Capitalist Incorporation. You sweep rooms on Earth for $15 an hour and you want a promotion. Your boss sends you to Mars. You thought that meant one colony site. The blueprints cover the whole planet.
The whole planet is divided into hexagonal regions, each covered in a layer of dust. The kind of dust depends on the biome: red plains, rust fields, basalt flats, glass dunes and the frost caps at the poles.
You start with a toothbrush and no money in play: everything is built from the dust you sweep and the goods your factory makes from it.
Each kind of dust is a colony level with its own generation of technology, Mk.1 to Mk.5. Along the way you uncover three buried BCI survey bases: Westgate, Eastreach and the Vault at the south pole.
Ledger, your BCI assistant, talks you through the job. The first release is Mars. After Frostline you build an Earth rocket, fly home, and become Super Senior Janitor. The boss sends you back for a long storm postgame. CEO waits until the full solar-system release. Detail is in plan 26.

## Decisions made so far

| Topic | Decision | Detail in |
|---|---|---|
| End condition, now | First release: Mars campaign, Super Senior Janitor, then the storm postgame. CEO waits for the full solar-system release | 01, 03, 25, 26 |
| Lore | BCI janitor, refused promotion, Ledger, whole-planet blueprints, later Super Senior Janitor and CEO | 01, 22, 25, 26 |
| Money | Removed from play, with no sell option. Everything costs resources from the hub. Wages are spoken in the story only | 03, 07 |
| Planet size | Small 15 min, medium 30 min, large 60 min to walk a full lap | 02 |
| Regions | Hexagonal cells called regions, the same size on every planet (12 m across): 42,252, 169,002 and 676,002 | 02 |
| Dust | Open ground is about 1/8 of the player's height. After plan 25, dust piles around rocks, never sits under collidable obstacles, and can hide buried finds. One kind per region, set by its biome | 02, 25 |
| Biomes | Five biomes with their own scenery; deep frost at the poles; the start is always in red plains on the equator | 02 |
| Gravity | True Mars gravity; steps never block movement; large props do | 02 |
| Colony levels | Landing (red dust), Foundry (iron sand), Quarry (basalt grit), Glassworks (glass sand), Frostline (deep frost) | 03 |
| Technology | Every tool, vehicle, robot and building comes in Mk.1 to Mk.5, one Mk per dust tier | 03 |
| Between levels | Smaller advancements unlock buildings and systems; the shop sells tools, vehicles and suit modules; research adds speed and efficiency. Upgrades happen at the hub. A handheld monitor tool can show stock and production from the field | 03, 13 |
| Tools | A required tool family for every dust, four sizes per family | 04 |
| Abilities | Two per colony level that each remove a chore (Dust tether, Ground pound, Recall, Heat aura and more); suit modules in limited slots | 04 |
| Buried bases | Westgate in the basalt flats, Eastreach in the glass dunes, the Vault under the south frost cap. BCI survey ruins | 02, 01 |
| Robots | No limit on numbers; flat costs; limited by logistics (robot docks, catchers, power, belts); no upkeep; upgraded with the colony and never before | 05 |
| Mother Mop and Orbital sweepers | Fire dust capsules at catcher hoppers over long ranges; Orbital sweepers only at Frostline | 05 |
| Hub | Stores an unlimited amount of every resource; field storage for buffering | 06 |
| Building | With a build hammer the player buys early; snaps to a 1 m hex grid; full refunds. After plan 25, buildings may stand on dust, placing one clears the dust under it, and a new world has dust immediately outside the Landfall hub. Belts and pylons may cross unfinished ground on gantries | 06, 13, 25, 26 |
| Factory | Belts with capacity, splitters, mergers, filters, storage, machines, production stats, build menu | 06 |
| Power and transport | Solar with real day and night, batteries, grid links, capsule launchers; transit pads for the player, buildable from Glassworks | 06 |
| Earth rocket | Buildable after Frostline. Flies home for Super Senior Janitor. The Venus rocket is a later ship | 03, 25, 26 |
| Long game | First release is Mars campaign, storm postgame, then infinite research and throughput records. CEO later. Solar-system release does not nerf Mars | 26 |
| Wildlife | Later update. Optional Martian wildlife, world-creation difficulty, campaign dormancy, postgame factory raids | 27 |
| Technology | JavaScript with the simulation in a Web Worker; WebAssembly only for measured hot spots. Stay on three.js. Babylon.js is parked | 09, 14 |
| Milestones | 100 achievements, colony projects, advancements, research; no long grind | 03, 08 |
| Multiplayer | Designed in from the start. Email accounts, co-op for up to 4 players, OCI servers created with Terraform | 03, 09, 16, 17 |
| Live site | The co-op machine can serve the game. Stage 11 stays parked with Babylon unless the owner asks | 15 |
| Next build | Plan 27: terrain, collision, hands, tools, whirl grit, cinematics, speech sounds, testing skip, power lines, stuck fallback. Regions stay 12 m | 27 |
| After 27 | Plan 28: exclusive alpha. Finished sign-in, live OCI servers, Windows accounts, profile, lifetime stats, account achievements, skins | 28 |
| Parked | Stage 9 balance, Stage 10 Babylon.js, plan 23 AI models | 10, 14, 23 |

## Documents

| File | What it covers |
|---|---|
| 01-lore.md | BCI story, Ledger, the four Mars bases, tone |
| 02-world.md | Planet sizes, regions, dust, biomes and their scenery, colony sites, storms |
| 03-progression.md | Colony levels, Mk tiers, projects, advancements, research, shared and personal upgrades, pacing, the no-grind rules |
| 04-tools-and-vehicles.md | All 20 core tools, abilities and suit modules, special tools, 10 vehicles |
| 05-robots.md | Crumb, Mother Mop, Orbital sweeper, retrofits, pathfinding, limits that stop cheese |
| 06-factory.md | Hub, storage, belts, logistics, machines, power, launchers, build menu, build rules |
| 07-resources.md | All raw and processed resources, recipes, what each is used for |
| 08-achievements.md | The 100 achievements |
| 09-technical.md | Architecture for 676,000 regions, unlimited robots and later co-op |
| 10-stages.md | The live roadmap: now, later, parked |
| 11-open-questions.md | Current answers and the questions still open |
| 14-babylon.md | Parked: replace three.js with Babylon.js. Do not start unless the owner asks |
| 15-live-site.md | Parked live-site notes. OCI hosting is the next host job |
| 16-coop.md | Dedicated-server co-op for up to 4 players |
| 17-global-servers.md | OCI Always Free co-op servers with Terraform |
| 22-story-intro.md | Moved. The Mars lore pass now lives in 25-bci-mars.md |
| 23-ai-models.md | Parked, still planned: AI models pass |
| 24-solar-system-steam.md | Later worlds, freight, Steam client. Not a lore pass. Mars comes first |
| 25-bci-mars.md | Built. The Mars lore and feel pass: opening, Ledger, Earth rocket, Super Senior Janitor. Refs in style-refs/plan-25 |
| future/26-long-game.md | Future release: Mars postgame, Overtime Issue, later CEO. Keep updated as the game progresses |
| 27-terrain-collision.md | Next: terrain, collision, hands, tools, whirl grit, cinematics, speech sounds, testing skip, power ghost lines, stuck fallback |
| 28-alpha-profile.md | Exclusive alpha: finished sign-in, live OCI servers, Windows accounts, profile, lifetime stats, account achievements, skins |
| 29-blueprints-logistics.md | Planned: Mk.3 logistics docks, crates, builder and logistics robots, blueprint ghosts, master builder drone, robot retirement |
| 30-wildlife.md | Later: optional Martian wildlife, world difficulty, defense. Do not start unless the owner asks |
| future/ | Later-release plans. Not current work. Keep them updated as the game progresses |
| archive/ | Finished stage briefs, HUD pictures, menu pictures, and old prompts |

## Roadmap

| Order | Work |
|---|---|
| Now | Plan 27: terrain, collision, hands, tools, whirl grit, cinematics, speech sounds, testing skip, power lines, stuck fallback |
| Next | Plan 28: sign-in, live OCI servers, Windows accounts, profile and skins |
| Later | Plan 29, then plan 30. Then the Mars postgame, solar-system release and CEO |
| Parked | Balance, Babylon.js, AI models |

Finished stages 0 to 8 and 12 to 13 are in `plan/archive/`. Saves from Stage 1 onward keep working.

All numbers in these documents are first-pass values. The full Stage 9 balance pass is parked.
