// Weapons, attachments and perks: balance numbers and the first-person models.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { REAL, wrap } from './look.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// dmg per pellet, rpm, mag/reserve, spread hip/ads (radians), kick, reload s, zoom = ADS field-of-view factor
// slot p = primary, s = secondary, m = melee. fits = attachment slots the weapon accepts
const ALL = ['optic', 'muzzle', 'mag', 'under', 'ammo'];
export const GUNS = [
  { id: 'carbine', slot: 'p', name: 'V-17 Carbine', kind: 'Assault rifle', dmg: 27, rpm: 640, mag: 30, res: 120, auto: true, hip: .022, ads: .0045, kick: .95, reload: 1.9, zoom: .72, range: 90, price: 0, snd: 'rifle', fits: ALL },
  { id: 'smg', slot: 'p', name: 'S-12 Wraith', kind: 'Fast SMG', dmg: 19, rpm: 960, mag: 36, res: 180, auto: true, hip: .03, ads: .011, kick: .55, reload: 1.55, zoom: .8, range: 50, price: 500, snd: 'smg', fits: ALL },
  { id: 'shotgun', slot: 'p', name: 'SG-8 Breacher', kind: 'Pump shotgun', dmg: 17, pellets: 9, rpm: 78, mag: 6, res: 30, auto: false, hip: .062, ads: .043, kick: 3.4, reload: 2.3, zoom: .85, range: 32, price: 800, snd: 'shotgun', fits: ['optic', 'muzzle', 'mag', 'under', 'ammo'] },
  { id: 'ak', slot: 'p', name: 'K-47 Harimau', kind: 'Heavy rifle', dmg: 38, rpm: 540, mag: 30, res: 120, auto: true, hip: .03, ads: .007, kick: 1.5, reload: 2.2, zoom: .74, range: 95, price: 1000, snd: 'lmg', fits: ALL },
  { id: 'viper', slot: 'p', name: 'VX-90 Viper', kind: 'Bullpup SMG', dmg: 21, rpm: 880, mag: 50, res: 200, auto: true, hip: .026, ads: .01, kick: .5, reload: 2.1, zoom: .78, range: 55, price: 1100, snd: 'smg', fits: ALL },
  { id: 'sniper', slot: 'p', name: 'SR-4 Watchman', kind: 'Bolt sniper', dmg: 230, rpm: 46, mag: 5, res: 25, auto: false, hip: .06, ads: .0002, kick: 4.2, reload: 2.6, zoom: .24, range: 160, pierce: 4, price: 1200, snd: 'sniper', fits: ['muzzle', 'mag', 'ammo'] },
  { id: 'falcon', slot: 'p', name: 'BR-3 Falcon', kind: 'Marksman rifle', dmg: 78, rpm: 260, mag: 15, res: 75, auto: false, hip: .034, ads: .0018, kick: 2, reload: 2, zoom: .5, range: 130, pierce: 1, price: 1500, snd: 'rifle', fits: ALL },
  { id: 'lmg', slot: 'p', name: 'LM-60 Bastion', kind: 'Machine gun', dmg: 31, rpm: 720, mag: 60, res: 180, auto: true, hip: .034, ads: .011, kick: .85, reload: 3.3, zoom: .76, range: 100, slow: .86, price: 1800, snd: 'lmg', fits: ALL },
  { id: 'storm', slot: 'p', name: 'AS-12 Storm', kind: 'Auto shotgun', dmg: 13, pellets: 8, rpm: 260, mag: 16, res: 64, auto: true, hip: .07, ads: .052, kick: 2, reload: 2.7, zoom: .85, range: 28, slow: .94, price: 2200, snd: 'shotgun', fits: ALL },
  { id: 'rpg', slot: 'p', name: 'RPG Hex Launcher', kind: 'Rocket launcher', dmg: 420, splash: 6.5, rpm: 50, mag: 1, res: 5, auto: false, hip: .008, ads: .002, kick: 5, reload: 2.4, zoom: .78, range: 160, slow: .88, price: 2500, snd: 'rpg', fits: [] },
  { id: 'thumper', slot: 'p', name: 'GL-6 Thumper', kind: 'Grenade launcher', dmg: 190, splash: 4.6, lob: true, rpm: 130, mag: 6, res: 18, auto: false, hip: .014, ads: .006, kick: 2.6, reload: 3, zoom: .82, range: 60, slow: .92, price: 2800, snd: 'rpg', fits: ['mag'] },
  { id: 'titan', slot: 'p', name: 'SR-50 Titan', kind: 'Anti-armor sniper', dmg: 460, rpm: 70, mag: 7, res: 28, auto: false, hip: .08, ads: .0002, kick: 5, reload: 3, zoom: .2, range: 200, pierce: 8, ap: true, slow: .88, price: 3200, snd: 'sniper', fits: ['muzzle', 'mag', 'ammo'] },
  { id: 'beam', slot: 'p', name: 'HX-1 Hexbeam', kind: 'Energy rifle', dmg: 44, rpm: 480, mag: 40, res: 160, auto: true, hip: .012, ads: .001, kick: .3, reload: 2.2, zoom: .7, range: 140, pierce: 1, price: 3600, snd: 'laser', color: 0x6ff0d8, fits: ['optic', 'mag', 'under'] },
  { id: 'hydra', slot: 'p', name: 'MG-X Hydra', kind: 'Minigun', dmg: 27, rpm: 1300, mag: 150, res: 450, auto: true, hip: .042, ads: .026, kick: .5, reload: 4.2, zoom: .88, range: 85, slow: .74, spin: .55, price: 4500, snd: 'lmg', fits: ['ammo'] },
  { id: 'pistol', slot: 's', name: 'P-9 Sidearm', kind: 'Pistol', dmg: 34, rpm: 380, mag: 12, res: Infinity, auto: false, hip: .016, ads: .004, kick: 1.1, reload: 1.25, zoom: .82, range: 60, price: 0, snd: 'pistol', fits: ALL },
  { id: 'hornet', slot: 's', name: 'M-10 Hornet', kind: 'Machine pistol', dmg: 16, rpm: 1050, mag: 24, res: 144, auto: true, hip: .036, ads: .016, kick: .7, reload: 1.4, zoom: .85, range: 38, price: 450, snd: 'smg', fits: ALL },
  { id: 'stubby', slot: 's', name: 'SO-2 Stubby', kind: 'Sawed-off', dmg: 20, pellets: 11, rpm: 200, mag: 2, res: 24, auto: false, hip: .095, ads: .08, kick: 4, reload: 1.7, zoom: .9, range: 20, price: 700, snd: 'shotgun', fits: ['ammo'] },
  { id: 'magnum', slot: 's', name: 'R-6 Magnum', kind: 'Revolver', dmg: 105, rpm: 170, mag: 6, res: 42, auto: false, hip: .024, ads: .003, kick: 3, reload: 2.1, zoom: .78, range: 85, pierce: 1, price: 900, snd: 'sniper', fits: ['optic', 'muzzle', 'under', 'ammo'] },
  { id: 'knife', slot: 'm', name: 'Combat Knife', kind: 'Knife', melee: 2.3, dmg: 95, rpm: 125, reach: 1, kick: 0, zoom: 1, price: 0, fits: [] },
  { id: 'parang', slot: 'm', name: 'Parang', kind: 'Heavy blade', melee: 2.7, dmg: 175, rpm: 88, reach: 2, kick: 0, zoom: 1, price: 600, fits: [] },
  { id: 'katana', slot: 'm', name: 'Neon Katana', kind: 'Long blade', melee: 3.4, dmg: 210, rpm: 115, reach: 3, kick: 0, zoom: 1, price: 2000, fits: [] }
];
export const SLOTS = { optic: 'Optic', muzzle: 'Barrel', mag: 'Magazine', under: 'Under barrel', ammo: 'Ammo' };
// Bought once, usable on every weapon that accepts the slot
export const ATTACH = [
  { id: 'holo', slot: 'optic', name: 'Holo Sight', text: 'Aims 35% faster', price: 250 }, { id: 'x4', slot: 'optic', name: '4x Scope', text: 'Zoom in, +20% range', price: 600 },
  { id: 'supp', slot: 'muzzle', name: 'Suppressor', text: '25% less recoil, a miss keeps sniper targets calm', price: 500 }, { id: 'comp', slot: 'muzzle', name: 'Compensator', text: '40% less recoil', price: 450 }, { id: 'long', slot: 'muzzle', name: 'Long Barrel', text: '+12% damage, +25% range', price: 700 },
  { id: 'ext', slot: 'mag', name: 'Extended Mag', text: '+40% magazine', price: 500 }, { id: 'fast', slot: 'mag', name: 'Fast Mag', text: '30% faster reload', price: 450 },
  { id: 'grip', slot: 'under', name: 'Foregrip', text: '30% tighter spray', price: 350 }, { id: 'laser', slot: 'under', name: 'Laser', text: '45% better hip fire', price: 350 },
  { id: 'ap', slot: 'ammo', name: 'Armor Piercing', text: 'Ignores armor, passes through one more enemy', price: 800 }, { id: 'burn', slot: 'ammo', name: 'Fire Rounds', text: 'Sets enemies on fire', price: 900 }
];
export function gunStats(g, lv = 0, fit = {}) {
  const f = k => Object.values(fit).includes(k), up = 1 + .16 * lv; if (g.melee) return { dmg: g.dmg * up, mag: 1, reload: 1, range: g.melee, kick: 0, hip: 0, ads: 0, aim: 1 };
  return { dmg: g.dmg * up * (f('long') ? 1.12 : 1), mag: g.mag === 1 ? 1 + (lv >= 3 ? 1 : 0) : Math.round(g.mag * (1 + .1 * lv) * (f('ext') ? 1.4 : 1)), reload: g.reload * (1 - .05 * lv) * (f('fast') ? .7 : 1), range: g.range * (f('long') ? 1.25 : 1) * (f('x4') ? 1.2 : 1), kick: g.kick * (f('supp') ? .75 : f('comp') ? .6 : 1), hip: g.hip * (f('grip') ? .7 : f('laser') ? .55 : 1), ads: g.ads * (f('grip') ? .7 : 1), bloom: f('grip') ? .7 : 1, aim: f('holo') ? 1.35 : 1, pierce: (g.pierce || 0) + (f('ap') ? 1 : 0), ap: g.ap || f('ap'), burn: f('burn') };
}
export const upCost = (g, lv) => Math.round((250 + g.price * .22) * (lv + 1) / 10) * 10;

