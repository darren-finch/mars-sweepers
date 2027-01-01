# 06. Factory, power and building

## The hub

- **Storage:** every colony hub (Landfall, and Westgate, Eastreach and the Vault once online) stores an unlimited amount of every resource.
- **One shared inventory:** all hubs share it. Anything built anywhere draws from it, and the build menu always shows what you have.
- **Landfall:** the hand chute stays inside. Belts meet six outdoor deposits, one per region face. Each has an orange intake and a neighbouring blue output. Each port carries a painted arrow on its side, pointing along the flow: orange into the building, blue out. A hub output has no stacked slots. No belt passes through the hall.
- **Delivery:** hold E at the physical deposit station, or at a hopper, to unload every tool tank, everything stacked in the hotbar and backpack, and the current vehicle. A hopper keeps whatever will not fit. Hold E at a storage crate to empty only the tool in hand and the current vehicle. Belts, capsules, robots and the fitted Dust tether deliver automatically.
- **Colony projects** share the hub. Everything in it counts towards the current phase and stays free to build with. The goods are used in one go, when the whole phase is ready and the project is running. The project screen can hold any item, which stops the phase from using it.
- **Resources monitor:** an interactable screen in the shop shows hub stock and production, the same views as the old Colony Hub stock and Production tabs. A remote resource monitor can be bought on Landing for 50 kg of red dust. It is a hotbar tool like the build hammer. With it in hand, right click shows the same stock and production rates from anywhere.

## Never running out

Dust is finite, so the game has safeguards against a player using up a resource the colony still needs. The budget rule prevents it; regrowth guarantees it can never block progress.

| Safeguard | Unlocked | What it does |
|---|---|---|
| Budget rule | — | Everything required to finish the game (colony projects, required advancements, the minimum gear) uses at most 35% of the planet's supply of each dust. Checked by the balance simulator as a hard test |
| Reclaimer | Foundry advancement | Breaks any processed item back into the raw dust it came from at 50% return, slowly. A rescue, not a strategy |
| Dust trap | Foundry advancement | Placed on a finished region, it gathers that biome's dust from the air forever: 0.3 kg a second, three times that during storms. Mk upgrades follow the biome's tier |
| Dust pit | Mars postgame, later | Infinite farm of one biome's dust. See plan 26 |
| Biome regrowth | Always on | The final guarantee. See below |

### Biome regrowth

This should only happen in exceptional cases. If it does, the player is never stuck.

- **Checked:** whenever the hub's stock changes and whenever a region finishes.
- **Trigger:** a resource needed by the next colony project phase, or by a required advancement, runs out completely. "Runs out" means the hub's stock, plus everything left to make from processed goods in the hub, plus all the dust of that kind still on unfinished regions, is less than what is still needed.
- **What happens:**
  - A third of all the finished regions of that biome type, across the whole planet, regrow their dust. For example, if basalt grit runs out, a third of every finished basalt flat on Mars regrows. Regions are chosen in whole patches.
  - Other biome types are never touched: running out of basalt never puts dust back on red plains, glass dunes or frost caps.
  - Regions with buildings are never chosen. Belts and pylons on stilts are fine.
  - Regions closest to the player's hoppers are chosen first.
  - This is the only time a finished region ever gets dust again.
- **Progress:** regrown regions count as unfinished. The planet's clean percentage drops a little, but achievements already earned stay earned.
- **The message:** Ledger tells the player plainly, for example: "Supply alert. The colony has run out of basalt grit, and the Glassworks project still needs 4,200 kg of basalt fiber. Good news: the winds have refilled a third of the basalt flats. They're marked on your map."
- **Repeats:** it can happen again if needed, at most once per resource per colony level.

## Field storage

