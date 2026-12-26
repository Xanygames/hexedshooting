// Game loop, player, weapons handling, waves, shop, HUD and input.
import * as THREE from 'three';
import { World } from './world.js';
import { GUNS, ATTACH, SLOTS, gunStats, upCost, buildGuns, mount, PERKS, Kit } from './gear.js';
import { Sniper } from './sniper.js';
import { Ward } from './ward.js';
import { Squad, TYPES } from './enemies.js';
import { FX } from './fx.js';
import { PixelScreen, art, url, crisp, face } from './pixel.js';
import { A, shot, boom as boomSnd, play, score } from './audio.js';

const thumbs = {};
const $ = id => document.getElementById(id), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), rnd = (a, b) => a + Math.random() * (b - a), lerp = (a, b, k) => a + (b - a) * k, pickOne = a => a[(Math.random() * a.length) | 0];
const show = (id, on) => { $(id).hidden = !on; };

/* ---------- saved progress (this browser only) ---------- */
const KEY = 'hexedshooting.v1';
const save = { coins: 0, best: 0, bestScore: 0, kills: 0, owned: ['carbine', 'pistol'], lv: {}, diff: 1, run: null, slots: { p: 'carbine', s: 'pistol', m: 'knife' }, att: [], fit: {}, snipe: { lv: 1, stars: 0 }, set: { sens: 1, ads: .8, q: 'auto', assist: 1, auto: true, sound: true, ctl: 'auto' } };
try { const s = JSON.parse(localStorage.getItem(KEY) || 'null'); if (s) { Object.assign(save, s, { set: { ...save.set, ...s.set }, slots: { ...save.slots, ...s.slots }, snipe: { ...save.snipe, ...s.snipe } }); } } catch { /* storage unavailable: play without saving */ }
for (const id of ['carbine', 'pistol', 'knife']) if (!save.owned.includes(id)) save.owned.push(id);
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* same */ } };

/* ---------- renderer ---------- */
const coarse = matchMedia('(pointer:coarse)').matches;
let touchUI = save.set.ctl === 'auto' ? coarse : save.set.ctl === 'touch';
let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: false, powerPreference: 'high-performance' }); } catch { $('play').textContent = 'This browser has no WebGL 2'; throw new Error('WebGL 2 unavailable'); }
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.12; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.enabled = true;
await Promise.race([document.fonts?.load('16px "Press Start 2P"').catch(() => { }), new Promise(r => setTimeout(r, 1800))]); // shop signs are painted with this face
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(70, 1, .05, 420); cam.rotation.order = 'YXZ'; scene.add(cam);
const world = new World(scene, renderer), fx = new FX(scene), squad = new Squad(scene, world, fx, renderer), guns = buildGuns();
const rig = new THREE.Group(); rig.scale.setScalar(.42); cam.add(rig); const fillL = new THREE.PointLight(0xffe2c4, .55, 3, 1.2); fillL.position.set(.3, .5, .3); cam.add(fillL);
const muzzle = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: flashTex(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); muzzle.visible = false; muzzle.renderOrder = 9; rig.add(muzzle);
for (const k in guns) { rig.add(guns[k].group); mount(guns[k], save.fit[k]); }
// Slash trail: a tapered crescent, one per swing
const trail = (() => { const n = 14, v = [], ix = []; for (let i = 0; i <= n; i++) { const t = i / n, a = .35 + t * 2.3, k = Math.sin(t * Math.PI) * .1 * (.4 + t); v.push(Math.cos(a) * .46, Math.sin(a) * .34, 0, Math.cos(a) * (.46 - k), Math.sin(a) * (.34 - k), 0); if (i < n) { const q = i * 2; ix.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setIndex(ix); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ transparent: true, side: THREE.DoubleSide, depthWrite: false, fog: false })); m.visible = false; m.frustumCulled = false; rig.add(m); return m; })();
const laserDot = new THREE.Sprite(new THREE.SpriteMaterial({ color: 0xff2a18, depthTest: false, fog: false })); laserDot.visible = false; scene.add(laserDot);
function flashTex() { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.translate(64, 64); const r = g.createRadialGradient(0, 0, 0, 0, 0, 34); r.addColorStop(0, '#fff'); r.addColorStop(.4, 'rgba(255,205,110,.9)'); r.addColorStop(1, 'rgba(255,120,30,0)'); g.fillStyle = r; g.fillRect(-64, -64, 128, 128); for (let i = 0; i < 7; i++) { g.rotate(.9 + (i % 3) * .1); const q = g.createLinearGradient(0, 0, 0, 60); q.addColorStop(0, 'rgba(255,230,160,.9)'); q.addColorStop(1, 'rgba(255,120,30,0)'); g.fillStyle = q; g.beginPath(); g.moveTo(-7, 0); g.lineTo(0, 34 + (i * 37 % 26)); g.lineTo(7, 0); g.fill(); } return new THREE.CanvasTexture(c); }

// The 3D world is drawn small, locked to the palette, then enlarged as hard pixels.
const screen8 = new PixelScreen(renderer); let quality = 1, W = 1, H = 1, vfov = 70, noShadow = false;
async function setQuality() {
  const q = save.set.q; quality = q === 'auto' ? 1 : +q; world.sunL.castShadow = quality > 0 && !noShadow; const sz = quality === 2 ? 1536 : 1024; if (world.sunL.shadow.mapSize.x !== sz) { world.sunL.shadow.mapSize.set(sz, sz); world.sunL.shadow.map?.dispose(); world.sunL.shadow.map = null; } resize();
}
function resize() {
  W = innerWidth; H = innerHeight; const lines = [240, 340, 460][quality], k = lines / Math.min(W, H), w = Math.max(2, Math.round(W * k)), h = Math.max(2, Math.round(H * k)); renderer.setPixelRatio(1); renderer.setSize(w, h, false); screen8.size(w, h);
  cam.aspect = W / H; vfov = clamp(2 * Math.atan(Math.tan(47 * Math.PI / 180) / cam.aspect) * 180 / Math.PI, 56, 76);
  show('turn', touchUI && H > W && state === 'play' && turnT > 0); document.body.classList.toggle('isT', touchUI);
}
addEventListener('resize', resize);

/* ---------- state ---------- */
let state = 'load', back = 'menu', turnT = 6, time = 0, slow = 0, hitstop = 0;
const P = { x: 0, y: 0, z: 4, vx: 0, vy: 0, vz: 0, yaw: 0, pitch: 0, eye: 1.62, hp: 100, max: 100, armor: 0, ground: true, crouch: false, fast: false, slide: 0, since: 9, step: 0, camY: 1.62, coyote: 0 };
const G = { wave: 0, score: 0, kills: 0, heads: 0, shots: 0, hits: 0, earned: 0, combo: 0, comboT: 0, best: 0, queue: [], spawnT: 0, phase: 'rest', rest: 0, perks: {}, nades: 3, ammo: {}, gun: 'carbine', prev: 'pistol', fireT: 0, reload: 0, reloadD: 1, equip: 0, bloom: 0, ads: 0, buff: { double: 0, insta: 0 }, goal: null, dealt: false, t: 0 };
const I = { mx: 0, my: 0, fire: false, fired: false, ads: false, jump: false, sprint: false, look: false, keys: {} };
let recoil = { p: 0, y: 0, z: 0, r: 0 }, sway = { x: 0, y: 0 }, bobT = 0, pump = 0, shakeT = 0, lookVX = 0, lookVY = 0;
const DIFF = [{ d: .62, a: .75, c: .85 }, { d: 1, a: 1, c: 1 }, { d: 1.5, a: 1.25, c: 1.35 }];
const pk = id => G.perks[id] || 0, spec = id => GUNS.find(g => g.id === id), stat = id => { const g = spec(id), s = gunStats(g, save.lv[id] || 0, save.fit[id]); s.mag = g.mag === 1 ? s.mag + pk('mag') : Math.round(s.mag * (1 + .3 * pk('mag'))); s.dmg *= 1 + .18 * pk('dmg'); s.reload *= Math.pow(.75, pk('reload')); s.rpm = g.rpm * (1 + .14 * pk('rate')); if (G.z && G.forge[id]) { s.dmg *= 2.4; s.mag = g.mag === 1 ? 3 : Math.round(s.mag * 1.5); } return s; };

/* ---------- barrels and pickups ---------- */
const barrels = world.barrelSpots.map(([x, z]) => { const y = world.floor(x, z, .3), b = { x, z, y, hp: 40, up: true, box: { x0: x - .3, x1: x + .3, z0: z - .3, z1: z + .3, y0: y, y1: y + .95 } }; b.box.barrel = b; world.boxes.push(b.box); return b; });
const bk = new Kit(); { const c = (r, h, y, col) => { const g = new THREE.CylinderGeometry(r, r, h, 14); bk.add(g, 0, y, 0, col); }; c(.3, .92, .47, 0xd23a20); c(.315, .05, .3, 0xa52a16); c(.315, .05, .64, 0xa52a16); c(.302, .16, .47, 0xffcf4a); c(.27, .02, .94, 0x6b2416); }
const barrelM = new THREE.InstancedMesh(bk.geo(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .45, metalness: .35 }), barrels.length); barrelM.castShadow = true; barrelM.frustumCulled = false; scene.add(barrelM);
const M4 = new THREE.Matrix4();
function drawBarrels() { barrels.forEach((b, i) => { if (b.up) M4.makeTranslation(b.x, b.y, b.z); else M4.makeScale(0, 0, 0); barrelM.setMatrixAt(i, M4); }); barrelM.instanceMatrix.needsUpdate = true; }
function resetBarrels() { for (const b of barrels) if (!b.up) { b.up = true; b.hp = 40; world.boxes.push(b.box); } drawBarrels(); }
drawBarrels();
const KIND = { ammo: [0xffc45a, 'Ammo'], health: [0x74f08c, 'Health'], armor: [0x6ff0d8, 'Armor'], double: [0xffe04a, 'Double coins'], insta: [0xff4a3a, 'One-hit kills'], nuke: [0xffffff, 'Airstrike'], fix: [0xc98a50, 'Repair'], coin: [0xffc45a, 'Coins'] };
const PICT = { ammo: 'ammo', health: 'health', armor: 'shield', double: 'coin', insta: 'skull', nuke: 'bomb', fix: 'hammer' }, pictTex = {}; for (const k in PICT) pictTex[k] = crisp(art(PICT[k])); let picks = [];
function drop(kind, x, z, y) { const g = new THREE.Group(), m = new THREE.Sprite(new THREE.SpriteMaterial({ map: pictTex[kind], alphaTest: .5, fog: false })), h = new THREE.Sprite(new THREE.SpriteMaterial({ map: world.M.poolTex, color: KIND[kind][0], blending: THREE.AdditiveBlending, depthWrite: false, opacity: .35 })); m.renderOrder = 7; m.scale.set(.58, .53, 1); h.scale.set(1.2, 1.2, 1); g.add(h, m); g.position.set(x, y + .6, z); scene.add(g); picks.push({ kind, g, m, y: y + .6, t: 24 }); }
function clearPicks() { for (const p of picks) scene.remove(p.g); picks = []; }

