# 舞台を1つ組み、見える面だけを残して、色と光を画像に焼き込む。使い方：blender -b -P bake.py -- <舞台> [preview]
import sys, importlib, json, time; from lib import *; T0 = time.time()
args = sys.argv[sys.argv.index('--') + 1:]; name = args[0]; S = importlib.import_module(name); s = start(); S.build(); M = S.META
sky(f'{SRC}/phv/{M["sky"]}.hdr' if M.get('sky') else None, M.get('sky_gain', 1), M.get('sky_rz', 0), M.get('sky_color', (0, 0, 0))); W = s.world.node_tree.nodes['Background']
OUT = f'{SRC}/stage/{name}'; os.makedirs(OUT, exist_ok=True); show = lambda k, on: [setattr(o, 'hide_render', not on) for o in LAMPS[k]]
if 'preview' in args:
    show('hype', 'hype' in args); m = mat('g', tex=f'{SRC}/phv/tex/{M["ground"]}_Diffuse.jpg', scale=.35) if M.get('ground') else mat('g', M.get('floor', (.05, .05, .05)), rough=.5); box((60, 60, .02), (0, 6, -.01), m)
    preview(f'shots/s_{name}{"_h" if "hype" in args else ""}.jpg', 960, 540, 24); sys.exit()
# 遠くの景色は、空と一緒に1枚の絵にする
if M.get('far'):
    F = [o for o in s.objects if o.type == 'MESH' and min((o.matrix_world @ Vector(c)).y for c in o.bound_box) > M['far']]; near = [o for o in s.objects if o.type == 'MESH' and o not in F]; print('遠景', len(F)); show('hype', False); [setattr(o, 'hide_render', True) for o in near]
    c = bpy.data.cameras.new('far'); c.type = 'PANO'; c.panorama_type = 'EQUIRECTANGULAR'; c.latitude_min, c.latitude_max, c.longitude_min, c.longitude_max = [math.radians(a) for a in (-4, 62, -62, 62)]; c.clip_end = 5000; o = bpy.data.objects.new('far', c); s.collection.objects.link(o); o.location = (0, 0, 1.6); o.rotation_euler = (math.pi / 2, 0, 0); s.camera = o
    s.render.resolution_x, s.render.resolution_y = 2560, 1362; s.cycles.samples = 48; s.cycles.use_denoising = True; s.render.image_settings.file_format = 'OPEN_EXR'; s.render.filepath = os.path.abspath(f'{OUT}/far.exr'); bpy.ops.render.render(write_still=True); im = bpy.data.images.load(s.render.filepath); a = np.empty(2560 * 1362 * 4, np.float32); im.pixels.foreach_get(a); np.save(f'{OUT}/far.npy', a.reshape(1362, 2560, 4)[::-1, :, :3].astype(np.float16)); print('遠景を描いた', round(time.time() - T0))
    [setattr(o, 'hide_render', False) for o in near]; [bpy.data.objects.remove(o) for o in F]
# 1つにまとめる
bulbs = [[round(v, 3) for v in o.matrix_world.translation] for o in s.objects if o.type == 'MESH' and o.data.materials and o.data.materials[0] and o.data.materials[0].name.startswith('bulb')]; json.dump(bulbs, open(f'{OUT}/bulbs.json', 'w')); 'bulbs' in args and sys.exit() # 電球のにじみは、ページの側で足す
meshes = [o for o in s.objects if o.type == 'MESH']; dg = bpy.context.evaluated_depsgraph_get(); parts = []
for o in meshes:
    me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); me.transform(o.matrix_world); uv = me.uv_layers
    if o.matrix_world.determinant() < 0: me.flip_normals()
    keep = next((l.name for l in uv if l.active_render), None)
    for n in [l.name for l in uv if l.name != keep]: uv.remove(uv[n])
    if keep: uv[0].name = 'A'
    else: uv.new(name='A')
    for a in [a.name for a in me.color_attributes]: me.color_attributes.remove(me.color_attributes[a])
    parts.append(bpy.data.objects.new('p', me))
for o in meshes: bpy.data.objects.remove(o)
for o in parts: s.collection.objects.link(o)
def select(*L):
    bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in L]; bpy.context.view_layer.objects.active = L[0]
select(*parts); bpy.ops.object.join(); allo = bpy.context.object; me = allo.data; print('面', len(me.polygons))
# 金属は拡散の色を持たないので、焼き込みの間だけ金属でないことにする。透けるものは分けて扱う
wire = set()
for i, m in enumerate(me.materials):
    b = next((n for n in (m.node_tree.nodes if m and m.node_tree else []) if n.type == 'BSDF_PRINCIPLED'), None)
    if not b: continue
    if m.name.startswith('modular_chainlink_fence_wire') or m.name.startswith('cut_'): wire.add(i)
    x = b.inputs['Metallic']; [m.node_tree.links.remove(l) for l in list(x.links)]; x.default_value = 0
    x = b.inputs['Transmission Weight']; [m.node_tree.links.remove(l) for l in list(x.links)]; x.default_value = 0
