# I Want A Promotion: briefing for coding agents

Read this file first, every session. It tells you what the project is, where everything lives, the rules for changing it, and how to finish each stage.

## 1. What you are building

I Want A Promotion is a first-person 3D cleaning and factory game. The first posting is Mars. The project folder is still named Mars Sweepers.
The player cleans an entire round planet of Mars, region by region, across five biomes of dust. They start with a toothbrush and grow to a planet-wide factory with unlimited robots.
There is no money in play: everything is built from resources.
The story is BCI: a janitor sent to Mars, with Ledger as an assistant who types his lines.
The first release is Mars: campaign, Super Senior Janitor, then a long storm postgame and an infinite sandbox. CEO waits for the full solar-system release. Detail is in `plan/future/26-long-game.md`.

The full design is in `plan/`. It is the source of truth. If the code and the plan disagree, the plan wins, unless the owner has changed a decision (see section 9).

| Read this | When |
|---|---|
| `plan/00-overview.md` | Always, first |
| `plan/10-stages.md` | Always: the live roadmap |
| `plan/11-open-questions.md` | Before starting current work. Each open question has a default answer |
| `plan/09-technical.md` | Before writing any code: architecture, data model, performance budgets, file layout |
| `plan/02` to `plan/08` | The design detail for whatever the work touches |
| `plan/archive/12-capsule-controls-hud.md` | Before changing inventory, the hammer, the HUD or the backpack. Open every HUD URL in that file |
| `plan/archive/13-finish-panels-belts.md` | Before changing finish, sweeping look, building panels, storage, the shop, the research lab, the resources monitor, the goal HUD, the build grid or belts. Open every HUD URL in that file |
| `plan/14-babylon.md` | Parked: Babylon.js renderer. Do not start unless the owner asks |
| `plan/15-live-site.md` | Parked live-site notes. OCI hosting is the next host job |
| `plan/16-coop.md` | Co-op rules |
| `plan/17-global-servers.md` | OCI co-op servers. Next host job |
| `plan/archive/21-main-menu.md` | Before changing the title screen or main menu. Open every picture in that file |
| `plan/22-story-intro.md` | Moved. The Mars lore pass now lives in plan 25 |
| `plan/23-ai-models.md` | Parked, still planned: AI models pass. Do not start unless the owner asks |
| `plan/24-solar-system-steam.md` | Later worlds, freight, Steam client. Not a lore pass. Mars BCI comes first |
| `plan/25-bci-mars.md` | Built. The Mars lore and feel pass: opening, Ledger, Earth rocket, Super Senior Janitor. Open the pictures in `plan/style-refs/plan-25/` before changing any model, weather or story scene |
| `plan/future/26-long-game.md` | Future release: Mars postgame, Overtime Issue, later CEO. Keep updated as the game progresses |
| `plan/27-terrain-collision.md` | Built. Terrain, collision, hands, tools, whirl grit, cinematics, speech sounds, testing skip, power ghost lines, stuck fallback, toothbrush tank and packing |
| `plan/28-alpha-profile.md` | Built, not live yet. Exclusive alpha: finished sign-in, live OCI servers, Windows accounts, profile, lifetime stats, account achievements, skins |
| `plan/29-blueprints-logistics.md` | Planned: Mk.3 logistics docks, crates, builder and logistics robots, blueprint ghosts, master builder drone, robot retirement |
| `plan/30-wildlife.md` | Later: optional Martian wildlife, world difficulty, defense. Do not start unless the owner asks |
| `plan/31-emotes.md` | Built: 30 unlockable emotes, three for playtesters and developers, the emote wheel, the Emotes tab, high fives and the conga line |
| `plan/future/` | Later-release plans. Not current work. Keep them updated as the game progresses |
| `plan/archive/` | Finished stages and old prompts. Read only when a later change needs those notes |

## 2. Current state of the code

`current-build/` holds the last working version, made before this plan. It is a reference and a parts bin, not the final structure.

| File | What it is |
|---|---|
| `current-build/index.html` | Page, HUD, panels and all CSS. Loads three.js r160 (UMD build, global `THREE`) from `cdn.jsdelivr.net`, then `data.js`, then `game.js` |
| `current-build/data.js` | Every balance number of the old design: planets, soils, items, machines, tools, vehicles, upgrades, robots. Exposes `DATA` |
| `current-build/game.js` | The whole game in one 109 KB file of dense, very long lines, in sections marked `/* ---------- Name ---------- */` |
| `current-build/tools/balance-sim.js` | Node script that simulates a player buying upgrades and prints time to finish each planet. Run `node current-build/tools/balance-sim.js` |
| `current-build/tools/harness.py` | Playwright (Python) harness that boots the game headless and exposes `window.marsSweepers` for scripted tests |

**Sections of `game.js`:** Names and goals · State · Terrain · Dust grid · Renderer, sky, light · Model kit · Shop pictures · Base camp · Particles · Sound · Messages · Hoppers, belts, capsules · Robots · Player and vehicles · Weather · Progress · Shop · Panels · Input · Saving · Loop.

**Worth reusing:**
- The icosahedral hex lookup (`ICO`, `hexAt`, `layHexes`), which already builds a 10F²+2 Goldberg grid.
- The procedural models: tools, vehicles, machines and robots made from simple three.js shapes, in Model kit, `cars4`, `machModel` and `botModel`.
- The vehicle digging speed limit, which makes vehicles leave a clean path.
- The orbit view.
- The capsule rendering, which uses an InstancedMesh.

**Must be replaced** (see `plan/09-technical.md`):
- The cube-map dust texture. It cannot scale to the new planet sizes.
- Money and every money price.
- The single-file layout.

**Claude-specific code to remove.** The old build ran as a hosted Claude artifact and has two hooks that do nothing elsewhere:
- `window.claude.use('db')` and `use('user')` for cloud saves.
- `window.claude.hot` for keeping state across reloads.

Both are written to fail safely when missing. In the new build, use IndexedDB saves only, unless the owner asks for cloud saves.

**Testing hook:** the old build exposes `window.marsSweepers` with getters for state and functions such as `step(dt)`, `sweep`, `setup`, `state` and `choose`. Keep an equivalent debug object in the new build. Every automated test depends on it.

## 3. Glossary

| Term | Meaning |
|---|---|
| Region | One hexagonal cell of the planet's grid, 12 m across. 12 of them are pentagons. Players never see the word "hex" |
| Biome | A large patch of one kind of dust: red plains, rust fields, basalt flats, glass dunes, frost caps (at the poles) |
| Dust layer | The dust covering a region, of its biome's dust. Open ground is about 22.5 cm. After plan 25 it piles around rocks and never sits under a collidable obstacle |
| Finished region | At least 99% of its dust removed. After plan 25, survey lines show only while scan is toggled on with G. Today only finished regions can be built on. After plan 25, buildings may stand on dust, and placing one clears the dust under it. See plans 25 and 26 |
| Landfall | The starting base, on the equator in red plains |
| Colony level | Landing, Foundry, Quarry, Glassworks, Frostline. Each one unlocks one new kind of dust |
| Mk.1 to Mk.5 | Technology generation, equal to dust tier. A Mk.N item can sweep dust tiers 1 to N |
| Colony project | The three-phase delivery that raises the colony level |
| Advancement | A smaller delivery that unlocks one thing within a level |
| Research | Small speed and efficiency upgrades, capped per colony level during the Mars campaign. Caps can lift later. See plan 26 |
| Hub | Colony base storage: unlimited per resource, one inventory shared across all hubs |
| Salvage | Resource earned by finishing regions |
| Receiver | Catches everything that is fired: capsules from launchers, Mother Mops, Orbital sweepers, vehicles and tools. Hoppers Mk.3 or above still catch too, more slowly |
| Robot request | How many robots of a kind a dock asks for. Docks have a priority, and equal docks share a shortage. See plan 05 |
| Robot controller | Mk.3 hotbar tool that shows and orders every robot from above |
| Job | One timed thing a robot is doing: drive, sweep, unload or refit. Near and far robots use the same jobs |
| Crew | The Crumbs that belong to one robot dock |
| Logistics dock | Home for builder and logistics robots. Makes a logistics network with a logistics range and a larger builder range. See plan 29 |
| Logistics crate | Field store on the logistics network. Builder robots take parts from it. Logistics robots restock it |
| Ledger | Your BCI assistant. After plan 25 he has a body and a type-in dialogue box for memos, goals and the tutorial. His voice is one or two words of teasing gibberish |
| Robot dock | Home for Crumb robots: slots, buffer, power, an output. Fleet size is limited by docks, not price |
| Ability | A level's signature tool or suit module, such as Dust tether or Ground pound |
| Suit module | An ability slotted into the suit. 1 slot at Foundry, +1 per later level |
| Transit pad | Player fast travel between pads: colony pads and, from Glassworks, buildable ones |
| Earth rocket | Campaign ride home after Frostline. Flies to Earth for Super Senior Janitor |
| Super Senior Janitor | Mars promotion, in the Earth office |
| CEO | True ending, locked until the full solar-system release |
| Dust pit | Infinite farmable dust source, in the Mars postgame |
| Still Holding | Postgame achievement: stay at or above 95% clean for the hold window |
| Overtime Issue | Mars postgame suit, worn to show the hold in co-op |
| Throughput record | Infinite achievement for a good’s production rate. Starts in the Mars postgame sandbox |
| Export quota | Repeating BCI goods order after CEO. Another infinite sink |
| Wildlife colony | A nest of native Martian fauna under the dust. Optional at world creation. See plan 30 |
| Habitat disturbance | Cleaning or building near a colony, which can wake wildlife |
| Industrial resonance | Vibration from machines, vehicles and factories, which can draw wildlife |
| Janitor preset | World-creation difficulty: Noob, Novice, Professional, or I AM JANITOR |

