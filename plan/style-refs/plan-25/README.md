# Plan 25 reference pictures

These pictures are the brief for the plan 25 feel pass. They polish the current Mars Sweepers look. They are not the plan 23 production redesign.

Match these silhouettes, colours, and cinematic beats. Keep today’s models as the base. Add bevels, lamps, a few vehicle bits, readable weather, and staged cameras. Do not swap in a new photoreal mesh set.

The pictures are not shipped. Only the in-game result ships.

## How to use them

1. Open every picture in this folder before changing models, weather, jump jets, or cinematics.
2. Compare each result with the matching picture and with the current game.
3. If a cinematic shot shows the player from outside, puts a space suit on them on Earth, or turns them into a robot, it is wrong.
4. If a picture disagrees with `plan/25-bci-mars.md`, the plan wins.

## The look to aim for

The owner likes these five best, and they might become the final art direction: `contractor-side.jpg`, `jump-jets.jpg`, `ledger-side.jpg`, `landfall-ramp.jpg` and `rockets-side.jpg`. Copy their flat facets, small bevels, soft light and muted cream, rust and blue.

`landfall-ramp.jpg` and `jump-jets.jpg` are for style only where they show survey lines or clean ground outside Landfall. In the game, survey lines need scan, and dust starts at the door.

## Models and places

| File | What it is |
|---|---|
| `models/contractor-side.jpg` | Contractor: cream suit, black visor, rust bands, small chest lamp |
| `models/ledger-side.jpg` | Ledger: small depot robot, rust trim, blue lamp, simple face |
| `models/ledger-faces.jpg` | Ledger awake on his dock, pleased, and unimpressed |
| `models/rockets-side.jpg` | Two ships: opening drop ship with a ramp, and the taller Earth rocket |
| `models/earth-office.jpg` | The BCI office you sweep, with the Annex B doors |
| `models/boss-office.jpg` | The boss’s own office, for Super Senior Janitor |
| `models/boss.jpg` | The boss, from three sides |
| `models/landfall-ramp.jpg` | Landfall dome and the drop-ship ramp |
| `models/jump-jets.jpg` | Climb, hover, and steer |
| `vehicles/*-side.jpg` | Current vehicle silhouettes with lamps, seats, panel lines, and light dust |
| `biomes/biomes-landmarks.jpg` | Red plains, rust fields, basalt flats, glass dunes, frost caps |
| `weather/weather-sheet.jpg` | Crossing storm, dust whirl, and the four other local weathers |

## Storyboards

Every frame is the player’s own view. Under each one: the line, the action, the camera, and a first-pass length. Lines marked “draft line” are suggestions the owner has not approved.

| File | Sequence |
|---|---|
| `storyboards/01-opening-office.jpg` | Sweep the office, refused promotion, go to Mars |
| `storyboards/02-opening-arrival.jpg` | Liftoff, suit up, Mars, the ramp, the rocket leaves |
| `storyboards/03-opening-ledger.jpg` | Meet Ledger, whole-planet job, the toothbrush, control begins |
| `storyboards/04-guest-welcome.jpg` | Co-op guest welcome |
| `storyboards/05-earth-flight.jpg` | Clean Mars, the Earth rocket, the flight home |
| `storyboards/06-super-senior.jpg` | Super Senior Janitor, $20 joke, back to Mars |
| `storyboards/07-return-to-mars.jpg` | Credits, Landfall, play continues |
| `storyboards/frames/*.jpg` | Each frame on its own at 1920 × 1080 |

Build the cinematics in the engine. These boards are the shot list, not shipped video. The HUD in 3f and 7c is a sketch; keep the game’s real HUD.

## Changing a shot

The frames are Blender scenes. Cameras and poses are in `tools/storyboards/shots.py`; the words are in `tools/storyboards/boards.js`. In PowerShell, from the project folder:

```powershell
& "C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" --background --factory-startup --python tools/storyboards/shots.py -- --only=3c
node tools/storyboards/compose.js
```

Add `--draft` for a quick, rough render. Leave out `--only` to render everything. After changing words only, run just the second command.
