# joins al_body.js and al_heads.json into x_zr_armlook.js (run in this folder)
import json
h=json.load(open('al_heads.json')); s=open('al_body.js').read()
open('../src/x_zr_armlook.js','w').write(s.replace('__HEADS__','{ '+', '.join(f"'{k}': '{v}'".replace(chr(92),chr(92)*2) for k,v in h.items())+' }'))
