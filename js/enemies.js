// Rival soldiers, drones and the Warlord: models, animation, tactics and hit testing.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Kit, paint } from './gear.js';
import { shot, play } from './audio.js';
import { snap } from './pixel.js';

export const TYPES = {
  raider:   { name: 'Raider', hp: 72, spd: 3.3, range: 24, burst: 3, gap: .13, cd: [1.1, 2.2], dmg: 6, acc: .52, coin: 15, up: 'rifle', cloth: 0xb9a27a, trim: 0xffa03a, s: 1 },
  runner:   { name: 'Runner', hp: 52, spd: 5.7, range: 9, burst: 6, gap: .08, cd: [.8, 1.5], dmg: 4, acc: .5, coin: 18, up: 'rifle', cloth: 0xc65a3a, trim: 0xffe04a, s: .95, rush: 1 },
  marksman: { name: 'Marksman', hp: 62, spd: 2.9, range: 48, burst: 1, gap: .1, cd: [2.4, 3.6], dmg: 30, acc: .7, coin: 30, up: 'sniper', cloth: 0x7c8a58, trim: 0xff3030, s: 1, wind: 1.5 },
  bomber:   { name: 'Grenadier', hp: 105, spd: 3, range: 21, burst: 1, gap: .1, cd: [3, 4.6], dmg: 34, acc: 1, coin: 30, up: 'launcher', cloth: 0x5b86a0, trim: 0x6ff0d8, s: 1.04, wind: .6 },
  breaker:  { name: 'Breaker', hp: 340, spd: 2.5, range: 13, burst: 14, gap: .075, cd: [1.6, 2.6], dmg: 4, acc: .42, coin: 60, up: 'heavy', cloth: 0x8a8390, trim: 0xff5a2a, s: 1.22, armor: .62, rush: 1, wind: .7 },
  drone:    { name: 'Drone', hp: 46, spd: 6, range: 17, burst: 4, gap: .12, cd: [1.4, 2.6], dmg: 4, acc: .45, coin: 22, fly: 1, s: 1, wind: .4 },
  warlord:  { name: 'Warlord', hp: 2300, spd: 2.7, range: 30, burst: 32, gap: .07, cd: [1.5, 2.4], dmg: 5, acc: .4, coin: 450, up: 'heavy', cloth: 0xb3282e, trim: 0xffd04a, s: 1.72, armor: .7, boss: 1, wind: .9 }
};
const rnd = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const V = new THREE.Vector3(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), E = new THREE.Euler(), ROOT = new THREE.Matrix4(), T = new THREE.Matrix4(), U = new THREE.Matrix4(), COL = new THREE.Color(), WHITE = new THREE.Color(0xffffff);
const M4 = new THREE.Matrix4();
const CL = 0xe8e2d6, VEST = 0x4a443f, BLK = 0x28242a, MET = 0x6a6c76, BOOT = 0x2d2524, SK = 0xa87a58;

