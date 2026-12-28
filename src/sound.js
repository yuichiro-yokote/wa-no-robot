// 手拍子と歓声の音、踊りの曲。録音は使わず、その場で作る
import { createMusic } from './music.js';
// 場所の響き。len：残る長さ（秒）、wet：響きの量、dark：高い音の消えやすさ、slap：壁から返る音の遅れ（秒）と強さ
const SPACE = { roji: { len: 1.1, wet: .3, dark: 2600, slap: [[.031, .5], [.052, .35], [.083, .22]] }, matsuri: { len: .7, wet: .14, dark: 1800, slap: [[.07, .12]] }, live: { len: 2.1, wet: .34, dark: 3600, slap: [[.024, .3], [.061, .3], [.097, .2]] }, okujo: { len: .5, wet: .1, dark: 1500, slap: [[.045, .16]] } };
export function createSound() {
  let ctx = null, out = null, white = null, music = null, mic = false, room = null, place = 'roji'; const { random, exp } = Math;
  const echo = (id) => { const S = SPACE[id], sr = ctx.sampleRate, n = Math.floor(sr * S.len), b = ctx.createBuffer(2, n, sr); for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let y = 0; for (let i = 0; i < n; i++) { const t = i / sr, k = 1 - exp(-2 * Math.PI * S.dark * exp(-t * 1.6 / S.len) / sr); y += ((random() * 2 - 1) - y) * k; d[i] = y * exp(-t * 6.2 / S.len) * Math.min(1, t / .012) * .5; } for (const [t, v] of S.slap) { const at = Math.floor((t + c * .0017) * sr); for (let i = 0; i < sr * .004 && at + i < n; i++) d[at + i] += (random() * 2 - 1) * v * exp(-i / sr * 900); } } return b; };
  const tone = (type, f0, f1, bend, at, len, peak, to, a = .002) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f0, at); if (f1) o.frequency.exponentialRampToValueAtTime(f1, at + bend); g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(peak, at + a); g.gain.exponentialRampToValueAtTime(.0001, at + len); o.connect(g); g.connect(to); o.start(at); o.stop(at + len + .02); };
  const hiss = (type, f, q, at, len, peak, to) => { const n = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain(); n.buffer = white; b.type = type; b.frequency.value = f; b.Q.value = q; g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(peak, at + .0015); g.gain.exponentialRampToValueAtTime(.0001, at + len); n.connect(b); b.connect(g); g.connect(to); n.start(at, random() * 3); n.stop(at + len + .02); };
  const s = {
    get on() { return !!ctx; }, get ctx() { return ctx; }, get out() { return out; }, get music() { return music; }, muted: false,
    // ブラウザの決まりで、押されてからでないと音を出せない。音 → 場所の響き → 割れ止め → スピーカー
    wake() {
      if (ctx) { ctx.resume(); return; } ctx = new AudioContext(); out = ctx.createGain(); out.gain.value = s.muted ? 0 : .8; const limit = ctx.createDynamicsCompressor(); limit.threshold.value = -5; limit.knee.value = 4; limit.ratio.value = 16; limit.attack.value = .002; limit.release.value = .12; out.connect(limit); limit.connect(ctx.destination);
      white = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate); const d = white.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = random() * 2 - 1; room = { in: ctx.createGain(), wet: ctx.createGain(), now: null }; room.wet.connect(out); s.space(place); const dry = ctx.createGain(), send = ctx.createGain(); send.gain.value = .3; dry.connect(out); dry.connect(send); send.connect(room.in); music = createMusic(ctx, dry, white); music.muffle(mic);
    },
    // 舞台が替わったら、響きも替える
    space(id) { place = id; if (!room) return; const c = ctx.createConvolver(); c.normalize = true; c.buffer = echo(id); const old = room.now; room.in.connect(c); c.connect(room.wet); room.now = c; room.wet.gain.value = SPACE[id].wet; if (old) { room.in.disconnect(old); old.disconnect(); } },
    mute(v) { s.muted = v; out?.gain.setTargetAtTime(v ? 0 : .8, ctx.currentTime, .05); },
    listening(v) { mic = v; music?.muffle(v); },
    // 手拍子。てのひらが少しずつずれて当たる音を3つ重ねる
    clap(v = 1, pan = 0, late = 0) { if (!ctx) return; const t = ctx.currentTime + late, p = ctx.createStereoPanner(), f = 950 + random() * 650; p.pan.value = pan; p.connect(out); p.connect(room.in); hiss('bandpass', f * 1.7, .9, t, .02, .3 * v, p); hiss('bandpass', f * 1.25, 1.1, t + .006 + random() * .004, .03, .28 * v, p); hiss('bandpass', f, 1.3, t + .013 + random() * .005, .12, .5 * v, p); },
    // 拍の目安。late 秒あとに鳴らす、小さな木の音。マイクで聞く間は、手拍子と聞き違えるので鳴らさない
    tick(strong, late = 0, v = 1) { if (!ctx || mic) return; const t = ctx.currentTime + late, f = strong ? 1180 : 880; tone('sine', f, f * .97, .03, t, .07, .26 * v, out, .001); tone('sine', f * 2.71, 0, 0, t, .03, .1 * v, out, .001); hiss('bandpass', 3200, 1.5, t, .012, .1 * v, out); if (strong) tone('sine', f, 0, 0, t, .05, .06 * v, room.in, .001); },
    // 勝負の音。slip：外してよろけた（靴底がすべる）、rise：見せ場の始まり
    slip(v = 1) { if (!ctx || mic) return; const t = ctx.currentTime; tone('triangle', 92, 38, .16, t, .26, .5 * v, out); hiss('bandpass', 760, 1.8, t, .16, .3 * v, out); hiss('bandpass', 1500, 2.2, t + .05, .12, .16 * v, out); },
    rise() { if (!ctx || mic) return; const t = ctx.currentTime; for (const [i, f] of [392, 523.25, 659.25, 783.99].entries()) for (const to of [out, room.in]) tone('triangle', f, 0, 0, t + i * .07, .5, .13, to, .006); hiss('highpass', 3000, .5, t, .5, .08, room.in); },
    // 自分の足ぶみ。床が低く鳴り、靴底が擦れる。v：当たりのよさ（外れると、こもった小さい音）
    step(v = 1) { if (!ctx || mic) return; const t = ctx.currentTime, g = ctx.createGain(); g.gain.value = .35 + .65 * v; g.connect(out); g.connect(room.in); tone('sine', 128, 47, .055, t, .2, .85, g); tone('sine', 205, 88, .03, t, .07, .32, g); hiss('lowpass', 260 + 500 * v, .7, t, .06, .6 * v, g); hiss('bandpass', 1900, .6, t + .004, .045, .16 * v, g); },
    // 自分の手拍子。周りの人の手拍子より近く、はっきり聞こえる
    hand(v = 1) { if (!ctx || mic) return; const t = ctx.currentTime, g = ctx.createGain(); g.gain.value = .35 + .75 * v; g.connect(out); g.connect(room.in); hiss('bandpass', 2100, .8, t, .016, .55, g); hiss('bandpass', 1500, 1, t + .007, .024, .5, g); hiss('bandpass', 1180, 1.2, t + .014, .13, .85 * v, g); hiss('highpass', 4200, .5, t + .013, .04, .14 * v, g); },
    // 周りの人の手拍子。マイクで聞く間は鳴らさない
    crowd(v) { if (!ctx || mic) return; for (let i = 0; i < 1 + v * 6; i++) s.clap(.05 + .09 * v, random() * 1.6 - .8, random() * .035); },
    cheer(v = 1) { if (!ctx || mic) return; const t = ctx.currentTime; for (let i = 0; i < 9; i++) { const o = ctx.createOscillator(), g = ctx.createGain(), p = ctx.createStereoPanner(), b = 170 + random() * 230, at = t + random() * .18, l = .5 + random() * .6; o.type = 'sawtooth'; o.frequency.setValueAtTime(b, at); o.frequency.linearRampToValueAtTime(b * 1.35, at + l * .4); o.frequency.linearRampToValueAtTime(b * 1.05, at + l); for (const [m, q, a] of [[700 + random() * 200, 5, 1], [1150 + random() * 250, 6, .6], [2700, 5, .2]]) { const f = ctx.createBiquadFilter(), h = ctx.createGain(); f.type = 'bandpass'; f.frequency.value = m; f.Q.value = q; h.gain.value = a; o.connect(f); f.connect(h); h.connect(g); } g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(.055 * v, at + .08); g.gain.linearRampToValueAtTime(0, at + l); p.pan.value = random() * 1.4 - .7; g.connect(p); p.connect(out); p.connect(room.in); o.start(at); o.stop(at + l + .05); } hiss('bandpass', 1500, .5, t, 1.1 * v + .3, .05 * v, room.in); },
  }; return s;
}
