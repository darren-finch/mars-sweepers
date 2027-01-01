# 25. BCI on Mars: the lore pass

Owner request, 30 December 2026, consolidated the same day, then revised so the Earth rocket flies. Revised again the same day: plan 25 is also a feel pass, so the owner can judge gameplay before the production model pass. Revised again: plan 25 includes building on dust, and dust starts immediately outside the Landfall hub. This is the next build. It rewrites the story to BCI, adds the opening and Ledger, keeps every current Mars system playable, flies the Earth rocket home, plays Super Senior Janitor, lets buildings stand on dust, and makes the current look, weather, vehicles, biomes and jump jets feel as good as they can without plan 23.

Read `plan/01-lore.md` and `plan/future/26-long-game.md` with this file. Later worlds and Steam are `plan/24-solar-system-steam.md`. That file is not a second lore pass.

Do not start Babylon.js, the AI models pass, or the full balance pass as part of this work. Those are parked.

**Built on 30 December 2026.** What was tested and what is left over is in `CHANGELOG.md`.

## Prompt for the implementing agent

**Owner decision, 30 December 2026: redo every model.** Rebuild all models by hand in the low-poly look of `plan/style-refs/plan-25/`, with deliberate facets, separate materials, lamps and worn paint, to a standard that could ship. Only the lost-property finds keep their shapes. Keep every footprint, port and collision size, so existing factories still fit. Where this file says to keep today's models as the base, this decision wins.

Make the cinematics, animations, and existing art feel as good as possible. Do not start the plan 23 production model pass. The owner needs to judge how gameplay feels after this pass, with today’s models still the base, and with the feel already there.

Stay on three.js. Keep the Stage 1 look: Mars light, cream, rust, ink, blue, current materials. Enrich what is already in the game. Do not replace those models with simpler stand-ins, and do not swap in a new production mesh set.

Open every picture in `plan/style-refs/plan-25/` before changing models, weather, jump jets, or cinematics. Those pictures are the brief.

Work these feel items in this pass:

- Cinematics, camera, and animation, so the opening and the Super Senior Janitor scene play cleanly.
- Storms and whirlwinds. They still look bad. Rebuild the look from `plan/style-refs/plan-25/weather/weather-sheet.jpg`. If the result still looks wrong, stop and ask the owner before guessing again.
- Shading, and interesting emissive lights on certain models: lamps, ports, tools, vehicles, Ledger, the rocket, Landfall.
- Vehicles. Add a few more interesting bits to the current models.
- Biome rocks and landmarks, so each biome reads as a place.
- Jump jets, which the owner also calls the jetpack. Controls must feel good. The player must be able to go pretty high. **H** hovers.
- Building on dust. A new world has dust immediately outside the Landfall hub. The old clean plaza goes away. Buildings may stand on dusty ground. Placing a building clears the dust under it.
- Dust never sits under a collidable obstacle. It piles around rocks, including small ones, and can sit at differing heights so buried finds stay hidden until the dust above them is cleared.
- Region survey lines show only while scanning. Scan is a toggle. Keep scan on G: press once to turn it on, press again to turn it off.

Ledger talks through a type-in dialogue box for now. Do not spend this pass on voice acting. Plan 27 later adds a second cinematic animation pass, gibberish speech for the player and the boss, and a short Ledger chirp.

Detail is in **Feel pass** below.

## What this pass is for

The owner wants a full playthrough of today’s Mars systems: cleaning, tools, vehicles, factory, robots, power, colonies, achievements, co-op. The story around that playthrough becomes BCI. The old ending, waking colonists on Founding Day, becomes Super Senior Janitor.

Mars is still the only world. Venus, freight, and the other planets come later, in stages.

After the opening, a player who skips every later log should still know:

1. You are a BCI janitor who asked for a promotion.
2. The boss sent you to Mars.
3. The job is the whole planet, not one colony pad.
4. Ledger is your BCI assistant.

## Parked on purpose

