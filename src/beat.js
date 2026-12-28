// 拍の目安。はじめは決まった速さで進み、手拍子が明らかに違う速さで続いたら、そちらに合わせる
const mean = (a) => a.reduce((s, x) => s + x, 0) / a.length;
// 目安からのずれ y が、1回ごとにどれだけ流れているか。slope：1回あたりの流れ、sure：乱れに対してどれだけはっきりしているか
const drift = (y) => { const n = y.length, c = (n - 1) / 2, m = mean(y); let xy = 0, xx = 0, r = 0; for (let i = 0; i < n; i++) { xy += (i - c) * (y[i] - m); xx += (i - c) ** 2; } const slope = xy / xx; for (let i = 0; i < n; i++) r += (y[i] - m - slope * (i - c)) ** 2; return { n, slope, sure: Math.abs(slope) / Math.sqrt((r / (n - 2) + 4e-4) / xx) }; };
export function createBeat({ bpm = 108 } = {}) {
  const hits = [], errs = []; let pos = 0, at = 0;
  const b = {
    bpm, last: -99, count: 0, err: 0, // err：直前の手拍子が、いちばん近い拍からずれた秒。遅いと正
    // 手拍子が1つ来た。同じ音を2回数えないよう、直後のものは捨てる
    clap(t) {
      if (t - b.last < .16) return false;
      if (t - b.last > 2.2) hits.length = errs.length = 0; // 間が空いたら、数え直す
      b.move(t); const e = pos - Math.round(pos); b.err = e * 60 / b.bpm; b.last = t; b.count++;
      hits.push(t); if (hits.length > 18) hits.shift(); errs.push(e); if (errs.length > 5) errs.shift(); if (hits.length < 4) return true;
      const gap = hits.slice(-6).slice(1).map((v, i) => v - hits.slice(-6)[i]), mid = [...gap].sort((x, y) => x - y)[gap.length >> 1], good = gap.filter((g) => Math.abs(g / mid - 1) < .25);
      if (mid < .25 || mid > 1.6 || good.length < gap.length * .6) return true; // ばらばらなときは、目安のまま
      // 目安の近くで乱れているだけなら動かさない。ずれが同じ向きに流れ続けたら、別の速さでたたいている
      const every = mid * b.bpm / 60 > 1.67 ? 2 : 1, y = hits.map((v, i) => (v - hits[0]) * b.bpm / 60 - i * every); // every：1拍おきにたたいているときは2
      for (const [n, far, sure] of [[4, .4, 9], [6, .45, 6], [12, .4, 5], [18, .33, 5]]) { if (y.length < n) break; /* 何回分を見るか、流れの合計（拍）、はっきりしている度合い */ const d = drift(y.slice(-n)); if (Math.abs(d.slope) * (n - 1) < far || d.sure < sure) continue; b.bpm *= every / (every + d.slope); pos = Math.round(pos); hits.splice(0, hits.length - 3); errs.length = 0; return true; }
      if (errs.length > 4 && Math.abs(mean(errs)) > .25) { pos -= mean(errs); errs.length = 0; } // 速さは同じで、拍の頭が違う
      return true;
    },
    move(t) { pos += (t - at) * b.bpm / 60; at = t; return pos; },
    touch(t) { b.last = t; b.count++; }, // 譜面の音符をたたいた。速さは割り出さない
    active: (t) => t - b.last < 2.2,
    // 曲から割り出した速さと拍の位置を、そのまま使う
    follow(t, v, p) { b.bpm = v; pos = p; at = b.last = t; hits.length = errs.length = 0; },
  };
  return b;
}
