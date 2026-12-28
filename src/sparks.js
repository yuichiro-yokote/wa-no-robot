// 譜面の枠で、たたけた瞬間に散る光。動いている間だけ描く
export function createSparks(canvas, calm) {
  const x = canvas.getContext('2d'), S = [], R = []; let w = 0, h = 0, top = 0, dirty = false;
  return {
    resize() { const k = Math.min(devicePixelRatio, 2), r = canvas.getBoundingClientRect(); w = r.width; h = r.height; top = r.top; canvas.width = w * k; canvas.height = h * k; x.setTransform(k, 0, 0, k, 0, 0); },
    // 画面の中の位置と色。v：強さ（0〜1）
    hit(px, py, color, v) { py -= top; R.push({ x: px, y: py, t: 0, v, color }); if (calm) return; for (let i = 0, n = Math.round(6 + 20 * v); i < n; i++) { const a = -Math.PI / 2 + (Math.random() - .5) * 2.9, s = (170 + Math.random() * 430) * (.55 + .45 * v); S.push({ x: px + Math.cos(a) * 36, y: py + Math.sin(a) * 36, vx: Math.cos(a) * s, vy: Math.sin(a) * s, t: 0, l: .28 + Math.random() * .4, r: 1 + Math.random() * 1.8, color }); } },
    update(dt) {
      if (!S.length && !R.length) { if (dirty) { x.clearRect(0, 0, w, h); dirty = false; } return; } dirty = true; x.clearRect(0, 0, w, h); x.globalCompositeOperation = 'lighter'; x.lineCap = 'round';
      for (let i = R.length; i--;) { const r = R[i], u = (r.t += dt) / .42; if (u >= 1) { R.splice(i, 1); continue; } const q = 1 - (1 - u) ** 3; x.strokeStyle = r.color; x.globalAlpha = (1 - u) ** 2 * (.35 + .65 * r.v); x.lineWidth = 1 + 7 * (1 - u); x.beginPath(); x.arc(r.x, r.y, 42 + (calm ? 0 : 58 * q * (.5 + .5 * r.v)), 0, 7); x.stroke(); if (u < .4) { const g = x.createRadialGradient(r.x, r.y, 0, r.x, r.y, 96); g.addColorStop(0, r.color); g.addColorStop(1, 'transparent'); x.fillStyle = g; x.globalAlpha = .55 * r.v * (1 - u / .4); x.fillRect(r.x - 96, r.y - 96, 192, 192); } }
      for (let i = S.length; i--;) { const s = S[i]; if ((s.t += dt) > s.l) { S.splice(i, 1); continue; } const d = Math.exp(-dt * 3.2); s.vx *= d; s.vy = s.vy * d + 620 * dt; s.x += s.vx * dt; s.y += s.vy * dt; const f = 1 - s.t / s.l; for (const [c, k, a] of [[s.color, 2.6, .5], ['#fff6e6', 1, 1]]) { x.strokeStyle = c; x.globalAlpha = f * a; x.lineWidth = s.r * k * (.4 + .6 * f); x.beginPath(); x.moveTo(s.x, s.y); x.lineTo(s.x - s.vx * .035, s.y - s.vy * .035); x.stroke(); } }
      x.globalAlpha = 1;
    } };
}
