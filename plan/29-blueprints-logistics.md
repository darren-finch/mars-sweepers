# 29. Blueprints, logistics network, and robot retirement

Owner request, 31 December 2026. This pass adds a Quarry logistics network: logistics docks, logistics crates, builder robots, logistics robots, blueprint ghosts, an optional master builder drone with an overhead camera, and a shop way to retire extra robots. It comes after plan 28. Plan 30 follows it.

Read `plan/03-progression.md`, `plan/04-tools-and-vehicles.md`, `plan/05-robots.md`, `plan/06-factory.md`, `plan/09-technical.md`, `plan/16-coop.md`, `plan/archive/12-capsule-controls-hud.md` and `plan/archive/13-finish-panels-belts.md` with this file. Open every HUD picture in those archive files before changing the hammer, storage panels, or build prompts. Open the pictures in `plan/style-refs/plan-25/` before drawing the new models.

Do not add Venus, wildlife, postgame storms, or Stage 9 balance in this pass. Plan 27 raises saves to version 18, so this pass uses the next save version. Raise `PROTOCOL` if an old page could misread the server.

Robot requests, dock priority and the robot controller are already built (see `05-robots.md`). Logistics docks use the same request rules, and builder and logistics robots show up in the controller. Its camera is `src/ui/sky-camera.js`.

## Owner decisions

| Choice | Decision |
|---|---|
| Unlock | One new Quarry advancement. It opens the logistics dock, logistics crate, builder robots, logistics robots, blueprint ghosts, and the master builder drone on the hammer |
| Robot groups | Three groups: gatherers (Crumb, Mother Mop, Orbital sweeper), builders, and logistics robots |
| Coverage | Gatherers keep today’s robot docks. Builders and logistics robots live in a new logistics dock, with a logistics range and a larger builder range. Overlapping docks join into one network |
| Ghosts | Blueprint placement stamps unpaid ghosts. Builder robots fetch parts only from logistics crates in range. Hand-building with the hammer still pays from the hub at once |
| Restock | Logistics robots restock crates from other logistics crates and from goods on the ground. The hub stays separate |
| Retire | Any robot can be retired at the shop. Return half the crafted parts, all recipe salvage, plus extra wear salvage. Numbers live in `src/data/robots.js` |

Gatherer docks do not have to sit in logistics coverage to keep sweeping. Clustering gatherer docks, logistics docks, and logistics crates is the intended factory layout, because that is where crates, ghosts, and dropped goods actually get served.

## What already exists

- The build hammer is a first-person hotbar tool. Right click or B opens the Build window. Ghosts snap to the 1 m hex grid. Placement pays from hub stock at once.
- Copy and paste already store one personal layout on `player.blueprint`. There is no named blueprint library, no unpaid construction queue, and no overhead build camera.
- Orbit is a planet map. `view.pick()` returns null there, and factory meshes hide.
- Storage crates hold 20 slots of 250 kg, with `filterIn` and `filterOut`. Silos hold one item. Packages on the ground are picked up with F.
- Robots are Crumbs, Mother Mops, and Orbital sweepers. They buy on the shop Robots tab and cannot be retired. `robotDots` packs kind in `at * 4`, which only has room for four kinds.
- The Tidy drone is a Quarry suit module. It stays.
- Version 15 `clearPlans()` pays leftover unpaid plans the hub can afford and removes the rest. New ghosts must not reuse that path.
- Hand-building still requires the hub to hold every cost.

## Unlock and buildings

Add a Quarry advancement, suggested key `logisticsNet`, after Silo in `src/data/progression.js`. Creative worlds unlock it with everything else.

New buildings in `src/data/factory.js`:

| Building | Tab | Size | Notes |
|---|---|---|---|
| Logistics dock | Robots | 4 m | Needs power from Mk.3. Holds builder and logistics robots in separate slot counts. First-pass Mk.3: 8 builder slots, 8 logistics slots, builder range 140 m, logistics range 90 m. Mk.4 and Mk.5 grow slots and both ranges. The model is a squat pad with a charge mast and lamps, distinct from the Crumb robot dock |
| Logistics crate | Storage | 4 m | Larger than the storage crate. First-pass 40 slots of 250 kg. Same belt in and out, and the same `filterIn` / `filterOut`. The panel also has a request list: keep at least N of an item. A request cannot ask for an item the in-filter refuses |

Storage crates and silos stay as they are. Only logistics crates join the robot network, and only while they sit in logistics range of a powered logistics dock.

A logistics dock with no power slows its robots the same way a Crumb dock does.

## Blueprint ghosts

- Hand place, including paste of a layout the hub can afford, stays as today: the hub must hold the cost, and the building appears at once.
- After the advancement, the hammer gains **Place blueprint**. Copy still fills `player.blueprint`. A personal named library on the player stores extra layouts. Stamp places ghosts for buildings and the belts inside the copy.
- A ghost is legal only on the same grid rules as a real building, and only inside builder range of a powered logistics dock.
- Ghosts occupy cells, draw as the existing planned tint in `src/render/factory.js`, and do not run recipes, belts, or power.
- A builder robot claims a ghost, fetches the missing parts from logistics crates in the same network, flies them to the site, and then the ghost becomes a real building. Dust under the footprint clears at that moment, same as `digFootings()`.
- If crates are short, the ghost waits. The look-at line says which goods are missing.
- Cancel a ghost with demolish. Nothing was paid, so nothing is refunded.
- Demolishing a finished building still refunds 100%. Overflow packages stay on the ground, where logistics robots can collect them.
- Belt ghosts wait until both ends exist as real buildings or real belt ends, then builders lay the run.

## Builder and logistics robots

Keep the timed-job model in `src/sim/robots.js`. New job types: fly, fetch, deliver, build, pickup, charge. No per-frame crate visits.

