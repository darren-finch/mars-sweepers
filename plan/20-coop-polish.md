# 20. Co-op polish, chat and feel

Owner request, 29 December 2026, after playing co-op. Stages 12 and 13 already run. This document is the next pass: bugs from those sessions, unfinished belt work, menus, vehicles, dust, weather, and crew talk.

Do not start Stage 9, 10 or 11 from this work. Keep co-op working. Put new state on the world, colony or player it belongs to. Add new commands to `server/room.js`. Send what the screen needs through `src/sim/snapshot.js`. Raise `PROTOCOL` in `src/net/protocol.js` when an old page could misread the server. Run `npm run coop-check` after changing the simulation, the snapshot, the server or `src/net/`.

Pictures of the bugs live in `bug-images/`. Open them before changing the matching screen.

## What the owner asked for

1. Buildings stuck in preview after some time.
2. Other contractors drawn with three arms.
3. Co-op feels like a low tick rate: dust clears late, belt goods jerk.
4. Finish the belt work that was planned and never built: ramp and bridge supports, belt start preview, lay a belt from either end, drop any through-building onto a belt.
5. Split the title flow into Singleplayer and Multiplayer.
6. Replace invite-code popups with a Co-op pause page. Hosts can kick or ban.
7. Vehicles drive like vehicles, with a speedometer. Big ones feel heavy, small ones nimble.
8. Sweep dust, especially from vehicles, a little more visible.
9. Overhaul red-plains whirlwinds and the other local weather looks.
10. Join and leave messages, in-game text chat, and voice chat. No censoring.

## Order of work

Fix what makes co-op unplayable first, then the factory tools the owner already asked for, then menus and talk, then vehicles and look.

| Step | Work | Why this order |
|---|---|---|
| 1 | Preview ghosts, three arms, tick feel | These showed up in the co-op session pictures |
| 2 | Belt supports, start preview, either end, drop onto a belt | Already planned; still missing from the game |
| 3 | Singleplayer / Multiplayer menus, Co-op pause page, kick and ban | Invite codes currently sit on the HUD and cover notices |
| 4 | Join and leave lines, text chat, voice chat | Needs the Co-op page and a chat key |
| 5 | Vehicle driving and speedometer | Changes movement commands and the HUD |
| 6 | Sweep dust and local weather | Look only, after the playable bugs |

Each step ends with the game loading, tests passing, and a browser check of that step. Update `CHANGELOG.md` after each step. Commit each step when it works, and only when the owner asks.

---

## 1. Buildings stuck in preview

**Seen:** `bug-images/buildings stuck in preview.png`. After some play, hoppers and other buildings stay as pale see-through ghosts. The contractor is holding a scrubber, not the hammer, so this is not a live placement ghost.

**What the code does now:** `src/render/factory.js` draws a finished building with the painted material, a `planned` building with the sky-blue ghost, and the current hammer ghost in `previewGroup`. Co-op snapshots send `planned` with each building.

**Investigate first, in a co-op world, with two browsers:**

- Whether the stuck buildings have `planned: true` in the snapshot, or are finished buildings drawn with the ghost material.
- Whether `previewGroup` still holds meshes after the hammer is put away.
- Whether a layout rebuild after walking, a storm, or another player’s edit leaves the built batch on the ghost material.
- Whether one client’s hammer ghost is leaking into the other client’s factory.

**Fix:** a finished building always uses the painted material. Putting the hammer away, leaving build mode, or walking off clears `previewGroup`. Another player’s ghost never appears on your screen. A building or belt goes down only when the hub already has the materials; unpaid plans from older saves are paid if the hub can afford them, otherwise removed.

**Done when:** in a two-browser co-op world, place hoppers, belts and a machine, put the hammer away, walk a lap of Landfall, let the other player build, and wait through an autosave. Every finished building stays solid. Repeat after a server restart.

---

## 2. Other contractors have three arms

