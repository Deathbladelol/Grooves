# Last Light Harbor art handoff, version 16

For Claude: these are your instructions. For people: tell Claude "look at the updated handoff, pull request #1".

This pull request is only a delivery box. **Do not merge it.** It is updated in place whenever there is new art.

## Status: versions 14, 15 and 16 are new, install them in that order

Checked on 2026-12-21 against commit 47731a4: every picture, menu file and code change from versions 1 to 13 is in the game. **New: version 14 (smooth camera), 15 (front gate, crates and barrels) and 16 (light). If CLAUDE.md says 13, do the SMOOTH CAMERA, GATE AND PROPS and LIGHT steps below, in that order. If it says 14, do the last two; if 15, only LIGHT. If it says 16, there is nothing to install: tell the user so.** The three were installed together on that commit and tested. The other steps stay here only for a copy of the game that is still on an older version.

| Version | What | In the game | Files in this folder |
|---|---|---|---|
| 1-5 | Characters, spear combat, the cast, Magma-dead, Frost-dead | yes | `v1-v9/` |
| 6-7 | World art, ground textures, the smithy | yes | `v1-v9/` |
| 8-9 | Weapons, icons, HUD, arcade, weapon attacks | yes | `v1-v9/` |
| 10 | Trees | yes | `sprites/world_*tree*.png` |
| 11 | Menus and landscape | yes | `ui-kit.css`, `ui-kit.js`, `img/` |
| 12 | Darker grass, tools only while used | yes | `sprites/terrain_*.png`, `sprites/hero_*.png` |
| 13 | Tide caves, drawn effects | yes | `v13/`, `sprites/cave_*.png`, `sprites/fx_*.png` |
| 14 | Smooth camera | **not yet** | `v14/` |
| 15 | Front gate opens by itself, new crates and barrels | **not yet** | `v15/`, 14 pictures in `sprites/` (step P1) |
| 16 | Real light and shadows, new night colours | **not yet** | `v16/`, `sprites/world_lightmaps.png` |

One picture is not used by the game, and that is fine: `v1-v9/png/terrain_path.png` is an optional texture for path tiles, which the game doesn't have.

`v1-v9/` is the complete older pack as plain files (its own README, `sprite-data.json`, `hud.css` and 300 PNGs). It is a backup: use it only if a file is ever lost. Where it and a newer version have the same file (trees, grass), the newer one wins. Never copy an older file over the game's own newer changes (its `ui-kit.js`, `kit-fit.css`, `x_an_caves.js` and `x_ao_fx.js` have fixes made in the game).

## Get the files

```
git fetch --no-filter origin pull/1/head && git checkout FETCH_HEAD -- handoff    # brings only the handoff/ folder into your working tree
git reset -q handoff                                                    # keep it out of your commits (delete the folder when done)
```

If that is not possible, the same files are at `https://raw.githubusercontent.com/savagesquiid/Grooves/art-handoff/handoff/README.md` (and the other paths next to it).

## Where things go

The game is on the branch `claude/loving-franklin-yzmlbk`. PNGs go to `last-light-harbor/sprites/` and `last-light-harbor/img/`. Make code changes in `source/last-light-harbor/` (the `src/` modules, `index.html`, `hud.css`) and rebuild the site the way that folder's README describes, so the source and the built site stay the same.

## Instructions