## 4. Rules

### Architecture
- **Simulation in a Web Worker.** World state, robots, factory, power and progression run in a worker; the main thread renders and sends commands. JavaScript only; use WebAssembly (Rust) only for a hot spot that profiling proves needs it. See `plan/09-technical.md`. From Stage 12, co-op worlds run that same simulation on a dedicated Node server.
- **No build step.** Plain ES modules loaded by the browser, using the folder layout in `plan/09-technical.md`.
- **three.js** is pinned to an exact version through an import map, and only upgraded on purpose. Stay on three.js. Stage 10 Babylon.js is parked unless the owner asks.
- **Every tunable number** lives in `src/data/`: prices, rates, recipes, research, projects, achievements and planet sizes. No balance numbers in logic files. This is what makes Stage 9 balancing possible.
- **Deterministic simulation:** same save and same inputs give the same result. Use a seeded random generator for world generation and simulation, never `Math.random()` there. Visual effects can use `Math.random()`.
- **No dead ends.** A player must never be able to lock themselves out of progress by using up a resource. Keep the budget rule test passing (see "Never running out" in `plan/06-factory.md`).
- **No per-region objects.** Region state lives in typed arrays. Never create a JavaScript object or engine object per region. There are up to 676,002 of them.
- **Built for co-op:** players live in a list, every change goes through a command, ids are stable, and upgrades follow the shared and personal groups. See `plan/09-technical.md`, `plan/03-progression.md` and, from Stage 12, `plan/16-coop.md`.
- **Readable code.** Normal line lengths, named functions, short comments that say why. Do not imitate the dense style of `current-build/game.js`.

### Performance budgets

These are acceptance tests, not goals:
- **Frame rate:** 60 fps in the Windows app.
- **Simulation:** at most 4 ms per frame.
- **Memory:** at most 500 MB on the large planet.
- **Robots:** 2,000 without slowdown.
- **Loading:** a large save opens in at most 3 s.

### Saves
- **Format:** every save has a version number. Version 20 swaps Domino for the Cheese wire and Overtime for Return to sender. Version 19 swaps the Recall module for the Grapple line. Version 18 rebuilds the higher hills and grouped rocks from the seed and clears dust under their new solid shapes. Version 17 takes the dust out from under medium rocks, which are now solid. Version 16 is the BCI story and dust that never lies under anything solid. Version 15 clears unpaid building and belt plans. Version 14 adds achievements. Version 13 adds restored bases, satellites, memos and the ending. Version 12 adds power and launcher links. Version 11 adds robots. Version 10 migrates version 9 belts to exterior hub ports and adds open belts and discoveries. Version 9 rebuilt every region id, so only saves older than 9 are deleted when the game opens.
- **No breaking changes** to the save format after Stage 1 without a migration in `src/save/migrate.js` and a test for it.
- **Storage:** IndexedDB, compressed with the browser's `CompressionStream`. Each world has its own save. Autosave every 5 minutes overwrites that world's current save. From Stage 12, co-op worlds save on the dedicated server, using the same versioned format.

### Game content
- **The player is a human contractor, never a robot.** A lone cleaning robot on an abandoned planet is the premise of a well-known film.
- **Nothing from Moon Sweepers:** do not use its names or wording, including R.O.N.I., J.O.O.N.A.S., Capsule Catcher, Upgrade Matrix, Building Tool, Lunar Surface Department and LSD. Use this project's names from the plan.
- **No real brands, companies or people** anywhere in the game.
- **Models are made by hand in code,** in `src/render/`, in the low-poly look of `plan/style-refs/plan-25/`: deliberate facets, separate paints, worn surfaces and lamps. `form.js` draws shapes with the storyboard's measurements, and `look.js` holds every paint and surface. Do not import model packs.
- **Source sound packs** live in `assets/`, which Git ignores. Never commit or publish them, and never load them from the game. Import chosen sounds into `media/` with `tools/import-sound.js`. Do not use the Sonniss sounds with any AI audio tool; their licence forbids it.
- **Tone:** dry comedy. Ledger is helpful and low-key insults you about half the time. See `plan/01-lore.md`.
- **Never deny a dropped plan.** When the story changes, write the new story as if it had always been so. A line must not say what will not happen or what something is not, such as “it flies home, not to Venus”. The player never knew the old plan.

### Interface and look

Keep the current build's look:

| Element | Value |
|---|---|
| Fonts | Barlow Condensed (headings, big numbers) and Barlow (text), from Google Fonts |
| Ink | `#2b1216` |
| Blue accent | `#0b6fc4` |
| Sky accent | `#7cc8ff` |
| Rust | `#b4481f` |
| White | `#f4efe9` |

- Every screen looks like the main menu: dark ink, square corners, a rust mark on the chosen row, and the game showing around it. The pause menu is split 40/60: controls on the left, and the open page over all the rest in see-through ink. Every other window in a world opens in the middle of the screen. Colours are variables at the top of `styles.css`, and `src/ui/panels.css` gives windows their look. The HUD is white text on translucent ink.
- Nothing on screen can be highlighted, except text being typed.
- Labels are in sentence case, written in plain words a player understands, with no developer jargon. HUD goals and look-at lines are short sentences. Control hints show a keycap icon for the bound key.
- Buttons are at least 44 px tall. Everything must work by mouse and keyboard in the Windows app. Phones and the web are no longer targets: do not design or test for them.
- Respect `prefers-reduced-motion`.
- Keep the plan 25 look: muted paint, flat facets, warm light and glowing lamps. Compare before and after with `npm run look`.
- Dust meets cleanly at region edges, including pentagons. Biome colours blend across neighbouring regions. Hard hex colour steps are a fail.

## 5. How to work through a stage

1. Read `plan/10-stages.md` for the current work, then the plan documents it touches.
2. Check `plan/11-open-questions.md` for questions marked as needed by that work. If the owner has not answered, use the suggested default and say so in your summary.
3. Write or extend tests first where the stage has testable rules (region math, factory flow, power, saves).
4. Build the stage in small, working steps. The game must load and run after every step.
5. Run the full test suite, the autopilot and the balance simulator.
6. Check every "Done when" item in the plan for that work. It is not done until all of them pass.
7. Update `CHANGELOG.md` with what changed, what was tested and anything left over.
8. Commit each stage, and each major feature within or between stages, as soon as it works and its tests pass. Don't start the next one on top of uncommitted work.
9. Stop and report to the owner before starting the next stage.

## 6. Testing

