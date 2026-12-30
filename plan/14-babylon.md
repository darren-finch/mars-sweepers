# 14. Babylon.js renderer

**Parked, 30 December 2026.** The owner does not know if this rewrite will happen. Stay on three.js. Do not start this stage unless the owner asks.

Stage 10. This stage replaces three.js with Babylon.js and keeps the current game, look, saves and performance budgets. Gameplay, simulation, the interface and the save format stay as they are.

## Why this is a renderer swap

The simulation already lives in a Web Worker. The page already talks to it with commands. three.js is imported only from `src/render/`. That split is what makes the move small enough to finish:

| Keep | Replace |
|---|---|
| `src/sim/`, `src/world/`, `src/data/`, `src/ui/`, `src/save/` | `src/render/` |
| Commands, worker snapshots, `window.marsSweepers` | The import map entry for the 3D library |
| IndexedDB saves, version and migrations | Procedural models, rebuilt with Babylon meshes of the same shapes |
| HUD, panels, pause menu, title screen | Camera, lights, sky, fog, shadows, orbit view |

`src/render/belt-stream.js` is shared cargo math used by the worker. Move it to `src/sim/belt-stream.js` in this stage so the renderer folder holds drawing only.

## Defaults this plan assumes

These match `plan/11-open-questions.md`. If the owner changes one, update this file in the same change.

- Keep the current art direction: lighting, sky, ground colours, Landfall, and the procedural models. Add compatible detail only where a Babylon rebuild would otherwise look worse.
- Pin `@babylonjs/core` to one exact version through an import map. Upgrade it only on purpose.
- Keep no bundler. Load Babylon as native ES modules, using granular `.pure.js` imports so the browser does not fetch unused barrels.
- Self-host the pinned Babylon files under `vendor/babylon/` for local play and for the live site. A public CDN is fine while developing, and the live site in Stage 11 serves its own copy.
- Stay on WebGL for Stage 10. Custom GLSL ports across with less risk than a WebGPU rewrite. WebGPU can be a later option once the look matches.
- Draw relative to the camera, as Stage 1 already requires. The large planet stays 2.6 km in radius.
- Port the Stage 4 kit parts and contractor as they are. Do not add new models here, so any change in the look is a porting mistake.
- Keep the shared vertex-colour factory material, with its position, normal, colour and glow attributes. The parts in `media/models/` use the same format.

## What has to be rebuilt

The current renderer is about 240 KB of JavaScript in 23 files. The hard parts are the custom shaders and the instanced drawing, not the scene graph.

| Current three.js piece | Babylon.js replacement | Files |
|---|---|---|
| `WebGLRenderer`, scene, camera, ACES tone mapping, PCF soft shadows | `Engine`, `Scene`, `FreeCamera` or equivalent, image processing, shadow generator | `renderer.js`, `view.js` |
| `ShaderMaterial` sky, halo and dust field | `ShaderMaterial` with the same GLSL, uniforms listed by name | `renderer.js`, `dust-field.js` |
| `MeshStandardMaterial` with `onBeforeCompile` | `PBRMaterial` plus `MaterialPluginBase`, or a full `ShaderMaterial` if the plugin cannot keep the look | `ground.js`, `factory-art.js` |
| `InstancedMesh` | Thin instances, with a `Float32Array` of matrices | scenery, factory, belts, parcels, weather, effects, base camp |
| `WebGLRenderTarget` dust picture | `RenderTargetTexture` | `dust-field.js` |
| `DataTexture` region atlas | `RawTexture` | `ground.js` |
| Procedural models from boxes, cylinders and lathes | The same silhouettes from Babylon meshes and vertex data | `models.js`, `equipment.js`, `factory-art.js`, `base-camp.js` |

Port shaders in this order, checking the look after each one:

1. Sky, fog, sun, hemisphere light and the helmet lamp.
2. Far ground and the region atlas, with biome colours blended across neighbours.
3. Near dust: the 22.5 cm layer, 72 × 72 masks, rounded brush edges, pentagon joins, survey lines.
4. Landfall, tools, vehicles, machines, belts and cargo.
5. Orbit globe, relief, landmarks and the Regions overlay.
6. Weather, finds, sweep effects and confetti.

## Rules that still apply

- No per-region meshes. Region state stays in typed arrays.
- Dust meets cleanly at every region edge, including pentagons. Hard hex colour steps are a fail.
- Performance budgets in `plan/09-technical.md` still apply on all three planets.
- Existing Stage 9 saves still load.
- `legacy/` and any remaining reference build stay untouched.
- The game still loads with no console errors.

## Look check

Open the game in a browser on all three planets and inspect:

- Landfall and the starting tools
- Nearby dust, a pentagon and a biome edge
- A factory with belts and cargo
- The orbit view, including relief and the Regions overlay
- Phone layout at 390 × 844

Compare each view with Stage 9 screenshots. A model that looks simpler, a dust gap, or a hard biome step is a fail.

## Done when

- The game runs on Babylon.js with no three.js import left in `src/`, `index.html` or `package.json`.
- The look check above passes on all three planets.
- Frame rate, simulation time, memory and large-save load still meet `plan/09-technical.md`.
- `npm test`, `npm run sim` and `npm run autopilot` pass.
- Stage 9 saves still load.
- `CHANGELOG.md` records the renderer swap, the look check and the measured frame times.

## Risks

| Risk | Plan |
|---|---|
| Ground shader look drifts | Port `ground.js` first after the sky, and keep Stage 9 screenshots beside the new views |
| Thin instances change factory or scenery batching | Keep the same batching distances and instance counts; measure draw calls |
| Unbundled Babylon downloads too much | Granular `.pure.js` imports, then measure load time on the large planet |
| Shadow or tone-mapping mismatch | Match the current sun, exposure and shadow map sizes before adding detail |
