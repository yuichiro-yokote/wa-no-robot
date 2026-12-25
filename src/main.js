import * as T from 'three';
import loadMujoco from '../vendor/mujoco/mujoco.js';
import { createWorld } from './world.js';
import { readDance } from './dancer.js';
import { DANCES } from './dance.js';
import { createHeart } from './heart.js';
import { createEars } from './ears.js';
import { createRobotView } from './robot-view.js';
import { createPeople } from './people.js';
import { createPlace } from './place.js';
import { createSound } from './sound.js';
const Q = new URLSearchParams(location.search), $ = (s) => document.querySelector(s), small = Math.min(innerWidth, innerHeight) < 600, calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const get = async (u, t) => { const r = await fetch(u); if (!r.ok) throw new Error(`${u} を読み込めませんでした`); return r[t](); };
const renderer = new T.WebGLRenderer({ canvas: $('#view'), antialias: true, powerPreference: 'high-performance' }); renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.1; renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap;
const scene = new T.Scene(), camera = new T.PerspectiveCamera(34, 1, .1, 120), place = createPlace(scene, small);
{ const e = new T.Scene(); e.background = new T.Color(0x0e151b); const add = (c, i, x, y, z, w, h, d) => { const m = new T.Mesh(new T.BoxGeometry(w, h, d), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(i) })); m.position.set(x, y, z); e.add(m); }; add(0xffc88a, 8, -2, 5, 0, 2, .2, 2); add(0x7fb8dd, 3, 3, 2, -6, 6, 2, .2); add(0xffa060, 2, 2, 1, 6, 4, 1.5, .2); scene.environment = new T.PMREMGenerator(renderer).fromScene(e, .04).texture; scene.environmentIntensity = .45; }
const [mj, g1, weights, mesh] = await Promise.all([loadMujoco(), get('assets/robot/g1.json', 'json'), get('assets/robot/walk.bin', 'arrayBuffer'), get('assets/robot/g1-mesh.bin', 'arrayBuffer')]);
const world = createWorld(mj, g1, weights, { level: 0 }), heart = createHeart(world), robot = createRobotView(g1, mesh, world), people = createPeople(), sound = createSound(); scene.add(robot.root, people.root);
const loading = (async () => { for (const d of DANCES) { const [m, b] = await Promise.all([get(`assets/dance/${d.file}.json`, 'json'), get(`assets/dance/${d.file}.bin`, 'arrayBuffer')]); heart.ready.set(d.id, readDance(m, b)); } })(); loading.catch((e) => { console.error(e); say('踊りを読み込めませんでした。ページを開き直してください'); });

// 画面の言葉
let quietUntil = 0; const say = (t, sec = 0) => { const e = $('#say'); if (e.textContent !== t) e.textContent = t; if (sec) quietUntil = heart.t + sec; };
const WORDS = ['輪の外から、こちらを見ている', 'チョークの線まで来た', '線をまたいだ', '真ん中が気になっている', '踊り出しそう'];
const status = () => { if (heart.t < quietUntil) return; const m = heart.mode; say(m === 'dance' ? '' : m === 'leave' ? '輪の外へ戻っていく' : m === 'breath' ? 'ひと息ついている' : m === 'down' ? '転んでしまった' : m === 'thanks' ? '静かになって、照れている' : WORDS[heart.level]); };
heart.onEvent = (e) => {
  if (e === 'notice') { say('手拍子に気づいた', 1.8); robot.flash(); } if (e === 'closer' || e === 'dance') robot.flash();
  if (e === 'dance') { people.cheer(); sound.cheer(); sound.music?.start(heart.move); say('輪に入った', 2.2); } if (e === 'finish' || e === 'shy' || e === 'fall') sound.music?.stop(); if (e === 'finish') { people.cheer(); sound.cheer(.8); say('踊りきった', 2); } if (e === 'fall') sound.cheer(.4);
  $('#tempo').hidden = e === 'dance' ? false : ['finish', 'shy', 'fall'].includes(e) ? true : $('#tempo').hidden;
};

