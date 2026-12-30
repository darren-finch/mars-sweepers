# 23. AI models and a new look

Owner request, 30 December 2026. Stage 4A kept the old procedural models and dressed them with a few kit parts. The game still looks generated. The owner wants to try models made with Claude Opus 5.6.

**Parked, 30 December 2026, still planned.** Model generation will be expensive. Set this aside until the owner asks. The BCI Mars pass keeps today’s models and makes them feel as good as they can. It does not start this production pass.

This is a plan only. The current models, lighting and Kenney imports stay as they are until the owner asks for the work.

Kenney kits are set aside for this pass. Recorded sounds from Stage 4B stay. Gameplay, simulation, saves, co-op and the performance budgets stay as they are.

## Why Babylon.js is not part of this pass

The owner asked whether to upgrade the renderer to Babylon.js for performance.

Stay on three.js for this look pass.

The current renderer already meets the budgets. Stage 5 measured 240 fps on the large planet with 2,000 Crumbs. Stage 4A measured 4.17 ms a frame on all three planets, with 0.30 ms of simulation. A Babylon swap would rewrite the custom sky, ground and dust shaders, the thin-instance batches, and every model path. Those shaders are the hard part of drawing this planet. Changing the engine does not make them cheaper, and it would mix porting mistakes with model changes so neither can be judged.

Stage 10 stays a later, separate renderer swap, after this look has been approved. If that stage still happens, it ports the approved models. It does not invent a new look.

Lighting, shadows, ground colour and materials can improve on three.js in this pass. That is the renderer work that actually changes how the game looks.

## What is wrong now

The first build assembled tools, vehicles, machines and Landfall from boxes, cylinders and spheres. Stage 4A added soft bevels and 61 Kenney parts as trim. The player still spends the whole game looking at a primitive glove, a primitive toothbrush, and machines whose silhouettes never changed.

Westgate is the one place that already looks authored, because it was rebuilt from a hangar. Everything beside it still looks like the old set.

## Defaults this plan assumes

These match questions 40 to 44 in `11-open-questions.md`. Questions 45 to 47 are answered. If the owner changes one, update this file in the same change.

- **Opus 5.6 makes the models by writing Blender scripts.** Each model is a script in `tools/models/`, run with Blender 5.3 on the owner's PC, and exported as GLB. The script is the source. The GLB is the result. A one-shot mesh with no script is refused.
- **Game-ready stylized models, not photoreal ones.** Hard-surface machines, readable tools, a sealed contractor. No 4K skin, no hair cards, no 800,000-triangle characters. The look is realistic stylized, with a rustic Mars finish: cream, muted steel blue, terracotta, light dust and wear. Not cartoonish, not rust-coated, not hyper-photoreal.
- **Kenney stays unused.** Do not import new kit parts. Leave `assets/kenney_*` on disk. Existing `media/models/kit.bin` parts may stay as the fallback until a replacement is approved.
- **Sounds stay.** Do not regenerate, remix or replace the Stage 4B recordings. Do not run Sonniss files through any AI audio tool.
- **Stay on three.js.** Do not start Stage 10 in this pass.
- **The owner approves a sample set before the rest of the models are made.**
- **The toothbrush is a real slim toothbrush.** A hand brush or scrub brush is refused.
- **Port arrows sit on the side of the port.** Orange input arrows point into the building. Blue output arrows point out. Up arrows, down arrows and floating arrows are refused.
- **Every redesigned asset has two mockups:** one from the side and one from the top. Opus 5.6 uses those pictures as the brief.

Claude 3D Builds is the wrong export path: it writes STL, 3MF and STEP, not a game GLB. Mesh services such as Meshy, Tripo or Rodin stay unused unless the owner later asks for them. This pass tests Opus writing Blender.

## How a model is made

Blender 5.3 is already installed. `tools/models/contractor.py` is the existing pattern: metres, named parts, palette colours, GLB export.

1. Write a brief for one model: what it is, real size, footprint, which parts move, where the orange input and blue output sit, triangle budget. Attach the matching side and top mockups from `plan/style-refs/assets/`.
2. Opus 5.6 writes or revises a Blender Python script. Dimensions sit at the top as named constants. The script clears the scene, builds the model, names every object, applies transforms, and exports GLB.
3. Run the script headless:
   `blender --background --factory-startup --python tools/models/<name>.py`