| Work | Status | Why |
|---|---|---|
| Stage 10, Babylon.js | Parked. We do not know if we will do this | The current three.js renderer already meets the budgets |
| Plan 23, AI models | Parked, still planned | Model generation will be expensive. This pass keeps today’s models and makes them feel as good as they can |
| Stage 9, full balance | Parked. Likely one of the last jobs | Tune numbers after the story, the rocket, and later worlds settle |
| Other planets, freight, Steam | Later. Plan 24 | Finish Mars first so the owner can play every current system |
| Mars postgame, CEO | Later. Plan 26 | This pass keeps campaign storm rules. Storm and whirlwind look is rebuilt. After Super Senior Janitor the player is back on Mars |

OCI hosting of the co-op server and the web app is the owner’s next job after this Mars lore pass. It is not part of this plan.

## What changes in play

| Stays | Changes |
|---|---|
| Three planet sizes, regions, dust, biomes, Landfall depot | Story, title line, memos, survey logs, biome rocks and landmarks. Dust starts immediately outside the hub. Buildings may stand on dust |
| Colony levels Landing through Frostline | Founding Day is removed |
| Mk.1 to Mk.5 tools, vehicles, robots, machines | Earth rocket can be built after Frostline |
| Glass sand and deep frost, farmable with Mars kit | Earth rocket flies home after Mars is clean |
| 100 achievements, with story names rewritten | Super Senior Janitor credits for the Mars posting |
| Today’s models as the base, recorded sounds, co-op rules | Ledger has a body and a type-in dialogue box. Feel pass on look, weather, vehicles, biomes, jump jets |
| No money in the HUD, shop, or saves | $15 an hour is spoken in the opening. $20 an hour is spoken in the Super Senior Janitor scene |

Glassworks and Frostline stay on the main path. The Earth rocket unlocks after Frostline. Halo satellites and the Vault rocket works stay their own Frostline job.

The opening drop ship and the Frostline Earth rocket are two ships. The drop ship leaves you on Mars. The Earth rocket is the ride home, built later.

## The opening cinematic

Play it once, the first time the host or a single-player contractor enters a new Contract world. Continue, later sessions, and every Creative world skip it. Escape or a Skip button ends it. `prefers-reduced-motion` gets a short stills-and-captions version, with the same facts.

Target length: about 90 to 150 seconds. Longer than that, and players will skip the story.

The cinematic is pictures and sound. It does not run the factory, spend resources, or change the save except for a “seen the opening” flag on that player.

Build it **in the game engine**, with today’s contractor, today’s Landfall, and today’s rocket look. Enrich those models, the lighting, and the animation as far as the current art direction allows. Do not wait for the AI models pass. A cinematic that looks like a different game will feel like a trailer for something else. Make the shots, cuts, and motion feel as good as this look can. Follow the storyboards in `plan/style-refs/plan-25/storyboards/`.

**Every shot is first person.** The camera is the player's own eyes, from the first frame to the moment they get control. Show the player's hands, never their face or their body from outside. The only time the player sees their own shape is as a shadow.

**No space suit on Earth.** At BCI the player wears a blue work shirt and yellow rubber gloves. They still wear them at liftoff. The suit goes on in the rocket, after Earth is behind them. The boss's office at the end uses the work clothes again.

### Act 1. BCI headquarters on Earth

Open in a room at BCI headquarters. You are sweeping it. The room is ordinary office dust, not Mars dust.

The boss is a tired middle manager: balding, moustache, square glasses, short white sleeves, a rust tie and a BCI badge. See `plan/style-refs/plan-25/models/boss.jpg`.

Your boss comes in and asks you to clean another huge room in the BCI complex.

You say you are tired of sweeping for $15 an hour, and you want a promotion.

The boss says no. It is not in the budget right now.

You plead. You ask what it would take to get a promotion.

The boss pauses, thinks, then says:

> Actually there might be something you could do. But first you have to go to Mars.

Hold on that line. Then cut.

### Act 2. Leaving Earth

A rocket lifts off Earth and climbs toward space. Fade to black.

This is a staged shot, seen from your seat through the round window. It is not a flight the player steers.

### Act 3. Landing at Landfall

The rocket lands beside Landfall, the starting colony. You walk down the exit ramp.

Ledger follows you down behind you. You do not notice him. The player can: his shadow is next to yours.

