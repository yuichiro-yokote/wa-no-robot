# ロボットの服。関節の並びに沿って大きめの布を作り、体の上に落として布の計算でしわを付ける。使い方：blender -b -P robot_wear.py -- <tee|pants|happi|sneaker|preview>
import bpy, bmesh, json, math, sys, os, re, time, numpy as np
from mathutils import Matrix, Vector, Quaternion, kdtree
T0 = time.time(); what = sys.argv[-1]; OUT = '.cache/wear'; os.makedirs(OUT, exist_ok=True); G1 = json.load(open('assets/robot/g1.json')); BUF = open('assets/robot/g1-mesh.bin', 'rb').read()
POSE = {'left_shoulder_roll': .62, 'right_shoulder_roll': -.62, 'left_elbow': 1.35, 'right_elbow': 1.35, 'left_hip_roll': .1, 'right_hip_roll': -.1}
if what in ('tee', 'happi'): POSE.update({'left_shoulder_roll': 1.12, 'right_shoulder_roll': -1.12})
def fk():
    X, st = {'': Matrix()}, ['']; cur = None
    for m in re.finditer(r'<body name="(\w+)"([^>]*)>|</body>|<joint name="(\w+)"([^/]*)/>', G1['body']):
        if m[1]:
            a = dict(re.findall(r'(\w+)="([^"]*)"', m[2])); p = Vector([float(v) for v in a.get('pos', '0 0 0').split()]); q = Quaternion([float(v) for v in a.get('quat', '1 0 0 0').split()]); X[m[1]] = X[st[-1]] @ Matrix.LocRotScale(p, q, None); st.append(m[1])
        elif m[3]: j = m[3].replace('_joint', ''); ax = Vector([float(v) for v in re.search(r'axis="([^"]*)"', m[4])[1].split()]); X[st[-1]] = X[st[-1]] @ Matrix.Rotation(POSE.get(j, 0), 4, ax)
        else: st.pop()
    return X
X = fk(); P = lambda n, *v: X[n] @ Vector(v or (0, 0, 0))
def fresh(): bpy.ops.wm.read_factory_settings(use_empty=True); bpy.context.scene.gravity = (0, 0, -9.8)
def link(me, name): o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); return o
def body():
    V, F = [], []
    for v in G1['visuals']:
        if 'hand' in v['mesh']: continue
        q = np.frombuffer(BUF, np.int16, v['p'][1], v['p'][0]).reshape(-1, 3) / 2e4 + v['pos']; i = np.frombuffer(BUF, np.uint16, v['i'][1], v['i'][0]).reshape(-1, 3); m = X[v['body']]; F += (i + len(V)).tolist(); V += [m @ Vector(p) for p in q.tolist()]
    me = bpy.data.meshes.new('body'); me.from_pydata(V, [], F); return link(me, 'body')
def blob(caps, voxel=.008, smooth=6):
    # caps：(始点, 終点, 半径1, 半径2, つぶし方) を足し合わせた形
    bm = bmesh.new()
    for a, b, r1, r2, sq in caps:
        a, b = Vector(a), Vector(b)
        for i in range(9):
            t = i / 8; c = a.lerp(b, t); r = r1 + (r2 - r1) * t; m = Matrix.Translation(c) @ Matrix.Diagonal((r * sq[0], r * sq[1], r * sq[2], 1)); bmesh.ops.create_uvsphere(bm, u_segments=24, v_segments=14, radius=1, matrix=m)
    me = bpy.data.meshes.new('g'); bm.to_mesh(me); bm.free(); o = link(me, 'g'); m = o.modifiers.new('r', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = voxel; m = o.modifiers.new('s', 'SMOOTH'); m.factor = .5; m.iterations = smooth
    dg = bpy.context.evaluated_depsgraph_get(); me2 = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); bpy.data.objects.remove(o); return link(me2, 'g')
