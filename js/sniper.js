// Sniper contracts: one rooftop, a crowded street, and a written description of who to find.
import * as THREE from 'three';
import { Kit } from './gear.js';
import { REAL, wrap } from './look.js';
import { loft, ball } from './bodies.js';
import { bakeSheet, spriteMesh, ambient } from './sprites.js';
import { shot, play } from './audio.js';

const rnd = (a, b) => a + Math.random() * (b - a), pick = a => a[(Math.random() * a.length) | 0], clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = t => t * t * (3 - 2 * t);
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
const DYE = { red: 0xe03030, blue: 0x2a6fe0, green: 0x35a050, yellow: 0xffcf30, white: 0xf4f0e8, black: 0x26242c, orange: 0xf07a20, purple: 0x8a48c0, pink: 0xf08ac0 }, LEG = { black: 0x2a2830, blue: 0x34508a, white: 0xe8e4da, brown: 0x7a5232 }, HAIR = { black: 0x1e1a1e, blond: 0xf2cf6a, red: 0xc05a28, grey: 0xb8b8c0, bald: 0 }, SKIN = [0xf0c49a, 0xd39a6a, 0xa87048, 0x7a4c32];
const KIND = { shirt: 'T-shirt', hoodie: 'hoodie', coat: 'long coat', dress: 'dress' }, HATS = { 'red cap': 0xe03030, 'blue cap': 0x2a6fe0, 'cowboy hat': 0x8a5a30, 'hard hat': 0xffcf30, 'beanie': 0x35a050 }, ITEMS = ['briefcase', 'backpack', 'shopping bag', 'guitar case', 'red umbrella', 'yellow umbrella'];
const an = w => (/^[aeiou]/.test(w) ? 'an ' : 'a ') + w;
const SAY = {
  top: l => `Wears ${an(l.top)} ${KIND[l.kind]}`, legs: l => `${l.legs[0].toUpperCase() + l.legs.slice(1)} trousers`, hat: l => `Wears ${an(l.hat)}`, item: l => `Carries ${an(l.item)}`, glasses: () => 'Dark sunglasses', hair: l => l.hair === 'bald' ? 'Bald head' : `${l.hair[0].toUpperCase() + l.hair.slice(1)} hair, no hat`,
  act: l => ({ walk: 'Never stops walking', stand: 'Stands still, not on the phone', phone: 'Talking on the phone' })[l.act]
};
const same = (k, a, b) => k === 'top' ? a.top === b.top && a.kind === b.kind : a[k] === b[k], fits = (l, m) => m.keys.every(k => same(k, l, m.look));
function person() {
  const kind = pick(['shirt', 'shirt', 'hoodie', 'coat', 'dress']), hat = Math.random() < .38 ? pick(Object.keys(HATS)) : null, item = Math.random() < .5 ? pick(ITEMS) : null;
  return { kind, top: pick(Object.keys(DYE)), legs: pick(Object.keys(LEG)), hat, item, hair: pick(Object.keys(HAIR)), glasses: Math.random() < .25, beard: kind !== 'dress' && Math.random() < .25, act: pick(['walk', 'walk', 'walk', 'stand', 'phone']), skin: pick(SKIN), long: kind === 'dress' };
}
// A target whose chosen clues are all things you can actually see
function dossier(lv, taken) {
  for (;;) {
    const look = person(); if (Math.random() < .6 && !look.hat) look.hat = pick(Object.keys(HATS)); if (Math.random() < .6 && !look.item) look.item = pick(ITEMS); const brolly = look.item?.includes('umbrella');
    if (brolly) look.hat = null; const can = ['act']; if (look.kind !== 'dress' && look.kind !== 'coat') can.push('legs'); if (look.hat) can.push('hat', 'hat'); if (look.item) can.push('item', 'item'); if (look.glasses && !brolly) can.push('glasses'); if (!look.hat && !brolly) can.push('hair');
    const keys = [...new Set(['top', ...shuffle(can)])].slice(0, Math.min(4, 2 + (lv > 3) + (lv > 8))); if (lv > 5 && keys.length > 3 && Math.random() < .5) keys.shift(); const m = { look, keys }; if (!taken.some(t => fits(t.look, m) || fits(look, t))) return m;
  }
}
function crowd(ms, n) {
  const out = []; while (out.length < n) {
    const m = pick(ms); let l; if (out.length < n * .55) { l = { ...m.look, skin: pick(SKIN) }; const k = pick(m.keys), o = person(); if (k === 'top') { if (Math.random() < .6) l.top = o.top; else { l.kind = o.kind; l.long = o.long; } } else if (k === 'glasses') l.glasses = !l.glasses; else l[k] = o[k]; if (k === 'hair') l.hat = null; if (!m.keys.includes('act')) l.act = o.act; if (!m.keys.includes('legs')) l.legs = o.legs; } else l = person();
    if (l.item?.includes('umbrella')) l.hat = null; if (!ms.some(q => fits(l, q))) out.push(l);
  } return out;
}
function figure(l, f) { // f: 0 idle, 1 and 2 stride, 3 on the ground
  Kit.fine = 1; const k = new Kit(), top = DYE[l.top], sk = l.skin, dress = l.kind === 'dress', leg = dress ? sk : LEG[l.legs], st = f === 1 ? 1 : f === 2 ? -1 : 0;
  for (const s of [-1, 1]) { const z = st * s * .3, y = z < 0 ? .16 : .07, kn = [s * .1, .5, z * .4 + (st ? .08 : .01)]; k.limb([s * .09, .92, 0], kn, .092, .072, leg).limb(kn, [s * .1, y, z], .07, .055, leg).b(.11, .1, .25, s * .1, y - .02, z + .05, 0x241c22, 0, 0, 0, .03); }
  if (REAL) { k.add(loft([[.86, .165, .12], [.98, .162, .118], [1.14, .16, .115], [1.3, .19, .125], [1.4, .2, .115], [1.46, .13, .085], [1.5, .07, .065]], 20, .02), 0, 0, 0, top); for (const s of [-1, 1]) k.add(ball(.075, .08, .078), s * .215, 1.38, 0, top); } else k.b(.4, .52, .25, 0, 1.17, 0, top, 0, 0, 0, .08); if (l.kind === 'coat') k.add(new THREE.CylinderGeometry(.2, .29, .62, REAL ? 22 : 8), 0, .74, 0, top).b(.05, .85, .02, 0, 1, .15, 0xf4f0e8); else if (dress) k.add(new THREE.CylinderGeometry(.17, .33, .5, REAL ? 22 : 9), 0, .75, 0, top); else k.b(.36, .16, .24, 0, .92, 0, leg, 0, 0, 0, .05); if (l.kind === 'hoodie') k.b(.3, .16, .2, 0, 1.44, -.1, top, .3, 0, 0, .06).b(.24, .12, .03, 0, 1.02, .13, 0x26242c);
  const bag = l.item === 'briefcase' || l.item === 'shopping bag', br = l.item?.includes('umbrella'), rh = br ? [-.2, 1.3, .24] : [-.31, .86, bag ? .03 : -st * .26], lh = l.act === 'phone' ? [.17, 1.58, .06] : [.31, .86, st * .26], le = l.act === 'phone' ? [.38, 1.3, .12] : [.31, 1.12, st * .06 - .03], sleeve = l.kind === 'shirt' || dress ? sk : top;
  k.limb([-.23, 1.38, 0], [-.32, 1.12, br ? .1 : -.03], .072, .06, top).limb([-.32, 1.12, br ? .1 : -.03], rh, .058, .045, sleeve).limb([.23, 1.38, 0], le, .072, .06, top).limb(le, lh, .058, .045, sleeve); for (const h of [rh, lh]) k.b(.08, .09, .08, ...h, sk, 0, 0, 0, .025); if (l.act === 'phone') k.b(.03, .16, .07, .14, 1.62, .06, 0x1a1a24);
  if (l.item === 'briefcase') k.b(.12, .3, .44, -.33, .64, .03, 0x7a4a26, 0, 0, 0, .02).b(.13, .05, .1, -.33, .7, .03, 0xffcf30); if (l.item === 'shopping bag') k.b(.18, .38, .32, -.34, .6, .03, 0xf4f0e8).b(.19, .14, .33, -.34, .6, .03, 0xe03030); if (l.item === 'backpack') k.b(.36, .48, .24, 0, 1.18, -.25, 0x2f8f6a, 0, 0, 0, .07).b(.28, .18, .08, 0, 1.06, -.39, 0xffcf30, 0, 0, 0, .03); if (l.item === 'guitar case') k.b(.4, .5, .16, -.08, .92, -.23, 0x5a3420, 0, 0, .3, .07).b(.15, .66, .13, .1, 1.45, -.23, 0x5a3420, 0, 0, .3, .04);
  if (br) { const c = DYE[l.item.split(' ')[0]]; k.limb([-.2, 1.2, .24], [-.12, 1.96, .1], .014, .014, 0x26242c).add(new THREE.ConeGeometry(.62, .26, 8), -.08, 1.93, .06, c); }
  k.limb([0, 1.4, 0], [0, 1.53, 0], .06, .06, sk); const hd = new THREE.SphereGeometry(REAL ? .125 : .142, REAL ? 22 : 12, REAL ? 16 : 9); hd.scale(REAL ? .88 : .95, 1.12, 1); if (REAL) { k.add(ball(.06, .05, .06), 0, 1.575, .045, sk).add(ball(.016, .026, .022, 8), 0, 1.65, .12, sk); for (const s of [-1, 1]) k.add(ball(.014, .032, .022, 8), s * .11, 1.66, -.005, sk); } k.add(hd, 0, 1.66, 0, sk); if (l.hair !== 'bald') { const h = new THREE.SphereGeometry(REAL ? .138 : .158, REAL ? 20 : 12, REAL ? 12 : 7, 0, 6.284, 0, 1.55); h.rotateX(-.35); k.add(h, 0, 1.68, -.015, HAIR[l.hair]); if (l.long) k.b(.27, .34, .1, 0, 1.56, -.12, HAIR[l.hair], 0, 0, 0, .04); }
  if (l.glasses) k.b(.25, .06, .05, 0, 1.68, .125, 0x101018); else for (const s of [-1, 1]) REAL ? k.add(ball(.013, .012, .01, 8), s * .042, 1.675, .11, 0x1c1614) : k.b(.032, .04, .02, s * .052, 1.68, .138, 0x26202a); if (l.beard) k.b(.2, .1, .1, 0, 1.565, .09, HAIR[l.hair] || 0x3a2a24, 0, 0, 0, .03);
  if (l.hat) { const c = HATS[l.hat]; if (l.hat === 'cowboy hat') k.add(new THREE.CylinderGeometry(.31, .31, .03, 14), 0, 1.76, 0, c).add(new THREE.CylinderGeometry(.12, .16, .17, 10), 0, 1.85, 0, c).add(new THREE.CylinderGeometry(.162, .165, .04, 10), 0, 1.79, 0, 0x26242c); else { const h = new THREE.SphereGeometry(REAL ? .15 : .176, REAL ? 22 : 12, REAL ? 12 : 7, 0, 6.284, 0, 1.6); k.add(h, 0, 1.7, 0, c); if (l.hat.includes('cap')) k.b(.22, .025, .17, 0, 1.735, .2, c); if (l.hat === 'hard hat') k.add(new THREE.CylinderGeometry(.21, .21, .025, 14), 0, 1.71, .02, c).b(.05, .05, .34, 0, 1.86, 0, 0xf4f0e8); if (l.hat === 'beanie') k.add(new THREE.CylinderGeometry(.18, .18, .07, 12), 0, 1.72, 0, 0xf4f0e8).add(new THREE.SphereGeometry(.05, 6, 5), 0, 1.9, 0, 0xf4f0e8); } }
  Kit.fine = REAL ? 3 : 1; const g = k.geo(); if (f === 3) { g.rotateX(-1.45); g.translate(0, .16, .8); } return g;
}

