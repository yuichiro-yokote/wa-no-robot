// 曲の拍を割り出す。音はこの端末の中だけで調べ、保存も送信もしない
// 手順：音の立ち上がりの強さを並べる → 繰り返しの間隔から速さを決める → その間隔に近い山を結んで拍にする
const RATE = 11025, SIZE = 512, HOP = 110, FPS = RATE / HOP, { min, max, floor, round, log, log2, exp, abs, sqrt, cos, sin, PI } = Math;
const COS = Float32Array.from({ length: SIZE / 2 }, (_, i) => cos(2 * PI * i / SIZE)), SIN = Float32Array.from({ length: SIZE / 2 }, (_, i) => -sin(2 * PI * i / SIZE)), WIN = Float32Array.from({ length: SIZE }, (_, i) => .5 - .5 * cos(2 * PI * i / SIZE)), REV = Uint16Array.from({ length: SIZE }, (_, i) => { let r = 0; for (let b = 1; b < SIZE; b <<= 1) { r = r << 1 | i & 1; i >>= 1; } return r; });
const EDGE = [0, 2, 4, 6, 9, 13, 18, 25, 35, 49, 68, 95, 132, 184, 256];
export function fold(x, rate) { // 11025Hz に落とす
  const k = rate / RATE, n = floor(x.length / k), y = new Float32Array(n); for (let i = 0; i < n; i++) { const a = floor(i * k), b = max(a + 1, floor((i + 1) * k)); let s = 0; for (let j = a; j < b; j++) s += x[j]; y[i] = s / (b - a); } return y;
}
function onset(x) {
  const n = max(0, floor((x.length - SIZE) / HOP)), all = new Float32Array(n), low = new Float32Array(n), re = new Float32Array(SIZE), im = new Float32Array(SIZE), B = EDGE.length - 1, prev = new Float32Array(B); let loud = 0;
  for (let f = 0; f < n; f++) {
    for (let i = 0; i < SIZE; i++) { re[REV[i]] = x[f * HOP + i] * WIN[i]; im[i] = 0; }
    for (let s = 2; s <= SIZE; s <<= 1) { const h = s >> 1, q = SIZE / s; for (let a = 0; a < SIZE; a += s) for (let k = 0; k < h; k++) { const c = COS[k * q], d = SIN[k * q], i = a + k, j = i + h, r = re[j] * c - im[j] * d, m = re[j] * d + im[j] * c; re[j] = re[i] - r; im[j] = im[i] - m; re[i] += r; im[i] += m; } }
    for (let b = 0; b < B; b++) { let e = 0; for (let i = EDGE[b]; i < EDGE[b + 1]; i++) e += re[i] * re[i] + im[i] * im[i]; loud += e; const v = log(1 + 30 * sqrt(e / (EDGE[b + 1] - EDGE[b]))); if (f) { const d = max(0, v - prev[b]); all[f] += d; if (b < 3) low[f] += d; } prev[b] = v; }
  }
  // 周りの平均を引いて、山だけを残す
  const out = new Float32Array(n), w = round(FPS * .5); let s = 0, dev = 0; for (let i = -w; i < n; i++) { if (i + w < n) s += all[i + w]; if (i - w - 1 >= 0) s -= all[i - w - 1]; if (i >= 0) { out[i] = max(0, all[i] - s / (min(n, i + w + 1) - max(0, i - w))); dev += out[i] ** 2; } } dev = sqrt(dev / max(1, n)) || 1; for (let i = 0; i < n; i++) out[i] /= dev;
  return { env: out, low, loud: sqrt(loud / max(1, n)) };
}
function period(env) {
  const lo = floor(FPS * 60 / 200), hi = round(FPS * 60 / 55), n = env.length, A = new Float32Array(hi * 4 + 3); let z = 0; for (let i = 0; i < n; i++) z += env[i] ** 2;
  for (let l = lo - 1; l < A.length && l < n * .7; l++) { let s = 0; for (let i = l; i < n; i++) s += env[i] * env[i - l]; A[l] = s / (n - l) * n / (z || 1); }
  const at = (l) => { const i = floor(l); return i + 1 < A.length ? A[i] + (A[i + 1] - A[i]) * (l - i) : 0; }, peak = (l) => max(at(l - 1), at(l), at(l + 1)); let best = 0, P = 0;
  for (let l = lo; l <= hi; l += .25) { const v = (at(l) + .6 * peak(l * 2) + .35 * peak(l * 4) + .25 * peak(l * 3)) * exp(-.5 * (log2(60 * FPS / l / 112) / .85) ** 2); if (v > best) { best = v; P = l; } }
  let k = 1, Q = P; for (const m of [2, 4]) { const c = P * m; if (c + 2 >= n * .7 || c + 2 >= A.length) break; let b = 0, bl = c; for (let l = c - m; l <= c + m; l += .1) { const v = at(l); if (v > b) { b = v; bl = l; } } Q = bl / m; k = m; } // 長い間隔でも合わせると、速さが細かく決まる
  let m = 0; for (let i = 0; i < n; i++) m += env[i]; const base = (m / n) ** 2 / (z / n || 1); return { P: Q, sure: (at(P) - base) / (1 - base) }; // 雑音でも出る分を引く
}
// x：11025Hz の音。戻り値は、速さ、拍の時刻（秒）、小節の頭の拍の番号、確からしさ
export function findBeats(x) {
  const { env, low, loud } = onset(x), n = env.length; if (n < FPS * 3) return null; const { P, sure } = period(env); if (!P) return null;
  const S = new Float32Array(n), F = new Int32Array(n).fill(-1); for (let i = 0; i < n; i++) { let b = 0; for (let j = max(0, floor(i - 2 * P)); j <= i - P / 2; j++) { const v = S[j] - 11 * log((i - j) / P) ** 2 * 6; if (v > b) { b = v; F[i] = j; } } S[i] = b + (env[i] * .6 + .2 * ((env[i - 1] ?? 0) + (env[i + 1] ?? 0))); }
  let i = n - 1; for (let j = max(0, floor(n - P * 1.2)); j < n; j++) if (S[j] > S[i]) i = j; const f = []; while (i >= 0) { f.push(i); i = F[i]; } f.reverse();
  const fine = f.map((i) => { let s = 0, w = 0; for (let j = max(0, i - 2); j <= min(n - 1, i + 2); j++) { s += env[j] * j; w += env[j]; } return w ? s / w : i; }), at = fine.map((i) => (i * HOP + SIZE * .5) / RATE); // 立ち上がりは窓の真ん中あたりで見つかる
  let head = 0, top = -1; for (let h = 0; h < 4; h++) { let s = 0, c = 0; for (let k = h; k < f.length; k += 4) { s += low[f[k]] + (low[f[k] - 1] ?? 0) + (low[f[k] + 1] ?? 0); c++; } if (c && s / c > top * 1.02) { top = s / c; head = h; } }
  return { bpm: 60 * FPS / P, beats: at, head, sure, loud };
}
// 曲の頭から t 秒の、拍の位置と速さ
export function clockOf({ beats: b, head, bpm }) {
  return (t) => { const n = b.length; let lo = 0, hi = n - 1; if (t <= b[0]) return { pos: (t - b[0]) * bpm / 60 - head, bpm }; if (t >= b[hi]) return { pos: hi - head + (t - b[hi]) * bpm / 60, bpm }; while (hi - lo > 1) { const m = lo + hi >> 1; b[m] <= t ? lo = m : hi = m; } const a = max(0, lo - 4), z = min(n - 1, lo + 5); return { pos: lo - head + (t - b[lo]) / (b[lo + 1] - b[lo]), bpm: 60 * (z - a) / (b[z] - b[a]) }; };
}
// 鳴っている曲を聞きながら、直近9秒から拍を割り出し続ける。push に音、tick に今の時刻を渡す
export function createFollower(rate, delay = .05) {
  const LEN = 9 * RATE, buf = new Float32Array(LEN); let fill = 0, heard = 0, next = 3.5, rest = new Float32Array(0), at = 0, pos = 0, bpm = 0, miss = 9, tries = 0;
  const analyse = () => {
    const x = fill < LEN ? buf.slice(LEN - fill) : buf, r = self.last = findBeats(x), ok = r && r.sure > .16 && r.loud > .12 && r.beats.length > 4; if (!ok) { if (++miss > 4) bpm = 0; return; }
    const now = x.length / RATE, b = r.beats, last = b.length - 1, k = max(0, last - 6), step = (b[last] - b[max(0, last - 8)]) / min(8, last); r.bpm = 60 / step; let s = 0; for (let i = k; i <= last; i++) s += b[i] + (last - i) * step; const p = (now + delay - s / (last - k + 1)) / step; // 最後の拍からの拍数
    if (!bpm || (miss > 2 && abs(r.bpm / bpm - 1) > .06)) { bpm = r.bpm; pos = round(pos - p) + p; miss = 0; return; }
    const q = r.bpm; if (abs(q / bpm - 1) > .06) { if (++tries > 2) { tries = miss = 0; bpm = q; pos = round(pos - p) + p; } return; } tries = miss = 0; bpm += (q - bpm) * .7; let e = p - pos; e -= round(e); pos += e * .8;
  };
  const self = {
    last: null, push(x) { const j = new Float32Array(rest.length + x.length); j.set(rest); j.set(x, rest.length); const k = rate / RATE, n = floor(j.length / k); if (n < 64) { rest = j; return; } const y = fold(j.subarray(0, round(n * k)), rate); rest = j.slice(round(n * k)); buf.copyWithin(0, y.length); buf.set(y, LEN - y.length); fill = min(LEN, fill + y.length); heard += y.length / RATE; pos += y.length / RATE * bpm / 60; if (heard > next) { next = heard + 1; analyse(); } },
    get now() { return bpm ? { bpm, pos } : null; }, get heard() { return heard; },
  }; return self;
}
export { RATE };
