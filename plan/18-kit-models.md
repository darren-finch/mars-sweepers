# 18. Kit models

Stage 4A. The owner moved this work forward on 29 December 2026: everything already in the game should look good before robots are added. It adds repainted parts from two Kenney model kits, moving parts in the factory, and a proper contractor. Gameplay, simulation, saves and performance budgets stay as they are.

The game still uses three.js in this stage. Stage 10 ports the result to Babylon.js, so keep kit loading in one file and the baked format free of engine features.

**Later stages use these packs too.** Rows marked with a later stage are built when that stage adds the building, not now.

## State on 29 December 2026

Stage 4A is built. The part list is `tools/kit-manifest.js`, and what each machine wears is in `src/render/machine-parts.js`. Those are now the source of truth for current buildings; the tables below still guide later stages.

- **Added while building:** soft bevelled edges on every box and drum in `src/render/soft-shapes.js`, smoke from working chimneys, and state lamps drawn in code in place of the kit's traffic light.
- **Changed:** the crane swings by itself rather than following progress. The rocket stands complete. The domes stand alone, without corridors between them. Kenney is credited in `README.md`, because the game has no credits screen until the ending.
- **Kept:** belts, ramps, bridges, hand tools, the roller and hauler, and rocks outside the red plains. The contractor's first-person gloves already matched.

## The source kits

Both kits are in `assets/`, which Git ignores. The game never loads them directly.

| Kit | Folder | Models | Licence | Colour |
|---|---|---|---|---|
| Factory Kit 3.0 | `assets/kenney_factory-kit_3.0/Models/GLB format/` | 143 | CC0 | One shared 512 px swatch image, `Textures/colormap.png` |
| Space Kit 2.0 | `assets/kenney_spaceKit/Models/GLTF format/` | 153 | CC0 | Plain material colours, no textures |

CC0 allows commercial use, changes and redistribution with no credit. Credit Kenney on the credits screen anyway.

Checked on 29 December 2026 by reading every GLB file:

- **They are light.** Most parts have 50 to 500 triangles. The heaviest is under 1,000.
- **Factory Kit is built on a 1 m square grid.** Its belt corners turn 90°. The game's belts turn 60° on a hex grid.
- **Space Kit is small and off-centre.** A corridor is 1 m tall and an astronaut 0.79 m. Parts sit about 2 m from their own origin, with scaled parent nodes.
- **Space Kit materials say fully metallic.** Used as they are, they would draw almost black in this lighting. Ignore the metalness value.
- **The round hangars are hexagonal.** They measure 3.27 × 2.83 m, the exact proportion of a regular hexagon, so they suit the region grid.
- **Few parts are animated.** Pistons, levers, floor buttons and one door have clips. The robot arms, crane and hangar gates have separate moving nodes but no clips.
- **Factory Kit colours bake cleanly.** Sampling the swatch image at each corner matched the picture on all but 28 of 30,161 triangles. All 28 are in two belt parts this plan does not use.

## Defaults this plan assumes

These match questions 34 and 35 in `11-open-questions.md`.

- **The current look stays.** Kit parts are repainted in the game's colours and added to the current models. A current model is replaced only when a side-by-side screenshot shows the kit version is better.
- **Bake, don't load GLB files.** An import script turns chosen parts into one compact file. That avoids a glTF loader, extra materials and extra texture reads.
- **Raw kits stay out of Git.** Only the imported file is committed, so a fresh clone and the live site work without the kits.

## Import script

Add `tools/import-kit.js`, run with `npm run import-kit` in PowerShell. It is an authoring tool, not a build step: its output is committed and the game loads that.

1. Read the list in `tools/kit-manifest.js`. Each entry has the game's own part name, source file, scale, turn, paint map and any moving nodes.
2. Apply every node transform, put the part's base centre at the origin, then scale it.
3. Repaint. Map each Space Kit material and each Factory Kit swatch to a game colour, keeping the swatch's light-to-dark gradient. Swatch pixels are sRGB. Space Kit material colours are linear.
4. Write position, normal, colour and glow, the same attributes `factory-art.js` already bakes. Kit parts then join a machine's existing mesh and material, and add no draw calls.
5. Keep moving nodes as separate parts with their pivots. Store the start and end poses of the piston, lever and door clips.
6. Write `media/models/kit.bin` and `media/models/kit.json`.

