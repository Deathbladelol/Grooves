// ================= faces in the talk window: the person as they really look in the game =================
const FACEW = 26, FACEH = 28, FACES = {}, KID = { minnow: .76 };
OUTFIT.minnow = ['builder', 0, 1];
// head and shoulders from the first frame that looks at you
function faceOf(spr) {
  if (FACES[spr]) return FACES[spr]; if (!V2READY) return null; if (OUTFIT[spr]) tintCast(spr, ...OUTFIT[spr]);
  const s = V2[spr + '_idle'] || OUTFIT[spr] && V2[OUTFIT[spr][0] + '_idle']; if (!s || !s.img || !s.img.width) return null;
  try {
    const c = mk(s.fw, s.fh, g => g.drawImage(s.img, 0, 0, s.fw, s.fh, 0, 0, s.fw, s.fh)), d = c.getContext('2d').getImageData(0, 0, s.fw, s.fh).data; let x0 = s.fw, x1 = 0, y0 = s.fh, y1 = 0;
    for (let y = 0; y < s.fh; y++) for (let x = 0; x < s.fw; x++) if (d[(y * s.fw + x) * 4 + 3] > 60) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    if (x1 < x0) return null; const mid = Math.round((x0 + x1 + 1) / 2), top = y1 - y0 + 1 > FACEH + 4 ? y0 - 2 : y0 - Math.max(2, Math.floor((FACEH - (y1 - y0 + 1)) / 2));
    return FACES[spr] = mk(FACEW, FACEH, g => g.drawImage(c, mid - FACEW / 2, top, FACEW, FACEH, 0, 0, FACEW, FACEH));
  } catch (e) { return null; }
}
function facePic(spr) {
  const c = $('portrait'), f = faceOf(spr); c.width = f ? FACEW : 14; c.height = f ? FACEH : 16; const g = c.getContext('2d'); g.imageSmoothingEnabled = false; if (f) return void g.drawImage(f, 0, 0);
  const s = S[spr]; if (s) g.drawImage(s.img, Math.round((14 - s.o.w) / 2), 16 - s.o.h);
}
const faceOld = () => { const c = $('portrait'); if (c.width !== 14) { c.width = 14; c.height = 16; } };
XT.face = { of: s => !!faceOf(s), size: () => [$('portrait').width, $('portrait').height] };
