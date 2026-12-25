"""Makes the data files importable by the page: data/x.json -> data/x.js"""
import os, glob
D = os.path.dirname(os.path.abspath(__file__)) + '/../data/'
for f in glob.glob(D + '*.json'): open(f[:-2], 'w').write('export default ' + open(f).read().strip() + ';\n')
print([os.path.basename(f) for f in glob.glob(D + '*.js')])