Unexpectedly, the rocket zooms back to Earth.

You watch it go. Your thoughts turn confused. You turn around and see Ledger.

You ask:

> Who are you??

Ledger introduces himself as your friendly assistant from BCI, here to help you clean the planet of Mars.

Bewildered, you say you thought you were cleaning the site for one colony.

Ledger:

> Yes that's correct! You weren't aware the colony blueprints cover the entire planet?

You:

> Um... no.

Ledger:

> Well that sucks almost as much as your career choice my friend! Guess we better get started!

Then you gain control. The toothbrush is already in the kit. The first HUD goal is a sentence a person would say: **Sweep the dust outside Landfall.**

### What the cinematic must not do

- Do not start play on Earth. Control begins at Landfall.
- Do not explain biomes, Mk tiers, or the factory. Those can wait.
- Do not make the rocket flight playable.
- Do not wake colonists, mention Clause 14, or play Founding Day.

## Co-op opening

The host of the world, and every single-player contractor, sees the full opening the first time they enter a new Contract world.

A player who is **not** the host does not see Earth, the boss, or the rocket. That player spawns at Landfall. Ledger welcomes them to the host’s janitor crew and says the boss needs a lot of help: the host is a really slow janitor, probably better suited for management.

Creative co-op worlds skip both openings, the same as Creative single player. The world does not pause. Other players keep playing.

From then on, shared advancements and shared achievements show Ledger’s type-in line for everyone in the world at the same time. Personal achievements stay with the contractor who earned them; Ledger may still mention them.

## Ledger

### Who he is

Ledger is a BCI assistant robot, not a hidden computer. He has a body, a face the player can read, and a dialogue box that types his lines.

He is relentlessly helpful. He low-key insults the contractor about half the time, then gives the useful fact. He treats lateness, storms and a silent promotion as schedule problems. He is proud of forms. He is worse at comfort than he thinks.

Suggested look, matching today’s depot:

- About 1.4 m tall, so he reads as a machine beside a 1.8 m contractor
- White body, rust trim, one blue status lamp
- A simple face: two lamps or a small screen, enough to glance, blink and look unimpressed
- A wheeled or hovering base, so he can turn toward the player
- A charging dock in the Landfall hall, which is where he is when the player is away

He follows the player down the ramp in the opening. After that he stays at Landfall. Co-op already has other contractors in the world. Ledger is furniture with opinions, and a radio.

### How he talks

For this pass, Ledger talks by typing into a dialogue box. Each line appears letter by letter, or word by word, fast enough to read without waiting. A click, tap, or the usual skip key finishes the line at once. The current memo card can stay as that box, restyled if needed so it reads as Ledger speaking.

In the hall, the box is his. Outside, the same box is the suit radio. Goals, storms, finished regions, advancements, achievements and the tutorial all use that channel.

He still writes memos. The records screen still lists them. The dialogue box does not replace the archive.

Voice acting waits. Keep every line id stable, so a later voice pass is a swap. Do not add a Voice slider until that later pass. Plan 27 adds gibberish speech for people and a short Ledger chirp. That is not recorded voice acting.

### Writing rules

- Short sentences. He is speaking, not filing a novel.
- One joke, often at your expense, then the useful fact.
- Never hide the objective. After the opening, a player should still know: clean the planet.
- Co-op lines use “you” for the local contractor. Ledger may notice the others. He does not give four briefings at once.
- Insults stay about the job, the wage, the broom, or the career. They never punch at a real person, a real company, or the player’s body.

Sample lines, for tone only:

> Welcome to the host’s janitor crew. Your boss needs a lot of help. He’s a really slow janitor. Probably better suited for management.

> Plot one is clean. Only the rest of the planet to go. I believe in you. On paper.

> The Earth rocket is a Frostline form. Clean the planet, then go home and collect that promotion. I have packed your broom.

### Talking to Ledger

Look at him in the hall and use the usual interact key. He types one funny line. The line can change with the hour, the weather, or how much of the planet is clean. It does not start a lecture.

