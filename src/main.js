import * as T from 'three';
import loadMujoco from '../vendor/mujoco/mujoco.js';
import { createWorld } from './world.js';
import { readDance } from './dancer.js';
import { DANCES } from './dance.js';
import { createHeart } from './heart.js';
import { createEars } from './ears.js';
import { createRobotView } from './robot-view.js';
import { createPeople } from './people.js';
import { createStage, STAGES } from './stage.js';
import { createSound } from './sound.js';
import { createWear } from './wear.js';
import { findBeats, clockOf, createFollower, fold } from './song.js';
const Q = new URLSearchParams(location.search), $ = (s) => document.querySelector(s), small = Math.min(innerWidth, innerHeight) < 600, calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const get = async (u, t) => { const r = await fetch(u); if (!r.ok) throw new Error(`${u} を読み込めませんでした`); return r[t](); };
const renderer = new T.WebGLRenderer({ canvas: $('#view'), antialias: true, powerPreference: 'high-performance' }); renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.1; renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap;
const scene = new T.Scene(), camera = new T.PerspectiveCamera(34, 1, .1, 900), place = createStage(scene, renderer, small);
const first = STAGES[Q.get('stage')] ? Q.get('stage') : 'roji';
const [, wearParts, wearBin, mj, g1, weights, mesh] = await Promise.all([place.go(first), get('assets/robot/wear.json', 'json'), get('assets/robot/wear.bin', 'arrayBuffer'), loadMujoco(), get('assets/robot/g1.json', 'json'), get('assets/robot/walk.bin', 'arrayBuffer'), get('assets/robot/g1-mesh.bin', 'arrayBuffer')]);
const world = createWorld(mj, g1, weights, { level: 0 }), heart = createHeart(world), robot = createRobotView(g1, mesh, world), people = await createPeople({ small }), sound = createSound(), wear = createWear(wearParts, wearBin, robot.group, robot.root); scene.add(robot.root, people.root); people.dress(first); wear.dress(first); await people.ready;
const loading = (async () => { for (const d of DANCES) { const [m, b] = await Promise.all([get(`assets/dance/${d.file}.json`, 'json'), get(`assets/dance/${d.file}.bin`, 'arrayBuffer')]); heart.ready.set(d.id, readDance(m, b)); } })(); loading.catch((e) => { console.error(e); say('踊りを読み込めませんでした。ページを開き直してください'); });

// 画面の言葉
let quietUntil = 0; const say = (t, sec = 0) => { const e = $('#say'); if (e.textContent !== t) e.textContent = t; if (sec) quietUntil = heart.t + sec; };
const WORDS = ['輪の外から、みんなを見ている', 'みんなの拍に、体が揺れ始めた', '腕の動きをまねている', 'だんだん合ってきた', 'みんなの合図を待っている'];
const status = () => { if (heart.t < quietUntil) return; const m = heart.mode; say(m === 'dance' ? heart.synced || Math.abs(heart.gap) < .12 ? '' : '少し遅れて、みんなを追いかけている' : m === 'leave' ? '輪の外へ戻っていく' : m === 'breath' ? 'ひと息ついている' : m === 'down' ? '転んでしまった' : m === 'thanks' ? 'みんなが止まって、照れている' : WORDS[heart.level]); };
heart.onEvent = (e) => {
  if (e === 'notice') { say(heart.song ? '曲に気づいた' : '手拍子に気づいた', 1.8); robot.flash(); } if (e === 'lead') { $('#hint').classList.add('gone'); say('周りの人が踊り始めた', 2.4); if (!heart.song) sound.music?.start(heart.lead.move, place.id); } if (e === 'rest') sound.music?.stop(); if (e === 'closer' || e === 'dance') robot.flash();
  if (e === 'dance') { sound.cheer(.6); say('頭から、みんなと一緒に', 2.2); } if (e === 'sync') { robot.flash(); place.together(); place.party(); sound.cheer(); say('そろった', 3); } if (e === 'finish' || e === 'shy' || e === 'fall') sound.music?.stop(); if (e === 'finish') { people.cheer(); place.party(); sound.cheer(.8); say('最後まで、一緒に踊りきった', 2.4); } if (e === 'fall') sound.cheer(.4);
};

