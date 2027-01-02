# 28. Exclusive alpha: accounts, live servers, profile, and skins

Owner request, 31 December 2026. This pass makes the game feel like an exclusive alpha: real multiplayer servers, a finished sign-in flow, and an account profile with lifetime stats, account achievements, and skins. It comes after plan 27, then plan 29 and plan 30 follow it.

Read `plan/08-achievements.md`, `plan/16-coop.md`, `plan/17-global-servers.md`, `plan/24-solar-system-steam.md`, `plan/future/26-long-game.md` and `plan/archive/21-main-menu.md` with this file. Open every picture in plan 21 before drawing the Profile page.

Do not add Venus, Steamworks, postgame storms, wildlife, or the old per-map skin shop in this pass.

## Owner decisions

| Choice | Decision |
|---|---|
| Who uses the locker | Sign-in required. Unsigned single player keeps today’s world achievements and the simple suit colours |
| Live servers | This pass includes putting co-op and the web app on OCI |
| World achievements | The campaign list stays, except the four percent-clean rows split by small, medium and large. A second, account-wide tree is added |
| Mystery achievements | Add 12 new account-wide mystery achievements. The campaign list stays visible. Criteria stay secret until other achievements are earned. Five of the hardest mysteries unlock rare skins |
| Skins | 25 release skins, plus the developer skin. Game-wide, not per map. This replaces plan 26’s “one suit per map” rule. Five rare skins move onto mystery achievements |
| Steam | Steamworks stays later. Reserve a Steam id on the account so a later link can attach |
| Developer tag | A boolean `is_developer` on the account. You flip it in Supabase. Developers keep `[DEV]` even when wearing another skin |
| Developer or player view | Developers get a switch on the Profile page. As a player, everything is as it would be without the flag, for them and their crew: no tag, locked skins and emotes, secrets hidden, and no testing worlds. It is kept in the account’s `stats` as `playerView`, and switching back restores what was worn |
| Who gets a DEV account | The owner, and people the owner trusts completely. They are full admins of the game. It is never a playtesting reward |
| Tester accounts | A boolean `is_tester`, flipped in Supabase, for playtesters with 25 confirmed bugs and accepted suggestions, added together. It gives a `[TESTER]` tag, the developer skin, the three emotes for playtesters and testing worlds. Testers earn every other skin and emote, and secrets stay hidden from them. It gives no say over what ships and no access to code, servers or other accounts |
| Developer skins | A developer account can wear every skin on the Profile page, including locked release skins, without earning the achievements. Trying a skin does not grant the deed or a permanent unlock |
| Skin preview | A large skin stands beside the Profile page, in the main menu and the pause menu. It turns slowly, and dragging turns it by hand. In a world, C shows the player from behind and from the front |
| Question 33 | Still the suggested default: a co-op world stays on the server that created it |

## How it was built

Built on 31 December 2026, except the live OCI step, which needs the owner’s keys. Details settled while building:

- **Signed in means present.** An account counts only what happens while the player is there and signed in. Dust and regions are the whole colony’s, robots included. An older world counts from the moment its player signs in, not for what it did before.
- **Every write goes through a co-op server.** The browser cannot write to the table. Solo progress is queued on the computer and sent when a server answers.
- **Night at the north pole.** The sun never sets there on this Mars, so dusk and dawn are Landfall’s. Sleeping through it does not count.
- **A quiet day.** Any memo, achievement line, or talk with Ledger starts the sol again.
- **Coffee** needs the storm to be over Landfall. **The Wall Held** counts any storm on the planet, as The Storm Left a Complaint does.
- **A lap the other way** has to leave Landfall within 60 degrees of exactly opposite the first.
- **Sunset** is the sun going down, from about 20 degrees above the horizon to just below it, where the contractor stands.
- **Co-op worlds** use account skins only. The six simple colours stay for unsigned single player.
- **Windows app.** A packaged app asks the live site for its settings when it starts, and falls back to its own copy. An app older than the server is told to install the new version.

## What already existed

- Email sign-in, signup, password reset, session refresh, and sign-out in `src/net/account.js` and `src/ui/together.js`. Missing: resend confirmation, change display name.
- Co-op identity is the Supabase user id plus `display_name`. There is no profiles table yet.
- Suit “skins” today are six cloth/trim colour pairs, stored on `player.suit` inside one world save.
- The Windows wrap bakes local `config.json` from the build machine’s `.env`, so a packaged app cannot see the live servers.
- OCI Terraform and the machine scripts are written. They have never been applied to a real Oracle account.
- `COOP_URL` is only for local or tunneled play. The live site writes its own `/config.json`.

```mermaid
flowchart TD
  player[SignedInPlayer]
  liveSite[LiveOciSite]
  winApp[WindowsApp]
  supabase[SupabaseAuthAndProfiles]
  coop[CoopServers]
  player --> liveSite
  player --> winApp
  liveSite --> supabase
  winApp --> supabase
  liveSite --> coop
  winApp --> coop
  coop --> supabase
```

## 1. Finish sign-in

- Add **Send the email again** after an unconfirmed signup, using Supabase `/resend`.
- Let a signed-in player change the crew name from the Profile screen. Write it to `user_metadata.display_name` and to the profiles row.
- Keep player-facing text free of the word Supabase.
- Account emails are written in `tools/emails.js` and sent to the project with `npm run emails -- --apply`. They need the owner’s own mail sender.
- Confirmation and reset emails always return to the live HTTPS site, even when the request came from the Windows app. After confirming in the browser, the player signs in inside the app with email and password. A packaged Tauri origin cannot open from an inbox.

## 2. Live OCI servers

