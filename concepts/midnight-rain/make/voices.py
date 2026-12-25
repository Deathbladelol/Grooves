"""Records every line of script.py and writes voices/: one mp3 per part of the story, one for the street, and index.js with where each line
is, how long it is and how the mouth moves.
  python voices.py record WORK [voice...]   speak the lines (Kokoro 82M, Apache 2.0) into WORK/*.wav and *.json. Lines that are there stay
  python voices.py check WORK               listen to every line with a speech recogniser and print the ones it hears differently
  python voices.py pack WORK [OUT]            turn them into voices/
  python voices.py tones WORK               stand-in hums of the right length, to test the game without a voice model
Needs: kokoro, misaki, torch, soundfile, scipy; faster-whisper for check; ffmpeg for pack."""
import sys, os, json, re, hashlib, subprocess
import numpy as np
from script import clips, CAST
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = HERE + '/../voices/'; RATE = 24000; ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'
# ---------- the mouth: for each sound how far it opens (0 to 1) and from round (-1) to wide (1)
OPEN = dict(zip('ɑaæʌɐɔəɜɛeoɒ', (.95, .95, .85, .75, .7, .8, .45, .5, .62, .5, .6, .9))) | dict(i=.28, ɪ=.38, u=.28, ʊ=.38, ᵊ=.25, A=.55, I=.85, O=.6, Q=.6, W=.85, Y=.7, h=.4, k=.25, ɡ=.25, ŋ=.25, l=.35, ɹ=.28, n=.2, t=.18, d=.18, ɾ=.25, s=.12, z=.12, ʃ=.18, ʒ=.18, ʧ=.18, ʤ=.18, θ=.22, ð=.22, f=.08, v=.08, w=.2, j=.22, p=0., b=0., m=0., ʔ=.2)
WIDE = dict(i=.9, ɪ=.5, e=.6, ɛ=.4, A=.7, æ=.5, I=.4, s=.45, z=.45, t=.2, d=.2, n=.2, j=.6, θ=.15, ð=.15, u=-.95, ʊ=-.7, o=-.8, ɔ=-.55, O=-.8, Q=-.7, W=-.35, Y=-.4, w=-1., ʃ=-.6, ʒ=-.6, ʧ=-.55, ʤ=-.55, ɹ=-.4, ɒ=-.35, ɜ=-.15)
def lips(tr, a, secs):
    """tr: (sound, from, to) in seconds. a: the finished sound. 20 letters a second"""
    n = int(secs * 20) + 2; T = np.arange(n * 4) / 80.; o = np.zeros(len(T)); w = np.zeros(len(T))
    for p, f, t in tr:
        if p in OPEN: i = (T >= f - .012) & (T < t + .012); o[i] = OPEN[p]; w[i] = WIDE.get(p, 0)
    k = np.array([1, 2, 3, 2, 1.]); k /= k.sum(); o = np.convolve(o, k, 'same'); w = np.convolve(w, np.ones(7) / 7, 'same'); h = RATE // 80; e = np.array([np.sqrt(np.mean(a[i * h:(i + 2) * h] ** 2)) if i * h < len(a) else 0 for i in range(len(T))]); e = np.clip(e / (np.percentile(e, 92) + 1e-6), 0, 1.15); o *= np.clip(.25 + e * .8, 0, 1.1)
    o = np.clip(o[::4], 0, 1); w = np.clip(w[::4], -1, 1); return ''.join(ABC[int(round(x * 7)) * 8 + int(round((y + 1) * 3.5))] for x, y in zip(o, w))