// 手拍子の入り口：ボタン、画面、スペースキー、マイク
const guide = $('#guide'), film = guide.querySelector('video'); $('#help').addEventListener('click', () => { shut(); guide.showModal(); sound.ctx?.suspend(); film.play().catch(() => {}); }); guide.addEventListener('close', () => { film.pause(); sound.ctx?.resume(); }); // 動画を見ている間は、輪を止めておく
const button = $('#clap'), word = button.firstElementChild, LATE = .075, NEAR = .15; let wordUntil = 0; // LATE：ぴったりとみなす幅、NEAR：音符をたたけたとみなす幅（秒）
// 拍の譜面：右から来る丸が左の枠に重なる瞬間が、手をたたくとき。4拍ごとに大きい丸。たたいた丸は飛んで消える
const lane = $('#lane'), notes = Array.from({ length: 10 }, () => lane.appendChild(document.createElement('i'))), struck = new Map(), here = () => heart.beat.move(heart.t) + debt * heart.beat.bpm / 60; let ticked = -1, view = null, step = 190, passed = null, run = 0;
const setRun = (n) => { run = n; const e = $('#run'); e.hidden = n < 5; if (n >= 5) e.textContent = `${n}回`; };
const strike = (pos, heard) => { const k = Math.round(pos), e = (pos - k) * 60 / heart.beat.bpm, near = Math.abs(e) <= NEAR; if (near && !struck.has(k)) { struck.set(k, { at: now, x: (k - pos) * step }); setRun(run + 1); } else if (!near) setRun(0); if (heard) return; const good = Math.abs(e) <= LATE; word.textContent = good ? 'ぴったり' : e < 0 ? '少し早い' : '少し遅い'; button.classList.toggle('good', good); wordUntil = now + .4; sound.don(k % 4 === 0 && near); };
const drawBeat = (dt) => {
  const { bpm } = heart.beat, pos = here(), k0 = Math.ceil(pos), ph = pos - Math.round(pos), speed = bpm / 60; if (view === null || Math.abs(view - pos) > 2) view = pos; else { view += dt * speed; view += (pos - view) * Math.min(1, dt * 12); } // 速さや頭が変わったときは、なめらかに寄せる
  for (let i = 0, k = Math.ceil(view - .9); i < notes.length; i++, k++) { const m = notes[(k % 10 + 10) % 10], s = struck.get(k); m.classList.toggle('one', k % 4 === 0); let x = (k - view) * step, y = 0, z = 1, on = x < 0 ? Math.max(0, 1 + x / (step * .45)) : x > innerWidth ? 0 : 1; if (s) { const u = Math.min(1, (now - s.at) / .35); on = 1 - u; x = s.x; if (!calm) { x += 110 * u; y = -170 * u * (1.4 - .4 * u); z = 1 + .2 * u; } } m.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) scale(${z.toFixed(2)})`; m.style.opacity = on.toFixed(2); }
  const gone = Math.ceil(pos - (NEAR + .03) * speed) - 1; if (gone !== passed) { if (!struck.has(gone)) setRun(0); passed = gone; for (const k of struck.keys()) if (k < gone - 1 || k > gone + 12) struck.delete(k); } // たたかずに通り過ぎた丸があれば、続いた回数を数え直す
  button.style.setProperty('--on', Math.exp(-ph * ph * 60).toFixed(2)); if (wordUntil && now > wordUntil) { wordUntil = 0; word.textContent = 'たたく'; button.classList.remove('good'); }
  const left = (k0 - pos) / speed; if (k0 !== ticked && left < Math.max(.1, dt * 1.5)) { ticked = k0; if (!heart.song) sound.tick(k0 % 4 === 0, left, heart.lead ? .45 : 1); } // 次の画面より前に来る拍を、先に予約する
};
const YOU = [0, 3.4];
const clap = (power = 1, heard = false) => { if (!heard) sound.wake(); const pos = here(); if (!heart.clap(power)) return; if (!heard) sound.clap(1); strike(pos, heard); place.hit(...YOU, now, .7 + .3 * power); button.classList.remove('hit'); void button.offsetWidth; button.classList.add('hit'); $('#hint').classList.add('gone'); };
$('#view').addEventListener('pointerdown', () => clap()); button.addEventListener('pointerdown', (e) => { e.preventDefault(); clap(); }); button.addEventListener('click', (e) => { if (e.detail === 0) clap(); });
addEventListener('keydown', (e) => { if (guide.open || e.code !== 'Space' || e.repeat || (e.target instanceof HTMLButtonElement && e.target !== button)) return; e.preventDefault(); clap(); });
button.addEventListener('keyup', (e) => { if (e.code === 'Space') e.preventDefault(); });
// 曲とマイク。どれも同時には1つだけ。曲があるときは、曲の速さで周りの人が踊り、ロボットがそれに合わせていく
let source = null; const LIST = ['file', 'tab', 'room', 'mic'], mark = (k) => { for (const id of LIST) $('#' + id).setAttribute('aria-pressed', String(id === k)); };
const closeSource = () => { const s = source; source = null; mark(null); s?.close?.(); heart.listen(null); sound.listening(false); };
const openSource = async (kind, make) => { if (source?.kind === kind) return closeSource(); closeSource(); sound.wake(); for (const id of LIST) $('#' + id).disabled = true; try { const s = await make(); if (s) { sound.music?.stop(); source = { kind, ...s }; mark(kind); shut(); } } catch (e) { console.warn(e); say(kind === 'file' ? 'この曲を読み込めませんでした。別のファイルを選んでください' : kind === 'tab' ? 'タブの音声を受け取れませんでした。共有の画面で音声を入れてください' : 'マイクを使えませんでした。画面を押しても手拍子になります', 5); } finally { for (const id of LIST) $('#' + id).disabled = false; } };
const tap = async (stream, onBlock) => { const { ctx } = sound; await ctx.audioWorklet.addModule(new URL('./ear-worklet.js', import.meta.url)); const node = new AudioWorkletNode(ctx, 'ear', { numberOfOutputs: 0 }), src = ctx.createMediaStreamSource(stream); node.port.onmessage = ({ data }) => onBlock(data); src.connect(node); for (const t of stream.getTracks()) t.addEventListener('ended', () => { if (source?.stream === stream) closeSource(); }); return () => { node.port.onmessage = null; src.disconnect(); stream.getTracks().forEach((t) => t.stop()); }; };
const microphone = (music) => navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: !music, noiseSuppression: false, autoGainControl: false } });
const follow = async (stream) => { const F = createFollower(sound.ctx.sampleRate, .06), close = await tap(stream, F.push); sound.listening(true); say('曲を聞いています', 3); return { stream, close, clock: () => F.now }; };
// 曲のファイル：先に全体の拍を調べてから流す
const playSong = async (file) => { say('曲の拍を調べています', 60); const { ctx } = sound, buf = await ctx.decodeAudioData(await file.arrayBuffer()), n = buf.length, x = new Float32Array(n); for (let c = 0; c < buf.numberOfChannels; c++) { const d = buf.getChannelData(c); for (let i = 0; i < n; i++) x[i] += d[i] / buf.numberOfChannels; } await new Promise((r) => setTimeout(r, 30)); const found = findBeats(fold(x, buf.sampleRate)); if (!found || found.sure < .06) throw new Error('拍が見つかりませんでした'); const clock = clockOf(found), node = ctx.createBufferSource(); node.buffer = buf; node.connect(sound.out); const t0 = ctx.currentTime + .1; node.start(t0); node.onended = () => { if (source?.node === node) closeSource(); }; sound.listening(true); say(`1分に${Math.round(found.bpm)}拍の曲です`, 3); return { node, found, close: () => { node.onended = null; try { node.stop(); } catch { /* すでに終わっている */ } }, clock: () => { const t = ctx.currentTime - t0 - (ctx.outputLatency || 0); return t < 0 ? null : clock(t); } }; };
$('#file').addEventListener('click', () => { if (source?.kind === 'file') closeSource(); else { sound.wake(); $('#pick').click(); } }); $('#pick').addEventListener('change', (e) => { const f = e.target.files[0]; e.target.value = ''; if (f) openSource('file', () => playSong(f)); });
$('#tab').addEventListener('click', () => openSource('tab', async () => { const stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }); if (!stream.getAudioTracks().length) { stream.getTracks().forEach((t) => t.stop()); throw new Error('音声がない'); } return follow(stream); })); if (!navigator.mediaDevices?.getDisplayMedia) $('#tab').hidden = true;
$('#room').addEventListener('click', () => openSource('room', async () => follow(await microphone(true))));
$('#mic').addEventListener('click', () => openSource('mic', async () => { const stream = await microphone(false), hear = createEars(sound.ctx.sampleRate, { onClap: (p) => clap(p, true), onVoice: (p, dt) => heart.voice(p, dt) }), close = await tap(stream, hear); sound.listening(true); say('聞いています。手をたたいてください', 3); return { stream, close }; }));
// 舞台を選ぶ
const opens = [...document.querySelectorAll('.open')], shut = () => { for (const b of opens) { b.setAttribute('aria-expanded', 'false'); $('#' + b.getAttribute('aria-controls')).hidden = true; } };
for (const b of opens) b.addEventListener('click', () => { const on = b.getAttribute('aria-expanded') !== 'true'; shut(); if (on) { b.setAttribute('aria-expanded', 'true'); $('#' + b.getAttribute('aria-controls')).hidden = false; } }); addEventListener('keydown', (e) => { if (e.key === 'Escape') shut(); }); $('#view').addEventListener('pointerdown', shut);
const goStage = async (id) => { for (const b of $('#stages').children) b.disabled = true; try { if (place.id !== id) say('舞台を準備しています', 30); if (await place.go(id)) { people.dress(id); wear.dress(id); robot.dress?.(id); if (heart.lead && !heart.song) sound.music?.start(heart.lead.move, id); for (const b of $('#stages').children) b.setAttribute('aria-pressed', String(b.dataset.id === id)); say(STAGES[id].name, 1.8); shut(); } } catch (e) { console.warn(e); say('舞台を読み込めませんでした。もう一度選んでください', 4); } finally { for (const b of $('#stages').children) b.disabled = false; } };
for (const [id, S] of Object.entries(STAGES)) { const b = document.createElement('button'); b.type = 'button'; b.dataset.id = id; b.textContent = S.name; b.setAttribute('aria-pressed', String(id === first)); b.addEventListener('click', () => goStage(id)); $('#stages').append(b); }
$('#mute').addEventListener('click', (e) => { sound.mute(!sound.muted); e.target.textContent = sound.muted ? '音を出す' : '音を消す'; });

let quality = 1, dist = 9; const look = new T.Vector3(0, 1.3, 0), aim = new T.Vector3();
function resize() { const w = innerWidth, h = innerHeight; renderer.setPixelRatio(Math.min(devicePixelRatio, small ? 1.6 : 1.75) * quality); renderer.setSize(w, h, false); camera.aspect = w / h; const t = Math.tan(camera.fov * Math.PI / 360); dist = Math.max(7.7, 2.2 / (t * camera.aspect)); camera.updateProjectionMatrix(); step = Math.min(190, (w - button.offsetLeft - 39) / 3.1); }
addEventListener('resize', resize); resize();
let now = 0, debt = 0, near = 0, lastPulse = 0, shown = 0;
function advance(dt) { debt = Math.min(debt + dt, .1); while (debt >= .02 - 1e-9) { heart.step(); debt -= .02; } }
function tick(dt) {
  if (source?.clock) { const c = source.clock(); heart.listen(c); } now += dt; advance(dt); const lead = heart.lead, dancing = heart.mode === 'dance', pulse = heart.pulse(), steady = heart.beat.bpm > 0 && (heart.beat.active(heart.t) || (!!lead && heart.heat > .3)), ph = pulse - Math.round(pulse), hit = steady ? Math.exp(-ph * ph * 40) : 0;
  const clapping = people.update(dt, { heat: heart.heat, pulse, steady, bpm: heart.bpm || 100, dance: lead?.move.id ?? null, at: lead?.at ?? 0, full: !!lead?.full, sync: heart.sync }); if (steady && Math.floor(pulse) !== lastPulse && clapping > .06) sound.crowd(clapping); lastPulse = Math.floor(pulse);
  if (lead && !heart.song) sound.music?.update(Math.max(0, lead.n - Math.floor(lead.n0 / 4) * 4), lead.rate);
  place.update(dt, now, heart.heat, hit, world, pulse, !!lead, heart.sync); robot.update(dt, lead ? heart.sync : heart.heat * .3, hit); wear.update(dt);
  const count = $('#count'); if (heart.count) { if (count.textContent !== String(heart.count)) count.textContent = heart.count; } count.classList.toggle('on', heart.count > 0); const bar = $('#sync'); bar.hidden = !lead; if (lead) { bar.querySelector('b').style.transform = `scaleX(${heart.sync.toFixed(3)})`; bar.classList.toggle('on', heart.sync > .8); }
  near += ((dancing ? 1 : 0) - near) * Math.min(1, dt * .8); aim.set(world.x * .3, 1.32 - .12 * near, -world.y * .3); look.lerp(aim, Math.min(1, dt * 1.5)); const d = dist * (1 - .2 * near), a = calm ? 0 : Math.sin(now * .11) * .09; camera.position.set(Math.sin(a) * d, 1.95 - .5 * near, Math.cos(a) * d); camera.lookAt(look);
  drawBeat(dt); if (now - shown > .2) { shown = now; status(); }
  renderer.render(scene, camera);
}
let before = performance.now(), since = before, count = 0;
if (!Q.has('still')) renderer.setAnimationLoop((t) => { const dt = Math.min(.05, (t - before) / 1000); if (t - before > 500) { since = t; count = 0; } before = t; count++; if (t - since > 2000) { const ms = (t - since) / count; if (ms > 24 && quality > .5) { quality = Math.max(.5, quality * Math.max(.75, 17 / ms)); resize(); } since = t; count = 0; } if (!guide.open) tick(dt); }); // 遅い端末では、描く細かさを自動で下げる
// 試験用。bpm の速さで sec 秒たたいたことにして進める
window.app = { goStage, playSong: (f) => { sound.wake(); return openSource('file', () => playSong(f)); }, get source() { return source; }, wear, heart, world, people, place, robot, camera, scene, renderer, sound, loading, tick, clap, get quality() { return quality; }, async run(sec, bpm = 0) { await loading; let next = 0; for (let i = 0; i < sec * 50; i++) { if (bpm && i * .02 >= next) { heart.clap(); next += 60 / bpm; } heart.step(); } for (let i = 0; i < 60; i++) { if (bpm && i * .02 % (60 / bpm) < .02) { heart.clap(); place.hit(...YOU, now, 1); } tick(.02); } return { mode: heart.mode, heat: heart.heat, level: heart.level, move: heart.move?.id, bpm: heart.bpm, x: world.x, y: world.y, falls: heart.falls }; } };
document.body.classList.add('ready');
