// The seven weapons: balance numbers and the first-person models.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// dmg per pellet, rpm, mag/reserve, spread hip/ads (radians), kick, reload s, zoom = ADS field-of-view factor
export const GUNS = [
  { id: 'carbine', name: 'V-17 Carbine', kind: 'Assault rifle', dmg: 27, rpm: 640, mag: 30, res: 120, auto: true, hip: .022, ads: .0045, kick: .95, reload: 1.9, zoom: .72, range: 90, price: 0, snd: 'rifle' },
  { id: 'pistol', name: 'P-9 Sidearm', kind: 'Pistol', dmg: 34, rpm: 380, mag: 12, res: Infinity, auto: false, hip: .016, ads: .004, kick: 1.1, reload: 1.25, zoom: .82, range: 60, price: 0, snd: 'pistol' },
  { id: 'smg', name: 'S-12 Wraith', kind: 'Fast SMG', dmg: 19, rpm: 960, mag: 36, res: 180, auto: true, hip: .03, ads: .011, kick: .55, reload: 1.55, zoom: .8, range: 50, price: 500, snd: 'smg' },
  { id: 'shotgun', name: 'SG-8 Breacher', kind: 'Shotgun', dmg: 17, pellets: 9, rpm: 78, mag: 6, res: 30, auto: false, hip: .062, ads: .043, kick: 3.4, reload: 2.3, zoom: .85, range: 32, price: 800, snd: 'shotgun' },
  { id: 'sniper', name: 'SR-4 Watchman', kind: 'Sniper', dmg: 230, rpm: 46, mag: 5, res: 25, auto: false, hip: .06, ads: .0002, kick: 4.2, reload: 2.6, zoom: .24, range: 160, pierce: 4, price: 1200, snd: 'sniper' },
  { id: 'lmg', name: 'LM-60 Bastion', kind: 'Machine gun', dmg: 31, rpm: 720, mag: 60, res: 180, auto: true, hip: .034, ads: .011, kick: .85, reload: 3.3, zoom: .76, range: 100, slow: .86, price: 1800, snd: 'lmg' },
  { id: 'rpg', name: 'RPG Hex Launcher', kind: 'Rocket launcher', dmg: 420, splash: 6.5, rpm: 50, mag: 1, res: 5, auto: false, hip: .008, ads: .002, kick: 5, reload: 2.4, zoom: .78, range: 160, slow: .88, price: 2500, snd: 'rpg' }
];
export const gunStats = (g, lv = 0) => ({ dmg: g.dmg * (1 + .16 * lv), mag: g.mag === 1 ? 1 + (lv >= 3 ? 1 : 0) : Math.round(g.mag * (1 + .1 * lv)), reload: g.reload * (1 - .05 * lv) });
export const upCost = (g, lv) => Math.round((250 + g.price * .22) * (lv + 1) / 10) * 10;

const DARK = 0x24242b, STEEL = 0x5e626c, LIGHT = 0x8f949d, TAN = 0xb4925f, OLIVE = 0x5d6546, WOOD = 0x8a4f2a, RED = 0xe0512c, GLOVE = 0x2f2a2c, SLEEVE = 0x5c6a52, SKINL = 0x8a6d4e;
export const vmMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .42, metalness: .55, envMapIntensity: 1.25 });
const cloth = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9, metalness: 0 });
const glow = new THREE.MeshBasicMaterial({ vertexColors: true });

