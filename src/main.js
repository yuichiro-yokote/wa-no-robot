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
import { createLook } from './look.js';
import { createGround } from './ground.js';
import { createSparks } from './sparks.js';
import { createLane } from './lane.js';
import { createWear } from './wear.js';
import { findBeats, clockOf, createFollower, fold } from './song.js';
const Q = new URLSearchParams(location.search), $ = (s) => document.querySelector(s), small = Math.min(innerWidth, innerHeight) < 600, calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const get = async (u, t) => { const r = await fetch(u); if (!r.ok) throw new Error(`${u} を読み込めませんでした`); return r[t](); };
const renderer = new T.WebGLRenderer({ canvas: $('#view'), antialias: true, powerPreference: 'high-performance' }); renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.1; renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap;
const scene = new T.Scene(), camera = new T.PerspectiveCamera(34, 1, .1, 900), polish = createLook(renderer, scene, camera, small), place = createStage(scene, renderer, small, polish.refl);
const first = STAGES[Q.get('stage')] ? Q.get('stage') : 'roji';
const [, wearParts, wearBin, mj, g1, weights, mesh] = await Promise.all([place.go(first), get('assets/robot/wear.json', 'json'), get('assets/robot/wear.bin', 'arrayBuffer'), loadMujoco(), get('assets/robot/g1.json', 'json'), get('assets/robot/walk.bin', 'arrayBuffer'), get('assets/robot/g1-mesh.bin', 'arrayBuffer')]);
const world = createWorld(mj, g1, weights, { level: 0 }), heart = createHeart(world), robot = createRobotView(g1, mesh, world), people = await createPeople({ small }), sound = createSound(), wear = createWear(wearParts, wearBin, robot.group, robot.root); scene.add(robot.root, people.root); people.dress(first); wear.dress(first); await people.ready;
const ground = createGround(scene, people, robot, small), sparks = createSparks($('#fx'), calm); let ringColor = ''; const paint = (id) => { const c = new T.Color(STAGES[id].ring); ringColor = '#' + c.getHexString(); document.documentElement.style.setProperty('--ring', ringColor); ground.color(c); polish.grade(id); sound.space(id); }; paint(first); // 舞台の色を、譜面と火の粉にも使う
const loading = (async () => { for (const d of DANCES) { const [m, b] = await Promise.all([get(`assets/dance/${d.file}.json`, 'json'), get(`assets/dance/${d.file}.bin`, 'arrayBuffer')]); heart.ready.set(d.id, readDance(m, b)); } })(); loading.catch((e) => { console.error(e); say('踊りを読み込めませんでした。ページを開き直してください'); });

// 画面の言葉
let quietUntil = 0; const say = (t, sec = 0) => { const e = $('#say'); if (e.textContent !== t) e.textContent = t; if (sec) quietUntil = heart.t + sec; };
const WORDS = ['輪の外から、みんなを見ている', 'みんなの拍に、体が揺れ始めた', '腕の動きをまねている', 'だんだん合ってきた', 'みんなの合図を待っている'];
const status = () => { if (heart.t < quietUntil) return; const m = heart.mode; say(m === 'dance' ? heart.synced || Math.abs(heart.gap) < .12 ? '' : '少し遅れて、みんなを追いかけている' : m === 'leave' ? '輪の外へ戻っていく' : m === 'breath' ? 'ひと息ついている' : m === 'down' ? '転んでしまった' : m === 'thanks' ? 'みんなが止まって、照れている' : WORDS[heart.level]); };
heart.onEvent = (e) => {
  if (e === 'notice') { say(heart.song ? '曲に気づいた' : '太鼓の音に気づいた', 1.8); robot.flash(); } if (e === 'lead') { $('#hint').classList.add('gone'); say('周りの人が踊り始めた', 2.4); if (!heart.song) sound.music?.start(heart.lead.move, place.id); } if (e === 'rest') sound.music?.stop(); if (e === 'closer' || e === 'dance') robot.flash();
  if (e === 'dance') { sound.cheer(.6); say('頭から、みんなと一緒に', 2.2); } if (e === 'sync') { robot.flash(); place.together(); place.party(); sound.cheer(); polish.pop = 1; ground.spark(now, 1); ground.spark(now + .12, .8); say('そろった', 3); } if (e === 'finish' || e === 'shy' || e === 'fall') sound.music?.stop(); if (e === 'finish') { people.cheer(); place.party(); polish.pop = .8; ground.spark(now, 1); sound.cheer(.8); say('最後まで、一緒に踊りきった', 2.4); } if (e === 'fall') sound.cheer(.4);
};

