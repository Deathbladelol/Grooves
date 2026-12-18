# Globe President

A presidential strategy game played on a realistic 3D Earth.

- Spin the globe (drag), zoom (pinch, scroll or the +/− buttons).
- Day and night are real: the sun is placed where it actually is right now.
- The "Looking at" panel shows the real local time, time zone and daylight
  where the center of the screen is pointing.
- Crises, deals and phone calls pop up around the world. Answer them before
  their timer runs out. Calling a leader in the middle of their night hurts
  relations.
- Keep Approval, Economy, Security and World relations up for 48 months, and
  stay above 50% approval to win re-election.

## Run it

Any static file server works:

    python3 -m http.server 8000
    # open http://localhost:8000

Needs a browser with WebGL 2.

## Files

- `index.html`: layout and styles
- `game.js`: globe renderer (WebGL ray-traced sphere), sun position, time zones, game logic
- `events.js`: the event deck
- `cities.json`: cities with coordinates and IANA time zones (place names and local time)
- `assets/`: Earth textures, made by `tools/make_textures.py`

## Rebuilding the textures

    pip install global-land-mask numpy pillow scipy
    python3 tools/make_textures.py

Coastlines come from the `global-land-mask` package. Terrain colors, clouds and
city lights are generated.