def cut(o, *planes):
    # 面の向こう側（法線の側）を切り落とす
    bm = bmesh.new(); bm.from_mesh(o.data)
    for co, no, where in planes:
        g = [f for f in bm.faces if where(f.calc_center_median())]; es = {e for f in g for e in f.edges}; vs = {v for f in g for v in f.verts}; bmesh.ops.bisect_plane(bm, geom=list(vs) + list(es) + g, plane_co=co, plane_no=no); no = Vector(no); bmesh.ops.delete(bm, geom=[f for f in bm.faces if where(f.calc_center_median()) and (f.calc_center_median() - Vector(co)).dot(no) > 0], context='FACES')
    parts, seen = [], set() # いちばん大きなかたまりだけ残す
    for f in bm.faces:
        if f in seen: continue
        st, comp = [f], []; seen.add(f)
        while st:
            q = st.pop(); comp.append(q)
            for e in q.edges:
                for n in e.link_faces:
                    if n not in seen: seen.add(n); st.append(n)
        parts.append(comp)
    big = max(parts, key=len); bmesh.ops.delete(bm, geom=[f for p in parts if p is not big for f in p], context='FACES'); bm.to_mesh(o.data); bm.free()
def drape(o, pin, frames=46, stiff=6, shrink=0, mass=.18):
    b = body(); dm = b.modifiers.new('d', 'REMESH'); dm.mode = 'VOXEL'; dm.voxel_size = .012; b.data = bpy.data.meshes.new_from_object(b.evaluated_get(bpy.context.evaluated_depsgraph_get())); b.modifiers.clear(); print('当たり', len(b.data.polygons), '布', len(o.data.polygons), flush=True); b.modifiers.new('c', 'COLLISION'); b.collision.thickness_outer = .006; b.collision.cloth_friction = 12
    g = o.vertex_groups.new(name='pin')
    for v in o.data.vertices: w = pin(v.co); w > 0 and g.add([v.index], w, 'REPLACE')
    m = o.modifiers.new('cl', 'CLOTH'); s = m.settings; s.quality = 5; s.mass = mass; s.tension_stiffness = s.compression_stiffness = 14; s.shear_stiffness = 6; s.bending_stiffness = stiff * .05; s.vertex_group_mass = 'pin'; s.shrink_min = shrink; s.air_damping = 1.5; c = m.collision_settings; c.collision_quality = 2; c.distance_min = .007; c.use_self_collision = False; m.point_cache.frame_end = frames
    sc = bpy.context.scene; sc.frame_end = frames
    for f in range(1, frames + 1): sc.frame_set(f); f % 10 or print('コマ', f, round(time.time() - T0), '秒', flush=True)
    dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); bpy.data.objects.remove(o); return link(me, 'done')
def segs(L):
    return [(n, P(n, *a), P(n, *b), r) for n, a, b, r in L]
def weights(co, S, power=5):
    W = np.zeros((len(co), len(S)))
    for k, (n, a, b, r) in enumerate(S): a, b = np.array(a), np.array(b); d = b - a; t = np.clip(((co - a) @ d) / max(1e-9, d @ d), 0, 1); W[:, k] = np.maximum(.004, np.linalg.norm(co - a - t[:, None] * d, axis=1) - r) ** -power
    W /= W.sum(1, keepdims=True); return W
def soften(o, W, n=14):
    E = np.array([e.vertices[:] for e in o.data.edges]); c = np.bincount(E.ravel(), minlength=len(W))[:, None] + 1e-9
    for _ in range(n): A = np.zeros_like(W); np.add.at(A, E[:, 0], W[E[:, 1]]); np.add.at(A, E[:, 1], W[E[:, 0]]); W = W * .5 + A / c * .5
    return W / W.sum(1, keepdims=True)
