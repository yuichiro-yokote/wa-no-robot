// マイクの音から、手拍子と掛け声を聞き分ける。音は保存も送信もしない
// 手拍子は「高い音が急に大きくなる」、掛け声は「低めの音がしばらく続く」で見分ける
export function createEars(rate, { onClap, onVoice }) {
  const c = Math.exp(-2 * Math.PI * 2200 / rate), d = Math.exp(-2 * Math.PI * 180 / rate); let l1 = 0, l2 = 0, l3 = 0, floor = 2e-3, prev = 0, last = -9, voice = 0, n = 0;
  return (x) => {
    let hi = 0, lo = 0;
    for (const v of x) { l1 = v + (l1 - v) * c; const h = v - l1; l2 = h + (l2 - h) * c; const g = h - l2; hi += g * g; l3 = v + (l3 - v) * d; const m = l1 - l3; lo += m * m; }
    hi = Math.sqrt(hi / x.length); lo = Math.sqrt(lo / x.length); n += x.length; const t = n / rate, dt = x.length / rate;
    if (hi > .012 && hi > floor * 5 && hi > prev * 1.8 && t - last > .16) { last = t; onClap(Math.min(1, hi * 8)); }
    prev = Math.max(hi, prev * .6); floor += (Math.min(hi, floor * 4 + 1e-4) - floor) * Math.min(1, dt * (hi < floor ? 4 : .7)); floor = Math.max(floor, 5e-4);
    voice = lo > .035 && lo > hi * 1.5 && t - last > .12 ? voice + dt : Math.max(0, voice - dt * 3); if (voice > .15) onVoice(Math.min(1, lo * 6), dt);
  };
}