**Seen:** `bug-images/3 arms bug.png`. Blake is drawn from behind with the suit’s two arms and a third white sleeve.

**Cause to confirm, then fix:** `src/render/crew.js` builds the other contractor from `kitFigure('contractor')`, which already has left and right arms. It then hangs `held(id)` on a hand group. `held()` uses `toolModel()`, and every first-person tool includes a glove and a half-metre sleeve (`glove()` in `src/render/models.js`). That sleeve is the third arm.

**Fix:** other contractors keep the kit body and both suit arms. The tool in their hands is the tool only: head, handle, brush, tank. No first-person glove and no first-person sleeve. Pose the kit arms onto the grip, as the current pose already tries to do. The local first-person view keeps its glove.

The same rule applies to a carried capsule or part, and to a contractor sitting in a Scuttle or Dash: the seated figure uses the kit arms, not a first-person sleeve.

**Done when:** in co-op, look at another contractor holding a toothbrush, a broom, a magnet, the hammer, and a capsule. Count two arms in every pose, including sweeping. The local first-person glove is unchanged.

---

## 3. Co-op tick feel

**Seen:** dust comes off late, and goods on belts hop instead of riding the tread.

**What the clocks are now:**

- The world ticks at 60 Hz (`LANDING.hz`).
- The server sends a beat every 3 ticks, so 20 times a second (`COOP.beatTicks`).
- Factory flow runs at 10 Hz (`FACTORY.hz`). Belt drawing advances goods with `ticks % (60/10)`, so it expects a tick count every frame.
- The colony report, including some factory fields, is held back to 4 Hz unless the layout changed (`src/sim/snapshot.js`).
- Nearby belt loads travel as `activeBelts`. The browser replaces the last report and draws from the latest `colony.ticks`.

A 20 Hz snapshot can look smooth if the browser interpolates. Today other contractors ease toward the last pose (`EASE` in `crew.js`), but belt goods and dust marks jump when a beat arrives. If the server also misses beats under load, the hop gets worse.

**Work:**

1. Measure. Log server beat interval, tick time, and snapshot bytes on a small planet with two players sweeping and a running belt. Repeat with four players. The simulation budget is still 4 ms a tick.
2. Keep 60 Hz simulation. Raise the beat toward 30 Hz if the four-player measurement stays inside the budget and the Always Free machine can send it. Put the new rate in `src/data/coop.js`.
3. Interpolate on the browser: belt goods, treads, and other contractors move with local time between beats, then catch the next beat. Do not invent dust; apply each dust change as soon as it arrives, and keep sweeping prediction on the local contractor so your own brush does not wait for the server.
4. Send nearby `activeBelts` every beat, not only when the 4 Hz colony report fires.
5. If a beat is late, keep drawing from the last known loads and ticks. Do not freeze the tread until the next packet.

**Done when:** in two-browser co-op, a Mk.1 belt with a steady load looks continuous at 60 fps, and dust under your own brush clears as you sweep. Four browsers on a small planet stay inside the simulation budget. `npm run coop-check` still passes.

---

## 4. Belt supports, start preview, either end, drop onto a belt

This is the work planned on 29 December 2026 in the belt-height session. Aiming at a ramp or bridge was fixed later that day (`CHANGELOG.md`, “Belt aim on ramps and bridges”). The four items below were not built. Junctions can already drop onto a run. A belt can already start on an output.

### 4.1 Ramp and bridge supports

Ramp and bridge posts sit on a square or rectangular frame (`src/render/factory-art.js`). Belts travel on the 1 m hex grid, so a 60° approach cuts through those posts.

Rebuild the frames so the posts sit on hex corners, outside the six belt lanes.

- A belt runs from edge midpoint to edge midpoint through the cell centre. Hex vertices sit off that path.
- Ramp posts go on the four vertices beside the climb, with the braces following those posts.
- The bridge occupies three cells. Posts go on the outer hex corners of that footprint, with the top frame following the same corners.
- Keep the current blue posts, white collars, and yellow climb marks.
- Gantry legs already follow the belt heading. This change is the ramp and bridge frames.