def save(o, S, W, loose, uv, name, flat=.6):
    me = o.data; me.calc_loop_triangles(); t = np.array([x.vertices[:] for x in me.loop_triangles]); co = np.array([v.co[:] for v in me.vertices], np.float32); no = np.array([v.normal[:] for v in me.vertices], np.float32); names = []; idx = []
    for s in S: names.append(s[0]) if s[0] not in names else None; idx.append(names.index(s[0]))
    w2 = np.zeros((len(co), len(names)), np.float32); [np.add.at(w2, (slice(None), idx[k]), W[:, k]) for k in range(len(S))]
    inv = [[v for r in X[n].inverted().transposed() for v in r] for n in names]; np.savez(f'{OUT}/{name}.npz', p=co, n=no, t=t, w=w2, names=np.array(names), inv=np.array(inv, np.float32), loose=loose.astype(np.float32), uv=uv.astype(np.float32)); print('OK', name, len(co), len(t))
def planar(co, cx, y0, y1, z0, z1):
    f = co[:, 0] > cx; u = (co[:, 1] - y0) / (y1 - y0); return np.stack([np.where(f, u * .5, .5 + (1 - u) * .5), (co[:, 2] - z0) / (z1 - z0)], 1)
ARM = [(f'{s}_{n}', a, b, r) for s in ('left', 'right') for n, a, b, r in (('shoulder_roll_link', (0, 0, 0), (0, 0, -.06), .05), ('shoulder_yaw_link', (0, 0, -.0), (0, 0, -.08), .045), ('elbow_link', (0, 0, 0), (.1, 0, 0), .035))]
TOR = [('torso_link', (0, 0, .02), (0, 0, .26), .1), ('torso_link', (0, -.09, .24), (0, .09, .24), .05), ('pelvis', (0, 0, -.22), (0, 0, -.08), .1)]
LEG = [(f'{s}_{n}', a, b, r) for s in ('left', 'right') for n, a, b, r in (('hip_yaw_link', (0, 0, .02), (-.05, 0, -.15), .06), ('knee_link', (0, 0, 0), (0, 0, -.28), .045), ('ankle_roll_link', (0, 0, .03), (0, 0, 0), .04))]
if what in ('tee', 'happi'):
    fresh(); T = 'torso_link'; hp = what == 'happi'; caps = [(P(T, .0, 0, .24), P(T, .0, 0, .05), .1, .118, (1.05, 1.5, .8)), (P(T, 0, 0, .05), P('pelvis', 0, 0, -.13 if not hp else -.27), .118, .135 if not hp else .15, (1.1, 1.45, .8)), (P(T, 0, -.13, .245), P(T, 0, .13, .245), .062, .062, (1.15, 1, .8)), (P(T, -.005, 0, .24), P(T, -.01, 0, .33), .085, .062, (1, 1.05, 1))]
    for s, q in (('left', 1), ('right', -1)): a = P(f'{s}_shoulder_roll_link', 0, 0, 0); e = P(f'{s}_elbow_link', .05 if not hp else .1, 0, 0); caps.append((a, e, .068, .088 if not hp else .118, (1, 1, 1))); caps.append((P(T, 0, q * .1, .22), a, .075, .07, (1, 1, 1)))
    o = blob(caps, .011, 7); pl = [(P('pelvis', 0, 0, -.115 if not hp else -.25), (0, 0, -1), lambda c: abs(c.y) < .26 and c.z < 1.0), (P(T, 0, 0, .295), (-.32, 0, 1), lambda c: abs(c.y) < .1 and c.z > 1.05)]
    for s, q in (('left', 1), ('right', -1)): d = (P(f'{s}_elbow_link', .1, 0, 0) - P(f'{s}_shoulder_yaw_link')).normalized(); pl.append((P(f'{s}_elbow_link', .035 if not hp else .08, 0, 0), d, lambda c, q=q: c.y * q > .19))
    cut(o, *pl)
    if hp:
        bm = bmesh.new(); bm.from_mesh(o.data); gap = lambda z: .028 + .03 * max(0, (z - .95) / .2); bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.calc_center_median().x > 0 and abs(f.calc_center_median().y) < gap(f.calc_center_median().z)], context='FACES'); bm.to_mesh(o.data); bm.free()
    top = P(T, 0, 0, .262).z; o = drape(o, lambda c: 1. if c.z > top and abs(c.y) < .1 else (.6 if hp and c.x > .05 and abs(c.y) < .075 and c.z > .8 else 0), 44, 5 if not hp else 9); m = o.modifiers.new('s', 'SMOOTH'); m.factor = .4; m.iterations = 2; dg = bpy.context.evaluated_depsgraph_get(); o.data = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); o.modifiers.clear()
    co = np.array([v.co[:] for v in o.data.vertices]); S = segs(TOR + ARM); W = weights(co, S)
    core = np.clip(1 - (np.abs(co[:, 1]) - .12) / .06, 0, 1); W[:, 3:] *= (1 - core * np.clip((1.12 - co[:, 2]) / .08, 0, 1))[:, None]; W /= W.sum(1, keepdims=True); W = soften(o, W, 18); zt = P(T, 0, 0, .1).z; loose = np.clip((zt - co[:, 2]) / (zt - co[:, 2].min()), 0, 1) ** 1.3 * (np.abs(co[:, 1]) < .22); far = np.minimum(np.linalg.norm(co - np.array(P('left_elbow_link', .05, 0, 0)), axis=1), np.linalg.norm(co - np.array(P('right_elbow_link', .05, 0, 0)), axis=1)); loose = np.maximum(loose, np.clip(1 - far / .13, 0, 1) * .6)
    save(o, S, W, loose, planar(co, 0, -.36, .36, .5, 1.18), what)
