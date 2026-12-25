"""Fetches the CC0 scans this game's pictures are made with from Poly Haven into ph/ (not kept in the repository). python3 -I get.py <folder>"""
import json, os, sys, urllib.request, concurrent.futures as cf
D = sys.argv[1].rstrip('/') + '/'
M = 'exterior_aircon_unit utility_box_01 trashbag metal_trash_can plastic_crate_01 cardboard_box_01 water_manhole_cover korean_public_payphone_01 potted_plant_01 potted_plant_02 potted_plant_04 BarberShopChair_01 bar_chair_round_01 wooden_bookshelf_worn sofa_02 modern_ceiling_lamp_01 metal_office_desk wine_bottles_01 book_encyclopedia_set_01 decorative_book_set_01 round_wooden_table_01 dining_chair_02 wooden_stool_01 hanging_industrial_lamp industrial_pipe_lamp modern_wooden_cabinet mid_century_lounge_chair planter_box_01 side_table_01 desk_lamp_arm_01 korean_fire_extinguisher_01 modular_street_seating planter_box_03'.split()
T = 'asphalt_02 asphalt_04 clean_asphalt worn_asphalt concrete_wall_008 rectangular_facade_tiles long_white_tiles grey_plaster_02 concrete_pavement concrete_panels painted_metal_shutter square_tiled_wall brushed_concrete patterned_concrete_pavers dark_brick_wall'.split()
H = 'studio_small_09 qwantani_dusk_2_puresky'.split()
def get(u, p):
    if os.path.exists(p): return
    os.makedirs(os.path.dirname(p), exist_ok=True); r = urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'asset-fetch/1.0'}), timeout=120).read(); open(p + '.part', 'wb').write(r); os.rename(p + '.part', p)
def files(k): return json.load(urllib.request.urlopen(urllib.request.Request('https://api.polyhaven.com/files/' + k, headers={'User-Agent': 'asset-fetch/1.0'}), timeout=60))
def model(k): g = files(k)['gltf']['1k']['gltf']; get(g['url'], f'{D}m/{k}/{k}.gltf'); [get(v['url'], f'{D}m/{k}/{n}') for n, v in g['include'].items()]; return k
def tex(k):
    f = files(k)
    for a in ('Diffuse', 'nor_gl', 'Rough', 'Displacement', 'AO'):
        if a in f: get(f[a]['2k']['jpg']['url'], f'{D}t/{k}/{a}.jpg')
    return k
def hdr(k): get(files(k)['hdri']['2k']['hdr']['url'], f'{D}h/{k}.hdr'); return k
with cf.ThreadPoolExecutor(6) as ex:
    F = [ex.submit(model, k) for k in M] + [ex.submit(tex, k) for k in T] + [ex.submit(hdr, k) for k in H]
    for f in cf.as_completed(F):
        try: f.result()
        except Exception as e: print('ERR', repr(e)[:160], flush=True)
