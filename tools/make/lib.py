# 舞台を組むための道具。Blender の中で動く。x は右、y は奥、z は上（1 = 1m）。輪の真ん中が原点で、見る人は -y 側
import bpy, bmesh, math, os, random, numpy as np
from mathutils import Vector, Matrix, Euler
from mathutils.bvhtree import BVHTree
SRC = os.path.abspath(os.environ.get('MAKE_SRC', '.cache')); LIB = {}
def start():
    bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene; s.render.engine = 'CYCLES'; p = bpy.context.preferences.addons['cycles'].preferences
    try: p.compute_device_type = 'ONEAPI'; p.refresh_devices(); [setattr(d, 'use', d.type == 'ONEAPI') for d in p.devices]; s.cycles.device = 'GPU'
    except Exception as e: print('GPUなし', e)
    s.view_settings.view_transform = 'AgX'; s.world = bpy.data.worlds.new('w'); return s
def lib(k, name):
    # Poly Haven の .blend から部品を1つ借りる
    if (k, name) not in LIB:
        with bpy.data.libraries.load(f'{SRC}/phv/{k}/{k}.blend', link=False) as (a, b): b.objects = [n for n in a.objects if n == name]
        LIB[k, name] = b.objects[0] if b.objects else None
        for im in bpy.data.images:
            if im.filepath and not os.path.isabs(bpy.path.abspath(im.filepath)): pass
    return LIB[k, name]
def put(k, name, at=(0, 0, 0), rz=0, s=1, rx=0, ry=0):
    o = lib(k, name); assert o, f'{k} に {name} がない'; n = o.copy(); n.data = o.data; n.animation_data_clear(); n.parent = None; n.matrix_world = Matrix.Translation(at) @ Euler((math.radians(rx), math.radians(ry), math.radians(rz))).to_matrix().to_4x4() @ Matrix.Scale(s, 4) if not isinstance(s, tuple) else Matrix.Translation(at) @ Euler((math.radians(rx), math.radians(ry), math.radians(rz))).to_matrix().to_4x4() @ Matrix.Diagonal((*s, 1)); bpy.context.scene.collection.objects.link(n); return n
def group(k, names, at, rz=0, base=(0, 0, 0)):
    r = Matrix.Translation(at) @ Matrix.Rotation(math.radians(rz), 4, 'Z') @ Matrix.Translation(-Vector(base)); out = []
    for n in names: o = lib(k, n); m = o.matrix_world.copy() if o.parent is None else o.matrix_world; c = o.copy(); c.parent = None; c.matrix_world = r @ Matrix.LocRotScale(o.location, o.rotation_euler, o.scale); bpy.context.scene.collection.objects.link(c); out.append(c)
    return out
def mat(name, color=(.5, .5, .5), rough=.8, metal=0, emit=0, tex=None, scale=1, alpha=1):
    m = bpy.data.materials.get(name)
    if m: return m
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; b = t.nodes['Principled BSDF']; c = (*color, 1); b.inputs['Base Color'].default_value = c; b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    if emit: b.inputs['Emission Color'].default_value = c; b.inputs['Emission Strength'].default_value = emit
    if tex:
        n = t.nodes.new('ShaderNodeTexImage'); n.image = bpy.data.images.load(os.path.abspath(tex), check_existing=True) if isinstance(tex, str) else tex; t.links.new(n.outputs[0], b.inputs['Base Color'])
        if emit: t.links.new(n.outputs[0], b.inputs['Emission Color'])
        if scale != 1: g = t.nodes.new('ShaderNodeTexCoord'); mp = t.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (scale,) * 3; t.links.new(g.outputs['UV'], mp.inputs[0]); t.links.new(mp.outputs[0], n.inputs[0])
    return m
def add(me, m, at=(0, 0, 0), rot=(0, 0, 0), s=(1, 1, 1), smooth=False):
    o = bpy.data.objects.new(me.name, me); me.materials.append(m) if m and not me.materials else None; o.matrix_world = Matrix.LocRotScale(Vector(at), Euler([math.radians(a) for a in rot]), Vector(s)); bpy.context.scene.collection.objects.link(o)
    if smooth: [setattr(p, 'use_smooth', True) for p in me.polygons]
    return o
def _bm(f, name):
    bm = bmesh.new(); f(bm); uv = bm.loops.layers.uv.verify(); bm.normal_update()
    for fc in bm.faces:
        n = fc.normal; a = max(range(3), key=lambda i: abs(n[i]))
        for l in fc.loops: c = l.vert.co; l[uv].uv = [(c.y, c.z), (c.x, c.z), (c.x, c.y)][a]
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); return me
def box(size, at, m, rz=0, rx=0, ry=0, bevel=0):
    def f(bm):
        bmesh.ops.create_cube(bm, size=1); [setattr(v, 'co', Vector((v.co.x * size[0], v.co.y * size[1], v.co.z * size[2]))) for v in bm.verts]
        if bevel: bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bevel, segments=2, affect='EDGES')
    return add(_bm(f, 'box'), m, at, (rx, ry, rz))
