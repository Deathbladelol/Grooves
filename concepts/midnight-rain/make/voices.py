"""Records every line of script.py and writes voices/: one mp3 per part of the story, one for the street, and index.js with where each line
is, how long it is and how the mouth moves.
  python voices.py record WORK [voice...]   speak the lines (Kokoro 82M, Apache 2.0) into WORK/*.wav and *.json. Lines that are there stay
  python voices.py check WORK [i/n]         listen to every line with a speech recogniser and print the ones it hears differently
  python voices.py pack WORK [OUT]            turn them into voices/
  python voices.py trailer WORK             speak the lines of the trailer and write trailer/voices.js: when each is said, and the mouth
  python voices.py tones WORK               stand-in hums of the right length, to test the game without a voice model
Needs: kokoro, misaki, torch, soundfile, scipy; faster-whisper for check; ffmpeg for pack. KOKORO can name a folder with the model and voices/*.pt,
WHISPER one with a faster-whisper model."""
import sys, os, json, re, hashlib, subprocess
import numpy as np
from script import clips, trailer, CAST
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
def name(c): return c['voice'] + '_' + hashlib.sha1(json.dumps([c['voice'], c['say'], c['pace'], c['pitch'], CAST[c['voice']], c['loud']], ensure_ascii=False).encode()).hexdigest()[:12]
def shelf(a, f, db, q):
    """more or less of the sounds around f"""
    from scipy.signal import lfilter; w = 2 * np.pi * f / RATE; A = 10 ** (db / 40); s = np.sin(w) / 2 / q; c = np.cos(w); return lfilter([1 + s * A, -2 * c, 1 - s * A], [1 + s / A, -2 * c, 1 - s / A], a)
def hush(a, tr):
    """the model likes to end a shout on an s that is not in the words ("run" becomes "runs"). Takes such a hiss out wherever a pause follows a sound without one"""
    a = a.copy(); h = 240; n = len(a) // h; W = np.hanning(480); hi = np.zeros(n); r = np.zeros(n); f = np.fft.rfftfreq(480, 1 / RATE) > 3500
    for i in range(n - 1): c = a[i * h:i * h + 480]; p = np.abs(np.fft.rfft(c * W)) ** 2; hi[i] = p[f].sum() / (p.sum() + 1e-9); r[i] = np.sqrt((c ** 2).mean())
    cut = 0; real = [(p, x, y) for p, x, y in tr if p in OPEN]
    for i, (p, x, y) in enumerate(real):
        nx = real[i + 1] if i + 1 < len(real) else None; said = ''.join(q for q, u, v in tr if u >= y - 1e-6 and (not nx or u < nx[1] - 1e-6))
        if p in 'szʃʒʧʤfvθðtkpdɡbh' or not re.search('[!?.,…]', said): continue
        # from the last clear bit of voice to the next word
        A = max(0, int((x - .10) * 100)); B = min(n, int((nx[1] - .03) * 100) if nx else n); v = [k for k in range(A, B) if hi[k] < .35 and r[k] > .02]
        if not v: continue
        k = v[-1] + 1; z = [q for q in range(k, B) if hi[q] > .6 and r[q] > .008]
        if len(z) < 2: continue
        s = k * h; e = B * h; m = min(e - s, 480); a[s:s + m] *= np.linspace(1, 0, m) ** 2; a[s + m:e] = 0; cut += 1
        if nx: m = min(120, len(a) - e); a[e:e + m] *= np.linspace(0, 1, m)
    return a, cut
def tidy(a, tr, pitch, loud=False):
    """cut the silence off both ends, make the person bigger or smaller, even out the loudness. A shout has less chest and more edge"""
    from scipy.signal import butter, sosfilt, resample_poly
    e = np.abs(a); m = np.convolve(e, np.ones(240) / 240, 'same') > .012 * max(e.max(), .05); i = np.flatnonzero(m); f = max(0, i[0] - int(.03 * RATE)); t = min(len(a), i[-1] + int(.09 * RATE)); a = a[f:t]; tr = [(p, x - f / RATE, y - f / RATE) for p, x, y in tr]
    if abs(pitch - 1) > .004: q = int(round(1000 / pitch)); a = resample_poly(a, q, 1000); k = q / 1000; tr = [(p, x * k, y * k) for p, x, y in tr]
    if loud: a = shelf(shelf(a, 180, -5, .6), 2300, 6, .7)
    a = sosfilt(butter(2, 75, 'highpass', fs=RATE, output='sos'), a); h = int(.02 * RATE); r = np.sqrt(np.convolve(a ** 2, np.ones(h * 2) / h / 2, 'same')); L = np.sqrt(np.mean(r[r > .15 * r.max()] ** 2)); g = np.clip((r / L + 1e-3) ** -.28, .6, 1.7); g = np.convolve(g, np.ones(h) / h, 'same'); a = a * g; a *= .16 / np.sqrt(np.mean(a[r > .15 * r.max()] ** 2)); a = np.where(np.abs(a) > .6, np.sign(a) * (.6 + .32 * np.tanh((np.abs(a) - .6) / .32)), a)
    n = int(.006 * RATE); a[:n] *= np.linspace(0, 1, n); n = int(.05 * RATE); a[-n:] *= np.linspace(1, 0, n); return a.astype('float32'), tr
