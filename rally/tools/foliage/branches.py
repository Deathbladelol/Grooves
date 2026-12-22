from splat import *
from scipy.spatial import cKDTree
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
def comps(prim):
    P=prim["P"]; q,inv=np.unique(np.round(P*2000).astype(np.int64),axis=0,return_inverse=True); inv=inv.ravel(); I=inv[prim["I"]]
    n=len(q); r=np.concatenate([I[:,0],I[:,1]]); c=np.concatenate([I[:,1],I[:,2]])
    k,l=connected_components(coo_matrix((np.ones(len(r)),(r,c)),shape=(n,n)),directed=False); return k,l[inv]
def group(tree):
    d={p["mat"].split("fir_tree_01_")[1][:4]:p for p in tree}
    bark,twig=d["bark"],d["twig"]; k,lab=comps(bark)
    P=bark["P"]; r=np.hypot(P[:,0],P[:,2]); base=np.full(k,9.); np.minimum.at(base,lab,r)
    size=np.bincount(lab,minlength=k); main=base<.35
    # attach the side shoots to the main branch they start on
    parent=np.arange(k); mainpts=np.where(main[lab])[0]; tr=cKDTree(P[mainpts])
    order=np.lexsort((r,lab)); first=order[np.unique(lab[order],return_index=True)[1]]
    for _ in range(1):
        dd,ii=tr.query(P[first]); par=lab[mainpts[ii]]; parent=np.where(main,parent,par)
    lab=parent[lab]
    bt=cKDTree(P); tw=twig["P"][twig["I"][:,0]]; dd,ii=bt.query(tw,workers=4)
    return bark,twig,lab,lab[ii]
def branch(bark,twig,lab,tl,b,dens=90000):
    fb=lab[bark["I"][:,0]]==b; ft=tl==b
    B=dict(bark,I=bark["I"][fb]); T=dict(twig,I=twig["I"][ft])
    pb,cb,nb=points(B,dens); pt,ct,nt=points(T,dens,alpha="ph/fir_tree_01/textures/alpha.png")
    return np.concatenate([pb,pt]),np.concatenate([cb,ct]),np.concatenate([nb,nt]),pb
if __name__=="__main__":
    Y=np.array([0,1,0.]); cells=[]
    for ti in (0,1):
        t=load("fir_tree_01")[ti][1]; bark,twig,lab,tl=group(t)
        ids,cnt=np.unique(tl,return_counts=True); ids=ids[np.argsort(-cnt)][:16]
        print(ti,len(np.unique(lab)),cnt.max())
        for b in ids:
            p,c,n,pb=branch(bark,twig,lab,tl,b,25000)
            r=np.hypot(pb[:,0],pb[:,2]); tip=p[np.argsort(-np.hypot(p[:,0],p[:,2]))[:2000]].mean(0); a=np.arctan2(tip[2],tip[0])
            f=np.array([np.cos(a),0,np.sin(a)]); s=np.array([-f[2],0,f[0]]); base=pb[np.argmin(r)]
            im,al,_,_=splat(p-base,c,n,s,f,Y,(-1.6,1.6,-.2,3.8),130,162,2); A=show(*down(im,al,2))
            im,al,_,_=splat(p-base,c,n,f,Y,s,(-.2,3.8,-1.6,1.6),162,130,2); C=show(*down(im,al,2))
            o=Image.new("RGB",(170,300)); o.paste(A,(18,0)); o.paste(C,(2,166)); 
            from PIL import ImageDraw; ImageDraw.Draw(o).text((2,2),f"{ti}:{b} y{base[1]:.1f}",fill=(255,255,0)); cells.append(o)
    S=Image.new("RGB",(170*11,300*3))
    for i,o in enumerate(cells[:33]): S.paste(o,(170*(i%11),300*(i//11)))
    S.save("branches.png")