/* ---------- thrown and launched things ---------- */
const nadeGeo = new Kit().add(new THREE.SphereGeometry(.085, 10, 8), 0, 0, 0, 0x4e5a38).b(.05, .06, .05, 0, .1, 0, 0x8f949d).b(.02, .1, .03, .04, .07, 0, 0xffc45a).geo(), rocketGeo = new Kit().c(.05, .05, .4, 0, 0, 0, 0x5d6546, 8).c(.002, .075, .2, 0, 0, -.28, 0xe0512c, 10).c(.08, .04, .1, 0, 0, .24, 0x24242b, 6).geo(), projMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .5, metalness: .3 });
let proj = [];
function launch(o) { o.m = new THREE.Mesh(o.rocket ? rocketGeo : nadeGeo, projMat); o.m.castShadow = true; if (o.foe && !o.rocket) { const h = new THREE.Sprite(new THREE.SpriteMaterial({ map: world.M.poolTex, color: 0xff3a20, blending: THREE.AdditiveBlending, depthWrite: false })); h.scale.set(.9, .9, 1); o.m.add(h); } scene.add(o.m); proj.push(o); }
function updateProj(dt) {
  for (let i = proj.length - 1; i >= 0; i--) {
    const o = proj[i]; o.t -= dt; if (!o.rocket) o.vy -= 13 * dt; const l = Math.hypot(o.vx, o.vy, o.vz) || 1, s = l * dt, dx = o.vx / l, dy = o.vy / l, dz = o.vz / l; let bang = o.t <= 0;
    const h = world.ray(o.x, o.y, o.z, dx, dy, dz, s + .1);
    if (o.impact && (h || squad.cast(o.x, o.y, o.z, dx, dy, dz, s, .15).length)) bang = true;
    if (o.rocket) { if (h) { bang = true; o.x += dx * Math.max(0, h.t - .2); o.y += dy * Math.max(0, h.t - .2); o.z += dz * Math.max(0, h.t - .2); } if (!o.foe && squad.cast(o.x, o.y, o.z, dx, dy, dz, s, .15).length) bang = true; if (o.foe && Math.hypot(P.x - o.x, P.y + 1 - o.y, P.z - o.z) < 1.1) bang = true; fx.dust.emit(o.x, o.y, o.z, rnd(-.3, .3), .3, rnd(-.3, .3), .7, .16, .7, 0xcfc2b6, .5, 0, 1); fx.hot.emit(o.x - dx * .3, o.y - dy * .3, o.z - dz * .3, 0, 0, 0, .12, .5, .1, 0xff9a40, 1); }
    else if (h) { const d = o.vx * h.nx + o.vy * h.ny + o.vz * h.nz; o.vx = (o.vx - 1.45 * d * h.nx) * .7; o.vy = (o.vy - 1.45 * d * h.ny) * .7; o.vz = (o.vz - 1.45 * d * h.nz) * .7; if (l > 2) play('step', 0, 1.5); }
    if (!h || !o.rocket) { const k = h ? 0 : dt; o.x += o.vx * k; o.y += o.vy * k; o.z += o.vz * k; }
    if (bang) { scene.remove(o.m); proj.splice(i, 1); explode(o.x, o.y, o.z, o.r, o.dmg, o.foe); continue; }
    o.m.position.set(o.x, o.y, o.z); if (o.rocket) o.m.lookAt(o.x - dx, o.y - dy, o.z - dz); else { o.m.rotation.x += dt * 9; o.m.rotation.z += dt * 6; }
  }
}
function explode(x, y, z, r, dmg, foe = false) {
  fx.boom(x, y, z, r * .85); const d = Math.hypot(P.x - x, P.y + .9 - y, P.z - z); boomSnd(pan(x, z), clamp(1.2 - d / 60, .2, 1)); shakeT = Math.max(shakeT, clamp(1.3 - d / 22, 0, 1));
  if (d < r && world.clear(x, y + .35, z, P.x, P.y + 1, P.z)) hurt((foe ? 1 : .3) * Math.min(dmg, 90) * (1 - d / r) * (foe ? DIFF[save.diff].d : 1), x, z);
  if (!foe) for (const e of [...squad.list]) { if (e.dead) continue; const cy = e.y + (e.t.fly ? 0 : .9 * e.t.s), q = Math.hypot(e.x - x, cy - y, e.z - z) - .4 * e.t.s; if (q < r && world.clear(x, y + .35, z, e.x, cy, e.z)) damage(e, dmg * clamp(1.15 - q / r, .2, 1), 'blast', (e.x - x) / (q + .5), (e.z - z) / (q + .5)); }
  for (const b of barrels) if (b.up && Math.hypot(b.x - x, b.z - z) < r * .8 && Math.abs(b.y - y) < 3) setTimeout(() => popBarrel(b), 90 + Math.random() * 130);
}
function popBarrel(b) { if (!b.up || G.z) return; b.up = false; world.boxes.splice(world.boxes.indexOf(b.box), 1); drawBarrels(); explode(b.x, b.y + .5, b.z, 5.8, 260); }

/* ---------- combat ---------- */
const pan = (x, z) => { const dx = x - P.x, dz = z - P.z, l = Math.hypot(dx, dz) || 1; return (dx * Math.cos(P.yaw) - dz * Math.sin(P.yaw)) / l * .8; };
function hurt(n, x, z) {
  if (state !== 'play' || n < .5) return; P.since = 0; G.dealt = true; if (P.armor > 0) { const a = Math.min(P.armor, n * .65); P.armor -= a; n -= a; }
  P.hp -= n; $('hurt').style.opacity = clamp(+$('hurt').style.opacity + .25 + n / 45, 0, 1); shakeT = Math.max(shakeT, Math.min(1, .16 + n / 90)); play('hurt', pan(x, z)); arc(x, z); navigator.vibrate?.(Math.min(60, 12 + n));
  if (P.hp <= 0) { P.hp = 0; die(); }
}
const arcs = []; function arc(x, z) { let a = arcs.find(a => a.t <= 0); if (!a) { if (arcs.length > 5) return; const el = document.createElement('i'); $('dirs').append(el); arcs.push(a = { el }); } Object.assign(a, { x, z, t: 1 }); }
const nums = Array.from({ length: 22 }, () => { const el = document.createElement('b'); $('nums').append(el); return { el, t: 0 }; }); let ni = 0; const PV = new THREE.Vector3();
function number(x, y, z, n, head) { const o = nums[ni = (ni + 1) % nums.length]; Object.assign(o, { x: x + rnd(-.2, .2), y, z, t: .75 }); o.el.textContent = Math.round(n); o.el.className = head ? 'head' : ''; }
let markT = 0; function mark(cls) { const m = $('mark'); if (markT > .1 && m.className === 'kill' && !cls) return; m.className = cls; markT = cls === 'kill' ? .3 : .16; }
function damage(e, n, part, dx, dz) {
  if (e.dead || n < 1) return; if (G.buff.insta > 0 && !e.t.boss) n = e.hp + 1; else if (e.t.armor && part === 'body') n *= e.t.armor; e.hp -= n; e.flash = 1; if (e.burst <= 0 && Math.random() < .25 && !e.t.boss) e.wind = 0; G.hits++;
  number(e.x, e.y + (e.t.fly ? .6 : 1.95 * e.t.s), e.z, n, part === 'head'); mark(part === 'head' ? 'head' : ''); play(part === 'head' ? 'head' : 'hit');
  if (G.z) G.z.hit(e, part); if (e.hp > 0) return; const head = part === 'head'; squad.kill(e, dx, dz, part === 'blast' ? 9 : 3); mark('kill'); play('kill'); if (!e.t.fly) play('grunt', pan(e.x, e.z), .8); if (G.z) { G.z.killed(e, part); return; }
  G.kills++; save.kills++; if (head) G.heads++; G.combo++; G.comboT = 4; G.best = Math.max(G.best, G.combo); if (head) goal('head'); if (part === 'blast') goal('blast'); if (part === 'blade') goal('blade'); if (G.combo >= 5) goal('combo', G.combo); if (e.t.fly) goal('drone');
  const mult = 1 + Math.min(G.combo - 1, 10) * .1, c = Math.round(e.t.coin * (head ? 1.5 : 1) * mult * DIFF[save.diff].c * (1 + .3 * pk('coin')) * (G.buff.double > 0 ? 2 : 1)); coins(c); G.score += Math.round(e.t.coin * 10 * mult * (head ? 1.5 : 1));
  feed(`${e.t.name}${head ? ' headshot' : ''}  +${c}`); if (pk('leech')) P.hp = Math.min(P.max, P.hp + 4 * pk('leech'));
  if (pk('boom') && Math.random() < .12 * pk('boom')) { const { x, y, z } = e; setTimeout(() => explode(x, y + 1, z, 4, 130), 60); }
  const r = Math.random(), k = e.t.boss ? 'nuke' : r < .13 ? 'ammo' : r < .19 ? 'health' : r < .215 ? 'armor' : r < .23 ? 'double' : r < .243 ? 'insta' : r < .25 ? 'nuke' : null; if (k && !e.t.boss) drop(k, e.x, e.z, world.floor(e.x, e.z, e.y + .6)); if (e.t.boss) { drop('health', e.x, e.z, e.y); drop('ammo', e.x + 1, e.z, e.y); slow = 1.1; explode(e.x, e.y + 1, e.z, 5, 200); banner('Warlord down', 'The district is yours, for now'); }
  if (!squad.alive() && !G.queue.length && G.phase === 'fight') { slow = Math.max(slow, .5); }
}
function coins(n) { save.coins += n; G.earned += n; }
function feed(t) { const d = document.createElement('div'); d.textContent = t; const f = $('feed'); f.append(d); while (f.children.length > 5) f.firstChild.remove(); setTimeout(() => d.remove(), 2600); }
let bannerT = 0; function banner(a, b = '', t = 2.6) { const e = $('banner'); e.children[0].textContent = a; e.children[1].textContent = b; e.classList.add('on'); bannerT = t; }

