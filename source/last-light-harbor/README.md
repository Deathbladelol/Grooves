# Last Light Harbor: editable source

- `src/`: the game code. `python3 build.py` joins `src/game.src.js` and the `src/x_*.js` files into `game.js`.
- The art (`sprites/`, `img/`) is shared with the built site in `../../last-light-harbor/`; copy both folders next to `index.html` to run it.
- `site_tools/make_site.py <game folder> <output folder>` builds the website.
- `dustline.js`: Dustline Rally, the 3D arcade game, on its own.
- `art_tools/`: makes the sprites that did not come from the sprite handoff. `creatures.py` (hounds, runners, bombers, wall-breakers, shield-dead, both lamp bosses), `props.py` (beacons, landmarks, island trees and plants, temple, crops) and `house.py` (home furniture, `it_*` item icons). They write to `out/`; copy the PNGs to `sprites/` and the sizes from `out/*.json` into the source.
