# Last Light Harbor sprite handoff, v9

This folder is the same handoff as the web page, in files Claude can read directly.

- sprite-data.json: every sheet, world sprite, weapon, icon, HUD piece and attack, with frame sizes, fps, pivots and notes. Each image's "png_file" points into png/.
- png/: every image as a real PNG file (no base64 to decode).
- hud.css: the HUD stylesheet from items.hud.css.

Where the instructions below say to base64-decode "png_base64" (or "png_base64_24", "png_base64_32"), just copy the file named in the matching "png_file" ("png_file_24", "png_file_32") instead. Ignore the "READING THIS PAGE" paragraph: there is no page to read here.
Each entry's "changed_in" says which handoff version last changed it. Record the version you finish at, so the next update only redoes newer things.

## Instructions

You are reading the sprite handoff page for this game. Everything you need is on this page: you do not need any other prompt. The page is updated over time; this is handoff version 9.

PRIORITY: THE WORLD ART (added in v6). Do it FIRST, before anything else on this page you have not implemented yet. It replaces the home island's environment: trees, the hut, fences, walls, defences, camp buildings, coast, boats and the ground itself. The steps are under "WORLD ART" below and the data is "world" in the JSON. Only after it is in and running, do WEAPONS, ICONS AND HUD (added in v8, data "items" in the JSON), then WEAPON ATTACKS AND ARCADE (added in v9, data "attacks"), then carry on with any character sheets you are missing.

BEFORE YOU START: decide whether this is a first install or an update.
- Look in the project for a note from a previous run: a "Sprite handoff" section in CLAUDE.md (or a HANDOFF.md). It records the handoff version already implemented.
- No note: implement everything below (first install).
- Note found: this is an update. Read the changelog (below, and "changelog" in the JSON). If the recorded version is below 6, do the WORLD ART steps first. If it is 6 or later, re-extract only the world sprites whose "changed_in" is greater than the recorded version (same placement as before). If it is below 8, do the WEAPONS, ICONS AND HUD steps next. If it is below 9, do the WEAPON ATTACKS steps after that (the arcade and casino world sprites have changed_in 9, so they are re-extracted with the world step above). Then re-extract and re-wire only the sheets whose "changed_in" is greater than the recorded version; leave everything else as it is. Tell the user what changed.

READING THIS PAGE: it is large (about 5 MB) because every PNG is embedded. The sprite data is the <script type="application/json" id="sprite-data"> block near the end. Don't try to read the base64 yourself: fetch or save the page and extract the JSON with a small script (Python/Node), then decode each sheet. If your tool only returns the page in parts, keep reading until you reach that block.

WORLD ART (v6, do this first):
W1. For each entry in world.sprites, base64-decode "png_base64" and save it as "file" (world_<name>.png) in the sprite folder. For each entry in world.terrain.textures do the same with its "file".
W2. Scale: 1 sprite pixel = 0.5 world units, the same as the v2 characters (V2PX). Nearest-neighbour, no smoothing.
W3. Each sprite says what it "replaces": an old atlas key (drawn with at(key, x, y)) or a piece of drawing code (XP / P / DEFP / RANI images, STONEW, the VPOST rectangles, the bonfire and hut-level overlays). Draw the new sprite in that same place, keeping the game's existing y-sort keys, lined up by its "align" rule (world.align_rules): "bottom" uses old_box, "center" centres it, "pivot" puts its pivot on the point in "note". Read every "note": some say to delete old overlay code (hut levels 2 and 3, torch flames).
W4. Variants: pick tree / tree2 / tree3 by a stable hash of each tree's position. Seasons: in applySeason use <name>_spring / _autumn / _winter for trees (summer uses the plain name) and the matching grass texture; this replaces the tree recolour. Hut: hut / hut2 / hut3 by G.x.hut. Fences, gate, side posts (vpost) and stone walls (swall) are indexed by wall state 0-2 as now.
W5. Animated strips (flame, torch, bigflame) play at 8 fps; give each object its own phase offset so they don't flicker in sync. Boats and the ship face right: mirror them for left.
W6. Terrain: follow world.terrain.how. Grass, sand, wet sand, shallows and sea become seamless 128x128 textures at 2 px per world unit, with the lip colours in world.terrain.rims where tiles meet.
W7. Leave the other islands' art alone for now (world.not_covered_yet).
W8. Run the game: check the camp by day and night, the beach and dock, and building a few defences. Show the user before moving on.