| Tool | Purpose | Notes |
|---|---|---|
| `tests/` | Unit tests for region math, biomes, factory, power, saves | Runs in Node or a test page; created in Stage 0 |
| `tools/autopilot` | Plays the real game headless, measures lap times, sweep rates and frame time | Port `current-build/tools/harness.py`, or rewrite with Playwright for Node |
| `tools/balance-sim.js` | Simulates a whole game per planet and reports the unlock timeline, the longest gap between unlocks and the total time | Port and extend `current-build/tools/balance-sim.js` for the new design |
| `npm run look` | Photographs every building and the main places from fixed spots, to compare art before and after | Use `-- --tag=name` and `-- --only=gallery,factory` |
| `npm run coop-check` | Plays co-op in four Chrome windows with a slow network and a server restart | Run it after changing the simulation, the snapshot, the server or `src/net/` |
| `npm run hands` | Photographs every tool in the player's hands, at rest and at work | Run it after changing a tool, a glove or `grip` in `src/render/cast.js` |
| `npm run motion` | Films how the contractor moves as strips of pictures, and measures each grip: gaps at the wrist, sharp bends and sudden turns | Run it after changing `pose.js`, `strokes.js`, `handling.js`, `hose.js`, a grip or `src/data/motion.js`. Use `-- --grips=all` for close-ups of every fist. `node tools/motion-reel.js --part=outside` makes a film |
| `npm run moments` | Films the big moments of sweeping in the real game as strips of pictures: flow, a cave-in, the bomb, the pulse and the strike. A tool’s number films how it comes out and works | Run it after changing `blasts.js`, `effects.js`, `tool-motion.js` or `src/sim/skill.js`. Use `-- --only=cave,bomb,20` and `-- --view=behind` |
| `npm run skins` | Photographs every account skin, the hidden ones and the name tags | Run it after changing a skin, `src/render/skins/` or the contractor in `src/render/cast.js` |
| `npm run emotes` | Photographs every emote, and looks for hands or handles inside a body and boots that slide | Run it after changing a move, a prop or the contractor’s body. Use `-- --only=waltz --skins=largeLegend --near=2`, `-- --check`, and `-- --film` for a film from two sides |
| `npm run emote-play` | Plays emotes in the real game with the real keys, and checks the wheel, the songs, reduced motion and the cost. `-- --rewards` plays only the three for playtesters | Run it after changing the wheel, `emote-sound.js`, a song or `src/sim/emotes.js` |
| `npm run emote-video` | Films every emote with its sounds and songs, in about a minute. The film is `plan/style-refs/dev-emotes/every-emote.mp4`, which Git ignores | Needs ffmpeg. Use `-- --only=tickBox,raise` for a few |
| `npm run emote-songs` | Cuts the songs in `media/music/emotes/` to loops | Run it after changing a song. It needs the whole mp3s, which are not in Git |
| `npm run menus` | Photographs every menu and window, and reports text that runs off the screen or can be highlighted | Run it after changing any screen or its CSS. Use `-- --size=1280x720` and `-- --only=pause` |
| `npm run closeup` | Photographs the contractor and every tool up close, on their own | Run it after changing a model in `src/render/hand-tools.js` or `cast.js`. Use `-- --only=figure,3,hammer` |
| `npm run shapes` | Draws what the player bumps into over what the player sees | Run it after changing a rock, a dome, a building or `src/data/shapes.js` |
| `npm run rocks` | Photographs a rock of every biome in dust and half swept | Run it after changing rocks, dust depth or `src/world/cover.js` |
| `npm run story` | Photographs every shot of the opening and the promotion | Run it after changing a story scene, a character or Landfall |
| `npm run weather` | Photographs the storm and the local weathers | Run it after changing weather or lighting |
| `npm run listen` | Plays the game in Chrome and measures the loudness of each moment | Run it after changing any sound. It cannot judge how something sounds; `tools/audition.html` lets the owner do that |
| `npm run import-voices` | Puts the finished voices from `media/dialogue/finished` into `media/voice/`. `node tools/voice-dialogue.js` makes them from `media/dialogue/exported`, and `node tools/ledger-voice.js --style=droid` makes Ledger's | Run it after changing a voice or a recording. Run `node tools/export-dialogue.js` first if an Audacity project changed. Use `--auditions` to compare strengths |
| `npm run icon` | Photographs the globe and makes every app icon, the browser tab icon and the picture in the emails | Run it after changing the globe’s look |
| `npm run emails` | Writes the account emails to `infra/supabase/emails/`. `-- --apply` sends them to Supabase | Words are in `tools/emails.js`. Never put a player’s chosen name in one |
| `npm run playtesters` | Counts the bug reports labelled `confirmed` and the suggestions labelled `accepted` on GitHub for each person, and shows who has earned a TESTER account. README, Playtesters, says what that gives | Needs the GitHub CLI. The rules are in `tools/bug-reports.js`, and the forms are in `.github/ISSUE_TEMPLATE/` |
| `node tools/version.js` | Prints the version shown on the main menu and the pause menu | It counts the commits on `main`, so never write a version by hand. `-dev` means the folder holds work that is not on `main`. `SERIES` and `START` in that file move it to 0.4 |
| `npm run desktop` | Opens the game in a Windows Tauri window | Needs Rust, MSVC and WebView2. `npm run desktop-build` makes the installer. Playtesting and interactive checks go through this window |
| Local server | Run the game from files | Any static server, for example `npx serve .` or `python -m http.server 8000`, then open `http://localhost:8000` |

- **The owner works on Windows.** Scripts and commands must work in PowerShell. Use Node for scripts, not Bash-only shell tricks.
- **Testing worlds** let the owner skip through the campaign. New world shows a Testing world button to a developer or tester account, or to anyone at `http://localhost:8000/?testing`. `mayTest` in `src/ui/testing-panel.js` decides. Pause, then Testing, fills the hub, grants kit, finishes phases, jumps to any phase and plays the scenes. The orders are in `src/sim/testing.js`. A co-op server refuses them.
- **Playtesting goes through the Tauri window.** Open it with `npm run desktop`. Unit tests still run in Node.
- **Pacing targets** (from `plan/03-progression.md` and `plan/future/26-long-game.md`): Mars campaign about 10 h small, 35 h medium, 75 h large. Postgame 50+ h, 100+ h, 200+ h. CEO about 150 h, 300 h and 1,000 h. A very efficient factory should be up to 40% faster.
- **No-grind rule:** during the Mars campaign the next unlock is never more than 10, 15 or 20 minutes away on small, medium or large. After Mars, see plan 26.

## 7. Current work notes

These are pitfalls the live roadmap does not spell out. Notes for finished stages are in `plan/archive/`.

