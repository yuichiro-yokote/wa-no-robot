// ロボットの気持ち。周りの人の拍と振りに少しずつ同調しながら輪に近づき、真ん中で一緒に踊り、静かになると照れて戻る
import { JOINTS, DEFAULT, N, STEP } from './g1.js';
import { createBeat } from './beat.js';
import { DANCES } from './dance.js';
const wrap = (a) => a - Math.round(a / 2 / Math.PI) * 2 * Math.PI, clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v)), { hypot, atan2, cos, sin, PI } = Math;
export const RING = 3, HOME = { x: -.75, y: 4.05 }, YOU = -PI / 2; // 輪の半径、ロボットの居場所、見る人の方向
const TURN = 1.2; // 回る速さの上限。40回ずつ比べ、1.2は転倒0、1.4は1、1.6は15回だった
const NEED = [.14, .32, .5, .68], AWAY = [4.12, 3.15, 2.15, 1.2]; // 1歩ずつ近づくのに要る盛り上がりと、真ん中からの距離
const BEHIND = { left_shoulder_pitch: .75, left_shoulder_roll: .12, left_shoulder_yaw: -.75, left_elbow: .75, right_shoulder_pitch: .75, right_shoulder_roll: -.12, right_shoulder_yaw: .75, right_elbow: .75 };
const WAVE = (t) => ({ right_shoulder_pitch: -.15, right_shoulder_roll: -1.25, right_shoulder_yaw: -1.45, right_elbow: -.1 + .38 * sin(t * 8) });

const LAG = [.5, .5, .55, .32, .2], AMP = [0, 0, .5, .8, .6]; // 振りをまねる遅れ（秒）と大きさ。近づくほど、遅れが減って大きくなる
const ARMS = JOINTS.map((n, j) => /shoulder|elbow/.test(n) ? j : -1).filter((j) => j >= 0), BODY = JOINTS.map((n, j) => /shoulder_(pitch|roll)|elbow|knee|hip_pitch|hip_roll|waist_yaw/.test(n) ? j : -1).filter((j) => j >= 0);
const STAY = 80; // 次の場所へ進む前に、止まってまねるコマ数（1.6秒）
const PHRASE = 16; // 輪の外のロボットに見せるとき、周りの人はこの拍数の振りを繰り返す

