# Groove Line: anime racer concept

Concept shots for a cel-shaded racing game, rendered in three.js. Finished images are in `renders/`.

View a shot live by serving this folder (`npx serve .`) and opening `index.html?shot=NAME`,
where NAME is `title`, `coast`, `touge`, `night` or `garage`. Add `&q=2` for double resolution.

- `engine.js`: toon materials, painted sky and clouds, shadows, wet-road reflections, ink lines, bloom, speed blur
- `car.js`: three original cars built from parameters, with painted liveries, separate steering and spinning wheels
- `world.js`: roads along a curve, guard rails, trees, power lines, city blocks, tyre smoke, petals
- `hud.js`: logo, race HUD, rival cut-in, garage menu
- `shots.js`: the five scenes

The five shots are still scenes. The playable game is separate, below.

## Playable: night city race

Serve this folder (`npx serve .`) and open `play.html`. Three laps against Yurei and Mameta.

| Control | Keyboard | Gamepad |
| --- | --- | --- |
| Drive, brake, steer | WASD or arrows | Triggers, left stick |
| Drift | Hold Space while turning | A |
| Boost | Shift | X or right bumper |
| Reset, pause, sound | R, P, M | |

The Controls menu (title screen and pause) changes how it drives:

- Steering: keys or touch buttons, mouse or thumb drag, or an on-screen steering wheel
- Gas and brake: automatic, or manual with pedals on touch
- Sliding: a drift button or a handbrake
- Handling: Easy, Arcade or Pro, plus steering strength

- `game.js`: driving physics, rivals, race flow, camera, HUD. Handling and rival pace are in `HANDLING` and `TUNE`
- `track.js`: the circuit (edit `PTS` to change its shape) and the city around it
- `sound.js`: engine, tyres and music, all synthesised

## Blender models

`models/` holds each car as `.blend` (anime materials and ink outlines, for EEVEE, saved in Blender 5.1) and `.glb` (plain materials, for game engines). `mame` is Mameta.

- Turn `Steer_FL` / `Steer_FR` to steer, and rotate any `Wheel_*` on its axle to spin it. Calipers stay still.
- About 47,000 to 49,000 triangles per car. The car faces -Y in Blender.
- `build_cars.py` generates the models, `toon.py` adds the anime look, `render.py` makes the pictures.
