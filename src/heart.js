// ロボットの気持ち。手拍子で少しずつ輪に近づき、盛り上がると真ん中で踊り、静かになると照れて戻る
import { JOINTS, N, STEP } from './g1.js';
import { createBeat } from './beat.js';
import { DANCES } from './dance.js';
const wrap = (a) => a - Math.round(a / 2 / Math.PI) * 2 * Math.PI, clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v)), { hypot, atan2, cos, sin, PI } = Math;
export const RING = 3, HOME = { x: -.75, y: 4.05 }, YOU = -PI / 2; // 輪の半径、ロボットの居場所、見る人の方向
const TURN = 1.2; // 回る速さの上限。40回ずつ比べ、1.2は転倒0、1.4は1、1.6は15回だった
const NEED = [.14, .32, .5, .68], AWAY = [4.12, 3.15, 2.15, 1.2]; // 1歩ずつ近づくのに要る盛り上がりと、真ん中からの距離
const BEHIND = { left_shoulder_pitch: .75, left_shoulder_roll: .12, left_shoulder_yaw: -.75, left_elbow: .75, right_shoulder_pitch: .75, right_shoulder_roll: -.12, right_shoulder_yaw: .75, right_elbow: .75 };
const WAVE = (t) => ({ right_shoulder_pitch: -.15, right_shoulder_roll: -1.25, right_shoulder_yaw: -1.45, right_elbow: -.1 + .38 * sin(t * 8) });

