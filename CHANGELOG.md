# Changelog

## 1 January 2027: Three emotes for playtesters, and 25 reports to earn them

- **Three emotes** for TESTER and DEV accounts: Closed as Fixed, Merge Conflict (to Don't Loose by Nettson) and Out of Bounds. Each is filmed like a scene for whoever plays it, with its own camera, dusk, no HUD, and their own name and tag at the end. Ledger waits until it is over.
- **In everyone’s locker:** the DEV skin is a gray outline, and the three emotes are played in full by a gray contractor, without sound. Each says what earns it, and has a button that opens the forms on GitHub.
- **25 exactly:** 25 confirmed bugs and accepted suggestions, added together, earn a TESTER account. It said more than 25 before. Both forms, the README and the tools agree.
- **Co-op:** the protocol number is now 14, because an old page would not know the new emotes. The Windows app has to be built again to play co-op, and for the GitHub button. No change to saves or the database.
- **Tools:** `npm run emote-video` films all 33. `node tools/emote-tracks.js` makes the sounds of the three.
- Tested: 553 unit tests, the autopilot, the co-op check, the emotes in the real game beside the reference films, every menu and the DEV skin, in Chrome. The Windows part compiles, but it was not played there. Nobody has listened to the sounds in the game. The first emote played in a world still holds one frame for about a third of a second, while the contractor is built.

## 1 January 2027: Real songs for the emotes, and mysteries worth earning

- **Songs:** all ten dances play a real song the owner chose, and move at its tempo. Who made them is listed under Settings, Sound, and in the credits.
- **Paid in Recognition** replaces Memo Rain: the contractor flaunts certificates of recognition, and goes round without a pause. Its key is the same, so nobody loses it.
- **Ticked Every Box** ends with the ticks rising off the paper and becoming one great gold tick in a beam of light, with its own sounds.
- **Hands** hold the clipboard, the letter and the coffee mug properly. White Glove turns the arm more and the wrist less. The mug was never drawn before, and now it is.
- **Voices:** Wave, Briefly has a greeting, and the tut-tut is in the player’s own higher voice. Both are made from the owner’s recordings.
- **Dust** no longer sounds like snow under boots, in emotes and in the game: steps and landings are a soft thud and a scuff. Ice still crunches.
- **Mysteries:** Diary clerk, the three planet skins and Super Senior join the five mystery skins. All ten are one flat gray outline named ??? until earned. Five emotes are mysteries too, and are not shown at all. The achievement that opens each is visible, unless it is a secret itself. The Guide follows the same rule.
- **Tools:** `npm run emote-video` films every emote with sound in one go. `npm run emote-songs` cuts the songs. Whole songs stay out of Git and the Windows app.
- No change to saves, the database or the co-op protocol number.
- Tested: 550 unit tests, the autopilot, the co-op check, emotes in the real game, every menu, every skin, and the loudness check, all in Chrome. Nobody has listened to the new sounds yet, and it was not played in the Windows app. Boots still slide for a moment in a few older emotes.

## 1 January 2027: TESTER accounts, separate from DEV

- **TESTER accounts:** more than 25 confirmed bugs and accepted suggestions now earn a TESTER account. It gives a `[TESTER]` tag, the DEV skin and testing worlds. Testers earn every other skin and emote by playing, and secrets stay hidden from them.
- **DEV accounts** are full admins, for the owner and people they trust completely. They keep every skin and emote, and the Developer or Player switch.
- **GitHub:** both forms, the README and the two labels say so. Nobody had earned an account under the old wording.
- **Database:** run `infra/supabase/profiles.sql` again to add the `is_tester` column. Until then the game works as before, with no testers. No change to saves or the co-op protocol number.
- Tested: 548 unit tests, three of them new, the co-op check, and photographs of both name tags. Not played in the Windows app or with a real tester account.

## 1 January 2027: DEV accounts for playtesters, and a player’s view for developers

- **Developer or Player:** developers have a switch at the top of the Profile page. As a player, the whole game is what any player gets: no `[DEV]` tag, locked skins and emotes, hidden secrets and no testing worlds. The crew sees the same. Switching back restores the skin and the emote wheel. The choice stays with the account.
- **DEV accounts:** both forms on GitHub and a new Playtesters section in the README say what more than 25 confirmed bugs and accepted suggestions earn: the DEV skin and tag, every skin and emote to try, and testing worlds. They also say that the owner decides what goes into the game, and that it gives no access to code, servers or other accounts.
- **Testing worlds** now need a DEV account. Before, the Windows app showed them to everyone. `?testing` in the address still works on this computer.
- No change to saves, the database or the co-op protocol number. Live servers need this update before the switch appears.
- Tested: 545 unit tests, five of them new, the co-op check, and switching on the title screen and in the pause menu of a testing world in Chrome. Not played in the Windows app. The forms can only be seen once they are on GitHub.

## 1 January 2027: Robot requests, receivers and the robot controller

- **Robot requests:** each dock asks for a number of Crumbs, Mother Mops and Orbital sweepers, and has a high, normal or low priority. Spare robots go first. A high dock can take robots from docks below it, equal docks share a shortage fairly, and a clean dock lends its robots out until dust returns. This replaces the buttons that called Crumbs from another dock.
- **Shortages** show at the dock, and the shop adds them up with a button that buys that many.
- **Receivers** catch everything that is fired: launchers, big robots, the Titan harvester, the Vacuum bomb, the orbital strike and Return to sender. From robots they take more capsules a minute than a hopper. Hoppers Mk.3 and up still catch, so nothing already built stops working.
- **Robot controller:** a new hotbar tool from a Quarry advancement. Right click shows the robots from above, with a mark on each one. Pick a dock to see lines to its robots, its orders and what they are doing. Robots can be bought and upgraded from it too. The camera pans, zooms and turns, and the launcher network’s camera can now turn as well.
- **Two hands:** the robot controller and the resource monitor are held with a glove on each side, the same in first and third person. Before, the monitor was in one hand in first person, and in third person there was nothing in the contractor’s hands. The third-person hold is `screen` in `HOLDS` in `src/data/motion.js`, and where the gloves go in both views is `SCREENS` in `src/render/hand-tools.js`.
- New fields on docks, `wanted` and `rank`, are optional, so saves stay at version 20. A dock whose Crumbs were told to stay now asks for the number it has.
- Tested: 532 unit tests, the co-op check, the autopilot on all three planets, the balance simulator, the menus, and clicking through the controller, the dock panel and the launcher view in Chrome. With 2,000 robots and 100 docks that all ask for more, requests add no measurable time to the simulation. The balance times moved by less than a minute. Not played in the Windows app.

## 1 January 2027: Waypoints

- Click the globe to set a waypoint, and click the waypoint to clear it. Dragging still spins the planet.
- A line under the small map says which way it is and how far, and a yellow diamond marks it on the map. The diamond waits at the rim while the place is off the map.
- Each contractor has one. It is saved with the world, and in co-op the crew see each other’s on the globe.
- The field on the contractor is optional, so saves stay at version 20.
- Tested with four new unit tests, and by clicking, dragging and clearing on all three planets in Chrome, with Regions on and off. Not tried in the Windows app.

## 1 January 2027: Dust that looks like what it is

- Each region keeps the colour of its own dust for most of the way to its edge, and blends with its neighbours only in a soft, uneven band along the border. Before, half of a border region already looked like the dust next door.
- Regions in the middle distance and on the horizon follow the same rule. The globe is unchanged.
- The brush ring lies over bumps in the ground now, so no part of it is buried.
- Looking for cave-ins takes about 1 ms instead of up to 10 ms.
- The autopilot clears unused memory before it counts, so the 500 MB check measures what is in use. Before, the same build could read 350 or 580 MB.
- Tested: 523 unit tests, the co-op check, the autopilot on all three planets, the balance simulator, the menus and the sound levels. The balance simulator does not know about cave-ins yet, and it gives the same times as before this work. Not played in the Windows app.
- The numbers are in `BIOME_EDGE` in `src/data/scenery.js`. `npm run look -- --only=border` photographs four kinds of border.

## 1 January 2027: Orders for docks and launchers, and night vision

- **Dusts at a dock:** each robot dock has a list of dusts to sweep, and any number can be picked. Its Crumbs go to the nearest one. Crumbs on the way to a dust that was just switched off turn round.
- **Crumbs at a dock:** a dock can call Crumbs from another dock. Called Crumbs stay there when the work runs out, unless the dock’s switch says they may move on.
- **Launcher network from above:** a launcher’s panel has Choose from above. The camera looks down, every launcher and receiver has a label, and a click says where capsules go. Another launcher can be picked from there too. Drag, scroll and the walking keys move the camera.
- **Names:** receivers, launchers, docks and hoppers can be named in their panels. A name is up to 24 letters and is only ever shown as text.
- **Night vision** is sold once at the research lab from Foundry, for 8 photocells, 50 wire and 20 iron plates. N switches it. It brightens only what is dark, and every kind of dust keeps its colour.
- New fields on buildings, `dusts`, `stay` and `label`, are optional, so saves stay at version 20.
- Tested with unit tests for the docks, the calls, the names and the orders, and by looking at and clicking through each screen in Chrome. Not tried in the Windows app.

## 1 January 2027: Building, belts and machines from the improvements list

- **Hammer:** it reaches 140 m instead of 250 m. T switches upgrade mode on and off, and it works on machines as well as belts, as fast as you can click.
- **Belts** start at the best Mk. the hub can pay for. − and = change it, and the choice is kept until a better belt is unlocked.
- **Ports:** a belt goes to the port nearest to where you look, and snaps to one from 1.4 m away. The port it will use is drawn larger, and the card names it, such as the splitter’s left output.
- **Filter and priority splitters** have three outputs. Their panel picks which one gets the chosen goods, or fills first. A yellow arrow marks it on the building.
- **Samples by the slots:** a machine with a recipe shows each ingredient on a small shelf by the slot it belongs in. A filter shows what it picks out.
- **Leftovers:** changing a recipe drops anything the new one cannot use in a package beside the machine. A slot no longer takes two ingredients, and older saves are sorted out at the next change of recipe.
- **Power lines:** a pylon shows what it will join before it is placed, in amber when nothing there makes power. Looking at a machine shows its own cables to the grid, not the distant source.
- **Launcher paths** show only while you look at a launcher or a receiver, and then all of them show.
- An achievement banner says what you did to earn it.
- Weights and counts are whole numbers everywhere.
- Saves are unchanged. An older filter keeps sending its pick out of the same side.
- Tested with the unit tests, three of them new, and by looking at each of these in Chrome with `npm run look -- --only=hammer`.

## 1 January 2027: Better sweeping, and tools that come to life

- **Flow:** sweep without stopping and the tool gets faster and a little wider. The dust rolls ahead of the brush, the ring warms and the brush sings higher. There is no meter.
- **Cave-ins:** sweep a loop round a whole region and everything inside comes down at once. Small circles do not count.
- Both are research lines with two more ranks at each colony level. A testing world has a switch for each, under Sweeping.
- Finishing regions close together plays a rising chime and a bigger ring of light.
- **Suit modules:** Domino and Overtime are replaced by the Cheese wire, which cuts dust where you run, and Return to sender, which posts a full tank to the nearest hopper or hub. Saves are changed over when they load. This is save version 20.
- **Vacuum bomb:** it clears 2 regions around it instead of 3, and needs a hopper or a hub in range before it can be thrown. The pin is pulled, the bomb is thrown and its ports flash before the dust rushes in.
- Tools work while you hover.
- **Tool animation:** the pulse charges ring by ring and kicks, the strike dish unfolds and looks about, the resource monitor is raised to be read, the leaf blower starts on the third pull, the steam lance steams, and rollers, tines, coils, jaws and burners all move. Dust streams into the vacs. The crew see the same. Everything holds still with reduced motion.
- The contractor in the skin picker gives the real Wave emote, so the arm is no longer twisted.
- `npm run moments` films all of it.
- Tested with the unit tests, and by looking at film strips of every tool in the real game.

## 1 January 2027: Version number

- The main menu and the pause menu show the version, such as 0.3.2. The last part goes up with every commit to `main`.
- `-dev` after it means that copy holds work that is not on `main` yet.
- The website, `npm start`, the Windows app and its installer all use the same number. It comes from `tools/version.js`.
- The bug report form has an optional box for it.
- Tested with unit tests and pictures of both menus. The website and the Windows installer pick it up at their next update and build, and have not been tried yet.

## 1 January 2027: Suggestions from playtesters

- A second form on GitHub is for things that work but could be better. It asks for a heading and a short description, and an image is optional.
- `npm run playtesters` also counts suggestions labelled `accepted`. Bugs and suggestions add up towards the same total of more than 25, and an issue with both labels counts once.
- Nothing in the game changed.
- Tested with unit tests, and the counter against GitHub.

## 1 January 2027: Bug reports from playtesters

- A bug report form on GitHub asks for a heading, a short description, and an image or a ticked Not applicable.
- A form cannot require one or the other, so a GitHub Action checks each new report. If both are missing, it asks for an image and adds the `needs image` label until the report is edited.
- `npm run playtesters` counts the issues labelled `confirmed` for each person, and marks anyone with more than 25.
- Nothing in the game changed.
- Tested with unit tests, and the counter against GitHub. The form and the Action can only be tried once they are on GitHub.

## 31 December 2026: Emotes

- 30 emotes. Hold T for a wheel of eight, and move the mouse or press a number to choose. Tap T to play the last one again. Walking, sweeping, jumping or opening a window stops it at once.
- The camera steps out to show you from the front. Settings, Display can turn that off.
- Four are free. The other 26 are opened by achievements that already exist, and older accounts have theirs at once. Three are secret.
- The Profile page has an Emotes tab. The large contractor plays each one, and you choose what goes on the wheel.
- In co-op, everyone nearby sees and hears them. Press E to answer a high five or join a conga line. The server refuses an emote the account has not earned.
- Every emote has sound effects from real recordings, and ten have music. The music is simple guide beats until the owner picks songs. Settings, Sound can turn it off.
- Eight skins join in with one emote each.
- With reduced motion, an emote is one still pose.
- Fixed after review: in Wave, Briefly the elbow now stays still while the forearm rocks over it, and in The Raise the arms go straight up from the letter and straight back. `npm run emotes` now looks for elbows that swing against the hand, and `-- --film` makes a film of every emote.
- No change to saves or the database. Co-op pages and servers must be the same version, because the protocol number went up.
- Tested: all unit tests, 16 of them new and about emotes, the co-op check with four players and a slow network, and pictures of all 30 in the plain suit and the three bulkiest skins. In Chrome: the wheel by mouse and number keys, stopping by walking (about 20 ms), and one song for a minute without slipping. Posing four dancers takes about 0.8 ms a frame.
- Left over: nobody has listened to the sounds in the game yet. A boot slides for a moment in High Five, The Other Way Up, The Raise and the conga. Not yet played in the Windows app.

## 31 December 2026: Guide and arrival tutorial

- **Guide** replaces Help in the pause menu. Its tabs are Mission briefing, Stages, Control cheat sheet, Upgrades, Buildings, Achievements, Skins and emotes, and Memos and finds. Start this world over is at the foot of the mission briefing.
- **Settings** is one button in the pause menu now, with Display, Graphics, Sound and Controls as tabs on its page.
- **Stages** explains what each colony level is for, lists what to do in it and ticks off what is done, then shows the colony project and everything to unlock as trees.
- **Nothing is given away early.** Later stages, later project phases, the rest of a series of achievements, and secret skins and emotes stay hidden until the game would reveal them. The rules are in `src/ui/guide-text.js`.
- **Tutorial:** after the opening, Ledger explains the game, the first steps and where the Guide is. E turns to the next line. Crew who join a world get a shorter one. Anyone who leaves partway through hears it again, as long as the world is still new.
- The Guide on the title screen has only the briefing and the cheat sheet. The old Help page there had lost its key names and its list of controls.
- `tools/unlock-tree.js` and the Guide share `src/ui/guide-tree.js` and `src/data/guide.js`.
- Tested with the unit tests, the co-op check, photographs of every Guide page, and a play through the tutorial in Chrome. Not tried in the Windows app. The Guide pictures show a new world and a creative one, so the stages in between are covered only by unit tests.

## 31 December 2026: Unlock tree for reference

- `plan/unlock-tree.html` shows every unlock, achievement and milestone as a tree, with what each one takes. It gives away the secrets.
- `node tools/unlock-tree.js` writes it from `src/data/`. It stops if anything is left out or a link leads nowhere. Nothing in the game changed.

## 31 December 2026: Lively movement, real grips and crouching

- Everyone moves with weight. Steps bound and land, the body leans into speed and turns, and it breathes, looks about and settles when it stands still. This is the same for you in third person, the crew, the Shadow shift hologram and the large skin on the Profile page, who also waves.
- Every tool has its own way of working: brushes scrub, brooms push, the pick chops and vacs sway. In first person tools swing behind your view, dip when you land and kick when they work.
- From outside, gloves close around the real handle of every tool, and the arms follow the tool. Elbows bend only the way elbows do. The pick stays clear of the helmet, and the Rotary breaker stays level with the ground.
- The hose of a backpack vac runs to the backpack and swings as you move.
- A driver in an open seat leans into turns, sinks back when the vehicle pulls away, is bumped about by the ground, and keeps both hands on the wheel.
- Hold Ctrl on the ground to crouch. It is slower and lower, and the crew can see it. In midair the same key is still Ground pound. Settings, Controls can change it to press once.
- With reduced motion, everyone keeps still poses.
- Tested: all 478 unit tests, two of them new and about crouching, the co-op check, and photo checks of the hands, skins, menus, close-ups and every grip. The owner approved the film. Posing one person takes about 0.01 ms a frame, or 0.08 ms with a hose. Not yet played in the Windows app.

## 31 December 2026: Moving skins move in first person

- Your own sleeves and cuffs now move when you wear a moving skin, with every tool and while carrying goods. They use the same clock as the view from outside, so both show the same picture.
- The Firehose coat’s cuff lights are there in first person too.
- The Small warden, Medium warden and Belt planet only move on the legs, chest and hat, so their arms stay still, as they do from outside.
- With reduced motion, the sleeves hold still.
- Tested: all 476 unit tests, one of them new, the co-op check, and pictures in Chrome of eight moving skins at three moments, and of the larger tools and carried goods in one skin. `npm run skins` now takes these pictures. Not yet played in the Windows app.

## 31 December 2026: Opens in full screen

- The Windows app opens in full screen. Turn it off under Settings, Display, and the app remembers.
- Full screen now belongs to the app window, so Escape opens the menu without leaving it.
- Nothing changes in a browser, which can't start in full screen.
- Tested: all 475 unit tests, one of them new, the co-op check, and the real app window: opening, Escape, turning full screen off, opening again, and turning it back on.

## 31 December 2026: Sign out on the Profile page

- The Profile page says who is signed in, with a Sign out button, on the title screen and in the pause menu. Before, it was only on the Join a crew page.
- In a world on this computer, your figures are written down before you are signed out. In a co-op world, leave first.
- Tested: all 475 unit tests, the co-op check, and signing out from the pause menu in Chrome at two screen sizes. Both checks now cover it.

## 31 December 2026: Hair with weight

- The Super Senior's hair is simulated. It streams back when he runs or drives, swings on when he stops, whips round when he turns, hangs when he looks down, lifts when he falls, and settles back into its comb-over. It lies on his head and shoulders and never goes into them.
- It works for you in third person, for the crew in co-op, in an open vehicle, and on the Profile page, where turning him swings it. Slow turns are made livelier there, so that it shows. With reduced motion it stays combed.
- Tested: all 474 unit tests, two of them new and about the hair, the co-op check, and in Chrome walking, stopping, strafing and jumping in a real world, and dragging and tilting him in the Profile page’s preview. Driving, jets and fast turns were filmed on a test stage. The simulation takes about 0.4 ms a frame for each person in this skin. Not yet played in the Windows app.

## 31 December 2026: The rarest skins move

- The ten rarest skins and the developer skin have moving textures and moving parts: toothpaste stripes, running rain, a passing day, hose water, a turning planet, creeping dust, a parade sash, regions turning clean, a rocket launch, running pinstripes and a debug view.
- The Firehose coat's nozzle hangs still and never sprays.
- The Super Senior has a receding hairline and a thin comb-over. It lies on top of his head, without going into his scalp.
- The large skin on the Profile page moves too. With reduced motion, every skin holds still.
- A hidden mystery skin stays grey and still, so it gives nothing away.
- Every moving skin stays within the limit of 16 draws. The most is 15.
- Pictures and a film are in `plan/style-refs/rare-skins/`.
- In an open vehicle, a driver in one of these skins keeps moving too. This costs about 12 more draws while they drive. Other skins are still baked into the vehicle.
- Tested: all 473 unit tests, the co-op check, and in Chrome every one of these skins in third person, flying, working and driving, and two of them on the Profile page’s preview. Drawing took under 2 ms a frame on the large planet. One sign-in test failed once and then passed every time; the likely cause is a random port that `fetch` refuses, which is not proven. Not yet played in the Windows app.

## 31 December 2026: See yourself

- C changes the view on foot: from behind, then from the front, then back to your own eyes. Your skin, your tool and your jets show as the crew sees them. The key can be changed in the pause menu.
- The camera stays out of walls, rocks, domes and the ground. With a wall in front of you, the front view moves round to find room.
- The dot still marks what you use, and your reach is the same. Building goes back to first person while you place things. Vehicles keep their own camera.
- Tested: all 471 unit tests, the co-op check, and the three views in Chrome on foot, sweeping, jumping, inside Landfall, with the hammer, and in and out of a vehicle. Not yet played in the Windows app.

## 31 December 2026: Story fixes

- The HUD stays hidden for the whole of every story scene. Closing the pause menu could bring it back, and could also hand the controls back during a scene.
- The poster the boss points to at the promotion is the BCI Off-World one from the opening, now “Still hiring anyone.”
- Ledger's memo about the Earth rocket no longer mentions Venus, and one achievement no longer says you are not paid.
- Tested: all 469 unit tests, and the three scenes started from the pause menu in Chrome. Not yet played in the Windows app.

## 31 December 2026: Recorded voices

- You, the boss and Ledger have voices. Each of the 31 story lines plays its own recording every time. Ledger's jokes, memos and achievement remarks pick a take that fits their mood, never the same one twice in a row.
- You and the boss are the owner's recordings, pitched to suit. Ledger's short, teasing gibberish is made in code.
- Lines type slowly enough to keep up with the voice, and a line waits for its voice to finish. The first press shows the whole line, and the next one cuts the voice and moves on.
- If a recording can't be played, the old code-made gibberish and chirp still work.
- `npm run import-voices` puts finished takes into `media/voice/`. The raw recordings in `media/dialogue/` stay out of Git and out of the Windows app.
- Tested: all 468 unit tests, both story scenes played through in Chrome with every recording checked, the co-op check and the loudness check. Not yet played in the Windows app.

## 31 December 2026: Twelve suit modules

- Recall is gone. **Grapple line** takes its place and its key: press R at a rock, ruin or building within 60 m and it pulls you on top. Saves that own Recall get it free.
- Six more modules: **Packing arm** (Foundry), **Dust skates** (Quarry), **Shadow shift** and **Storm coat** (Glassworks), **Domino** and **Overtime** (Frostline). The suit still has at most four slots.
- The shop now lets a creative suit hold every module, as the rules already did.
- Hints for a module’s key follow the key you chose.
- Save version 19. `npm run closeup -- --only=modules` photographs the modules.
- The boss’s watch stays on his wrist. In the opening you look at your helmet’s visor, then your arms roll it forward and lift it on.
- A co-op world from a test server on this computer can move to real accounts. Crew who sign in with the same name get their old contractor back, and `npm run server -- --adopt=CODE` gives the world itself to the first person who signs in.
- Tested: unit tests, co-op check, autopilot on all three planets, balance simulator and menu pictures. Not yet played in the Windows app.

## 31 December 2026: One kind of world, one look, and rougher ground

**Worlds and co-op**
- Single-player and co-op worlds are the same thing. Open any world for co-op from the pause menu, and close it to others from the world list to take it home. This computer keeps a spare copy.
- `npm run desktop` uses the live servers. Add `-- --local` for the ones on this computer.
- Story scenes carry on when someone joins, leaves, is kicked or loses the connection. Ledger waits until you are on Mars.
- In the opening, hands hold the helmet and the fingers stay on the edge of the site plan.
- `PROTOCOL` is 11.

**Screens**
- The pause menu fills the screen, with the controls on the left 40% and the open page over all the rest. Every other window has the same look, in the middle of the screen.
- A large skin stands beside the Profile page. It turns slowly, and you can drag it.
- Fixed the huge capsule and salvage icons on things you can't buy yet.
- Nothing in the interface can be highlighted, except text you are typing.
- `npm run menus` photographs every screen.

**Ground**
- Hollows, ridges and lumps up to about a metre deep between the hills. Buildings stand level on footings. Landfall, bases, rocks and landmarks keep level ground.

**Getting stuck, and vehicles**
- Ground pound onto a roof or a rock never ended, so you could not walk, jump or fly. It now ends when you land.
- The pause menu has **Back to Landfall**. It works from anywhere, in co-op too, and leaves your vehicle where it is.
- Wheels, the Dune roller's drum and the Titan's tracks turn with the ground, and opposite ways when turning on the spot.
- The mouse panned the wrong way in vehicles. Fixed, with **Invert left and right in vehicles** under Controls.

**Direction**
- Only the Windows app will be released. Phones and the web are no longer targets.

**Tested:** all unit tests, `npm run coop-check` with four windows, the autopilot on all three sizes, the balance simulator, and pictures of the menus, story, factory, robots and vehicles. A full large world of 11 MB opens for co-op in about a second on this computer.

**Left over:** the live servers need this version before anyone can open or join worlds on them. The balance simulator still reports campaigns longer than the targets, which waits for Stage 9.

## 31 December 2026: Sign-in address, account emails and the app icon

- Signing in on the live site failed because its settings held the database address, ending in `/rest/v1`. The game, the servers and the tools now accept either address.
- Six account emails in the game's look, in `infra/supabase/emails/`. `npm run emails` makes them, and `-- --apply` sends them to Supabase.
- The app icon and the browser tab icon are a picture of the game's own globe. `npm run icon` makes them.
- The Windows build now notices a changed icon, and the installer has the globe too.

- `npm run infra apply` replaced the server's private storage address every time, which locked the server out of its settings and its second copy of the worlds. It now keeps the address, and the server still takes a git push when its settings can't be fetched.

**Left over:** the emails are not in Supabase yet. That needs a mail sender with its own domain, and an access token.

## 31 December 2026: Plan 28, accounts with a profile, and 26 skins

**Accounts**
- Sign-in can resend the confirmation email and change the crew name.
- A signed-in player has a profile, the same in every world: lifetime figures, account achievements and skins. It is on the title screen and in the pause menu.
- Only the co-op server writes profiles. Playing alone queues progress and sends it when a server answers.
- Playing without an account is unchanged. The six suit colours stay there.
- The Windows app asks the live site for its settings when it starts, and says so when it is too old for the server.

**Achievements**
- 67 account achievements, 12 of them mysteries that show `???` until others are earned.
- Percent-clean achievements at 1, 10, 25, 50, 75 and 100%, separate for small, medium and large. Older saves keep what they earned.
- Every displayed name is rewritten. No key changed.

**Skins**
- 25 skins to earn, and one for developers. Six of them move. Five stay grey in the locker until their mystery opens.
- Developers show `[DEV]` by their name and may wear any skin. That earns nothing.
- `npm run skins` photographs them all.

**Network**
- `PROTOCOL` is 10. The save version did not change.

**Autopilot**
- It packs the small toothbrush tank, and no longer parks vehicles on top of the player.
- Taking hold of the interact button while the mouse was locked raised an error on small planets. Fixed.

**Tested:** all unit tests, `npm run coop-check` with four windows, and the autopilot on all three sizes, with all of plan 27 merged in. A signed-in solo world was played against a local server.

**Left over:** nothing has run against the real Supabase project, Oracle Cloud or an installed Windows app. That needs `infra/supabase/profiles.sql` to be run, `SUPABASE_SERVICE_KEY` in `.env`, and Terraform.

## 31 December 2026: Plan 27, terrain, collision, hands, tools, cinematics and testing worlds

**What you bump into**
- Collision now reads the same shapes the picture is drawn from: Landfall's dome, the restored bases, the solar tables, the yard, every building, and every rock. You can walk over the domes and stand on the panels.
- Anyone still stuck inside something for about a second is sent back to Landfall and told so. In co-op only they are moved.

**Ground**
- Hills are higher (5 m to 7.5 m) and ripples stronger. Large rocks stand in groups, each biome in its own way. Loose stones, cracks and chips lie about without blocking anyone. Dust totals stay close to before.
- Saves are version 18 and the co-op protocol is 9. Older saves load and keep their buildings and finds.

**Tanks, packing and power**
- Mk.1 tanks are 2, 8, 20 and 45 kg. Q still packs the whole tank, after 0.8 seconds. Packing speed is a new research line.
- Looking at anything on a power grid draws faint lines from its sources.

**Contractor and tools**
- Rounder gloves, sleeves and body, so another contractor matches the arms you see on yourself. Goods are carried in a real hand.
- All 26 tools were rebuilt with ribbed grips, bolts, seams, hoses, gauges and proper bristles. The grit pick swings like a pick.
- The boss's cup has a handle, and he holds it. Whirl grit looks thrown, not laid out in a spiral.

**Scenes and speech**
- Everyone breathes, blinks, shifts and reacts. The hands in the opening close around the broom, which sweeps in proper strokes.
- You and the boss talk nonsense while your lines type. Ledger chirps once as he starts a line.
- The promotion name tag and the credits use the name on your account, if you are signed in.

**Testing worlds**
- New world has a Testing world button in the Windows app, or in a browser at `http://localhost:8000/?testing`. It starts like a contract.
- Pause, then Testing: fill the hub, take everything for this level, finish an advancement, a phase or a level, jump to any phase up to Super Senior Janitor, or play a scene. Going back starts the world over.
- They earn no achievements, say Testing on the world list, and co-op servers refuse the orders.

**Fixed on the way**
- On a phone held sideways, the planet list on Create world had no height, so no size could be chosen. The title pages now scroll.

**Tested:** 352 unit tests, including a skip from Landing to every later phase and a reload of each. The autopilot on all three planets: about 240 fps, and the simulation under 0.4 ms. One of three large-planet runs measured 519 MB against the 500 MB budget with 2,000 robots; the last repeat measured 329 MB, because the check counts memory the browser has not collected yet. `coop-check`, `look`, `rocks`, `hands`, `closeup`, `story`, `weather`, `listen` and the balance simulator all ran clean. The opening, the ride home and the crew's view of it were each played through. The testing panel was used on small and large planets, and on a phone-sized screen. Not run in the Windows app itself.

**Left over**
- `npm run sim` still reports a campaign well over the targets (26.4, 70.6 and 210 hours). Plan 27 added about 0.1 hours or less. Balance is parked in Stage 9.
- How the nonsense speech and the chirp sound is for the owner to judge.

## 31 December 2026: Plan 27 drops the later hex-size notes

**Plan**
- Removed the “Hex size, left for later” section from plan 27. That section still analysed growing regions to 18 m.
- Plan 27 keeps regions at 12 m. No gameplay code changed.

**Tested:** plan documents only. The game was not rebuilt for this writing pass.

## 31 December 2026: Stepped Mk.1 tank sizes

**Plan**
- The other Mk.1 brushes step up from the 2 kg toothbrush: hand scrubber 8 kg, push broom 20 kg, wide broom 45 kg.
- Today those tanks are 50 kg, 90 kg and 140 kg. Leaving them there would make the scrubber a 25 times jump from the toothbrush.
- Each next Mk.1 tool stays a clear upgrade, without a jump of many times the last tank. No gameplay code changed.

**Tested:** plan documents only. The game was not rebuilt for this writing pass.

## 31 December 2026: Whole-tank packing, short delay

**Plan**
- Q packs everything from the tool tank into the backpack at once. The pack action takes about 0.8 seconds at the start. Packing speed research shortens that delay.
- Packing is not timed per capsule. The start takes a bit longer. Campaign length stays close to today’s targets.
- Toothbrush skins stay about 5 hours of straight toothbrushing. No gameplay code changed.

**Tested:** plan documents only. The game was not rebuilt for this writing pass.

## 31 December 2026: Tiny toothbrush tank, timed packing, 5-hour toothbrush skins

**Plan**
- The toothbrush holds 2 kg, in the 1 to 3 kg range. It holds 25 kg today.
- Q packing takes about 0.6 seconds per capsule at the start. Hold Q to keep packing. Packing speed research shortens that time.
- Each toothbrush skin takes about 5 hours of straight toothbrushing. By Toothbrush. By Choice is retuned to that grind. The frost toothbrush mystery becomes Heritage Brush, After Hours, because Mk.1 still sweeps red dust only.
- Plan 27 ships the tank and packing change. Plan 28 ships the toothbrush grind. No gameplay code changed.

**Tested:** plan documents only. The game was not rebuilt for this writing pass.

## 31 December 2026: Mystery achievements and hidden rare skins

**Plan**
- Plan 28 adds 12 new account-wide mystery achievements. Campaign achievements stay visible. Mystery criteria stay hidden until other achievements are earned.
- Five rare skins move onto the hardest mysteries: Toothbrush hero, Firehose coat, Belt planet, Halo ring, and Storm slicker.
- In the locker, a mystery skin starts grayed out with only a little of the look showing. After the criteria unlock, the full skin is visible and still locked. It becomes wearable only after the mystery is earned.
- The account tree is 67 achievements. No gameplay code changed.

**Tested:** plan documents only. The game was not rebuilt for this writing pass.

## 31 December 2026: Developers can try every skin

**Plan**
- A developer account can wear every skin on the Profile page, including locked release skins, without earning the achievements.
- Trying a skin does not grant the deed or a permanent unlock. If the developer flag is later turned off, a worn skin the account has not unlocked falls back to Company white, or to another unlocked skin.
- Normal signed-in accounts still wear only unlocked skins. No gameplay code changed.

**Tested:** plan documents only. The game was not rebuilt for this writing pass.

## 31 December 2026: Achievement earn rules listed with the name changes

**Plan**
- Plan 28’s name-change list now says how each world, percent-clean, account, and postgame achievement is earned, including scaled counts and the hold window.
- Plan 08 tables now show the same scaled counts, the ten-robot floor for They Look Down on Me Now, and the hold window. No gameplay code changed.

**Tested:** plan documents only. The game was not rebuilt for this writing pass.

## 31 December 2026: Achievement name changes listed in plan 28

**Plan**
- Plan 28 now lists every displayed achievement name change: the 100 live world achievements, the eighteen size-named percent-clean rows, the 55 account achievements, and the postgame hold.
- Keys stay. No gameplay code changed.

**Tested:** plan documents only. The game was not rebuilt for this writing pass.

## 31 December 2026: Depressing comic achievement names

**Plan**
- Every displayed achievement name, world and account, is rewritten to be funny in a depressing way.
- Keys stay. Spotless remains the design name for finishing every region. No gameplay code changed.

**Tested:** plan documents only. The game was not rebuilt for this writing pass.

## 31 December 2026: 1% and 10% clean, bleaker percent names

**Plan**
- Plan 28 now includes 1% and 10% clean achievements, still split by small, medium and large, both per world and on the account.
- Percent-clean names are dry and a little bleak, such as Small: Statistically Dirty and Large: Clean Until Further Notice.
- The account tree is 55 achievements. No gameplay code changed.

**Tested:** plan documents only. The game was not rebuilt for this writing pass.

## 31 December 2026: Percent-clean achievements by world size

**Plan**
- The live game has Quarter Planet, Halfway There, Three Quarters and Spotless. Those four use the same names on small, medium and large, and the account tree only had Spotless per size.
- Plan 28 now splits percent-clean into twelve world achievements and twelve matching account achievements: 25%, 50%, 75% and 100% on small, medium and large.
- The account tree is 49 achievements. No gameplay code changed.

**Tested:** plan documents only. The game was not rebuilt for this writing pass.

## 31 December 2026: Plan 28 skins and account achievements

**Plan**
- Plan 28 now ships 25 release skins, plus the exclusive developer skin.
- The account achievement tree is written out: 40 achievements with keys, earn rules, and which skins they unlock. World achievements stay.
- No gameplay code changed.

**Tested:** plan documents only. The game was not rebuilt for this writing pass.

## 31 December 2026: Testing skip in plan 27

**Plan**
- Plan 27 now includes a testing-only campaign skip. The owner can advance through every phase and tool as quickly as they want, with no resource or delivery blockers.
- Creative stays the all-unlocked sandbox. Contract stays the normal campaign. No gameplay code changed.

**Tested:** plan documents only. The game was not rebuilt for this writing pass.

## 31 December 2026: Plan numbers match build order

**Plan**
- Renumbered the upcoming plans so the numbers follow the live order: plan 27 is terrain, collision, hands, tools, whirl grit and cinematics; plan 28 is the exclusive alpha; plan 29 is logistics; plan 30 is wildlife.
- Related plan files, the live roadmap, open questions, and `AGENTS.md` now use those numbers. No gameplay code changed.

**Tested:** plan documents only. The game was not rebuilt for this writing pass.

## 31 December 2026: Terrain, collision, hands, tools, whirl-grit, and cinematic plan

**Plan**
- Wrote `plan/27-terrain-collision.md`: a little more ground height, grouped rock and ice formations, small terrain details, collision that matches the drawn shapes, power ghost lines, and a stuck-to-spawn fallback. Regions stay 12 m.
- Plan 27 also fixes the boss’s cup grip, gives contractor hands a little more shape, holds the grit pick like a pick, checks every other tool’s orientation, and scatters red-sand whirl grit so it no longer looks like a neat spiral of squares.
- Plan 27 adds a second cinematic animation pass, gibberish speech for the player and the boss, and a short Ledger chirp when he starts a line, including over achievements.
- Build order is now plan 27, then plan 28, then plan 29, then plan 30.
- Moved the long-game brief to `plan/future/26-long-game.md` so later-release plans sit apart from current work. That file stays the long-game source of truth and is kept updated as the game progresses.
- Related plan files, the live roadmap, and `AGENTS.md` now point at those paths. No gameplay code changed.

**Tested:** plan documents only. The game was not rebuilt for this writing pass.

## 31 December 2026: Blueprints and logistics plan

**Plan**
- Wrote `plan/29-blueprints-logistics.md`: a Quarry logistics network with logistics docks, logistics crates, builder robots, logistics robots, blueprint ghosts, an optional master builder drone overhead camera, and shop retirement for every robot kind.
- Plan 30 is wildlife and plan 28 is the alpha profile, so this work is plan 29. No gameplay code changed.

## 31 December 2026: Exclusive alpha profile plan

**Plan**
- Wrote `plan/28-alpha-profile.md`: finished sign-in, live OCI servers, Windows accounts, a Profile screen, lifetime stats, an account achievement tree, 15 skins, and an exclusive developer skin with a `[DEV]` tag.
- Skins are game-wide. Unsigned single player keeps world achievements and simple suit colours. No gameplay code changed.

## 31 December 2026: Martian wildlife plan

**Plan**
- Wrote `plan/30-wildlife.md`: optional native Martian wildlife, world-creation janitor presets, campaign dormancy, postgame factory raids, and defense that keeps cleaning as the main loop.
- World creation later gains Advanced knobs for wildlife, storms, and unlock mode. Presets: Noob Janitor, Novice Janitor, Professional Janitor, I AM JANITOR.
- Related plan files, open questions 70 to 78, and `AGENTS.md` now point at that later update. No gameplay code changed.

**Tested:** plan documents only. The game was not rebuilt for this writing pass.

## 31 December 2026: Press goods, roofs and metal wear

**Factory**
- Joined belts, including through splitters and mergers, fill to the last tile behind a machine. A store still holds a wrong ingredient back from a press or other multi-slot machine.
- A merger now sends goods the next machine cannot take all the way to the last tile of the outgoing belt, instead of piling them in the merger.
- A working press shows the goods of the current batch on the anvil, under the hammer.
- A machine panel names the goods actually sitting in each slot. If a leftover from the last recipe cannot be used, the panel says what the current recipe needs.

**Movement**
- You can land on machines, hoppers, ramps, splitters, mergers and every other raised thing except a belt, jump from them, and walk off the edge.
- Landing on the rim of a splitter or merger stays on the roof. Parked vehicles, rocks, landmarks and Landfall cabinets have a stand height as well.

**Look**
- Worn spots on large metal faces wander at several sizes, so the same blot no longer tiles every metre.
- Tools, suit modules, vehicles, robots and goods show pictures of their 3D models. The build hammer is included. Jump-jet nozzles point down.

**Tested:** 326 unit tests, the balance simulator, the autopilot on all three planets, and `npm run coop-check`. In Chrome: a jump onto a splitter and a merger that stayed on the roof; shop Tools, Suit, Vehicles and Robots with 3D pictures; Jump jets with the nozzles down; small, medium and large worlds with no console errors.

## 30 December 2026: Factory playtest fixes

**Belts**
- Goods fill every joined belt to the last tile when a machine is full or cannot take the item. The machine still refuses the wrong goods.
- A belt may leave only the end of a run and join only the start of a run. Side taps are gone; splitters and mergers still splice onto a run.
- Ramp towers and belt bridges can start or finish a join at those ends, including on the climb. Goods keep moving through a ramp onto the next belt.
- The blueprints and look-at lines say what a ramp tower and a belt bridge each do.

**Machines and power**
- A machine panel shows how much each batch takes, what it makes, and how many seconds it runs.
- Foundry now says the new machines need power, and that Landfall can run the first ones beside the hub.

**Look**
- Paint, rubber, glass, copper and iron now use different finishes. Iron plates and other bare metal catch the light, with rougher worn spots, while the models stay low poly.

**Tested:** 315 unit tests, the balance simulator, `npm run look`, `npm run rocks`, and the autopilot on all three planets. In Chrome: small, medium and large Creative worlds; the press recipe line; ramp tower and belt bridge look-at and blueprint text; iron plates, ingots, copper wire, glass and brick up close.

## 30 December 2026: I Want A Promotion

- The game is now called **I Want A Promotion**. The title screen, window and desktop app use that name.
- The title screen no longer says saves stay in this browser.
- The line under the title is now a random joke, such as “Promotions come with a price.”
- Tools, vehicles, robots and suit modules now show pictures of their 3D models on the hotbar, in the backpack and in the shop.
- The shop has a 3D view on the right. Drag it to turn the selected kit.
- The old drone no longer plays under the new tracks.
- The new music is slower and more spacious, with a light pulse still under it.

## 30 December 2026: Desktop wrap finds Cargo in an old terminal

- `npm run desktop` now looks in the usual Cargo folder if that terminal cannot see `cargo` yet.
- The desktop window stays open when the game is already being served on port 8000.

## 30 December 2026: Playtest fixes

**Co-op**
- Other contractors, vehicles, robots and belts move smoothly. They are drawn a moment behind the server instead of guessing ahead and jumping back. Goods in front of a full machine now simply stop.
- Dust you sweep no longer flickers back. The browser was replaying your sweeps from where you ended up, not along the way.
- Voice chat is gone. Text chat fits itself between Ledger's card and the tank, or under the colony bar when there is no room.
- Co-op protocol is 8. **Restart the co-op server** after updating.

**Building and factory**
- A belt can start at a machine's input or at one of Landfall's. Look at the side of the machine with the orange port. Ending such a belt on open ground works too.
- The wheel and R turn a belt that starts on the ground or on another belt, and the hotbar stays put.
- Colony projects share the hub's goods. Everything counts, you can still build with it, and it is only used when the whole phase is ready.

**Robots**
- They sweep only where dust is left, turn back when someone else finishes their region, and no longer dash or jump between jobs.

**Hands, story and Ledger**
- Hands are rebuilt. Fingers close around each handle, the thumb is on the correct side, and gloves are the same size with every tool. Long tools and vacuums take two hands.
- The boss opens the annex without his arm going behind him, and points and gestures with a natural wrist. The helmet goes on the right way round and nothing cuts through it.
- Ledger's wheels stand on the floor and on the dust.

**Rocks**
- Dust banks right up to large and medium rocks. Slabs have undersides, and large rocks reach down into uneven ground.
- Medium rocks stop you on foot. Jump over them, or drive.
- Saves are version 17. Older saves open.

**New tools:** `npm run hands` and `npm run rocks` take photographs.

**Tested:** all unit tests, with new ones for each fix; the old client fails the new dust test. The four-window co-op check, the autopilot on all three planets with 2,000 robots, the opening played through, and belts laid with the real hammer in Chrome. Nobody has played co-op on two real networks with it yet.

## 30 December 2026: Windows desktop wrap started

- The owner asked to start the Plan 24 Tauri wrap now, beside the other Mars work. The game stays JavaScript. The browser page stays.
- `npm run desktop` opens the current game in a Windows window. `npm run desktop-build` makes an NSIS installer that can fetch WebView2 if it is missing.
- The wrap copies the game files, uses local three.js and Barlow fonts, and writes `config.json` so co-op can still find a server. Quit on the title screen closes the window.
- **Checked:** 310 unit tests, a release build, the title screen and a small Creative world in the Tauri window, the browser game on localhost, the balance simulator, and the autopilot. Steamworks is later.

## 30 December 2026: Menu music, menu sounds and a random space playlist

- The title screen loops **Contract Call**, a brighter original track. Hover, press and Back on the menu have their own sounds.
- In a world, ten space tracks of about two and a half minutes play one at a time, at random, never the same twice running, with silence between them. The old drone stays if the files cannot load.
- The tracks live in `media/music/` and stream, so they are not decoded into memory. `node tools/compose-music.js` rebuilds them. `tools/audition.html` can play them.
- **Checked:** music and sound unit tests, the title screen and a creative world in Chrome, `npm run listen`, the balance simulator, and the desktop autopilot on all three planets. Title music measured −41.8 dB average. One dust-bank test was already failing in the other bug-fix work. `npm run listen` still printed two three.js `sigmaRadians` warnings. Phone-layout autopilot passed small, then missed medium simulation time and large fleet memory while that other work was still in the tree.

## 30 December 2026: Steam client planned as a Windows Tauri wrap

- Plan 24 now ships Steam as a Windows desktop app: Tauri with WebView2, wrapping the current JavaScript game.
- Electron, Godot and a Rust rewrite are no longer the Steam path. Mac, Linux and phones are out of scope for that client. The browser game stays.
- Question 48 is answered. Game code is unchanged. The wrap stays later work, after the Mars first release is playable.

## 30 December 2026: Plan 25 built. BCI sends you to Mars

**Story**
- A new Contract world opens with the BCI story, all from the player's own eyes: the office, the refused promotion, the rocket, Landfall and Ledger. It lasts about two minutes. Escape or Skip ends it. Space, Enter, E or a click finishes a line. Reduced motion shows stills. Creative worlds and saved worlds skip it.
- Ledger has a body. He lives on a dock by Landfall's north door. Press E for a joke, and E again to hear the briefing. Everything he says types into one dialogue box, which is also the suit radio.
- The Earth rocket unlocks at Frostline and stands beside Landfall. Once every region is clean it flies home for Super Senior Janitor, the credits, and back to Mars. Records can replay it.
- Someone who joins a friend's world skips Earth. Ledger rolls out to welcome them. When the host flies home, the crew watch the rocket go.
- Founding Day, Clause 14, the sleeping colonists and Red Planet Sanitation are gone. Memos, survey logs, finds and achievements 89, 96 and 97 tell the BCI story. All lines have permanent ids, in `src/data/story.js` and `src/data/memos.js`.

**Look**
- Every model is rebuilt by hand in one low-poly style: tools, vehicles, machines, belts, robots, rocks, landmarks, Landfall, the bases, people and rockets. Only the lost-property finds keep their old shapes. The imported model kits are gone.
- New colours, worn paint, softer light, and lamps that glow. **Glowing lamps** is a graphics setting.
- Crossing storms arrive as a wall of rolling dust, pass over you, and leave. The five local weathers each have their own shape.
- Jump jets, landings, vehicles and rockets throw up dust.
- The orbit view was drawing the planet seven times. It now draws it once.

**Rules**
- Dust starts right outside the hall. It lies at different depths and banks up around rocks, and never lies under anything solid.
- Buildings can stand on dust. Placing one sends the dust under it to the hub.
- Hold Jump to climb about 20 m, higher with research. Steer with the move keys. H hovers. There is a fuel gauge, and a Hover button on phones.
- Survey lines show only while scan is on.
- Fixed: a robot with a small tank could sweep the same clean strips for ever.
- Saves are version 16. Older saves open, keep their clean plaza, and are not sent back to Earth. Co-op protocol is 7.

**Tested:** 293 unit tests, a whole small planet played by commands from the toothbrush to the promotion, the autopilot on all three sizes on desktop and phone layouts, `npm run coop-check` with four windows, `npm run listen`, and the balance simulator. Nobody has played it from start to finish by hand yet.

**New tools:** `npm run story` photographs every shot, `npm run weather` photographs every weather, and `node tools/model-sheet.js` photographs models.

**Left over:** pacing is unchanged, so the campaign is still longer than its targets. That belongs to Stage 9.

## 30 December 2026: First-person storyboards for plan 25

- Remade all seven plan 25 storyboard sheets. Every frame is now what the player sees, with the line in the type-in box. The 33 single frames are in `plan/style-refs/plan-25/storyboards/frames/`.
- The player wears work clothes on Earth. The space suit goes on in the rocket.
- Replaced the Earth office picture. Added pictures of the boss, the boss's office and Ledger's faces.
- The frames are Blender scenes in `tools/storyboards/`, so any shot can be changed and rendered again.
- Plan 25 now says cinematics are first person. Game code is unchanged. No game tests were run.

## 30 December 2026: Scan is a toggle

- Scan stays a toggle. G turns survey lines on, and G again turns them off.
- The phone scan button also toggles.
- Game code is unchanged.

## 30 December 2026: Survey lines only while scanning

- Region survey lines stay hidden until the player scans.
- Scan stays on G, the key it already uses.
- Game code is unchanged.

## 30 December 2026: Dust around rocks, and buildings clear their footprint

- Placing a building now clears the dust under it and sends that dust to the hub. The player does not sweep under buildings.
- Dust never sits under a collidable obstacle. It piles around rocks, including small ones.
- Dust can sit at differing heights. Buried finds stay hidden until the dust above them is cleared.
- Game code is unchanged.

## 30 December 2026: Plan 25 includes building on dust

- Plan 25 now includes building on dust. A new world has dust immediately outside the Landfall hub.
- The old 37-region clean plaza goes away on a new world. The depot floor stays walkable.
- Buildings may stand on dusty ground. Later the same day: placing a building clears the dust under it.
- Existing saves keep already-finished plaza ground.
- Game code is unchanged.

## 30 December 2026: Plan 25 reference pictures

- Added refined-prototype model refs and cinematic storyboards in `plan/style-refs/plan-25/`.
- The pictures polish the current look. They are not the plan 23 production redesign.
- Game code is unchanged.

## 30 December 2026: Plan 25 feel pass

- Plan 25 now includes a feel pass: cinematics, animation, shading, emissive lights, vehicles, biome rocks, storms and whirlwinds, without starting the plan 23 model pass.
- Ledger types his lines in a dialogue box for now. Voice waits.
- Jump jets must climb high, steer in the air, and hover with H.
- If storms and whirlwinds still look bad after a first rebuild, the implementing agent asks the owner for reference photos.
- Game code is unchanged.

## 30 December 2026: Earth rocket flies in plan 25

- Plan 25 now flies the Earth rocket home and plays Super Senior Janitor. The grounded-rocket cut is gone.
- After the promotion the player returns to Mars. Campaign storm rules stay until the postgame pass.
- Huge storms, dust pits, Still Holding, and infinite research still wait for that later pass.
- Game code is unchanged.

## 30 December 2026: One Mars lore pass

- Folded the story, opening, Ledger, Super Senior Janitor and CEO scenes into `plan/25-bci-mars.md`. Plan 22 now points there.
- Plan 24 stays the later-worlds and Steam brief. Venus waits until the Mars first release is playable.
- Research caps lift and throughput records start after Super Senior Janitor. Still Holding stays the postgame suit finish.
- Landfall keeps today’s clean plaza until the build-on-dust pass. The opening drop ship and the Frostline Earth rocket stay two ships.
- Game code is unchanged.

## 30 December 2026: Mars infinite sandbox

- After Still Holding, the Mars release keeps going: infinite research and infinite throughput achievements for each good.
- The solar-system release carries a Mars save forward and does not nerf that factory. Later worlds start local, so a huge Mars setup cannot skip Venus.
- Game code is unchanged.

## 30 December 2026: Mars first release and postgame

- Revised `plan/26-long-game.md`. The first release is the Mars campaign plus a long storm postgame. CEO stays locked until the full solar-system release.
- The campaign rocket is the Earth rocket. It flies home for Super Senior Janitor, then the boss sends the player back to Mars.
- Postgame: huge storms, mining blueprints, dust pits, Still Holding at 95% clean for 10 / 20 / 30 minutes, Overtime Issue suit, and a skin shop. No Mars weather modifiers.
- Campaign length stays about 10 / 35 / 75 hours. Postgame targets are 50+ / 100+ / 200+ hours.
- The later Venus hop needs a new rocket and new resources spawned on Mars.
- Game code is unchanged.

## 30 December 2026: Long game plan

- Wrote `plan/26-long-game.md`. The Mars campaign ends at Super Senior Janitor. The Venus rocket waits until Frostline. The true ending is CEO, after every required world is held Spotless. After CEO, export quotas and infinite research can run forever.
- After Mars is Spotless, storms can restain finished ground, and dust pits become infinite farms. Buildings may later stand on dust. Enemies stay a later update.
- New pacing targets: Mars campaign 5–10 h small, 10–20 h medium, 30–40 h large. CEO about 150 h, 300 h and 1,000 h.
- Updated the lore, story, progression, factory, roadmap, and plan 25 so the next build uses the Frostline rocket and still has no Mars promotion scene.
- Game code is unchanged.

## 30 December 2026: Archive finished plans

- Moved finished stage briefs, HUD and menu pictures, old prompts, and the old Vault opening boards into `plan/archive/`.
- Rewrote `plan/10-stages.md` as the live roadmap: BCI on Mars, then OCI hosting, then later worlds, with balance, Babylon.js and AI models parked.
- Trimmed `plan/11-open-questions.md` to current answers and still-open questions. Older answers are in `plan/archive/open-questions-answered.md`.
- Game code is unchanged.

## 30 December 2026: BCI lore plan

- Parked the Babylon.js rewrite, the AI models pass, and the full Stage 9 balance pass. Babylon may never happen. Models stay planned for later. Balance is likely one of the last jobs.
- Rewrote the lore plan for BCI: Earth opening, refused promotion, rocket to Mars, Ledger as a voiced assistant, co-op guest welcome, and a later Pluto-to-Earth office ending. Detail is in `plan/01-lore.md`, `plan/22-story-intro.md` and `plan/25-bci-mars.md`.
- Mars stays the only world for the next build. The Venus rocket can be planned from Quarry with Mk.1 to Mk.3 goods and cannot fly until Venus exists. Mk.4 and Mk.5 stay farmable with Mars kit. There is no campaign ending until later worlds exist.
- Game code is unchanged. The live game still shows the old Founding Day story until plan 25 is built.

## 30 December 2026: Cleaner BCI look concepts

- Regenerated the BCI look concepts in `plan/style-refs/bci-look/` with less rust, stain and grime. The new pictures are `bci-look-v3-first-person-outdoor.jpg`, `bci-look-v3-factory.jpg`, `bci-look-v3-luna-belts.jpg`, `bci-look-v3-ports.jpg` and `bci-look-v3-depot-hall.jpg`. The v2 pictures stay beside them for comparison.
- Redrew the Luna belts picture so each wall port is a square socket with the belt plugged in, and one arrow sits on the side of the port: orange into the hall, blue out along the belt.
- Game code is unchanged.

## 30 December 2026: Solar system and Steam plan

- Wrote `plan/24-solar-system-steam.md` for later work: a BCI janitor cleaning the solar system, Ledger on every world, local hubs with freight between planets, and a promotion ending at $15 to $20 an hour.
- The plan keeps today’s cleaning, factory, colony and co-op systems. Players may leave a world before it is finished. Some unlocks need colony levels or sites on other worlds.
- Suggested order is lore and a second world on the current engine first, then one port of the new game. A full Rust client is not the default Steam path; Godot or an Electron wrap is. Questions 48 to 58 are open, with defaults in plan 11.
- Game code is unchanged. The current Mars story stays in force until the owner asks for this later work.

## 30 December 2026: AI model mockups

- Wrote the rest of the look references for `plan/23-ai-models.md`. Every redesigned asset now has a side mockup and a top mockup in `plan/style-refs/assets/`: 29 tools, 11 vehicles, 37 buildings, 11 places, 4 robots, 10 scenery pieces and 80 buried finds.
- The toothbrush mockups show a real slim toothbrush. Port arrows are painted on the side of each orange or blue port, pointing along the flow. Scene refs `01` to `07` match that look.
- Recorded the toothbrush, side-arrow and catalogue decisions in plan 23, questions 45 to 47, and the matching factory, tool and port notes. Game code is unchanged.

## 30 December 2026: Main menu

- The title screen is a left panel over today’s live globe. Home lists Play, New world, Multiplayer, Settings and Quit. Play opens saved worlds. New world chooses Contract or Creative, then Create world. Multiplayer has its own page. Title Settings uses the same panel. Pause in a world still uses the card.
- Menu actions use the same big square rows and rust highlight on every page. Large is a normal size choice. Enable large planet is gone.
- Saved worlds opens on the world that was just played. World rows grow so the size and last-played line stay readable on a phone. Leaving a co-op world still lists the worlds that account belongs to.
- **Checked:** 277 Node tests, including rename. Desktop and phone autopilot passed all three planets. The four-window co-op check passed with a slow network and a server restart. In Chrome, Home, Saved worlds, New world, Create world, Multiplayer and Settings matched the new frame at 1440 × 900 and 390 × 844. A small, medium and large world continued with no console errors. Pause in a world still used the card. Large was a normal size choice.

## 30 December 2026: Main menu plan

- Wrote `plan/21-main-menu.md` for a title-screen rebuild inspired by the Moon Sweepers main menu.
- The plan keeps Mars names, colours, named worlds, invite codes and accounts. Home would list Play, New world, Multiplayer, Settings and Quit. Saved worlds, Create world, Multiplayer and Settings each get their own page in a left panel. Today’s globe stays as the menu background. Large is a normal size choice, with no Enable large planet checkbox.
- Reference pictures of the current Mars Sweepers screens, the Moon Sweepers menus, the globe, and layout mockups are in `plan/menu-refs/`. The clickable mock is `plan/menu-mock.html`. Inner-page actions use the same big square menu rows and rust highlight as Home.

## 30 December 2026: Build only with supplies

- A building, belt or pasted layout goes down only when the hub already holds every cost. The hammer still shows a preview while you aim. The Build window says when supplies are missing, and no longer offers to plan the work for later.
- An older save pays any unpaid plans the hub can afford, then removes the rest and returns goods they held. Save version 15.
- **Checked:** Node tests, including refused placement, paste rollback and the version 15 cleanup.

## 29 December 2026: Co-op polish

- Finished buildings stay solid after the hammer is put away. Other contractors hold a tool without a third first-person sleeve. Co-op belts and your own brush follow the local clock between server beats.
- Ramp and bridge posts sit on hex corners. A belt shows its first metre before the first click, can be laid from either end, and accepts any building with both an input and an output dropped onto the run.
- The invite code, crew, kick and ban live on a Co-op pause page. Join and leave appear in chat. Co-op has text chat and push-to-talk voice, with no filter. The co-op protocol is 6.
- Vehicles throttle, reverse and steer, and a speedometer shows while driving. Sweep dust is a little stronger, more so from vehicles. Local weather is redrawn, with the red-plains whirl as a twisting column.
- The README lists Git and Node installs for friends who start from a blank computer.
- **Checked:** Node tests, including reverse belt laying, a crate spliced onto a belt, chat, kick and ban, and vehicle steer.

## 29 December 2026: Co-op polish plan

- Wrote `plan/20-coop-polish.md` from the co-op session bugs and the later request for join and leave lines, text chat and voice chat, with no censoring.
- The plan covers stuck building previews, three-armed contractors, tick feel, unfinished belt tools, menus, a Co-op pause page with kick and ban, vehicle driving, sweep dust and local weather.
- Pictures of the bugs live in `bug-images/`.

## 29 December 2026: Belt aim on ramps and bridges

- Laying a belt, or placing a building, now aims at a ramp tower or belt bridge the same way a ramp is placed on the ground. The frame no longer steals the cell in front or the ground on the far side, so a belt can start on the near ground and finish past the bridge.
- Looking at a belt already on that deck still selects the belt. Move, copy, demolish and the look-at line still pick the ramp or bridge from its frame.
- A local client can join a tunneled co-op server with `?server=` on the page address, or `COOP_URL` when the page is served.
- **Checked:** 13 construction tests, including a 2 m belt that crosses a bridge from the ground on one side to the ground on the other. In the browser, a 2 m belt started on the near ground and previewed across the bridge to an open end, and a ramp tower placed on the far ground said Ready to build. Desktop autopilot passed all three planets, and the four-window co-op check passed with a restart. The balance simulator still reports the Stage 8 unlock gaps; this change does not touch `src/data/`.

## 29 December 2026: Stage 8, achievements

- **100 achievements** in nine categories. Each pays salvage once, and ten of them also open a suit colour or a coat of paint for Landfall. They live in `src/data/achievements.js`.
- **Records (J)** opens on a new Achievements tab, with the nearest ones first, progress bars and a count for each category. The Colours tab changes the suit and the depot.
- The goal card shows the three nearest achievements with their progress. An earned one gets its own banner, sound and a line from Ledger, and the one that takes its place is announced.
- Colony achievements are earned by everyone together. Laps, tools, storm catches and the toothbrush ones belong to one contractor. In co-op, others see your suit colour.
- The game now keeps track of clean sectors, visited places, laps, busy machine lines, whole nights without a brownout and what each tool has done.
- Creative worlds earn nothing and have every colour open. An older save is paid once, quietly, for what it had already done.
- Someone joining a co-op world can no longer cause freshly finished regions to pay their salvage twice.
- Saves move to version 14. The co-op protocol moves to 5.
- **Checked:** 269 Node tests, 13 of them new. One earns every achievement in a test save, and another checks that near misses do not count. Desktop autopilot passed all three planets, the four-window co-op check passed with a restart, and the loudness check passed. Pictures of the card, banner, tabs, suit and painted depot were looked at, at desktop and phone sizes.
- **Not met yet:** the simulator does not know about achievements, so the 10-minute rule for this stage is checked in Stage 9.
- **Not checked:** nobody has listened to the new sound, and no real phone was used.

## 29 December 2026: Stage 7, colonies and the ending

- **Westgate, Eastreach and the Vault** can be found and restored. Clean the middle of the ruins, bring parts to the controls, and the control room becomes a hub with a shop, a lab, belt ports, power and a transit pod. The Vault has colonists asleep in it.
- **Transit pods** run between bases, and between any pads the player builds from Glassworks on. Recall reaches any of them.
- **Six new vehicles:** Dash buggy, Twin-brush quad, Skim plow, Crater crab, Hover skimmer and Titan harvester. The crab and the skimmer cross rocks. The Titan throws its dust to a catching hopper as it drives.
- **Rocket works** at the Vault build Halo satellites and launch them. Each satellite runs two Orbital sweepers and lets the player call an **Orbital strike**.
- **Memos from Ledger** slide in as things happen, and 24 recordings from the colonists are found with buried objects and beside the outer domes. **J** opens colony records: memos, recordings and statistics.
- From 90% clean, the regions still under dust glow on the map.
- **Founding Day:** when every region is clean and the Vault is running, the sun comes up over it and the colonists walk out. Then the figures, and a reply from Earth. The game carries on afterwards.
- The minimap names the nearest base, not only Landfall.
- Clean ground no longer says the tool in hand is too weak for it.
- Saves move to version 13. The co-op protocol moves to 4.
- **Checked:** 256 Node tests, 15 of them new. One plays a small planet from the toothbrush to Founding Day with real commands; its sweeping is done a region at a time and its goods are made at recipe cost, so it proves the order and the supplies, not the hours. Desktop and touch-emulated autopilot passed all three planets, the four-window co-op check passed with a restart, and the loudness check passed. Pictures of every base, vehicle, launch, panel and scene of the ending were looked at, at desktop and phone sizes.
- **Not checked:** nobody has listened to the new sounds, no real phone was used, and nobody has played it through by hand.

## 29 December 2026: Stage 6, power and launchers

- **Solar panels, solar arrays and battery banks** run the factory. Panels follow the sun at their own spot on the planet and storms dim them. Landfall gives 40 kW to anything within 60 m, so the first machines work without solar.
- **Pylons and transmission towers** join buildings into grids, with cables drawn between them. When a grid runs short, every machine on it slows by the same share.
- **Capsule launchers** fire goods to a receiver or a catching hopper, up to anywhere on the planet at Mk.5. Their arcs show in the world and from orbit, and the barrel turns, kicks and fires each capsule.
- Every machine now uses power. Its panel, the ghost in build mode, the look-at line and the lamp say so. The resources monitor has a **Power** tab with every grid.
- Static fences need power to hold back storm dust.
- Saves move to version 12. Older factories get the solar plans and enough parts to keep running. The co-op protocol moves to 3.
- Kilns and robot docks need no power at Mk.1.
- **Checked:** 241 Node tests, 16 of them new: a planet-wide grid runs at full power through a whole sol, a Mk.5 launcher reaches the far side of the planet, brownouts share the shortage, and full receivers lose nothing. Desktop and touch-emulated autopilot passed all three planets. The four-window co-op check passed with a restart. Pictures of every new building, a working launcher pair, the orbit map and the new panels were looked at.
- **Not checked:** nobody has listened to the new sounds, and no real phone was used. The balance simulator does not know about power or launchers yet; Stage 9 adds them.

## 29 December 2026: Stage 5, robots

- **Crumbs** live in robot docks, sweep the regions around them and bring the dust back. **Mother Mops** sweep wide strips and fire capsules at hoppers Mk.3 or better. Orbital sweepers are ready for the satellites in Stage 7.
- New buildings: the robot dock, the priority beacon that calls robots to an area, and the static fence that keeps storm dust off finished ground.
- The shop has a **Robots** tab: buy one, five or ten at a price that never rises, see what the fleet is doing and why any of it has stopped, open the next Mk, and move waiting Crumbs to another dock. Robots come in for their new parts by themselves.
- A dock whose output is blocked fills up and its Crumbs stop. The dock's panel, the Robots tab and the look-at line all say so.
- Robots drive, turn their brushes and leave clean strips. Capsules fly to their hopper. Dots show the whole fleet from orbit. Big robots with a problem show a warning sign.
- Crumbs chirp now and then, and brushes and shots are heard nearby.
- Saves move to version 11, and older saves gain an empty fleet. The co-op protocol moves to 2.
- **Checked:** 225 Node tests, 19 of them new: blocked docks stop their Crumbs, near and far progress agree within 10%, and Crumbs alone finish every red region on a small planet. Desktop and touch-emulated autopilot passed all three planets. It now also puts 2,000 Crumbs on the large planet, 489 of them near the player: 240 fps, 0.3 ms of simulation and about 193 MB. The four-window co-op check passed.
- **Not checked:** nobody has listened to the robot sounds. A real phone has not been tested. The balance simulator does not know about robots yet; Stage 9 adds them.

## 29 December 2026: Co-op, and Terraform to put it online

Stages 12 and 13, built early at the owner's request.

- **Play together** on the title screen: sign in by email, make a world, or join one with an invite code. Up to four contractors share the ground, hub, factory, vehicles, research and colony project. Tools, tanks, backpacks and suit modules are each player's own.
- Other contractors walk, sweep and drive in view, with their names above them, on the radar and on the globe.
- The menu does not stop a co-op world. It shows the invite code instead.
- A co-op world runs on a Node server using the same simulation as single player. Browsers move their own contractor at once and are corrected by the server.
- `infra/` makes one Always Free Oracle machine that serves the game over HTTPS, runs two co-op servers, and updates itself from GitHub.
- Single player is unchanged and needs no account or server.
- **Checked:**
  - 206 Node tests, 13 of them new. A contractor alone in a room matches single player exactly.
  - Four Chrome windows on each planet size with a 120 ms round trip: same dust in every window, no jumps, a server restart, and single player with the server off. The server used 0.27 to 0.34 ms a tick and up to 235 MB. Each window received about 74 kB/s before compression.
  - Desktop and touch-emulated autopilot passed all three planets.
  - The machine's scripts ran on a clean Ubuntu 24.04: first start, a page-only push, a code push during play, a broken push, more servers, and a lost disk.
  - Terraform validates, and its plan was tested against a stand-in for Oracle.
- **Not checked:** a real Oracle account, an Arm machine, a real certificate, a real Supabase project, a phone in co-op, or a big factory in co-op.
- **Left over:** other players' building, sounds and tool effects are not heard or seen as they happen, only their results. There is no chat and no way to remove someone from a world.

## 29 December 2026: Stage 4B, recorded sound

- 44 recorded sounds now play with the code-made ones: brushes, brooms, vacs, breakers, sonics and thermals; footsteps on dust, frost and bare ground; landings; engines and tyres; wind, storms and passing squalls; the hall's hum; every machine; building, packing, goals and abilities.
- Every button clicks, and Ledger types out a new goal.
- If a recording is missing or cannot be decoded, the code-made sound plays as before. The music, sliders, distance fade and limit of four machine voices are unchanged.
- The files take 1.1 MB. `npm run import-sound` rebuilds them, `npm run listen` measures the mix, and `tools/audition.html` plays them all.
- **Not checked:** nobody has listened to these yet. They were chosen and balanced by measurement, and wait for the owner's approval.
- **Checked:** 193 Node tests. Measured 26 moments in Chrome: none reach full scale, sweeping stays within 3 dB of its old loudness, and a pause is silent. Desktop and touch-emulated autopilot passed all three planets at 4.17 ms a frame. Memory on the large planet rose from about 262 MB to 332 MB on desktop, and measured 306 of 350 MB in phone emulation. A real phone has not been tested.

## 29 December 2026: Stage 4A, models

- Every box and drum in the game now has softly bevelled edges, including Landfall, machines, tools and vehicles.
- 61 Kenney parts and the contractor are repainted in the game's colours and baked into `media/models/` (885 KB). `npm run import-kit` rebuilds them. Without the files the game draws plainer models.
- Machines near the player move while they work: the press strikes, gears and fans turn, the mixer stirs, robot arms swing and the rocket works crane swivels. Working chimneys smoke. A lamp on each control box is green for working, yellow for waiting and a slow red blink for blocked. Reduced motion holds everything still.
- The contractor drives the Scuttle.
- Westgate, Eastreach and the Vault are hexagonal domes with airlocks, windows and dishes, in rust, yellow and blue. The supply drop has spilled cargo and torn-off rocket stages. Layered outcrops stand among the red boulders.
- Landfall has stocked shop shelves, stools, a comms dish, batteries and a lab desk. Splitters and mergers no longer float above the ground.
- Added `npm run look`, which photographs every building and place from fixed spots.
- **Kept as they were:** belts, ramps, bridges, hand tools, the two large vehicles, the planet surface and the other biomes' rocks, apart from the softer edges.
- **Checked:** 187 Node tests. Desktop and touch-emulated Chrome autopilot passed all three planets at 4.17 ms a frame. The large desktop run measured 0.30 ms maximum simulation time, about 262 MB and a 0.75 s reload. The view of one of every building went from 51 to 64 draw calls and from 427,000 to 453,000 triangles. Compared before and after pictures of 25 buildings, Landfall, the ruins, the supply drop, all three vehicles and orbit, and ran without the model files.

## 29 December 2026: Models and sound move to Stage 4

- Models and sound are now Stage 4, before robots. Later stages move up by one, up to Stage 13 for the OCI servers. Entries below this one use the old numbers.
- Source packs moved to `assets/`, which Git ignores. Imported parts will go in `media/`, which is committed.
- Every later stage now looks in the packs first for its new models and sounds.
- Added `tools/models/contractor.py`, a Blender script for a first draft of the contractor: 11 jointed parts, 3,432 triangles, 1.82 m tall. It waits for the owner's approval and is not in the game yet.
- **Checked:** 182 Node tests before these changes, and rendered the contractor standing, walking and sweeping. No game code changed.

## 29 December 2026: Full sound bundle and a method for missing models

- The owner added the full Sonniss bundle. 344 of its 347 listed files are present, and the game needs none of the other three. `plan/19-recorded-sound.md` now uses its broom, brush, hair dryer and storm recordings.
- `plan/18-kit-models.md` now says how to make models the kits lack: Blender scripts, Kenney parts and one style sheet. Open question 38 holds this as the suggested default.
- **Checked:** compared every file name with the bundle's list, checked every WAV header, and opened a Kenney model in Blender 5.3 from a script. No game code changed.

## 29 December 2026: Plans for kit models and recorded sound

- Added Stage 9A, kit models, and Stage 9B, recorded sound, between Babylon.js and co-op. Details are in `plan/18-kit-models.md` and `plan/19-recorded-sound.md`, with matching stage notes and prompts.
- Both plans list what the asset packs do not have and the best substitute for each.
- The three source folders, `kenney_factory-kit_3.0/`, `kenney_spaceKit/` and `sonnis-game-audio/`, are now ignored by Git.
- Open questions 34 to 37 hold the suggested defaults until the owner answers.
- **Checked:** read all 296 GLB files for size, triangles, materials and animation, and measured all 130 sounds for length and level. Nobody has listened to the sounds yet. No game code changed.

## 29 December 2026: OCI Always Free and Terraform for co-op servers

- Stage 12 now starts on OCI Always Free, created with Terraform, instead of eight paid regional VMs.
- The first live setup is one home-region A1 machine with two Node processes. More processes, machines or OCI regions can be added later with the same module.
- Recorded the current Always Free compute limit: 2 OCPUs and 12 GB in the home region, as of 29 December 2026.
- Question 32 is answered. Question 33, whether a world may move between servers, stays open.
- **Checked:** plan documents only. No game code changed.

## 29 December 2026: Owner answers for Stages 9 to 12

- Recorded answers to open questions 24 to 31. Co-op now uses Supabase email accounts. Single player still needs no account. Pause does not stop a co-op world.
- Named Vultr as the suggested host for the eight regional VMs, with cities, machine size and rough cost in `plan/17-global-servers.md`.
- Questions 32 and 33 stay open until the owner confirms the VM host and whether a world may move between regions.
- **Checked:** plan documents only. No game code changed.

## 29 December 2026: Plans for Stages 9 to 12

- Added the post-Stage 8 plan: Babylon.js renderer, live website, co-op for up to 4 players, and up to 8 regional servers.
- Wrote `plan/14-babylon.md`, `plan/15-live-site.md`, `plan/16-coop.md` and `plan/17-global-servers.md`, with matching stage notes and paste-ready prompts.
- Open questions 24 to 33 hold the suggested defaults until the owner answers.
- **Checked:** plan documents only. No game code changed.

## 29 December 2026: Tool status, belt ramps and bridges

- A cooling tool keeps its recharge countdown on the HUD, even after you switch to another tool. If a tool cannot work, the reason is shown in the centre and beside the tank.
- Notifications, look-at lines, tooltips and the build note are larger and easier to read.
- A vacuum bomb fills the nearest hopper, then sends any leftover dust to the next hopper or hub. A full hopper no longer traps the load.
- Belts can start and finish on a ramp tower or belt bridge. Looking at a post uses the chosen height, so a 2 m belt can sit on a bridge without looking back at the ground. A climb goes straight through a free ramp.
- While laying a belt, a cyan ring marks the start and a gold ring marks the end. The preview names the ramp, bridge, building or belt at each end.
- **Checked:** 182 Node tests, including recharge lines, blocked-tool reasons, bomb overflow, and belts that start or finish on a ramp or bridge. Desktop and touch-emulated Chrome autopilot passed all three planets. The large desktop run measured 0.30 ms maximum simulation time, about 275 MB and a 0.61 s reload. In Chrome, a 2 m belt started on a bridge post, a climb preview ran through a free ramp, the bomb countdown stayed visible after switching tools, a Mk.1 brush on basalt named the Mk.3 requirement, and the leaf blower tooltip was readable on desktop and at 390 × 844, with no console errors.
- **Balance:** no data numbers changed. The simulator still reports the Stage 3 manual-cleanup times of 32.37 / 96.65 / 314.35 hours.

## 29 December 2026: Belt loads at splitters and mergers

- Goods on a belt travel with the belt. Nearby drums sit on the metre that actually holds them.
- A splitter or merger waits until a load reaches its input. The splitter then sends each load to the next open output, so one incoming load stays one load.
- **Checked:** 178 Node tests, including splitter and merger arrival, one-load dispatch and cargo conservation. Desktop and touch-emulated Chrome autopilot passed all three planets. The large desktop run measured 0.30 ms maximum simulation time, about 272 MB and a 0.64 s reload. In Chrome, a creative splitter kept its output belts empty until the input loads arrived, then sent each load to one output; a merger did the same, with no console errors.

## 29 December 2026: Splitters, worlds, creative mode

- A splitter can send a belt from every free output, and a merger can take a belt on every free input. Aiming at one mouth uses that mouth.
- The title screen lists every world. You can make as many as you want and choose small, medium or large for each. Each world keeps one save. Autosave every 5 minutes overwrites that save.
- Creative worlds start with every tool, vehicle, building and research line unlocked, and a full hub.
- Landfall outputs have one mouth each, with no stacked output slots. Orange is always an input and blue is always an output.
- Older saves that were stored by planet size become named worlds.
- **Checked:** 176 Node tests, including splitter and merger ports, creative unlocks, one save per world, and 5-minute overwrite autosave. Desktop and touch-emulated Chrome autopilot passed all three planets. The large desktop run measured 0.30 ms maximum simulation time, about 283 MB and a 0.78 s reload. In Chrome, a creative world listed every production building including the rocket works, a splitter sent three belts, a merger took three belts, Landfall intakes were orange and outlets were blue with one mouth each, and saving twice kept a single world record. The title screen listed extra worlds on desktop and at 390 × 844, with no console errors.

## 29 December 2026: Leaf blower and jammed belts

- The leaf blower icon is a handheld motor and nozzle. Hovering it, or holding it, says to face a hopper or Landfall within 60 m.
- While the blower is delivering, dust streams into that hopper or hub. The tool has its own motor and air sound.
- When a belt cannot send goods into the next segment or building, the cargo on that stretch stops moving.
- **Checked:** 172 Node tests, including the blower icon and help, belt jams, and blower audio. Desktop and touch-emulated Chrome autopilot passed all three planets. The large desktop run measured 0.70 ms maximum simulation time, about 277 MB and a 0.73 s reload. In Chrome, the blower icon and tooltip showed, dust streamed into a hopper, and cargo on a belt that could not enter a crate stayed still. Medium and large planets loaded with no console errors.

## 29 December 2026: Exterior deposits, open belts and discoveries

- Landfall has six exterior intake/output pairs. Rust takes goods in; blue sends them out. The hammer shows dock frames and highlights the selected connection. Hand deposits stay inside. The 1 m grid is unchanged.
- Belts can start or end on the ground and connect to other belts, including side joins. Open ends queue cargo. Splitters, mergers, filter and priority splitters can splice into existing runs.
- Version 10 migrates version 9 saves, rerouting old hub belts and packaging stranded materials and cargo. Existing machines get priority when fitting the outdoor deposits.
- Escape restores mouse look from blueprints. Tap E for coffee, sleep or the depot globe. M opens the same rotatable map with an optional three-state Regions overlay. Robot and co-op markers await those systems.
- Recover 20/40/80 unique buried items, earn salvage and fill the shelf. Five biome-specific weather chases supplement the crossing storms.
- Belt starts, working production machines and active logistics have distinct sounds. A separate Music slider controls the original ambient score.
- **Checked:** 170 Node tests, including all six simultaneous deliveries, insertion and cargo conservation, migration, discoveries, local weather, map seams and audio. Desktop and touch-emulated Chrome autopilot passed all three planets. The large desktop run measured 0.60 ms maximum simulation time, about 275 MB and a 0.69 s reload. Chrome also confirmed pointer recapture and music mute/restore.
- **Balance:** required supplies stay below the 35% limit. Stage 3 manual cleanup still misses pacing and unlock targets (32.37 / 96.65 / 314.35 hours); robots are a later stage.

## 29 December 2026: Move/Rotate and hammer right click

- With the build hammer in hand, right click opens the blueprints, same as B.
- R is Move/Rotate. The building follows the cursor, and the scroll wheel turns it. New placements also rotate with the wheel.
- The wheel still cycles hotbar slots while the hammer is idle, so rotating does not block changing tools.
- **Checked:** 131 unit tests. Desktop and mobile autopilot on all three planets. In Chrome, right click opened the blueprints, the wheel changed slots with the hammer idle, a new hopper rotated with the wheel, and Move/Rotate carried a kiln and turned it with the wheel.

## 29 December 2026: Belt panel status

- Opening a belt now shows the belt panel. It says whether the belt is empty, carrying goods, or blocked, instead of the machine panel's "Not running" output rate.
- Looking at a belt says the same thing in a sentence.
- **Checked:** 131 unit tests, including the belt live-report test. The autopilot passed on all three planets, on desktop and in touch emulation. In the browser, an empty belt said it was empty, and a belt carrying red dust said so, with no "Not running" output rate.

## 29 December 2026: Hammer keys and the build window

- With the build hammer in hand, V lays a belt, X demolishes, R moves and comma or period rotates, without opening the Build window first. Right click opens the blueprints. The HUD names those keys.
- Escape from the Build window or from placing takes the mouse back, so you can keep looking around without clicking the page.
- **Checked:** 131 unit tests. Desktop and mobile autopilot on all three planets. In Chrome, V, X, R and period worked with the hammer in hand, and Escape from placing and from the Build window locked the mouse again.

## 29 December 2026: Gantries, stations, goals and milestones

Built from `plan/13-finish-panels-belts.md`. **Saves from before this version are deleted when the game opens**, because every region was rebuilt.

- **Sweeping:** regions finish at 99%. Brush marks have slightly rough edges, and sweeping kicks up dust in the biome's colour.
- **Regions and build grid:** regions are 12 m across on every planet. Buildings and belts snap to a 1 m hex grid, with whole-metre footprints. A building needs every region under it finished; belts and ramps do not.
- **Belts:** heights of 1 to 4 m on shared gantries, ramp towers, 60° corners, and a live preview that follows your aim over open ground. V lays belts, and [ and ] choose the height.
- **Machines:** one input slot for each ingredient, stacked by height, each with its own buffer. The rocket works has four.
- **Panels:** tap E at a machine, crate, silo or belt. Crates have 20 slots of 250 kg and silos hold one item, both with filters in and out. A hopper shows how full it is when you look at it. Inspect is gone from the Build window.
- **Landfall:** the Colony panel is now a shop, a research lab and a resources monitor. Tools can go back on the shop rack with their dust. Vehicles stand on pads outside, are driven with E, and can be recalled without overlapping. C and Y no longer do anything.
- **Resource monitor:** a hotbar tool for 50 kg of red dust. Right click opens and closes it.
- **HUD:** whole sentences and drawn keycaps that follow remapped keys. The colony project is a large bar at the top. Ledger's card names one goal, with progress that counts the hub and everything you carry.
- **Milestones:** one banner and sound when a goal is achieved, then a different one when the next goal is given. A colony level plays a celebration and rains confetti. Reduced motion keeps the banners and sounds.
- **Checked:**
  - 130 unit tests. The autopilot passes on all three planets, on desktop and in touch emulation, with no console errors.
  - A factory of 47 assemblers, 47 crates and about 2,800 m of belt held full frame rate, with a simulation peak of 3.7 ms.
  - Used real key and mouse input for belts, heights, panels, buying, putting back, driving, recall and the handheld monitor. Looked at 1280 × 720, 844 × 390 and 390 × 780.
- **Left over:**
  - The simulator still finishes far over target (32.4, 96.7 and 314.4 hours), as before this change. Robots are not in the game yet.
  - Sounds were checked to play, not judged by ear. No physical phone was tested.
  - Belts at 1 m can still be walked through.

## 29 December 2026: Goal HUD, hub upgrades and milestone feedback

- Updated the plan: HUD goals and look-at lines are written as short sentences, and control hints use keycap icons that follow remaps.
- C no longer opens upgrades. Colony projects, advancements, research, kit and module fitting happen only at the shop or research lab.
- Added a remote resource monitor, bought on Landing for 50 kg of red dust. It is a hotbar tool like the build hammer. With it in hand, right click opens hub stock and production rates. The shop monitor stays. Y no longer opens production.
- Milestones play distinct visual and audio feedback when the condition is achieved, and again when a new priority goal is assigned so the player knows the work has changed.
- Every goal on the HUD and in the shop, research lab, backpack upgrades and achievement screens shows current progress toward that goal.
- The current colony project is a large progress bar at the top middle of the screen. A colony level-up plays a celebration sound and rains confetti around the player. Colony project phases use the normal advancement sounds.
- Updated `plan/13-finish-panels-belts.md` and the matching notes in the plan, `AGENTS.md` and `REVIEW-AND-PROMPTS.md`. Game code is unchanged.

## 29 December 2026: Shop and research lab plan

- Updated `plan/13-finish-panels-belts.md`: the shop, research lab and resources monitor are separate Landfall stations. The shop sells tools, suit modules and vehicles, takes tools back after an upgrade, parks bought vehicles outside the hub, and recalls vehicles onto free pads. The lab holds colony projects, advancements and research, without kit purchases. The monitor shows hub stock and production.
- Updated the matching notes in the plan, `AGENTS.md` and lore. Game code is unchanged.

## 29 December 2026: Ground pound on Ctrl

- Ground pound now uses Ctrl. Either Ctrl key works. Saved controls that still had Ground pound on G or V move to Ctrl; a key the player chose is kept.
- Pause help and the README list the new key. V stays free on foot, so it can lay belts while the hammer is in hand.

## 29 December 2026: Storage silo panel picture

- Replaced the storage silo panel URL in `plan/13-finish-panels-belts.md`. The old picture showed the silo in the world with the Open prompt, before the HUD opened. The new picture is the opened silo panel.

## 29 December 2026: Gantry belts, stacked slots and 12 m regions

- Updated `plan/13-finish-panels-belts.md` with the owner’s factory layout: 12 m regions, a 1 m hex build grid, 1 m belts, gantries at 1 m / 2 m / 3 m / 4 m, ramp towers, stacked machine input slots, and whole-metre footprints. The rocket works uses the same stacked-slot rule with a fourth layer.
- Updated the matching region counts, sizes and build rules in the plan, `AGENTS.md` and `REVIEW-AND-PROMPTS.md`. Game code is unchanged.

## 29 December 2026: Finish, panels and belts plan

- Added `plan/13-finish-panels-belts.md`: the owner’s follow-up for 99% finish, rougher brush marks, sweep dust, machine and storage panels, the Landfall research lab, hammer belt hotkeys, live belt previews and belt corners, with clickable Moon Sweepers screenshot URLs.
- Pointed `AGENTS.md` and `plan/00-overview.md` at that document. Game code is unchanged.

## 29 December 2026: Hoppers empty every tool and the backpack

- Removed the packager. A hub or a hopper now empties every tool tank and everything stacked in the hotbar and backpack. A storage crate still takes only the tool in hand.
- A hopper keeps whatever will not fit. Capsules and parts move only as whole items.
- Save version 8 turns each saved packager into a hopper and keeps its stock and belts.
- **Checked:** 92 unit tests, including the hopper deposit, the crate staying tank-only, and the version 7 upgrade. The autopilot passed on all three planets, on desktop and in touch emulation. In the browser, holding E at a hopper emptied two tools and the backpack, and the Build window no longer lists a packager.

## 29 December 2026: Capsules, hammer as a tool and the new HUD

Built from `plan/12-capsule-controls-hud.md`.

- **Tanks and capsules:** each tool has its own tank. Q packs its dust into 1 kg capsules or drops the stack in hand, and F picks up. Ten of a kind fit in a slot.
- **Backpack:** Tab opens one slot grid with the hotbar on the same screen. Drag, click to move, right-click to split, or drag outside to drop. Upgrades go from 10 to 40 slots, and the hotbar from two to nine.
- **Build hammer:** an ordinary hotbar tool. B enters build mode with it in hand. Its faces now point up and down.
- **Build window:** category tabs, a card grid and a details panel replace the stacked buttons. While placing, the wheel rotates, R moves, X demolishes, T changes Mk or upgrades, and middle click copies.
- **Packager:** a new Landing building with its own model. Load it by hand and it sends capsules out on a belt. The deposit station also takes carried capsules.
- **HUD:** hexagonal radar, survey ring, tank gauge, round hotbar with fill rings, and key hints, in Mars colours. Separate layouts for narrow windows and phones held either way.
- **Feedback:** sounds and effects for placing, rotating, demolishing, upgrading, packing and depositing. Reduced motion skips the swing and particles.
- **Keys:** scan moved to G and Ground pound to V. Keys the player had changed are kept.
- **Saves:** version 7. Version 6 bags become capsules, tank dust stays with its tool, and anything that doesn't fit becomes a ground package.
- **Checked:**
  - 89 unit tests pass, including the version 6 upgrade and the packager running to the hub.
  - The autopilot passes on all three planets, on desktop and in touch emulation. Desktop large averaged 4.17 ms a frame, peaked at 0.30 ms of simulation, used about 239 MB of page and worker memory and reopened in 782 ms.
  - Used real mouse and key input for the backpack, placing, moving, belts and group demolition. Looked for overlaps at 1280 × 720, 760 × 620, 820 × 1180, 844 × 390 and 390 × 844.
- **Left over:**
  - The simulator's times are the same as before this change (31.89/94.75/306.79 hours) and still well over target until robots arrive.
  - The small planet had a single frame of about 110–130 ms in both touch-emulated runs. The cause is not known.
  - Sounds were triggered but not judged by ear. No physical phone was tested.

## 29 December 2026: Capsule controls and HUD plan

- Added `plan/12-capsule-controls-hud.md`: the owner’s capsule, hammer, packager and HUD revision, with clickable Moon Sweepers screenshot URLs for the on-foot HUD, build mode, build menu, Tab backpack, capsules, deposit, packager, belts and vehicle tank.
- Pointed `AGENTS.md` and `plan/00-overview.md` at that document. Game code is unchanged.
- `AGENTS.md` now asks for a commit after each stage and each major feature.

## 28 December 2026

- Plan version 1 written (plan/).
- Last version before the plan copied to current-build/, with its balance simulator and test harness in current-build/tools/.
- AGENTS.md briefing added for coding agents.

## 28 December 2026 (later)

- Plan version 2: one dust layer per region with biomes, equal-size regions, start on the equator, Mars gravity, build hammer, no sell option, co-op-ready upgrade groups. Hexes are now called regions.
- Open questions 14 to 18 accepted. Added the safeguards against running out of a resource (budget rule, colony reserve, reclaimer, dust traps).
- Colony reserve removed. Biome regrowth added: if a required resource runs out, a third of that biome's finished regions regrow and Ledger tells the player.
- Added REVIEW-AND-PROMPTS.md: design summary and a prompt for each build stage.
- Robots: flat costs, fleets limited by robot docks, catchers and power. Added Dock capacity research, two abilities per colony level with suit modules, buildable transit pads, and the Web Worker simulation plan.

## 28 December 2026: Stage 0

- **New layout:** the game is split into 24 ES modules under `src/`, loaded by `src/main.js`. three.js 0.160.0 is pinned through an import map, with no build step. Styles moved to `styles.css`.
- **Same gameplay:** the code was converted with a parser, not rewritten by hand. Each name is either imported from the module that defines it or kept on `shared` (22 names that other modules reassign, 28 needed by earlier modules). The code is formatted with Prettier.
- **Data:** balance tables are in `src/data/balance.js`. World constants (`DAY`, `HALL`, `WALL`, `DOORS`) and the destructured tables are in `src/data/index.js`. Names and buried objects are in `src/data/content.js`.
- **Claude-only hooks removed:** cloud saves and hot reload. Saving uses localStorage only, as before.
- **Tools:**
  - `tools/serve.js` (`npm start`).
  - `tools/balance-sim.js` (`npm run sim`), with the same results as before: small 9.8 h, medium 31.6 h, large 69.0 h.
  - A Node Playwright autopilot (`npm run autopilot`), which can also run `current-build` for comparison.
  - Unit tests (`npm test`, 14 tests).
- **Checked:**
  - All 14 unit tests pass.
  - All three planets load and reach play with no errors.
  - All 10 autopilot checks pass on the small planet: sweeping, hex bonus, selling, buying every tool and five vehicles, driving, a full factory line, robots, simulation speed (0.5 ms a step), orbit view and saving.
- **Known gaps, left for later stages:**
  - Variable names are still the old short ones (`G`, `P`, `M`).
  - Some tuning numbers (storm timing, dust devils, tool feel) are still written inside logic files instead of `src/data/`.
  - The medium and large planets were not put through the full autopilot after its checks were fixed.

## 28 December 2026: Stage 0 restored

- **Missing modules rebuilt** from `legacy/game.js` to match the surviving Stage 0 files. The six files that were still here (`util.js`, `terrain.js`, `models.js`, `player.js`, `panels.js`, `save.js`) were left as they were.
- **Claude-only hooks stay removed.** Saving uses localStorage only.
- **Module test** now reads `export { ... }` lists, destructured exports, and multi-line imports, which the rebuilt files use.
- **Checked:**
  - All 14 unit tests pass.
  - Balance simulator: small 9.8 h, medium 31.6 h, large 69.0 h.
  - The title screen starts a game. Small, medium and large planets load. Sweeping, the shop and the orbit map work, with no console errors besides a missing favicon.
  - All 10 autopilot checks pass on all three planets. Simulation speed was 0.36 ms, 0.31 ms and 0.30 ms a step.
- **Known gaps, left for later stages:** the same as the original Stage 0 notes above. README and the autopilot still mention `current-build/`; this copy keeps the old game in `legacy/`.

## 28 December 2026: Stage 1 prompt rewritten

- The Stage 1 prompt, and the matching notes in `plan/02-world.md`, `plan/09-technical.md`, `plan/10-stages.md` and `AGENTS.md`, now require the current art style.
- Dust must meet cleanly at region edges, including pentagons. Separate slabs are allowed only if the seams stay closed.
- Biome colours must blend across neighbouring regions. Hard hex colour steps are a fail.
- Landfall and the four Mk.1 brush tools reuse the current models, with a little extra detail if needed.
- Stage 1 is not done until a browser check on all three planets confirms Landfall, the starting tools, nearby dust, a pentagon, a biome edge and the orbit view.

## 29 December 2026: Stage 1 — the new world

- Replaced the Stage 0 runtime with a fixed-tick simulation worker, command interface, typed region arrays and a seeded world generator. The three grids contain 39,692, 158,762 and 635,042 regions, with 12 pentagons each. Added five biomes, sector scenery, the clean Landfall plaza, buried sites, survey monuments, the weather station and the crashed drop. `legacy/` remains untouched.
- Kept the depot, brush models, sky and lighting. Added camera-relative terrain, shared corners, a blended regional texture for orbit, 22.5 cm dust and 24 × 24 brush masks. Sweeping finishes at 95% with a chime and survey lines. Added Mars gravity, day/night, drifting storms, the scanner, minimap and orbit controls.
- Four Mk.1 brushes are free for this stage. Only red dust can be removed. Tanks unload near Landfall. The economy, higher-tier tools, factory and robots belong to later stages.
- Saves now use gzip-compressed version 3 IndexedDB records with world, colony and separate player parts. Each size has its own slot. Old saves trigger a notice and remain untouched.
- `npm test`: 29 passed, including all-size topology and biome checks, exact brush-cell walking heights, deterministic storm replay, mask eviction and save restoration. `npm run sim` reports starting dust totals and brush contact times; the previous economy is labelled as a reference only.
- `npm run autopilot -- --shots`: all three desktop runs passed in Chrome 159 at 1280 × 720 on an RTX 4070 SUPER, with no console errors. The accelerated walking test crossed both poles in 15.01, 30.00 and 59.99 minutes. During walking, scanning and sweeping, mean frame intervals were 4.17 ms for each size (p95 4.30, 4.30 and 4.20 ms). Maximum sampled simulation time was 0.20 ms. Estimated page + worker heaps and backing storage were 65.1, 85.2 and 81.2 MB, excluding native and GPU allocations. Large saved in 19 ms and reopened in 432 ms; swept masks matched byte for byte.
- Reviewed all three desktop contact sheets: the depot and four tools retained their detail, pentagon ground met cleanly, and biome edges blended in first person and orbit. Corrected speckling on exposed dust walls. Screenshots and JSON reports are generated in `tools/autopilot/out/`.
- `npm run autopilot -- --mobile --shots --offline` passed all sizes in Chrome touch emulation. Also checked live CDN boot, touch navigation, scanner bearings, old-contract notice and save-and-quit. Physical phone performance remains unverified.

## 29 December 2026: Stage 1 — smoother dust, a livelier orbit and a pause menu

- **Dust:** brushes leave smooth, rounded marks with soft banks. Masks grew from 24 × 24 to 72 × 72 cells, and the dust near the player is one continuous surface instead of a slab per region.
- **Large rocks:** their regions now hold dust around the rock. Before, those regions started bare and counted as finished. Dust under the rock is not counted.
- **Orbit:** added relief, craters, about 1,100 oversized rocks at their real places, Landfall, the buried colonies, the supply drop, weather station and survey monuments, with shadows. Dragging now moves the ground with the pointer.
- **Pause menu:** Escape pauses the game and opens Display, Graphics, Sound, Controls and Help. Keys can be changed. P no longer does anything. Switching windows also pauses. Added brush, wind and finish sounds with volume controls.
- **Saves:** leftovers from the game before Stage 1 are deleted when the page opens. Save version 4 upgrades version 3 saves. "Start this planet over" is under Help.
- **Fixed:** a pointer capture error when clicking to take the mouse.
- **Checked:**
  - 33 unit tests pass.
  - The autopilot passes on all three planets, on desktop and in touch emulation, with new checks for Escape, P and the orbit drag direction. Laps were 15.01, 30.00 and 59.99 minutes.
  - On an RTX 4070 SUPER at 1280 × 720, mean frame time was 4.17 ms on every size and simulation time peaked at 0.60 ms. Large used about 129 MB (page and worker, without GPU memory) and reopened in 0.62 s.
- **Left over:** large rocks can still be walked through. Performance on a physical phone is unverified.

## 29 December 2026: Stage 1 — full-height sweeping, brush ring and solid props

- **Sweeping:** every Mk.1 brush clears the full dust height in one pass. Walking or running no longer leaves a thin film. Width and tank size still differ between brushes.
- **Brush ring:** a circle on the ground shows where the current brush will clean.
- **Collision:** large boulders, colony buildings, survey monuments, the weather station and the supply drop stop the player. Small rocks can still be walked through.
- **Ledger:** the opening hint stays until you have collected red dust. After that it asks you to keep sweeping.
- **Checked:** 35 unit tests, including a full-height pass at a run and walking into a large rock. The autopilot passed on small, medium and large. In the browser, the brush ring showed on the dust, a second pass over the same spot collected nothing, and medium and large loaded with no console errors.
- **Left over:** performance on a physical phone is unverified. Brush-speed research will need a new effect for Mk.1 brushes when Stage 2 adds it.

## 29 December 2026: Stages 2 and 3 — colony and factory

- Preserved the Stage 1 baseline in `7a69651`. Kept the existing lighting, terrain and depot, added subtle wind ripples and mineral flecks close to the ground, and carried the art direction into future stage prompts.
- Added version 5 migration for Stage 1 hub stock and tank contents. Ownership of existing brushes is retained.
- Added the build hammer’s site plan, ground placement, construction checks, belt routing, recipes, reusable layouts, upgrades, planned construction and full demolition refunds. Added colony, production and building shortcuts to the controls and help.
- **Stage 2:** replaced the old economy with shared hub stock, regional salvage, four three-phase projects, advancements, 18 research lines and a nearest-unlock HUD. Added the five tool families, blower, vacuum bomb, sonic pulse, six suit modules and the Scuttle, Dune roller and Olympus hauler. Larger blasts spread their work across ticks and resume after saving.
- **Stage 3:** added five belt grades, logistics and storage, recipe selection, recovery machines, supply checks and biome regrowth. Production statistics show ten minutes of history and link problems to a site camera. The renderer batches factory geometry, draws nearby cargo and marks factory routes and regrown patches in orbit. Rocket works placement still requires the Stage 6 Vault.
- **Tests:** 69 passed. The small-planet integration test accelerates raw harvesting and travel, then runs 920,021 actual factory ticks to reach Quarry. Tested conservation, splitter fairness, capacity, recovery, upgraded line refunds, migration and reload during production. Lint checks passed.
- **Browser:** all three sizes passed desktop and mobile-emulation autopilot checks, including saves and 15.01/30.00/59.99 minute laps. Small also earned the hammer through sweeping, ran a kiln loop and exercised the kit and vehicles with a test inventory. Fixed a brush-only rendering error when opening Build. Desktop large averaged 4.17 ms per frame, peaked at 0.30 ms sampled simulation time, used an estimated 267 MB of page/worker memory excluding GPU/native allocations, and reopened in 602 ms. A separate cold maximum-blast check on large peaked at 3.77 ms after batching. No physical phone measurement.
- **Balance:** the Stage 2 temporary tools-only small run reached Frostline with a 5.24 minute longest gap. At real factory costs the required route with efficiency research fits the 35% supply rule on all sizes. Before robot automation, serial production and manual cleanup project 31.89/94.75/306.79 hours, with longest unlock gaps of 126.81/378.14/1,162.59 minutes. These exceed the final pacing targets. Recheck as automation arrives and during Stage 8.

## 29 December 2026: First-person building and personal inventory

- Replaced the overhead planner with a held hammer, blueprint drawer and full-size placement previews. Aim and walk while building. F equips or stows, B opens blueprints, R rotates and T changes Mk. Copy, demolition, belt routing, inspection and upgrades work on the ground.
- I opens the backpack separately from Colony. Assign, swap and clear tools, move dust between tank and backpack, withdraw supplies at Landfall and drop packages. The pack upgrades from 100 to 8,000 units, the hotbar from two to nine slots. Y opens production stats.
- Manual unloading now requires holding E at the marked deposit station, hopper or crate. Left click or X sweeps. Dust tether and automated deliveries remain automatic. Demolishing returns paid materials and cargo to the backpack first. Persistent ground packages retain anything that won't fit. Hold E to collect what fits.
- Save version 6 carries existing tools forward, initially slotting just the held tool. Added detailed cargo models, moving treads, separate return lanes, reduced-motion handling and clearer advancement and blueprint descriptions.
- **Verified:** 79 tests passed, including partial pickup, manual holds, empty hands, upgrade charges, cargo identification and IndexedDB round trips. Desktop and touch-emulated autopilots passed all three sizes, including a real hold at the deposit station. The small-planet run also exercised hammer placement, demolition overflow and pickup after a return trip. Desktop large reopened in 616 ms, estimated 257 MB of page and worker memory, peak sampled simulation 0.20 ms. Lint and diff checks passed. The simulator still passes the resource budgets; its earlier manual-cleanup pacing gap remains, and it does not model optional backpack upgrades or time spent holding E.
