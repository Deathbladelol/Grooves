# Midnight Rain

An open-city crime story and a street racing game in a realistic city at night, in the rain. It is a second game: the first one, in `../anime-racer`, is unchanged.

## Play

Serve this folder and open it (`npx serve .` or `python3 -m http.server`), or install the Android app built from `android/`. It needs a browser with WebGL 2.

- **Story**: twelve parts around the Sorano garage. Kaz comes home after three years inside; the banker Silas Crowe holds the loan on the garage and half the street. On foot and in cars, with people, traffic and police everywhere.
- **Race**: 1, 3 or 5 laps of a 1.9 km loop against up to seven rivals, on three levels.
- **Time trial**: you, the clock and the gap to your best lap.
- **Free drive**: the whole city, with side streets, alleys, taxis, vans, traffic lights and six speed cameras (blue dots on the map).
- **Garage**: four cars (coupe, wedge GT, saloon, van), ten paints, five wheel colours, two-tone for the coupe.

## The open city

- **Your garage** (Sorano Motors) keeps six cars. Drive any car in: keep it for a fee, or sell it. Mika pays extra for the model on her list. Work on your own cars there: engine, tyres, armour, nitro, solid tyres, paint, wheels, wings, skirts, scoop, underglow. Rest there to save.
- **Fresh Coat** (four of them): $500 for a repair, another colour and other plates. The police forget the car, unless they saw you go in.
- **Ox & Iron** (two): bats, pistols, machine pistols, shotguns, rifles, rounds and vests.
- **Robberies**: point a gun at the clerk of a Moondrop 24; smash the cases at Lumen; ram the Crowe Maritime van until the doors give; and, once the story gets there, drill the bank. The money is yours when the police have lost you or when you reach the garage.
- **Police**: five stars. Foot patrols and arrests first, then guns, vans, road blocks and a helicopter. Break their line of sight and keep out of the circle on the map. Arrested: a fine, the money in the bag and half your rounds. Down: the clinic's bill.
- **Voices**: every line is spoken, in 24 voices, and mouths move with the words. The phone sounds like a phone. Officers, gangs, clerks and people on the pavement shout about what you do; dispatch follows you on the radio. Settings has its own slider for the voices.
- **City map**: everything that is open, and a line to wherever you point.

The game saves by itself after every part, purchase and robbery.

## Controls

| | Keyboard | Controller (Xbox names) | Touch |
|---|---|---|---|
| Steer | A, D or arrows | Left stick | Buttons, drag, wheel or tilt |
| Gas, brake | W, S or arrows | RT, LT | Pedals, or gas by itself |
| Handbrake | Space | A | Button |
| Gears (manual) | E, Q | RB, LB | |
| Camera, look behind | C, B | Y, B | |
| Put the car back | R | View | |
| Pause | Esc or P | Menu | Button |
| Get in, get out | F | Y | Button |
| Nitro, horn | Shift, H | X, right stick pressed | Button |
| **On foot** | | | |
| Walk, run | WASD, Shift | Left stick, A | Left side of the screen |
| Look | Mouse | Right stick | Right side of the screen |
| Aim, fire | Right and left mouse button | LT, RT | Buttons |
| Use, talk, buy | E | X | Button |
| Next weapon, reload | Wheel or Q, R | RB, B | Buttons |
| Crouch | C | Left stick pressed | |
| City map | G or Tab | View | Button |

Keys can be changed in Settings. Settings also has steering help (Steady, Sporty, None), rain (Heavy, Light, Stopped), mph or km/h, picture quality, speed blur, sound, voices, radio and vibration.

Puddles are where they look like they are: the same picture that makes the road shine takes grip away from the car.

## Files

- `main.js` menus, race flow, cameras, the frame loop. `world.js` puts the scene together.
- `picture.js` draws a frame: reflections on paint, the mirror in the wet road, the city, glow, speed blur, film look. `town.js`, `cars.js`, `rain.js`, `shade.js` are the city, the cars, the rain and spray, and the shared light.
- `drive.js` car physics, walls and bumps. `race.js` racing line and rivals. `traffic.js` everyday cars and lights.
- The open city: `city.js` holds it together (walking, driving, shooting, saving), `story.js` the twelve parts, `jobs.js` robberies, `shops.js` the garage and every counter, `police.js`, `crowd.js` people on the pavements, `man.js` anyone on foot, `guns.js`, `field.js` finding the way, `cityhud.js` the display and the map, `bits.js` things in hands, smoke and sparks.
- `places.js` the rooms you can walk into, `people.js` draws people (skin, cloth, hair, 72 at a time).
- `voice.js` plays the recordings in `voices/`, decides who shouts what and when, and moves the mouths. `make/script.py` is the cast and every line; `make/voices.py` records them, listens to them again with a speech recogniser and packs them.
- `input.js`, `pad.js` keys, touch and controllers. `hud.js` dials and map. `audio.js`, `sound.js` engine, rain, tyres, radio.
- `make/` builds everything in `data/` and `tex/` with Blender: the city plan, buildings, shops, signs, cars, and the light of every lamp and sign baked into maps. `make/look.html` shows any view of the city for testing.
- `android/` the Android app. All files are inside it, so it plays with no connection.

## Trailer

The trailer is 82 seconds, filmed inside the real game one picture at a time. `trailer/shots.js` stages the 37 shots, `trailer/titles.js` holds the words, `trailer/voices.js` what is said and how the mouths move, and `trailer/score.js` writes the music and plays back every sound the game asked for while it was filmed. To film a shot, open the game with `?still`, start the city, and run:

```js
const film = await (await import('./trailer/shots.js')).direct(game);
await film.start('chase', 2 * 50 / 30);  // name, length in seconds
film.frame(0, true);                     // the next picture is on game.w.gl.domElement
```

## Android

```
cd android/web && npm install && cd ..
gradle :app:assembleRelease -PgrooveKeystore=FILE -PgroovePassword=...
```

Without a keystore the debug key is used. `gradle :app:testDebugUnitTest` feeds made-up controllers to the app.

## Made for it

Every car, building, shop, sign, room and story was made for this game. The names of cars, shops, weapons and people are made up. Surfaces and small props start from CC0 scans by [Poly Haven](https://polyhaven.com) (`make/get.py` lists and fetches them). The people start from the CC0 base body, clothes and hair of [MakeHuman](http://www.makehumancommunity.org), taken from the npm package `ara3d-data` 1.4.0; faces, clothing, colours and every movement are set in Blender by `make/people.py`. The engine sound is cut from the owner's own clip. The voices are computer voices, mixed for each character from the voices of [Kokoro 82M](https://huggingface.co/hexgrad/Kokoro-82M) (Apache 2.0); none is meant to sound like a real person.