The same interaction also offers **Hear the briefing**. That option pulls the opening facts up again: the $15 wage, the refused promotion, Mars, and the whole-planet blueprints. It is a short replay in the same type-in box, and it can be closed. It does not replay the rocket cinematic.

Creative worlds still have Ledger in the hall. He can joke, and Hear the briefing still works.

## Dialogue, not voice, for this pass

Ledger types his lines. The player and the boss do the same in the opening and in Super Senior Janitor. A player with sound off still gets the whole story, because the story is the text.

Write the line list first, in `src/data/`, with a stable id for every line. Opening, landing, co-op welcome, first goal, first region, first storm, colony levels, Earth rocket ready, takeoff, Super Senior Janitor, Hear the briefing. Later, add milestone lines in batches. A postgame mining line can be written now, even if that scene ships later.

The story is voiced since 31 December 2026: see `src/data/voice.js`. A later pass may voice Ledger. ElevenLabs was the earlier plan for that. The owner may also record him. Keep the ids stable. Do not generate voice clips in this pass. Plan 27 later adds gibberish speech for people and a short Ledger chirp. That still is not recorded voice acting.

The Sonniss bundle must not go through any AI voice or AI audio tool. Its licence forbids that.

## After the opening

| When | What the player should learn |
|---|---|
| First step outside | Dust surrounds the hub. The depot floor is the only clean ground. Everything else is the job. |
| First finished region | The plot is clean. Toggle scan with G to see the survey lines. Ledger is counting the whole planet. |
| First storm | Mars is trying to bury the site again. During the campaign, finished ground stays clean. |
| Quarry | Westgate and Mk.3 tools. The Earth rocket is still later. |
| Westgate, Eastreach, the Vault | These are BCI survey ruins and extra hubs. |
| Frostline | The Earth rocket can be built. It is the ride home. |
| Rocket built | Ready at Landfall. It flies home when Mars is clean. |
| Every region clean | The Earth rocket flies home for Super Senior Janitor. |
| Back on Mars | The posting credits have rolled. Huge storms and mining blueprints wait for the postgame pass. |

Rewrite the early memos so they speak this story. Keep the jokes. Drop Red Planet Sanitation, Clause 14, the silent Earth, and the occupancy certificate.

The title screen should say the job in one sentence after this plan is built. Something like: **BCI sent you to Mars. The blueprints cover the whole planet.**

## The Earth rocket

Halo satellites stay a Frostline job at the Vault rocket works. That building still makes satellites. It is not the ride home.

The **Earth rocket** is a separate build:

- It unlocks at **Frostline**, after Mk.5 tools exist.
- Its costs may use any Mars goods, including glass, circuits, frost products, and salvage. It does not need a Halo satellite.
- It stands at **Landfall**, on a pad the player can walk to. It does not need the Vault.
- Building it is an advancement, with a Ledger type-in line and a visible rocket on the pad.
- When Mars is clean, using the rocket flies the contractor home for Super Senior Janitor.
- First-pass costs live in `src/data/` when this is built. They must obey the budget rule.

This rocket never becomes the Venus ship. The Venus rocket is a later build, with new resources.

After Frostline, the colony project bar tracks planet cleanliness, then the rocket if it is not built yet. It does not track Founding Day.

From 90% finished, remaining dirty regions still glow. Spotless still means every region is finished. When the planet is clean and the rocket is built, Ledger types that the ride home is ready.

## Super Senior Janitor

This scene is part of this pass.

For the host, or for single player:

1. Blast off a clean Mars on the Earth rocket and return to Earth.
2. Cut to the boss’s office at BCI headquarters.
3. The boss congratulates you and hands you a new name tag. It shows the player’s name, **Player** for now, and the line **Super Senior Janitor**.
4. The boss says the new position comes with a huge raise: **$20 an hour** instead of $15.
5. You look at the boss for a long moment and say this is a little less than you were hoping for.
6. You pause, then say that while you are tired, you would not mind doing more to get a bigger raise.
7. The boss says this is already a big upgrade, but there might be something for you. You are going back to Mars.
8. Credits roll for the Mars posting. The player returns to Mars. The save stays open. Until the postgame pass, campaign storm rules stay. The huge-storms line ships with that later pass.