// 手拍子の入り口：ボタン、画面、スペースキー、マイク
const button = $('#clap'), micButton = $('#mic'), YOU = [0, 3.4];
const clap = (power = 1, heard = false) => { if (!heard) sound.wake(); if (!heart.clap(power)) return; if (!heard) sound.clap(1); place.hit(...YOU, now, .7 + .3 * power); button.classList.remove('hit'); void button.offsetWidth; button.classList.add('hit'); $('#hint').classList.add('gone'); };
$('#view').addEventListener('pointerdown', () => clap()); button.addEventListener('pointerdown', (e) => { e.preventDefault(); clap(); }); button.addEventListener('click', (e) => { if (e.detail === 0) clap(); });
addEventListener('keydown', (e) => { if (e.code !== 'Space' || e.repeat || (e.target instanceof HTMLButtonElement && e.target !== button)) return; e.preventDefault(); clap(); });
button.addEventListener('keyup', (e) => { if (e.code === 'Space') e.preventDefault(); });
let mic = null; const closeMic = () => { mic?.getTracks().forEach((t) => t.stop()); mic = null; sound.listening(false); micButton.setAttribute('aria-pressed', 'false'); micButton.textContent = 'マイクで手拍子する'; };
micButton.addEventListener('click', async () => {
  if (mic) return closeMic(); sound.wake(); micButton.disabled = true;
  try { mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: false, autoGainControl: false } }); const { ctx } = sound; await ctx.audioWorklet.addModule(new URL('./ear-worklet.js', import.meta.url)); const node = new AudioWorkletNode(ctx, 'ear', { numberOfOutputs: 0 }), hear = createEars(ctx.sampleRate, { onClap: (p) => clap(p, true), onVoice: (p, dt) => heart.voice(p, dt) }); node.port.onmessage = ({ data }) => mic && hear(data); ctx.createMediaStreamSource(mic).connect(node); sound.listening(true); micButton.setAttribute('aria-pressed', 'true'); micButton.textContent = 'マイクを止める'; say('聞いています。手をたたいてください', 3); }
  catch (e) { closeMic(); console.warn(e); say('マイクを使えませんでした。画面を押しても手拍子になります', 4); } finally { micButton.disabled = false; }
});
$('#mute').addEventListener('click', (e) => { sound.mute(!sound.muted); e.target.textContent = sound.muted ? '音を出す' : '音を消す'; });

let quality = 1, dist = 9; const look = new T.Vector3(0, .85, 0), aim = new T.Vector3();
function resize() { const w = innerWidth, h = innerHeight; renderer.setPixelRatio(Math.min(devicePixelRatio, small ? 1.6 : 1.75) * quality); renderer.setSize(w, h, false); camera.aspect = w / h; const t = Math.tan(camera.fov * Math.PI / 360); dist = Math.max(7.7, 2.2 / (t * camera.aspect)); camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();
let now = 0, debt = 0, near = 0, lastPulse = 0, shown = 0;
function advance(dt) { debt = Math.min(debt + dt, .1); while (debt >= .02 - 1e-9) { heart.step(); debt -= .02; } }
function tick(dt) {
  now += dt; advance(dt); const dancing = heart.mode === 'dance', pulse = heart.pulse(), steady = heart.beat.bpm > 0 && (heart.beat.active(heart.t) || (dancing && heart.heat > .3)), ph = pulse - Math.round(pulse), hit = steady ? Math.exp(-ph * ph * 40) : 0;
  const clapping = people.update(dt, heart.heat, pulse, steady); if (steady && Math.floor(pulse) !== lastPulse && clapping > .06) sound.crowd(clapping); lastPulse = Math.floor(pulse);
  if (dancing && world.dancer.frame > 0) sound.music?.update(Math.max(0, heart.danceBeat()), world.dancer.rate);
  place.update(dt, now, heart.heat, hit, world); robot.update(dt, heart.heat, hit);
  near += ((dancing ? 1 : 0) - near) * Math.min(1, dt * .8); aim.set(world.x * .35, .95, -world.y * .35); look.lerp(aim, Math.min(1, dt * 1.5)); const d = dist * (1 - .2 * near), a = calm ? 0 : Math.sin(now * .11) * .09; camera.position.set(Math.sin(a) * d, 2.35 - .75 * near, Math.cos(a) * d); camera.lookAt(look);
  if (now - shown > .2) { shown = now; status(); if (dancing) { $('#you').textContent = heart.beat.active(heart.t) ? Math.round(heart.beat.bpm) : '--'; $('#it').textContent = Math.round(heart.bpm); } }
  renderer.render(scene, camera);
}
let before = performance.now(), since = before, count = 0;
if (!Q.has('still')) renderer.setAnimationLoop((t) => { const dt = Math.min(.05, (t - before) / 1000); if (t - before > 500) { since = t; count = 0; } before = t; count++; if (t - since > 2000) { const ms = (t - since) / count; if (ms > 24 && quality > .5) { quality = Math.max(.5, quality * Math.max(.75, 17 / ms)); resize(); } since = t; count = 0; } tick(dt); }); // 遅い端末では、描く細かさを自動で下げる
// 試験用。bpm の速さで sec 秒たたいたことにして進める
window.app = { heart, world, people, place, robot, camera, scene, renderer, sound, loading, tick, clap, get quality() { return quality; }, async run(sec, bpm = 0) { await loading; let next = 0; for (let i = 0; i < sec * 50; i++) { if (bpm && i * .02 >= next) { heart.clap(); next += 60 / bpm; } heart.step(); } for (let i = 0; i < 60; i++) { if (bpm && i * .02 % (60 / bpm) < .02) { heart.clap(); place.hit(...YOU, now, 1); } tick(.02); } return { mode: heart.mode, heat: heart.heat, level: heart.level, move: heart.move?.id, bpm: heart.bpm, x: world.x, y: world.y, falls: heart.falls }; } };
document.body.classList.add('ready');