- **Storage crate** (Landing): 5,000 kg of up to four items. It works as a drop-off for your tank and vehicle, and outputs to a belt.
- **Logistics crate** (Quarry, plan 29): a larger crate on the logistics network. Builder robots take construction parts from it. Logistics robots restock it from other logistics crates and from goods on the ground.
- **Silo** (Quarry): 100,000 kg of one item. It outputs to a belt and can be set to "fill first" or "pass through".
- **Uses:** buffers between machines, overflow when a belt backs up, and somewhere to empty your tank far from a hub.

## Build rules

- **Hex build grid:** buildings and belts snap to a 1 m hex grid, separate from the 12 m regions. Footprints are whole metres; see archive/13-finish-panels-belts.md.
- **Today, until plan 25 ships:** a building needs every region under it finished.
- **After plan 25:** a building may stand on dusty ground. Placing it clears the dust under the footprint and sends that dust to the hub. The player never sweeps under a building. Placing a building does not by itself finish a region. Question 61 is answered yes.
- **Belts, gantries, pylons and transmission towers** may stand over unfinished regions. Robots and players clean underneath them, so long routes never wait for the land. Dust under a belt stays until swept. Dust under a building is cleared when the building is placed.
- **Plenty of room:** red plains cover about 30% of the planet and can be finished from the start (see 02-world.md). Today Landfall begins with 37 clean regions. After plan 25, a new world has dust immediately outside the hub, and the factory can start in that dirt.
- **Removing** a building returns 100% of its materials, buffered items and connected belt cargo to the contractor’s free slots. Excess stays in a package on the ground. Press F to collect what fits; packages persist across saves until empty. Unpaid plans never issue refunds.
- **Wildlife worlds, later:** buildings, belts, robots and vehicles gain durability. Raids can damage or wreck a building. Wrecked buildings drop remaining goods as packages. Repair costs goods and time. The Landfall hub and the Earth rocket stay fixed and unbreakable. Demolition still refunds in full. Defense buildings and repair are in plan 30.

## Belts and logistics

### Belts

- **Either end first:** a belt can start at any output or input, including Landfall’s. Looking at the side of a machine means the port on that side. Goods always run towards the input.
- **Turning:** the wheel or R points the first metre of a belt that starts on the ground or on another belt. A port decides for itself. The wheel never changes tools while a belt is being laid.

| Belt | Tier | Capacity | Unlocked |
|---|---|---|---|
| Belt Mk.1 | Red | 15 kg/s | Landing |
| Belt Mk.2 | Iron | 40 kg/s | Foundry |
| Belt Mk.3 | Basalt | 100 kg/s | Quarry |
| Belt Mk.4 | Glass | 250 kg/s | Glassworks |
| Belt Mk.5 | Frost | 600 kg/s | Frostline |

- **Routing:** belts run cell to cell on the 1 m hex build grid, so a belt can leave a cell in up to six directions. Standard deck heights are 1 m, 2 m, 3 m and 4 m. Stacked belts share a gantry. A ramp tower changes deck by 1 m. See archive/13-finish-panels-belts.md.
- **Appearance:** treads move in the direction of travel. Nearby loads show recognizable goods or marked dust containers on the metre that actually holds them, moving at belt speed. A load stays one load until a splitter or merger handles it. Respect reduced motion.
- **Placing:** start and end on open ground, the end of a belt, the start of a belt, or an appropriate machine port. A new belt cannot tap the middle or the side of a run; use a splitter or merger for that. The first click may be either end: an input locks the destination, then the route runs from the source. Before the first click, the ghost is the first metre of belt. Goods move from the source to the sink and queue at open ends. The preview shows length, deck and cost. Drop any building that has both an input and an output onto a compatible run to splice it in, without losing cargo or paying for the belt twice. Splitters, mergers, filters and priority splitters still splice the same way.
- **Upgrading:** select a belt line and choose Upgrade. The whole line is upgraded in one action if the hub has the parts.

### Logistics buildings