const FW = new THREE.Vector3(), RT = new THREE.Vector3(), UP = new THREE.Vector3(), MZ = new THREE.Vector3(), DIR = new THREE.Vector3();
// Blade swing: hits up to `reach` enemies in front, with a short lunge toward the nearest
function slash() {
  const g = spec(kit().m), s = stat(g.id); if (G.fireT > 0 || G.swing > 0) return; if (G.gun !== g.id) { G.quick = .42; G.reload = 0; } G.swing = G.swingD = .34; G.swingN = 1 - (G.swingN || 0); G.fireT = 60 / g.rpm; play('slash'); recoil.y += G.swingN ? .012 : -.012;
  const c = squad.list.filter(e => !e.dead).map(e => { const dx = e.x - P.x, dz = e.z - P.z, d = Math.hypot(dx, dz) || .01; return { e, d: d - .35 * e.t.s, dx: dx / d, dz: dz / d, f: (-dx * Math.sin(P.yaw) - dz * Math.cos(P.yaw)) / d }; }).filter(o => o.f > .55 && Math.abs(o.e.y - P.y) < 2.4).sort((a, b) => a.d - b.d);
  if (c[0] && c[0].d < 4.6 && c[0].d > 1.2) { P.vx += c[0].dx * 6; P.vz += c[0].dz * 6; } let n = 0; for (const o of c) { if (n >= g.reach || o.d > s.range + .4 || !world.clear(P.x, P.y + 1.3, P.z, o.e.x, o.e.y + 1.1, o.e.z)) continue; n++; o.e.t.fly ? fx.spark(o.e.x, o.e.y, o.e.z, 0xffd080, 8, 3) : fx.hit(o.e.x, o.e.y + 1.2, o.e.z, o.dx, o.dz, true); damage(o.e, s.dmg, 'blade', o.dx, o.dz); } if (n) { shakeT = Math.max(shakeT, .2); navigator.vibrate?.(20); }
}
function tryFire() {
  const g = spec(G.gun), a = G.ammo[G.gun]; if (g.melee) { if (G.equip < .12) slash(); return; } if (G.quick > 0) return; if (g.spin && G.spin < 1) return; if (G.reload > 0 || G.equip > .12 || G.fireT > 0) return; if (a.m <= 0) { if (a.r > 0) reload(); else { play('dry'); G.fireT = .3; if (!I.dry) { I.dry = 1; feed('Out of ammo'); swap(carried().find(i => i !== G.gun && !spec(i).melee && (G.ammo[i].m || G.ammo[i].r)) || kit().m); } } return; }
  const s = stat(G.gun), gm = guns[G.gun]; a.m--; G.fireT = 60 / s.rpm; G.shots++; const steady = Math.pow(.7, pk('steady'));
  cam.updateMatrixWorld(); FW.set(0, 0, -1).transformDirection(cam.matrixWorld); RT.set(1, 0, 0).transformDirection(cam.matrixWorld); UP.set(0, 1, 0).transformDirection(cam.matrixWorld); MZ.copy(gm.muzzle); gm.group.localToWorld(MZ);
  const mv = clamp(Math.hypot(P.vx, P.vz) / 7, 0, 1), sp = (lerp(s.hip * (1 + mv * .7) * (P.ground ? 1 : 1.8) * (P.crouch ? .75 : 1), s.ads, G.ads) + G.bloom * .012 * (1 - G.ads * .6)) * steady;
  if (g.lob) launch({ impact: true, x: cam.position.x + FW.x * .7, y: cam.position.y + FW.y * .7 - .05, z: cam.position.z + FW.z * .7, vx: FW.x * 30, vy: FW.y * 30 + 2.4, vz: FW.z * 30, r: g.splash, dmg: s.dmg, t: 3 });
  else if (g.splash) { launch({ rocket: true, x: cam.position.x + FW.x * .8, y: cam.position.y + FW.y * .8 - .05, z: cam.position.z + FW.z * .8, vx: FW.x * 44, vy: FW.y * 44, vz: FW.z * 44, r: g.splash, dmg: s.dmg, t: 4 }); }
  else for (let i = 0; i < (g.pellets || 1); i++) {
    const q = Math.sqrt(Math.random()) * sp, r = Math.random() * 6.283; DIR.copy(FW).addScaledVector(RT, Math.cos(r) * q).addScaledVector(UP, Math.sin(r) * q).normalize(); const o = cam.position, w = world.ray(o.x, o.y, o.z, DIR.x, DIR.y, DIR.z, s.range), end = w ? w.t : s.range, hits = squad.cast(o.x, o.y, o.z, DIR.x, DIR.y, DIR.z, end, touchUI ? .05 : .015); let last = end, n = 0;
    for (const h of hits) { const fall = clamp(1.25 - h.t / s.range * .7, .45, 1), hm = h.part === 'head' ? (2.1) * (1 + .45 * pk('head')) : 1, x = o.x + DIR.x * h.t, y = o.y + DIR.y * h.t, z = o.z + DIR.z * h.t; h.e.t.fly || h.e.t.armor ? fx.spark(x, y, z, 0xffd080, 6, 3) : fx.hit(x, y, z, DIR.x, DIR.z, h.part === 'head'); damage(h.e, s.dmg * hm * fall / (s.ap && h.e.t.armor && h.part === 'body' ? h.e.t.armor : 1), h.part, DIR.x, DIR.z); if (s.burn && !h.e.dead) { h.e.burn = 3; h.e.burnD = s.dmg * .22 * (g.pellets || 1) * .5 + 6; }
      if (pk('arc') && Math.random() < .35) { const t = squad.list.find(e => !e.dead && e !== h.e && Math.hypot(e.x - h.e.x, e.z - h.e.z) < 7); if (t) { fx.tracer(x, y, z, t.x, t.y + 1.1, t.z, 0x7ff0ff, .05, .14); damage(t, s.dmg * .4 * pk('arc'), 'arc', DIR.x, DIR.z); } }
      if (++n > s.pierce) { last = h.t; break; } }
    if (last === end && w) { const x = o.x + DIR.x * end, y = o.y + DIR.y * end, z = o.z + DIR.z * end; if (w.box?.barrel) { w.box.barrel.hp -= s.dmg; fx.spark(x, y, z, 0xffc060, 8); mark(''); if (w.box.barrel.hp <= 0) popBarrel(w.box.barrel); } else fx.impact(x, y, z, w.nx, w.ny, w.nz); }
    if (!g.pellets || i % 3 === 0) fx.tracer(MZ.x, MZ.y, MZ.z, o.x + DIR.x * last, o.y + DIR.y * last, o.z + DIR.z * last, g.color || (s.burn ? 0xff8a30 : 0xffd890), g.color || g.pierce > 3 ? .04 : .016, g.pierce > 3 ? .2 : g.color ? .1 : .07);
  }
  fx.flash(MZ.x, MZ.y, MZ.z, g.color || 0xffb868, 26, 28); muzzle.position.copy(gm.muzzle); muzzle.rotation.z = Math.random() * 6; muzzle.scale.setScalar((g.pellets || g.pierce || g.splash ? .5 : .28) * rnd(.8, 1.2)); muzzle.t = .045;
  if (!gm.pump && !g.pierce && !g.splash && !g.color) { gm.eject2 = gm.group.localToWorld(PV.copy(gm.eject)); fx.shell(PV, RT); } else pump = 1; shot(g.snd, 0, Object.values(save.fit[g.id] || {}).includes('supp') ? .4 : .9);
  const k = s.kick * steady * (1 - G.ads * .3) * (P.crouch ? .8 : 1); recoil.p += k * .0105; recoil.y += rnd(-1, 1) * k * .0045; recoil.z = Math.min(.12, recoil.z + .022 + k * .012); recoil.r += rnd(-1, 1) * .03 * k; G.bloom = Math.min(1.6, G.bloom + (g.auto ? .16 : .3) * s.bloom); if (g.kick > 3) { shakeT = Math.max(shakeT, .22); navigator.vibrate?.(18); }
  if (a.m === 0 && a.r > 0) setTimeout(() => state === 'play' && G.ammo[G.gun].m === 0 && reload(), 260);
}
function reload() { if (spec(G.gun).melee) return; const a = G.ammo[G.gun], s = stat(G.gun); if (G.reload > 0 || a.m >= s.mag || a.r <= 0 || G.equip > .2) return; G.reload = G.reloadD = s.reload; G.rs = 0; }
function finishReload() { const a = G.ammo[G.gun], n = Math.min(stat(G.gun).mag - a.m, a.r); a.m += n; a.r -= n; }
const kit = () => G.z ? G.guns : save.slots, carried = () => [kit().p, kit().s, kit().m].filter(Boolean);
function swap(id) { if (!id || id === G.gun || !carried().includes(id)) return; G.prev = G.gun; G.gun = id; G.reload = 0; G.equip = .42; G.fireT = 0; G.quick = 0; G.spin = 0; I.ads = false; I.dry = 0; pump = 0; $('bAds').classList.remove('on'); play('bolt'); pips(); }
const cycle = d => { const o = carried(); swap(o[(o.indexOf(G.gun) + d + o.length) % o.length]); };
function nade() { if (G.nades <= 0 || G.nadeT > 0) return; G.nades--; G.nadeT = .7; play('pin'); FW.set(0, 0, -1).transformDirection(cam.matrixWorld); launch({ x: P.x + FW.x * .5, y: P.y + P.eye - .1, z: P.z + FW.z * .5, vx: FW.x * 17 + P.vx * .4, vy: FW.y * 17 + 3.6, vz: FW.z * 17 + P.vz * .4, r: 6.2, dmg: 210 * (1 + G.wave * .04), t: 1.7 }); }
function pips() { $('pips').replaceChildren(...carried().map(id => { const i = document.createElement('i'); if (id === G.gun) i.className = 'on'; return i; })); $('gunN').textContent = spec(G.gun).name + (G.z && G.forge[G.gun] ? ' X' : ''); }

/* ---------- waves ---------- */
const GOALS = [{ k: 'head', n: w => 4 + (w >> 1), t: n => `${n} headshots` }, { k: 'blast', n: w => 2 + (w >> 2), t: n => `${n} explosive kills` }, { k: 'blade', n: w => 2 + (w >> 2), t: n => `${n} blade kills` }, { k: 'combo', n: () => 5, t: () => 'Reach a 5-kill streak' }, { k: 'clean', n: () => 1, t: () => 'Take no damage for 25 seconds' }, { k: 'fast', n: () => 1, t: () => 'Clear the wave in 75 seconds' }];
function goal(k, v) { const g = G.goal; if (!g || g.done || g.k !== k) return; g.have = k === 'combo' ? v : g.have + 1; if (g.have >= g.n) { g.done = true; const c = 80 + G.wave * 15; coins(c); play('coin'); banner('Contract done', `+${c} coins`, 1.8); } }
function startWave() {
  G.wave++; const w = G.wave, boss = w % 5 === 0; G.phase = 'fight'; G.t = 0; G.clean = 0; show('inter', false); resetBarrels(); G.q0 = 0;
  const n = Math.min(48, Math.round((boss ? 3 : 5) + w * 2.1)), q = []; for (let i = 0; i < n; i++) { const pool = [['raider', 10], ['runner', w > 1 ? 4 + w * .3 : 0], ['drone', w > 2 ? 2.5 : 0], ['bomber', w > 3 ? 2 : 0], ['marksman', w > 3 ? 1.8 : 0], ['breaker', w > 5 ? 1 + w * .1 : 0]]; let r = Math.random() * pool.reduce((s, p) => s + p[1], 0); q.push(pool.find(p => (r -= p[1]) <= 0)?.[0] || 'raider'); }
  if (w === 3) q[1] = 'drone'; if (w === 4) { q[1] = 'marksman'; q[4] = 'bomber'; } if (w === 6) q[3] = 'breaker'; if (boss) { q.splice(2, 0, 'warlord'); if (w >= 15) q.push('warlord'); } G.queue = q; G.total = q.length; G.spawnT = 1.4;
  const pool = GOALS.filter(g => boss ? g.k !== 'fast' : true), g = pickOne(pool), m = g.n(w); G.goal = { k: g.k, n: m, have: 0, text: g.t(m), done: false };
  world.setMood(boss ? 'blood' : ['dusk', 'dusk', 'night', 'storm'][(w - 1) % 5 % 4]); banner(boss ? 'Warlord' : `Wave ${w}`, boss ? 'Break the armor, watch for rockets' : `${n} hostiles inbound`); play(boss ? 'boss' : 'wave');
  save.run = { w: w - 1, score: G.score, kills: G.kills, heads: G.heads, perks: G.perks, armor: P.armor, nades: G.nades, diff: save.diff, at: Date.now() }; store();
}
function endWave() {
  G.phase = 'rest'; const c = 60 + G.wave * 20; coins(c); feed(`Wave bonus  +${c}`); play('clear'); if (G.goal?.k === 'fast' && G.t < 75) goal('fast'); if (G.wave > save.best) save.best = G.wave;
  G.nades = Math.min(9, G.nades + 1 + 2 * pk('nade')); P.armor = Math.min(150, P.armor + 40 * pk('armor')); for (const id of save.owned) { const a = G.ammo[id], g = spec(id); if (a.r < Infinity) a.r = Math.min(g.res * (1 + .3 * pk('mag')), a.r + Math.ceil(g.res * .4)); }
  save.run = { w: G.wave, score: G.score, kills: G.kills, heads: G.heads, perks: G.perks, armor: P.armor, nades: G.nades, diff: save.diff, at: Date.now() }; store(); G.perkT = 1.1;
}
function perkPick() { const o = [...PERKS].sort(() => Math.random() - .5).slice(0, 3); $('cards').replaceChildren(...o.map(p => { const b = document.createElement('button'), n = document.createElement('b'); n.textContent = p.name; b.append(n, p.text + (pk(p.id) ? ` (have ${pk(p.id)})` : '')); b.onclick = () => { G.perks[p.id] = pk(p.id) + 1; if (p.id === 'hp') { P.max += 30; P.hp = P.max; } if (p.id === 'armor') P.armor = Math.min(150, P.armor + 40); play('buy'); save.run && (save.run.perks = G.perks); store(); show('perk', false); G.rest = 20; show('inter', true); go('play'); }; return b; })); go('perk'); show('perk', true); }
function waveTick(dt) {
  if (G.z) { G.z.tick(dt); return; }
  G.t += dt; if (G.phase === 'rest') { if (G.perkT > 0) { if ((G.perkT -= dt) <= 0) perkPick(); return; } if (G.rest > 0) { G.rest -= dt; $('bNext').lastElementChild.textContent = `${G.wave + 1} (${Math.ceil(G.rest)})`; if (G.rest <= 0) startWave(); } return; }
  if (G.goal?.k === 'clean') { if (G.dealt) G.clean = 0; else G.clean += dt; if (G.clean > 25) goal('clean'); } G.dealt = false;
  const live = squad.alive(), cap = Math.min(quality === 0 ? 13 : touchUI ? 17 : 24, 5 + G.wave * 1.1); if (G.queue.length && (G.spawnT -= dt) <= 0 && live < cap) { const t = G.queue.shift(); squad.spawn(t, G.wave, P); G.spawnT = Math.max(.25, 1.5 - G.wave * .07); }
  if (!live && !G.queue.length) endWave();
}