const DARK = REAL ? 0x2c2c30 : 0x24242b, STEEL = 0x5e626c, LIGHT = 0x8f949d, TAN = 0xb4925f, OLIVE = 0x5d6546, WOOD = 0x8a4f2a, RED = 0xe0512c, GLOVE = REAL ? 0x39322c : 0x2f2a2c, SLEEVE = REAL ? 0x4a5044 : 0x5c6a52, SKINL = 0x8a6d4e;
export const vmMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: REAL ? .55 : .42, metalness: REAL ? .35 : .55, envMapIntensity: 1.25 });
const cloth = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9, metalness: 0 }); wrap(vmMat, { scale: 1.9, bump: .0012, sat: .5 }); wrap(cloth, { detail: 'cloth', scale: 5.5, bump: .0022, wear: 0, base: 1.75 });

const glow = new THREE.MeshBasicMaterial({ vertexColors: true });

export function paint(g, color) {
  g = g.index ? g.toNonIndexed() : g;
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal'].includes(k)) g.deleteAttribute(k);
  g.clearGroups();
  const c = new THREE.Color(color), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g;
}
// Cloth creases: rings that wander around the limb
export function fold(g, l, r) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), e = Math.abs(y) > l * .49 ? 0 : 1, k = 1 + e * (.055 * Math.sin(y / l * 19 + Math.sin(a * 2) * 1.6) + .035 * Math.sin(y / l * 41 + a * 3)); p.setX(i, x * k); p.setZ(i, z * k); } g.computeVertexNormals(); }
class Kit {
  constructor() { this.a = []; }
  b(w, h, l, x, y, z, c, rx = 0, ry = 0, rz = 0, r = .006) { const g = new RoundedBoxGeometry(w, h, l, Kit.fine, Math.min(r * (REAL ? .8 : 1), w / 2.2, h / 2.2, l / 2.2)); return this.add(g, x, y, z, c, rx, ry, rz); }
  c(r0, r1, l, x, y, z, c, n = 12, rx = 0, ry = 0) { const g = new THREE.CylinderGeometry(r0, r1, l, REAL && n > 4 && Kit.fine > 1 ? n * 2 : n); g.rotateX(-Math.PI / 2); return this.add(g, x, y, z, c, rx, ry); }
  add(g, x, y, z, c, rx = 0, ry = 0, rz = 0) { if (rx || ry || rz) g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz))); g.translate(x, y, z); this.a.push(paint(g, c)); return this; }
  // Cylinder running from point a to point b
  limb(a, b, ra, rb, c, n = 10) { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), g = new THREE.CylinderGeometry(rb, ra, d.length(), REAL && Kit.fine > 1 ? n * 2 : n, REAL ? Kit.fine > 1 ? 7 : 3 : 1); if (REAL) fold(g, d.length(), ra); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); g.translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2); this.a.push(paint(g, c)); return this; }
  mesh(m) { return new THREE.Mesh(mergeGeometries(this.a), m); }
  geo() { return mergeGeometries(this.a); }
}
Kit.fine = REAL ? 3 : 1; export { Kit };