| Building | Unlocked | What it does |
|---|---|---|
| Hopper | Landing | Drop-off point. Hold E to empty every tool and your backpack. A belt carries the goods away. Mk.3 and up still catch capsules, more slowly than a receiver |
| Splitter | Landing | One input, up to three outputs. Each arriving load goes to the next open belt, which stays even over time. Each free output can take its own belt |
| Merger | Landing | Up to three inputs, one output |
| Filter splitter | Foundry | Three outputs. The player picks an item and which output it leaves by. Everything else shares the other two |
| Priority splitter | Foundry | Three outputs. The player picks the one to fill first. Overflow goes to the others |
| Ramp tower | Landing | Lifts or lowers one belt by 1 m. The belt runs straight through it |
| Belt bridge | Quarry | Lets one belt hop over another at the same height. It does not change height |
| Unloader | Quarry | Takes items out of a crate, silo or hub onto a belt, so goods stored in a hub can feed a factory |
| Robot dock | Landing (with the Crumb robot) | Home for Crumb robots: 8 slots at Mk.1 up to 24 at Mk.5, a dust buffer, needs power and a belt or launcher out. See 05-robots.md |
| Priority beacon | Landing | Tells robots where to work first |
| Static fence | Quarry | Stops storm drift in a radius |
| Seismic watch, turret, deterrent tower, patrol dock, reinforced wall, vibration dampener, escort rack, repair bay | Wildlife worlds, later | Defense and repair. See plan 30 |

### Long-distance transport: capsule launchers

| Launcher | Range | Rate | Unlocked |
|---|---|---|---|
| Launcher Mk.2 | 300 m | 20 capsules a minute | Foundry |
| Launcher Mk.3 | 800 m | 30 a minute | Quarry |
| Launcher Mk.4 | 2 km, over the horizon | 45 a minute | Eastreach online |
| Launcher Mk.5 | Anywhere on the planet | 60 a minute | Frostline |

- **Payload:** a capsule holds 100 kg (Mk.2) to 800 kg (Mk.5).
- **Pairing:** each launcher is linked to one receiver, or to a catcher hopper. Pick it from the list on the launcher's panel, choose it from above with the overhead camera, or use the hammer's **Link** tool and click the pair. Many launchers can share one receiver. Launchers and receivers can have names. Plan 29 can reuse the overhead camera.
- **Loading:** a launcher waits for a full capsule, or fires what it has after 10 seconds. It holds fire when the receiver has no room, so nothing is ever lost.
- **Power:** launchers need it.
- **Visible:** the arc of each link is shown in the world and on the orbit map.

### Transit pads

- **What they are:** fast travel for the player through the colony's old tube network.
- **Colony pads:** each base gets a pad when it comes back online, starting with Westgate. Landfall has one from the start, unused until a second pad exists.
- **Buildable pads:** from Glassworks (an advancement), the player can build their own pads on legal building ground, to reach far work areas. Each needs power.
- **The ride:** step on a pad, pick any other pad, and ride a pod for 20 to 40 seconds, depending on distance.
- **People only:** pads carry players, never goods or vehicles. Moving goods is the factory's job.

## Machines

Recipes are in 07-resources.md.

| Machine | Tier | Size | Power |
|---|---|---|---|
| Kiln | Red | 4 m | None at Mk.1, small from Mk.2 |
| Smelter | Iron | 4 m | Medium |
| Press | Iron | 4 m | Small |
| Recycler | Iron | 4 m | Small |
| Spinner | Basalt | 4 m | Small |
| Assembler | Basalt | 8 m | Medium |
| Refinery | Glass | 8 m | Large |
| Melter | Frost | 4 m | Medium |
| Electrolyzer | Frost | 8 m | Large |
| Mixer | Frost | 4 m | Small |
| Fabricator | Frost | 8 m | Large |
| Rocket works | Frost | 12 m, the Vault only | Very large |
| Earth rocket pad | Frostline, after plan 25 | Landfall | Ride home for Super Senior Janitor. The Venus rocket is a later ship |

