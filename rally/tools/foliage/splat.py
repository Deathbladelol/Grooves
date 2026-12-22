import json, numpy as np
from PIL import Image
def load(a):
    g=json.load(open(f"ph/{a}/{a}.gltf")); buf=np.memmap(f"ph/{a}/{g['buffers'][0]['uri']}",dtype=np.uint8,mode="r")
    T={5126:np.float32,5125:np.uint32,5123:np.uint16}; C={"SCALAR":1,"VEC2":2,"VEC3":3,"VEC4":4}
    def acc(i):
        A=g["accessors"][i]; V=g["bufferViews"][A["bufferView"]]; o=V.get("byteOffset",0)+A.get("byteOffset",0)
        c=C[A["type"]]; t=T[A["componentType"]]; n=A["count"]*c*np.dtype(t).itemsize
        assert V.get("byteStride",0) in (0,c*np.dtype(t).itemsize)
        return np.frombuffer(buf[o:o+n].tobytes(),t).reshape(-1,c)
    out=[]
    for n in g["nodes"]:
        if "mesh" not in n: continue
        prims=[]
        for p in g["meshes"][n["mesh"]]["primitives"]:
            if "TEXCOORD_0" not in p["attributes"]: continue
            m=g["materials"][p["material"]]; at=p["attributes"]
            ti=m["pbrMetallicRoughness"].get("baseColorTexture",{}).get("index")
            tex=g["images"][g["textures"][ti]["source"]]["uri"] if ti is not None else None
            prims.append(dict(mat=m["name"],tex=f"ph/{a}/{tex}" if tex else None,P=acc(at["POSITION"]),N=acc(at["NORMAL"]),U=acc(at["TEXCOORD_0"]),I=acc(p["indices"]).reshape(-1,3).astype(np.int64)))
        out.append((n["name"],prims))
    return out
_tex={}
def tex(p,alpha=None):
    if (p,alpha) not in _tex:
        c=np.asarray(Image.open(p).convert("RGB")).astype(np.float32)/255
        a=np.ones(c.shape[:2],np.float32)
        if alpha:
            im=Image.open(alpha); im=im.convert("I") if im.mode.startswith("I") else im.convert("L")
            a=np.asarray(im).astype(np.float32); a/=max(a.max(),1)
        _tex[(p,alpha)]=(c**2.2,a)
    return _tex[(p,alpha)]
def points(prim,dens,sel=None,alpha=None,rng=np.random.default_rng(1)):
    """sample surface points: dens per m^2 (at least 1 a triangle)"""
    P,U,N,I=prim["P"],prim["U"],prim["N"],prim["I"]
    if sel is not None: I=I[sel(P[I].mean(1))]
    if len(I)==0: return np.zeros((0,3)),np.zeros((0,3)),np.zeros((0,3))
    a,b,c=P[I[:,0]],P[I[:,1]],P[I[:,2]]
    ar=np.linalg.norm(np.cross(b-a,c-a),axis=1)*.5
    k=np.minimum(np.ceil(ar*dens).astype(int),4000); idx=np.repeat(np.arange(len(I)),k)
    r=rng.random((len(idx),2)).astype(np.float32); f=r.sum(1)>1; r[f]=1-r[f]
    w=np.stack([1-r.sum(1),r[:,0],r[:,1]],1)
    J=I[idx]; mix=lambda A:(A[J]*w[...,None]).sum(1)
    p,uv,n=mix(P),mix(U),mix(N); C,A=tex(prim["tex"],alpha); h,wd=A.shape
    x=(np.mod(uv[:,0],1)*wd).astype(int)%wd; y=(np.mod(uv[:,1],1)*h).astype(int)%h
    ok=A[y,x]>.4
    return p[ok],C[y[ok],x[ok]],n[ok]
def splat(p,col,n,right,up,fwd,box,W,H,ss=3,light=None):
    """orthographic: box=(x0,x1,y0,y1) in right/up; fwd points to the viewer. returns rgb linear, alpha, depth"""
    x=(p@right-box[0])/(box[1]-box[0])*W*ss; y=(box[3]-p@up)/(box[3]-box[2])*H*ss; z=p@fwd
    ok=(x>=0)&(x<W*ss)&(y>=0)&(y<H*ss); x,y,z,col,n=x[ok].astype(int),y[ok].astype(int),z[ok],col[ok],n[ok]
    o=np.argsort(z,kind="stable"); k=(y*W*ss+x)[o]
    im=np.zeros((H*ss*W*ss,3),np.float32); al=np.zeros(H*ss*W*ss,np.float32); dz=np.full(H*ss*W*ss,-1e9,np.float32); nn=np.zeros_like(im)
    im[k]=col[o]; al[k]=1; dz[k]=z[o]; nn[k]=n[o]
    return im.reshape(H*ss,W*ss,3),al.reshape(H*ss,W*ss),dz.reshape(H*ss,W*ss),nn.reshape(H*ss,W*ss,3)
def down(im,al,ss):
    H,W=al.shape[0]//ss,al.shape[1]//ss
    a=al.reshape(H,ss,W,ss).mean((1,3)); c=(im*al[...,None]).reshape(H,ss,W,ss,3).sum((1,3))/np.maximum(a*ss*ss,1e-6)[...,None]
    return c,a
def show(c,a,bg=.55):
    return Image.fromarray((np.clip((c*a[...,None]+bg*(1-a[...,None])),0,1)**(1/2.2)*255).astype(np.uint8))
