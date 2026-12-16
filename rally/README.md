# DUSTLINE RALLY

A rally racing game written in C++17 on [raylib](https://www.raylib.com/) 5.5. Everything is generated
in code: stages, meshes, textures, the car and the audio. No asset files are needed.

![Title screen](docs/title.png)

![Alpine stage](docs/snow.png)

## Features

- **Six procedural stages** in three environments: Nordic forest gravel, alpine snow and high desert.
  Each stage is a 2.7–3 km loop with hairpins, crests, jumps, cuttings and valleys, plus spectators,
  hay bales, chevron boards, marker poles and a start/finish gantry.
- **Vehicle physics**: a 120 Hz rigid body with raycast suspension, anti-roll bars, load-sensitive
  slip-angle tyres with a friction circle, an AWD drivetrain, a turbo engine model, a 6-speed gearbox
  (automatic or manual), a handbrake, aero drag and downforce. The body collides with the ground, so
  the car can roll over. It also collides with trees and rocks, and impacts cause damage that cuts
  power and pulls the steering.
- **A co-driver**: pace notes (`L4`, `HAIRPIN R`, `LONG R3 TIGHTENS`, `CREST`, `JUMP`, linked with
  `INTO` and `AND`) are worked out from the curvature and elevation of the road and shown ahead of
  you.
- **Rendering**: sun shadows with filtered soft edges, sky with moving clouds, height fog, lit
  dust clouds, gravel spray, sparks, backfire flames and skid marks. Post-processing adds FXAA,
  tonemapping, a vignette, speed blur and an impact flash.
- **Procedural audio**: a 4-cylinder engine with firing pulses, a rev limiter, turbo whistle and
  anti-lag pops, plus gravel rumble and stone pings, tyre slide, wind, crowd noise near spectators,
  impact thuds and countdown beeps.
- **Time trial features**: countdown lights, three splits with deltas, a live delta against your
  best run, a ghost car of your best run, replays with TV-style trackside cameras, and records and
  ghosts that are saved between sessions.
- Chase, far chase, bumper and bonnet cameras. Gamepad support. Five liveries.

## Building

You need CMake 3.16+ and a C++17 compiler. raylib is downloaded automatically.

```sh
cd rally
cmake -S . -B build -DCMAKE_BUILD_TYPE=Release
cmake --build build -j
./build/dustline
```

On Linux, install the X11/GL development packages first. For example, on Debian/Ubuntu:
`sudo apt install libx11-dev libxrandr-dev libxinerama-dev libxcursor-dev libxi-dev libgl1-mesa-dev libasound2-dev`.
To use an installed raylib instead of downloading it, pass `-DDUSTLINE_SYSTEM_RAYLIB=ON`.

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
