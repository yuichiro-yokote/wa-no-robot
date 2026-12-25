// 踊りの途中でやめても転ばないか。使い方：node tools/check-stop.mjs <踊り,踊り> [stand,stand] [span]
import fs from 'node:fs'; import load from '../vendor/mujoco/mujoco.js'; import { createWorld } from '../src/world.js'; import { readDance } from '../src/dancer.js'; import { DANCES } from '../src/dance.js'; import { calmFrame } from '../src/heart.js';
const buf = (f) => { const b = fs.readFileSync(f); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); }, mj = await load(), g1 = JSON.parse(fs.readFileSync('assets/robot/g1.json')), W = buf('assets/robot/walk.bin'), rules = (process.argv[3] ?? '200').split(',').map(Number), span = +(process.argv[4] ?? 150); let bad = 0;
for (const d of DANCES.filter((d) => process.argv[2].split(',').includes(d.id))) { const D = readDance(JSON.parse(fs.readFileSync(`assets/dance/${d.file}.json`)), buf(`assets/dance/${d.file}.bin`)), sum = rules.map(() => [0, 0]);
  // 1回の踊りの中で、約2.3秒ごとの時点から止めたことにして、その続きだけを別に計算する
  const w = createWorld(mj, g1, W, { level: 0 }), w2 = createWorld(mj, g1, W, { level: 0 }), S = 0x1fff, n = mj.mj_stateSize(w.model, S); w.reset(0, 0, 0); for (let i = 0; i < 60; i++) w.step(); w.danced = false; w.dancer.start(D, w.x, w.y, w.yaw);
  const stops = new Map(); for (let f0 = 60; f0 < D.m.T - 60; f0 += 115) rules.forEach((r, k) => { const f = calmFrame(D.m, f0, span, r); stops.set(f, [...(stops.get(f) ?? []), k]); });
  while (!w.danced) { w.step(); const ks = stops.get(w.dancer.frame); if (!ks) continue; w2.reset(0, 0, 0); w2.data.qpos.set(w.data.qpos); w2.data.qvel.set(w.data.qvel); w2.data.ctrl.set(w.data.ctrl); mj.mj_forward(w2.model, w2.data); w2.walker.reset(); let fell = false; for (let i = 0; i < 200 && !fell; i++) { w2.step(); fell = w2.fallen; } for (const k of ks) { sum[k][1]++; if (fell) sum[k][0]++; } }
  console.log(d.id.padEnd(9), rules.map((r, k) => `stand=${r}：転倒${sum[k][0]}/${sum[k][1]}`).join('  ')); bad += sum.at(-1)[0]; }
process.exit(bad ? 1 : 0);