**Done when:** a straight climb, a 60° approach onto a ramp, and a belt crossing a bridge at 60° all clear the posts.

### 4.2 Belt start preview

The placement ring is a 0.58 m torus (`src/render/factory.js`), large next to a 1 m belt.

Before the first click, show the first metre of belt instead of that large ring.

- Draw a ghost belt piece on the aimed cell, at the chosen height, facing the output or the look direction.
- Keep a much smaller deck mark only as a fallback on empty ground.
- After the first click, keep the cyan start and gold end marks, and keep the full route ghost.
- If the first click is an input, the ghost shows the last metre entering that input.

### 4.3 Lay a belt from either end

Goods still flow from output to input. The player can click either end first.

| First click | Second click | Result |
|---|---|---|
| Output, ground, belt, ramp, or bridge | Input, ground, belt, ramp, or bridge | Same as today |
| Input | Output, ground, belt, ramp, or bridge | Swap the ends, then route from the source |
| Input | Input | Refuse: both ends take goods in |
| Output | Output | Refuse: both ends send goods out |

Clicking a kiln’s orange input currently fails with “has no output here” (`beltStart` in `src/sim/layout.js`). That click locks the destination instead.

The build note says which end is waiting, for example `This kiln takes the belt. Aim at an output, the ground, or another belt.`

Routing stays in `route()`. The UI swaps the two clicks when the first one is a sink. Co-op already sends `route`.

### 4.4 Drop any through-building onto a belt

Today only splitters, mergers, filters and priority splitters can splice into a belt (`INSERTABLE` in `src/sim/layout.js`).

Extend that splice to every building that has both an input and an output: kilns, crates, silos, hoppers, assemblers, unloaders, and the rest of that set.

Leave out buildings that cannot take a through-run:

- Output only: robot dock, dust trap, receiver
- Input only: launcher, rocket works
- No belt mouths: solar, pylon, beacon, fence, pad, ramp, bridge

Placement rules:

- Aim at a belt cell under the footprint. The building turns so its input faces upstream and its output faces downstream.
- The regions under it still need to be finished.
- A multi-ingredient machine uses the belt’s deck for that input slot. Other slots stay free.
- The incoming half of the old belt routes into the input. The outgoing half routes from an output.
- If several outputs exist, try them in dock order and keep the first one that can be routed. That stays deterministic for saves and co-op.
- Keep paid belt materials, cargo, and other decks. A failed splice leaves the factory unchanged.
- The ghost shows the building plus the two rerouted belts before the click.
- Moving a building onto a belt uses the same splice. Paste stays as it is.

No save-version bump if the result is ordinary buildings and belts.

**Tests first:** ramp and bridge clearance, reverse belt laying, and machine splice. Then `npm test`, autopilot, and `npm run coop-check`. Browser: the four checks above, desktop and a narrow window.

Update `plan/06-factory.md` and `plan/13-finish-panels-belts.md` in the same change as the belt work.

---

## 5. Title screen: Singleplayer and Multiplayer

**Now:** Play opens one screen that holds the single-player world list, New world, and Play with friends (`index.html`, `src/ui/together.js`). The owner found that janky.

**Home stays:** Play, Settings, Quit.

**Play opens a choice:**

- **Singleplayer** — saved worlds, New world, small / medium / large, creative. No account.
- **Multiplayer** — sign in or guest name, join with an invite code, create a co-op world, return to a co-op world you already belong to.

Back from either page returns to the Singleplayer / Multiplayer choice. Back from that choice returns home.

If the co-op server is missing, Multiplayer still opens and says what to start. Singleplayer still works.

Phone: both pages fit 390 × 844, buttons at least 44 px tall, sentence-case labels.