`src/render/kit.js` loads both files once and hands out parts by name. If they fail to load, the game draws the current models and reports one console warning.

## Paint rules

| Kit colour | Becomes |
|---|---|
| Space Kit light metal, Factory Kit pale grey | White `#f4efe9` or the current steel |
| Space Kit dark metal, Factory Kit purple-greys | The current dark and steel tones |
| Factory Kit blue machine shells | White, with a blue `#0b6fc4` or rust trim to suit the machine |
| Kit orange trim | Yellow, white or steel near ports; rust only on parts well away from ports |
| Space Kit salmon rock | The biome's own rock colours |

**Orange always means input and blue always means output.** Never put orange or blue kit trim beside a belt port, and never cover a port, its arrow or its slots.

## What goes where

Scales are starting points. Judge each against a 1.8 m contractor.

### Factory

| Building | Kit parts | Movement |
|---|---|---|
| Kiln | `chimney_detailed`, `pipe-large-bend` | |
| Smelter | `hopper-high-round`, `crane-lift` | Lift dips while working |
| Press | `piston-square`, `piston-thin-round` | Pistons stroke with the recipe |
| Recycler, Reclaimer | `cog-a` to `cog-e`, `hopper-square` | Cogs turn |
| Assembler (8 m) | `robot-arm-a` × 2, `machine-window`, `catwalk-straight`, `catwalk-stairs` | Arms swing |
| Fabricator (8 m) | `robot-arm-b`, `scanner-high`, `machine-fortified` | Arm and scanner move |
| Refinery (8 m) | `pipe-large-*`, `pipe-large-valve`, catwalks | |
| Melter, Electrolyzer | `pipe-glass-large-*`, `machine_barrelLarge` | |
| Mixer | `hopper-round`, `pipe-large-curve` | Existing paddle |
| Rocket works (12 m). The rocket itself comes in Stage 7 | `crane`, `rocket_baseA`, `rocket_fuelA`, `rocket_sidesA`, `rocket_topA`, `supports_high`, catwalks | Crane arm turns; the rocket builds up in sections with recipe progress |
| Silo | `catwalk-stairs`, `rail_corner` | |
| Spinner, crate, hub, belts, splitters | Keep the current models | |

- **Warning lights:** `warning-traffic` on each machine shows its state: green for working, yellow for waiting on goods, red for blocked or no power. Panels still say it in words, so colour is never the only signal.
- **Steam and smoke** come from the current effects, placed at the new chimneys.

### Robots, power and transport

| Building | Stage | Kit parts |
|---|---|---|
| Robot dock | 5 | `hangar_smallA` at 2×, which is exactly 4 × 2 × 4 m. Its gates open as a Crumb drives in |
| Catcher hopper | 5 | `hopper-high-square`, `satelliteDish` |
| Capsule launcher | 6 | `pipe_open`, `pipe_ringHigh` and `pipe_ringSupport` as a coil barrel |
| Receiver | 6 | `satelliteDish_large`, `hopper-high-round` |
| Battery bank | 6 | `machine_barrelLarge`, `machine_generator` |
| Pylon | 6 | Procedural mast with a `machine_wireless` head |
| Transmission tower | 6 | Stacked `structure_detailed` and `supports_high` |
| Priority beacon | 5 | `warning-orange` |
| Transit pad | 7 | `gate_complex` and `platform_large`, with a `monorail_trainPassenger` pod |
| Orbital sweeper | 7 | `craft_cargoB` hull with procedural sweeping gear |
| Hover skimmer | 7 | Current model with `craft_racer` engine and canopy parts |

### Colonies and scenery

