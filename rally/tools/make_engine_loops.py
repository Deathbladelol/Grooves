# Cut the engine sound bank from the owner's engine recording (their own video, used with their permission).
# usage: ffmpeg -i clip.mp4 -vn -ac 1 -ar 44100 full.wav && python3 make_engine_loops.py full.wav ../assets
# Each band is one stretch of the clip, resampled so the engine turns at a constant speed all through it and cut
# to a whole number of engine cycles. The game (audio.cpp) picks bands by engine speed, plays them at the matching
# pitch and hops between cycles so no loop is ever heard repeating. Levels between the bands are the recording's own.
import sys, wave, numpy as np
src, outdir = sys.argv[1], sys.argv[2]
w = wave.open(src); sr = w.getframerate()
x = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float64) / 32768.0
OUT = 32000

def comb(t, guess, spread, N=6144):
    """engine speed at time t: the rpm near `guess` whose crank orders carry the most energy"""
    i = int(t * sr); seg = x[i - N // 2:i + N // 2] * np.hanning(N)
    sp = np.log(np.abs(np.fft.rfft(seg, 8 * N)) + 1e-3); f = np.fft.rfftfreq(8 * N, 1 / sr)
    c = guess * np.linspace(1 - spread, 1 + spread, 241); e = np.zeros(len(c))
    for o, k in ((1.5, .5), (2, .9), (2.5, .5), (3, .9), (4, 1.6), (5, .6), (6, .7), (8, .7)): e += k * np.interp(c / 60 * o, f, sp)
    for o in (1.75, 2.25, 2.75, 3.5, 4.5): e -= .5 * np.interp(c / 60 * o, f, sp)
    return c[e.argmax()]

def band(name, t0, t1, r0, r1, native, spread=0.05):
    tt = np.arange(t0 - 0.05, t1 + 0.06, 0.02)
    rp = np.array([comb(t, np.interp(t, [t0, t1], [r0, r1]), spread) for t in tt])
    rp = np.array([np.median(rp[max(0, j - 4):j + 5]) for j in range(len(rp))])
    rp = np.convolve(np.pad(rp, 4, mode='edge'), np.ones(9) / 9, 'valid')
    tin = np.arange(int(t0 * sr), int(t1 * sr)) / sr
    ph = np.cumsum(np.interp(tin, tt, rp)) / 120 / sr          # engine cycles (two turns of the crank)
    per = int(round(OUT * 120 / native)); n = int(ph[-1] - ph[0]) - 1
    pos = np.interp(ph[0] + np.arange(n * per) / per, ph, tin) * sr
    i0 = np.clip(np.floor(pos).astype(int), 1, len(x) - 3); fr = pos - np.floor(pos)
    p0, p1, p2, p3 = x[i0 - 1], x[i0], x[i0 + 1], x[i0 + 2]
    y = p1 + 0.5 * fr * (p2 - p0 + fr * (2 * p0 - 5 * p1 + 4 * p2 - p3 + fr * (3 * (p1 - p2) + p3 - p0)))
    print(f"{name}: {t0}-{t1}s, {rp[0]:.0f}..{rp[-1]:.0f} rpm -> {120 * OUT / per:.1f}, {n} cycles of {per}, rms {np.sqrt((y**2).mean()):.3f}", file=sys.stderr)
    save(f"{outdir}/{name}.wav", y)

def save(path, y):
    w = wave.open(path, 'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(OUT)
    w.writeframes((np.clip(y, -1, 1) * 32767).astype(np.int16).tobytes()); w.close()

band("engine_1", 3.6, 11.4, 1624, 1624, 1624, 0.02)    # outside, exhaust, steady
band("engine_2", 14.42, 15.0, 2380, 2560, 2480, 0.06)  # onboard: revving up
band("engine_3", 15.15, 16.05, 3700, 4050, 3800, 0.10)
band("engine_4", 25.35, 28.3, 4690, 5290, 4950, 0.03)  # a full-throttle pull through one gear
band("engine_5", 28.3, 32.55, 5290, 6000, 5600, 0.03)
# the start-up: starter, first bark, settling to idle
i0, i1 = int(1.15 * sr), int(3.9 * sr); y = x[i0:i1].copy()
y = np.interp(np.arange(0, len(y), sr / OUT), np.arange(len(y)), y)
y[:320] *= np.linspace(0, 1, 320); y[-16000:] *= np.linspace(1, 0, 16000)
save(f"{outdir}/engine_start.wav", y)
