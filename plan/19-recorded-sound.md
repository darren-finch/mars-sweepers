# 19. Recorded sound

Stage 4B. This stage mixes recorded sounds from the Sonniss GDC 2026 bundle with the sounds the game already makes in code. Gameplay, simulation and saves stay as they are.

Do it after Stage 4A. Rows for things that do not exist yet, such as robots, launchers and the satellite, are added by the stage that builds them.

## State on 29 December 2026

Built, and waiting for the owner to listen. Picks were made from names and measurements, so any of them can change.

- **To hear them all:** run `npm start` and open `http://localhost:8000/tools/audition.html`. Tick what sounds wrong.
- **To swap one:** change `tools/sound-manifest.js` and run `npm run import-sound`. Levels are in `src/data/audio.js`.
- **To check the mix:** `npm run listen` plays the game and measures its output.
- **Built differently from the tables below:** gameplay sounds follow `RECORDED`, `SWEEP_SOUND` and `MACHINE_LAYERS` in `src/data/audio.js`, which are now the source of truth. Placing uses Kenney metal hits. Goals are typed out by Ledger. Glass storms use fast wind.
- **Left for later stages:** audio logs and memos, the Vault's room tone, transit pads, robots, launchers, the satellite and the Orbital strike.

## What is in the folder

`assets/sonnis-game-audio/` is ignored by Git. Checked on 29 December 2026:

- **344 WAV files, 7.8 GB,** after the owner added the full bundle. Most are 96 kHz stereo. Every file has a valid, complete header.
- **Three of the 347 listed files are absent,** and the game needs none of them: one detective voice line and two Spanish crowd recordings. They have the longest file names, so Windows probably could not extract them.
- **Much of it doesn't suit the game:** monsters, gore, weapons, city crowds, children, police and shooter announcers.
- **Nobody has listened to these for this plan.** Picks below come from file names, lengths and measured levels. Step 2 is a listening pass, and any pick can change there.

### Licence rules

The licence PDF is in the folder. In short:

- Use and editing in commercial games is allowed with no credit.
- The sounds may not be sold as they come, and nobody may claim to have recorded them.
- They may not be used to train AI, or in any AI sound tool.

The GitHub repository is public. Never commit the original WAV files. Commit only the short, edited and compressed sounds the game plays. See question 35 in `11-open-questions.md`.

## Defaults this plan assumes

- **Mix, don't replace.** The current brush, blower, belt start and machine sounds have working mixing, distance and limits. Recordings add texture on top, or replace a sound only when they are better in play.
- **The current code sounds stay as the fallback.** If a file is missing, still loading or cannot be decoded, the game plays today's sound.
- **The current music stays.** Nothing in the folder is a finished music track.
- **Ledger and the audio logs stay as text,** with radio noises. See question 36.

## Import script