function geos() {
  const o = {};
  const torso = k => {
    k.b(.4, .34, .25, 0, .36, 0, CL, 0, 0, 0, .07).b(.33, .22, .22, 0, .12, 0, CL, 0, 0, 0, .06);
    k.b(.38, .36, .3, 0, .31, .005, VEST, 0, 0, 0, .05).b(.3, .3, .16, 0, .33, -.2, 0x5b5148, 0, 0, 0, .05).b(.36, .07, .27, 0, .02, 0, BLK, 0, 0, 0, .02);
    for (const x of [-.11, 0, .11]) k.b(.09, .13, .06, x, .2, .17, 0x625a50, 0, 0, 0, .012); k.b(.12, .08, .04, .09, .43, .165, 0x625a50, 0, 0, 0, .01);
    k.c(.012, .006, .3, -.13, .62, -.2, BLK, 5, Math.PI / 2); k.c(.07, .075, .1, 0, .55, 0, SK, 8, Math.PI / 2); for (const x of [-1, 1]) k.b(.13, .12, .19, x * .235, .47, 0, VEST, 0, 0, x * -.25, .04);
  };
  const arms = (k, rh, lh, re = [-.36, .19, .06], le = [.28, .19, .26]) => {
    k.limb([-.24, .46, 0], re, .075, .062, CL).limb(re, rh, .06, .045, CL).limb([.24, .46, 0], le, .075, .062, CL).limb(le, lh, .06, .045, CL);
    k.b(.085, .1, .1, ...rh, BLK, 0, 0, 0, .025).b(.09, .085, .11, ...lh, BLK, 0, 0, 0, .025);
  };
  let k = new Kit(); torso(k); arms(k, [-.1, .31, .24], [-.02, .35, .55]);
  k.b(.055, .085, .42, -.08, .4, .36, BLK).c(.014, .014, .34, -.08, .41, .72, MET, 6).b(.04, .16, .06, -.08, .28, .42, BLK, .2).b(.045, .09, .2, -.08, .38, .08, BLK).b(.03, .04, .1, -.08, .47, .34, MET); o.rifle = k.geo();
  k = new Kit(); torso(k); arms(k, [-.1, .32, .24], [-.03, .35, .6]);
  k.b(.05, .08, .5, -.08, .4, .38, 0x4a5236).c(.013, .013, .7, -.08, .42, .95, BLK, 6).b(.05, .11, .24, -.08, .37, .06, 0x4a5236).c(.028, .028, .26, -.08, .5, .36, BLK, 8).b(.04, .04, .08, -.08, .42, 1.28, BLK); o.sniper = k.geo();
  k = new Kit(); torso(k); arms(k, [-.12, .3, .24], [-.03, .33, .5]);
  k.c(.055, .055, .4, -.09, .4, .5, 0x4b5450, 10).c(.1, .1, .14, -.09, .37, .32, BLK, 10).b(.05, .09, .22, -.09, .37, .1, BLK).c(.062, .062, .03, -.09, .4, .7, MET, 10); for (const x of [-.13, 0, .13]) k.c(.03, .03, .1, x, .47, .15, 0x6ff0d8, 8); o.launcher = k.geo();
  k = new Kit(); torso(k); arms(k, [-.22, .1, .2], [-.02, .16, .5], [-.42, .16, -.04], [.34, .14, .24]);
  k.b(.5, .42, .1, 0, .34, .19, MET, 0, 0, 0, .03).b(.38, .14, .11, 0, .06, .16, MET, 0, 0, 0, .03).b(.42, .46, .26, 0, .36, -.26, 0x514a4c, 0, 0, 0, .04); for (const x of [-1, 1]) k.b(.2, .1, .3, x * .32, .54, 0, MET, 0, 0, x * -.35, .03).b(.18, .1, .28, x * .36, .45, 0, MET, 0, 0, x * -.35, .03);
  k.b(.15, .17, .28, -.14, .1, .4, BLK).b(.12, .16, .16, .02, .02, .34, 0x6a5a36); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; k.c(.014, .014, .52, -.14 + Math.cos(a) * .05, .11 + Math.sin(a) * .05, .78, MET, 5); } k.c(.075, .075, .03, -.14, .11, .92, BLK, 10).c(.075, .075, .03, -.14, .11, .62, BLK, 10); o.heavy = k.geo();
  // Head: helmet, balaclava and goggles frame
  k = new Kit(); const hs = new THREE.SphereGeometry(.128, 12, 8); hs.scale(.92, 1.12, 1); k.add(hs, 0, .13, .01, BLK); const he = new THREE.SphereGeometry(.163, 14, 8, 0, 6.284, 0, 1.62); he.scale(.98, .96, 1.1); k.add(he, 0, .16, -.008, CL).b(.24, .025, .1, 0, .165, .13, CL, .15).b(.25, .065, .05, 0, .135, .115, VEST, 0, 0, 0, .02).b(.06, .1, .09, -.155, .11, 0, VEST, 0, 0, 0, .02).b(.06, .1, .09, .155, .11, 0, VEST, 0, 0, 0, .02).b(.12, .07, .06, 0, .055, .105, VEST, 0, 0, 0, .025).b(.05, .04, .06, 0, .285, .08, MET); o.head = k.geo();
  k = new Kit(); k.b(.19, .042, .02, 0, .138, .142, 0xffffff, 0, 0, 0, .009).b(.045, .045, .012, .11, .45, .2, 0xffffff).b(.02, .16, .012, -.0, .36, -.29, 0xffffff); o.eyesHead = new Kit().b(.19, .042, .02, 0, .138, .142, 0xffffff, 0, 0, 0, .009).geo();
  k = new Kit(); k.b(.17, .16, .2, 0, -.05, 0, CL, 0, 0, 0, .05).limb([0, -.02, 0], [0, -.44, .01], .095, .07, CL).b(.05, .14, .13, 0, -.18, 0, VEST, 0, 0, 0, .015); o.thigh = k.geo();
  k = new Kit(); k.limb([0, .01, 0], [0, -.34, -.01], .073, .055, CL).b(.12, .13, .06, 0, -.02, .06, VEST, 0, 0, 0, .025).b(.115, .17, .14, 0, -.32, -.005, BOOT, 0, 0, 0, .03).b(.11, .09, .27, 0, -.425, .05, BOOT, 0, 0, 0, .03); o.shin = k.geo();
  k = new Kit(); k.b(.42, .14, .5, 0, 0, 0, 0xd8d2c8, 0, 0, 0, .05).b(.24, .1, .3, 0, .1, -.02, BLK, 0, 0, 0, .04).c(.02, .02, .3, 0, -.12, .22, BLK, 6).b(.12, .1, .16, 0, -.12, .06, MET); for (const a of [-1, 1]) for (const b of [-1, 1]) k.limb([a * .15, .02, b * .18], [a * .46, .06, b * .42], .024, .02, BLK, 6).c(.05, .05, .09, a * .46, .08, b * .42, MET, 8, Math.PI / 2); o.drone = k.geo();
  k = new Kit(); for (const a of [-1, 1]) for (const b of [-1, 1]) { k.b(.46, .008, .035, a * .46, .14, b * .42, 0x9a9aa4, 0, a * b * .6); k.b(.035, .008, .46, a * .46, .14, b * .42, 0x9a9aa4, 0, a * b * .6); } o.rotor = k.geo();
  o.droneEye = new Kit().b(.16, .06, .02, 0, .01, .255, 0xffffff).b(.03, .03, .05, .46, .13, -.42, 0xffffff).geo();
  return o;
}

