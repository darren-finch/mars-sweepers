# 13. Finish line, sweep feel, machine panels and belts

Owner follow-up after Stage 3. Copy Moon Sweepers panel layout and belt placement feel. Keep Mars Sweepers names, Mars colours and the Stage 1 look. Do not copy Moon Sweepers names. Do not start Stage 4.

**Status:** built on 29 December 2026. See `CHANGELOG.md`. Keep using the pictures below when changing these screens. Milestone feedback plays when a goal is achieved, and again when a new priority goal is assigned.

This document is the implementation brief for that revision. Open every HUD URL below before drawing a screen. Match layout, spacing and control placement. Restyle with Mars colours. Ignore money, sell panels, flags and Moon Sweepers names.

## HUD picture URLs

These are real Moon Sweepers screenshots. Each row is a clickable URL. Open the URL in a browser; do not rely on a thumbnail in chat.

| Screen | What to copy | URL |
|---|---|---|
| Storage silo panel | Opened silo HUD: slot grid beside the backpack, fill bar, output list, Send, Put all in and Take all | https://static.allthings.how/wp-content/uploads/2026/12/moon-sweepers-silo-output-setting.webp |
| Silo in a factory | Belts into and out of storage | https://tposegaming.com/wp-content/uploads/2026/12/moon-sweepers-storage.webp |
| Machine output full | In-world machine status while looking at it | https://static.allthings.how/wp-content/uploads/2026/12/moon-sweepers-chamber-output-full.webp |
| Belt snap | Blue belt ghost locking onto a building input | https://static.allthings.how/wp-content/uploads/2026/12/moon-sweepers-belt-research-lab-input.webp |
| Build mode prompts | Bottom prompts for belt, move, demolish, rotate | https://images.steamusercontent.com/ugc/16462726063208960017/8D9074B4D38EAB2A53D6D6D01C41E847EFAE745C/?imw=1920 |
| Research lab | The lab in the world. The current URL is guide art of that building | https://tposegaming.com/wp-content/uploads/2026/12/Moon-Sweepers-Research.webp |
| Research lab building | The lab standing in the world, separate from the shop | https://tposegaming.com/wp-content/uploads/2026/12/Moon-Sweepers-Research-lab-1024x576.webp |
| Shop | Supply wall: tool grid, selected-item panel, Buy, and Put back | https://tposegaming.com/wp-content/uploads/2026/10/moon-sweepers-brooms-menu-1024x576.webp |