/* ---------- player ---------- */
function look(dx, dy) { const z = lerp(1, save.set.ads * (.35 + spec(G.gun).zoom * .65), G.ads), k = save.set.sens * z; P.yaw -= dx * k; P.pitch = clamp(P.pitch - dy * k, -1.5, 1.5); sway.x = clamp(sway.x + dx * .5, -.12, .12); sway.y = clamp(sway.y + dy * .5, -.1, .1); lookVX = dx; lookVY = dy; }
function target(cone) { let best = null, ba = cone; const o = cam.position; for (const e of squad.list) { if (e.dead || !e.los) continue; const y = e.t.fly ? e.y : e.y + 1.32 * e.t.s, dx = e.x - o.x, dy = y - o.y, dz = e.z - o.z, d = Math.hypot(dx, dy, dz); if (d > 60) continue; const ty = Math.atan2(-dx, -dz), tp = Math.asin(dy / d); let a = ((ty - P.yaw + Math.PI) % 6.2832 + 6.2832) % 6.2832 - Math.PI; const q = Math.hypot(a * Math.cos(P.pitch), tp - P.pitch), eff = q - Math.atan(.35 / d); if (eff < ba) { ba = eff; best = { e, a, p: tp - P.pitch, d, q, tight: q < Math.atan(.42 * e.t.s / d) }; } } return best; }
let aimed = null;
function playerTick(dt) {
  const K = I.keys, mx = clamp(I.mx + (K.KeyD || K.ArrowRight ? 1 : 0) - (K.KeyA || K.ArrowLeft ? 1 : 0), -1, 1), my = clamp(I.my + (K.KeyW || K.ArrowUp ? 1 : 0) - (K.KeyS || K.ArrowDown ? 1 : 0), -1, 1), g = spec(G.gun);
  const mag = Math.min(1, Math.hypot(mx, my)), run = (I.sprint || K.ShiftLeft || K.ShiftRight) && my > .3 && !P.crouch && G.ads < .3 && !(I.fire && G.fireT > -.3);
  if (I.jump && P.coyote > 0) { P.vy = 6.4; P.ground = false; P.coyote = 0; P.crouch = false; P.slide = 0; $('bCrouch').classList.remove('on'); play('step', 0, 2); } I.jump = false;
  if (P.slide > 0) { P.slide -= dt; if (P.slide <= 0 && !I.crouchHold) setCrouch(false); }
  const sp = (run ? 7.3 : P.crouch ? 2.7 : 4.9) * (1 + .1 * pk('speed')) * (g.slow || 1) * (g.melee ? 1.1 : 1) * lerp(1, .62, G.ads), s = Math.sin(P.yaw), c = Math.cos(P.yaw), l = Math.max(1, Math.hypot(mx, my)), wx = (mx * c - my * s) / l * sp, wz = (-mx * s - my * c) / l * sp, acc = P.slide > 0 ? .9 : P.ground ? 12 : 3; const k = 1 - Math.exp(-acc * dt); P.vx += (wx - P.vx) * k; P.vz += (wz - P.vz) * k; P.fast = Math.hypot(P.vx, P.vz) > 5.6; P.run = run;
  const n = Math.max(1, Math.ceil(Math.hypot(P.vx, P.vz) * dt / .22)); for (let i = 0; i < n; i++) { P.x += P.vx * dt / n; P.z += P.vz * dt / n; world.push(P, .34, P.crouch ? 1.2 : 1.72, .56); } P.x = clamp(P.x, -57, 57); P.z = clamp(P.z, -57, 57);
  P.vy -= 18.5 * dt; const ht = P.crouch ? 1.2 : 1.76; if (P.vy > 0) for (const b of world.boxes) if (b.y0 >= P.y + ht - .1 && b.y0 < P.y + ht + P.vy * dt + .02 && P.x > b.x0 && P.x < b.x1 && P.z > b.z0 && P.z < b.z1) P.vy = 0;
  P.y += P.vy * dt; const f = world.floor(P.x, P.z, P.y + .56, .2); if (P.y <= f + (P.ground && P.vy <= 0 ? .3 : 0)) { if (!P.ground && P.vy < -5) { play('land'); shakeT = Math.max(shakeT, .1); recoil.z += .03; } P.y = f; P.vy = 0; P.ground = true; P.coyote = .12; } else { P.ground = false; P.coyote -= dt; }
  P.eye += ((P.crouch ? (P.slide > 0 ? .82 : 1.05) : 1.62) - P.eye) * Math.min(1, dt * 13); P.camY += (P.y - P.camY) * Math.min(1, dt * (P.ground ? 16 : 40)); if (Math.abs(P.y - P.camY) > 1.2) P.camY = P.y + Math.sign(P.camY - P.y) * 1.2;
  const v = Math.hypot(P.vx, P.vz); if (P.ground && P.slide <= 0) { bobT += v * dt * 1.55; P.step += v * dt; if (P.step > (run ? 2.5 : 1.9)) { P.step = 0; play('step', 0, P.crouch ? .5 : run ? 1.4 : 1); } }
  P.since += dt; if (P.since > 4.5 && P.hp < P.max) P.hp = Math.min(P.max, P.hp + dt * 13);
  // Aim help for thumbs: gentle pull toward a visible target, plus optional auto fire
  aimed = target(.17); const as = touchUI ? +save.set.assist : 0; if (as && aimed && aimed.e && (I.look || v > .5 || I.fire)) { const pull = 1 - Math.exp(-dt * (as === 2 ? 5.5 : 2.6) * (1 + G.ads * .7) * clamp(1.25 - aimed.q / .17, .1, 1)); P.yaw += aimed.a * pull; P.pitch = clamp(P.pitch + aimed.p * pull * .8, -1.5, 1.5); }
  const auto = touchUI && save.set.auto && aimed && aimed.tight && aimed.d < (g.melee ? g.melee + .3 : g.range * (g.pellets ? .5 : .75)) && !g.splash;
  const adsTo = I.ads && !g.melee && !(G.quick > 0) && G.reload <= 0 && G.equip < .15 && !run ? 1 : 0; G.ads += (adsTo - G.ads) * Math.min(1, dt * (g.pierce > 3 ? 10 : 15) * (save.fit[g.id]?.optic === 'holo' ? 1.35 : 1)); G.fireT -= dt; G.swing = Math.max(0, (G.swing || 0) - dt); if (G.quick > 0 && (G.quick -= dt) <= 0) G.equip = .16; if (g.spin) G.spin = clamp((G.spin || 0) + (I.fire || auto ? dt / g.spin : -dt * 1.6), 0, 1);
  for (const e of squad.list) if (e.burn > 0 && !e.dead) { e.burn -= dt; if ((e.burnT = (e.burnT || 0) - dt) <= 0) { e.burnT = .5; for (let i = 0; i < 5; i++) fx.hot.emit(e.x + rnd(-.25, .25), e.y + rnd(.3, 1.5) * e.t.s, e.z + rnd(-.25, .25), 0, 1.6, 0, .5, .3, .06, i % 2 ? 0xff7a20 : 0xffd060, 1); damage(e, e.burnD / 2, 'fire', 0, 0); } } G.nadeT = (G.nadeT || 0) - dt; G.equip = Math.max(0, G.equip - dt); G.bloom = Math.max(0, G.bloom - dt * 2.6);
  if ((I.fire && (g.auto || I.fired || touchUI)) || auto || (I.fired && !g.auto)) { if (!run || !auto) tryFire(); if (G.fireT > 0) I.fired = false; } if (!I.fire) I.fired = I.fired && !g.auto && G.fireT > 0 && G.fireT < .12;
  if (G.reload > 0) { G.reload -= dt; const t = 1 - G.reload / G.reloadD; if (G.rs < 1 && t > .16) { G.rs = 1; play('magout'); } if (G.rs < 2 && t > .58) { G.rs = 2; play('magin'); } if (G.rs < 3 && t > .84) { G.rs = 3; play('bolt'); } if (G.reload <= 0) finishReload(); }
  for (let i = picks.length - 1; i >= 0; i--) { const p = picks[i]; p.t -= dt; p.g.position.y = p.y + Math.round(Math.sin(time * 4 + i) * 1.4) * .07; p.g.visible = p.t > 5 || Math.sin(p.t * 14) > 0; const dx = P.x - p.g.position.x, dz = P.z - p.g.position.z, d = Math.hypot(dx, dz); if (d < 3 && Math.abs(P.y - p.y) < 2) { p.g.position.x += dx / d * dt * 7; p.g.position.z += dz / d * dt * 7; } if ((d < 1 && Math.abs(P.y - p.y) < 2) || p.t <= 0) { if (p.t > 0) take(p.kind); scene.remove(p.g); picks.splice(i, 1); } }
  G.buff.double -= dt; G.buff.insta -= dt; if ((G.comboT -= dt) <= 0) G.combo = 0;
}
function take(k) { if (G.z) { G.z.take(k); return; } play(k === 'health' ? 'heal' : 'coin'); feed(KIND[k][1]); if (k === 'ammo') { for (const id of save.owned) { const a = G.ammo[id], g = spec(id); if (a.r < Infinity) a.r = Math.min(Math.ceil(g.res * 1.5), a.r + Math.ceil(g.res * .3)); } G.nades = Math.min(9, G.nades + 1); } if (k === 'health') P.hp = Math.min(P.max, P.hp + 50); if (k === 'armor') P.armor = Math.min(150, P.armor + 50); if (k === 'double') G.buff.double = 20; if (k === 'insta') G.buff.insta = 12; if (k === 'nuke') { banner('Airstrike', '', 1.4); squad.list.filter(e => !e.dead).forEach((e, i) => setTimeout(() => explode(e.x, e.y + .5, e.z, 4.5, 380), 200 + i * 110)); } }
function setCrouch(on) { if (!on) { const y = P.y; if (world.boxes.some(b => b.y0 > y + 1 && b.y0 < y + 1.75 && P.x > b.x0 - .3 && P.x < b.x1 + .3 && P.z > b.z0 - .3 && P.z < b.z1 + .3)) return; } if (on && !P.crouch && P.fast && P.ground) { P.slide = .75; const v = Math.hypot(P.vx, P.vz); P.vx *= 10.5 / v; P.vz *= 10.5 / v; play('land'); } P.crouch = on; $('bCrouch').classList.toggle('on', on); }

