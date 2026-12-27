# Dustline Rally, Godot version

The same game as [`../rally`](../rally), moved onto Godot 4.8. The world generator, car physics, rivals, traffic, people
and engine sound are the C++ code in `../rally/src`, compiled here as a Godot extension and not copied. Godot does the
light, shadows, reflections, sky, effects, menus and exports.

| Folder | What it holds |
| --- | --- |
| `native/` | `GameCore`, the node that runs the game, and the layer that turns raylib calls into Godot meshes |
| `shaders/` | materials: ground, road, buildings and people, windows with rooms behind them, car paint, glass, trees, sky |
| `scripts/` | light, weather, input, on-screen display, menus, picture-taking for checks |
| `tools/setup_assets.py` | copies and packs the art and sound from `../rally/assets` |

## Build and run

```sh
pip install pillow && python3 tools/setup_assets.py
cmake -S native -B native/build && cmake --build native/build -j --target dustline
godot --path . --import
godot --path .
```

## Controls

WASD or arrows, Space handbrake, C camera, E use, R recover, Esc pause. Gamepads and touch screens work too.
