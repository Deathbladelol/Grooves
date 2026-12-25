import numpy as np, OpenEXR
def load(p):
    K = {(q.name() or '') + '|' + k: v.pixels for q in OpenEXR.File(p).parts for k, v in q.channels.items()}; g = lambda n: next((v for k, v in K.items() if n in k), None); f = lambda v: None if v is None else (v[..., 0] if v.ndim == 3 else v).astype(np.float32)
    return g('Combined')[..., :3].astype(np.float32), f(g('Depth')), f(g('Object Index') if g('Object Index') is not None else g('IndexOB')), K
