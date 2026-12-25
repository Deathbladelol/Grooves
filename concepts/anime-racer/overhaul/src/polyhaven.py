# python3 polyhaven.py: fetches the scanned files the street uses (CC0, polyhaven.com) into ./ph
import json,os,sys,urllib.request,concurrent.futures as cf
D=os.path.dirname(os.path.abspath(__file__))+'/ph/'
M={'1k':'exterior_aircon_unit trashbag plastic_crate_01 cardboard_box_01 utility_box_01 water_manhole_cover metal_trash_can concrete_road_barrier_02'}
T='asphalt_02 concrete_wall_008 rectangular_facade_tiles long_white_tiles grey_plaster_02 concrete_pavement concrete_panels painted_metal_shutter square_tiled_wall'.split()
H='qwantani_dusk_2_puresky studio_small_09'.split()
def get(u,p):
    if os.path.exists(p): return
    os.makedirs(os.path.dirname(p),exist_ok=True); r=urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'asset-fetch/1.0'}),timeout=120).read(); open(p+'.part','wb').write(r); os.rename(p+'.part',p)
def files(k): return json.load(urllib.request.urlopen(urllib.request.Request('https://api.polyhaven.com/files/'+k,headers={'User-Agent':'asset-fetch/1.0'}),timeout=60))
J=[]
def model(k,q):
    g=files(k)['gltf'][q]['gltf']; get(g['url'],f'{D}m/{k}/{k}.gltf'); [get(v['url'],f'{D}m/{k}/{n}') for n,v in g['include'].items()]; return k
def tex(k):
    f=files(k); out=[]
    for a in ('Diffuse','nor_gl','Rough','Displacement','AO'):
        if a in f: v=f[a]['2k']['jpg']; get(v['url'],f'{D}t/{k}/{a}.jpg'); out.append(a)
    return k+' '+','.join(out)
def hdr(k): v=files(k)['hdri']['2k']['hdr']; get(v['url'],f'{D}h/{k}.hdr'); return k
with cf.ThreadPoolExecutor(6) as ex:
    F=[ex.submit(model,k,q) for q,l in M.items() for k in l.split()]+[ex.submit(tex,k) for k in T]+[ex.submit(hdr,k) for k in H]
    for f in cf.as_completed(F):
        try: print('ok',f.result(),flush=True)
        except Exception as e: print('ERR',repr(e)[:160],flush=True)
