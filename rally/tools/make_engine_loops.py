# Cut pitch-flattened, seamlessly looping engine samples from the engine recording.
# usage: ffmpeg -i clip.mp4 -vn -ac 1 -ar 44100 full.wav && python3 make_engine_loops.py full.wav ../assets
# The time ranges below match the supplied clip: 3.2-11.6 s outside exhaust at a steady ~107 Hz firing
# frequency, 25.1-32.6 s onboard pull with the 4th order rising ~316 -> 396 Hz. The game plays the loops
# at nativeRpm = firing frequency * 15 (V8: four firings per crank revolution).
import sys, wave, numpy as np
src, outdir = sys.argv[1], sys.argv[2]
w = wave.open(src); sr = w.getframerate()
x = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float64) / 32768.0

def track(t0, t1, lo, hi, hop=441, win=4096):
    """Per-hop frequency of the strongest spectral peak in [lo,hi] (parabolic interpolation)."""
    times, freqs = [], []
    a, b = int(t0 * sr), int(t1 * sr)
    for i in range(a - win // 2, b + win // 2, hop):
        seg = x[max(i, 0):max(i, 0) + win]
        if len(seg) < win: seg = np.pad(seg, (0, win - len(seg)))
        sp = np.abs(np.fft.rfft(seg * np.hanning(win), 4 * win))
        f = np.fft.rfftfreq(4 * win, 1 / sr)
        m = (f >= lo) & (f <= hi); idx = np.where(m)[0]
        k = idx[np.argmax(sp[idx])]
        y0, y1, y2 = np.log(sp[k - 1] + 1e-12), np.log(sp[k] + 1e-12), np.log(sp[k + 1] + 1e-12)
        d = 0.5 * (y0 - y2) / (y0 - 2 * y1 + y2 + 1e-12)
        times.append((i + win / 2) / sr); freqs.append(f[k] + d * (f[1] - f[0]))
    freqs = np.array(freqs)
    # median smoothing against octave slips
    sm = np.array([np.median(freqs[max(0, j - 7):j + 8]) for j in range(len(freqs))])
    return np.array(times), sm

def flatten(t0, t1, lo, hi, fref, out_sr):
    tt, ff = track(t0, t1, lo, hi)
    # phase (in cycles of the tracked partial) as a function of input time
    tin = np.arange(int(t0 * sr), int(t1 * sr)) / sr
    f_in = np.interp(tin, tt, ff)
    phase = np.cumsum(f_in) / sr
    total = phase[-1]
    n_out = int(total / fref * out_sr)
    want = np.arange(n_out) * fref / out_sr
    pos = np.interp(want, phase, tin) * sr
    i0 = np.floor(pos).astype(int); fr = pos - i0
    i0 = np.clip(i0, 1, len(x) - 3)
    # cubic (Catmull-Rom) interpolation
    p0, p1, p2, p3 = x[i0 - 1], x[i0], x[i0 + 1], x[i0 + 2]
    y = p1 + 0.5 * fr * (p2 - p0 + fr * (2 * p0 - 5 * p1 + 4 * p2 - p3 + fr * (3 * (p1 - p2) + p3 - p0)))
    print(f"  {t0}-{t1}s tracked {ff.min():.1f}..{ff.max():.1f} Hz -> {fref} Hz, {n_out / out_sr:.2f}s", file=sys.stderr)
    return y

def make_loop(y, period, out_sr, xfade=0.25):
    # loop length: whole number of engine cycles so the waveform lines up at the seam
    L = len(y) - int(xfade * out_sr)
    L = int(np.floor(L / period) * period)
    n = int(round(int(xfade * out_sr) / period) * period)
    body = y[:L].copy()
    tail = y[L:L + n]
    r = np.linspace(0, 1, n)
    body[:n] = body[:n] * np.sqrt(r) + tail * np.sqrt(1 - r)  # equal-power crossfade of the overrun into the head
    return body

def save(path, y, out_sr):
    w = wave.open(path, 'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(out_sr)
    w.writeframes((np.clip(y, -1, 1) * 32767).astype(np.int16).tobytes()); w.close()

OUT = 32000
# outside exhaust, steady around 107 Hz firing frequency
lo = flatten(3.2, 11.6, 95, 125, 107.5, OUT)
lo_loop = make_loop(lo, 8 * OUT / 107.5, OUT)
# onboard under load: a pull through one gear, 4th order peak ~316 -> 396 Hz
hi = flatten(25.1, 32.6, 290, 420, 355.0, OUT)
hi_loop = make_loop(hi, 8 * OUT / 355.0, OUT)
for name, y in (("engine_low.wav", lo_loop), ("engine_high.wav", hi_loop)):
    save(f"{outdir}/{name}", y / (np.max(np.abs(y)) + 1e-9) * 0.85, OUT)
    print(name, f"{len(y) / OUT:.2f}s", file=sys.stderr)
