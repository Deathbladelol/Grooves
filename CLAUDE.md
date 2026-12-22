# Grooves

`last-light-harbor/` is the built website for the game Last Light Harbor (GitHub Pages). The game is also a
Claude artifact: https://claude.ai/artifact/Vp1A72sU9Twb7LLkqrh3RM

The editable source is `source/last-light-harbor/` (see its README). Change the source, build, then update both the
site folder and the artifact. Commit 46b7ed1 is the backup from before the big gameplay update.

## Sprite handoff
- Page: https://claude.ai/artifact/7EvC7o8Yg1CQs759L8qSQc
- Implemented handoff version: 9
- When the user says "look at the updated handoff" (or similar), open the page above, read its "For Claude" section, and apply every change newer than the implemented version. Then update the version number here.
- If the page can't be opened from the session, ask the user to export it as a zip (README_FOR_CLAUDE.md, sprite-data.json, png/, hud.css) and upload it, as they did for version 9.
- Where the art lives in the build: world sprites `sprites/world_*.png` and `sprites/terrain_*.png`, character and attack sheets `sprites/*_sheet.png`, hand-held weapons `sprites/wh_*.png`, speech bubbles `sprites/ui_b_*.png`, HUD icons and frames `img/ic_*.png` and `img/ui_*.png`, HUD stylesheet `hud.css`.
- Choices made when installing it: characters are drawn at the old on-screen size with full detail (1 sprite pixel = 0.5 world units); the Shadow Stalker is its own night enemy (the Pale Choir); the spear is thrown with T, the gamepad's Y button, or the small spear button next to A on touch screens.
- Sprites made for the game outside the handoff come from `source/last-light-harbor/art_tools/`. If a newer handoff includes the same thing, the handoff's version wins.