| | Builder robot | Logistics robot |
|---|---|---|
| Body | Small hover | Larger hover |
| Carry, first pass | 150 kg | 600 kg |
| Home | Logistics dock, builder slots | Logistics dock, logistics slots |
| Work | Claim a ghost, fetch crate parts, place the building | Fill crate requests, pick up ground packages |
| Range | Builder range of the network | Logistics range of the network |

Logistics robot jobs, in order:

1. Fill a crate request from another logistics crate that holds more than its own requests.
2. Pick up a ground package in logistics range and put it in the nearest logistics crate whose filter allows it.
3. Otherwise idle at the dock.

Logistics robots never take from the hub, a storage crate, a silo, or a player backpack.

Buy both kinds on the shop Robots tab, same as today. Fleet Mk upgrades follow colony level. Stay inside the 2,000-robot budget. Nearby robots still draw one by one; far ones stay map dots.

Five robot kinds need a wider `robotDots` encoding, a snapshot change, and a `PROTOCOL` bump.

## Master builder drone and overhead camera

The Tidy drone stays a Quarry suit module. The master builder drone is separate.

- With the hammer in hand after the unlock, a hammer control launches the drone. It flies up from the contractor and the camera rises into a local overhead view, not the planet orbit map.
- From that view the player can pan, zoom, open the Build window, hand-place, stamp blueprints, copy, move, and demolish. The overhead camera needs its own pick that still hits the 1 m grid and buildings.
- Factory meshes stay visible. Survey lines stay on the G toggle.
- Escape or the same hammer control lands the drone and returns to first person. The contractor stays where they stood.
- Each co-op contractor can fly their own drone. Other players see the drone in the air.
- Phone: drag to pan, pinch to zoom, on-screen Place / Blueprint / Land. Buttons stay at least 44 px. Honour `prefers-reduced-motion` by cutting the fly-up travel.
- First-person hammer play stays available. The drone is optional.

Keep the current HUD: white cards, rust headers, sentence-case lines, keycap hints.

## Retire extra robots

The shop Robots tab currently only buys. Add **Retire one / five / ten** for every kind, including gatherers.

- Command `retireRobot` at a hub, same station rule as `buyRobot`.
- Prefer idle robots, then working ones. Free the dock or satellite slot. Dump carried dust or goods to the hub.
- Payout to the hub: half the crafted parts rounded down, every salvage from the purchase recipe, plus extra wear salvage from data. Example first-pass for a Crumb Mk.1 that cost `{ brick: 40, red: 60, salvage: 4 }`: 20 brick, 30 red dust, 4 recipe salvage, plus wear salvage.
- Retired robots leave the fleet at once. No sell price, no money.
- The fleet screen shows owned count and what a retire will return.

This also gives today’s Crumb fleets an off-ramp, which they currently lack.

## Code and data

Put every new number in `src/data/`: ranges, slots, crate size, carry weights, retire shares, advancement cost, robot prices.

Simulation:

- Coverage, requests, and crate filters in a new `src/sim/logistics.js`.
- Ghost stamp, wait, and finish in `src/sim/construction.js`.
- New robot jobs beside the gatherer jobs.
- Commands: `stamp`, `saveBlueprint`, `request`, `retireRobot`, plus existing `build` / `copy` / `paste`. Add new types to `server/room.js`. Raise `PROTOCOL`.
- Snapshot: ghost flag, crate requests, logistics dock slots, nearby builder and logistics jobs.

Save version 18 in `src/save/migrate.js`. Old worlds load with empty networks. Ghosts persist. `clearPlans()` must ignore the new ghosts.

Render new models by hand in the plan 25 look: logistics dock, logistics crate, builder robot, logistics robot, master builder drone. Compare with `npm run look`.

Player-facing names: logistics dock, logistics crate, builder robot, logistics robot, master builder drone. No Factorio names and no Moon Sweepers names.

## Done when

- The Quarry advancement unlocks the dock, crate, both robot kinds, blueprint ghosts, and the master builder drone.
- Hand-building still pays from the hub. Blueprint ghosts wait for crate stock and builder robots.
- Logistics robots fill requests from other logistics crates and pick up ground packages. They never take from the hub.
- The overhead camera can pan, zoom, and build. First-person hammer play still works.
- Every robot kind can be retired at the shop for half its crafted parts, recipe salvage, and wear salvage.
- The game loads with no console errors on all three planet sizes.
- All tests pass, the autopilot runs, and the mixed-fleet sim stays inside the robot budget.
- Existing saves still load. This pass uses the next save version after plan 27 and migrates old worlds.
- `npm run coop-check` passes after the command, snapshot, and protocol changes.
- `npm run look` shows the new buildings and robots.
- Play the overhead camera, ghost build, crate request, ground cleanup, and robot retire in the Tauri window.
- `CHANGELOG.md` is updated.

Stop after this pass. Do not start postgame, Venus, wildlife, or Stage 9.

## Prompt for the implementing agent

> Read AGENTS.md, then plan/29-blueprints-logistics.md, plan/03-progression.md, plan/05-robots.md, plan/06-factory.md, plan/09-technical.md and plan/16-coop.md. Open the hammer and storage HUD pictures in plan/archive/12-capsule-controls-hud.md and plan/archive/13-finish-panels-belts.md, and the plan 25 model pictures, before changing those screens or models. Add the Quarry logistics network: logistics docks, logistics crates, builder robots, logistics robots, blueprint ghosts paid from crates, an optional master builder drone overhead camera, and shop retirement for every robot kind. Keep hand-building paying from the hub. Keep gatherer docks working as they do today. Write tests first. Stop when every "Done when" item in plan 29 passes and report what you tested. Do not add Venus, wildlife, or Stage 9 in the same run.
