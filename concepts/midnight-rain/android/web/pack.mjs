// Copies the game into the app's assets, with three.js and the fonts beside it, so it runs with no connection.
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url)), game = path.join(here, '../..'), out = path.join(here, '../app/src/main/assets/www'), mods = path.join(here, 'node_modules');
fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out, { recursive: true });
const copy = (a, b) => { fs.mkdirSync(path.dirname(path.join(out, b)), { recursive: true }); fs.copyFileSync(a, path.join(out, b)); };
const all = (dir, ok) => { for (const f of fs.readdirSync(path.join(game, dir))) if (ok.test(f)) copy(path.join(game, dir, f), path.posix.join(dir, f)); };
all('.', /\.(js|css)$/); all('data', /\.js$/); all('tex', /\.(webp|png)$/); all('sounds', /\.wav$/); all('voices', /\.(js|mp3)$/);
// three.js: the main file and whatever it reaches
const three = path.join(mods, 'three'), seen = new Set(), pull = f => { if (seen.has(f)) return; seen.add(f); copy(path.join(three, f), `lib/three/${f}`); for (const [, q] of fs.readFileSync(path.join(three, f), 'utf8').matchAll(/(?:from|import)\s*['"](\.[^'"]+)['"]/g)) pull(path.posix.join(path.posix.dirname(f), q)); }; pull('build/three.module.js');
// fonts
let css = ''; for (const f of ['oswald/500', 'oswald/700', 'barlow-condensed/500', 'barlow-condensed/600']) { const dir = path.join(mods, '@fontsource', f.split('/')[0]); css += fs.readFileSync(path.join(mods, '@fontsource', f + '.css'), 'utf8').replace(/url\(\.\/files\/([^)]+\.woff2)\)/g, (_, n) => { copy(path.join(dir, 'files', n), `lib/fonts/${n}`); return `url(./${n})`; }).replace(/,\s*url\([^)]*\.woff\)\s*format\(['"]woff['"]\)/g, ''); }
fs.writeFileSync(path.join(out, 'lib/fonts/fonts.css'), css); copy(path.join(here, 'app.js'), 'app.js');
let page = fs.readFileSync(path.join(game, 'index.html'), 'utf8'); const swap = (a, b) => { if (page.split(a).length !== 2) throw Error('not found once: ' + a); page = page.replace(a, () => b); };
swap('<link rel="preconnect" href="https://fonts.googleapis.com">', ''); swap(/https:\/\/fonts\.googleapis\.com\/css2[^"]+/.exec(page)[0], './lib/fonts/fonts.css'); swap('https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js', './lib/three/build/three.module.js'); swap('<meta charset="utf-8">', '<meta charset="utf-8"><script src="./app.js"></script>');
if (/(src|href)="https?:|"https:\/\/cdn/.test(page)) throw Error('the page still needs the internet'); fs.writeFileSync(path.join(out, 'index.html'), page);