The owner fills `.env` with OCI keys, `SUPABASE_URL`, the public `SUPABASE_KEY`, and a new server-only `SUPABASE_SERVICE_KEY`. The service key never goes into `config.json` or the browser.

Then:

- `npm run infra plan` and `npm run infra apply`
- Set the Supabase Site URL and Redirect URLs to the address Terraform prints, plus `http://localhost:8000` for local signed-in tests
- Create the `profiles` table and row-level rules in Supabase
- Check `/s1/health`, two real accounts, create/join, and a server restart

## 3. Windows app with real accounts

- After the live URL exists, the packaged app loads that site’s public config and turns relative `/s1` addresses into absolute `https://…/s1` ones.
- `tools/desktop-prepare.js` writes the live host into the wrap. Local `npm run desktop` can keep using the local server, or the live one when `.env` says so.
- CSP already allows HTTPS and WSS. Email redirects use the live site, as above.

## 4. Account profile store

New Supabase table `profiles`, one row per user:

- `id` matching the auth user
- `display_name`
- `is_developer` boolean, default false. The owner flips this in the Supabase table editor. The client cannot write it.
- `is_tester` boolean, default false. The same, for playtesters.
- `worn_skin`
- `steam_id` nullable, unused until Steamworks
- lifetime stats and earned account achievements

The co-op server reads `is_developer`, worn skin, and unlocks with the service key on `hello`. Other contractors see the worn skin and, if flagged, a `[DEV]` prefix on the name tag in `src/render/crew.js`. A developer may wear every skin, including locked release skins and the exclusive developer skin, and always keeps `[DEV]`. The server accepts that wear. A normal signed-in account may wear only skins it has unlocked.

Raise `PROTOCOL` in `src/net/protocol.js` because snapshots gain skin and developer tag. Run `npm run coop-check`.

## 5. Profile screen, title and in-game

Same page in both places: skins, crew name, lifetime stats, world achievements summary, and the account achievement tree.

- Title: add **Profile** on Home in `index.html` and `src/ui/contract.js`. If unsigned, the page asks the player to sign in.
- In a world: add a **Profile** pause tab in `src/ui/pause.js`, same pattern as Co-op. Changing a skin applies at once.
- A developer account can select every listed skin, locked or not. Locked skins still show how a normal player unlocks them.
- The skins list is the locker. A mystery skin is one flat gray outline with the name `???` until it is earned, so the player can see new objects but no detail. There are ten: the five behind mystery achievements, and Diary clerk, Small warden, Medium warden, Large legend and Super Senior. The achievement that opens it is always shown, unless that achievement is itself still a secret.

Lifetime stats, first pass: time played, dust swept, regions finished, worlds started, campaigns finished on small, medium and large, achievements earned. Numbers live in `src/data/`.

Signed-in single player reports progress to the account after world deeds. Co-op reports from the server. Creative worlds still earn nothing.

## 6. Account achievement tree and skins

Keep the world achievements. Add a second, account-wide tree in `src/data/` for signed-in players. World achievements stay on the planet save. Account achievements live on the profile and follow the player into every world. Rewrite every displayed name, world and account, so it is funny in a depressing way. Keys stay. How-to-earn text can stay plain. Spotless remains the design name for finishing every region. The names the player sees are the bleak comic ones below.

### Name changes

This pass ships the new displayed names. Keys stay. Old world names are the live names in `src/data/achievements.js`. Old account names are the first plan 28 draft, before this rewrite.

World counts below are for a small planet unless noted. Achievements 4, 5, 6 and 16 multiply by 1, 4 and 14 on small, medium and large. Throughput for 72 and 73 is 100/250/600 kg/s and 1,000/2,500/5,000 kg/s. Creative worlds earn nothing. Personal deeds belong to one contractor and pay the colony only the first time: 14, 15, 21, 22, 26 to 29, 36 to 45, 48, 49, 99 and 100.

**World achievements (100)**

