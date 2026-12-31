# 30. Martian wildlife and world difficulty

Owner request, 31 December 2026. This is a later update. It comes after plan 27, plan 28 and plan 29. Do not build it during those passes, OCI hosting, or the Mars postgame unless the owner asks.

Read `plan/01-lore.md`, `plan/02-world.md`, `plan/03-progression.md`, `plan/04-tools-and-vehicles.md`, `plan/06-factory.md`, `plan/09-technical.md`, `plan/16-coop.md` and `plan/future/26-long-game.md` with this file.

The game today has no player health, building damage, weapons, or wildlife. Saves are version 17 until plan 27. Co-op protocol is 8. New world currently chooses Contract or Creative, then small, medium, or large.

## What this update is

Optional Martian wildlife that lives under the dust, reacts to cleaning and industry, and, in the postgame, raids factories as part of keeping Mars clean.

World creation also gains difficulty. After planet size, the player picks a janitor preset, or opens Advanced and sets each knob alone.

Cleaning the planet stays the job. Wildlife adds tension, logistics, and a reason to automate defense. A Contract world with wildlife off still plays as today’s janitor game.

## Owner decisions

| Choice | Decision |
|---|---|
| Optional | Chosen at world creation. Existing saves stay wildlife-free |
| Difficulty | Size, wildlife, storms, and unlock mode. Presets plus Advanced |
| Presets | Noob Janitor, Novice Janitor, Professional Janitor, I AM JANITOR |
| Creatures | Original, biologically grounded Martian wildlife |
| Pressure | Habitat disturbance and industrial resonance |
| Hostility | Not every creature is hostile |
| Campaign | Mostly dormant. Keep factories off colonies |
| Postgame | Raids on working factories, with the hold |
| Defense | Aggressive and preventative both work |
| Main loop | Cleaning stays central |
| Money | Still not a play currency. Open kit spends hub goods |
| Worlds | Mars only for this update |

The six named creatures below are starting concepts, not a frozen roster.

## Design pillars

- Cleaning the planet stays the job.
- A Contract world with wildlife off still plays as today’s janitor game.
- Existing saves stay wildlife-free, with today’s storms and advancement deliveries.
- Tone stays dry BCI comedy. Ledger files wildlife as a site hazard. No gore, and no military shooter framing.
- Models stay hand-built in the plan 25 low-poly look. Kenney weapons and aliens stay unused.
- Every tunable number lives in `src/data/`.

## World creation

Keep Contract vs Creative, then expand Create world.

1. Choose Contract or Creative.
2. Name the world and pick Small, Medium, or Large.
3. Pick a janitor preset.
4. Optional Advanced panel to change each knob on its own.

Planet size stays a separate choice from the preset.

### Knobs

| Knob | Choices | Today’s rule |
|---|---|---|
| Planet size | Small, Medium, Large | Unchanged |
| Wildlife | Off, or On with Easy / Medium / Hard / Legendary | Off |
| Storms | Gentle, Normal, Harsh | Normal: every 15 to 25 minutes, about a quarter of the planet, 2 minutes |
| Unlocks | Deliveries, or Open kit | Deliveries: today’s advancement chain at the research lab |

**Gentle storms** are rarer and lighter. **Harsh storms** are more frequent, longer, and heavier. After the postgame exists, Harsh also restains harder.

**Open kit** lets the player buy any item of the current colony level as soon as the hub holds the goods. Colony projects still raise the level. Research ranks stay optional speed and efficiency steps.

### Suggested preset defaults

All numbers live in `src/data/` and can be retuned.

| Preset | Wildlife | Storms | Unlocks |
|---|---|---|---|
| Noob Janitor | Off | Gentle | Open kit |
| Novice Janitor | Easy | Normal | Deliveries |
| Professional Janitor | Medium | Normal | Deliveries |
| I AM JANITOR | Legendary | Harsh | Deliveries |

Professional Janitor is the intended wildlife campaign, and the default highlighted preset for a new Contract world.

Today’s exact Contract rules remain available in Advanced: wildlife off, normal storms, deliveries.

Creative still unlocks every tool and building and still earns nothing. Creative can still turn wildlife and storms on.

World records store the chosen knobs. The saved-worlds list shows size, Contract or Creative, and the preset or Custom. Co-op worlds use the same knobs. The host sets them at creation.

Phone layout keeps 44 px buttons. Advanced must fit the left menu panel without covering the globe.

This menu work can ship before wildlife if the owner wants the difficulty screen earlier. Storm and unlock knobs do not need combat.

## Wildlife ecology

