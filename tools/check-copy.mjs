// 輪の外で止まって振りをまねる間、転ばないか。踊り8種 × 近さ2段。使い方：node tools/check-copy.mjs <踊り,踊り> [秒]
import fs from 'node:fs'; import load from '../vendor/mujoco/mujoco.js'; import { createWorld } from '../src/world.js'; import { readDance } from '../src/dancer.js'; import { DANCES } from '../src/dance.js'; import { createHeart } from '../src/heart.js';
const buf = (f) => { const b = fs.readFileSync(f); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); }, mj = await load(), g1 = JSON.parse(fs.readFileSync('assets/robot/g1.json')), W = buf('assets/robot/walk.bin'), sec = +(process.argv[3] ?? 45); let bad = 0;
for (const d of DANCES.filter((d) => process.argv[2].split(',').includes(d.id))) for (const heat of [.42, .6]) {
  const w = createWorld(mj, g1, W, { level: 0 }), h = createHeart(w, { random: () => .3 }); h.ready.set(d.id, readDance(JSON.parse(fs.readFileSync(`assets/dance/${d.file}.json`)), buf(`assets/dance/${d.file}.bin`))); let next = 0, s = 0, n = 0, on = {}; const b = d.bpm > 135 ? d.bpm / 2 : d.bpm;
  h.onEvent = (e) => { on[e] = (on[e] ?? 0) + 1; }; while (h.t < sec) { if (h.t >= next) { h.clap(); next += 60 / b; } if (h.t > 3) h.heat = heat; h.step(); if (h.t > 14) { s += h.raw; n++; } }
  if (h.falls) bad++; console.log(h.falls ? '不合格' : '合格', d.id.padEnd(9), `${h.level}段目 転倒${h.falls}回 そろい具合${(s / n * 100).toFixed(0)}%`); w.data.delete(); w.model.delete();
}
process.exit(bad ? 1 : 0);