/* ---------- camera and first-person weapon ---------- */
const ease = t => t * t * (3 - 2 * t);
function viewTick(dt) {
  const id = G.quick > 0 ? kit().m : G.gun, g = spec(id), m = guns[id], t = time; for (const k in guns) guns[k].group.visible = k === id && !(m.scope && G.ads > .82);
  recoil.p *= Math.exp(-dt * 7); recoil.y *= Math.exp(-dt * 7); recoil.z *= Math.exp(-dt * 13); recoil.r *= Math.exp(-dt * 11); sway.x *= Math.exp(-dt * 9); sway.y *= Math.exp(-dt * 9); shakeT = Math.max(0, shakeT - dt * 1.9); pump = Math.max(0, pump - dt * (g.pierce > 3 ? 1.4 : 2.4));
  const v = clamp(Math.hypot(P.vx, P.vz) / 7, 0, 1) * (P.ground ? 1 : .2), b = v * (1 - G.ads * .85) * (P.slide > 0 ? 0 : 1), sh = shakeT * shakeT * .055, sx = (Math.sin(t * 61) + Math.sin(t * 37)) * sh, sy = (Math.sin(t * 53) + Math.sin(t * 43)) * sh;
  cam.position.set(P.x, P.camY + P.eye + Math.abs(Math.sin(bobT)) * .045 * b, P.z); cam.rotation.set(P.pitch + recoil.p + sy, P.yaw + recoil.y + sx, -I.mx * .012 + (P.slide > 0 ? .06 : 0) + sx * .5);
  const z = lerp(1, m.scope && !m.base.scope ? Math.min(.3, g.zoom) : g.zoom, ease(clamp(G.ads, 0, 1))), fov = (P.run ? vfov + 5 * v : vfov); cam.fov = 2 * Math.atan(Math.tan(fov * Math.PI / 360) * z) * 180 / Math.PI; cam.updateProjectionMatrix();
  const k = Math.tan(30 * Math.PI / 180) / Math.tan(cam.fov * Math.PI / 360), far = 1.3 + Math.max(0, 1.2 - cam.aspect) * .9, a = ease(clamp(G.ads, 0, 1)), px = Math.min(1, .55 + cam.aspect * .3), h = m.pos, r = m.group; let x = lerp(h[0] * px, 0, a), y = lerp(h[1] - .012, -m.sight, a), zz = lerp(h[2] * k * far, m.adsZ * k * .9, a), rx = 0, ry = lerp(.045, 0, a), rz = 0;
  x += Math.cos(bobT) * .016 * b + sway.x * .22 * (1 - a * .7); y += -Math.abs(Math.sin(bobT)) * .014 * b + Math.sin(t * 1.7) * .0025 * (1 - a) - sway.y * .15 * (1 - a * .7) - (P.ground ? 0 : clamp(P.vy * .004, -.03, .03)); rz += sway.x * .8 * (1 - a) + recoil.r * (1 - a * .7); ry += sway.x * .5 * (1 - a); zz += recoil.z * (1 - a * .45); rx += recoil.z * .9 * (1 - a * .75);
  if (P.run && P.slide <= 0) { P.rk = lerp(P.rk || 0, 1, Math.min(1, dt * 9)); } else P.rk = lerp(P.rk || 0, 0, Math.min(1, dt * 12)); ry += P.rk * .55; rx -= P.rk * .22; x -= P.rk * .03; y -= P.rk * .035;
  if (G.equip > 0) { const e = ease(G.equip / .42); y -= e * .3; rx -= e * .8; } if (G.nadeT > .3) { const e = Math.sin((.7 - G.nadeT) / .4 * Math.PI); y -= e * .14; rx -= e * .3; }
  trail.visible = !!m.blade && G.swing > 0 && G.swing < G.swingD * .85; if (m.blade) { const e = G.swing > 0 ? 1 - G.swing / G.swingD : 0, dir = G.swingN ? 1 : -1, w = G.swing > 0 ? Math.sin(Math.min(1, e * 1.15) * Math.PI) : 0, sw = (e * 2 - 1) * dir; rx -= .12 * w; x -= w * (.2 + sw * .22); y += w * .07; zz -= w * .1; rz += w * sw * .3; const br = [-.42 - w * .75, 1.05 * (1 - w) + .2 * w, .3 + w * sw * 1.5]; m.bodyM.rotation.set(...br); if (m.litM) m.litM.rotation.set(...br);
    if (trail.visible) { trail.material.opacity = (1 - e) * .85; trail.material.color.setHex(id === 'katana' ? 0x6ff0d8 : 0xfff4d8); trail.scale.set(dir * (1 + e * .25), (id === 'knife' ? .62 : .85) * (1 + e * .2), 1); trail.position.set(-dir * .04, -.12, -.72); trail.rotation.z = -dir * (.5 + e * 1.1 - .7); } }
  const mg = m.magM, lm = m.leftM || m.armM, sl = m.slideM; mg && mg.position.set(0, 0, 0), mg && (mg.visible = true); lm.position.set(0, 0, 0); if (sl) sl.position.z = m.pump ? Math.sin(clamp((1 - pump) * 2 - .35, 0, 1) * Math.PI) * .085 * (pump > 0 ? 1 : 0) : g.pierce > 3 ? Math.sin(clamp((1 - pump) * 1.6 - .4, 0, 1) * Math.PI) * .07 * (pump > 0 ? 1 : 0) : muzzle.t > 0 ? .032 : 0;
  if (m.pump && sl) lm.position.z = sl.position.z; if (G.reload > 0) { const q = 1 - G.reload / G.reloadD, tilt = ease(clamp(q / .16, 0, 1)) * ease(clamp((1 - q) / .16, 0, 1)); rz += tilt * .42; rx += tilt * .2; y -= tilt * .03; x -= tilt * .04; const d = q < .16 ? 0 : q < .34 ? ease((q - .16) / .18) : q < .4 ? 1 : q < .58 ? 1 - ease((q - .4) / .18) : 0; if (mg) { mg.position.y = -d * .34; mg.position.x = -d * .05; mg.visible = d < .97; } lm.position.set(-d * .05 * (m.lgrip ? 1 : 1) + (d ? 0 : 0), -Math.max(d * .34, tilt * .05), tilt * (m.left[2] < -.2 ? .14 : 0)); if (q > .8 && q < .95) { rx += Math.sin((q - .8) / .15 * Math.PI) * .07; if (sl) sl.position.z = Math.sin((q - .8) / .15 * Math.PI) * .045; } }
  if (m.spin && sl) { G.rot = (G.rot || 0) + dt * 34 * (G.spin || 0); sl.position.set(0, -.01, 0); sl.rotation.z = G.rot; }
  if (m.hideMag && mg && G.reload <= 0) mg.visible = G.ammo[G.gun].m > 0; r.position.set(x, y, zz); r.rotation.set(rx, ry, rz);
  muzzle.t = (muzzle.t || 0) - dt; muzzle.visible = muzzle.t > 0 && !(m.scope && G.ads > .82); if (muzzle.visible) { muzzle.position.copy(m.muzzle).applyMatrix4(r.updateMatrix() || r.matrix); }
  laserDot.visible = save.fit[id]?.under === 'laser' && G.ads < .8 && G.reload <= 0; if (laserDot.visible) { FW.set(0, 0, -1).transformDirection(cam.matrixWorld); const o = cam.position, h = world.ray(o.x, o.y, o.z, FW.x, FW.y, FW.z, 60), e = squad.cast(o.x, o.y, o.z, FW.x, FW.y, FW.z, h ? h.t : 60)[0], d = (e ? e.t : h ? h.t : 60) - .05; laserDot.position.copy(o).addScaledVector(FW, d); laserDot.scale.setScalar(.012 * Math.max(1, d)); }
  $('scope').style.display = m.scope && G.ads > .82 ? 'block' : 'none';
}

