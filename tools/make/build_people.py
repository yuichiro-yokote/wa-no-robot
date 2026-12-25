# 人物の形・骨組み・動きを assets/people/ にまとめる。使い方：python build_people.py <素材フォルダ> <出力フォルダ>
import numpy as np, json, sys, glob, os, re
from PIL import Image
SRC, OUT = sys.argv[1:3]; sys.path.insert(0, SRC)
from anim_names import BONES
NB = len(BONES); ix = {b: i for i, b in enumerate(BONES)}
def mul(a, b): w, x, y, z = np.moveaxis(a, -1, 0); W, X, Y, Z = np.moveaxis(b, -1, 0); return np.stack([w*W-x*X-y*Y-z*Z, w*X+x*W+y*Z-z*Y, w*Y-x*Z+y*W+z*X, w*Z+x*Y-y*X+z*W], -1)
def inv(q): return q * np.array([1, -1, -1, -1])
def rot(q, v): q = np.broadcast_to(q, np.broadcast_shapes(q.shape[:-1], v.shape[:-1]) + (4,)); u = q[..., 1:]; t = 2 * np.cross(u, v); return v + q[..., :1] * t + np.cross(u, t)
def between(a, b): a = a / np.linalg.norm(a); b = b / np.linalg.norm(b); q = np.r_[1 + a @ b, np.cross(a, b)]; return q / np.linalg.norm(q)
YUP = np.array([np.sqrt(.5), -np.sqrt(.5), 0, 0])  # zが上から、yが上へ
yup = lambda p: np.stack([p[..., 0], p[..., 2], -p[..., 1]], -1)
blob = bytearray()
def add(a): 
    while len(blob) % 4: blob.append(0)
    o = len(blob); blob.extend(np.ascontiguousarray(a).tobytes()); return [o, int(np.size(a))]
