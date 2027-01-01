# 03. Progression

## Shape of the game

Progress has three speeds, so there is always something close:

| Kind of progress | How often | What it is |
|---|---|---|
| Colony level | 4 times a game | The big jump. A new kind of dust and its biome, a new Mk of everything, a new tool family |
| Advancement | 11 to 13 per level, 59 in all | Mid-size deliveries that unlock a vehicle, robot, building or system |
| Research | Always available | Small steps in speed and efficiency, bought with goods of the current tier |
| Achievements | 100 in the game | Recognition, salvage rewards and suit colours |

## Colony levels and Mk tiers

**Mk rule:** an item's Mk number is the dust tier its technology belongs to. A Mk.N tool or robot can sweep dust of tiers 1 to N. Items that first appear at a later level start at that level's Mk.

| Level | Name | New dust | Mk unlocked | Required tool family |
|---|---|---|---|---|
| 0 | Landing | Red dust | Mk.1 | Brushes |
| 1 | Foundry | Iron sand | Mk.2 | Magnets |
| 2 | Quarry | Basalt grit | Mk.3 | Breakers |
| 3 | Glassworks | Glass sand | Mk.4 | Sonics |
| 4 | Frostline | Deep frost | Mk.5 | Thermals |
| — | Mars posting | — | — | Every region can be finished. Super Senior Janitor follows. Then the Mars postgame. See plan 26 |

Reaching a level never sweeps anything by itself. It makes the next Mk available to build and to upgrade into. Robots, tools and vehicles keep their old Mk until you upgrade them.

**Older dust gets quicker to clear.** A tool, vehicle or robot sweeps dust below its own tier faster: +60% per tier of difference. A Mk.5 robot clears red dust at 3.4 times its normal rate, so the early biomes are quick to mop up later in the game.

## Colony projects

Each level-up is one colony project in three phases, paid from the hub. Every phase needs a large amount of goods, and shares them with everything else until it completes. Finishing a phase gives an immediate reward, so a level-up is three milestones, not one. The current phase stays on a large progress bar at the top middle of the HUD. Phases 1 and 2 play the normal advancement sounds. Completing phase 3 raises the colony level, plays a celebration sound and rains confetti around the player. See [`plan/archive/13-finish-panels-belts.md`](archive/13-finish-panels-belts.md).

Costs below are small-planet first-pass numbers. Medium multiplies by 4 and large by 14. The full Stage 9 balance pass is parked; keep new costs inside the budget rule until then.

### Foundry (level 0 → 1)

| Phase | Delivery | Reward |
|---|---|---|
| 1. Clear the furnace hall | 20,000 kg red dust | The Smelter blueprint is revealed (not yet buildable) |
| 2. Fire bricks | 6,000 bricks | Kiln Mk.1 speed +25% |
| 3. Restart the foundry | 4,000 bricks, 60 salvage | **Foundry**: iron sand, Mk.2, Magnet tools |

### Quarry (level 1 → 2)

| Phase | Delivery | Reward |
|---|---|---|
| 1. Survey the beds | 60,000 kg iron sand, 10,000 bricks | Basalt flats marked on the orbit map |
| 2. Forge the frames | 8,000 iron plates, 4,000 gears | +1 research level cap in every Mk.2 line |
| 3. Open the quarry | 6,000 wire, 3,000 gears, 300 salvage | **Quarry**: basalt grit, Mk.3, Breaker tools |

### Glassworks (level 2 → 3)

| Phase | Delivery | Reward |
|---|---|---|
| 1. Haul the stone | 120,000 kg basalt grit, 20,000 iron plates | Glass dunes marked on the orbit map |
| 2. Build the kilns | 12,000 basalt tiles, 8,000 frames | Machine speed +10% everywhere |
| 3. Light the glassworks | 4,000 motors, 6,000 basalt fiber, 1,000 salvage | **Glassworks**: glass sand, Mk.4, Sonic tools |

### Frostline (level 3 → 4)

| Phase | Delivery | Reward |
|---|---|---|
| 1. Melt test | 150,000 kg glass sand, 10,000 frames | Frost caps marked on the orbit map |
| 2. Wire the colony | 8,000 circuits, 6,000 solar panels | Solar output +15% |
| 3. Thaw the line | 4,000 motors, 4,000 circuits, 2,500 salvage | **Frostline**: deep frost, Mk.5, Thermal tools |

### Mars posting