function hand(k, x, y, z, side, grip) {
  // grip: 'pistol' wraps a vertical handle, 'under' cups a fore-end from below
  if (grip === 'pistol') {
    k.b(.045, .085, .06, x + side * .026, y, z + .012, GLOVE, -.2, 0, 0, .018);
    for (let i = 0; i < 3; i++) k.b(.062, .02, .03, x, y + .018 - i * .022, z - .03, GLOVE, -.15, 0, 0, .009);
    k.b(.018, .018, .055, x + side * .026, y + .045, z - .038, GLOVE, 0, 0, 0, .008);
  } else {
    k.b(.075, .034, .088, x, y - .02, z, GLOVE, 0, 0, side * -.12, .015);
    for (let i = 0; i < 4; i++) k.b(.02, .05, .02, x + side * -.04, y + .008, z + .032 - i * .022, GLOVE, 0, 0, side * .25, .008);
    k.b(.02, .045, .024, x + side * .04, y + .006, z + .025, GLOVE, 0, 0, side * -.3, .008);
  }
  const ex = x + side * .24, ey = y - .36, ez = z + .54;
  k.limb([x + side * .012, y - .012, z + .035], [x + side * .05, y - .07, z + .115], .031, .038, SKINL).limb([x + side * .035, y - .045, z + .08], [ex, ey, ez], .046, .064, SLEEVE);
  k.limb([x + side * .035, y - .045, z + .078], [x + side * .045, y - .058, z + .1], .05, .05, 0x3c4637);
}