**Done when:** a new player can start a single-player world without seeing sign-in, and can reach join-with-code without scrolling past the single-player list. The world name box stays dark on white.

Update `plan/16-coop.md` Screens and play in the same change.

---

## 6. Co-op pause page, kick and ban

**Seen:** `bug-images/invite code in two different places.png` and `bug-images/invite code is overlapped by notification.png`. The invite code sits on the HUD under the colony project, again in the pause footer, and a toast can cover it. Pause currently has Display, Graphics, Sound, Controls and Help.

**HUD:** remove the invite button from the play HUD. Notices and the colony project keep the top of the screen.

**Pause menu, co-op only:** add a **Co-op** tab, in the same white card as the other settings. Single player does not show it.

The Co-op page shows:

- World name and invite code, with a Copy button.
- Who is here: display name, and Host beside the owner.
- Who is banned, on the host’s page only.
- Leave this world.

**Host tools**, world owner only:

- **Kick:** the contractor leaves now. They may join again with the invite code.
- **Ban:** the contractor leaves now and cannot join this world until the host lifts the ban.
- **Lift ban.**

A kicked or banned player sees a sentence and returns to Multiplayer. The host cannot kick or ban themselves. Guests and signed-in accounts both appear by display name; a ban is stored against the account, or against the guest name when the world allows guests.

Bans live on the co-op world save, not in the browser. Raise `PROTOCOL` when kick, ban and the crew list go on the wire. Add `kick`, `ban` and `unban` to the command list in `server/room.js`. The server rejects those commands from anyone who is not the host.

The pause menu still does not stop a co-op world.

**Done when:** two browsers share a world. The invite code is only on the Co-op page. A toast no longer covers a code, because the code is gone from the HUD. The host kicks the guest; the guest can rejoin. The host bans the guest; the guest is refused with a sentence. After a server restart the ban still holds. A guest sees the crew list and no kick or ban buttons.

---

## 7. Join, leave, text chat and voice chat

### 7.1 Join and leave

The server already sends `Name joined the crew.` and `Name left the crew.` as a one-line `notice` (`server/room.js`). That notice uses the same toast as every other message, so a survey chime or a tool warning can replace it. The joining player does not see their own join line.

Put join, leave, kick and ban in the chat log in section 7.2, for everyone in the world, including the person who just arrived. Keep a short toast as well, so a player who is not looking at chat still sees it. A later toast must not erase the chat line.

Reconnect after a drop is a join. A replaced session (`You joined from somewhere else.`) is a leave and a join.

### 7.2 Text chat

In a co-op world, **Enter** opens a chat line. Enter again sends. Escape closes the line and returns to mouse look. Single player has no chat.

- The log sits in a corner that does not cover the tank, the hotbar, the colony project, or the goal card. Last few lines stay visible for a short time, then fade. Opening chat shows the recent log.
- Each line is display name, then the text.
- Maximum length lives in `src/data/coop.js`. Empty lines are ignored.
- The server stamps the sender from the socket. A browser cannot speak as someone else.
- Chat is not written into the planet save. A player who joins late sees only lines sent after they arrive.

**No censoring.** The server does not filter, replace, or refuse a line for its wording. Length and rate limits exist only to stop a flood from filling the log. The host’s tools for a person are kick and ban, not a word list.

Phone: a Chat button opens the same line, with the on-screen keyboard.

### 7.3 Voice chat

Co-op worlds get voice between the contractors in that world. Single player has none.

- Default is push to talk. The key is bindable in Controls. Suggested default: hold `C`, which currently does nothing.
- Open mic is a setting on the Co-op page, off until the player turns it on.
- The browser asks for the microphone the first time the player uses voice. If they refuse, text chat still works and the Co-op page says the microphone is off.
- Each contractor can mute another contractor on their own screen. Mute is local.
- A speaking contractor shows a small mark by their name on the crew list and above their figure.
- Voice volume has its own slider on the Sound page, next to music.

