# 02. The world

## Planet sizes

A lap is a walk around a great circle through both poles at the base walking speed of 4.5 m/s, with no upgrades. Running, upgrades, vehicles and transit pads make real laps faster.

Regions are the same size on every planet, so bigger planets simply have more of them.

| | Small | Medium | Large |
|---|---|---|---|
| Lap on foot | 15 min | 30 min | 60 min |
| Radius | 645 m | 1,289 m | 2,578 m |
| Circumference | 4.05 km | 8.10 km | 16.2 km |
| Surface | 5.2 km² | 20.9 km² | 83.5 km² |
| Regions | 42,252 | 169,002 | 676,002 |
| Region size | about 125 m², 12 m across | same | same |
| Walk from Landfall to Westgate, Eastreach or the Vault | 3.8 min | 7.5 min | 15 min |
| Horizon from eye height | 47 m | 66 m | 94 m |

**Gravity** is true Mars gravity, 3.71 m/s², on every planet. Jumps are long and floaty, and steps between regions never block the player or vehicles. Large boulders, colony buildings, survey monuments, the weather station and the crashed supply drop do block walking.

## The region grid

- The planet is divided into **regions**, the game's name for its hexagonal cells. "Region" is the word used everywhere players can see it.
- The grid is a Goldberg polyhedron: an icosahedron with each edge cut into F steps, giving 10F² + 2 regions. F is 65, 130 and 260, so each planet has four times the regions of the one before, apart from the 12 pentagons. A region averages 12 m across. Plan 27 keeps that size. It adds a little more ground height, grouped rock and ice formations, small terrain details, and collision that matches the drawn shapes.
- Every region is a hexagon except 12 pentagons. The poles each sit on a pentagon. The other ten are survey markers, each with a small monument, and finding them is an achievement set.
- Regions are grouped into sectors of about 500 regions: 85, 338 and 1,352 sectors. Sectors drive robot planning, far-away simulation, saving and the sector-clean milestones.

## Dust

- **Small shape of the ground:** hollows, narrow ridges and lumps up to about a metre deep lie between the hills. They fade out around rocks, landmarks, bases and Landfall. Buildings and belts stay level and stand on footings.
- **Dust layer:** open ground is covered by dust about 1/8 of the player's height (22.5 cm deep). It is a real 3D layer, so clearing it visibly lowers the ground. Neighbouring regions meet with no gaps or cracks, including the 12 pentagons.
- **One kind per region:** each region holds one kind of dust, set by its biome.
- **Amount:** a region holds 1 kg of dust per square metre on open ground, about 125 kg per region before rocks and buildings take their share. These are game units, not real densities. Dust never sits under a collidable obstacle.
- **Totals:** 5.2 million kg on small, 20.9 million on medium and 83.5 million on large, before obstacle footprints are left out.
- **Sweeping:**
  - The region being worked shows real brush marks, through a fine grid of 72 × 72 cells inside it. Brush marks are rounded, with soft banks and slightly rough edges. Sweeping kicks up dust in the biome’s colour. The cells never show.
  - On open ground, a Mk.1 pass still clears the ordinary dust height. Walking fast never leaves a thin film behind. A ring on the ground shows the brush footprint.
  - Cleared cells show the bare ground underneath. The blue colony survey lines along a region's edges stay hidden until the player scans.
  - A region is **finished** when at least 99% of its dust is gone. The last crumbs vanish with a soft chime and a ring of light.
- **Finishing a region** gives salvage (see 07-resources.md). After plan 25, a building may stand on dust. Finishing is no longer required to build.
- **Survey lines** mark region edges only while scanning. Scan is a toggle. Press **G** to turn it on, and press G again to turn it off. G is the key it already uses, and it is rebindable. A phone uses the existing scan button, which also toggles. Scanning still shows biome, remaining dust, and the nearest patch of each biome. Turning scan off hides the survey lines again. The minimap and the globe may still draw region edges, because those are maps.

### Dust, rocks, buildings and buried finds

These rules ship in plan 25.

- **Never under a collidable obstacle.** Dust does not occupy the ground under rocks, buildings, colony ruins, landmarks, or any other prop that blocks walking. That footprint is left out of the dust count.
- **Piled around rocks.** Dust banks up around rocks, including small ones, and around other collidable props. The pile is higher against the obstacle and thins toward open ground.
- **Differing height.** The player may have to clean dust at more than one height. Open ground stays the ordinary layer. Deeper banks take extra work. A pass lowers the dust; it does not have to finish a deep pile in one stroke.
- **Buried finds.** Lost objects and other buried things sit in those piles. They stay hidden until the dust above them is cleared down far enough to uncover them. Then the player can walk up and collect them. Keep the 20, 40 and 80 counts.
- **Buildings clear their footprint.** Placing a building removes the dust under it, so the player never has to sweep under a building. That dust goes to the hub. Placing a building does not by itself finish a region or pay salvage. If the rest of the region is already clean, the region can finish.
- **Belts, gantries, pylons and towers** still stand over dusty ground. The player can sweep underneath them.
- **Demolish** does not put the cleared dust back.
- Keep region state in typed arrays and the existing sweep masks. Do not create a JavaScript object per region.

## Biomes

Each kind of dust lives in its own biome. Biomes are large connected patches, so every dust has places where it is plentiful.