// 太鼓の入り口。キー：F・J・スペースは面、D・K はふち。マウス：左は面、右はふち。指：下の太鼓の面と、その外側（ふち）
const guide = $('#guide'), film = guide.querySelector('video'); $('#help').addEventListener('click', () => { shut(); guide.showModal(); sound.ctx?.suspend(); film.play().catch(() => {}); }); guide.addEventListener('close', () => { film.pause(); sound.ctx?.resume(); }); // 動画を見ている間は、輪を止めておく
const button = $('#clap'), pad = $('#pad'), here = () => heart.beat.move(heart.t) + debt * heart.beat.bpm / 60; let kick = 0; // kick：良のときに、画面がわずかに寄る量
const lane = createLane({ sound, sparks, calm, onCombo: (n) => { say(`${n}コンボ`, 1.6); sound.cheer(.35); ground.spark(now, .8); polish.pop = .5; }, onHit: (how, big) => { if (how !== 'good') return; kick = Math.max(kick, big ? 1 : .5); polish.pop = Math.max(polish.pop, big ? .3 : .1); ground.spark(now, Math.min(.8, (big ? .4 : .14) + lane.chart.combo * .006)); } });
const YOU = [0, 3.4];
const clap = (power = 1, heard = false, kind = null, left) => {
  if (!heard) sound.wake(); const pos = here(), soft = !heard && !lane.chart.level0(pos); if (!soft && !heart.clap(power)) return; const { how } = lane.strike(pos, heart.beat.bpm, kind, heard, left); if (soft) heart.hit(how === 'roll' ? .3 : how === 'free' || how === 'bad' ? .5 : 1);
  if (how !== 'roll') place.hit(...YOU, now, .7 + .3 * power); $('#hint').classList.add('gone'); };
