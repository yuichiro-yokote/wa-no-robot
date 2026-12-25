// 手元で遊ぶための小さなサーバー。このPCの中からだけ開ける。使い方：npm start
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const root = process.cwd(), port = +(process.argv[2] ?? 5173), open = ['index.html', 'src', 'assets', 'vendor', 'docs'], mt = { '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.html': 'text/html; charset=utf-8', '.wasm': 'application/wasm', '.webp': 'image/webp', '.json': 'application/json', '.jpg': 'image/jpeg', '.mp4': 'video/mp4' };
http.createServer((q, r) => {
  let p = '/'; try { p = decodeURIComponent(q.url.split('?')[0]); } catch {} if (p === '/') p = '/index.html'; const f = path.join(root, p), top = path.relative(root, f).split(path.sep)[0];
  if (!f.startsWith(root + path.sep) || !open.includes(top) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
  const size = fs.statSync(f).size, m = /^bytes=(\d+)-(\d*)$/.exec(q.headers.range ?? ''); // 動画の途中へ飛べるように、一部だけの要求にも答える
  if (m && +m[1] < size) { const start = +m[1], end = Math.min(size - 1, m[2] ? +m[2] : size - 1); if (end >= start) { r.writeHead(206, { 'content-type': mt[path.extname(f)] ?? 'application/octet-stream', 'content-range': `bytes ${start}-${end}/${size}`, 'content-length': end - start + 1 }); return fs.createReadStream(f, { start, end }).pipe(r); } }
  r.writeHead(200, { 'accept-ranges': 'bytes', 'content-length': size, 'content-type': mt[path.extname(f)] ?? 'application/octet-stream', 'cache-control': 'no-store' }); fs.createReadStream(f).pipe(r);
}).listen(port, '127.0.0.1', () => console.log(`http://127.0.0.1:${port}/`));
