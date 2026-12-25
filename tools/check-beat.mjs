// 拍の目安の確かめ。目安に合わせてたたく人と、自分の速さでたたく人を、乱れを付けて試す。使い方：node tools/check-beat.mjs
import { createBeat } from '../src/beat.js';
let bad = 0, r = 7; const rnd = () => (r = (r * 48271) % 2147483647) / 2147483647, g = () => Math.sqrt(-2 * Math.log(rnd() + 1e-9)) * Math.cos(2 * Math.PI * rnd()), ok = (v, s) => { if (!v) bad++; console.log(v ? '合格' : '不合格', s); }, N = 300;
for (const [name, bias, sd, every] of [['目安どおり', 0, .03, 1], ['いつも0.04秒早い', -.04, .03, 1], ['いつも0.05秒遅い', .05, .03, 1], ['乱れが大きい人', 0, .06, 1], ['見てからたたく人（0.09秒遅い）', .09, .03, 1], ['1拍おき', 0, .03, 2]]) {
  let worst = 0, moved = 0, miss = 0, n = 0; for (let k = 0; k < N; k++) { const b = createBeat(); let t = 3, next = null, slip = bias + sd * g(); while (t < 40) { const p = b.move(t); if (next === null) next = Math.ceil(p); if (p >= next + slip * b.bpm / 60) { b.clap(t); next += every; slip = bias + sd * g(); n++; if (Math.abs(b.err) > .2) miss++; } t += .005; } const d = Math.abs(b.bpm / 108 - 1); worst = Math.max(worst, d); if (d > .05) moved++; }
  ok(moved / N < .03 && miss / n < .01, `${name}：37秒後の目安が動いたのは${N}人中${moved}人（最大${(worst * 100).toFixed(1)}%）、拍を外れた手拍子${(miss / n * 100).toFixed(2)}%`);
}
for (const own of [72, 84, 96, 104, 110, 116, 124, 140]) { let slow = 0, e = 0; for (let k = 0; k < N; k++) { const b = createBeat(); let t = 3 + rnd(), i = 0, hit = 99; for (; i < 30; i++) { b.clap(t + .015 * g()); if (hit > 90 && Math.abs(b.bpm / own - 1) < .05) hit = i + 1; t += 60 / own; } slow += hit / N; e = Math.max(e, Math.abs(b.bpm / own - 1)); } ok(slow < (Math.abs(own / 108 - 1) > .1 ? 9 : 13) && e < .06, `自分の速さ${own}拍/分：平均${slow.toFixed(1)}回目で合い、最後の差は最大${(e * 100).toFixed(1)}%`); }
process.exit(bad ? 1 : 0);
