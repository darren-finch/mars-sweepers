# 26. Long game: Mars release, postgame, CEO later

Owner request, 30 December 2026, revised the same day. The first release is the Mars campaign plus a long Mars postgame. CEO waits until the full solar-system release.

This file lives in `plan/future/` because it is a later release, not current work. Keep it updated as the game progresses. The live build order is in `plan/10-stages.md`.

Read `plan/01-lore.md`, `plan/03-progression.md`, `plan/25-bci-mars.md` and `plan/24-solar-system-steam.md` with this file.

Do not build postgame storms, dust pits, the skin shop, or CEO during plan 25 unless the owner asks. Plan 25 is the BCI story and feel pass, including the Earth flight and Super Senior Janitor. Campaign storm rules stay. The look of storms and whirlwinds is rebuilt in that pass. Wildlife stays a later update. Detail is in plan 30.

## What kind of game this is

The first release is a complete Mars game:

- Campaign: clean Mars, fly home, become Super Senior Janitor.
- Postgame: huge storms restain the planet. Keep Mars clean enough, for long enough, to earn the postgame suit.
- Sandbox: stay and megabase after that. Infinite research and infinite throughput achievements keep going on Mars alone.

Later planet releases, free updates or DLC, each add a unique campaign, landscape, sites, tools, and factory parts. CEO is the true ending of the full solar-system game. A Mars-only save cannot earn CEO.

Story stays cheap. After the Mars office scene, the postgame is mostly play. Ledger and a few boss lines carry it.

## Finishes

| Finish | Release | What the player gets |
|---|---|---|
| Mars campaign | First release | Earth rocket, office, **Super Senior Janitor**, $20 joke, posting credits. Sent back to Mars |
| Mars postgame | First release | Hold achievement and the **Overtime Issue** suit for that map |
| Mars sandbox | First release | Infinite research and infinite throughput achievements. Play can continue forever |
| Planet campaigns | Later releases | Each world’s own finish. Saves carry forward. Mars progress stays |
| CEO, the true ending | Full solar-system release | Hold every required world. Earth office, **CEO**. Save stays open |
| Infinite, later | After CEO | Export quotas can join the same sandbox |

Creative worlds skip story finishes and earn no promotions or postgame suits.

## Pacing targets

Today’s Mars campaign length stays. Stage 9 still tunes the numbers. A very efficient factory should beat a target by up to about 40%.

| Goal | Small | Medium | Large |
|---|---|---|---|
| Mars campaign, Super Senior Janitor | about 10 h | about 35 h | about 75 h |
| Mars postgame hold | 50+ h | 100+ h | 200+ h |
| CEO, later | about 150 h | about 300 h | about 1,000 h |
| Infinite sandbox | no end | no end | no end |

The postgame hours are factory hours: pits, miners, robots, fences, power, and recovery. The hold exam itself is short. See below.

### No-grind, split by phase

During the Mars campaign the old rule stays: the next unlock is never more than 10, 15 or 20 minutes away on small, medium or large.

During the Mars postgame, a longer factory stretch is allowed when the next unlock is pivotal and the HUD shows that goal with current progress. A stretch that only asks for more of the same Mk is a fail. Suggested cap: 30, 45 or 60 minutes to the next pivotal unlock on small, medium or large, unless the player is inside the hold exam.

## Building on dust

A building no longer needs finished ground.

- The build hammer may place a building on dusty regions, if the footprint is clear of blocking props, other buildings, and colony ruins that have not risen.
- Placing a building clears the dust under its footprint and sends that dust to the hub. The player never has to sweep under a building. Placing a factory does not by itself finish a region or pay salvage.
- Belts, gantries, pylons and towers keep their current freedom to cross dusty ground. Dust under them stays until swept.
- Dust never sits under a collidable obstacle. It piles around rocks, including small ones. Detail is in `plan/02-world.md`.
- Landfall’s depot floor stays walkable. The old 37-region clean plaza goes away. The regions around the hub start with dust, so the first factory can go up in the dirt.
- Finished regions still matter: salvage, campaign Spotless, survey lines while scanning, and the postgame hold.