4. Render a side view and a true top-down view, plus a first-person view for anything the player holds. Compare with the matching mockups, the current game model and the rest of the approved set.
5. Fix the script until the pictures, sizes, ports and triangle count pass. Then send the GLB through the import script.
6. Commit the script and the imported result. `tools/models/out/` stays ignored, as it is now.

Opus looks at the renders and revises. The owner looks at the same pictures and says yes or no. No automated score replaces that.

If a Blender MCP connector is available, Opus may use it to inspect the live scene. The committed artifact is still the script plus the imported mesh. A model that exists only as a `.blend` on one machine is not done.

## Style sheet

One set. Every model has to look as if the same workshop built it.

- Realistic stylized, rustic Mars. Cream, muted steel blue, terracotta, light dust and wear. Readable shapes with small bevels. No melted organic lumps on machines. Not cartoonish, not rust-coated, not hyper-photoreal.
- The game palette: white `#f4efe9`, blue `#0b6fc4` / `#2f8fe0`, rust `#b4481f` / `#c9532a`, ink `#2b1216`, sky `#7cc8ff`, steel, yellow, dark. Suit colours from the achievement coats still dye the contractor.
- Flat or gently graded colour. A little roughness difference between paint, rubber, glass and bare metal. Light dust and wear are allowed. No photoreal grime baked into 4K maps. No brand marks, no real companies, no Moon Sweepers names.
- Orange always means input. Blue always means output. Never paint a port, its arrow or its slots in a colour that hides that rule.
- Port arrows are painted on the side of the port and point along the flow: orange into the building, blue out of it. Never up, never down, never floating beside the port.
- The toothbrush is a slim real toothbrush: long handle, small head, bristles. It is not a hand brush.
- Real sizes in metres. Base at the origin. A building fits its hex footprint. Kit parts never stick out into a walkway or a belt cell.
- Moving parts are separate named objects, with the pivot at the joint: press ram, mixer paddle, robot brushes, vehicle wheels, contractor limbs, machine lamps.
- Mk.1 to Mk.5 of the same thing share a silhouette. Later marks add a stripe, a tank, a dish or a second brush, so the player can tell them apart at a glance.
- The contractor is a human in a sealed suit. Bare-headed astronauts and a lone cleaning robot as the player are both refused.

Reference pictures live in `plan/style-refs/`. Scene refs are `01-first-person-toothbrush.jpg` through `07-contractor.jpg`. Every redesigned asset has a side view and a top view under `plan/style-refs/assets/`:

| Folder | Unique assets | Files |
|---|---|---|
| `tools/` | 29 | 58 |
| `vehicles/` | 11 | 22 |
| `buildings/` | 37 | 74 |
| `places/` | 11 | 22 |
| `robots/` | 4 | 8 |
| `scenery/` | 10 | 20 |
| `finds/` | 80 | 160 |

Those pictures are not shipped. Only the approved mesh ships. Opus 5.6 matches the mockups. A model that ignores its side or top view is refused.

## Triangle and file budgets

These are starting caps. A model that needs more comes back to the owner with a picture and a count.

| Model | Near triangles | Far triangles |
|---|---|---|
| Crumb | 800 | 200 |
| Mother Mop, Orbital sweeper | 2,500 | 600 |
| Hand tool, first-person | 1,800 | — |
| Glove and sleeve | 2,000 | — |
| Contractor, full body | 8,000 | 1,500 |
| Machine, 4 m footprint | 4,000 | 800 |
| Assembler, refinery, 8 m | 7,000 | 1,200 |
| Rocket works, 12 m | 10,000 | 1,500 |
| Vehicle | 6,000 | 1,200 |
| Landfall depot, exterior | 12,000 | 2,000 |
| Colony dome | 8,000 | 1,500 |
| Rock or small prop | 600 | 150 |