**How it travels:** up to four players, so a mesh is enough. The game server only passes connection offers and answers. Speech goes browser to browser. Use a public STUN server. If a pair cannot connect, say so on the Co-op page and leave text chat working. Do not send voice through the 20 Hz world beat.

**No censoring.** There is no speech filter, delay-for-review, or automatic mute for what someone said. Push to talk, local mute, kick and ban are the controls.

Voice is co-op only, needs the microphone permission, and must not start in single player.

**Tests:** two clients exchange a chat line; a third client that joins later does not receive the old line; a kick writes a leave line; a banned client cannot send chat. Voice is checked by hand in two browsers: push to talk is heard, mute on one side is silent on that side only, and a refused microphone still allows text.

Raise `PROTOCOL` when chat or voice signalling is added.

**Done when:** two signed-in browsers can see join and leave lines, send text both ways, and hear push-to-talk voice. No filter is applied to either. `npm run coop-check` still passes. Single player shows no chat line and does not ask for the microphone.

---

## 8. Vehicles that drive like vehicles

**Now:** a driven vehicle uses the same `walk()` as a contractor on foot (`src/sim/commands.js`). `move` and `strafe` both slide the vehicle, so A and D strafe. There is no speedometer. Every vehicle turns as freely as a person walking.

Moon Sweepers is the feel to match: throttle and reverse, steer, no strafe. Keep Mars names, Mars gravity, and the current rule that brushes slow the vehicle in deep dust so it leaves a clean path. Shift still lifts the brushes to travel fast.

**Driving:**

- W / S, or the stick’s forward and back: throttle and reverse.
- A / D, or the stick’s left and right: steer. The vehicle turns; it does not slide sideways.
- Mouse look still looks around. The vehicle heading follows steer, not the camera.
- Reverse is slower than forward.
- Speed, acceleration, braking and turn rate live in `src/data/kit.js`, per vehicle.

| Feel | Vehicles | What the numbers do |
|---|---|---|
| Nimble | Scuttle, Dash buggy, Twin-brush quad | Reach speed quickly, turn tightly, stop quickly |
| Mid | Dune roller, Skim plow, Hover skimmer | Faster, still willing to turn |
| Heavy | Olympus hauler, Crater crab, Titan harvester | Slow to speed up, wide turns, long to stop |

The crab still walks over rocks. The skimmer still floats. The Titan still throws capsules while it drives.

Co-op: driving stays a vehicle with one driver. Steering and throttle travel in the same input message as `move` and `strafe`. On foot, A and D still strafe. In a vehicle, the server ignores strafe and reads steer.

**Speedometer:** while driving, a gauge near the tank shows speed in m/s, and the vehicle’s top speed. Reverse shows as reverse. Lifted brushes can show that the vehicle is free to use its travel speed. Hide the gauge on foot. Phone: same gauge, clear of the stick and the action buttons.

**Done when:** on foot, A and D still strafe. In a Scuttle, A and D steer and the vehicle cannot strafe. A Titan takes longer to reach speed and turns wider than a Dash. The speedometer matches the vehicle’s motion. Two co-op browsers see the same heading. Autopilot lap tests on foot still pass.

Update `plan/04-tools-and-vehicles.md` in the same change.

---

## 9. Sweep dust

**Now:** `src/render/effects.js` flicks a small pool of grains while a brush is working (`sweep.rate` 46, `sweep.size` 0.024). Vehicle sweeping uses the same flick, scaled only by brush width.

**Change:** a little more dust, especially from vehicles. Do not fill the screen.

- Hand tools: slightly more grains, a little larger, still biome-coloured, still only while dust is actually coming up.
- Vehicles: a wider, lower cloud behind the brushes, stronger on the Titan, the plow and the roller than on the Scuttle.
- Keep the pool and one draw call. Stay inside the frame-rate budget on the large planet.
- Reduced motion: keep the current quieter flick.

