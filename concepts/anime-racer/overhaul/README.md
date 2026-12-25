# Groove Line: three ways to rebuild the look

Concept pictures made in Blender with drawn-on screens. None of them is a shot from the game yet.
They all use the same new car, so the pictures compare styles and not cars.

| | Look | World | How driving changes | Expected cost on a phone |
|---|---|---|---|---|
| **1. Midnight Rain** | Realistic, wet, lit by shop signs and street lamps. No outlines | Narrow city streets under a raised expressway | Heavy car, wet grip that changes with puddles, low camera, amber dials | Highest. Needs a lighter version for phones |
| **2. Red Gate Pass** | A hand-painted film background you can drive in | Mountain road above a bay, forest, shrine, summer clouds | Long flowing bends, rewards for a smooth line, wind and tyre sound over music | Middle |
| **3. Ink & Smoke** | A four-colour printed comic: solid black, dots, big smoke | Expressway decks and a flat paper city | Fast and showy. Drifts write sound effects on the screen, races open with comic panels | Lowest |

The costs are estimates. They get measured when the first test block is built in the game.

## Pictures

- `1-midnight-rain.jpg`, `1-midnight-rain-front.jpg`
- `2-red-gate-pass.jpg`, `2-red-gate-pass-above.jpg`
- `3-ink-and-smoke.jpg`, `3-ink-and-smoke-panels.jpg`

## How they were made

Everything is in `src/`. It needs [uv](https://docs.astral.sh/uv/), Node with Playwright, and about 15 GB of memory for the largest pictures.

```
cd src
python3 polyhaven.py                   # scanned walls, road, sky and street clutter
mkdir fonts && cd fonts && npm i @fontsource/{noto-sans-jp,noto-serif-jp,yuji-syuku,zen-maru-gothic,kaisei-decol,oswald,bebas-neue,barlow-condensed,dela-gothic-one,caveat,bangers} && cd ..
node signs.mjs                         # shop signs
./bp.sh car.py .0058                   # the car, saved as car.blend
./bp.sh s1.py $PWD/a.exr chase 1920 1080 36 && ./bp.sh post1.py a.exr $PWD/a.png
node hud.mjs a_hud.png 1 a.png         # the drawn-on screen
```

`s1.py` with `post1.py` is the city (`chase`, `front`), `s2.py` with `post2.py` the pass (`chase`, `over`, `front`), and `s3.py` with `post3.py` the comic (`chase`, `front`, `top`, `wheel`).

- `sdfcar.py`, `car.py`: the car, an original design
- `street.py`, `mount.py`, `deck.py`: the three places
- `lib.py`: shared tools

## Credits

Scanned surfaces, street clutter and skies: [Poly Haven](https://polyhaven.com), CC0. Used in concept 1 only, apart from the studio light in `studio.py`.
Fonts: open licences, through Fontsource. The car, trees, clouds, buildings and signs are made for this project. Shop names are invented.