- Near detail and moving parts appear only inside the current near distance. Far machines, robots and vehicles keep the cheap mesh.
- The imported model files together stay at most 12 MB. A single texture, if one is used, is at most 512 px.
- The busy factory view on the large planet gains at most 20 draw calls over the Stage 4A count, unless a later measurement shows the budget still holds.
- 2,000 Crumbs still run without slowdown. A Crumb that looks better and costs 8,000 triangles is a fail.

## What gets remade

Every current model the player can walk up to. Belts keep 60° turns, four heights, gantries and moving treads. The planet surface, dust joins and biome blend stay.

### First person, first

These fill the screen all game. If they still look generated, the rest of the pass has failed.

| Model | Notes |
|---|---|
| Glove, sleeve, cuff | Match the contractor suit. Other players keep their own arms; the first-person sleeve stays local |
| Toothbrush, hand scrubber, push broom, wide broom | Mk.1 brushes. The toothbrush is a joke in the story and a real slim toothbrush in the hand |
| Magnet, breaker, sonic and thermal families | Four sizes each, same family silhouette |
| Leaf blower, hammer, monitor, scanner, bomb, pulse, strike marker | Special tools |
| Held capsules and packages | Small, readable on a belt and in the hand |

### Vehicles and the contractor

| Model | Notes |
|---|---|
| Contractor | Sealed suit, separate limbs, posed in code: idle, walk, run, jump, sweep, drive. First seen on the Scuttle, as now |
| Scuttle, Dash, quad, roller, plow, hauler, crab, skimmer, Titan | Wheels, tracks, brushes or hover gear as separate parts. Driver sits in the seat |
| Transit pod | Rides the pads. Not a vehicle the player drives |

### Factory

Hub, hopper, crate, silo, kiln, smelter, press, recycler, trap, reclaimer, spinner, assembler, refinery, melter, electrolyzer, mixer, fabricator, rocket works.

Logistics: belt, ramp, bridge, splitter, merger, filter, priority, unloader.

Robots and power: dock, beacon, fence, solar panel, solar array, battery, pylon, tower, launcher, receiver, pad.

Each machine keeps a distinct silhouette so a factory can be read from a distance. Working machines still move: press, mixer, cogs, arms, crane, launcher kick. State lamps stay green, yellow and red, and the panel still says the state in words.

Orange inputs and blue outputs stay clear on every building. Each port carries a painted arrow on its side, pointing along the flow. The dust trap, receiver and other output-only buildings have a blue port and no orange input. The capsule launcher has an orange input; its launch tube is not a blue belt output.

### Places, robots and scenery

- Landfall exterior and hall: depot, shop, lab, deposit station, coffee, bunk, globe, belt ports, parked vehicles.
- Westgate, Eastreach, the Vault, including interiors, cryo pods and sleeping colonists.
- Crashed supply drop, weather station, buried finds.
- Crumb, Mother Mop, Orbital sweeper, tidy drone.
- Halo satellite and the rocket.
- Biome rocks and props for all five biomes. Large rocks still block walking. Dust still meets the rock.
- Colonists for Founding Day, middle distance, several cloth and skin colours.

Ledger as a hub robot belongs to `plan/25-bci-mars.md`. If that plan is built first, this pass remakes that robot in the same style. If this pass is built first, leave a simple stand-in and remake Ledger when plan 25 is built.

## Import and drawing

Keep the Stage 4 rule: the game never loads raw authoring files from `assets/` or `tools/models/out/`.

1. Extend the import script so it reads the new GLBs as well as any leftover kit parts still used as fallback.
2. Bake position, normal, colour and glow, plus optional roughness, into one compact file under `media/models/`. Keep the format free of three.js features so Stage 10 can port it.
3. `src/render/kit.js` stays the one loader. If the files fail, the game draws the current models and reports one console warning.
4. Moving parts stay separate, posed from recipe progress, robot jobs or vehicle state already in the snapshot. The simulation does not change.
5. Collision still uses each building's footprint.

No per-region objects. No new save fields. Existing saves load and show the new models.

## Lighting and materials

A better mesh under the current plastic light will still look cheap. After the sample models are approved, and before the full set is called done:

