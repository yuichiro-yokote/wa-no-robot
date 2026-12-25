# ロボットの服と帽子をページ用にまとめる。使い方：python pack_wear.py <.cache> <assets/robot>
import json, sys, numpy as np
S, O = sys.argv[1:3]; blob = bytearray(); parts = []
def add(a):
    while len(blob) % 4: blob.append(0)
    o = len(blob); blob.extend(a.tobytes()); return [o, int(a.size)]
def part(name, p, n, t, **k): parts.append(dict(name=name, p=add(np.round(p * 2e4).astype(np.int16)), n=add(np.round(n * 127).astype(np.int8)), i=add(t.ravel().astype(np.uint16)), **k))
for k in ('tee', 'happi', 'pants'):
    z = np.load(f'{S}/wear/{k}.npz'); w = z['w']; j = np.argsort(-w, 1)[:, :4]; v = np.take_along_axis(w, j, 1); v = np.round(v / v.sum(1, keepdims=True) * 255); v[:, 0] += 255 - v.sum(1)
    part(k, z['p'], z['n'], z['t'], ji=add(j.astype(np.uint8)), jw=add(v.astype(np.uint8)), uv=add(np.round(np.clip(z['uv'], 0, 1) * 65535).astype(np.uint16)), loose=add(np.round(z['loose'] * 255).astype(np.uint8)), bones=[str(x) for x in z['names']], inv=[round(float(x), 6) for x in z['inv'].ravel()])
z = np.load(f'{S}/wear/sneaker.npz')
for k in ('sole', 'upper', 'toe', 'lace'):
    p, n, t = z[k + '_p'], z[k + '_n'], z[k + '_t']; part('shoe_' + k, p, n, t)
h = np.load(f'{S}/hats.npz')
for k, sg, base, size, tilt in (('cap', 1, .463, (.073, .064, .056), .2), ('hachimaki', -1, .447, (.069, .056, .056), .12)):
    # 帽子は頭の半径を1とした形。キャップはつばを後ろにしてかぶる
    f = lambda v, s: np.stack([v[:, 1] * sg * s[0], -v[:, 0] * sg * s[1], v[:, 2] * s[2]], 1); c, s = np.cos(tilt), np.sin(tilt); R = np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]]).T; p = f(h[k + '_p'], size) @ R.T + [.003, 0, base]; n = f(h[k + '_n'], tuple(1 / x for x in size)); n = n / np.linalg.norm(n, axis=1, keepdims=True) @ R.T; part(k, p, n, h[k + '_t'], ao=add(np.round(np.clip(h[k + '_c'], 0, 1) * 255).astype(np.uint8)))
open(f'{O}/wear.bin', 'wb').write(blob); json.dump(parts, open(f'{O}/wear.json', 'w'), separators=(',', ':')); print('服', [(p['name'], p['i'][1] // 3) for p in parts], round(len(blob) / 1e6, 2), 'MB')
