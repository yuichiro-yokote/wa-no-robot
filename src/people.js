// 輪を作る人たち。盛り上がるほど、手拍子をする人が増える
import * as T from 'three';
import { RING, HOME } from './heart.js';
const { sin, cos, PI, max, min, exp, floor } = Math, CLOTH = [0xc8452f, 0xe0a33a, 0x2f7f79, 0xe8dcc4, 0x3d5a80, 0xd9775f, 0x6b8f5e, 0xb9c4c9], PANTS = [0x2b2f3a, 0x4a4038, 0x23303a, 0x59606b], SKIN = [0xeccbb2, 0xd9ad8c, 0xf3dac6, 0xb58a6c], HAIR = [0x1d1713, 0x2c211b, 0x4a3324, 0x8a8a8c];
export function createPeople(n = 15) {
  let r = 77; const rnd = () => (r = (r * 48271) % 2147483647) / 2147483647, root = new T.Group(), hole = Math.atan2(HOME.y, HOME.x), list = [];
  // 見る人の前と、ロボットの居場所の前を空けて並べる
  const a0 = -PI / 2 + .62, a1 = hole - .24, b0 = hole + .24, b1 = PI * 1.5 - .62, total = a1 - a0 + b1 - b0;
  for (let i = 0; i < n; i++) { let a = a0 + total * i / (n - 1); if (a > a1) a += b0 - a1; list.push({ a, d: RING + .12 + rnd() * .22, tall: .9 + rnd() * .2, join: i ? .06 + rnd() * .62 : .05, late: (rnd() - .5) * .1, sway: rnd() * 6, up: 0, on: 0, cloth: CLOTH[floor(rnd() * CLOTH.length)], pants: PANTS[floor(rnd() * PANTS.length)], skin: SKIN[floor(rnd() * SKIN.length)], hair: HAIR[floor(rnd() * HAIR.length)], long: rnd() < .4 }); }
  const cloth = () => new T.MeshStandardMaterial({ roughness: .85 }), make = (geo, k, key) => { const m = new T.InstancedMesh(geo, cloth(), n * k); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; list.forEach((p, i) => { for (let j = 0; j < k; j++) m.setColorAt(i * k + j, new T.Color(p[key])); }); root.add(m); return m; };
  const cap = (R, L) => new T.CapsuleGeometry(R, L, 5, 12), body = make(new T.LatheGeometry([[0, 0], [.13, 0], [.165, .04], [.15, .22], [.185, .42], [.175, .5], [.09, .555], [.05, .57], [0, .575]].map(([x, y]) => new T.Vector2(x, y)), 18).scale(1, 1, .72), 1, 'cloth'), legs = make(cap(.07, 1), 2, 'pants'), shoes = make(cap(.05, .13).rotateX(PI / 2), 2, 'hair'), upper = make(cap(.05, 1), 2, 'cloth'), fore = make(cap(.038, 1), 2, 'skin'), hand = make(new T.SphereGeometry(.05, 10, 8).scale(.6, 1, 1.1), 2, 'skin'), neck = make(cap(.045, .08), 1, 'skin'), head = make(new T.SphereGeometry(.105, 18, 14).scale(.9, 1.14, 1), 1, 'skin'), hair = make(new T.SphereGeometry(.116, 18, 12, 0, PI * 2, 0, PI * .52).scale(.93, 1.12, 1.03).rotateX(-.42), 1, 'hair');
  const O = new T.Object3D(), A = new T.Vector3(), B = new T.Vector3(), Y = new T.Vector3(0, 1, 0), D = new T.Vector3(), W = new T.Matrix4(), X = new T.Matrix4(), E = new T.Vector3(), H = new T.Vector3();
  const at = (m, i, x, y, z, rx = 0, rz = 0, s = 1) => { O.position.set(x, y, z); O.rotation.set(rx, 0, rz); O.scale.setScalar(s); O.updateMatrix(); m.setMatrixAt(i, X.multiplyMatrices(W, O.matrix)); };
  const limb = (m, i, a, b) => { D.subVectors(b, a); const l = D.length(); O.position.copy(a).addScaledVector(D, .5); O.quaternion.setFromUnitVectors(Y, D.divideScalar(l)); O.scale.set(1, l, 1); O.updateMatrix(); m.setMatrixAt(i, X.multiplyMatrices(W, O.matrix)); };
  let t = 0, joy = 0; const F = new T.Object3D();
  return { root, cheer() { joy = 1; },
    // pulse：拍の位置、steady：拍が続いているか
    update(dt, heat, pulse, steady) {
      t += dt; joy = max(0, joy - dt * .55); let clapping = 0;
      list.forEach((p, i) => {
        p.on += ((steady && heat > p.join ? 1 : 0) - p.on) * min(1, dt * 3); clapping += p.on; p.up += ((joy > .25 && (i * 7) % 5 < 3 ? 1 : 0) - p.up) * min(1, dt * 7);
        const ph = pulse + p.late - Math.round(pulse + p.late), open = (1 - exp(-ph * ph * 42)) * .17 + .012, bob = p.on * exp(-ph * ph * 20) * .03, lean = sin(t * .7 + p.sway) * .02, hop = p.up * max(0, sin(t * 9 + p.sway)) * .09;
        F.position.set(cos(p.a) * p.d, 0, -sin(p.a) * p.d); F.rotation.y = Math.atan2(-cos(p.a), sin(p.a)); F.scale.setScalar(p.tall); F.updateMatrix(); W.copy(F.matrix);
        const y = .86 - bob + hop, f = .03 + p.on * .04; at(body, i, lean, y, 0, f, -lean); at(neck, i, lean * 1.2, y + .59, f * .5); at(head, i, lean * 1.6, y + .735 - bob * .5, f * .6 + .015, .06 + bob * 3); at(hair, i, lean * 1.6, y + .75 - bob * .5, f * .6 + .008, bob * 3);
        for (const s of [-1, 1]) { const j = i * 2 + (s > 0 ? 1 : 0); limb(legs, j, A.set(lean * .8 + s * .085, y + .02, 0), B.set(s * .11, .09 + hop, .01)); at(shoes, j, s * .115, .05 + hop, .05);
          A.set(lean + s * .19, y + .47, 0); // 下ろした手、たたく手、上げた手を混ぜる
          H.set(s * .25, y - .02, .06); B.set(s * open, y + .36, .33); H.lerp(B, p.on); B.set(s * .3 + sin(t * 8 + p.sway) * .05, y + .98, .05); H.lerp(B, p.up);
          E.addVectors(A, H).multiplyScalar(.5); D.subVectors(H, A); const b = Math.sqrt(max(0, .073 - D.lengthSq() / 4)); E.x += s * b * (.45 + p.on * .35); E.y -= b * p.on * .6 * (1 - p.up); E.z -= b * .5 * (1 - p.up); limb(upper, j, A, E); limb(fore, j, E, H); at(hand, j, H.x, H.y, H.z, p.on * -.6); }
      });
      for (const m of root.children) m.instanceMatrix.needsUpdate = true; return clapping / n;
    } };
}