| Place | Kit parts |
|---|---|
| Landfall and the research lab | `desk_computerCorner`, `desk_chairArms`, `screen-panel-wide`, `screen-hanging-wide`, `box-*`, `barrels`, `cone` |
| Westgate, Eastreach, the Vault | `hangar_roundA`, `hangar_roundB` and `hangar_roundGlass` as region-sized domes at about 3.5× (11.4 × 9.9 m), joined by `corridor_*` pieces at 3× |
| Colony equipment | `satelliteDish_detailed`, `machine_generatorLarge`, `structure_closed` |
| Crashed supply drop | `rocket_sidesA`, `rocket_finsA`, `barrel`, `box-large` around the current capsule |
| Red plains | `rock_largeA`, `rock_largeB`, `meteor_detailed`, `rocks_smallA` as extra variety |
| Glass dunes | `rock_crystalsLargeA`, `rock_crystalsLargeB`, repainted |

Give each colony its own identity: rust trim and heavy generators at Westgate, yellow trim and glass domes at Eastreach, blue trim and frost at the Vault. Kit ruins rise from the dust in the same steps as now, roofs first. Stage 4 rebuilds the outside of the ruins; Stage 7 adds interiors and working equipment.

Corridor pieces join at 90°, so link domes with straight runs and hide angled joints inside the domes.

### Not used

- **Factory Kit belts, junctions and corners.** They turn 90°, and the game's belts already have moving treads, 60° bends, four heights and real cargo.
- **Space Kit terrain, roads and craters.** The planet surface is one continuous mesh, and these would break the rule that dust meets cleanly.
- **Factory Kit walls and floors.** They are square; Landfall is round.
- **Weapons, turrets, the alien and the bones.** They don't suit the story.
- **`oopi`,** the eyeball character. It is recognisably Kenney's.

## What the kits don't have

Ordered by how hard each one is to replace.

| Missing | Why it matters | Best substitute |
|---|---|---|
| A contractor in a sealed suit, with a walk | Stage 12 shows other players at close range. Kit astronauts have bare heads, blocky bodies and no animation | Build a full body in Blender from the shapes of `rider()` in `equipment.js`, which already has the suit, helmet and cuffs. Give it separate legs, arms and held tool. Pose it in code: idle, walk, run, jump, sweep, drive. **A first draft exists in `tools/models/contractor.py`.** Stage 4 uses it for vehicle drivers, and Stage 12 for other players |
| Hand tools | The player looks at these all game. There are 20 core tools plus the special ones, and neither kit has any | Keep the current tools. This is the largest gap, but it is already solved |
| Ground vehicles | The kits have hovering craft and a monorail, nothing with wheels, tracks or brushes | Keep the current vehicles. Use kit seats, screens, lights and pipes as detail |
| Sleeping colonists and cryo pods | The Vault and the ending depend on them | Pod: `pipe-glass-large` laid on a `machine_barrelLarge` base, with frosted glass and a blue glow. Sleeper: `astronautA` or `astronautB` at about 2.2×, repainted in several skin, hair and clothing colours. Frost hides the low detail |
| Colonists waking and walking | The Founding Day scene | The astronauts' arms, legs and head are separate nodes, so pose them in code. Keep them at a middle distance |
| Solar panels | Power needs hundreds | Build on the panels already at Landfall, with one design for each of Mk.2, Mk.4 and Mk.5 |
| Crumb and Mother Mop | Hundreds are on screen | Keep the current robot models, with Mk stripes and kit antennae |
| Basalt, frost and rust scenery | Space Kit rock is only red, plus one crystal type | Keep the current columns, shards, ice and vents |
| Belts with 60° turns | Every factory | Keep the current belts |
| Halo satellite | Seen at launch and in orbit | Procedural body, small solar panels and a `satelliteDish` |