- Keep the Mars sun, the dusty fog and the helmet lamp.
- Give paint, rubber, glass and metal different roughness. Keep metalness low enough that Space-black shading cannot return.
- Soften contact shadows under machines, vehicles and the depot. Phone shadows may stay cheaper.
- Ground and dust keep their joins and blended biome colours. A little more grain is allowed if the near dust still clears with rounded edges.
- Reduced motion still holds moving parts still.

Do not add a post-process stack that drops the large planet under 60 fps on desktop or 30 fps on phone.

## Sample set, then the rest

Stop for the owner after the sample set. Do not make the other eighty models on an unapproved look.

The sample set:

1. First-person glove and toothbrush.
2. The press, with a moving ram, a state lamp, orange input, blue output, side arrows on the ports, near and far meshes.
3. The Scuttle, with the contractor in the seat.
4. One Landfall exterior view that includes the depot door and the shop sign.

Show before and after pictures from `npm run look`, plus a first-person shot of the glove and brush. Wait for approval.

If the sample set still looks generated, stop. Do not fill the planet with more of the same. The owner can then change the style sheet, try another method, or put Kenney back on the table.

## Order of work

1. Record `npm run look -- --tag=before-ai` and the large-planet frame time, draw calls, triangles and memory.
2. Write the style sheet, the briefs for the sample set, and the import path. Prove one GLB in game light.
3. Make the sample set. **Show the owner and wait.**
4. First-person tools and the contractor.
5. Vehicles.
6. Factory machines, then belts and logistics, then power and robots' buildings.
7. Landfall, colonies, scenery, robots, rocket and satellite.
8. Lighting and materials pass.
9. Full look check, performance, tests, changelog.

The game must load and run after every step. A missing new model falls back to the current one.

## Credits and disclosure

The credits line, and the ending credits when those exist, say that models were made with Claude and Blender. If the game is later submitted to Steam, the Content Survey must disclose pre-generated AI models. Sounds stay the recorded Stage 4B set, with Kenney unused.

No real brands, companies or people in any model, texture or prompt that asks for a likeness.

## Tests

- Every approved model has a script, an imported mesh, a triangle count under its cap, and a base on the ground at the origin.
- Every moving part has a pivot.
- No model enters a port cell or leaves its building's footprint.
- Orange inputs and blue outputs are still clear, with arrows painted on the side of each port.
- The toothbrush looks like a real slim toothbrush from the side, from the top, and in first person.
- The game loads and draws with the new model files missing.
- The contractor's feet stay on the ground while walking, on flat ground and at a pole.
- Near and far robot work still agree within 10%. Drawing a new Crumb does not change the job.

## Done when

This plan is done only after the owner asks for the work and every item below passes.

- The owner has approved the sample set, then the finished set.
- Every model in "What gets remade" is replaced, or has a noted reason for keeping the current mesh.
- A browser check passes on all three planets: Landfall, the starting tools, nearby dust, a pentagon, a biome edge, a busy factory, a half-buried ruin, the contractor on the Scuttle, and the orbit view.
- First-person tools and the glove look like the same set as the factory. The toothbrush matches `plan/style-refs/assets/tools/toothbrush-side.jpg` and `toothbrush-top.jpg`.
- Every remade model matches its side and top mockups in `plan/style-refs/assets/`.
- Performance budgets pass on the large planet, with before and after numbers in `CHANGELOG.md`.
- A clone without `assets/` and without Blender runs with the new models.
- Existing saves load. `npm test`, `npm run sim`, `npm run autopilot` and `npm run coop-check` pass.
- Recorded sounds still play. Kenney source packs are still unused.

## Risks

| Risk | Plan |
|---|---|
| Models look like a different game from each other | One style sheet, one sample set, owner approval before the rest |
| Photoreal or huge meshes | Triangle caps, 12 MB total, refuse a mesh with no script |
| Ports, belts or footprints break | Brief lists size, ports and moving parts. Tests check the footprint |
| The look still reads as generated | Sample set first. Stop if the owner says it still looks generated |
| Two thousand Crumbs drop the frame rate | Crumb cap 800 triangles, far mesh 200, measure 2,000 on the large planet |
| Stage 10 later has to port all of this | One loader, one baked format, nothing in `media/` depends on three.js |
| AI disclosure is missed | Credits line now. Steam survey if the game is submitted there |