/* ---------- HUD ---------- */
const radar = $('radar').getContext('2d'), mapC = document.createElement('canvas'); mapC.width = mapC.height = 240; 
function drawMap() { const g = mapC.getContext('2d'); g.clearRect(0, 0, 240, 240); for (let j = 0; j < 120; j++) for (let i = 0; i < 120; i++) { const h = world.h[j * 120 + i]; g.fillStyle = h > 5 ? 'rgba(251,238,218,.42)' : h > .7 ? 'rgba(251,238,218,.24)' : 'rgba(30,17,24,0)'; g.fillRect(i * 2, j * 2, 2, 2); } }
const hexPath = (g, r) => { g.beginPath(); for (let i = 0; i < 6; i++) g.lineTo(110 + Math.sin(i * 1.0472) * r, 110 + Math.cos(i * 1.0472) * r); g.closePath(); };
const cache = {}; const txt = (id, v) => { if (cache[id] !== v) { cache[id] = v; $(id).textContent = v; } }; let hudT = 0;
const portrait = $('face').getContext('2d'); let faceK = '';
function hudTick(dt) {
  $('hurt').style.opacity = Math.max(0, +$('hurt').style.opacity - dt * 1.7); const lo = clamp(1 - P.hp / 38, 0, 1); $('low').style.opacity = lo * (.7 + Math.sin(time * 6) * .3); if (lo > .2 && (G.heart = (G.heart || 0) - dt) <= 0) { G.heart = .9; play('heart'); }
  if (bannerT > 0 && (bannerT -= dt) <= 0) $('banner').classList.remove('on'); markT -= dt; $('mark').style.opacity = clamp(markT * 8, 0, 1);
  const g = spec(G.gun), sp = 5 + (lerp(g.hip || .004, g.ads || 0, G.ads) * (1 + clamp(Math.hypot(P.vx, P.vz) / 7, 0, 1) * .7) + G.bloom * .012) * H / 2 / Math.tan(cam.fov * Math.PI / 360) * .55, x = $('cross'), c = x.children; c[0].style.transform = `translateY(${-sp - 9}px)`; c[1].style.transform = `translateY(${sp}px)`; c[2].style.transform = `translateX(${-sp - 9}px)`; c[3].style.transform = `translateX(${sp}px)`; for (let i = 0; i < 4; i++) c[i].style.opacity = 1 - clamp(G.ads * 1.6, 0, 1); c[4].style.opacity = guns[G.gun].dot ? clamp(G.ads * 3 - 2, 0, 1) : 0; x.classList.toggle('hot', !!aimed?.tight);
  for (const a of arcs) { a.t -= dt * .9; a.el.style.opacity = clamp(a.t, 0, 1); if (a.t > 0) a.el.style.transform = `rotate(${Math.atan2((a.x - P.x) * Math.cos(P.yaw) - (a.z - P.z) * Math.sin(P.yaw), -((a.x - P.x) * Math.sin(P.yaw) + (a.z - P.z) * Math.cos(P.yaw)))}rad)`; }
  for (const o of nums) if (o.t > 0) { o.t -= dt; PV.set(o.x, o.y + (.75 - o.t) * .9, o.z).project(cam); const vis = PV.z < 1 && o.t > 0; o.el.style.opacity = vis ? clamp(o.t * 3, 0, 1) : 0; if (vis) o.el.style.transform = `translate(${(PV.x + 1) * W / 2}px,${(1 - PV.y) * H / 2}px) translate(-50%,-50%) scale(${1 + Math.max(0, o.t - .6) * 3})`; }
  if ((hudT -= dt) > 0) return; hudT = .05; const a = G.ammo[G.gun], live = squad.alive() + G.queue.length, s = stat(G.gun);
  const mood = P.hp <= 0 ? 4 : P.since < .35 ? 3 : G.comboT > 3.2 && G.combo > 1 ? 5 : P.hp < P.max * .35 ? 2 : P.hp < P.max * .7 ? 1 : 0, lk = Math.round(Math.sin(time * .9)), fk = mood + ',' + lk; if (fk !== faceK) { faceK = fk; face(portrait, mood, lk); }
  txt('hpn', Math.ceil(P.hp)); for (const e of $('hp').children) e.style.width = `${Math.ceil(P.hp / P.max * 20) * 5}%`; $('arm').style.visibility = P.armor > 0 ? 'visible' : 'hidden'; $('arm').firstChild.style.transform = `scaleX(${P.armor / 150})`;
  txt('magN', g.melee ? '' : G.reload > 0 ? '··' : a.m); $('magN').className = !g.melee && a.m <= s.mag * .25 ? 'low' : ''; txt('resN', g.melee ? '' : a.r === Infinity ? '∞' : Math.floor(a.r)); txt('nadeT', G.nades); $('nadeD').lastElementChild.textContent = G.nades; txt('coinT', (G.z ? G.z.pts : save.coins).toLocaleString('en')); txt('scoreT', G.z ? G.kills + (W > H ? " kills" : "") : G.score.toLocaleString('en')); if (G.z?.mapChanged) { G.z.mapChanged = false; drawMap(); }
  if (G.z) { txt('waveT', G.wave ? `Round ${G.wave}` : 'Ready'); show('bossB', false); const n = squad.alive() + G.z.queue.length; txt('hostT', G.z.rest > 0 ? '' : `${n} undead`); txt('goal', ''); txt('combo', ''); } else {
  txt('waveT', G.phase === 'rest' ? (G.wave ? 'Wave clear' : 'Get ready') : `Wave ${G.wave}`); const boss = squad.list.find(e => e.t.boss && !e.dead); show('bossB', !!boss); if (boss) $('bossB').lastElementChild.firstChild.style.width = `${clamp(boss.hp / boss.max, 0, 1) * 100}%`; txt('hostT', G.phase === 'rest' ? '' : `${live} hostile${live === 1 ? '' : 's'}`); const q = G.goal; txt('goal', G.phase === 'fight' && q ? (q.done ? 'Contract done' : `Contract: ${q.text}${q.n > 1 && q.k !== 'combo' ? ` (${q.have}/${q.n})` : ''}`) : ''); txt('combo', G.combo > 1 ? `${G.combo} streak` : ''); }
  txt('buffs', [G.buff.double > 0 && `${G.z ? 'Double points' : 'Double coins'} ${Math.ceil(G.buff.double)}`, G.buff.insta > 0 && `One-hit kills ${Math.ceil(G.buff.insta)}`].filter(Boolean).join('  ')); txt('hint', G.reload <= 0 && a.m === 0 && a.r > 0 ? 'Reload' : '');
  const r = radar; r.setTransform(1, 0, 0, 1, 0, 0); r.clearRect(0, 0, 64, 64); r.scale(64 / 220, 64 / 220); r.save(); hexPath(r, 106); r.fillStyle = 'rgba(30,17,24,.55)'; r.fill(); r.clip(); r.translate(110, 110); r.rotate(P.yaw); const zf = 1.6; r.drawImage(mapC, -(P.x + 60) * 2 * zf, -(P.z + 60) * 2 * zf, 240 * zf, 240 * zf);
  for (const p of picks) { r.fillStyle = '#74f08c'; r.fillRect((p.g.position.x - P.x) * 2 * zf - 4, (p.g.position.z - P.z) * 2 * zf - 4, 8, 8); } for (const e of squad.list) if (!e.dead) { let x = (e.x - P.x) * 2 * zf, y = (e.z - P.z) * 2 * zf; const d = Math.hypot(x, y); if (d > 90) { x *= 90 / d; y *= 90 / d; } r.fillStyle = e.t.boss ? '#ffd04a' : '#ff5232'; r.beginPath(); r.arc(x, y, e.t.boss ? 11 : 6.5, 0, 7); r.fill(); } r.restore(); r.fillStyle = '#fbeeda'; r.beginPath(); r.moveTo(110, 99); r.lineTo(118, 119); r.lineTo(110, 114); r.lineTo(102, 119); r.fill(); hexPath(r, 106); r.strokeStyle = 'rgba(251,238,218,.6)'; r.lineWidth = 7; r.stroke();
}