- **Keep `current-build/` untouched.** It is the reference and parts bin.
- **Look:** dust meets cleanly at region edges. Biome colours blend across neighbours. A light inside a model that is reused in orbit must be removed there, or it draws the planet again for every shadow.
- **Money stays out of play.** Wages may be spoken in the BCI story only.
- **Belts** carry amounts per segment. Draw individual capsules only near the camera.
- **Robots:** near and far robots run the same timed jobs in `src/sim/robots.js`. Keep the test that the two agree within 10%.
- **Power:** sunlight depends on each panel's position on the planet.
- **Stage 9 is parked.** Full balance is likely one of the last jobs. Keep new costs in `src/data/` and keep the budget rule passing.
- **Co-op:** every later change must keep co-op working: put new state in the world, colony or player it belongs to, add new commands to the list in `server/room.js`, send what the screen needs through `src/sim/snapshot.js`, and run `npm run coop-check`. Raise `PROTOCOL` in `src/net/protocol.js` when an old page could misread the server.
- **Stage 10 is parked.** We do not know if the Babylon.js rewrite will happen. Stay on three.js unless the owner asks.
- **Plan 23 is parked, still planned.** The AI models pass will be expensive. Plan 25 keeps today’s models and makes them feel as good as they can.
- **Plan 25 is built.** Story lines are in `src/data/story.js` and `src/data/memos.js`; never change an id. Scenes are in `src/render/story.js` and their rooms in `story-sets.js`. Ledger and the Earth rocket at Landfall are in `src/render/home.js`. Ground that can never hold dust is decided in `src/world/cover.js`, and dust depth in `src/world/drifts.js`. The hub and the Earth rocket are fixed buildings: check `isFixed` before letting the hammer touch one.
- **Plan 28 is built, except going live.** Only a co-op server writes profiles: the rules are in `server/progress.js`, the storage in `server/profiles.js` and the table in `infra/supabase/profiles.sql`. What a world counts for an account is in `src/sim/career.js`. Every figure there may only grow, because reports are merged by the larger number. Never change a key in `src/data/account.js`, `src/data/percent.js` or `src/data/skins.js`. `SUPABASE_SERVICE_KEY` never goes in `config.json` or the browser. Creative and testing worlds earn nothing. Ask `developing(profile)` in `server/progress.js`, never `is_developer`, because a developer can switch to a player’s view. There are two kinds of special account. `is_developer` is a full admin, for the owner and people they trust completely. `is_tester` is for playtesters who earned it: the `[TESTER]` tag, the developer skin, three emotes and testing worlds, and nothing else. Ask `testing(profile)` for it. Anything that runs the game or touches another player’s account must ask `developing`, never `testing`.
- **Events for the whole crew** need `all: true`. An event raised by one contractor's command otherwise goes only to them.
- **Plan 24 is later worlds.** Do not add Venus or another planet until the Mars first release is playable and the owner asks. The owner asked on 30 December 2026 to start the Windows Tauri wrap in parallel. Keep the game in JavaScript. Steamworks is later.
- **Plan 26 is the long game.** It lives in `plan/future/` and stays updated as the game progresses. First release later adds the Mars postgame, Still Holding, Overtime Issue, infinite research, and throughput records. Research caps lift and throughput records start in that postgame pass, after Super Senior Janitor. CEO waits for the full solar-system release. That release must not nerf a Mars save.
- **Plan 30 is later wildlife.** Optional Martian wildlife, world-creation difficulty, campaign dormancy, and postgame factory raids. Do not build it during plan 27, plan 28, plan 29, OCI hosting, or the Mars postgame unless the owner asks. Cleaning stays the main loop. Existing saves stay wildlife-free.
- **One kind of world.** A world lives on this computer, or is opened for co-op on a server and later taken home. The rules are in `src/net/shelf.js`, `server/arrivals.js` and `src/save/file.js`. A story scene must survive anyone joining, leaving or losing the connection: run `npm run coop-check` after changing one.
- **Ground.** `src/world/bumps.js` cuts small hollows below the flat of each region, and never adds height. Buildings and belts use `levelHeight`; feet, wheels, litter and finds use `heightAt` or `bareHeight`. Tune it with `BUMPS` in `src/data/scenery.js`.
- **Third person.** The camera on foot is `stepOut` in `src/render/view.js`, with its numbers in `OUTSIDE` in `src/data/interface.js`. The player's own model is `src/render/self.js`. It is posed by `pose.js`, the same as the crew, so change both together.
- **Movement.** Nothing is played back. `pose.js` moves the body with springs, carries the tool, then bends the arms to reach it. `strokes.js` says how each kind of tool works, `handling.js` moves the tool in first person, `driver.js` the contractor in an open seat and `hose.js` the hose of a backpack vac. Every number is in `src/data/motion.js`. A crew tool carries its own closed gloves, built by `finishCrewTool` in `hand-tools.js` for the arm angles in `HOLDS`, so change the angle there and not in the pose. Everything keeps still poses with reduced motion.
- **Parts that move on a tool.** Make one with `part` in `hand-tools.js`, and say how it moves in `tool-motion.js`. First person and the crew share it. Times are in `WORKS` in `src/data/motion.js`.
- **Flow and cave-ins.** The rules are in `src/sim/skill.js` and the numbers in `src/data/skill.js`. A look for a cave-in must stay well under 4 ms with the toothbrush, which looks at the finest squares: `tests/skill.test.js` times it. A cave-in needs a cleaned loop round an area at least a region across. A testing world can switch either off. Flow never gets a meter: show it in the dust, the ring and the sound.
- **Moving skins.** A skin’s `texture` in `src/data/skins.js` picks a moving texture from `src/render/skins/textures.js`. Its moving parts are in `moving.js`, and `motion.js` moves them. Everything repeats every 6 seconds, and holds still with reduced motion. Hair is the exception: `hair.js` simulates it from how the head moves, measured from the object marked `userData.ground`, so call `tick` only after the body is posed. The hands in first person are built with each tool, not with the contractor: `skins/hands.js` lays the same texture on them. Build such hands inside `wearing`, pass them through `polishHands` before batching, and `moveSuit` in `view.js` keeps them moving.
- **Ports and leftovers.** Signs at a port, such as slot samples and the chosen output, are in `src/render/port-signs.js`. Goods left on the ground are packages, in `src/sim/packages.js`. Anything that shows an amount goes through `src/ui/numbers.js`, so it is a whole number.
- **Camera from above.** `src/ui/sky-camera.js` shows labels over the world and moves about, for the launcher network in `overhead.js` and the robot controller, and `overhead()` in `src/render/view.js` moves the camera. It is made to be reused by plan 29. Only `link` and `name` work from anywhere; every other building order needs the hammer nearby. Names go through `plainName` in `src/sim/construction.js`.
- **Robot requests.** The rules are in `staff`, `recruit` and `needAt` in `src/sim/robots.js`: every second, docks that are short call spare robots. The buttons are in `src/ui/dock-orders.js`, shared by a dock’s panel and `src/ui/robot-controller.js`. Lines and marks seen from above are in `src/render/crew-lines.js`. Robots near the controller’s camera arrive because the page asks for them through `watching` in `contract.js`, which is never part of the simulation. Plan 29’s robots should be new kinds in `ROBOTS` that follow the same rules.
- **Waypoints.** `player.waypoint` is a region id, or null. The `waypoint` command sets it, `globeAt` in `src/render/view.js` says what was clicked, and `src/ui/survey.js` draws it on the HUD.
- **Borders between dusts.** `BIOME_EDGE` in `src/data/scenery.js` says how near its edge a region starts to blend. Run `npm run look -- --only=border` after changing it, and `-- --only=hammer` after changing ports, panels or the hammer.
- **Guide.** What it may say is decided in `src/ui/guide-text.js`, which has no drawing in it. Stage explanations are in `STAGES` in `src/data/guide.js`, and the arrival tutorial is in `src/data/tutorial.js`. Anything new that can be unlocked must stay hidden there until the game reveals it: `tests/guide.test.js` checks. Run `node tools/unlock-tree.js` after changing unlocks.
- **Emotes.** The list is in `src/data/emotes.js` and the moves in `src/render/emote-moves.js`: each says where hands and feet go at a moment, and `emotes.js` bends the limbs to reach. Never change a key. `player.emote` is never saved. A skin joins in with an emote through `motion.each` or `motion.join` and `joins` in `skins/motion.js`. To change a song, read Music in plan 31. Tempos are in `TEMPO`, and every song’s maker must be in `src/data/song-credits.js`. Something in a hand hangs from it: say how in `src/render/emote-holds.js`. `mystery` on a skin or an emote hides its name and look until it is earned. Never add a sound of sleeves or cloth. Closed as Fixed, Merge Conflict and Out of Bounds are for testers and developers, and everyone sees them in the locker. The owner’s reference films are the standard for them: keep their camera, dusk and light in `emote-dev-camera.js`, and compare with the films after any change. Never add a lamp in an effect, because every material is then built again. An emote with `track` plays one recording from `media/emotes/`, made by `node tools/emote-tracks.js`. How many reports earn them is `REPORTS` in `src/data/reports.js`.
- **Suit modules.** There are twelve, in `KIT.modules`. The travel, storm and rhythm ones are in `src/sim/modules.js`; the ones that sweep by themselves are in `suit()` in `src/sim/commands.js`. Anything that moves the contractor also runs in a co-op browser through `predict`, so it may only read the contractor, the ground and the research. What modules look like is in `src/render/suit-art.js`. A memo that is no longer sent moves to `RETIRED` in `src/data/memos.js`.
- **Plan 27 is built.** Drawing and collision read the same shapes: domes in `src/data/domes.js`, everything else in `src/data/shapes.js`, rocks in `src/world/rocks.js` and solids in `src/world/solids.js`. Change a shape there, never in only one place, then run `npm run shapes`. Speech and scene timing are in `src/data/cinema.js`. Tools are built from `src/render/tool-shapes.js`. The contractor in third person matches the arms in first person, so change both together. Creative and testing worlds keep no score. Next: put plan 28 live, then plan 29, then plan 30.

## 8. Definition of done for any change

- The game loads with no console errors on all three planet sizes.
- All tests pass, and the autopilot runs.
- Performance budgets still pass on the large planet.
- Existing saves still load (from Stage 1 onward).
- New player-facing text follows the tone and wording rules.
- `CHANGELOG.md` is updated.

## 9. Decisions log

When the owner changes a design decision, record it here and update the matching plan document in the same change.

