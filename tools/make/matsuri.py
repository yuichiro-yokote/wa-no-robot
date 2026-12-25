# 夏祭り：やぐら、ちょうちん、屋台、鳥居
from lib import *
SG = f'{SRC}/signs/'
def build():
    R = random.Random(7); wood = mat('wood', tex=f'{SRC}/phv/tex/dark_wooden_planks_Diffuse.jpg'); pale = mat('pale', tex=f'{SRC}/phv/tex/planks_brown_10_Diffuse.jpg'); red = mat('red', (.42, .035, .02), rough=.5); koh = mat('koh', tex=SG + 'kohaku.png'); iron = mat('iron', (.03, .03, .03), rough=.5); black = mat('black', (.015, .013, .012), rough=.5)
    cw = mat('cho_w', tex=SG + 'cho_w.png', emit=3.2); cr = mat('cho_r', tex=SG + 'cho_r.png', emit=3.4); n = [0]
    def chochin(p, r=.17, m=None, lit=True, rz=None):
        n[0] += 1; m = m or (cr if n[0] % 3 == 0 else cw); q = 14; seg = 20; rz = R.random() * 360 if rz is None else rz; prof = [(.55, 1.32), (.62, 1.22), (.86, .95), (1, .5), (1.03, 0), (1, -.5), (.86, -.95), (.62, -1.22), (.55, -1.32)]
        vs = [(r * a * math.cos(2 * math.pi * k / seg), r * a * math.sin(2 * math.pi * k / seg), r * b) for a, b in prof for k in range(seg + 1)]; fs = [(j * (seg + 1) + k + 1, j * (seg + 1) + k, (j + 1) * (seg + 1) + k, (j + 1) * (seg + 1) + k + 1) for j in range(len(prof) - 1) for k in range(seg)]
        me = bpy.data.meshes.new('ch'); me.from_pydata(vs, [], fs); u = me.uv_layers.new(name='UVMap')
        for i, l in enumerate(me.loops): v = l.vertex_index; u.data[i].uv = ((v % (seg + 1)) / seg, 1 - (v // (seg + 1)) / (len(prof) - 1))
        add(me, m, p, (0, 0, rz), smooth=True); lit and lamp('POINT', Vector(p) - Vector((0, 0, r * 1.7)), 7 * (r / .17) ** 2, (1, .6, .3) if m is cw else (1, .3, .14), size=r)
    # やぐら
    Y = 8.6; h = 2.5; a = 1.75
    for sx in (-1, 1):
        for sy in (-1, 1): tube((sx * a, Y + sy * a, 0), (sx * a * .92, Y + sy * a * .92, 5.6), .085, wood)
    for z in (h, 5.05): [box((2 * a + .5, .12, .16), (0, Y + s * a * .96, z), wood) for s in (-1, 1)]; [box((.12, 2 * a + .5, .16), (s * a * .96, Y, z), wood) for s in (-1, 1)]
    box((2 * a + .7, 2 * a + .7, .09), (0, Y, h + .12), pale)
    def ring(z, hh, w, m, u=2):
        sheet(2 * w, hh, (0, Y - w, z), m, uv=(0, 0, u, 1)); sheet(2 * w, hh, (w, Y, z), m, 90, uv=(0, 0, u, 1)); sheet(2 * w, hh, (-w, Y, z), m, -90, uv=(0, 0, u, 1))
    ring(.95, 1.5, a + .06, koh, 1.7); ring(h + .55, .72, a + .3, koh, 2); [box((2 * a + .72, .07, .07), (0, Y - a - .3, z), wood) for z in (h + .92, h + .2)]; [box((.07, 2 * a + .72, .07), (s * (a + .3), Y, h + .92), wood) for s in (-1, 1)]
    for s in (-1, 1): tube((s * a, Y - a, .1), (-s * a * .95, Y - a * .95, h), .045, wood)
    q = a + .85; me = bpy.data.meshes.new('roof'); me.from_pydata([(-q, -q, 0), (q, -q, 0), (q, q, 0), (-q, q, 0), (0, 0, 1.25)], [], [(0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4)]); u = me.uv_layers.new(name='UVMap'); [setattr(u.data[i], 'uv', [(0, 0), (3, 0), (1.5, 1.6)][i % 3]) for i in range(12)]; add(me, mat('stripe_r', tex=SG + 'stripe_r.png'), (0, Y, 5.2)); ring(5.1, .34, q, koh, 2.6)
    # 太鼓
    T = Vector((0, Y - .65, h + 1.05)); me_m = mat('drum', (.23, .06, .025), rough=.4); tube(T - Vector((0, .5, 0)), T, .36, me_m, 28, .45); tube(T, T + Vector((0, .5, 0)), .45, me_m, 28, .36); tube(T - Vector((0, .515, 0)), T - Vector((0, .5, 0)), .355, mat('skin', (.72, .6, .42)), 28); [box((.08, .7, .09), T + Vector((x, 0, -.5)), wood, ry=s) for x, s in ((-.3, 30), (.3, -30))]
    for i in range(6): chochin((-1.95 + i * .78, Y - q + .05, 4.7), .17, rz=45)
    for s in (-1, 1): [chochin((s * (q - .05), Y - 1.6 + i * 1.05, 4.7), .17) for i in range(4)]
    # 四方へ張ったちょうちんの列
    top = Vector((0, Y - .4, 6.3)); tube((0, Y, 6.3), (0, Y, 7.0), .05, wood)
    ends = [(-8.6, 9.5, 4.2), (-8.0, 4.2, 4.1), (-6.6, -.8, 4.4), (6.6, -.8, 4.4), (8.0, 4.2, 4.1), (8.6, 9.5, 4.2)]
    for e in ends:
        L = int((Vector(e) - top).length / .92); P = cable(top, e, .75, .01, iron, L); [chochin(p - Vector((0, 0, .26)), .15) for p in P[1:-1]]; tube((e[0], e[1], 0), (e[0], e[1], e[2] + .3), .05, wood)
    # 屋台
    def stall(x, y, rz, k, cloth, seed):
        M = Matrix.Translation((x, y, 0)) @ Matrix.Rotation(math.radians(rz), 4, 'Z'); r = random.Random(seed); at = lambda *p: M @ Vector(p); w = 2.7; dd = 1.7
        for sx in (-1, 1): tube(at(sx * w / 2, -dd / 2, 0), at(sx * w / 2, -dd / 2, 2.35), .03, iron); tube(at(sx * w / 2, dd / 2, 0), at(sx * w / 2, dd / 2, 2.6), .03, iron)
        sheet(w + .3, 1.45, at(0, -.72, 2.72), cloth, rz, rx=22); sheet(w + .3, 1.3, at(0, .56, 2.72), cloth, rz, rx=-22); sheet(w + .3, .62, at(0, -1.36, 2.14), mat('s_' + k, tex=SG + k + '.png', emit=.35), rz); [sheet(dd + .9, .5, at(sx * (w / 2 + .15), 0, 2.2), cloth, rz + sx * 90) for sx in (-1, 1)]
        box((w, .62, .06), at(0, -.55, .92), pale, rz); sheet(w, .88, at(0, -.87, .46), mat('c_' + str(seed % 3), [(.55, .06, .04), (.05, .15, .35), (.75, .7, .6)][seed % 3]), rz); sheet(w, 2.2, at(0, dd / 2, 1.1), mat('back', (.36, .3, .24)), rz)
        for i in range(9): c = r.choice([(.8, .1, .07), (.95, .75, .15), (.1, .45, .25), (.1, .35, .7), (.9, .4, .55), (.9, .88, .82)]); m = mat('p%d%d%d' % tuple(int(v * 99) for v in c), c, rough=.35); X = -1.15 + i * .28; (tube(at(X, -.6, .95), at(X, -.6, 1.12 + r.random() * .12), .055, m, 12, .075) if r.random() < .6 else ball(.075, at(X, -.55, 1.03), m, seg=12)); r.random() < .7 and ball(.09, at(X, .3, 1.35 + r.random() * .5), m, seg=12)
        box((w * .9, .3, .05), at(0, .55, 1.25), pale, rz); [(ball(.055, at(X, -.5, 2.05), mat('bulb', (1, .72, .4), emit=30), seg=8), lamp('POINT', at(X, -.45, 1.9), 62, (1, .74, .46), size=.06)) for X in (-.7, .7)]
    B, Rr = mat('stripe_b', tex=SG + 'stripe_b.png'), mat('stripe_r', tex=SG + 'stripe_r.png')
    stall(-4.1, 8.6, 14, 'takoyaki', Rr, 1); stall(-6.9, 6.7, 42, 'kakigori', B, 2); stall(4.1, 8.6, -14, 'kingyo', B, 3); stall(6.9, 6.7, -42, 'yakisoba', Rr, 4); stall(-8.3, 3.5, 74, 'yoyo', Rr, 5); stall(8.3, 3.5, -74, 'wataame', B, 6)
    # 鳥居と石段の先の森
    X, Z = 8.5, 14.5
    for s in (-1, 1): tube((X + s * 1.6, Z, 0), (X + s * 1.45, Z, 4.3), .17, red, 16); tube((X + s * 1.62, Z, 0), (X + s * 1.6, Z, .35), .2, black, 16)
    box((4.6, .3, .26), (X, Z, 4.45), red); box((5.0, .42, .12), (X, Z, 4.64), black); box((3.5, .14, .22), (X, Z, 3.65), red); lamp('POINT', (X, Z - 1.6, 1), 160, (1, .55, .25), size=.3)
    put('wooden_barrels_01', 'wooden_barrels_01', (-2.6, 7.2, 0), 0, .8) if lib('wooden_barrels_01', 'wooden_barrels_01') else None; [put('plastic_crate_02', 'plastic_crate_02', p, r) for p, r in (((5.6, 6.6, 0), 20), ((5.62, 6.58, .25), 32), ((-5.4, 6.9, 0), -40))]
    lamp('AREA', (0, 0, 10), 170, (.3, .45, 1), to=(0, 5, 0), size=8); lamp('SPOT', (-2.2, .6, 7.4), 700, (1, .7, .42), to=(0, 0, 0), size=.3, angle=74)
    for x in (-3.5, 3.5): lamp('SPOT', (x, 4.6, .3), 700, (1, .3, .1), to=(0, Y, 4), size=.15, angle=60, w='hype')
    lamp('AREA', (0, 3, 6.5), 700, (1, .5, .18), to=(0, 7, 1.5), size=6, w='hype'); lamp('SPOT', (0, 0, 7), 900, (1, .5, .2), to=(0, 0, 0), size=.4, angle=95, w='hype')
META = dict(ground='dry_ground_01', sky='viale_giuseppe_garibaldi', sky_gain=.1, sky_rz=0)
