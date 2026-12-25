# 路地裏：れんがの壁、落書きのあるシャッター、非常階段、投光器、ラジカセ
from lib import *
F = 'modular_factory_facade'; Y = 7.4
def build():
    R = random.Random(4); lit = mat('lit', (1, .62, .28), emit=2.2); cool = mat('cool', (.45, .7, 1), emit=1.1); dark = mat('dark', (.012, .015, .02), rough=.25); iron = mat('iron', (.05, .055, .06), rough=.5, metal=.8)
    wins = ['centered_large_01', 'centered_medium_01', 'centered_large_01', 'centered_double_01', 'centered_large_01', 'centered_medium_01', 'centered_large_01', 'centered_medium_01']; glow = {(1, 1): lit, (3, 2): lit, (4, 1): cool, (6, 1): lit, (0, 2): cool, (5, 2): lit}
    def bay(x, y, rz, i, floors=(1, 2)):
        d = Vector((math.sin(math.radians(rz)), -math.cos(math.radians(rz)), 0)); p = Vector((x, y, 0)); put(F, 'wall_standard_standard_01', p, rz); put(F, 'cornice02_standard_standard_01', p + Vector((0, 0, 2.95)), rz)
        side = Matrix.Rotation(math.radians(rz), 3, 'Z') @ Vector((1.5, 0, 0)); mid = p
        for f in floors:
            h = Vector((0, 0, 3 * f + .08)); k = wins[i % 8]; put(F, 'wall_window_' + k, p + h, rz); put(F, 'window_' + k, p + h, rz); sheet(2.3, 1.8, p + h - d * .16 + Vector((0, 0, 1.5)), glow.get((i % 7, f), dark), rz=rz)
        put(F, 'crown_standard_standard_01', p + Vector((0, 0, 9.05)), rz)
    for i in range(5): bay(-9 + i * 3, Y, 0, i)
    for i in range(3): bay(4.5, Y + 1.5 + i * 3, 90, i + 2)
    for i in range(4): bay(6 + i * 3, 19, 0, i + 3)
    for i in range(5): bay(-7.3, Y - 1.5 - i * 3, 90, i + 1)
    for x in (-4.5, 1.5, 4.35): put(F, 'wall_pier_standard_01', (x, Y - .02, 0)); put(F, 'wall_pier_standard_01', (x, Y - .02, 3)); put(F, 'wall_pier_standard_01', (x, Y - .02, 6))
    # シャッターと落書き
    put('rollershutter_window_01', 'rollershutter_window_01_graffiti', (-5.2, Y - .04, .25), s=1.28); put('rollershutter_door', 'rollershutter_door_graffiti', (-2.75, Y - .04, 0), s=1.08); put('rollershutter_window_03', 'rollershutter_window_03_graffiti', (-.95, Y - .04, .5), s=1.35); put('rollershutter_window_01', 'rollershutter_window_01', (2.75, Y - .04, .25), s=1.28)
    # 非常階段
    E = 'modular_fire_escape'; names = [n for n in ('modular_fire_escape_platform_bottom', 'modular_fire_escape_railing_bottom', 'modular_fire_escape_stairs', 'modular_fire_escape_platform_middle', 'modular_fire_escape_railing_middle')]; group(E, names, (1.7, Y - .72, 3.35), base=(0, 0, -2.95))
    # 壁の設備
    for x, z, n in ((-5.6, 3.35, 'exterior_aircon_unit_rusted'), (-1.9, 3.35, 'exterior_aircon_unit')): put('exterior_aircon_unit', n, (x, Y - .3, z))
    G = 'modular_metal_gutter'
    for x in (-3.75, .75): [put(G, 'modular_metal_gutter_section', (x, Y - .15, z)) for z in range(0, 9)]
    for x, z in ((-2.75, 2.95), (2.75, 2.72), (-5.2, 3.05), (-.95, 2.95)): put('industrial_wall_sconce', 'industrial_wall_sconce', (x, Y - .02, z), s=1.7); lamp('SPOT', (x, Y - .42, z + .1), 520, (1, .6, .28), to=(x, Y - .6, 0), size=.06, angle=125, blend=.9)
    # 電線と裸電球の列
    P = cable((-7.2, 1.5, 4.6), (4.2, Y - .2, 4.9), .9, .012, iron, 26); Q = cable((-7.2, 5.5, 4.2), (7.6, 2.5, 4.7), .8, .012, iron, 26); bulb = mat('bulb', (1, .6, .24), emit=26)
    for p in (P + Q)[1:-1:2]: ball(.045, p - Vector((0, 0, .09)), bulb, seg=8); lamp('POINT', p - Vector((0, 0, .16)), 13, (1, .66, .34), size=.05)
    # 投光器
    L = 'flood_lights'; std = [n for n in ('flood_lights_standing_double_b_stand', 'flood_lights_standing_double_b_bar', 'flood_lights_standing_double_b_handle', 'flood_lights_standing_double_b_support_01', 'flood_lights_standing_double_b_light_01', 'flood_lights_standing_double_b_support_02', 'flood_lights_standing_double_b_light_02', 'flood_lights_standing_double_b_cable')]
    for x, y, rz in ((-5.0, 5.1, 36), (5.3, 5.3, -38)):
        group(L, std, (x, y, 0), rz, (-1, 0, 0)); a = Matrix.Rotation(math.radians(rz), 3, 'Z')
        for k in (-.2, .2): at = Vector((x, y, 1.66)) + a @ Vector((k, -.14, 0)); sheet(.2, .13, at, mat('flood', (1, .9, .74), emit=40), rz=rz)
    # 小物
    put('boombox', 'boombox', (-2.45, 5.65, .27), 14, 1.05); put('plastic_crate_03', 'plastic_crate_03', (-2.65, 5.68, 0), 8, 1.0); put('plastic_crate_02', 'plastic_crate_02', (-2.12, 5.62, 0), 18); put('plastic_crate_02', 'plastic_crate_02', (-1.4, 6.1, 0), -30)
    put('utility_box_02', 'utility_box_02', (-6.6, Y - .35, 0)); put('utility_box_01', 'utility_box_01_box_low', (4.0, Y - .32, 0)); put('concrete_road_barrier_02', 'concrete_road_barrier_02_LOD3', (7.4, 6.2, 0), -14); put('concrete_road_barrier', 'concrete_road_barrier_LOD3', (-6.5, 3.0, 0), 80)
    for n in ('metal_trash_can_rust', 'metal_trash_can_rust_handle_left', 'metal_trash_can_rust_handle_right'): group('metal_trash_can', [n], (.95, Y - .5, 0), 20, (-.5, 0, 0))
    for x, y, r in ((4.75, Y - .9, 10), (5.2, Y - .75, 120), (-6.0, Y - 1.0, 200)): put('trashbag', 'trashbag', (x, y, 0), r, 1.1)
    put('cardboard_box_01', 'cardboard_box_01', (.3, Y - .5, .17), 25); put('cardboard_box_01', 'cardboard_box_01', (.25, Y - .48, .5), 60, .85); [put('spray_paint_bottles', 'spray_paint_bottles', (x, y, 0), 0, 1.1) for x, y in ((-3.5, 6.9), (-3.36, 6.8))]
    # 右奥は金網の向こうに街が見える
    K = 'modular_chainlink_fence'
    for i in range(4): x = 5.5 + i * 1.96; put(K, 'modular_chainlink_fence_double', (x, 7.9, 0)); put(K, 'modular_chainlink_fence_post', (x - .98, 7.9, 0))
    put('street_lamp_02', 'street_lamp_02', (8.2, 11.2, 2.9), 90, 1.2); tube((8.2, 11.2, 0), (8.2, 11.2, 3.0), .06, iron); lamp('POINT', (8.2, 10.6, 4.2), 420, (1, .66, .34), size=.15); lamp('AREA', (9, 16, 6), 500, (.35, .55, 1), to=(9, 19, 2), size=4); put('covered_car', 'covered_car', (7.5, 14.5, 0), 82) if os.path.exists(f'{SRC}/phv/covered_car') else None
    # 光：れんがをなめる暖色と、奥からの寒色。hype は盛り上がったときの光
    lamp('AREA', (0, 1.5, 9.5), 130, (.42, .62, 1), to=(0, 6, 0), size=7); lamp('SPOT', (-2.2, .6, 7.4), 700, (1, .78, .54), to=(0, 0, 0), size=.3, angle=74); lamp('AREA', (8, 0, 5), 90, (.4, .62, 1), to=(-6, 5, 2), size=4)
    for x, c in ((-5.0, (1, .1, .32)), (-1.0, (1, .42, .06)), (3.0, (.1, .4, 1))): lamp('SPOT', (x * .8, 3.4, .25), 900, c, to=(x, Y, 4.2), size=.1, angle=74, blend=.9, w='hype')
    lamp('AREA', (-4, 1, 7), 500, (1, .36, .12), to=(-7.3, 3, 2.5), size=2, w='hype'); lamp('SPOT', (0, 0, 7), 900, (1, .5, .2), to=(0, 0, 0), size=.4, angle=95, w='hype')
META = dict(ground='asphalt_02', sky='modern_buildings_night', sky_rz=0, sky_gain=.045)
