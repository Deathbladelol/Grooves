// Copies the game into the app's assets, with three.js and the fonts beside it, so it runs with no connection.
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url)), game = path.join(here, '../..'), out = path.join(here, '../app/src/main/assets/www'), mods = path.join(here, 'node_modules');
fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out, { recursive: true });
const copy = (a, b) => { fs.mkdirSync(path.dirname(path.join(out, b)), { recursive: true }); fs.copyFileSync(a, path.join(out, b)); };
const all = (dir, ok) => { for (const f of fs.readdirSync(path.join(game, dir))) if (ok.test(f)) copy(path.join(game, dir, f), path.posix.join(dir, f)); };
all('.', /^(?!shots\.).*\.js$/); all('sounds', /\.wav$/); all('models', /\.mesh\.glb$|^city\.(glb|palette\.json)$|^map\.glb$|^signs\.png$|^citymap\.webp$/); all('models/textures', /_(livery|glow)\.png$/); all('models/portraits', /\.webp$/);
// three.js: the main file and whatever the game's addon imports reach
const three = path.join(mods, 'three'), seen = new Set(), pull = f => { if (seen.has(f)) return; seen.add(f); copy(path.join(three, f), `lib/three/${f}`); for (const [, q] of fs.readFileSync(path.join(three, f), 'utf8').matchAll(/(?:from|import)\s*['"](\.[^'"]+)['"]/g)) pull(path.posix.join(path.posix.dirname(f), q)); };
pull('build/three.module.js'); for (const f of fs.readdirSync(game)) if (f.endsWith('.js')) for (const [, q] of fs.readFileSync(path.join(game, f), 'utf8').matchAll(/['"]three\/addons\/([^'"]+)['"]/g)) pull(`examples/jsm/${q}`);
// fonts
let css = ''; for (const f of ['dela-gothic-one/400', 'barlow-condensed/600', 'barlow-condensed/600-italic', 'barlow-condensed/800-italic']) { const dir = path.join(mods, '@fontsource', f.split('/')[0]); css += fs.readFileSync(path.join(mods, '@fontsource', f + '.css'), 'utf8').replace(/url\(\.\/files\/([^)]+\.woff2)\)/g, (_, n) => { copy(path.join(dir, 'files', n), `lib/fonts/${n}`); return `url(./${n})`; }).replace(/,\s*url\([^)]*\.woff\)\s*format\(['"]woff['"]\)/g, ''); }
fs.writeFileSync(path.join(out, 'lib/fonts/fonts.css'), css); copy(path.join(here, 'app.js'), 'app.js');
let page = fs.readFileSync(path.join(game, 'play.html'), 'utf8'); const swap = (a, b) => { if (page.split(a).length !== 2) throw Error('not found once: ' + a); page = page.replace(a, () => b); };
swap(/https:\/\/fonts\.googleapis\.com[^"]+/.exec(page)[0], './lib/fonts/fonts.css'); swap('https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js', './lib/three/build/three.module.js'); swap('https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/', './lib/three/examples/jsm/'); swap('<meta charset="utf-8">', '<meta charset="utf-8"><script src="./app.js"></script>');
if (/(src|href)="https?:|"https:\/\/cdn/.test(page)) throw Error('the page still needs the internet'); fs.writeFileSync(path.join(out, 'index.html'), page);