- Founding Day is gone. Do not wake colonists, issue an occupancy certificate, or roll Founding Day credits.
- Every region can still be finished. Spotless still means that. After Super Senior Janitor the world stays open.
- The Earth rocket unlocks at Frostline. It stands at Landfall. It flies home when Mars is clean. Plan 25 includes that flight.
- Glassworks, Frostline, Mk.4 and Mk.5 sit on the road to the rocket.
- From 90% finished onward, the remaining dirty regions glow on the orbit map so the last cleanup is never a hunt.
- Super Senior Janitor plays on Earth. The boss sends you back to Mars. Detail is in plan 25 and plan 26.
- The Mars postgame adds huge storms, dust pits, Still Holding, and Overtime Issue. Those systems are not part of plan 25.
- The Venus rocket and CEO wait for the solar-system release.

## Advancements

- Advancements are smaller projects that open during a level.
- Each one costs goods of that level and earlier, and unlocks one thing.
- Within a level they form a short chain, so there is always one open.
- Plan 30 later lets world creation pick **Deliveries** (this chain) or **Open kit** (buy any item of the current colony level as soon as the hub holds the goods). Colony projects still raise the level.
- Testing worlds, from plan 27, let the owner and DEV accounts skip. They can fill the hub, grant the current phase’s tools, and jump to any campaign phase. Contract and Creative stay as they are.
- The research lab holds colony projects, advancements and research. Tool, vehicle and suit-module unlocks are bought in the shop. Both stations open only with E at the hub. There is no remote upgrade panel. See [`plan/archive/13-finish-panels-belts.md`](archive/13-finish-panels-belts.md).
- **Bold** entries are the level's abilities (see 04-tools-and-vehicles.md). The Grit pick, the first breaker tool, now comes free with Quarry.

| Level | Advancements, in suggested order |
|---|---|
| Landing | Build hammer · Hand scrubber · Hopper and belts · Kiln · Push broom · Leaf blower · Storage crate · Crumb robot and robot dock · Wide broom · Splitter and merger · Scuttle ride-on |
| Foundry | Smelter and press · **Dust tether** · **Packing arm** · Reclaimer and dust trap · Magnet rake · **Jump jets** · Solar power (panels, battery, pylon) · Vacuum bomb · Filter splitter · Dash buggy · Capsule launcher · Magnetic backpack vac · Twin-brush quad |
| Quarry | Spinner and assembler · **Ground pound** · Belt bridge · Dune roller · Skim plow · Silo · Logistics network (plan 29) · **Westgate online** (after finding it) · Mother Mop · **Tidy drone** · **Dust skates** · Crusher vac |
| Glassworks | Refinery · **Sonic pulse** · Sonic broom · Long-shot sonic vac · Olympus hauler · Crater crab · **Eastreach online** · **Grapple line** · **Shadow shift** · **Storm coat** · Transmission tower · Buildable transit pad · Long-range launcher |
| Frostline | Melter, electrolyzer and mixer · **Heat aura** · **Cheese wire** · **Return to sender** · Steam lance · Fabricator · Hover skimmer · Titan harvester · **Vault online** · Rocket works · Satellite launch · **Orbital strike** · Orbital sweeper · **Earth rocket** (Landfall pad, ride home) |

## Research

- **Rules:** levels of speed and efficiency, bought with goods of the current tier and the one below. Each line has a level cap that rises with the colony level, and every research takes effect immediately. Research lives at the research lab. Tool unlocks that used to sit on the Research tab are bought in the shop.
- **Sweeping skills:** two lines make the player better at sweeping, with two more ranks at each colony level. **Flow** builds while dust keeps coming up, over about 14 seconds, and makes a hand tool faster and a little wider. Stopping loses it. It shows in the dust, the ring and the sound, and never as a meter. **Cave-in** brings down everything inside a cleaned loop at once. The loop has to go round an area at least one region across, and research allows bigger ones.
- **Campaign:** research stays capped per colony level, as it is today.
- **Postgame:** caps lift in the postgame pass, after Super Senior Janitor. Infinite research and throughput records start then. Still Holding is the suit finish. Detail is in plan 26. The postgame also adds pit and recovery unlocks.
- **Steady steps:** research is the smallest step and is tuned so the next affordable research is usually 3 to 8 minutes away.