// 踊りをやめてよい瞬間。これから span コマのうち、動きが静かで（vel）、脚と腰が立ち姿勢に近い（stand）ところ
export function calmFrame(m, f0, span = 150, stand = 200) { let best = 1e9, at = 1; for (let f = f0; f < Math.min(m.T, f0 + span); f++) { let e = 0; for (let j = 0; j < N; j++) e += m.v[f * N + j] ** 2; for (let j = 0; j < 15; j++) e += stand * (m.q[f * N + j] - DEFAULT[j]) ** 2; if (e < best) { best = e; at = f; } } return at; }
// 流れ：手拍子や曲 → 周りの人（lead）が踊る → ロボットが遅れてまねる → 輪に入り、頭から一緒に踊って、ずれを縮める
export function createHeart(world, { random = Math.random } = {}) {
  const slow = [0, 0, 0], ease = () => { for (let k = 0; k < 3; k++) { slow[k] += clamp(world.cmd[k] - slow[k], -.05, .05); world.cmd[k] = slow[k]; } }; // 指令を急に変えると転びやすい
  const beat = createBeat(), ready = new Map(); let t0 = 0, look = -9, lift = 0, still = 0, moving = false, lastId = null, song = null, together = 0, want = null;
  const h = {
    beat, ready, t: 0, heat: 0, level: 0, mode: 'edge', move: null, half: 1, danced: 0, falls: 0, onEvent: () => {},
    lead: null, sync: 0, gap: 0, count: 0, synced: 0, lie: 1.6, // lie：転んでから起き上がるまでの秒。 lead：周りの人の踊り、sync：ロボットの関節が周りの振りとどれだけ合っているか、gap：遅れ（秒）
    clap(power = 1) {
      if (song) { h.heat = Math.min(1, h.heat + .05 * power); return true; } // 曲があるときは、速さは曲が決める
      if (!beat.clap(h.t)) return false; const first = h.heat < .04 && h.mode === 'edge'; h.heat = Math.min(1, h.heat + (h.mode === 'dance' ? .055 : .07) * (.7 + .3 * power));
      if (first) { look = h.t; h.onEvent('notice'); } return true;
    },
    // 細かい譜面をたたいているとき。盛り上がりだけを上げ、速さは変えない
    hit(power = 1) { beat.touch(h.t); h.heat = Math.min(1, h.heat + .04 * power); return true; },
    // 勝負の間。合わせると盛り上がり、外すと冷める
    feed(v, touch = true) { const first = h.heat < .04 && h.mode === 'edge' && v > 0; if (touch) beat.touch(h.t); h.heat = clamp(h.heat + v, 0, 1); if (first) { look = h.t; h.onEvent('notice'); } },
    voice(power, dt) { h.heat = Math.min(1, h.heat + .22 * power * dt); },
    // 曲に合わせる。bpm：速さ、pos：いま何拍目か、power：曲の大きさ（0〜1）。null で手拍子に戻る
    listen(v) { if (v && h.heat < .04 && h.mode === 'edge') { look = h.t; h.onEvent('notice'); } song = v; if (v) beat.follow(h.t, v.bpm, v.pos); },
    get song() { return song; },
    pulse: () => h.lead ? h.lead.n / h.lead.half : beat.move(h.t),
    get bpm() { return h.mode === 'dance' ? h.move.bpm * world.dancer.rate / h.half : beat.bpm; },
  };
  const enter = (m) => { h.mode = m; t0 = h.t; still = 0; };
  const ratio = (d) => { const b = beat.bpm || d.bpm; let best = 1; for (const k of [.5, 1, 2]) if (Math.abs(Math.log(b * k / d.bpm)) < Math.abs(Math.log(b * best / d.bpm))) best = k; return best; };
  // 手拍子や曲の速さに近い踊りを3つ選び、その中から1つ。同じ踊りは続けない
  const choose = () => { if (want && ready.has(want)) return DANCES.find((d) => d.id === want); const far = (d) => Math.abs(Math.log((beat.bpm || d.bpm) * ratio(d) / d.bpm)), list = DANCES.filter((d) => ready.has(d.id) && d.id !== lastId).sort((a, b) => far(a) - far(b)).slice(0, 3); return list[Math.floor(random() * list.length)] ?? null; };
  // 周りの人の踊り。n：始めからの拍、at：振りの中の秒。full は通しで踊っているところ、それ以外は短い振りの繰り返し
  const leadOn = () => { const move = choose(); if (!move) return; const half = ratio(move); h.lead = { move, half, n: Math.round(beat.move(h.t)) * half, at: move.off, rate: 1, full: false, startAt: null, turn: 0, from: h.t }; h.lead.n0 = h.lead.n; h.onEvent('lead'); };
  const leadStep = (quiet) => {
    const L = h.lead, { move } = L; L.half = ratio(move); if (!quiet) L.rate += (clamp(beat.bpm * L.half / move.bpm || 1, .75, 1.25) - L.rate) * .05;
    let e = 0; if (!quiet) { e = L.n / L.half - beat.move(h.t); e -= Math.round(e); } const d = STEP * L.rate * (1 - clamp(e * .5, -.16, .16)); L.n += d * move.bpm / 60; L.at += d; // 拍の頭のずれも少しずつ合わせる
    if (!L.full && L.at >= move.off + PHRASE * 60 / move.bpm) { L.at -= PHRASE * 60 / move.bpm; L.turn++; }
  };
  // ロボットの関節の角度と、周りの振りの角度の差から、そろい具合を測る。輪の外では腕だけを比べる
  const measure = () => {
    const L = h.lead; let v = 0; if (L && ready.has(L.move.id) && h.mode !== 'down') { const { m } = ready.get(L.move.id), f = Math.min(m.T - 1, Math.floor(L.at / STEP)), J = h.mode === 'dance' ? BODY : ARMS, q = world.data.qpos; let s = 0; for (const j of J) s += (q[7 + j] - m.q[f * N + j]) ** 2; v = clamp(1.25 - Math.sqrt(s / J.length) / .62, 0, 1); }
    h.sync += (v - h.sync) * .02; h.raw = v;
  };
  const spot = (d) => { const b = ready.get(d.id).box; return { x: -(b[2] + b[3]) / 2, y: (b[0] + b[1]) / 2, yaw: YOU }; }; // 踊る範囲の真ん中が、輪の真ん中に来る立ち位置
  const go = ({ x, y, yaw }, fast = .5) => {
    const w = world, dx = x - w.x, dy = y - w.y, d = hypot(dx, dy), a = cos(w.yaw), s = sin(w.yaw), far = d > .7, e = wrap((far ? atan2(dy, dx) : yaw) - w.yaw);
    moving = moving ? d > .15 || Math.abs(e) > .12 : d > .25 || Math.abs(e) > .3; // 弱い指令では足が出ないので、15cmまで近づけば着いたとみなす
    if (!moving) { w.cmd.fill(0); return true; }
    if (far && Math.abs(e) > .8) { w.cmd[0] = w.cmd[1] = 0; } else { const v = Math.min(fast, d * 1.4) / (d || 1); w.cmd[0] = clamp((dx * a + dy * s) * v, -.3, fast); w.cmd[1] = clamp((-dx * s + dy * a) * v, -.25, .25); }
    w.cmd[2] = clamp(e * 2.5, -TURN, TURN); return false;
  };
  const pose = (v, k = .2) => { for (let j = 0; j < N; j++) { const on = v && JOINTS[j] in v; if (on) world.pose[j] = world.poseW[j] < .01 ? v[JOINTS[j]] : world.pose[j] + (v[JOINTS[j]] - world.pose[j]) * k; world.poseW[j] += ((on ? 1 : 0) - world.poseW[j]) * .05; } };
  // 輪の外でのまね。はじめは拍に合わせてひじを揺らし、周りが踊り出したら腕の振りを遅れてまねる
  const copy = () => {
    const L = h.lead, o = {}; if (h.level < 1 || !beat.bpm) return null;
    if (!L || h.level < 2) { const p = beat.move(h.t) - LAG[1] * .3, b = .5 - .5 * cos(p * 2 * PI); for (const s of ['left', 'right']) { const q = s === 'left' ? 1 : -1; o[s + '_shoulder_pitch'] = -.1 - .22 * b; o[s + '_shoulder_roll'] = q * .22; o[s + '_shoulder_yaw'] = 0; o[s + '_elbow'] = .35 - .5 * b; } return o; }
    const { m } = ready.get(L.move.id), f = Math.max(0, Math.min(m.T - 1, Math.floor((L.at - LAG[h.level]) / STEP))), k = AMP[h.level]; h.gap = LAG[h.level]; for (const j of ARMS) o[JOINTS[j]] = DEFAULT[j] + (m.q[f * N + j] - DEFAULT[j]) * k; return o;
  };
  // はじめからやり直す。bpm：拍の速さ、id：踊り（省くと、速さに近いものから選ぶ）
  h.restart = (bpm = 108, id = null) => { want = id; song = null; beat.move(h.t); beat.bpm = bpm; beat.last = -99; Object.assign(h, { heat: 0, level: 0, mode: 'edge', move: null, half: 1, lead: null, sync: 0, gap: 0, count: 0, synced: 0, stopAt: 0, lie: 1.6 }); slow.fill(0); look = -9; still = together = 0; moving = false; lastId = null; t0 = h.t; world.danced = false; h.reset(); };
  h.reset = () => world.reset(HOME.x, HOME.y, YOU);
  h.step = () => {
    const w = world; h.t += STEP; const quiet = !beat.active(h.t); h.heat = song ? Math.min(1, h.heat + STEP * (h.heat < .85 ? .055 : -.03)) : Math.max(0, h.heat - STEP * (quiet ? .1 : h.mode === 'dance' ? .05 : .03));
    if (h.lead) { leadStep(quiet); if (h.mode !== 'dance' && h.heat < .2) { h.lead = null; h.onEvent('rest'); } } measure();
    if (w.rising) return w.step();
    if (w.fallen) { if (h.mode !== 'down') { h.falls++; w.stopDance(); w.poseW.fill(0); w.cmd.fill(0); h.lead = null; h.count = 0; enter('down'); h.onEvent('fall'); } if (h.t - t0 > h.lie) { w.standUp(w.x, w.y); h.mode = 'edge'; t0 = h.t; } return w.step(); }
    const L = h.level; while (h.level < 4 && h.heat > NEED[h.level] && (h.mode !== 'edge' || h.level < 2 || still > STAY || h.level === 0)) { h.level++; still = 0; } while (h.level > 0 && h.heat < NEED[h.level - 1] - .09) h.level--;
    if (h.mode === 'edge' && L !== h.level) h.onEvent(h.level > L ? 'closer' : 'back');
    if (h.mode === 'edge' && !h.lead && h.heat > .3 && beat.bpm && !quiet) leadOn();
    if (h.mode === 'dance') {
      // 周りの踊りを追いかける。遅れているほど少し速く踊り、追いついたら同じ速さで踊る
      const D = h.lead; h.half = D.half; h.gap = D.at - w.dancer.frame * STEP; const want = w.dancer.frame < 0 ? 1 : D.rate * (1 + clamp(h.gap * .36, -.15, .15)); w.dancer.rate = clamp(w.dancer.rate + (want - w.dancer.rate) * .06, .7, 1.3);
      together = Math.abs(h.gap) < .09 && h.sync > .7 ? together + STEP : 0; if (together > 1.2 && !h.synced) { h.synced = h.t; h.onEvent('sync'); }
      // 途中でやめるときは、3秒のうちで、振りが静かで立ち姿勢に近い瞬間に止める。激しい動きの途中で止めると転びやすい
      if (h.heat >= .16) h.stopAt = 0; else if (!h.stopAt && w.dancer.frame >= 0) h.stopAt = calmFrame(ready.get(h.move.id).m, Math.floor(w.dancer.frame) + 5);
      if (w.danced || (h.stopAt && w.dancer.frame >= h.stopAt)) { h.stopAt = 0; const done = w.danced; w.stopDance(); lastId = h.move.id; h.danced++; h.lead = null; enter(done && h.heat > .35 ? 'breath' : 'thanks'); h.onEvent(done ? 'finish' : 'shy'); }
    } else if (h.mode === 'breath') { w.cmd.fill(0); pose(null); if (h.t - t0 > 1.2) enter('edge'); }
    else if (h.mode === 'thanks') { const y = go({ x: w.x, y: w.y, yaw: YOU }); pose(y && h.t - t0 > .8 ? WAVE(h.t) : null); if (h.t - t0 > 4) { enter('leave'); } }
    else if (h.mode === 'leave') { pose(null); if (go({ ...HOME, yaw: YOU }, .55) || h.heat > .45) enter('edge'); }
    else {
      const D = h.lead; let to; if (h.level === 4) to = D ? spot(D.move) : { x: 0, y: .6, yaw: YOU };
      else { const d = hypot(HOME.x, HOME.y), k = AWAY[h.level] / d; to = { x: HOME.x * k, y: HOME.y * k, yaw: atan2(-HOME.y, -HOME.x) }; }
      if (h.t - look < 1.6 && h.level < 2) to.yaw = YOU;
      const there = go(to, h.level === 4 ? .6 : .42); still = there ? still + 1 : 0; const calling = D && D.startAt !== null;
      pose(calling || !there ? null : h.level < 1 ? (h.t - look > 2 ? BEHIND : null) : copy(), h.lead ? .35 : .2); // 歩きながら腕を振ると転びやすいので、止まってからまねる
      // 着いたら、周りの人が「5、6、7、8」と数え、頭から一緒に踊る
      if (h.level === 4 && still > 15 && D && !calling && D.n - D.n0 >= 8) D.startAt = Math.ceil((D.n + 4 * (D.move.bpm > 135 ? 2 : 1)) / 4) * 4;
      if (calling && h.level < 4) { D.startAt = null; h.count = 0; }
      else if (calling) {
        const u = D.move.bpm > 135 ? 2 : 1, left = (D.startAt - D.n) / u; h.count = left > 0 && left <= 4 ? 8 - Math.floor(left - 1e-6) : 0; // 速い踊りは2拍で1つ数える
        if (left <= 0) { if (still > 10 && Math.max(...w.poseW) < .06) { h.move = D.move; h.half = D.half; h.count = 0; D.full = true; D.at = D.move.off; D.startAt = null; w.danced = false; w.dancer.rate = 1; w.dancer.start(ready.get(h.move.id), w.x, w.y, w.yaw); together = h.synced = 0; enter('dance'); h.onEvent('dance'); } else { D.startAt += 8; h.count = 0; } }
      }
    }
    ease(); w.step();
  };
  h.reset(); return h;
}
