# I Want A Promotion

A first-person planet-cleaning and factory game for the browser, built with three.js. The design and the build plan are in `plan/`; coding agents start with `AGENTS.md`.

## Run the game

You need [Node.js](https://nodejs.org) 20 or newer.

```powershell
npm install
npm start
```

Then open http://localhost:8000. Any static server works too, for example `npx serve .`. The game must be served over http, not opened as a file, because it uses ES modules.

## Windows desktop window

The Steam path is a Tauri wrap of this same game. You need Rust, the Microsoft C++ tools and WebView2.

```powershell
npm install
npm run desktop
```

`npm run desktop` and the installer from `npm run desktop-build` both sign in to the live game, so set `LIVE_SITE` in `.env` to its address first. Add `-- --local` to either one to use the co-op server on this computer instead. Worlds you play alone are saved in that app. The browser game is unchanged. If a terminal still cannot see `cargo`, the desktop scripts look in the usual Cargo folder.

## Surveying Mars and building a factory

Choose a small, medium or large planet. A new Contract world opens with the story, which you can skip with Escape. You start outside Landfall, on dust. Hold the mouse button or X to sweep, then go to the deposit station inside and hold E to unload.

- Ledger stands by the north door. Press E to talk to him, and E again to hear the briefing.

- WASD moves, Shift runs, Space jumps. Use the mouse or arrow keys to look.
- Tab opens your backpack. Drag tools and stacks between it and your hotbar, right-click a stack to take half, or drag it outside to drop it. Number keys and scrolling choose a hotbar slot. Upgrade both here while you’re at Landfall.
- Each tool has its own tank. Q packs its dust into 1 kg capsules, ten to a slot, or drops the stack in your hand. F picks up capsules and packages.
- The bar at the top is the colony project, your long-term goal. Ledger’s card on the left names your next goal and how far along it is.
- Upgrades happen at Landfall only. Tap E at the **shop** inside for tools, suit modules and vehicles, at the **research lab** by the north door for machines, research and the colony project, or at the **resources monitor** for stock and production. Pause an ingredient if you need it for construction.
- Vehicles park on the pads outside the west door. Tap E to drive one or get out. The shop can recall any that nobody is driving.
- The resource monitor costs 50 kg of red dust at the shop. With it in hand, right click checks hub stock and production from anywhere.
- Take the build hammer in hand. Right click or B opens the blueprints. V lays a belt, R moves or rotates a building, and X demolishes. Pick a card, aim at a clean spot, scroll to rotate and click or press Enter to place. In Move/Rotate, the building follows your aim and scroll turns it. Scroll still changes hotbar slots when you are not placing or moving. T changes Mk or upgrades, middle click copies and right click goes back while placing. [ and ] choose belt height from 1 to 4 m. A machine has one input slot for each ingredient, stacked at those heights. Only a ramp tower changes a belt’s height. Tap E at a machine, crate, silo or belt to choose recipes and filters. For bricks, connect Landfall to a kiln with a red dust belt, then run a return belt to the hub.
- Far from Landfall, hold E at a hopper to empty every tool and your backpack. A belt carries the goods home. A storage crate takes only the tool in hand.
- Landfall has six outside belt stations. Rust ports take goods in, blue ports send them out. Start a belt at a blue port, an orange port, the ground, the end of a belt, or the start of a belt. Goods always run towards the orange port. On the ground, the wheel or R turns it. Open ends hold cargo. Place a splitter or merger directly on a clear stretch to connect it.
- Demolition packs the refunded materials and cargo. Anything that won’t fit stays in a package. Press F to take what fits, and come back after depositing.
- With Jump jets fitted, hold Space to climb, steer with the move keys, and press H to hover. Ctrl uses Ground pound in midair and R fires the Grapple line when those modules are fitted. Hold Shift when driving to lift the brushes.
- G turns the scanner on and off. It shows the survey lines and bearings to the five biomes. M or the depot map opens a globe. Drag to spin, scroll to zoom, and toggle **Regions** for cleaning progress.
- Tap E at the coffee counter for a 90-second speed boost or at the bunk to sleep until morning. Adjust the background score under Sound → Music.
- Sweep around large rocks to uncover lost property, then walk up to collect it. The shelf has room for 20, 40 or 80 finds depending on planet size. Chase and sweep local weather for extra salvage.
- Escape pauses and opens the menu, with display, graphics, sound and control settings. Every key can be changed there.
- Touch controls include a movement stick, drag to look, a sweep toggle and pinch to zoom in orbit.

Each planet has its own compressed IndexedDB save. Version 10 reroutes old Landfall belts when loading version 9; materials and cargo from any belt that cannot reconnect go into a package at your feet. Saves predating the version 9 grid are retired. The game saves automatically, or use the menu to save and quit. Keep using the same browser profile and server address. To wipe a planet, use **Start this planet over** at the foot of the mission briefing, under Guide in the menu.

## Playing together

Up to four people can share a world. On this computer, run the co-op server and the game in two terminals:

```powershell
npm run server -- --guests
npm start
```

Open http://localhost:8000 in two windows, and give each a different name. In one, start or continue a world, press Escape, and choose **Co-op**, then **Open for co-op** to get an invite code. In the other, choose **Join a crew** on the title screen and enter it. `--guests` skips real accounts and is only for testing here.

To keep a guest's world once you use real accounts, start the server with `npm run server -- --adopt=CODE` and open the game with `npm run desktop -- --local`. The first person to sign in owns that world, and can choose **Close to others** to take it home. Then open it for co-op on the live servers.

### Friends on another computer

The host runs the co-op server and tunnels port **8101** with [PlayIt.gg](https://playit.gg). The host starts the server with `--guests` so friends can join with a name and no account.

Friends need Git and Node.js 20 or newer. In PowerShell:

```powershell
winget install --id Git.Git -e
winget install --id OpenJS.NodeJS.LTS -e
```

Close that window, open a new PowerShell, then:

```powershell
git clone https://github.com/darren-finch/mars-sweepers.git
cd mars-sweepers
npm install
npm start
```

They open `http://localhost:8000/?server=http://PLAYIT_ADDRESS`, using the address PlayIt prints.

If friends should open one public page instead of running the game themselves, tunnel port **8000** as well, set `COOP_URL` to the 8101 tunnel address, and restart `npm start`.

## Accounts and profiles

A signed-in player has a profile: a crew name, lifetime figures, account achievements and skins, the same in every world. Playing alone without an account still works, with the simple suit colours.

1. In Supabase, open the SQL Editor, paste `infra/supabase/profiles.sql` and run it. It is safe to run again.
2. Put the secret key in `.env` as `SUPABASE_SERVICE_KEY`. Only the co-op servers read it. A local `npm run server` then writes to the same profiles as the live game.
3. To make somebody a developer, let them sign in and open Profile once. Then set `is_developer` to true on their row in the Table Editor. A developer is a full admin of the game, so keep this for yourself and people you trust completely. They get the `[DEV]` tag, every skin and emote, testing worlds, and a switch on the Profile page to see the game as a player. Playtesters get `is_tester` instead: see [Playtesters](#playtesters).

### Account emails

`npm run emails` writes the emails to `infra/supabase/emails/` and a preview to `tools/autopilot/out/emails.html`. The words and the look are in `tools/emails.js`. Their picture comes from the live site, so push first.

1. Set up a mail sender with a domain you own, and fill in the `SMTP_` settings in `.env`. Without one Supabase only emails members of your organization, and a free project made since June 2026 can't change its emails.
2. Put an access token in `.env` as `SUPABASE_ACCESS_TOKEN`.
3. Run `npm run emails -- --apply`. Or paste each file into Authentication, Emails in Supabase by hand.

With `npm run server -- --guests`, profiles live in memory and are forgotten when the server stops.

## Playtesters

Anyone with a GitHub account can [report a bug or suggest an improvement](https://github.com/darren-finch/mars-sweepers/issues/new/choose). 25 confirmed bugs and accepted suggestions, added together, earn a **TESTER account** in the game.

**What a TESTER account gives you**

- The DEV skin and three emotes, which nobody can earn any other way, and a `[TESTER]` tag by your name. The emotes are Closed as Fixed, Merge Conflict and Out of Bounds.
- Testing worlds, where you can fill the hub, take any tool and jump to any part of the campaign. They keep no score, so nothing you do there counts towards achievements.

**What it does not change**

- You earn every other skin and emote by playing, like everyone else.
- It is not a developer account. `[DEV]` is for the people who run the game.
- You suggest, and the owner decides what goes into the game.
- It gives no access to the code, the servers, or other players’ accounts and worlds.
- The owner can take it back if it is misused.

**How it works**

1. The owner marks each real bug `confirmed` and each suggestion worth doing `accepted`. Only those count, and one issue counts once.
2. When you have 25, the owner replies on one of your issues and asks for your crew name. Sign in to the game and open Profile once before that. Never post your email address or password.
3. Your TESTER account works within about a minute. Nothing needs to be installed.

**For the owner:** `npm run playtesters` shows who has earned one. Then set `is_tester` to true on their row in the Table Editor in Supabase, never `is_developer`. That flag opens only what is listed above. If the column is missing, run `infra/supabase/profiles.sql` again first. Crew names can be the same, so check the account with the person first. Do not add them to the GitHub repository, Supabase or the server.

## Putting it online

One free Oracle Cloud machine serves the game and runs the co-op servers.

1. Install Terraform with `winget install Hashicorp.Terraform`, then open a new terminal.
2. Copy `.env.example` to `.env` and fill it in. The file says where each value comes from.
3. Push your work: `git push`. The machine downloads the game from GitHub, so it only sees what is pushed.
4. Run `npm run infra plan` to see what will be made, then `npm run infra apply`.
5. In Supabase, under Authentication, URL Configuration, set the Site URL to the address Terraform prints. Add that address and `http://localhost:8000` to the Redirect URLs.

After that, every push to `main` is live about a minute later. Worlds are saved first and players reconnect by themselves. A version that does not start is rolled back.

- **More servers:** set `PROCESSES` in `.env` and apply again.
- **Your own domain:** point an A record at the machine's IP address, set `DOMAIN` and apply again. Single-player saves belong to an address, so do this early.
- **Is it well?** Open `/s1/health` on the site.
- **Logs:** `ssh -i ~/.ssh/mars-sweepers ubuntu@ADDRESS`, then `journalctl -u mars@1 -f` for a server or `journalctl -u mars-update` for deploys.
- **Worlds** are saved on the machine every 5 minutes and when the last player leaves, with a second copy in the `mars-sweepers` bucket.
- `infra/terraform.tfstate` is Terraform's only record of what it made. It is not in Git. Keep it.

## Tools

| Command                     | What it does                                                                                                                                                                                                                                                          |
| --------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm test`                  | Grid topology, biomes, masks, movement, storms, saves, equipment, progression, construction, recovery, factory flow, stations and goals                                                                                                                               |
| `npm run sim`               | Progression timeline, unlock gaps and resource budgets                                                                                                                                                                                                                |
| `npm run autopilot`         | Chromium checks laps, active frame times, memory estimates, sweeping and reloads on all sizes. Options: `-- --planet=large`, `-- --shots` (contact sheets), `-- --mobile` (emulation), `-- --headed`, `-- --offline`. Reports and images go to `tools/autopilot/out/` |
| `npm run coop-check`        | Plays co-op in Chrome windows with a slow network and a server restart. Options: `-- --players=2`, `-- --planet=2`, `-- --lag=100`, `-- --headed`                                                                                                                     |
| `npm run look`              | Photographs every building and the main places from fixed spots. Options: `-- --tag=name`, `-- --only=gallery,factory`. Pictures go to `tools/autopilot/out/look/`                                                                                                    |
| `npm run hands`             | Photographs every tool in the player's hands                                                                                                                                                                                                                          |
| `npm run skins`             | Photographs every skin, front and back, the locker’s hidden ones and the name tags                                                                                                                                                                                    |
| `npm run rocks`             | Photographs a rock of every biome, in dust and half swept                                                                                                                                                                                                             |
| `npm run story`             | Photographs every shot of the story scenes. Options: `-- --only=opening:3`, `-- --play=opening`                                                                                                                                                                       |
| `npm run weather`           | Photographs a crossing storm and the five local weathers                                                                                                                                                                                                              |
| `node tools/model-sheet.js` | Photographs one set of models, such as `--set=vehicles`                                                                                                                                                                                                               |
| `npm run import-sound`      | Rebuilds `media/sound/` from the recordings in `assets/`. Needs [ffmpeg](https://ffmpeg.org). Only needed after changing `tools/sound-manifest.js`                                                                                                                    |
| `npm run listen`            | Plays the game in Chrome and measures how loud each moment is                                                                                                                                                                                                         |
| `npm run desktop`           | Opens the game in a Windows Tauri window                                                                                                                                                                                                                              |
| `npm run desktop-build`     | Builds the Windows installer                                                                                                                                                                                                                                          |
| `npm run icon`              | Photographs the globe and makes the app icons from it. `-- --try` only shows a few views                                                                                                                                                                              |
| `npm run emails`            | Writes the account emails and a preview. `-- --apply` sends them to Supabase                                                                                                                                                                                          |
| `npm run format`            | Formats the code with Prettier                                                                                                                                                                                                                                        |

Before the first autopilot run, install the test browser once:

```powershell
npx playwright install chromium
```

## Project layout

| Path                       | What it holds                                                                                                 |
| -------------------------- | ------------------------------------------------------------------------------------------------------------- |
| `index.html`, `styles.css` | The page and its styles                                                                                       |
| `src/main.js`              | Page loop, worker messages, autosaving and the `window.marsSweepers` test hook                                |
| `src/data/`                | Planet, biome, equipment, recipes, progression, movement, weather, scenery and UI settings                    |
| `src/world/`               | Seeded generation, Goldberg grid, the 1 m build lattice and shared surface math                               |
| `src/render/`              | Camera-relative terrain, dust, sky, models, depot and orbit                                                   |
| `src/sim/`                 | Worker, fixed ticks, player commands, brushes and storms                                                      |
| `src/ui/`                  | Controls, HUD, goals, milestones, station and building panels, scanner, title, pause menu, settings and sound |
| `media/`                   | Recorded sounds and voices the game loads                                                                           |
| `src/save/`                | Packing worlds, versioned IndexedDB storage and migration checks                                              |
| `src/net/`                 | Accounts, the co-op connection and its message format                                                         |
| `server/`                  | The co-op server: rooms, saved worlds, sign-in checks and player profiles                                     |
| `infra/`                   | Terraform for the live machine, the scripts that run on it, and the profiles table                            |
| `tests/`                   | Node unit tests                                                                                               |
| `src-tauri/`               | Windows Tauri shell. The game itself stays in `src/`                                                          |
| `tools/`                   | Static server, balance simulator, autopilot, desktop wrap                                                     |
| `plan/`                    | Design and build plan                                                                                         |
| `legacy/`                  | The previous single-file build, kept for comparison                                                           |

To hear every recorded sound, run `npm start` and open http://localhost:8000/tools/audition.html.

## Credits

- Some sounds come from [Kenney](https://kenney.nl)'s Impact Sounds pack, which is CC0.
- Other recordings come from the Sonniss GDC 2026 Game Audio Bundle, used under its licence. The edited sounds in `media/sound/` are part of this game and are not free to reuse separately.