Wiki rule for the crate: [Moon Sweepers storage silo](https://wikily.gg/moon-sweepers/buildings/storage-silo) holds goods in slots, takes any good on its input, and sends a chosen good out on its belt. The Mars crate uses 20 slots of 250 kg.

### Storage silo panel

https://static.allthings.how/wp-content/uploads/2026/12/moon-sweepers-silo-output-setting.webp

![Moon Sweepers storage silo panel](https://static.allthings.how/wp-content/uploads/2026/12/moon-sweepers-silo-output-setting.webp)

### Silo in a factory

https://tposegaming.com/wp-content/uploads/2026/12/moon-sweepers-storage.webp

![Moon Sweepers storage silo connected to belts](https://tposegaming.com/wp-content/uploads/2026/12/moon-sweepers-storage.webp)

### Machine output full

https://static.allthings.how/wp-content/uploads/2026/12/moon-sweepers-chamber-output-full.webp

![Moon Sweepers machine output full](https://static.allthings.how/wp-content/uploads/2026/12/moon-sweepers-chamber-output-full.webp)

### Belt snap

https://static.allthings.how/wp-content/uploads/2026/12/moon-sweepers-belt-research-lab-input.webp

![Moon Sweepers belt placement preview](https://static.allthings.how/wp-content/uploads/2026/12/moon-sweepers-belt-research-lab-input.webp)

### Build mode prompts

https://images.steamusercontent.com/ugc/16462726063208960017/8D9074B4D38EAB2A53D6D6D01C41E847EFAE745C/?imw=1920

![Moon Sweepers build mode HUD](https://images.steamusercontent.com/ugc/16462726063208960017/8D9074B4D38EAB2A53D6D6D01C41E847EFAE745C/?imw=1920)

### Research lab

https://tposegaming.com/wp-content/uploads/2026/12/Moon-Sweepers-Research.webp

![Moon Sweepers research screen](https://tposegaming.com/wp-content/uploads/2026/12/Moon-Sweepers-Research.webp)

https://tposegaming.com/wp-content/uploads/2026/12/Moon-Sweepers-Research-lab-1024x576.webp

![Moon Sweepers research lab building](https://tposegaming.com/wp-content/uploads/2026/12/Moon-Sweepers-Research-lab-1024x576.webp)

### Shop

https://tposegaming.com/wp-content/uploads/2026/10/moon-sweepers-brooms-menu-1024x576.webp

![Moon Sweepers supply wall shop](https://tposegaming.com/wp-content/uploads/2026/10/moon-sweepers-brooms-menu-1024x576.webp)

## Owner answers used in this brief

- Hold E deposits to hoppers. A hopper has no panel. Looking at it shows how much dust it holds against capacity.
- The storage crate behaves like the Moon Sweepers silo: a slot inventory of about 20 slots, each holding 250 kg, for 5,000 kg total. It takes items from a belt and puts items on a belt, with a filter for both in and out.
- The storage silo has one slot for one item type, and also takes items and outputs items, with filters on both input and output.
- The hopper is for the player in the early game. Robots later output to their dock or to catcher hoppers.
- V lays belts.
- The shop and the research lab are separate stations. The lab unlocks machines and technology. The shop sells suit modules, tools and vehicles, takes tools back, and recalls vehicles in front of the shop without stacking them. A bought vehicle appears outside the hub. The shop has a resources monitor with Hub stock and Production. The lab holds Colony project, Advancements and Research, minus kit purchases.
- Upgrades happen only at those stations. There is no remote Colony or research-lab panel.
- A remote resource monitor can be bought on Landing for 50 kg of red dust. It is a hotbar tool like the build hammer. With it in hand, right click opens hub stock and production rates from anywhere.

## Defaults used because they were not specified

- **V lays belts only while the hammer is in hand or build mode is on.** Ground pound uses Ctrl. B still enters build mode.
- **Tap E** opens a machine, crate, silo, the shop, the research lab or the resources monitor. **Hold E** still deposits at the hub, a hopper and a crate.
- Hopper has **no panel**. Looking at it shows fill against 1,000 kg.
- Crate keeps 5,000 kg as **20 slots × 250 kg**. Silo keeps **100,000 kg** in one slot for one item.
- Power on a machine panel shows the rated draw from [`src/data/factory.js`](../src/data/factory.js) (`No`, `Small`, `Medium`…). Live grid draw waits for Stage 6.
- **C** no longer opens a panel. Colony projects, advancements, research, kit and module fitting are done only at the shop or the research lab. **C** is free for remapping.
- The remote resource monitor is a hotbar tool with no tank. With it in hand, right click opens and closes its GUI. **Y** no longer opens production and is free for remapping.
- HUD goals, look-at lines and other player-facing HUD text are written as short sentences. Control hints show a drawn keycap icon for the bound key.
- Every goal on the HUD and in the shop, research lab, backpack upgrades and later achievement screens shows current progress toward that goal.
- A milestone plays one cue when its condition is achieved, and a second cue when a new priority goal is assigned to the player or the colony.
- The colony project is a large progress bar at the top middle of the screen. Colony project phases use the normal advancement sounds. A colony level-up plays a celebration sound and rains confetti around the player.
- Returning a tool to the shop stores it. There is no refund and no sell.
- A tool given free with a colony level appears in the shop as **Take**.
- Vehicle parking is a row of pads outside the shop. Pads are spaced for the largest vehicle. A recall or purchase uses the first free pad.
- Later hubs get the same shop, research lab and resources monitor when they come online.
- Regions already finished stay finished. Regions still in progress need 99%.
- Building stays on a **hex** grid. The build cell is a **1 m** hex. Regions become **12 m** across so 12 build cells fit across a region.
- Belts use four standard deck heights: **1 m, 2 m, 3 m and 4 m**. Stacked belts share one gantry. A ramp tower changes height by 1 m. `[` and `]` change deck while laying belts.
- Every machine has visible input slots, stacked on a feed column, one slot per ingredient, at the matching deck height. The rocket works is a normal 4-ingredient machine with a fourth slot and a fourth deck.
- Factory sizes are whole metres so they sit on the 1 m build grid.

## 1. Finish at 99%

Change [`LANDING.finish`](../src/data/landing.js) from `0.95` to `0.99`. [`src/sim/brush.js`](../src/sim/brush.js) already finishes when remaining mask units fall to `full * (1 - finish)`.

Update the glossary in [`AGENTS.md`](../AGENTS.md), [`plan/02-world.md`](02-world.md), and any other plan line that still says 95% for a finished region. [`tools/balance-sim.js`](../tools/balance-sim.js) already multiplies harvest by `LANDING.finish`.

Add a test that a region with 98% of its dust removed is unfinished and at 99% removed it finishes, survey lines and salvage included.

## 2. Rougher brush and sweep dust

Keep 72 × 72 masks and the footprint ring. Make the rim a little uneven: seeded noise on the residue radius in [`src/sim/brush.js`](../src/sim/brush.js), with the noise amount in [`src/data/landing.js`](../src/data/landing.js). Marks stay readable and still meet region edges. Update the round-mark test so a slightly ragged rim is allowed.

While sweeping, emit dust-coloured particles from the brush in [`src/render/effects.js`](../src/render/effects.js), using the biome dust colour. Skip particles when `prefers-reduced-motion` is on. Keep the brush sound.

Update [`plan/02-world.md`](02-world.md): brush marks have slightly rough edges, and sweeping kicks up dust.

## 3. Live building data on the client

[`src/sim/worker.js`](../src/sim/worker.js) currently sends only static building fields. Machine panels need `input`, `output`, `progress`, `working`, `reason`, crate slots, and silo stock.

Send a compact live report for nearby buildings on the existing 0.25 s stats tick, plus the aimed building. Do not send every building on the large planet every frame. Keep belt segment buffers in the worker.

## 4. Panels opened with E

Add look-at targeting on foot, using the same factory pick as the hammer. Show a sentence with a keycap icon, such as `[E] Open the kiln.` or `[Hold E] Deposit at the hopper.`

**Hopper:** no panel. The look-at line shows stored kg and capacity, for example `The hopper holds 420 of 1,000 kg.` Hold E still empties every tool and the backpack.

**Production machine panel** (kiln, smelter, press, and the rest), Moon Sweepers layout in Mars colours:

- Current recipe, with Auto plus every recipe this Mk can run. Multi-recipe machines: kiln, smelter, press, assembler, fabricator, reclaimer. Switching is a row of recipe buttons, not a buried list.
- Each raw ingredient in its own stacked input slot, against the 60 kg cap.
- Rated power draw.
- Crafting progress bar.
- Output buffer and output rate in kg or items per minute.
- Current problem line: starved, blocked, and later no power.

**Storage crate:** 20 slots, 250 kg each, one item type per slot. Panel shows the slot grid, input filter, output filter, and transfer with the backpack. Belts can feed it and take from it. Input filter `Any` or one item. Output filter chooses what leaves on the belt. Hold E still dumps the tool in hand and the vehicle into the crate.

**Silo:** one slot, one item type, 100,000 kg. Input filter and output filter. Keep fill-first / pass-through. Panel shows fill, filters and the stored item.

Splitters, mergers, filters, bridges and belts get a short E panel for filter or Mk, so Inspect is unused.

Remove the Layout **Inspect** card from [`src/ui/build-menu.js`](../src/ui/build-menu.js). Recipe and filter edits move onto the E panels. Move, copy and demolish stay on the hammer.

Save **version 9** in [`src/save/migrate.js`](../src/save/migrate.js): pack each crate `output` map into 250 kg slots, keep silo stock as one item, add default filters, and store belt decks, gantries and per-slot machine buffers. The 12 m grid rebuilds every region id, so saves from before this revision are deleted when the game opens. Add a test that a version 9 save round-trips.

```mermaid
flowchart TD
  look[Look at building] --> hopper{Hopper?}
  hopper -->|yes| fill[Show fill vs capacity]
  hopper -->|no| tapE[Tap E]
  tapE --> machine[Machine panel]
  tapE --> crate[Crate slots and filters]
  tapE --> silo[Silo slot and filters]
  tapE --> shop[Shop]
  tapE --> lab[Research lab]
  tapE --> monitor[Resources monitor]
  holdE[Hold E] --> deposit[Hub hopper or crate deposit]
  hammer[Hammer in hand] --> vKey[V lays belts]
  vKey --> preview[Live route preview]
```

## 5. Shop, research lab and resources monitor

Today tools, vehicles, suit modules, Mk upgrades, the rack, colony projects, advancements, research, hub stock and production all sit in one Colony panel. After an upgrade there is no way to put the old tool back. Split that work across three Landfall stations, following Moon Sweepers: the shop sells and stores kit, the research lab unlocks machines and technology.

Keep the current Tool supplies station in [`src/render/base-camp.js`](../src/render/base-camp.js) and sign it **Shop**. Add a separate **Research lab** station. Put a **Resources monitor** in the shop. Keep the Stage 1 depot look: white, rust, ink and blue, with a little extra detail on the new stations.

Looking at them shows `[E] Open the shop.`, `[E] Open the research lab.` and `[E] Open the resources monitor.`

### Shop

The shop is where the player buys suit modules, tools and vehicles. Costs stay hub resources. There is still no money and no sell.

Copy the supply-wall layout: a card grid, a selected-item panel, and large Buy / Take / Put back buttons. Restyle with Mars colours. Tabs: **Tools**, **Suit**, **Vehicles**.

- Tools, special tools, the build hammer, suit modules and vehicles that used to unlock from Advancements or Research are bought here. Family order stays: a later tool in a family needs the one before it.
- Every shop card shows current progress: hub stock against each cost, the current Mk against the next Mk, and suit slots filled against slots available. A locked card shows progress toward the unlock it is waiting on.
- Colony-level gifts, such as the Fridge magnet, appear as a free **Take**.
- Mk upgrades for owned tools and vehicles are bought here.
- Suit modules are bought here, then fitted or removed here. Slot count still follows colony level.
- Buying a tool puts it in hand if a hotbar slot is free, otherwise in the backpack, otherwise on the shop rack.
- **Put back** returns a carried tool to the shop rack. The tank stays with the tool. The player can take it again later. This is how a spare goes back after an upgrade.
- Buying a vehicle parks it on a free pad outside the shop. The player walks out and boards it.
- The shop can **Recall** any owned vehicle to a free pad in front of the shop. Recall keeps the dust in the tank. A vehicle with a driver cannot be recalled until they get out.
- Recalled and newly bought vehicles never occupy the same pad or overlap. If every pad is taken, the next vehicle waits on a further pad in the same row.

The Colony **Suit and fleet** tab goes away. The rack lives in the shop.

### Research lab

The research lab unlocks machine blueprints and technology. E opens a panel with three tabs, taken from today’s Colony HUD:

- **Colony project**
- **Advancements**, without tool, vehicle or suit-module unlocks
- **Research**, without tool unlocks

Factory advancements keep their chain. If a later factory unlock currently waits on a tool, it waits on that shop purchase instead. The lab opens only with E at the station.

Every lab card shows current progress. A colony project phase shows delivered against needed for each item, with a progress bar. An advancement shows hub stock against each cost. A research line shows the current rank against the cap, and hub stock against the next rank’s cost. A locked card shows progress toward the unlock it is waiting on.

### Resources monitor

The resources monitor in the shop is interactable. It shows the same **Hub stock** and **Production** tabs as the Colony HUD today.

The shop also sells a **remote resource monitor** on Landing for 50 kg of red dust. It is a special tool, handled like the build hammer: it sits on the hotbar, in the backpack or on the shop rack, and it has no tank. Buying it puts it in hand if a hotbar slot is free, otherwise in the backpack, otherwise on the shop rack.

With the monitor in hand, **right click** opens its GUI: the same Hub stock and Production tabs as the shop monitor. Right click again, or Esc, closes it. The GUI shows stock and rates. It does not buy upgrades. Left click does nothing useful with the monitor in hand. The HUD hint says to right click to open the monitor.

The shop wall monitor still opens with E at the station. The handheld tool is how the player reads stock and rates in the field.

### Colony key

After this split the old six-tab Colony panel is gone. Projects, advancements and research live at the lab. Kit lives at the shop. Stock and production live on the shop monitor, and on the handheld resource monitor after it is bought. There is no key that opens upgrades from the field. The player walks back to a hub to buy, take, fit or research.

## 6. Hammer hotkeys

With the hammer in hand:

- **V** starts belt laying, same as choosing Belt in the Build window.
- **X** demolish. **R** Move/Rotate: pick up a building, move it to the cursor, and scroll to rotate. New placements also rotate with the scroll wheel. The wheel still cycles hotbar slots when the hammer is idle, so rotating never blocks changing tools.
- Right click with the hammer in hand opens the blueprints, same as **B**.
- Comma and period still rotate while placing or moving. T still changes Mk or upgrades.

Add V to the build prompts, pause help and [`plan/12-capsule-controls-hud.md`](12-capsule-controls-hud.md). Touch keeps large Belt / Move/Rotate / Demolish buttons.

## 7. Live belt preview and corners

After the first point, play the belt-start cue and preview the route to the aimed cell with length, height and cost. Either end can be ground, another belt or a machine port. Open ends hold cargo. Drop a splitter, merger, filter or priority splitter on a compatible run to connect the existing sections automatically. Preserve paid materials, cargo and other decks.

Corners today are two straight boxes meeting at a region centre ([`src/render/factory.js`](../src/render/factory.js) `span`). Add a 60° corner piece in [`src/render/factory-art.js`](../src/render/factory-art.js): mitre or short curve, matching tread height, no inner overlap and no outer gap. Keep stilts, gantries, ramp towers, bridges and the two-way lane offset. Goods turn through the corner without clipping.

## 8. Even sizes and the 12 m region

Keep the three lap times and the three planet radii. Retune the Goldberg grid so a region averages **12 m** across. On a sphere the cells cannot all be exactly 12.000 m; 12 m is the design size.

| | Small | Medium | Large |
|---|---|---|---|
| Radius | 645 m | 1,289 m | 2,578 m |
| F | 65 | 130 | 260 |
| Regions | 42,252 | 169,002 | 676,002 |
| Region size | about 124 m², 12 m across | same | same |
| Dust in a full region | about 124 kg | same | same |

F still doubles from one planet to the next. Sectors stay about 500 regions: 85, 338 and 1,352. Dust stays 1 kg per square metre, so the planet totals stay 5.2, 20.9 and 83.5 million kg.

This grid change rebuilds every region id. Saves from before this revision cannot be converted and are deleted when the game opens.

The build grid is a separate **1 m hex** lattice. Twelve 1 m cells fit across a 12 m region. Occupancy stays sparse, stored on placed buildings and belts, never as a planet-wide array of build cells. The 12 pentagons stay on the region grid. A local factory of a few dozen metres can ignore pentagon defects; a long gantry that meets a region pentagon follows the region edge.

Update [`src/data/planet.js`](../src/data/planet.js), [`LANDING.kg`](../src/data/landing.js), the planet tables, tests that hard-code the old region counts, and the autopilot.

## 9. Hex build grid, gantries and stacked slots

Buildings and belts snap to the 1 m hex grid. A belt is **1 m** wide and occupies one build cell. Turns are the six hex headings, 60° apart. Corner pieces follow those headings.

### Deck heights

| Deck | Height | Used by |
|---|---|---|
| 1 | 1 m | Every 1-ingredient line, and the lowest ingredient of a stack |
| 2 | 2 m | Second ingredient |
| 3 | 3 m | Third ingredient |
| 4 | 4 m | Fourth ingredient, rocket works only |

A belt keeps one deck for its whole run unless a ramp tower changes it. Deck spacing is 1 m, enough for the belt body, rails and cargo.

### Gantries

Stacked belts on the same build cells share one gantry: common posts, a cross-brace between decks, open sides, moving treads and visible goods on every deck. A lone belt still uses deck 1 and the same posts. The gantry grows upward only when a second, third or fourth belt occupies those cells.

Belts and gantries may stand over unfinished regions. The player can walk under deck 2 and above. Deck 1 stays at 1 m, matching the current finished-ground belt height.

### Ramp towers

A ramp tower is a 1 m build piece that lifts or lowers a belt by one deck. Place it in the run, same as a belt cell. The ghost shows the climb. Height changes stay on the hex headings. Ramp and bridge posts sit on the hex corners, outside the six belt lanes, so a 60° approach clears the frame.

The belt bridge stays as the long crossing piece for a high span. Stacked decks already let one line pass over another on the same cells.

While laying a belt or placing a building, aim at a ramp or bridge the same way a ramp is placed on the ground: the reticle uses the ground cell, and the frame does not steal the cell in front or the ground beyond. Looking at a belt already on that deck still selects the belt.

### Machine slots

Every machine, crate, silo, hopper, splitter and merger has visible ports. Orange intakes and blue outlets have contrasting arrows, and those colours stay the same on every building and on Landfall. Frame both on approach while looking at a machine or holding the hammer, and highlight the ports selected by the preview. Landfall has six exterior pairs, leaving the hall clear for hand deposits. A hub output is one mouth: it has no stacked output slots. A belt can still leave that mouth at any deck. Splitters can send a belt from every free output, and mergers can take a belt on every free input.

- Inputs sit on a feed column on the back face, stacked at the deck heights the recipe needs.
- A 1-ingredient machine has one input at 1 m.
- A 2-ingredient machine has inputs at 1 m and 2 m.
- A 3-ingredient machine has inputs at 1 m, 2 m and 3 m.
- The rocket works has four inputs at 1 m, 2 m, 3 m and 4 m. It works the same way as a 3-ingredient machine, with one more layer.
- The output leaves from the front face at 1 m.
- A belt docks only into the slot at its own deck height.
- Splitters and mergers are stacked the same way: one junction per deck, sharing a gantry.

Each input slot is its own buffer. The machine crafts only when every slot holds its ingredient. Looking at a machine shows each slot’s fill.

### Factory arrays

A one-belt row uses deck 1, splitters every few cells, and a 60° spur into each machine. Extra ingredients use extra decks on the same hex line.

```
3-ingredient motors, top view of one gantry line

→→→ S →→→ S →→→ S →→→ S
     \     \     \     \
      A     A     A     A
       \     \     \     \
        M ←← M ←← M ←← M
```

```
side view at one assembler

gears    ════════╗  3 m
wire     ════════╬  2 m
plates   ════════╝  1 m
              ║
         feed column
              ║
          assembler
              ║
            motors  1 m
```

The rocket works uses the same drawing with a fourth deck.

### Even factory sizes

Footprints are whole metres on the 1 m hex grid. Models keep the Stage 1 look; resize them to these footprints.

| Building | Footprint across |
|---|---|
| Belt, pylon, ramp tower, beacon, static fence | 1 m |
| Splitter, merger, filter, priority splitter, unloader | 3 m |
| Hopper, crate, silo, kiln, smelter, press, recycler, spinner, melter, mixer, trap, reclaimer, robot dock, launcher, transit pad | 4 m |
| Assembler, refinery, electrolyzer, fabricator, transmission tower | 8 m |
| Rocket works | 12 m |
| Solar panel Mk.2 | 2 m |
| Solar panel Mk.4 and Mk.5 | 4 m |
| Belt bridge | 2 m |

A building needs every region under its footprint finished. Belts, gantries, pylons and towers may cross unfinished ground.

Pylon range stays 40 m. Hub baseline power stays 60 m.

### Placement

With the hammer in hand, the belt ghost shows the chosen deck on a gantry. `[` and `]` step through decks 1 to 4. The wheel still rotates buildings. The matching machine slot lights up. V still starts belt laying.

Save the deck, gantry occupancy and per-slot buffers in the same save version as the rest of this revision.

## 10. Goal HUD, key icons and milestone feedback

The player should always know the next job without opening a panel. Upgrades still happen at the hub. The HUD names the work.

### Sentences

Write every player-facing HUD line as a short sentence. Ledger’s card, look-at prompts, tank alerts, unlock lines and milestone banners all follow this. Join facts with words, commas or a new line.

Examples:

- `Build hammer: 12 of 20 kg red dust.`
- `Hand scrubber: 50 of 50 kg red dust. Take it to the shop at Landfall.`
- `Foundry, phase 1 of 3: Clear the furnace hall. 4,200 of 20,000 kg red dust delivered.`
- `Your tank is full. Pack the dust into capsules.`
- `Dust tether is unlocked. Fit it at the shop. Suit slots: 0 of 1 filled.`

Keep labels in sentence case and in plain words. Numbers stay exact.

### Current progress

Every goal on the HUD and in a progression tree shows how far along it is. Show the current amount and the target, not only what is still missing.

- Resource costs show current stock against the cost of each ingredient. On the HUD, current stock includes the hub plus what the player is carrying in tanks, capsules and the current vehicle. In the shop and lab, current stock is the hub.
- Colony project phases show delivered against needed for each item, and a progress bar.
- Research shows the current rank against the cap, and stock against the next rank’s cost.
- Mk upgrades show the current Mk and the next Mk.
- Suit modules show slots filled against slots available.
- Backpack and hotbar upgrades show current slots against the next size.
- Achievements with a count show the current count against the target.
- A locked goal shows progress toward the unlock it is waiting on.

Use a short progress bar wherever the card has room. The numbers stay visible beside the bar.

### Key icons

Control hints show a drawn keycap icon for the bound key, then the action in words. The icon follows remaps, including Ctrl, Tab, Shift and the mouse buttons.

- Look-at: `[E] Open the kiln.`
- Full tank: `[Q] Pack the dust into capsules.`
- Right-edge hints use the same keycaps for Tab, Q, F, B, G, M and Esc. With the resource monitor in hand, the hint shows the right-mouse icon and says to open the monitor.
- Pause help and the backpack use the same icons.
- Touch keeps large labelled buttons. The icon is extra, and the word stays.

Draw the keycaps in Mars colours: ink fill, white letter, rust edge. Keep them at least 24 px on desktop and readable on a phone.

### Colony project bar

The current colony project is the long-term goal. Show it as a large progress bar at the top middle of the screen, always visible during play.

- Name the next colony level and the current phase, for example `Foundry, phase 1 of 3: Clear the furnace hall.`
- Show delivered against needed for the phase, and a wide progress bar.
- The bar stays up while sweeping, driving and building. Full-screen panels may cover it.
- After Frostline, the bar tracks planet cleanliness toward Founding Day.

Ledger’s card under the radar no longer carries the colony project.

### Goal card

Keep Ledger’s card under the radar. Two lines are enough.

1. **Now.** The field action: sweep, pack, deposit or build.
2. **Next unlock.** One named goal, with current progress toward each cost.

Pick the next unlock in this order:

1. A required advancement or project phase that is open.
2. The next tool, module or vehicle on that chain.
3. The colony project phase, once that stretch of the chain is done.
4. Research, Mk upgrades, backpack slots or hotbar slots, when nothing required is waiting.

Inside one tier, prefer the unlock that needs the least remaining work. Count hub stock plus what the player is carrying in tanks, capsules and the current vehicle. When those goods already cover the cost, the line says the unlock is ready and names the station.

When a suit module has been bought and is not yet fitted, the card says to fit it at the shop.

The full trees stay in the shop and lab panels. The HUD is the compass.

### Milestone feedback

A milestone is a finished region, an advancement, a shop or lab purchase, a research rank, a colony project phase, a colony level, or later an achievement.

Play two separate beats:

- **Achieved.** The current goal’s condition is met. The region finishes, the goods cover the cost, the research rank is bought, or the project phase fills. Show a short banner and play the matching achieved cue.
- **Assigned.** A new priority goal is given to the player or the colony. The HUD goal card or the colony project bar changes to the next advancement, shop unlock, research rank, project phase or, later, a newly featured achievement. Show a second banner that names the new goal, play a distinct assignment cue, and flash the goal card or project bar so the player knows the work has changed.

When finishing one goal immediately assigns the next, play achieved first, then assigned. Colony goals notify the group. Personal kit goals notify that player. In single player, one player receives both.

Advancements, shop purchases, research ranks and colony project phases use the normal advancement sounds. Completing phase 1 or phase 2 of a colony project is one of those smaller intra-phase upgrades.

When the third phase finishes and the colony level rises to Foundry, Quarry, Glassworks or Frostline, play a celebration sound and rain confetti around the player. That cue replaces the normal advancement sound for the level-up.

Keep each cue under two seconds, except the colony celebration, which may run a little longer. If several goals assign at once, show the new priority goal and queue any extra banners. Respect `prefers-reduced-motion`: keep the sound, colour and banner, and skip the large flash, confetti and particles. Gate sound with the effects slider.

## Docs, tests, checks, commits

Record the decisions in [`AGENTS.md`](../AGENTS.md):

- Finished region is 99%.
- HUD and building panels follow Moon Sweepers layout in Mars colours. Open the HUD URLs in plan 12 and this revision before drawing a screen.
- Hopper is a look-at fill readout. Crate and silo use slot storage with in and out filters.
- V lays belts with the hammer in hand. Tap E opens building panels.
- Regions are 12 m across. Building snaps to a 1 m hex grid. Belts run on gantries at 1 m, 2 m, 3 m and 4 m. Machines have stacked input slots, one per ingredient.
- `[` and `]` change belt deck while laying belts.
- The shop, research lab and resources monitor are separate stations. The shop sells tools, suit modules and vehicles, takes tools back, and parks or recalls vehicles without stacking them. The lab holds colony projects, advancements and research, minus kit purchases.
- Upgrades happen only at the shop or research lab. C no longer opens a panel.
- A remote resource monitor costs 50 kg of red dust on Landing. It is a hotbar tool like the build hammer. Right click with it in hand opens hub stock and production rates.
- HUD text is written as sentences. Control hints use keycap icons.
- Every goal on the HUD and in the progression trees shows current progress toward that goal.
- Milestones play distinct visual and audio feedback when a goal is achieved, and again when a new priority goal is assigned.
- The colony project is a large progress bar at the top middle of the screen. A colony level-up plays a celebration sound and rains confetti. Colony project phases use the normal advancement sounds.

Also update [`plan/01-lore.md`](01-lore.md), [`plan/02-world.md`](02-world.md), [`plan/03-progression.md`](03-progression.md), [`plan/04-tools-and-vehicles.md`](04-tools-and-vehicles.md), [`plan/06-factory.md`](06-factory.md), [`plan/09-technical.md`](09-technical.md), [`plan/10-stages.md`](10-stages.md) and plan 12. Point [`plan/00-overview.md`](00-overview.md) at the new HUD URLs.

Tests first: 99% finish, ragged brush still clears a pass, crate slot limits and filters, silo one-item rule, hopper fill in the live report, version 9 round-trip, old saves deleted, belt preview route to a ground cell, 12 m region size, 1 m belt occupancy, stacked slot docking by deck, ramp tower height change, rocket works four-slot craft, shop buy and put-back, vehicle spawn and recall onto free pads, lab tabs without kit unlocks, C does not open upgrades, remote monitor purchase as a tool, right click opens its GUI, goal-card priority, current progress on HUD and tree goals, milestone achieved and new-goal assigned as separate events.

Then `npm test`, `npm run sim`, `npm run autopilot`, and `npm run autopilot -- --mobile`. Browser: 99% finish, sweep dust, hopper look-at, E on kiln / press / crate / silo, recipe switch, shop buy and put back, vehicle purchase and recall, shop resources monitor, handheld resource monitor in hand and right click to open it, research lab, C does nothing in the field, sentence HUD lines, current progress on every visible goal, the top-middle colony project bar, keycap icons, milestone banners and sounds, colony level-up celebration and confetti, V belts, live belt preview, a belt corner, a 3-deck gantry into an assembler, a ramp tower, all three planet sizes with no console errors. Check desktop and a narrow window.

Commit each major piece as it lands: finish and brush, 12 m grid and even sizes, storage and panels, shop and research lab, remote monitor, goal HUD and milestone feedback, hammer, gantries and stacked slots. Update [`CHANGELOG.md`](../CHANGELOG.md). Stop after this revision.
