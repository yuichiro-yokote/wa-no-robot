// 手拍子と歓声の音、踊りの曲。録音は使わず、その場で作る
import { createMusic } from './music.js';
export function createSound() {
  let ctx = null, out = null, white = null, music = null, mic = false; const s = {
    get on() { return !!ctx; }, get ctx() { return ctx; }, get out() { return out; }, get music() { return music; }, muted: false,
    // ブラウザの決まりで、押されてからでないと音を出せない
    wake() { if (ctx) { ctx.resume(); return; } ctx = new AudioContext(); out = ctx.createGain(); out.gain.value = s.muted ? 0 : .8; out.connect(ctx.destination); white = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate); const d = white.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; music = createMusic(ctx, out, white); music.muffle(mic); },
    mute(v) { s.muted = v; out?.gain.setTargetAtTime(v ? 0 : .8, ctx.currentTime, .05); },
    listening(v) { mic = v; music?.muffle(v); },
    clap(v = 1, pan = 0, late = 0) { if (!ctx) return; const t = ctx.currentTime + late, n = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), p = ctx.createStereoPanner(); n.buffer = white; f.type = 'bandpass'; f.frequency.value = 1100 + Math.random() * 700; f.Q.value = 1.1; p.pan.value = pan; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.55 * v, t + .002); g.gain.exponentialRampToValueAtTime(.001, t + .13); n.connect(f); f.connect(g); g.connect(p); p.connect(out); n.start(t, Math.random() * 3); n.stop(t + .15); },
    // 拍の目安。late 秒あとに鳴らす。マイクで聞く間は、手拍子と聞き違えるので鳴らさない
    tick(strong, late = 0, v = 1) { if (!ctx || mic) return; const t = ctx.currentTime + late, o = ctx.createOscillator(), g = ctx.createGain(), f = strong ? 1320 : 990; o.type = 'triangle'; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * .8, t + .05); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.3 * v, t + .002); g.gain.exponentialRampToValueAtTime(.001, t + .09); o.connect(g); g.connect(out); o.start(t); o.stop(t + .1); },
    // 譜面の丸をたたいたときの、太鼓の音
    don(big) { if (!ctx || mic) return; const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain(), l = big ? .34 : .2; o.frequency.setValueAtTime(big ? 190 : 250, t); o.frequency.exponentialRampToValueAtTime(big ? 62 : 95, t + .09); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(big ? .75 : .5, t + .003); g.gain.exponentialRampToValueAtTime(.001, t + l); o.connect(g); g.connect(out); o.start(t); o.stop(t + l + .02); },
    // 周りの人の手拍子。マイクで聞く間は鳴らさない
    crowd(v) { if (!ctx || mic) return; for (let i = 0; i < 1 + v * 6; i++) s.clap(.05 + .09 * v, Math.random() * 1.6 - .8, Math.random() * .035); },
    cheer(v = 1) { if (!ctx || mic) return; const t = ctx.currentTime; for (let i = 0; i < 7; i++) { const o = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain(), b = 170 + Math.random() * 230, at = t + Math.random() * .15, l = .5 + Math.random() * .5; o.type = 'sawtooth'; o.frequency.setValueAtTime(b, at); o.frequency.linearRampToValueAtTime(b * 1.35, at + l * .4); o.frequency.linearRampToValueAtTime(b * 1.05, at + l); f.type = 'bandpass'; f.frequency.value = 850 + Math.random() * 350; f.Q.value = 2.5; g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(.05 * v, at + .08); g.gain.linearRampToValueAtTime(0, at + l); o.connect(f); f.connect(g); g.connect(out); o.start(at); o.stop(at + l + .05); } },
  }; return s;
}
