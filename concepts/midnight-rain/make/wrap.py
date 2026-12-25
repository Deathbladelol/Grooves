"""Makes the data files importable by the page: data/x.json -> data/x.js, and the sizes of the shops and garages -> data/kits.js"""
import os, glob, json
from placekit import KIT
D = os.path.dirname(os.path.abspath(__file__)) + '/../data/'
json.dump(KIT, open(D + 'kits.json', 'w'), separators=(',', ':'))
for f in glob.glob(D + '*.json'): open(f[:-2], 'w').write('export default ' + open(f).read().strip() + ';\n')
print(sorted(os.path.basename(f) for f in glob.glob(D + '*.js')))
