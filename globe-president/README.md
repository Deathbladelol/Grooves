# Globe President

A presidential strategy game played on a realistic 3D Earth.

- Spin the globe (drag), zoom (pinch, scroll or the +/− buttons).
- Day and night are real: the sun is where it actually is right now, and the
  "Looking at" panel shows the real local time wherever you point.
- Situations pop up around the world. Answer them before their timer runs out.
  Your four advisors show which choice they recommend, and every choice has a
  cost to the treasury.
- Decisions have consequences: some come back months later as follow-up
  events. Every three months a news recap sums up your quarter.
- Real time matters: leaders only take calls in their office hours, calls in
  the middle of their night go badly, some crises only happen at night or by
  day where they happen, and economic events hit harder while the New York,
  London or Tokyo stock market is open.
- Tap any country to call its leader, offer trade, send aid, impose sanctions
  or fly there on Air Force One. The layers button shows borders and a
  relations map.
- The agenda button sends bills to Congress for a roll-call vote.
- In month 10 a rival steps forward. They attack your mistakes, run ads in
  swing states and debate you in year 4. A forecast map shows the race.
- From month 42 it's campaign season: fly to rallies (bigger crowds in local
  daytime), buy ads, and hold evening fundraisers with a campaign fund.
- After 48 months comes election night: states are called in the order their
  polls really close. Win 270 electoral votes for a second term.
- If the page can ask Claude, some events are written live by Claude from the
  state of your presidency (can be turned off in settings).
- Sound effects and music, a short tutorial, and a Normal or Fast pace.

## Run it

Any static file server works:

    python3 -m http.server 8000
    # open http://localhost:8000

Needs a browser with WebGL 2.

## Files

- `index.html`: layout and styles
- `globe.js`: WebGL 2 globe (ray-traced sphere, day/night, clouds, borders, overlays)
- `game.js`: game logic, sun position, time zones, countries, Congress, trips, election
- `audio.js`: sound effects and music (Web Audio, generated)
- `events.js`: the event deck, with follow-up chains
- `cities.json`, `countries.json`, `states.json`: places, time zones, electoral votes, poll closing times
- `assets/`: Earth textures (`tools/make_textures.py`) and the country/state ID and border maps (`tools/make_geo.py`)

## Rebuilding the assets

    pip install global-land-mask numpy pillow scipy
    python3 tools/make_textures.py

    # in an empty folder OUT_DIR:
    npm install world-atlas@2 us-atlas@3 topojson-client@3
    node /path/to/tools/geo_dump.js
    python3 /path/to/tools/make_geo.py OUT_DIR

Coastlines come from the `global-land-mask` package. Country borders come from
`world-atlas` (Natural Earth data) and US state borders from `us-atlas` (US
Census Bureau data), both ISC licensed. Terrain colors, clouds and city lights
are generated.
