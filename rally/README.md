# DUSTLINE RALLY

A rally racing game written in C++17 on [raylib](https://www.raylib.com/) 5.5. Everything is generated
in code: stages, meshes, textures, the car and the audio. No asset files are needed.

![Title screen](docs/title.png)

![Alpine stage](docs/snow.png)

| | |
| --- | --- |
| ![Rain stage](docs/rain.png) | ![Night stage](docs/night.png) |
| ![Cockpit camera](docs/cockpit.png) | ![32-bit style](docs/retro.png) |

## Features

- **Eight procedural stages** in five environments: Nordic forest gravel, alpine snow with falling
  snow, high desert, a night forest stage driven on headlights, and a forest stage in a rainstorm
  with wet, reflective gravel. Each stage is a 2.7–3 km loop with hairpins, crests, jumps, cuttings
  and valleys, plus layered conifer forests, spectators behind crowd barriers, feather flags along
  the start straight, hay bales, chevron boards, marker poles and a start/finish gantry.
- **Vehicle physics**: a 120 Hz rigid body with raycast suspension, anti-roll bars, load-sensitive
  slip-angle tyres with a friction circle, an AWD drivetrain, a turbo engine model, a 6-speed gearbox
  (automatic or manual), a handbrake, aero drag and downforce. The body collides with the ground, so
  the car can roll over. It also collides with trees and rocks, and impacts cause damage that cuts
  power and pulls the steering.
- **A co-driver**: pace notes (`L4`, `HAIRPIN R`, `LONG R3 TIGHTENS`, `CREST`, `JUMP`, linked with
  `INTO` and `AND`) are worked out from the curvature and elevation of the road and shown ahead of
  you.
- **Rendering**: sun shadows with filtered soft edges, sky with moving clouds and stars at night,
  height fog, headlights, rain and snow, lit dust clouds, gravel spray, sparks, backfire flames and
  skid marks. Post-processing adds FXAA, bloom, sun glare with lens ghosts, tonemapping and warm/cool
  grading, a vignette, radial speed blur and an impact flash.
- **Two visual styles** (Options → Visual style): *Modern*, and *32-bit*, a late-90s console look
  with 240 lines, wobbling vertices, warped textures, Gouraud lighting, dithered 15-bit colour,
  blob shadows, a pixel font and lo-fi sound.
- **Two handling models** (Options → Handling): *Classic*, which is livelier and easier to slide,
  and *Simulation*.
- **Procedural audio**: a cross-plane V8 built from uneven firing pulses for a deep burble, with a
  faint supercharger whine, a rev limiter and overrun pops, plus gravel rumble and stone pings, tyre slide, wind, crowd noise near spectators,
  impact thuds and countdown beeps.
- **Time trial features**: countdown lights, three splits with deltas, a live delta against your
  best run, a ghost car of your best run, replays with TV-style trackside cameras, and records and
  ghosts that are saved between sessions.
- Chase, far chase, bonnet and cockpit cameras (with a dashboard, roll cage and turning steering
  wheel). Gamepad support. Six liveries on a smooth lofted body.

## Building

You need CMake 3.18+ and a C++17 compiler. raylib is downloaded automatically.

```sh
cd rally
cmake -S . -B build -DCMAKE_BUILD_TYPE=Release
cmake --build build -j
./build/dustline
```

On Linux, install the X11/GL development packages first. For example, on Debian/Ubuntu:
`sudo apt install libx11-dev libxrandr-dev libxinerama-dev libxcursor-dev libxi-dev libgl1-mesa-dev libasound2-dev`.
To use an installed raylib instead of downloading it, pass `-DDUSTLINE_SYSTEM_RAYLIB=ON`.

## Android

A ready-built APK is at [`android/dustline-rally.apk`](android/dustline-rally.apk). It contains
arm64-v8a, armeabi-v7a and x86_64 builds, and needs Android 7.0+ with OpenGL ES 3.0.

**Install:** copy the APK to your phone and open it. Android will ask you to allow installs
from that source (the APK is debug-signed, not from the Play Store). With USB debugging you can
also run `adb install -r android/dustline-rally.apk` instead.

**Touch controls** (landscape):

| Action | Touch |
| --- | --- |
| Steer | drag left/right anywhere in the lower-left area |
| Gas / brake / handbrake | the GAS, BRAKE and HAND pads on the right |
| Shift (manual gearbox) | + / - pads |
| Pause / camera / recover | II, CAM, RST buttons at the top |
| Menus | tap items; tap a highlighted stage to start; system Back goes back or pauses |

Bluetooth gamepads also work. If the game runs slowly, lower **Options → Render scale**
(default 75% on Android) or turn shadows off.

**Build the APK yourself** (no Gradle needed). You need the Android SDK with `build-tools`, a
platform (API 24 or newer) and the NDK, plus CMake 3.18+, Java (for `keytool`) and `zip`:

```sh
cd rally
ANDROID_HOME=~/Android/Sdk android/build_apk.sh            # all ABIs
ANDROID_HOME=~/Android/Sdk android/build_apk.sh arm64-v8a  # faster: modern phones only
```

The script cross-compiles raylib and the game for each ABI into `libmain.so` (a `NativeActivity`
app, rendering with GLES 3), packages it with `aapt2`, then aligns it and signs it with
`android/debug.keystore`, which it creates on the first run.

## Controls

| Action | Keyboard | Gamepad |
| --- | --- | --- |
| Throttle / brake | W / S or Up / Down | RT / LT |
| Steer | A / D or Left / Right | Left stick |
| Handbrake | Space | A or X |
| Shift up / down (manual) | E / Q | RB / LB |
| Reverse | hold brake while stopped | hold LT while stopped |
| Camera | C | Y |
| Recover to road (+5 s) | R | Back |
| Pause | Esc / P | Start |
| Fullscreen | F11 | |

Transmission, assists (counter-steer help and yaw stability), pace notes, the ghost car, shadows,
livery and volume can all be changed under **Options**.

## Command line

```
--stage N        start on stage N (1-6)
--demo           the AI drives the stage
--fullscreen     start in fullscreen
--width W --height H
--retro / --modern  force a visual style
--engine-wav FILE   render an engine sweep to a WAV file (for tuning the sound)
--touch          show the on-screen touch controls (for testing)
--selftest       headless check that the AI can finish every stage
```

## Code layout

| File | Purpose |
| --- | --- |
| `src/world.*` | stage generation: spline track, height field, road ribbon, scenery, pace notes, obstacle grid |
| `src/car.*` | vehicle dynamics |
| `src/carmodel.*` | procedural car mesh and liveries |
| `src/renderer.*`, `src/shaders.hpp` | lighting, shadow map, sky, post-processing, procedural textures |
| `src/effects.*` | particles and skid marks |
| `src/audio.*` | real-time audio synthesis |
| `src/hud.*` | HUD: tachometer, pace notes, splits, minimap |
| `src/ai.hpp` | line-following driver for the attract mode, demo and self-test |
| `src/main.cpp` | game states, menus, cameras, replays, saves |
