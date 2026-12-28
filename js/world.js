// The Dead District: textures, buildings, props, sky, weather, collision and enemy path-finding.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { REAL, AIR, layer } from './look.js';
import { buildWilds, buildSnow } from './wilds.js';
import { pixelate, pixelText, art, crisp } from './pixel.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const R = rng(77);
const rr = (a, b) => a + R() * (b - a);
const pick = a => a[(R() * a.length) | 0];

/* ---------- canvas textures ---------- */
export function canvas(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  return c;
}
// px = texture width in pixels after shrinking to pixel art
export function tex(c, { srgb = true, repeat = true, px = 0 } = {}) {
  if (REAL) px = 0; if (px) c = pixelate(c, px, Math.round(px * c.height / c.width), srgb);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4; if (px) { t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestMipmapLinearFilter; }
  return t;
}
export function speckle(g, w, h, n, lo, hi, a, size = 2) {
  for (let i = 0; i < n; i++) {
    const v = rr(lo, hi) | 0;
    g.fillStyle = `rgba(${v},${v},${v},${a})`;
    g.fillRect(R() * w, R() * h, rr(1, size), rr(1, size));
  }
}
export function blotch(g, w, h, n, color, rmin, rmax) {
  for (let i = 0; i < n; i++) {
    const x = R() * w, y = R() * h, r = rr(rmin, rmax);
    for (const ox of [-w, 0, w]) for (const oy of [-h, 0, h]) {
      if (x + ox + r < 0 || x + ox - r > w || y + oy + r < 0 || y + oy - r > h) continue;
      const gr = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r);
      gr.addColorStop(0, color); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect(x + ox - r, y + oy - r, r * 2, r * 2);
    }
  }
}
export function crack(g, w, h, n, style) {
  g.strokeStyle = style; g.lineWidth = 1.4;
  for (let i = 0; i < n; i++) {
    let x = R() * w, y = R() * h, a = R() * 6.28;
    g.beginPath(); g.moveTo(x, y);
    for (let k = 0; k < 14; k++) { a += rr(-.7, .7); x += Math.cos(a) * 12; y += Math.sin(a) * 12; g.lineTo(x, y); }
    g.stroke();
  }
}