R = {}
# ---- 人物
HAT = {'m011': 'cap', 'm017': 'capback', 'm024': 'beanie', 'm019': 'bucket', 'm022': 'capback', 'm007': 'cap', 'f006': 'capback', 'f013': 'cap'}
hats = np.load(f'{SRC}/hats.npz'); people = []
for f in sorted(glob.glob(f'{SRC}/avz/*.npz')):
    z = np.load(f); mats = list(z['mats']); code = mats[0].split('_')[0]; co = z['co'].copy(); lv = z['lv']; tri = z['tri']; W = z['W']; rest = z['rest']; mat = z['mat']; uv = z['uv']; no = z['no']
    vn = np.zeros_like(co); np.add.at(vn, lv, no); vn /= np.linalg.norm(vn, axis=1, keepdims=True) + 1e-9
    # だぼっとした形にする：ズボンのすねと腿を外へふくらませる（素足の人は除く）
    leg = W[:, [ix['L Calf'], ix['R Calf']]].sum(1); th = W[:, [ix['L Thigh'], ix['R Thigh']]].sum(1); amt = .026 if code[0] == 'm' else .018
    if code != 'f012': low = np.clip((co[:, 2] - .10) / .12, 0, 1); inward = np.clip(1 - np.maximum(0, .55 - np.abs(vn[:, 0]) * (np.sign(vn[:, 0]) == np.sign(co[:, 0]))) , .45, 1); co += vn * ((leg * amt + th * amt * .45) * low * inward)[:, None] * [1, 1, .2]
    up = W[:, [ix[b] for b in ('Spine', 'Spine1', 'Spine2')]].sum(1) * np.clip((1.42 * rest[4, 2] / 1.52 - co[:, 2]) / .2, 0, 1); co += vn * (up * (.012 if code[0] == 'm' else .004))[:, None]
    hk = HAT.get(code); hd = W[:, ix['Head']] > .5; hc = co[hd & np.isin(np.arange(len(co)), lv[tri[mat == 1]])]; top = hc[:, 2].max(); k = hc[(hc[:, 2] > top - .13) & (hc[:, 2] < top - .07)]; cx, cy = (k.min(0) + k.max(0))[:2] / 2; rx, ry = (k.max(0) - k.min(0))[:2] / 2; base = top - .095
    groups = []; P, N, U, J, Wt, C = [], [], [], [], [], []; n0 = 0
    def bone4(w): o = np.argsort(-w, 1)[:, :4]; v = np.take_along_axis(w, o, 1); v /= v.sum(1, keepdims=True); return o.astype(np.uint8), np.round(v * 255).astype(np.uint8)
    cc = co.copy()
    if hk: # 帽子の下の髪を頭に沿わせる
        m = hd & (co[:, 2] > base - .02) & np.isin(np.arange(len(co)), lv[tri[mat >= 1]]); d = (cc[m] - [cx, cy, base]) / [rx, ry, top - base]; r = np.linalg.norm(d, axis=1, keepdims=True); cc[m] = np.where(r > .97, d / np.maximum(r, 1e-6) * .97, d) * [rx, ry, top - base] + [cx, cy, base]
    for g in range(len(mats)):
        t = tri[mat == g]; key = np.c_[lv[t.ravel()], np.round(uv[t.ravel()] * 4096), np.round(no[t.ravel()] * 20)]; _, first, back = np.unique(key, axis=0, return_index=True, return_inverse=True); l = t.ravel()[first]; v = lv[l]
        P.append(cc[v]); N.append(no[l]); U.append(uv[l]); j, w = bone4(W[v]); J.append(j); Wt.append(w); C.append(np.ones(len(v))); I = back.reshape(-1).astype(np.uint32) + n0; groups.append([mats[g].split('_')[1], I]); n0 += len(v)
    for name in ([hk] if hk else []) + ['hachimaki']:
        b = name.replace('back', ''); p = hats[b + '_p'].copy(); n = hats[b + '_n'].copy()
        if name == 'capback': p[:, :2] *= -1; n[:, :2] *= -1
        s = np.array([rx * 1.04, ry * 1.04, (top - base) * 1.12]); p = p * s + [cx, cy, base + (.012 if b == 'hachimaki' else .0)]
        if b != 'hachimaki': tilt = -.1 if name != 'capback' else .06; q = p - [cx, cy, base]; p = np.c_[q[:, 0], q[:, 1] * np.cos(tilt) - q[:, 2] * np.sin(tilt), q[:, 1] * np.sin(tilt) + q[:, 2] * np.cos(tilt)] + [cx, cy, base]
        P.append(p); N.append(n); U.append(np.zeros((len(p), 2))); j = np.zeros((len(p), 4), np.uint8); j[:, 0] = ix['Head']; w = np.zeros_like(j); w[:, 0] = 255; J.append(j); Wt.append(w); C.append(hats[b + '_c']); groups.append(['band' if b == 'hachimaki' else 'hat', hats[b + '_t'].ravel().astype(np.uint32) + n0]); n0 += len(p)
    P, N, U, J, Wt, C = map(np.concatenate, (P, N, U, J, Wt, C)); P, N = yup(P), yup(N); nn = np.round(np.c_[N / (np.linalg.norm(N, axis=1, keepdims=True) + 1e-9), C * 1.0] * 127).astype(np.int8); idx = np.concatenate([g[1] for g in groups]); start = 0; G = []
    for n, i in groups: G.append([n, start, len(i)]); start += len(i)
    uvq = U.copy(); uvq[:, 1] = 1 - uvq[:, 1]; uvq = np.clip(uvq % 1.00001, 0, 1)
    par = z['par'].tolist(); rq = mul(YUP, rest[:, 3:]); rp = yup(rest[:, :3])
    people.append(dict(id=code, tall=float(np.ptp(co[:, 2])), n=len(P), pos=add(np.round(P * 15000).astype(np.int16)), nor=add(nn), uv=add(np.round(uvq * 65535).astype(np.uint16)), ji=add(J), jw=add(Wt), idx=add(idx.astype(np.uint16)), groups=G, rest=[[round(float(x), 5) for x in np.r_[a, b[1:], b[0]]] for a, b in zip(rp, rq)]))
    who = os.path.basename(f)[:-4]
    for t in ('body_color', 'head_color', 'opacity_color', 'body_normal', 'head_normal'):
        s = f'{SRC}/rb/av/{who}__{code}_{t}.tga'
        if not os.path.exists(s): continue
        if os.path.exists(f'{OUT}/{code}_{t.replace("_color", "")}.webp') and '--tex' not in sys.argv: continue
        im = Image.open(s); size = {'body_color': 1024, 'head_color': 512, 'opacity_color': 512}.get(t, 512); im = im.convert('RGBA' if t.startswith('opac') else 'RGB').resize((size, size), Image.LANCZOS); im.save(f'{OUT}/{code}_{t.replace("_color", "")}.webp', quality=82 if 'color' in t else 78, method=6)