Co-op guests do not get the office scene as if they were the host. They stay crew. The host’s scene can still play for the world; guests see a crew beat and the same credits.

The raise is spoken. It is not a currency. There is still no shop price in dollars, and still no sell option.

## CEO ending, later

This is the true ending. It waits until the full solar-system release exists and every required world has been held for the hold window in `plan/future/26-long-game.md`.

Reuse the Earth office. The name tag says **CEO**. The boss is pleased. Stakeholders already want more. Credits roll. The save stays open, and export quotas can begin.

Keep this scene short. Story after Super Senior Janitor is a few promotion beats and this ending.

Co-op guests stay crew. The host’s CEO scene can play for the world; guests see a crew beat and the same credits.

A later Universe Cleaner sequel can wait. Do not build that sequel now.

## How to make the pictures and sound good

Today’s look stays: Mars light, current models, the contractor, Landfall. The Earth office is a small cinematic set in the same style: cream walls, a rust stripe, desks with old monitors, city windows at sunset, posters, a sign that counts the days since the last promotion, and the blue Annex B doors. Match `models/earth-office.jpg` and `models/boss-office.jpg` in `plan/style-refs/plan-25/`.

### Recommended path

1. Block every shot in the engine with current models, from the player's eyes.
2. Prove skip, reduced motion, Creative skip, host opening, and guest welcome.
3. Add the type-in dialogue box for Ledger, the player, and the boss.
4. Enrich the office, the rocket, the ramp, Ledger’s body, lighting, and animation until the blocked version feels like a scene.

AI video and AI character tools are a poor fit for shipped pictures. Faces drift, suits change between shots, and a public game would have to disclose that. They can make mood boards.

### Ledger’s body

Make him in the depot palette, with a few moving parts: head turn, lamp blink, a small arm or antenna, wheels or a hover bob. Give the status lamp a real emissive glow. He needs to walk down the ramp, look at the player, and look away when he is pleased with his own joke.

Put him in the hall for ordinary play, on his dock when the player is outside. The dialogue box still carries the goals.

### Camera and edit

The shot list is the storyboard set in `plan/style-refs/plan-25/storyboards/`. Each frame gives the line, the action, the camera and a first-pass length. The opening adds up to about two minutes. Lines marked as draft on the sheets are suggestions the owner has not approved. Hold each picture long enough to read. Cut on action: the boss turning, the rocket leaving, the player turning around. Animate the contractor, the boss, Ledger, and the rocket so the cuts feel intentional.

Skip and reduced motion are part of the edit, not a later patch.

### Sound mix

The opening needs its own short mix: office room tone, sweeping, footsteps, the rocket, Mars wind. Dialogue is the type-in box. Load the opening sounds only when a new world starts.

## Achievements

Keep 100 achievements, limited to Mars. Rewrite only the story ones.

| # | Old | New |
|---|---|---|
| 89 | Founding Day: wake the colonists | **Ride Home**: build the Earth rocket |
| 96 | Dear Diary: first audio log | First survey log |
| 97 | The Full Story: all 24 audio logs | All 24 survey logs |

Spotless, Vault Online, Frostline Crossed and the rest stay. Creative worlds still earn nothing.

## Saves, co-op, and Creative

- Existing saves still load.
- A save that already saw Founding Day keeps playing. Do not replay that cinematic. Swap the records text to the BCI story.
- A new Contract world plays the new opening.
- The “seen opening” flag belongs to the player, not the colony.
- The host flag belongs to the world.
- If the save version must rise, add a migration and a test.
- Raise `PROTOCOL` only if an old page would misread the new save or snapshot.
- Co-op: keep `npm run coop-check` passing.
- Existing saves still load. A contractor already on Mars does not get the Earth cinematic forced on Continue. Ledger’s new lines and the Earth rocket still apply. A save that already finished every region can fly home once the rocket is built.
- Creative skips the intro. Ledger is still in the hall.
- A new world starts with dust immediately outside the Landfall hub. The depot floor stays walkable.
- An existing save keeps regions that are already finished, including the old clean plaza. Buildings already standing stay. Dust under those buildings is cleared on load. New placements may stand on dust.

