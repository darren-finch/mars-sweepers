# 16. Co-op

**Changed on 31 December 2026: one kind of world.** There are no separate single-player and co-op worlds. Where the text below differs, this wins:

- Any world can be opened from the pause menu's **Co-op** page. It goes to the server with everything in it, and this computer keeps a spare copy.
- The owner can choose **Close to others** in the world list, which brings the world home to play alone, offline, with nothing lost.
- The title screen has one list of worlds, and **Join a crew** takes an invite code.
- Playing alone still needs no account or server. Opening a world does.
- Story scenes belong to each player. Someone joining, leaving, being kicked or losing the connection never cuts another player's scene short. A host who is away for the flight home still gets the promotion.

**Built on 29 December 2026.** Where it differs from the plan below:

- The server owns the clock. Browsers send what their hands are doing, and move their own contractor at once with the same rules (`predict` in `src/sim/commands.js`). The server's answer corrects them.
- The snapshot lists the local contractor first, so `players[0]` in the interface means "me" and needed no rewrite. The others carry only what can be seen of them.
- The world travels as a packed save on joining. After that, twenty times a second, only what changed.
- Server: `server/`. Browser: `src/net/`, `src/ui/together.js` and `src/render/crew.js`. Numbers: `src/data/coop.js`.
- Tokens are checked by asking Supabase, which needs no secret key. Profiles do need one: `SUPABASE_SERVICE_KEY`, which only the server holds. Without it co-op still runs, everyone wears plain white, and the Profile page says so.
- **Profiles (plan 28).** One row per account in the `profiles` table (`infra/supabase/profiles.sql`). A player can read their own row and write nothing. Every change goes through a co-op server: `GET /profile`, `POST /profile` with a skin or a name, and `POST /profile/report` for single player. The rules are in `server/progress.js` and the storage in `server/profiles.js`.
- **World records.** An account keeps one record for each world, and every number in it only grows. A report sent twice or late changes nothing, and lifetime figures are the sum of the records. Rows carry a version, so two servers never undo each other.
- **What counts.** `src/sim/career.js` counts only what happens while a contractor is present and signed in. Co-op worlds are reported by the server, so nobody can grant themselves a co-op deed. Single player is taken at its word, within limits a planet could really produce.
- **Skins.** `skin` and `rename` are socket commands inside a world. `skin`, `dev` and `tester` travel with each contractor, and are never saved with the world. A developer account may wear any skin, and a tester account the developer skin and what it has earned. `view` switches a developer between their own view and a player’s.
- There is no reconnect token. The account finds its own contractor again, at any time.

Stage 12. Two to four contractors share one colony on one dedicated server. Single player stays as it is: a local worker, local saves, and no account required.

Do not start this stage until Stage 11 has a live single-player site, or a local static server if the owner has delayed the public deploy.

Stage 4 already built the contractor model and footsteps this stage uses for other players.

The co-op rules in `plan/09-technical.md` and the shared and personal groups in `plan/03-progression.md` already describe the split. This stage builds the missing network, server and screens.

## Defaults this plan assumes

- Up to 4 players in one world. The server list and protocol leave room for more; the first acceptance tests use 2 and 4.
- A dedicated Node server runs the same simulation the worker runs today. The server is the authority. Browsers send commands and draw snapshots.
- One world lives on one server. Friends join that world; they are not split across machines.
- Co-op needs an account. Players sign in with email and password through Supabase. Screens say Sign in, Create account, and Sign out. They never name the account host.
- Each account has a display name, chosen on first sign-in.
- An invite code still names the world. The account names the contractor.
- Personal kit is bought per player from the shared hub. Colony costs stay the same as single player.
- The pause menu does not stop a co-op world. Escape still opens settings.
- Vehicles still have one driver. Buildings, robots, hub stock and research belong to the colony.
- Plan 30 later: the host sets wildlife, storms, and unlock mode at world creation. Wildlife, nests, threat, and building health are colony or world state. Health, armour, ammo, and weapons are personal. Shots, repairs, and raids go through `act()`. Raise `PROTOCOL` when an old page could misread the server.
- Single-player worlds never need the server or an account.

## What already exists

- `players` is a list with stable ids.
- `act(state, command)` is the only way to change the world.
- Saves already split world, colony and per-player parts.
- The worker already sends compact snapshots and nearby factory reports.

What still assumes one contractor, and must be fixed in this stage:

- `src/main.js`, the HUD, shop, inventory, build menu and several render files read `players[0]`.
- The worker loads and saves through IndexedDB.
- `src/sim/worker.js` imports cargo helpers from `src/render/belt-stream.js`. Stage 10 should already have moved that file into `src/sim/`.

## Architecture

```
Browser                    Supabase                 Dedicated server
  sign in  ------------→   email session
  hello + access token ------------------------→   check the token
  input → commands  ---------------------------→   act(state, command)
  draw snapshots    ←--------------------------   tick, snapshot, save
```