WEAPONS, ICONS AND HUD (v8, after the world art):
I1. Decode items.weapons.hand (wh_<id>.png) into the sprite folder, and items.icons (ic_<name>_24.png and ic_<name>_32.png), items.hud.frames (ui_*.png) and items.bubbles (ui_b_*.png) as items.where_to_save says.
I2. Weapons: load each wh_ image with its pivot into WH[id] and replace drawWeapon with items.weapons.draw_weapon_js (keep your own hand point and V2PX). Every melee, magic, ranged and thrown weapon is then the same code path. Check every weapon by swinging it in all 8 directions.
I3. Icons: point every entry's "replaces" at the new file. 24 px icons go in counters (resources, hearts, dial, tools, the weapon plate); 32 px icons go in the hotbar, the bag and the small buttons.
I4. HUD: add items.hud.css as hud.css after style.css, apply items.hud.markup to index.html and items.hud.game_js to hudUpdate (the day dial replaces #pbar, the season shows next to the day, body.night switches the whole HUD to night mode, numbers of 1000+ read 1.2K).
I5. Bubbles: draw the new ui_b_* sprites where the old b_* bubbles were (pivot = tail tip), at most 3 at once.
I6. Follow items.hud.design_rules if you add anything to the HUD later (same frames, 24/32 px icons, no emoji, 44 px touch targets, whole-number scale).
I7. Leave items.not_covered_yet as they are.
I8. Run the game by day and by night, on a small and a large window, and show the user.

WEAPON ATTACKS AND ARCADE (v9, after the HUD):
A1. Arcade and casino: re-extract world_arcade.png and world_casino.png. They are now 8-frame strips at 8 fps and a bit bigger; keep the bottom-centre placement. Delete the px() pixel drawing in arcScreen() and casScreen() (keep arcScreen's b_ex bubble). Give each its own phase so they don't blink in sync.
A2. Decode every sheet in "sheets" whose file starts with hero_<weapon>- (see "attacks.weapons"). Frames are 128 px with the pivot at (64, 78).
A3. Follow attacks.how: on attack() start the weapon's sheet with its own timer at its fps, choose the row from the facing, and while it plays draw it instead of the idle/walk sheet and skip drawWeapon(). Afterwards return to idle/walk.
A4. Machete and katana alternate their two moves (attacks.combos). Ranged and thrown weapons: spawn the shot on release_frame if you can (attacks.projectiles).
A5. Damage, range, cooldown and knockback stay as they are; impact_frame is only a hint for hit-stop or a screen shake.
A6. Run the game and try every weapon in all 8 directions, then show the user.

CHARACTERS (versions 1-5):
1. For each entry in "sheets" (only the changed ones on an update), base64-decode "png_base64" and save it as "file" in the project's sprite/asset folder, overwriting older versions of the same file.
2. Every sheet has 8 rows, top to bottom: S, SE, E, NE, N, NW, W, SW. Columns are animation frames, left to right. All frames in a sheet are the same size (frame_width x frame_height). Read sizes from the JSON; never hard-code them, they can change between versions.
3. Choose the row from the movement vector in screen space (x right, y down): row = ((round(atan2(dx, dy) / 45deg) % 8) + 8) % 8. Keep the last row when the character stops, so idle faces the way it was walking.
4. Draw each frame so its pivot (given per sheet) sits on the character's world position (their feet). Y-sort characters by that position.
5. Scale with nearest-neighbour only (no smoothing / filtering) and at whole-number zoom levels, so the pixels stay crisp.
6. Draw a soft dark ellipse under each character at the pivot as its ground shadow (the sheets have no shadow). The Shadow Stalker and the ghost hover: their bodies sit above the pivot on purpose.
7. Play animations at the fps given: idle/walk/float loop; peck, lunge and attacks play once, then return to walk/idle/float. The chicken has no separate idle: hold walk frame 1, and play peck now and then.
8. Spear combat for the Wanderer (player): while he has the spear, use hero_armedidle / hero_armedwalk instead of hero_idle / hero_walk. Attack button = thrust; pressing it again during the last 2 frames of an attack chains thrust -> sweep -> spin (3-hit combo). Throw goes on its own button: on throw frame 4 spawn a spearfly projectile moving in the facing direction; he is unarmed (plain idle/walk sheets) until he picks the spear back up. Only deal damage on the active frames listed under "combat" in the JSON, using its reach/radius. Lock movement during an attack except the small lunge baked into the art. Ask the user which buttons to use if the game doesn't already have them.
9. Replace the old player, old man, chicken and night-creature sprites with these, keeping the game's existing logic. The new sprites are about twice as tall in pixels as the old ones, so either draw them at half the old zoom (same size on screen) or keep the zoom if bigger characters look better. Ask the user which (only on first install).
10. Last Light Harbor cast: the other 24 characters from the old 32x32 atlas have their own sheets (zombies, bosses, camp members, island people, goat and dog). Replace each old atlas row with its new sheets, matching by name: walker, drowned, bloater, climber, burrower, spitter, frost (Frost-dead), magma (Magma-dead), creeper (Vine creeper), sailor (Drowned sailor), ghost, crab (Crab-walker), king (The Drowned King), hive (The Hive Mother), captain (The Drowned Captain), farmer, builder, guard, scav (Scavenger), medic, trader, hurt (Hurt survivor), goat, dog. Frames are 48, 64 or 96 px (one character can use different sizes for different animations), not 32, so always anchor by each sheet's pivot.
11. Enemy attacks: play the attack sheet once when an enemy hits, and only apply damage on its "combat" active frames (reach/radius in the JSON; the numbers are suggestions, tune them). The spitter fires a spit_fly projectile on its attack frame 4. The ghost has no walk sheet: use ghost_float for idle and movement. The goat's graze plays once and then holds its last frame for a while; the dog's sit, dig and lie are idle variants to pick at random.
12. Run the game and show the user the result.

WHEN YOU ARE DONE: write (or update) this note in the project's CLAUDE.md, creating the file if needed, so that next time the user only has to say "look at the updated handoff":

## Sprite handoff
- Page: https://claude.ai/artifact/7EvC7o8Yg1CQs759L8qSQc
- Implemented handoff version: 9
- When the user says "look at the updated handoff" (or similar), open the page above, read its "For Claude" section, and apply every change newer than the implemented version. Then update the version number here.
