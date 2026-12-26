"""One picture shared by everybody: on the left an eye seen from the front (the iris grey, people.js colours it), on the right the teeth and gums -> ../tex/face.webp"""
import os; import numpy as np; from PIL import Image
D = os.path.dirname(os.path.abspath(__file__)); T = os.environ['HUM'] + '/textures/'
a = np.asarray(Image.open(T + 'eyes_brown.png').convert('RGB')).astype(float); y, x = np.mgrid[0:1024, 0:1024]; near = np.hypot(x - 724, y - 304) < 60; d = near & (a.sum(2) < 24); cx, cy = x[d].mean(), y[d].mean(); R = 290
c = np.asarray(Image.fromarray(a.astype('u1')).crop((int(cx - R), max(0, int(cy - R)), int(cx + R), int(cy + R))).resize((512, 512), Image.LANCZOS)).astype(float); v, u = np.mgrid[0:512, 0:512]; r = np.hypot(u - 255.5, v - 255.5) / 256; k = np.clip((.425 - r) / .03, 0, 1)[..., None]
g = c.max(2, keepdims=True); g = np.clip(g * 1.9, 0, 255); o = c * (1 - k) + g * k
t = np.asarray(Image.open(T + 'teeth_teeth_base.png').convert('RGB').resize((512, 512), Image.LANCZOS)).astype(float); w = t.min(2, keepdims=True) / np.maximum(t.max(2, keepdims=True), 1); w = np.clip((w - .72) / .16, 0, 1); t = np.clip(t * (1 + .28 * w) * (1 - w * np.array([0, .035, .13])), 0, 255)
Image.fromarray(np.concatenate([o, t], 1).astype('u1')).save(D + '/../tex/face.webp', quality=90, method=6); print('pupil at', cx, cy, os.path.getsize(D + '/../tex/face.webp') // 1024, 'KB')