Wildlife is a seeded world layer, like rocks and finds. Colonies live in compact lists, never one object per region. Landfall starts with a clear radius so the first hour is still sweeping.

Nests show on scan and on the orbit map once discovered. Undiscovered colonies stay hidden until dust comes off or a Walker trail gives them away.

### Two pressures

**Habitat disturbance.** Sweeping dust, finishing regions, and placing buildings near a colony expose burrows and displace grazers.

**Industrial resonance.** Belts, machines, vehicles, docks, and launchers raise a local vibration field. Resonance Walkers investigate it. Loud factories draw more attention than a quiet broom.

A hidden per-sector threat value rises with those two sources and falls when the player uses dampeners, leaves colonies alone, or clears a raid. Campaign threat grows slowly. Postgame threat grows with megabase size, pits, and recovery fleets.

This replaces a Factorio-style pollution cloud. The planet reacts to the job itself: taking the dust, and running the factory that takes it.

### Campaign vs postgame

**Campaign.** Colonies sit in the world. Grazers feed. Stalkers hide. A player who sweeps past a nest and keeps the factory away can finish Mars with little fighting. Building or running heavy industry inside a colony’s territory wakes a local response. Raids stay rare and small.

**Postgame.** After Super Senior Janitor, huge storms, pits, and a planet-wide factory raise resonance. Colonies send raids at working factories. Defense becomes part of the hold, alongside recovery from restain.

Wildlife off skips nests, threat, raids, and combat unlocks.

### Look

Deliberately designed, realistic low-poly creatures with angular geometry, distinct silhouettes, and believable anatomy.

- Adapted to surviving beneath the harsh Martian surface.
- Anatomical inspiration from desert beetles, horseshoe crabs, giant isopods, burrowing insects, and other extremophiles.
- Mineral-like exoskeletons, overlapping armoured plates, recessed sensory organs, and specialized digging appendages.
- Earthy colours: rust red, basalt gray, burnt orange, sandstone, and muted amber.
- No exaggerated insect jaws, bright green acid, generic alien monsters, or Factorio biter lookalikes.

### Starting creature concepts

Treat these as the first roster to tune, not a closed list.

| Creature | Appearance | Behaviour |
|---|---|---|
| Regolith Grazer | Small, armoured, six-legged, shovel-shaped head | Feeds on surface dust. Mostly ignores the player. Can clog hoppers and chew exposed belts if a nest is disturbed |
| Slate Stalker | Agile quadruped, flattened angular carapace like Martian rock | Camouflages and ambushes isolated contractors and parked vehicles. Weak in a lit, busy yard |
| Tunnel Crown | Segmented subterranean body, crown of digging appendages | Burrows under belts and slabs, then surfaces when the ground is swept or a machine starts |
| Resonance Walker | Tall, slender, four-legged, vibration-sensitive sensory fins | Detects machinery and walks toward running factories. Deterrent towers and dampeners turn it aside more cheaply than killing it |
| Basalt Bulwark | Massive, slow, thick overlapping mineral armour | Postgame and high difficulty. Threatens walls, turrets, and large halls |
| Dust Sail | Lightweight airborne body, angular sail-like membranes | Rides storm fronts and local weather. Snags exposed launchers, solar, and open belts |

Each species gets its own territory, senses, diet, and response. Grazers and some Walkers can be steered away. Stalkers, Crowns, and Bulwarks are the ones that force a fight.

## Combat, kit, and defense

Cleaning tools stay cleaning tools. Combat kit is a separate shop line, unlocked only in worlds with wildlife on.

### Player

- Personal health and armour. A downed contractor wakes at the nearest hub. Ledger files an incident. No gore. Backpack stays.
- First-person weapons sit on the hotbar like other tools. Left click fires while a weapon is in hand. Sweep stays on cleaning tools.
- Suggested first weapons, Mk-tied: a short pest prod at Landing, a plate slug carbine at Foundry, a breaker lance at Quarry, a sonic disruptor at Glassworks, a thermal cutter at Frostline.
- Armour is personal kit: work suit, plate vest, sealed carapace, later storm-and-plate layers.
- Ammo is factory goods: slugs, plates, grit shot, glass cells, thermal charges. Belts can feed turrets the same way they feed machines.
- Jump jets and vehicles stay usable in a fight. Combat vehicles are extra, not a replacement for sweepers.

### Colony defense

BCI janitor names for the owner’s list:

