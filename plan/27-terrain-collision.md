# 27. Terrain, collision, hands, tools, weather grit, cinematics, and testing skip

**Built on 31 December 2026.** What was tested and what is left over is in `CHANGELOG.md`.

Owner request, 31 December 2026, revised the same day. It adds a little more ground height, grouped rock and ice formations, and small terrain details, without taking much dust away. It makes collision match the drawn shapes, draws ghost power lines when looking at a grid, and sends a stuck contractor back to Landfall. It also fixes the boss’s cup grip, the contractor’s hands, tool orientation, and the neat spiral of grit around red-sand whirlwinds. The toothbrush tank drops to 2 kg. Q still packs the whole tank into the backpack at once, after a short delay that research can shorten. A second animation pass makes the cinematics livelier. The player and the boss get gibberish speech sounds. Ledger gets a short robotic chirp when he starts a line. A testing-only mode lets the owner step through the campaign and try every phase and tool without blockers.

Read `plan/01-lore.md`, `plan/02-world.md`, `plan/03-progression.md`, `plan/04-tools-and-vehicles.md`, `plan/06-factory.md`, `plan/09-technical.md`, `plan/16-coop.md` and `plan/25-bci-mars.md` with this file. Open the pictures in `plan/style-refs/plan-25/` before changing rocks, Landfall, restored bases, hands, tools, weather, or story scenes. Run `npm run hands`, `npm run story`, `npm run weather` and `npm run listen` after those look and sound changes.

This work comes before the exclusive alpha (plan 28), logistics (plan 29) and wildlife (plan 30). Regions stay **12 m** across. Do not add Venus, postgame storms, wildlife, or Stage 9 balance in this pass. Saves were version 17 and the co-op protocol was 8 before this pass. They are now 18 and 9.

## Owner decisions

| Choice | Decision |
|---|---|
| When | Next. Then plan 28, then plan 29, then plan 30 |
| Region size | Stay at 12 m. Do not rebuild the grid in this pass |
| Terrain | A little more height, grouped formations, small details. Dust totals stay close to today |
| Collision | Collision geometry matches the drawn geometry. Landfall and restored-base roofs are domes |
| Starter panels | Landfall’s two solar tables block walking and can be stood on, with shapes that match the tables |
| Power lines | Looking at a machine or another grid member draws ghost lines to the sources that feed it |
| Stuck | If a contractor is still inside a solid after a push-out, send them back to Landfall spawn |
| Boss cup | His hands hold the cup like a cup. The current grip looks wrong |
| Contractor hands | A little more shape than today’s low-poly gloves. Keep the plan 25 look |
| Tools | Each tool is held the way that tool is used. The grit pick looks like a pick, even if sweeping with it looks odd |
| Toothbrush tank | 2 kg, in the 1 to 3 kg range. Today it holds 25 kg |
| Mk.1 tanks | Step up with the toothbrush: hand scrubber 8 kg, push broom 20 kg, wide broom 45 kg. No jump of many times the last tank |
| Packing | Q packs the whole tool tank into the backpack at once. The action takes about 0.8 seconds at the start. Packing speed research shortens that delay |
| Whirl grit | Red-sand whirl particles look scattered, not like a neat spiral of squares |
| Cinematics | A second animation pass. The opening, guest welcome, Earth flight and Super Senior Janitor feel livelier, with more motion detail |
| Human speech | The player and the boss get a short gibberish “blubbity” voice while their lines type. Not recorded voice acting |
| Ledger speech | A short robotic chirp when he starts a line, in cinematics, the hall, the radio, and over achievements. Never a long robot sentence |
| Testing skip | Testing only. The owner can advance the campaign as fast as they want and physically try every phase and tool, with no resource or delivery blockers. Creative stays the all-unlocked sandbox |
| Saves | Version 18. Old worlds keep loading. Region ids stay |

## What is wrong today

**Terrain.** Ground height is one number per region in `src/world/generate.js`: hills 5 m over 160 m, ripples 0.8 m, craters 3.6 m. Measured range is about 11–13 m, with a typical neighbour step of 0.23 m. Large rocks are an independent 3.5% roll per region. On the small default seed, 1,180 of 1,448 large rocks have no large neighbour. Ice is the frost-cap rock model, not a separate generator. Height does not remove dust.

