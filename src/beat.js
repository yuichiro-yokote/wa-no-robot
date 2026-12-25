// 手拍子の時刻から、速さ（1分あたりの拍）と、次の拍がいつ来るかを割り出す
export function createBeat() {
  const hits = []; let pos = 0, at = 0;
  const b = {
    bpm: 0, last: -99, count: 0,
    // 手拍子が1つ来た。同じ音を2回数えないよう、直後のものは捨てる
    clap(t) {
      if (t - b.last < .16) return false;
      if (t - b.last > 2.2) hits.length = 0; // 間が空いたら、数え直す
      if (b.bpm) { b.move(t); const e = pos - Math.round(pos); pos -= e * .6; }
      b.last = t; b.count++; hits.push(t); if (hits.length > 7) hits.shift(); if (hits.length < 3) return true;
      const gap = hits.slice(1).map((v, i) => v - hits[i]), mid = [...gap].sort((x, y) => x - y)[gap.length >> 1], good = gap.filter((g) => Math.abs(g / mid - 1) < .2);
      if (mid < .25 || mid > 1.6 || good.length < gap.length * .6) return true; // ばらばらなときは、前の速さのまま
      if (!b.bpm) { pos = 0; at = t; } b.bpm = 60 / (good.reduce((s, g) => s + g, 0) / good.length); return true;
    },
    move(t) { if (b.bpm) pos += (t - at) * b.bpm / 60; at = t; return pos; },
    active: (t) => t - b.last < 2.2,
    // 曲から割り出した速さと拍の位置を、そのまま使う
    follow(t, bpm, p) { b.bpm = bpm; pos = p; at = b.last = t; hits.length = 0; },
  };
  return b;
}
