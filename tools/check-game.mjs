// 画面なしで、上手さの違う自動プレイヤーに勝負をさせ、難しさのつり合いを確かめる。使い方：node tools/check-game.mjs <舞台,舞台> [種,種]
import fs from 'node:fs'; import load from '../vendor/mujoco/mujoco.js'; import { createWorld } from '../src/world.js'; import { readDance } from '../src/dancer.js'; import { DANCES } from '../src/dance.js'; import { createHeart } from '../src/heart.js'; import { createChart } from '../src/chart.js'; import { createGame, COURSES } from '../src/game.js';
const buf = (f) => { const b = fs.readFileSync(f); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); }, mj = await load(), g1 = JSON.parse(fs.readFileSync('assets/robot/g1.json')), W = buf('assets/robot/walk.bin'); let bad = 0; const ok = (v, s) => { if (!v) bad++; console.log(v ? '合格' : '不合格', s); };
// sd：たたく時刻の乱れ（秒）、skip：見のがす割合、trip：続けて4つ見のがす、つまずきの割合、cue：見せ場を仕掛けるか
const BOTS = { 完ぺき: { sd: 0, skip: 0, cue: true }, 上手: { sd: .035, skip: .03, cue: true }, ふつう: { sd: .055, skip: .06, trip: .012, cue: true }, 苦手: { sd: .075, skip: .14, trip: .02, cue: false }, 放置: { sd: 0, skip: 1 }, 途中で放置: { sd: .03, skip: 0, quit: true } };
const only = process.argv[4]?.split(','), sum = {};
for (const id of (process.argv[2] ?? Object.keys(COURSES).join()).split(',')) for (const seed of (process.argv[3] ?? '1').split(',').map(Number)) for (const [name, B] of Object.entries(BOTS)) {
  if (only && !only.includes(name)) continue; let r = seed * 7919 + name.length * 31; const rnd = () => (r = (r * 48271) % 2147483647) / 2147483647, gauss = () => Math.sqrt(-2 * Math.log(rnd() || 1e-9)) * Math.cos(6.283 * rnd());
  const w = createWorld(mj, g1, W, { level: 0 }), h = createHeart(w, { random: rnd }), c = createChart(rnd()), ev = []; h.ready.set(COURSES[id].dance, readDance(...((d) => [JSON.parse(fs.readFileSync(`assets/dance/${d.file}.json`)), buf(`assets/dance/${d.file}.bin`)])(DANCES.find((d) => d.id === COURSES[id].dance))));
  const g = createGame({ heart: h, world: w, chart: c, on: (e) => ev.push(e) }); h.onEvent = (e) => g.heard(e); g.start(id); const t0 = h.t, plan = []; let k = null, trip = 0, max = 0, early = false, called = 0;
  while (g.playing && h.t - t0 < 140) {
    h.step(); if (!g.playing) break; const pos = h.beat.move(h.t), bps = h.beat.bpm / 60; if (k === null) k = Math.ceil(pos * 2) + 2;
    while (k / 2 < pos + .6) { const n = c.note(k); if (n && rnd() < (B.trip ?? 0)) trip = 4; if (n && !(trip && trip--) && rnd() >= B.skip && !(B.quit && g.part > .3)) plan.push([k / 2 + gauss() * B.sd * bps, n.kind === 'clap' ? 'clap' : 'step']); k++; } plan.sort((a, b) => a[0] - b[0]);
    while (plan.length && plan[0][0] <= pos) { const [at, kind] = plan.shift(), x = c.hit(at, h.beat.bpm, kind); g.judge(x.how, x.note?.kind === 'step' ? -1 : x.note?.kind === 'clap' ? 1 : 0); }
    for (const n of c.pass(pos, h.beat.bpm, true)) g.slip(n.kind === 'step' ? -1 : n.kind === 'clap' ? 1 : 0);
    if (B.cue && g.sway < .3) g.cue(pos); g.update(.02, pos); if (g.state === 'dance') { called ||= h.t - t0; max = Math.max(max, g.sway); } if (w.fallen && g.sway < 1 && g.playing) early = true; // ふらつきが満ちる前に転んだ
  }
  const R = g.result, far = Math.hypot(w.x, w.y); (sum[name] ??= []).push(R.how); early = R.how === 'fall' && !ev.includes('edge');
  console.log(`  ${id} 種${seed} ${name}：${{ done: '踊りきった', fall: '転んだ', late: '時間切れ' }[R.how]} ${R.score}点 星${R.stars.map((v) => v ? '★' : '☆').join('')} 合わせた${(R.acc * 100).toFixed(0)}% 踊り${(R.part * 100).toFixed(0)}% そろい${(R.sync * 100).toFixed(0)}% 呼ぶ${called.toFixed(0)}秒 全${(h.t - t0).toFixed(0)}秒 最大${R.top}回 ふらつき最大${max.toFixed(2)} 見せ場${g.shows}/${g.tried}${ev.includes('saved') ? ' 踏みとどまった' : ''}${early ? ' ※満ちる前に転倒' : ''}${R.how === 'fall' ? ` 倒れた所：真ん中から${far.toFixed(1)}m` : ''}`);
  if (name === '完ぺき') ok(R.how === 'done' && R.stars.every(Boolean), `${id}：完ぺきなら、星が3つそろう`); if (name === '上手') ok(R.how === 'done', `${id}：上手なら踊りきる`); if (name === '放置') ok(R.how === 'late', `${id}：何もしないと、輪に入れずに終わる`); if (name === '途中で放置') ok(R.how === 'fall', `${id}：踊りの途中でやめると転ぶ`);
  w.data.delete(); w.model.delete();
}
console.log(JSON.stringify(sum)); process.exit(bad ? 1 : 0);
