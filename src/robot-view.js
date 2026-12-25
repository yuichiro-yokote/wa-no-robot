// G1 の形に塗装と顔の光を付ける。光の色が気持ちを表す：青は様子見、橙は乗り気
import * as T from 'three';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
const paint = (color, o = {}) => new T.MeshPhysicalMaterial({ color, metalness: .1, roughness: .45, clearcoat: .5, clearcoatRoughness: .3, ...o });
export function createRobotView(g1, buffer, world) {
  const M = { white: paint(0xe9e6de), grey: paint(0x8f9396, { metalness: .4 }), black: paint(0x17191d, { roughness: .3, clearcoat: 1 }), joint: paint(0x2a2d32, { metalness: .5 }) };
  const color = (m) => /head/.test(m) ? M.black : /torso|shoulder_yaw|elbow|knee|hip_yaw|contour|wrist_pitch/.test(m) ? M.white : /rubber_hand|ankle_roll|wrist_yaw/.test(m) ? M.black : /shoulder|hip|wrist/.test(m) ? M.grey : M.joint;
  const root = new T.Group(), groups = {}; root.rotation.x = -Math.PI / 2; // z が上の座標から y が上の座標へ
  const group = (name) => { if (!groups[name]) { const g = groups[name] = new T.Group(); g.userData.id = world.bodyId(name); g.matrixAutoUpdate = false; root.add(g); } return groups[name]; };
  let head;
  for (const v of g1.visuals) {
    const q = new Int16Array(buffer, v.p[0], v.p[1]), pos = Float32Array.from(q, (x) => x / 2e4);
    let geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(pos, 3)); geo.setIndex(new T.BufferAttribute(new Uint16Array(buffer, v.i[0], v.i[1]), 1));
    geo = toCreasedNormals(geo, .6); const m = new T.Mesh(geo, color(v.mesh)); m.position.fromArray(v.pos); m.castShadow = m.receiveShadow = true; m.name = v.mesh; group(v.body).add(m); if (v.mesh === 'head_link') head = m;
  }
  // 顔は G1 の形のまま。卵形の縁の中に黒いガラスを張り、縁の内側を光らせて表情にする
  head.updateMatrixWorld(true); head.geometry.computeBoundingBox(); const bb = head.geometry.boundingBox, torso = group('torso_link');
  const face = new T.Group(); face.position.copy(head.position); torso.add(face);
  const rc = new T.Raycaster(), probe = new T.Mesh(head.geometry, new T.MeshBasicMaterial({ side: T.DoubleSide }));
  const hit = (o, d) => { rc.set(new T.Vector3(...o), new T.Vector3(...d)); return rc.intersectObject(probe)[0]?.point; };
  const N = 96;
  // 縁の内側の線（左半分）。頭の部品の前面を測った値で、[左右, 高さ, 前後]
  const half = [[0, .4942, .0742], [.016, .494, .0732], [.03, .4922, .0708], [.0385, .487, .0672], [.0418, .478, .0607], [.0428, .465, .0515], [.0428, .45, .0478], [.0415, .435, .0485], [.0378, .42, .0502], [.0318, .408, .0518], [.0235, .3978, .0528], [.012, .3915, .054], [0, .39, .0543]];
  const rim = new T.CatmullRomCurve3([...half, ...half.slice(1, -1).reverse().map(([y, z, x]) => [-y, z, x])].map(([y, z, x]) => new T.Vector3(x, y, z)), true, 'centripetal').getSpacedPoints(N).slice(0, N), FC = .4445;
  const lineX = (z) => { let k = 0; while (k < half.length - 2 && half[k + 1][1] > z) k++; const [, z0, x0] = half[k], [, z1, x1] = half[k + 1]; return x0 + (x1 - x0) * Math.min(1, Math.max(0, (z0 - z) / (z0 - z1))); };
  const glow = new T.MeshStandardMaterial({ color: 0x04121c, emissive: 0x2ea8ff, emissiveIntensity: 2.4, roughness: .4 });
  face.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(rim.map((p) => new T.Vector3(p.x, p.y * .95, FC + (p.z - FC) * .955)), true), 200, .0026, 8, true), glow));
  { const P = [], I = [], L = 12; for (let i = 0; i <= L; i++) for (const p of rim) { const q = i / L, z = FC + (p.z - FC) * q; P.push(lineX(z) - .001 + .011 * (1 - q * q), p.y * q, z); }
    for (let i = 0; i < L; i++) for (let k = 0; k < N; k++) { const a = i * N + k, b = i * N + (k + 1) % N; I.push(a, b, a + N, b, b + N, a + N); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals();
    face.add(new T.Mesh(g, new T.MeshPhysicalMaterial({ color: 0x0c1220, roughness: .22, clearcoat: 1, clearcoatRoughness: .08, emissive: 0x0a2036, emissiveIntensity: .5, side: T.DoubleSide }))); }
  const COLD = new T.Color(0x2ea8ff), WARM = new T.Color(0xff8a2a); let blink = 2, mood = 0, flash = 0;
  return { root, groups, group, flash() { flash = 1; },
    // heat：周りとのそろい具合（0〜1）、pulse：拍の頭で1になる値
    update(dt, heat, pulse = 0) {
      const { xpos: p, xmat: R } = world.data;
      for (const g of Object.values(groups)) { const i = g.userData.id * 3, r = g.userData.id * 9; g.matrix.set(R[r], R[r + 1], R[r + 2], p[i], R[r + 3], R[r + 4], R[r + 5], p[i + 1], R[r + 6], R[r + 7], R[r + 8], p[i + 2], 0, 0, 0, 1); }
      blink -= dt; if (blink < -.14) blink = 1.5 + Math.random() * 4; mood += (heat - mood) * Math.min(1, dt * 2); flash = Math.max(0, flash - dt * 3);
      glow.emissive.copy(COLD).lerp(WARM, Math.min(1, Math.max(0, mood * 1.6 - .3))); glow.emissiveIntensity = blink < 0 || world.fallen ? .15 : 2.2 + pulse * 2 * mood + flash * 3;
    } };
}