# 見る人の側から見える面を選ぶ
bm = bmesh.new(); bm.from_mesh(me); bvh = BVHTree.FromBMesh(bm); bm.faces.ensure_lookup_table(); cams = [Vector(c) for c in ((-1.5, -7.8, 1.9), (1.5, -7.8, 1.9), (0, -6.2, 1.5), (0, -9.5, 2.4), (0, -13, 2.6))]; vis = np.zeros(len(bm.faces), bool)
for f in bm.faces:
    c = f.calc_center_median(); pts = [c] + [c.lerp(v.co, .85) for v in f.verts[:6]]
    for C in cams:
        d0 = c - C
        if f.normal.dot(d0) > -1e-4 * d0.length and f.material_index not in wire: continue
        if min(abs((p - C).x / max(.1, (p - C).y)) for p in pts) > .78 or min((p - C).z / max(.1, (p - C).y) for p in pts) > .62: continue
        for p in pts:
            d = p - C; o = C; L = d.length; d.normalize(); hop = 0
            while hop < 4:
                h = bvh.ray_cast(o, d, L + 1); hop += 1
                if h[2] is None or (h[0] - C).length > L - .012 or h[2] == f.index: vis[f.index] = True; break
                if bm.faces[h[2]].material_index in wire: o = h[0] + d * .003; continue
                break
            if vis[f.index]: break
        if vis[f.index]: break
bm.free(); print('見える面', int(vis.sum()), round(time.time() - T0))
isw = np.array([p.material_index in wire for p in me.polygons]); sel = np.where(isw, 2, np.where(vis, 0, 1))
def part(k):
    m2 = me.copy(); b = bmesh.new(); b.from_mesh(m2); b.faces.ensure_lookup_table(); bmesh.ops.delete(b, geom=[f for f in b.faces if sel[f.index] != k], context='FACES'); b.to_mesh(m2); b.free(); o = bpy.data.objects.new(f'k{k}', m2); s.collection.objects.link(o); return o
V, H, X = part(0), part(1), part(2); bpy.data.objects.remove(allo)
select(V); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.dissolve_limited(angle_limit=.02, delimit={'UV', 'MATERIAL', 'NORMAL'})
V.data.uv_layers.new(name='B'); V.data.uv_layers.active = V.data.uv_layers['B']; bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(62), island_margin=0, area_weight=0, correct_aspect=False, scale_to_bounds=False); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.average_islands_scale(); bpy.ops.object.mode_set(mode='OBJECT')
# 近いものほど、画像の中で広く取る
L = V.data.uv_layers['B'].data; uv = np.zeros(len(L) * 2); L.foreach_get('uv', uv); uv = uv.reshape(-1, 2); ls = np.array([p.loop_start for p in V.data.polygons]); ln = np.array([p.loop_total for p in V.data.polygons]); fv = np.array([l.vertex_index for l in V.data.loops]); par = np.arange(len(L))
key = {}
def find(a):
    while par[a] != a: par[a] = par[par[a]]; a = par[a]
    return a
for i, (a, n) in enumerate(zip(ls, ln)):
    for k in range(a + 1, a + n): par[find(k)] = find(a)
for k in range(len(L)):
    t = (fv[k], round(uv[k, 0], 6), round(uv[k, 1], 6))
    if t in key: par[find(k)] = find(key[t])
    else: key[t] = k
root = np.array([find(k) for k in range(len(L))]); co = np.array([v.co[:] for v in V.data.vertices])[fv]; u, inv = np.unique(root, return_inverse=True); cnt = np.bincount(inv); cen = np.stack([np.bincount(inv, co[:, i]) for i in range(3)], 1) / cnt[:, None]; cu = np.stack([np.bincount(inv, uv[:, i]) for i in range(2)], 1) / cnt[:, None]
dist = np.linalg.norm(cen - [0, -7.5, 1.8], axis=1); k = np.clip(13.5 / dist, .35, 1.9) * np.where(cen[:, 2] > 5.5, .5, 1)
# 重ならないように、低い順の棚へ並べる
uv = (uv - cu[inv]) * k[inv, None]; lo = np.full((len(u), 2), 1e9); hi = -lo; np.minimum.at(lo, inv, uv); np.maximum.at(hi, inv, uv); wh = hi - lo; turn = wh[:, 1] > wh[:, 0]; uv = np.where(turn[inv, None], np.stack([uv[:, 1], -uv[:, 0]], 1), uv); lo2 = np.where(turn[:, None], np.stack([lo[:, 1], -hi[:, 0]], 1), lo); wh = np.where(turn[:, None], wh[:, ::-1], wh); od = np.argsort(-wh[:, 1]); PAD = 3 / 4096
def shelves(sc):
    x = y = row = 0.; at = np.zeros((len(u), 2)); W2 = wh * sc + PAD
    for i in od:
        w, h = W2[i]
        if w > 1: return None
        if x + w > 1: x = 0.; y += row; row = 0.
        at[i] = (x, y); x += w; row = max(row, h)
        if y + row > 1: return None
    return at
a0, a1 = 0., 1 / np.sqrt((wh[:, 0] * wh[:, 1]).sum())
for _ in range(18):
    sc = (a0 + a1) / 2; r = shelves(sc)
    if r is None: a1 = sc
    else: a0 = sc; best = r