| # | Key | Old name | New name | How to earn it |
|---|---|---|---|---|
| 1 | `firstSweep` | First Sweep | One Kilogram of Denial | Sweep your first kilogram of dust |
| 2 | `cleanSlate` | Clean Slate | One Clean Patch, Somehow | Finish your first region |
| 3 | `ten` | Ten Tidy Tiles | Ten Regions, Still Employed | Finish 10 regions |
| 4 | `plots` | Plot Holder | A Hundred, No Parade | Finish 100 regions (400 medium, 1,400 large) |
| 5 | `watch` | Neighbourhood Watch | A Thousand Empty Streets | Finish 1,000 regions (4,000 medium, 14,000 large) |
| 6 | `district` | District Manager | Ten Thousand, Still Mars | Finish 10,000 regions (40,000 medium, 140,000 large) |
| 7 | `quarter` | Quarter Planet | A Quarter of the Problem, then split by size | Finish 25% of all regions. Plan 28 splits this by size |
| 8 | `half` | Halfway There | Halfway, No Raise, then split by size | Finish 50% of all regions. Plan 28 splits this by size |
| 9 | `three` | Three Quarters | Almost, Unfortunately, then split by size | Finish 75% of all regions. Plan 28 splits this by size |
| 10 | `spotless` | Spotless | Clean Until Further Notice, then split by size | Finish every region once. Plan 28 splits this by size |
| 11 | `sector` | Sector Certified | One Sector, Nobody Clapped | Finish every region in one sector |
| 12 | `sectors` | Ten Sectors | Ten Certificates, No Raise | Certify 10 sectors |
| 13 | `north` | Northern Lights | The Top Half Is Fine | Certify every sector in the northern hemisphere |
| 14 | `marker` | Survey Marker | Five Sides, No Reason | Stand on one of the ten survey pentagons |
| 15 | `allMarkers` | All Twelve | Twelve Corners of Nowhere | Stand on all twelve pentagons, poles included |
| 16 | `red` | Red Stripper | The Plains Are Merely Plain | Finish 1,000 red plains regions (4,000 medium, 14,000 large) |
| 17 | `iron` | Magnetic Personality | It Sticks to Everything | Sweep your first iron sand |
| 18 | `basalt` | Rock Bottom | The Dust That Dusts Back | Sweep your first basalt grit |
| 19 | `glass` | Through the Looking Glass | Pretty. Do Not Eat It | Sweep your first glass sand |
| 20 | `frost` | Cold Feet | Cold, Then Colder | Sweep your first deep frost |
| 21 | `tourist` | Tourist | Five Biomes, No Holiday | Sweep in all five biomes within one sol |
| 22 | `rockGarden` | Rock Garden | Three Rocks, All Rocks | Find a basalt column cluster, a glass crystal cluster and an ice spire |
| 23 | `notRed` | Not So Red Planet | Marketing Will Hear of This | Finish every red plains region on the planet |
| 24 | `ironCurtain` | Iron Curtain | Rust, Then Nothing | Finish every rust fields region in one sector |
| 25 | `noFrost` | Permafrost No More | Permanent Was Optimistic | Clear an entire frost cap |
| 26 | `lap` | First Lap | All the Way Around Dust | Travel all the way around Mars |
| 27 | `northStar` | North Star | Nowhere Further North | Reach the north pole |
| 28 | `poles` | Pole to Pole | Both Poles, No Tea | Visit both poles within one sol |
| 29 | `upsideDown` | Upside Down | So That’s Where It Went | Find the crashed supply drop on the far side of the planet from Landfall |
| 30 | `westFound` | Westgate Found | Westgate: Filed Under Missing | Finish Westgate’s centre region |
| 31 | `westOnline` | Westgate Online | Westgate: Lights On, Nobody Home | Bring Westgate back online |
| 32 | `eastFound` | Eastreach Found | Eastreach: A Bit of a Reach | Finish Eastreach’s centre region |
| 33 | `eastOnline` | Eastreach Online | Eastreach: More Work for Me | Bring Eastreach back online |
| 34 | `vaultFound` | The Vault | The Vault: Walk Softly | Finish the Vault’s centre region |
| 35 | `vaultOnline` | Vault Online | The Paperwork Stopped Shivering | Bring the Vault back online |
| 36 | `commuter` | Commuter | Season Ticket Declined | Ride a transit pod 10 times |
| 37 | `corners` | Four Corners | Four Bases, Still a Sphere | Visit all four colonies within one sol |
| 38 | `approved` | Budget Approved | Spending Approved, Briefly | Replace the toothbrush |
| 39 | `kit1` | Full Brush Kit | The Toothbrush Still Counts | Own every Mk.1 tool |
| 40 | `kit2` | Magnet Collector | Keep Them Away From Memory | Own every Mk.2 tool |
| 41 | `kit3` | Rock Breaker | Break Rocks, Then Sweep | Own every Mk.3 tool |
| 42 | `kit4` | Sound Engineer | The Dunes Asked You to Stop | Own every Mk.4 tool |
| 43 | `kit5` | Thermal Expert | Warmest Thing on the Planet | Own every Mk.5 tool |
| 44 | `boom` | Boom | Fifty Regions, One Eardrum | Clear 50 regions with vacuum bombs |
| 45 | `blown` | Blown Away | There Were Never Any Leaves | Blow 2,000 kg into hoppers with the leaf blower |
| 46 | `wheels` | Wheels | No Seat Belts | Own your first vehicle |
| 47 | `pool` | Motor Pool | Six Vehicles, One Driver | Own six vehicles |
| 48 | `skim` | Skim Milk | Skimmed, Then Forgotten | Finish 1,000 regions with the Skim plow |
| 49 | `bigIron` | Big Iron | It Has Its Own Weather | Drive the Titan harvester |
| 50 | `crumb` | Crumb Crew | A Colleague Who Does Not Talk | Build your first Crumb |
| 51 | `squad` | Crumb Squad | They Have Started a Queue | Own 25 Crumbs |
| 52 | `army` | Crumb Army | I Stopped Naming Them | Own 100 Crumbs |
| 53 | `swarm` | Crumb Swarm | Less a Fleet, More a Carpet | Own 400 Crumbs |
| 54 | `refit` | Refit | New Parts, Same Attitude | Retrofit a robot to Mk.2 |
| 55 | `artRobots` | State of the Art | They Look Down on Me Now | Own at least ten robots, every one of them Mk.5 |
| 56 | `mother` | Mother’s Day | She Is Disappointed in the Floor | Build your first Mother Mop |
| 57 | `bullseye` | Bullseye | Five Thousand, None Dropped | Robots land 5,000 capsules in catcher hoppers |
| 58 | `eye` | Eye in the Sky | It Sees Mostly Dust | Launch your first Halo satellite |
| 59 | `janitor` | Orbital Janitor | The Dust Never Looks Up | Build your first Orbital sweeper |
| 60 | `belt` | Conveyor Belt | It Goes Round. So Do I | Build your first belt |
| 61 | `brick` | Brick by Brick | A Brick, Honestly | Make your first brick |
| 62 | `ingot` | Ingot We Trust | Heavier Than It Looks | Make your first iron ingot |
| 63 | `splitter` | Splitting Hairs | Some for You, Some for You | Build a splitter |
| 64 | `sorted` | Sorted | Everything in Its Place, Sadly | Build a filter splitter |
| 65 | `mile` | Mile of Belt | A Mile of Moving Floor | Own 1.6 km of belts |
| 66 | `beltPlanet` | Belt Planet | Mars Did Need a Belt | Own belts longer than the planet’s circumference |
| 67 | `motor` | Assembly Required | It Turns. That Is All | Make your first motor |
| 68 | `circuit` | Chip Off the Old Block | A Distant Relative of Mine | Make your first circuit |
| 69 | `concrete` | Concrete Plans | My Favourite Kind of Plan | Make your first concrete |
| 70 | `ratio` | Ratio Master | Nothing Waited. I Watched Twice | Keep a line of at least six machines over 95% busy for 10 minutes |
| 71 | `bottleneck` | Bottleneck Breaker | It Was the Thing in Front | Fix a building flagged as starved or blocked |
| 72 | `steady` | Steady Stream | The Floor Is Creaking | Deliver 100 kg/s into the hubs for one minute (250 medium, 600 large) |
| 73 | `firehose` | Firehose | Does the Hub Have a Back Wall | Deliver 1,000 kg/s into the hubs for one minute (2,500 medium, 5,000 large) |
| 74 | `light` | Let There Be Light | Free Energy, Small Print | Place your first solar panel |
| 75 | `nightShift` | Night Shift | All Night, No Flicker, No Thanks | Keep a grid free of brownouts through a whole night |
| 76 | `charged` | Battery Included | Full, in a Filing Sense | Fill a battery bank |
| 77 | `gridLock` | Grid Lock | Nobody Touch the Switch | Connect two colony hubs to one grid |
| 78 | `neverSets` | The Sun Never Sets | Always Noon Somewhere | Run a grid with panels on both day and night sides with no brownout for a whole sol |
| 79 | `stormProof` | Storm Proof | The Storm Left a Complaint | No brownout anywhere during a storm |
| 80 | `plant` | Power Plant | The Kettle Would Be Instant | Produce 1 MW |
| 81 | `powerPlanet` | Power Planet | Head Office Is Not Looking | Produce 50 MW |
| 82 | `longShot` | Long Shot | What Could Possibly Go Wrong | Link your first capsule launcher |
| 83 | `horizon` | Over the Horizon | Out of Sight, On the Ledger | Link a launcher more than 1 km away |
| 84 | `airMail` | Air Mail | Ten Thousand Parcels, No Returns | Deliver 10,000 capsules by launcher |
| 85 | `foundry` | Foundry Founded | The Foundry Is Loud | Reach Foundry |
| 86 | `quarry` | Quarry Opened | The Quarry Is a Hole | Reach Quarry |
| 87 | `glassworks` | Glassworks Lit | Windows. Something to Clean | Reach Glassworks |
| 88 | `frostline` | Frostline Crossed | Wear a Second Pair of Socks | Reach Frostline |
| 89 | `founding` | Ride Home | One Seat, One Direction | Build the Earth rocket after Frostline |
| 90 | `scholar` | Scholar | Overqualified to Sweep | Complete 10 research levels |
| 91 | `professor` | Professor | Nothing Left to Teach About Dust | Complete 60 research levels |
| 92 | `early` | Ahead of Schedule | Early. The Schedule Was Not | Reach Foundry within 45 minutes (small), 2 h (medium) or 4 h (large). This is the only one that can be missed |
| 93 | `ticked` | Every Box Ticked | Every Box. I Need More Boxes | Complete every advancement |
| 94 | `junk` | Junk Drawer | Finders Keepers Does Not Apply | Dig up your first buried object |
| 95 | `lostFound` | Lost and Found | Found. Nobody Claimed It | Collect every buried object on this planet (20, 40 or 80) |
| 96 | `diary` | Dear Diary | I Filed It, Then I Read It | Find your first survey log |
| 97 | `fullStory` | The Full Story | They Did Not Know Much | Find all 24 survey logs |
| 98 | `memos` | Memo Received | Nobody Has Ever Read Them | Read 50 of Ledger’s memos |
| 99 | `chaser` | Storm Chaser | The Manual Says Run Away | Catch 10 local weather events, in any combination of biomes |
| 100 | `purist` | Toothbrush Purist | By Toothbrush. By Choice | Finish enough regions with only the toothbrush that straight toothbrushing takes about 5 hours. Suggested count: 150 red plains regions |