This ships in plan 25. Question 61 is answered yes. A new world has dust immediately outside the Landfall hub.

## Mars campaign

1. Land at Landfall. Sweep, build, and raise the colony through Frostline.
2. Glassworks and Frostline are on the main path.
3. After Frostline, build the **Earth rocket** at Landfall. It is a ride home, not a Venus ship.
4. Clean every Mars region.
5. Fly to Earth. Office scene: Super Senior Janitor, $20 an hour, the contractor offers to do more.
6. The boss sends you back to Mars. Credits for the posting. Play continues into the postgame.

During this campaign, finished Mars ground stays clean. Storms still drift dust onto unfinished regions only. Dust pits are closed. The planet is a finite job.

Plan 25 flies the Earth rocket and plays Super Senior Janitor. Until the postgame pass ships, the player returns to Mars under campaign storm rules.

## Mars postgame

The promotion does not end the posting. Huge storms start rolling in. Finished ground can get dirty again.

### Restaining storms

- Huge storms put dust back onto finished regions.
- Regions with buildings stay safe.
- A Static fence still protects its radius.
- The orbit map shows restained ground.
- Campaign Spotless stays earned. The live clean percent can fall.

The fantasy is maintenance plus a megabase. Robots become a standing workforce.

### Dust pits and mining

After the player returns to Mars, the boss sends blueprints for dust mining.

- Dust pits open. Each pit is an infinite farm of one biome’s dust.
- A miner draws from a pit forever and feeds a belt, hopper, or hub.
- Surface dust still matters for the hold. Pits feed the factory that builds the recovery fleet.
- Suggested first rates live in `src/data/` when this is built. Pits must feed a megabase. A later pivotal miner should still feel huge.

Dust traps stay as the slow air gatherers they are today.

### How to keep Mars clean

Skip weather modifiers for the Mars postgame. A building that turns storms off would erase the hold.

Use recovery:

- Storms restain. Robots, vehicles, and the player sweep it back.
- Static fences, and a later **storm mast** that is a wider fence, protect coverage. They do not cancel weather planet-wide.
- The HUD shows clean percent, the hold timer, and the next storm.
- The intended win is a factory whose recovery rate beats the restain rate.

A player who chases storms by hand can try. The 50-hour climb is there so a decent factory can hold without living in the broom.

### Hold exam

Campaign **Spotless** stays: finish every region once.

The postgame achievement is separate. Design name: **Still Holding**. Displayed name: **Holding On, Barely**.

Suggested default, question 67: stay at or above **95%** clean for **10 minutes** on small, **20** on medium, **30** on large, while postgame storms run.

Why 95% and not 100%:

- A 100% hold for 10 minutes fails on one unlucky storm tick.
- 95% allows a little dust and asks the factory to recover.
- The exam stays short. The 50+ hours are the climb to a factory that can pass it.

If clean percent drops below 95%, the timer resets. Ledger says so in one sentence.

Buildings do not count as dirt. Restained open ground does.

Still Holding is a finish line, not a stop. Dedicated players can keep the factory running after the suit is earned.

### After Super Senior Janitor: infinite Mars sandbox

The Mars release already has infinite play. Research caps lift when the player returns to Mars. Throughput records start then too. Still Holding is the postgame suit finish, not the start of the sandbox.

- Campaign research stays capped, as it is today. Infinite research starts in the postgame pass, after Super Senior Janitor.
- Infinite throughput achievements track each good: bricks per minute, circuits per minute, and so on. Beat your best rate for that good, and the next target appears. These are records, not research levels. They start after Super Senior Janitor.
- The HUD can show the current best rate for a good. Players chase a number, the way Factorio players chase science per minute.
- These achievements are recognition. They do not unlock a later world’s campaign.
- Export quotas are a later sink. They consume goods. Throughput achievements only watch the factory.

Infinite research multiplies a factory. It does not replace pits, robots, or recovery.

### Postgame reward: Overtime Issue

On Mars the postgame suit is **Overtime Issue**. Plan 28 makes skins game-wide, not per map.

