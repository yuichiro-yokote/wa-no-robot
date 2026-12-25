// 輪を作る人たち。様子見、手拍子、その場で踊る、そろいの振り（ロボットがまねる手本）、歓声を、拍に合わせて切り替える
import * as T from 'three';
import { RING, HOME } from './heart.js';
const { sin, cos, PI, max, min, floor, abs } = Math, B = 22;
const HATS = [0x1b1c20, 0xb3261e, 0xe8e2d4, 0x23395b, 0xd18b1f, 0x2f4a3a, 0x5a2a6b, 0x3b3f46];
export async function createPeople({ small = false } = {}) {
  const get = async (u, t) => { const r = await fetch(u); if (!r.ok) throw new Error(`${u} を読み込めませんでした`); return r[t](); };
  const [D, bin] = await Promise.all([get('assets/people/people.json', 'json'), get('assets/people/people.bin', 'arrayBuffer')]);
  const view = (C, [o, n]) => new C(bin, o, n), loader = new T.TextureLoader(), waits = [], tex = (u, srgb) => { let ok; waits.push(new Promise((r) => { ok = r; })); const t = loader.load(`assets/people/${u}.webp`, ok, undefined, ok); t.flipY = false; if (srgb) t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; };
  const clips = D.clips.map((c) => ({ ...c, q: view(Int16Array, c.q), p: view(Float32Array, c.p), fin: view(Int16Array, c.fin), len: (c.n - 1) / c.fps, sex: c.name[1] === '_' ? c.name[0] : null })), kind = (k, s) => clips.filter((c) => c.kind === k && (!c.sex || c.sex === s)), all = new Map(clips.filter((c) => c.kind === 'all').map((c) => [c.name.slice(4), c]));
  let r = 41; const rnd = () => (r = (r * 48271) % 2147483647) / 2147483647, pick = (a) => a[floor(rnd() * a.length)], root = new T.Group();
  // 見る人の前と、ロボットの居場所の前を空けて並べる
  const hole = Math.atan2(HOME.y, HOME.x), a0 = -PI / 2 + .66, a1 = hole - .25, b0 = hole + .27, b1 = PI * 1.5 - .66, total = a1 - a0 + b1 - b0, order = [2, 9, 5, 12, 0, 7, 3, 10, 1, 8, 4, 11, 6], n = order.length;
  const list = order.map((k, i) => {
    let a = a0 + total * i / (n - 1); if (a > a1) a += b0 - a1; const d = D.people[k], sex = d.id[0], g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(Float32Array.from(view(Int16Array, d.pos), (x) => x / 15000), 3)); const nc = view(Int8Array, d.nor), N = new Int8Array(d.n * 3), C = new Float32Array(d.n * 3); for (let j = 0; j < d.n; j++) for (let c = 0; c < 3; c++) { N[j * 3 + c] = nc[j * 4 + c]; C[j * 3 + c] = nc[j * 4 + 3] / 127; }
    g.setAttribute('normal', new T.BufferAttribute(N, 3, true)); g.setAttribute('color', new T.BufferAttribute(C, 3)); g.setAttribute('uv', new T.BufferAttribute(view(Uint16Array, d.uv), 2, true)); g.setAttribute('skinIndex', new T.BufferAttribute(view(Uint8Array, d.ji), 4)); g.setAttribute('skinWeight', new T.BufferAttribute(view(Uint8Array, d.jw), 4, true)); g.setIndex(new T.BufferAttribute(view(Uint16Array, d.idx), 1));
    const M = { body: new T.MeshStandardMaterial({ map: tex(`${d.id}_body`, true), normalMap: tex(`${d.id}_body_normal`), roughness: .82 }), head: new T.MeshStandardMaterial({ map: tex(`${d.id}_head`, true), normalMap: tex(`${d.id}_head_normal`), roughness: .62 }), opacity: null, hat: new T.MeshStandardMaterial({ color: HATS[i % HATS.length], roughness: .85, vertexColors: true }), band: new T.MeshStandardMaterial({ color: i % 3 ? 0xe9e4d8 : 0xc23a2b, roughness: .8, visible: false }) };
    if (d.groups.some((x) => x[0] === 'opacity')) M.opacity = new T.MeshStandardMaterial({ map: tex(`${d.id}_opacity`, true), alphaTest: .42, alphaToCoverage: true, side: T.DoubleSide, roughness: .6 });
    d.groups.forEach(([, s, c], j) => g.addGroup(s, c, j));
    const bones = d.rest.map((v) => { const b = new T.Bone(); b.userData.p = new T.Vector3(v[0], v[1], v[2]); b.userData.q = new T.Quaternion(v[3], v[4], v[5], v[6]); return b; }), inv = [];
    bones.forEach((b, j) => { const w = new T.Matrix4().compose(b.userData.p, b.userData.q, new T.Vector3(1, 1, 1)); inv.push(w.clone().invert()); const p = D.par[j]; if (p < 0) { b.position.copy(b.userData.p); b.quaternion.copy(b.userData.q); } else { bones[p].add(b); const l = inv[p].clone().multiply(w); l.decompose(b.position, b.quaternion, b.scale); b.scale.set(1, 1, 1); } });
    const mesh = new T.SkinnedMesh(g, d.groups.map((x) => M[x[0]])); mesh.add(bones[0]); mesh.bind(new T.Skeleton(bones, inv), new T.Matrix4()); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false;
    const R = RING + .22 + rnd() * .3; mesh.position.set(cos(a) * R, 0, -sin(a) * R); mesh.rotation.y = Math.atan2(-cos(a), sin(a)) + (rnd() - .5) * .3; root.add(mesh);
    return { i, a, sex, id: d.id, mesh, M, bones, hip: d.rest[0][1], join: i === 4 ? .04 : .05 + rnd() * .5, late: (rnd() - .5) * .05, off: floor(rnd() * 4) * 4, now: null, old: null, mix: 1, t: 0, q: new Float32Array(B * 4), p: new Float32Array(3), nod: 0, next: 0, on: 0, taste: rnd(), fin: null };
  });
  // 動きの中の1つの姿勢を取り出す
  const S = { q: new Float32Array(B * 4), p: new Float32Array(3) }, S2 = { q: new Float32Array(B * 4), p: new Float32Array(3) };
  const sample = (c, time, o) => { const x = max(0, min(c.n - 1.001, time * c.fps)), i = floor(x), f = x - i, u = i * B * 4, v = u + B * 4; for (let k = 0; k < B * 4; k += 4) { let s = 0; for (let j = 0; j < 4; j++) { o.q[k + j] = (c.q[u + k + j] + (c.q[v + k + j] - c.q[u + k + j]) * f) / 32767; s += o.q[k + j] ** 2; } s = 1 / Math.sqrt(s); for (let j = 0; j < 4; j++) o.q[k + j] *= s; } for (let j = 0; j < 3; j++) o.p[j] = c.p[i * 3 + j] + (c.p[i * 3 + 3 + j] - c.p[i * 3 + j]) * f; };
  const timeOf = (e, pulse, dance, dt) => { const c = e.c; if (c.kind === 'all') { if (e.hold === undefined) return max(0, dance); return e.hold += dt; } if (c.beats.length) { const L = c.beats.length - 1, m = e.mult, x = (((pulse * m + e.off) % L) + L) % L, i = floor(x); return c.beats[i] + (c.beats[i + 1] - c.beats[i]) * (x - i); } e.t += dt; if (c.loop) e.t %= c.len; return e.t; };
  const blend = (a, b, w) => { for (let k = 0; k < B * 4; k += 4) { let d = 0; for (let j = 0; j < 4; j++) d += a.q[k + j] * b.q[k + j]; const g = d < 0 ? -1 : 1; let s = 0; for (let j = 0; j < 4; j++) { a.q[k + j] = a.q[k + j] * (1 - w) + b.q[k + j] * w * g; s += a.q[k + j] ** 2; } s = 1 / Math.sqrt(s); for (let j = 0; j < 4; j++) a.q[k + j] *= s; } for (let j = 0; j < 3; j++) a.p[j] += (b.p[j] - a.p[j]) * w; };
  const mult = (c, bpm) => c.kind === 'clap' ? 1 : bpm > (c.kind === 'step' ? 150 : 104) ? .5 : bpm < 52 ? 2 : 1; // 速い曲では、2拍で1回体をしずめる
  const play = (p, c, bpm, fade = .45) => { if (!c || p.now?.c === c) return; p.old = p.now; p.now = { c, t: c.loop ? rnd() * c.len : 0, off: c.kind === 'clap' ? floor(rnd() * 4) : p.off, mult: mult(c, bpm) }; p.mix = p.old ? 0 : 1; p.fade = fade; };
  for (const p of list) play(p, pick(kind('idle', p.sex)), 100);
  let clock = 0, joy = 0, was = 0, tight = 0; [...list].sort((a, b) => a.taste - b.taste).forEach((p, i) => { p.rank = (i + .5) / n; }); const Z = new T.Vector3(0, 0, 1), qn = new T.Quaternion();
  const ready = Promise.all(waits);
  return { root, list, clips, ready, cheer(v = 1) { joy = max(joy, 2.2 * v); for (const p of list) if (rnd() < .75 * v) { p.next = 0; } },
    // 服と頭の飾りを場所に合わせる
    dress(k) { for (const p of list) { p.M.band.visible = k === 'matsuri' && p.i % 4 !== 3; p.M.hat.visible = k !== 'matsuri'; } },
    // pulse：拍の位置、steady：拍が続いているか、dance と at：そろいの振りの名前と秒、full：通しで踊っているか、sync：ロボットとのそろい具合
    update(dt, { heat, pulse, steady, bpm = 100, dance = null, at = 0, full = false, sync = 0 }) {
      clock += dt; joy = max(0, joy - dt); let clapping = 0; const share = !dance ? 0 : full ? min(1, heat * 2.2) : min(.8, .3 + max(0, heat - .3) * .9), back = at < was - .3; tight += (sync - tight) * min(1, dt);
      for (const p of list) {
        const now = p.now, k = now.c.kind, on = steady && heat > p.join, done = !now.c.loop && k !== 'all' && now.t > now.c.len - .5; p.nod += ((steady && k === 'idle' ? 1 : 0) - p.nod) * min(1, dt * 2);
        const unison = dance && all.has(dance) && p.rank < share && at < all.get(dance).len - .1; if (back && k === 'all') { p.old = { c: now.c, hold: was }; p.mix = 0; p.fade = .35; } // 振りの頭へ戻るときは、なめらかにつなぐ
        if (joy > .2 && k !== 'cheer') play(p, pick(kind('cheer', p.sex)), bpm, .25);
        else if (joy > .2 || (k === 'cheer' && !done)) { /* 歓声を続ける */ }
        else if (unison) play(p, all.get(dance), bpm, .6);
        else if (k === 'all' || on !== p.on > .5 || done || clock > p.next) {
          p.on = on ? 1 : 0; p.next = clock + 4 + rnd() * 6; let c;
          if (!on) c = pick(kind(rnd() < .45 ? 'warm' : 'idle', p.sex)); else { const x = rnd(); c = dance ? x < .4 ? pick(kind('clap', p.sex)) : x < .75 ? pick(kind('groove', p.sex)) : pick(kind('step')) : x < .55 - heat * .2 ? pick(kind('clap', p.sex)) : x < .85 ? pick(kind('groove', p.sex)) : pick(kind('step')); }
          play(p, c, bpm);
        }
        const e = p.now; if (e.c.beats.length) { const m = mult(e.c, bpm); if (m !== e.mult) { p.old = { ...e }; e.mult = m; p.mix = 0; p.fade = .4; } }
        const late = p.late * (1.6 - 1.4 * tight), ph = pulse + late; sample(e.c, timeOf(e, ph, at + late, dt), S); if (p.mix < 1) { p.mix = min(1, p.mix + dt / p.fade); if (p.old) { sample(p.old.c, timeOf(p.old, ph, at + late, dt), S2); const w = p.mix * p.mix * (3 - 2 * p.mix); blend(S2, S, w); S.q.set(S2.q); S.p.set(S2.p); } }
        if (e.c.kind === 'clap') clapping += p.mix; else if (e.c.kind !== 'idle') clapping += .25;
        const b = p.bones; for (let j = 0; j < B; j++) b[j].quaternion.fromArray(S.q, j * 4); const near = e.c.kind === 'all' ? .5 : .7; b[0].position.set(S.p[0] * p.hip * near, S.p[1] * p.hip, S.p[2] * p.hip * near);
        if (p.nod > .01) { const f = pulse - Math.round(pulse), v = Math.exp(-f * f * 22) * p.nod; b[5].quaternion.multiply(qn.setFromAxisAngle(Z, .2 * v)); b[4].quaternion.multiply(qn.setFromAxisAngle(Z, .1 * v)); }
        if (p.fin !== e.c) { p.fin = e.c; p.finMix = 1; } if (p.finMix > 0) { p.finMix -= dt * 3; for (let j = B; j < b.length; j++) { const o = (j - B) * 4; qn.set(e.c.fin[o] / 32767, e.c.fin[o + 1] / 32767, e.c.fin[o + 2] / 32767, e.c.fin[o + 3] / 32767).normalize(); b[j].quaternion.slerp(qn, p.finMix <= 0 ? 1 : min(1, dt * 9)); } }
      }
      was = at; return clapping / n;
    } };
}