elif what == 'pants':
    fresh(); caps = [(P('pelvis', 0, 0, .03), P('pelvis', 0, 0, -.12), .1, .125, (1.05, 1.32, .8))]
    for s, q in (('left', 1), ('right', -1)): h = P(f'{s}_hip_yaw_link', 0, 0, .06); k = P(f'{s}_knee_link'); f = P(f'{s}_ankle_roll_link', 0, 0, .0); caps += [(P('pelvis', 0, q * .05, -.12), h, .115, .105, (1.05, .98, 1)), (h, k, .105, .1, (1.08, 1, 1)), (k, k.lerp(f, .8), .1, .098, (1.1, 1, 1)), (k.lerp(f, .8), f, .098, .082, (1.15, 1, 1))]
    o = blob(caps, .0115, 5); zl = P('left_ankle_roll_link', 0, 0, .0).z; cut(o, (P('pelvis', 0, 0, .055), (0, 0, 1), lambda c: True), ((0, 0, zl + .004), (0, 0, -1), lambda c: True)); zt = P('pelvis', 0, 0, .0).z
    o = drape(o, lambda c: 1. if c.z > zt else (.55 if c.z < zl + .035 else 0), 40, 6, -.10, .2); m = o.modifiers.new('s', 'SMOOTH'); m.factor = .4; m.iterations = 2; dg = bpy.context.evaluated_depsgraph_get(); o.data = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); o.modifiers.clear()
    co = np.array([v.co[:] for v in o.data.vertices]); S = segs([('pelvis', (0, 0, -.1), (0, 0, .05), .11)] + LEG); W = weights(co, S, 6); L = co[:, 1] > 0; W[L, 4:] = 0; W[~L, 1:4] = 0; W /= W.sum(1, keepdims=True); W = soften(o, W, 16); loose = np.clip((.62 - co[:, 2]) / .4, 0, 1) * np.clip((co[:, 2] - zl) / .15, 0, 1) * .5; uv = np.stack([.5 + .5 * np.where(L, 1, -1) * (np.abs(np.arctan2(co[:, 0], np.abs(co[:, 1]) - .13)) / math.pi), (co[:, 2] - .05) / .85], 1); save(o, S, W, loose, uv, 'pants')
