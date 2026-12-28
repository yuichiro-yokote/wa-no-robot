// 遊び方の動画の元を書き出す。ページを1コマずつ進めて画面を撮り、同じ時刻の音も計算して保存する。
// fall：始まりの画面から、踊りの途中で外して転ぶまで。win：見せ場を決めて踊りきるまで。
// 使い方：node tools/make/howto.mjs <出力フォルダ> [--take fall|win] [--seed 1] [--stage roji] [--dry] [--part 0/3] [--only 8-11,20-23]（その秒の間だけ撮る） [--plain 8-11]（字幕なしで、その秒の間だけ撮る）（--part は3つに分けて同時に撮るとき。照合用の値が3つとも同じかを見る）
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import pp from 'puppeteer-core';
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf('--' + k); return i < 0 ? d : a[i + 1]; }, root = process.cwd(), out = a[0], dry = a.includes('--dry'), FPS = 30, MAX = 90, take = opt('take', 'fall'), [part, parts] = opt('part', '0/1').split('/').map(Number), only = opt('only', ''), plain = opt('plain', only).split(',').filter(Boolean).map((x) => x.split('-').map(Number));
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
  await p.evaluate(async (FPS, take) => {
    await app.loading; await document.fonts.ready; const st = document.createElement('style'); st.textContent = '#tools,#hint,#say{display:none!important}#cap{position:fixed;z-index:5;left:0;right:0;bottom:5px;text-align:center;pointer-events:none}#cap span{display:inline-block;background:rgba(16,26,36,.9);border-radius:6px;padding:7px 22px;font-size:26px;font-weight:700;line-height:1.35}#cap[hidden]{display:none}.card :focus-visible{outline:none}'; document.head.append(st);
    const cap = document.createElement('div'); cap.id = 'cap'; cap.innerHTML = '<span></span>'; document.body.append(cap); const say = (t) => { cap.firstChild.textContent = t; cap.hidden = !t; }; say('');
    const H = app.heart, G = app.game, C = app.lane.chart, log = window.__log = []; let i = 0, k = null, hold = 0, wait = null, over = 1e9, last = '', skip = 0, quit = false, shown = false; const time = () => i / FPS, mark = (e) => log.push([+time().toFixed(2), e]);
    const cue = (t) => { if (time() >= hold) { say(t); hold = time() + 2.6; wait = null; } else wait = t; }, ev = H.onEvent, done = {}, once = (id, on, f) => { if (on && !done[id]) { done[id] = time(); mark(id); f?.(); } }, since = (id) => done[id] === undefined ? -1 : time() - done[id];
    H.onEvent = (e) => { ev(e); mark(e); }; app.sound.wake();
    window.__step = async () => {
      await __off.suspend(time()); const t = time(); if (wait && t >= hold) cue(wait); if (G.state !== last) mark('state:' + (last = G.state));
      once('start', t >= 2.6, () => { document.querySelector('#start').click(); }); once('first', since('start') > .3, () => cue('光が届いた瞬間に合わせます。左は足ぶみ、右は手拍子'));
      once('near', H.lead && H.level >= 3 && G.state === 'call', () => cue('続けて合わせると、ロボットが輪に近づきます')); once('count', H.count > 0, () => cue('「5、6、7、8」の合図で踊り始めます')); once('dance', G.state === 'dance');
      if (take === 'fall') { once('slip', since('dance') > 4.5, () => { skip = 3; cue('外すと、本当によろけます'); }); once('back', since('slip') > 3.4, () => cue('合わせると、少しずつ持ち直します')); once('quit', since('back') > 3, () => { quit = true; cue('外し続けて、ふらつきが満ちると'); }); if (G.state === 'end') once('down', true, () => { hold = 0; cue('転んで、そこで終わりです'); }); }
      else { once('cue', since('dance') > 5.4, () => { G.cue(H.beat.move(H.t)); cue('続けてためた「見せ場」を仕掛けます'); }); once('show', G.show > 0, () => cue('16拍の間、点は2倍。ふらつきも大きくなります')); once('made', G.shows > 0, () => { hold = 0; cue('外さずに続けると、見せ場が決まります'); }); if (G.state === 'end') once('fin', true, () => { hold = 0; cue('最後まで踊りきれば成功です'); }); once('late', G.part > .9, () => say('')); }
      if (document.body.dataset.card === 'result' && !shown) { shown = true; wait = null; say(''); mark('result'); over = t + (take === 'fall' ? 2.6 : 4.2); }
      const pos = H.beat.move(H.t); if (!G.playing) k = null; else { k ??= Math.ceil(pos * 2); while (pos * 2 >= k - .04) { const m = C.note(k); k++; if (!m || quit) continue; if (skip) { skip--; continue; } app.clap(1, false, m.kind === 'clap' ? 'clap' : 'step'); } }
      app.tick(1 / FPS); window.__sum = ((window.__sum ?? 0) * .9 + app.world.x + app.world.y * 3 + H.heat * 7); for (const m of document.getAnimations()) { m.pause(); const end = m.effect.getComputedTiming().endTime; if (m.__t === undefined) m.__t = 0; m.__t += 1000 / FPS; if (m.__t >= end) m.finish(); else m.currentTime = m.__t; }
      i++; await new Promise((r) => requestAnimationFrame(r)); return { end: t >= over };
    };
    window.__next = () => { const w = __step(); if (i === 0) window.__done = __off.startRendering(); else __go(); return w; };
  }, FPS, take);
  if (plain.length && !only) await p.addStyleTag({ content: '#cap{display:none!important}' });
  let n = 0; for (; n < (MAX - 1) * FPS; n++) { const { end } = await p.evaluate('__next()'); if (bad) throw bad; if (!dry && (!plain.length || plain.some(([a, b]) => n >= a * FPS && n < b * FPS)) && Math.floor(n / (plain.length ? 15 : 45)) % parts === part) await p.screenshot({ path: `${out}/${String(n).padStart(5, '0')}.jpg`, type: 'jpeg', quality: 95, optimizeForSpeed: true }); if (end) break; }
  const log = await p.evaluate('__log'); fs.writeFileSync(`${out}/log${part || ''}.json`, JSON.stringify({ fps: FPS, frames: n + 1, log })); console.log('seed', opt('seed', 1), 'コマ', n + 1, '転倒', await p.evaluate('app.heart.falls'), log.map((e) => e.slice(0, 2).join(':')).join(' '), '点', await p.evaluate('app.game.score'), '照合', await p.evaluate('__sum'));
  if (!dry && !part) { const size = await p.evaluate(async () => { __go(); const B = await __done, n = B.length, x = new Int16Array(n * 2), L = B.getChannelData(0), R = B.getChannelData(1); for (let i = 0; i < n; i++) { x[i * 2] = Math.max(-1, Math.min(1, L[i])) * 32767; x[i * 2 + 1] = Math.max(-1, Math.min(1, R[i])) * 32767; } window.__pcm = new Uint8Array(x.buffer); return __pcm.length; }), S = 3e6, f = fs.openSync(`${out}/sound.pcm`, 'w'); for (let o = 0; o < size; o += S) fs.writeSync(f, Buffer.from(await p.evaluate((o, S) => { let s = ''; const u = __pcm.subarray(o, o + S); for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s); }, o, S), 'base64')); fs.closeSync(f); }
} finally { await b.close(); srv.close(); }
