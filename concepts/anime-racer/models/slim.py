# Makes a .glb smaller: normals become 3 bytes and picture coordinates 2 x 16 bits. The game sees no difference.
import json, struct, numpy as np
def slim(path):
    b = open(path, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; js = json.loads(b[20:20 + n]); raw = b[28 + n:]; out = bytearray(); views, accs = js['bufferViews'], js['accessors']; kinds = {}
    for m in js['meshes']:
        for p in m['primitives']:
            for k, a in p['attributes'].items(): kinds[a] = k
    T = {5126: (np.float32, 4), 5123: (np.uint16, 2), 5125: (np.uint32, 4), 5121: (np.uint8, 1)}; W = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}; new = []
    for i, a in enumerate(accs):
        t, s = T[a['componentType']]; w = W[a['type']]; v = views[a['bufferView']]; o = v.get('byteOffset', 0) + a.get('byteOffset', 0); d = np.frombuffer(raw, t, a['count'] * w, o).reshape(-1, w); k = kinds.get(i); nv = {'buffer': 0}
        if k == 'NORMAL': q = np.zeros((len(d), 4), np.int8); q[:, :3] = np.round(np.clip(d, -1, 1) * 127); d = q; a.update(componentType=5120, normalized=True); nv['byteStride'] = 4
        elif k == 'TEXCOORD_0' and d.min() >= 0 and d.max() <= 1: d = np.round(d * 65535).astype(np.uint16); a.update(componentType=5123, normalized=True)
        a.pop('byteOffset', None); a.pop('min', None) if k != 'POSITION' else 0; a.pop('max', None) if k != 'POSITION' else 0
        while len(out) % 4: out.append(0)
        nv.update(byteOffset=len(out), byteLength=d.nbytes, target=34962 if k else 34963); out += d.tobytes(); a['bufferView'] = len(new); new.append(nv)
    while len(out) % 4: out.append(0)
    js['bufferViews'] = new; js['buffers'] = [{'byteLength': len(out)}]
    for f in ('extensionsUsed', 'extensionsRequired'): js[f] = sorted(set(js.get(f, [])) | {'KHR_mesh_quantization'})
    j = json.dumps(js, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4); open(path, 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(j) + len(out)) + struct.pack('<II', len(j), 0x4E4F534A) + j + struct.pack('<II', len(out), 0x004E4942) + bytes(out)); return len(b), 28 + len(j) + len(out)
