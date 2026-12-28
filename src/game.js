// 1回の勝負。ロボットを輪に呼び（call）、1曲を最後まで踊りきらせる（dance）。画面なしでも動く
// 外すと、ロボットは実際に横から押されてよろける。ふらつきがたまりきると強く押され、転ぶかどうかは物理計算で決まる
export const COURSES = { // bpm：拍の速さ、lv：踊りの前半と後半の刻みの細かさ、sway：1回外したときのふらつき、cold：輪に呼ぶ間に外すと冷める量、need：星に要る見せ場の回数
  roji: { bpm: 96, dance: 'hiphop', hard: 'やさしい', lv: [1, 2], sway: .1, cold: .02, need: 1 },
  okujo: { bpm: 108, dance: 'shuffle', hard: 'ふつう', lv: [2, 2], sway: .16, cold: .03, need: 2 },
  matsuri: { bpm: 116, dance: 'party', hard: '長い', lv: [2, 3], sway: .17, cold: .035, need: 3 },
  live: { bpm: 138, dance: 'broadway', hard: 'むずかしい', lv: [2, 3], sway: .2, cold: .04, need: 3 },
};
export const CALL = 45, SHOW = 16, ACC = .9, LOOP = 16; // 呼ぶ時間（秒）、見せ場の長さ（拍）、星に要る合わせた割合、見せ場が1つたまる回数
const CALM = { good: .03, ok: .01 }, NUDGE = [110, 90], REST = .8, SHOVE = 850, HOLD = .12; // 合わせたときのふらつきの戻り、押す強さ（N）、続けて押すまでに空ける時間（秒。立て直す前に重ねて押すと、弱い力でも転ぶ）。踊りの最中は320Nまでほぼ転ばず、550Nでほぼ転ぶ
const { min, max, floor } = Math;
export function createGame({ heart, world, chart, on = () => {} }) {
  const g = { state: 'menu', id: 'roji', playing: false }; let pushed = -9, beat0 = 0, edge = 0, sum = 0, cnt = 0;
  const clear = () => Object.assign(g, { score: 0, sway: 0, left: CALL, stock: 0, show: 0, showFrom: null, slips: 0, shows: 0, tried: 0, good: 0, ok: 0, miss: 0, top: 0, part: 0, sync: 0, bonus: 0 }); clear();
  const enter = (s) => { g.state = s; g.playing = s === 'call' || s === 'dance'; chart.quiet = !(g.playing || s === 'free'); on('state', s); };
  const push = (F, side) => { world.push = { force: side ? [F * side, F * .15, 0] : [0, F, 0], left: HOLD }; };
  const shove = (side) => { const d = Math.hypot(world.x, world.y) || 1, k = min(1, d / .5), x = -world.x / d * k + (side || 1) * (1 - k), y = -world.y / d * k, n = Math.hypot(x, y) || 1; world.push = { force: [SHOVE * x / n, SHOVE * y / n, 0], left: HOLD }; }; // 最後の一押しは輪の内側へ。外へ流れて、立っている人に重ならないように
  const end = (how) => { if (!g.playing) return; const all = g.good + g.ok + g.miss, acc = all ? (g.good + g.ok) / all : 0, done = how === 'done'; g.sync = cnt ? sum / cnt : 0; if (done) { g.bonus = 3000 + Math.round(g.sync * 50) * 100; g.score += g.bonus; } g.result = { how, score: g.score, acc, part: done ? 1 : g.part, sync: g.sync, top: g.top, good: g.good, ok: g.ok, miss: g.miss, stars: [done, done && acc >= ACC, g.shows >= COURSES[g.id].need] }; enter('end'); on('end', g.result); };
  Object.assign(g, {
    menu() { enter('menu'); }, free() { enter('free'); },
    start(id = g.id) { g.id = id; const C = COURSES[id]; clear(); edge = sum = cnt = 0; chart.reset(); heart.restart(C.bpm, C.dance); heart.lie = 3.6; /* 結果が出るまでは、倒れたまま */ beat0 = heart.beat.move(heart.t); enter('call'); },
    // how：good・ok・bad・free（空振り）。side：外した光が来た側。-1 左、1 右、0 両側。easy：左右を分けずにたたいた（点は半分）
    judge(how, side = 0, easy = false) {
      if (!g.playing) return; if (how === 'bad') return g.slip(side); if (how === 'free') { g.sway = min(.95, g.sway + (g.state === 'dance' ? .03 : 0)); return; }
      const v = (how === 'good' ? 100 : 50) * g.mult * (g.show > 0 ? 2 : 1) * (easy ? .5 : 1); g.score += v; g.last = v; g[how]++; g.top = max(g.top, chart.combo); if (!edge) g.sway = max(0, g.sway - CALM[how]); heart.feed(g.state === 'call' ? how === 'good' ? .055 : .035 : .02);
      if (chart.combo % LOOP === 0 && g.stock < 2) { g.stock++; on('stock', g.stock); }
    },
    slip(side = 0) {
      if (!g.playing) return; g.miss++; if (g.state === 'call') { heart.feed(-COURSES[g.id].cold, false); on('slip', 0); return; } if (edge) return;
      if (g.show > 0 && ++g.slips > 1) { g.show = 0; on('broke'); }
      g.sway = min(1, g.sway + COURSES[g.id].sway * (g.show > 0 ? 1.6 : 1)); on('slip', g.sway); if (g.sway >= 1) { edge = 1.6; shove(-side); on('edge'); } else if (heart.t - pushed > REST) { pushed = heart.t; push(NUDGE[0] + NUDGE[1] * g.sway, -side); } // 左から来た光を外すと、左から押される
    },
    // 見せ場。次の小節の頭から16拍、得点が2倍になる。外してよいのは1回まで
    cue(pos) { if (g.state !== 'dance' || !g.stock || g.show > 0 || g.showFrom !== null || g.part > .97) return false; g.stock--; g.tried++; g.showFrom = Math.ceil((pos + .5) / 4) * 4; on('cue'); return true; },
    update(dt, pos) {
      if (!g.playing) return; const C = COURSES[g.id];
      if (g.state === 'call') { chart.level = pos - beat0 < 8 ? 0 : 1; if (heart.mode === 'dance') { g.score += Math.round(g.left) * 100; g.sway = 0; enter('dance'); return; } const count = heart.lead && heart.lead.startAt !== null; if (!count) g.left = max(0, g.left - dt); if (!g.left) end('late'); return; }
      heart.heat = max(heart.heat, .6); const D = world.dancer; if (D.on && heart.mode === 'dance') g.part = max(g.part, min(1, D.frame / heart.ready.get(heart.move.id).m.T)); sum += heart.sync * dt; cnt += dt;
      if (g.showFrom !== null && pos >= g.showFrom) { g.show = SHOW; g.slips = 0; g.until = g.showFrom + SHOW; g.showFrom = null; on('show'); }
      if (g.show > 0) { g.show = max(0, g.until - pos); if (!g.show) { g.shows++; g.score += 2000; on('made'); } }
      chart.level = g.show > 0 || g.showFrom !== null ? 3 : C.lv[g.part < .5 ? 0 : 1];
      if (edge && !(edge = max(0, edge - dt)) && !world.fallen) { g.sway = .6; on('saved'); } // 強く押されても、まれに踏みとどまる
    },
    // heart からの知らせ
    heard(e) { if (e === 'fall') end('fall'); else if (e === 'finish') { if (g.show > 0) { g.show = 0; g.shows++; g.score += 2000; } end('done'); } },
  });
  Object.defineProperty(g, 'mult', { get: () => min(4, 1 + floor(chart.combo / LOOP)) }); chart.quiet = true; return g; // mult：続いた回数で、点が4倍まで増える
}