**Percent clean by size (18)**

The live game has four shared percent names. The first plan 28 draft split 25%, 50%, 75% and 100% by size. The 1% and 10% rows were added with bleak names from the start. This pass replaces every percent name with the size-named bleak set. A world earns only its own size. A signed-in player also earns the matching account row the first time that size reaches that share.

| Key | Live name | First plan 28 name | New name | How to earn it |
|---|---|---|---|---|
| `oneSmall` | none | Small: Statistically Dirty | Small: Statistically Dirty | Finish 1% of a small world |
| `tenSmall` | none | Small: Ten Percent Employed | Small: Ten Percent Employed | Finish 10% of a small world |
| `quarterSmall` | Quarter Planet | Small Quarter | Small: A Quarter of the Mess | Finish 25% of a small world |
| `halfSmall` | Halfway There | Small Halfway | Small: Halfway, No Raise | Finish 50% of a small world |
| `threeSmall` | Three Quarters | Small Three Quarters | Small: Almost, Unfortunately | Finish 75% of a small world |
| `spotlessSmall` | Spotless | Small Spotless | Small: Clean Until Further Notice | Finish every region on a small world |
| `oneMedium` | none | Medium: Still Mostly Dust | Medium: Still Mostly Dust | Finish 1% of a medium world |
| `tenMedium` | none | Medium: Ten Percent of Forever | Medium: Ten Percent of Forever | Finish 10% of a medium world |
| `quarterMedium` | Quarter Planet | Medium Quarter | Medium: A Quarter, Somehow | Finish 25% of a medium world |
| `halfMedium` | Halfway There | Medium Halfway | Medium: Halfway to Nowhere | Finish 50% of a medium world |
| `threeMedium` | Three Quarters | Medium Three Quarters | Medium: So Close, Still Dusty | Finish 75% of a medium world |
| `spotlessMedium` | Spotless | Medium Spotless | Medium: Clean Until Further Notice | Finish every region on a medium world |
| `oneLarge` | none | Large: A Speck of Progress | Large: A Speck of Progress | Finish 1% of a large world |
| `tenLarge` | none | Large: Ten Percent of a Career | Large: Ten Percent of a Career | Finish 10% of a large world |
| `quarterLarge` | Quarter Planet | Large Quarter | Large: A Quarter of Forever | Finish 25% of a large world |
| `halfLarge` | Halfway There | Large Halfway | Large: Halfway, Still Employed | Finish 50% of a large world |
| `threeLarge` | Three Quarters | Large Three Quarters | Large: Almost Done, Sadly | Finish 75% of a large world |
| `spotlessLarge` | Spotless | Large Spotless | Large: Clean Until Further Notice | Finish every region on a large world |