Add `tools/import-sound.js`, run with `npm run import-sound`. It needs [ffmpeg](https://ffmpeg.org), which is already on the owner's PC. Its output is committed, so nobody else needs ffmpeg or the bundle.

- **List:** `tools/sound-manifest.js` holds the game's sound name, source file, start, end, filters, level, and whether it loops.
- **Format:** Opus in `.ogg`, 48 kHz. Use mono for anything with a position in the world, and stereo only for wide background sounds. The autopilot's Chromium can decode it. Old Safari versions that cannot will use the fallback.
- **Loops:** at most 12 seconds, with the end crossfaded into the start.
- **Names:** use the game's own names, such as `kiln-fire.ogg`. Never carry over source file names.
- **Output:** `media/sound/`, with levels and variations in `src/data/audio.js`.

| Limit | Value | Why |
|---|---|---|
| All files | 4 MB | Keeps the live site quick |
| Loaded at the start | 600 KB | Interface, placing and sweeping only; the rest load when first needed |
| Decoded in memory | 40 MB | One second of mono takes 192 KB once decoded, so a one-minute stereo loop would take 23 MB |

`src/ui/sound.js` gets one new layer type, `sample`, beside `noise` and the oscillators. A cue can then mix recorded and code-made layers. Vary pitch by a few percent, and never play the same variation twice in a row.

## What goes where

### Interface and progress

| Moment | Source |
|---|---|
| Button press | `UIClick_UI Button Analog Vintage Double Click` |
| Accept / refuse | `Interface Accept Glassy Snap` / `Interface Deny Low Fat Dark` |
| Region finished | `UIMisc_Kalimba 3 Up`, half a second, over the current chime |
| Goal achieved | `Interface Plucks Happy` |
| New goal | `Interface Sci-Fi Ping Down`. It must stay clearly different from the achieved sound |
| Colony level-up | `Cofetti Whoosh Pluck Spill` and `DSGNStngr_Power Up Bright Positive`, over the current brass |
| Backpack | `CLOTHFlp_Action Inventory Open` |
| Ledger memo | `A4 Printing Paper Rattle`, then `Readout Thin Long` cut short |
| Audio log | `COMStatic_Radio Ham Loop` under the text, fading out |

Do not use `Ting Coins` or `Foley Coin Flip`. The game has no money and should not sound as if it does.

### Building and factory

| Moment | Source |
|---|---|
| Place a building | `MECHLtch_Click Deep Mechanism Latch` and `METLImpt_Metal Old File Impact` |
| Rotate | `MACHMech_Mechanism Counting Machine` |
| Demolish | `Woosh Debris` |
| Robot arm, dock gate, launcher turning | `ROBTMvmt_Tower Deploy Hitech Robot Motor` |
| Busy factory background | `AMBRoom_Factory Loop Heavy Machinery`, rising with the number of nearby working machines |
| Kiln, smelter | `FIREBurn_Loop Elements Fire Crackling` |
| Refinery, electrolyzer, fabricator | `DSGNSynth_Scifi Loop Ship Reactor`, filtered differently for each |
| Launcher firing | `ELECMisc_Impact Electric Tonal` and a short piece of `Impact Cut Sweep` |
| Satellite launch | `EffectiveTrailer_Booms_Vol2_214` with fire loop and noise |

Keep the current limit of four machine voices and the current distance fade.

### Tools, abilities and world

| Moment | Source |
|---|---|
| Breakers on basalt | `ice, block of ice crushed, heavy`, pitched down |
| Sonics on glass | `GLASMvmt_Whoosh Glass Crystal Fragments` |
| Thermals on frost | `FIREBurn_Loop`, with `ice, crack, ice block snapping` as frost gives way |
| Ground pound | `EffectiveTrailer_Booms_Vol2_075`, first second only |
| Sonic pulse | `ELECMisc_Impact Electric Tonal`, with a code-made charge-up |
| Recall and transit pads | Cuts from `magic, energy flow, astonishment` and `TRNElec_Electric Train Passby` |
| Orbital strike | `EffectiveTrailer_Booms_Vol2_011` |
| Wind | `WINDInt_Loop Weather Wind Whipping`, under the current gusts |
| Static grit storm / glass wind / frost squall | `COMStatic` / `GLASMvmt` / `ice, movement, ice drift`, each layered with wind |
| Inside Landfall and the Vault | `Roomtone Space Ship Interior Muted` |
| Large vehicles | `BOATMotr_Diesel Engine Boat Idle`, with speed changing its pitch |
| Electric vehicles, Hover skimmer | A steady part of `TRNElec_Electric Train Passby`, plus a code-made whine |
| Crumb robots | Short, quiet pieces of `TOONMisc_Bird Flutes`, only from the nearest few |

Mars has no rain, birds or traffic. The storm, park and city recordings have them, so leave those files out.

## The hardest sounds to cover

Ordered by how much the player will notice.

| Sound | Why it matters | Best source or substitute |
|---|---|---|
| Brushing and sweeping | It is the main action, heard for hours | Now covered by `Broom Sweeping Up Snacks On Hard Floor` and `Hair Brush, Plastic Bristles`, layered over the current brush sound. Both are very quiet; see below |
| Footsteps on dust, metal and ice | Always present on foot, and other players need them in Stage 12 | Now covered by `assets/kenney_impact-sounds/`, CC0, with five takes each of snow, concrete, grass, wood and carpet. Pitched-down snow suits dust and frost; concrete suits bare ground. Its `impactMetal`, `impactPlate`, `impactMining` and `impactGlass` sets also suit placing, breakers and sonics |
| Vacuum suction | Five of the 20 core tools are vacs | Now covered by `Hair Dryer, On, Idle, Off`, layered over the current blower sound |
| Belt rollers | They run in every factory | Keep the current rollers and add quiet ticks from `MACHMech_Mechanism Counting Machine` |
| Ledger's voice and 24 audio logs | They carry the story. The voices in the bundle are fixed lines for other games and cannot be reused | Text with radio static, and a short synthesized chirp pattern for Ledger. Later, the owner could record friends and add a radio filter |
| Different sounds for 12 machines | Players learn machines by ear | Keep the current voice for each machine and layer recordings under it |
| Drills and rotary breakers | The Quarry tools | Current noise and motor layers, with the ice and metal impacts |
| Clean dust storm | A main event of the world | Now covered by `Eye Of The Storm`, with code-made gusts and `Woosh Debris` |
| Wheels on gravel | Every ground vehicle | Filtered noise that follows speed, with short pieces of `Tire Skids on Gravel` |
| Music | Long sessions | The current score. `MAGShim_Shimmer Loop` and `DSGNSynth_Dark Loop` can add mood at the Vault |

### The most useful files

The folder has five parts, `Sonniss.com-GDC2026-GameAudioBundle1of5` to `5of5`, with one folder per supplier and library.

| File name contains | Length | Use |
|---|---|---|
| `Broom Sweeping Up Snacks On Hard Floor 2` | 6 s | Brooms |
| `Hair Brush, Plastic Bristles` | 6 s | Toothbrush, hand scrubber |
| `Hair Dryer, On, Idle, Off 4` | 12 s | Vacs, leaf blower, heat gun: start, loop and stop in one file |
| `CLIMATE CONTROL SYSTEM, FAN SPEED DIAL` | 2 s | Vac motor, dust trap |
| `EXT, Eye Of The Storm` | 180 s | Storms |
| `Blast Off Clean` | 9 s | Satellite launch |
| `Typewriter Carriage Movement`, `Typewriter Space Key` | 4 s, 0.5 s | Ledger's memos |
| `Quadcopter, Toy, Flying Sustained` | 22 s | Tidy drone |
| `AM EQ Sweeping`, `Power Button` | 102 s, 1 s | Audio logs, Ledger's radio |
| `Crane Onboard Ride Squeaks Motors` | 99 s | Rocket works crane, large machines |
| `Tire Skids on Gravel` | 33 s | Short pieces for vehicles |
| `ClothMovement24`, `ClothMovement29` | 2 s | Suit movement |

**The brush recordings are very quiet, but clean.** The broom sits about 45 dB above its own noise and the hair brush about 26 dB, so both can be raised safely. They are in the game now, over the code-made brush.

## Order of work

1. Start from the two packs in `assets/`: the Sonniss bundle and Kenney Impact Sounds.
2. Add a local page, `tools/audition.html`, that plays each candidate beside the current sound and saves the owner's choice. **The owner picks by ear.**
3. Write the import script and the `sample` layer, with the fallback working first.
4. Do sweeping, footsteps and placing. These are heard most.
5. Do the interface and milestones, then the factory, then tools and abilities, then weather and vehicles.
6. Balance everything with the current volume sliders, on headphones and on a phone speaker.
7. Add the credits line, and add the `audio/ogg` type to `tools/serve.js`.

## Tests

- Every sound the code asks for exists in the manifest or has a code-made fallback.
- File size, start-up size and decoded size stay inside the limits.
- The game runs with `media/sound/` missing, and with decoding forced to fail.
- Loops have no jump in level where the end meets the start.
- No imported file keeps a source file name.

## Done when

- The owner has listened to and approved the sweeping, footstep, placing and milestone sounds.
- Goal achieved, new goal and colony level-up are still easy to tell apart.
- Twenty minutes of sweeping beside a working factory has no harsh, clicking or tiring loop.
- The volume sliders, pause, distance fade and machine limit work for every new sound.
- Size and memory limits pass, and frame time on the large planet is unchanged within measurement noise.
- A clone without `assets/` plays every new sound.
- `npm test`, `npm run sim` and `npm run autopilot` pass, and `CHANGELOG.md` lists what was replaced, layered or kept.

## Risks

| Risk | Plan |
|---|---|
| A file sounds nothing like its name | Listen first; every pick has a fallback |
| Repeated sounds become tiring | Several variations, small pitch changes, and quiet loops |
| Trailer booms feel out of place in a dry comedy | Cut them short, keep them low, and save them for rare events |
| Sound is slow to load on a phone | Load in groups and play the code-made sound until each group is ready |
