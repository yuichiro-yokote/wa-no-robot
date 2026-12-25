# 夕暮れの屋上：手すり、給水塔、室外機、電球の列。向こうに街と海と火山が見える
from lib import *
def build():
    R = random.Random(12); conc = mat('conc', tex=f'{SRC}/phv/tex/concrete_wall_008_Diffuse.jpg'); white = mat('white', (.6, .58, .54)); iron = mat('iron', (.05, .055, .06), rough=.5); steel = mat('steel', (.36, .37, .37), rough=.45); blue = mat('tank', (.32, .5, .55), rough=.5); Y = 7.6
    for x0, x1 in ((-13, 13),): box((x1 - x0, .28, .95), ((x0 + x1) / 2, Y, .475), conc); box((x1 - x0 + .1, .42, .08), ((x0 + x1) / 2, Y, .98), white)
    [box((.28, 16, .95), (s * 9.6, 0, .475), conc) for s in (-1, 1)]
    K = 'modular_chainlink_fence'
    for i in range(12): x = -10.8 + i * 1.96; tube((x, Y, 1.0), (x, Y, 1.75), .028, steel, 10)
    for z in (1.32, 1.72): tube((-11, Y, z), (11, Y, z), .026, steel, 10)
    # 階段の出口の小屋と給水塔
    X = -6.5; box((3.6, 2.9, 2.75), (X, 6.2, 1.375), conc); box((3.9, 3.2, .14), (X, 6.2, 2.82), white); box((1.02, .08, 2.12), (X + .5, 4.73, 1.06), mat('door', (.10, .22, .22), rough=.5)); box((1.2, .05, 2.24), (X + .5, 4.75, 1.12), iron); ball(.035, (X + .88, 4.66, 1.05), steel, seg=8); put('industrial_wall_lamp', 'industrial_wall_lamp', (X - .55, 4.73, 1.85)); ball(.09, (X - .55, 4.62, 2.05), mat('wl', (1, .74, .42), emit=30)); lamp('POINT', (X - .5, 4.35, 2.05), 90, (1, .72, .42), size=.08)
    [tube((X - 1.45, 4.66, .2 + i * .3), (X - 1.05, 4.66, .2 + i * .3), .012, steel, 6) for i in range(10)]; [tube((X + s, 4.66, 0), (X + s, 4.66, 3.1), .018, steel, 8) for s in (-1.45, -1.05)]
    for sx in (-1, 1):
        for sy in (-1, 1): tube((X + sx * .7, 6.3 + sy * .7, 2.85), (X + sx * .7, 6.3 + sy * .7, 3.7), .05, iron, 8)
    tube((X, 6.3, 3.7), (X, 6.3, 5.3), .98, blue, 36); tube((X, 6.3, 5.3), (X, 6.3, 5.6), 1.0, blue, 36, .25); [tube((X, 6.3, z), (X, 6.3, z + .05), 1.0, blue, 36) for z in (3.9, 4.5, 5.1)]; tube((X + 1.05, 6.0, 2.8), (X + 1.05, 6.0, 5.2), .04, steel, 8)
    # 室外機と配管
    for i, n in enumerate(('exterior_aircon_unit', 'exterior_aircon_unit_rusted', 'exterior_aircon_unit')): put('exterior_aircon_unit', n, (4.7 + i * .95, 6.75, .12)); box((.85, .5, .12), (4.7 + i * .95, 6.75, .06), conc)
    [tube((4.3, 7.2, z), (9, 7.2, z), .035, steel, 8) for z in (.25, .38)]; tube((7.9, 5.0, 0), (7.9, 5.0, 1.0), .16, steel, 20); tube((7.9, 5.0, 1.0), (7.9, 5.0, 1.25), .3, steel, 20, .12)
    put('plastic_monobloc_chair_01', 'plastic_monobloc_chair_01', (3.0, 6.3, 0), 160) if lib('plastic_monobloc_chair_01', 'plastic_monobloc_chair_01') else None; put('plastic_crate_02', 'plastic_crate_02', (-3.4, 6.3, 0), 14); put('plastic_crate_03', 'plastic_crate_03', (-2.8, 6.4, 0), -12); put('boombox', 'boombox', (-3.35, 6.3, .25), 10); put('planter_box_01', 'planter_box_01', (1.0, 7.1, 0), 0, 1) if lib('planter_box_01', 'planter_box_01') else None; put('cardboard_box_01', 'cardboard_box_01', (-3.9, 6.6, .17), 40)
    tube((8.4, 7.0, 0), (8.4, 7.0, 5.0), .04, steel, 8); tube((-4.4, 7.2, 2.8), (-4.4, 7.2, 5.0), .04, steel, 8); tube((8.4, -1, 0), (8.4, -1, 4.8), .04, steel, 8); bulb = mat('bulb', (1, .64, .28), emit=22)
    for a, b, s in (((-4.4, 7.2, 4.95), (8.4, 7.0, 4.95), .75), ((-4.4, 7.2, 4.95), (8.4, -1, 4.7), .8), ((-8.4, 1.0, 4.5), (8.4, 7.0, 4.95), .9)):
        for p in cable(a, b, s, .01, iron, 30)[1:-1:2]: ball(.05, p - Vector((0, 0, .09)), bulb, seg=8); lamp('POINT', p - Vector((0, 0, .17)), 7, (1, .68, .36), size=.05)
    # 街：小さな箱の並び。窓は模様で描く
    im = bpy.data.images.new('win', 256, 256); r = np.random.default_rng(5); a = np.zeros((256, 256, 4), np.float32); a[..., 3] = 1; a[..., :3] = (.05, .055, .075); e = np.zeros_like(a); e[..., 3] = 1
    for j in range(16):
        for i in range(16):
            on = r.random() < .42; c = np.array([(1, .62, .3), (1, .8, .55), (.6, .8, 1)][r.integers(3)]) * (.4 + r.random() * .6); a[j * 16 + 5:j * 16 + 12, i * 16 + 3:i * 16 + 13, :3] = c if on else (.02, .025, .04); e[j * 16 + 5:j * 16 + 12, i * 16 + 3:i * 16 + 13, :3] = c if on else 0
    im.pixels.foreach_set(a.ravel()); im.update(); im.pack(); ie = bpy.data.images.new('wine', 256, 256); ie.pixels.foreach_set(e.ravel()); ie.update(); ie.pack(); city = mat('city', tex=im); t = city.node_tree; n = t.nodes.new('ShaderNodeTexImage'); n.image = ie; b = t.nodes['Principled BSDF']; t.links.new(n.outputs[0], b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = 1.5
    for i in range(230):
        d = 34 + R.random() ** 1.2 * 120; x = (R.random() - .5) * d * 1.6; w = 3 + R.random() * 6; h = -7 - d * .02 + R.random() ** 2.2 * 8.5; o = box((w, 5, 16), (x, d, h - 8), city); u = o.data.uv_layers.active.data; k = (R.random() * 4 // 1 / 4, R.random() * 4 // 1 / 4)
        for q in u: q.uv = (q.uv[0] * .11 + k[0], q.uv[1] * .11 + k[1])
    # 海と、なだらかな裾の火山
    sea = mat('sea', (.10, .13, .19), rough=.3); box((900, 330, 1), (0, 300, -9), sea); N = 90; me = bpy.data.meshes.new('mt'); vs, fs = [], []; pk = [(-10, 0, 47, 34), (16, 10, 43, 30), (44, 16, 26, 40), (-48, 8, 16, 46)]
    for j in range(N + 1):
        for i in range(N * 2 + 1):
            x, y = (i / N - 1) * 190, (j / N - .5) * 190; g = max(h * math.exp(-(math.hypot(x - a, y - b) / s) ** 1.12) for a, b, h, s in pk) + sum(h * .22 * math.exp(-(math.hypot(x - a, y - b) / s / 1.8) ** 2) for a, b, h, s in pk); th = math.atan2(y, x); g *= 1 + .10 * math.sin(th * 17 + g * .1) * min(1, math.hypot(x, y) / 40) + .05 * math.sin(th * 41) ; g -= 6 * max(0, 1 - math.hypot(x + 8, y) / 7); vs.append((x, y, g - 5))
    fs = [(j * (2 * N + 1) + i, j * (2 * N + 1) + i + 1, (j + 1) * (2 * N + 1) + i + 1, (j + 1) * (2 * N + 1) + i) for j in range(N // 2 + 6) for i in range(2 * N)]; me.from_pydata(vs, [], fs); me.uv_layers.new(name='UVMap'); add(me, mat('mount', (.085, .08, .125), rough=1), (16, 300, -9), s=(1.0, 1, 1.0), smooth=True)
    for i in range(70): x = 16 + (R.random() - .5) * 230; ball(.32, (x, 222 + R.random() * 6, -7.2 + R.random() * 1.2), mat('far', (1, .72, .42), emit=5), seg=6)
    lamp('AREA', (4, 12, 5), 650, (1, .47, .26), to=(0, 0, 1), size=6); lamp('SPOT', (-2.2, .6, 7.4), 500, (1, .8, .6), to=(0, 0, 0), size=.3, angle=74); lamp('SUN', (0, 0, 20), .55, (1, .5, .32), to=(-6, -22, 8))
    lamp('AREA', (0, 2, 6), 600, (1, .5, .2), to=(0, 7, 1), size=7, w='hype'); lamp('AREA', (0, -4, 5), 500, (1, .4, .3), to=(-4, 6, 1.5), size=4, w='hype'); lamp('SPOT', (0, 0, 7), 900, (1, .5, .2), to=(0, 0, 0), size=.4, angle=95, w='hype')
META = dict(far=30, ground='concrete_floor_worn_001', sky='belfast_sunset_puresky', sky_gain=.42, sky_rz=-131)