function makeMaterials() {
  const M = {};
  const std = o => new THREE.MeshStandardMaterial({ vertexColors: true, ...o });

  // Wet asphalt: the roughness map holds the puddles that mirror the sky.
  const asphalt = canvas(512, 512, (g, w, h) => {
    g.fillStyle = '#55535a'; g.fillRect(0, 0, w, h);
    speckle(g, w, h, 16000, 40, 150, .35);
    blotch(g, w, h, 14, 'rgba(20,18,24,.45)', 40, 120);
    crack(g, w, h, 9, 'rgba(15,13,18,.75)');
  });
  const wet = canvas(512, 512, (g, w, h) => {
    g.fillStyle = 'rgb(0,205,0)'; g.fillRect(0, 0, w, h);
    blotch(g, w, h, 11, 'rgba(0,18,0,.95)', 35, 95);
    blotch(g, w, h, 6, 'rgba(0,8,0,1)', 25, 60);
  });
  if (REAL) { M.road = layer(std({ roughness: .62, metalness: .05 }), { detail: 'road', scale: .16, snow: 1.02, bump: .05, base: 1.5 }); M.pave = layer(std({ roughness: .85 }), { scale: .3, snow: 1.35, bump: .03 }); M.concrete = layer(std({ roughness: .9 }), { scale: .24, bump: .03 }); }
  else M.road = std({ map: tex(asphalt, { px: 128 }), roughnessMap: tex(wet, { srgb: false, px: 64 }), roughness: 1, metalness: .12, envMapIntensity: 1.5 });

  const pave = canvas(512, 512, (g, w, h) => {
    g.fillStyle = '#8b8580'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
      const v = 122 + R() * 34 | 0; g.fillStyle = `rgb(${v},${v - 4},${v - 9})`;
      g.fillRect(x * 64 + 1.5, y * 64 + 1.5, 61, 61);
    }
    speckle(g, w, h, 9000, 60, 190, .22);
    blotch(g, w, h, 12, 'rgba(35,28,28,.35)', 30, 90);
    crack(g, w, h, 5, 'rgba(40,34,34,.6)');
  });
  M.pave ||= std({ map: tex(pave, { px: 128 }), roughness: .82, metalness: 0 });

  const conc = canvas(512, 512, (g, w, h) => {
    g.fillStyle = '#b1aaa3'; g.fillRect(0, 0, w, h);
    speckle(g, w, h, 9000, 90, 220, .18);
    blotch(g, w, h, 16, 'rgba(60,50,46,.28)', 40, 120);
    for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(50,40,38,${rr(.04, .16)})`; g.fillRect(R() * w, 0, rr(2, 14), rr(80, 400)); }
    g.strokeStyle = 'rgba(50,44,42,.45)'; g.lineWidth = 2; g.strokeRect(0, 0, w, h);
    crack(g, w, h, 4, 'rgba(50,42,40,.5)');
  });
  M.concrete ||= std({ map: tex(conc, { px: 96 }), roughness: .88, metalness: 0 });

  const corr = canvas(256, 256, (g, w, h) => {
    for (let x = 0; x < w; x += 32) {
      const gr = g.createLinearGradient(x, 0, x + 32, 0);
      gr.addColorStop(0, '#777'); gr.addColorStop(.3, '#e6e6e6'); gr.addColorStop(.55, '#bbb'); gr.addColorStop(.8, '#6a6a6a'); gr.addColorStop(1, '#777');
      g.fillStyle = gr; g.fillRect(x, 0, 32, h);
    }
    blotch(g, w, h, 10, 'rgba(96,48,22,.5)', 14, 50);
    speckle(g, w, h, 1500, 40, 120, .2, 4);
  });
  M.corrugated = std({ map: tex(corr, { px: 64 }), roughness: .55, metalness: .45 });
  M.plain = std({ roughness: .72, metalness: .05 });
  M.metal = std({ roughness: .38, metalness: .75 });
  M.paint = std({ roughness: .28, metalness: .45, envMapIntensity: 1.3 });
  M.glass = std({ roughness: .06, metalness: .9, envMapIntensity: 1.5 });
  M.glow = new THREE.MeshBasicMaterial({ vertexColors: true });
  M.leaf = std({ roughness: .9, metalness: 0, flatShading: true });
  for (const n of ['tree', 'tree2']) M[n] = std({ map: crisp(art(n)), alphaTest: .5, side: THREE.DoubleSide, roughness: 1, emissive: 0xffffff, emissiveMap: crisp(art(n)), emissiveIntensity: .1 });
  for (const n of ['tree', 'tree2']) M[n].onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;'); }; // same light on both sides of the card
  M.mark = std({ roughness: .7, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });

  M.wood = M.plain;
  if (REAL) { layer(M.corrugated, { detail: 'steel', scale: .22, amount: .85, base: 1.9 }); M.wood = layer(std({ roughness: .85 }), { detail: 'wood', scale: .5, bump: .012, base: 2 }); M.plain = layer(std({ roughness: .82 }), { detail: 'cloth', scale: .8, amount: .55, snow: .9, bump: .006 }); layer(M.metal, { detail: 'steel', scale: .5, amount: .8, snow: .8, bump: .01, base: 1.7 }); M.metal.roughness = .5; M.metal.metalness = .55; layer(M.paint, { detail: 'paint', scale: .28, amount: .7, snow: 1.2, bump: .006, base: 1.45 }); M.paint.roughness = .42; }

  // Facades: colour, lit windows (emissive), and a mirror finish for the glass.
  const styles = [
    { wall: '#c9b8a4', trim: '#9f8d7b', win: [60, 70, 44], kind: 'plain' },
    { wall: '#a65a45', trim: '#d1b79c', win: [54, 78, 37], kind: 'brick' },
    { wall: '#93a3a8', trim: '#6c7a80', win: [104, 62, 12], kind: 'strip' },
    { wall: '#d2c06f', trim: '#8a6f3e', win: [46, 74, 41], kind: 'plain' }
  ];
  M.facade = styles.map(s => {
    const wins = [];
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
      wins.push({ x: x * 128 + (128 - s.win[0]) / 2, y: y * 128 + (128 - s.win[1]) / 2 - 4, w: s.win[0], h: s.win[1], lit: R() < .34, tone: pick(['#ffc36b', '#ffdf9e', '#ff9d4a', '#a9e6ee']), curtain: R() });
    }
    const col = canvas(512, 512, (g, w, h) => {
      g.fillStyle = s.wall; g.fillRect(0, 0, w, h);
      if (s.kind === 'brick') for (let y = 0; y < 64; y++) for (let x = 0; x < 17; x++) {
        g.fillStyle = `rgba(${rr(30, 90) | 0},${rr(12, 40) | 0},${rr(8, 30) | 0},${rr(.05, .32)})`;
        g.fillRect(x * 32 - (y % 2 ? 16 : 0) + 1, y * 8 + 1, 30, 6);
      }
      speckle(g, w, h, 5000, 40, 220, .12);
      blotch(g, w, h, 12, 'rgba(40,28,24,.3)', 30, 110);
      for (const q of wins) {
        g.fillStyle = 'rgba(25,16,14,.4)'; g.fillRect(q.x - 6, q.y - 5, q.w + 13, q.h + 15);
        g.fillStyle = s.trim; g.fillRect(q.x - 6, q.y - 6, q.w + 12, q.h + 12);
        const gr = g.createLinearGradient(0, q.y, 0, q.y + q.h);
        gr.addColorStop(0, '#59616e'); gr.addColorStop(1, '#2b2e38');
        g.fillStyle = gr; g.fillRect(q.x, q.y, q.w, q.h);
        if (q.curtain > .5) { g.fillStyle = 'rgba(210,190,165,.4)'; g.fillRect(q.x, q.y, q.w * .28, q.h); g.fillRect(q.x + q.w * .74, q.y, q.w * .26, q.h); }
        g.fillStyle = s.trim; g.fillRect(q.x + q.w / 2 - 2, q.y, 4, q.h); g.fillRect(q.x, q.y + q.h * .4, q.w, 3);
        g.fillStyle = 'rgba(30,20,18,.22)'; g.fillRect(q.x - 2, q.y + q.h + 8, 6, 40); g.fillRect(q.x + q.w - 4, q.y + q.h + 8, 5, 30);
      }
      g.fillStyle = 'rgba(255,240,220,.18)'; for (let y = 0; y < 4; y++) g.fillRect(0, y * 128 + 122, w, 2);
      g.fillStyle = 'rgba(20,14,12,.35)'; for (let y = 0; y < 4; y++) g.fillRect(0, y * 128 + 124, w, 4);
    });
    const em = canvas(512, 512, (g, w, h) => {
      g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
      for (const q of wins) if (q.lit) {
        g.fillStyle = q.tone; g.globalAlpha = .85; g.fillRect(q.x, q.y, q.w, q.h); g.globalAlpha = 1;
        g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(q.x, q.y + q.h * .62, q.w * rr(.2, .7), q.h * .38);
        g.fillStyle = '#000'; g.fillRect(q.x + q.w / 2 - 2, q.y, 4, q.h); g.fillRect(q.x, q.y + q.h * .4, q.w, 3);
      }
    });
    const mr = canvas(512, 512, (g, w, h) => {
      g.fillStyle = 'rgb(0,225,0)'; g.fillRect(0, 0, w, h);
      for (const q of wins) { g.fillStyle = 'rgb(0,30,215)'; g.fillRect(q.x, q.y, q.w, q.h); }
    });
    const mrt = tex(mr, { srgb: false, px: 128 });
    return layer(std({ map: tex(col, { px: 128 }), emissiveMap: tex(em, { px: 128 }), emissive: 0xffffff, emissiveIntensity: .8, roughnessMap: mrt, metalnessMap: mrt, roughness: 1, metalness: REAL ? .8 : 1 }), { scale: .2, amount: .75, bump: .02 });
  });

  // Street-level shopfronts: 4 bays of 3 m.
  const bays = [['#3f7f78', 0], ['#b8452f', 1], ['#c79a3c', 0], ['#50607c', 2]];
  const shop = canvas(1024, 256, (g, w, h) => {
    g.fillStyle = '#6d625c'; g.fillRect(0, 0, w, h);
    bays.forEach(([c, t], i) => {
      const x = i * 256;
      g.fillStyle = '#4b423f'; g.fillRect(x + 10, 26, 236, 222);
      if (t === 1) {
        const gr = g.createLinearGradient(0, 30, 0, 240); gr.addColorStop(0, '#ffd9a0'); gr.addColorStop(1, '#6d4a34');
        g.fillStyle = gr; g.fillRect(x + 18, 34, 220, 206);
        for (let k = 0; k < 16; k++) { g.fillStyle = pick(['#a43', '#386', '#db6', '#48a', '#eee']); g.fillRect(x + 24 + (k % 8) * 26, k < 8 ? 110 : 165, 20, 34); }
        g.fillStyle = '#2f2726'; g.fillRect(x + 124, 34, 7, 206); g.fillRect(x + 18, 146, 220, 5); g.fillRect(x + 18, 202, 220, 5);
      } else {
        g.fillStyle = c; g.fillRect(x + 18, 34, 220, 210);
        for (let y = 34; y < 244; y += 14) { g.fillStyle = 'rgba(255,255,255,.16)'; g.fillRect(x + 18, y, 220, 3); g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(x + 18, y + 9, 220, 5); }
const word = ['HEXED', '', '', 'DD-13'][i]; if (word) { g.imageSmoothingEnabled = false; g.drawImage(pixelText(56, 14, 8, word, pick(['#ff5000', '#ffeb57', '#94fdff']), '#1c121c'), x + 18, 110, 224, 56); g.imageSmoothingEnabled = true; }
      }
    });
    blotch(g, w, h, 16, 'rgba(25,16,14,.4)', 20, 70);
    g.fillStyle = 'rgba(20,12,12,.5)'; g.fillRect(0, h - 14, w, 14);
  });
  const shopEm = canvas(1024, 256, (g, w, h) => {
    g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
    const gr = g.createLinearGradient(0, 30, 0, 240); gr.addColorStop(0, '#ffb763'); gr.addColorStop(1, '#4a2510');
    g.fillStyle = gr; g.fillRect(256 + 18, 34, 106, 206); g.fillRect(256 + 131, 34, 107, 206);
  });
  M.shop = layer(std({ map: tex(shop, { px: 256 }), emissiveMap: tex(shopEm, { px: 256 }), emissive: 0xffffff, emissiveIntensity: .85, roughness: .7, metalness: .1 }), { scale: .3, amount: .55, bump: .01 });

  // Sign atlas, 2 columns by 8 rows.
  M.signs = [
    ['PASAR MINI 24 JAM', '#ffe9b8', '#d8412b'], ['KOPITIAM', '#2b1712', '#ffb13d'], ['FARMASI', '#f2fff9', '#1d9a6c'], ['DEAD DISTRICT', '#ffefd8', '#7a1f2c'],
    ['BENGKEL MOTOR', '#ffe26b', '#28405f'], ['HOTEL SENJA', '#ff8fb0', '#351329'], ['DOBI', '#ffffff', '#2b7fb8'], ['MAMAK CORNER', '#fff3c9', '#b5301f'],
    ['KEDAI TELEFON', '#122', '#ffd23f'], ['GYM BESI', '#ffdf4a', '#1b1b22'], ['KARAOKE', '#7ff5e4', '#2a1140'], ['HEXED ARMS', '#ffe3c2', '#e2502a'],
    ['PARKING', '#ffffff', '#2456a5'], ['BURGER BAKAR', '#fff0c0', '#c2461d'], ['NO ENTRY', '#ffffff', '#c22626'], ['ZON KUARANTIN', '#1c1500', '#ffc21a']
  ];
  const Q = REAL ? 3 : 1, signC = canvas(320 * Q, 320 * Q, g => { g.scale(Q, Q);
    M.signs.forEach(([t, fg, bg], i) => {
      const x = (i % 2) * 160, y = (i >> 1) * 40; g.fillStyle = '#1c121c'; g.fillRect(x, y, 160, 40); g.fillStyle = fg; g.fillRect(x + 2, y + 2, 156, 36); g.fillStyle = bg; g.fillRect(x + 4, y + 4, 152, 32);
      g.drawImage(pixelText(152, 32, t.length > 9 ? 8 : 16, t, fg), x + 4, y + 4, 152, 32);
    });
  });
  M.sign = new THREE.MeshBasicMaterial({ map: (() => { const t = crisp(signC); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4; return t; })(), vertexColors: true });

  const pool = canvas(128, 128, (g, w) => {
    const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(255,255,255,.9)'); gr.addColorStop(.4, 'rgba(255,255,255,.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, w);
  });
  M.poolTex = tex(pool, { repeat: false });
  M.pool = new THREE.MeshBasicMaterial({ map: M.poolTex, color: 0xff9a3d, transparent: true, opacity: .4, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  return M;
}

/* ---------- moods ---------- */
const C = h => new THREE.Color(h);
export const MOODS = {
  dusk:  { top: C(0x3a4a86), mid: C(0xe0786a), low: C(0xffb765), sun: C(0xffa35a), sunI: 2.7, hemi: C(0x8f95dc), ground: C(0x6a4a44), hemiI: 2.1, fog: C(0xd99a94), fogD: .0062, glow: .8, rain: 0, el: .5 },
  night: { top: C(0x0d1440), mid: C(0x30387e), low: C(0x8b5a94), sun: C(0xa9bcff), sunI: 1.7, hemi: C(0x6d7fd0), ground: C(0x3a3150), hemiI: 2.2, fog: C(0x4d4683), fogD: .0125, glow: 1.7, rain: 0, el: .62 },
  storm: { top: C(0x1d3440), mid: C(0x3f6a72), low: C(0x86a89d), sun: C(0xc6e6dd), sunI: 1.2, hemi: C(0x8cb5ba), ground: C(0x3f4a49), hemiI: 2.1, fog: C(0x5f8785), fogD: .017, glow: 1.4, rain: 1, el: .8 },
  blood: { top: C(0x2a0716), mid: C(0x981c28), low: C(0xff5a2e), sun: C(0xff5a3a), sunI: 2.9, hemi: C(0xb0606c), ground: C(0x4b1a1e), hemiI: 2, fog: C(0xa82f2a), fogD: .012, glow: 1.5, rain: 0, el: .45 },
  haunt: { top: C(0x0a1a2a), mid: C(0x1c4a52), low: C(0x5a9a78), sun: C(0xb0f0e0), sunI: 2.1, hemi: C(0x9cc4b4), ground: C(0x6a6050), hemiI: 2.5, fog: C(0x3a6a62), fogD: .013, glow: 1.5, rain: 0, el: .85 },
  hunt:  { top: C(0x140a24), mid: C(0x4a2a6a), low: C(0xa04a7a), sun: C(0xd0a0ff), sunI: 1.8, hemi: C(0xa898d8), ground: C(0x5a4a58), hemiI: 2.4, fog: C(0x5a3a6a), fogD: .028, glow: 1.5, rain: .5, el: .8 }
};

// Realistic look: clear golden hour first, then the fog comes in
if (REAL) {
  const mood = (n, o) => Object.assign(MOODS[n], o);
  mood('dusk', { top: C(0x2c4a7c), mid: C(0xb58a78), low: C(0xffb468), sun: C(0xffb070), sunI: 6.2, hemi: C(0x8fa6d8), ground: C(0x6a6470), hemiI: 1.25, fog: C(0xb3a29c), fogD: .0042, low2: .05, air: C(0xd07a38), glow: .7, snow: .35, el: .4 });
  mood('night', { top: C(0x060d22), mid: C(0x14264a), low: C(0x2f4468), sun: C(0xa8c4ff), sunI: 2.2, hemi: C(0x5f7cb8), ground: C(0x2c3448), hemiI: 1.15, fog: C(0x24324e), fogD: .008, low2: .07, air: C(0x16243f), glow: 1.6, snow: .45, el: .62 });
  mood('storm', { top: C(0x59646f), mid: C(0x7f8a94), low: C(0xa4acb2), sun: C(0xd8e2ea), sunI: 1.3, hemi: C(0xb4c2d0), ground: C(0x7c838c), hemiI: 1.7, fog: C(0x98a2aa), fogD: .021, low2: .07, air: C(0x1c1e20), glow: 1.2, rain: 0, snow: 1, el: .8 });
  mood('blood', { top: C(0x1c1524), mid: C(0x7c3428), low: C(0xff7a38), sun: C(0xff7440), sunI: 5.4, hemi: C(0x9a7080), ground: C(0x4b2c30), hemiI: 1.25, fog: C(0x7a4238), fogD: .009, low2: .075, air: C(0xc0481c), glow: 1.4, snow: .55, el: .36 });
  mood('haunt', { top: C(0x060d18), mid: C(0x16283a), low: C(0x3a5468), sun: C(0xb4d0ff), sunI: 4, hemi: C(0x9fb2c8), ground: C(0x8a7a66), hemiI: 3.1, fog: C(0x32424e), fogD: .012, low2: .05, air: C(0x1a2a3a), glow: 1.4, snow: .4, el: .85 });
  mood('hunt', { top: C(0x120c18), mid: C(0x3a2436), low: C(0x7a4450), sun: C(0xe0b8c0), sunI: 2.4, hemi: C(0x9486a0), ground: C(0x7a6058), hemiI: 2.9, fog: C(0x4a3a44), fogD: .03, low2: .09, air: C(0x5a2426), glow: 1.4, rain: 0, snow: .7, el: .8 });
}

export class World {
  constructor(scene, renderer) {
    this.scene = scene; this.renderer = renderer;
    this.boxes = []; this.bag = new Map(); this.barrelSpots = []; this.lamps = []; this.crates = [];
    this.M = makeMaterials();
    this.buildSky(); this.buildCity(); this.flush(); this.buildLamps(); this.buildRain(); if (REAL) { this.wilds = buildWilds(this); this.flakes = buildSnow(this.scene); } this.buildGrid();
    this.setMood('dusk', true);
  }

  /* --- geometry helpers --- */
  put(mat, geo, color, x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0) {
    let g = geo.index ? geo.toNonIndexed() : geo.clone();
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    g.clearGroups();
    if (rx || ry || rz) g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')));
    g.translate(x, y, z);
    const c = new THREE.Color(color), n = g.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    if (!this.bag.has(mat)) this.bag.set(mat, []);
    this.bag.get(mat).push(g);
    return g;
  }
  // Axis-aligned box, y = its base. uv = metres per texture tile.
  box(mat, x, y, z, w, h, d, color = 0xffffff, { uv = 4, uvh = uv, solid = true, flatTop = false } = {}) {
    const g = new THREE.BoxGeometry(w, h, d).toNonIndexed(), t = g.attributes.uv;
    const dim = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
    for (let i = 0; i < 36; i++) {
      const f = (i / 6) | 0;
      if (flatTop && (f === 2 || f === 3)) t.setXY(i, .005, .005);
      else t.setXY(i, t.getX(i) * dim[f][0] / uv, t.getY(i) * dim[f][1] / (f === 2 || f === 3 ? uv : uvh));
    }
    this.put(mat, g, color, x, y + h / 2, z);
    if (solid) this.solid(x, z, w, d, y, y + h);
  }
  soft(mat, x, y, z, w, h, d, color, o = {}) {
    this.put(mat, new RoundedBoxGeometry(w, h, d, 1, o.r ?? .06), color, x, y + h / 2, z, o.ry || 0, o.rx || 0, o.rz || 0);
    if (o.solid) this.solid(x, z, w, d, y, y + h);
  }
  cyl(mat, x, y, z, r0, r1, h, color, o = {}) {
    this.put(mat, new THREE.CylinderGeometry(r1, r0, h, o.n || 8), color, x, y + (o.rx || o.rz ? 0 : h / 2), z, o.ry || 0, o.rx || 0, o.rz || 0);
    if (o.solid) this.solid(x, z, r0 * 2, r0 * 2, y, y + h);
  }
  solid(x, z, w, d, y0, y1) { this.boxes.push({ x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2, y0, y1 }); }
  sign(i, x, y, z, w, ry) {
    (this.spots ||= []).push({ name: this.M.signs[i][0], x, z });
    const g = new THREE.PlaneGeometry(w, w / 4).toNonIndexed(), t = g.attributes.uv, c = i % 2, r = i >> 1;
    for (let k = 0; k < t.count; k++) t.setXY(k, (c + t.getX(k)) / 2, 1 - (r + 1 - t.getY(k)) / 8);
    const s = Math.sin(ry), co = Math.cos(ry);
    this.put(this.M.sign, g, 0xffffff, x, y, z, ry);
    this.put(this.M.metal, new THREE.BoxGeometry(w + .12, w / 4 + .12, .14), 0x3a3236, x - s * .09, y, z - co * .09, ry);
  }
  flush() {
    this.meshes = [];
    for (const [mat, list] of this.bag) {
      const m = new THREE.Mesh(mergeGeometries(list), mat);
      m.castShadow = ![this.M.road, this.M.pave, this.M.mark, this.M.sign, this.M.glow].includes(mat);
      m.receiveShadow = ![this.M.sign, this.M.glow, this.M.tree, this.M.tree2].includes(mat);
      m.matrixAutoUpdate = false;
      this.scene.add(m); this.meshes.push(m);
      list.forEach(g => g.dispose());
    }
    this.bag.clear();
  }

  /* --- the city --- */
  buildCity() {
    const M = this.M, low = n => REAL ? 3 + n % 2 : n;
    const ground = new THREE.PlaneGeometry(130, 130).toNonIndexed();
    for (let i = 0, t = ground.attributes.uv; i < t.count; i++) t.setXY(i, t.getX(i) * 16, t.getY(i) * 16);
    this.put(M.road, ground, 0xffffff, 0, 0, 0, 0, -Math.PI / 2);

    const spans = [[-60, -42], [-30, -6], [6, 30], [42, 60]];
    for (const [x0, x1] of spans) for (const [z0, z1] of spans)
      this.box(M.pave, (x0 + x1) / 2, 0, (z0 + z1) / 2, x1 - x0, .15, z1 - z0, 0xffffff, { uv: 6 });

    // Road paint
    const mark = (x, z, w, d, c = 0xe9dfce) => this.put(M.mark, new THREE.PlaneGeometry(w, d), c, x, .012, z, 0, -Math.PI / 2);
    for (const r of [-36, 0, 36]) for (let k = -56; k <= 56; k += 5) {
      if ([-36, 0, 36].some(q => Math.abs(k - q) < 9)) continue;
      mark(r, k, .22, 2.4, 0xf0c25a); mark(k, r, 2.4, .22, 0xf0c25a);
    }
    for (const a of [-36, 0, 36]) for (const b of [-36, 0, 36]) for (const s of [-1, 1]) for (let k = -4.6; k <= 4.7; k += 1.15) {
      if (Math.abs(b + s * 7.4) < 57) mark(a + k, b + s * 7.4, .6, 2.2);
      if (Math.abs(a + s * 7.4) < 57) mark(a + s * 7.4, b + k, 2.2, .6);
    }

    // Outer ring of tall blocks
    const mids = [[-60, -42], [-30, -6], [6, 30], [42, 60]];
    mids.forEach(([x0, x1], i) => mids.forEach(([z0, z1], j) => {
      const edgeX = i === 0 || i === 3, edgeZ = j === 0 || j === 3;
      if (!edgeX && !edgeZ) return;
      const bx0 = i === 3 ? x0 + 3 : x0, bx1 = i === 0 ? x1 - 3 : x1, bz0 = j === 3 ? z0 + 3 : z0, bz1 = j === 0 ? z1 - 3 : z1;
      const w = bx1 - bx0, d = bz1 - bz0;
      if (edgeX && edgeZ) this.building((bx0 + bx1) / 2, (bz0 + bz1) / 2, w, d, low(6 + (R() * 4 | 0)));
      else if (edgeX) { const s = pick([9, 12, 15]); this.building((bx0 + bx1) / 2, bz0 + s / 2, w, s, low(3 + (R() * 6 | 0))); this.building((bx0 + bx1) / 2, bz0 + s + (24 - s) / 2, w, 24 - s, low(3 + (R() * 6 | 0))); }
      else { const s = pick([9, 12, 15]); this.building(bx0 + s / 2, (bz0 + bz1) / 2, s, d, low(3 + (R() * 6 | 0))); this.building(bx0 + s + (24 - s) / 2, (bz0 + bz1) / 2, 24 - s, d, low(3 + (R() * 6 | 0))); }
    }));

    // Distant skyline in the haze
    if (!REAL) for (let i = 0; i < 64; i++) {
      const a = i / 64 * 6.283, q = rr(85, 150), h = rr(22, 74), w = (3 + (R() * 4 | 0)) * 3;
      this.box(pick(M.facade), Math.cos(a) * q, 0, Math.sin(a) * q, w, h, w, 0x9a8f96, { uv: 12, uvh: 13.6, solid: false, flatTop: true });
    }

    this.market(-18, -18); this.plaza(18, -18); this.deck(18, 18); this.alleys(-18, 18);

    // Road-end barricades
    for (const r of [-36, 0, 36]) for (const s of [-1, 1]) {
      const cols = [0xb5432e, 0x2f6e73, 0xc68c34, 0x4c5a78];
      this.container(r, s * 58.6, 12, 0, pick(cols)); this.container(r + 1, s * 58.6, 11, 0, pick(cols), 2.6);
      this.container(s * 58.6, r, 12, 1, pick(cols)); this.container(s * 58.6, r - 1, 11, 1, pick(cols), 2.6);
      this.sign(15, r, 3.9, s * 57.3, 5, s > 0 ? Math.PI : 0); this.sign(15, s * 57.3, 3.9, r, 5, s > 0 ? -Math.PI / 2 : Math.PI / 2);
    }

    // Vehicles and cover on the streets
    const cars = [[-3.6, 14, 0, 0xc8402c], [3.4, -13, 0, 0xe0b13a], [-12, 3.3, 1, 0x3c6f8c], [15, -3.4, 1, 0xd9d2c5], [33, 12, 0, 0x2f3340], [39, -20, 0, 0xb84a30], [-33, -14, 0, 0xe4dccd], [-39, 20, 0, 0x537a5a], [-20, 33, 1, 0xd9a03a], [14, 39, 1, 0x4a5876], [-14, -39, 1, 0xa5342b], [22, -33, 1, 0xdad5cc], [39.5, 45, 0, 0xc98a2f], [-39, -48, 0, 0x7b8794]];
    cars.forEach(([x, z, o, c], i) => this.car(x, z, o, c, i % 5 === 3));
    this.bus(1.8, 35.5, 1); this.bus(-35, 1.5, 0);
    const barriers = [[-5, -3.5, 0], [5, 3.5, 0], [4.5, 25, 1], [-4.5, -26, 1], [26, 4, 0], [-26, -4, 0], [31, -5, 1], [-31, 6, 1], [36, 28, 0], [-36, -26, 0], [35, -36, 1], [-37, 38, 1], [10, -36, 1], [-9, 37, 1], [36, 4, 0], [48, 2, 1], [-48, -2, 1], [2, 48, 0], [-2, -48, 0]];
    barriers.forEach(([x, z, o]) => this.barrier(x, z, o));
    for (const [x, z] of [[-7.5, -7.5], [7.5, 7.5], [28, -7.6], [-28.5, 7.5], [7.6, 28.5], [-7.6, -28.5], [43, -28], [-43.4, 29]]) this.sandbags(x, z);
    this.barrelSpots.push([-4.8, 8], [5, -8.6], [9.5, 3.2], [-31.4, -20], [31.4, 22], [-22, 30.8], [24, -31], [-9.4, 20], [28.6, -12], [-6.6, -36], [36, 17], [-36, 26], [44.5, 0], [-45, 3], [3, 45], [0, -46]);

    for (const [x, z] of [[-7, -30], [7, 12], [-7, 30], [7, -30], [30, -7], [-12, -7], [30, 7], [-30, 7], [-43, -14], [-43, 16], [43, -14], [43, 16], [14, 43], [-16, 43], [14, -43], [-16, -43]]) this.lamp(x, z);
    for (const [x, z] of [[-29.4, -29.4], [29.4, 29.4], [-29.4, 29.4], [29.4, -29.4]]) this.trafficLight(x, z);
    // Cables strung across the streets
    for (const [x0, z0, x1, z1, y] of [[-6, -14, 6, -10, 7.5], [-6, 20, 6, 24, 8.5], [-30, 10, -42, 14, 8], [30, 24, 42, 20, 8], [-26, -30, -22, -42, 8.6], [12, -42, 16, -30, 9], [-14, 30, -10, 42, 7.8]]) {
      const pts = []; for (let i = 0; i <= 8; i++) { const t = i / 8; pts.push(new THREE.Vector3(x0 + (x1 - x0) * t, y - Math.sin(t * Math.PI) * 1.3, z0 + (z1 - z0) * t)); }
      this.put(M.plain, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 10, .025, 3), 0x1c171b);
      for (let i = 1; i < 8; i++) this.put(M.glow, new THREE.ConeGeometry(.13, .3, 4), pick([0xff6a3c, 0xffd15a, 0x69dcca]), pts[i].x, pts[i].y - .2, pts[i].z, 0, Math.PI);
    }
  }

  building(x, z, w, d, floors, style) {
    const M = this.M, h = floors * 3.4, base = 3.6, i = style ?? (R() * 4 | 0);
    const tint = new THREE.Color().setHSL(rr(.02, .12), rr(.05, .3), rr(.78, .95));
    this.box(M.shop, x, 0, z, w + .16, base, d + .16, 0xffffff, { uv: 12, uvh: 3.6, solid: false, flatTop: true });
    this.box(M.facade[i], x, base, z, w, h, d, tint, { uv: 12, uvh: 13.6, solid: false, flatTop: true });
    this.solid(x, z, w + .16, d + .16, 0, base + h);
    const top = base + h, trim = 0xa89a8e;
    this.box(M.concrete, x, base - .12, z, w + .7, .28, d + .7, trim, { solid: false });
    this.box(M.concrete, x, top - .15, z, w + .6, .55, d + .6, trim, { solid: false });
    if (floors > 3) this.box(M.concrete, x, base + 3.4 * (floors >> 1) - .1, z, w + .3, .2, d + .3, trim, { solid: false });
    // Roof clutter gives each block its own silhouette
    this.box(M.concrete, x + rr(-2, 2), top, z + rr(-2, 2), 4, 2.6, 4, 0x8b7f78, { solid: false });
    this.cyl(M.metal, x - w * .28, top + 1.2, z + d * .25, 1.2, 1.2, 2.2, 0x9b5f3f, { n: 10 });
    this.cyl(M.metal, x + w * .3, top, z - d * .3, .06, .03, rr(3, 7), 0x4a4247, { n: 4 });
    // Air-con units and awnings
    const faces = [[0, 1, w, d], [0, -1, w, d], [1, 0, d, w], [-1, 0, d, w]];
    for (const [nx, nz, along, depth] of faces) {
      const off = depth / 2;
      for (let k = 0; k < along / 3; k++) {
        const a = -along / 2 + 1.5 + k * 3;
        for (let f = 0; f < floors; f++) if (R() < .22) {
          const px = nx ? x + nx * (off + .25) : x + a + .9, pz = nz ? z + nz * (off + .25) : z + a + .9;
          this.box(M.plain, px, base + f * 3.4 + .35, pz, nx ? .5 : .85, .6, nz ? .5 : .85, 0xcfc6ba, { solid: false });
        }
        if (R() < .42) {
          const c = pick([0xc4452f, 0x2e7d78, 0xd99a35, 0xe5d8c0]);
          const g = new THREE.BoxGeometry(nx ? 1.3 : 2.7, .07, nz ? 1.3 : 2.7);
          this.put(M.plain, g, c, nx ? x + nx * (off + .7) : x + a, 2.95, nz ? z + nz * (off + .7) : z + a, 0, nz * .32, -nx * .32);
        }
      }
      if (R() < .75) {
        const i2 = pick([1, 2, 4, 5, 6, 7, 8, 9, 10, 13]), ry = Math.atan2(nx, nz);
        this.sign(i2, x + nx * (off + .3), 4.35, z + nz * (off + .3), Math.min(5.2, along * .55), ry);
      }
    }
  }

  market(cx, cz) {
    const M = this.M, W = 18, D = 16, H = 4.2, t = .4, c = 0xd8c6ad;
    const wall = (x, z, w, d, y = .15, h = H - .15) => this.box(M.concrete, cx + x, y, cz + z, w, h, d, c);
    // Doorways on every side, windows on the street sides
    for (const s of [-1, 1]) {
      const zz = s * (D / 2);
      wall(-7.25, zz, 3.5, t); wall(7.25, zz, 3.5, t); wall(-3.9, zz, 3.2, t, .15, .9); wall(3.9, zz, 3.2, t, .15, .9); wall(0, zz, 11, t, 3, H - 3); wall(-2.1, zz, .4, t); wall(2.1, zz, .4, t);
      const xx = s * (W / 2);
      wall(xx, -5.2, t, 5.6); wall(xx, 5.2, t, 5.6); wall(xx, 0, t, 4.8, 3, H - 3);
    }
    this.box(M.concrete, cx, H, cz, W + 1.2, .4, D + 1.2, 0xb7a797);
    this.box(M.concrete, cx, H + .4, cz + D / 2 + .4, W + 1.2, .5, .3, 0xc4452f, { solid: false }); this.box(M.concrete, cx, H + .4, cz - D / 2 - .4, W + 1.2, .5, .3, 0xc4452f, { solid: false });
    this.sign(0, cx, H + 1, cz + D / 2 + .75, 8, 0); this.sign(0, cx, H + 1, cz - D / 2 - .75, 8, Math.PI); this.sign(0, cx + W / 2 + .8, H + .6, cz, 7, Math.PI / 2);
    this.box(M.pave, cx, .15, cz, W - .4, .02, D - .4, 0xf2e6d2, { uv: 5, solid: false });
    for (const z of [-4.2, 0, 4.2]) for (const x of [-4.4, 4.4]) this.shelf(cx + x, cz + z);
    for (let i = 0; i < 6; i++) this.box(M.glow, cx - 5 + (i % 3) * 5, H - .1, cz + (i < 3 ? -4 : 4), 2.6, .07, .3, 0xffe2b0, { solid: false });
    this.soft(M.plain, cx - 7.6, .15, cz + 5.2, 1.4, 1.1, 3, 0x9a4a35, { solid: true });
    this.crates.push([cx, cz]);
  }
  shelf(x, z) {
    const M = this.M;
    this.box(M.metal, x, .15, z, 4.2, 1.7, .12, 0x7a7276, { solid: false }); this.solid(x, z, 4.2, .9, 0, 1.85);
    for (let k = 0; k < 4; k++) {
      this.box(M.metal, x, .25 + k * .48, z, 4.2, .05, .9, 0x9a9094, { solid: false });
      if (k < 4) for (const s of [-1, 1]) for (let i = 0; i < 9; i++) if (R() < .72) {
        const h = rr(.18, .34);
        this.box(M.plain, x - 1.85 + i * .46, .3 + k * .48, z + s * .24, rr(.2, .4), h, .28, pick([0xd1492f, 0x2f8c80, 0xe5b446, 0xf0e6d4, 0x47699b, 0x8c3f62]), { solid: false });
      }
    }
  }

  plaza(cx, cz) {
    const M = this.M;
    // Hexagonal monument
    this.put(M.concrete, new THREE.CylinderGeometry(4.2, 4.6, .5, 6), 0xc7b8a8, cx, .4, cz); this.solid(cx, cz, 7.6, 7.2, 0, .62);
    this.put(M.concrete, new THREE.CylinderGeometry(2.4, 2.8, .5, 6), 0xb5a596, cx, .87, cz); this.solid(cx, cz, 4.6, 4.2, 0, 1.12);
    this.put(M.metal, new THREE.CylinderGeometry(.75, 1.5, 9, 6), 0x3b2c33, cx, 5.4, cz); this.solid(cx, cz, 2, 2, 0, 9.6);
    for (let i = 0; i < 5; i++) this.put(M.glow, new THREE.CylinderGeometry(1.36 - i * .14, 1.39 - i * .14, .12, 6), 0xff6a35, cx, 2.2 + i * 1.55, cz);
    this.put(M.glow, new THREE.TorusGeometry(1.7, .12, 4, 6), 0xff6a35, cx, 11.4, cz); this.put(M.glow, new THREE.OctahedronGeometry(.7), 0xffc27a, cx, 11.4, cz);
    for (const [x, z] of [[-8, -8], [8, -8], [-8, 8], [8, 8], [0, 9], [0, -9]]) {
      this.box(M.concrete, cx + x, .15, cz + z, 3.2, .85, 3.2 - Math.abs(x) * .05, 0xb8a493);
      this.box(M.plain, cx + x, .95, cz + z, 2.7, .1, 2.3, 0x4d3a2d, { solid: false });
      this.tree(cx + x, 1, cz + z);
    }
    for (const [x, z, o] of [[-4.5, 7.6, 0], [4.5, -7.6, 0], [-9, 0, 1], [9, 0, 1]]) {
      this.box(M.plain, cx + x, .5, cz + z, o ? .6 : 2.2, .1, o ? 2.2 : .6, 0x9c6239, { solid: false }); this.box(M.metal, cx + x, .15, cz + z, o ? .4 : 1.8, .35, o ? 1.8 : .4, 0x40363a, { solid: false });
      this.solid(cx + x, cz + z, o ? .6 : 2.2, o ? 2.2 : .6, 0, .6);
    }
    this.crates.push([cx - 5.5, cz + 3]);
  }
  // Trees are flat pixel drawings on two crossed cards
  tree(x, y, z) {
    this.solid(x, z, .4, .4, y, y + 3); if (REAL) { (this.pines ||= []).push([x, y, z, rr(5, 7)]); return; } const m = R() < .5 ? this.M.tree : this.M.tree2, a = rr(0, 1.5), h = rr(5, 6);
    for (const k of [0, Math.PI / 2]) { const g = this.put(m, new THREE.PlaneGeometry(h * .77, h), 0xffffff, x, y + h / 2, z, a + k), n = g.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0); }
  }

  // Raised car deck: two staircases, open rooftop fight.
  deck(cx, cz) {
    const M = this.M, H = 4;
    this.box(M.shop, cx, 0, cz, 14.1, 3.6, 16.1, 0xffffff, { uv: 12, uvh: 3.6, solid: false, flatTop: true });
    this.box(M.concrete, cx, 3.6, cz, 14.4, .4, 16.4, 0xb8a899, { solid: false }); this.solid(cx, cz, 14, 16, 0, H);
    const stair = (x, z, dir) => {
      for (let i = 0; i < 8; i++) this.box(M.concrete, x, 0, z + dir * i, 3, .5 * (i + 1), 1, i % 2 ? 0xa99a8c : 0xbcab9b);
      for (let i = 0; i < 8; i++) this.box(M.metal, x + (x < cx ? -1.45 : 1.45), .5 * (i + 1), z + dir * i, .06, 1, .06, 0xd98a2e, { solid: false });
    };
    stair(cx - 8.5, cz - 3.5, 1); stair(cx + 8.5, cz + 3.5, -1);
    this.box(M.concrete, cx - 8.5, 0, cz + 6, 3, 4, 3, 0xb3a394); this.box(M.concrete, cx + 8.5, 0, cz - 6, 3, 4, 3, 0xb3a394);
    const para = (x, z, w, d) => this.box(M.concrete, cx + x, H, cz + z, w, .95, d, 0xc9b9a8);
    para(0, 7.85, 14, .3); para(0, -7.85, 14, .3); para(-6.85, -1.8, .3, 11.8); para(6.85, 1.8, .3, 11.8);
    para(-8.5, 7.35, 3, .3); para(8.5, -7.35, 3, .3);
    this.car(cx - 2.5, cz - 4, 0, 0x2d6f78, false, H); this.box(M.corrugated, cx + 3, H, cz + 3, 3, 1.5, 1.2, 0xc4b8aa); this.crate(cx - 3, cz + 4, 1.1, H); this.crate(cx - 1.8, cz + 4.2, 1.1, H); this.crate(cx + 4.4, cz - 5, 1.1, H);
    this.sign(12, cx, 5.6, cz - 8.1, 5, Math.PI); this.sign(3, cx - 7.2, 2.7, cz - 5.4, 4.5, -Math.PI / 2);
    this.cyl(M.metal, cx + 3.4, H, cz - 1.6, .09, .09, 3.6, 0x4a4247); this.lamps.push([cx + 3.4, H + 3.6, cz - 1.6, H]);
    this.crates.push([cx, cz + .5]);
  }
  alleys(cx, cz) {
    const M = this.M;
    for (const [x, z, f] of [[-1, -1, 3], [1, -1, 4], [-1, 1, 5], [1, 1, 2]]) this.building(cx + x * 6.8, cz + z * 6.8, 9, 9, f, (f + 1) % 4);
    this.crate(cx - 1, cz - 9, 1.2); this.crate(cx + 1.2, cz + 8, 1.2); this.crate(cx + 1.2, cz + 8, .9, 1.35); this.crate(cx + 9, cz + .9, 1.2);
    this.soft(M.corrugated, cx - 8, .15, cz + 1.1, 2.4, 1.25, 1.2, 0x3f7a55, { solid: true }); this.soft(M.corrugated, cx + 1.2, .15, cz - 5, 1.2, 1.25, 2.4, 0x3d6a8a, { solid: true });
    for (let i = 0; i < 5; i++) { const zz = cz - 9 + i * 4.4, y = 6 + (i % 2) * 1.6; this.box(M.plain, cx, y, zz, 4.4, .02, .02, 0x2a2226, { solid: false }); for (let k = 0; k < 4; k++) this.box(M.plain, cx - 1.5 + k, y - .85, zz, .6, .85, .03, pick([0xe7d9bf, 0xc64a34, 0x3b8a86, 0xe0a83f, 0x6d7fb0]), { solid: false }); }
    this.crates.push([cx, cz]);
  }
  container(x, z, len, along, color, y = 0) {
    const w = along ? 2.5 : len, d = along ? len : 2.5;
    this.box(this.M.corrugated, x, y, z, w, 2.6, d, color, { uv: 2.4, uvh: 2.6 });
    for (const s of [-1, 1]) this.box(this.M.metal, x, y + (s > 0 ? 2.5 : 0), z, w + .08, .12, d + .08, color, { solid: false });
  }
  crate(x, z, s = 1.1, y = .15) {
    const M = this.M; this.box(M.wood, x, y, z, s, s, s, 0xa87647);
    for (const a of [-1, 1]) for (const b of [-1, 1]) { this.box(M.plain, x + a * (s / 2 - .06), y, z + b * (s / 2 - .06), .16, s + .03, .16, 0x7b5230, { solid: false }); this.box(M.plain, x, y + (a > 0 ? s - .12 : 0), z + b * (s / 2 - .05), s + .02, .13, .13, 0x7b5230, { solid: false }); }
  }
  barrier(x, z, along) {
    const s = new THREE.Shape([[-.36, 0], [.36, 0], [.36, .2], [.16, .45], [.12, 1.02], [-.12, 1.02], [-.16, .45], [-.36, .2]].map(p => new THREE.Vector2(...p)));
    const g = new THREE.ExtrudeGeometry(s, { depth: 3, bevelEnabled: false }); g.translate(0, 0, -1.5);
    this.put(this.M.concrete, g, 0xd6c8b8, x, 0, z, along ? 0 : Math.PI / 2); this.solid(x, z, along ? .6 : 3, along ? 3 : .6, 0, 1.02);
    for (const k of [-1, 0, 1]) this.box(this.M.plain, x + (along ? 0 : k), .62, z + (along ? k : 0), along ? .36 : .4, .2, along ? .4 : .36, 0xe0692f, { solid: false });
  }
  sandbags(x, z) {
    for (let r = 0; r < 4; r++) for (let i = 0; i < 5 - (r % 2); i++) this.put(this.M.plain, new RoundedBoxGeometry(.66, .25, .42, 1, .1), pick([0xb59a6b, 0xa88d60, 0xc0a677]), x - 1.3 + i * .65 + (r % 2) * .32, .28 + r * .24, z, rr(-.12, .12));
    this.solid(x, z, 3.3, .5, 0, 1.12);
  }
  car(x, z, along, color, burnt = false, y = 0) {
    const M = this.M, ry = along ? 0 : Math.PI / 2, col = burnt ? 0x2b2322 : color, body = burnt ? M.plain : M.paint;
    const shape = pts => new THREE.Shape(pts.map(p => new THREE.Vector2(...p)));
    const ex = (pts, depth, bevel) => { const g = new THREE.ExtrudeGeometry(shape(pts), { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 1 }); g.translate(0, 0, -depth / 2); return g; };
    const P = (m, g, c, lx, ly, lz) => { const s = Math.sin(ry), k = Math.cos(ry); this.put(m, g, c, x + lx * k + lz * s, y + ly, z - lx * s + lz * k, ry); };
    P(body, ex([[-2.1, .35], [2.1, .35], [2.15, .72], [1.35, .9], [-1.55, .95], [-2.15, .88]], 1.6, .07), col, 0, 0, 0);
    P(burnt ? M.plain : M.glass, ex([[-1.6, .92], [1.2, .9], [.55, 1.42], [-1.1, 1.44]], 1.4, .03), burnt ? 0x191516 : 0x2c313c, 0, 0, 0);
    P(body, ex([[-1.15, 1.43], [.58, 1.41], [.5, 1.49], [-1.05, 1.5]], 1.36, .03), col, 0, 0, 0);
    for (const lx of [-1.35, 1.3]) for (const lz of [-.82, .82]) { const g = new THREE.CylinderGeometry(.36, .36, .24, 12); g.rotateX(Math.PI / 2); P(M.plain, g, 0x1d191c, lx, .36, lz); const h = new THREE.CylinderGeometry(.19, .19, .26, 6); h.rotateX(Math.PI / 2); P(M.metal, h, 0xa9a2a4, lx, .36, lz); }
    if (!burnt) for (const lz of [-.6, .6]) { P(M.glow, new THREE.BoxGeometry(.06, .13, .36), 0xffe0a6, 2.21, .68, lz); P(M.glow, new THREE.BoxGeometry(.06, .13, .36), 0xd8281c, -2.22, .76, lz); }
    this.solid(x, z, along ? 4.4 : 1.8, along ? 1.8 : 4.4, y, y + .95); this.solid(x - (along ? .25 : 0), z + (along ? 0 : .25), along ? 2.3 : 1.5, along ? 1.5 : 2.3, y, y + 1.5);
  }
  bus(x, z, along) {
    const M = this.M, w = along ? 9.5 : 2.5, d = along ? 2.5 : 9.5;
    this.soft(M.paint, x, .45, z, w, 1.25, d, 0xc8482f, { r: .15 }); this.soft(M.glass, x, 1.6, z, w - .15, 1.05, d - .12, 0x2b2f38, { r: .12 }); this.soft(M.paint, x, 2.55, z, w, .4, d, 0xe9dcc6, { r: .15 });
    for (let i = -4; i <= 4; i++) for (const s of [-1, 1]) this.box(M.paint, x + (along ? i * 1.12 : s * 1.2), 1.6, z + (along ? s * 1.2 : i * 1.12), along ? .14 : .1, 1.05, along ? .1 : .14, 0xe9dcc6, { solid: false });
    for (const i of [-3, 3]) for (const s of [-1, 1]) this.cyl(M.plain, x + (along ? i : s * 1.1), .5, z + (along ? s * 1.1 : i), .5, .5, .3, 0x1d191c, { n: 12, rx: along ? Math.PI / 2 : 0, rz: along ? 0 : Math.PI / 2 });
    this.solid(x, z, w, d, 0, 2.95);
  }
  lamp(x, z) {
    const M = this.M, y = .15, dx = Math.abs(((x + 78) % 36) - 6) < 9 && Math.abs(x) > 2 ? 0 : 0;
    this.cyl(M.metal, x, y, z, .11, .07, 6, 0x4a4148, { n: 6 }); this.solid(x, z, .25, .25, 0, 6);
    const near = v => [-36, 0, 36].reduce((a, b) => Math.abs(b - v) < Math.abs(a - v) ? b : a);
    const tx = near(x) - x, tz = near(z) - z, useX = Math.abs(tx) < Math.abs(tz), sx = useX ? Math.sign(tx) : 0, sz = useX ? 0 : Math.sign(tz);
    this.box(M.metal, x + sx * .8 + dx, 6.05, z + sz * .8, sx ? 1.8 : .08, .08, sz ? 1.8 : .08, 0x4a4148, { solid: false });
    this.box(M.glow, x + sx * 1.6, 5.95, z + sz * 1.6, .55, .1, .55, 0xffd08a, { solid: false });
    this.lamps.push([x + sx * 1.6, 5.9, z + sz * 1.6, .03]);
  }
  trafficLight(x, z) {
    const M = this.M; this.cyl(M.metal, x, .15, z, .09, .08, 3.8, 0x4a4148, { n: 6 }); this.solid(x, z, .2, .2, 0, 4);
    this.soft(M.plain, x, 3.1, z, .4, 1.1, .4, 0x2b2529); [0xff3a24, 0x5a3a12, 0x1b4030].forEach((c, i) => { for (const s of [-1, 1]) { this.box(M.glow, x, 3.9 - i * .32, z + s * .2, .2, .2, .03, c, { solid: false }); this.box(M.glow, x + s * .2, 3.9 - i * .32, z, .03, .2, .2, c, { solid: false }); } });
  }

  buildLamps() {
    const list = [], pts = [];
    for (const [x, y, z, gy] of this.lamps) { const g = new THREE.PlaneGeometry(11, 11); g.rotateX(-Math.PI / 2); g.translate(x, gy + .03, z); list.push(g); pts.push(x, y, z); }
    this.pools = new THREE.Mesh(mergeGeometries(list), this.M.pool); this.pools.renderOrder = 2; this.scene.add(this.pools);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    this.halo = new THREE.Points(g, new THREE.PointsMaterial({ map: this.M.poolTex, color: 0xffa24f, size: 3.4, transparent: true, opacity: .75, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.scene.add(this.halo);
  }

  /* --- sky and light --- */
  buildSky() {
    this.u = { top: { value: C(0) }, mid: { value: C(0) }, low: { value: C(0) }, sun: { value: C(0) }, dir: { value: new THREE.Vector3() }, t: { value: 0 }, flash: { value: 0 }, haze: { value: C(0) }, glow: AIR.airGlow };
    const mat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false, uniforms: this.u,
      vertexShader: 'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.);gl_Position=p.xyww;}',
      fragmentShader: `precision highp float;varying vec3 d;uniform vec3 haze,glow;uniform vec3 top,mid,low,sun,dir;uniform float t,flash;
      float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
      float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*n(p);p=p*2.1+3.7;a*=.5;}return s;}
      void main(){vec3 v=normalize(d);float y=max(v.y,0.);
        vec3 c=mix(low,mid,smoothstep(0.,.24,y));c=mix(c,top,smoothstep(.16,.75,y));
        float s=max(dot(v,dir),0.);c+=sun*(pow(s,6.)*.32+pow(s,60.)*.7);c+=sun*3.*smoothstep(.9985,.9992,s);
        vec2 q=v.xz/(y+.16);float k=smoothstep(.45,.85,fbm(q*1.1+vec2(t*.012,0.)));
        vec3 cl=mix(mid*.55,low*1.15+sun*.25*pow(s,3.),smoothstep(.4,.95,fbm(q*2.3+9.)));c=mix(c,cl,k*.8*smoothstep(.02,.2,y));
        ${REAL ? 'c=mix(c,haze+glow*(s*s*.35+pow(s,14.)*.6),1.-smoothstep(-.02,.2,v.y));' : ''}
        c+=flash*vec3(.7,.85,1.);gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 20), mat); this.sky.frustumCulled = false; this.sky.renderOrder = -10; this.scene.add(this.sky);
    this.sunL = new THREE.DirectionalLight(0xffffff, 3); this.sunL.castShadow = true;
    const s = this.sunL.shadow; s.mapSize.set(1536, 1536); s.camera.left = s.camera.bottom = -34; s.camera.right = s.camera.top = 34; s.camera.near = 1; s.camera.far = 160; s.bias = -.0006; s.normalBias = .05;
    this.scene.add(this.sunL, this.sunL.target);
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 1); this.scene.add(this.hemi);
    this.scene.fog = new THREE.FogExp2(0xffffff, .01);
    this.cur = { top: C(0), mid: C(0), low: C(0), sun: C(0), hemi: C(0), ground: C(0), fog: C(0), sunI: 1, hemiI: 1, fogD: .01, glow: 1, rain: 0, el: .45, ...REAL && { low2: 0, air: C(0), snow: 0 } };
    this.pm = new THREE.PMREMGenerator(this.renderer); this.moodT = 1;
  }
  setMood(name, now = false) {
    this.mood = name; this.to = MOODS[name]; this.from = { ...this.cur };
    for (const k in this.cur) if (this.cur[k].isColor) this.from[k] = this.cur[k].clone();
    this.moodT = now ? 1 : 0; this.applyMood(now ? 1 : 0); if (now) this.bakeEnv();
  }
  applyMood(k) {
    const c = this.cur, a = this.from, b = this.to;
    for (const n in c) if (c[n].isColor) c[n].lerpColors(a[n], b[n], k); else c[n] = a[n] + (b[n] - a[n]) * k;
    for (const n of ['top', 'mid', 'low', 'sun']) this.u[n].value.copy(c[n]);
    this.u.dir.value.set(-1, c.el, REAL ? -.2 : -.42).normalize(); if (REAL) { AIR.airSun.value.copy(this.u.dir.value); AIR.airGlow.value.copy(c.air); AIR.airLow.value.x = c.low2; this.u.haze.value.copy(c.fog); }
    this.sunL.color.copy(c.sun); this.sunL.intensity = c.sunI; this.hemi.color.copy(c.hemi); this.hemi.groundColor.copy(c.ground); this.hemi.intensity = c.hemiI;
    this.scene.fog.color.copy(c.fog); this.scene.fog.density = c.fogD;
    for (const f of this.M.facade) f.emissiveIntensity = c.glow; this.M.shop.emissiveIntensity = c.glow;
    this.M.pool.opacity = .16 + c.glow * .24; this.halo && (this.halo.material.opacity = .3 + c.glow * .35);
  }
  bakeEnv() {
    const s = new THREE.Scene(), old = this.sky.parent; s.add(this.sky);
    const floor = new THREE.Mesh(new THREE.CircleGeometry(9, 12), new THREE.MeshBasicMaterial({ color: this.cur.ground })); floor.rotation.x = -Math.PI / 2; floor.position.y = -.6; s.add(floor);
    const rt = this.pm.fromScene(s, .02, .1, 100); old.add(this.sky);
    this.env?.dispose(); this.env = rt; this.scene.environment = rt.texture; this.scene.environmentIntensity = REAL ? .55 : .75;
  }

  buildRain() {
    const n = 900, p = new Float32Array(n * 6), e = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) { const x = rr(-16, 16), y = rr(0, 14), z = rr(-16, 16); p.set([x, y, z, x, y, z], i * 6); e[i * 2 + 1] = 1; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('e', new THREE.BufferAttribute(e, 1));
    this.rainU = { t: { value: 0 }, c: { value: new THREE.Vector3() }, a: { value: 0 } };
    this.rain = new THREE.LineSegments(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: this.rainU,
      vertexShader: 'uniform float t;uniform vec3 c;attribute float e;varying float k;void main(){vec3 p=position;p.y=mod(p.y-t*19.,14.);p.xz=mod(p.xz-c.xz,32.)-16.+c.xz;p.y+=c.y-6.;p+=e*vec3(.06,.6,.03);k=1.-e;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}',
      fragmentShader: 'uniform float a;varying float k;void main(){gl_FragColor=vec4(.8,.92,.95,a*.42*k);}' }));
    this.rain.frustumCulled = false; this.rain.visible = false; this.scene.add(this.rain);
  }

  update(dt, cam) {
    this.u.t.value += dt; this.u.flash.value *= Math.exp(-dt * 7);
    if (this.moodT < 1) { this.moodT = Math.min(1, this.moodT + dt / 4); this.applyMood(this.moodT * this.moodT * (3 - 2 * this.moodT)); if (this.moodT === 1) this.bakeEnv(); }
    if (REAL) { const t = this.u.t.value; AIR.airLow.value.x = this.cur.low2 * (1 + .45 * Math.sin(t * .11) + .2 * Math.sin(t * .27 + 1)); const c = cam.position, o = AIR.airIn.value; this.flakes.tick(t, c, c.y < 4.1 && c.x > o.x && c.x < o.y && c.z > o.z && c.z < o.w ? 0 : this.cur.snow); }
    this.rain.visible = this.cur.rain > .02; this.rainU.t.value += dt; this.rainU.a.value = this.cur.rain; this.rainU.c.value.copy(cam.position);
    let struck = false; if (this.cur.rain > .9 && Math.random() < dt * .09) { this.u.flash.value = .9; struck = true; }
    // Snap the shadow camera to whole texels so shadows do not swim
    const d = this.u.dir.value, s = 68 / this.sunL.shadow.mapSize.x * 8, x = Math.round(cam.position.x / s) * s, z = Math.round(cam.position.z / s) * s;
    this.sunL.target.position.set(x, 0, z); this.sunL.position.set(x + d.x * 75, d.y * 75, z + d.z * 75);
    return struck;
  }

  /* --- collision --- */
  // First hit along a ray: {t, nx, ny, nz} or null.
  ray(ox, oy, oz, dx, dy, dz, max) {
    let best = max, hit = null, box = null;
    if (dy < 0) { const t = (0 - oy) / dy; if (t > 0 && t < best) { best = t; hit = [0, 1, 0]; } }
    const ix = 1 / (dx || 1e-9), iy = 1 / (dy || 1e-9), iz = 1 / (dz || 1e-9);
    for (const b of this.boxes) {
      if (b.only) continue; // window openings stop people, not bullets
      const ax = (b.x0 - ox) * ix, bx = (b.x1 - ox) * ix, ay = (b.y0 - oy) * iy, by = (b.y1 - oy) * iy, az = (b.z0 - oz) * iz, bz = (b.z1 - oz) * iz;
      const nx = Math.min(ax, bx), ny = Math.min(ay, by), nz = Math.min(az, bz), n = Math.max(nx, ny, nz), f = Math.min(Math.max(ax, bx), Math.max(ay, by), Math.max(az, bz));
      if (n > f || n < 0 || n >= best) continue;
      best = n; box = b; hit = n === nx ? [-Math.sign(dx), 0, 0] : n === ny ? [0, -Math.sign(dy), 0] : [0, 0, -Math.sign(dz)];
    }
    return hit && { t: best, nx: hit[0], ny: hit[1], nz: hit[2], box };
  }
  clear(ax, ay, az, bx, by, bz) {
    const dx = bx - ax, dy = by - ay, dz = bz - az, l = Math.hypot(dx, dy, dz) || 1e-6;
    return !this.ray(ax, ay, az, dx / l, dy / l, dz / l, l - .05);
  }
  floor(x, z, y, r = .25) {
    let h = 0;
    for (const b of this.boxes) if (x + r > b.x0 && x - r < b.x1 && z + r > b.z0 && z - r < b.z1 && b.y1 <= y && b.y1 > h) h = b.y1;
    return h;
  }
  // Slide a standing cylinder against walls. Things lower than `step` are walked onto.
  push(p, r, height, step) {
    for (const b of this.boxes) {
      if (b.y1 <= p.y + step || b.y0 >= p.y + height) continue;
      const cx = Math.max(b.x0, Math.min(p.x, b.x1)), cz = Math.max(b.z0, Math.min(p.z, b.z1));
      let dx = p.x - cx, dz = p.z - cz; const d2 = dx * dx + dz * dz;
      if (d2 >= r * r) continue;
      if (d2 > 1e-9) { const d = Math.sqrt(d2), k = (r - d) / d; p.x += dx * k; p.z += dz * k; }
      else {
        const e = [p.x - b.x0, b.x1 - p.x, p.z - b.z0, b.z1 - p.z], m = Math.min(...e);
        if (m === e[0]) p.x = b.x0 - r; else if (m === e[1]) p.x = b.x1 + r; else if (m === e[2]) p.z = b.z0 - r; else p.z = b.z1 + r;
      }
    }
  }

  /* --- path-finding: one distance field spreads from the player, every enemy walks downhill --- */
  buildGrid() {
    const N = this.N = 120; this.h = new Float32Array(N * N); this.dist = new Float32Array(N * N).fill(1e9);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const x = i - 59.5, z = j - 59.5; let h = 0;
      for (const b of this.boxes) if (b.y0 < 2.2 || b.y0 < h + .1) if (x + .28 > b.x0 && x - .28 < b.x1 && z + .28 > b.z0 && z - .28 < b.z1) h = Math.max(h, b.y1);
      this.h[j * N + i] = h;
    }
  }
  cell(x, z) { const i = Math.floor(x + 60), j = Math.floor(z + 60); return i < 0 || j < 0 || i >= 120 || j >= 120 ? -1 : j * 120 + i; }
  flow(px, pz, more = []) {
    const D = this.dist, H = this.h, N = 120; D.fill(1e9);
    const s = this.cell(px, pz); if (s < 0) return;
    const buckets = [[s]]; D[s] = 0; for (const p of more) { const c = this.cell(p.x, p.z); if (c >= 0 && D[c]) { D[c] = 0; buckets[0].push(c); } }
    for (let b = 0; b < buckets.length; b++) {
      const q = buckets[b]; if (!q) continue;
      for (const c of q) {
        if (D[c] !== b) continue;
        const i = c % N, j = (c / N) | 0;
        for (let k = 0; k < 8; k++) {
          const di = [1, -1, 0, 0, 1, 1, -1, -1][k], dj = [0, 0, 1, -1, 1, -1, 1, -1][k], a = i + di, e = j + dj;
          if (a < 0 || e < 0 || a >= N || e >= N) continue;
          const n = e * N + a, up = H[c] - H[n]; // climb needed to go n -> c
          if (up > 1.7 || up < -4.6 || H[n] > 5.2) continue;
          if (k > 3 && (Math.abs(H[j * N + a] - H[c]) > .6 || Math.abs(H[e * N + i] - H[c]) > .6)) continue;
          const v = b + (k > 3 ? 3 : 2) + (up > .6 || up < -.8 ? 9 : 0);
          if (v < D[n]) { D[n] = v; (buckets[v] ||= []).push(n); }
        }
      }
    }
  }
}
