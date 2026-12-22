from splat import *
from branches import group,branch
from scipy.ndimage import gaussian_filter
import sys
W,H=2048,1280; SS=3
RGB=np.zeros((H,W,3),np.float32); A=np.zeros((H,W),np.float32)
def shade(im,al,dz,nn,px_m,view,up):
    """self shadowing: needles below the local surface are darker; a little key light from the tip/top"""
    m=al>0; z=np.where(m,dz,0); s=max(px_m*.10,2)
    zb=gaussian_filter(z,s)/np.maximum(gaussian_filter(al,s),1e-3)
    ao=np.clip(.80+(z-zb)*5.0,.28,1.25)
    nz=np.abs(nn@view); l=.72+.28*nz
    return im*(ao*l)[...,None]
def cell(x,y,w,h,p,c,n,right,up,fwd,box,ref,gain=1.25):
    m=np.ones(len(p),bool)
    im,al,dz,nn=splat(p,c,n,right,up,fwd,box,w,h,SS)
    im=shade(im,al,dz,nn,w*SS/(box[1]-box[0]),fwd,up)
    # close pin holes from the point sampling
    C,a=down(im,al,SS); a=np.clip(a*gain,0,1)
    a[:2]=a[-2:]=0; a[:,:2]=0; a[:,-2:]=0
    C=C/ref*.60
    # bleed colour outwards for the mips
    f=np.where(a[...,None]>.02,C,0); w0=(a>.02).astype(np.float32); fill=f.copy(); have=w0.copy()
    for s in (1,2,4,8,16,32,64):
        g=gaussian_filter(w0,s); b=np.stack([gaussian_filter(f[...,k]*w0,s) for k in range(3)],-1)/np.maximum(g,1e-5)[...,None]
        t=(have<.5)&(g>1e-3); fill[t]=b[t]; have[t]=1
    fill[have<.5]=.5
    RGB[y:y+h,x:x+w]=fill; A[y:y+h,x:x+w]=a
    print("cell",x,y,"cover %.2f"%(a>.5).mean(),flush=True)
Y=np.array([0,1,0.]); al="ph/fir_tree_01/textures/alpha.png"
trees=load("fir_tree_01"); g={ti:group(trees[ti][1]) for ti in (0,1)}
tw=trees[0][1]; tp=[q for q in tw if "twig" in q["mat"]][0]
ref=np.median(points(tp,300,alpha=al)[1],0); print("ref",ref)
def fit(p,f,s,v):   # frame: length along f, width centred on s
    L=np.percentile(p@f,99.8)*1.02; a,b=np.percentile(p@s,[.4,99.6]); r=max(abs(a),abs(b))*1.03
    return L,r
meta=[]
x=0
def br(ti,b,side):
    global x
    p,c,n,pb=branch(*g[ti],b,160000); 
    r=np.hypot(pb[:,0],pb[:,2]); base=pb[np.argmin(r)]; p=p-base
    tip=p[np.argsort(-np.hypot(p[:,0],p[:,2]))[:4000]].mean(0); L3=np.linalg.norm(tip)
    f=tip/L3; s=np.cross(Y,f); s/=np.linalg.norm(s); u=np.cross(f,s)
    if side: s,u=u,-s
    ctr=np.median(p[(p@f)>.4*L3]@s)*.5; p=p-s*ctr
    L,r=fit(p,f,s,u); cell(x,0,256,512,p,c,n,s,f,u,(-r,r,0,L),ref); meta.append((ti,b,side,round(r/L,3))); x+=256
for a in ((0,377,0),(0,143,0),(1,180,0),(0,207,0)): br(*a)
for a in ((0,353,1),(1,158,1)): br(*a)
# the treetop, from the side: branches and twigs above 15.2 m
sel=lambda q:q[:,1]>14.6
ps=[points(q,140000,sel,al if "twig" in q["mat"] else None) for q in tw if q["tex"]]
p,c,n=[np.concatenate([q[i] for q in ps]) for i in range(3)]
cx,cz=np.median(p[p[:,1]>18][:,0]),np.median(p[p[:,1]>18][:,2]); p=p-[cx,0,cz]
k=np.hypot(p[:,0],p[:,2])<.18+(p[:,1].max()-p[:,1])*.40+.12*np.sin(p[:,1]*9); p,c,n=p[k],c[k],n[k]
X,Z=np.array([1.,0,0]),np.array([0,0,1.]); top=p[:,1].max()+.05
cell(1536,0,256,512,p,c,n,X,Y,Z,(-1.6,1.6,14.6,top),ref); print("top aspect",3.2/(top-14.6))
# a fern frond seen from above
fe=load("fern_02")[0][1][0]
from branches import comps
k,l=comps(fe); best=None
for i in range(k):
    v=fe["P"][l==i]; 
    if len(v)<30: continue
    d=v-v.mean(0); w=np.linalg.svd(d,full_matrices=False)[2]; L=np.ptp(d@w[0]); 
    if best is None or L*np.ptp(d@w[1])>best[0]: best=(L*np.ptp(d@w[1]),i,w,v.mean(0))