/* ---------- screens ---------- */
let resumeTo = 'play';
function go(s) { state = s; const sn = s === 'snipe'; show('sn', sn); $('touch').classList.toggle('snipe', sn); if (!sn) for (const q of ['sn', 'touch']) $(q).classList.remove('cine'); if (sn || s === 'play') resumeTo = s; if (s !== 'play') { I.use = false; I.fire = I.fired = false; I.mx = I.my = 0; I.keys = {}; stickReset(); } show('hud', ['play', 'perk'].includes(s)); show('touch', (s === 'play' || sn) && touchUI); if (s === 'play' || sn) { last = performance.now(); if (!touchUI) lock(); } else if (document.pointerLockElement) { freeing = true; document.exitPointerLock(); } resize(); }
let freeing = false; const lock = () => { try { $('view').requestPointerLock?.()?.catch?.(() => { }); } catch { /* drag to look instead */ } };
function fullscreen() { A.init(); if (touchUI) { const f = document.documentElement; f.requestFullscreen?.({ navigationUI: 'hide' })?.then?.(() => screen.orientation?.lock?.('landscape')?.catch?.(() => { })).catch(() => { }); } }
function begin(run, zed) {
  fullscreen(); if (G.z) { G.z.stop(); G.z = null; world.setMood('dusk', true); } barrelM.visible = !zed;
  squad.list.length = 0; for (const o of proj) scene.remove(o.m); proj = []; clearPicks(); if (run) save.diff = run.diff; Object.assign(P, { x: 0, y: 0, z: 4, vx: 0, vy: 0, vz: 0, yaw: .5, pitch: 0, hp: 100, max: 100, armor: run?.armor || 0, crouch: false, slide: 0, since: 9, camY: 0, eye: 1.62 });
  Object.assign(G, { wave: run?.w || 0, score: run?.score || 0, kills: run?.kills || 0, heads: run?.heads || 0, shots: 0, hits: 0, earned: 0, combo: 0, comboT: 0, best: 0, queue: [], perkT: 0, phase: 'rest', rest: 5, perks: { ...run?.perks }, nades: run?.nades ?? 3, gun: save.slots.p, prev: save.slots.s, quick: 0, swing: 0, spin: 0, reload: 0, equip: .42, bloom: 0, ads: 0, fireT: 0, buff: { double: 0, insta: 0 }, goal: null }); P.max = P.hp = 100 + 30 * pk('hp');
  for (const g of GUNS) { const s = stat(g.id); G.ammo[g.id] = { m: s.mag, r: g.melee ? Infinity : g.res }; } resetBarrels(); pips(); show('use', false); show('menu', false); show('over', false); show('inter', false); $('feed').replaceChildren(); turnT = 6; banner('Dead District', 'Hold the crossroads', 3); if (zed) { G.z = ward; ward.start(); pips(); P.max = P.hp = 100; flowT = 0; } drawMap(); go('play');
}
function die() { if (G.z?.saved()) return; if (G.z) { play('die'); state = 'dying'; slow = 0; G.dying = 2.1; show('touch', false); show('use', false); banner('You fell', `Round ${G.wave}`, 2); const b = save.zed?.best || 0; G.newBest = G.wave > b; save.zed = { best: Math.max(b, G.wave) }; store(); return; } play('die'); state = 'dying'; slow = 0; G.dying = 2.1; show('touch', false); banner('You fell', '', 2); save.run = null; const nb = G.wave > save.best || G.score > save.bestScore; G.newBest = nb && G.score > 0; save.best = Math.max(save.best, G.wave); save.bestScore = Math.max(save.bestScore, G.score); store(); }
function over() { go('over'); $('oNew').textContent = G.newBest ? 'New personal best' : ''; $('oWave').textContent = G.z ? `Survived to round ${G.wave}` : `Fell on wave ${G.wave}`; const o = [[G.z ? 'Points earned' : 'Score', G.score.toLocaleString('en')], ['Kills', G.kills], ['Headshots', G.heads], G.z ? ['Best round', save.zed.best] : ['Best streak', G.best], ['Accuracy', G.shots ? Math.min(100, Math.round(G.hits / G.shots * 100)) + '%' : '0%'], ['Coins earned', G.earned.toLocaleString('en')]]; $('oStats').replaceChildren(...o.map(([k, v]) => { const d = document.createElement('div'), b = document.createElement('b'); b.textContent = v; d.append(b, k); return d; })); show('over', true); }
function menu() { if (G.z) { G.z.stop(); G.z = null; barrelM.visible = true; drawMap(); world.setMood('dusk', true); } go('menu'); squad.list.length = 0; clearPicks(); world.setMood('dusk'); show('menu', true); show('over', false); show('pause', false); $('best').textContent = save.best ? `Best: wave ${save.best}, ${save.bestScore.toLocaleString('en')} points. ${save.coins.toLocaleString('en')} coins in the bank.` : 'Fight endless waves, take sniper contracts, or hold the ward against zombies.'; $('snipe').textContent = save.snipe.lv > 1 ? `Sniper ${save.snipe.lv}` : 'Sniper'; const r = save.run; show('cont', !!r && r.w > 0); if (r) $('cont').textContent = `Continue from wave ${r.w + 1}`; for (const b of $('diff').children) { b.classList.toggle('on', +b.dataset.v === save.diff); b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', +b.dataset.v === save.diff); } }
const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
let tab = 'p', fitting = null;
const equip = g => { const old = save.slots[g.slot]; save.slots[g.slot] = g.id; if (back === 'play' && G.gun === old) { G.gun = g.id; G.reload = 0; G.equip = .42; I.ads = false; } pips(); };
const bars = (d, s, g) => { for (const [n, v] of g.melee ? [['Damage', s.dmg / 380], ['Speed', g.rpm / 140], ['Reach', s.range / 4]] : [['Damage', s.dmg * (g.pellets || 1) / 300 + .04], ['Fire rate', g.rpm / 1100], ['Magazine', s.mag / 90], ['Control', 1.05 - s.kick / 5]]) { const b = el('div', 'bar', n), i = el('i'), f = el('b'); f.style.width = clamp(v, .04, 1) * 100 + '%'; i.append(f); b.append(i); d.append(b); } };
const pic = id => { const c = document.createElement('canvas'); c.width = 120; c.height = 50; c.getContext('2d').drawImage(thumbs[id], 0, 0); return c; };
const btn = (cls, text, on, off) => { const b = el('button', cls, text); b.disabled = !!off; b.onclick = on; return b; };
const spend = n => { save.coins -= n; play('buy'); };
function shop() {
  $('purse').textContent = save.coins.toLocaleString('en'); for (const b of $('tabs').children) b.classList.toggle('on', b.dataset.t === tab); show('fitP', !!fitting); $('guns').hidden = !!fitting; if (fitting) fitView();
  $('guns').replaceChildren(...GUNS.filter(g => g.slot === tab).map(g => {
    const own = save.owned.includes(g.id), lv = save.lv[g.id] || 0, on = save.slots[g.slot] === g.id, d = el('div', 'gun' + (own ? on ? ' on' : '' : ' off')), s = gunStats(g, lv, save.fit[g.id]); d.append(pic(g.id), el('h3', '', g.name), el('p', '', own ? `${g.kind}, level ${lv + 1} of 6` : g.kind)); bars(d, s, g);
    const row = el('div', 'row'); if (!own) row.append(btn('cost', `${g.price.toLocaleString('en')} buy`, () => { spend(g.price); save.owned.push(g.id); equip(g); store(); shop(); }, save.coins < g.price));
    else { const cost = upCost(g, lv), max = lv >= 5; row.append(btn(on ? 'eq' : 'pick', on ? 'Equipped' : 'Equip', () => { equip(g); store(); play('bolt'); shop(); }, on), btn(max ? '' : 'cost', max ? 'Max level' : `${cost.toLocaleString('en')} upgrade`, () => { spend(cost); save.lv[g.id] = lv + 1; store(); shop(); }, max || save.coins < cost)); if (g.fits.length) row.append(btn('fit', `Attachments ${Object.keys(save.fit[g.id] || {}).length}/${g.fits.length}`, () => { fitting = g.id; play('ui'); shop(); $('shop').scrollTop = 0; })); }
    d.append(row); return d;
  }));
  const run = back === 'play', S = [['Full ammo', 'Refill every weapon', 150, () => { for (const g of GUNS) G.ammo[g.id] = { m: stat(g.id).mag, r: g.melee ? Infinity : Math.max(g.res, G.ammo[g.id].r) }; }], ['Armor plate', '+75 armor', 200, () => { P.armor = Math.min(150, P.armor + 75); }], ['Medkit', 'Back to full health', 100, () => { P.hp = P.max; }], ['Grenades', '3 grenades', 120, () => { G.nades = Math.min(9, G.nades + 3); }]];
  $('sup').parentElement.hidden = !run; $('sup').replaceChildren(...S.map(([n, t, c, f]) => { const d = el('div'); d.append(el('h3', '', n), el('p', '', t), btn('cost', c, () => { spend(c); f(); store(); shop(); }, save.coins < c)); return d; }));
}
// Attachment bench for one weapon
function fitView() {
  const g = spec(fitting), fit = save.fit[g.id] ||= {}, head = el('div', 'gun big'), list = el('div', 'atts'); head.append(pic(g.id), el('h3', '', g.name)); bars(head, gunStats(g, save.lv[g.id] || 0, fit), g); head.append(btn('pick', 'Back to weapons', () => { fitting = null; play('ui'); shop(); }));
  for (const k of g.fits) { list.append(el('h3', '', SLOTS[k])); const row = el('div', 'arow'); for (const a of ATTACH.filter(a => a.slot === k)) { const own = save.att.includes(a.id), on = fit[k] === a.id, b = btn('att' + (on ? ' on' : ''), '', () => { if (!own) { spend(a.price); save.att.push(a.id); } else play('bolt'); if (on) delete fit[k]; else fit[k] = a.id; mount(guns[g.id], fit); thumb(g.id); resize(); if (G.ammo[g.id]) G.ammo[g.id].m = Math.min(G.ammo[g.id].m, stat(g.id).mag); store(); shop(); }, !own && save.coins < a.price); b.append(el('b', '', a.name), el('span', '', a.text), el('em', own ? '' : 'cost', own ? on ? 'Fitted, tap to remove' : 'Tap to fit' : a.price.toLocaleString('en'))); row.append(b); } list.append(row); }
  $('fitP').replaceChildren(head, list);
}
for (const b of $('tabs').children) b.onclick = () => { tab = b.dataset.t; fitting = null; play('ui'); shop(); };
function open(id, from) { back = from; fitting = null; if (id === 'shop') shop(); if (id === 'set') loadSet(); if (from === 'play') { go('shop'); } show(id, true); play('ui'); }
for (const b of document.querySelectorAll('[data-close]')) b.onclick = () => { b.closest('.scr').hidden = true; play('ui'); if (back === 'play') go('play'); else if (back === 'menu') menu(); };
const pause = () => { if (state === 'play' || (state === 'snipe' && !sniper.fly)) { go('pause'); show('pause', true); store(); } };
$('play').onclick = () => { save.run = null; begin(); }; $('cont').onclick = () => begin(save.run); $('again').onclick = () => begin(null, !!G.z); $('zeds').onclick = () => begin(null, true); $('oMenu').onclick = menu; $('oShop').onclick = () => open('shop', 'over'); $('mShop').onclick = () => { A.init(); open('shop', 'menu'); }; $('mSet').onclick = () => { A.init(); open('set', 'menu'); }; $('mHow').onclick = () => open('how', 'menu'); $('pSet').onclick = () => open('set', 'pause'); $('pHow').onclick = () => open('how', 'pause'); $('resume').onclick = () => { show('pause', false); go(resumeTo); }; $('quit').onclick = () => { store(); if (sniper.active) { show('pause', false); sniper.leave(); } else menu(); };
const ward = new Ward({ scene, world, squad, fx, P, G, I, save, thumbs, spec, stat, banner, feed, coins, drop, pips, store, hurt, pan, limit: () => quality === 0 ? 14 : touchUI ? 18 : 24 });
{ const u = $('use'), off = () => { I.use = false; }; u.addEventListener('pointerdown', e => { e.preventDefault(); I.use = true; }); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) u.addEventListener(n, off); u.addEventListener('contextmenu', e => e.preventDefault()); }
const sniper = new Sniper({ scene, world, renderer, cam, fx, guns, rig, save, store, go, menu, resize, vfov: () => vfov });
$('snipe').onclick = () => { fullscreen(); squad.list.length = 0; clearPicks(); muzzle.visible = laserDot.visible = false; trail.visible = false; show('menu', false); $('brief').replaceChildren(el('h2', '', 'Finding a rooftop')); show('brief', true); go('brief'); setTimeout(() => sniper.brief(), 60); }; $('snPause').onclick = pause; $('bPause').onclick = pause; $('bShop').onclick = () => open('shop', 'play'); $('bNext').onclick = () => { if (G.phase === 'rest') startWave(); }; $('ammo').onclick = () => cycle(1);
for (const b of $('diff').children) b.onclick = () => { save.diff = +b.dataset.v; store(); play('ui'); menu(); };
function loadSet() { const s = save.set; $('sSens').value = s.sens; $('sAds').value = s.ads; $('sQ').value = s.q; $('sAssist').value = s.assist; $('sAuto').checked = s.auto; $('sSound').checked = s.sound; $('sCtl').value = s.ctl; }
for (const [id, k, f] of [['sSens', 'sens', e => +e.value], ['sAds', 'ads', e => +e.value], ['sQ', 'q', e => e.value], ['sAssist', 'assist', e => +e.value], ['sAuto', 'auto', e => e.checked], ['sSound', 'sound', e => e.checked], ['sCtl', 'ctl', e => e.value]]) $(id).addEventListener('input', e => { save.set[k] = f(e.target); store(); if (k === 'q') setQuality(); if (k === 'sound') A.set({ on: save.set.sound }); if (k === 'ctl') { touchUI = save.set.ctl === 'auto' ? coarse : save.set.ctl === 'touch'; resize(); } });
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); A.suspend(document.hidden); }); document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement) { if (!freeing && (state === 'play' || state === 'snipe') && !touchUI) pause(); freeing = false; } });