Every machine has visible input slots stacked on a feed column, one slot per ingredient, at the matching belt deck. The rocket works has four slots. Details are in archive/13-finish-panels-belts.md.

- **Mk upgrades:** every machine can be upgraded to the current Mk. Each Mk adds 50% crafting speed and unlocks that tier's recipes in multi-tier machines (the Kiln makes bricks at Mk.1 and basalt tiles from Mk.3, for example).
- **Recipe choice:** a machine runs the recipe you pick, or "auto": whatever its inputs allow, preferring higher value. Changing the recipe drops what the new one cannot use in a package beside the machine, and a slot never holds two ingredients. Each slot shows a sample of what belongs in it.

## Power

- **Draw:** small 5 kW, medium 12, large 40 and very large 200 at a building's first Mk, plus a quarter for each Mk above it. A waiting machine draws a tenth. Kilns and robot docks need nothing at Mk.1, because Landing has no solar.
- **Solar panels:**
  - The Mk.2 panel is made from salvage and iron, and makes 15 kW in full sun.
  - Mk.4 and Mk.5 are a separate, larger building, the solar array. They use glass and silicon, and make 80 and 160 kW.
  - Output follows the sun at each panel's own position, so panels on the night side make nothing and storms cut output by 70%.
- **Battery banks:** store 3 to 24 kWh for the night, by Mk.
- **Pylons:** connect buildings within 40 m into one grid. Cables appear by themselves. Pylons and towers stand on stilts, so they can be placed on dusty ground.
- **Transmission towers** (Eastreach online): link grids up to 1 km apart. A grid that circles the planet always has a day side, which is the reward for building a planet-wide network.
- **Brownouts:** when demand is higher than supply, every machine on that grid slows down by the same share. Nothing stops dead, and nothing breaks: a grid with any source never falls below a tenth of full speed. A building with no source at all says "No power".
- **Hub baseline:** the hub supplies 40 kW to buildings within 60 m, so the first powered machines work before you build solar.
- **Older factories:** worlds saved before power existed get the solar plans, panels, pylons and battery parts for nothing when they load.

## Production stats screen

Opened from the resources monitor in the shop, or by right click with the handheld resource monitor in hand. For each item it shows:

- Made and used per minute, with a 10-minute graph.
- Which buildings make and use it.
- Problem flags on buildings: starved of an input, blocked output, no power, catcher full, belt at capacity. Clicking a flag flies the camera to the building.

## Build menu

- **Opens** in first person: with the build hammer in hand, B opens the Build window: category tabs, a card grid and a panel about the selected card. The on-screen Build button takes the hammer out first. Pick a card, aim at the ground to see the full-size 3D preview, then click, press Enter or tap Place. No overhead planner. The hammer is the first advancement, bought with red dust.
- **Categories:** Logistics · Production · Storage · Power · Transport · Robots · Colony.
- **Each entry shows:** a picture, its Mk, its cost with your current amounts beside each ingredient, its power use, and what it unlocks next.
- **Search** box, and number keys for the last nine items used.
- **Placing:** a ghost preview snaps to the 1 m hex build grid and colours the regions under it green (buildable), yellow (needs finishing, until plan 25 ships) or red (blocked). After plan 25, dusty ground that is otherwise clear is green. Belts and pylons show their route, deck and full cost. The wheel rotates a new placement. R is Move/Rotate: the building follows the cursor and the wheel turns it. X demolishes, T changes Mk or upgrades, middle click copies and right click cancels. Belt height steps through the four decks. The wheel still cycles hotbar slots when the hammer is idle.
- **Tools inside the menu:**
  - Upgrade, which works on one building or a whole selected line.
  - Copy and paste for any group of buildings, which saves layouts for reuse.
  - Demolish with a box selection, which refunds 100%.
- **Can't afford it:** the item cannot be placed. The hub must already hold every cost. The hammer still shows a preview while you aim.