export function paint(g, color) {
  g = g.index ? g.toNonIndexed() : g;
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal'].includes(k)) g.deleteAttribute(k);
  g.clearGroups();
  const c = new THREE.Color(color), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g;
}
class Kit {
  constructor() { this.a = []; }
  b(w, h, l, x, y, z, c, rx = 0, ry = 0, rz = 0, r = .006) { const g = new RoundedBoxGeometry(w, h, l, 1, Math.min(r, w / 2.2, h / 2.2, l / 2.2)); return this.add(g, x, y, z, c, rx, ry, rz); }
  c(r0, r1, l, x, y, z, c, n = 12, rx = 0, ry = 0) { const g = new THREE.CylinderGeometry(r0, r1, l, n); g.rotateX(-Math.PI / 2); return this.add(g, x, y, z, c, rx, ry); }
  add(g, x, y, z, c, rx = 0, ry = 0, rz = 0) { if (rx || ry || rz) g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz))); g.translate(x, y, z); this.a.push(paint(g, c)); return this; }
  // Cylinder running from point a to point b
  limb(a, b, ra, rb, c, n = 10) { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), g = new THREE.CylinderGeometry(rb, ra, d.length(), n); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); g.translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2); this.a.push(paint(g, c)); return this; }
  mesh(m) { return new THREE.Mesh(mergeGeometries(this.a), m); }
  geo() { return mergeGeometries(this.a); }
}
export { Kit };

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
    const body = new Kit(), mag = new Kit(), slide = new Kit(), arms = new Kit(), left = new Kit(), lit = new Kit(), o = { sight: .06, muzzle: [0, .03, -.6], left: [0, 0, -.25], eject: [.03, .03, -.02], pos: [.15, -.155, -.36], adsZ: -.24 };
    fn({ body, mag, slide, arms, lit, o });
    hand(arms, 0, -.055, .035, 1, 'pistol'); hand(left, ...o.left, -1, o.lgrip || 'under');
    const g = new THREE.Group(), add = (k, m, n) => { if (!k.a.length) return null; const e = k.mesh(m); e.frustumCulled = false; g.add(e); o[n] = e; return e; };
    add(body, id === 'x' ? cloth : new THREE.MeshStandardMaterial().copy(vmMat), 'bodyM'); add(mag, vmMat, 'magM'); add(slide, vmMat, 'slideM'); add(arms, cloth, 'armM'); add(left, cloth, 'leftM'); add(lit, glow, 'litM');
    o.group = g; o.muzzle = new THREE.Vector3(...o.muzzle); o.eject = new THREE.Vector3(...o.eject); g.visible = false; out[id] = o;
  };
  const grip = (k, c = DARK) => k.b(.032, .1, .044, 0, -.058, .035, c, -.28);
  const guard = k => k.b(.012, .006, .06, 0, -.034, -.022, DARK).b(.012, .03, .006, 0, -.02, -.052, DARK).b(.006, .022, .007, 0, -.02, -.015, LIGHT, .3);
  const rail = (k, y, z0, z1, c = DARK) => { k.b(.022, .008, z0 - z1, 0, y, (z0 + z1) / 2, c); for (let z = z1 + .01; z < z0; z += .018) k.b(.026, .006, .009, 0, y + .006, z, c, 0, 0, 0, .001); };
  const dot = (k, y, z) => { k.b(.036, .012, .05, 0, y - .026, z, DARK); for (const s of [-1, 1]) k.b(.004, .044, .032, s * .021, y, z, DARK); k.b(.046, .005, .034, 0, y + .023, z, DARK).b(.046, .005, .034, 0, y - .021, z, DARK).b(.012, .014, .014, .029, y - .01, z, STEEL); };

  make('carbine', ({ body: b, mag, slide, lit, o }) => {
    b.b(.046, .062, .23, 0, .012, -.045, TAN).b(.04, .04, .16, 0, -.008, -.05, DARK).b(.05, .056, .235, 0, .02, -.275, TAN);
    for (let i = 0; i < 5; i++) for (const s of [-1, 1]) b.b(.004, .016, .028, s * .0255, .022, -.19 - i * .042, DARK);
    grip(b); guard(b); rail(b, .05, .06, -.385);
    b.c(.0095, .0095, .2, 0, .022, -.48, STEEL).c(.016, .016, .062, 0, .022, -.585, DARK, 8); for (const z of [-.57, -.59]) b.b(.036, .006, .008, 0, .022, z, LIGHT);
    b.c(.014, .014, .1, 0, .012, .115, STEEL).b(.036, .085, .13, 0, -.008, .2, TAN).b(.04, .1, .018, 0, -.012, .27, DARK).b(.03, .02, .1, 0, .042, .18, DARK);
    b.b(.018, .02, .07, .034, .02, -.34, DARK); lit.c(.008, .008, .002, .034, .02, -.376, 0xfff0c0);
    b.b(.004, .012, .04, -.0245, .012, -.02, RED); dot(b, .092, -.03);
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
    o.sight = .061; o.muzzle = [0, .032, -.18]; o.left = [-.012, -.062, .02]; o.pos = [.13, -.135, -.42]; o.adsZ = -.34; o.eject = [.02, .045, -.04];
  });
  make('smg', ({ body: b, mag, slide, lit, o }) => {
    b.b(.044, .07, .27, 0, .01, -.07, DARK).b(.048, .03, .2, 0, .03, -.1, 0x57407a).b(.04, .05, .1, 0, .012, -.24, DARK); grip(b); guard(b); rail(b, .05, .05, -.2);
    b.c(.024, .024, .13, 0, .015, -.35, 0x303038, 14); for (let i = 0; i < 4; i++) b.c(.0255, .0255, .006, 0, .015, -.31 - i * .026, STEEL, 14);
    for (const s of [-1, 1]) b.b(.007, .011, .17, s * .02, .018, .14, STEEL); b.b(.05, .07, .014, 0, 0, .228, DARK);
    b.b(.026, .075, .03, 0, -.05, -.225, DARK, .1); dot(b, .09, -.02); lit.b(.002, .008, .12, -.0245, .03, -.1, 0xb084ff);
    mag.b(.024, .17, .036, 0, -.105, -.1, STEEL, .05).b(.028, .012, .042, 0, -.192, -.104, 0x7d5cc0, .05); slide.b(.02, .012, .02, -.03, .04, -.15, LIGHT);
    o.sight = .09; o.muzzle = [0, .015, -.43]; o.left = [0, -.05, -.225]; o.lgrip = 'pistol'; o.dot = true;
  });
  make('shotgun', ({ body: b, mag, slide, arms, lit, o }) => {
    b.b(.046, .066, .21, 0, .008, -.04, STEEL).c(.0135, .0135, .5, 0, .03, -.39, DARK).c(.0145, .0145, .4, 0, -.002, -.34, DARK).b(.034, .05, .016, 0, .014, -.56, STEEL); grip(b, WOOD); guard(b);
    b.b(.04, .06, .16, 0, -.012, .13, WOOD, .1).b(.042, .1, .08, 0, -.032, .235, WOOD, .1).b(.044, .115, .018, 0, -.038, .283, DARK, .1);
    b.c(.0045, .0045, .012, 0, .05, -.62, 0xffc46b, 6, Math.PI / 2); for (let i = 0; i < 5; i++) { b.c(.0095, .0095, .05, -.032, .022 - .0, .035 - i * .024, RED, 8, Math.PI / 2); b.c(.01, .01, .012, -.032, -.0, .035 - i * .024, 0xd9a84a, 8, Math.PI / 2); }
    slide.b(.05, .048, .15, 0, -.004, -.3, WOOD, 0, 0, 0, .014); for (let i = 0; i < 6; i++) slide.b(.053, .05, .006, 0, -.004, -.25 - i * .02, 0x5c321a);
    o.sight = .056; o.muzzle = [0, .03, -.65]; o.left = [0, -.018, -.3]; o.pump = true;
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
  make('lmg', ({ body: b, mag, slide, lit, o }) => {
    b.b(.062, .085, .3, 0, .012, -.07, OLIVE).b(.058, .026, .22, 0, .066, -.07, DARK).b(.056, .056, .2, 0, .014, -.32, DARK); grip(b); guard(b); rail(b, .082, .02, -.17);
    b.c(.0125, .0125, .36, 0, .028, -.54, DARK); for (let i = 0; i < 7; i++) b.c(.02, .02, .008, 0, .028, -.44 - i * .025, STEEL); b.c(.018, .014, .05, 0, .028, -.73, STEEL);
    b.b(.045, .085, .2, 0, -.006, .18, OLIVE).b(.048, .11, .02, 0, -.012, .285, DARK); for (const s of [-1, 1]) b.limb([s * .02, 0, -.44], [s * .05, -.03, -.3], .006, .006, STEEL, 6); dot(b, .126, -.07);
    mag.b(.1, .11, .12, -.02, -.09, -.12, OLIVE, 0, 0, 0, .014).b(.104, .016, .124, -.02, -.055, -.12, DARK); for (let i = 0; i < 6; i++) mag.c(.007, .007, .055, -.034 - Math.sin(i * .5) * .012, .04 - i * .018, -.11, 0xe0ac4c, 6);
    slide.b(.022, .014, .02, .04, .03, -.04, LIGHT); o.sight = .126; o.muzzle = [0, .028, -.77]; o.left = [0, -.018, -.33]; o.dot = true; o.pos = [.15, -.18, -.36];
  });
  make('rpg', ({ body: b, mag, lit, o }) => {
    b.c(.045, .045, .8, 0, .04, -.05, OLIVE, 16).c(.06, .045, .1, 0, .04, .38, OLIVE, 16).c(.051, .051, .2, 0, .04, -.08, WOOD, 16); for (const z of [-.42, -.2, .06]) b.c(.05, .05, .02, 0, .04, z, DARK, 16); grip(b); guard(b);
    b.b(.028, .09, .036, 0, -.05, -.23, WOOD, .1).b(.012, .06, .012, -.05, .1, -.2, DARK).b(.01, .035, .05, -.05, .125, -.2, STEEL);
    mag.c(.045, .02, .1, 0, .04, -.5, STEEL, 12).c(.002, .058, .17, 0, .04, -.62, RED, 12).c(.058, .045, .05, 0, .04, -.53, 0x9c3018, 12); lit.b(.003, .02, .02, -.044, .06, -.05, 0xff6a35);
    o.sight = .125; o.muzzle = [0, .04, -.55]; o.left = [0, -.055, -.23]; o.lgrip = 'pistol'; o.pos = [.17, -.17, -.34]; o.hideMag = true;
  });
  return out;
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