The same eighteen names and rules are used on the matching account rows.

**Account achievements (55)**

These need a signed-in account. Unsigned single player, Creative worlds, and testing worlds do not earn them. Lifetime totals add up across every signed-in Contract world on the account.

| Key | Old name | New name | How to earn it |
|---|---|---|---|
| `clockedIn` | Clocked In | Clocked In, Still Here | Sign in for the first time |
| `newPosting` | New Posting | Another Posting, Somehow | Start a signed-in Contract world |
| `namedBadge` | Named Badge | A Name on the Badge | Change the crew name once |
| `crewOfTwo` | Crew of Two | Two Brooms, One Planet | Host or join a co-op world with another signed-in contractor |
| `lifetimeKilo` | First Account Kilo | One Kilo on the Record | Sweep 1 kg of dust while signed in |
| `tenTonnes` | Ten Tonnes | Ten Tonnes of Regret | Sweep 10,000 kg lifetime |
| `hundredTonnes` | Hundred Tonnes | A Hundred Tonnes, Still Dust | Sweep 100,000 kg lifetime |
| `megatonneMop` | Megatonne Mop | A Megatonne, No Parade | Sweep 1,000,000 kg lifetime |
| `regionRegular` | Region Regular | A Thousand Regions Later | Finish 1,000 regions lifetime |
| `regionVeteran` | Region Veteran | Ten Thousand, Still Sweeping | Finish 10,000 regions lifetime |
| `seniorSmall` | Super Senior, Small | Super Senior, Small Print | Earn Super Senior Janitor on a small world, after the Earth office scene |
| `seniorMedium` | Super Senior, Medium | Super Senior, Medium Print | Earn Super Senior Janitor on a medium world, after the Earth office scene |
| `seniorLarge` | Super Senior, Large | Super Senior, Large Print | Earn Super Senior Janitor on a large world, after the Earth office scene |
| `threePostings` | Three Postings | Three Promotions, Same Broom | Earn Super Senior Janitor on small, medium and large |
| `aheadAny` | Ahead on Any Size | Early, and Still Here | Earn Early. The Schedule Was Not on any size |
| `badgeCollector` | Badge Collector | Twenty-Five Small Disappointments | Earn 25 different world achievements across the account |
| `badgeWall` | Badge Wall | Fifty, and Counting the Dust | Earn 50 different world achievements across the account |
| `fullCabinet` | Full Cabinet | Every Box, No Raise | Earn every world achievement across the account, including the size-named percent-clean set |
| `fiveDusts` | Five Dusts | All Five Kinds of Dirt | Sweep red dust, iron sand, basalt grit, glass sand and deep frost, on any worlds |
| `foundryAccount` | Foundry on File | Foundry, Filed | Reach Foundry on any signed-in world |
| `frostlineAccount` | Frostline on File | Frostline, Filed | Reach Frostline on any signed-in world |
| `fourBases` | Four Bases on File | Four Bases, Still Filing | Bring Westgate, Eastreach and the Vault online on one world |
| `crumbHundred` | Hundred Crumbs | A Hundred Quiet Colleagues | Own 100 Crumbs on one world |
| `beltWorld` | Belt the World | A Belt Around the Mistake | Earn Mars Did Need a Belt on any world |
| `firehoseAny` | Any Firehose | The Hub May Not Have a Back Wall | Earn Does the Hub Have a Back Wall on any size |
| `firstSol` | First Sol | One Sol of This | Play 12 minutes while signed in |
| `weekOfDust` | Week of Dust | Ten Hours of Dust | Play 10 hours lifetime |
| `careerJanitor` | Career Janitor | Fifty Hours, No Window Seat | Play 50 hours lifetime |
| `secondWorld` | Second World | You Came Back | Start a second signed-in Contract world |
| `sharedShift` | Shared Shift | Shared Shift, Shared Dust | Finish 100 regions in co-op, lifetime |
| `hostsBroom` | Host’s Broom | Host’s Broom, Host’s Problem | Host a co-op world that reaches Foundry |
| `crewSpotless` | Crew Spotless | Crew Clean, For Now | Finish every region in a co-op world |
| `fourOnMars` | Four on Mars | Four People, One Mess | Be in a co-op world with four contractors |
| `lostClerk` | Lost Property Clerk | Lost Property, Unclaimed | Collect every buried object on one world |
| `fullStoryAccount` | Full Story on File | The Full Story, Sadly | Find all 24 survey logs on one world |
| `stormRegular` | Storm Regular | Ran at Fifty Storms | Catch 50 local weather events lifetime |
| `toothbrushAccount` | Toothbrush on File | Toothbrush, On Purpose | Earn By Toothbrush. By Choice on any world |