def name(c): return c['voice'] + '_' + hashlib.sha1(json.dumps([c['voice'], c['say'], c['pace'], c['pitch'], CAST[c['voice']]], ensure_ascii=False).encode()).hexdigest()[:12]
def tidy(a, tr, pitch):
    """cut the silence off both ends, make the person bigger or smaller, even out the loudness"""
    from scipy.signal import butter, sosfilt, resample_poly
    e = np.abs(a); m = np.convolve(e, np.ones(240) / 240, 'same') > .012 * max(e.max(), .05); i = np.flatnonzero(m); f = max(0, i[0] - int(.03 * RATE)); t = min(len(a), i[-1] + int(.09 * RATE)); a = a[f:t]; tr = [(p, x - f / RATE, y - f / RATE) for p, x, y in tr]
    if abs(pitch - 1) > .004: q = int(round(1000 / pitch)); a = resample_poly(a, q, 1000); k = q / 1000; tr = [(p, x * k, y * k) for p, x, y in tr]
    a = sosfilt(butter(2, 75, 'highpass', fs=RATE, output='sos'), a); h = int(.02 * RATE); r = np.sqrt(np.convolve(a ** 2, np.ones(h * 2) / h / 2, 'same')); L = np.sqrt(np.mean(r[r > .15 * r.max()] ** 2)); g = np.clip((r / L + 1e-3) ** -.28, .6, 1.7); g = np.convolve(g, np.ones(h) / h, 'same'); a = a * g; a *= .16 / np.sqrt(np.mean(a[r > .15 * r.max()] ** 2)); a = np.where(np.abs(a) > .6, np.sign(a) * (.6 + .32 * np.tanh((np.abs(a) - .6) / .32)), a)
    n = int(.006 * RATE); a[:n] *= np.linspace(0, 1, n); n = int(.05 * RATE); a[-n:] *= np.linspace(1, 0, n); return a.astype('float32'), tr
def save(W, c, a, tr, pitch):
    import soundfile as sf; a, tr = tidy(a, tr, pitch); sf.write(f'{W}/{name(c)}.wav', a, RATE); json.dump(dict(secs=len(a) / RATE, lips=lips(tr, a, len(a) / RATE), said=''.join(p for p, _, _ in tr), text=c['say']), open(f'{W}/{name(c)}.json', 'w'), ensure_ascii=False)
def record(W, only):
    import torch; from kokoro import KModel, KPipeline; torch.set_num_threads(int(os.environ.get('THREADS', 4))); M = KModel(repo_id='hexgrad/Kokoro-82M').eval(); P = {k: KPipeline(lang_code=k, repo_id='hexgrad/Kokoro-82M', model=False) for k in 'ab'}; n = 0
    for c in clips():
        v = CAST[c['voice']]; pace, pitch = v['speed'] * c['pace'], v['pitch'] * c['pitch']
        if only and c['voice'] not in only or os.path.exists(f'{W}/{name(c)}.json'): continue
        p = P[v.get('lang', 'a')]; q = P['a']; R = sum(k * q.load_voice(x) for x, k in v['mix'].items()) / sum(v['mix'].values()); A, tr, at = [], [], 0.
        for r in p(c['say']):
            if not r.phonemes: continue
            # resampling for the size of the person also changes the pace, so take that out first
            with torch.no_grad(): o = M(r.phonemes, R[len(r.phonemes) - 1], pace / pitch, return_output=True)
            a = o.audio.numpy(); d = o.pred_dur.numpy().astype(float); d *= len(a) / RATE / d.sum(); t = at + np.concatenate([[0], np.cumsum(d)]); tr += [(x, t[i + 1], t[i + 2]) for i, x in enumerate(r.phonemes)]; A.append(a); at += len(a) / RATE
        save(W, c, np.concatenate(A), tr, pitch); n += 1; print(n, c['voice'], c['text'][:60], flush=True)
def tones(W):
    rng = np.random.default_rng(1)
    for c in clips():
        if os.path.exists(f'{W}/{name(c)}.json'): continue
        L = [x for x in re.sub(r'[^a-z ]', '', c['say'].lower())]; t = .1; tr = []; V = dict(a='æ', e='ɛ', i='i', o='O', u='u', y='i')
        for x in L: d = .11 if x in 'aeiou' else .055; tr.append((V.get(x, x), t, t + d)); t += d
        f0 = 95 + (hash(c['voice']) % 90); T = np.arange(int((t + .15) * RATE)) / RATE; e = np.zeros(len(T))
        for p, a, b in tr: e[int(a * RATE):int(b * RATE)] = OPEN.get(p, 0) + .05 if p != ' ' else 0
        a = sum(np.sin(2 * np.pi * f0 * k * T) / k for k in range(1, 9)) * np.convolve(e, np.ones(400) / 400, 'same') * .2; save(W, c, a, tr, 1)
