# Bundles the world, cave and effect sprites into one file for the artifact, which may hold at most 512 files.
#   python3 make_pack.py <game folder>   writes <game folder>/art-pack.js
import sys, os, glob, base64, json
g = sys.argv[1]
P = {os.path.relpath(p, g): 'data:image/png;base64,' + base64.b64encode(open(p, 'rb').read()).decode() for k in ('world', 'cave', 'fx') for p in sorted(glob.glob(f'{g}/sprites/{k}_*.png'))}
open(g + '/art-pack.js', 'w').write('window.ARTPACK=' + json.dumps(P, separators=(',', ':')) + ';\n')
print('packed', len(P), 'sprites', os.path.getsize(g + '/art-pack.js') // 1024, 'KB')