The eighteen percent-clean account rows use the same new names and earn rules as the world rows above.

**Postgame hold, from plan 26**

| Design name | New displayed name | How to earn it |
|---|---|---|
| Still Holding | Holding On, Barely | After Super Senior Janitor, stay at or above 95% clean for 10 minutes on small, 20 on medium, or 30 on large, while postgame storms run. If clean percent drops below 95%, the timer resets. Buildings do not count as dirt. Restained open ground does |

Skin unlocks in this file use the new names.

### Rules

- Unsigned single player does not earn account achievements or account skins.
- Creative worlds and plan 27 testing worlds earn nothing.
- Signed-in single player reports progress after world deeds. Co-op reports from the server, so a guest cannot grant themselves a deed.
- A world achievement can count toward an account achievement the first time that account earns it, or as a lifetime total. Replaying the same world deed does not pay twice unless the row is a lifetime counter.
- Size-gated rows name the planet size. Spotless on small does not unlock the medium or large row.
- Super Senior Janitor counts only after the Earth office scene, not merely after Spotless.
- Profile shows both trees. Account rows have progress bars. Keys never change once shipped.
- Account achievements do not pay colony salvage. They unlock skins and sit on the Profile page.
- A developer account can try every skin without earning those achievements. The try does not mark the achievement earned, and it does not write a permanent unlock. If `is_developer` is later turned off, a worn skin the account has not unlocked falls back to Company white, or to another skin that account has unlocked.
- Feedback uses the same earned cue as world achievements, with Ledger’s short chirp from plan 27.
- Mystery achievements are account-wide. Until their gate achievements are earned, Profile shows a gray `???` row with no criteria and no progress. After the gates, the real name, criteria, and progress appear. The deed may be done before or after the reveal. The achievement awards when the gates and the deed are both true.
- Mystery rows stay on Profile. They do not take a slot on the HUD goal card.
- A developer account sees every mystery name and criteria, and can wear every mystery skin. Seeing or trying them does not grant the achievement.

### Mystery achievements (12)

Add a new set. The campaign achievements stay visible, so Foundry, Spotless, and Super Senior Janitor still tell the player what the job is. These twelve are odd late deeds. They open only after other achievements, and they are meant to turn up near the end of a posting.

Five of the rare challenge skins move onto the five hardest mysteries. Small warden, Medium warden, Large legend, Ride-home gold, and Super Senior stay on their visible campaign deeds, because those are the obvious trophies for finishing a size or a promotion.

Each toothbrush skin takes about 5 hours of straight toothbrushing. That grind uses the plan 27 toothbrush: 2 kg tank, and a short delay on the whole-tank pack action. Mk.1 still sweeps red dust only, so the toothbrush mysteries stay on red plains.

| Key | Name | Criteria unlock after | How to earn it | Skin |
|---|---|---|---|---|
| `coldCoffee` | Coffee, During the Complaint | The Storm Left a Complaint | Use the Landfall coffee during a storm | none |
| `otherWay` | The Long Way, Again | All the Way Around Dust | Travel all the way around Mars in the opposite direction from the first lap | none |
| `poleNight` | Night Shift at the Top | Both Poles, No Tea | Stay on the north pole from dusk until dawn | none |
| `fullTanks` | Nowhere Left to Put It | The Foundry Is Loud | Fill every tool tank and the backpack at the same time | none |
| `oneColleague` | Just the One, Then | A Colleague Who Does Not Talk | Finish 50 regions while owning exactly one Crumb | none |
| `quietSol` | Ledger Had a Quiet Day | Nobody Has Ever Read Them | Play one full sol without opening a Ledger line | none |
| `lastLight` | Clocked Out at Sunset | Almost, Unfortunately, on that world | Finish the last dirty region of a world while the sun is setting | none |
| `frostBrush` | Heritage Brush, After Hours | By Toothbrush. By Choice, and Wear a Second Pair of Socks | After Frostline, finish enough more regions with only the toothbrush that this second grind also takes about 5 hours. Suggested count: 150 more red plains regions. Mk.1 still sweeps red dust only | Toothbrush hero |
| `stormHose` | The Wall Held, Somehow | Does the Hub Have a Back Wall, and The Storm Left a Complaint | Hold the high belt rate for one minute during a storm with no brownout | Firehose coat |
| `lateBelt` | A Belt After Hours | Mars Did Need a Belt, and Super Senior Janitor on any size | Keep a planet-length belt running for one full sol after Super Senior Janitor | Belt planet |
| `skyShift` | Nobody Looked Up | The Dust Never Looks Up | Have an Orbital sweeper and a Halo satellite working through the same storm | Halo ring |
| `fiveWeathers` | All Five Kinds of Weather | The Manual Says Run Away, and Five Biomes, No Holiday | Catch one local weather event in each biome within one sol | Storm slicker |

The account tree is 67 achievements: the earlier 55, plus these 12.

### Account achievements (55)

First pass. Numbers live in `src/data/`. Lifetime dust and region counts are totals across every signed-in Contract world on the account.

**Account (4)**

| Key | Name | How to earn it |
|---|---|---|
| `clockedIn` | Clocked In, Still Here | Sign in for the first time |
| `newPosting` | Another Posting, Somehow | Start a signed-in Contract world |
| `namedBadge` | A Name on the Badge | Change the crew name once |
| `crewOfTwo` | Two Brooms, One Planet | Host or join a co-op world with another signed-in contractor |

**Lifetime cleaning (6)**

