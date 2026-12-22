# finds where the head is (and which way it looks) in every frame of every hero sheet: matches the 8 idle heads against each frame.
# writes al_heads.json: sheet -> string, 3 characters a frame (row by row): x, y (from the pivot, +offset) and facing.
import sys, glob, os, json, re
import numpy as np
from PIL import Image
G=sys.argv[1]; D=G+'/sprites/'
meta={}
for m in re.finditer(r"'(hero_[a-z-]+)': \{ file: '[^']+', fw: (\d+), fh: \d+, n: (\d+).*?px: (\d+), py: (\d+)",open(G+'/src/x_ad_v2.js').read()): meta[m[1]]=tuple(map(int,m.groups()[1:]))
def load(k): return np.asarray(Image.open(D+k+'_sheet.png').convert('RGBA')).astype(np.int16)
idle=load('hero_idle'); T=[]; X0,X1,Y0,Y1=13,35,5,21; M=[]
for r in range(8): T.append(idle[r*48+Y0:r*48+Y1,X0:X1]); M.append(T[-1][...,3]>0)
out={}; bad=[]
for k,(fw,n,px,py) in meta.items():
    A=load(k); s=''
    for r in range(8):
        for f in range(n):
            F=np.pad(A[r*fw:r*fw+fw,f*fw:f*fw+fw],((30,30),(30,30),(0,0))); best=None
            def tr(q,X,Y):
                global best
                t=T[q]; m=M[q]
                for dy in Y:
                    for dx in X:
                        y=30+py-38+Y0+dy; x=30+px-24+X0+dx; w=F[y:y+16,x:x+22]
                        d=np.abs(w[...,:3]-t[...,:3]).sum(-1); c=np.where(m,np.where(w[...,3]>0,np.minimum(d,200),200),0).sum()/m.sum()
                        if best is None or c<best[0]: best=(c,dx,dy,q)
            tr(r,range(-14,15,2),range(-12,13,2)); bx,by=best[1:3]
            for q in (range(8) if 'spin' in k else ((r-1)%8,r,(r+1)%8)): tr(q,range(bx-2,bx+3),range(by-2,by+3))
            s+=chr(65+best[1]+16)+chr(65+best[2]+16)+str(best[3])
            if best[0]>45: bad.append((k,r,f,round(best[0]),best[1:]))
    out[k]=s
json.dump(out,open(sys.argv[2],'w')); print(len(out),sum(map(len,out.values()))); print(len(bad)); [print(b) for b in bad[:60]]