- Earned by the contractor who completes Still Holding.
- Personal kit. In co-op, others see who finished the long hold.
- Later worlds may add more named skins. They still belong to the account, not to one map.

The Profile page in plan 28 is where a signed-in player changes unlocked skins. A developer account can wear every skin, including Overtime Issue, without earning it. Achievement colours stay for unsigned single player. Overtime Issue is one of the account skins.

Suggested look: the usual contractor suit, with a louder BCI overtime stripe and a small “still on shift” mark. Readable in co-op at a glance.

## Lore fit

The promotion track still works.

- You clean Mars because you want a promotion.
- The Earth rocket is the ride home to collect it.
- Super Senior Janitor and $20 an hour are the campaign punchline. You still offer to do more.
- The boss sends you back. Huge storms have started. Headquarters wants the planet kept clean. Mining blueprints arrive because surface dust is no longer a one-time pile.
- Overtime Issue is BCI’s idea of a reward: a louder suit, and more work.
- Venus is not this rocket. When the solar-system release opens, a new posting needs a new ship.

BCI still does not say what the dust is for. The postgame is overtime, not a new mystery.

## Later: solar-system release

CEO stays locked until the required worlds exist.

When that release ships:

- The player builds a **new Venus rocket** on Mars.
- It costs new resources that were not in the Mars campaign. Those resources spawn on Mars when the release opens, in pits, sites, or a new dust, as that release designs.
- The Earth rocket stays the campaign ride home. It does not become the Venus ship.
- Each later world has its own campaign, landscape, sites, tools, and factory parts.
- Saves carry forward. A finished Mars world becomes the first posting.
- The full release must not slow, nerf, or rebuild a player’s Mars factory, research, pits, suits, or throughput records.

### Carry forward, start local

A huge Mars setup is allowed to stay huge. It must not skip a later world’s campaign.

- Mars hub stock stays on Mars. A new world starts with its own hub.
- Freight and a backpack are the only ways goods cross worlds. A backpack is a start, not a factory.
- Robots, belts, and power stay on the world that built them.
- Personal kit travels. Later-world dust needs that world’s tools. Mars Mk.5 does not finish a Venus campaign.
- The Venus rocket still needs the new resources. A warehouse of bricks does not launch it.
- Later worlds have their own colony levels, sites, and pivotal unlocks.
- CEO still needs each required world held on that world.

Do not solve cheese by cutting Mars pit rates, research ranks, or factory output when the solar-system release ships.

Suggested required list, until the owner cuts it: Mars, Venus, Luna, Mercury, Ceres, Europa, Titan, Pluto. Optional moons never become required for CEO.

Each new world should bring one pivotal gather unlock and one factory constraint the last world did not have. Copying Mars onto a recoloured ball is a fail.

### CEO hold

CEO needs every required world held at the same time. Suggested default, question 64: use the same 95% rule as Mars, for 6 sols small, 12 medium, 24 large, unless a later world needs its own weather rule.

If any required world drops below the hold line, the timer resets.

Weather modifiers can be reconsidered for later worlds if a world’s storms need a different toy. They are not the Mars postgame tool.

### After CEO

Stakeholders want export. A repeating intake consumes processed goods. The HUD shows quota per minute. Infinite research and throughput achievements already exist from the Mars sandbox. Quotas are another sink, not the first infinite loop.

## Pivotal unlocks

Most Mk ranks can stay small. A few unlocks in every chapter must change play, the way a first vehicle, Dust tether, Mother Mop, or Orbital sweeper already does.

A pivotal unlock does at least one of these:

- removes a chore
- multiplies gather rate by a large step
- opens a new supply, such as pits or freight
- lets the factory run while the player is away

The Mars postgame needs its own pivotal spine: first miner, a recovery robot or vehicle, storm masts, a pit line that feeds the hub without hand haul.

## Factory depth

Keep and deepen what already works: belt tiers, splitters, filters, ratios, production stats, power by position, robots limited by docks and catchers, copy and paste.

Add for the Mars postgame:

- pit miners as a second supply chain beside surface sweeping
- storm masts as a coverage and power puzzle
- recovery fleets that can answer a huge storm

A player who never chases Still Holding should still enjoy laying a better line.