| Date | Decision | Plan files updated |
|---|---|---|
| 28 Dec 2026 | Plan version 1 written | All |
| 28 Dec 2026 | Flat robot costs with fleets limited by robot docks, catchers and power; Dock capacity research; two abilities per colony level with suit modules; buildable transit pads; simulation in a Web Worker | 00, 03, 04, 05, 06, 09, 10, 11 |
| 28 Dec 2026 | Colony reserve removed. Biome regrowth added as the guarantee against running out | 02, 06, 10, 11 |
| 28 Dec 2026 | Open questions 14 to 18 accepted as suggested. Added safeguards against running out of a resource: budget rule, colony reserve, reclaimer, dust traps | 03, 06, 07, 10, 11 |
| 28 Dec 2026 | Plan version 2: one dust layer with biomes, equal-size regions ("regions", not "hexes"), start on the equator in red plains, Mars gravity, build hammer, no sell option, long robot firing ranges, upgrade groups ready for co-op | All plan files |
| 28 Dec 2026 | Stage 1 keeps the current art style. Dust meets with no gaps at region edges. Biome colours blend across neighbours. Landfall and the Mk.1 tools reuse the current models, with a little extra detail if needed | 02, 09, 10, REVIEW-AND-PROMPTS, AGENTS |
| 29 Dec 2026 | Dust clears with smooth, rounded edges (72 × 72 masks). Regions with large rocks hold dust around the rock. Orbit has relief, rocks and landmarks, and dragging moves the ground with the pointer. Escape is the only menu key and opens a pause menu with display, graphics, sound and control settings. Saves from before Stage 1 are deleted | 02, 09, 10, REVIEW-AND-PROMPTS, AGENTS |
| 29 Dec 2026 | Mk.1 brushes clear the full dust height in one pass. A ring shows the brush footprint. Large boulders and large props block walking | 02, 03, 04 |
| 29 Dec 2026 | Keep the Stage 1 art direction throughout all future stages; add compatible detail to models and textures as equipment and scenery expand | 09, REVIEW-AND-PROMPTS, AGENTS |
| 29 Dec 2026 | First-person hammer and 3D ghosts replace the overhead planner. Separate personal inventory, upgradable backpack and assignable tool slots. Hold E at a station to unload; demolition refunds go to the backpack, then persistent packages. Moving conveyor treads carry recognizable goods. | 03, 04, 06, 09, 10 |
| 29 Dec 2026 | The build hammer is an ordinary hotbar tool and B enters build mode with it in hand. Tab opens a slot-grid backpack. Every cleaning tool has its own tank, shown on the HUD and hotbar only. Q packs dust into 1 kg capsules, 10 to a slot, and F picks things up. Capsules reach the hub by hand. A hopper empties every tool and the backpack, and a belt carries the goods home. The HUD and Build window follow the Moon Sweepers layout in Mars colours. Scan moves to G and Ground pound to V. Replaces the inventory and key choices in the row above | 03, 04, 06, 09, 10, 12 |
| 29 Dec 2026 | The packager is removed. A hub or a hopper empties every tool tank and everything stacked in the hotbar and backpack. A storage crate still takes only the tool in hand. Saved packagers become hoppers | 00, 03, 04, 06, 09, 10 |
| 29 Dec 2026 | Ground pound uses Ctrl. Either Ctrl key works. V is free on foot | 12, 13 |
| 29 Dec 2026 | Regions average 12 m across. Building snaps to a 1 m hex grid. Belts use gantries at 1 m, 2 m, 3 m and 4 m, with ramp towers. Machines have stacked input slots, one per ingredient. Factory footprints are whole metres | 00, 01, 02, 06, 09, 10, 11, 13, AGENTS |
| 29 Dec 2026 | The shop and research lab are separate stations. The shop sells tools, suit modules and vehicles, takes tools back, and parks or recalls vehicles without stacking them. The lab holds colony projects, advancements and research, minus kit purchases. A resources monitor in the shop shows hub stock and production | 00, 01, 03, 04, 06, 09, 10, 12, 13 |
| 29 Dec 2026 | HUD text is written as sentences, and control hints use keycap icons. C no longer opens upgrades; the player returns to the shop or research lab. A remote resource monitor costs 50 kg of red dust on Landing and shows hub stock and production rates. Milestones play distinct visual and audio feedback when achieved and when received | 00, 01, 03, 04, 06, 08, 10, 12, 13, AGENTS |
| 29 Dec 2026 | Every goal on the HUD and in the progression trees shows current progress toward that goal | 03, 08, 10, 12, 13, AGENTS |
| 29 Dec 2026 | The remote resource monitor is a hotbar tool like the build hammer. With it in hand, right click opens hub stock and production rates. Y no longer opens production | 00, 01, 04, 06, 10, 12, 13, AGENTS |
| 29 Dec 2026 | Milestone feedback plays when a goal is achieved, and again when a new priority milestone or advancement is assigned to the player or colony | 08, 10, 13, AGENTS |
| 29 Dec 2026 | Built plan 13. Details settled while building: a goal is kept until it is finished or something more important opens, so the HUD never flips between goals; gifts to take and modules to fit come first; backpack and hotbar slots can only be bought at Landfall; tools cannot be sent to the shop rack from the field; belts are priced for every 12 m; the research lab stands outside the north door and the vehicle pads outside the west door | 13 |
| 29 Dec 2026 | The colony project is a large progress bar at the top middle of the screen. A colony level-up plays a celebration sound and rains confetti around the player. Colony project phases use the normal advancement sounds | 03, 10, 12, 13, AGENTS |
| 29 Dec 2026 | With the hammer in hand, right click opens the blueprints. R is Move/Rotate: the building follows the cursor and the scroll wheel turns it. New placements also rotate with the wheel. The wheel still cycles hotbar slots when the hammer is idle | 06, 12, 13, AGENTS |
| 29 Dec 2026 | Six exterior Landfall belt deposits, distinct in/out ports, free-standing belts and direct joins, junctions placed on existing runs. Keep the 1 m grid and indoor hand chute. Escape returns to mouse look from blueprints. Belt start cue, distinct working noises and quiet space music with a separate slider. | 06, 09, 12, 13 |
| 29 Dec 2026 | Restore the coffee, bunk and globe at Landfall. Toggle region progress on the rotatable globe. Discover 20/40/80 unique objects and chase local weather specific to each biome alongside crossing storms. | 01, 02, 03, 07, 08, 09, 10 |
| 29 Dec 2026 | Splitters and mergers use every free port. The title screen lists as many worlds as the player wants, each with its own size and one overwritten save. Creative worlds unlock every tool, vehicle, building and research line. Autosave every 5 minutes. Hub outputs have no stacked slots. Orange is always input and blue is always output. | 06, 09, 13, AGENTS |
| 29 Dec 2026 | Belt cargo is the goods actually on each metre. Nearby loads travel with that cargo. A splitter or merger waits until a load reaches it, then a splitter sends each load to the next open output. | 06, 09, AGENTS |
| 29 Dec 2026 | After Stage 8, four further stages are planned: Babylon.js renderer, live website, co-op for up to 4 players, and up to 8 regional servers. Suggested defaults are in open questions 24 to 33 until the owner answers | 00, 03, 09, 10, 11, 14, 15, 16, 17, REVIEW-AND-PROMPTS, AGENTS |
| 29 Dec 2026 | Stages 9 to 11 defaults accepted, except co-op uses Supabase email accounts. Pause does not stop a co-op world. Single player needs no account. Questions 32 and 33 stay open: suggested VM host is Vultr; suggested rule is that a world stays in the region that created it | 00, 10, 11, 16, 17, REVIEW-AND-PROMPTS, AGENTS |
| 29 Dec 2026 | Co-op servers start on OCI Always Free, created with Terraform. First live setup is one home-region A1 machine with two Node processes. More processes, machines or OCI regions can be added later with the same module. Question 33 stays open | 00, 10, 11, 17, REVIEW-AND-PROMPTS, AGENTS |
| 29 Dec 2026 | Kit models (Stage 9A) and recorded sound (Stage 9B) are planned between Babylon.js and co-op, from two Kenney kits and the Sonniss bundle the owner added. The source folders are ignored by Git. Suggested defaults are in open questions 34 to 37 until the owner answers | 00, 09, 10, 11, 14, 15, 16, 18, 19, REVIEW-AND-PROMPTS, AGENTS |
| 29 Dec 2026 | Models and sound become Stage 4, before robots, so everything already in the game looks and sounds good first. Later stages move up by one: robots 5, power 6, colonies 7, achievements 8, balance 9, Babylon.js 10, live site 11, co-op 12, OCI servers 13. Rows above this one use the old numbers. Source packs live in `assets/` (ignored); imported parts live in `media/` (committed). Later stages use the packs first for new models and sounds | 00, 03, 09, 10, 11, 14 to 19, REVIEW-AND-PROMPTS, AGENTS |
| 29 Dec 2026 | The owner approved the contractor and asked for the rest of Stage 4 to continue without stopping for each approval | 18, 19 |
| 29 Dec 2026 | The owner asked for co-op on servers as soon as possible, so Stages 12 and 13 were built before Stage 5. For now the OCI machine also serves the website, which needs no Cloudflare account. It pulls `main` from the public GitHub repo every minute, so a push is a deploy | 10, 15, 16, 17, AGENTS |
| 29 Dec 2026 | Built Stage 5. Every robot is a timed job, near or far, so there are no per-sector crews. Up to six robots refit at once. Robots that fire capsules keep ten and then stop when no hopper has room, and crawl at 10% with no hopper in range. Robots are bought on a Robots tab in the shop | 05, 09, AGENTS |
| 29 Dec 2026 | Built Stage 6. Details settled while building: Mk.1 kilns and docks need no power; the Mk.2 solar panel and the Mk.4 and Mk.5 solar array are separate buildings; a grid with any source never falls below 10%; launchers are linked from their panel or with the hammer; older factories get free solar plans and parts when they load | 06, 09 |
| 29 Dec 2026 | Built Stage 7. Details settled while building: a base is restored by an advancement that opens once its middle region is clean and is paid for at its controls; Orbital strike clears the marked region and two rings around it; satellites launch themselves; the rocket works stands within 130 m of the Vault; Founding Day needs the Vault online as well as every region clean; Recall reaches any base or pad; J opens colony records | 01, 03, 04, 05, 06, 09 |
| 29 Dec 2026 | Stage 8 details settled while building: Steady Stream and Firehose need 100/250/600 and 1,000/2,500/5,000 kg/s on small, medium and large, because belts and hub ports do not grow with the planet; "Ahead of Schedule" is the only one that can be missed; State of the Art needs at least ten robots; a personal achievement pays the colony its salvage only the first time; the goal card's three achievements are hidden on phones | 03, 08, 09, AGENTS |
| 29 Dec 2026 | After co-op play: invite, crew, kick and ban live on a Co-op pause page. Join and leave go in chat. Co-op has text and voice chat, with no censoring. Vehicles steer and show a speedometer. Belts clear ramp and bridge posts, show a first-metre preview, can be laid from either end, and accept a through-building dropped onto a run. Detail is in plan 20 | 04, 06, 13, 16, 20, AGENTS |
| 30 Dec 2026 | A building or belt can be placed only when the hub already has the materials. The hammer still shows a preview while aiming. Older saves pay unpaid plans the hub can afford and remove the rest | 06, 09, 10, 20, AGENTS |
| 30 Dec 2026 | Main menu rebuild keeps today’s globe as the background. Enable large planet is removed; Large is a normal size choice. Detail is in plan 21 | 21, AGENTS |
| 30 Dec 2026 | Built plan 21. Home lists Play, New world, Multiplayer, Settings and Quit. Inner pages use the same big square menu rows and rust highlight. Title Settings is a panel page. Pause in a world stays the card | 09, 16, 20, 21, AGENTS |
| 30 Dec 2026 | Story opening planned, not built. After Founding Day a bill comes and no ship; the player keeps playing. The prison line stays. The opening is an in-engine cinematic. Ledger is a voiced hub robot. Interact for a funny line; Hear the briefing replays the facts. Creative skips the intro. Computer voice is fine; the owner may record Ledger later. Detail is in plan 22 | 01, 22, AGENTS |
| 30 Dec 2026 | AI models plan written. Kenney kits set aside for this pass; recorded sounds stay; Babylon.js stays later. The toothbrush is a real slim toothbrush. Port arrows are painted on the side of the port, orange pointing in and blue pointing out. Every redesigned asset has a side mockup and a top mockup in `plan/style-refs/assets/`. Detail is in plan 23 | 04, 06, 11, 13, 23, AGENTS |
| 30 Dec 2026 | Later direction planned, not built. BCI janitor, solar-system cleaning, local hubs with freight, Ledger on every world, promotion ending at $15 to $20 an hour. Suggested Steam path is Godot or an Electron wrap, not a full Rust client. Lore and a second world come before any port. Questions 48 to 58 stay open. Detail is in plan 24 | 11, 24, AGENTS |
| 30 Dec 2026 | Babylon.js rewrite parked; we do not know if we will do it. AI models pass parked, still planned. Stage 9 balance parked for near the end. Next build is BCI on Mars with today’s art: Earth opening, voiced Ledger, co-op guest welcome, Venus rocket from Quarry that cannot fly yet, no campaign ending until later worlds. Full Pluto-to-Earth office ending waits. Detail is in plans 01, 22, 24 and 25 | 00, 01, 03, 06, 08, 10, 11, 13, 14, 22, 23, 24, 25, AGENTS |
| 30 Dec 2026 | Finished stages and old revision briefs moved to `plan/archive/` so the live roadmap only shows current, later and parked work | 00, 10, 11, AGENTS |
| 30 Dec 2026 | Long game planned. Mars campaign ends at Super Senior Janitor. Rocket after Frostline. True ending is CEO. After Mars: restaining storms, dust pits, later weather modifiers. After CEO: infinite quotas and infinite research. Buildings may later stand on dust. Campaign 5–10 / 10–20 / 30–40 h. CEO about 150 / 300 / 1,000 h. Enemies later. Detail is in plan 26 | 00, 01, 02, 03, 04, 06, 07, 08, 10, 11, 22, 24, 25, 26, AGENTS |
| 30 Dec 2026 | First release is Mars only. Earth rocket flies home, Super Senior Janitor, back to Mars. Postgame: huge storms, mining blueprints, dust pits, Still Holding at 95% for 10/20/30 min, Overtime Issue suit, skin shop. Campaign length stays about 10/35/75 h. Postgame 50+/100+/200+ h. CEO locked until the full solar-system release. Venus needs a new rocket and new Mars resources. No Mars weather modifiers. Detail is in plan 26 | 00, 01, 02, 03, 04, 06, 07, 08, 10, 11, 22, 24, 25, 26, AGENTS |
| 30 Dec 2026 | After Still Holding, Mars keeps infinite research and infinite throughput achievements for each good. The solar-system release carries Mars progress forward and starts later worlds local. No Mars nerf. Detail is in plan 26 | 03, 08, 11, 24, 26, AGENTS |
| 30 Dec 2026 | Lore leftovers locked. Research caps lift and throughput records start after Super Senior Janitor. Still Holding is the suit finish. Venus waits until the Mars first release is playable. Landfall keeps today’s plaza until build-on-dust. Plans 22 and 25 merged: plan 25 is the one Mars lore pass. Plan 24 stays later worlds and Steam | 00, 01, 03, 08, 10, 11, 22, 23, 24, 25, 26, AGENTS |
| 30 Dec 2026 | The Earth rocket flies in plan 25. Super Senior Janitor is part of that lore pass. After the promotion the player returns to Mars. Huge storms, pits, and infinite research wait for the postgame pass | 00, 01, 03, 10, 11, 24, 25, 26, AGENTS |
| 30 Dec 2026 | Plan 25 is also a feel pass. Keep today’s models. Make cinematics, animation, shading, emissive lights, vehicles, biome rocks, storms and whirlwinds feel as good as they can without plan 23. Ledger types his lines for now. Jump jets climb high and hover with H. If storms still look bad, ask the owner for reference photos | 00, 01, 02, 04, 10, 11, 23, 24, 25, 26, AGENTS |
| 30 Dec 2026 | Plan 25 includes building on dust. A new world has dust immediately outside the Landfall hub. The old clean plaza goes away. Buildings may stand on dusty ground. Existing saves keep already-finished plaza ground | 00, 01, 02, 06, 10, 11, 25, 26, AGENTS |
| 30 Dec 2026 | Placing a building clears the dust under it and sends that dust to the hub. Dust never sits under a collidable obstacle. Dust piles around rocks, including small ones, and can sit at differing heights so buried finds stay hidden until uncovered | 00, 02, 04, 06, 11, 25, 26, AGENTS |
| 30 Dec 2026 | Region survey lines show only while scanning, similar to Moon Sweepers. Scan stays on G | 01, 02, 04, 10, 25, 26, AGENTS |
| 30 Dec 2026 | Scan is a toggle. G turns survey lines on, and G again turns them off. The phone scan button also toggles | 01, 02, 04, 10, 25, AGENTS |
| 30 Dec 2026 | Every cinematic is first person, from the player's own eyes. The player wears a work shirt and yellow rubber gloves on Earth, and puts the suit on in the rocket. The plan 25 storyboards and the Earth office picture were remade as Blender scenes in `tools/storyboards/`. The owner likes the look of `contractor-side`, `jump-jets`, `ledger-side`, `landfall-ramp` and `rockets-side` so much that it might become the final art direction; that is not decided yet | 25, AGENTS |
| 30 Dec 2026 | Plan 25 redoes every model in the game, in the low-poly look of the plan 25 concept art, good enough to ship. Only the lost-property finds keep their shapes. Footprints, ports and collision sizes stay the same. This replaces the rule that plan 25 keeps today's models as its base | 25, AGENTS |
| 30 Dec 2026 | Built plan 25. The owner asked for every model to be rebuilt by hand except the finds, so the imported kits are gone. Details settled while building: the Earth rocket is placed by its advancement on the nearest free ground to Landfall; the first flight earns the promotion and later ones only replay it; in co-op the host sees the office and the crew see the rocket leave; new co-op contractors still arrive outside Landfall and Ledger rolls out to them; achievements 89, 96 and 97 keep their save keys; the first goal stays until about 5 kg is swept; a storm's front takes about half a minute to spread | 01, 09, 10, 25, AGENTS |
| 30 Dec 2026 | Steam client is a Windows Tauri wrap with WebView2. Keep the current JavaScript game. Electron, Godot and a Rust rewrite are not the Steam path. Mac, Linux and phones are out of scope for that client. The browser game stays. Question 48 is answered. Detail is in plan 24 | 11, 24, AGENTS |
| 30 Dec 2026 | The owner asked to start the Windows Tauri wrap in parallel with the remaining Mars work. The wrap does not add Venus. Steamworks stays later | 00, 09, 10, 11, 24, AGENTS |
| 30 Dec 2026 | The main menu has its own looping track and hover, press and back sounds. In a world, ten space tracks of about two to three minutes play one at a time, at random, with silence between them | 09, AGENTS |
| 30 Dec 2026 | Voice chat is removed. Text chat stays. Colony projects share the hub's goods: everything in the hub counts, stays free to build with, and is used only when a whole phase is ready. A belt can start at any input, including Landfall's, and the wheel or R turns a belt that starts on the ground or on another belt. Medium rocks of 0.6 m and up stop people on foot; they can be jumped, and vehicles roll over them. In co-op, everyone and everything a screen cannot predict is drawn a moment behind the server. Robots sweep only patches that still hold dust, and turn back at once when someone else finishes a region | 03, 05, 06, 09, 16, 25, AGENTS |
| 30 Dec 2026 | The game is named I Want A Promotion. Question 56 is answered. Playtesting and interactive checks go through the Tauri window | 11, 24, AGENTS |
| 30 Dec 2026 | A new belt may leave only the end of a run and join only the start of a run. Splitters and mergers make branches. Ramp towers change height; belt bridges cross at the same height | 06, AGENTS |
| 31 Dec 2026 | Optional Martian wildlife planned. World creation gains janitor presets and Advanced knobs for wildlife, storms, and unlock mode. Creatures are original native fauna. Pressure comes from habitat disturbance and industrial resonance. Campaign stays mostly dormant. Postgame raids factories. Cleaning stays the main loop. Detail is in plan 30 | 00, 01, 02, 03, 04, 05, 06, 07, 08, 09, 10, 11, 16, 24, 26, 30, AGENTS |
| 31 Dec 2026 | Exclusive alpha planned. Sign-in required for the locker, lifetime stats, account achievements, full skins and the `[DEV]` tag. Unsigned single player keeps world achievements and simple suit colours. Skins are game-wide, not per map. This pass includes live OCI servers and real accounts in the Windows app. Steam id is reserved; Steamworks stays later. Detail is in plan 28 | 00, 08, 10, 16, 17, 24, 26, 28, AGENTS |
| 31 Dec 2026 | Mk.3 logistics planned. One Quarry advancement unlocks logistics docks, logistics crates, builder robots, logistics robots, blueprint ghosts, and an optional master builder drone overhead camera. Ghosts are paid from logistics crates. Hand-building still pays from the hub. Logistics robots restock from other logistics crates and ground packages, never from the hub. Any robot can be retired at the shop for half its crafted parts, recipe salvage, and wear salvage. Detail is in plan 29 | 00, 03, 05, 06, 09, 10, 29, AGENTS |
| 31 Dec 2026 | Plan 28 stays next. After it, plan 27 adds a little more terrain height, grouped rock and ice formations, small terrain details, collision that matches the drawn shapes, power ghost lines, and a stuck-to-spawn fallback. Regions stay 12 m. Plan 26 moved to `plan/future/` and stays updated as the game progresses | 00, 02, 10, 26, 27, AGENTS |
| 31 Dec 2026 | Plan 27 is next, then plan 28, then plan 29, then plan 30. Plan 27 also fixes the boss cup grip, contractor hands, grit-pick and other tool orientation, and the neat spiral of red-sand whirl grit | 00, 10, 27, 28, 29, 30, AGENTS |
| 31 Dec 2026 | Plan 27 also gets a second cinematic animation pass, gibberish speech for the player and the boss, and a short Ledger chirp when he starts a line, including over achievements | 01, 10, 25, 27, AGENTS |
| 31 Dec 2026 | Upcoming plans are renumbered to match build order: plan 27 is terrain, collision, hands, tools, whirl grit and cinematics; plan 28 is the exclusive alpha; plan 29 is logistics; plan 30 is wildlife | 00, 10, 27, 28, 29, 30, AGENTS |
| 31 Dec 2026 | Plan 27 adds a testing-only campaign skip. The owner can advance through every phase and tool as fast as they want, with no blockers. Creative stays the all-unlocked sandbox | 03, 10, 27, AGENTS |
| 31 Dec 2026 | Plan 28 ships 25 release skins plus the developer skin, and a 40-achievement account tree with keys, rules, and skin unlocks | 08, 28, AGENTS |
| 31 Dec 2026 | Percent-clean achievements split by small, medium and large, both per world and on the account. Plan 28 adds the missing 25%, 50% and 75% account rows | 08, 28, AGENTS |
| 31 Dec 2026 | Percent-clean achievements also include 1% and 10%. Those names are dry and a little bleak | 08, 28, AGENTS |
| 31 Dec 2026 | Every displayed achievement name, world and account, is rewritten to be funny in a depressing way. Keys stay. Spotless remains the design name for finishing every region | 08, 26, 28, AGENTS |
| 31 Dec 2026 | Plan 28 lists every old-to-new achievement name, including the size-named percent-clean rows and the account tree | 08, 28, AGENTS |
| 31 Dec 2026 | Plan 28’s name-change list also says how each achievement is earned, including scaled counts and the postgame hold window | 08, 28, AGENTS |
| 31 Dec 2026 | Developer accounts can wear every skin without earning the achievements. Trying a skin does not grant the deed or a permanent unlock | 08, 16, 26, 28, AGENTS |
| 31 Dec 2026 | Plan 28 adds 12 account-wide mystery achievements. Criteria stay hidden until other achievements are earned. Five rare skins unlock only from the hardest mysteries, and the locker shows a grayed hint of those skins until the criteria unlock | 08, 28, AGENTS |
| 31 Dec 2026 | The toothbrush holds 2 kg, in the 1 to 3 kg range. Packing takes time, and packing speed is research. Each toothbrush skin takes about 5 hours of straight toothbrushing. Mk.1 still sweeps red dust only | 03, 04, 08, 27, 28, AGENTS |
| 31 Dec 2026 | Q packs the whole tool tank into the backpack at once, after a short delay. Packing is not timed per capsule. The start takes a bit longer. Campaign length stays close to today’s targets | 03, 04, 27, AGENTS |
| 31 Dec 2026 | Mk.1 tanks step up from the 2 kg toothbrush: hand scrubber 8 kg, push broom 20 kg, wide broom 45 kg. Each next tool is a clear upgrade, without a jump of many times the last tank | 04, 27, AGENTS |
| 31 Dec 2026 | The whole contractor is more high poly, so third person matches the arms and hands seen in first person, and every tool gets a real detail pass | 25, 27, AGENTS |
| 31 Dec 2026 | The name tag in the promotion scene, and the first line of the credits, show the signed-in account's name. Without a sign-in they say Player | 25, 27, AGENTS |
| 31 Dec 2026 | Built plan 27. Details settled while building: going back to an earlier phase in a testing world starts that world over; the Windows app always shows the Testing world button, and a browser shows it only on the same computer with `?testing` in the address; the title pages scroll on a phone held sideways | 00, 01, 02, 03, 09, 10, 25, 27, AGENTS |
| 31 Dec 2026 | The app icon is a picture of the game’s own globe. Account emails carry the game’s look and are kept in the repo | 28, AGENTS |
| 31 Dec 2026 | There is one kind of world. Any world can be opened for co-op and taken home again. `npm run desktop` uses the live servers unless `--local` is given. Story scenes hold when people join or leave, and Ledger waits until the player is on Mars | 16, 21, AGENTS |
| 31 Dec 2026 | Every screen takes the main menu's look, replacing white cards with a rust header. The pause menu fills the screen, with its pages over the right side of the game. The Profile page shows a large skin that turns and can be dragged. Interface text cannot be highlighted | 16, 21, 28, AGENTS |
| 31 Dec 2026 | The ground has small hollows, ridges and lumps between the hills. Buildings stand level on footings | 02, AGENTS |
| 31 Dec 2026 | Only the Windows app will be released. Phones and the web are no longer targets. Existing support stays in the code for now. This replaces the rows that keep the browser game | 09, 24, AGENTS |
| 31 Dec 2026 | The pause menu is split 40/60, and the see-through page covers its whole side. Every other window in a world opens in the middle of the screen. Vehicle wheels and tracks turn with the ground, and the mouse can be inverted in vehicles. A ground pound ends on a roof or a rock. The pause menu has Back to Landfall, free and at any time | 04, 21, AGENTS |
| 31 Dec 2026 | Recall is replaced by the Grapple line, and six modules are added: Packing arm, Dust skates, Shadow shift, Storm coat, Domino and Overtime. That makes twelve, three for each level from Foundry. The suit still has at most four slots. Overtime stays at Frostline. Saves that own Recall get the Grapple line | 00, 04, 09, AGENTS |
| 31 Dec 2026 | The story is voiced. The owner recorded the player and the boss in gibberish, and every story line plays the take acted for it. Ledger has short, teasing gibberish made in code, picked by mood for jokes, memos and achievements. This replaces the code-made gibberish and the chirp, which stay as the fallback. Which take goes with which line is in `src/data/voice.js`. Raw recordings stay in `media/dialogue/`, which Git ignores | 01, 11, 24, 25, 27, AGENTS |
| 31 Dec 2026 | C changes the view on foot: behind, front, then first person. Building stays in first person | 04, 28, AGENTS |
| 31 Dec 2026 | The Super Senior’s hair is driven by physics, not by a loop | 28, AGENTS |
| 31 Dec 2026 | The ten rarest skins and the developer skin have moving textures and moving parts. The Firehose coat’s nozzle never sprays. The Super Senior is going bald, with a thin comb-over. A skin may go over 16 draws if its look needs it, and the owner is told | 28, AGENTS |
| 31 Dec 2026 | The Windows app opens in full screen by default, and remembers if the player turns it off | 09, AGENTS |
| 31 Dec 2026 | Characters and tools are animated with springs and arms that reach for the tool, not with fixed loops. Ctrl crouches on the ground and is still Ground pound in midair. The owner approved the film of the new movement | 04, 09, AGENTS |
| 31 Dec 2026 | The owner asked for a plan for 25 unlockable emotes, then added five party dances, music for some and sound effects for all. Each is opened by an achievement that already exists. Detail is in plan 31 | 10, 31, AGENTS |
| 31 Dec 2026 | Three emotes were too easy to unlock. The Other Way Up now needs `plots` (100, 400 or 1,400 regions), Two-Step Verification needs `careerJanitor` (50 hours), and Conga needs `sharedShift` (100 co-op regions) | 31, AGENTS |
| 31 Dec 2026 | The owner asked for the emotes to be built, with no more reference videos and no sound of moving sleeves. Dances play guide beats until the owner picks songs. Emote wheels are kept in the account's `stats`, so the database does not change | 10, 31, AGENTS |
| 31 Dec 2026 | A Guide replaces Help in the pause menu. It explains each stage to new players and shows trees of what can be unlocked, never naming what is still to come. Ledger gives a short tutorial on arrival that ends by pointing to it. Explanations are written in natural sentences | 21, AGENTS |
| 31 Dec 2026 | The pause menu has one Settings button. Display, Graphics, Sound and Controls are tabs on its page | 21, AGENTS |
| 1 Jan 2027 | Sweeping gets two skills that are upgraded at every colony level: flow, for sweeping without a break, and cave-ins, for sweeping a loop round a whole region. Domino and Overtime are replaced by the Cheese wire and Return to sender. Tools can be used while hovering. The Vacuum bomb clears 2 regions around it, not 3, and needs a hopper or a hub in range | 03, 04, AGENTS |
| 1 Jan 2027 | From the owner’s improvements list: the hammer reaches 140 m, and T switches an upgrade mode that stays on. Belts start at the best tier and snap to the port looked at. Filter and priority splitters have three outputs, and the player picks which one. Launcher paths show only while looking at a launcher or receiver. Amounts are whole numbers. Leftovers of an old recipe drop on the ground | 06, AGENTS |
| 1 Jan 2027 | Docks choose which dusts to sweep and can call Crumbs from other docks. Receivers, launchers, docks and hoppers can be named. A launcher’s target can be chosen from above, ahead of plan 29. Night vision is a one-time unlock from Foundry, not a module | 04, 05, 06, AGENTS |
| 1 Jan 2027 | A region keeps the colour of its own dust, and blends only in a soft band along its border | 02, AGENTS |
| 1 Jan 2027 | Docks ask for a number of each kind of robot, with a priority, and equal docks share a shortage. This replaces calling Crumbs from other docks. Everything fired goes to receivers; hoppers Mk.3 and up still catch. A robot controller from Quarry shows, orders, buys and upgrades robots from above, as groundwork for plan 29 | 04, 05, 06, 29, AGENTS |
| 1 Jan 2027 | The player can set one waypoint by clicking the globe, and clear it by clicking it again. In co-op the crew see each other’s on the globe | 02, AGENTS |
| 1 Jan 2027 | More than 25 confirmed bugs and accepted suggestions earn a DEV account, not only the skin: every skin and emote to try, and testing worlds. DEVs suggest, and the owner decides. They get no access to code or servers. Developers can switch the whole game to a player’s view on the Profile page. Testing worlds now need a DEV account, in the Windows app too | 03, 16, 27, 28, AGENTS |
| 1 Jan 2027 | DEV and TESTER accounts are separate. More than 25 confirmed bugs and accepted suggestions earn a TESTER account: a `[TESTER]` tag, the developer skin and testing worlds. Testers earn every other skin and emote by playing. DEV accounts are full admins and are never a playtesting reward. This replaces what the row above says a playtester earns | 03, 08, 16, 27, 28, 31, AGENTS |
| 1 Jan 2027 | The owner chose a real song for all ten dances, credited under Settings, Sound and in the credits. Memo Rain becomes Paid in Recognition. Ticked Every Box ends in a great gold tick. Ten skins and five emotes are mysteries: skins show only a flat gray outline, emotes are not shown at all, and the achievement that opens them is visible unless it is a secret too | 28, 31, AGENTS |
| 1 Jan 2027 | Exactly 25 confirmed bugs and accepted suggestions, added together, earn a TESTER account, not more than 25. TESTER and DEV accounts both get the developer skin and three emotes: Closed as Fixed, Merge Conflict and Out of Bounds. Everyone sees them in the locker, the skin as a gray outline and the emotes played in gray without sound, with what earns them and a link to GitHub. The reference films are the standard for how the emotes look | 10, 28, 31, AGENTS |