/* ---------- input ---------- */
addEventListener('keydown', e => { if (e.target.matches?.('input,select')) return; if (state === 'play' && ['Space', 'Tab', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault(); if (state === 'pause' && e.code === 'Escape') { $('resume').click(); return; } if (state === 'snipe' && !e.repeat) { if (e.code.startsWith('Shift')) sniper.hold = true; if (e.code === 'Space') sniper.toggle(); if (e.code === 'KeyZ') sniper.nextZoom(); if (e.code === 'Escape' || e.code === 'KeyP') pause(); } if (state !== 'play' || e.repeat) return; I.keys[e.code] = true; const n = +e.key; if (n >= 1 && n <= 3) swap(carried()[n - 1]); switch (e.code) { case 'Space': I.jump = true; break; case 'KeyR': reload(); break; case 'KeyG': nade(); break; case 'KeyV': slash(); break; case 'KeyF': case 'KeyE': if (G.z) I.use = true; else slash(); break; case 'KeyQ': swap(G.prev); break; case 'KeyC': case 'ControlLeft': I.crouchHold = true; setCrouch(!P.crouch); break; case 'KeyB': if (!G.z && G.phase === 'rest' && G.wave && !(G.perkT > 0)) open('shop', 'play'); break; case 'Enter': if (G.phase === 'rest' && !(G.perkT > 0)) startWave(); break; case 'Escape': case 'KeyP': pause(); } });
addEventListener('keyup', e => { delete I.keys[e.code]; if (e.code === 'KeyF' || e.code === 'KeyE') I.use = false; if (e.code.startsWith('Shift')) sniper.hold = false; if (e.code === 'KeyC' || e.code === 'ControlLeft') I.crouchHold = false; }); addEventListener('blur', () => { I.keys = {}; I.fire = false; });
const cv = $('view'); let drag = false; cv.addEventListener('mousedown', e => { if (state === 'snipe' && !touchUI) { if (!document.pointerLockElement) { lock(); drag = true; } if (e.button === 0) sniper.fire(); if (e.button === 2) sniper.toggle(); return; } if (state !== 'play' || touchUI) return; if (!document.pointerLockElement) { lock(); drag = true; } if (e.button === 0) { I.fire = I.fired = true; } if (e.button === 2) I.ads = true; }); addEventListener('mouseup', e => { drag = false; if (e.button === 0) I.fire = false; if (e.button === 2) I.ads = false; }); addEventListener('mousemove', e => { if (state === 'snipe' && !touchUI && (document.pointerLockElement || drag)) sniper.look(clamp(e.movementX, -200, 200) * .0022, clamp(e.movementY, -200, 200) * .0022); if (state === 'play' && !touchUI && (document.pointerLockElement || drag)) look(clamp(e.movementX, -200, 200) * .0022, clamp(e.movementY, -200, 200) * .0022); }); addEventListener('wheel', e => { if (state === 'snipe') sniper.nextZoom(-Math.sign(e.deltaY)); if (state === 'play') cycle(Math.sign(e.deltaY)); }, { passive: true }); addEventListener('contextmenu', e => e.preventDefault());
const touch = $('touch'), stick = $('stick'), pts = new Map(); function stickReset() { I.mx = I.my = 0; I.sprint = I.look = false; pts.clear(); stick.style.cssText = ''; stick.firstElementChild.style.transform = ''; stick.classList.remove('run'); for (const b of document.querySelectorAll('.tb')) if (b.id !== 'bAds' && b.id !== 'bCrouch') b.classList.remove('on'); }
touch.addEventListener('pointerdown', e => { const sn = state === 'snipe'; if (state !== 'play' && !sn) return; e.preventDefault(); try { touch.setPointerCapture(e.pointerId); } catch { /* synthetic pointer */ } const b = e.target.closest('.tb'), o = { x: e.clientX, y: e.clientY, a: b?.dataset.a, b }; if (sn) { o.sn = true; if (b) { b.classList.add('on'); if (o.a === 'fire') sniper.fire(); if (o.a === 'ads') { sniper.toggle(); b.classList.remove('on'); } if (o.a === 'zoom') sniper.nextZoom(); if (o.a === 'breath') sniper.hold = true; } } else if (b) { b.classList.add('on'); if (o.a === 'fire') I.fire = I.fired = true; if (o.a === 'ads') { I.ads = !I.ads; b.classList.toggle('on', I.ads); } if (o.a === 'jump') I.jump = true; if (o.a === 'crouch') setCrouch(!P.crouch); if (o.a === 'reload') reload(); if (o.a === 'nade') nade(); if (o.a === 'knife') slash(); } else if (e.clientX < W * .45 && ![...pts.values()].some(p => p.a === 'move')) { o.a = 'move'; const r = 62; o.x = Math.max(r + 6, e.clientX); o.y = Math.min(H - r - 6, e.clientY); stick.style.cssText = `left:${o.x - r}px;top:${o.y - r}px;bottom:auto`; } else o.a = 'look'; pts.set(e.pointerId, o); });
touch.addEventListener('pointermove', e => { const o = pts.get(e.pointerId); if (!o || (state !== 'play' && state !== 'snipe')) return; if (state === 'snipe') { sniper.look((e.clientX - o.x) * .0046, (e.clientY - o.y) * .0042); o.x = e.clientX; o.y = e.clientY; return; } const dx = e.clientX - o.x, dy = e.clientY - o.y; if (o.a === 'move') { const l = Math.hypot(dx, dy), k = Math.min(1, l / 46), r = Math.min(l, 52); I.mx = l > 5 ? dx / l * k : 0; I.my = l > 5 ? -dy / l * k : 0; I.sprint = l > 58 && I.my > .55; stick.classList.toggle('run', I.sprint); stick.firstElementChild.style.transform = l ? `translate(${dx / l * r}px,${dy / l * r}px)` : ''; } else { const sl = aimed && +save.set.assist && aimed.q < .075 ? .62 : 1, fast = 1 + Math.min(.7, Math.hypot(dx, dy) / 45); look(dx * .0049 * sl * fast, dy * .0042 * sl * fast); I.look = true; o.x = e.clientX; o.y = e.clientY; } });
const upP = e => { const o = pts.get(e.pointerId); if (!o) return; pts.delete(e.pointerId); if (o.sn) { sniper.hold = sniper.hold && o.a !== 'breath'; o.b?.classList.remove('on'); return; } if (o.b && !['ads', 'crouch'].includes(o.a)) o.b.classList.remove('on'); if (o.a === 'fire') I.fire = false; if (o.a === 'move') { I.mx = I.my = 0; I.sprint = false; stick.style.cssText = ''; stick.firstElementChild.style.transform = ''; stick.classList.remove('run'); } I.look = [...pts.values()].some(p => p.a !== 'move'); }; touch.addEventListener('pointerup', upP); touch.addEventListener('pointercancel', upP);

/* ---------- loop ---------- */
const ctx = { zed: (...a) => ward.think(...a), get wave() { return G.wave; }, pan, hurt, get dmg() { return DIFF[save.diff].d * (1 + G.wave * .025); }, get aim() { return DIFF[save.diff].a; }, boom: (x, z, g) => boomSnd(pan(x, z), g), lob: (x, y, z, d) => { const T = clamp(d / 13, .7, 1.7), tx = P.x + rnd(-1.6, 1.6) + P.vx * .3, tz = P.z + rnd(-1.6, 1.6) + P.vz * .3; launch({ foe: true, x, y, z, vx: (tx - x) / T, vy: (P.y + .2 - y) / T + 6.5 * T, vz: (tz - z) / T, r: 4.6, dmg: 46, t: T + .75 }); }, salvo: e => { for (let i = 0; i < 3; i++) setTimeout(() => { if (e.dead || state !== 'play') return; const x = e.x, y = e.y + 2.9, z = e.z, tx = P.x + rnd(-2, 2) - x, ty = P.y + .6 - y, tz = P.z + rnd(-2, 2) - z, l = Math.hypot(tx, ty, tz); shot('rpg', pan(x, z), .7); launch({ rocket: true, foe: true, x, y, z, vx: tx / l * 19, vy: ty / l * 19, vz: tz / l * 19, r: 4.2, dmg: 52, t: 4 }); }, i * 330); } };
let last = 0, flowT = 0, acc = 0, frames = 0, lowN = 0;
function step(dt) {
  time += dt; const inGame = state === 'play' || state === 'dying';
  if (inGame) {
    if (slow > 0) { slow -= dt; dt *= .32; } if (state === 'dying') { dt *= .35; G.dying -= dt / .35; P.eye = Math.max(.3, P.eye - dt * 3); P.pitch += dt * .3; if (G.dying <= 0) { over(); return; } }
    if ((flowT -= dt) <= 0) { flowT = .3; world.flow(P.x, P.z); } if (state === 'play') { playerTick(dt); waveTick(dt); if (state !== 'play' && state !== 'dying') return; } squad.update(dt, P, ctx); updateProj(dt); viewTick(dt); hudTick(dt); score(G.z ? (P.since < 3 ? .35 : .15) : clamp((squad.near || 0) / 9 + (P.since < 3 ? .3 : 0), 0, 1), G.z ? ward.dogs : squad.list.some(e => e.t.boss && !e.dead)); if (turnT > 0 && (turnT -= dt) <= 0) show('turn', false);
  } else if (state === 'snipe') { sniper.update(dt); fx.update(dt, renderer.domElement.height / 2 / Math.tan(cam.fov * Math.PI / 360)); world.update(dt, sniper.focus); sniper.draw(); squad.draw(P, cam.position); score(sniper.panic ? .7 : .12, false);
  } else if (state === 'brief') { /* briefing card covers the view */
  } else if (state === 'menu' || state === 'load' || (back === 'menu' && state !== 'pause')) { cam.position.set(25 + Math.sin(time * .06) * 9, 4.6 + Math.sin(time * .1), 2.4 + Math.sin(time * .045) * 1.6); cam.lookAt(-40, 10.5, 9); cam.fov = 58; cam.updateProjectionMatrix(); for (const k in guns) guns[k].group.visible = false; muzzle.visible = false; }
  if (inGame || state === 'menu') { fx.update(dt, renderer.domElement.height / 2 / Math.tan(cam.fov * Math.PI / 360)); if (world.update(dt, cam)) play('thunder'); A.rain(world.cur.rain); squad.draw(P, cam.position); }
}
function render() { screen8.render(scene, cam); }
function frame(now) {
  requestAnimationFrame(frame); const raw = Math.min(.25, (now - last) / 1000); last = now; if (document.hidden) return; step(Math.min(.05, raw)); if (['play', 'dying', 'menu', 'perk', 'snipe'].includes(state)) render();
  // If the phone struggles, drop shadows first
  if (state === 'play') { acc += raw; frames++; if (acc > 1.6) { const f = frames / acc; acc = frames = 0; if (f < 38 && save.set.q === 'auto' && !noShadow) { if (++lowN === 2) { noShadow = true; world.sunL.castShadow = false; } } else lowN = 0; } }
}
const booth = new THREE.Scene(); booth.background = new THREE.Color(0x424c6e); { const d = new THREE.DirectionalLight(0xffe0c0, 3.4), e = new THREE.DirectionalLight(0x7f9cff, 1.5); d.position.set(2, 3, 2); e.position.set(-2, 1, -2); booth.add(d, e); } const boothCam = new THREE.PerspectiveCamera(20, 2.4, .1, 20);
// Shop picture of a weapon with whatever is mounted on it. Call resize() afterwards.
function thumb(id) {
  const m = guns[id], p = new THREE.Group(), h = new THREE.Group(), c = boothCam; booth.environment = scene.environment; for (const e of [...['bodyM', 'magM', 'slideM', 'litM', 'opticM'].map(k => m[k]), ...m.extra || []]) if (e && e.visible) { const q = e.clone(); q.position.set(0, 0, 0); p.add(q); } if (m.blade) h.rotation.x = -1.35;
  h.add(p); booth.add(h); h.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(h), z = b.getSize(new THREE.Vector3()), q = b.getCenter(new THREE.Vector3()); h.position.sub(q); const l = Math.max(z.z, z.y * 2.1); c.position.set(l * 1.36, l * .24, l * .5); c.lookAt(0, 0, 0); renderer.setPixelRatio(1); renderer.setSize(120, 50, false); screen8.size(120, 50); screen8.render(booth, c); const v = thumbs[id] = document.createElement('canvas'); v.width = 120; v.height = 50; v.getContext('2d').drawImage(renderer.domElement, 0, 0); booth.remove(h);
}
function makeThumbs() { for (const g of GUNS) thumb(g.id); }
for (const e of document.querySelectorAll('[data-i]')) { const i = document.createElement('img'); i.src = url(e.dataset.i); i.alt = ''; i.draggable = false; e.prepend(i); } for (const n of ['heart', 'coin']) document.documentElement.style.setProperty('--' + n, `url(${url(n)})`);
makeThumbs(); A.set({ on: save.set.sound }); await setQuality(); $('play').disabled = false; $('play').textContent = 'Play'; menu(); if (!self.__manual) requestAnimationFrame(frame);
if (self.__manual) self.dd = { sniper, ward, slash, stat, P, G, I, save, squad, world, fx, cam, step, render, begin, startWave, swap, go, over, shop, open, perkPick, explode, drop, hurt, setQuality, guns, renderer, launch, get state() { return state; }, look, damage, TYPES };