// 太鼓の絵の中で、面かふちかを位置で見分ける
const where = (e, el) => { const r = el.getBoundingClientRect(), x = e.clientX - r.left - r.width / 2, y = e.clientY - r.top - r.width / 2; return [Math.hypot(x, y) < r.width * .385 ? 'don' : 'ka', x < 0]; };
$('#view').addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse') return clap(1, false, e.button === 2 ? 'ka' : 'don'); if (pad.offsetWidth) return clap(1, false, ...where(e, pad)); const u = e.clientX / innerWidth; clap(1, false, u > .25 && u < .75 ? 'don' : 'ka', u < .5); }); addEventListener('contextmenu', (e) => { if (!guide.open) e.preventDefault(); });
for (const el of [button, pad]) el.addEventListener('pointerdown', (e) => { e.preventDefault(); clap(1, false, ...(e.button === 2 ? ['ka'] : where(e, el))); }); button.addEventListener('click', (e) => { if (e.detail === 0) clap(1, false, 'don'); });
const KEYS = { Space: ['don'], KeyF: ['don', true], KeyJ: ['don', false], KeyD: ['ka', true], KeyK: ['ka', false] };
addEventListener('keydown', (e) => { const k = KEYS[e.code]; if (!k || guide.open || e.repeat || e.ctrlKey || e.metaKey || e.altKey || (e.code === 'Space' && e.target instanceof HTMLButtonElement && e.target !== button)) return; e.preventDefault(); clap(1, false, ...k); });
button.addEventListener('keyup', (e) => { if (e.code === 'Space') e.preventDefault(); });
// 曲とマイク。どれも同時には1つだけ。曲があるときは、曲の速さで周りの人が踊り、ロボットがそれに合わせていく
let source = null; const LIST = ['file', 'tab', 'room', 'mic'], mark = (k) => { for (const id of LIST) $('#' + id).setAttribute('aria-pressed', String(id === k)); };
const closeSource = () => { const s = source; source = null; mark(null); s?.close?.(); heart.listen(null); sound.listening(false); };
const openSource = async (kind, make) => { if (source?.kind === kind) return closeSource(); closeSource(); sound.wake(); for (const id of LIST) $('#' + id).disabled = true; try { const s = await make(); if (s) { sound.music?.stop(); source = { kind, ...s }; mark(kind); shut(); } } catch (e) { console.warn(e); say(kind === 'file' ? 'この曲を読み込めませんでした。別のファイルを選んでください' : kind === 'tab' ? 'タブの音声を受け取れませんでした。共有の画面で音声を入れてください' : 'マイクを使えませんでした。太鼓は、画面やキーでたたけます', 5); } finally { for (const id of LIST) $('#' + id).disabled = false; } };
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
const goStage = async (id) => { for (const b of $('#stages').children) b.disabled = true; try { if (place.id !== id) say('舞台を準備しています', 30); if (await place.go(id)) { people.dress(id); wear.dress(id); paint(id); robot.dress?.(id); if (heart.lead && !heart.song) sound.music?.start(heart.lead.move, id); for (const b of $('#stages').children) b.setAttribute('aria-pressed', String(b.dataset.id === id)); say(STAGES[id].name, 1.8); shut(); } } catch (e) { console.warn(e); say('舞台を読み込めませんでした。もう一度選んでください', 4); } finally { for (const b of $('#stages').children) b.disabled = false; } };
for (const [id, S] of Object.entries(STAGES)) { const b = document.createElement('button'); b.type = 'button'; b.dataset.id = id; b.textContent = S.name; b.setAttribute('aria-pressed', String(id === first)); b.addEventListener('click', () => goStage(id)); $('#stages').append(b); }
$('#mute').addEventListener('click', (e) => { sound.mute(!sound.muted); e.target.textContent = sound.muted ? '音を出す' : '音を消す'; });

