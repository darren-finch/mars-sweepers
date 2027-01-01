# 21. Main menu

Owner request, 30 December 2026. The title screens still feel unfinished. Take the layout and the screen flow from Moon Sweepers. Keep Mars Sweepers names, Mars colours, the live planet, unlimited named worlds, invite codes and accounts. Do not copy Moon Sweepers names, Steam buttons, or the astronaut editor.

Built on 30 December 2026, after the owner approved the mockups.

**Changed on 31 December 2026.** Worlds are one list, whether or not they are open for co-op. Settings and Profile open over the right 40% with the menu still on the left. The pause menu and every window in the game now share this look. The pause menu is split 40/60 and has **Back to Landfall**. Other windows open in the middle of the screen.

Open every picture in this file before drawing a screen. Match layout, spacing and which job each screen does. Restyle with ink, rust, white, blue and sky.

Pictures live in [`plan/menu-refs/`](menu-refs/). The clickable mock is [`plan/menu-mock.html`](menu-mock.html).

Owner decisions after the first plan:

- Keep today’s globe map as the main menu background. On desktop it stays full-screen behind the left panel. On a phone it stays as the short header.
- Remove Enable large planet. Large is a normal size choice, the same as Small and Medium.
- Later, plan 30 adds janitor presets and an Advanced panel on Create world. Keep this menu frame, the globe, and 44 px buttons.

## What is wrong now

The home screen is close: Play, Settings, Quit, the planet, the contract line. The trouble starts after Play.

- Play opens a second home screen that still shows the giant title, a small Back, and Singleplayer / Multiplayer. That page does no work of its own.
- Singleplayer puts the saved worlds and the whole New world form on one long page. On a desktop the new-world form sits below the fold. On a phone the giant title eats the first screen, and Delete is as loud as Continue.
- Multiplayer still wears the giant title, then a guest or sign-in card, then later join, the world list and New co-op world all together.
- Settings from the title is the in-game pause card, laid over the title.
- The large-planet checkbox sits on Play, Singleplayer and Multiplayer, even when that page is not choosing a planet.

### Mars Sweepers now

Home, 1440 × 900:

![Mars Sweepers home screen now](menu-refs/mars-now-home.png)

Play still shows the title, then two buttons:

![Mars Sweepers Play choice now](menu-refs/mars-now-play.png)

Singleplayer is one long page of worlds plus New world:

![Mars Sweepers Singleplayer now](menu-refs/mars-now-singleplayer.png)

Multiplayer keeps the same title block, then the name card:

![Mars Sweepers Multiplayer now](menu-refs/mars-now-multiplayer.png)

Settings is the pause card over the title:

![Mars Sweepers Settings from the title now](menu-refs/mars-now-settings.png)

Phone home is usable. Phone Play and Singleplayer still spend the first screen on the title:

![Mars Sweepers home on a phone now](menu-refs/mars-now-home-phone.png)

![Mars Sweepers Play on a phone now](menu-refs/mars-now-play-phone.png)

![Mars Sweepers Singleplayer on a phone now](menu-refs/mars-now-singleplayer-phone.png)

The globe that stays behind the new menu:

![Current globe, desktop](menu-refs/globe-desktop.png)

![Current globe, phone](menu-refs/globe-phone.png)

## What to copy from Moon Sweepers

Moon Sweepers keeps one frame on every menu page: a dark left panel, a hazard stripe, and the live scene on the right. The home list is short. Each later page has one job, a heading, and Back.

Home: Play, New game, Join game, Settings, Quit game.

![Moon Sweepers main menu](menu-refs/moon-now-home.png)

Play opens Saved worlds. One row is selected. Play, Rename and Delete sit on the bottom bar. New game is a small button on this page too.

![Moon Sweepers Saved worlds](menu-refs/moon-now-saved-worlds.png)

New game is a stack of cards. Each card has a name, one sentence, and a picture.

![Moon Sweepers New game](menu-refs/moon-now-new-game.png)

The public guide shot of the same New game page:

![Moon Sweepers New game cards, guide picture](menu-refs/moon-sweepers-new-game-modes.png)

Create world asks for a name, then size cards with a one-line use, then Create and play. The right side shows the body and how much there is to clean.

![Moon Sweepers Create world](menu-refs/moon-sweepers-easy-start-setup.png)

Join game is its own page: a list, a search, and Join crew. Mars has no Steam friends list, so the Mars page uses an invite code, then the co-op worlds this account already belongs to.

![Moon Sweepers Join game](menu-refs/moon-now-join.png)

