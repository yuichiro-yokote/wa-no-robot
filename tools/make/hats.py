# 帽子3種とはちまき。頭を半径1の球とみなした座標（zが上、-yが顔の向き）で作り、build_people.py が頭の大きさに合わせる
import bpy, bmesh, sys, math, numpy as np
out = sys.argv[-1]
def fresh(): bpy.ops.wm.read_factory_settings(use_empty=True)
def obj(bm, name):
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); return o
def dome(rz, r=1.06, lift=0., rings=9, seg=32, flat=1.):
    bm = bmesh.new(); V = []
    for i in range(rings + 1):
        a = i / rings * math.pi / 2; z = math.cos(a) ** flat * rz + lift; R = r * math.sin(a) ** .8
        V.append([bm.verts.new((0, 0, z))] if i == 0 else [bm.verts.new((R * math.cos(t), R * math.sin(t) * 1.02, z)) for t in np.linspace(0, 2 * math.pi, seg, endpoint=False)])
    for i in range(rings):
        for k in range(seg):
            n = (k + 1) % seg
            if i == 0: bm.faces.new((V[0][0], V[1][k], V[1][n]))
            else: bm.faces.new((V[i][k], V[i + 1][k], V[i + 1][n], V[i][n]))
    return bm
def finish(o, thick, sub=0, noise=0):
    if noise:
        for v in o.data.vertices: v.co.z += noise * math.sin(v.co.x * 5 + 1) * math.cos(v.co.y * 4) * max(0, v.co.z)
    m = o.modifiers.new('s', 'SOLIDIFY'); m.thickness = thick; m.offset = 1
    if sub: m = o.modifiers.new('u', 'SUBSURF'); m.levels = sub
    dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); me.calc_loop_triangles()
    n = np.array([c.vector[:] for c in me.corner_normals], np.float32); lv = np.array([l.vertex_index for l in me.loops]); vn = np.zeros((len(me.vertices), 3), np.float32); np.add.at(vn, lv, n); vn /= np.linalg.norm(vn, axis=1, keepdims=True) + 1e-9
    return np.array([v.co[:] for v in me.vertices], np.float32), vn, np.array([[lv[l] for l in t.loops] for t in me.loop_triangles], np.int32)
def brim(length, width, y0=-.93, drop=.12, curve=.22):
    bm = bmesh.new(); G = []
    for j in range(7):
        row = []
        for i in range(15):
            t = (i / 14 * 2 - 1) * width; base = -math.sqrt(max(0, 1.05 ** 2 - (t * .98) ** 2)); tip = -length * math.cos(t / width * math.pi / 2) ** .55; y = base + tip * j / 6; row.append(bm.verts.new((t, y, .03 - drop * j / 6 - curve * (t / width) ** 2 * (.35 + .65 * j / 6))))
        G.append(row)
    for j in range(6):
        for i in range(14): bm.faces.new((G[j][i], G[j][i + 1], G[j + 1][i + 1], G[j + 1][i]))
    return bm
R = {}
def put(name, parts):
    P, N, T, C, b = [], [], [], [], 0
    for (p, n, t), c in parts: P.append(p); N.append(n); T.append(t + b); C.append(np.full(len(p), c, np.float32)); b += len(p)
    R[name + '_p'] = np.concatenate(P); R[name + '_n'] = np.concatenate(N); R[name + '_t'] = np.concatenate(T); R[name + '_c'] = np.concatenate(C)
fresh(); cap = finish(obj(dome(1.0, 1.07, 0, 8, 28, .85), 'cap'), .03); bill = finish(obj(brim(.95, .82), 'bill'), .035); bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=10, v_segments=6, radius=.09); [setattr(v.co, 'z', v.co.z * .6 + 1.03) for v in bm.verts]; btn = finish(obj(bm, 'btn'), .001, 0)
put('cap', [(cap, 1.), (bill, .55), (btn, .55)])
bean = finish(obj(dome(1.22, 1.07, 0, 9, 28, .75), 'bean'), .05, 1, .05); bm = bmesh.new(); V = [[bm.verts.new((r * math.cos(t), r * math.sin(t) * 1.02, z)) for t in np.linspace(0, 2 * math.pi, 36, endpoint=False)] for r, z in ((1.1, -.12), (1.14, .05), (1.13, .22))]
for a, b in zip(V, V[1:]):
    for k in range(36): bm.faces.new((a[k], a[(k + 1) % 36], b[(k + 1) % 36], b[k]))
put('beanie', [(bean, 1.), (finish(obj(bm, 'fold'), .06), .8)])
buck = finish(obj(dome(.92, 1.08, 0, 8, 28, .6), 'buck'), .03); bm = bmesh.new(); V = [[bm.verts.new((r * math.cos(t), r * math.sin(t) * 1.02, z)) for t in np.linspace(0, 2 * math.pi, 32, endpoint=False)] for r, z in ((1.07, .06), (1.3, -.14), (1.56, -.36))]
for a, b in zip(V, V[1:]):
    for k in range(32): bm.faces.new((a[k], b[k], b[(k + 1) % 32], a[(k + 1) % 32]))
put('bucket', [(buck, 1.), (finish(obj(bm, 'b'), .03), .9)])
bm = bmesh.new(); V = [[bm.verts.new((1.085 * math.cos(t), 1.105 * math.sin(t), z + .02 * math.sin(3 * t))) for t in np.linspace(0, 2 * math.pi, 40, endpoint=False)] for z in (-.02, .08, .2)]
for a, b in zip(V, V[1:]):
    for k in range(40): bm.faces.new((a[k], a[(k + 1) % 40], b[(k + 1) % 40], b[k]))
band = finish(obj(bm, 'band'), .04); bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=10, v_segments=8, radius=.15); [setattr(v, 'co', (v.co.x * 1.2 + .3, v.co.y * .6 - 1.1, v.co.z + .1)) for v in bm.verts]; knot = finish(obj(bm, 'k'), .001, 0)
tails = []
for s in (-1, 1):
    bm = bmesh.new(); a = [bm.verts.new((.3 + s * .05 + s * .34 * u, -1.13 - .07 * u, .1 + .3 * u + d * (.05 + .05 * u))) for u in (0, .5, 1) for d in (-1, 1)]; bm.faces.new((a[0], a[1], a[3], a[2])); bm.faces.new((a[2], a[3], a[5], a[4])); tails.append((finish(obj(bm, 't'), .03), 1.))
put('hachimaki', [(band, 1.), (knot, 1.)] + tails)
np.savez(out, **R); print('OK', {k: len(v) for k, v in R.items() if k.endswith('_t')})