Numbers live in `src/data/`, not in the effect file, if they are not already there.

**Done when:** a side-by-side look at toothbrush sweeping and Titan sweeping shows more dust than today, and the Titan is clearly the dirtier of the two. 60 fps still holds on the large planet with the Titan working.

---

## 10. Local weather look

**Now:** `src/render/local-weather.js` draws every local chase as octahedron grains. Red plains add a stack of translucent cylinders for the whirl. The owner called the whirlwinds and the other red-sands dust shape bad.

Local weather stays a chase for salvage, separate from the crossing storms in `plan/02-world.md`. Gameplay numbers stay in `src/data/local-weather.js`.

**Overhaul the drawing, all five biomes, red plains first:**

| Biome | Now | Target |
|---|---|---|
| Red plains | Cylinder stack and loose grains | A real dust whirl: a twisting column, denser at the ground, thinner at the top, biome-coloured, with grit orbiting it. Readable at a glance from 20 m |
| Rust fields | Flat ribbons | A low iron-sand squall that follows the magnetic streaks |
| Basalt flats | Crooked filaments | A dark grit cloud with short static sparks, not a purple scribble |
| Glass dunes | Stretched grains | A wind of bright shards, still clearly glass |
| Frost caps | Rising grains | A frost plume from a vent, white and pale blue |

Rules:

- Keep the Stage 1 look: Mars colours, no cartoon outlines, no new engine.
- The whirl must read as a whirl from the ground and from a vehicle.
- Catching still shrinks the effect as `swept` rises.
- Reduced motion: a still column or cloud, no spin.
- Draw range stays about 95 m. Stay inside the frame-rate budget.

Crossing-storm haze on the sky can stay unless a red-plains storm still looks like the same bad effect after the whirl is rebuilt. If it does, rebuild that haze in the same pass.

**Done when:** pictures of a red-plains whirl, from 8 m and from 25 m, look like a dust devil rather than stacked tubes. The other four weathers are distinct from each other and from the whirl. Catching one still pays salvage. Large-planet frame rate still passes.

---

## Saves, protocol and co-op rules

- Belt splices and vehicle driving numbers do not need a save bump if the save still holds ordinary buildings, belts and vehicles.
- Kick, ban, chat and voice signalling need a `PROTOCOL` bump.
- Bans belong on the co-op world record on the server.
- Chat and voice are not saved.
- Vehicle heading, speed and steer belong on the vehicle.
- Single player never opens chat, never asks for the microphone, and never shows the Co-op tab.

## Tests and checks

After each step, as it applies:

- `npm test`
- Desktop autopilot on all three planets
- `npm run coop-check` after simulation, snapshot, server, `src/net/`, chat, kick or ban
- Browser: the Done when lines for that step, desktop and 390 × 844
- Large-planet frame rate after dust or weather drawing changes

## Done when the whole pass is done

- The four `bug-images/` pictures no longer match the game.
- Belts clear ramp and bridge posts, show a first-metre preview, can be laid from either end, and accept a through-building dropped onto a run.
- Home lists Play, New world, Multiplayer, Settings and Quit. Plan 21 replaced the Singleplayer / Multiplayer hop.
- Co-op invite, crew, kick and ban live on the pause Co-op page.
- Join and leave appear in chat. Text and voice work. Nothing is censored.
- Vehicles steer, show a speedometer, and heavy ones feel heavy.
- Sweep dust is a little stronger, weather in the red plains reads as weather.
- Single player still needs no account. Existing saves still load. `CHANGELOG.md` records what was tested.

## Defaults unless the owner says otherwise

- Belt splice outputs: first routable output, in dock order.
- Belt splice set: buildings with both an input and an output.
- Moving a building onto a belt: same splice as placing.
- Chat key: Enter. Voice: hold C, push to talk.
- Ban list: host only, stored on the world.
- No word filter and no speech filter.
