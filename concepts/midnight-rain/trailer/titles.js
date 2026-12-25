// What is written over the picture: [first bar, last bar, kind, text, small text]. Kinds: place, say (subtitles), word (one per part of the game), stars, logo.
import { CUT } from './shots.js';
const at = {}; let b = 0; for (const [k, n] of CUT) { at[k] = b; b += n; }
export const TITLES = [
  [.45, 2.85, 'place', 'Kurohama', 'Twenty to twelve'],
  [at.walk + .35, at.walk + 1.9, 'say', 'Three years. Same rain.', 'Kaz'],
  [at.boss + .1, at.boss + 1.95, 'say', 'Mr Crowe can wait until Friday. The building cannot.', 'Collector'],
  [at.mika + .1, at.mika + 1.2, 'say', 'Crowe bought the loan on this place while you were away.', 'Mika'],
  [at.mika + 1.28, at.mika + 1.96, 'say', 'Do something about it.', 'Mika'],
  [at.ox + .08, at.ox + .95, 'say', 'Buy a vest first. I mean it.', 'Ox'],
  [at.take + .1, at.take + 1.9, 'word', 'Take it'], [at.keep + .06, at.keep + .94, 'word', 'Keep it'], [at.build + .06, at.build + 1.9, 'word', 'Build it'], [at.race + .1, at.race + 1.9, 'word', 'Race it'],
  [at.arms + .06, at.arms + .94, 'word', 'Arm up'], [at.till + .06, at.drill + .9, 'word', 'Rob it'], [at.stars, at.stars + 1, 'stars'],
  [at.block + .1, at.block + .62, 'word', 'Outrun them'], [at.front + .06, at.fight + .9, 'word', 'Fight back'], [at.hide + .06, at.fresh + .9, 'word', 'Lose them'],
  [at.face + .1, at.face + 1.42, 'say', 'You have the money. What else is there?', 'Crowe'], [at.kaz + .22, at.kaz + 1.2, 'say', 'Three years.', 'Kaz'],
  [at.logo + .12, at.logo + 4, 'logo', 'Midnight Rain', 'Play it in your browser or on Android']];
// the page that draws one title on a clear 1920 by 1080 sheet
export const sheet = ([, , kind, a, b], n = 5) => ({
  place: `<div style="position:absolute;left:112px;bottom:190px"><div class="os" style="font-size:92px;letter-spacing:.10em;text-transform:uppercase;line-height:1.05">${a}</div><div class="ba" style="font-size:42px;letter-spacing:.06em;color:#ffcf8a;margin-top:8px">${b}</div></div>`,
  say: `<div style="position:absolute;left:0;right:0;bottom:20px;text-align:center"><div class="ba" style="font-size:27px;letter-spacing:.14em;text-transform:uppercase;color:#ffb45e;margin-bottom:4px">${b}</div><div class="ba" style="font-size:50px;font-weight:600">${a}</div></div>`,
  word: `<div class="os" style="position:absolute;left:104px;bottom:170px;font-size:148px;letter-spacing:.02em;text-transform:uppercase;line-height:1">${a}<div style="height:9px;width:132px;background:#ff8a1f;margin-top:22px"></div></div>`,
  stars: `<div style="position:absolute;left:0;right:0;top:130px;height:380px;display:flex;align-items:center;justify-content:center;gap:34px">${[0, 1, 2, 3, 4].map(i => `<svg width="150" height="150" viewBox="-10 -10 20 20" style="opacity:${i < n ? 1 : .20};transform:scale(${i === n - 1 ? 1.22 : 1})"><path d="${[...Array(10)].map((_, j) => { const r = j % 2 ? 4 : 9.4, q = j * Math.PI / 5; return (j ? 'L' : 'M') + (Math.sin(q) * r).toFixed(2) + ' ' + (-Math.cos(q) * r).toFixed(2); }).join('')}Z" fill="${i < n ? '#ffc62e' : '#ffffff'}" stroke="#1a1206" stroke-width=".7" stroke-linejoin="round"/></svg>`).join('')}</div>`,
  logo: `<div style="position:absolute;left:0;right:0;top:318px;text-align:center"><div class="os" style="font-size:206px;letter-spacing:.055em;text-transform:uppercase;line-height:1">${a}</div><div class="ba" style="font-size:52px;letter-spacing:.05em;color:#ffcf8a;margin-top:30px">${b}</div></div>` })[kind];
