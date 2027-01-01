# 24. Solar system, BCI, and a Steam client

Owner request, 30 December 2026. This file is the later direction for other worlds, freight, and a Steam client. It is not a lore pass. The Mars lore pass is `plan/25-bci-mars.md`. The long climb to CEO and infinite quotas is in `plan/future/26-long-game.md`. Do not add Venus or another planet until the Mars first release is playable: BCI story, Super Senior Janitor, and the storm postgame.

The owner wants the game to stand apart from Moon Sweepers, to clean the whole solar system, and later to ship as a Windows desktop game on Steam. The Steam client is a Tauri wrap of the current JavaScript game, using WebView2. Most of today’s systems stay: regions, dust, tools, the hammer, belts, hubs, robots, power, colony levels, co-op rules, and the look.

## What stays, and what changes

| Stays | Changes |
|---|---|
| First-person cleaning of round worlds, region by region | The job is the solar system, not only Mars |
| No money as a play system. Everything is built from resources | Promotions are pay jokes. Wages never appear in the HUD |
| Colony levels, Mk tiers, advancements, research, shop, lab | Advancements become a solar-system graph, not one Mars list |
| Factory, belts, hoppers, robots, power, launchers, transit pads | Hubs stay local. Goods move between worlds by freight |
| Ledger as the voice of goals, jokes and the tutorial | Ledger is your personal assistant on every world |
| Human player, never a robot | You are a BCI janitor who wants a promotion |
| Dry comedy | The quiet buried-colony mystery is no longer the spine |
| Co-op as shared colony, personal kit, commands, stable ids | Players may stand on different worlds in one save |
| Current art direction | Each world needs its own sky, ground and dust colours |

Cleaning is still the goal. After Mars, getting there should feel like a factory sandbox: belts, power, robots, freight, restaining storms, and dust pits. Detail is in plan 26.

## The new story

You work for **Big Capitalist Incorporation**, or **BCI**. You are a janitor. You want a promotion.

On Mars, the boss sends you to clean what you think is one colony. The blueprints cover the planet. Later postings open the rest of the solar system. BCI does not say why the dust has to go, or what the company will do with it. Ledger repeats the job, files the forms, and never quite answers the question.

You have no idea what BCI will do with the resources. That is the joke, and the unease.

### Promotions

The first release is Mars: Earth rocket, Super Senior Janitor, **$15 to $20 an hour**, spoken only, then the storm postgame. The true ending is CEO, locked until the full solar-system release. After CEO, export quotas can run forever. Scenes are in `plan/25-bci-mars.md`. Hours and hold rules are in `plan/future/26-long-game.md`.

Co-op guests stay crew. Raises and titles are spoken. They are not a currency.

### What this replaces

| Old beat | New beat |
|---|---|
| Red Planet Sanitation, last contractor | BCI janitor on a promotion track |
| Earth stopped answering | BCI is loud, cheerful and useless |
| Sleeping colonists, Clause 14, Founding Day | Later: Super Senior Janitor after Mars, CEO after the solar-system hold |
| The bill from Earth | The $20 raise is the Mars punchline. CEO is the true ending |
| Prison line and “why are you here?” | Dropped. The opening is the promotion talk |
| Toothbrush as the equipment budget | Keep the toothbrush. BCI calls it a complete starter kit |

Do not use Moon Sweepers names or wording. Do not use real company names. BCI is invented.

Plan 25 is the Mars lore pass. Build that opening on Mars first. Do not build the old Founding Day cinematic and then throw it away.

## Ledger

Ledger stays. He is your personal assistant, not a depot computer that belongs to Mars.

- Each world you land on has a Ledger unit in the local depot. It is the same assistant, with the same memory.
- In the field he talks through the suit radio.
- He still writes goals as short sentences, still treats disasters as paperwork, and still wants the promotion almost as much as you do.
- He never explains BCI’s real plan, because he does not know it either.

Plan 25 gives Ledger a type-in dialogue box. His gibberish voice was added on 31 December 2026. Detail is in plan 25.

## The solar system

The Sun and the four giant planets have no ground to sweep. The job is every rocky world and moon BCI has put on the list. Gas giants appear in the sky and on the travel map. Their moons are the work.

Suggested first list, until the owner cuts or adds bodies:

| World | Role | Why it is here |
|---|---|---|
| Mars | Start | The game you already have. First BCI posting |
| Venus | First hop after Mars | A new Venus rocket, with new Mars resources, flies here once this world exists. Optional tech can harvest Mk.4 and Mk.5 dust faster. Mars kit can still farm those dusts |
| Luna | Later inner moon | Close, grey, low gravity |
| Mercury | Heat and glare | New thermal rules, harsh day and night |
| Ceres | Belt hub | Small, useful as a freight crossroads |
| Europa | Ice moon | Frost tools, thin sky, Jupiter overhead |
| Titan | Outer factory world | Thick air, unique dust, long freight times |
| Pluto | Last posting | Small, cold, the promotion world |

Phobos, Deimos, Ganymede, Io and Triton can wait for a later content pass. Earth is BCI headquarters on the travel map. It is not a world you clean.