const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; }, $ = id => document.getElementById(id);

export class Sniper {
  // api: { scene, world, renderer, cam, fx, guns, rig, vfov(), save, store, go(state), menu(), resize(), stats(id), touch() }
  constructor(api) {
    Object.assign(this, api); this.people = []; this.scoped = false; this.zoom = 0; this.active = false; this.focus = { position: new THREE.Vector3() };
    this.bullet = new THREE.Mesh(new Kit().c(.05, .05, .16, 0, 0, 0, 0xe0a040, 10).c(.002, .05, .14, 0, 0, -.15, 0xf0c070, 10).geo(), new THREE.MeshStandardMaterial({ vertexColors: true, metalness: .7, roughness: .3 })); this.bullet.scale.setScalar(1.7); this.bullet.visible = false; this.scene.add(this.bullet);
  }
  // Good rooftop edges: tall buildings from which plenty of street is visible
  scout() {
    if (this.nests) return; const W = this.world, pts = [], all = []; for (let i = 0; pts.length < 90 && i < 3000; i++) { const x = rnd(-44, 44), z = rnd(-44, 44); if (W.h[W.cell(x, z)] < .3) pts.push([x, z]); }
    for (const b of W.boxes) { if (b.y0 > .2 || b.y1 < 12 || b.y1 > 27 || b.x1 - b.x0 < 6) continue; const cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2; let best = null; for (const [x, z] of [[b.x0 - .6, cz], [b.x1 + .6, cz], [cx, b.z0 - .6], [cx, b.z1 + .6]]) { if (Math.abs(x) > 60 || Math.abs(z) > 60) continue; const y = b.y1 + 1.5; let n = 0; for (const [a, c] of pts) { const d = Math.hypot(a - x, c - z); if (d > 14 && d < 78 && W.clear(x, y, z, a, 1.2, c)) n++; } if (!best || n > best.n) best = { x, y, z, n }; } if (best) all.push(best); }
    all.sort((a, b) => b.n - a.n); this.nests = all.slice(0, 6);
  }
  route(x, z, tx, tz) { // breadth-first walk over open ground
    const W = this.world, H = W.h, N = 120, s = W.cell(x, z), t = W.cell(tx, tz), from = this.from ||= new Int32Array(N * N); from.fill(-1); if (s < 0 || t < 0) return []; const q = [s]; from[s] = s; for (let i = 0; i < q.length && from[t] < 0; i++) { const c = q[i], a = c % N; for (const d of a % 2 ? [1, -1, N, -N] : [N, -N, 1, -1]) { const n = c + d; if (n < 0 || n >= N * N || Math.abs((n % N) - a) > 1 || from[n] >= 0 || H[n] > .3) continue; from[n] = c; q.push(n); } }
    if (from[t] < 0) return []; const o = []; for (let c = t; c !== s; c = from[c]) o.push([(c % N) - 59.5, ((c / N) | 0) - 59.5]); return o.reverse().filter((p, i, a) => i === a.length - 1 || i % 3 === 2);
  }
  // Build the next contract, then show the briefing
  brief() {
    this.scout(); this.clear(); const lv = this.save.snipe.lv, W = this.world; this.active = true; this.phase = 'brief'; this.lv = lv; const nest = this.nest = this.nests[(lv - 1) % this.nests.length], n = lv % 4 === 3 ? 2 : 1; this.targets = []; for (let i = 0; i < n; i++) this.targets.push(dossier(lv, this.targets));
    this.see = []; for (let i = 0; this.see.length < 60 && i < 2500; i++) { const x = rnd(-46, 46), z = rnd(-46, 46), d = Math.hypot(x - nest.x, z - nest.z); if (W.h[W.cell(x, z)] < .3 && d > 14 && d < 58 && W.clear(nest.x, nest.y, nest.z, x, 1.2, z)) this.see.push([x, z]); }
    const looks = [...this.targets.map(t => t.look), ...crowd(this.targets, Math.min(30, 15 + lv))], cells = [], dirs = []; this.people = looks.map((look, i) => { const b = cells.length; for (let f = 0; f < 3; f++) for (let d = 0; d < 8; d++) { cells.push([i, f]); dirs.push(d); } cells.push([i, 3]); dirs.push(1); const at = this.see[i * 2 % this.see.length]; return { look, base: b, target: i < n ? this.targets[i] : null, x: at[0] + rnd(-.3, .3), z: at[1] + rnd(-.3, .3), y: 0, yaw: rnd(0, 6.28), walk: rnd(0, 6), path: [], wait: 0, spd: rnd(1, 1.5), dead: 0, run: false, moving: false }; });
    if (REAL) { const mt = this.cloth ||= wrap(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8 }), { detail: 'cloth', scale: 2.4, bump: .003, wear: 0, base: 2.1, sat: 1.05 }); this.sp = new THREE.Group(); for (const p of this.people) { p.g = [0, 1, 2, 3].map(f => figure(p.look, f)); p.m = new THREE.Mesh(p.g[0], mt); p.m.castShadow = p.m.receiveShadow = true; this.sp.add(p.m); } this.scene.add(this.sp); this.resize(); } else {
    const st = new THREE.Scene(), mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8 }), mesh = new THREE.Mesh(new THREE.BufferGeometry(), mat); st.add(mesh); let last = ''; const sheet = bakeSheet(this.renderer, st, dirs, ([i, f]) => { const k = i + '.' + f; if (k !== last) { last = k; mesh.geometry.dispose(); mesh.geometry = figure(looks[i], f); } }, cells, { cw: 64, ch: 80, cols: 30, ww: 1.76, elev: 2.4 }); mesh.geometry.dispose(); mat.dispose(); this.sheet = sheet; this.sp = spriteMesh(this.scene, sheet, looks.length); this.resize(); }
    for (const p of this.people) if (p.look.act !== 'walk') p.wait = 1e9;
    this.time = Math.max(32, 75 - lv * 2); this.ammo = this.maxAmmo = n + 2 + (Object.values(this.fit()).includes('ext') ? 1 : 0); this.shots = 0; this.heads = 0; this.wind = lv < 6 ? 0 : Math.round(rnd(1, Math.min(5, 1 + lv / 4))) * (Math.random() < .5 ? -1 : 1); this.panic = 0; this.scoped = false; this.zoom = 0; this.breath = 1; this.hold = false; this.kick = 0; this.cd = 0; this.over = 0; this.fly = null; W.setMood(lv % 3 === 0 ? 'night' : 'dusk'); this.face = Math.atan2(nest.x, nest.z); this.yaw = this.face; this.pitch = -.35;
    for (const t of this.targets) { const p = this.people.find(p => p.target === t), s = W.spots.map(s => ({ s, d: Math.hypot(s.x - p.x, s.z - p.z) })).sort((a, b) => a.d - b.d)[0]; t.near = p.look.act !== 'walk' && s.d < 11 && lv % 2 === 0 ? s.s.name : null; t.done = false; }
    const b = $('brief'), c = el('div', 'dos'); c.append(...this.cards()); const acts = el('div', 'acts'), go = el('button', 'go', 'Take the shot'), no = el('button', '', 'Main menu'); go.onclick = () => this.start(); no.onclick = () => this.leave(); acts.append(go, no); const tip = el('p', 'tip', `${this.time} seconds, ${this.ammo} bullets${this.wind ? ', windy' : ''}. Hit the wrong person and the contract fails.`); b.replaceChildren(el('h2', '', `Contract ${lv}`), c, tip, acts); b.hidden = false; this.go('brief');
  }
  cards() { return this.targets.map((t, i) => { const d = el('div', 'card'); d.append(el('h3', '', this.targets.length > 1 ? `Target ${i + 1}` : 'Your target')); const u = el('ul'); for (const k of t.keys) u.append(el('li', '', SAY[k](t.look))); if (t.near) u.append(el('li', '', `Near the ${t.near} sign`)); d.append(u); if (t.done) d.classList.add('done'); return d; }); }
  gun() { return this.save.owned.includes('titan') && (this.save.slots.p === 'titan' || !this.save.owned.includes('sniper')) ? 'titan' : 'sniper'; }
  fit() { return this.save.fit[this.gun()] || {}; }
  start() { $('brief').hidden = true; this.phase = 'hunt'; $('snCard').replaceChildren(...this.cards()); this.go('snipe'); play('bolt'); this.hud(true); }
  clear() { if (this.sp) { this.scene.remove(this.sp); if (REAL) for (const p of this.people) for (const g of p.g) g.dispose(); else { this.sp.geometry.dispose(); this.sp.material.dispose(); this.sheet.tex.dispose(); } this.sp = null; } this.people = []; this.bullet.visible = false; $('scope').style.display = 'none'; }
  leave() { $('brief').hidden = true; this.active = false; this.clear(); for (const k in this.guns) this.guns[k].group.visible = false; this.menu(); }
  look(dx, dy) { if (this.fly || this.phase !== 'hunt') return; const z = this.scoped ? this.fov() / 62 * (.5 + this.save.set.ads * .6) : 1, k = this.save.set.sens * z; this.yaw = clamp(this.yaw - dx * k, this.face - 1.5, this.face + 1.5); this.pitch = clamp(this.pitch - dy * k, -1.35, .15); }
  fov() { return [14, 7.5, 4][this.zoom]; }
  toggle() { if (this.phase === 'hunt' && !this.fly) { this.scoped = !this.scoped; play('ui'); } }
  nextZoom(d = 1) { if (!this.scoped) this.scoped = true; else this.zoom = d > 0 ? (this.zoom + 1) % 3 : clamp(this.zoom + d, 0, 2); play('ui'); }
  hitPerson(o, d, max) { let best = null; for (const p of this.people) { if (p.dead) continue; for (const [h, r, part] of [[1.67, .19, 'head'], [1.3, .26, 'body'], [.95, .24, 'body'], [.55, .2, 'body']]) { const ax = p.x - o.x, ay = p.y + h - o.y, az = p.z - o.z, b = ax * d.x + ay * d.y + az * d.z, c = ax * ax + ay * ay + az * az - b * b; if (b > 0 && c < r * r) { const t = b - Math.sqrt(r * r - c); if (t < max && (!best || t < best.t)) { best = { p, t, part }; } } } } return best; }
  fire() {
    if (this.phase !== 'hunt' || this.fly || this.cd > 0) return; if (!this.scoped) { this.scoped = true; play('ui'); return; } if (this.ammo <= 0) return; this.ammo--; this.shots++; this.cd = 1.25; const quiet = Object.values(this.fit()).includes('supp');
    const cam = this.cam, o = cam.position.clone(), d = new THREE.Vector3(0, 0, -1).transformDirection(cam.matrixWorld), right = new THREE.Vector3(1, 0, 0).transformDirection(cam.matrixWorld); d.addScaledVector(right, this.wind * .0021).normalize(); shot('sniper', 0, quiet ? .45 : 1); this.kick = .02; navigator.vibrate?.(30);
    const w = this.world.ray(o.x, o.y, o.z, d.x, d.y, d.z, 220), hit = this.hitPerson(o, d, w ? w.t : 220), t = hit ? hit.t : w ? w.t : 220, end = o.clone().addScaledVector(d, t), last = hit?.p.target && this.targets.filter(q => !q.done).length === 1;
    if (last) { this.fly = { t: 0, o, d, len: t, hit }; this.scoped = false; this.bullet.visible = true; this.bullet.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, -1), d); return; }
    this.fx.tracer(o.x, o.y - .1, o.z, end.x, end.y, end.z, 0xffd890, .05, .16); if (hit) this.strike(hit, d); else { if (w) this.fx.impact(end.x, end.y, end.z, w.nx, w.ny, w.nz); } if (!quiet || hit) this.scare(); if (this.phase === 'hunt' && this.ammo <= 0) this.over = 1.6;
  }
  strike(h, d) { const p = h.p, y = p.y + (h.part === 'head' ? 1.65 : 1.2); this.fx.hit(p.x, y, p.z, d.x, d.z, true); p.dead = .01; play(h.part === 'head' ? 'head' : 'hit'); if (!p.target) { this.finish(false, 'Wrong person'); return; } p.target.done = true; if (h.part === 'head') this.heads++; play('kill'); $('snCard').replaceChildren(...this.cards()); if (this.targets.every(t => t.done)) this.finish(true); }
  // A loud shot sends everyone running, and the target heads for the nearest way out
  scare() { if (this.panic || this.phase !== 'hunt') return; this.panic = 1; play('grunt'); for (const p of this.people) { if (p.dead) continue; p.run = true; p.wait = 0; p.path = []; if (p.target) { const ex = []; for (const r of [-36, 0, 36]) for (const s of [-1, 1]) ex.push([r, s * 54], [s * 54, r]); ex.sort((a, b) => Math.hypot(a[0] - p.x, a[1] - p.z) - Math.hypot(b[0] - p.x, b[1] - p.z)); p.path = this.route(p.x, p.z, ...(ex[1] || ex[0])); p.exit = true; } } this.say('They heard you. The target is running'); }
  say(t) { $('snMsg').textContent = t; this.msgT = 2.6; }
  finish(win, why) {
    if (this.phase === 'end') return; this.phase = 'end'; this.endT = win ? 1.5 : 1.7; this.win = win; this.why = why; if (!win) { play('die'); this.say(why); } else play('clear');
  }
  report() {
    const b = $('brief'), n = this.targets.length, lv = this.lv, acts = el('div', 'acts'), next = el('button', 'go', this.win ? 'Next contract' : 'Try again'), no = el('button', '', 'Main menu'); let info = [];
    if (this.win) { const stars = 1 + (this.heads === n ? 1 : 0) + (this.shots === n ? 1 : 0), pay = Math.round((100 + 30 * lv + 60 * stars) * (n > 1 ? 1.4 : 1)); this.save.coins += pay; this.save.snipe.lv++; this.save.snipe.stars += stars; const s = el('div', 'stars'); for (let i = 0; i < 3; i++) s.append(el('i', i < stars ? 'on' : '')); info = [s, el('p', '', [this.heads === n ? 'Headshot' : 'Aim for the head for a star', this.shots === n ? 'one bullet each' : 'waste no bullets for a star'].join(', ') + '.'), el('p', 'purse', `+${pay}`)]; play('coin'); }
    else info = [el('p', '', { 'Wrong person': 'That was not the target. Read every clue before you shoot.', 'Out of time': 'The target slipped away.', 'Target escaped': 'They reached the edge of the district. A suppressor keeps people calm after a miss.', 'Out of bullets': 'No bullets left.' }[this.why] || '')];
    this.store(); next.onclick = () => { b.hidden = true; play('ui'); this.brief(); }; no.onclick = () => this.leave(); acts.append(next, no); b.replaceChildren(el('h2', '', this.win ? 'Contract complete' : this.why), ...info, acts); b.hidden = false; $('scope').style.display = 'none'; this.go('brief');
  }
  update(dt) {
    const cam = this.cam, N = this.nest, real = dt; if (this.fly) dt *= .04; this.cd -= real; this.kick *= Math.exp(-real * 6); this.t = (this.t || 0) + real;
    if (this.phase === 'hunt' && !this.fly) { this.time -= dt; if (this.over > 0 && (this.over -= dt) <= 0) this.finish(false, 'Out of bullets'); if (this.time <= 0) this.finish(false, 'Out of time'); }
    for (const p of this.people) {
      if (p.dead) { p.dead += dt; continue; } p.moving = false; if (p.wait > 0) { p.wait -= dt; continue; }
      if (!p.path.length) { if (p.exit && this.phase === 'hunt') { if (Math.hypot(p.x, p.z) > 46) { this.finish(false, 'Target escaped'); continue; } } const g = pick(this.see); p.path = this.route(p.x, p.z, g[0], g[1]); if (!p.path.length) { p.wait = .5; continue; } }
      const [tx, tz] = p.path[0], dx = tx - p.x, dz = tz - p.z, d = Math.hypot(dx, dz), v = (p.run ? 2.9 : p.spd) * dt; if (d < v + .15) p.path.shift(); else { p.x += dx / d * v; p.z += dz / d * v; } p.walk += v * 4.2; p.moving = true; const a = Math.atan2(dx, dz), q = ((a - p.yaw + Math.PI) % 6.2832 + 6.2832) % 6.2832 - Math.PI; p.yaw += q * Math.min(1, dt * 7);
    }
    for (const p of this.people) p.y = Math.min(.2, this.world.h[this.world.cell(p.x, p.z)] || 0);
    $('scope').style.display = this.scoped && !this.fly && !this.hang ? 'block' : 'none';
    if (this.fly) { // bullet camera
      const f = this.fly; f.t += real; const k = clamp(f.t / 1.5, 0, 1), s = Math.min(f.len, f.len * (k * k * .85 + k * .15)), side = new THREE.Vector3(f.d.z, 0, -f.d.x).normalize(), at = f.o.clone().addScaledVector(f.d, s); this.bullet.position.copy(at); this.bullet.rotateZ(real * 26); const back = 1.5 + k * .9; cam.position.copy(at).addScaledVector(f.d, -back).addScaledVector(side, .35 + k * .6); cam.position.y += .22 + k * .25; if (cam.position.y < .5) cam.position.y = .5; cam.lookAt(at.clone().addScaledVector(f.d, 4)); cam.fov = 56; this.fx.hot.emit(at.x - f.d.x * .2, at.y - f.d.y * .2, at.z - f.d.z * .2, 0, 0, 0, .14, .12, .02, 0xffb050, .8);
      if (k >= 1) { this.bullet.visible = false; this.hang = { p: cam.position.clone(), l: at.clone() }; this.fly = null; this.strike(f.hit, f.d); }
    } else if (this.hang) { cam.position.copy(this.hang.p); cam.lookAt(this.hang.l); cam.fov = 50; }
    else {
      const steady = this.hold && this.breath > 0; this.breath = clamp(this.breath + (steady ? -real / 4 : real / 5), 0, 1); if (this.breath <= 0) this.hold = false; this.sw = (this.sw ?? 1) + ((steady ? .1 : 1) - (this.sw ?? 1)) * Math.min(1, real * 7); const a = .0034 * this.sw * (this.scoped ? 1 : .6);
      cam.position.set(N.x, N.y, N.z); cam.rotation.set(this.pitch + this.kick + Math.sin(this.t * 1.1) * a + Math.sin(this.t * 2.7) * a * .3, this.yaw + Math.cos(this.t * .8) * a, 0); cam.fov = this.scoped ? this.fov() : this.vfov();
    }
    cam.updateProjectionMatrix(); cam.updateMatrixWorld(); const m = this.guns[this.gun()], id = this.gun(), k = Math.tan(.5236) / Math.tan(cam.fov * Math.PI / 360); for (const q in this.guns) this.guns[q].group.visible = q === id && !this.scoped && !this.fly && !this.hang; m.group.position.set(.15, -.17 + Math.sin(this.t * 1.2) * .003, -.36 * k * 1.3 + this.kick * 2); m.group.rotation.set(this.kick * 2, .05, 0);
    if (this.phase === 'end' && !this.fly && (this.endT -= real) <= 0) { this.hang = null; this.phase = 'done'; this.report(); return; }
    this.focus.position.set(cam.position.x * .35, cam.position.y, cam.position.z * .35); if ((this.msgT -= real) <= 0) $('snMsg').textContent = ''; this.hud();
  }
  hud() { const t = Math.max(0, Math.ceil(this.time)); if (t !== this.lt) { this.lt = t; $('snTime').textContent = `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; $('snTime').className = t <= 10 ? 'low' : ''; if (t <= 5 && t > 0 && this.phase === 'hunt') play('beep'); } if (this.ammo !== this.la || this.maxAmmo !== this.lm) { this.la = this.ammo; this.lm = this.maxAmmo; $('snAmmo').replaceChildren(...Array.from({ length: this.maxAmmo }, (_, i) => el('i', i < this.ammo ? 'on' : ''))); } $('snWind').textContent = this.wind ? `Wind ${this.wind > 0 ? 'right' : 'left'} ${Math.abs(this.wind)}` : ''; $('snBreath').firstElementChild.style.width = this.breath * 100 + '%'; $('snZoom').textContent = this.scoped ? ['4x', '8x', '15x'][this.zoom] : ''; $('sn').classList.toggle('cine', !!(this.fly || this.hang)); $('touch').classList.toggle('cine', !!(this.fly || this.hang)); }
  draw() {
    if (!this.sp) return; if (REAL) { for (const p of this.people) { p.m.geometry = p.g[p.dead ? 3 : p.moving ? Math.floor(p.walk / 1.6) % 2 ? 1 : 2 : 0]; p.m.position.set(p.x, p.y, p.z); p.m.rotation.y = p.yaw; } return; }
    const g = this.sp.geometry.attributes, c = this.cam.position; ambient(this.sp.material.uniforms, this.world.cur); let n = 0;
    for (const p of this.people) { const a = Math.atan2(c.x - p.x, c.z - p.z) - p.yaw, d = ((Math.round(a / (Math.PI / 4)) % 8) + 8) % 8, f = p.moving ? (Math.floor(p.walk / 1.6) % 2 ? 1 : 2) : 0, i = p.base + (p.dead ? 24 : f * 8 + d); g.at.setXYZW(n, p.x, p.y, p.z, 1); g.cell.setXY(n, i % this.sheet.cols, Math.floor(i / this.sheet.cols)); g.eye.setXYZW(n++, 0, 0, 0, 0); }
    this.sp.geometry.instanceCount = n; for (const k of ['at', 'cell', 'eye']) g[k].needsUpdate = true;
  }
}
