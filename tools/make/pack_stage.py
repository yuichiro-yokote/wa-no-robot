# 焼き込んだ舞台を、ページで読む小さな画像と形に直す。使い方：python pack_stage.py <素材フォルダ> <出力フォルダ> <舞台>
import numpy as np, json, sys, os, re; from PIL import Image, ImageFilter
from hdr import read
SRC, OUT, name = sys.argv[1:4]; D = f'{SRC}/stage/{name}/'; O = f'{OUT}/{name}'; os.makedirs(O, exist_ok=True); info = {}; get = lambda n: np.load(D + n + '.npy').astype(np.float32)
T = open(os.path.join(os.path.dirname(__file__), name + '.py'), encoding='utf8').read(); META = eval('dict(' + re.search(r'^META = dict\((.*)\)$', T, re.M)[1] + ')')
im = Image.fromarray((np.clip(get('color'), 0, 1) * 255 + .5).astype(np.uint8)); im.save(f'{O}/color.webp', quality=80, method=4); im.resize((2048, 2048), Image.LANCZOS).save(f'{O}/color_s.webp', quality=80, method=4)
def light(n, q=88, cap=98.5, size=None, blur=0):
    a = np.clip(np.nan_to_num(get(n)), 0, None); hit = a.max(2); m = float(np.percentile(hit[hit > 1e-5], cap)) if (hit > 1e-5).any() else 1.; b = Image.fromarray((np.sqrt(np.clip(a / m, 0, 1)) * 255 + .5).astype(np.uint8))
    if blur: b = b.filter(ImageFilter.GaussianBlur(blur))
    if size: b = b.resize((size, size), Image.LANCZOS)
    b.save(f'{O}/{n}.webp', quality=q, method=4); info[n] = round(m, 4)
light('base', blur=.6); light('hype', blur=.6); light('emit', 84, 100, 1024); light('floor_base', 92, blur=1.2); light('floor_hype', 92, blur=1.2)
e = np.load(D + 'env.npy')[::-1]; e = e.reshape(64, 2, 128, 2, 3).mean((1, 3)); e = np.minimum(e, 30); e = np.concatenate([e, np.ones((64, 128, 1))], 2).astype(np.float16); np.roll(e[::-1], -32, 1).tofile(f'{O}/env.bin')
z = np.load(D + 'mesh.npz'); blob = bytearray(); mesh = {}
def add(k, a):
    while len(blob) % 4: blob.append(0)
    mesh[k] = [len(blob), int(a.size)]; blob.extend(a.tobytes())
def geo(k, p, uv, i):
    p = np.stack([p[:, 0], p[:, 2], -p[:, 1]], 1); lo, hi = p.min(0), p.max(0); far = np.abs(p).max(); mesh[k + 'scale'] = float(far)
    add(k + 'p', (p / far * 32767).round().astype(np.int16) if far < 25 else p.astype(np.float32)); add(k + 'uv', uv.astype(np.float32) if k == 'w' else np.round(np.clip(uv, 0, 1) * 65535).astype(np.uint16)); add(k + 'i', i.astype(np.uint32)); mesh[k + 'float'] = bool(far >= 25)
geo('', z['p'], z['uv'], z['i']); 'wp' in z and geo('w', z['wp'], z['wuv'], z['wi'])
if META.get('far'):
    s = get('far'); m = float(np.percentile(s.max(2), 99.5)); info['sky'] = round(m, 4); Image.fromarray((np.sqrt(np.clip(s / m, 0, 1)) * 255 + .5).astype(np.uint8)).save(f'{O}/sky.webp', quality=86, method=4)
elif META.get('sky'):
    a = read(f'{SRC}/phv/{META["sky"]}.hdr'); H, W = a.shape[:2]; w, h = 2048, 1024; th = np.pi / 2 + np.deg2rad(np.linspace(62, -62, w)); el = np.deg2rad(np.linspace(62, -4, h)); u = ((.5 - (th + np.deg2rad(META.get('sky_rz', 0))) / 2 / np.pi) % 1) * W; v = (.5 - el / np.pi) * H
    x0 = np.floor(u).astype(int); fx = (u - x0)[None, :, None]; y0 = np.floor(v).astype(int); fy = (v - y0)[:, None, None]; g = lambda y, x: a[np.clip(y, 0, H - 1)][:, x % W]; s = (g(y0, x0) * (1 - fx) + g(y0, x0 + 1) * fx) * (1 - fy) + (g(y0 + 1, x0) * (1 - fx) + g(y0 + 1, x0 + 1) * fx) * fy
    m = float(np.percentile(s.max(2), 99.5)); info['sky'] = round(m, 4); Image.fromarray((np.sqrt(np.clip(s / m, 0, 1)) * 255 + .5).astype(np.uint8)).save(f'{O}/sky.webp', quality=82, method=4)
if META.get('ground'):
    g = META['ground']
    for k, n, s, q in (('Diffuse', 'ground', 1024, 80), ('nor_gl', 'ground_n', 1024, 82), ('Rough', 'ground_r', 512, 75)):
        f = f'{SRC}/phv/tex/{g}_{k}.jpg'; os.path.exists(f) and Image.open(f).convert('RGB').resize((s, s), Image.LANCZOS).save(f'{O}/{n}.webp', quality=q, method=4)
open(f'{O}/mesh.bin', 'wb').write(blob); bp = json.load(open(D + 'bulbs.json')) if os.path.exists(D + 'bulbs.json') else []; json.dump(dict(bulbs=[[b[0], b[2], -b[1]] for b in bp], light=info, mesh=mesh, floor=META.get('floor'), size=META.get('floor_size', 26)), open(f'{O}/stage.json', 'w')); print(name, info, len(z['i']) // 3, '面', round(sum(os.path.getsize(f'{O}/{f}') for f in os.listdir(O)) / 1e6, 2), 'MB')