| Key | Name | How to earn it |
|---|---|---|
| `lifetimeKilo` | One Kilo on the Record | Sweep 1 kg of dust while signed in |
| `tenTonnes` | Ten Tonnes of Regret | Sweep 10,000 kg lifetime |
| `hundredTonnes` | A Hundred Tonnes, Still Dust | Sweep 100,000 kg lifetime |
| `megatonneMop` | A Megatonne, No Parade | Sweep 1,000,000 kg lifetime |
| `regionRegular` | A Thousand Regions Later | Finish 1,000 regions lifetime |
| `regionVeteran` | Ten Thousand, Still Sweeping | Finish 10,000 regions lifetime |

**Percent clean by size (18)**

These match the world achievements. A signed-in player earns the account row the first time that size reaches that share. Names match plan 08.

| Key | Name | How to earn it |
|---|---|---|
| `oneSmall` | Small: Statistically Dirty | Finish 1% of a small world |
| `tenSmall` | Small: Ten Percent Employed | Finish 10% of a small world |
| `quarterSmall` | Small: A Quarter of the Mess | Finish 25% of a small world |
| `halfSmall` | Small: Halfway, No Raise | Finish 50% of a small world |
| `threeSmall` | Small: Almost, Unfortunately | Finish 75% of a small world |
| `spotlessSmall` | Small: Clean Until Further Notice | Finish every region on a small world |
| `oneMedium` | Medium: Still Mostly Dust | Finish 1% of a medium world |
| `tenMedium` | Medium: Ten Percent of Forever | Finish 10% of a medium world |
| `quarterMedium` | Medium: A Quarter, Somehow | Finish 25% of a medium world |
| `halfMedium` | Medium: Halfway to Nowhere | Finish 50% of a medium world |
| `threeMedium` | Medium: So Close, Still Dusty | Finish 75% of a medium world |
| `spotlessMedium` | Medium: Clean Until Further Notice | Finish every region on a medium world |
| `oneLarge` | Large: A Speck of Progress | Finish 1% of a large world |
| `tenLarge` | Large: Ten Percent of a Career | Finish 10% of a large world |
| `quarterLarge` | Large: A Quarter of Forever | Finish 25% of a large world |
| `halfLarge` | Large: Halfway, Still Employed | Finish 50% of a large world |
| `threeLarge` | Large: Almost Done, Sadly | Finish 75% of a large world |
| `spotlessLarge` | Large: Clean Until Further Notice | Finish every region on a large world |

**Campaign and size (5)**

| Key | Name | How to earn it |
|---|---|---|
| `seniorSmall` | Super Senior, Small Print | Earn Super Senior Janitor on a small world, after the Earth office scene |
| `seniorMedium` | Super Senior, Medium Print | Earn Super Senior Janitor on a medium world, after the Earth office scene |
| `seniorLarge` | Super Senior, Large Print | Earn Super Senior Janitor on a large world, after the Earth office scene |
| `threePostings` | Three Promotions, Same Broom | Earn Super Senior Janitor on small, medium and large |
| `aheadAny` | Early, and Still Here | Earn Early. The Schedule Was Not on any size |

**Collection (4)**

| Key | Name | How to earn it |
|---|---|---|
| `badgeCollector` | Twenty-Five Small Disappointments | Earn 25 different world achievements across the account |
| `badgeWall` | Fifty, and Counting the Dust | Earn 50 different world achievements across the account |
| `fullCabinet` | Every Box, No Raise | Earn every world achievement across the account, including the size-named percent-clean set |
| `fiveDusts` | All Five Kinds of Dirt | Sweep red dust, iron sand, basalt grit, glass sand and deep frost, on any worlds |

**Factory and colony (6)**

| Key | Name | How to earn it |
|---|---|---|
| `foundryAccount` | Foundry, Filed | Reach Foundry on any signed-in world |
| `frostlineAccount` | Frostline, Filed | Reach Frostline on any signed-in world |
| `fourBases` | Four Bases, Still Filing | Bring Westgate, Eastreach and the Vault online on one world |
| `crumbHundred` | A Hundred Quiet Colleagues | Own 100 Crumbs on one world |
| `beltWorld` | A Belt Around the Mistake | Earn Mars Did Need a Belt on any world |
| `firehoseAny` | The Hub May Not Have a Back Wall | Earn Does the Hub Have a Back Wall on any size |

**Time and return (4)**

| Key | Name | How to earn it |
|---|---|---|
| `firstSol` | One Sol of This | Play 12 minutes while signed in |
| `weekOfDust` | Ten Hours of Dust | Play 10 hours lifetime |
| `careerJanitor` | Fifty Hours, No Window Seat | Play 50 hours lifetime |
| `secondWorld` | You Came Back | Start a second signed-in Contract world |

**Co-op (4)**

| Key | Name | How to earn it |
|---|---|---|
| `sharedShift` | Shared Shift, Shared Dust | Finish 100 regions in co-op, lifetime |
| `hostsBroom` | Host’s Broom, Host’s Problem | Host a co-op world that reaches Foundry |
| `crewSpotless` | Crew Clean, For Now | Finish every region in a co-op world |
| `fourOnMars` | Four People, One Mess | Be in a co-op world with four contractors |

**Odd jobs (4)**

| Key | Name | How to earn it |
|---|---|---|
| `lostClerk` | Lost Property, Unclaimed | Collect every buried object on one world |
| `fullStoryAccount` | The Full Story, Sadly | Find all 24 survey logs on one world |
| `stormRegular` | Ran at Fifty Storms | Catch 50 local weather events lifetime |
| `toothbrushAccount` | Toothbrush, On Purpose | Earn By Toothbrush. By Choice on any world |

### Skins

Unsigned single player still uses the six simple colours per world. A signed-in player wears account skins everywhere.

Twenty-five release skins, unique, a little comical, plan 25 look. Default suggested roster:

