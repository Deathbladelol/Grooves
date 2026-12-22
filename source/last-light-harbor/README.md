# Last Light Harbor: editable source

- `src/`: the game code. `python3 build.py` joins `src/game.src.js` and the `src/x_*.js` files into `game.js`.
- The art (`sprites/`, `img/`) is shared with the built site in `../../last-light-harbor/`; copy both folders next to `index.html` to run it.
- `site_tools/make_site.py <game folder> <output folder>` builds the website.
- `dustline.js`: Dustline Rally, the 3D arcade game, on its own.
- `art_tools/`: makes the sprites that did not come from the sprite handoff. `creatures.py` (hounds, runners, bombers, wall-breakers, shield-dead, both lamp bosses), `props.py` (beacons, landmarks, island trees and plants, temple, crops) and `house.py` (home furniture, `it_*` item icons). They write to `out/`; copy the PNGs to `sprites/` and the sizes from `out/*.json` into the source.

## Updating the artifact
One artifact version holds at most 512 files, so its world, cave and effect sprites travel in one file. Run
`python3 site_tools/make_pack.py <game folder>` after changing any `sprites/world_*`, `cave_*` or `fx_*` file and upload
`art-pack.js` (with this folder's `index.html`) instead of those sprites. The website keeps them as separate files.

## Art handoff files
- `ui-kit.css`, `ui-kit.js`: the handoff's menu kit (pages instead of scrolling, "turn your phone sideways").
  `kit-fit.css` fits it to this game's menus and `src/x_zh_kit.js` pauses the game behind the cover.
- `src/x_an_caves.js`, `src/x_ao_fx.js`: drawn caves and effects. `src/x_ap_tools.js`: the axe, pickaxe, shovel, rod and hammer animations.
- `build.py` stops if two files define a function with the same name (the later one would silently win).

## Intro and story
- `src/x_x_intro.js`: the opening. `S` holds the scenes (captions and drawing), `FULL` and `SHORT` the order. The full
  story plays once per device and from "Watch intro"; after that a short version recaps the player's own game.
- `src/x_zg_log.js`: the first-morning pages, the captain's log, the reason behind each goal (`WHY`, same order as
  `STEPS`) and the crew of the Petrel (`CREW`, one name tag a night). If a goal is added to `STEPS`, add its line to `WHY`.
