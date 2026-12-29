# 12. Capsule inventory, hammer, packager and Moon Sweepers HUD

Owner request after the first-person hammer pass. Copy Moon Sweepers controls and HUD layout. Keep Mars Sweepers names and the Stage 1 look (rust, white, ink, blue). Do not copy Moon Sweepers names such as Building Tool, Capsule Catcher or Lunar Surface Department. Do not add money.

**Status:** built on 29 December 2026. See `CHANGELOG.md`. Keep using the pictures below when changing these screens. The packager described here was removed the same day: a hopper now empties every tool and the backpack. A later plan pass writes HUD lines as sentences, adds keycap icons, and moves upgrades to the hub stations. See [`plan/13-finish-panels-belts.md`](13-finish-panels-belts.md).

This document is the implementation brief for that revision. Open every HUD URL below before drawing a screen. Match layout, spacing and control placement. Restyle with Mars colours. Ignore money, sell panels, flags and Moon Sweepers names.

## HUD picture URLs

These are real Moon Sweepers screenshots. Each row is a clickable URL. Open the URL in a browser; do not rely on a thumbnail in chat.

| Screen | What to copy | URL |
|---|---|---|
| On-foot tool HUD | Bottom-left tank gauge, tool name, kg, FULL, circular hotbar, Q pack prompt, right-side Tab / Q hints | https://static.allthings.how/wp-content/uploads/2026/12/moon-sweepers-toothbrush-container-full.webp |
| Hammer on the hotbar | An empty slot is selected and the hammer sits in slot 1, so no tank shows bottom left. Right hints include Tab and Q. For the hammer in hand, use the build mode picture | https://images.steamusercontent.com/ugc/9606337836225997382/1150B7BFF08090525BCB7F326DF4EA24EB8A5587/?imw=1920 |
| Build mode HUD | Hammer in first person, circular hotbar, bottom prompts for build menu / B / R / X, hex minimap, compass, sector percent | https://images.steamusercontent.com/ugc/16462726063208960017/8D9074B4D38EAB2A53D6D6D01C41E847EFAE745C/?imw=1920 |
| Circular hotbar | Selected slot named under the icon. Right-side Tab hint | https://images.steamusercontent.com/ugc/12658899851267620539/8E54AE3DDAC4E83CFE86EF24F36A3E8DDD4D270C/?imw=1920 |
| Build menu, Logistics | Two-panel BUILD window: category tabs, card grid, selected-item inspect panel, bottom Build / Scroll / Close / Exit prompts | https://oyster.ignimgs.com/mediawiki/apis.ign.com/moon-sweepers/a/a3/Moon-sweepers-packager-build-menu.jpg |
| Build menu, Services | Same BUILD window with a denser card grid and inspect panel | https://tposegaming.com/wp-content/uploads/2026/12/Moon-Sweepers-Leviathan-in-Build-menu.webp |
| Build menu, packager card | Selected logistics card with inspect panel showing footprint, height and cost | https://tposegaming.com/wp-content/uploads/2026/10/Moon-Sweepers-packager-menu-cost.webp |
| Backpack / Tab inventory | Inventory slot grid. Tools and capsule stacks share slots. Capsule stacks show a count. Hotbar remains visible at the bottom | https://i.redd.it/jm36bqiaiy9i1.png (browsers may redirect this one, so use [the post it comes from](https://www.reddit.com/r/MoonSweepers/comments/1yu8kdj/is_there_an_easy_way_to_dump_capsules_in_my/)) |
| Backpack beside storage | Inventory panel with a 10-slot row, selected tool outline, no tank meters on the inventory screen | https://tposegaming.com/wp-content/uploads/2026/12/moon-sweepers-crew-locker.webp |
| Capsules on the ground | Handheld capsules, Collect / Carry prompts, nail-brush tank gauge, right-side key hints | https://tposegaming.com/wp-content/uploads/2026/10/Moon-Sweepers-capsule-packing.webp |
| Hub deposit | Round chute, hold E. Mars keeps deposit and drops the sell panel | https://static.allthings.how/wp-content/uploads/2026/12/moon-sweepers-dust-collector-deposit-and-sell.webp |
| Packager output | Hand-tool dust goes in; 1 kg capsules leave on a belt | https://static.allthings.how/wp-content/uploads/2026/12/moon-sweepers-packager-capsules-on-belt.webp |
| Belt placement | Hammer in hand, blue belt ghost snapping to a building input | https://static.allthings.how/wp-content/uploads/2026/12/moon-sweepers-belt-research-lab-input.webp |
| Vehicle tank | Same bottom-left gauge language while driving | https://images.steamusercontent.com/ugc/14974810628917969359/815F151623C748B665ECFAC8DC034086A3CD5C9B/?imw=1920 |