**Collision.** `src/sim/collide.js` uses cylinders and a flat roof. Landfall’s hall is a flat 4 m disc, while the drawn dome in `src/render/base-camp.js` rises from 4.02 m at the eaves to 7.16–7.40 m at the skylight. The usual clip path is: enter a door, jet up inside the open hall, then fall through the plates and snap to 4 m, with the camera still inside the dome. Restored bases have the same bug: collision uses `BASE.height` 3.4 m, while `src/render/base-hall.js` draws a dome peaking near 5.55 m. Large rocks use one cylinder and a 3.69 m roof; drawn mesas, columns, arches, and glass blades reach 5–8 m and stick past the cylinder. Built solar panels already collide as rough cylinders. Landfall’s two starter solar tables, and the other `DEPOT.solids` yard props, block building and dust but are never read by `collide.js`.

**Power.** Physical cables already draw in `src/render/power-lines.js` as a spanning tree. Landfall’s own cables stay underground. Looking at a machine does not show which panels, hub, or batteries feed it. `gridsOf()` already runs on the page from snapshot buildings.

**Stuck.** There is no recovery if `block()` fails to push the player out.

**Boss cup.** In `src/render/cast.js` the hold pose is a generic curl `[50, 60, 40]`. The cup is a tube with no handle, parked at a fixed offset on the hand. The fingers do not wrap the cup, so the grip looks strange.

**Contractor hands.** First-person and story hands in `src/render/cast.js` are boxes for the palm and each finger bone, with low-segment tubes for the thumb. They read as too low-poly next to the rest of the plan 25 models.

**Tools.** Every held tool uses the same first-person pose in `src/render/equipment.js`: the handle runs toward the look direction, as if it were a broom. The grit pick in `src/render/hand-tools.js` (`BUILD[8]`) lays its spikes left and right, so it reads as a sideways bar. Other tools may have the same broom pose even when they are picks, magnets, wands, or the hammer.

**Whirl grit.** Red-sand whirl grains in `src/render/local-weather.js` sit on `spin = i * 2.4 + …` and a radius that only steps by `i % 5`. They are octahedra stretched into little slabs. The path is a neat spiral, so the grit looks ordered rather than thrown.

**Cinematics.** Plan 25 blocked the opening, guest welcome, Earth flight and Super Senior Janitor in `src/render/story.js`. Shots already have some idle waves, head turns and Ledger bobs. Bodies still hold poses between beats, and talking does not drive much extra motion. The owner has not watched these scenes yet. The second pass should make them feel alive on first viewing.

**Speech sounds.** Lines type letter by letter in `src/ui/dialogue.js`. People get a quiet `typeVoice` tick every few letters. Ledger gets a higher `typeLedger` tick. There is no gibberish speech, and Ledger has no start-of-line robot chirp. Achievement lines use the same dialogue box through `ui.ledger`. Hall talk already plays `ledgerHello` when you walk up, which is a separate greeting.

**Campaign playtest.** Contract worlds make the owner wait for dust, goods, colony-project deliveries and advancement chains. Creative worlds start at Frostline with every tool, vehicle, building and research line already open, so they skip the campaign phases. There is no testing mode that keeps campaign order and still lets the owner jump ahead.

## Build order

Work in small playable steps. Tests first where the rule is numeric. The game must load and run after every step.

### 1. Collision matches the picture

- Put shared shape data in `src/data/` so render and collision read the same numbers. Landfall’s dome rings already live in `roof()` in `src/render/base-camp.js`; move those rings to data and sample dome height from them. Do the same for restored-base domes.
- `standHeight` for Landfall and restored bases returns the local dome height, not a flat disc. Walking on the dome snaps altitude to that local height as the contractor moves inward or outward. The hall stays open below the dome so doors and the interior still work. Register the hub solid on every region the 9 m hall covers, not only the centre region. Walking still uses the existing hall wall and doors in `src/sim/commands.js`.
- Give every other raised building a stand surface that follows its drawn top. Built Mk.2 solar tables and Mk.4/5 arrays get oriented colliders that match `src/render/power-art.js`, not only a cylinder of `size/2 * 0.88`.
- Landfall starter solar tables: two tilted 4.7 × 2.3 m panels at about `(-13, 9)` and `(-13, 13)`. Add matching oriented colliders, with a stand height on the panel face. Keep dust off those footprints.
- Other visible Landfall yard solids that already sit in `DEPOT.solids` (lab, pads, dish, tanks, generators, interior stations) get player colliders that match their drawn size.
- Large and medium rocks: replace the single centre cylinder with a compact compound of convex pieces that follow the drawn mesh for that biome and seed. Roof height matches the mesh, not 3.69 m. No concave pockets, including rust-field arches: if the picture shows a tunnel, either the collider leaves that gap or the mesh is closed. Collision radius must cover satellite boulders and terraces that currently stick out. Cover radii in `src/world/cover.js` follow the new footprints so dust never sits under the solid.
- Keep “no per-region objects.” Nearby collision still gathers from the current region and its neighbours.
- Tests: land on the Landfall dome centre and rim; walk the dome without falling through; land on a restored-base dome; bump a starter panel; land on a large rock of each biome at the mesh height; a point inside a drawn rock is blocked.

