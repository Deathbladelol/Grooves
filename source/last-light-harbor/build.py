import re,glob,os
d=os.path.dirname(os.path.abspath(__file__))
src=open(d+'/src/game.src.js').read()
parts=sorted(glob.glob(d+'/src/x_*.js'))
ext='\n'.join('// ---- %s ----\n'%os.path.basename(p)+open(p).read() for p in parts)
assert src.count('//@@EXT')==1
open(d+'/game.js','w').write(src.replace('//@@EXT',ext))
print('built',len(src)+len(ext),[os.path.basename(p) for p in parts])
