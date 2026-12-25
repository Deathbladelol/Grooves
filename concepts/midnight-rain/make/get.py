"""Fetches the CC0 scans this game's pictures are made with from Poly Haven into ph/ (not kept in the repository). python3 -I get.py <folder>"""
import json, os, sys, urllib.request, concurrent.futures as cf
D = sys.argv[1].rstrip('/') + '/'
M = 'exterior_aircon_unit utility_box_01 trashbag metal_trash_can plastic_crate_01 cardboard_box_01 water_manhole_cover korean_public_payphone_01 potted_plant_01 potted_plant_02 potted_plant_04 BarberShopChair_01 bar_chair_round_01 wooden_bookshelf_worn sofa_02 modern_ceiling_lamp_01 metal_office_desk wine_bottles_01 book_encyclopedia_set_01 decorative_book_set_01 round_wooden_table_01 dining_chair_02 wooden_stool_01 hanging_industrial_lamp industrial_pipe_lamp modern_wooden_cabinet mid_century_lounge_chair planter_box_01 side_table_01 desk_lamp_arm_01 korean_fire_extinguisher_01 modular_street_seating planter_box_03'.split()
T = 'asphalt_02 asphalt_04 clean_asphalt worn_asphalt concrete_wall_008 rectangular_facade_tiles long_white_tiles grey_plaster_02 concrete_pavement concrete_panels painted_metal_shutter square_tiled_wall brushed_concrete patterned_concrete_pavers dark_brick_wall'.split()
# the rooms you can walk into
M2 = 'metal_tool_chest tool_cart old_tyre drill_press_01 worn_metal_rack CashRegister_01 security_camera_01 security_camera_02 metal_toolbox spray_paint_bottles spray_paint_bottles_02 portable_generator television_02 wall_clock sofa_03 standing_chalkboard_01 ammo_box bench_vice_01 oil_tin small_oil_can_01 metal_jerrycan metal_jerrycan_green classic_laptop pachira_aquatica_01 drawer_cabinet coffee_table_round_01 modern_coffee_table_01 modern_arm_chair_01 old_gas_mask binoculars hand_truck plastic_jerrycan propane_tank wooden_military_crate old_military_crate metal_stool_01 WetFloorSign_01 boombox ladder_sectioned_01 stationery_supplies binder_notebook'.split()
T2 = 'concrete_floor_worn_001 concrete_floor_painted marble_01 wood_cabinet_worn_long brick_wall_10 corrugated_iron_02 interior_tiles dark_wooden_planks'.split()
H = 'studio_small_09 qwantani_dusk_2_puresky'.split()
def get(u, p):
    if os.path.exists(p): return
    os.makedirs(os.path.dirname(p), exist_ok=True); r = urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'asset-fetch/1.0'}), timeout=120).read(); open(p + '.part', 'wb').write(r); os.rename(p + '.part', p)
def files(k): return json.load(urllib.request.urlopen(urllib.request.Request('https://api.polyhaven.com/files/' + k, headers={'User-Agent': 'asset-fetch/1.0'}), timeout=60))
def model(k): g = files(k)['gltf']['1k']['gltf']; get(g['url'], f'{D}m/{k}/{k}.gltf'); [get(v['url'], f'{D}m/{k}/{n}') for n, v in g['include'].items()]; return k
def tex(k, res='2k'):
    f = files(k)
    for a in ('Diffuse', 'nor_gl', 'Rough', 'Displacement', 'AO'):
        if a in f: get(f[a][res]['jpg']['url'], f'{D}t/{k}/{a}.jpg')
    return k
def hdr(k): get(files(k)['hdri']['2k']['hdr']['url'], f'{D}h/{k}.hdr'); return k
with cf.ThreadPoolExecutor(6) as ex:
    F = [ex.submit(model, k) for k in M + M2] + [ex.submit(tex, k) for k in T] + [ex.submit(tex, k, '1k') for k in T2] + [ex.submit(hdr, k) for k in H]
    for f in cf.as_completed(F):
        try: f.result()
        except Exception as e: print('ERR', repr(e)[:160], flush=True)