Wiki sources for rules, not pictures: [controls](https://wikily.gg/moon-sweepers/controls), [resources and capsules](https://wikily.gg/moon-sweepers/resources-and-capsules), [packager](https://wikily.gg/moon-sweepers/machines/packager), [building tool](https://wikily.gg/moon-sweepers/cleaning-tools/building-tool).

### On-foot tool HUD

https://static.allthings.how/wp-content/uploads/2026/12/moon-sweepers-toothbrush-container-full.webp

![Moon Sweepers full toothbrush HUD](https://static.allthings.how/wp-content/uploads/2026/12/moon-sweepers-toothbrush-container-full.webp)

### Hammer on the hotbar

https://images.steamusercontent.com/ugc/9606337836225997382/1150B7BFF08090525BCB7F326DF4EA24EB8A5587/?imw=1920

![Moon Sweepers hammer hotbar HUD](https://images.steamusercontent.com/ugc/9606337836225997382/1150B7BFF08090525BCB7F326DF4EA24EB8A5587/?imw=1920)

### Build mode HUD

https://images.steamusercontent.com/ugc/16462726063208960017/8D9074B4D38EAB2A53D6D6D01C41E847EFAE745C/?imw=1920

![Moon Sweepers build mode HUD](https://images.steamusercontent.com/ugc/16462726063208960017/8D9074B4D38EAB2A53D6D6D01C41E847EFAE745C/?imw=1920)

### Build menu

https://oyster.ignimgs.com/mediawiki/apis.ign.com/moon-sweepers/a/a3/Moon-sweepers-packager-build-menu.jpg

![Moon Sweepers build menu, Logistics tab](https://oyster.ignimgs.com/mediawiki/apis.ign.com/moon-sweepers/a/a3/Moon-sweepers-packager-build-menu.jpg)

https://tposegaming.com/wp-content/uploads/2026/12/Moon-Sweepers-Leviathan-in-Build-menu.webp

![Moon Sweepers build menu, Services tab](https://tposegaming.com/wp-content/uploads/2026/12/Moon-Sweepers-Leviathan-in-Build-menu.webp)

https://tposegaming.com/wp-content/uploads/2026/10/Moon-Sweepers-packager-menu-cost.webp

![Moon Sweepers packager inspect panel](https://tposegaming.com/wp-content/uploads/2026/10/Moon-Sweepers-packager-menu-cost.webp)

### Backpack / Tab inventory

https://i.redd.it/jm36bqiaiy9i1.png

![Moon Sweepers Tab inventory with tools and capsule stacks](https://i.redd.it/jm36bqiaiy9i1.png)

https://tposegaming.com/wp-content/uploads/2026/12/moon-sweepers-crew-locker.webp

![Moon Sweepers inventory panel beside the crew locker](https://tposegaming.com/wp-content/uploads/2026/12/moon-sweepers-crew-locker.webp)

Mars has no crew locker. Copy the left Inventory panel: square slots, selected outline, stack counts, drag between slots. Put the hotbar row on the same screen so the player can move items between hotbar and backpack.

### Capsules, deposit, packager, belts, vehicle

https://tposegaming.com/wp-content/uploads/2026/10/Moon-Sweepers-capsule-packing.webp

![Moon Sweepers capsules on the ground](https://tposegaming.com/wp-content/uploads/2026/10/Moon-Sweepers-capsule-packing.webp)

https://static.allthings.how/wp-content/uploads/2026/12/moon-sweepers-dust-collector-deposit-and-sell.webp

![Moon Sweepers deposit chute](https://static.allthings.how/wp-content/uploads/2026/12/moon-sweepers-dust-collector-deposit-and-sell.webp)

https://static.allthings.how/wp-content/uploads/2026/12/moon-sweepers-packager-capsules-on-belt.webp

![Moon Sweepers packager capsules on a belt](https://static.allthings.how/wp-content/uploads/2026/12/moon-sweepers-packager-capsules-on-belt.webp)

https://static.allthings.how/wp-content/uploads/2026/12/moon-sweepers-belt-research-lab-input.webp

![Moon Sweepers belt placement preview](https://static.allthings.how/wp-content/uploads/2026/12/moon-sweepers-belt-research-lab-input.webp)

https://images.steamusercontent.com/ugc/14974810628917969359/815F151623C748B665ECFAC8DC034086A3CD5C9B/?imw=1920

![Moon Sweepers vehicle dust gauge](https://images.steamusercontent.com/ugc/14974810628917969359/815F151623C748B665ECFAC8DC034086A3CD5C9B/?imw=1920)

## What was wrong before this revision

- The hammer is a flag (`player.hammer`), taken out with **F**. It is not a [`TOOLS`](../src/data/kit.js) item and does not sit on the hotbar.
- [`src/data/interface.js`](../src/data/interface.js) binds backpack to **I** and the hammer to **F**. Hammer mode in [`src/ui/controls.js`](../src/ui/controls.js) swallows inventory.
- Dust lives in one shared `player.tank` / `player.cargo`. The backpack is a kg meter in [`src/ui/inventory.js`](../src/ui/inventory.js), not a slot grid.
- The HUD in [`index.html`](../index.html) is a Mars card layout. It does not follow the Moon Sweepers bottom-left tank, circular hotbar and right-side key hints.
- There is no packager. Field dust only reaches the hub by walking it back or dumping a tank into a hopper.
- The hammer bar in [`src/ui/build-menu.js`](../src/ui/build-menu.js) is cramped. Place, demolish, rotate and deposit have almost no juice. Hammer faces in [`src/render/models.js`](../src/render/models.js) point left and right.

## Controls

Keep WASD, Shift, Space, mouse look, left-click sweep, hold E, M map, 1–9, Esc. Capture Tab with `preventDefault`. Escape still closes panels and remains the only menu key. The shop, research lab and shop resources monitor open with E at Landfall. C does not open a panel. The remote resource monitor is a hotbar tool. With it in hand, right click opens hub stock and production rates. See [`plan/13-finish-panels-belts.md`](13-finish-panels-belts.md).

**On foot**
- **Tab** opens and closes the backpack, including while the hammer is out. Free **I** for remapping.
- **Q** packs the held tool tank into capsules, or drops / throws the held capsule stack.
- **F** picks up a nearby capsule or ground package. F no longer takes out the hammer.
- **B** or **right click** with the build hammer in hand opens the blueprints. Without the hammer, B does nothing useful and the hint says to equip the hammer.
- **Right click** with the resource monitor in hand opens and closes its GUI.
- **G** scans for dust. Q is now pack / drop.
- **1–9** select hotbar slots. A slot may hold a tool, the hammer, the resource monitor, or up to 10 capsules of one dust.
- Wheel cycles the hotbar on foot, including while the hammer is in hand and you are not placing or moving a building.
- Left click sweeps with a cleaning tool. **X** remains the remappable sweep key on foot.
- **Ctrl** uses Ground pound in midair when that module is fitted. Either Ctrl key works.

**Hammer in hand / build mode**
- Right click or **B** opens blueprints. Escape closes the window and restores mouse look without another click where the browser permits pointer lock.
- **V** lets the hammer start and finish a belt on ground, another belt or a machine port. The first anchor and the confirmed build have distinct sounds.
- Left click places. Wheel rotates a new placement in 60° steps.
- **X** demolish mode. **R** Move/Rotate: the building follows the cursor, and the wheel rotates it. **T** cycle Mk or upgrade the aimed belt.
- Middle click copies the aimed piece. Right click cancels.
- Switch tools with 1–9 to leave build mode. The wheel still changes slots unless a placement or Move/Rotate is using it to turn.

Touch keeps large Place / Pack / Pick up / Backpack / Build buttons. With the resource monitor in hand, touch shows a large Monitor button that opens the same GUI as right click. Update pause help, the corner reminder and remappable `ACTIONS`.

## Build hammer as a tool

Add the build hammer to [`src/data/kit.js`](../src/data/kit.js) as a special tool with `tank: 0`. The first Landing advancement still unlocks it, then it lives on the rack / hotbar / backpack like any other tool. [`src/sim/construction.js`](../src/sim/construction.js) checks that the held tool is the hammer, not `player.hammer`. Change the advancement text in [`src/data/progression.js`](../src/data/progression.js) from “Press F” to putting the hammer on the hotbar and pressing B.

The hammer has no dust container. Bottom-left HUD shows the hammer name and no fill gauge. See the build mode URL above.

## Resource monitor as a tool

The remote resource monitor is a special tool with `tank: 0`, bought in the shop. It lives on the hotbar, backpack or shop rack like the hammer. Bottom-left HUD shows the monitor name and no fill gauge. With it in hand, right click opens hub stock and production. See [`plan/13-finish-panels-belts.md`](13-finish-panels-belts.md).

## Per-tool tanks

Each owned cleaning tool keeps its own cargo. Switching tools switches the HUD gauge. Vehicles keep their own tanks. Research tank bonuses still apply.

Sweeping fills the held tool only. Q packs that tool. A full tool stops collecting until packed, deposited or loaded into a packager.

The backpack screen does **not** show tanks. Tank fill appears on the bottom-left HUD and as a small fill on hotbar tool icons.

## Backpack screen

Replace the two-tab kg transfer UI with a Moon Sweepers-style overlay. Use the Tab inventory URLs above.

- Top or side: hotbar slots.
- Main grid: backpack slots. Start with **10**. Upgrades add slots (20 / 30 / 40), paid with hub resources. Numbers live in [`src/data/inventory.js`](../src/data/inventory.js). Each backpack or hotbar upgrade shows current slots against the next size, and hub stock against the cost.
- Drag, click-to-move, and right-click to split a stack. Moving a tool or capsule stack between hotbar and backpack is the whole job of this screen.
- Each slot holds one tool, or up to **10** capsules / goods of one type.
- No tank meters, no hub stock list, no amount spinner. Hub supplies stay on hold E at the station, the resources monitor in the shop, and the handheld resource monitor after it is bought.
- Tools may sit in the backpack. Clearing a hotbar slot can move the tool into a free backpack slot; if the backpack is full, the tool stays on the rack.
- Mars has no crew locker. Do not add a second shared grid.

## Dust capsules and getting dust to the hub

Player-facing carried dust becomes capsules. Factory belts stay amount-based. Nearby belt cargo already draws dust drums in [`src/render/belt-goods.js`](../src/render/belt-goods.js).

```mermaid
flowchart LR
  sweep[Sweep into that tool tank] --> packQ[Q packs capsules]
  sweep --> packager[Hold E at packager]
  packQ --> slots[Hotbar or backpack slots]
  slots --> hub[Hold E at hub]
  slots --> drop[Q drops capsule]
  drop --> pickup[F picks up]
  pickup --> slots
  packager --> belt[Belt of 1 kg capsules]
  belt --> hub
  hopper[Hopper still takes tank dust]
```

Rules, all numbers in data files:
- One handheld capsule holds **1 kg** of one dust type: red, iron sand, basalt grit, glass sand or deep frost.
- Each backpack or hotbar slot holds up to **10** capsules of one type.
- Q packs as many full capsules as free slots allow. Leftover kg stays in that tool.
- Manufactured goods also occupy slots, stack 10. Demolition refunds go to free slots; overflow becomes a ground package.
- **Hub:** hold E at the deposit station unpacks carried capsules from hotbar and backpack, plus the held tool tank and current vehicle tank, into shared hub kg. No sell step.
- **Hopper / crate:** hold E still empties the held tool tank (and vehicle) as bulk dust. This is the existing field dump, not the capsule path.
- **Packager:** new Landing logistics building, unlocked with hopper and belts. Hold E with a cleaning tool to load that tool’s dust into the packager hopper. Once a belt is on the output, it emits 1 kg capsules of that dust. No power. Footprint and rates go in [`src/data/factory.js`](../src/data/factory.js). Suggested defaults: 100 kg hopper, one capsule as fast as the belt has room.
- Carry capsules to the hub, or run a packager belt to the hub. Walking a full tank to a hopper still works for bulk factory feed.

Launcher and Mother Mop payloads stay Stage 4–5. This pass is handheld packing, carrying, dropping, pickup, hub deposit and the packager.

Save **version 7** in [`src/save/migrate.js`](../src/save/migrate.js): convert version 6 bulk backpack dust into capsule stacks, move the shared tank onto the current tool, put an unlocked hammer onto the rack or a free slot, keep leftover kg in that tool, and add a migration test.

Ground capsules are pooled meshes near the camera, never one object per region.

## HUD restyle

Rebuild [`index.html`](../index.html) HUD and [`src/ui/contract.js`](../src/ui/contract.js) toward the reference shots:

- Bottom left: held tool name, vertical or bar tank, kg, FULL. Hidden tank when the hammer or resource monitor is held.
- Bottom centre: circular hotbar slots. Selected slot outlined. Tool slots show a small tank fill. Capsule slots show type colour and count.
- Bottom centre prompts: context actions such as Sweep, Pack capsule, Build, Place. Each prompt shows a keycap icon for the bound key, then the action in words.
- Right edge: key hints for Tab, Q, F, B, M and Esc, as keycap icons that follow the player’s remaps. With the resource monitor in hand, show the right-mouse icon.
- Top left: keep the nearby-region minimap, restyled toward the hex radar.
- Top middle: a large colony project progress bar. It names the next colony level, the current phase, and delivered against needed. See plan 13.
- Top right: keep planet / sector cleanliness.
- Keep Ledger goals as a compact top-left card under or beside the minimap. Write those goals as short sentences. The card shows the current field action and the next unlock with current progress. See plan 13.
- Mars palette only: ink `#2b1216`, rust `#b4481f`, white `#f4efe9`, blue `#0b6fc4`, sky `#7cc8ff`. Barlow / Barlow Condensed. 44 px targets. `prefers-reduced-motion`.

The shop, research lab, map, scan and pause stay reachable. Upgrades happen only at the shop or research lab. The old rectangular tank card and Backpack button can remain as a small fallback on touch.

## Build menu layout

Use the three build-menu URLs above. Replace the overlapping top-right strip with a two-panel BUILD window: category tabs, a card grid that cannot shrink or stack, and a selected-item inspect panel. Bottom prompts sit in one row. Keep white cards, rust headers, 44 px targets and the 3D ghost.

## Feedback and hammer orientation

Extend [`src/ui/sound.js`](../src/ui/sound.js) with short synthesised cues, gated by the effects slider:
- Place: hammer strike and a solid thud, plus a brief hammer swing.
- Rotate: click as the ghost snaps.
- Demolish: break burst and a lower crack.
- Deposit: dust rush into the intake while E is held, then a settle tone.
- Pack, drop, pickup and packager load get quieter versions of the same family.

Respect `prefers-reduced-motion`: keep sound and colour, skip swing and particles.

Rotate the hammer head 90° around the handle so the striking faces point up and down. Adjust the first-person pose in [`src/render/equipment.js`](../src/render/equipment.js) so the head still reads clearly and stays off the reticle.

## Docs, tests, checks

- Record the decision in [`AGENTS.md`](../AGENTS.md). Update [`plan/04-tools-and-vehicles.md`](04-tools-and-vehicles.md), [`plan/06-factory.md`](06-factory.md), [`plan/09-technical.md`](09-technical.md) and [`plan/10-stages.md`](10-stages.md): Tab backpack, hammer as a tool, B build mode, per-tool tanks, capsule slots, hub capsule deposit, packager.
- Tests first: per-tool tanks, slot limits, mixed dust types, pack / drop / pickup, hub capsule deposit, packager load and belt output, demolition overflow, version 6 to 7 migration.
- Then `npm test`, `npm run sim`, `npm run autopilot`.
- Browser: HUD against the reference URLs on desktop and a narrow window; Tab backpack transfer; equip hammer and press B; pack, hub deposit and packager loop; hammer faces; place / rotate / demolish feedback. Check all three planet sizes for console errors.
- [`CHANGELOG.md`](../CHANGELOG.md) at the end. Stop after this revision; do not start Stage 4.

Suggested defaults used because the owner did not specify them: scan moves to G, backpack upgrades are 20 / 30 / 40 slots, packager hopper is 100 kg, hopper still accepts tank dust.