let quality = 1, dist = 9; const look = new T.Vector3(0, 1.3, 0), aim = new T.Vector3();
function resize() { const w = innerWidth, h = innerHeight; renderer.setPixelRatio(Math.min(devicePixelRatio, small ? 1.6 : 1.75, Math.max(1, Math.sqrt(2.1e6 / (w * h)))) * quality); renderer.setSize(w, h, false); camera.aspect = w / h; const t = Math.tan(camera.fov * Math.PI / 360); dist = Math.max(7.7, 2.2 / (t * camera.aspect)); camera.updateProjectionMatrix(); polish.resize(); sparks.resize(); lane.resize(); }
addEventListener('resize', resize); resize();
let now = 0, debt = 0, near = 0, lastPulse = 0, shown = 0;
function advance(dt) { debt = Math.min(debt + dt, .1); while (debt >= .02 - 1e-9) { heart.step(); debt -= .02; } }
function tick(dt) {
  if (source?.clock) { const c = source.clock(); heart.listen(c); } now += dt; advance(dt); const lead = heart.lead, dancing = heart.mode === 'dance', pulse = heart.pulse(), steady = heart.beat.bpm > 0 && (heart.beat.active(heart.t) || (!!lead && heart.heat > .3)), ph = pulse - Math.round(pulse), hit = steady ? Math.exp(-ph * ph * 40) : 0;
  const clapping = people.update(dt, { heat: heart.heat, pulse, steady, bpm: heart.bpm || 100, dance: lead?.move.id ?? null, at: lead?.at ?? 0, full: !!lead?.full, sync: heart.sync }); if (steady && Math.floor(pulse) !== lastPulse && clapping > .06) sound.crowd(clapping); lastPulse = Math.floor(pulse);
  if (lead && !heart.song) sound.music?.update(Math.max(0, lead.n - Math.floor(lead.n0 / 4) * 4), lead.rate);
  place.update(dt, now, heart.heat, hit, world, pulse, !!lead, heart.sync); robot.update(dt, lead ? heart.sync : heart.heat * .3, hit); wear.update(dt);
  const count = $('#count'); if (heart.count) { if (count.textContent !== String(heart.count)) { count.textContent = heart.count; if (!calm) count.animate([{ transform: 'scale(1.5)', opacity: 0 }, { transform: 'scale(1)', opacity: 1, offset: .35 }, { transform: 'scale(.97)' }], { duration: 340, easing: 'cubic-bezier(.2,.8,.3,1)' }); } } count.classList.toggle('on', heart.count > 0); const bar = $('#sync'); bar.hidden = !lead; if (lead) { bar.querySelector('b').style.transform = `scaleX(${heart.sync.toFixed(3)})`; bar.classList.toggle('on', heart.sync > .8); }
  near += ((dancing ? 1 : 0) - near) * Math.min(1, dt * .8); aim.set(world.x * .3, 1.32 - .12 * near, -world.y * .3); look.lerp(aim, Math.min(1, dt * 1.5)); kick *= Math.exp(-dt * 9); const d = dist * (1 - .2 * near - (calm ? 0 : .012 * kick)), a = calm ? 0 : Math.sin(now * .11) * .09; camera.position.set(Math.sin(a) * d, 1.95 - .5 * near, Math.cos(a) * d); if (!calm) { camera.position.x += .016 * Math.sin(now * 1.3) + .01 * Math.sin(now * 2.9 + 1); camera.position.y += .012 * Math.sin(now * 1.7 + 2); } camera.lookAt(look); // 人が手で持っているような、わずかな揺れ
  lane.chart.level = source?.kind === 'mic' ? 0 : dancing ? heart.synced ? 3 : 2 : lead ? 1 : 0; lane.update(dt, here(), heart.beat.bpm, heart.t - heart.beat.last < 2.2 && heart.beat.count > 0, dancing && !!heart.synced, heart.song ? null : lead ? .3 : .8); sparks.update(dt); ground.update(now, renderer.domElement.height); if (now - shown > .2) { shown = now; status(); }
  polish.render(dt, now, camera.position.distanceTo(aim.set(world.x, 1, -world.y)), [...place.under, ground.shade], !!place.current?.S.wet);
}
if (Q.has('look')) polish.level = +Q.get('look'); const best = polish.level; let late = 0, fine = 0, again = 0, before = performance.now(), since = before, count = 0;
if (!Q.has('still')) renderer.setAnimationLoop((t) => { const dt = Math.min(.05, (t - before) / 1000); if (t - before > 500) { since = t; count = 0; } before = t; count++; if (t - since > 2000) { const ms = (t - since) / count; late = ms > 20.5 ? late + 1 : 0; fine = ms < 17.6 ? fine + 1 : 0; if (fine > 2 && polish.level < best && again < 2 && !Q.has('look')) { polish.level++; again++; fine = 0; } // 始まりのもたつきで下げたときは、2回まで戻してみる
     if (late < 2 || Q.has('look')) { /* たまたま遅れただけなら、そのまま */ } else if (polish.level > 0) polish.level--; else if (ms > 24 && quality > .5) { quality = Math.max(.5, quality * Math.max(.75, 17 / ms)); resize(); } since = t; count = 0; } if (!guide.open) tick(dt); }); // 遅い端末では、描く細かさを自動で下げる
// 試験用。bpm の速さで sec 秒たたいたことにして進める
window.app = { goStage, lane, playSong: (f) => { sound.wake(); return openSource('file', () => playSong(f)); }, get source() { return source; }, wear, heart, world, people, place, robot, camera, scene, renderer, sound, loading, tick, clap, look: polish, get quality() { return quality; }, async run(sec, bpm = 0) { await loading; let next = 0; for (let i = 0; i < sec * 50; i++) { if (bpm && i * .02 >= next) { heart.clap(); next += 60 / bpm; } heart.step(); } for (let i = 0; i < 60; i++) { if (bpm && i * .02 % (60 / bpm) < .02) { heart.clap(); place.hit(...YOU, now, 1); } tick(.02); } return { mode: heart.mode, heat: heart.heat, level: heart.level, move: heart.move?.id, bpm: heart.bpm, x: world.x, y: world.y, falls: heart.falls }; } };
document.body.classList.add('ready');
