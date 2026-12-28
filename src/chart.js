// 太鼓の譜面。1小節（4拍）を8つに割る。d 面、k ふち、D・K 大きい音符、R 連打の始まり、= 連打の続き、. 休み
// むずかしさ：0 面だけ（この間は、たたく速さに譜面が合わせる）、1 周りの人が踊り出した、2 ロボットと踊っている、3 そろった
const BARS = [['D.d.d.d.'], ['d.d.k...', 'd.k.d.k.', 'd.d.d.k.', 'd.d.k.k.', 'D...d.k.'], ['d.d.ddk.', 'd.k.ddk.', 'ddk.ddk.', 'd.ddd.k.', 'd.kkd.k.', 'd.d.dkd.'], ['ddkdddk.', 'd.kkddk.', 'ddkkddk.', 'dkddkdd.', 'd.ddkdk.', 'ddd.kkk.']];
const LAST = ['D.d.d.d.', 'd.d.D...', 'ddk.D...', 'ddkkD.K.'], ROLL = 'R=====..'; // 4小節ごとの締めと、8小節ごとの連打
export const GOOD = .065, OK = .13, BAD = .18; // 良、可、不可とみなす幅（秒）
export function createChart(seed = Math.random()) {
  const bars = new Map(), judged = new Map(), log = []; let ease = 0, seen = null;
  const hash = (n) => { const v = Math.sin((n + 1) * 127.1 + seed * 311.7) * 43758.5453; return v - Math.floor(v); };
  const c = {
    level: 0, combo: 0, judged, get ease() { return ease; },
    // 小節は、初めて画面に入るときに決め、あとから変えない
    bar(b) { if (!bars.has(b)) { const lv = Math.max(0, c.level - ease), m = ((b % 8) + 8) % 8, s = lv > 1 && m === 7 ? ROLL : m % 4 === 3 ? LAST[lv] : BARS[lv][Math.floor(hash(b) * BARS[lv].length)]; bars.set(b, { lv, s }); } return bars.get(b); },
    // key は8分音符の番号（拍の2倍）
    note(key) { const b = Math.floor(key / 8), { s } = c.bar(b), i = key - b * 8, t = s[i]; if (t === '.' || t === '=') return null; const L = t.toLowerCase(); let len = 0; if (t === 'R') { len = 1; while (s[i + len] === '=') len++; } return { key, kind: L === 'd' ? 'don' : L === 'k' ? 'ka' : 'roll', big: t === 'D' || t === 'K', len }; },
    roll(pos) { for (let k = Math.floor(pos * 2 + .3), j = 0; j < 8; j++, k--) { const n = c.note(k); if (n?.kind === 'roll' && pos * 2 <= k + n.len + .3) return n; } return null; },
    level0: (pos) => c.bar(Math.floor(pos / 4)).lv === 0,
    // 8つ続けて見て、半分外したら1段やさしく、全部当てたら1段戻す
    mark(ok) { log.push(ok); c.combo = ok ? c.combo + 1 : 0; if (log.length > 8) log.shift(); if (log.filter((v) => !v).length >= 4) { ease = Math.min(3, ease + 1); log.length = 0; } else if (log.length === 8 && log.every(Boolean) && ease) { ease--; log.length = 0; } },
    // たたいた。kind が null なら、どちらの音符にも当たる。返す値：{ how: 良 good・可 ok・不可 bad・連打 roll・空振り free, note, e: ずれ（秒、遅いと正） }
    hit(pos, bpm, kind = null) {
      let best = null, e = 9; for (let k = Math.floor(pos * 2) - 2; k <= pos * 2 + 2; k++) { if (judged.has(k)) continue; const n = c.note(k), d = (pos - k / 2) * 60 / bpm; if (n && n.kind !== 'roll' && (!kind || kind === n.kind) && Math.abs(d) < Math.abs(e)) { best = n; e = d; } }
      const a = Math.abs(e); if (best && a <= BAD) { const how = a <= GOOD ? 'good' : a <= OK ? 'ok' : 'bad'; judged.set(best.key, how); c.mark(how !== 'bad'); return { how, note: best, e }; }
      const r = c.roll(pos); return r ? { how: 'roll', note: r, e: 0 } : { how: 'free', note: null, e: 0 };
    },
    // たたかれずに通り過ぎた音符を返す。active でないとき（手を止めているとき）は数えない
    pass(pos, bpm, active) {
      if (seen !== null && (pos < seen - .75 || pos > seen + 2)) { judged.clear(); bars.clear(); seen = null; } // 曲が替わるなどして、位置が大きく動いた
      const now = Math.floor((pos - (OK + .02) * bpm / 60) * 2), out = []; if (seen !== null) for (let k = Math.floor((seen - (OK + .02) * bpm / 60) * 2) + 1; k <= now; k++) { const n = c.note(k); if (n && n.kind !== 'roll' && !judged.has(k)) { judged.set(k, 'miss'); if (active) { c.mark(false); out.push(n); } else c.combo = 0; } }
      seen = Math.max(seen ?? pos, pos); for (const k of judged.keys()) if (k < now - 16) judged.delete(k); for (const b of bars.keys()) if (b < pos / 4 - 4) bars.delete(b); return out;
    },
  }; return c;
}
