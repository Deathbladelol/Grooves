# Last Light Harbor

A cozy pixel-art island survival game that runs entirely in the browser.

Gather, craft and build by day, and hold your camp against the dead by night. You can also:
- farm, cook, and raise hens and goats
- live through four seasons
- sail to six more islands and light their beacons to be rescued

It plays with a keyboard, touch or a game controller.

## Play it

Open `index.html` in a browser, or put this folder on any static web host. There is no server code and no build step.

- **GitHub Pages:** Settings → Pages → Deploy from a branch, then pick this branch and folder.
- **Netlify Drop:** drag this folder onto app.netlify.com/drop.
- **itch.io:** zip the folder's contents and upload it as an HTML game.

When it is served over `https://`, the site can be installed as an app ("Add to Home Screen" or the browser's install button). It keeps working offline after the first visit.

## Saves

The game saves itself in the browser:
- every 20 seconds
- every morning
- when you leave the page

The **Saves** screen (pause menu or title screen) keeps the last 8 copies. It can also download your save as a file, or as text, and load it back. Use this to keep a backup or to move a game to another device.

Clearing the browser's site data deletes saves that were not downloaded.

## Not in this version

These need a server, so they are left out of the standalone site:
- accounts and cloud saves
- the leaderboard
- visiting other players' camps
- live co-op

## Files

| File | What it is |
|---|---|
| `index.html`, `style.css` | The page and its look |
| `game.js` | The game |
| `assets.js` | Pixel art |
| `music.js` | Generated music |
| `racer.js`, `casino.js` | The two arcade machines in camp |
| `account.js` | Turns accounts off outside Claude |
| `sw.js`, `manifest.webmanifest`, `icons/` | Offline play and installing as an app |
| `fonts/` | Pixelify Sans, under the SIL Open Font License 1.1 (`fonts/OFL.txt`) |