def tube(a, b, r, m, seg=10, r2=None):
    a, b = Vector(a), Vector(b); d = b - a; me = _bm(lambda bm: bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r, radius2=r if r2 is None else r2, depth=d.length), 'tube'); o = add(me, m, smooth=seg > 8); o.matrix_world = Matrix.Translation((a + b) / 2) @ d.to_track_quat('Z', 'Y').to_matrix().to_4x4(); return o
def ball(r, at, m, s=(1, 1, 1), seg=16): return add(_bm(lambda bm: bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=seg // 2, radius=r), 'ball'), m, at, s=s, smooth=True)
def sheet(w, h, at, m, rz=0, rx=90, ry=0, uv=(0, 0, 1, 1), nx=1, f=None):
    # 横 w、縦 h の板。f(u, v) で形を曲げる
    vs = [(-w / 2 + w * i / nx, -h / 2 + h * j / nx, 0) for j in range(nx + 1) for i in range(nx + 1)]; vs = [(x, y, f(x / w + .5, y / h + .5)) for x, y, _ in vs] if f else vs; q = nx + 1; fs = [(j * q + i, j * q + i + 1, (j + 1) * q + i + 1, (j + 1) * q + i) for j in range(nx) for i in range(nx)]
    me = bpy.data.meshes.new('sheet'); me.from_pydata(vs, [], fs); l = me.uv_layers.new(name='UVMap')
    for p in me.polygons:
        for k in p.loop_indices: v = me.loops[k].vertex_index; l.data[k].uv = (uv[0] + (uv[2] - uv[0]) * (v % q) / nx, uv[1] + (uv[3] - uv[1]) * (v // q) / nx)
    return add(me, m, at, (rx, ry, rz), smooth=nx > 1)
def cable(a, b, sag, r, m, n=14):
    a, b = Vector(a), Vector(b); P = [a.lerp(b, i / n) - Vector((0, 0, sag * 4 * (i / n) * (1 - i / n))) for i in range(n + 1)]
    cu = bpy.data.curves.new('c', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = r; cu.bevel_resolution = 1; s = cu.splines.new('POLY'); s.points.add(n); [setattr(s.points[i], 'co', (*p, 1)) for i, p in enumerate(P)]; o = bpy.data.objects.new('c', cu); me = bpy.data.meshes.new_from_object(o); me.uv_layers.new(name='UVMap') if not me.uv_layers else None; bpy.data.objects.remove(o); add(me, m); return P
LAMPS = {'base': [], 'hype': []}
def lamp(kind, at, power, color=(1, 1, 1), to=None, size=.2, angle=60, blend=.6, w='base'):
    d = bpy.data.lights.new('l', kind); d.energy = power; d.color = color; o = bpy.data.objects.new('l', d); o.location = at; bpy.context.scene.collection.objects.link(o)
    if kind == 'SPOT': d.spot_size = math.radians(angle); d.spot_blend = blend; d.shadow_soft_size = size
    elif kind == 'AREA': d.size = size
    elif kind == 'SUN': d.angle = .05
    else: d.shadow_soft_size = size
    if to: o.rotation_euler = (Vector(to) - Vector(at)).to_track_quat('-Z', 'Y').to_euler()
    LAMPS[w].append(o); return o
def sky(hdr=None, strength=1, rz=0, color=(0, 0, 0)):
    w = bpy.context.scene.world; w.use_nodes = True; t = w.node_tree; bg = t.nodes.get('Background') or t.nodes.new('ShaderNodeBackground'); out = next((n for n in t.nodes if n.type == 'OUTPUT_WORLD'), None) or t.nodes.new('ShaderNodeOutputWorld'); t.links.new(bg.outputs[0], out.inputs[0]); bg.inputs[1].default_value = strength; bg.inputs[0].default_value = (*color, 1)
    if hdr: e = t.nodes.new('ShaderNodeTexEnvironment'); e.image = bpy.data.images.load(os.path.abspath(hdr)); g = t.nodes.new('ShaderNodeTexCoord'); m = t.nodes.new('ShaderNodeMapping'); m.inputs['Rotation'].default_value = (0, 0, math.radians(rz)); t.links.new(g.outputs['Generated'], m.inputs[0]); t.links.new(m.outputs[0], e.inputs[0]); t.links.new(e.outputs[0], bg.inputs[0])
def camera(at=(0, -9, 2.35), to=(0, 0, .9), fov=34):
    s = bpy.context.scene; c = bpy.data.cameras.new('c'); o = bpy.data.objects.new('c', c); s.collection.objects.link(o); o.location = at; o.rotation_euler = (Vector(to) - Vector(at)).to_track_quat('-Z', 'Y').to_euler(); c.sensor_fit = 'VERTICAL'; c.angle = math.radians(fov); s.camera = o; return o
def preview(path, w=1200, h=675, n=48):
    s = bpy.context.scene; camera(); s.render.resolution_x, s.render.resolution_y = w, h; s.cycles.samples = n; s.cycles.use_denoising = True; s.render.image_settings.file_format = 'JPEG'; s.render.filepath = os.path.abspath(path); bpy.ops.render.render(write_still=True)
