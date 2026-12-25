// Fetches the pictures and turns the packed sheets into layered textures.
import * as THREE from 'three';
export { THREE };
const T = n => new URL(`./tex/${n}`, import.meta.url).href;
export const load = { n: 0, of: 0, tell: () => { } };
async function image(n) { load.of++; const i = new Image(); i.crossOrigin = 'anonymous'; i.src = T(n); try { await i.decode(); } catch { await new Promise((ok, no) => { if (i.complete && i.naturalWidth) ok(); i.onload = ok; i.onerror = () => no(Error('Could not load ' + n)); }); } load.n++; load.tell(load.n / load.of); return i; }
function pixels(i, w = i.naturalWidth, h = i.naturalHeight) { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(i, 0, 0, w, h); return g.getImageData(0, 0, w, h).data; }
// row 0 of every picture stays row 0 of the texture
export async function flat(n, o = {}) { let src = await image(n), t; if (o.one) { const z = Math.min(o.max || 4096, src.naturalWidth), p = pixels(src, z, z), r = new Uint8Array(z * z); for (let i = 0; i < r.length; i++) r[i] = p[i * 4]; t = new THREE.DataTexture(r, z, z, THREE.RedFormat); t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; } else { if (o.max && src.naturalWidth > o.max) { const c = document.createElement('canvas'), k = o.max / src.naturalWidth; c.width = o.max; c.height = Math.round(src.naturalHeight * k); const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(src, 0, 0, c.width, c.height); src = c; } t = new THREE.Texture(src); } t.flipY = false; t.colorSpace = o.srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.wrapS = t.wrapT = o.repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; t.anisotropy = o.aniso || 1; t.minFilter = o.nomip ? THREE.LinearFilter : THREE.LinearMipmapLinearFilter; t.generateMipmaps = !o.nomip; t.needsUpdate = true; return t; }
// A sheet of cols x rows square pictures becomes one texture with that many layers. extra(i) may fill the fourth channel from a second sheet.
export async function layers(n, cols, rows, o = {}) {
  const [im, ex] = await Promise.all([image(n), o.alpha ? image(o.alpha) : null]), src = im.naturalWidth / cols, z = Math.min(src, o.size || src), W = z * cols, H = z * rows, p = pixels(im, W, H), q = ex && pixels(ex, W, H), ch = o.from || 0, out = new Uint8Array(z * z * 4 * cols * rows); let k = 0;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) for (let y = 0; y < z; y++) { const yy = o.flip === false ? y : z - 1 - y; let a = ((r * z + yy) * W + c * z) * 4; for (let x = 0; x < z; x++, a += 4, k += 4) { out[k] = p[a]; out[k + 1] = p[a + 1]; out[k + 2] = p[a + 2]; out[k + 3] = q ? q[a + ch] : 255; } }
  const t = new THREE.DataArrayTexture(out, z, z, cols * rows); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.colorSpace = o.srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.wrapS = t.wrapT = o.repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = o.aniso || 1; t.needsUpdate = true; return t;
}
export async function grid(n) { const i = await image(n), d = pixels(i); return { w: i.naturalWidth, h: i.naturalHeight, d }; }
export const bytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
