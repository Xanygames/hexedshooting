// Beyond the district in the realistic look: a mountain ring, pine forest, snow in the air and drifting fog.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { layer } from './look.js';

const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v; };
const ridge = (x, y) => { let a = .5, s = 0, w = 1; for (let i = 0; i < 6; i++) { const n = 1 - Math.abs(noise(x, y) * 2 - 1); s += n * n * a * w; w = Math.min(1, n * 1.4); x = x * 2.07 + 5.1; y = y * 2.07 + 1.7; a *= .5; } return s; };
const ss = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
export function height(x, z) { const r = Math.hypot(x, z), hill = ss(66, 130, r) * (6 + 16 * noise(x * .02 + 3, z * .02)), peak = ss(125, 270, r) * (18 + 150 * ridge(x * .0075 + 2.3, z * .0075 + 7.1)); return hill + peak + (r > 62 ? noise(x * .3, z * .3) * 1.2 : 0) - .3; }

// One needle branch with snow on its upper side, drawn once
function branchTex() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d'); g.lineCap = 'round'; g.strokeStyle = '#3a2a20'; g.lineWidth = 4; g.beginPath(); g.moveTo(0, 60); g.quadraticCurveTo(130, 56, 250, 74); g.stroke();
  const twig = (x, y, a, l, w) => { g.strokeStyle = '#33261e'; g.lineWidth = 1.6; const ex = x + Math.cos(a) * l, ey = y + Math.sin(a) * l; g.beginPath(); g.moveTo(x, y); g.lineTo(ex, ey); g.stroke(); for (let i = 0; i < l * 1.5; i++) { const t = i / (l * 1.5), px = x + (ex - x) * t, py = y + (ey - y) * t; for (const s of [-1, 1]) { const b = a + s * (.75 + Math.random() * .5), n = w * (1 - t * .5) * (.7 + Math.random() * .5), k = 34 + Math.random() * 44; g.strokeStyle = `rgb(${k * .55 | 0},${k | 0},${k * .62 | 0})`; g.lineWidth = 1.5; g.beginPath(); g.moveTo(px, py); g.lineTo(px + Math.cos(b) * n, py + Math.sin(b) * n); g.stroke(); } } };
  for (let i = 0; i < 13; i++) { const t = i / 13, x = 14 + t * 226, y = 60 + t * t * 13, l = 50 * (1 - t * .72); twig(x, y, .5, l, 11); twig(x, y, -.5, l * .9, 11); }
  for (let i = 0; i < 1500; i++) { const t = Math.random(), s = Math.random() < .5 ? 1 : -1, o = Math.pow(Math.random(), 1.4) * 44 * (1 - t * .75), x = 6 + t * 226 + o * .85, y = 60 + t * t * 13 + s * o * .5 + (Math.random() - .5) * 5, k = 205 + Math.random() * 45 | 0, l = 2 + Math.random() * 5, b = s * .5 + (Math.random() - .5) * 1.1; if (Math.sin(x * .19 + s * 2) + Math.sin(y * .31 + x * .07) < -.55) continue; g.strokeStyle = `rgba(${k - 14},${k - 5},${k},.8)`; g.lineWidth = 1 + Math.random() * 1.6; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(b) * l, y + Math.sin(b) * l); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
