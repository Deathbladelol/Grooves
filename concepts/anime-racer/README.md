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

Serve this folder (`npx serve .`) and open `play.html`. Race three laps against two rivals, or roam the open city. Start with three cars and earn eight more: four from crew bosses, three old cars from barns and a rally car. Each has its own speed, acceleration, grip and boost.

These are the usual keys. Any of them can be changed in the Controls menu.

| Control | Keyboard | Controller |
| --- | --- | --- |
| Drive, brake, steer | WASD or arrows | Triggers, left stick |
| Drift | Hold Space while turning | A or RB |
| Boost | Shift | X or LB |
| Reset, pause | R, P | B, Menu |
| Sound on or off | M | |
| Free roam: start, race, use | F | Y |
| Free roam: city map | Tab or N | View |
| Next radio station | T | D-pad right |
| Free roam: photo mode | C | D-pad down |
| Free roam: replay | V | D-pad up |
| Look around while driving | | Right stick, pull back to see behind |

### Controllers

Xbox, PlayStation, Nintendo and most other controllers work, by Bluetooth or cable, in the browser and in the Android app.

- The game shows the names printed on your controller. On a Nintendo controller the buttons keep their places, so drift is the lower one, B
- Every screen works without touching anything else. A strip in the corner lists the buttons for the screen you are on
- On the map the left stick moves a sight, which catches on nearby places. A sets a marker, the triggers zoom
- In photo mode the sticks move the camera. In the garage and livery screens the right stick turns the car
- Controls has a picture of the controller that lights up as you press, soft, normal or direct steering, automatic gas, and every button can be changed
- The on-screen buttons go away while you use a controller and come back when you touch the screen. The game pauses if the controller disconnects
- A browser only starts sound after a click or a tap. The Android app does not need one

### Free roam

- A guided start teaches driving, drifting and the map. It can be skipped from the pause menu
- Garage: walk around it, see every car you own, your trophies and your crew posters. Change cars, rest until another time of day, tune the set-up and design your own livery with patterns, stickers and text
- Race club: a drag strip with six opponents, four championships, and ghosts of your best sprints. A ghost can be shared as a code
- Replays with several cameras, which can save a video clip
- Crew scenes and phone calls, rivals who roam the streets, street events and changing weather
- A mountain pass, airport, subway line and storm drain
- Day and night cycle: sunrise, day, sunset and night, with a clock
- Speed in mph or km/h

- Places: downtown streets with shops, people, parked cars and breakable props; a multi-storey car park, plaza, park, drift lot, elevated bay highway and a hill road
- West of the city: a beach and coast road, a pier, a lighthouse, a village, farms, a forest and dirt roads with a rally stage
- 35 medal challenges: timed sprints, speed cameras, drift zones and jumps. There are also 32 hidden records
- Places to stop: a petrol station (longer boost), a car wash (shine, and it hides you from the police), a drive-through (quicker boost) and a tyre shop (grip and half a repair)
- Traffic honks, swerves, pulls aside for sirens and sometimes crashes. Mornings and evenings have a rush hour, nights are quiet, and some evenings bring a harbour festival with fireworks and a closed street
- Three hidden barn cars: follow the clues, find the key, then restore each car in three steps in the garage
- Nine secret routes that appear on the map once driven, and an album of twelve photo spots
- Twelve streets to win from the crews. They pay rent, and crews come back to challenge you
- Police patrols in a patrol car, and three heists: pick up the crew, lose the police, reach the lock-up
- Build your own race by dropping checkpoints, and share it as a code (Race club)
- Fast travel from the map to the garage and any place you have visited
- Save backup as a code or a file, at the bottom of the Controls menu
- Street races: pull up behind Yurei or Mameta and flash your lights
- Four crews each hold a district. Beat their race, their challenge and their boss to win the boss's car. Work on your own streets pays a quarter more
- Everything you do earns reputation. Levels open crews, taxi work, drift battles and better parts
- Timed parcel deliveries, taxi shifts, hill drift battles and a daily challenge worth $1,000
- A car meet in the drift lot at night, trains on a raised line, a covered shopping street and a hill road gallery
- Near misses build a combo that pays out and fills the boost
- Reckless driving brings the police. The longer the chase, the bigger the payout for escaping. Long chases add roadblocks, spike strips and a helicopter, which loses you under a roof
- Money buys paint, wheels, boost colours, spoilers, body kits, underglow, window tint and upgrades. Number plates are free. Crashes dent the car and slow it until it is repaired. Upgrades and damage count only in free roam.
- Photo mode has filters and saves a picture. The radio has five stations, and can play your own files (they never leave your device). Progress is saved in the browser
- The big map sets a marker, and arrows on the road lead there. Time of day, rain, units, vibration and keys are in the Controls menu

