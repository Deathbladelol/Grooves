# Midnight Rain

A street racing game in a realistic city at night, in the rain. It is a second game: the first one, in `../anime-racer`, is unchanged.

## Play

Serve this folder and open it (`npx serve .` or `python3 -m http.server`), or install the Android app built from `android/`. It needs a browser with WebGL 2.

- **Race**: 1, 3 or 5 laps of a 1.9 km loop against up to seven rivals, on three levels.
- **Time trial**: you, the clock and the gap to your best lap.
- **Free drive**: the whole city, with side streets, alleys, taxis, vans, traffic lights and six speed cameras (blue dots on the map).
- **Garage**: four cars (coupe, wedge GT, saloon, van), ten paints, five wheel colours, two-tone for the coupe.

| | Keyboard | Controller (Xbox names) | Touch |
|---|---|---|---|
| Steer | A, D or arrows | Left stick | Buttons, drag, wheel or tilt |
| Gas, brake | W, S or arrows | RT, LT | Pedals, or gas by itself |
| Handbrake | Space | A | Button |
| Gears (manual) | E, Q | RB, LB | |
| Camera, look behind | C, B | Y, B | |
| Put the car back | R | View | |
| Pause | Esc or P | Menu | Button |

Keys can be changed in Settings. Settings also has steering help (Steady, Sporty, None), rain (Heavy, Light, Stopped), mph or km/h, picture quality, speed blur, sound, radio and vibration.

Puddles are where they look like they are: the same picture that makes the road shine takes grip away from the car.

## Files

- `main.js` menus, race flow, cameras, the frame loop. `world.js` puts the scene together.
- `picture.js` draws a frame: reflections on paint, the mirror in the wet road, the city, glow, speed blur, film look. `town.js`, `cars.js`, `rain.js`, `shade.js` are the city, the cars, the rain and spray, and the shared light.
- `drive.js` car physics, walls and bumps. `race.js` racing line and rivals. `traffic.js` everyday cars and lights.
- `input.js`, `pad.js` keys, touch and controllers. `hud.js` dials and map. `audio.js`, `sound.js` engine, rain, tyres, radio.
- `make/` builds everything in `data/` and `tex/` with Blender: the city plan, buildings, shops, signs, cars, and the light of every lamp and sign baked into maps. `make/look.html` shows any view of the city for testing.
- `android/` the Android app. All files are inside it, so it plays with no connection.

## Android

```
cd android/web && npm install && cd ..
gradle :app:assembleRelease -PgrooveKeystore=FILE -PgroovePassword=...
```

Without a keystore the debug key is used. `gradle :app:testDebugUnitTest` feeds made-up controllers to the app.

## Made for it

Every car, building, shop, sign and texture was made for this game. The cars and shop names are not real brands. The engine sound is cut from the owner's own clip.
