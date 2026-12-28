// 輪を伝ってくる拍。1小節（4拍）を8つに割る。l 左から来る足ぶみ、r 右から来る手拍子、x 両側から同時、. 休み
// むずかしさ：0 1拍に1つ（この間は、たたく速さに拍が合わせ、左右は問わない）、1 周りの人が踊り出した、2 ロボットと踊っている、3 そろった
const BARS = [['l.r.l.r.'], ['l.r.l.r.', 'l.l.r...', 'l.r.r...', 'l...r.r.'], ['l.r.llr.', 'l.l.r.r.', 'llr.l.r.', 'l.rrl.r.', 'l.r.l.rr'], ['llr.llr.', 'l.rrl.rr', 'l.rl.rr.', 'llrrl.r.', 'l.rlr.r.']];
const LAST = ['l.r.l.r.', 'l.r.x...', 'llr.x...', 'llrrx.x.'], ALL = 'x.x.x.x.', KIND = { l: 'step', r: 'clap', x: 'both' }; // 4小節ごとの締めと、8小節ごとの「全員で」
export const GOOD = .065, OK = .13, BAD = .18; // ぴったり、少しずれた、外れとみなす幅（秒）
export function createChart(seed = Math.random()) {
  const bars = new Map(), judged = new Map(), log = []; let ease = 0, seen = null;
  const hash = (n) => { const v = Math.sin((n + 1) * 127.1 + seed * 311.7) * 43758.5453; return v - Math.floor(v); };
  const c = {
    level: 0, combo: 0, quiet: false, judged, // quiet：光を出さない（メニューや結果の画面）
    reset() { bars.clear(); judged.clear(); log.length = ease = c.combo = c.level = 0; seen = null; }, get ease() { return ease; },
    // 小節は、初めて画面に入るときに決め、あとから変えない
    bar(b) { if (!bars.has(b)) { const lv = Math.max(0, c.level - ease), m = ((b % 8) + 8) % 8, s = lv > 1 && m === 7 ? ALL : m % 4 === 3 ? LAST[lv] : BARS[lv][Math.floor(hash(b) * BARS[lv].length)]; bars.set(b, { lv, s }); } return bars.get(b); },
    // key は8分音符の番号（拍の2倍）
    note(key) { if (c.quiet) return null; const b = Math.floor(key / 8), { s, lv } = c.bar(b), kind = KIND[s[key - b * 8]]; return kind ? { key, kind, any: kind === 'both' || lv === 0 } : null; },
    level0: (pos) => c.bar(Math.floor(pos / 4)).lv === 0,
    // 8つ続けて見て、半分外したら1段やさしく、全部当てたら1段戻す
    mark(ok) { log.push(ok); c.combo = ok ? c.combo + 1 : 0; if (log.length > 8) log.shift(); if (log.filter((v) => !v).length >= 4) { ease = Math.min(3, ease + 1); log.length = 0; } else if (log.length === 8 && log.every(Boolean) && ease) { ease--; log.length = 0; } },
    // たたいた。kind が null なら、左右どちらにも当たる。返す値：{ how: ぴったり good・少しずれた ok・外れ bad・空振り free, note, e: ずれ（秒、遅いと正） }
    hit(pos, bpm, kind = null) {
      let best = null, e = 9; for (let k = Math.floor(pos * 2) - 2; k <= pos * 2 + 2; k++) { if (judged.has(k)) continue; const n = c.note(k), d = (pos - k / 2) * 60 / bpm; if (n && (!kind || n.any || kind === n.kind) && Math.abs(d) < Math.abs(e)) { best = n; e = d; } }
      const a = Math.abs(e); if (best && a <= BAD) { const how = a <= GOOD ? 'good' : a <= OK ? 'ok' : 'bad'; judged.set(best.key, how); c.mark(how !== 'bad'); return { how, note: best, e }; }
      return { how: 'free', note: null, e: 0 };
    },
    // たたかれずに通り過ぎた音符を返す。active でないとき（手を止めているとき）は数えない
    pass(pos, bpm, active) {
      if (seen !== null && (pos < seen - .75 || pos > seen + 2)) { judged.clear(); bars.clear(); seen = null; } // 曲が替わるなどして、位置が大きく動いた
      const now = Math.floor((pos - (OK + .02) * bpm / 60) * 2), out = []; if (seen !== null) for (let k = Math.floor((seen - (OK + .02) * bpm / 60) * 2) + 1; k <= now; k++) { const n = c.note(k); if (n && !judged.has(k)) { judged.set(k, 'miss'); if (active) { c.mark(false); out.push(n); } else c.combo = 0; } }
      seen = Math.max(seen ?? pos, pos); for (const k of judged.keys()) if (k < now - 16) judged.delete(k); for (const b of bars.keys()) if (b < pos / 4 - 4) bars.delete(b); return out;
    },
  }; return c;
}
