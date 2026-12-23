# Groove Line: anime racer concept

Concept shots for a cel-shaded racing game, rendered in three.js. Finished images are in `renders/`.

View a shot live by serving this folder (`npx serve .`) and opening `index.html?shot=NAME`,
where NAME is `title`, `coast`, `touge`, `night` or `garage`. Add `&q=2` for double resolution.

- `engine.js`: toon materials, painted sky and clouds, shadows, wet-road reflections, ink lines, bloom, speed blur
- `car.js`: three original cars built from parameters, with painted liveries, separate steering and spinning wheels
- `world.js`: roads along a curve, guard rails, trees, power lines, city blocks, tyre smoke, petals
- `hud.js`: logo, race HUD, rival cut-in, garage menu
- `shots.js`: the five scenes

These are still scenes. There is no driving, physics or sound yet.
