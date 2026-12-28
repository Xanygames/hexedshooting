// Particles, tracers, bullet marks, shells and explosions. Everything is pooled.
import * as THREE from 'three';
import { REAL } from './look.js';
const rnd = (a, b) => a + Math.random() * (b - a);
const V = new THREE.Vector3(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), M4 = new THREE.Matrix4(), Z = new THREE.Vector3(0, 0, 1), COL = new THREE.Color();

// Blocky 8 by 8 particle: a chunky disc for smoke, a square for fire and sparks
function puff(soft) {
  if (REAL) { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), blob = (x, y, r, a) => { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(255,255,255,${a})`); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); }; if (soft) for (let i = 0; i < 16; i++) { const a = i * 2.4, r = Math.sqrt(i / 16) * 15; blob(32 + Math.cos(a) * r, 32 + Math.sin(a) * r, 15, .3); } else { blob(32, 32, 32, .7); blob(32, 32, 14, 1); } return new THREE.CanvasTexture(c); }
  const c = document.createElement('canvas'); c.width = c.height = 8; const g = c.getContext('2d'); g.fillStyle = '#fff';
  if (soft) { g.fillRect(2, 0, 4, 8); g.fillRect(0, 2, 8, 4); g.fillRect(1, 1, 6, 6); } else { g.fillRect(2, 1, 4, 6); g.fillRect(1, 2, 6, 4); }
  const t = new THREE.CanvasTexture(c); t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; return t;
}
class Parts {
  constructor(scene, n, add) {
    this.n = n; this.i = 0; this.p = new Float32Array(n * 3); this.c = new Float32Array(n * 4); this.s = new Float32Array(n);
    this.d = Array.from({ length: n }, () => ({ life: 0 }));
    const g = this.g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); g.setAttribute('col', new THREE.BufferAttribute(this.c, 4)); g.setAttribute('size', new THREE.BufferAttribute(this.s, 1));
    this.u = { map: { value: puff(!add) }, h: { value: 500 } };
    this.m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: this.u,
      vertexShader: 'attribute vec4 col;attribute float size;varying vec4 c;uniform float h;void main(){c=col;vec4 m=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;gl_PointSize=size<=0.?0.:min(size*h/max(.1,-m.z),420.);}',
      fragmentShader: 'uniform sampler2D map;varying vec4 c;void main(){gl_FragColor=c*texture2D(map,gl_PointCoord);\n#include <colorspace_fragment>\n}' }));
    this.m.frustumCulled = false; this.m.renderOrder = add ? 6 : 5; scene.add(this.m);
  }
  emit(x, y, z, vx, vy, vz, life, s0, s1, color, a = 1, grav = 0, drag = 1) {
    const o = this.d[this.i]; COL.set(color); Object.assign(o, { x, y, z, vx, vy, vz, life, max: life, s0, s1, r: COL.r, g: COL.g, b: COL.b, a, grav, drag }); this.i = (this.i + 1) % this.n;
  }
  update(dt) {
    for (let i = 0; i < this.n; i++) {
      const o = this.d[i]; if (o.life <= 0) { this.s[i] = 0; continue; }
      o.life -= dt; const k = Math.max(0, o.life / o.max), f = Math.exp(-o.drag * dt); o.vx *= f; o.vz *= f; o.vy = o.vy * f - o.grav * dt; o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt;
      if (o.y < .03 && o.grav > 0) { o.y = .03; o.vy *= -.35; }
      this.p[i * 3] = o.x; this.p[i * 3 + 1] = o.y; this.p[i * 3 + 2] = o.z; this.c[i * 4] = o.r; this.c[i * 4 + 1] = o.g; this.c[i * 4 + 2] = o.b; this.c[i * 4 + 3] = o.a * (REAL ? Math.min(1, k * 1.8) : k > .45 ? 1 : k > .2 ? .7 : .35); this.s[i] = o.life > 0 ? o.s1 + (o.s0 - o.s1) * k : 0;
    }
    for (const k in this.g.attributes) this.g.attributes[k].needsUpdate = true;
  }
}

export class FX {
  constructor(scene) {
    this.scene = scene; this.hot = new Parts(scene, 700, true); this.dust = new Parts(scene, 420, false); this.shake = 0;
    const zero = new THREE.Matrix4().makeScale(0, 0, 0);
    const inst = (g, m, n) => { const o = new THREE.InstancedMesh(g, m, n); o.frustumCulled = false; for (let i = 0; i < n; i++) o.setMatrixAt(i, zero); scene.add(o); return o; };
    const tg = new THREE.BoxGeometry(1, 1, 1); this.zero = zero;
    this.tr = inst(tg, new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), 48); this.trd = Array.from({ length: 48 }, () => ({ t: 0 })); this.ti = 0;
    for (let i = 0; i < 48; i++) this.tr.setColorAt(i, COL.set(0xffffff));
    const dc = document.createElement('canvas'); dc.width = dc.height = 64; const g = dc.getContext('2d'); let r = g.createRadialGradient(32, 32, 2, 32, 32, 30); r.addColorStop(0, 'rgba(12,8,8,1)'); r.addColorStop(.28, 'rgba(18,12,12,.95)'); r.addColorStop(.4, 'rgba(120,108,100,.55)'); r.addColorStop(1, 'rgba(60,50,48,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64);
    this.dec = inst(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(dc), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 }), 140); this.di = 0;
    this.sh = inst(new THREE.CylinderGeometry(...REAL ? [.0035, .0045, .019, 14] : [.009, .009, .034, 6]), new THREE.MeshStandardMaterial({ color: 0xe5b04a, metalness: .8, roughness: .3 }), 36); this.shd = Array.from({ length: 36 }, () => ({ t: 0 })); this.si = 0;
    this.light = new THREE.PointLight(0xffb060, 0, 16, 1.6); scene.add(this.light); this.li = 0; this.ld = 14;
    this.rings = Array.from({ length: 4 }, () => { const m = new THREE.Mesh(new THREE.RingGeometry(.8, 1, REAL ? 40 : 8), new THREE.MeshBasicMaterial({ color: 0xffb36a, transparent: true, opacity: 0, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.visible = false; m.t = 0; scene.add(m); return m; }); this.ri = 0;
  }
  flash(x, y, z, color, power, decay = 16) { this.light.position.set(x, y, z); this.light.color.set(color); this.li = power; this.ld = decay; }
  tracer(ax, ay, az, bx, by, bz, color = 0xffcf80, w = .018, life = .07) { Object.assign(this.trd[this.ti], { ax, ay, az, bx, by, bz, w, t: life, max: life }); this.tr.setColorAt(this.ti, COL.set(color)); this.tr.instanceColor.needsUpdate = true; this.ti = (this.ti + 1) % 48; }
  mark(x, y, z, nx, ny, nz, s = .13) { Q.setFromUnitVectors(Z, V.set(nx, ny, nz)); M4.compose(V.set(x + nx * .012, y + ny * .012, z + nz * .012), Q, S.set(s, s, s)); this.dec.setMatrixAt(this.di, M4); this.dec.instanceMatrix.needsUpdate = true; this.di = (this.di + 1) % 140; }
  impact(x, y, z, nx, ny, nz) {
    for (let i = 0; i < 6; i++) this.hot.emit(x, y, z, nx * 3 + rnd(-2.4, 2.4), ny * 3 + rnd(-1, 3), nz * 3 + rnd(-2.4, 2.4), rnd(.12, .35), .05, .01, 0xffc060, 1, 9);
    for (let i = 0; i < 3; i++) this.dust.emit(x, y, z, nx * rnd(.5, 1.6) + rnd(-.3, .3), ny + rnd(.1, .7), nz * rnd(.5, 1.6) + rnd(-.3, .3), rnd(.4, .8), .12, .6, REAL ? 0xdfe6ee : 0xb3a08f, .4, -.2, 2);
    this.mark(x, y, z, nx, ny, nz);
  }
  hit(x, y, z, dx, dz, big) { for (let i = 0; i < (big ? 16 : 7); i++) this.dust.emit(x, y, z, dx * rnd(.5, 3) + rnd(-1.6, 1.6), rnd(-.4, 2.6), dz * rnd(.5, 3) + rnd(-1.6, 1.6), rnd(.25, .55), rnd(.05, .13), .02, 0x9b1420, .95, 9); this.dust.emit(x, y, z, dx, .3, dz, .3, .12, .5, 0xb02a30, .5, 0, 3); }
  spark(x, y, z, color, n = 12, v = 4) { for (let i = 0; i < n; i++) this.hot.emit(x, y, z, rnd(-v, v), rnd(-v * .3, v), rnd(-v, v), rnd(.2, .6), .09, .01, color, 1, 7); }
  shell(p, right) { const o = this.shd[this.si]; Object.assign(o, { x: p.x, y: p.y, z: p.z, vx: right.x * rnd(1.4, 2.4), vy: rnd(1.6, 2.6), vz: right.z * rnd(1.4, 2.4), a: rnd(0, 6), t: 1.6 }); this.si = (this.si + 1) % 36; }
  boom(x, y, z, r = 5, color = 0xff8a30) {
    for (let i = 0; i < 26; i++) { const a = rnd(0, 6.28), v = rnd(1, r * 1.9); this.hot.emit(x, y + .3, z, Math.cos(a) * v, rnd(0, r * 1.3), Math.sin(a) * v, rnd(.25, .6), r * .38, r * .1, i % 3 ? color : 0xffe09a, .8, 0, 4.5); }
    for (let i = 0; i < 26; i++) this.hot.emit(x, y + .3, z, rnd(-r, r) * 2.4, rnd(2, r * 2.6), rnd(-r, r) * 2.4, rnd(.5, 1.2), .11, .02, 0xffc060, 1, 14, .8);
    for (let i = 0; i < 16; i++) { const a = rnd(0, 6.28), v = rnd(.5, r * .7); this.dust.emit(x, y + .4, z, Math.cos(a) * v, rnd(.6, 3), Math.sin(a) * v, rnd(1, 2.2), r * .22, r * .62, i % 2 ? 0x3b3034 : 0x57474a, .62, -.5, 1.6); } if (REAL) for (let i = 0; i < 26; i++) { const a = rnd(0, 6.28), v = rnd(.5, r * .9); this.dust.emit(x, y + .2, z, Math.cos(a) * v, rnd(1.5, r * 1.5), Math.sin(a) * v, rnd(.7, 1.6), rnd(.1, .3), rnd(.3, r * .3), i % 3 ? 0xe4eaf2 : 0x4a4240, .7, 6, .7); }
    const m = this.rings[this.ri++ % 4]; m.position.set(x, y + .12, z); m.t = .45; m.r = r * 1.25; m.material.color.set(color); m.visible = true;
    this.mark(x, y + .01, z, 0, 1, 0, r * .75); this.flash(x, y + 1.4, z, color, 260, 7);
  }
  update(dt, camH) {
    this.hot.u.h.value = this.dust.u.h.value = camH; this.hot.update(dt); this.dust.update(dt);
    this.li *= Math.exp(-this.ld * dt); this.light.intensity = this.li * (REAL ? .45 : 1);
    this.trd.forEach((o, i) => { if (o.t <= 0) return; o.t -= dt; if (o.t <= 0) { this.tr.setMatrixAt(i, this.zero); } else { const k = o.t / o.max, dx = o.bx - o.ax, dy = o.by - o.ay, dz = o.bz - o.az, l = Math.hypot(dx, dy, dz) || .01, s = 1 - k; V.set(dx / l, dy / l, dz / l); Q.setFromUnitVectors(Z, V); const a = s * .7, b = Math.min(1, a + .5), m = (a + b) / 2; M4.compose(V.set(o.ax + dx * m, o.ay + dy * m, o.az + dz * m), Q, S.set(o.w * k, o.w * k, l * (b - a))); this.tr.setMatrixAt(i, M4); } this.tr.instanceMatrix.needsUpdate = true; });
    this.shd.forEach((o, i) => { if (o.t <= 0) return; o.t -= dt; o.vy -= 11 * dt; o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; o.a += 14 * dt; if (o.y < .03) { o.y = .03; o.vy *= -.4; o.vx *= .5; o.vz *= .5; } Q.setFromEuler(new THREE.Euler(o.a, o.a * .7, 0)); M4.compose(V.set(o.x, o.y, o.z), Q, S.setScalar(o.t > 0 ? 1 : 0)); this.sh.setMatrixAt(i, M4); this.sh.instanceMatrix.needsUpdate = true; });
    for (const m of this.rings) if (m.visible) { m.t -= dt; const k = 1 - m.t / .45; m.scale.setScalar(.3 + m.r * k); m.material.opacity = (1 - k) * .8; if (m.t <= 0) m.visible = false; }
  }
}