- Single player: the browser worker stays the authority, as today.
- Co-op: the browser does not run the colony sim. It sends each local command to the server and draws the snapshots it receives.
- The same `src/sim/` modules run in Node. They must not touch IndexedDB, `document` or `window`.
- Saves for a co-op world live on the server, in the same versioned format, written to disk or object storage. Supabase holds accounts, not planet saves.
- A joining player downloads the current save, then follows snapshots.
- The game server checks the Supabase access token on `hello`. A missing, expired or forged token is refused.

## Accounts

- Email and password. New accounts confirm the email before the first co-op join.
- Password reset uses the same email.
- The owner creates one Supabase project and puts the project URL and public anon key in the site config. The server also gets the service role key, kept off the public site.
- Local Stage 12 tests may use a Supabase project or the local Supabase tools. Two browsers still need two accounts.
- If Supabase is unreachable, Multiplayer says so in a sentence. Single-player worlds still work.

## Protocol

Keep the protocol small.

| Message | Direction | Contents |
|---|---|---|
| `hello` | Client → server | Supabase access token, invite code, reconnect token if any |
| `welcome` | Server → client | Player id, world name, save version, current snapshot |
| `command` | Client → server | The same command objects the worker already accepts, with this player's id |
| `snapshot` | Server → client | The same snapshot shape the worker already posts, filtered to this player |
| `notice` | Server → client | A sentence Ledger or the server needs to show |
| `ping` | Both | Clock and timeout |

The server rejects a command whose player id does not match the socket. It also rejects unknown command types, impossible tick counts, and actions the colony has not unlocked.

Interest stays the same as today: nearby buildings, nearby belt cargo and nearby robots travel in full; far robots stay as crew counts.

## Screens and play

- Title screen: **Play**, **New world**, **Multiplayer**, **Settings** and **Quit**.
- Play lists saved single-player worlds. New world needs no account.
- Multiplayer is sign in or a guest name, join with an invite code, create a co-op world, or return to a co-op world you already belong to. Back returns Home.
- The invite code is not on the HUD. In a co-op world, the pause menu has a **Co-op** page with the world name, the invite code and the crew. The host can kick or ban, and can lift a ban. Bans stay on the world.
- Join, leave, kick and ban appear in the chat log. Enter opens text chat. Nothing is filtered. There is no voice chat: the owner removed it on 30 December 2026. Single player has no chat.
- Other contractors, robots and belts are drawn a moment behind the server, between two messages it really sent, so nothing jumps or runs back. Your own walking and sweeping still happen at once.
- In the world, other contractors appear as suited figures with their display names, using the contractor model from Stage 4A. The orbit map and nearby radar mark them.
- The HUD, backpack and shop always show the local player's kit. Hub stock, goals and the colony project stay shared.
- If the invite is wrong, the world is full, the account is missing, or the save version is newer than the client, say so in a sentence and return to the title screen.
- A dropped player can reconnect to the same contractor for 10 minutes. After that the contractor leaves the world, and their personal kit stays in the save, tied to that account.

## Local server

`npm run server` starts the co-op server on the owner's machine. Two signed-in browser windows on `localhost` must be able to join the same world. This is the main way to build and test Stage 12.

## Tests

- Two simulated clients sweep, deposit and buy; both see the same hub stock.
- Two clients cannot drive the same vehicle at once.
- A personal tool bought by one player does not appear in the other player's backpack.
- A colony research rank bought by one player applies to both.
- A save written by the server loads back with the same hub, buildings and both kits.
- A bad invite code, a fifth player, a missing account, and a mismatched save version are refused.
- The same account keeps the same contractor and personal kit after reconnecting.
- Single-player tests and the autopilot still pass with the server stopped, and without signing in.

## Done when

- Two signed-in browsers on one machine can create or join a co-op world, sweep, deposit, build and buy, and both see the same colony.
- Four signed-in browsers can share one small-planet world without the simulation budget breaking on the server.
- Single player still works offline from the local worker, with no account.
- Stage 11 saves still load as single-player worlds.
- `CHANGELOG.md` records what was tested, including the two-browser and four-browser runs. If the owner has not given a Supabase project yet, the stage stops after local account stubs and says so.

## Risks

| Risk | Plan |
|---|---|
| Hidden `players[0]` reads | Search the whole `src/` tree and add a test that fails if a co-op snapshot is drawn as player 1 only |
| The sim uses a browser API | Keep IndexedDB in `src/save/browser.js`; give the server `src/save/disk.js` with the same pack and unpack |
| Snapshots grow too large | Keep the current nearby filters; measure bytes per second with 4 players |
| A client tries to cheat | The server runs `act` and ignores client-reported positions that the sim did not produce |
| The owner has no Supabase project yet | Build the sign-in screens and token check; finish the live account check when the project exists |
| Supabase's built-in mail is too slow for real players | Use the project's own mail sender before inviting anyone outside testing |