| Skin | Unlock |
|---|---|
| Company white | Starter, with Clocked In, Still Here |
| First broom | One Kilo on the Record |
| Lap rust | All the Way Around Dust, reported to the account |
| Hazard hopper | Fifty Regions, One Eardrum, reported to the account |
| Frostbite | Permanent Was Optimistic, reported to the account |
| Foundry apron | Foundry, Filed |
| Quarry grit | Reach Quarry on any signed-in world |
| Basalt scholar | Nothing Left to Teach About Dust, reported to the account |
| Lost sock | Lost Property, Unclaimed |
| Ride-home gold | One Seat, One Direction, reported to the account. Moving: a launch texture, a turning nose cone, lamps and heel rockets |
| Crumb crew | A Hundred Quiet Colleagues |
| Night shift | All Night, No Flicker, No Thanks, reported to the account |
| Glasshouse | Reach Glassworks on any signed-in world |
| Toothbrush hero | Heritage Brush, After Hours. Mystery skin. About 5 hours of straight toothbrushing. Moving: toothpaste stripes and a brushing crest with foam |
| Storm slicker | All Five Kinds of Weather. Mystery skin. Moving: running rain and a private storm cloud |
| Pole parka | Both Poles, No Tea, reported to the account |
| Mother’s helper | She Is Disappointed in the Floor, reported to the account |
| Halo ring | Nobody Looked Up. Mystery skin. Moving: a day that passes over the suit, a halo and a small moon |
| Firehose coat | The Wall Held, Somehow. Mystery skin. Moving: water surging through the hose, light along the tape and a turning beacon. The nozzle hangs still and never sprays |
| Diary clerk | The Full Story, Sadly |
| Small warden | Small: Clean Until Further Notice. Moving: dust that creeps back, and a broom that sweeps the hat brim |
| Medium warden | Medium: Clean Until Further Notice. Moving: a parade sash, swaying fringe and a robot crew on the brim |
| Large legend | Large: Clean Until Further Notice. Moving: regions that turn clean, a turning planet and swinging medals |
| Belt planet | A Belt After Hours. Mystery skin. Moving: a turning planet, a cargo strap and a robot in orbit |
| Super Senior | Three Promotions, Same Broom. Moving: running pinstripes, coffee steam, a tie, and a comb-over with real weight that follows how he moves. He is going bald: bare scalp in front, a few thin strands over the top |

Developer skin, exclusive: hi-vis BCI playtest suit with a clipboard mark. Moving: a debug texture that flips between test views, a loading ring and a known bug. Only `is_developer` and `is_tester` accounts can wear it. Everyone sees it in the locker as a gray outline, with its name, what earns it and a button to report on GitHub. It does not count toward the 25.

A developer account can also wear every one of the 25 release skins without earning their unlocks, so the owner can check the look in the Profile page, in a world, and in co-op. That includes the five mystery skins, shown in full. The same try-every-skin rule later covers Overtime Issue and any other account skin.

Mystery skins in the locker, for a normal account:

1. Before the mystery criteria unlock: a flat gray outline, `???`, and nothing about how to earn it.
2. After the criteria unlock: the same outline, with what earns it. Mystery skins with an open achievement start here.
3. After the mystery achievement is earned: the skin can be worn.

Harder skins get extra meshes, different finishes from `src/render/look.js`, patterns, and animation. Today `src/render/suits.js` only swaps two colours, so contractor build in `src/render/cast.js` grows a real skin path. Photograph them with `npm run look` or a contractor shot.

Existing saves keep working. World save version rises only if the player blob must change. Account unlocks live in Supabase, not in the planet save.

Overtime Issue, when the postgame ships, is another game-wide skin on this same Profile page. It is not one of the 25.

## 7. Docs and owner steps

Update achievements, co-op, Steam, long game, technical, roadmap, open questions, `AGENTS.md`, and `CHANGELOG.md` as the work lands. Record: game-wide skins; account achievement tree; mystery achievements; developer flag; developers can try every skin; Steam id reserved.

The owner still needs to:

- Fill the remaining `.env` keys
- Create the Supabase project and profiles table if the SQL is not applied automatically
- Toggle `is_tester` for playtesters
- Confirm two real inboxes can sign up

## Build order

1. Sign-in polish and profiles SQL
2. OCI apply and live two-account check
3. Windows app live config and email-on-the-website flow
4. Profile page, name change, stats, both achievement lists
5. Account unlocks, 67 account achievements including 12 mysteries, size-named percent-clean world achievements, 25 skins, developer skin and `[DEV]` tag
6. Tests, autopilot, `npm run coop-check`, desktop play, changelog

## Done when

- A new player can create an account, resend the email, confirm, sign in, reset a password, and change crew name.
- The live OCI site and the Windows app both sign in with real accounts and join the same co-op world.
- A signed-in player can open Profile on the title screen and in a world, change an unlocked skin, and see lifetime stats and both achievement trees.
- Unsigned single player still works with no account and keeps world colours.
- A Supabase `is_developer` flag grants the exclusive skin, a `[DEV]` tag except in a player’s view, and the right to wear every other skin without earning its achievement.
- A developer can try each of the 25 release skins, and the developer skin, from Profile. Those tries do not grant achievements. A normal account still cannot wear a locked skin.
- The Profile page lists all 67 account achievements with progress, and all 25 release skins plus the developer skin.
- Mystery achievements stay `???` until their gate achievements are earned, then show their criteria. Ten mystery skins stay a gray outline in the locker until they are earned.
- Each world awards the 1%, 10%, 25%, 50%, 75% and 100% achievements for its own size. The account records those same eighteen deeds.
- Small, medium and large 100% rows unlock their own skins. Harder skins look distinct, and the hardest ones animate.
- Old saves load. `PROTOCOL` is raised. Tests, autopilot, and co-op check pass.
