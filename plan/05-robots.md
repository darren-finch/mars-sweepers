# 05. Robots

Robots are how the planet gets cleaned. Every robot costs the same no matter how many you own. What limits your fleet is logistics: docks, catchers, power and belts. A bigger, better factory supports more robots, so good factories are rewarded far more than they would be with a cap or rising prices.

Plan 29 later splits robots into gatherers, builders, and logistics robots. Gatherers keep these docks. Builders and logistics robots live in logistics docks. Any robot can later be retired at the shop. Detail is in `plan/29-blueprints-logistics.md`.

Plan 30 later adds patrol drones for wildlife worlds. Crumbs still sweep. Patrol drones fight. Mother Mops stay logistics. Patrols use the same timed jobs as Crumbs.

## The three robots

| | Crumb | Mother Mop | Orbital sweeper |
|---|---|---|---|
| Unlocked | Landing advancement | Quarry advancement, after Westgate is online | Frostline advancement, after the Vault is online and one satellite is in orbit |
| Starts at | Mk.1 | Mk.3 | Mk.5 |
| Size | Knee-high | Car-sized | Truck-sized, hovers |
| How it works | Belongs to a robot dock. Cleans regions within 300 m of its dock, carries dust in a tank, returns to the dock to empty and recharge | Sweeps a wide strip without stopping and fires dust capsules at catcher hoppers in range | Roams the whole planet at high speed, beam-powered from orbit, fires capsules at catcher hoppers in range |
| Sweep rate at its own tier | 2 kg/s | 25 kg/s | 220 kg/s |
| Tank | 80 kg | None; fires every 100 kg | None; fires every 400 kg |
| Fire range | — | 500 m | 2,000 m |
| What it needs to work | A free slot in a powered robot dock whose output is flowing | Catcher hoppers in range with room to accept capsules | One Halo satellite slot (two sweepers per satellite) and catchers in range |
| How many you'd expect | Hundreds | Dozens | A handful (3 to 10) |
| Cost | Flat, cheap | Flat, expensive | Flat, very expensive |

## What limits your fleet

Robot prices never rise. Instead, every robot needs support from the factory.

### Robot docks (for Crumbs)

| Dock | Slots | Power | Buffer | Work radius |
|---|---|---|---|---|
| Mk.1 | 8 | Small | 2,000 kg | 300 m |
| Mk.2 | 12 | Small | 4,000 kg | 330 m |
| Mk.3 | 16 | Medium | 8,000 kg | 360 m |
| Mk.4 | 20 | Medium | 15,000 kg | 400 m |
| Mk.5 | 24 | Large | 30,000 kg | 450 m |

- **One region each:** a dock is a building on one finished region. It unlocks with the Crumb robot advancement at Landing.
- **Assignment:** every Crumb is assigned to a dock, either the nearest one with a free slot or one the player picks. A dock can call Crumbs from another dock, and called Crumbs stay. A Crumb with no dock slot waits at the hub and does nothing.
- **Dusts:** the player picks which dusts a dock sweeps, any number at once. Crumbs take the nearest region of a picked dust.
- **Output:** a dock must send its dust out by belt or capsule launcher. If its buffer fills because the output is blocked, its Crumbs stop. Without enough power, they slow down.
- **Dock capacity research** adds one slot to every dock per level, with two levels per colony level.
- **Far work:** to clean the far side of the planet you build docks there and connect them home, so the robot network grows with the logistics network.

### Catchers (for Mother Mops and Orbital sweepers)

- These robots fire capsules at catcher hoppers in range.
- Each catcher accepts a set number of capsules a minute and needs power and a working belt out.
- More big robots therefore needs more catchers, power and belts.

### Satellites (for Orbital sweepers)

- Each Halo satellite supports two Orbital sweepers.
- Satellites are made at the Vault's rocket works, from the late-game production chain. The works must stand within 130 m of the Vault, and it launches each satellite by itself.

### Costs

- **Paid in goods:** each robot costs the goods of its own tier. Crumb Mk.1 costs bricks, red dust and salvage; Mother Mop Mk.3 costs motors, basalt fiber and frames, for example.
- **Flat price:** the price is the same for the first robot and the five-hundredth.

## Retrofits: the Mk upgrade

- Robots can never sweep dust above their Mk, and the Mk can only rise after the colony reaches it.
- **Upgrading a fleet:** once the colony reaches a new level, you unlock a fleet upgrade, such as "Crumb Mk.3", with a one-off research cost.
- **Retrofitting each robot:** each robot then needs its own parts. Robots drive to the nearest hub by themselves, up to six at a time, and are retrofitted as soon as the hub holds enough parts. The fleet screen shows the progress, for example 40 of 230 Crumbs at Mk.3.
- **Why it works this way:**
  - Bigger fleets cost more to upgrade, which is fair.
  - The player never has to click 230 times.
  - Robots keep working on lower-tier dust until their turn.

## How robots choose work

- **Default rule:** clean the nearest unfinished region whose dust the robot's Mk can sweep. Crumbs stay within their dock's work radius; Mother Mops and Orbital sweepers prefer areas with catchers in range.
- **Priority beacons** (a cheap building) can be placed to give an area priority, to keep robots near the factory or to clear a colony site.
- **Running out of work:** when a dock's radius is clean, its Crumbs show as idle on the fleet screen and can be moved to another dock in one click, or sent automatically to the nearest dock with work and free slots.
- **Pathfinding:** runs on the region grid and avoids large biome features and buildings.

## Capsules and catchers

- A **catcher hopper** is a hopper Mk.3 or above. It catches capsules fired at it and feeds them into its belt.
- **Limits:** each catcher accepts a set number of capsules a minute, so one catcher cannot serve a hundred Mother Mops. A catcher that is full, or whose belt is backed up, refuses capsules.
- **Ranges grow** by 20% with each Mk upgrade and with Capsule rate research.
- **Out of range:** a Mother Mop or Orbital sweeper with no catcher in range, or with every catcher in range full, slows to 10% speed and shows a warning icon.
  - With a catcher in range but no room, it keeps up to ten capsules and then stops until there is room.
  - This is the main limit on the big robots: they are only as good as the hopper and belt network around them.

## What stops the end game being cheesed

Moon Sweepers' end game can be won by buying lots of R.O.N.I.s and capsule catchers. Here the same move hits five limits:

1. **Catchers need belts:** catchers only help if their belts reach the hub, so a catcher network means a real belt or launcher network.
2. **Throughput caps:** each catcher, belt tier and launcher has its own limit.
3. **Robots need support:** every Crumb needs a dock slot, and every dock needs power and a working output. Every big robot needs catcher capacity.
4. **Orbital sweepers need satellites,** and satellites need the full late-game production chain.
5. **Power:** catchers, launchers and the factory all need power, including at night.

## Simulating hundreds of robots

- **Always at the dust:** a robot sweeps only the patches of a region that still hold dust, and drives straight over the bare ground between them. When someone else finishes the region it is heading for, it looks for more from where it stands. Every job starts where the last one ended, so a robot never jumps.
- **One rule everywhere:** every robot works through timed jobs: drive, sweep, unload and refit. A job is worked out once when it starts, so a robot costs almost nothing while it is busy. There are no separate crews for far sectors, and nothing has to be handed over when the player arrives.
- **Near the player:** robots within 280 m are drawn one by one, and those within 90 m cut real brush marks as they go. The screen works out each robot's movement from its job.
- **Far away:** the same jobs run, and a region's dust comes off when the job ends.
- **Budget:** the targets are 2,000 robots on desktop and 500 on phones without frame drops. The game shows a soft warning above that, and robots past the warning still work but are only drawn as map dots.