export function createHeart(world, { random = Math.random } = {}) {
  const slow = [0, 0, 0], ease = () => { for (let k = 0; k < 3; k++) { slow[k] += clamp(world.cmd[k] - slow[k], -.05, .05); world.cmd[k] = slow[k]; } }; // 指令を急に変えると転びやすい
  const beat = createBeat(), ready = new Map(); let t0 = 0, look = -9, lift = 0, still = 0, moving = false, lastId = null, lapse = 0;
  const h = {
    beat, ready, t: 0, heat: 0, level: 0, mode: 'edge', move: null, half: 1, danced: 0, falls: 0, onEvent: () => {},
    clap(power = 1) {
      if (!beat.clap(h.t)) return false; const first = h.heat < .04 && h.mode === 'edge'; h.heat = Math.min(1, h.heat + (h.mode === 'dance' ? .055 : .07) * (.7 + .3 * power));
      if (first) { look = h.t; h.onEvent('notice'); }
      if (h.mode === 'dance' && world.dancer.frame > 0) { const p = h.dancePulse(), e = p - Math.round(p); lapse = clamp(-e * .5, -.16, .16); } // 拍の頭のずれも少しずつ合わせる
      return true;
    },
    voice(power, dt) { h.heat = Math.min(1, h.heat + .22 * power * dt); },
    // 踊りの今の拍。half は、見る人の手拍子1回が踊りの何拍にあたるか
    danceBeat: () => (world.dancer.frame * STEP - h.move.off) * h.move.bpm / 60, dancePulse: () => h.danceBeat() / h.half,
    // 周りの人が手をたたく拍
    pulse: () => h.mode === 'dance' && world.dancer.frame > 0 ? h.dancePulse() : beat.move(h.t),
    get bpm() { return h.mode === 'dance' ? h.move.bpm * world.dancer.rate / h.half : beat.bpm; },
  };
  const enter = (m) => { h.mode = m; t0 = h.t; still = 0; };
  const ratio = (d) => { const b = beat.bpm || d.bpm; let best = 1; for (const k of [.5, 1, 2]) if (Math.abs(Math.log(b * k / d.bpm)) < Math.abs(Math.log(b * best / d.bpm))) best = k; return best; };
  // 手拍子の速さに近い踊りを3つ選び、その中から1つ。同じ踊りは続けない
  const choose = () => { const far = (d) => Math.abs(Math.log((beat.bpm || d.bpm) * ratio(d) / d.bpm)), list = DANCES.filter((d) => ready.has(d.id) && d.id !== lastId).sort((a, b) => far(a) - far(b)).slice(0, 3); return list[Math.floor(random() * list.length)] ?? null; };
  const spot = (d) => { const b = ready.get(d.id).box; return { x: -(b[2] + b[3]) / 2, y: (b[0] + b[1]) / 2, yaw: YOU }; }; // 踊る範囲の真ん中が、輪の真ん中に来る立ち位置
  const go = ({ x, y, yaw }, fast = .5) => {
    const w = world, dx = x - w.x, dy = y - w.y, d = hypot(dx, dy), a = cos(w.yaw), s = sin(w.yaw), far = d > .7, e = wrap((far ? atan2(dy, dx) : yaw) - w.yaw);
    moving = moving ? d > .15 || Math.abs(e) > .12 : d > .25 || Math.abs(e) > .3; // 弱い指令では足が出ないので、15cmまで近づけば着いたとみなす
    if (!moving) { w.cmd.fill(0); return true; }
    if (far && Math.abs(e) > .8) { w.cmd[0] = w.cmd[1] = 0; } else { const v = Math.min(fast, d * 1.4) / (d || 1); w.cmd[0] = clamp((dx * a + dy * s) * v, -.3, fast); w.cmd[1] = clamp((-dx * s + dy * a) * v, -.25, .25); }
    w.cmd[2] = clamp(e * 2.5, -TURN, TURN); return false;
  };
  const pose = (v) => { for (let j = 0; j < N; j++) { const on = v && JOINTS[j] in v; if (on) world.pose[j] = world.poseW[j] < .01 ? v[JOINTS[j]] : world.pose[j] + (v[JOINTS[j]] - world.pose[j]) * .2; world.poseW[j] += ((on ? 1 : 0) - world.poseW[j]) * .05; } };
  h.reset = () => world.reset(HOME.x, HOME.y, YOU);
  h.step = () => {
    const w = world; h.t += STEP; const quiet = !beat.active(h.t); h.heat = Math.max(0, h.heat - STEP * (quiet ? .1 : h.mode === 'dance' ? .05 : .03));
    if (w.rising) return w.step();
    if (w.fallen) { if (h.mode !== 'down') { h.falls++; w.stopDance(); w.poseW.fill(0); w.cmd.fill(0); enter('down'); h.onEvent('fall'); } if (h.t - t0 > 1.6) { w.standUp(w.x, w.y); h.mode = 'edge'; t0 = h.t; } return w.step(); }
    const L = h.level; while (h.level < 4 && h.heat > NEED[h.level]) h.level++; while (h.level > 0 && h.heat < NEED[h.level - 1] - .09) h.level--;
    if (h.mode === 'edge' && L !== h.level) h.onEvent(h.level > L ? 'closer' : 'back');
    if (h.mode === 'dance') {
      h.half = ratio(h.move); const want = quiet ? w.dancer.rate : clamp(beat.bpm * h.half / h.move.bpm || 1, .75, 1.25); lapse *= .985;
      w.dancer.rate = clamp(w.dancer.rate + (want * (1 + lapse) - w.dancer.rate) * .05, .7, 1.3);
      if (w.danced || h.heat < .16) { const done = w.danced; w.stopDance(); lastId = h.move.id; h.danced++; enter(done && h.heat > .35 ? 'breath' : 'thanks'); h.onEvent(done ? 'finish' : 'shy'); }
    } else if (h.mode === 'breath') { w.cmd.fill(0); pose(null); if (h.t - t0 > 1.2) enter('edge'); }
    else if (h.mode === 'thanks') { const y = go({ x: w.x, y: w.y, yaw: YOU }); pose(y && h.t - t0 > .8 ? WAVE(h.t) : null); if (h.t - t0 > 4) { enter('leave'); } }
    else if (h.mode === 'leave') { pose(null); if (go({ ...HOME, yaw: YOU }, .55) || h.heat > .45) enter('edge'); }
    else {
      let to; if (h.level === 4) { if (!h.next || h.next.id === lastId) h.next = choose(); to = h.next ? spot(h.next) : { x: 0, y: .6, yaw: YOU }; }
      else { const d = hypot(HOME.x, HOME.y), k = AWAY[h.level] / d; to = { x: HOME.x * k, y: HOME.y * k, yaw: atan2(-HOME.y, -HOME.x) }; }
      if (h.t - look < 1.6 && h.level < 2) to.yaw = YOU;
      const there = go(to, h.level === 4 ? .6 : .42); still = there ? still + 1 : 0;
      pose(there && h.level < 2 && h.t - look > 2 ? BEHIND : null);
      // 着いて、手が下りたら踊り出す
      if (h.level === 4 && still > 30 && h.next && Math.max(...w.poseW) < .03) { h.move = h.next; h.half = ratio(h.move); w.danced = false; w.dancer.rate = clamp(beat.bpm * h.half / h.move.bpm || 1, .75, 1.25); w.dancer.start(ready.get(h.move.id), w.x, w.y, w.yaw); h.next = null; lapse = 0; enter('dance'); h.onEvent('dance'); }
    }
    ease(); w.step();
  };
  h.reset(); return h;
}