Settings is a full menu page with tabs, not a card floating over the title.

![Moon Sweepers Settings](menu-refs/moon-now-settings.png)

Copy the frame, the one-job pages, the selected row, the size cards and the create-world preview. Leave Steam, Discord, awards, language, difficulty and the five save slots.

## Keep

- Sentence case. Play, New world, Multiplayer, Settings, Quit. Not ALL CAPS.
- Barlow Condensed and Barlow. Ink, rust, white, blue, sky.
- Today’s live globe as the menu background. The planet can keep turning.
- As many named worlds as the player wants. One save per world.
- Small, medium and large as equal size choices. No Enable large planet checkbox.
- Creative as a world flag, with no achievements.
- Single player with no account. Multiplayer with guest name or email sign-in.
- Invite codes. The Co-op pause page still holds the code after the world loads.
- Buttons at least 44 px tall. Mouse, keyboard and phone.
- `prefers-reduced-motion`.

## Recommended flow

The 29 December home was Play, Settings, Quit, then Play opened Singleplayer / Multiplayer. That extra hop is the empty page in the pictures above. Moon Sweepers puts the real jobs on the home list. This plan follows that.

```
Home
  Play          → Saved worlds → Continue
  New world     → Contract or Creative → Create world
  Multiplayer   → name or sign-in → Join with a code, your co-op worlds, New co-op world
  Settings      → Display, Graphics, Sound, Controls, Guide
  Quit
```

Back from a first-level page returns Home. Back from Create world returns to Contract / Creative, or to Saved worlds if New world was opened from there. Escape does the same as Back. On Home, Escape does nothing.

If there is no saved world yet, Play still opens Saved worlds, with one sentence and a New world button.

## The frame

Desktop, about 1440 × 900 and wider:

- Left panel, about 38% of the width, ink at about 92% opacity.
- A 10 px rust stripe on the right edge of that panel. Mars rust, not a Moon Sweepers hazard pattern unless a later art pass wants one.
- Right side: today’s live globe, with no menu chrome on top of it except the Create world readout.
- Home shows the agency mark, **Mars Sweepers**, and the contract line above the list.
- Inner pages drop the giant title. They show a page heading: Saved worlds, New world, Create world, Multiplayer, Settings.
- Every menu action uses the same big square rows as Home: full width, Barlow Condensed, no rounded corners.
- The selected or main action is a lighter ink bar with a rust mark on the left, the same idea as the Moon Sweepers PLAY row. That includes Continue, Create world, Join and New co-op world.
- Inner pages keep that same menu language.
- Version or “saves belong to this address” can sit in small type at the bottom of the panel. Stage 11 still needs that sentence.

Phone, 390 × 844:

- The globe stays as a short header, about 28% of the height, then the panel fills the width.
- The same pages, stacked. No hover-only actions.
- Saved-world rows put Continue on the row. Delete stays quieter, and still asks once.

## Mockups

These pictures are layout examples, not the live game. The globe is today’s title-screen view. Large is a normal size card. There is no Enable large planet checkbox. Inner-page actions use the same big square rows and rust highlight as Home.

Home, 1440 × 900:

![Menu mock, home](menu-refs/mock-home.png)

Saved worlds:

![Menu mock, saved worlds](menu-refs/mock-worlds.png)

New world:

![Menu mock, new world](menu-refs/mock-new.png)

Create world, with the globe readout and no large-world gate:

![Menu mock, create world](menu-refs/mock-create.png)

Multiplayer:

![Menu mock, multiplayer](menu-refs/mock-multi.png)

Settings as a full panel page:

![Menu mock, settings](menu-refs/mock-settings.png)

Phone, 390 × 844. The globe stays as the header:

![Menu mock, home on a phone](menu-refs/mock-home-phone.png)

![Menu mock, saved worlds on a phone](menu-refs/mock-worlds-phone.png)

![Menu mock, new world on a phone](menu-refs/mock-new-phone.png)

![Menu mock, create world on a phone](menu-refs/mock-create-phone.png)

![Menu mock, multiplayer on a phone](menu-refs/mock-multi-phone.png)

![Menu mock, settings on a phone](menu-refs/mock-settings-phone.png)

## Screens

### Home

Five rows: Play, New world, Multiplayer, Settings, Quit.

Play is selected when the page opens. Arrow keys move the selection. Enter opens it.

Quit still tries to close the tab, then says the browser kept it open.

### Saved worlds

A list of this browser’s single-player worlds, newest `updated` first. Each row shows:

- World name
- Planet size, regions, lap time
- Creative, when it is
- Last played, from the world’s `updated` time

Click a row to select it. Continue loads it. Rename changes the name in place. Delete asks once, then removes that world.

New world on this page opens the same New world flow as Home.

A large world is listed and continued like any other world.

### New world

Two cards, same shape as the Moon Sweepers mode cards:

- **Contract.** The usual job. Achievements count.
- **Creative.** Every tool and building unlocked. No achievements.

Each card has one sentence. Choosing a card opens Create world.

### Create world

Left:

- World name, dark text on white
- Three size cards: Small, Medium, Large. Each card has the lap time and one line: solo, a longer clean, the whole planet
- Create world
- Back

Right, on desktop: the live globe, the size name, the region count and the lap time. Changing the size card updates that readout. The title camera can pull back for Large and in for Small.

Creative was already chosen on the previous page. Show it as a line under the heading, with a way back to change it.

### Multiplayer

If the co-op server is missing, this page still opens and says what to start. Single player still works.

First, guest name or sign-in, on this same frame. Then one page with three jobs, in this order:

1. Join with an invite code
2. Co-op worlds this account already belongs to
3. New co-op world, which opens Create world with the co-op flag

Do not put New co-op world on the same scrolling form as the invite box if the list is long. A New co-op world button can open Create world, the same way Saved worlds does.

Sign out stays on this page.

### Settings

Use the same settings pages as pause: Display, Graphics, Sound, Controls, Guide. Draw them in the left panel with tabs, like the Moon Sweepers Settings picture. Done or Back returns Home.

The in-game pause card stays as it is. This change is the title screen only. Enable large planet leaves Settings when the title menu is rebuilt.

## Code

- `index.html` title section
- `styles.css` title rules
- `src/ui/contract.js` title flow
- `src/ui/together.js` and `src/ui/together.css`
- `src/ui/pause.js` only if title Settings needs a different shell from pause
- `src/ui/settings.js` and `src/save/save.js` for `allowLarge`, which this rebuild removes
- `src/save/save.js` already stores `updated`; show it
- `src/render/view.js` title camera, which stays the live globe

No save-version bump. No protocol bump. No change to `src/data/` balance. An old `allowLarge` flag in stored settings can be ignored.

When this is built, update the title-screen lines in `plan/09-technical.md`, `plan/16-coop.md` and `plan/20-coop-polish.md` so they match the new flow. Also update the README line that still asks the player to check Enable large planet.

## Order of work

| Step | Work |
|---|---|
| 1 | Left panel, rust stripe, inner-page headings, phone header, globe kept behind |
| 2 | Home list: Play, New world, Multiplayer, Settings, Quit |
| 3 | Saved worlds, with select, Continue, Rename, Delete |
| 4 | Contract / Creative cards, then Create world with size cards and the globe readout. Remove Enable large planet |
| 5 | Multiplayer on the same frame: name, join, worlds, new co-op world |
| 6 | Title Settings as a full panel page |
| 7 | Phone pass at 390 × 844 |

Each step ends with the title screen loading, with no console errors.

## Done when

- Home shows Play, New world, Multiplayer, Settings and Quit. Play does not open a second empty choice page.
- Today’s globe stays behind the menu on desktop, and as the header on a phone.
- A new player can make a Contract world without seeing sign-in.
- Saved worlds lists every local world. Continue loads the selected one. Delete still asks once. A large world continues like any other world.
- New world is its own page. Create world is its own page. The size cards show lap time. Large is always available.
- Enable large planet is gone from the title screens, Settings and the README.
- Multiplayer opens when the server is missing, and says what to start. Join with a code does not sit under the single-player list.
- Title Settings uses the menu panel. Pause in a world still uses the current card.
- Desktop 1440 × 900 and phone 390 × 844 both work. Buttons are at least 44 px. World name text stays dark on white.
- The game still loads on all three planet sizes. Existing worlds still open.

## Defaults until the owner says otherwise

| Choice | Default |
|---|---|
| Home list | Play, New world, Multiplayer, Settings, Quit |
| Background | Today’s live globe |
| Large planet | Always listed. No Enable large planet checkbox |
| Creative | A card on New world, not a checkbox on Create world |
| Title Settings | Full panel page |
| Hazard stripe | Solid rust bar |
| Menu buttons | Same big square rows and rust highlight on every page |
| Last played | Show the world’s `updated` time |

If the owner wants to keep Play → Singleplayer / Multiplayer, keep that hop, and still rebuild every later page with this frame.