```text
This folder is the art handoff for Last Light Harbor, version 16. Everything you need is in it.

FOR A COPY OF THE GAME THAT IS STILL ON VERSION 9 (the live game already has everything except numbers 6 to 8, see Status above): versions 1 to 9 are in it: characters, spear combat, the whole cast, the world art, the workshop, weapons/icons/HUD, the arcade and slot cabinets and every weapon attack. Their files are in v1-v9/. Eight things are left, in this order. Do number 1 first: its script expects the code as it is today.
  1. CAVES AND EFFECTS (v13): tide caves, and drawn hits, deaths, gathering and weather.
  2. TREES (v10): 16 new tree sprites.
  3. GRASS (v12): darker grass textures and the matching colours.
  4. MENUS AND LANDSCAPE (v11): the in-game menu kit and landscape-only play on phones.
  5. TOOLS (v12): the equipped weapon always stays in his hand; tools show only while their job is done.
  6. SMOOTH CAMERA (v14): the player and the world no longer shake against each other.
  7. GATE AND PROPS (v15): the front gate opens and closes by itself; new crates and barrels.
  8. LIGHT (v16): lamps light things from a side, things cast real shadows, new night colours. Needs v14; do it last.

BEFORE YOU START: read the "Sprite handoff" note in the project's CLAUDE.md. It records the handoff version already implemented. No note: look in src/. x_as_reallight.js: the game is at 16. Otherwise x_ar_yard.js: 15. Otherwise x_aq_camera.js: 14. Otherwise x_ao_fx.js: 13. 9: do all eight. 10: 1, 3, 4, 5, 6, 7, 8. 11: 1, 3, 5, 6, 7, 8. 12: 1, 6, 7, 8. 13: 6, 7, 8 (SMOOTH CAMERA, GATE AND PROPS, LIGHT). 14: 7, 8. 15: 8. 16: nothing to do; tell the user. Below 9: do v1-v9/README_FOR_CLAUDE.md first (its files are in v1-v9/), then the steps here.

READING THIS FOLDER: the data is `handoff.json`. Every picture is a real PNG in `sprites/` or `img/` with its final file name, and every code file is a real file. Nothing has to be decoded: where a step below says "decode", just copy the file.

SMOOTH CAMERA (v14):
C1. Run: python3 handoff/v14/apply_hooks.py source/last-light-harbor
    It copies one new module into src/ (x_aq_camera.js) and makes 16 small edits, listed with their purpose in handoff/v14/hooks.json. An edit that no longer fits because the code has changed is printed as DO BY HAND with its old and new text: make that one yourself, keeping its intent. If the game already has v14, the script changes nothing. There are no pictures to copy.
C2. Build the game and the site the usual way (build.py needs UTF-8: PYTHONUTF8=1 on Windows).
C3. What was wrong: the camera rounded to whole world units, the player to half units and the look-ahead separately, so while walking they jumped against each other many times a second, by up to a whole unit (4 to 6 screen pixels). The look-ahead also followed the mouse, so aiming swung the camera.
C4. How it works now: the world is still drawn to canvas #c with whole-number camX/camY. camShow() then puts that picture on a second canvas (#camgl, WebGL) and shifts it by the missing fraction. camAim() decides where the camera is: it glides ahead of where he walks, not of where the mouse points. camHero() puts the player at his exact spot. Same distance and same flat view as before.
C5. Keep it that way: the user tried a zooming and a tilted camera and chose this one. Don't add zoom, tilt, perspective, lens or edge blur.
C6. This changes only the look. Movement, aiming, collision, building and saves stay as they are. To turn a screen point into a world point use camS2W(x, y), and the other way camW2S(x, y); don't calculate it from camX, camY and SC.
C7. Settings has a new switch "Smooth camera" (SET.smoothcam, on unless it is false). Off, without WebGL, when the graphics card gives up, and inside the house, the old camera is used.
C8. Check in the game: walk in all 8 directions, aim and attack with the mouse while walking, build something, enter and leave the house, a cave, the boat, a night fight, a screen shake, the edge of the map, a friend's name tag in multiplayer, a phone in landscape, and the switch in Settings. Show the user.

GATE AND PROPS (v15):
P1. Copy these 14 pictures from handoff/sprites/ into the game's sprites/ folder, replacing the old ones of the same name: world_gate0, world_gate1i, world_gate1o, world_gate2i, world_gate2o, world_crate, world_crate2, world_crate3, world_barrel, world_barrel2, world_barrel3, world_barrelw, world_barrelf, world_wchest (all .png).
P2. Run: python3 handoff/v15/apply_hooks.py source/last-light-harbor
    It copies src/x_ar_yard.js and makes 8 small edits, listed with their purpose in handoff/v15/hooks.json. DO BY HAND lines work as in v14. If the game already has v15, the script changes nothing.
P3. The front gate swings open when the player or a camp member comes near, always away from whoever walks through, and closes behind them. Zombies do not open it. It is only a picture: what the gate blocks, its health and repairs are unchanged.
P4. Crates and barrels come in three kinds each, picked from their place, so they are the same every visit. New: a rain barrel, a barrel drifting in the sea, a chest for shipwrecks, a barrel in the outposts of the dead.
P5. Check in the game: walk out and in through the gate, a zombie at the gate, a damaged and a broken gate, the props by the hut, a wreck, a barrel at sea.

LIGHT (v16):
L1. Install v14 and v15 first. Copy handoff/sprites/world_lightmaps.png into the game's sprites/ folder.
L2. Run: python3 handoff/v16/apply_hooks.py source/last-light-harbor
    It copies src/x_as_reallight.js and makes 17 small edits, listed with their purpose in handoff/v16/hooks.json. DO BY HAND lines work as in v14. If the game already has v16, the script changes nothing.
L3. Build the game and the site the usual way (build.py needs UTF-8: PYTHONUTF8=1 on Windows). The new pictures of v15 and v16 must also get into the offline file list (sw.js) and, for the artifact, into art-pack.js: run the site tools as the source README describes.
L4. How it works: while the sorted sprites are drawn, each one also draws which way its surface faces (LL.n) and what it blocks (LL.o) on two small canvases. llNight() collects the lamps; a WebGL step then lights the finished picture, with shadows, and copies it back. After that the flames, eyes, bloom and camera run as before.
L5. The player's own lantern turns itself down near other lamps (LL.own) and blends with them instead of adding up (LL.fill). The user asked for this: next to a fire the ground must not wash out. Keep it.
L6. This changes only the look. Zombies, fights, saves and what counts as lit in the rules are unchanged.
L7. The old light, darkness(), stays as the fallback. It is used when WebGL is missing or lost, on Medium quality or lower, with shadows off, inside the house, or when the new switch "Real light and shadows" in Settings is off (SET.reallight, on unless it is false). A slow machine drops to it by itself, and after the second time it stays there.
L8. A new lamp is [x, y, reach, old colour, height above ground, new colour]; the new colour is a name in LLCOL (fire, warm, white, arc, cas). New sprites need nothing: a sprite without a surface map in world_lightmaps.png gets a rounded shape, guessed from its outline.
L9. Keep the view flat: no tilt, warp or lens effect.
L10. Check in the game: the camp at night with and without the lantern, the gate, the woods, a cave, a blood moon, fog, a storm, sunset, the sea, the other islands, zombies near a fire, the house, a phone in landscape, and the switch in Settings. Not tried yet on a real phone or in multiplayer: please look there first, at speed and at other players' lanterns. Show the user.

CAVES AND EFFECTS (v13):
E1. Copy handoff/sprites/cave_*.png and handoff/sprites/fx_*.png into the game's sprites/ folder.
E2. Run: python3 handoff/v13/apply_hooks.py source/last-light-harbor
    It copies two new modules into src/ (x_an_caves.js, x_ao_fx.js) and makes 31 small edits, listed with their purpose in handoff/v13/hooks.json. An edit that no longer fits because the code has changed is printed as DO BY HAND with its old and new text: make that one yourself, keeping its intent. If the game already has v13, the script changes nothing.
E3. Build the game and the site the usual way (build.py needs UTF-8: PYTHONUTF8=1 on Windows).
E4. This changes only the look. Collision, mining, loot, damage, sounds, hit freeze, screen shake and saves must stay exactly as they are. Until an image has loaded, the old look is drawn.
E5. Rules the art follows, if you add to it: walls are y-sorted rows, so they hide the feet of whoever stands behind them; cave decorations never block and their place comes from hash(tile), so they are the same every visit; effects last half a second at most; SET.flash off skips the brightest frame.
E6. New enemies or weapons: add one line to FXD (which death), FXC (speck colour) or FXW (which hit shape) in x_ao_fx.js.
E7. The hit shape follows the game's own HITW. The five new dead, the Warden and the Mother of Lanterns already have a death each, and the temple is drawn in the new stone.
E8. Check in the game: a cave with and without the lantern, mining rock, ore and a gem, a sea chest, the ladder; one kill of each enemy type; chopping, mining, fishing; rain, storm, fog and winter snow. Show the user.

TREES (v10):
T1. For each entry in trees.sprites, base64-decode png_base64 and save it as sprites/<file> (world_tree.png ... world_bigtree_winter.png), overwriting the old one.
T2. The new trees are a few pixels bigger. Update each tree's entry in WSPEC (or wherever the game keeps world sprite sizes and pivots) with width, height and pivot from the JSON. Do not keep the old sizes (live_game_size_now shows what is there today).
T3. Nothing else changes: same names, same pivot placement (bottom-centre of the trunk on the old spot), same variant hash (tree3 is now a pine), same season names.
T4. Run the game, look at the camp and the forest in all four seasons, and show the user.

GRASS (v12):
G1. Decode grass.textures over sprites/terrain_grass.png, terrain_grass_spring.png and terrain_grass_autumn.png (winter is unchanged).
G2. In game.js set the colours in grass.colours_in_game_js (WGRIM, COL.grass/grass2/tuft, SEAS.spring.pal and SEAS.autumn.pal), so the grass lips and any flat-coloured grass match the new textures. Clear any cached ground chunks (WCH / T32C) if they were built before the textures loaded.
G3. Look at the camp in summer, spring and autumn and show the user.

MENUS AND LANDSCAPE (v11):
U1. Save ui.files: write each entry's "text" exactly as it is to its "file" (ui-kit.css next to style.css, ui-kit.js next to game.js). Decode ui.icons into img/ (ic_<name>_24.png and ic_<name>_32.png). The kit also uses icons the game already has (ui.also_uses_existing).
U2. index.html: make the three changes in ui.index_html (viewport-fit=cover, the stylesheet link after hud.css, the script before </body>).
U3. manifest.webmanifest: ui.manifest_webmanifest ("orientation": "landscape").
U4. game.js: do ui.game_js. The important one: pause the game when a phone turns to portrait (LLH_UI.onPortrait). Also LB/RB flip menu pages on a gamepad.
U5. Don't rename the ids and classes in ui.markup_it_relies_on. Don't add scrolling to any card: if you add a menu with a long list, add its selector to TARGETS in ui-kit.js (ui.paged_lists).
U6. Test at phone landscape sizes (812x375 and 667x375), on a portrait phone (the turn-sideways screen should cover the game and pause it) and on desktop: the title, pause, every menu tab (Bag, Tools, Weapons, Items, Build, Treasures, Community, Goals), settings, saves, multiplayer, the arcade picker, a conversation and the death screen. No card may scroll; long lists show "1 / 3" page buttons. Show the user.
U7. Follow ui.design_rules for any menu you add later.

TOOLS (v12):
K1. Read tools.rule: it is a deliberate game mechanic. The equipped weapon is always in his hand, whatever hotbar slot is selected. Tools are never drawn except during their own job.
K2. Decode tools.sheets into sprites/ (hero_axe-chop_sheet.png and so on). They are laid out like the v9 attack sheets: 128 px frames, 8 rows, pivot (64, 78).
K3. Follow tools.how: start each sheet where its "starts_when" says, hide the weapon while it plays, then go straight back to the weapon. Rod: cast once, loop wait while fishing, reel once at the end; delete the old line drawing in drawSpear().
K4. Test every job in several directions: chop a tree with the axe, mine a rock and a cave wall, dig, fish from the shore (catch and walk away), place a wall and repair one, and attack in the middle of chopping. With each of 2 or 3 different weapons equipped, check the weapon is back in his hand right after every job. Show the user.
```

## When you are done

Replace the "Sprite handoff" section in the project's CLAUDE.md with this, so next time "look at the updated handoff" is enough:

```markdown
## Sprite handoff
- Where: pull request #1 of this repo ("Art handoff"), folder `handoff/`. It stays open and is updated in place; do not merge it.
- Get the newest version: `git fetch --no-filter origin pull/1/head && git checkout FETCH_HEAD -- handoff && git reset -q handoff`
- Implemented handoff version: 16
- When the user says "look at the updated handoff" (or similar), run the command above, read `handoff/README.md`, and apply every change newer than the implemented version. Then update the version number here and delete the `handoff/` folder again.
```