| Biome | Dust | Share of the planet | Where | Tool family needed | Colony level |
|---|---|---|---|---|---|
| Red plains | Red dust | about 30% | Mostly near the equator, and always around Landfall | Brushes, Mk.1 | Landing |
| Rust fields | Iron sand | about 22% | Patches in the warm middle latitudes | Magnets, Mk.2 | Foundry |
| Basalt flats | Basalt grit | about 19% | Larger patches, often beside craters and ridges | Breakers, Mk.3 | Quarry |
| Glass dunes | Glass sand | about 15% | Patches toward the higher latitudes | Sonics, Mk.4 | Glassworks |
| Frost caps | Deep frost | about 14% | Both poles, with ragged edges reaching down toward 55° latitude | Thermals, Mk.5 | Frostline |

### How biomes are generated

1. **Frost caps:** both poles, from latitude and noise.
2. **Everything else:** fills the space between the caps from smooth noise at two scales.
   - The large scale makes the biome patches.
   - The small scale makes their edges ragged.
   - Glass dunes lean toward higher latitudes and red plains toward the equator.
3. **Distance rules** guarantee the early game stays close, measured in fractions of a lap from Landfall. The generator nudges noise until each rule holds:

   | Biome | Nearest patch from Landfall |
   |---|---|
   | Red plains | Landfall stands in one, at least 6 regions in every direction |
   | Rust fields | Within 1/20 of a lap: 200 m on small, 800 m on large |
   | Basalt flats | Within 1/10 of a lap |
   | Glass dunes | Within 1/6 of a lap |
   | Frost caps | At the poles, a quarter-lap away |

4. **Shares:** each biome's share of the planet stays within ±2 points of the table above.
5. **Boundaries** follow region edges. Every region is exactly one biome for gameplay. Drawing blends biome colours across neighbouring regions, so the ground still looks like continuous Mars, with ragged edges and no hard hex colour steps. A region keeps its own colour for most of the way to its edge, so nobody mistakes one dust for another.

### Biome features

Each biome has its own scenery, generated from a seeded random generator and drawn near the player:

| Biome | Features |
|---|---|
| Red plains | Wind-cut dunes, rounded red boulders, ripple patterns in the dust |
| Rust fields | Rust-crusted boulders with a metal sheen, dark streaks of magnetic sand all pointing the same way |
| Basalt flats | Clusters of hexagonal basalt columns, dark blocky rocks, cracked plates |
| Glass dunes | Black glassy shards, crystal clusters that catch the sun and sparkle, glass tubes where lightning struck |
| Frost caps | Ice spires, frozen sheets, blue cracks, gas vents that puff frost into the air |

- Most features are scenery on top of regions.
- Collidable rocks and props, large or small, keep dust off the ground under them. Dust piles around them. Large ones (big boulders, column clusters, ice spires) fill most of a region. The region cannot be built on, even when finished.
- Buried finds sit in the dust around those features. Place each object once: 20, 40 or 80 for small, medium or large. Uncover it by clearing the dust above it, then walk up to collect it. The separate audio log total is unchanged.

## Colony sites

| Site | Position | Biome | Footprint |
|---|---|---|---|
| Landfall (start) | On the equator | Red plains | The depot floor stays walkable. After plan 25, a new world starts with dust immediately outside the hub |
| Westgate | Equator, 90° west of Landfall | Basalt flats | 61 regions |
| Eastreach | Equator, 90° east of Landfall | Glass dunes | 61 regions |
| The Vault | South pole | Frost caps | 91 regions |

- Each buried site sits inside its biome under that biome's dust, so it needs that tier's tools to uncover. Westgate needs Mk.3, Eastreach Mk.4 and the Vault Mk.5.
- **Ruins rise** in stages as the dust is cleared, with roofs first, then walls.
- **Found:** a site is found when its centre region is finished. That shows the control room and starts a small delivery project to bring it online.
- **The point opposite Landfall** has a crashed supply drop. It's a landmark, and the "Upside Down" achievement.

## Day, night and storms

- **Sol length:** 12 minutes on every planet, adjustable.
- **Day and night:** the sun lights half the planet, so there is always a day side and a night side, which matters for solar power.
- **Storms:** every 15 to 25 minutes a storm crosses part of the planet, covering about a quarter of the surface for 2 minutes. Plan 30 later lets world creation pick Gentle, Normal, or Harsh. Normal is this rule.
  - **Solar:** output inside a storm falls by 70%.
  - **Drift:** storms drop up to a third of a layer of the local biome's dust onto unfinished regions.
  - **During the Mars campaign:** finished regions stay clean. Regions with buildings and regions inside a Static fence radius are also safe.
  - **Mars postgame:** huge storms can restain finished regions. Buildings and Static fences stay safe. Detail is in plan 26.
  - **The other exception** is biome regrowth, an emergency safeguard described in 06-factory.md.
- **Local weather** is separate from crossing storms. Daytime red plains have dust whirls, rust fields iron-sand squalls, basalt flats static grit storms, glass dunes glass-shard winds and frost caps frost-vent squalls. Chase and sweep them with suitable gear for salvage. Plan 25 rebuilds the look of storms and whirlwinds. Plan 27 scatters the red-sand whirl grit so it no longer looks like a neat spiral. Campaign storm rules stay.
- **Planet map:** M and the Landfall station open the same rotatable globe. Toggle Regions to distinguish untouched, partly swept and finished ground. Show named sites and your position, adding robots and other contractors when available. Click the globe to set a waypoint, and click the waypoint to clear it. Each contractor has one, kept in the save. It shows on the globe, as a direction and distance under the small map, and as a diamond on that map. In co-op, the crew’s waypoints show on the globe.
- **Wildlife colonies**, later and only in worlds that turn wildlife on: seeded nests under the dust, stored as compact lists. Scan and the orbit map show a nest once it is discovered. Landfall starts with a clear radius. Detail is in plan 30.
