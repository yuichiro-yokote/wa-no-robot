// 踊りの速さを変えても踊りきれるか。使い方：node tools/check-speed.mjs <名前|all> <速さ,速さ> <種,種>
import fs from 'node:fs'; import load from '../vendor/mujoco/mujoco.js'; import { createWorld } from '../src/world.js'; import { readDance } from '../src/dancer.js';
const [only = 'all', rs = '0.7,0.85,1,1.15,1.3', seeds = '1,2'] = process.argv.slice(2), dir = 'assets/dance', buf = (f) => { const b = fs.readFileSync(f); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); };
const mj = await load(), g1 = JSON.parse(fs.readFileSync('assets/robot/g1.json')), W = buf('assets/robot/walk.bin');
for (const n of fs.readdirSync(dir).filter((f) => f.endsWith('.bin')).map((f) => f.slice(0, -4)).filter((n) => only === 'all' || only.split(',').includes(n))) {
  const d = readDance(JSON.parse(fs.readFileSync(`${dir}/${n}.json`)), buf(`${dir}/${n}.bin`)), out = [];
  for (const r of rs.split(',')) { let ok = 0, tot = 0, at = [];
    for (const seed of seeds.split(',').map(Number)) {
      // 種ごとに、始める向きと、踊る前に歩いた長さを変える。r が wave なら、踊りの途中で速さを揺らす
      const w = createWorld(mj, g1, W, { level: 0 }); w.reset(0, 0, seed * .7); w.cmd[0] = .3; for (let i = 0; i < 40 + seed * 13; i++) w.step(); w.cmd[0] = 0; for (let i = 0; i < 50; i++) w.step();
      w.danced = false; w.dancer.start(d, w.x, w.y, w.yaw); let k = 0;
      while (!w.danced && !w.fallen && k < 5000) { w.dancer.rate = r === 'wave' ? 1 + .2 * Math.sin(k * .02 * .9 + seed) : +r; w.step(); k++; }
      const fell = w.fallen; w.stopDance(); for (let e = 0; e < 150 && !w.fallen; e++) w.step();
      tot++; if (!w.fallen) ok++; else at.push(fell ? (k * .02).toFixed(0) + '秒' : '踊った後'); w.data.delete(); w.model.delete();
    } out.push(`${r}倍 ${ok}/${tot}${at.length ? '(' + at + ')' : ''}`); }
  console.log(n.padEnd(26), `${d.sec.toFixed(0)}秒  ` + out.join('  '));
}
