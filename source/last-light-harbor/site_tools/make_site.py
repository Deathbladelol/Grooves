# Builds the standalone website from the game's files: python3 make_site.py <game dir> <out dir>
import sys, os, shutil, hashlib, json, re, subprocess
src, out = sys.argv[1], sys.argv[2]
tools = os.path.dirname(os.path.abspath(__file__)); fontdir = os.path.join(tools, '..', 'font')
if os.path.isdir(out):
    for n in os.listdir(out):
        p = os.path.join(out, n); shutil.rmtree(p) if os.path.isdir(p) else os.remove(p)
os.makedirs(out + '/fonts'); os.makedirs(out + '/icons')
for f in ['game.js', 'style.css', 'assets.js', 'music.js', 'account.js', 'racer.js', 'casino.js', 'thumb.jpg', 'peerjs.min.js', 'peerjs-LICENSE.txt', 'hud.css', 'theme.css', 'ui-kit.css', 'ui-kit.js', 'kit-fit.css', 'dustline.js']: shutil.copy(os.path.join(src, f), out)
shutil.copytree(os.path.join(src, 'sprites'), out + '/sprites', dirs_exist_ok=True)
shutil.copytree(os.path.join(src, 'img'), out + '/img', dirs_exist_ok=True)
for f in ['latin.woff2', 'latin-ext.woff2', 'OFL.txt']: shutil.copy(os.path.join(fontdir, f), out + '/fonts')
open(out + '/fonts/fonts.css', 'w').write('''/* Pixelify Sans, SIL Open Font License 1.1 (see OFL.txt) */
@font-face{font-family:'Pixelify Sans';font-style:normal;font-weight:400 700;font-display:swap;src:url(latin-ext.woff2) format('woff2');unicode-range:U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C4,U+2113,U+2C60-2C7F,U+A720-A7FF}
@font-face{font-family:'Pixelify Sans';font-style:normal;font-weight:400 700;font-display:swap;src:url(latin.woff2) format('woff2');unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD}
''')
subprocess.run([sys.executable, os.path.join(tools, 'icon.py'), out + '/icons'], check=True)
shutil.copy(out + '/icons/icon-32.png', out + '/favicon.png')
desc = 'A cozy pixel-art island survival game. Gather, craft and build by day, hold your camp against the dead by night, farm, raise animals, sail to six more islands and light their beacons to be rescued. Plays in the browser with keyboard, touch or a controller.'
h = open(os.path.join(src, 'index.html')).read()
def rep(a, b):
    global h
    assert h.count(a) == 1, a[:60]
    h = h.replace(a, b)
rep('<link rel="artifact-thumbnail" href="thumb.jpg">\n', '')
rep('<script src="art-pack.js"></script>\n', '')  # only the artifact needs the bundle (it may hold 512 files)
h = re.sub(r'<meta name="claude:search"[^>]*>\n', '', h)
rep('<link rel="preconnect" href="https://fonts.googleapis.com">\n<link href="https://fonts.googleapis.com/css2?family=Pixelify+Sans:wght@400;600;700&display=swap" rel="stylesheet">',
    f'''<meta name="description" content="{desc}">
<meta name="theme-color" content="#1d2b4a">
<meta property="og:title" content="Last Light Harbor">
<meta property="og:description" content="{desc}">
<meta property="og:image" content="thumb.jpg">
<meta property="og:type" content="website">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" type="image/png" href="favicon.png">
<link rel="apple-touch-icon" href="icons/icon-180.png">
<link rel="manifest" href="manifest.webmanifest">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<link rel="stylesheet" href="fonts/fonts.css">''')
h = re.sub(r'<li><b>Friends:</b>.*?</li>', '<li><b>Settings</b> has volume, text size, colour vision, effects quality and your own keys. <b>Saves</b> keeps your game in this browser and lets you download it as a file to move it to another device.</li>', h, flags=re.S)
rep('<script src="game.js"></script>', '''<script src="game.js"></script>
<script>if ('serviceWorker' in navigator && location.protocol.startsWith('http')) addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));</script>''')
open(out + '/index.html', 'w').write(h)
json.dump({ 'name': 'Last Light Harbor', 'short_name': 'Last Light', 'description': desc, 'start_url': './', 'scope': './', 'display': 'fullscreen', 'orientation': 'landscape',
  'background_color': '#1d2b4a', 'theme_color': '#1d2b4a', 'categories': ['games'],
  'icons': [{ 'src': 'icons/icon-192.png', 'sizes': '192x192', 'type': 'image/png' }, { 'src': 'icons/icon-512.png', 'sizes': '512x512', 'type': 'image/png' },
            { 'src': 'icons/icon-maskable-512.png', 'sizes': '512x512', 'type': 'image/png', 'purpose': 'maskable' }] }, open(out + '/manifest.webmanifest', 'w'), indent=1)
files = sorted(os.path.relpath(os.path.join(d, f), out) for d, _, fs in os.walk(out) for f in fs if not f.endswith('.txt'))
hsh = hashlib.sha256(b''.join(open(os.path.join(out, f), 'rb').read() for f in files)).hexdigest()[:12]
precache = ['./'] + [f for f in files if f not in ('icons/icon-32.png',)]
open(out + '/sw.js', 'w').write(f'''// Offline play: every file the game needs is kept in the browser after the first visit.
// A new version of the site gets a new cache name, so players pick up updates on their next visit.
const CACHE = 'llh-{hsh}';
const FILES = {json.dumps(precache)};
self.addEventListener('install', e => {{ e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())); }});
self.addEventListener('activate', e => {{ e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('llh-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); }});
self.addEventListener('fetch', e => {{
  const r = e.request; if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  // the page itself: try the network first so updates show up, fall back to the saved copy offline
  if (r.mode === 'navigate') {{ e.respondWith(fetch(r).then(res => {{ const c = res.clone(); caches.open(CACHE).then(k => k.put('./', c)); return res; }}).catch(() => caches.match('./'))); return; }}
  e.respondWith(caches.match(r, {{ ignoreSearch: true }}).then(hit => hit || fetch(r)));
}});
''')
open(out + '/.nojekyll', 'w').write('')
print('site', out, 'cache', hsh, len(files), 'files')