### 2. Stuck fallback

- After movement, if the contractor is still inside a solid, try a stronger push-out.
- If that fails for a short time, about 1 s, teleport to Landfall spawn, the same place a new contractor appears (`LANDING.spawn` in `src/sim/commands.js`). Show a short HUD line such as “You were stuck, so you were sent back to Landfall.”
- Co-op: the teleport is a command, and the event goes to that contractor.
- Prevention comes first: convex rock pieces and matching building shapes. The teleport is the last resort.

### 3. Terrain variation, without eating much dust

All new numbers live in `src/data/planet.js` and `src/data/scenery.js`.

- A little more height: raise hills and local relief modestly. Suggested: hills from 5 m toward about 7–8 m, slightly stronger ripples. Height is one sample per 12 m region, so keep neighbour steps from becoming sharp facets. Walking stays unblocked by slopes. Keep the Landfall plateau flat (`plateau` 40 m). Factories still need usable flats near Landfall. Height itself does not remove dust.
- Grouped formations: seed clusters of large rocks or ice across neighbouring regions, biome-specific (mesas, basalt columns, ice fields). Keep the Landfall start rings clear. Group the existing ~3.5% large-rock share rather than raising `largeChance`. If a formation spans regions, `coverOf` must clear dust in every region the solid reaches.
- Small details: non-blocking pebbles, cracks, ice chips, and low plates. They sit in the dust or on bare ground and do not take collidable cover. Dust still piles around anything that does block walking. Do not raise `smallChance` or the 0.6 m solid threshold.
- Orbit view and `npm run rocks` must show the new groups and relief.
- Dust totals after the change stay within a few percent of today. Budget-rule tests still pass.

**Saves.** Loading regenerates the world from seed in `src/save/pack.js`. Height is not saved; `flags` including `FLAGS.large` and `FLAGS.hidden` are saved. Bump to save version 18. On load, rebuild height and features, rewrite those generated flag bits so they match the new `features`, keep buildings, skip new large rocks under existing buildings, reseat finds if large-rock ids changed, clear dust under new colliders into the hub, and recast brush masks the way version 17 did for medium rocks. Raise `PROTOCOL` in `src/net/protocol.js` because `fingerprint` hashes `features`.

### 4. Power ghost lines

- When the player looks at a powered machine, panel, battery, pylon, tower, or hub, draw ghost lines for that grid. Use grid membership from `gridsOf().of` and `gridsOf().grids` in `src/sim/power.js`, not only the spanning-tree `cables`. Sources are hub, solar, array, and battery. Looking at a machine draws sources on that grid to that machine. Looking at a source or pylon draws that grid’s sources to its machines.
- Reuse the hang/arc helpers in `src/render/power-lines.js`. Put ghosts in their own group and refresh them when the look id changes. `factory.update` already receives that id. Also show them while the hammer is aiming, because build mode hides the look-at line.
- Lines are sky-accent, fade with distance, and hide when the look target changes. They are a picture only; they do not add cables. No snapshot change is needed for the lines themselves. The protocol still rises if terrain features change, as above.
- Landfall’s hub is the 40 kW source within 60 m. Starter solar tables stay scenery and make no power. Looking at a Landfall machine shows the hub feed, even though those cables stay underground as solid wires.
- Works on foot, in a vehicle, and on a phone look-at.

### 5. Hands, tools, and whirl grit

Keep models handmade in code, in the plan 25 look. This is not the parked AI models pass.

**Boss cup.** Give the BCI cup a handle. Pose the holding hand so the fingers wrap the cup or the handle, the thumb sits on the near side, and the cup stays upright. Check every story shot where he holds it, including the office. `npm run story` must show a readable grip.

**Contractor hands.** Add enough shape that the gloves no longer read as stacked boxes: rounder fingers, clearer knuckles, a palm that looks like a glove. Keep yellow Earth gloves and the suit gloves. First-person, other contractors, and story shots all use the same hands. `npm run hands` after the change.