Each world keeps the current rules that already work:

- Round Goldberg grid, regions 12 m across, 12 pentagons
- One dust layer, finished at 99%, blue survey lines
- Local colony, local hub, local robots, local power
- True gravity for that world
- Day and night from that world’s sun

Each world gets its own dusts and biomes. Mars can keep red dust, iron sand, basalt grit, glass sand and deep frost. Other worlds need their own five, or fewer on small moons. Do not recolour Mars dust and call it Venus.

World sizes stay a campaign choice: small, medium or large. A large Mars is already 676,002 regions. Eight large worlds cannot all keep that count. Suggested default: Mars keeps today’s three sizes. Other worlds use smaller grids. Pacing is in plan 26: Mars campaign about 35 hours on medium, postgame 100+ hours, CEO about 300 hours. The simulator sets the real numbers later.

## Travel and freight

The player may leave a world before it is finished. That is the explorer reward.

**Player travel**

- A drop ship or pad at the local depot. Pick a world BCI has opened.
- The trip is a short ride, not a flight across real space.
- Personal kit travels with you: tools, backpack, hotbar, suit modules.
- Later-world dust needs that world’s tools. A Mars megabase does not finish a Venus campaign.
- Other worlds keep running while you are away. Robots sweep. Factories craft. Freight flies.

**Goods**

Today every Mars hub shares one inventory. That cannot stay true across the solar system, or freight would be pointless.

- Hubs on one world still share stock, as they do now.
- Stock on Mars is not stock on Luna.
- To use Luna glass on Mars, you launch freight, wait, and unload at the far depot.
- Launchers, cargo rockets and later freighters are the Satisfactory part of the game.
- The player can carry a backpack of goods on the drop ship. That is a start, not a factory.

**Unlocks that reward exploring**

A tool, vehicle, building or Mk is no longer only “Mars colony level 3”. Some stay local. Some need a mix:

- a colony level on this world
- a colony level on another world
- a site found on another world
- a freight good that only that world makes

Mars Mk.4 and Mk.5 stay farmable with Mars kit. The campaign rocket is the Earth rocket, after Frostline. The Venus rocket is a later ship, with new resources spawned on Mars when the solar-system release opens.

A player who never leaves the first release can still finish every Mars system, including the postgame, infinite research, and throughput records. Super Senior Janitor needs a clean Mars and the Earth flight. The solar-system release must not nerf that Mars save.

No unlock may require finishing a whole world, except Super Senior Janitor, the CEO hold, and Spotless itself.

## Colonies on every world

Each world keeps the systems that already work, and must not be a recoloured Mars:

- a starting depot
- colony levels that open the next local dust
- advancements, research, shop, lab
- buried or remote sites that become extra hubs
- local weather, local finds, local Ledger jokes
- one pivotal gather unlock and one factory constraint the last world did not have

Mars keeps Landfall, Westgate, Eastreach and the Vault as places. Their old colonist story becomes BCI survey ruins.

The CEO ending needs the full solar-system release, every required world held for the hold window, and every required depot online. Optional moons can exist for explorers and extra freight. The Mars postgame already uses restaining storms and dust pits. Detail is in plan 26.

## What must be designed before anyone codes

These documents do not exist yet. Write them before the lore or world work starts:

| New plan | Contents |
|---|---|
| Lore rewrite of `01` and `25` | Done as a plan on 30 December 2026. Build it with plan 25 |
| Long game | Done as a plan on 30 December 2026. `plan/future/26-long-game.md` |
| World list | Each body’s size, gravity, sky, biomes, dusts, sites, weather |
| Progression graph | Per-world colony levels, cross-world unlocks, new advancements |
| Resources | Which goods are local, which travel, freight recipes |
| Freight and travel | Ships, pads, times, cargo limits, orbit map of the system |
| Achievements | Keep 100, or grow the list. Promotion, hops, freight, each world |
| Saves and co-op | Multi-world save, players on different worlds, protocol bump |

Until those exist, this file is the direction, not a build brief.

## Engine: keep the JavaScript game, wrap it for Windows

The owner is targeting Windows. The Steam client is a Tauri app that shows the current game in WebView2. The game stays JavaScript, three.js, and the current folder layout.

A Steam game needs a desktop window, stable graphics, audio, saves, and later Steamworks. Tauri supplies the window. WebView2 is the Chromium view already used by Edge on Windows, so this WebGL game can keep its workers, IndexedDB saves, and co-op.

**What this game actually is**

About 130 JavaScript modules, a custom planet renderer, a factory HUD, co-op, and a simulation that already hits the current budgets in a browser. Most of the remaining work is design, models, UI and iteration.

**Chosen Steam path**

| Piece | Choice |
|---|---|
| Platform | Windows 10 and Windows 11 |
| Shell | Tauri |
| View | WebView2 |
| Game code | The current JavaScript, three.js, HUD, saves and co-op |
| Browser game | Stays, for the live site and for anyone who opens the page |
| Mac, Linux, phones | Out of scope for the Steam client |