// Unit pine: drooping branch cards in tiers around a trunk
function pine(tiers, per, seed) {
  const cards = [], rnd = i => hash(i, seed);
  for (let t = 0; t < tiers; t++) { const k = t / (tiers - 1), y = .16 + k * .78, l = (1 - k) * .27 + .035; for (let i = 0; i < per; i++) { const a = (i + rnd(t) + (t % 2) * .5) / per * 6.283, q = l * (.85 + rnd(t * 9 + i) * .3), g = new THREE.PlaneGeometry(q, q * .62, 2, 1); g.rotateX(-1.25 + (i % 2 ? .5 : 0)); g.translate(q / 2, 0, 0); g.rotateZ(-.42 - (1 - k) * .16); g.rotateY(a); g.translate(0, y, 0); cards.push(g); } }
  const g = mergeGeometries(cards), p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < p.count; i++) { const v = new THREE.Vector3(p.getX(i), .1, p.getZ(i)).normalize(); n.setXYZ(i, v.x * .75, .66, v.z * .75); } return g;
}
export function buildWilds(W) {
  // Rings get wider with distance; the inner edge tucks under the last blocks
  const A = 168, B = 46, pos = [], ix = []; for (let j = 0; j <= B; j++) { const r = 61 + Math.pow(j / B, 1.7) * 330; for (let i = 0; i <= A; i++) { const a = i / A * 6.28318, x = Math.sin(a) * r, z = Math.cos(a) * r; pos.push(x, j ? height(x, z) : -.4, z); if (i < A && j < B) { const q = j * (A + 1) + i; ix.push(q, q + A + 1, q + 1, q + 1, q + A + 1, q + A + 2); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix); g.computeVertexNormals(); g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(pos.length).fill(1), 3));
  const m = new THREE.Mesh(g, layer(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95 }), { detail: 'rock', scale: .035, snow: 1.35, bump: .7, base: 1.7 })); m.matrixAutoUpdate = false; m.frustumCulled = false; W.scene.add(m);
  // Forest on the lower slopes, plus the plaza's own trees
  const near = [], far = [], rnd = (() => { let s = 5; return () => hash(++s, 9.3); })(); for (let i = 0; i < 5000 && far.length < 620; i++) { const a = rnd() * 6.283, r = 68 + Math.pow(rnd(), .8) * 100, x = Math.sin(a) * r, z = Math.cos(a) * r, y = height(x, z); if (noise(x * .05, z * .05) < .3 || Math.abs(height(x + 2, z) - y) > 2.6) continue; far.push([x, y - .3, z, 8 + rnd() * 9]); }
  for (const p of W.pines || []) near.push(p);
  const leaf = new THREE.MeshStandardMaterial({ map: branchTex(), alphaTest: .42, side: THREE.DoubleSide, roughness: .95 }), bark = new THREE.MeshStandardMaterial({ color: 0x4a3a30, roughness: 1 });
  leaf.onBeforeCompile = function (s) { THREE.Material.prototype.onBeforeCompile.call(this, s); s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;'); };
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), P = new THREE.Vector3(), S = new THREE.Vector3(), out = [m];
  const grove = (list, geo, shadow) => { const t = new THREE.CylinderGeometry(.004, .02, 1, 6); t.translate(0, .5, 0); for (const [g, mat] of [[geo, leaf], [t, bark]]) { const o = new THREE.InstancedMesh(g, mat, list.length); list.forEach(([x, y, z, h], i) => { M.compose(P.set(x, y, z), Q.setFromAxisAngle(Y, x * 7.3), S.set(h * (.9 + (i % 5) * .06), h, h)); o.setMatrixAt(i, M); }); o.castShadow = shadow; o.receiveShadow = shadow; o.frustumCulled = false; W.scene.add(o); out.push(o); } };
  grove(near, pine(13, 7, 1), true); grove(far, pine(7, 5, 2), false); return out;
}
export function buildSnow(scene) {
  const n = 1500, p = new Float32Array(n * 3), e = new Float32Array(n); for (let i = 0; i < n; i++) { p.set([Math.random() * 30, Math.random() * 14, Math.random() * 30], i * 3); e[i] = i / n; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('e', new THREE.BufferAttribute(e, 1)); const u = { t: { value: 0 }, c: { value: new THREE.Vector3() }, a: { value: 0 } };
  const m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: u,
    vertexShader: 'uniform float t,a;uniform vec3 c;attribute float e;varying float k;void main(){vec3 p=position;float w=.5+a*3.;p.y=mod(p.y-t*(.7+a*1.4+fract(e*17.)*.5)-c.y,14.)-6.+c.y;p.x+=t*w+sin(t*.9+e*90.)*.4;p.z+=t*w*.35+cos(t*.7+e*60.)*.4;p.xz=mod(p.xz-c.xz,30.)-15.+c.xz;vec4 m=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;gl_PointSize=e>a?0.:clamp(22./max(.6,-m.z),1.2,9.);k=(e>a?0.:1.)*smoothstep(.5,1.6,-m.z)*smoothstep(16.,9.,-m.z);}',
    fragmentShader: 'varying float k;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(vec3(.95,.96,1.),k*.8*smoothstep(.5,.15,d));}' }));
  m.frustumCulled = false; m.renderOrder = 4; scene.add(m);
  return { tick(t, c, a) { u.t.value = t; u.c.value.copy(c); u.a.value = a; } };
}