**Tool orientation.** Photograph every held tool at rest and at work. Each one is held the way that tool is used:

- Brooms, brushes, magnets, vacuums and wide heads may still sweep.
- The grit pick looks like a pick: handle in the fist, head across the handle, working point toward the dust. Sweeping with a pick can look odd. That is allowed.
- The rotary breaker, crusher and other breakers keep their working face toward the ground.
- Wands, heat tools, the hammer, the monitor, the blower, bombs, pulses and orbital strike keep a readable working end, not a sideways broom pose.
- Apply the same orientation to the first-person view, other contractors, parked or dropped tools if they show the held model, and `npm run hands`.

**Added while building.** The owner asked for the whole contractor to be more high poly, so third person matches first person, and for a detail pass on every tool: ribbed grips, bolts, seams, hoses, gauges, wear and proper bristles. `npm run closeup` photographs them.

**Whirl grit.** Break the neat spiral. Give each grain its own hashed offset in angle, radius, height, size and tumble, so the cloud looks thrown. Prefer irregular grit over identical square slabs. Keep the whirl readable and catchable. `npm run weather` after the change. Other local weathers keep their own look unless the same neat lattice shows up there too.

**Toothbrush tank and packing.** The toothbrush holds 2 kg. Numbers live in `src/data/`. A full tank stops the brush until the player packs, dumps at a hub or hopper, or uses Dust tether. Q packs everything from the held tool tank into the backpack at once. The pack action takes about 0.8 seconds at the start. Add a Packing speed research line that shortens that delay. Put the timing in `src/data/`. On load, a tool that already holds more than its new cap keeps that dust until it is packed or emptied. The other Mk.1 tanks step up with the toothbrush: hand scrubber 8 kg, push broom 20 kg, wide broom 45 kg. The hand scrubber stays the first real tank upgrade. The start takes a bit longer. Campaign length stays close to today’s targets.

### 6. Cinematic animation and speech sounds

Keep every story line id. Keep first-person cameras. Skip, Creative skip, Continue, and `prefers-reduced-motion` stills stay. This is not full voice acting, and it is not the parked AI models pass. Do not run Sonniss files through an AI audio tool. Procedural sounds in `src/ui/sound.js` are the right path. Put new timing and pitch numbers in `src/data/`.

**Second animation pass.** Play every cinematic: opening, co-op guest welcome, Earth flight, Super Senior Janitor. Enrich motion so the scenes feel staged and alive:

- Idle life while a shot holds: breath, small weight shifts, blinks, a sip or cup settle, Ledger’s bob and antenna.
- Talking beats: the speaker’s head, shoulders and free hand move with the line. The listener reacts.
- First-person hands fidget, grip and gesture instead of sitting still.
- Walks, turns, door pushes, rocket boarding and the office promotion have follow-through, not a snap from pose to pose.
- Keep the current storyboards. Do not add new plot. `npm run story` after the pass.

The promotion name tag and the first line of the credits show the signed-in account’s name. Without a sign-in they say Player.

Reduced motion keeps the short stills-and-captions version.

**Replaced by recordings.** The story is voiced since 31 December 2026: see `src/data/voice.js`. What follows is now only the fallback.

**Player and boss gibberish.** While a `you` or `boss` line is typing, play a short looping gibberish voice, the “blubbityblubblubity” kind used in low-poly games that are not voice acted. It should feel like a person talking, not a typewriter. Give the player and the boss different pitches. Stop the gibberish when the line finishes, is skipped, or the scene ends. Sound off stays silent. The story is still the text.

**Ledger chirp.** When Ledger starts a line, play one short robotic chirp, about 0.1 to 0.2 seconds. Use it in cinematics, hall talk, Hear the briefing, field radio, memos, and achievement lines. Do not play a long robot sentence, and do not loop the chirp for the whole line. If the old letter ticks fight the chirp, quiet or drop those ticks. Hall `ledgerHello` can stay as the walk-up greeting, as long as it does not stack into a long noise with the chirp. `npm run listen` after the sound change. The owner judges the actual sound in `tools/audition.html` if needed.

### 7. Testing skip

This mode is for the owner’s playtests. It is not a third public world type next to Contract and Creative.

Creative already unlocks everything at Frostline. Testing skip keeps the campaign in order, so each phase and tool can be played by hand, then jumped past when the owner is done with it.

