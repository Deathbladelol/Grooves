import re,glob,os
d=os.path.dirname(os.path.abspath(__file__))
src=open(d+'/src/game.src.js').read()
parts=sorted(glob.glob(d+'/src/x_*.js'))
ext='\n'.join('// ---- %s ----\n'%os.path.basename(p)+open(p).read() for p in parts)
assert src.count('//@@EXT')==1
open(d+'/game.js','w').write(src.replace('//@@EXT',ext))
print('built',len(src)+len(ext),[os.path.basename(p) for p in parts])
# every file shares one scope, so a second function with the same name silently replaces the first
import re, collections
dup = [k for k, n in collections.Counter(re.findall(r'^(?:async )?function ([\w$]+)', open(d + '/game.js').read(), re.M)).items() if n > 1]
if dup: raise SystemExit('defined twice: ' + ', '.join(dup))
