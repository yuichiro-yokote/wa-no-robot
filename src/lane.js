// 拍の見せ方。床の輪そのものが譜面。周りの人の足もとで生まれた光が、輪の左右を伝って手前の自分に届く
// 左から来たら足ぶみ、右から来たら手拍子、両側からなら、どちらでも。当て続けると輪の内側に光が残り、16個で一周つながる
import { Vector3 } from 'three';
import { createChart } from './chart.js';
import { RING } from './heart.js';
const $ = (s) => document.querySelector(s), R = RING - .3, SIDE = 1.5, LOOP = 16, HAND = '#fff4dc', { sin, cos, min, max, exp, PI, abs, hypot, atan2 } = Math;
export function createLane({ sound, sparks, camera, calm, onHit = () => {}, onLoop = () => {}, onMiss = () => {} }) {
  const chart = createChart(), me = $('#me'), judge = $('#judge'), run = $('#run'), v = new Vector3(), burst = [], push = { step: 0, clap: 0 };
  let now = 0, view = null, turn = .38, front = 0, w = 1, h = 1, gx = 0, gy = 0, clear = 0, ticked = -1, color = '#ff8c33', fever = 0, on = 0, loop = 0, dots = 0, shownRun = 0;
  // 床の上の点を画面の位置へ。a：手前を0とした角度（右が正）、r：輪の真ん中からの距離
  const spot = (x, z) => { v.set(x, .02, z).project(camera); return [(v.x + 1) * w / 2, (1 - v.y) * h / 2]; }, at = (a, r = R) => spot(sin(a + front) * r, cos(a + front) * r);
  // 床に置いた半径1メートルの円は、画面では横長のだ円になる。rx・ry：その横と縦の画素数
  const flat = (a, r = R) => { const X = sin(a + front) * r, Z = cos(a + front) * r, [x, y] = spot(X, Z), [x1, y1] = spot(X + cos(front) * .1, Z - sin(front) * .1), [x2, y2] = spot(X + sin(front) * .1, Z + cos(front) * .1); return { x, y, rx: hypot(x1 - x, y1 - y) * 10, ry: hypot(x2 - x, y2 - y) * 10 }; };
  const oval = (x, p, k) => { x.beginPath(); x.ellipse(p.x, p.y, max(.5, p.rx * k), max(.5, p.ry * k), 0, 0, 7); };
  const arc = (x, a, b, r = R) => { x.beginPath(); for (let i = 0; i <= 14; i++) { const [px, py] = at(a + (b - a) * i / 14, r); i ? x.lineTo(px, py) : x.moveTo(px, py); } };
  const word = (how, late) => { judge.className = how; judge.textContent = how === 'good' ? 'ぴったり' : (how === 'ok' ? '少し' : '') + (late < 0 ? '早い' : '遅い'); clear = now + .5; if (!calm) judge.animate([{ transform: 'translate(-50%,8px)', opacity: 0 }, { transform: 'translate(-50%,0)', opacity: 1 }], { duration: 130, easing: 'ease-out' }); };
  const bead = (x, side, a, r, alpha, both) => { // side：-1 左（足ぶみ、塗った円）、1 右（手拍子、白い二重の輪と、上に立つ光）
    const p = flat(a, r), c = side < 0 ? color : HAND, k = (both ? 1.18 : 1) * max(1, 27 / (p.rx * .21)), tail = a + side * .2; x.globalAlpha = alpha * .5; x.strokeStyle = c; x.lineCap = 'round'; for (const [q, m] of [[.09, 1], [.045, .55]]) { x.lineWidth = max(1.5, p.ry * q * 2); arc(x, a, a + (tail - a) * m, r); x.stroke(); }
    const g = x.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, c); g.addColorStop(1, 'transparent'); x.save(); x.translate(p.x, p.y); x.scale(p.rx * .42 * k, p.ry * .42 * k); x.globalAlpha = alpha * .55; x.fillStyle = g; x.fillRect(-1, -1, 2, 2); x.restore();
    const D = x.createRadialGradient(0, 0, 0, 0, 0, 1); if (side < 0) { D.addColorStop(0, '#fffaf0'); D.addColorStop(.32, c); D.addColorStop(1, c); } else { D.addColorStop(0, 'rgba(14,16,22,.55)'); D.addColorStop(1, 'rgba(14,16,22,.3)'); } x.save(); x.translate(p.x, p.y); x.scale(p.rx * .21 * k, p.ry * .21 * k); x.globalAlpha = alpha * (side < 0 ? .82 : 1); x.fillStyle = D; x.beginPath(); x.arc(0, 0, 1, 0, 7); x.fill(); x.restore();
    x.globalAlpha = alpha; x.strokeStyle = side < 0 ? '#fff6e6' : c; x.lineWidth = max(1.2, p.rx * (side < 0 ? .01 : .017)); oval(x, p, .21 * k); x.stroke();
    if (side < 0) return; x.lineWidth = max(1, p.rx * .012); oval(x, p, .11 * k); x.stroke(); const t = p.rx * .26 * k, up = x.createLinearGradient(0, p.y - t, 0, p.y); up.addColorStop(0, 'transparent'); up.addColorStop(1, c); x.fillStyle = up; x.globalAlpha = alpha * .8; const b = p.rx * .035; x.beginPath(); x.moveTo(p.x, p.y - t); x.lineTo(p.x + b, p.y); x.lineTo(p.x - b, p.y); x.fill(); };
  return { chart, away: false, get at() { return [gx, gy]; }, color(c) { color = c; },
    resize() { w = innerWidth; h = innerHeight; },
    // kind：step 足ぶみ、clap 手拍子、null マイクの手拍子やスペースキー（左右どちらにも当たる）
    strike(pos, bpm, kind, heard) {
      const r = chart.hit(pos, bpm, kind), { how, note } = r, both = note?.kind === 'both', k = kind ?? (note?.kind === 'step' ? 'step' : 'clap'), s = how === 'good' ? 1 : how === 'ok' ? .7 : .45; push[k] = 1; if (both && how !== 'bad') push.step = push.clap = 1;
      if (!heard) { const me = both && how !== 'bad' ? ['step', 'hand'] : [k === 'step' ? 'step' : 'hand']; for (const m of me) sound[m](s); }
      if (how !== 'free') word(how, r.e); if (how === 'good' || how === 'ok') { sparks.hit(gx, gy, k === 'step' ? color : HAND, how === 'ok' ? .25 : both ? 1 : .55); burst.push({ t: 0, k: how === 'good' ? 1 : .5, c: k === 'step' ? color : HAND }); onHit(how, both); if (chart.combo % LOOP === 0) { loop = 1; onLoop(chart.combo / LOOP); } }
      return r;
    },
    // pos：いま何拍目か、active：たたき続けているか、sync：ロボットと周りがそろっているか
    update(dt, pos, bpm, active, sync, quietTick) {
      now += dt; const speed = bpm / 60; if (view === null || abs(view - pos) > 2 || chart.quiet) view = pos; else { view += dt * speed; view += (pos - view) * min(1, dt * 12); } // 速さや頭が変わったときは、なめらかに寄せる
      const lost = chart.pass(pos, bpm, active); if (lost.length) onMiss(lost); fever += ((sync ? 1 : 0) - fever) * min(1, dt * 2); const ph = pos - Math.round(pos); on = exp(-ph * ph * 60); push.step *= exp(-dt * 10); push.clap *= exp(-dt * 10); loop *= exp(-dt * 1.6); dots = chart.combo % LOOP;
      camera.updateMatrixWorld(); front = atan2(camera.position.x, camera.position.z); [gx, gy] = at(0); me.style.transform = `translate(${gx.toFixed(1)}px,${gy.toFixed(1)}px)`; const px = flat(0).rx * R; turn = min(.42, max(110, min(290, w * .24)) / px); // 手前で、1拍がいつも見分けやすい間隔になるように
      const n = chart.combo < 5 ? 0 : chart.combo; if (n !== shownRun) { shownRun = n; run.hidden = !n; run.firstChild.textContent = n; } if (clear && now > clear) { clear = 0; judge.className = judge.textContent = ''; }
      const k = Math.ceil(pos), left = (k - pos) / speed; if (k !== ticked && left < max(.1, dt * 1.5)) { ticked = k; if (quietTick !== null) sound.tick(k % 4 === 0, left, quietTick); } // 次の画面より前に来る拍を、先に予約する
    },
    paint(x, dt) {
      if (this.away) return; // カメラが輪の中にいる間は、輪を重ねて描けない
      x.lineJoin = 'round'; x.globalCompositeOperation = 'source-over'; const px = flat(0); // 輪の手前側を、人の足に隠れても追えるように細く引く
      x.strokeStyle = color; x.lineWidth = 2; x.globalAlpha = .4 + .35 * fever; arc(x, -SIDE, 0); x.stroke(); x.strokeStyle = HAND; arc(x, 0, SIDE); x.stroke();
      for (let i = 0; i < LOOP; i++) { const a = ((i + 1) >> 1) * (i % 2 ? 1 : -1) * 2 * PI / LOOP, p = flat(a, R - .42), lit = i < dots || loop > .3; x.globalAlpha = lit ? .95 : .16; x.fillStyle = lit ? color : '#fff'; oval(x, p, lit ? .05 + .05 * loop : .026); x.fill(); if (lit) { x.globalAlpha = .28; oval(x, p, .12 + .1 * loop); x.fill(); } } // 続いた数だけ、手前から左右へともる
      if (chart.quiet) { x.globalAlpha = 1; return; }
      // 自分の足もと。左半分は足ぶみ、右半分は手拍子
      for (const [s, c, p] of [[-1, color, push.step], [1, HAND, push.clap]]) { x.beginPath(); x.ellipse(px.x, px.y, px.rx * (.27 + .03 * p), px.ry * (.27 + .03 * p), 0, -PI / 2, PI / 2, s < 0); x.globalAlpha = .1 + .6 * p; x.fillStyle = c; x.fill(); x.globalAlpha = .75 + .25 * on; x.strokeStyle = c; x.lineWidth = 3 + 2.5 * on; x.stroke(); }
      const far = SIDE / turn; for (let key = Math.floor((view + far) * 2); key >= (view - .7) * 2; key--) { const n = chart.note(key); if (!n) continue; const j = chart.judged.get(key); if (j === 'good' || j === 'ok') continue; const d = key / 2 - view, a = max(0, d) * turn, late = max(0, -d), alpha = min(1, (far - d) * 1.4) * (late ? max(0, 1 - late * 1.6) : 1); if (alpha <= 0) continue; const r = R + late * .9; if (n.kind !== 'clap') bead(x, -1, -a, r, alpha, n.kind === 'both'); if (n.kind !== 'step') bead(x, 1, a, r, alpha, n.kind === 'both'); } // 通り過ぎた光は、手前へこぼれて消える
      x.globalCompositeOperation = 'lighter'; for (let i = burst.length; i--;) { const b = burst[i], u = (b.t += dt) / .5; if (u >= 1) { burst.splice(i, 1); continue; } if (calm) continue; const e = 1 - (1 - u) ** 2, a = e * .9 * b.k; x.strokeStyle = b.c; x.lineWidth = 7 * (1 - u) + 1; x.globalAlpha = (1 - u) ** 2 * .9; for (const s of [-1, 1]) { arc(x, s * a * .55, s * a); x.stroke(); } } // 当たると、光が輪を左右へ走って戻る
      x.globalAlpha = 1; x.globalCompositeOperation = 'source-over';
    } };
}
