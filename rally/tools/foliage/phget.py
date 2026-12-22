import json,sys,os,urllib.request
a,res=sys.argv[1:3]
def get(u):
    return urllib.request.urlopen(urllib.request.Request(u,headers={"User-Agent":"asset-fetch/1.0"}),timeout=600)
d=json.load(get(f"https://api.polyhaven.com/files/{a}"))
g=d["gltf"][res]["gltf"]; out=f"ph/{a}"; os.makedirs(out+"/textures",exist_ok=True)
items=[(a+".gltf",g["url"])]+[(k,v["url"]) for k,v in g["include"].items() if 'arm' not in k]
for k,al in (("twig_alpha",0),("twigs_alpha",0),("leaves_alpha",0),("Alpha",0)):
    if k in d: items.append(("textures/alpha.png",d[k][res]["png"]["url"]))
for n,u in items:
    p=os.path.join(out,os.path.normpath(n)); assert p.startswith(out)
    with get(u) as r, open(p,"wb") as f:
        while b:=r.read(1<<20): f.write(b)
    print(p,os.path.getsize(p))
