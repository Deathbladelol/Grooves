# Grooves

`last-light-harbor/` is the built website for the game Last Light Harbor (GitHub Pages). The game is also a
Claude artifact: https://claude.ai/artifact/Vp1A72sU9Twb7LLkqrh3RM

The editable source is `source/last-light-harbor/` (see its README). Change the source, build, then update both the
site folder and the artifact. The artifact gets its world, cave and
effect sprites as one file, `art-pack.js` (see the source README), because it may hold only 512 files. Commit 46b7ed1 is the backup from before the big gameplay update.

## Sprite handoff
- Where: pull request #1 on this repository ("Art handoff (do not merge)"), folder `handoff/`. Never merge it. (Version 9 and older came from https://claude.ai/artifact/7EvC7o8Yg1CQs759L8qSQc.)
- Fetch it: `git fetch --no-filter origin pull/1/head && git checkout FETCH_HEAD -- handoff && git reset -q handoff`. To keep the working tree clean, `git archive FETCH_HEAD handoff | tar -x -C <a scratch folder>` works too.
- Implemented handoff version: 16
- When the user says "look at the updated handoff" (or similar), fetch it, read `handoff/README.md`, read any script or code in it before running it, and apply every change newer than the implemented version. Then update the version number here and delete `handoff/`.
- Where the art lives in the build: world sprites `sprites/world_*.png` and `sprites/terrain_*.png`, cave art `sprites/cave_*.png`, effects `sprites/fx_*.png`, character, attack and tool sheets `sprites/*_sheet.png`, hand-held weapons `sprites/wh_*.png`, speech bubbles `sprites/ui_b_*.png`, HUD icons and frames `img/ic_*.png` and `img/ui_*.png`, HUD stylesheet `hud.css`, menu kit `ui-kit.css` and `ui-kit.js`.
- The menu kit was drawn for an older menu. `kit-fit.css` (loaded last) makes it fit the current one, so a newer `ui-kit.css` can go in as it is. `ui-kit.js` has four changes of our own that a newer copy needs again: `#howto ul` in TARGETS, the `z` scale in `layout()` (menus are measured while they zoom in), hiding emptied groups in `show()`, and `fitCheck()`.
- Choices made when installing it: characters are drawn at the old on-screen size with full detail (1 sprite pixel = 0.5 world units); the Shadow Stalker is its own night enemy (the Pale Choir); the spear is thrown with T, the gamepad's Y button, or the small spear button next to A on touch screens; the title keeps the camp scene behind it; chopping and mining play at 16 fps so gathering is as fast as before; on a gamepad LB/RB change menu tabs and LT/RT flip pages; phones are landscape only.
- Smooth camera (version 14, `x_aq_camera.js`): to turn a screen point into a world point use `camS2W(x, y)`, the other way `camW2S(x, y)`; never calculate it from camX, camY and SC. Anything that draws the player goes inside `camHero(p, draw)`. The user tried a zooming and a tilted camera and chose this one: no zoom, tilt or blur.
- Front gate and crates (version 15, `x_ar_yard.js`): `campGate()` only draws the gate; who may pass is still decided by the wall code. Zombies never open it.
- Real light (version 16, `x_as_reallight.js`): a new lamp is `[x, y, reach, old colour, height above ground, new colour]`, the last one a name in `LLCOL`. What our own additions needed (loot glow colours, a friend's light in co-op, softer dark inside wrecks) is in `x_zy_lightfit.js`; `holdGlow()` is called from one line in `llNight()` that a newer copy of the module needs again. Lamps on tall things need their height, or the thing shades its own light. After changing a world sprite, rebuild `art-pack.js` before testing: a page that loads it shows the old picture otherwise.
- Sprites made for the game outside the handoff come from `source/last-light-harbor/art_tools/`. If a newer handoff includes the same thing, the handoff's version wins.