elif what == 'sneaker':
    # 厚底のハイカット。長さ方向に輪切りの形を並べてつなぐ
    fresh(); v = [x for x in G1['visuals'] if x['mesh'] == 'left_ankle_roll_link'][0]; q = np.frombuffer(BUF, np.int16, v['p'][1], v['p'][0]).reshape(-1, 3) / 2e4 + v['pos']; lo, hi = q.min(0), q.max(0); print('足', lo.round(3), hi.round(3)); x0, x1 = lo[0] - .018, hi[0] + .022; w = max(-lo[1], hi[1]) + .013; zb = lo[2] - .004; parts = {}
    def loft(secs, close=True):
        bm = bmesh.new(); R = [[bm.verts.new(p) for p in s] for s in secs]; n = len(R[0])
        for a, b in zip(R, R[1:]):
            for i in range(n): bm.faces.new((a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]))
        if close: bm.faces.new(R[0][::-1]); bm.faces.new(R[-1])
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces); me = bpy.data.meshes.new('l'); bm.to_mesh(me); bm.free(); o = link(me, 'l'); m = o.modifiers.new('u', 'SUBSURF'); m.levels = 1; dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); me.calc_loop_triangles(); return np.array([v.co[:] for v in me.vertices], np.float32), np.array([v.normal[:] for v in me.vertices], np.float32), np.array([t.vertices[:] for t in me.loop_triangles])
    out = lambda t: w * (.80 + .30 * math.sin(math.pi * min(1, max(0, t)) ** .8) ** .7) * (1 if .03 < t < .97 else .72)
    ring = lambda z, gx, gy, n=28: [(((x0 + x1) / 2) + math.copysign(abs(math.cos(a)) ** .72, math.cos(a)) * (x1 - x0) / 2 * gx, math.copysign(abs(math.sin(a)) ** .72, math.sin(a)) * w * gy * (1.05 + .10 * math.cos(a)), z) for a in np.linspace(0, 2 * math.pi, n, endpoint=False)]
    parts['sole'] = loft([ring(zb, .95, .95), ring(zb + .006, 1.02, 1.05), ring(zb + .026, 1.03, 1.07), ring(zb + .034, 1.0, 1.02)]); L = x1 - x0
    def up(z, xa, xb, gy, n=28): return [((xa + xb) / 2 + math.copysign(abs(math.cos(a)) ** .8, math.cos(a)) * (xb - xa) / 2, math.copysign(abs(math.sin(a)) ** .85, math.sin(a)) * w * gy, z + max(0, (math.cos(a))) * 0) for a in np.linspace(0, 2 * math.pi, n, endpoint=False)]
    h = zb + .032; parts['upper'] = loft([up(h, x0 + .004, x1 - .004, 1.0), up(h + .02, x0 + .003, x1 - .008, 1.0), up(h + .036, x0 + .004, x1 - .03, .95), up(h + .052, x0 + .006, x0 + L * .72, .86), up(h + .075, x0 + .008, x0 + L * .58, .80), up(h + .10, x0 + .006, x0 + L * .54, .80), up(h + .108, x0 + .014, x0 + L * .51, .70), up(h + .098, x0 + .022, x0 + L * .47, .58)], True)
    parts['toe'] = loft([ring(h - .003, 1.012, 1.03), ring(h + .012, 1.0, 1.02)]) ; la = []
    for i in range(5): t = i / 4; x = x0 + L * (.80 - .24 * t); z = h + .030 + .034 * t; la.append(loft([[(x + dx, y, z + dz + .012 * (1 - (y / w / .5) ** 2)) for dx, dz in ((-.004, 0), (.004, -.002), (.004, .004), (-.004, .006))] for y in np.linspace(-w * .5, w * .5, 7)]))
    off = 0; a, b, c = [], [], []
    for p, n, t in la: a.append(p); b.append(n); c.append(t + off); off += len(p)
    parts['lace'] = (np.concatenate(a), np.concatenate(b), np.concatenate(c)); np.savez(f'{OUT}/sneaker.npz', **{f'{k}_{s}': v for k, z in parts.items() for s, v in zip('pnt', z)}); print('OK sneaker', {k: len(v[2]) for k, v in parts.items()})
