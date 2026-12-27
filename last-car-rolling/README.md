# Last Car Rolling

A stock-car race where every wreck stays on the track. Built in Godot 4.5 with
a real-time soft-body crash solver.

## Play

Open the folder in Godot 4.5 and press F5, or run a build from `build/`.

| | Keyboard | Controller (Xbox names) |
|---|---|---|
| Drive | WASD / arrows | triggers + left stick or d-pad |
| Slam | Space | A |
| Unstick / flip over | R | Y |
| Camera | C | RB |
| Show the soft body | B | LB |
| Pause | Esc | Start |
| Look around the car | | right stick |
| Race again after a wreck | Enter | X |

Menus work from the stick or d-pad (A picks, B goes back). Prompts switch to
whatever you touched last, including PlayStation and Switch names. Pulling the
controller out pauses the race.

On a phone, gas is automatic: steer with the left thumb, BRAKE and SLAM with the
right. BODY shows the soft body, FLIP rights the car.

## Arenas

- **Sunset Speedway:** banked asphalt oval, flat out.
- **The Junkyard:** tight dirt oval inside walls of crushed cars. Two jumps, and tyre
  stacks and barrels on the track that go flying when hit. Mud makes the wheels spin,
  gets thrown up and sticks to the car; puddles splash, drag, slide and wash it off.

## The game

- **Wrecks are permanent.** A dead car stays where it stopped, so the track gets
  narrower and nastier every lap.
- **Draft, then slam.** Tuck in behind someone to fill the meter. Spend it to
  ram them, or to slingshot past.
- **Score both ways.** 10 points per finishing place, 25 per car you wreck. You
  can win the night without winning the race.
- **You are out** when the engine is destroyed, two wheels are gone, the cabin is
  crushed, or you stay on your roof.
- The race ends when the leader finishes, or when one car is left rolling.

## How the soft body works

Each car is 81 point masses joined by 534 spring-dampers ("beams"), stepped at
1920 Hz in C++ (`native/src/softcars.cpp`). A beam pushed past its yield force
changes length for good; stretched too far, it snaps. Nothing is a canned
animation or a health bar:

- The visible mesh follows the nodes, so dents are where the hit was.
- Wheels hang off nodes. Bend the mounts and the car pulls to one side; bend
  them far enough and the wheel comes off.
- Engine power falls as the nose is crushed.

- Outer panels are far softer than the frame behind them, and folded metal packs
  solid, so small hits show while the cabin survives big ones.
- The shader adds creases where neighbouring nodes have moved apart, and scrapes
  paint where the metal has actually rubbed.
- Hood, trunk lid and bumpers spring open as the metal behind them folds, then
  tear off in the shape they were bent into.

It uses the same principle as BeamNG.drive but is far simpler: BeamNG cars have
hundreds of nodes plus simulated drivetrains and tyres. Here tyres are a grip
formula, and steering has an arcade assist.

## Tuning

| What | Where |
|---|---|
| How easily cars crumple | `STRENGTHS` in `scripts/game.gd`, `b.yield` in `softcars.cpp` |
| Grip, power, steering assist | `SoftCars::wheels()` |
| Draft and slam | constants at the top of `scripts/car.gd` |
| Track shape and banking | `_shape()` in `scripts/track.gd` |
| Junkyard layout, jumps, puddles, loose junk | `_shape()`, `PUDDLES`, `PILES` in `scripts/junkyard.gd` |
| Where mud, water and dust lie | `tests/bake_surface.gd` (run it after changing a track) |
| Mud, water and dust spray | `scripts/ground_fx.gd` |
| Look: sky, sun, fog | `environment()` in each arena; final grade in `shaders/post.gdshader` |
| AI aggression | `scripts/driver_ai.gd` |

After changing C++: `native/build.sh GODOT_CPP_DIR PYTHON_WITH_ZIGLANG linux|windows|macos-arm|macos-x86|android`
(for android also set `NDK=/path/to/android-ndk`; r28b was used)
(godot-cpp branch `godot-4.5-stable`; join the two Mac files with `native/fat.py`).

Tests: `godot --headless --path . -s tests/crash_lab.gd` (also `ground_lab.gd`, `smooth_lab.gd`)
Touch controls: `godot --headless --path . --fixed-fps 60 -s tests/touch_lab.gd -- --touch`
Menus and controller: `godot --headless --path . --fixed-fps 60 -s tests/ui_lab.gd -- --test`
Updater: run `python3 tests/update_server.py 8765`, then `godot --headless --path . -s tests/update_lab.gd -- --test`
Whole AI race: `godot --headless --path . --fixed-fps 60 -- --auto --arena=1 --seed=1`

## Automatic updates (Android)

`scripts/updater.gd` checks GitHub releases when the game opens, downloads a
newer build in the background, verifies its checksum and hands it to Android,
which asks the player to tap Update. It only runs in numbered builds made by
`release/build_apk.sh`. Every push to the
`last-car-rolling` branch runs `.github/workflows/last-car-rolling.yml`, which builds,
signs and publishes the next `lastcar-N` release.

## Where it could go

1. **More arenas:** a floodlit mud figure-8 where the lanes cross.
2. **Caution flag:** pile up enough wrecks and the pace car comes out, which
   smart drivers can trigger on purpose.
3. **Career:** win parts off the cars you wreck; damage carries to the next race.

## Credits

- Car model: "Muscle Car" by BrightRetro, OpenGameArt, CC-BY 3.0 (modified).
  Credit is required if you publish. A commenter there asked whether the
  uploader owned the rights, so replace or clear it before selling the game.
- Engine: loops cut from the owner's own engine recording (also used in Dustline Rally).
- Crash, glass, scrape, splash and mud sounds: made from CC0 recordings on OpenGameArt.
- Sky and surface textures: Poly Haven, CC0.
- Fonts: Racing Sans One and Anton, SIL Open Font License.
- Drivers, teams and sponsors are made up. NASCAR is a trademark: using the name
  or its branding commercially needs a licence.
