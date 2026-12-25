// ロボットの服。Blender の布の計算で作った形を、G1 の体の動きに合わせて曲げる。見た目だけで、物理計算には入れない
import * as T from 'three';
const { sin, cos, PI, min, max } = Math;
// 舞台ごとの着こなし
const LOOKS = {
  roji: { top: 'tee', cloth: '#17181c', ink: '#ff8a2a', pants: '#8d8468', stripe: null, hat: ['cap', '#d9641e'], shoe: ['#efeae0', '#f6f3ec', '#ff8a2a'] },
  matsuri: { top: 'happi', cloth: '#1d3f86', ink: '#f4efe2', pants: '#1a1c22', stripe: null, hat: ['hachimaki', '#f1ecdf'], shoe: ['#f1ede3', '#f6f3ec', '#c9342a'] },
  live: { top: 'tee', cloth: '#eceaf2', ink: '#5a3cff', pants: '#15161c', stripe: '#59d0ff', hat: ['cap', '#5a3cff'], shoe: ['#1a1b22', '#f3f3f8', '#59d0ff'] },
  okujo: { top: 'tee', cloth: '#a8322c', ink: '#f7ead0', pants: '#34456a', stripe: '#f0e6d2', hat: ['cap', '#f0e6d2'], shoe: ['#d8a23a', '#f6f3ec', '#ffffff'] },
};
const canvas = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; };
const font = (s) => `900 ${s}px "BIZ UDPGothic","Hiragino Sans","Noto Sans JP",sans-serif`;
// 左半分が前、右半分が後ろ。高さは 0.5〜1.18m
const TEE = (L) => canvas(1024, 1024, (x) => {
  x.fillStyle = L.cloth; x.fillRect(0, 0, 1024, 1024); x.strokeStyle = x.fillStyle = L.ink; x.textAlign = 'center'; x.textBaseline = 'middle'; const Y = (z) => (1.18 - z) / .68 * 1024;
  for (const [cx, big] of [[256, 0], [768, 1]]) { const y = Y(big ? .945 : .965), r = big ? 104 : 74; x.lineWidth = big ? 15 : 11; for (let i = 0; i < 26; i++) { x.beginPath(); x.arc(cx, y, r + (i % 2 ? 5 : -2), i / 26 * 2 * PI, (i + .86) / 26 * 2 * PI); x.stroke(); } if (big) { x.font = font(122); x.fillText('輪', cx, y + 4); } else { x.font = font(40); x.fillText('IN', cx, y - 20); x.fillText('SYNC', cx, y + 24); } }
});
const HAPPI = (L) => canvas(1024, 1024, (x) => {
  x.fillStyle = L.cloth; x.fillRect(0, 0, 1024, 1024); const Y = (z) => (1.18 - z) / .68 * 1024, U = (y, back) => (back ? .5 + (1 - (y + .36) / .72) * .5 : (y + .36) / .72 * .5) * 1024; x.fillStyle = x.strokeStyle = L.ink; x.textAlign = 'center'; x.textBaseline = 'middle';
  for (const o of [0, 512]) { x.save(); x.beginPath(); x.rect(o, 0, 512, 1024); x.clip(); for (let r = 0; r < 2; r++) for (let i = -1; i < 9; i++) { const w = 512 / 7, cx = o + (i + r * .5) * w, y = Y(.565 + .034 * r); x.lineWidth = 5; for (const q of [34, 22, 10]) { x.beginPath(); x.arc(cx, y, q, PI, 0); x.stroke(); } } x.fillRect(o, Y(.55), 512, 8); x.restore(); } // すその青海波
  x.beginPath(); x.arc(768, Y(.93), 118, 0, 2 * PI); x.fill(); x.fillStyle = L.cloth; x.font = font(150); x.fillText('輪', 768, Y(.93) + 6);
  x.fillStyle = '#a92a22'; const a = U(-.082), b = U(.082); x.fillRect(a, 0, b - a, 1024); x.fillStyle = L.ink; x.font = font(34); [...'輪踊り連'].forEach((c, i) => { x.fillText(c, U(-.056), Y(1.0 - i * .062)); x.fillText(c, U(.056), Y(1.0 - i * .062)); });
});
const PANTS = (L) => canvas(512, 512, (x) => { x.fillStyle = L.pants; x.fillRect(0, 0, 512, 512); if (L.stripe) { x.fillStyle = L.stripe; for (const u of [0, 1]) x.fillRect(u ? 512 - 128 - 13 : 128 - 13, 0, 26, 512); } x.globalAlpha = .28; x.strokeStyle = '#000'; x.lineWidth = 3; for (const u of [70, 442]) x.strokeRect(u - 42, 190, 84, 86); });
export function createWear(parts, bin, group, root) {
  const V = (C, [o, n]) => new C(bin, o, n), by = Object.fromEntries(parts.map((p) => [p.name, p])), sway = { value: new T.Vector3() }, skins = {}, weave = weaveMap(), cut = { value: 9 };
  const geo = (p, flip) => { const g = new T.BufferGeometry(), a = Float32Array.from(V(Int16Array, p.p), (x) => x / 2e4), n = Float32Array.from(V(Int8Array, p.n), (x) => x / 127); let i = V(Uint16Array, p.i); if (flip) { for (let k = 1; k < a.length; k += 3) { a[k] *= -1; n[k] *= -1; } i = Uint16Array.from(i, (_, k) => i[k - k % 3 + 2 - k % 3]); } g.setAttribute('position', new T.BufferAttribute(a, 3)); g.setAttribute('normal', new T.BufferAttribute(n, 3)); g.setIndex(new T.BufferAttribute(i, 1)); return g; };
  const cloth = (o) => new T.MeshStandardMaterial({ roughness: .9, metalness: 0, side: T.DoubleSide, bumpMap: weave, bumpScale: .6, ...o });
  for (const k of ['tee', 'happi', 'pants']) {
    const p = by[k], g = geo(p), m = cloth(), I = Array.from({ length: p.bones.length }, (_, i) => new T.Matrix4().fromArray(p.inv, i * 16)); g.setAttribute('skinIndex', new T.BufferAttribute(V(Uint8Array, p.ji), 4)); g.setAttribute('skinWeight', new T.BufferAttribute(V(Uint8Array, p.jw), 4, true)); g.setAttribute('uv', new T.BufferAttribute(V(Uint16Array, p.uv), 2, true)); g.setAttribute('loose', new T.BufferAttribute(V(Uint8Array, p.loose), 1, true));
    // 上着のすそは少し手前にあるものとして描き、下の布が突き抜けないようにする
    const bend = (s) => { s.uniforms.sway = sway; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float loose; uniform vec3 sway;').replace('#include <skinning_vertex>', '#include <skinning_vertex>\ntransformed += sway * loose;').replace('#include <project_vertex>', `#include <project_vertex>\n${k === 'pants' ? 'vCut = position;' : '{ vec4 q = projectionMatrix * vec4(mvPosition.xyz * (1. - .05 * smoothstep(.0, .5, loose) / length(mvPosition.xyz)), 1.); gl_Position.z = q.z / q.w * gl_Position.w; }'}`); if (k === 'pants') { s.uniforms.cut = cut; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vCut;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vCut; uniform float cut;').replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (vCut.z > cut) discard;'); } }; m.onBeforeCompile = bend; m.customProgramCacheKey = () => 'wear-' + (k === 'pants' ? 'under' : 'top');
    const s = new T.SkinnedMesh(g, m); s.customDepthMaterial = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, side: T.DoubleSide }); s.customDepthMaterial.onBeforeCompile = (x) => { x.uniforms.sway = sway; x.vertexShader = x.vertexShader.replace('#include <common>', '#include <common>\nattribute float loose; uniform vec3 sway;').replace('#include <skinning_vertex>', '#include <skinning_vertex>\ntransformed += sway * loose;'); }; s.frustumCulled = false; s.castShadow = s.receiveShadow = true; root.add(s); s.bind(new T.Skeleton(p.bones.map(group), I), new T.Matrix4()); skins[k] = s;
  }
  const shoe = { upper: cloth({ roughness: .6 }), sole: new T.MeshStandardMaterial({ roughness: .55 }), lace: new T.MeshStandardMaterial({ roughness: .8 }) };
  for (const s of ['left', 'right']) for (const k of ['sole', 'upper', 'toe', 'lace']) { const m = new T.Mesh(geo(by['shoe_' + k], s === 'right'), shoe[k === 'toe' ? 'sole' : k]); m.castShadow = m.receiveShadow = true; group(s + '_ankle_roll_link').add(m); }
  const hats = {}; for (const k of ['cap', 'hachimaki']) { const g = geo(by[k]), c = V(Uint8Array, by[k].ao), C = new Float32Array(c.length * 3); for (let i = 0; i < c.length; i++) C.fill(c[i] / 255, i * 3, i * 3 + 3); g.setAttribute('color', new T.BufferAttribute(C, 3)); const m = hats[k] = new T.Mesh(g, new T.MeshStandardMaterial({ roughness: .85, vertexColors: true, side: T.DoubleSide })); m.castShadow = true; group('torso_link').add(m); }
  const made = new Map(), old = new T.Vector3(), vel = new T.Vector3(), at = new T.Vector3(), sp = new T.Vector3(); let first = true;
  return {
    skins, hats,
    dress(id) {
      const L = LOOKS[id]; if (!made.has(id)) made.set(id, { top: (L.top === 'tee' ? TEE : HAPPI)(L), pants: PANTS(L) }); const M = made.get(id); skins.tee.visible = L.top === 'tee'; skins.happi.visible = L.top === 'happi'; cut.value = L.top === 'tee' ? .735 : 9;
      for (const [k, t] of [[L.top, M.top], ['pants', M.pants]]) { skins[k].material.map = t; skins[k].material.needsUpdate = true; } for (const k in hats) hats[k].visible = k === L.hat[0]; hats[L.hat[0]].material.color.set(L.hat[1]); shoe.upper.color.set(L.shoe[0]); shoe.sole.color.set(L.shoe[1]); shoe.lace.color.set(L.shoe[2]);
    },
    // すそと袖口は、体の動きから少し遅れて揺れる
    update(dt) { const e = group('torso_link').matrix.elements; at.set(e[12] + e[8] * .1, e[13] + e[9] * .1, e[14] + e[10] * .1); if (first) { old.copy(at); first = false; } if (dt <= 0) return; vel.copy(at).sub(old).divideScalar(dt).clampLength(0, 2.5); old.copy(at); const n = Math.ceil(dt / .008), h = dt / n; for (let i = 0; i < n; i++) { sp.x += ((-vel.x * .045 - sway.value.x) * 190 - sp.x * 11) * h; sp.y += ((-vel.y * .045 - sway.value.y) * 190 - sp.y * 11) * h; sp.z += ((-vel.z * .05 - sway.value.z) * 190 - sp.z * 11) * h; sway.value.addScaledVector(sp, h); } sway.value.clampLength(0, .07); },
  };
}
function weaveMap() { const t = canvas(64, 64, (x) => { for (let i = 0; i < 64; i++) for (let j = 0; j < 64; j++) { const v = 128 + 60 * sin(i * PI / 2 + (j >> 2) * PI) * cos(j * PI / 4) + 30 * (Math.random() - .5); x.fillStyle = `rgb(${v},${v},${v})`; x.fillRect(i, j, 1, 1); } }); t.colorSpace = T.NoColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(14, 14); return t; }