| Building or system | What it does |
|---|---|
| Seismic watch | Pings burrows and incoming Walkers |
| Turret | Takes ammo from a belt or a nearby crate |
| Deterrent tower | Pushes Walkers and Grazers off a yard without a kill |
| Patrol dock | Sends patrol drones, same timed-job idea as Crumbs |
| Reinforced wall | Plated ranks that soak a raid |
| Vibration dampener | Lowers local resonance |
| Escort rack | Lets a sweeper vehicle carry a light turret |
| Threat page | Orbit map and resource monitor show sector threat |
| Repair bay | Patches damaged buildings from hub goods. Repair drones can do the same job in the field |

Players can lean preventative (dampeners, deterrents, nest clearance by sweeping far around a colony) or aggressive (turrets, patrols, nest raids). Both must be able to hold a postgame factory.

### Damage and repair

- Buildings, belts, robots, and vehicles gain durability.
- Raids damage and can wreck a building. Wrecked buildings drop remaining goods as packages. Repair costs goods and time.
- Landfall hub and the Earth rocket stay fixed and unbreakable, same as today’s hammer rule.
- Demolition still refunds in full when the player chooses it.

### Vehicles and robots

- Existing sweepers stay sweepers.
- Add a small combat line later in the same Mk ladder: a Foundry scout with a pintle gun, a Quarry escort, a Frostline yard crawler.
- Crumbs still sweep. Patrol drones fight. Mother Mops stay logistics.

## Factory, resources, co-op, saves

- New goods and recipes live in `src/data/`. Ammo and armour spend existing plates, grit, glass, circuits, and later frost goods so the budget rule still holds.
- Wildlife, nests, threat, building health, and world knobs are colony or world state. Health, armour, ammo, and weapons are personal.
- Every shot, place, repair, and raid result goes through `act()`. Co-op adds those commands in `server/room.js`, snapshot fields in `src/sim/snapshot.js`, and a `PROTOCOL` bump.
- Simulation stays deterministic and inside the 4 ms budget. Far wildlife ticks as nest counts and raid jobs, the same idea as far robots. Cap live creatures so 2,000 robots still hold.
- New save version with a migration: old worlds load as wildlife off, normal storms, deliveries, full building health, full player health.
- Creative and wildlife-off worlds hide combat HUD, combat shop tabs, and nest scan marks.
- No per-region objects. Up to 676,002 regions.

## Story and achievements

- Survey logs can mention tracks, sheds, and “do not sweep the cracked ground” without turning the game into a mystery plot.
- Ledger lines stay short: first nest, first raid, first turret, postgame “they noticed the factory”.
- Keep the 100 campaign achievements stable. Add a wildlife set after that, plus postgame defense records. Creative still earns nothing.
- BCI still does not explain the dust. Wildlife is a site hazard on the posting, not a new mystery spine.

## Suggested build order

Do not start this ahead of OCI or the Mars postgame unless the owner asks.

1. World creation presets and Advanced knobs, including storm persistence and open kit. Wildlife can stay off in this slice.
2. Nest generation, scan marks, habitat and resonance threat, dormant campaign wildlife.
3. Player health, weapons, armour, ammo, downed-and-wake.
4. Building health, turrets, walls, repair.
5. Full creature roster, patrols, deterrents, dampeners, threat map.
6. Postgame raids tied to plan 26 storms, pits, and the hold.
7. Co-op check, look photos of creatures and turrets, hands photos of weapons, balance pass on threat vs factory size.

Each slice loads on all three planet sizes, keeps old saves working, and updates `CHANGELOG.md`.

## Defaults used where the owner did not specify

- Existing saves: wildlife off, today’s storms, today’s deliveries.
- Downed contractor wakes at the nearest hub with kit intact.
- Landfall hub and Earth rocket cannot be destroyed.
- Open kit still requires the matching colony level.
- Professional Janitor is the default highlighted preset for a new Contract world.
- Combat is first person and uses the current hotbar.
- This update stays Mars-only.

## Still open

Questions 70 to 78 in `plan/11-open-questions.md`. Use the suggested default unless the owner answers.

## Done when this update is built

- A new world can pick a janitor preset or set Advanced knobs, and the save keeps those knobs.
- Wildlife off plays as today’s janitor game, with no combat HUD.
- Campaign wildlife stays mostly dormant unless the player builds or runs industry on a colony.
- Postgame wildlife raids working factories, and both preventative and aggressive defense can hold.
- Cleaning remains the main loop. The campaign can still be finished without living in a fight.
- Old saves load wildlife-free.
- Co-op stays in sync. `npm run coop-check` passes.
- The game loads on all three planet sizes with no console errors.
- `CHANGELOG.md` records what was tested.
