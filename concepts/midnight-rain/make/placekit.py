"""The places you can go into: how big each room is, where its door is, what stands in the way and where people and cars stop.
Metres, seen from the street: x to the right along the house front, y into the house, z up. Shared by plan.py, places.py, bake.py and wrap.py."""
# door: opening (x0, x1, top). drive: cars can come in. solid: things you cannot walk through (x0, y0, x1, y1). road: where a car may be inside
KIT = {
    'garage': dict(w=15, depth=16, door=[4.7, 10.3, 3.15], drive=1, road=[4.75, -.3, 10.25, 11.2],
        solid=[[0, 13.2, 1.1, 15.8], [1.3, 14.9, 4.2, 16], [4.4, 14.9, 6.4, 16], [11.0, 14.7, 15, 16], [14.1, 11.4, 15, 14.7], [6.5, 15.6, 9.9, 16]],
        slots=[[2.5, 2.75, 0], [2.5, 6.0, 0], [2.5, 9.25, 0], [12.5, 2.75, 180], [12.5, 6.0, 180], [12.5, 9.25, 180]],
        spots=dict(board=[8.2, 14.6, 90], bench=[12.6, 13.9, 90], bed=[2.8, 14.0, 90], mika=[10.6, 13.1, -120], ox=[4.9, 13.0, -60], toma=[2.2, 13.9, -80], car=[7.5, 5.5, 90], out=[7.5, -3.6, -90])),
    'spray': dict(w=9, depth=12, door=[2.0, 7.0, 3.15], drive=1, road=[2.05, -.3, 6.95, 9.6], solid=[[0, 10.9, 9, 12], [0, 2.2, .8, 9.8], [7.9, 4.4, 9, 10.9]], slots=[], spots=dict(car=[4.5, 5.2, 90], out=[4.5, -3.6, -90], clerk=[7.4, 3.0, 180])),
    'guns': dict(w=9, depth=12, door=[.9, 2.5, 2.6], solid=[[0, 7.6, 6.7, 8.35], [0, 11.2, 9, 12], [7.95, 1.0, 9, 11.2], [0, 2.6, .55, 7.6], [4.2, 3.2, 6.2, 4.6]], slots=[], spots=dict(clerk=[3.4, 9.4, -90], till=[3.4, 6.95, 90], out=[1.7, -1.6, -90])),
    'mart': dict(w=9, depth=12, door=[1.0, 2.6, 2.6], solid=[[5.9, 2.0, 6.7, 6.4], [6.7, 5.7, 9, 6.4], [2.9, 2.9, 3.9, 9.4], [5.3, 7.9, 6.3, 10.0], [0, 1.6, .75, 11.2], [0, 11.15, 9, 12], [8.4, .6, 9, 5.4]], slots=[], spots=dict(clerk=[7.35, 4.0, 180], till=[5.25, 4.0, 0], out=[1.8, -1.6, -90], shopper=[1.8, 6.5, 90], shopper2=[7.6, 9.4, 60])),
    'jewel': dict(w=12, depth=11, door=[5.1, 6.9, 2.6], solid=[[.45, 1.6, 1.15, 3.6], [.45, 4.9, 1.15, 6.9], [10.85, 1.6, 11.55, 3.6], [10.85, 4.9, 11.55, 6.9], [3.3, 3.6, 4.7, 5.0], [7.3, 3.6, 8.7, 5.0], [3.0, 8.3, 9.0, 9.0], [0, 10.4, 12, 11]], slots=[],
        cases=[[.8, 2.6, 0], [.8, 5.9, 0], [11.2, 2.6, 180], [11.2, 5.9, 180], [4.0, 4.3, 90], [8.0, 4.3, 90], [4.6, 8.65, 90], [7.4, 8.65, 90]], spots=dict(clerk=[6.0, 9.7, -90], guard=[2.6, 7.5, -60], out=[6, -1.6, -90])),
    'bank': dict(w=15, depth=17, door=[6.3, 8.7, 2.9], solid=[[0, 8.0, 11.4, 8.8], [13.3, 8.0, 15, 8.8], [.3, 2.4, 1.3, 5.2], [13.6, 2.2, 14.7, 6.2], [3.0, 3.1, 5.0, 4.4], [0, 11.3, 7.6, 11.9], [10.6, 11.3, 15, 11.9], [0, 11.9, 4.2, 17], [4.2, 16.0, 15, 17], [6.0, 13.2, 7.6, 14.6], [10.6, 13.2, 12.2, 14.6]], slots=[],
        cash=[[8.3, 13.9, 180], [9.9, 13.9, 0], [6.0, 15.2, 90], [12.6, 15.2, 90]], spots=dict(clerk=[4.0, 9.7, -90], clerk2=[8.0, 9.7, -90], guard=[11.9, 6.8, 200], vault=[9.1, 10.6, 90], till=[8.0, 7.3, 90], out=[7.5, -1.6, -90])),
    # only the cutscenes go here: the top floor of Crowe Maritime, and a room in the clinic
    'office': dict(w=9, depth=8.4, set=1, door=[.5, 1.6, 2.5], solid=[[4.9, 5.5, 7.3, 6.4]], slots=[], spots=dict(out=[1, -1, -90])),
    'ward': dict(w=7.4, depth=4.9, set=1, door=[.5, 1.6, 2.3], solid=[[3.55, 2.3, 4.65, 4.9]], slots=[], spots=dict(out=[1, -1, -90])),
    'station': dict(w=15, depth=4, door=None, solid=[[0, 0, 15, 4]], slots=[], spots=dict(out=[7.5, -1.9, -90])),
    'clinic': dict(w=15, depth=4, door=None, solid=[[0, 0, 15, 4]], slots=[], spots=dict(out=[7.5, -1.9, -90])),
}
# which house of the plan holds which place
WHERE = [('garage', 574), ('spray', 522), ('spray', 480), ('spray', 742), ('spray', 184), ('guns', 511), ('guns', 716), ('mart', 571), ('mart', 829), ('mart', 282), ('mart', 475), ('mart', 128), ('mart', 83), ('jewel', 201), ('bank', 186), ('station', 301), ('clinic', 41)]