## Art and sound

Use the art style the game has today. Do not start plan 23. Enrich the contractor, Ledger, the Earth office, the rocket, the Landfall ramp, vehicles, biome scenery, lighting, storms and whirlwinds as far as the current look allows. The feel pass below is part of this work.

Recorded Stage 4B sounds stay. Ledger talks in the type-in box. Do not run Sonniss files through an AI audio tool.

## Feel pass

The owner wants to judge gameplay after plan 25 without waiting for production-ready assets. Primitive models are allowed. A dull, muddy, or broken feel is not.

Stay inside the current art direction. Add compatible detail. Keep performance budgets. Put new tunable numbers in `src/data/`.

### Cinematics and animation

The opening, the guest welcome, the Earth flight, and Super Senior Janitor must feel staged: readable cameras, timed cuts, and motion that matches the beat. Block first, then enrich. Skip, reduced motion, and Creative skip stay required. Plan 27 is the second animation pass: more idle life, talking beats, and follow-through.

### Storms and whirlwinds

Crossing storms and local weather still look weak. Plan 20 already asked for a real dust devil and distinct biome weathers. That look is still not good enough.

Rebuild:

- Crossing storms: a readable Mars storm, not a flat haze. The player should feel the weather arrive, sit in it, and leave it.
- Red-plains whirlwinds: a twisting dust devil, denser at the ground, thinner at the top, readable from the ground and from a vehicle. Plan 27 later scatters the square whirl grit so the cloud no longer looks like a neat spiral.
- The other four local weathers: distinct from each other and from the whirl.

Use `plan/style-refs/plan-25/weather/weather-sheet.jpg` while rebuilding. Real dust-devil photos can help the motion. If the result still looks bad, stop and ask the owner. Do not keep guessing.

Catching local weather still pays salvage. Reduced motion gets a still column or cloud. Stay inside the frame-rate budget.

Campaign storm **rules** stay: finished ground stays clean. Huge restaining storms still wait for the postgame pass.

### Lighting and shading

Make the shading look good on the current models. Add interesting emissive lights where they help the player read a machine: status lamps, belt ports, tool heads, vehicle lights, Ledger’s lamp, the rocket, Landfall windows and depot kit. Keep the Mars palette. Do not turn the planet into a neon set.

Night, storms, and the Earth office should still read. Stay on three.js.

### Vehicles

Today’s vehicles are rough. Keep each silhouette and role. Add a few more interesting bits: lamps, intakes, brushes, panels, wear, a clearer driver seat. A side-by-side look should show more character than today, still in the current style. Do not start the plan 23 vehicle rebuild.

### Biomes

Each biome needs more interesting rocks and landmarks, still generated from the seeded world. Red plains, rust fields, basalt flats, glass dunes and frost caps should be easy to tell apart at a glance. Dust piles around rocks, including small ones, and never sits under a collidable obstacle. Do not add a new engine or a new planet.

### Jump jets

The owner calls this the jetpack. Today it is a short boosted leap: hold Jump, fly about 40 m forward, and stay low. That does not feel good, and it does not go high enough.

In this pass:

- Jump jets must feel responsive on desktop and on a phone.
- Hold Jump to climb. Steer in the air with the usual move keys.
- The player can go pretty high: first-pass default about 20 m at Foundry, higher with Jump jets research. Put the height, climb speed, and fuel in `src/data/`.
- **H** toggles hover. While hovering, altitude holds, and the player can still move. Press H again to leave hover. H is rebindable, like the other action keys. A phone needs an on-screen hover control.
- Ground pound still works from the air. Hover must not steal Ctrl.
- Before changing HUD hints, open every HUD URL in `plan/archive/12-capsule-controls-hud.md` and `plan/archive/13-finish-panels-belts.md`.
- Co-op must see the same climb and hover. Raise `PROTOCOL` if an old page would misread the new motion.

Jump jets stay a Foundry suit module.

## Building on dust

This ships in plan 25. Detail is also in `plan/future/26-long-game.md`. Question 61 is answered yes.

