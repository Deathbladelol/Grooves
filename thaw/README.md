# Thaw

A zombie shooter roguelike in a snowed-in mountain village. Open `index.html` in a browser; there is no build step.

- Nine generated areas (day, dusk, night) with a boss every third area. One life per run.
- Clear an area, pick a perk, then choose one of two gates. The icon over a gate is what clearing the next area pays.
- Scrap buys soup, gun oil and extra perks at vending machines. Embers carry over between runs and buy upgrades on the title screen.
- Runs save at the start of each area, in the browser's local storage.

| Action | Keyboard and mouse | Touch |
| --- | --- | --- |
| Move | WASD or arrows | Left thumb |
| Aim and shoot | Mouse | Right thumb |
| Dash | Space, Shift or right click | Dash |
| Reload / swap / buy | R / Q or wheel / E | Buttons |
| Pause / mute | Esc or P / M | Pause |

| File | What it holds |
| --- | --- |
| `js/data.js` | Weapons, perks, enemies, bosses, upgrades. Start here to tune balance. |
| `js/art.js` | Characters, textures and icons, all drawn in code |
| `js/world.js` | Painted materials, building kit, area generator, pathfinding |
| `js/render.js` | Camera, ink-and-wash post effect, particles |
| `js/game.js` | Combat, enemies, bosses, run flow |
| `js/ui.js` | HUD, menus, input |
| `js/audio.js` | Synthesised sound and music |

`vendor/three.min.js` is three.js r159 (MIT).
