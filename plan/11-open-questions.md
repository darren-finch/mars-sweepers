# 11. Open questions

## Answered (28 December 2026)

| # | Question | Answer |
|---|---|---|
| 1 | Same region size on every planet? | Yes: 12 m everywhere, giving 42,252, 169,002 and 676,002 regions |
| 2 | Lap measured walking or running? | Walking, 4.5 m/s |
| 3 | Where does each kind of dust occur? | One layer per region, 1/8 of the player's height. Each dust has its own biome with locality. Deep frost gathers at the poles. The start is on the equator, always in a red dust biome. Each biome has its own scenery |
| 4 | How many layers? | Replaced by the answer to 3: one layer |
| 5 | Do tall steps block movement? | No. True Mars gravity; steps never matter |
| 6 | Storm drift? | Only on unfinished regions, never on finished ones. Hexes are called regions |
| 7 | Buildings on unfinished regions? | No, but belts, pylons and towers can cross on stilts |
| 8 | Full refund when removing? | Yes |
| 9 | Robot upkeep? | No |
| 10 | Big robots with no catcher in range? | Slow to 10%. Their firing ranges should be large |
| 11 | A sell option? | No. Surplus stays in the hub and goes into colony projects |
| 12 | Personal crafting? | A build hammer the player buys, which builds anything |
| 13 | Multiplayer? | Not yet, but design for co-op now. Upgrades are grouped into shared and personal |

| 14 | Biome shares | Red 30%, iron 22%, basalt 19%, glass 15%, frost 14%; the simulator may adjust them in Stage 9 |
| 15 | North frost cap | A frozen weather station with two audio logs |
| 16 | Breakable biome features | No. Large features fill their region permanently, and a few hide buried objects |
| 17 | Co-op cost scaling | Personal items bought per player; colony costs stay the same. Revisit when co-op is built |
| 18 | Build hammer upgrades | None. One hammer; colony level controls which buildings are available |
| 19 | Can a player run out of a key resource? | The budget rule prevents it. If a required resource still runs out, a third of all finished regions of that biome type, across the whole planet, regrow (other biome types are untouched) and Ledger tells the player. No colony reserve. The reclaimer and dust traps stay as optional extras. See 06-factory.md |
| 20 | Robot costs | Flat. Fleet size is limited by logistics: robot docks, catchers, power and belts. Dock capacity research added |
| 21 | Tool variety | Two abilities per colony level that each remove a chore; suit modules in limited slots |
| 22 | Transit pads | Colony pads plus buildable pads from Glassworks |
| 23 | WebAssembly? | No full rewrite. JavaScript with the simulation in a Web Worker; WebAssembly only for hot spots that profiling shows need it |

## Answered (29 December 2026)

| # | Question | Answer |
|---|---|---|
| 24 | Must the Babylon.js stage keep the current look? | Yes. Same lighting, sky, Landfall, dust joins and procedural models |
| 25 | WebGL or WebGPU for the Babylon move? | WebGL first. WebGPU only after the look matches |
| 26 | Where should the live site be hosted? | Cloudflare static hosting, with Babylon and fonts served from the same origin |
| 27 | Custom domain for the live site? | Use the host's HTTPS address until the owner supplies a domain |
| 28 | How many players in one co-op world? | 4 |
| 29 | Accounts for co-op? | Yes. Email login through Supabase. Single player stays playable without an account. Player-facing screens say Sign in, never the host's name |
| 30 | Does pause stop a co-op world? | No. Escape still opens settings |
| 31 | Co-op cost scaling? | Same as question 17: personal items per player, colony costs unchanged |
| 32 | Which service should host the co-op servers? | OCI Always Free for now, created with Terraform, in the owner's home region. Start with one A1 machine and two Node processes. Add processes, machines or OCI regions later with the same Terraform module. Detail is in 17-global-servers.md |
| 37 | Are the rest of the sound bundle and a footstep pack available? | Yes. Both are in `assets/` |
| 39 | When does the art and sound work happen? | Now, as Stage 4, before robots. Later stages use the same packs |

## Still open

| # | Question | Suggested default | Needed by |
|---|---|---|---|
| 33 | Can a world move between regions? | No. A co-op world is saved on the server that created it. Friends join that same server. Moving a world later would mean copying its save to another region and changing the invite | Stage 13 |
| 34 | How far may the Kenney kits change the look? | Repaint the parts in the game's colours and add them to the current models. Replace a current model only when a side-by-side screenshot is better. The owner approves one sample machine first | Stage 4A |
| 35 | What goes in the public GitHub repository? | Only imported kit models and short, compressed sounds. The source packs in `assets/` stay out of Git; imported parts go in `media/`. CC0 allows the models to be shared. The sound licence allows use in a game but not selling the sounds as they come, so make the repository private if the owner does not want even the edited sounds to be downloadable from it. The live site serves them either way | Stage 4A |
| 36 | Do Ledger and the 24 audio logs get voices? | No. Text, radio static and a chirp for Ledger. The owner may record people later | Stage 4B |
| 38 | How should models missing from the kits be made? | Build them in Blender from scripts, reusing Kenney parts and the shared palette. Use AI model generators only for reference pictures. See "How to make the missing models" in 18-kit-models.md | Stage 4A |