## What a dedicated player does

1. Earth opening, Landfall, Ledger, the Mars campaign at today’s length.
2. Frostline, Earth rocket, clean the last regions, fly home.
3. Super Senior Janitor, $20 joke, back to Mars.
4. Huge storms start. Mining blueprints arrive. Pits open. Research caps lift. Throughput records start.
5. Build a recovery factory: miners, robots, fences, masts, power.
6. Pass Still Holding. Wear Overtime Issue. Invite co-op and show the suit and the factory.
7. Keep going: chase infinite research and throughput records for each good.
8. Later, when the solar-system release exists, build the Venus rocket and start the next campaigns. Mars stays as strong as the player left it.
9. Hold every required world. CEO. Then quota per minute.

## What a casual player does

A casual player can finish the Mars campaign, take Super Senior Janitor, and stop.

Other complete casual paths:

- Creative sandbox. Suggested default: Creative keeps the campaign storm rule.
- Stop after the first Mother Mop factory.
- Play co-op as crew on someone else’s hold.

The postgame suit can sit on the HUD. It must never block a player who only wanted to clean Mars.

## Engagement rules

- Always show a rate: kg/s into the hub, clean percent, hold timer, best throughput for a good.
- Always show the next pivotal unlock.
- Make restain visible and recoverable.
- Keep salvage, achievements, and suits as side goals.
- Never require a long story for the postgame.
- Never make waiting the best play.

## Build order

The live build order is in `plan/10-stages.md`. Plan 27 is next. This postgame pass is a later release.

| Order | Work |
|---|---|
| Now | Plan 27: terrain, collision, hands, tools, whirl grit, cinematics, speech sounds, testing skip, power lines, stuck fallback |
| After 27 | Plan 28: exclusive alpha. Windows Tauri wrap can continue in parallel |
| After 28 | Plan 29: blueprints, logistics, robot retirement |
| After 29 | Plan 30: Martian wildlife, world difficulty, defense |
| First release, after that | Infinite research, throughput records, huge storms, dust pits, Still Holding, Overtime Issue, skin shop |
| Later | Solar-system release: new Venus rocket, new Mars resources, later worlds. Mars progress stays |
| Later | CEO hold and CEO ending, only with that full release |
| After plan 29 | Martian wildlife, world difficulty, and defense. [30-wildlife.md](../30-wildlife.md) |
| After CEO exists | Infinite export quotas |

## Locked decisions

| Choice | Decision |
|---|---|
| First release | Mars campaign, Mars postgame, then infinite sandbox |
| Campaign rocket | Earth rocket after Frostline. Flies home for the promotion |
| After promotion | Sent back to Mars. Postgame begins |
| Title after Mars | Super Senior Janitor |
| CEO | Locked until the full solar-system release |
| Venus | Later release. New rocket. New resources spawned on Mars |
| Campaign length | Today’s balance: about 10 h / 35 h / 75 h |
| Postgame length | 50+ h / 100+ h / 200+ h |
| Campaign storms | Finished ground stays clean until the postgame starts |
| Postgame storms | Huge storms restain finished ground. Buildings and fences stay safe |
| Dust pits | Open in the postgame, with boss mining blueprints |
| Hold tool | Recovery: robots, fences, storm masts. No Mars weather modifiers |
| Campaign Spotless | Finish every region once |
| Postgame hold | Still Holding: 95% clean for 10 / 20 / 30 minutes |
| Postgame suit | Overtime Issue on Mars. Game-wide account skin. Plan 28 |
| Skins | Profile page for unlocked account skins. Plan 28 |
| After Super Senior Janitor | Infinite research and infinite throughput records for each good. Still Holding is the suit finish |
| Solar-system carry | Mars progress stays. Later worlds start local. No Mars nerf |
| Wildlife | Later update. Optional at world creation. Campaign dormant. Postgame raids. Plan 30 |
| Money | Still not a play currency |

## Still open

Questions 62 to 69 in `plan/11-open-questions.md`. Question 61 is answered: plan 25 includes building on dust. Wildlife questions 70 to 78 are in plan 30.