export class Squad {
  constructor(main, world, fx, renderer) {
    const scene = this.studio = new THREE.Scene(); // soldiers are posed here, then photographed into sprites
    this.w = world; this.fx = fx; this.list = []; this.cap = 44; const g = geos(), std = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .78, metalness: .06, envMapIntensity: 1.1 }), lit = new THREE.MeshBasicMaterial({ vertexColors: true });
    const I = (geo, m, n) => { const o = new THREE.InstancedMesh(geo, m, n); o.frustumCulled = false; o.castShadow = m === std; o.receiveShadow = m === std; o.setColorAt(0, WHITE); o.count = 0; scene.add(o); return o; };
    this.m = { rifle: I(g.rifle, std, 44), sniper: I(g.sniper, std, 14), launcher: I(g.launcher, std, 14), heavy: I(g.heavy, std, 14), head: I(g.head, std, 44), eyes: I(g.eyesHead, lit, 44), thigh: I(g.thigh, std, 88), shin: I(g.shin, std, 88), drone: I(g.drone, std, 14), rotor: I(g.rotor, std, 14), deye: I(g.droneEye, lit, 14) };
    const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(14 * 6), 3)); this.lasers = new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0xff2a20, transparent: true, opacity: .85, blending: THREE.AdditiveBlending })); this.lasers.frustumCulled = false; main.add(this.lasers);
    const bg = new THREE.PlaneGeometry(1.5, 1.5); bg.rotateX(-Math.PI / 2); this.blob = new THREE.InstancedMesh(bg, new THREE.MeshBasicMaterial({ map: world.M.poolTex, color: 0x000000, transparent: true, opacity: .5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6 }), 44); this.blob.frustumCulled = false; this.blob.renderOrder = 3; main.add(this.blob);
    this.spots = []; for (const r of [-36, 0, 36]) for (const s of [-1, 1]) this.spots.push([r, s * 54], [s * 54, r], [r, s * 20], [s * 20, r]); this.spots.push([-18, 18], [-22, 18], [18, -28], [-30, -30], [30, 30], [36, -36], [-36, 36], [36, 36], [-36, -36]);
    this.bake(main, renderer);
  }
  alive() { let n = 0; for (const e of this.list) if (!e.dead) n++; return n; }
  spawn(type, wave, pl, at) {
    const t = TYPES[type]; let best = null, bs = -1e9;
    if (!at) for (const [x, z] of this.spots) { const d = Math.hypot(x - pl.x, z - pl.z); if (d < 17) continue; const c = this.w.cell(x, z); if (this.w.dist[c] > 1e8) continue; let v = -Math.abs(d - 34) + rnd(0, 26); if (d < 45 && this.w.clear(x, 1.5, z, pl.x, pl.y + 1.5, pl.z)) v -= 40; if (v > bs) { bs = v; best = [x, z]; } }
    const [x, z] = at || best || [0, 54]; const k = t.boss ? 1 + (wave / 5 - 1) * .55 : 1 + .085 * (wave - 1);
    const e = { type, t, x: x + rnd(-2, 2), z: z + rnd(-2, 2), y: t.fly ? 7 : 0, yaw: 0, hp: t.hp * k, max: t.hp * k, walk: rnd(0, 6), spd: t.spd * rnd(.9, 1.12), los: false, lt: rnd(0, .3), cd: rnd(.6, 1.8), burst: 0, bt: 0, wind: 0, str: Math.random() < .5 ? 1 : -1, st: 0, dead: 0, flash: 0, mv: 0, pitch: 0, lean: 0, seen: 0, vx: 0, vz: 0, rk: 4, hop: 0 };
    const h = this.w.h[this.w.cell(e.x, e.z)]; if (!t.fly) { if (h > 4.5 || h === undefined) { e.x = x; e.z = z; } e.y = this.w.h[this.w.cell(e.x, e.z)] || 0; if (e.y > 4.5) e.y = 0; }
    this.list.push(e); return e;
  }
  update(dt, P, ctx) {
    const W = this.w, D = W.dist, H = W.h, N = 120; let shooting = 0; for (const e of this.list) if (!e.dead && (e.burst > 0 || e.wind > 0)) shooting++;
    const tokens = Math.min(8, 2 + ctx.wave * .45); this.near = 0;
    for (let i = this.list.length - 1; i >= 0; i--) {
      const e = this.list[i], t = e.t; e.flash = Math.max(0, e.flash - dt * 7);
      if (e.dead) { e.dead += dt; if (t.fly) { e.vy = (e.vy || 0) - 12 * dt; e.y += e.vy * dt; e.yaw += dt * 9; if (e.y < W.floor(e.x, e.z, e.y + .5) + .2) { this.fx.boom(e.x, e.y, e.z, 1.6); ctx.boom(e.x, e.z, .5); this.list.splice(i, 1); } continue; } e.x += e.vx * dt; e.z += e.vz * dt; e.vx *= Math.exp(-5 * dt); e.vz *= Math.exp(-5 * dt); if (e.dead > 5) e.y -= dt * .5; if (e.dead > 7) this.list.splice(i, 1); continue; }
      const dx = P.x - e.x, dz = P.z - e.z, d = Math.hypot(dx, dz) || .01, ey = e.y + (t.fly ? 0 : 1.5 * t.s); if (d < 30) this.near++;
      if ((e.lt -= dt) <= 0) { e.lt = .22; e.los = d < 75 && W.clear(e.x, ey, e.z, P.x, P.y + P.eye - .1, P.z); if (e.los) e.seen = 2; }
      e.seen -= dt;
      let mx = 0, mz = 0, sp = e.spd; const engaged = e.los && d < t.range, busy = e.wind > 0 || e.burst > 0;
      if (!engaged) {
        const c = W.cell(e.x, e.z); let b = c < 0 ? 1e9 : D[c] - .5, bi = -1; const ci = Math.floor(e.x + 60), cj = Math.floor(e.z + 60);
        for (let q = -1; q <= 1; q++) for (let p = -1; p <= 1; p++) { const a = ci + p, f = cj + q; if (a < 0 || f < 0 || a >= N || f >= N || (!p && !q)) continue; const n = f * N + a; if (p && q && (Math.abs(H[cj * N + a] - H[n]) > .6 || Math.abs(H[f * N + ci] - H[n]) > .6)) continue; if (D[n] < b) { b = D[n]; bi = n; } }
        if (bi >= 0) { mx = (bi % N) - 59.5 - e.x; mz = ((bi / N) | 0) - 59.5 - e.z; } else { mx = dx; mz = dz; }
      } else {
        if ((e.st -= dt) <= 0) { e.st = rnd(.9, 2.6); e.str = Math.random() < .5 ? -1 : 1; if (Math.random() < .25) e.str = 0; }
        mx = -dz / d * e.str; mz = dx / d * e.str; const want = t.rush ? 3.5 : t.range * .5; if (d > want * 1.25) { mx += dx / d * .8; mz += dz / d * .8; } else if (d < want * .55) { mx -= dx / d; mz -= dz / d; }
        sp *= busy ? (t.rush ? .5 : .22) : .62;
      }
      const ml = Math.hypot(mx, mz); if (ml > .01) { mx /= ml; mz /= ml; } else sp = 0;
      for (const o of this.list) if (o !== e && !o.dead) { const ax = e.x - o.x, az = e.z - o.z, q = ax * ax + az * az, r = .62 * (t.s + o.t.s); if (q < r * r && q > 1e-5) { const l = Math.sqrt(q), f = (r - l) / r * 1.6; mx += ax / l * f; mz += az / l * f; sp = Math.max(sp, 1.4); } }
      const vx = mx * sp, vz = mz * sp; let moved = 0;
      if (t.fly) {
        const k = Math.min(1, dt * 2.4); e.vx += (vx - e.vx) * k; e.vz += (vz - e.vz) * k; const nx = e.x + e.vx * dt, nz = e.z + e.vz * dt; const h = p => H[p] ?? 99; if (h(W.cell(nx, e.z)) < 5) e.x = nx; else e.vx *= -.5; if (h(W.cell(e.x, nz)) < 5) e.z = nz; else e.vz *= -.5;
        const ty = Math.max(P.y + 3.2, (H[W.cell(e.x, e.z)] || 0) + 2.6) + Math.sin(e.walk * 1.6) * .5; e.y += clamp(ty - e.y, -3, 3) * dt * 1.6; e.walk += dt * 1.8;
      } else {
        const go = (nx, nz) => { const c = W.cell(nx, nz); if (c < 0) return; const up = H[c] - e.y; if (up > 1.75) return; const k = up > .6 ? .35 : 1; if (up > .6) e.y += dt * 3.2; moved += Math.abs(nx - e.x) + Math.abs(nz - e.z); e.x += (nx - e.x) * k; e.z += (nz - e.z) * k; };
        go(e.x + vx * dt, e.z); go(e.x, e.z + vz * dt); const h = H[W.cell(e.x, e.z)] || 0; if (h > e.y) e.y = Math.min(h, e.y + dt * 5); else e.y = Math.max(h, e.y - dt * 7); if (e.y > 6) e.y = 0;
      }
      const v = moved / dt; e.mv += (Math.min(1.25, v / 3.6) - e.mv) * Math.min(1, dt * 9); e.walk += t.fly ? 0 : v * dt * 2.35 / t.s;
      const face = e.seen > 0 ? Math.atan2(dx, dz) : Math.atan2(mx, mz); let da = ((face - e.yaw + Math.PI) % 6.2832 + 6.2832) % 6.2832 - Math.PI; e.yaw += da * Math.min(1, dt * 8);
      e.pitch += ((e.seen > 0 ? Math.atan2(P.y + 1.2 - ey, d) : 0) - e.pitch) * Math.min(1, dt * 8);
      // Firing: only a few may shoot at once, and every volley is telegraphed by a raise of the weapon
      const pan = ctx.pan(e.x, e.z), near = clamp(1.25 - d / 48, .16, 1);
      if (e.wind > 0) { e.wind -= dt; if (t.up === 'sniper' && e.wind < .35 && !e.bp) { e.bp = 1; play('beep', pan, near); } if (e.wind <= 0) { if (e.los || t.boss) { e.burst = Math.round(t.burst * rnd(.7, 1.2)) || 1; e.bt = 0; } else e.cd = .4; } }
      else if (e.burst > 0) {
        if ((e.bt -= dt) <= 0) {
          e.bt = t.gap; e.burst--; const fx = Math.sin(e.yaw), fz = Math.cos(e.yaw), mxp = e.x + fx * .9 * t.s - fz * .1, mzp = e.z + fz * .9 * t.s + fx * .1, my = t.fly ? e.y - .1 : e.y + (t.up === 'heavy' ? 1.08 : 1.34) * t.s;
          if (t.up === 'launcher') { ctx.lob(mxp, my, mzp, d); shot('rpg', pan, near * .5); }
          else {
            const see = W.clear(mxp, my, mzp, P.x, P.y + P.eye - .2, P.z), acc = t.acc * clamp(1.25 - d / 55, .25, 1) * (P.fast ? .55 : 1) * (P.crouch ? .75 : 1) * ctx.aim, hit = see && Math.random() < acc; const o = hit ? .12 : 1.1; let tx = P.x + rnd(-o, o), ty = P.y + P.eye - .3 + rnd(-o, o) * .6, tz = P.z + rnd(-o, o);
            if (!hit) { let rx = tx - mxp, ry = ty - my, rz = tz - mzp; const l = Math.hypot(rx, ry, rz); rx /= l; ry /= l; rz /= l; const r = W.ray(mxp, my, mzp, rx, ry, rz, 80); const q = r ? r.t : 80; tx = mxp + rx * q; ty = my + ry * q; tz = mzp + rz * q; if (r) this.fx.impact(tx, ty, tz, r.nx, r.ny, r.nz); if (see) play('whiz', pan); }
            this.fx.tracer(mxp, my, mzp, tx, ty, tz, t.fly ? 0x7ff0e0 : t.up === 'sniper' ? 0xff5a4a : 0xffb060, t.up === 'sniper' ? .05 : .026, t.up === 'sniper' ? .16 : .09); this.fx.hot.emit(mxp, my, mzp, fx, 0, fz, .06, .5 * t.s, .15, t.fly ? 0x7ff0e0 : 0xffb050, 1);
            shot(t.fly ? 'laser' : t.up === 'sniper' ? 'sniper' : 'enemy', pan, near); if (hit) ctx.hurt(t.dmg * ctx.dmg, e.x, e.z);
          }
          if (e.burst <= 0) { e.cd = rnd(...t.cd); if (t.boss && (e.rk -= 1) <= 2) { e.rk = 4; ctx.salvo(e); } }
        }
      } else if ((e.cd -= dt) <= 0 && e.los && d < t.range * 1.15) { if (shooting < tokens || t.boss) { e.wind = t.wind || .38; e.bp = 0; shooting++; if (Math.random() < .12) play('radio', pan, near); } else e.cd = rnd(.2, .6); }
      if (d < 1.7 * t.s && Math.abs(P.y - e.y) < 1.6 && !t.fly) { if ((e.hop -= dt) <= 0) { e.hop = 1.1; ctx.hurt((t.boss ? 26 : t.armor ? 16 : 9) * ctx.dmg, e.x, e.z); play('grunt', pan); } } else e.hop = Math.max(e.hop - dt, .25);
    }
  }
  // Ray against the living: returns hits sorted by distance
  cast(ox, oy, oz, dx, dy, dz, max, pad = 0) {
    const hits = []; const sph = (x, y, z, r) => { const ax = x - ox, ay = y - oy, az = z - oz, b = ax * dx + ay * dy + az * dz; if (b < 0) return -1; const c = ax * ax + ay * ay + az * az - b * b; return c > r * r ? -1 : b - Math.sqrt(r * r - c); };
    for (const e of this.list) {
      if (e.dead) continue; const s = e.t.s; let t = -1, part = 'body';
      if (e.t.fly) t = sph(e.x, e.y, e.z, .5 + pad); else {
        const f = .1 * e.mv + .05; t = sph(e.x + Math.sin(e.yaw) * f * s, e.y + 1.66 * s, e.z + Math.cos(e.yaw) * f * s, .2 * s + pad * .6); if (t >= 0) part = 'head'; else for (const [h, r] of [[1.26, .33], [.95, .3], [.6, .27], [.25, .24]]) { const q = sph(e.x, e.y + h * s, e.z, r * s + pad); if (q >= 0 && (t < 0 || q < t)) t = q; }
      }
      if (t >= 0 && t < max) hits.push({ e, t, part });
    }
    return hits.sort((a, b) => a.t - b.t);
  }
  kill(e, dx, dz, force = 3) { e.dead = .001; e.vx = dx * force; e.vz = dz * force; const c = Math.cos(e.yaw), s = Math.sin(e.yaw); e.fallF = dx * s + dz * c > -.1 ? 1 : -1; e.side = rnd(-.5, .5); }
  pose() {
    const n = { rifle: 0, sniper: 0, launcher: 0, heavy: 0, head: 0, eyes: 0, thigh: 0, shin: 0, drone: 0, rotor: 0, deye: 0 }, M = this.m, put = (k, m, c) => { const i = n[k]++; if (i >= M[k].instanceMatrix.count) return; M[k].setMatrixAt(i, m); M[k].setColorAt(i, c); };
    const loc = (x, y, z, rx, ry = 0, rz = 0) => T.compose(V.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), S.set(1, 1, 1)), A = new THREE.Color(), B = new THREE.Color();
    for (const e of this.list) {
      const t = e.t, s = t.s; A.set(t.cloth || 0xd6cfc4).lerp(WHITE, e.flash * .8); if (e.flash > .01) A.multiplyScalar(1 + e.flash * 2.2); B.setRGB(1, 0, 1);
      if (t.fly) { ROOT.compose(V.set(e.x, e.y, e.z), Q.setFromEuler(E.set(e.dead ? e.dead * 5 : clamp(Math.hypot(e.vx, e.vz) * .05, 0, .35), e.yaw, 0, 'YXZ')), S.setScalar(1.15)); E.order = 'XYZ'; put('drone', ROOT, A); put('deye', ROOT, B); put('rotor', ROOT, WHITE); continue; }
      const fall = e.dead ? Math.min(1, e.dead / .5) : 0, fe = fall * fall * (3 - 2 * fall), a = Math.sin(e.walk), mv = e.dead ? 0 : e.mv;
      ROOT.compose(V.set(e.x, e.y + fe * .14 * s, e.z), Q.setFromEuler(E.set(fe * 1.5 * (e.fallF || 1), e.yaw + fe * (e.side || 0), 0, 'YXZ')), S.setScalar(s)); E.order = 'XYZ';
      const bob = Math.abs(Math.cos(e.walk)) * .05 * mv, hy = .92 - bob - (e.wind > 0 ? .04 : 0), lean = .08 + mv * .16;
      U.multiplyMatrices(ROOT, loc(0, hy, 0, lean - (e.dead ? 0 : e.pitch * .8) + fe * .2, a * .07 * mv + (e.dead ? fe * .4 : 0), a * .03 * mv)); put(t.up, U, A);
      const h = new THREE.Matrix4().multiplyMatrices(U, loc(0, .585, .015, -lean * .7 + fe * .35, 0, fe * .3)); put('head', h, A); put('eyes', h, B);
      for (const q of [-1, 1]) { const w = a * q, up = -w * .72 * mv + (e.dead ? q * fe * .28 : -.12 * (1 - mv) * q), kn = Math.max(0, Math.cos(e.walk) * q) * 1.15 * mv + .12 + (e.dead ? fe * .3 : 0); const th = new THREE.Matrix4().multiplyMatrices(ROOT, loc(q * .105, hy - .02, 0, up, 0, q * (.05 + fe * .12))); put('thigh', th, A); put('shin', th.multiply(loc(0, -.43, .005, kn)), A); }
    }
    for (const k in n) { M[k].count = Math.min(n[k], M[k].instanceMatrix.count); M[k].instanceMatrix.needsUpdate = true; M[k].instanceColor.needsUpdate = true; }
  }

  // Photograph every pose from 8 sides into one sprite sheet, then ink an outline around each.
  bake(main, renderer) {
    const CW = 96, CH = 80, COLS = 20, order = Object.keys(TYPES), cells = []; this.base = {};
    order.forEach(k => { this.base[k] = cells.length; const fly = TYPES[k].fly; for (let f = 0; f < (fly ? 1 : 5); f++) for (let d = 0; d < 8; d++) cells.push([k, f, d]); if (!fly) for (let f = 0; f < 3; f++) cells.push([k, 5 + f, 1]); });
    const ROWS = Math.ceil(cells.length / COLS), w = CW * COLS, h = CH * ROWS, rt = new THREE.WebGLRenderTarget(w, h), cam = new THREE.OrthographicCamera(-1.32, 1.32, 1.1, -1.1, .1, 20), st = this.studio;
    const sun = new THREE.DirectionalLight(0xffe6c8, 5), rim = new THREE.DirectionalLight(0xff9a70, 2.2); st.add(sun, rim, new THREE.HemisphereLight(0xcfd4ff, 0x8a6a70, 3.4)); const oc = renderer.getClearColor(new THREE.Color()), oa = renderer.getClearAlpha(), auto = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false;
    renderer.setRenderTarget(rt); renderer.setClearColor(0, 0); renderer.clear(); renderer.autoClear = false; rt.scissorTest = true;
    cells.forEach(([k, f, d], i) => {
      const t = TYPES[k], dead = f > 4 ? [.14, .27, .6][f - 5] : 0, a = d * Math.PI / 4; this.list = [{ type: k, t: { ...t, s: 1 }, x: 0, y: t.fly ? .9 : 0, z: 0, yaw: 0, walk: f < 4 ? f * Math.PI / 2 : 0, mv: f < 4 && !t.fly ? 1 : 0, flash: 0, wind: 0, pitch: 0, dead, fallF: -1, side: .3, vx: 0, vz: 0 }]; this.pose();
      cam.position.set(Math.sin(a) * 6, 1.45, Math.cos(a) * 6); cam.lookAt(0, .95, 0); sun.position.set(Math.sin(a - .8) * 5, 6, Math.cos(a - .8) * 5); rim.position.set(Math.sin(a + 2.4) * 5, 2, Math.cos(a + 2.4) * 5);
      const x = (i % COLS) * CW, y = Math.floor(i / COLS) * CH; rt.viewport.set(x, y, CW, CH); rt.scissor.set(x, y, CW, CH); renderer.setRenderTarget(rt); renderer.render(st, cam);
    });
    const px = new Uint8Array(w * h * 4); renderer.readRenderTargetPixels(rt, 0, 0, w, h, px); renderer.setRenderTarget(null); renderer.autoClear = true; renderer.setClearColor(oc, oa); renderer.shadowMap.autoUpdate = auto; rt.dispose(); this.list = [];
    // Linear light to screen values; magenta marks the glowing visor, stored as half alpha
    const curve = new Uint8Array(256); for (let i = 0; i < 256; i++) curve[i] = Math.min(255, 255 * Math.pow(i / 255, 1 / 2.2)); const out = new Uint8Array(px.length);
    for (let i = 0; i < px.length; i += 4) { if (px[i + 3] < 100) continue; if (px[i] > 200 && px[i + 1] < 90 && px[i + 2] > 200) { out[i] = out[i + 1] = out[i + 2] = 255; out[i + 3] = 128; continue; } for (let c = 0; c < 3; c++) out[i + c] = curve[px[i + c]]; out[i + 3] = 255; }
    snap(out); const W4 = w * 4; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4; if (out[i + 3] || px[i + 3] >= 100) continue; const cx = x % CW, cy = y % CH; if ((cx > 0 && px[i - 1] >= 100) || (cx < CW - 1 && px[i + 7] >= 100) || (cy > 0 && px[i - W4 + 3] >= 100) || (cy < CH - 1 && px[i + W4 + 3] >= 100)) { out[i] = 28; out[i + 1] = 18; out[i + 2] = 28; out[i + 3] = 255; } }
    const tex = new THREE.DataTexture(out, w, h); tex.colorSpace = THREE.SRGBColorSpace; tex.magFilter = tex.minFilter = THREE.NearestFilter; tex.needsUpdate = true; this.sheet = { out, w, h };
    const q = new THREE.PlaneGeometry(2.64, 2.2); q.translate(0, .95, 0); const g = new THREE.InstancedBufferGeometry(); g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv); const A = (n, s) => { const b = new THREE.InstancedBufferAttribute(new Float32Array(n * s), s); b.setUsage(THREE.DynamicDrawUsage); return b; }; g.setAttribute('at', A(44, 4)); g.setAttribute('cell', A(44, 2)); g.setAttribute('eye', A(44, 4));
    this.su = { map: { value: tex }, light: { value: new THREE.Color(1, 1, 1) }, fogC: { value: main.fog.color }, fogD: { value: .01 }, grid: { value: new THREE.Vector2(1 / COLS, 1 / ROWS) } };
    this.sp = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: this.su, side: THREE.DoubleSide,
      vertexShader: 'attribute vec4 at,eye;attribute vec2 cell;uniform vec2 grid;varying vec2 v;varying vec4 e;varying float d;void main(){v=(cell+uv)*grid;e=eye;vec2 to=normalize(cameraPosition.xz-at.xz);vec3 p=at.xyz+(vec3(to.y,0.,-to.x)*position.x+vec3(0.,position.y,0.))*at.w;vec4 m=viewMatrix*vec4(p,1.);d=-m.z;gl_Position=projectionMatrix*m;}',
      fragmentShader: 'uniform sampler2D map;uniform vec3 light,fogC;uniform float fogD;varying vec2 v;varying vec4 e;varying float d;void main(){vec4 c=texture2D(map,v);if(c.a<.25)discard;vec3 o=c.rgb*light;if(c.a<.75)o=e.rgb*1.6;else o=mix(o,vec3(1.),e.a);float f=1.-exp(-fogD*fogD*d*d);gl_FragColor=vec4(mix(o,fogC,f*.8),1.);}' })); this.sp.frustumCulled = false; main.add(this.sp); this.cols = COLS;
  }
  draw(P, cam) {
    const g = this.sp.geometry.attributes, c = this.w.cur, C = new THREE.Color(); this.su.light.value.copy(c.sun).multiplyScalar(c.sunI * .16).add(C.copy(c.hemi).multiplyScalar(c.hemiI * .3)).addScalar(.42); this.su.fogD.value = c.fogD; let n = 0, bi = 0, li = 0; const lp = this.lasers.geometry.attributes.position;
    for (const e of this.list) {
      if (n >= 44) break; const t = e.t, a = Math.atan2(cam.x - e.x, cam.z - e.z) - e.yaw, d = ((Math.round(a / (Math.PI / 4)) % 8) + 8) % 8; let i = this.base[e.type];
      if (t.fly) i += d; else if (e.dead) i += 40 + (e.dead < .16 ? 0 : e.dead < .32 ? 1 : 2); else i += (e.wind > 0 || e.burst > 0 || e.mv < .15 ? 4 : Math.floor(((e.walk % 6.2832) + 6.2832 + .785) / 1.5708) % 4) * 8 + d;
      g.at.setXYZW(n, e.x, e.y - (t.fly ? .95 : 0), e.z, t.s); g.cell.setXY(n, i % this.cols, Math.floor(i / this.cols)); C.set(e.wind > 0 ? 0xff2010 : t.trim || 0x7ff0e0); if (e.dead) C.multiplyScalar(.1); g.eye.setXYZW(n++, C.r, C.g, C.b, e.flash > .5 ? .6 : 0);
      if (!e.dead) { M4.makeScale(t.s, 1, t.s).setPosition(e.x, (t.fly ? this.w.floor(e.x, e.z, e.y) : e.y) + .03, e.z); this.blob.setMatrixAt(bi++, M4); }
      if (t.up === 'sniper' && e.wind > 0 && li < 14) { lp.setXYZ(li * 2, e.x, e.y + 1.36, e.z); lp.setXYZ(li * 2 + 1, P.x, P.y + P.eye - .25, P.z); li++; }
    }
    this.sp.geometry.instanceCount = n; for (const k of ['at', 'cell', 'eye']) g[k].needsUpdate = true; this.blob.count = bi; this.blob.instanceMatrix.needsUpdate = true; this.lasers.geometry.setDrawRange(0, li * 2); lp.needsUpdate = true;
  }
}