_,i,w,m=best; f,s,u=w; print("fern",[np.ptp((fe["P"][l==i]-m)@q) for q in w])
F=dict(fe,I=fe["I"][l[fe["I"][:,0]]==i]); p,c,n=points(F,6000000,alpha="ph/fern_02/textures/alpha.png"); rf=np.median(c,0); p=p-m
a,b=(p@f).min(),(p@f).max(); q=p@s
if np.ptp(q[(p@f)<a+.2*(b-a)])>np.ptp(q[(p@f)>b-.2*(b-a)]): pass   # wide end is the base already
else: f=-f; a,b=-b,-a
r=np.abs(q).max()*1.03; cell(1792,0,256,512,p,c,n,s,f,u,(-r,r,a,b),rf)
# broad leaves: bunches from the crown, seen from outside
(_,bt),=load("tree_small_02"); la="ph/tree_small_02/textures/alpha.png"
lv=[q for q in bt if "leaves" in q["mat"]][0]; bk=[q for q in bt if "branch" in q["mat"]][0]
LP=lv["P"][lv["I"]].mean(1); mid=LP.mean(0); rng=np.random.default_rng(5)
from scipy.spatial import cKDTree
S=LP[rng.integers(0,len(LP),30000)]; tr=cKDTree(S); cnt=np.array([len(t) for t in tr.query_ball_point(S[:3000],.42)])
o=np.argsort(-cnt); c1=S[o[0]]; c2=next(S[i] for i in o if np.linalg.norm(S[i]-c1)>1.0)
rl=np.median(points(lv,3000,alpha=la)[1],0)
for i,ctr in enumerate((c1,c2)):
    f=ctr-mid; f[1]+=.4; f/=np.linalg.norm(f); s=np.cross(Y,f); s/=np.linalg.norm(s); u=np.cross(f,s); R=.62
    def inb(q,ctr=ctr): 
        d=q-ctr; r2=np.linalg.norm(d-np.outer(d@f,f),axis=1); a=np.arctan2(d@u,d@s)
        h=np.floor(q/.07).astype(np.int64)@np.array([73856093,19349663,83492791]); h=((h^(h>>13))*1274126177&0xffff)/65535.
        return (r2<R*(.50+.34*h+.07*np.sin(a*3+i*2)+.05*np.sin(a*7+1)))&(np.abs(d@f)<.6)
    ps=[points(lv,900000,inb,la),points(bk,300000,inb)]
    p,c,n=[np.concatenate([q[k] for q in ps]) for k in range(3)]
    cell(512*i,512,512,512,p-ctr,c,n,s,u,f,(-R,R,-R,R),rl)
# turf: scanned grass clumps planted side by side, 0.9 m wide, seen from the front
G=[]
for nm in ("grass_medium_01","grass_medium_02"):
    for name,pr in load(nm): G.append((name.replace("grass_medium_","").replace("_LOD0",""),pr[0],f"ph/{nm}/textures/alpha.png"))
def turf(slot,kinds,num,hmax,seed):
    r=np.random.default_rng(seed); P,C,N=[],[],[]
    for i in range(num):
        k=kinds[r.integers(len(kinds))]; name,pr,am=next(q for q in G if q[0]==k)
        p,c,n=points(pr,6e5,alpha=am,rng=r); c=c/np.median(c,0)*(.8+.4*r.random())
        t=r.random()*6.283; sc=1.35+.8*r.random(); x=(i+.5)/num*.72-.36+.05*r.normal(); z=.12*r.normal()
        R=np.array([[np.cos(t),0,np.sin(t)],[0,1,0],[-np.sin(t),0,np.cos(t)]])
        q=p@R.T*sc; q[:,1]*=1-.35*(abs(x)/.4)**2; P.append(q+[x,0,z]); C.append(c); N.append(n@R.T)
    p,c,n=map(np.concatenate,(P,C,N)); c=c*(.35+.65*np.clip(p[:,1:2]/(.35*hmax),0,1))
    cell(512*slot,1024,512,256,p,c,n,np.array([1.,0,0]),Y,np.array([0,0,1.]),(-.46,.46,.008,hmax),np.ones(3),3.2)
turf(0,["01_large_b","01_large_a","01_large_c","01_mid_a","02_d"],30,.40,1)
turf(1,["01_large_a","01_mid_c","01_mid_a","02_d","02_e"],34,.40,2)
turf(2,["01_large_b","01_mid_b","01_tall_a","01_tall_b","02_e","02_d","01_mid_a"],34,.50,3)
turf(3,["02_c","02_d","02_e","02_e","02_d","02_b"],40,.54,4)
np.savez("atlas.npz",rgb=RGB,a=A); print(meta)
srgb=lambda v:np.clip(v,0,1)**(1/2.2)
Image.fromarray((srgb(RGB)*255).astype(np.uint8)).save("foliage.jpg",quality=90,subsampling=0)
Image.fromarray((A*255).astype(np.uint8)).save("foliage_h.jpg",quality=90)
Image.fromarray((srgb(np.array([.10,.17,.07])*RGB/.5*A[...,None]+.5*(1-A[...,None]))*255).astype(np.uint8)).save("atlas_prev.png")