- Open it with a developer or tester account, or from a local testing flag. Until 1 January 2027 the Windows app showed it to everyone. Do not put it on the ordinary New world cards.
- A testing world starts like Contract: Landing, toothbrush, dusty ground outside Landfall. The owner can still play a phase normally.
- A small Testing panel, reachable from pause, can:
  - Fill the hub with the goods the current phase needs.
  - Grant every tool, vehicle, building and research line of the current colony level, so they can be held and used.
  - Finish the current advancement, project phase, or colony level at once.
  - Jump to a named phase: Landing, Foundry, Quarry, Glassworks, Frostline, clean Mars, Earth rocket, Super Senior Janitor.
  - Skip a cinematic, or play it.
- No blockers: shop costs, lab costs, project deliveries, advancement goods, and “region must be clean” gates do not stop a skip. The owner can still choose to gather and pay if they want to feel that phase.
- After a jump, the world matches that phase: colony level, advancements, tools that phase would have given, and the Earth rocket when that step is reached.
- Going back to an earlier phase, or taking the current one from its beginning, starts the world over first. The button asks for a second press.
- Testing worlds earn no achievements and are labelled Testing on the world list. They do not go to public co-op.
- Contract and Creative stay as they are. Tests cover a skip from Landing to each later phase, and that a skipped world can still load.

## Files

| Path | Change |
|---|---|
| `src/data/planet.js`, `src/data/scenery.js`, `src/data/landing.js`, `src/data/inventory.js`, `src/data/progression.js`, new shared shape data | Height, grouping, dome rings, collider sizes, toothbrush tank, packing time, packing research |
| `src/world/generate.js` | Grouped feature placement |
| `src/world/cover.js`, `src/world/drifts.js` | Cover follows new solid footprints |
| `src/sim/collide.js`, `src/sim/commands.js` | Dome stand height, matching solids, stuck fallback |
| `src/render/base-camp.js`, `src/render/base-hall.js`, `src/render/rocks.js` | Draw from the same shape data |
| `src/render/power-lines.js`, `src/render/factory.js` | Ghost grid lines |
| `src/render/cast.js`, `src/render/story.js` | Boss cup grip, contractor hands, livelier cinematic motion |
| `src/render/hand-tools.js`, `src/render/equipment.js`, `src/render/crew.js` | Tool models and hold orientation |
| `src/render/local-weather.js`, `src/data/local-weather.js` | Scattered whirl grit |
| `src/ui/dialogue.js`, `src/ui/sound.js`, `src/data/` | Gibberish speech, Ledger start chirp, timing numbers |
| `src/sim/inventory.js`, `src/sim/commands.js`, `src/sim/progression.js`, `src/ui/` | Timed packing, testing skip commands, panel, and world flag |
| `src/save/migrate.js`, `src/save/pack.js` | Version 18 |
| `src/net/protocol.js` | Protocol bump if features change |
| `tests/` | Collision, dome, stuck, save, dust totals, testing skip |

## Done when

- Landfall’s roof and restored-base roofs are walkable domes that match the mesh. Starter solar tables block and can be stood on.
- Collision of rocks, landmarks, yard props, and buildings matches the drawn shapes. A player cannot clip through Landfall or a restored base, or wedge into a large formation.
- A stuck contractor is sent back to Landfall spawn.
- Looking at a powered building shows ghost lines to its sources.
- Terrain has more height, grouped formations, and small details, with dust totals close to today.
- The boss holds his cup with a readable grip. Contractor hands read as gloves, not stacked boxes.
- The grit pick looks like a pick. Every other held tool has the right orientation at rest and at work.
- The toothbrush holds 2 kg. The other Mk.1 tanks are 8 kg, 20 kg and 45 kg. Q packs the whole tank into the backpack at once, after a short delay. Packing research shortens that delay.
- Red-sand whirl grit looks scattered, not like a neat spiral of squares.
- The opening, guest welcome, Earth flight and Super Senior Janitor feel livelier, with idle motion, talking beats and follow-through.
- The player and the boss have gibberish speech while their lines type. Ledger plays a short robotic chirp when he starts a line, including over achievements. The chirp is not long enough to get annoying.
- A testing world can jump through every campaign phase and grant that phase’s tools, with no resource or delivery blockers. Contract and Creative are unchanged. Testing worlds earn no achievements.
- Regions stay 12 m. Old saves load. Tests, autopilot, `npm run look`, `npm run rocks`, `npm run hands`, `npm run story`, `npm run weather`, `npm run listen`, and `npm run coop-check` pass.
- Plan 26 lives in `plan/future/` and stays the long-game source of truth.