| Line | Per level | Levels per colony level |
|---|---|---|
| Brush speed (tools) | Mk.1 brushes already clear a pass completely. Later tool families gain +12% sweep rate | 3 |
| Bristle width (tools) | +6% width | 2 |
| Tank size (tools and vehicles) | +20% capacity. The toothbrush stays in the 1 to 3 kg range | 3 |
| Packing speed | The whole-tank pack action is 20% faster | 3 |
| Suit servos | +8% walk and run speed | 2 |
| Jump jets | Climb height, fuel and thrust. Plan 25 also adds hover | 1 (from Foundry) |
| Ability tuning | −10% cooldowns, +10% radius | 2 (from Quarry) |
| Dock capacity | +1 slot in every robot dock | 2 |
| Engines (vehicles) | +8% speed, +6% sweep rate | 3 |
| Belt speed | +15% belt capacity within the current Mk | 2 |
| Machine speed | +10% crafting speed | 3 |
| Machine efficiency | 5% less input per recipe, up to 25% at the end | 1 |
| Dust traps | +25% dust trap output | 1 (from Foundry) |
| Robot speed | +10% move and sweep | 3 |
| Robot tanks | +20% Crumb capacity | 2 |
| Capsule rate | +10% launcher and Mother Mop fire rate | 2 (from Foundry) |
| Solar efficiency | +8% output | 2 (from Foundry) |
| Battery density | +20% storage | 2 (from Foundry) |
| Static fence | Bigger protection radius | 1 (from Quarry) |

## Shared and personal upgrades

Co-op is built in Stage 12. Every upgrade already belongs to a group, so that stage does not redesign progression. See 16-coop.md.

| Group | In co-op | What's in it |
|---|---|---|
| Colony | Shared by everyone | Hub inventory, colony level, colony projects, advancements, buildings, robots, vehicles (any player can drive any vehicle), finished regions |
| Colony research | Shared by everyone | Every research line: tools, tanks, packing, vehicles, belts, machines, robots, capsules, solar, batteries, static fence |
| Personal kit | Each player | Owned tools (the build hammer included), their Mk and tanks, hotbar and backpack slots and what is in them, slot upgrades, suit servos, jetpack, suit colours. Later, in wildlife worlds: health, armour, weapons and ammo. See plan 30 |

- **Paying:** personal items are still paid for from the shared hub. In co-op each player buys their own tools.
- **Single player:** nothing changes. One player owns everything.
- **Achievements:** colony achievements (cleaning totals, colony levels, factory goals) are earned by the team. Personal ones (laps, Toothbrush Purist, local weather catches) are earned by each player.

## Pacing targets

The targets are for a player with a decent factory. A very efficient factory should beat them by up to about 40%. Stage 9 retunes the colony-level split. Today’s Mars campaign length stays.

| Goal | Small | Medium | Large |
|---|---|---|---|
| Mars campaign, Super Senior Janitor | about 10 h | about 35 h | about 75 h |
| Mars postgame hold | 50+ h | 100+ h | 200+ h |
| CEO, later | about 150 h | about 300 h | about 1,000 h |

Until Stage 9, keep new costs inside the budget rule. Do not retune the live Mars numbers during plan 25.

## No-grind rules

These are hard requirements, checked by the simulator and the autopilot playtests in Stages 0 and 9:

1. **Always a next step:** during the Mars campaign, some research, advancement, project phase or achievement is always reachable within 10 minutes (small), 15 (medium) or 20 (large). After Mars, a longer stretch is allowed when the next unlock is pivotal and the HUD shows it. See plan 26.
2. **Gaps between big steps:** no more than 1.5 h between colony project phases on small (4 h medium, 8 h large).
3. **Something to aim for:** the HUD always shows the next unlock with current progress, written as a short sentence, and the current colony project as a large progress bar at the top middle of the screen. Every goal in the shop, research lab and other progression trees also shows current progress. The player can keep working in the field and still know what to do next. Buying and fitting still happen at the hub.
4. **Everything counts at once.** Goods count towards a project as soon as they reach the hub, with a live progress bar. They are only used when the whole phase is ready, so building something else moves the bar back.
5. **A shrinking end:** the final cleanup speeds up rather than slowing down. The last regions glow, robots get an end-game bonus once 90% is finished (+50% speed) and the Titan, Hover skimmer and Orbital sweepers make the final percent quick.
6. **No dead time:** waiting is never the best play. Machines never sit idle for want of a button press.
7. **No dead ends:** a player can never lock themselves out of progress by using up a resource. See "Never running out" in 06-factory.md.