uv = (uv - lo2[inv]) * a0 + best[inv] + PAD / 2; L.foreach_set('uv', uv.ravel()); print('島', len(u), '埋まり', round(float((wh[:, 0] * wh[:, 1]).sum() * a0 * a0), 2), '1mの画素', round(a0 * 4096 , 1))
gx = M.get('floor_size', 26); G = sheet(gx, gx, (0, 2, .001), mat('floorbake', (.5, .5, .5)), rx=0); G.data.uv_layers[0].name = 'B'
def target(o, img):
    for m in o.data.materials:
        if not m: continue
        m.use_nodes = True; t = m.node_tree; n = t.nodes.get('bk') or t.nodes.new('ShaderNodeTexImage'); n.name = 'bk'; n.image = img; [setattr(x, 'select', False) for x in t.nodes]; n.select = True; t.nodes.active = n
s.render.bake.use_clear = True; s.render.bake.margin = 2; s.render.bake.margin_type = 'EXTEND'; s.cycles.max_bounces = 5; s.cycles.use_denoising = False
def bake(o, fn, size, kind, n, flt=None):
    im = bpy.data.images.new(fn, size, size, float_buffer=kind != 'color'); im.colorspace_settings.name = 'Linear Rec.709' if kind != 'color' else 'sRGB'; target(o, im); o.data.uv_layers.active = o.data.uv_layers['B']; s.cycles.samples = n; select(o)
    if kind == 'color': bpy.ops.object.bake(type='DIFFUSE', pass_filter={'COLOR'}, uv_layer='B')
    elif kind == 'emit': bpy.ops.object.bake(type='EMIT', uv_layer='B')
    else: bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, uv_layer='B')
    a = np.empty(size * size * 4, np.float32); im.pixels.foreach_get(a); np.save(f'{OUT}/{fn}.npy', (a.reshape(size, size, 4)[::-1, :, :3]).astype(np.float16)); print('焼いた', round(time.time() - T0), fn, float(a.max()))
q = float(os.environ.get('Q', 1)); X.hide_render = True
bake(V, 'color', 4096, 'color', 1); bake(V, 'emit', 2048, 'emit', 1); show('hype', False); bake(V, 'base', 1536, 'light', int(160 * q)); G.hide_render = False
key = [o for o in LAMPS['base'] if o.data.type == 'SPOT' and (o.location - Vector((0, 0, 7))).length < 4]; [setattr(o, 'hide_render', True) for o in key]; bake(G, 'floor_base', 512, 'light', int(256 * q)); [setattr(o, 'hide_render', False) for o in key]
# 人とロボットを照らす、まわりの景色
c = bpy.data.cameras.new('pano'); c.type = 'PANO'; c.panorama_type = 'EQUIRECTANGULAR'; o = bpy.data.objects.new('pano', c); s.collection.objects.link(o); o.location = (0, 0, 1.4); o.rotation_euler = (math.pi / 2, 0, 0); s.camera = o; s.render.resolution_x, s.render.resolution_y = 256, 128; s.cycles.samples = 128; s.render.image_settings.file_format = 'OPEN_EXR'; s.render.filepath = f'{OUT}/env.exr'; G.data.materials[0].node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.1, .1, .1, 1); bpy.ops.render.render(write_still=True); im = bpy.data.images.load(f'{OUT}/env.exr'); a = np.array(im.pixels[:], np.float32).reshape(128, 256, 4)[..., :3]; np.save(f'{OUT}/env.npy', a)
show('base', False); show('hype', True); W.inputs[1].default_value = 0; keep = []
for m in bpy.data.materials:
    b = m.node_tree and m.node_tree.nodes.get('Principled BSDF')
    if b and b.inputs['Emission Strength'].default_value: b.inputs['Emission Strength'].default_value = 0
bake(V, 'hype', 1024, 'light', int(160 * q)); bake(G, 'floor_hype', 256, 'light', int(256 * q))
def dump(o, ly):
    m = o.data; m.calc_loop_triangles(); t = np.array([t.loops[:] for t in m.loop_triangles]).ravel()
    if not len(t): return None
    vi = np.array([l.vertex_index for l in m.loops])[t]; uv = np.array([l.uv[:] for l in m.uv_layers[ly].data], np.float32)[t]; P = np.array([v.co[:] for v in m.vertices], np.float32)[vi]; K = np.c_[np.round(P * 4000), np.round(uv * 65535)]; _, f, b = np.unique(np.ascontiguousarray(K).view([('', K.dtype)] * 5).ravel(), return_index=True, return_inverse=True); return P[f], uv[f], b.reshape(-1).astype(np.uint32)
d = dump(V, 'B'); w = dump(X, 'A'); np.savez(f'{OUT}/mesh.npz', p=d[0], uv=d[1], i=d[2], **(dict(wp=w[0], wuv=w[1], wi=w[2]) if w else {})); print('OK', name, len(d[0]), len(d[2]) // 3, 'wire', 0 if not w else len(w[2]) // 3)