The Controls menu (title screen and pause) changes how it drives:

- Steering: keys or touch buttons, mouse or thumb drag, or an on-screen steering wheel
- Gas and brake: automatic, or manual with pedals on touch
- Sliding: a drift button or a handbrake
- Handling: Easy, Arcade or Pro, plus steering strength

- `game.js`: driving physics, rivals, race flow, camera, HUD. Handling and rival pace are in `HANDLING` and `TUNE`
- `track.js`: the circuit (edit `PTS` to change its shape). `trackcity.js` lines it with buildings, stands and signs
- `plan.js`: the street plan of the free roam city: main streets, side streets, alleys, and which building stands where
- `city.js`: free roam logic: streets, heights, walls, traffic, people, routes, breakable props
- `citybuild.js`: draws the city. `kit.js` loads and places the Blender parts, with lighter copies far away
- `bigmap.js`: the map screen, a Blender picture of the whole world that can be dragged and zoomed
- `life.js`: sprints, races, cameras, zones, jumps, police, combos. `citylife.js` draws their gates, arrows and police cars
- `story.js`: crews, reputation, jobs, drift battles, the car meet and the daily challenge
- `outland.js`, `outdeco.js`: the land west of the city. `outlandbuild.js` draws it
- `roam.js`: stops, travel, photo spots, secret routes, barn cars, festival, streets, patrols, heists and built races. `roamdraw.js` draws them
- `backup.js`: the save backup code
- `view.js`: skips everything the camera cannot see. The Graphics option has Automatic, Low, Medium and High
- `sky.js`: time of day. `drama.js`: guided start, scenes, calls, roaming rivals and events
- `racing.js`, `club.js`: drag races, championships and ghosts. `replay.js`: replays and clips
- `den.js`: the garage you walk in. `art.js`, `livery.js`: the livery editor
- `keys.js`: key and controller settings, controller menus, vibration. `pad.js` reads the controller, names its buttons and draws its picture. `padui.js`: what a controller does on each screen, and the hints
- `shop.js`: money, prices, upgrades and saving
- `sound.js`: the engine is the project owner's own V8 recording (`sounds/engine_*.wav`, cut for the Dustline Rally project), played in five bands that follow the revs. Tyres and music are synthesised
- Car figures are in `CARS` in `game.js`

### Android app

`android/` packs the whole game into an app that plays offline on Android 10 or newer. How to build it is in `android/README.md`.

### Trailer

`trailer/shots.js` is the shot list, filmed inside the game, and `trailer/score.js` is its soundtrack: the game's synth and the V8 recording following each car's revs.

## Blender models

`models/` holds each car as `.blend` (anime materials and ink outlines, for EEVEE, saved in Blender 5.1) and `.glb` (plain materials, for game engines). `mame` is Mameta.

- Turn `Steer_FL` / `Steer_FR` to steer, and rotate any `Wheel_*` on its axle to spin it. Calipers stay still.
- About 47,000 to 49,000 triangles per car for the first three, before extra parts. The car faces -Y in Blender.
- Each car also has spoilers (`Spoiler_0` to `Spoiler_4`), body kits (`Kit_1` to `Kit_3`), a plate and neon tubes. The four boss cars are described in `specs/`.
- `build_cars.py` generates the models, `toon.py` adds the anime look, `render.py` makes the pictures.
- `build_city.py` generates the free roam kit: `city.glb`, `city.blend` and `city.palette.json`. It has shops, street furniture, vehicles, people, rooftop units and harbour parts.
- The free roam map is built in this order. Run the steps in `models/`, with Blender's Python (`pip install bpy`) for the `.py` files and `THREE` pointing at a copy of three.js for the `.mjs` file:
  1. `node build_signs.mjs` paints `signs.png`: every sign, poster, shop front, window and shutter in one picture.
  2. `build_city.py` makes the kit. It runs `trees.py`, `houses.py` (one model per kind of building, with lighter copies for the distance) and `garage_more.py` (the garage walls, the car park and the pier).
  3. `node map_data.mjs map.json` writes down what `plan.js` and `city.js` lay out.
  4. `build_map.py map.json` makes `map.glb`: pavements, kerbs, road markings, grass and alleys.
  5. `render_map.py map.json out day map` puts everything together in Blender and draws it from above. That picture is `citymap.webp`. Other views: `full`, `air`, `sea`, `centre`, `street`, `alley`, by `day` or `night`.