## 10. Starting prompts

Old stage prompts are in `plan/archive/REVIEW-AND-PROMPTS.md`. The live prompts are below.

**BCI on Mars (built, kept for reference)**
> Read AGENTS.md, then plan/00-overview.md, plan/01-lore.md, plan/25-bci-mars.md and plan/future/26-long-game.md. Park Babylon.js, the AI models pass and Stage 9. Rewrite the story, add the opening and Ledger’s type-in dialogue, keep every current Mars system playable, fly the Earth rocket home after Frostline, and play Super Senior Janitor. Keep today’s models as the base. Make the cinematics, animations, and existing art feel as good as possible without a full production model pass, so gameplay can be judged before plan 23. Rebuild storms and whirlwinds; if they still look bad, ask for reference photos. Add emissive lights and better shading. Give vehicles a few more interesting bits. Give each biome more interesting rocks and landmarks. Fix jump jets so they feel good, go pretty high, and hover with H. Include building on dust. A new world has dust immediately outside the Landfall hub. Placing a building clears the dust under it. Dust piles around rocks, including small ones, never sits under a collidable obstacle, and can hide buried finds until the dust above them is cleared. Region survey lines show only while scanning. Scan is a toggle on G. Do not add restaining storms or dust pits in this run. Stop when every "Done when" item in plan 25 passes and report what you tested. Do not add Venus in the same run.