export function buildGuns() {
  const out = {};
  const make = (id, fn) => {
    const body = new Kit(), mag = new Kit(), slide = new Kit(), arms = new Kit(), left = new Kit(), lit = new Kit(), optic = new Kit(), o = { sight: .06, muzzle: [0, .03, -.6], left: [0, 0, -.25], eject: [.03, .03, -.02], pos: [.15, -.155, -.36], adsZ: -.24 };
    fn({ body, mag, slide, arms, lit, optic, o });
    hand(arms, 0, -.055, .035, 1, 'pistol'); if (!o.solo) hand(left, ...o.left, -1, o.lgrip || 'under');
    const g = new THREE.Group(), add = (k, m, n) => { if (!k.a.length) return null; const e = k.mesh(m); e.frustumCulled = false; g.add(e); o[n] = e; return e; };
    add(body, id === 'x' ? cloth : wrap(new THREE.MeshStandardMaterial().copy(vmMat), { scale: 1.9, bump: .0012, sat: .5 }), 'bodyM'); add(mag, vmMat, 'magM'); add(slide, vmMat, 'slideM'); add(arms, cloth, 'armM'); add(left, cloth, 'leftM'); add(lit, glow, 'litM'); add(optic, vmMat, 'opticM'); if (o.blade) Object.assign(o.bodyM.material, { metalness: .2, roughness: .45, envMapIntensity: .5 });
    o.group = g; o.muzzle = new THREE.Vector3(...o.muzzle); o.eject = new THREE.Vector3(...o.eject); g.visible = false; out[id] = o;
  };
  const grip = (k, c = DARK) => k.b(.032, .1, .044, 0, -.058, .035, c, -.28);
  const guard = k => k.b(.012, .006, .06, 0, -.034, -.022, DARK).b(.012, .03, .006, 0, -.02, -.052, DARK).b(.006, .022, .007, 0, -.02, -.015, LIGHT, .3);
  const rail = (k, y, z0, z1, c = DARK) => { k.b(.022, .008, z0 - z1, 0, y, (z0 + z1) / 2, c); for (let z = z1 + .01; z < z0; z += .018) k.b(.026, .006, .009, 0, y + .006, z, c, 0, 0, 0, .001); };
  const dot = (o, k, y, z) => { o.rail = [y, z]; o.sight = y; o.dot = true; k.b(.036, .012, .05, 0, y - .026, z, DARK); for (const s of [-1, 1]) k.b(.004, .044, .032, s * .021, y, z, DARK); k.b(.046, .005, .034, 0, y + .023, z, DARK).b(.046, .005, .034, 0, y - .021, z, DARK).b(.012, .014, .014, .029, y - .01, z, STEEL); };

  make('carbine', ({ body: b, mag, slide, lit, optic, o }) => {
    b.b(.046, .062, .23, 0, .012, -.045, TAN).b(.04, .04, .16, 0, -.008, -.05, DARK).b(.05, .056, .235, 0, .02, -.275, TAN);
    for (let i = 0; i < 5; i++) for (const s of [-1, 1]) b.b(.004, .016, .028, s * .0255, .022, -.19 - i * .042, DARK);
    grip(b); guard(b); rail(b, .05, .06, -.385);
    b.c(.0095, .0095, .2, 0, .022, -.48, STEEL).c(.016, .016, .062, 0, .022, -.585, DARK, 8); for (const z of [-.57, -.59]) b.b(.036, .006, .008, 0, .022, z, LIGHT);
    b.c(.014, .014, .1, 0, .012, .115, STEEL).b(.036, .085, .13, 0, -.008, .2, TAN).b(.04, .1, .018, 0, -.012, .27, DARK).b(.03, .02, .1, 0, .042, .18, DARK);
    b.b(.018, .02, .07, .034, .02, -.34, DARK); lit.c(.008, .008, .002, .034, .02, -.376, 0xfff0c0);
    if (REAL) { // screws, panel lines, vents, a laser box and a sling loop
      for (const s of [-1, 1]) { for (const [y, z] of [[.03, .05], [-.008, .05], [.03, -.14], [.036, -.18], [.036, -.37]]) b.add(new THREE.CylinderGeometry(.0036, .0036, .003, 10).rotateZ(Math.PI / 2), s * .0245, y, z, STEEL); b.b(.0016, .0016, .2, s * .0236, .026, -.05, DARK).b(.0016, .03, .0016, s * .0236, .012, .035, DARK).b(.0016, .03, .0016, s * .0236, .012, -.115, DARK).b(.003, .013, .052, s * .0232, .002, -.095, DARK, 0, 0, 0, .003); for (let i = 0; i < 6; i++) b.b(.004, .004, .022, s * .0255, .043, -.18 - i * .034, DARK); for (let i = 0; i < 7; i++) b.b(.036, .0026, .0026, 0, -.036 - i * .011, .0105 + i * .0031, 0x15151a); }
      b.b(.024, .026, .07, -.034, .03, -.33, DARK, 0, 0, 0, .005).c(.0052, .0052, .006, -.034, .03, -.367, RED, 10); b.add(new THREE.TorusGeometry(.011, .0024, 8, 16), -.026, -.004, .13, STEEL); for (let i = 0; i < 5; i++) { b.c(.0172, .0172, .003, 0, .022, -.562 - i * .01, i % 2 ? STEEL : DARK, 12); mag.b(.0295, .0025, .05, 0, -.055 - i * .022, -.092 - i * .005, 0x15151a, .16); }
      b.b(.02, .012, .05, 0, .038, .075, DARK).b(.012, .014, .02, .028, .03, .045, STEEL); }
    b.b(.004, .012, .04, -.0245, .012, -.02, RED); dot(o, optic, .092, -.03);
    mag.b(.028, .09, .055, 0, -.07, -.095, DARK, .12).b(.028, .07, .053, 0, -.14, -.11, DARK, .3).b(.032, .012, .06, 0, -.175, -.121, RED, .3);
    slide.b(.006, .016, .05, .024, .024, -.03, LIGHT).b(.022, .01, .014, .034, .032, .012, STEEL);
    o.sight = .092; o.muzzle = [0, .022, -.63]; o.left = [0, -.012, -.285]; o.dot = true;
  });
  make('pistol', ({ body: b, mag, slide, lit, o }) => {
    b.b(.027, .03, .16, 0, .002, -.05, DARK).b(.031, .105, .046, 0, -.056, .03, DARK, -.24); guard(b); b.b(.02, .018, .05, 0, -.018, -.1, STEEL);
    slide.b(.03, .032, .2, 0, .032, -.05, STEEL).b(.031, .012, .06, 0, .036, -.1, DARK).c(.0075, .0075, .02, 0, .032, -.155, DARK);
    for (let i = 0; i < 6; i++) slide.b(.032, .024, .003, 0, .032, .012 + i * .006, DARK, .2, 0, 0, .001);
    slide.b(.005, .01, .008, 0, .053, -.142, DARK); for (const s of [-1, 1]) slide.b(.006, .01, .008, s * .008, .053, .04, DARK);
    lit.b(.003, .003, .002, 0, .056, -.137, 0x9dffcf); for (const s of [-1, 1]) lit.b(.003, .003, .002, s * .008, .055, .045, 0x9dffcf);
    mag.b(.024, .1, .036, 0, -.06, .031, STEEL, -.24).b(.032, .012, .05, 0, -.114, .044, RED, -.24);
    o.rail = [.092, .0]; o.sight = .061; o.muzzle = [0, .032, -.18]; o.left = [-.012, -.062, .02]; o.pos = [.13, -.135, -.42]; o.adsZ = -.34; o.eject = [.02, .045, -.04];
  });
  make('smg', ({ body: b, mag, slide, lit, optic, o }) => {
    b.b(.044, .07, .27, 0, .01, -.07, DARK).b(.048, .03, .2, 0, .03, -.1, 0x57407a).b(.04, .05, .1, 0, .012, -.24, DARK); grip(b); guard(b); rail(b, .05, .05, -.2);
    b.c(.024, .024, .13, 0, .015, -.35, 0x303038, 14); for (let i = 0; i < 4; i++) b.c(.0255, .0255, .006, 0, .015, -.31 - i * .026, STEEL, 14);
    for (const s of [-1, 1]) b.b(.007, .011, .17, s * .02, .018, .14, STEEL); b.b(.05, .07, .014, 0, 0, .228, DARK);
    b.b(.026, .075, .03, 0, -.05, -.225, DARK, .1); dot(o, optic, .09, -.02); lit.b(.002, .008, .12, -.0245, .03, -.1, 0xb084ff);
    mag.b(.024, .17, .036, 0, -.105, -.1, STEEL, .05).b(.028, .012, .042, 0, -.192, -.104, 0x7d5cc0, .05); slide.b(.02, .012, .02, -.03, .04, -.15, LIGHT);
    o.sight = .09; o.muzzle = [0, .015, -.43]; o.left = [0, -.05, -.225]; o.lgrip = 'pistol'; o.dot = true;
  });
  make('shotgun', ({ body: b, mag, slide, arms, lit, o }) => {
    b.b(.046, .066, .21, 0, .008, -.04, STEEL).c(.0135, .0135, .5, 0, .03, -.39, DARK).c(.0145, .0145, .4, 0, -.002, -.34, DARK).b(.034, .05, .016, 0, .014, -.56, STEEL); grip(b, WOOD); guard(b);
    b.b(.04, .06, .16, 0, -.012, .13, WOOD, .1).b(.042, .1, .08, 0, -.032, .235, WOOD, .1).b(.044, .115, .018, 0, -.038, .283, DARK, .1);
    b.c(.0045, .0045, .012, 0, .05, -.62, 0xffc46b, 6, Math.PI / 2); for (let i = 0; i < 5; i++) { b.c(.0095, .0095, .05, -.032, .022 - .0, .035 - i * .024, RED, 8, Math.PI / 2); b.c(.01, .01, .012, -.032, -.0, .035 - i * .024, 0xd9a84a, 8, Math.PI / 2); }
    slide.b(.05, .048, .15, 0, -.004, -.3, WOOD, 0, 0, 0, .014); for (let i = 0; i < 6; i++) slide.b(.053, .05, .006, 0, -.004, -.25 - i * .02, 0x5c321a);
    o.rail = [.09, -.05]; o.sight = .056; o.muzzle = [0, .03, -.65]; o.left = [0, -.018, -.3]; o.pump = true;
  });
  make('sniper', ({ body: b, mag, slide, lit, o }) => {
    b.b(.05, .055, .36, 0, .004, -.1, OLIVE).b(.044, .04, .2, 0, .004, -.37, OLIVE); grip(b, OLIVE); guard(b); b.c(.012, .015, .52, 0, .03, -.62, DARK).b(.036, .032, .07, 0, .03, -.9, DARK);
    for (const z of [-.885, -.91]) b.b(.044, .012, .008, 0, .03, z, STEEL);
    b.b(.04, .075, .24, 0, -.016, .18, OLIVE).b(.036, .022, .14, 0, .036, .17, DARK).b(.042, .115, .02, 0, -.02, .31, DARK);
    b.c(.0165, .0165, .22, 0, .088, -.06, DARK, 16).c(.026, .019, .07, 0, .088, -.2, DARK, 16).c(.019, .023, .05, 0, .088, .07, DARK, 16).c(.012, .012, .05, 0, .112, -.06, STEEL, 10, Math.PI / 2); for (const z of [-.12, 0]) b.b(.03, .04, .02, 0, .056, z, STEEL);
    lit.c(.021, .021, .002, 0, .088, -.236, 0x7fd8ff, 16); for (const s of [-1, 1]) b.limb([s * .02, -.02, -.44], [s * .07, -.14, -.5], .006, .006, STEEL, 6);
    mag.b(.03, .07, .075, 0, -.05, -.12, DARK); slide.c(.0075, .0075, .06, .035, .03, .03, LIGHT, 8, 0, Math.PI / 2).b(.02, .02, .02, .066, .024, .03, DARK, 0, 0, 0, .009);
    o.sight = .088; o.muzzle = [0, .03, -.95]; o.left = [0, -.02, -.33]; o.scope = true;
  });
  make('lmg', ({ body: b, mag, slide, lit, optic, o }) => {
    b.b(.062, .085, .3, 0, .012, -.07, OLIVE).b(.058, .026, .22, 0, .066, -.07, DARK).b(.056, .056, .2, 0, .014, -.32, DARK); grip(b); guard(b); rail(b, .082, .02, -.17);
    b.c(.0125, .0125, .36, 0, .028, -.54, DARK); for (let i = 0; i < 7; i++) b.c(.02, .02, .008, 0, .028, -.44 - i * .025, STEEL); b.c(.018, .014, .05, 0, .028, -.73, STEEL);
    b.b(.045, .085, .2, 0, -.006, .18, OLIVE).b(.048, .11, .02, 0, -.012, .285, DARK); for (const s of [-1, 1]) b.limb([s * .02, 0, -.44], [s * .05, -.03, -.3], .006, .006, STEEL, 6); dot(o, optic, .126, -.07);
    mag.b(.1, .11, .12, -.02, -.09, -.12, OLIVE, 0, 0, 0, .014).b(.104, .016, .124, -.02, -.055, -.12, DARK); for (let i = 0; i < 6; i++) mag.c(.007, .007, .055, -.034 - Math.sin(i * .5) * .012, .04 - i * .018, -.11, 0xe0ac4c, 6);
    slide.b(.022, .014, .02, .04, .03, -.04, LIGHT); o.sight = .126; o.muzzle = [0, .028, -.77]; o.left = [0, -.018, -.33]; o.dot = true; o.pos = [.15, -.18, -.36];
  });
  make('rpg', ({ body: b, mag, lit, o }) => {
    b.c(.045, .045, .8, 0, .04, -.05, OLIVE, 16).c(.06, .045, .1, 0, .04, .38, OLIVE, 16).c(.051, .051, .2, 0, .04, -.08, WOOD, 16); for (const z of [-.42, -.2, .06]) b.c(.05, .05, .02, 0, .04, z, DARK, 16); grip(b); guard(b);
    b.b(.028, .09, .036, 0, -.05, -.23, WOOD, .1).b(.012, .06, .012, -.05, .1, -.2, DARK).b(.01, .035, .05, -.05, .125, -.2, STEEL);
    mag.c(.045, .02, .1, 0, .04, -.5, STEEL, 12).c(.002, .058, .17, 0, .04, -.62, RED, 12).c(.058, .045, .05, 0, .04, -.53, 0x9c3018, 12); lit.b(.003, .02, .02, -.044, .06, -.05, 0xff6a35);
    o.sight = .125; o.muzzle = [0, .04, -.55]; o.left = [0, -.055, -.23]; o.lgrip = 'pistol'; o.pos = [.17, -.17, -.34]; o.hideMag = true;
  });
  make('ak', ({ body: b, mag, slide, o }) => {
    b.b(.044, .066, .26, 0, .008, -.05, DARK).b(.04, .02, .2, 0, .048, -.06, STEEL).b(.05, .05, .2, 0, .006, -.28, WOOD, 0, 0, 0, .014).b(.036, .026, .19, 0, .046, -.28, WOOD).c(.01, .01, .24, 0, .012, -.48, DARK).c(.008, .008, .2, 0, .044, -.42, STEEL).b(.03, .06, .02, 0, .036, -.56, DARK).b(.006, .02, .006, 0, .076, -.56, LIGHT).c(.016, .014, .05, 0, .012, -.62, STEEL, 8); grip(b, WOOD); guard(b);
    b.b(.038, .06, .2, 0, -.018, .17, WOOD, .12).b(.042, .1, .06, 0, -.036, .27, WOOD, .1).b(.044, .11, .014, 0, -.04, .305, DARK, .1); b.b(.03, .016, .03, 0, .064, -.13, DARK);
    mag.b(.028, .08, .062, 0, -.06, -.1, 0x9a4a26, .15).b(.028, .07, .06, 0, -.122, -.122, 0x9a4a26, .42).b(.028, .05, .058, 0, -.168, -.152, 0x7c3a1e, .68); slide.b(.034, .012, .016, .03, .03, -.01, LIGHT); o.rail = [.104, -.05]; o.sight = .08; o.muzzle = [0, .012, -.65]; o.left = [0, -.018, -.28];
  });
  make('viper', ({ body: b, mag, slide, lit, optic, o }) => {
    b.b(.052, .09, .42, 0, -.004, .04, 0x4b5a4a, 0, 0, 0, .02).b(.046, .06, .12, 0, -.004, -.2, DARK).c(.012, .012, .12, 0, .012, -.3, STEEL).c(.018, .018, .04, 0, .012, -.35, DARK, 8).b(.03, .06, .05, 0, -.06, -.13, 0x4b5a4a, -.3).b(.05, .11, .02, 0, -.01, .255, DARK); grip(b, 0x4b5a4a); guard(b);
    mag.b(.044, .024, .3, 0, .054, .07, 0xc9a44a).b(.046, .026, .04, 0, .054, .2, DARK); dot(o, optic, .108, -.07); lit.b(.002, .01, .16, -.027, .0, .06, 0x99e65f); slide.b(.02, .012, .02, .03, .03, -.12, LIGHT); o.muzzle = [0, .012, -.37]; o.left = [0, -.045, -.2]; o.lgrip = 'pistol';
  });
  make('falcon', ({ body: b, mag, slide, optic, o }) => {
    b.b(.046, .062, .26, 0, .01, -.05, 0x47556b).b(.046, .05, .26, 0, .016, -.31, DARK).c(.011, .011, .3, 0, .022, -.57, STEEL).c(.018, .018, .07, 0, .022, -.74, DARK, 8).b(.038, .06, .16, 0, -.006, .16, 0x47556b).b(.04, .1, .06, 0, -.016, .25, 0x47556b).b(.042, .11, .014, 0, -.018, .286, DARK).b(.03, .02, .12, 0, .04, .17, DARK); rail(b, .05, .06, -.42); grip(b); guard(b);
    for (let i = 0; i < 6; i++) for (const s of [-1, 1]) b.b(.004, .018, .02, s * .0235, .02, -.21 - i * .036, STEEL); dot(o, optic, .092, -.04); mag.b(.03, .09, .07, 0, -.062, -.1, DARK, .08); slide.b(.024, .012, .018, .032, .034, .03, LIGHT); o.muzzle = [0, .022, -.78]; o.left = [0, -.014, -.33];
  });
  make('storm', ({ body: b, mag, slide, optic, o }) => {
    b.b(.058, .08, .34, 0, .01, -.07, 0x5b2f35).b(.054, .06, .2, 0, .008, -.32, DARK).c(.018, .018, .18, 0, .02, -.48, STEEL).c(.026, .026, .06, 0, .02, -.58, DARK, 8).b(.044, .08, .18, 0, -.006, .18, DARK).b(.046, .11, .016, 0, -.012, .28, STEEL); rail(b, .056, .06, -.38); grip(b); guard(b); dot(o, optic, .098, -.05);
    mag.add(new THREE.CylinderGeometry(.085, .085, .062, 14).rotateZ(Math.PI / 2), 0, -.1, -.13, DARK).add(new THREE.CylinderGeometry(.05, .05, .068, 8).rotateZ(Math.PI / 2), 0, -.1, -.13, RED); slide.b(.022, .014, .03, -.036, .034, -.14, LIGHT); o.muzzle = [0, .02, -.62]; o.left = [0, -.02, -.32];
  });
  make('thumper', ({ body: b, mag, o }) => {
    b.b(.05, .06, .2, 0, .012, .02, DARK).c(.036, .036, .26, 0, .03, -.36, 0x6a5a36, 14).c(.042, .042, .03, 0, .03, -.48, DARK, 14).b(.04, .07, .18, 0, -.012, .18, DARK, .1).b(.044, .11, .016, 0, -.03, .28, STEEL, .1).b(.03, .07, .034, 0, -.045, -.33, DARK); grip(b); guard(b); b.b(.006, .04, .006, 0, .09, -.46, LIGHT);
    mag.c(.074, .074, .14, 0, .01, -.16, STEEL, 12); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; mag.c(.022, .022, .006, Math.sin(a) * .044, .01 + Math.cos(a) * .044, -.233, 0xffc45a, 8); } o.sight = .106; o.muzzle = [0, .03, -.5]; o.left = [0, -.05, -.33]; o.lgrip = 'pistol'; o.pos = [.16, -.16, -.36];
  });
  make('titan', ({ body: b, mag, slide, lit, o }) => {
    b.b(.06, .075, .42, 0, .004, -.1, 0x7a6a4c).b(.05, .05, .22, 0, .01, -.4, DARK).c(.016, .019, .62, 0, .03, -.78, DARK).b(.062, .046, .1, 0, .03, -1.12, STEEL); for (const z of [-1.09, -1.12, -1.15]) b.b(.07, .02, .012, 0, .03, z, DARK); grip(b); guard(b); b.b(.044, .09, .24, 0, -.012, .2, 0x7a6a4c).b(.046, .13, .024, 0, -.018, .33, DARK).b(.036, .024, .14, 0, .044, .19, DARK);
    b.c(.02, .02, .26, 0, .1, -.06, DARK, 16).c(.032, .022, .08, 0, .1, -.23, DARK, 16).c(.022, .027, .06, 0, .1, .09, DARK, 16); for (const z of [-.13, .02]) b.b(.034, .05, .024, 0, .062, z, STEEL); lit.c(.026, .026, .002, 0, .1, -.272, 0xff8a5a, 16); for (const s of [-1, 1]) b.limb([s * .02, -.02, -.48], [s * .09, -.17, -.56], .008, .008, STEEL, 6);
    mag.b(.036, .1, .1, 0, -.066, -.14, DARK); slide.c(.009, .009, .07, .042, .03, .04, LIGHT, 8, 0, Math.PI / 2); o.sight = .1; o.muzzle = [0, .03, -1.18]; o.left = [0, -.02, -.38]; o.scope = true;
  });
  make('beam', ({ body: b, mag, slide, lit, optic, o }) => {
    b.b(.056, .07, .32, 0, .008, -.06, 0x2c3f5c, 0, 0, 0, .02).b(.04, .022, .34, 0, .042, -.36, 0xd8dce6, 0, 0, 0, .008).b(.04, .022, .34, 0, -.014, -.36, 0xd8dce6, 0, 0, 0, .008).b(.05, .08, .03, 0, .014, -.53, 0x2c3f5c).b(.044, .07, .16, 0, 0, .17, 0xd8dce6, 0, 0, 0, .02).b(.046, .1, .016, 0, -.004, .26, DARK); grip(b); guard(b); lit.c(.012, .012, .32, 0, .014, -.36, 0x6ff0d8, 8); for (let i = 0; i < 4; i++) lit.b(.06, .006, .012, 0, .02, -.01 - i * .04, 0x6ff0d8);
    mag.b(.04, .07, .07, 0, -.05, -.12, 0x2c3f5c).b(.042, .03, .04, 0, -.05, -.12, 0x6ff0d8); dot(o, optic, .096, -.04); slide.b(.02, .01, .03, .032, .03, .02, 0xd8dce6); o.muzzle = [0, .014, -.56]; o.left = [0, -.03, -.36];
  });
  make('hydra', ({ body: b, mag, slide, lit, o }) => {
    b.b(.12, .13, .24, 0, -.01, .02, OLIVE, 0, 0, 0, .02).b(.03, .05, .2, 0, .09, -.02, DARK).b(.026, .026, .1, 0, .07, -.18, DARK); grip(b); slide.c(.07, .07, .03, 0, 0, -.2, DARK, 12).c(.07, .07, .03, 0, 0, -.52, DARK, 12); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; slide.c(.014, .014, .5, Math.cos(a) * .046, Math.sin(a) * .046, -.36, STEEL, 6); }
    mag.b(.13, .14, .14, -.12, -.09, .02, OLIVE, 0, 0, 0, .02).b(.05, .03, .06, -.07, -.03, -.02, 0xe0ac4c); lit.b(.004, .02, .06, -.062, .02, .02, 0xffa03a); o.sight = .14; o.muzzle = [0, -.01, -.62]; o.left = [0, .09, -.06]; o.pos = [.15, -.2, -.34]; o.spin = true;
  });
  make('hornet', ({ body: b, mag, slide, lit, o }) => {
    b.b(.034, .05, .2, 0, .02, -.06, DARK).b(.032, .1, .046, 0, -.05, .02, DARK, -.12).c(.01, .01, .05, 0, .024, -.18, STEEL); guard(b); b.b(.006, .012, .008, 0, .05, -.15, LIGHT).b(.02, .01, .01, 0, .05, .03, DARK); b.b(.01, .012, .12, .014, .03, .1, STEEL).b(.034, .05, .012, 0, .016, .16, STEEL); lit.b(.002, .006, .1, -.018, .02, -.06, 0xffc825);
    mag.b(.024, .17, .036, 0, -.12, .034, STEEL, -.12).b(.028, .012, .042, 0, -.205, .046, 0xffc825, -.12); slide.b(.014, .014, .02, 0, .054, -.06, LIGHT); o.rail = [.09, -.04]; o.sight = .058; o.muzzle = [0, .024, -.21]; o.left = [-.012, -.056, .012]; o.pos = [.13, -.14, -.42]; o.adsZ = -.32;
  });
  make('stubby', ({ body: b, mag, o }) => {
    b.b(.05, .05, .1, 0, .01, -.03, STEEL).b(.036, .06, .1, 0, -.022, .05, WOOD, -.35).b(.034, .06, .04, 0, -.06, .085, WOOD, -.5).b(.05, .032, .12, 0, .002, -.15, WOOD, 0, 0, 0, .012); guard(b); for (const s of [-1, 1]) b.c(.0155, .0155, .24, s * .0165, .03, -.18, DARK, 12); b.b(.004, .008, .006, 0, .05, -.295, 0xffc46b); for (const s of [-1, 1]) mag.c(.012, .012, .02, s * .0165, .03, -.045, RED, 8);
    o.sight = .056; o.muzzle = [0, .03, -.31]; o.left = [0, -.014, -.15]; o.pos = [.14, -.14, -.4]; o.adsZ = -.32;
  });
  make('magnum', ({ body: b, mag, slide, o }) => {
    b.b(.03, .05, .1, 0, .012, -.03, LIGHT).c(.013, .013, .2, 0, .034, -.18, LIGHT, 8).b(.016, .024, .19, 0, .012, -.175, LIGHT).b(.008, .012, .02, 0, .054, -.265, RED).b(.032, .1, .044, 0, -.054, .036, WOOD, -.35, 0, 0, .014).b(.012, .024, .014, 0, .046, .03, DARK, -.4); guard(b); mag.c(.026, .026, .056, 0, .016, -.045, STEEL, 6); slide.b(.01, .01, .01, 0, .04, .03, DARK);
    o.rail = [.088, -.03]; o.sight = .06; o.muzzle = [0, .034, -.29]; o.left = [-.012, -.06, .02]; o.pos = [.13, -.135, -.42]; o.adsZ = -.34;
  });
  // Blades point up and forward out of the fist
  const blade = (id, len, w, c, handle, edge, bend = 0) => make(id, ({ body: b, lit, o }) => { b.b(.026, .11, .032, 0, -.055, .035, handle, -.1, 0, 0, .01).b(.05, .012, .05, 0, .004, .03, STEEL); const n = 5; for (let i = 0; i < n; i++) { const t = i / n, ww = w * (id === 'parang' ? .7 + t * .6 : 1 - t * .3); b.b(.012, len / n + .004, ww, 0, .01 + (i + .5) * len / n, .03 - bend * t * t, c, bend * -t * .9, 0, 0, .001); if (edge) lit.b(.015, len / n + 0 + .004, .006, 0, .01 + (i + .5) * len / n, .03 - ww / 2 - bend * t * t, edge, bend * -t * .9, 0, 0, .001); } o.solo = true; o.blade = true; o.pos = [.17, -.13, -.42]; o.sight = 0; o.muzzle = [0, len, 0]; });
  blade('knife', .24, .055, LIGHT, DARK, 0); blade('parang', .38, .075, 0xaab0ba, WOOD, 0, .03); blade('katana', .62, .042, 0xc9d3e6, 0x3a2030, 0x6ff0d8, .05);
  return out;
}

