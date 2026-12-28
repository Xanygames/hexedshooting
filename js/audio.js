// The 8-bit look uses synthesised chip sounds; the realistic look plays recordings from snd/ over them.
import { REAL } from './look.js';
const files = {};
let ac, master, sfx, music, verb, noiseBuf, amb = {}, on = true, vol = .9;
const rnd = (a, b) => a + Math.random() * (b - a);
export const A = {
  init() {
    if (ac) { ac.resume?.(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    try { ac = new AC(); } catch { return; }
    const comp = ac.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 5; comp.connect(ac.destination);
    master = ac.createGain(); master.gain.value = on ? vol : 0; master.connect(comp); sfx = ac.createGain(); sfx.connect(master); music = ac.createGain(); music.gain.value = REAL ? 0 : .3; music.connect(master);
    noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = noiseBuf.getChannelData(0); let hold = 0; for (let i = 0; i < d.length; i++) { if (i % 5 === 0) hold = Math.round((Math.random() * 2 - 1) * 7) / 7; d[i] = hold; } // stepped noise, like a console's noise channel
    const ir = ac.createBuffer(2, ac.sampleRate * 1.7, ac.sampleRate); for (let c = 0; c < 2; c++) { const q = ir.getChannelData(c); for (let i = 0; i < q.length; i++) q[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / q.length, 3.4); }
    verb = ac.createConvolver(); verb.buffer = ir; const vg = ac.createGain(); vg.gain.value = .13; verb.connect(vg); vg.connect(master);
    const loop = (f, q, g) => { const s = ac.createBufferSource(); s.buffer = noiseBuf; s.loop = true; const fl = ac.createBiquadFilter(); fl.type = 'bandpass'; fl.frequency.value = f; fl.Q.value = q; const gg = ac.createGain(); gg.gain.value = g; s.connect(fl); fl.connect(gg); gg.connect(master); s.start(); return gg; };
    if (REAL) { d.forEach((_, i) => { d[i] = Math.random() * 2 - 1; }); fetchAll(); }
    amb.wind = loop(260, .5, .035); amb.rain = loop(3600, .3, 0);
  },
  set(o) { if ('on' in o) on = o.on; if (master) master.gain.setTargetAtTime(on ? vol : 0, ac.currentTime, .05); },
  suspend(b) { if (ac) b ? ac.suspend() : ac.resume(); },
  rain(k) { amb.rain && amb.rain.gain.setTargetAtTime(k * .05, ac.currentTime, .5); }
};
// Encoders pad the start of a file, so each recording starts at its first audible sample
async function fetchAll() { await Promise.all(['rifle', 'pistol', 'shotgun', 'sniper', 'boom', 'whiz', 'magin', 'bolt', 'step', 'groan', 'wind'].map(async n => { try { const r = await fetch(new URL(`../snd/${n}.mp3`, import.meta.url)); if (!r.ok) return; const b = await ac.decodeAudioData(await r.arrayBuffer()), d = b.getChannelData(0); let i = 0; while (i < d.length && Math.abs(d[i]) < .02) i++; files[n] = { b, at: n === 'wind' ? .06 : Math.max(0, i / b.sampleRate - .002) }; } catch { /* the synthesised sound stays */ } })); if (files.wind) { const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = files.wind.b; s.loop = true; s.loopStart = .06; s.loopEnd = s.buffer.duration - .06; g.gain.value = .3; s.connect(g); g.connect(master); s.start(0, .06); amb.wind.gain.value = 0; } }
function sample(n, dst, rate = 1, g = 1, cut = 0) { const f = files[n]; if (!f) return false; const s = ac.createBufferSource(), a = ac.createGain(), t = ac.currentTime; s.buffer = f.b; s.playbackRate.value = rate; a.gain.value = g; if (cut) { a.gain.setValueAtTime(g, t + cut * .5); a.gain.exponentialRampToValueAtTime(.001, t + cut); } s.connect(a); a.connect(dst); s.start(t, f.at); if (cut) s.stop(t + cut); return true; }
// recording, speed, level, length for each weapon family; distant guns lose their top end
const REC = { rifle: ['rifle', 1, .85, .55], pistol: ['pistol', 1, .9, 0], smg: ['pistol', 1.18, .7, .3], shotgun: ['shotgun', 1, 1, 0], sniper: ['sniper', 1, 1, 0], lmg: ['rifle', .86, .95, .5], rpg: ['shotgun', .62, .9, 0], enemy: ['rifle', 1.08, .8, .6] };
function out(pan, gain, wet) { const g = ac.createGain(); g.gain.value = gain; let n = g; if (ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); g.connect(p); n = p; } n.connect(sfx); if (wet) { const w = ac.createGain(); w.gain.value = wet; n.connect(w); w.connect(verb); } return g; }
function noise(dst, t, dur, f0, f1, type, g, q = .8) { const s = ac.createBufferSource(); s.buffer = noiseBuf; const f = ac.createBiquadFilter(); f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur); const a = ac.createGain(); a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(.0008, t + dur); s.connect(f); f.connect(a); a.connect(dst); s.start(t, Math.random() * 1.2, dur + .02); }
function tone(dst, t, dur, f0, f1, type, g) { const o = ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur); const a = ac.createGain(); a.gain.setValueAtTime(.0001, t); a.gain.exponentialRampToValueAtTime(g, t + .004); a.gain.exponentialRampToValueAtTime(.0008, t + dur); o.connect(a); a.connect(dst); o.start(t); o.stop(t + dur + .02); }
const SHOT = { rifle: [.17, 3600, 150, .95, .5], pistol: [.13, 4600, 190, .8, .4], smg: [.09, 5000, 220, .62, .3], shotgun: [.34, 2600, 95, 1.3, .8], sniper: [.5, 3000, 85, 1.4, 1.3], lmg: [.19, 3000, 120, 1, .5], rpg: [.6, 1500, 70, 1.1, .9], enemy: [.14, 2300, 140, .7, .7], laser: [.12, 5200, 900, .3, .3] };
let last = {};
const gate = (k, ms) => { const n = performance.now(); if (n - (last[k] || 0) < ms) return true; last[k] = n; return false; };
export function shot(k, pan = 0, g = 1) { if (!ac || (k === 'enemy' && gate('e', 35))) return; if (REAL && REC[k] && files[REC[k][0]]) { const [n, r, v, c] = REC[k], o = out(pan, g * v * (k === 'enemy' ? .5 : .62), .25); let dst = o; if (k === 'enemy' || g < .5) { dst = ac.createBiquadFilter(); dst.type = 'lowpass'; dst.frequency.value = 900 + g * 5200; dst.connect(o); } sample(n, dst, r * rnd(.96, 1.04), 1, c); return; } const [d, hp, th, v, wet] = SHOT[k] || SHOT.rifle, t = ac.currentTime, o = out(pan, g * v * .42, wet), j = rnd(.94, 1.06); noise(o, t, d, hp * j, 300, 'lowpass', 1.1); if (k === 'laser') tone(o, t, .13, 1500 * j, 260, 'square', .8); else { tone(o, t, Math.min(.12, d * .6), th * 5.5 * j, th * .8, 'square', .5); tone(o, t, d * .8, th * j, 38, 'triangle', 1); } }
export function boom(pan = 0, g = 1) { if (!ac) return; if (REAL && sample('boom', out(pan, g * .95, .3), rnd(.92, 1.06))) return; const t = ac.currentTime, o = out(pan, g, 1); noise(o, t, 1.1, 1500, 50, 'lowpass', 1.2); tone(o, t, .7, 95, 24, 'sine', 1.1); noise(o, t + .05, .6, 3200, 300, 'bandpass', .3); }
const click = (o, t, f, g = .5) => { noise(o, t, .035, f, f * .6, 'bandpass', g, 3); tone(o, t, .025, f * .5, f * .3, 'square', g * .12); };
export function play(k, pan = 0, g = 1) {
  if (!ac) return; const t = ac.currentTime;
  if (REAL) { const [n, v, r, ms] = { magin: ['magin', .7, 1, 0], bolt: ['bolt', .7, 1, 0], step: ['step', .3, rnd(.9, 1.12), 120], whiz: ['whiz', .7, rnd(.92, 1.15), 90], moan: ['groan', .5, rnd(.78, 1.15), 500] }[k] || []; if (n && files[n]) { if (!ms || !gate(k, ms)) sample(n, out(k === 'magin' || k === 'bolt' ? .1 : pan, v * g, .12), r); return; } }
  switch (k) {
    case 'magout': { const o = out(.1, .5, .1); click(o, t, 1700); click(o, t + .06, 900); break; }
    case 'magin': { const o = out(.1, .6, .1); click(o, t, 1100, .8); click(o, t + .05, 2300); break; }
    case 'bolt': { const o = out(.1, .55, .1); click(o, t, 2400); click(o, t + .09, 1500, .8); break; }
    case 'dry': click(out(0, .5), t, 2600); break;
    case 'step': if (!gate('s', 120)) { const o = out(rnd(-.1, .1), .13 * g); noise(o, t, .08, rnd(500, 800), 180, 'lowpass', 1); noise(o, t + .02, .05, 2600, 1500, 'bandpass', .16); } break;
    case 'land': noise(out(0, .35), t, .16, 420, 70, 'lowpass', 1); break;
    case 'hit': tone(out(0, .22), t, .05, 1900, 1300, 'square', .5); break;
    case 'head': { const o = out(0, .3, .15); tone(o, t, .09, 2700, 2100, 'triangle', .9); tone(o, t + .03, .12, 3900, 3300, 'sine', .6); break; }
    case 'kill': { const o = out(0, .26, .1); tone(o, t, .09, 720, 420, 'square', .4); tone(o, t + .05, .16, 1080, 1060, 'triangle', .8); break; }
    case 'hurt': { const o = out(pan, .5); noise(o, t, .16, 900, 120, 'lowpass', 1); tone(o, t, .14, 150, 60, 'sawtooth', .5); break; }
    case 'whiz': if (!gate('w', 90)) noise(out(pan, .24), t, .13, 5200, 1500, 'bandpass', 1, 4); break;
    case 'coin': { const o = out(0, .16); tone(o, t, .07, 1320, 1320, 'square', .4); tone(o, t + .06, .17, 1980, 1980, 'square', .35); break; }
    case 'buy': [660, 880, 1320].forEach((f, i) => tone(out(0, .2, .2), t + i * .07, .2, f, f, 'triangle', .8)); break;
    case 'no': tone(out(0, .2), t, .16, 190, 140, 'square', .5); break;
    case 'ui': tone(out(0, .12), t, .05, 900, 1250, 'triangle', .8); break;
    case 'wave': { const o = out(0, .5, 1); [98, 147, 196].forEach((f, i) => tone(o, t + i * .13, .9, f, f * .99, 'sawtooth', .22)); noise(o, t, .9, 200, 2400, 'bandpass', .18); break; }
    case 'clear': { [392, 494, 587, 784].forEach((f, i) => tone(out(0, .22, .6), t + i * .1, .5, f, f, 'triangle', .8)); break; }
    case 'boss': { const o = out(0, .75, 1); tone(o, t, 1.9, 74, 46, 'sawtooth', .6); tone(o, t, 1.9, 78, 48, 'sawtooth', .5); noise(o, t, 1.6, 120, 700, 'lowpass', .5); break; }
    case 'die': { const o = out(0, .5, 1); [220, 175, 131, 98].forEach((f, i) => tone(o, t + i * .22, .7, f, f * .97, 'sawtooth', .3)); break; }
    case 'thunder': noise(out(rnd(-.6, .6), .9, 1), t + .35, 2.4, 500, 40, 'lowpass', .9); break;
    case 'grunt': if (!gate('g', 60)) { const o = out(pan, .32 * g, .3), f = rnd(105, 160); tone(o, t, .22, f * 1.4, f * .6, 'sawtooth', .5); noise(o, t, .18, 900, 350, 'bandpass', .5, 3); } break;
    case 'radio': { const o = out(pan, .18 * g, .2); for (let i = 0; i < 4; i++) tone(o, t + i * .07, .05, rnd(300, 700), rnd(300, 700), 'square', .3); noise(o, t, .34, 2100, 1700, 'bandpass', .5, 5); break; }
    case 'moan': if (!gate('m', 500)) { const o = out(pan, .34 * g, .6), f = rnd(70, 115), l = rnd(.7, 1.3); tone(o, t, l, f, f * rnd(.6, 1.3), 'sawtooth', .5); tone(o, t + .05, l, f * 1.51, f * .9, 'sawtooth', .22); noise(o, t, l, 520, 260, 'bandpass', .5, 5); } break;
    case 'bark': if (!gate('bk', 250)) { const o = out(pan, .4 * g, .3); for (let i = 0; i < 2; i++) { tone(o, t + i * .17, .11, 260, 110, 'sawtooth', .6); noise(o, t + i * .17, .1, 900, 300, 'bandpass', .6, 2); } } break;
    case 'tear': { const o = out(pan, .55 * g, .2); noise(o, t, .09, 1900, 400, 'bandpass', 1, 2); noise(o, t + .07, .14, 700, 160, 'lowpass', .9); tone(o, t + .02, .1, 190, 90, 'square', .25); break; }
    case 'nail': { const o = out(0, .5, .15); for (const q of [0, .13]) { click(o, t + q, 1300, .9); tone(o, t + q, .05, 420, 200, 'square', .2); } break; }
    case 'slash': { const o = out(0, .5, .1); noise(o, t, .16, 1200, 5200, 'bandpass', .9, 2); tone(o, t, .1, 900, 240, 'square', .12); break; }
    case 'pin': click(out(-.1, .5), t, 3300); break;
    case 'heal': [523, 784].forEach((f, i) => tone(out(0, .16, .3), t + i * .08, .25, f, f, 'sine', .9)); break;
    case 'beep': tone(out(pan, .25 * g, .2), t, .07, 1500, 1500, 'square', .5); break;
    case 'heart': { const o = out(0, .55); tone(o, t, .13, 62, 40, 'sine', 1); tone(o, t + .17, .15, 55, 36, 'sine', .8); break; }
  }
}
// Chip score: square lead, triangle bass and noise drums. Layers join as the fight heats up.
let step = 0, next = 0; const HZ = n => 440 * Math.pow(2, (n - 69) / 12), BASS = [45, 45, 41, 43], ARP = [[0, 3, 7, 12], [0, 3, 7, 10], [0, 4, 7, 12], [0, 4, 7, 11]];
const LEAD = [69, 0, 72, 0, 76, 0, 74, 72, 74, 0, 0, 72, 69, 0, 67, 0, 69, 0, 72, 0, 77, 0, 76, 74, 79, 0, 76, 0, 74, 0, 71, 0], BOSS = [57, 0, 57, 60, 0, 57, 63, 62, 57, 0, 57, 60, 0, 65, 64, 60];
export function score(heat, boss) {
  if (!ac || ac.state !== 'running' || !on) return; if (next < ac.currentTime) next = ac.currentTime + .05; const q = 60 / (boss ? 150 : 128) / 4;
  while (next < ac.currentTime + .14) {
    const s = step % 16, bar = (step >> 4) % 4, r = BASS[bar] - (boss ? 1 : 0), t = next, o = music;
    if (s % 2 === 0) tone(o, t, q * 1.7, HZ(r - 12 + (s % 8 === 6 ? 12 : 0)), HZ(r - 12 + (s % 8 === 6 ? 12 : 0)), 'triangle', .75);
    if (heat > .1) tone(o, t, q * .8, HZ(r + 12 + ARP[bar][s % 4]), HZ(r + 12 + ARP[bar][s % 4]), 'square', .055 + heat * .05);
    if (s % 8 === 0) tone(o, t, .11, 170, 45, 'square', .3); if (s % 8 === 4 && heat > .2) noise(o, t, .1, 3000, 1200, 'bandpass', .5); if (heat > .4 && s % 2) noise(o, t, .025, 9000, 8000, 'highpass', .16);
    const n = boss ? BOSS[s] : heat > .3 || (step >> 6) % 2 ? LEAD[step % 32] : 0; if (n) tone(o, t, q * 1.8, HZ(n), HZ(n), 'square', boss ? .13 : .1);
    next += q; step++;
  }
}
