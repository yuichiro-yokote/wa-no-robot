// 遊び方の動画の元を書き出す。ページを1コマずつ進めて画面を撮り、同じ時刻の音も計算して保存する。
// 使い方：node tools/make/howto.mjs <出力フォルダ> [--seed 1] [--stage roji] [--dry] [--part 0/3][--plain 8-11,20-23]（字幕なしで、その秒の間だけ撮る）（--part は3つに分けて同時に撮るとき。照合用の値が3つとも同じかを見る）
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import pp from 'puppeteer-core';
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf('--' + k); return i < 0 ? d : a[i + 1]; }, root = process.cwd(), out = a[0], dry = a.includes('--dry'), FPS = 30, MAX = 80, [part, parts] = opt('part', '0/1').split('/').map(Number), plain = opt('plain', '').split(',').filter(Boolean).map((x) => x.split('-').map(Number));
const mt = { '.js': 'text/javascript', '.html': 'text/html', '.wasm': 'application/wasm', '.webp': 'image/webp', '.json': 'application/json' };
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p === '/') p = '/index.html'; const f = path.join(root, p); if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': mt[path.extname(f)] ?? 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(0, '127.0.0.1'); await new Promise((r) => srv.once('listening', r));
const b = await pp.launch({ executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', headless: true, protocolTimeout: 120000, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
fs.mkdirSync(out, { recursive: true });
try {
  const p = await b.newPage(); await p.setViewport({ width: 1280, height: 720 }); let bad = null; p.on('pageerror', (e) => { bad = e; });
  await p.evaluateOnNewDocument((seed, max) => {
    let s = seed * 7919 + 1; Math.random = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    const off = new OfflineAudioContext(2, 48000 * max, 48000), go = off.resume.bind(off); off.resume = async () => {}; window.AudioContext = function () { return off; }; window.__off = off; window.__go = go; // 音は録音せず、画面と同じ刻みで計算する
  }, +opt('seed', 1), MAX);
  await p.goto(`http://127.0.0.1:${srv.address().port}/?still&stage=${opt('stage', 'roji')}`); await p.waitForFunction('window.app', { timeout: 60000 });
  await p.evaluate(async (FPS) => {
    await app.loading; await document.fonts.ready; const st = document.createElement('style'); st.textContent = '#tools,#hint,#say{display:none!important}#cap{position:fixed;z-index:5;left:0;right:0;top:74px;text-align:center;pointer-events:none}#cap span{display:inline-block;background:rgba(16,26,36,.88);border-radius:6px;padding:12px 26px;font-size:36px;font-weight:700;line-height:1.35}#count{top:24%!important}#tag{position:fixed;z-index:4;transform:translate(-50%,-100%);margin-top:-16px;background:#ff9a4a;color:#1d1710;font-size:24px;font-weight:700;border-radius:5px;padding:6px 14px}#tag[hidden]{display:none}#tag::after{content:"";position:absolute;left:50%;top:100%;transform:translateX(-50%);border:9px solid transparent;border-top-color:#ff9a4a}'; document.head.append(st);
    const cap = document.createElement('div'); cap.id = 'cap'; cap.innerHTML = '<span></span>'; document.body.append(cap); const say = (t) => { cap.firstChild.textContent = t; cap.hidden = !t; };
    const H = app.heart, log = window.__log = []; let i = 0, k = null, stop = 1e9, hold = 0, wait = null; const mark = (e) => log.push([+(i / FPS).toFixed(2), e, +H.heat.toFixed(2), H.lead?.move.id ?? '']);
    const cue = (t) => { if (i / FPS >= hold) { say(t); hold = i / FPS + 2.8; wait = null; } else wait = t; }, ev = H.onEvent; say('輪の外に、ロボットがいます'); const tag = document.createElement('div'); tag.id = 'tag'; tag.textContent = 'ロボット'; document.body.append(tag); const point = () => { const v = (() => { const q = app.robot.root.position.clone().set(app.world.x, 1.5, -app.world.y).project(app.camera); return [(q.x + 1) * 640, (1 - q.y) * 360]; })(); tag.style.left = v[0] + 'px'; tag.style.top = v[1] + 'px'; tag.hidden = i / FPS > 3.1; };
    H.onEvent = (e) => { ev(e); mark(e); if (e === 'lead') cue('周りの人が、先に踊り出します'); if (e === 'closer' && H.lead && H.level === 3) cue('ロボットが、まねしながら近づきます'); if (e === 'dance') cue('輪の中で、一緒に踊ります'); if (e === 'sync') { cue('だんだん遅れが縮まって、そろいます'); stop = i / FPS + 4; } if (e === 'shy') cue('照れて、輪の外へ帰ります'); };
    let counted = false, ended = false, over = 1e9; app.sound.wake();
    window.__step = async () => {
      await __off.suspend(i / FPS); const t = i / FPS; if (wait && t >= hold) cue(wait);
      const pos = H.beat.move(H.t); if (t >= 3.2 && t < stop) { if (k === null) { k = Math.ceil(pos + .5); cue('丸が左の枠に重なる瞬間に、手をたたきます'); mark('start'); } if (pos >= k - .02) { app.clap(); k++; } }
      if (H.count && !counted) { counted = true; cue('「5、6、7、8」の合図で'); mark('count'); } if (t >= stop && !ended) { ended = true; cue('手拍子を止めると'); mark('stop'); }
      if (ended && H.mode === 'leave' && over > 1e8) { over = t + 5; mark('leave'); }
      app.tick(1 / FPS); point(); window.__sum = ((window.__sum ?? 0) * .9 + app.world.x + app.world.y * 3 + H.heat * 7); for (const m of document.getAnimations()) { m.pause(); const end = m.effect.getComputedTiming().endTime; if (m.__t === undefined) m.__t = 0; m.__t += 1000 / FPS; if (m.__t >= end) m.finish(); else m.currentTime = m.__t; }
      i++; await new Promise((r) => requestAnimationFrame(r)); return { end: t >= over || (stop > 1e8 && t > 45) || log.some((e) => e[1] === 'finish'), skip: ended && t > stop + 3.2 && H.heat > .13 };
    };
    window.__next = () => { const w = __step(); if (i === 0) window.__done = __off.startRendering(); else __go(); return w; };
  }, FPS);
  if (plain.length) await p.addStyleTag({ content: '#cap,#tag{display:none!important}' });
  let n = 0; for (; n < (MAX - 1) * FPS; n++) { const { end, skip } = await p.evaluate('__next()'); if (bad) throw bad; if (!dry && !skip && (!plain.length || plain.some(([a, b]) => n >= a * FPS && n < b * FPS)) && Math.floor(n / (plain.length ? 15 : 45)) % parts === part) await p.screenshot({ path: `${out}/${String(n).padStart(5, '0')}.jpg`, type: 'jpeg', quality: 95, optimizeForSpeed: true }); if (end) break; }
  const log = await p.evaluate('__log'); fs.writeFileSync(`${out}/log${part || ''}.json`, JSON.stringify({ fps: FPS, frames: n + 1, log })); console.log('seed', opt('seed', 1), 'コマ', n + 1, '転倒', await p.evaluate('app.heart.falls'), log.map((e) => e.slice(0, 2).join(':')).join(' '), log.find((e) => e[3])?.[3], '照合', await p.evaluate('__sum'));
  if (!dry && !part) { const size = await p.evaluate(async () => { __go(); const B = await __done, n = B.length, x = new Int16Array(n * 2), L = B.getChannelData(0), R = B.getChannelData(1); for (let i = 0; i < n; i++) { x[i * 2] = Math.max(-1, Math.min(1, L[i])) * 32767; x[i * 2 + 1] = Math.max(-1, Math.min(1, R[i])) * 32767; } window.__pcm = new Uint8Array(x.buffer); return __pcm.length; }), S = 3e6, f = fs.openSync(`${out}/sound.pcm`, 'w'); for (let o = 0; o < size; o += S) fs.writeSync(f, Buffer.from(await p.evaluate((o, S) => { let s = ''; const u = __pcm.subarray(o, o + S); for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s); }, o, S), 'base64')); fs.closeSync(f); }
} finally { await b.close(); srv.close(); }