- A new world has dust immediately outside the Landfall hub. The old 37-region clean plaza goes away. The depot floor stays walkable.
- The build hammer may place a building on dusty regions, if the footprint is clear of blocking props, other buildings, and colony ruins that have not risen.
- Placing a building clears the dust under its footprint and sends that dust to the hub. The player never has to sweep under a building. Placing a building does not by itself finish a region or pay salvage.
- Belts, gantries, pylons and towers keep their current freedom to cross dusty ground. Dust under them stays until swept.
- Finished regions still matter: salvage, campaign Spotless, and the survey lines that appear while scanning.
- The ghost preview no longer asks the player to finish the ground first. Green means the footprint is clear. Red means blocked.
- Existing saves keep already-finished ground, including the old plaza. New placements on those saves may stand on dust. Dust already under a standing building is cleared on load.
- Medium rocks, 0.6 m and up, stop people on foot. They can be jumped, and vehicles roll over them.
- Dust never sits under a collidable obstacle. It piles around rocks, including small ones. Detail is in `plan/02-world.md`.
- If the save version must rise, add a migration and a test. Co-op must see the same dusty Landfall and the same placement rule.

## Order of work

Build in small steps. The game must load after every step.

| Step | Work |
|---|---|
| 1 | Rewrite memos, logs, title line, achievement 89, 96 and 97, and every Founding Day string |
| 2 | Remove the Founding Day trigger. Spotless still finishes every region. Super Senior Janitor replaces Founding Day credits |
| 3 | Add the Earth rocket advancement after Frostline, Landfall pad, Mars-good costs, and the flight home. Building on dust. New worlds start with dust immediately outside the hub. Placing a building clears the dust under it. Dust piles around rocks and never sits under collidable obstacles |
| 4 | Put Ledger in the Landfall hall. Type-in dialogue. Interact for a funny line. Hear the briefing |
| 5 | Block the host opening and the guest welcome in the engine. Skip, reduced motion, Creative skip |
| 6 | Type-in dialogue for opening, goals, milestones, and Hear the briefing. Shared lines show for every co-op player at once |
| 7 | Feel pass: shading, emissive lights, vehicle bits, biome rocks and landmarks |
| 8 | Rebuild storms and whirlwinds. Ask the owner for reference photos if the first rebuild still looks bad |
| 9 | Jump jets: climb high, steer in the air, hover with H, phone control. Survey lines show only while scan is toggled on with G |
| 10 | Block the Earth flight and the Super Senior Janitor office. Enrich cameras, animation, and the office set. Skip, reduced motion, Creative skip |
| 11 | Play a new small world from the first frame through Frostline, the rocket, and Super Senior Janitor, on desktop and a phone, with sound on and off. Check storms, whirlwinds, lighting, vehicles, biomes, jump jets, and dust immediately outside the hub. Place a building on dusty ground. Run tests, autopilot, and `npm run coop-check` |

Each step ends with a new world still loading, and an old save still opening.

## Code, when this is built

Likely places, not a full list:

- `plan/01-lore.md`, `src/data/memos.js`, `src/data/achievements.js`, title line
- `src/sim/bases.js`, `src/ui/founding.js`, `src/render/ending.js`
- New opening and rocket data in `src/data/`
- `src/render/` for Ledger, the office set, the rocket pad
- `src/ui/memo-card.js` for the type-in dialogue box
- `src/render/local-weather.js`, storm drawing, scenery, models, lighting
- Jump jets in `src/sim/commands.js`, `src/data/kit.js`, `src/data/interface.js`, `src/ui/controls.js`
- Landfall start dust, building placement, and the build ghost in `src/world/`, `src/sim/`, and the hammer preview
- Per-player opening flag, host flag, rocket-built flag, with a migration if needed
- `server/room.js` and `src/sim/snapshot.js` if co-op must see Ledger lines, the rocket, hover, dusty Landfall, or buildings on dust

No Stage 9 retune in this pass. Keep the budget rule test passing if rocket costs are added.

## Done when