If the Blender-built contractor does not look good enough, look at the CC0 [Ultimate Space Kit](https://quaternius.com/packs/ultimatespacekit.html) by Quaternius. It has suited characters with walk and run animations. At least some of them are animals, so check for a usable human or a closed helmet first. Using a skinned character also means adding animation support to the import script.

## How to make the missing models

Build them with Blender scripts, matching Kenney's shapes and using the game's colours. Blender 5.3 is installed on the owner's PC, and it opened a Kenney GLB from a script with the arms, legs, head and body as separate parts.

1. **Script each model** in `tools/models/`, run with `npm run make-models`. Start from Kenney parts where they fit, and build the rest from simple shapes.
2. **Follow one style sheet:**
   - Chunky, slightly oversized shapes with small bevels on the main edges.
   - Flat colours from the game's palette, with no texture detail. Darker shades only where a swatch gradient would give them.
   - 50 to 1,000 triangles for props and machine parts, and at most 3,500 for the contractor.
   - Real sizes in metres, base at the origin. Anything that sits on the build grid fits a hexagon.
   - Moving parts as separate named objects, with the pivot at the joint.
3. **Render four views** beside a matching Kenney part and the current game model. Fix it until all three look like one set.
4. **Export GLB** and send it through the same import script as the kits. Commit the script and the imported result.

| Model | Method |
|---|---|
| Contractor | Blender script, from the shapes of the current `rider()`. Separate limbs posed in code, so no skeleton is needed |
| Colonists, cryo pods | Kenney astronaut and glass pipe parts, adjusted in Blender |
| Solar panels, pylons, satellite | Blender script; they are mostly boxes and frames |
| Hand tools, vehicles, robots | Keep the current models. Remake one only if it looks out of place beside the new parts |

**AI model generators are not the main method.** They tend to give dense, uneven meshes with shading painted into the textures, and moving parts usually need separating by hand. Licences differ by service and plan, and Steam asks developers to disclose AI-made content. They can still help with reference pictures for a shape.

**If the owner wants to model by hand,** [Asset Forge](https://kenney.nl/tools/asset-forge) is Kenney's own tool for building models from ready-made blocks. It cost $19.95 when checked, and whatever is made in it belongs to its maker.

## Performance

- **Before adding anything,** record frame time, draw calls and triangles for the busy factory view on the large planet.
- **Near only:** kit detail and moving parts appear within the current near distance. Far machines keep the simple mesh.
- **Moving parts** are one thin-instance batch for each part type, posed from recipe progress already in the nearby factory report. The simulation does not change.
- **Limits:** the imported file is at most 2 MB, and the busy factory view gains at most 20 draw calls.
- **Reduced motion:** arms, cogs and pistons rest in a neutral pose.
- **Collision** still uses each building's footprint. Kit parts never stick out into a walkway or a belt cell.

## Order of work

1. Record screenshots and the performance baseline from the current game.
2. Write the import script, the loader and their tests. Import five parts and prove the paint in game light.
3. Finish the press as the sample: kit parts, a moving piston, a warning light, near and far versions. **Show the owner before and after pictures and wait for approval.**
4. Do the other machines, the hopper, crate and silo, then compare tools and vehicles side by side.
5. Put the approved contractor in the driving seat, and match the first-person gloves to it.
6. Do Landfall, the shop and the research lab, then the ruins, supply drop and rocks.
7. Add the credits line. Show the owner the finished set.

## Tests

- Every manifest entry exists in `kit.json`, has valid indices and sits on the ground at the origin.
- Every moving part has a pivot.
- No kit part enters a port cell or leaves its building's footprint.
- The game loads and draws with `kit.bin` missing.
- The contractor's feet stay on the ground while walking, on flat ground and at a pole.

## Done when

- The owner has approved the sample machine, and every current building has its parts or a noted reason for keeping its current model.
- A browser check passes on all three planets: Landfall, the starting tools, nearby dust, a pentagon, a biome edge, a busy factory, a half-buried ruin, the contractor on the Scuttle and the orbit view.
- Orange inputs and blue outputs are still clear on every building.
- Performance budgets pass on the large planet, with the before and after numbers in `CHANGELOG.md`.
- A clone without `assets/` runs with the new models.
- Existing saves load, and `npm test`, `npm run sim` and `npm run autopilot` pass.

## Risks

| Risk | Plan |
|---|---|
| The kits look like a different game | Repaint everything, approve one machine first, and keep any current model that looks better |
| Machines become hard to tell apart | Keep each machine's current silhouette; kit parts are detail |
| Flat kit shading beside smooth current models | Compare them in game light. Leave the part out if it clashes |
| Stage 10 has to port all of this | One loader file, one baked format and one material. Nothing in `media/` depends on three.js |