def pack(W, out=OUT):
    C = clips(); P = {}; lines = {}; cues = {}; miss = 0; secs = 0
    for c in C:
        f = f'{W}/{name(c)}'
        if not os.path.exists(f + '.json'): miss += 1; print('missing', c['key'], c['text']); continue
        j = json.load(open(f + '.json')); mp = f + '.mp3'
        if not os.path.exists(mp) or os.path.getmtime(mp) < os.path.getmtime(f + '.wav'): subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', f + '.wav', '-ac', '1', '-ar', '24000', '-c:a', 'libmp3lame', '-b:a', '56k', '-map_metadata', '-1', '-id3v2_version', '0', mp], check=True)
        b = open(mp, 'rb').read(); B = P.setdefault(c['pack'], bytearray()); e = [c['pack'], len(B), len(b), round(j['secs'], 2), j['lips']]; B += b; secs += j['secs']
        if c['key'][0] == '#': cues.setdefault(c['key'][1:], {}).setdefault(c['voice'], []).append(e)
        else: lines[c['key']] = e
    os.makedirs(out, exist_ok=True)
    for k, b in P.items(): open(f'{out}/{k}.mp3', 'wb').write(b)
    J = lambda x: json.dumps(x, ensure_ascii=False, separators=(',', ':')); open(out + '/index.js', 'w').write('// Written by make/voices.py. A line is: file, where it starts, how many bytes, seconds, and the mouth (20 letters a second)\nexport default {\nlines: {\n' + ',\n'.join(f'{J(k)}:{J(v)}' for k, v in lines.items()) + '},\ncues: {\n' + ',\n'.join(f'{J(k)}:{J(v)}' for k, v in cues.items()) + '}\n};\n')
    print(len(C) - miss, 'lines,', round(secs), 'seconds,', sum(len(b) for b in P.values()) >> 10, 'KB;', miss, 'missing')
def words(s):
    N = {'24': 'twenty four', '2000': 'two thousand', '250000': 'two hundred and fifty thousand', '250': 'two hundred and fifty', '000': 'thousand', '3': 'three', '1': 'one', '2': 'two', '10': 'ten', '8': 'eight', 'mr': 'mister', 'ok': 'okay', 'gt': 'g t', 'ill': 'i will', 'im': 'i am'}; s = s.lower().replace(',000', '000'); s = re.sub(r"[^a-z0-9' ]", ' ', s).replace("'", ''); return ' '.join(N.get(w, w) for w in s.split()).split()
def check(W):
    from faster_whisper import WhisperModel; import difflib; m = WhisperModel(os.environ.get('WHISPER', 'small.en'), device='cpu', compute_type='int8', cpu_threads=4); bad = 0; seen = set(); F = f'{W}/heard.json'; H = json.load(open(F)) if os.path.exists(F) else {}
    for c in clips():
        k = name(c); f = f'{W}/{k}.wav'
        if k in seen or not os.path.exists(f): continue
        seen.add(k); t = str(os.path.getmtime(f))
        if H.get(k, [0])[0] != t: s, _ = m.transcribe(f, beam_size=5, language='en', condition_on_previous_text=False, vad_filter=False); H[k] = [t, ' '.join(x.text.strip() for x in s)]
        a, b = words(c['say']), words(H[k][1]); r = difflib.SequenceMatcher(None, a, b).ratio()
        if r < .999: bad += 1; print(f"{r:.2f} {c['voice']:9} said: {c['say']}\n{'':15} heard: {H[k][1]}", flush=True)
    json.dump(H, open(F, 'w'), ensure_ascii=False); print(len(seen), 'lines heard,', bad, 'differ')
if __name__ == '__main__':
    do, W = sys.argv[1:3]; os.makedirs(W, exist_ok=True); X = sys.argv[3:]
    if do == 'record': record(W, set(X))
    elif do == 'tones': tones(W)
    elif do == 'pack': pack(W, *X[:1])
    elif do == 'check': check(W)
