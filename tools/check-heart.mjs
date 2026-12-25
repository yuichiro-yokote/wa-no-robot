// 画面なしで、手拍子に合わせて輪に入り、踊り、静かになると戻るかを確かめる。使い方：node tools/check-heart.mjs <種,種>
import fs from 'node:fs'; import load from '../vendor/mujoco/mujoco.js'; import { createWorld } from '../src/world.js'; import { readDance } from '../src/dancer.js'; import { DANCES } from '../src/dance.js'; import { createHeart, RING, HOME } from '../src/heart.js';
const buf = (f) => { const b = fs.readFileSync(f); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); }, mj = await load(), g1 = JSON.parse(fs.readFileSync('assets/robot/g1.json')), W = buf('assets/robot/walk.bin'); let bad = 0;
const ok = (v, s) => { if (!v) bad++; return `${v ? '合格' : '不合格'} ${s}`; };
for (const seed of (process.argv[2] ?? '1').split(',').map(Number)) {
  let r = seed * 7919; const random = () => (r = (r * 48271) % 2147483647) / 2147483647, w = createWorld(mj, g1, W, { level: 0 }), h = createHeart(w, { random }); for (const d of DANCES) h.ready.set(d.id, readDance(JSON.parse(fs.readFileSync(`assets/dance/${d.file}.json`)), buf(`assets/dance/${d.file}.bin`)));
  const log = []; h.onEvent = (e) => log.push(`${h.t.toFixed(0)}秒:${e}${e === 'dance' ? '(' + h.move.id + ')' : ''}`); let far = 0, clapAt = 0;
  const run = (sec, bpm, each) => { const end = h.t + sec; clapAt = h.t; while (h.t < end) { if (bpm && h.t >= clapAt) { h.clap(); clapAt += 60 / bpm * (1 + (random() - .5) * .08); } h.step(); if (h.mode === 'dance') far = Math.max(far, Math.hypot(w.x, w.y)); each?.(); } };
  const out = []; run(8, 0); out.push(ok(Math.hypot(w.x - HOME.x, w.y - HOME.y) < .35 && h.mode === 'edge', '手拍子がなければ、輪の外で待つ'));
  const a = 84 + random() * 40, b = a * (random() < .5 ? .88 : 1.13); run(32, a); out.push(ok(h.danced > 0 || h.mode === 'dance', `${a.toFixed(0)}拍/分で踊り出す`));
  const err = (bpm) => { const e = []; let hold = 0; return { each: () => { hold = h.mode === 'dance' && w.dancer.frame > 0 ? hold + 1 : 0; if (hold > 250) { const p = h.dancePulse(); e.push([Math.abs(h.bpm / bpm - 1), 0]); } }, get v() { return e.length ? e.reduce((s, x) => s + x[0], 0) / e.length : NaN; }, n: e }; };
  const e1 = err(b); run(40, b, e1.each); out.push(ok(!(e1.v > .07), `${b.toFixed(0)}拍/分に変えると踊りもついてくる（速さの差の平均${(e1.v * 100).toFixed(1)}%）`));
  run(45, 0); out.push(ok(h.mode === 'edge' && Math.hypot(w.x, w.y) > RING + .5, `静かになると輪の外へ戻る（中心から${Math.hypot(w.x, w.y).toFixed(1)}m）`));
  out.push(ok(h.falls === 0, `転倒${h.falls}回`), ok(far < RING - .55, `踊る間、中心から最大${far.toFixed(2)}m`)); console.log(`種${seed}\n  ` + out.join('\n  ') + '\n  ' + log.join(' ')); w.data.delete(); w.model.delete();
}
process.exit(bad ? 1 : 0);