// Attachment models, mounted on whatever weapon is fitted with them
const PART = {
  holo: o => new Kit().b(.05, .012, .06, 0, o.rail[0] - .028, o.rail[1], DARK).b(.006, .05, .05, -.026, o.rail[0], o.rail[1], STEEL).b(.006, .05, .05, .026, o.rail[0], o.rail[1], STEEL).b(.058, .007, .05, 0, o.rail[0] + .027, o.rail[1], STEEL),
  x4: o => new Kit().c(.02, .02, .14, 0, o.rail[0], o.rail[1], DARK, 14).c(.028, .022, .05, 0, o.rail[0], o.rail[1] - .09, DARK, 14).c(.022, .025, .04, 0, o.rail[0], o.rail[1] + .085, DARK, 14).b(.026, .03, .03, 0, o.rail[0] - .03, o.rail[1], STEEL),
  supp: o => new Kit().c(.021, .021, .17, o.muzzle.x, o.muzzle.y, o.muzzle.z - .07, 0x1c1c22, 12), comp: o => { const k = new Kit().c(.019, .019, .07, o.muzzle.x, o.muzzle.y, o.muzzle.z - .02, STEEL, 8); for (const z of [0, -.03]) k.b(.046, .008, .012, o.muzzle.x, o.muzzle.y, o.muzzle.z + z, DARK); return k; }, long: o => new Kit().c(.013, .014, .2, o.muzzle.x, o.muzzle.y, o.muzzle.z - .09, STEEL, 10),
  grip: o => new Kit().b(.028, .08, .034, 0, o.left[1] - .035, o.left[2] - .075, DARK, .15), laser: o => new Kit().b(.022, .022, .07, .034, o.muzzle.y - .01, Math.min(-.08, o.muzzle.z * .55), DARK).b(.008, .008, .004, .034, o.muzzle.y - .01, Math.min(-.08, o.muzzle.z * .55) - .037, 0xff3a20)
};
export function mount(o, fit = {}) {
  for (const m of o.extra || []) o.group.remove(m); o.extra = []; o.base ||= { muzzle: o.muzzle.clone(), sight: o.sight, dot: o.dot, scope: o.scope }; o.muzzle.copy(o.base.muzzle);
  for (const id of Object.values(fit)) if (PART[id]) { const m = PART[id](o).mesh(vmMat); m.frustumCulled = false; o.group.add(m); o.extra.push(m); }
  o.muzzle.z -= fit.muzzle === 'supp' ? .15 : fit.muzzle === 'long' ? .18 : fit.muzzle ? .04 : 0; if (o.opticM) o.opticM.visible = !fit.optic; o.sight = fit.optic ? o.rail[0] : o.base.sight; o.dot = fit.optic ? fit.optic === 'holo' : o.base.dot; o.scope = o.base.scope || fit.optic === 'x4'; if (o.magM) o.magM.scale.y = fit.mag === 'ext' ? 1.35 : 1;
}

export const PERKS = [
  { id: 'dmg', name: 'Hollow Points', text: '+18% weapon damage' }, { id: 'rate', name: 'Hair Trigger', text: '+14% fire rate' },
  { id: 'mag', name: 'Deep Pockets', text: '+30% magazine size' }, { id: 'reload', name: 'Quick Hands', text: '25% faster reload' },
  { id: 'hp', name: 'Iron Body', text: '+30 max health, full heal' }, { id: 'speed', name: 'Street Runner', text: '+10% move speed' },
  { id: 'leech', name: 'Second Wind', text: 'Heal 4 health per kill' }, { id: 'head', name: 'Cold Aim', text: '+45% headshot damage' },
  { id: 'coin', name: 'Side Hustle', text: '+30% coins' }, { id: 'boom', name: 'Hex Rounds', text: '12% chance a kill explodes' },
  { id: 'nade', name: 'Bandolier', text: '+2 grenades every wave' }, { id: 'arc', name: 'Live Wire', text: 'Hits arc to a nearby enemy' },
  { id: 'steady', name: 'Steady Grip', text: '30% less recoil and spread' }, { id: 'armor', name: 'Plate Carrier', text: '+40 armor every wave' }
];