def save(W, c, a, tr, pitch):
    import soundfile as sf; a, tr = tidy(a, tr, pitch, c['loud']); sf.write(f'{W}/{name(c)}.wav', a, RATE); json.dump(dict(secs=len(a) / RATE, lips=lips(tr, a, len(a) / RATE), said=''.join(p for p, _, _ in tr), text=c['say']), open(f'{W}/{name(c)}.json', 'w'), ensure_ascii=False)
def record(W, only):
    import torch; from kokoro import KModel, KPipeline; torch.set_num_threads(int(os.environ.get('THREADS', 4))); K = os.environ.get('KOKORO'); M = (KModel(repo_id='hexgrad/Kokoro-82M', config=K + '/config.json', model=K + '/kokoro-v1_0.pth') if K else KModel(repo_id='hexgrad/Kokoro-82M')).eval(); P = {k: KPipeline(lang_code=k, repo_id='hexgrad/Kokoro-82M', model=False) for k in 'ab'}; n = 0
    for c in clips():
        v = CAST[c['voice']]; pace, pitch = v['speed'] * c['pace'], v['pitch'] * c['pitch']
        if only and c['voice'] not in only or os.path.exists(f'{W}/{name(c)}.json'): continue
        p = P[v.get('lang', 'a')]; q = P['a']; R = sum(k * q.load_voice(f'{K}/voices/{x}.pt' if K else x) for x, k in v['mix'].items()) / sum(v['mix'].values()); A, tr, at = [], [], 0.
        for r in p(c['say']):
            if not r.phonemes: continue
            # resampling for the size of the person also changes the pace, so take that out first
            with torch.no_grad(): o = M(r.phonemes, R[len(r.phonemes) - 1], pace / pitch, return_output=True)
            # the model's own clock runs three steps of 25 ms behind what is heard
            a = o.audio.numpy(); d = o.pred_dur.numpy().astype(float); d *= len(a) / RATE / d.sum(); t = at + np.concatenate([[0], np.cumsum(d)]) - .075; tr += [(x, t[i + 1], t[i + 2]) for i, x in enumerate(r.phonemes)]; A.append(a); at += len(a) / RATE
        a, cut = hush(np.concatenate(A), tr); save(W, c, a, tr, pitch); n += 1; print(n, f'(took out {cut} hiss)' if cut else '', c['voice'], c['text'][:60], flush=True)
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
def film(W):
    global clips; clips = trailer; record(W, set()); out = {}
    for c in clips(): j = json.load(open(f'{W}/{name(c)}.json')); out.setdefault(c['shot'], []).append(dict(at=c['at'], secs=round(j['secs'], 2), who=c['voice'], text=c['text'], lips=j['lips'])); print(c['shot'], c['at'], round(j['secs'], 2), round(c['at'] + j['secs'], 2), f'{W}/{name(c)}.wav', c['text'])
    open(HERE + '/../trailer/voices.js', 'w').write('// Written by make/voices.py. What is said in each shot: seconds into it, how long, who, the words, and the mouth (20 letters a second)\nexport const SAID = ' + json.dumps(out, ensure_ascii=False, indent=1) + ';\n')
def words(s):
    N = {'24': 'twenty four', '2000': 'two thousand', '250000': 'two hundred and fifty thousand', '250': 'two hundred and fifty', '000': 'thousand', '3': 'three', '1': 'one', '2': 'two', '10': 'ten', '8': 'eight', 'mr': 'mister', 'ok': 'okay', 'gt': 'g t', 'ill': 'i will', 'im': 'i am'}; s = s.lower().replace(',000', '000'); s = re.sub(r"[^a-z0-9' ]", ' ', s).replace("'", ''); return ' '.join(N.get(w, w) for w in s.split()).split()
def check(W, part='0/1'):
    from faster_whisper import WhisperModel; from scipy.signal import resample_poly; import difflib, soundfile as sf; m = WhisperModel(os.environ.get('WHISPER', 'small.en'), device='cpu', compute_type='int8', cpu_threads=int(os.environ.get('THREADS', 4))); i, n = map(int, part.split('/')); bad = 0; seen = set(); F = f'{W}/heard{i}.json'; H = json.load(open(F)) if os.path.exists(F) else {}
    for c in clips():
        k = name(c); f = f'{W}/{k}.wav'
        if int(k[-6:], 16) % n != i or k in seen or not os.path.exists(f): continue
        seen.add(k); t = str(os.path.getmtime(f))
        if H.get(k, [0])[0] != t: a = resample_poly(sf.read(f, dtype='float32')[0], 2, 3); s, _ = m.transcribe(np.r_[np.zeros(4800, 'f4'), a.astype('f4'), np.zeros(8000, 'f4')], beam_size=5, language='en', condition_on_previous_text=False, vad_filter=False); H[k] = [t, ' '.join(x.text.strip() for x in s)]; json.dump(H, open(F, 'w'), ensure_ascii=False)
        a, b = words(c['say']), words(H[k][1]); r = difflib.SequenceMatcher(None, a, b).ratio()
        if r < .999: bad += 1; print(f"{r:.2f} {c['voice']:9} said: {c['say']}\n{'':15} heard: {H[k][1]}", flush=True)
    json.dump(H, open(F, 'w'), ensure_ascii=False); print(len(seen), 'lines heard,', bad, 'differ')
if __name__ == '__main__':
    do, W = sys.argv[1:3]; os.makedirs(W, exist_ok=True); X = sys.argv[3:]
    if do == 'record': record(W, set(X))
    elif do == 'tones': tones(W)
    elif do == 'pack': pack(W, *X[:1])
    elif do == 'trailer': film(W)
    elif do == 'check': check(W, *X[:1])
