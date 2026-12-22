# DUSTLINE RALLY

A rally racing game written in C++17 on [raylib](https://www.raylib.com/) 5.5. Stages, meshes and the cars
are generated in code. The asset files are the UI font, engine samples cut from a real V8 recording, and
eleven photo-scanned surfaces with normal and occlusion maps and eight photo-scanned rocks, rock faces,
stumps and logs, all from Poly Haven (CC0, `assets/tex/` and `assets/models/`, about 2.5 MB).

![Title screen](docs/title.png)

![Quick race against AI rivals](docs/race.png)

![Alpine stage](docs/snow.png)

| | |
| --- | --- |
| ![Rain stage](docs/rain.png) | ![Night stage](docs/night.png) |
| ![Cockpit camera](docs/cockpit.png) | ![32-bit style](docs/retro.png) |
| ![Garage](docs/garage.png) | ![Championship](docs/championship.png) |
| ![Rain on the windscreen, with wiper](docs/rain_cockpit.png) | |

## Game modes

- **Free Roam**: start on foot in your own garage in Dustline Bay, a seaside city. Two of your cars
  sit in the bays. Walk up to one and get in, or use the **kiosk** at the back wall to buy cars,
  put any car you own into bay 1 or 2, and keep the rest in storage. Drive out through the door and
  around the city. Glowing markers by the roadside start an event: street race, track race, drift
  or the rally stages. When it ends you come back to free roam at that marker. The city has shops,
  side streets, alleyways, small parks, people on the pavements and moving traffic.
- **Rally**: the original gravel, snow and desert stages (quick race, championship, time trial,
  stage select).
- **Street Race**: two laps of the Dustline Bay streets against five rivals.
- **Track Race**: three laps of Ridgeway Circuit, with kerbs, run-off, armco and a grandstand.
- **Drift**: two laps of the Dockside Drift Park. Angle and speed build a combo. Holding a drift
  raises the multiplier, up to x5. The combo is banked when you straighten up, and lost if you hit
  a wall or run off the tarmac.

**Surfaces**: each tyre reads the ground under it.
- **Gravel, dirt and snow**: grip builds slowly and holds far into a slide, so the car drifts on the
  throttle and slides are easy to hold. Grip is patchy and lower than on tarmac, braking takes about
  40% longer, and loose stones pile up against a sliding tyre and scrub speed. You feel the patter
  of the road, and hear the crunch and pings.
- **Tarmac**: stiff and direct. Grip peaks at a small slip angle and falls away past it, so a slide
  has to be provoked with power, the handbrake or a lift, and caught quickly. It's quiet underneath,
  apart from the tyres squealing when you push.
- **Grass and verges**: loose, bumpy and draggy.

With driving assists on, traction control trims power on tarmac when the driven tyres are already
cornering hard, and lets the wheels spin up on gravel. It is off in drift events.

**Credits and cars**: races pay by finishing place, drifting pays by score, and time trials pay
more for a new record. You start with 1500 CR and three cars. Five more can be bought in the
kiosk or under **Garage** on the title screen. Your cars, paint and bays are saved.

## Features

- **Modern rendering.**
  - **Image:** the scene renders in HDR (16-bit float) and is resolved with temporal anti-aliasing (jittered
    frames, depth reprojection, variance clipping) and light sharpening.
  - **Post-processing:** eye adaptation, an ACES filmic tone curve, a multi-level bloom chain and subtle lens
    chromatic aberration.
  - **Light and shadow:** screen-space ambient occlusion with one bounce of coloured indirect light and contact
    shadows. Shadows are percentage-closer soft shadows with a second, far cascade on desktop.
  - **Sky:** a lit, self-shadowing cloud layer with silver linings, plus high cirrus.
  - **Water and wet ground:** water ripples with moving waves, and screen-space reflections on wet roads (and
    on city streets at night).
  - **Photographed surfaces:** the ground, roads, walls and tree bark use real photo scans: grass, forest
    soil, rock, snow, sand, rally gravel, asphalt, concrete, brick, render and bark. Each scan carries its
    height map for bump lighting. A second, rotated copy breaks up the repeat, and cliffs take the rock
    scan from the side. The scans are applied relative to their average colour, so every stage keeps its own
    palette.
  - **Foliage and surfaces:** trees and shrubs are alpha-tested leaf and fir-branch cards with dithered,
    anti-aliased edges. They sway in the wind and let sunlight through. Surfaces get physically based specular,
    weathering and bump detail, and the distance fades into sunlit atmospheric haze.
  - **Buildings:** real facades, with windows set back between piers and floor bands, sills, cornices and
    parapets. Street level has shop fronts with awnings and signs, or a stone plinth. Building glass reflects
    the sky.
  - **People:** jointed figures with shaped torsos, knees and elbows, hands and hair. They walk, cheer, wave
    flags and flinch away from cars.
  - **Faces:** people close to the camera, and your own walker, get a sculpted head. It has a jaw and chin,
    cheekbones, a brow ridge, eye sockets and lips. The eyes have whites, coloured irises, pupils and lids.
    Each face also has a nose bridge, tip and nostrils, eyebrows, ears and a hairline. Some faces have
    beards or stubble.
  - **Cars:** a dense body shell with round wheel-arch cut-outs, black arch flares and a sculpted shoulder
    line. The bumpers wrap around the corners. Headlights have chrome reflector bowls under clear covers,
    with indicators beside them. The tail lights are round lamps on a lens bar. Other details include a
    slatted grille and intake, bonnet pins and vent, door handles, a fuel filler, wipers, side skirts, tow
    hooks and number plates. The gravel tyres have rounded sidewalls and staggered tread blocks. The rims
    have six split spokes, a deep barrel and lug nuts.
  - **Fallback:** on devices without float render targets the game switches to an 8-bit path automatically.
  - **Quality presets:** Low, Medium, High and Ultra (Settings). Lower presets draw the 3D scene below screen
    resolution and rebuild it with a sharp bicubic upscale and sharpening. Phones start on Medium, browsers on
    High and desktops on Ultra.
  - **Reflections and indirect light:** a reflection probe captured around the car (sky, terrain, trees and
    buildings) lights reflections on paint, glass and wet roads, and gives every surface coloured fill light
    from its surroundings.
  - **Car materials:** paint has a clear coat over metallic flakes; chrome, carbon weave, satin metal and
    tyre rubber each have their own response. Bodies get wet in the rain (beads, then drying patches), pick
    up fresh mud in puddles and a film of dust on dry stages. Every hit presses a dent with a creased rim
    into the panel it struck.
  - **Surfaces:** the photo scans carry normal, roughness and occlusion maps, with parallax occlusion on
    the ground and the road up close, so stones and ruts stand out.
  - **Lights and fog:** a volumetric fog pass scatters the sun into light shafts and makes headlights,
    rivals' lamps and street lights glow in mist, rain and night air.
  - **Sky:** physically lit sky scattering (with ozone) and raymarched volumetric clouds that shade
    themselves and glow at the edges (High and Ultra).
  - **Nature:** dense grass blades grown from the terrain around the camera, distant forests drawn as
    baked tree impostors, photo-scanned rocks, stumps and logs along the road, rock outcrops on steep
    slopes, and gravel verges with ditches and cut banks.
  - **Skin and hair:** faces and hands have soft, light-scattering skin; hair has strand highlights.
  - **City windows:** every lit or dark window shows a room behind it (floor, walls, furniture, lamps)
    that shifts with the view.
  - **Cockpit:** bucket seats with five-point harnesses, a window net, pedal box, chequer-plate floor,
    intercom, switch panel LEDs and the co-driver's pace-note book.
  - **Particles:** stone chips that tumble, bounce and settle; sparks that streak, skip and cool; water drops
    that fall out of the spray and splash; smoke and dust that are shaded by the sun.
  - **Lens:** raindrops that sit still when stopped and stream along the airflow at speed, a six-bladed
    starburst, a halo and ghosts from the sun and every bright lamp, and slight barrel distortion.
- **Detailed maps.** The city has kerbed sidewalks, side streets with traffic lights and zebra
  crossings, parked cars, bus shelters, benches, hydrants, pedestrians, a second row of buildings
  and a skyline of towers. The circuit has gravel traps, catch fences, marshal posts, braking
  boards, a footbridge, a pit lane with team cars, start lights and grid slots. The drift park
  has warehouses, tyre stacks, clipping zones, cones, sponsor boards and a judges' tower. Rally
  stages have corner warning signs, kilometre posts, spectator camps, timber piles, hay bales,
  fences, wildflowers and grass that varies from lush to sun-dried.

- **Quick Race against five AI rivals**: two laps from a six-car grid (you start fifth). Rivals
  each have their own pace and livery, look for room to overtake, queue behind slower cars, and
  recover themselves after a crash. Cars hit each other with real contact physics. The HUD shows
  your position, the lap and a live order with time gaps; the finish screen shows the result table,
  and the replay includes the whole field. **Time Trial** keeps the solo run against the clock and
  your ghost.
- **Eight procedural stages** in five environments: Nordic forest gravel, alpine snow with falling
  snow, high desert, a night forest stage driven on headlights, and a forest stage in a rainstorm
  with wet, reflective gravel. Each stage is a 2.7–3 km loop with hairpins, crests, jumps, cuttings
  and valleys, plus layered conifer forests, spectators behind crowd barriers, feather flags along
  the start straight, hay bales, chevron boards, marker poles and a start/finish gantry.
- **Vehicle physics**: a 120 Hz rigid body with raycast suspension, anti-roll bars, load-sensitive
  slip-angle tyres with a friction circle, an AWD drivetrain, a turbo engine model, a 6-speed gearbox
  (automatic or manual), a handbrake, aero drag and downforce. The body collides with the ground, so
  the car can roll over. It also collides with trees and rocks, and impacts cause damage that cuts
  power and pulls the steering.
- **A co-driver**: pace notes (`L4`, `HAIRPIN R`, `LONG R3 TIGHTENS`, `CREST`, `JUMP`, linked with
  `INTO` and `AND`) are worked out from the curvature and elevation of the road and shown ahead of
  you.
- **Rendering**: sun shadows with filtered soft edges, sky with moving clouds and stars at night,
  height fog, headlights, rain and snow, lit dust clouds, gravel spray, sparks, backfire flames and
  skid marks. Post-processing adds FXAA, bloom, sun glare with lens ghosts, tonemapping and warm/cool
  grading, a vignette, radial speed blur and an impact flash.
- **Two visual styles** (Options → Visual style): *Modern*, and *32-bit*, a late-90s console look
  with 240 lines, wobbling vertices, warped textures, Gouraud lighting, dithered 15-bit colour,
  blob shadows, a pixel font and lo-fi sound.
- **Two handling models** (Options → Handling): *Classic*, which is livelier and easier to slide,
  and *Simulation*.
- **Audio**: the engine is built from five bands cut from a real V8 recording, crossfaded by engine speed
  and throttle, with a recorded start-up when you get in or line up. If the loops are missing, the engine
  falls back to a synthesised cross-plane V8 made from uneven firing pulses. Exhaust bangs sound like gunshots
  (a sharp crack, a low punch, ringing from the pipe and a slap-back echo, with the rest of the mix
  ducked under each one). They fire on fast upshifts, on a sharp lift from high revs and on
  rev-matched downshifts, and crackle on the overrun and the rev limiter, each with flames from the
  exhaust. Rivals' bangs are audible when they are close. There is also a rev limiter, plus gravel rumble and stone pings, tyre slide, wind, crowd noise near spectators,
  impact thuds and countdown beeps.
- **Time trial features**: countdown lights, three splits with deltas, a live delta against your
  best run, a ghost car of your best run, replays with TV-style trackside cameras, and records and
  ghosts that are saved between sessions.
- Chase, far chase, bonnet and cockpit cameras. In the cockpit a deep-dish wheel sits at a real
  driving angle with the driver's gloved hands on it; the arms bend at the elbows and follow the
  wheel through every turn (about 3.6 turns lock to lock). The dashboard has a gauge hood, oil gauge,
  shift lights, a trip computer, switches, vents, the co-driver's trip meter and a sequential
  shifter. Gamepad support. Six liveries on a smooth lofted body.

- **Championship**: six rounds on different stages with points for the top six (10-8-6-5-4-3), a
  standings table between rounds, an engine or tyre upgrade after every round, and a podium with
  fireworks at the end of the season.
- **Garage**: three car classes on a turntable in a lit studio. The *4WD hatch* is the balanced
  all-rounder, the *FWD kit car* is light and revs high, and the *V8 RWD coupe* has big power and
  slides. Each class has its own drivetrain, weight, power and grip, and its own aero and details
  on the model.
- **Rivals with personalities**: steady, aggressive (tailgates and dives for gaps), blocker (moves
  over to cover a car behind) and erratic (quick but runs wide now and then). Name tags with each
  driver's style float over nearby cars.
- **Shortcuts and big air**: most stages have one or two rough, narrow cut-throughs across the inside
  of long bends, marked with striped posts and a chevron board. Each has a kicker, and the loose
  surface costs grip. Long jumps show a "BIG AIR" time.
- **Launch control**: keep the revs in the green band on the start-light meter for a "PERFECT LAUNCH"
  boost. Too many revs means wheelspin.
- **Living cars and stages**: mud, sand or snow builds up on the body (more if you go off), with mud
  streaks on the glass. Visible dents front, rear and sides, a cracked windscreen, broken lamps and a
  smoking engine bay. The paint has sky reflections and a Fresnel sheen. The road has packed wheel
  ruts and lasting tyre tracks, and grass, ferns and stones line the verges and sway in the wind.
  Spectators cheer as cars come, jump back from cars that come close and take flash photos at night.
- **Atmosphere**: dust that hangs in the air and glows when you look toward the sun, light shafts
  through the trees, valley mist, tyre spray on wet roads, raindrops on the lens, and a working
  wiper in the cockpit view.
- **Feel**: camera kicks on gear changes, bangs, landings and hits. Gamepad rumble, and phone
  vibration on Android and in mobile browsers (Options → Rumble/Vibration). Snow crunches, sand
  hisses and wet roads hiss under the tyres. Collisions sound different on wood, hay bales, metal
  and other cars, with breaking glass on big crashes and a thump on hard landings.
- **Presentation**: a helicopter flyover of the stage before the start (ENTER or the gas pedal skips
  it), a replay director (trackside, helicopter and tracking shots that frame close battles, with
  slow motion through jumps and crashes), procedural menu music and fades between screens.
- **Sky and light**: a physically based sky (Rayleigh and Mie scattering) with distant mountain
  ranges, cloud shadows drifting over the land, and a time-of-day option (stage default, golden
  hour or dusk) under **Options → Time of day**. Storm Valley has lightning that lights up the land,
  with thunder arriving after the flash. At night and in the storm, headlight beams hang in the air
  and the rivals' headlights light the road around you.
- **World detail**: puddles in the wheel ruts that splash, snow banks that throw up powder, rock
  strata and scree on steep slopes, barns, farmhouses, stone walls, power lines, a wooden bridge
  over a stream, a tunnel, marshal posts, birch, dead pines, fallen logs and distant forests. A TV
  helicopter follows the leader (with a searchlight at night).
- **Car detail**: bumpers, bonnet and rear wing come off in big crashes and tumble down the road
  with shattered lamp glass. Brake discs glow after hard braking and the tailpipe glows after
  bangs. Wheels blur at speed, with visible springs and dampers. A driver and co-driver move with
  the g-forces (the co-driver reads the notes), with working gauge needles. Each car carries its
  competition number, made-up sponsor stickers and a windscreen banner.
- **Camera and lens**: motion blur and depth of field in replays, the garage and on the podium; heat
  haze in the desert and shimmer behind the exhaust; dust that builds up on the lens and glows
  against the sun.
- **Photo mode**: from the pause menu or a replay (F). Fly a free camera and set focus, aperture,
  exposure, filter, field of view and time of day, then save a screenshot.

## Building

You need CMake 3.18+ and a C++17 compiler. raylib is downloaded automatically.

```sh
cd rally
cmake -S . -B build -DCMAKE_BUILD_TYPE=Release
cmake --build build -j
./build/dustline
```

On Linux, install the X11/GL development packages first. For example, on Debian/Ubuntu:
`sudo apt install libx11-dev libxrandr-dev libxinerama-dev libxcursor-dev libxi-dev libgl1-mesa-dev libasound2-dev`.
To use an installed raylib instead of downloading it, pass `-DDUSTLINE_SYSTEM_RAYLIB=ON`.

## Android

A ready-built APK is at [`android/dustline-rally.apk`](android/dustline-rally.apk). It contains
arm64-v8a, armeabi-v7a and x86_64 builds, and needs Android 7.0+ with OpenGL ES 3.0.

**Install:** copy the APK to your phone and open it. Android will ask you to allow installs
from that source (the APK is debug-signed, not from the Play Store). With USB debugging you can
also run `adb install -r android/dustline-rally.apk` instead.

**Updates:** every push builds a signed APK on GitHub Actions
(`.github/workflows/android-release.yml`) and publishes it as a release named `build-N`. A
release build checks for newer releases when it starts; if there is one, the title screen shows
**UPDATE AVAILABLE**. Tap it (or press U) and the game downloads the update itself, with a
progress bar, then Android shows its own **Update** prompt on top of the game. Your progress is
kept. The first time, Android asks you to allow Dustline Rally to install apps: turn on
**Allow from this source**, go back, and tap the panel again. Releases are not marked "latest"
because the repo also publishes other apps; each one is at
`https://github.com/Deathbladelol/Grooves/releases/download/build-N/dustline-rally.apk`.
The Android activity and its downloader live in `android/java/`.
The workflow needs the repository secrets `DL_KEYSTORE_B64` and `DL_KEYSTORE_PASSWORD`. Every
update must be signed with the same key, so keep a private backup of it.

**Touch controls** (landscape):

| Action | Touch |
| --- | --- |
| Steer | drag left/right anywhere in the lower-left area |
| Gas / brake / handbrake | the GAS, BRAKE and HAND pads on the right |
| Shift (manual gearbox) | + / - pads |
| Pause / camera / recover | II, CAM, RST buttons at the top |
| Menus | tap items; tap a highlighted stage to start; system Back goes back or pauses |

Bluetooth gamepads also work. If the game runs slowly, lower **Options → Render scale**
(default 75% on Android) or turn shadows off.

**Build the APK yourself** (no Gradle needed). You need the Android SDK with `build-tools`, a
platform (API 24 or newer) and the NDK, plus CMake 3.18+, Java (for `keytool`) and `zip`:

```sh
cd rally
ANDROID_HOME=~/Android/Sdk android/build_apk.sh            # all ABIs
ANDROID_HOME=~/Android/Sdk android/build_apk.sh arm64-v8a  # faster: modern phones only
```

The script cross-compiles raylib and the game for each ABI into `libmain.so` (a `NativeActivity`
app, rendering with GLES 3), packages it with `aapt2`, then aligns it and signs it with
`android/debug.keystore`, which it creates on the first run (or the key in `KEYSTORE` /
`KEYSTORE_PASSWORD`). `BUILD_NUMBER` sets the version and turns on the update check.

## Play in a browser

```
source /path/to/emsdk/emsdk_env.sh
./web/build_web.sh          # writes web/dist/: index.html, dustline.js, dustline.wasm
python3 -m http.server -d web/dist 8000
```

The web build is WebAssembly with WebGL 2 (raylib's web platform with the OpenGL ES 3 path). The
assets are embedded in the `.wasm` file, and `web/shell.html` is the page: it waits for a click
before starting so the browser allows sound. It also passes `--touch` on phones.

## Controls

| Action | Keyboard | Gamepad |
| --- | --- | --- |
| Throttle / brake | W / S or Up / Down | RT / LT |
| Steer | A / D or Left / Right | Left stick |
| Handbrake | Space | A or X |
| Shift up / down (manual) | E / Q | RB / LB |
| Reverse | hold brake while stopped | hold LT while stopped |
| Camera | C | Y |
| Recover to road (+5 s) | R | Back |
| Pause | Esc / P | Start |
| Fullscreen | F11 | |

**Photo mode**: WASD move, Q / E down / up, arrows or mouse drag look, mouse wheel zoom, Z / X focus,
F focus on the car, C / V aperture, [ / ] exposure, Tab filter, T time of day, H hide the interface,
P or Enter save a photo (a download in the browser), Esc back. On a gamepad: sticks fly and look,
triggers rise and sink, the d-pad works the settings panel, X saves a photo. On touch screens, drag
the left half to move, drag the right half to look and tap the panel's arrows.

**Free roam on foot**: W / S walk, A / D turn, Shift run, E or Enter to get in a car or use the
kiosk. In a car, F gets out. On a gamepad, the left stick walks, X runs, A uses and the right stick click gets out. On touch screens, the
pedals walk and the steering turns, and a button on screen gets in and out.

Transmission, assists (counter-steer help and yaw stability), pace notes, the ghost car, shadows,
speed units (mph, the default, or km/h), livery and volume can all be changed under **Options**.

## Command line

```
--stage N        start on stage N (1-11)
--demo           the AI drives the stage
--fullscreen     start in fullscreen
--width W --height H
--retro / --modern  force a visual style
--race / --trial    default mode for the first event (quick race or time trial)
--engine-wav FILE   render an engine sweep to a WAV file (for tuning the sound)
--touch          show the on-screen touch controls (for testing)
--selftest       headless check that the AI can finish every stage
--class N        car class for testing (0 4WD hatch, 1 FWD kit car, 2 V8 coupe)
--wreck          start with a damaged, muddy car (testing the look)
--tod N          time of day (0 stage default, 1 golden hour, 2 dusk)
--autotest S --shots PREFIX [--screen garage|champ|podium|photo|replay|freeroam|kiosk|freedrive] [--event street|track|drift]   capture screenshots and quit
--handling       measure every car on tarmac, gravel, snow and grass (0-100, braking, grip, slip)
```

## Code layout

| File | Purpose |
| --- | --- |
| `src/world.*` | stage generation: spline track, height field, road ribbon, scenery, pace notes, obstacle grid |
| `src/car.*` | vehicle dynamics |
| `src/carmodel.*` | procedural car mesh and liveries |
| `src/renderer.*`, `src/shaders.hpp` | lighting, shadow map, sky, post-processing, procedural textures |
| `src/effects.*` | particles (dust, spray, sparks, flames, flashes, fireworks) and skid marks |
| `src/crowd.hpp` | animated spectators |
| `src/haptics.hpp` | gamepad rumble and phone vibration |
| `src/audio.*` | real-time audio: sampled engine, synthesised effects and menu music |
| `src/hud.*` | HUD: tachometer, pace notes, splits, minimap |
| `src/ai.hpp` | line-following driver with traffic avoidance and personalities: rivals, attract mode, demo, self-test |
| `web/` | browser build script and HTML page |
| `tools/make_engine_loops.py` | cuts the looping engine samples in `assets/` from the engine recording |
| `src/main.cpp` | game states, menus, championship, garage, cameras, replay director, saves |