The wrap loads the same files the browser already runs. It does not rewrite the renderer, the simulation, or the panels. The installer should make sure the WebView2 runtime is present. Single-player saves stay in IndexedDB inside that app. Co-op still talks to the dedicated server.

**Other paths, only if the owner asks later**

| Path | Why it is not the Steam plan |
|---|---|
| Electron | Heavier install and memory. It was the old wrap suggestion, before the owner chose Windows and Tauri |
| Godot 4 or a Rust client | A rewrite of renderer, UI, input and audio. Keep this parked unless the owner asks for a native client |
| Mac or Linux Tauri | Those builds use WebKit. The owner is targeting Windows, so they are not part of this wrap |

**Rules for the wrap**

1. Keep the game in JavaScript. Do not port it to Rust, Godot or Bevy for Steam.
2. Use Tauri with WebView2 on Windows. Do not use Electron unless the owner changes this decision.
3. Use Rust only inside Tauri’s own shell, or later for a measured simulation hot spot or the co-op server.
4. Change lore and add the solar system on the current engine first. Wrap the game that already plays.
5. The owner asked on 30 December 2026 to start the wrap in parallel with the remaining Mars work. Do not add Venus in that wrap.

Babylon.js Stage 10 stays parked. The Steam wrap uses the current three.js renderer.

## Order of work

Mars BCI work starts with plan 25. Other worlds wait until the Mars first release is playable.

| Step | Work | Why this order |
|---|---|---|
| 1 | Build plan 25 on Mars | Story, opening, Ledger, Earth rocket, Super Senior Janitor |
| 2 | Owner moves co-op and the web app to OCI | Separate hosting job, after the Mars story pass |
| 3 | Build on dust, if question 61 stays at the default | Factory can start around a dusty hub |
| 4 | Mars postgame | Huge storms, pits, Still Holding, Overtime Issue |
| 5 | Solar-system release: new Venus rocket, later worlds, freight | Each world its own campaign |
| 6 | CEO hold and CEO ending | True ending, only with that full release |
| 7 | Infinite export quotas | After CEO. Infinite research and throughput records already exist on Mars |
| 8 | Martian wildlife, world difficulty, and defense | Later update. Plan 30 |
| 9 | Windows Steam wrap: Tauri with WebView2 | Started early because the owner asked. Steamworks later. Plan 28 made the wrap use the live site’s accounts and reserved a `steam_id` on the profile |
| 10 | Co-op on more than one world | New snapshot problem |

Parked, still later or unset: Stage 9 balance, Babylon.js, AI models. The Windows wrap has started; Steamworks has not.

If the owner later asks for a native client, still skip a 1:1 Mars port. Build that later game from the current design, using the current game as the reference. The Steam plan until then is the Windows Tauri wrap.

## Saves, co-op, and the current game

- Current Mars saves stay valid for the current game.
- The solar-system game is a new save line. Suggested default: an old Mars save can be imported as a Mars posting inside a new campaign, with BCI lore swapped in. If that is too messy, old saves stay on a Legacy Contract menu entry.
- Co-op still uses one dedicated server per world save. The server must tick every world someone has visited.
- Raise the protocol when a snapshot holds more than one planet.
- Single player stays offline.

## Open questions

Suggested defaults apply until the owner answers. They are also listed in `11-open-questions.md`.

| # | Question | Suggested default |
|---|---|---|
| 48 | Which client ships on Steam? | Answered: Windows Tauri wrap with WebView2. Keep the current JavaScript game |
| 49 | Lore first, or client first? | Answered: lore on Mars first, current engine. Other worlds next. The owner later asked to start the Windows wrap in parallel |
| 50 | Which worlds are in the first solar-system release? | Mars first. Next hop is Venus. Full list still suggested: Mars, Venus, Luna, Mercury, Ceres, Europa, Titan, Pluto. Earth is HQ only |
| 51 | Where does a new game start? | Answered: Mars, with today’s Landfall |
| 52 | Do hubs share stock across worlds? | No. Same-world hubs share. Other worlds need freight |
| 53 | Campaign length on medium? | Mars campaign about 35 hours. Postgame 100+ hours. CEO about 300 hours. See plan 26 |
| 54 | What happens to old Mars saves? | Import as a Mars posting if it stays reliable. Otherwise a Legacy Contract entry |
| 55 | Does the browser game stay? | No, changed on 31 December 2026. Only the Windows app will be released. The live site stays up for now because it also runs the co-op servers |
| 56 | New title? | Answered: I Want A Promotion |
| 57 | Keep any of the buried-colony mystery? | Answered: BCI survey ruins. The promotion joke is the spine |
| 58 | Can co-op players stand on different worlds? | Yes. The server ticks every visited world |

## Done when later worlds are ready to build

This file is a direction for worlds after Mars. Venus is ready to design when:

- the Mars first release is playable: plan 25, including Super Senior Janitor, and the storm postgame
- the missing world, freight and resource docs above exist
- `plan/future/26-long-game.md` is the long-game source of truth
- `CHANGELOG.md` records the start of that later work

Until then, agents build plan 25, then the remaining first-release passes, not a second planet.
