# 07. Resources and recipes

## Raw resources

| Resource | Where it comes from | Tier |
|---|---|---|
| Red dust | Red plains, about 30% of the planet | 1 |
| Iron sand | Rust fields, about 22% | 2 |
| Basalt grit | Basalt flats, about 19% | 3 |
| Glass sand | Glass dunes, about 15% | 4 |
| Deep frost | Frost caps at both poles, about 14% | 5 |
| Salvage | Finishing a region: 1 in the red plains, rising to 5 in the frost caps. Also colony ruins, recovered objects, local weather catches and achievements | Any |

Salvage is the reward for finishing regions instead of money. It is used in robots, early solar panels and colony projects, so finishing regions always matters.

## Processed resources

Recipe format: inputs → output, then seconds per craft at Mk.1. Each machine Mk adds 50% speed.

### Tier 1: red dust

| Product | Machine | Recipe | Used for |
|---|---|---|---|
| Brick | Kiln | 2 red dust → 1 brick, 2 s | Buildings, Crumb Mk.1, Foundry project, concrete |

### Tier 2: iron sand

| Product | Machine | Recipe | Used for |
|---|---|---|---|
| Iron ingot | Smelter | 3 iron sand → 1 ingot, 3 s | Plates, gears, wire |
| Iron plate | Press | 1 ingot → 1 plate, 2 s | Belts Mk.2, frames, buildings |
| Gear | Press | 2 ingots → 1 gear, 3 s | Motors, vehicles, robots |
| Wire | Press | 1 ingot → 2 wire, 2 s | Motors, circuits, pylons |
| Photocell | Recycler | 4 salvage → 1 photocell, 6 s | Solar panel Mk.2 |
| Solar panel Mk.2 | Press | 2 plates + 1 photocell → 1 panel, 8 s | Early power |

### Tier 3: basalt grit

| Product | Machine | Recipe | Used for |
|---|---|---|---|
| Basalt tile | Kiln Mk.3 | 3 basalt grit → 1 tile, 3 s | Frames, buildings, habitat modules |
| Basalt fiber | Spinner | 2 basalt grit → 1 fiber, 3 s | Mother Mop, concrete, Glassworks project |
| Motor | Assembler | 2 gears + 3 wire + 1 plate → 1 motor, 6 s | Vehicles, robots, launchers |
| Frame | Assembler | 2 plates + 2 tiles → 1 frame, 5 s | Large buildings, solar panels, satellites |

### Tier 4: glass sand

| Product | Machine | Recipe | Used for |
|---|---|---|---|
| Glass | Smelter Mk.4 | 3 glass sand → 1 glass, 3 s | Solar panels, habitat modules |
| Silicon | Refinery | 4 glass sand → 1 silicon, 5 s | Circuits, solar panels |
| Circuit | Assembler Mk.4 | 1 silicon + 3 wire → 1 circuit, 6 s | Robots Mk.4 and up, transmission towers, satellites |
| Solar panel Mk.4 | Assembler Mk.4 | 2 glass + 1 silicon + 1 frame → 1 panel, 8 s | Main power; Frostline project |

### Tier 5: deep frost

| Product | Machine | Recipe | Used for |
|---|---|---|---|
| Water | Melter | 2 deep frost → 1 water, 2 s | Concrete, hydrogen |
| Hydrogen | Electrolyzer | 2 water → 1 hydrogen, 4 s | Cryo cores, satellites, Hover skimmer |
| Concrete | Mixer | 2 bricks + 1 water + 1 basalt fiber → 2 concrete, 4 s | Habitat modules, Vault online |
| Cryo core | Fabricator | 2 circuits + 2 hydrogen + 1 frame → 1 cryo core, 10 s | Orbital sweepers, the Vault |
| Habitat module | Fabricator | 4 concrete + 2 glass + 1 frame → 1 module, 12 s | Vault online, late buildings |
| Halo satellite | Rocket works | 6 circuits + 6 solar panels Mk.4 + 2 cryo cores + 20 hydrogen → 1 satellite, 60 s | Orbital sweeper capacity |

## Recovery recipes

| Product | Machine | Recipe | Why |
|---|---|---|---|
| Raw dust | Reclaimer | Any processed item → half the raw dust its full recipe used, 10 s per item | Recovers from using up a resource |
| Local biome dust | Dust trap | Gathered from the air, 0.3 kg a second, three times that in storms | A slow supply that never ends |
| Pit dust | Dust pit, Mars postgame | Drawn forever from a pit of one biome | The postgame farm. See plan 26 |

## Design notes

- **Ratios matter on purpose.** For example, one Mk.1 smelter feeds 1.5 presses making plates. Good players will build lines with exact ratios; the production stats screen shows whether a line is balanced.
- **Older tiers stay useful.** Bricks feed concrete at the end of the game, and iron feeds everything. Factories built early stay part of the late game instead of being thrown away.
- **Rarer means more valuable.** Deep frost is the rarest dust, and almost every Frostline product needs it.
- **Machine efficiency research** cuts inputs by up to 25%, which is the main reward for optimising a line rather than just building more of it.
- **Wildlife worlds, later:** ammo and armour spend existing plates, grit, glass, circuits, and later frost goods. New recipes live in `src/data/` and stay inside the budget rule. Detail is in plan 30.
