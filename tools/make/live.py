# ライブステージ：トラス、スピーカー、奥の大きな画面、レーザーのような細い灯り。画面と動く光はページ側で描く
from lib import *
def build():
    R = random.Random(3); alu = mat('alu', (.32, .33, .35), rough=.35); blk = mat('blk', (.018, .018, .02), rough=.55); case = mat('case', (.03, .03, .033), rough=.6); grille = mat('grille', (.012, .012, .013), rough=.7); chrome = mat('chrome', (.25, .25, .26), rough=.4); floor = mat('deck', (.028, .028, .032), rough=.5)
    def truss(a, b, w=.3, m=alu):
        a, b = Vector(a), Vector(b); d = (b - a).normalized(); u = d.cross(Vector((0, 1, 0)) if abs(d.y) < .9 else Vector((1, 0, 0))).normalized(); v = d.cross(u); L = (b - a).length; C = [(u * i + v * j) * w / 2 for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))]; [tube(a + c, b + c, .024, m, 8) for c in C]; n = max(1, round(L / w / 1.15))
        for i in range(n):
            for k in range(4): p, q = a + d * L * i / n, a + d * L * (i + 1) / n; tube(p + C[k], q + C[(k + 1) % 4], .012, m, 5)
            [tube(a + d * L * i / n + C[k], a + d * L * i / n + C[(k + 1) % 4], .012, m, 5) for k in range(4)]
    # 門の形のトラス
    for s in (-1, 1): truss((s * 7.2, 8.4, 0), (s * 7.2, 8.4, 6.9)); truss((s * 7.2, 8.4, 6.9), (s * 7.2, -1, 6.9)); box((.9, .9, .05), (s * 7.2, 8.4, .025), blk)
    truss((-7.2, 8.4, 6.9), (7.2, 8.4, 6.9)); truss((-7.2, 5.2, 6.6), (7.2, 5.2, 6.6)); truss((-4.7, 9.0, 0), (-4.7, 9.0, 6.6), .24); truss((4.7, 9.0, 0), (4.7, 9.0, 6.6), .24)
    # 奥の画面の枠（画面そのものは穴にしておく）
    box((9.0, .12, .12), (0, 8.9, 5.72), blk); box((9.0, .12, .12), (0, 8.9, .98), blk); [box((.12, .12, 4.86), (s * 4.46, 8.9, 3.35), blk) for s in (-1, 1)]; box((9.4, 1.6, .9), (0, 9.4, .45), floor); [box((9.4, .03, .03), (0, 8.59, z), mat('edge', (1, .25, .1), emit=9)) for z in (.88,)]
    # 段の上の飾り：ドラムの代わりに機材の箱を積む
    def road(x, y, z, w, h, rz=0): o = box((w, .55, h), (x, y, z + h / 2), case, rz, bevel=.012); a = Matrix.Rotation(math.radians(rz), 3, 'Z'); [box((.03, .57, h + .004), Vector((x, y, z + h / 2)) + a @ Vector((s * (w / 2 - .012), 0, 0)), chrome, rz) for s in (-1, 1)]; [box((w + .004, .57, .025), (x, y, z + t), chrome, rz) for t in (.012, h - .012, h * .7)]
    # スピーカーの塔
    def speaker(x, y, z, w, h, rz, n=2):
        a = Matrix.Rotation(math.radians(rz), 3, 'Z'); P = lambda *p: Vector((x, y, z)) + a @ Vector(p); box((w, .62, h), P(0, 0, h / 2), case, rz, bevel=.015); sheet(w * .94, h * .95, P(0, -.313, h / 2), grille, rz)
        for i in range(n):
            c = P(0, -.33, h * (i + .5) / n); r = min(w, h / n) * .4; me = bpy.data.meshes.new('cone'); seg = 28; prof = [(1.12, -.004), (1.0, -.02), (.92, -.004), (.42, .06), (.3, .035), (0, .02)]; vs = [(r * q * math.cos(2 * math.pi * k / seg), d, r * q * math.sin(2 * math.pi * k / seg)) for q, d in prof for k in range(seg)]; fs = [(j * seg + k, j * seg + (k + 1) % seg, (j + 1) * seg + (k + 1) % seg, (j + 1) * seg + k) for j in range(len(prof) - 1) for k in range(seg)]; me.from_pydata(vs, [], fs); me.uv_layers.new(name='UVMap'); add(me, mat('cone', (.05, .05, .055), rough=.45), c, (0, 0, rz), smooth=True)
    for s in (-1, 1):
        speaker(s * 5.9, 6.9, 0, 1.25, 1.05, -s * 16); speaker(s * 5.9, 6.9, 1.06, 1.25, 1.05, -s * 16); speaker(s * 5.86, 6.95, 2.12, .82, .72, -s * 16, 1); speaker(s * 7.4, 5.2, 0, 1.15, 1.05, -s * 30)
        for i in range(6): speaker(s * 6.2, 7.6 + i * .02, 6.1 - i * .33, 1.05, .3, -s * 10, 1)
        road(s * 4.0, 8.0, 0, 1.1, .75, s * 6); road(s * 4.05, 8.02, .75, .8, .5, -s * 10); road(s * 8.4, 3.4, 0, 1.2, .9, s * 60)
        [box((.3, .26, .16), (s * x, 8.05, .1), blk, 0, -20) for x in (1.2, 2.3)]
    # 天井の灯体
    for y, z in ((8.4, 6.9), (5.2, 6.6)):
        for i in range(9): x = -6 + i * 1.5; tube((x, y, z - .15), (x, y, z - .36), .03, blk, 8); tube((x, y, z - .34), (x * .96, y - .16, z - .72), .13, blk, 14, .15); ball(.115, (x * .957, y - .17, z - .74), mat('lens', (.9, .8, 1), emit=7), seg=12)
    box((40, .2, 12), (0, 14, 6), mat('hall', (.012, .012, .016), rough=1)); [box((.2, 30, 12), (s * 13, 0, 6), mat('hall', (.012, .012, .016))) for s in (-1, 1)]
    [box((.05, .12, 5.2), (s * x, 8.2, 2.9), mat('neon' + str(k), c, emit=16)) for s in (-1, 1) for k, (x, c) in enumerate(((5.15, (.12, .5, 1)), (6.75, (1, .1, .4))))]
    P = lib('modular_electric_cables', 'cable_straight_long'); [cable((s * 5.4, 6.4, .02), (s * 7.0, 3.2 + s * .4, .02), -.0, .02, blk) for s in (-1, 1)]
    lamp('AREA', (0, 8.7, 3.4), 330, (.45, .55, 1), to=(0, 0, 1), size=5); lamp('SPOT', (-2.2, .6, 7.4), 700, (1, .92, .85), to=(0, 0, 0), size=.3, angle=74); [lamp('SPOT', (s * 6.0, 3.0, 6.4), 1500, c, to=(s * 5.6, 8.4, 2), size=.1, angle=70) for s, c in ((-1, (.25, .4, 1)), (1, (.75, .2, 1)))]; lamp('AREA', (0, 0, 9), 90, (.5, .6, 1), to=(0, 5, 0), size=8)
    for x, c in ((-6, (1, .08, .3)), (-3, (1, .5, .08)), (3, (.08, .8, 1)), (6, (.5, .1, 1))): lamp('SPOT', (x, 4.4, 6.2), 2200, c, to=(x * 1.05, 8.2, 1.5), size=.1, angle=60, w='hype')
    lamp('SPOT', (0, 0, 7), 900, (1, .55, .75), to=(0, 0, 0), size=.4, angle=95, w='hype')
META = dict(floor=(.03, .03, .035), sky=None, sky_color=(.004, .005, .01))