**Terrain, collision, hands, tools, whirl grit, cinematics, and testing skip (built, kept for reference)**
> Read AGENTS.md, then plan/27-terrain-collision.md, plan/01-lore.md, plan/02-world.md, plan/03-progression.md, plan/04-tools-and-vehicles.md, plan/06-factory.md, plan/09-technical.md, plan/16-coop.md and plan/25-bci-mars.md. Add a little more terrain height, grouped rock and ice formations, and small terrain details without taking much dust away. Make collision match the drawn shapes, including Landfall’s dome roof and the starter solar tables. Draw ghost power lines when looking at a grid. Send a stuck contractor back to Landfall. Fix the boss’s cup grip, give contractor hands a little more shape, hold the grit pick like a pick, check every other tool’s orientation, and scatter the red-sand whirl grit so it no longer looks like a neat spiral. Drop the toothbrush tank to 2 kg. Keep Q packing the whole tank at once, add a short pack delay, and add packing speed research. Give the cinematics a second animation pass so they feel livelier. Add gibberish speech for the player and the boss, and a short robotic chirp when Ledger starts a line, including over achievements. Add a testing-only mode that lets the owner advance through the campaign as quickly as they want and physically playtest every phase and tool without blockers. Keep regions 12 m across. Stop when every "Done when" item in plan 27 passes and report what you tested.