R['par'] = par; R['bones'] = BONES; R['people'] = people
# ---- 動き
clips = []; PEL = {'m': .895, 'f': None}; ref = {k: np.load(sorted(glob.glob(f'{SRC}/avz/{n}'))[0])['rest'] for k, n in (('m', 'Male_Adult_04.npz'), ('f', 'Female_Adult_08.npz'))}
def nlerp(a, b, t): b = np.where((a * b).sum(-1, keepdims=True) < 0, -b, b); q = a + (b - a) * t; return q / np.linalg.norm(q, axis=-1, keepdims=True)
def sample(q, p, t, fps):
    x = np.clip(np.asarray(t) * fps, 0, len(q) - 1.001); i = x.astype(int); f = (x - i); return nlerp(q[i], q[i + 1], f[:, None, None]), p[i] + (p[i + 1] - p[i]) * f[:, None]
def emit(name, kind, q, p, fps, beats, loop, hip):
    # q：骨ごとの回転 [コマ, 骨, wxyz]、p：腰の位置。腰の高さで割って、背の違う人にも使えるようにする
    q = q.copy(); q[:, 0] = mul(YUP, q[:, 0]); p = yup(p) / hip; p[:, [0, 2]] -= p[:, [0, 2]].mean(0)
    for i in range(1, len(q)): q[i] = np.where((q[i] * q[i - 1]).sum(-1, keepdims=True) < 0, -q[i], q[i])
    fin = q[len(q) // 2, 22:]; body = np.concatenate([q[:, :22, 1:], q[:, :22, :1]], -1)
    clips.append(dict(name=name, kind=kind, fps=fps, n=len(q), loop=loop, beats=[round(float(b), 3) for b in beats], q=add(np.round(body * 32767).astype(np.int16)), p=add(p.astype(np.float32)), fin=add(np.round(np.concatenate([fin[:, 1:], fin[:, :1]], -1) * 32767).astype(np.int16))))
def looped(q, p, fps, beats, lens, lo=1, w=8):
    # 始めと終わりの姿勢がいちばん近い区間を選び、つなぎ目をなじませる
    best = None; v = np.r_[np.zeros((1, 3)), np.diff(p, axis=0)]
    for L in lens:
        for s in range(lo, len(beats) - L):
            a, b = int(round(beats[s] * fps)), int(round(beats[s + L] * fps))
            if a < w or b + 2 >= len(q): continue
            e = (1 - np.abs((q[a, :22] * q[b, :22]).sum(-1))).sum() * 4 + np.linalg.norm(p[a] - p[b]) * 3 + np.linalg.norm(v[a] - v[b]) * 20 - L * .004
            if best is None or e < best[0]: best = (e, s, L, a, b)
    e, s, L, a, b = best; Q, Pp = q[a:b + 1].copy(), p[a:b + 1].copy(); n = len(Q)
    for k in range(w + 1): t = .5 - .5 * np.cos(np.pi * k / w); j = n - 1 - w + k; Q[j] = nlerp(Q[j], q[a - w + k], t); Pp[j] += (p[a - w + k] - Pp[j]) * t
    return Q, Pp, [x - beats[s] for x in beats[s:s + L + 1]], e
def track(sig, k):
    # 周期 k コマに近い間隔で、sig の山を結ぶ
    n = len(sig); D = sig.copy(); B = np.full(n, -1)
    for i in range(int(k * .6), n):
        g = np.arange(max(0, i - int(k * 1.5)), i - int(k * .6) + 1)
        if len(g): c = D[g] - 1.6 * np.log((i - g) / k) ** 2 * 6; j = c.argmax(); D[i] += c[j]; B[i] = g[j]
    i = n - k + D[n - k:].argmax(); r = []
    while i >= 0: r.append(i); i = B[i]
    return [x / 30 for x in r[::-1]]
for f in sorted(glob.glob(f'{SRC}/an/*.npz')):
    name = os.path.basename(f)[:-4]; z = np.load(f); q, p, h = z['q'].astype(float), z['p'].astype(float), z['h']; hip = ref[name[0]][0, 2]; q, p, h = q[2:], p[2:], h[2:]
    if 'dancing' in name:
        zz = p[:, 2]; per = {'aggressive': 24, 'silly': 24, 'affective': 30, 'cool': 24, 'neutral': 27, 'sexy': 26}[name.split('_')[-1]]; per = 30 if name == 'm_dancing_aggressive' else 32 if name == 'f_dancing_silly' else per
        s = -(zz - np.convolve(np.pad(zz, 20, 'edge'), np.ones(41) / 41, 'valid')); s /= s.std(); Q, Pp, b, e = looped(q, p, 30, track(s, per), [8, 12, 16]); emit(name, 'groove', Q, Pp, 30, b, True, hip); print(name, len(b) - 1, '拍', round(60 / np.diff(b).mean()), 'つなぎ', round(e, 2))
    elif 'claphands' in name:
        d = np.linalg.norm(h[:, 0] - h[:, 1], axis=1); c = [i for i in range(3, len(d) - 3) if d[i] == d[i - 3:i + 4].min() and d[i] < d.min() + .05]; c = [x for i, x in enumerate(c) if i == 0 or x - c[i - 1] > 4]
        # 間が抜けた所をまたがない、いちばん長い続き
        runs, r = [], [c[0]]
        for x in c[1:]:
            if x - r[-1] <= 13: r.append(x)
            else: runs.append(r); r = [x]
        r = max(runs + [r], key=len); L = min(24, (len(r) - 3) // 4 * 4); Q, Pp, b, e = looped(q, p, 30, [x / 30 for x in r], [L, max(4, L - 4)], 1, 3); emit(name, 'clap', Q, Pp, 30, b, True, hip); print(name, len(b) - 1, '回', round(e, 2))
    elif 'cheer' in name: emit(name, 'cheer', q[:min(len(q), 210)][::2], p[:210][::2], 15, [], False, hip)
    elif re.search('idle_(shake|stretch|roll|look|move)', name): emit(name, 'warm', q[:300][::2], p[:300][::2], 15, [], False, hip)
    elif re.search('idle_(neutral_0[1-4]|waiting_01|breathe_0[23])', name):
        m = min(len(q), 330); Q, Pp = q[:m].copy(), p[:m].copy(); w = 24
        for k in range(w): t = k / (w - 1); Q[m - w + k] = nlerp(Q[m - w + k], q[0], t); Pp[m - w + k] += (p[0] - Pp[m - w + k]) * t
        emit(name, 'idle', Q[::3], Pp[::3], 10, [], True, hip)
# 人間のダンサーの記録（BVH）を、同じ骨組みへ移す
MAP = {'Pelvis': 'Hips', 'Spine': 'Spine', 'Spine1': None, 'Spine2': 'Spine1', 'Neck': 'Neck', 'Head': 'Head', **{f'{a} {b}': f'{A}{B}' for a, A in (('L', 'Left'), ('R', 'Right')) for b, B in (('Clavicle', 'Shoulder'), ('UpperArm', 'Arm'), ('Forearm', 'ForeArm'), ('Hand', 'Hand'), ('Thigh', 'UpLeg'), ('Calf', 'Leg'), ('Foot', 'Foot'), ('Toe0', 'ToeBase'))}}
def bvh(path):
    t = open(path).read(); head, mo = t.split('MOTION'); names, par, st, last = [], [], [], -1
    for ln in head.splitlines():
        w = ln.split()
        if not w: continue
        if w[0] in ('ROOT', 'JOINT'): names.append(w[1]); par.append(st[-1] if st else -1); last = len(names) - 1
        elif w[0] == 'End': last = -2
        elif w[0] == '{': st.append(last)
        elif w[0] == '}': st.pop()
    D = np.array([l.split() for l in mo.splitlines() if l and l[0] in '-0123456789'], float); n = len(names); E = np.deg2rad(D[:, 3:].reshape(len(D), n, -1)[..., -3:]) if D.shape[1] == 3 + 3 * n else np.deg2rad(D.reshape(len(D), n, 6)[..., 3:])
    ax = lambda a, k: np.stack([np.cos(a / 2)] + [np.sin(a / 2) if i == k else np.zeros_like(a) for i in range(3)], -1)
    L = mul(mul(ax(E[..., 0], 1), ax(E[..., 1], 0)), ax(E[..., 2], 2)); G = L.copy()
    for i in range(1, n): G[:, i] = mul(G[:, par[i]], L[:, i])
    return names, G, D[:, :3]
ZUP = np.array([np.sqrt(.5), np.sqrt(.5), 0, 0]); rest = ref['m']; par = R['par']; fing = np.load(f'{SRC}/an/m_dancing_cool.npz')['q'][60, 22:]
AIM = {f'{s} {b}': (np.array([d, 0, 0.]), c) for s, d in (('L', 1), ('R', -1)) for b, c in (('UpperArm', 'Forearm'), ('Forearm', 'Hand'), ('Hand', 'Finger2'))}
def retarget(path):
    names, G, P = bvh(path); G = mul(mul(ZUP, G), inv(ZUP)); w = np.zeros((len(G), 22, 4))
    for b in range(22):
        s = MAP[BONES[b]]; g = G[:, names.index(s)] if s else nlerp(G[:, names.index('Spine')], G[:, names.index('Spine1')], .5); r0 = rest[b, 3:].astype(float)
        if BONES[b] in AIM: d, c = AIM[BONES[b]]; c = c if c in ix else f'{BONES[b][0]} {c}'; r0 = mul(between(rest[ix[c], :3] - rest[b, :3], d), r0) if True else r0
        w[:, b] = mul(g, r0)
    q = np.zeros((len(G), NB, 4)); q[:, 22:] = fing; q[:, 0] = w[:, 0]
    for b in range(1, 22): q[:, b] = mul(inv(w[:, par[b]]), w[:, b])
    p = np.stack([P[:, 0], -P[:, 2], P[:, 1]], -1); return q, p
DB = [('shuffle', 'J_Dance17_Shuffle', 110, .36), ('hiphop', 'J_Dance5_Hype', 96, .28), ('salsa', 'J_Dance2_Salsa', 177, .04), ('disco', 'J_ShortDance14_Disco', 132, .01), ('broadway', 'J_Dance4_Broadway', 147, .06), ('nineties', 'J_ShortDance15_Nineties', 92, .04), ('party', 'J_Dance7_Party', 112, .24), ('jazz', 'J_ShortDance16_JazzWalk', 120, .37)]
for id, f, bpm, off in DB:
    q, p = retarget(f'{SRC}/bvh/{f}.bvh'); hip = np.percentile(p[:, 2], 95) / .985; T = len(q) / 60; t = np.arange(0, T - .02, 1 / 20); Q, Pp = sample(q, p, t, 60); emit('all_' + id, 'all', Q, Pp, 20 / 1.2, [], False, hip)  # ロボットの記録は、人の記録（毎秒60コマ）を毎秒50コマとして使っているので、同じ時間に合わせる
    if id in ('shuffle', 'hiphop', 'party', 'nineties', 'disco'):
        bt = np.arange((off + 60 / bpm * 4) / 1.2, T - .3, 60 / bpm / 1.2).tolist(); Q30, P30 = sample(q, p, np.arange(0, T - .02, 1 / 20), 60); Q, Pp, b, e = looped(Q30, P30, 20, bt, [8, 16], 0, 6); emit('step_' + id, 'step', Q, Pp, 20, b, True, hip); print('step', id, len(b) - 1, round(e, 2))
R['clips'] = clips; open(f'{OUT}/people.bin', 'wb').write(blob); json.dump(R, open(f'{OUT}/people.json', 'w'), separators=(',', ':')); print('people', len(people), 'clips', len(clips), 'bin', len(blob) / 1e6, 'webp', sum(os.path.getsize(x) for x in glob.glob(f'{OUT}/*.webp')) / 1e6)