- A new host or single-player contractor who watches the opening can say they are a BCI janitor, they asked for a promotion, the boss sent them to Mars, the job is the whole planet, and Ledger is their assistant.
- A co-op guest skips Earth, spawns at Landfall, and sees Ledger type a welcome to the host’s crew.
- Ledger is a robot at Landfall. His lines type into a dialogue box in the hall and on the suit radio in the field. Sound off still tells the whole story.
- Shared advancements and achievements show Ledger’s line for everyone in a co-op world at the same time.
- Founding Day, Clause 14, Red Planet Sanitation and the bill from Earth are gone from a new game.
- The Earth rocket can be built after Frostline. When Mars is clean, it flies home.
- Glassworks, Frostline, Mk.4 and Mk.5 are still playable with Mars kit.
- Super Senior Janitor plays on Earth. The player returns to Mars. The save stays open. Huge storms wait for the postgame pass.
- Skip, reduced motion, sound off, desktop, phone, Creative skip, and Continue all work: Escape or Skip ends the opening; reduced motion gets stills and captions; Creative skips the intro; Continue does not force the cinematic.
- Existing saves still load. Tests, autopilot, and co-op check pass. The game still runs on all three planet sizes.
- Today’s models are still the base. Cinematics, animation, shading, emissive lights, vehicles, biome rocks, storms and whirlwinds feel clearly better than before this pass. Babylon.js and the AI models pass have not started.
- Jump jets climb high, steer in the air, and hover with H, on desktop and on a phone. Ground pound still works from the air.
- A new world has dust immediately outside the Landfall hub. The depot floor stays walkable. A building can be placed on dusty ground. Placing it clears the dust under it and sends that dust to the hub.
- Dust never sits under a collidable obstacle. Dust piles around rocks, including small ones. Deep banks can hide a buried find until the dust above it is cleared.
- Region survey lines stay hidden until the player toggles scan on with G. Pressing G again turns scan off and hides the lines. Scanning still shows biome and remaining dust. The phone scan button also toggles.

## Locked decisions

| Choice | Decision |
|---|---|
| Next build | One Mars lore and feel pass: BCI story, opening, Ledger, Earth rocket, Super Senior Janitor, current look made to feel good, building on dust |
| Company | Big Capitalist Incorporation, BCI |
| Wage | $15 an hour, spoken in the opening. Not a play currency |
| Opening | Earth office, refused promotion, rocket, Landfall, rocket leaves, meet Ledger |
| Cinematic camera | First person in every scene. No shot shows the player from outside |
| Clothes | Work shirt and yellow rubber gloves on Earth. The suit goes on in the rocket |
| Two rockets | Opening drop ship leaves you on Mars. Frostline Earth rocket is the ride home |
| Ledger | Assistant with a type-in dialogue box for this pass. Helpful. Insults you about half the time. Voice waits |
| Co-op guest | No Earth cinematic. Spawn at Landfall. Crew welcome |
| Shared milestones | Ledger’s line shows for everyone at once |
| Art | Today’s models, enriched for feel. No plan 23 production pass |
| Weather look | Rebuild storms and whirlwinds. Ask for reference photos if the first rebuild still looks bad |
| Jump jets | Climb high, steer in the air, hover with H |
| Building on dust | Ships in this pass. Dust starts immediately outside the Landfall hub. Buildings may stand on dusty ground. Placing a building clears the dust under it |
| Dust around obstacles | Dust never sits under a collidable obstacle. It piles around rocks, including small ones, and can hide buried finds |
| Survey lines | Hidden until scan. Scan is a toggle on G |
| Rocket | Earth rocket, buildable after Frostline, Landfall pad. Flies home when Mars is clean |
| Mk.4 and Mk.5 | Stay on Mars. On the road to the rocket |
| Ending | Super Senior Janitor in this pass. CEO waits until the solar-system release |
| Player name on the later name tag | **Player**, until the owner picks otherwise. Later titles: Super Senior Janitor, then CEO |
| Parked | Babylon.js, AI models, full balance |

## Still open

None for this pass. Title of the game, Steam client, and the later world list stay in plan 24. Long-game questions 62 to 69 stay in plan 11. Question 61 is answered: plan 25 includes building on dust and a dusty Landfall.