**OCI hosting (with plan 28)**
> Read AGENTS.md, then plan/16-coop.md and plan/17-global-servers.md. Check question 33 and use the suggested default unless the owner has answered. Move the co-op server and web app to OCI. Stop and report what you tested.

**Exclusive alpha (plan 28, after plan 27)**
> Read AGENTS.md, then plan/28-alpha-profile.md, plan/16-coop.md, plan/17-global-servers.md and plan/08-achievements.md. After plan 27, finish sign-in, put co-op on OCI, make the Windows app use real accounts, and add the Profile screen with lifetime stats, the account achievements, 25 skins and the developer skin. Add 1% and 10% percent-clean achievements, split them by small, medium and large, both per world and on the account. Ship every displayed achievement name from the plan 28 name-change list, funny in a depressing way. Add the 12 account-wide mystery achievements, hide their criteria until the gate achievements are earned, and lock the five mystery skins behind the hardest of those. Make each toothbrush skin take about 5 hours of straight toothbrushing. Let developer accounts wear every skin without earning the achievements. Unsigned single player keeps world colours. Stop when every "Done when" item in plan 28 passes and report what you tested.

**Balance check (any time, Stage 9 is parked)**
> Read AGENTS.md and plan/03-progression.md. Run tools/balance-sim.js for all three planets and report total time, time per colony level and the longest gap between unlocks against the targets. Suggest changes to src/data only. Do not start the full Stage 9 pass unless the owner asks.

**Blueprints and logistics (after plan 28)**
> Read AGENTS.md, then plan/29-blueprints-logistics.md, plan/03-progression.md, plan/05-robots.md, plan/06-factory.md, plan/09-technical.md and plan/16-coop.md. After plan 28, add the Quarry logistics network, blueprint ghosts, the master builder drone overhead camera, and shop retirement for every robot kind. Keep hand-building paying from the hub. Stop when every "Done when" item in plan 29 passes and report what you tested.

**Martian wildlife (after plan 29)**
> Read AGENTS.md, then plan/30-wildlife.md, plan/future/26-long-game.md and plan/11-open-questions.md. Check questions 70 to 78 and use the suggested defaults unless the owner has answered. After plan 29, build optional wildlife, world-creation difficulty, and defense. Keep cleaning as the main loop. Campaign wildlife stays mostly dormant. Postgame wildlife raids factories. Stop when every "Done when" item in plan 30 passes and report what you tested.
