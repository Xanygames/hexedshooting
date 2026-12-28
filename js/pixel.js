// The retro look: one 60-colour palette, pixel icons, and the low-resolution screen pass.
import * as THREE from 'three';
import { REAL } from './look.js';
const PAL = '131313 1b1b1b 272727 3d3d3d 5d5d5d 858585 b4b4b4 ffffff c7cfdd 92a1b9 657392 424c6e 2a2f4e 1a1932 0e071b 1c121c 391f21 5d2c28 8a4836 bf6f4a e69c69 f6ca9f f9e6cf edab50 e07438 c64524 8e251d ff5000 ed7614 ffa214 ffc825 ffeb57 d3fc7e 99e65f 5ac54f 33984b 1e6f50 134c4c 0c2e44 00396d 0069aa 0098dc 00cdf9 94fdff fdd2ed f389f5 3b1443 622461 93388f ca52c9 c85086 f68187 f5555d ea323c c42430 891e2b 571c27 7a4a78 a8627c d98a6a'.split(' ').map(h => [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4), 16)]);
const N = 32, LUT = new Uint8Array(N * N * N * 4);
for (let b = 0, i = 0; b < N; b++) for (let g = 0; g < N; g++) for (let r = 0; r < N; r++, i += 4) {
  const R = r * 255 / 31, G = g * 255 / 31, B = b * 255 / 31; let best = 1e9, p = PAL[0];
  for (const c of PAL) { const m = (R + c[0]) / 2, dr = R - c[0], dg = G - c[1], db = B - c[2], d = (2 + m / 256) * dr * dr + 4 * dg * dg + (3 - m / 256) * db * db; if (d < best) { best = d; p = c; } }
  LUT[i] = p[0]; LUT[i + 1] = p[1]; LUT[i + 2] = p[2]; LUT[i + 3] = 255;
}
export function snap(d) { for (let i = 0; i < d.length; i += 4) { if (!d[i + 3]) continue; const k = ((d[i + 2] >> 3) * N * N + (d[i + 1] >> 3) * N + (d[i] >> 3)) * 4; d[i] = LUT[k]; d[i + 1] = LUT[k + 1]; d[i + 2] = LUT[k + 2]; } return d; }
// Shrink a painted canvas into a small palette-locked one
export function pixelate(c, w, h, colors = true) { const o = document.createElement('canvas'); o.width = w; o.height = h; const g = o.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, w, h); if (colors) { const d = g.getImageData(0, 0, w, h); snap(d.data); g.putImageData(d, 0, 0); } return o; }
// Crisp pixel lettering: draw, then drop the anti-aliasing
export function pixelText(w, h, size, text, color, outline) { if (REAL) return plainText(w, h, text, color, outline); const o = document.createElement('canvas'); o.width = w; o.height = h; const g = o.getContext('2d', { willReadFrequently: true }); g.font = `${size}px "Press Start 2P", monospace`; g.textAlign = 'left'; g.textBaseline = 'top'; const x = Math.round((w - g.measureText(text).width) / 2), y = Math.round((h - size) / 2); if (outline) { g.fillStyle = outline; for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, 1], [2, 2], [1, 2], [2, 1]]) g.fillText(text, x + a, y + b); } g.fillStyle = color; g.fillText(text, x, y); const d = g.getImageData(0, 0, w, h); for (let i = 3; i < d.data.length; i += 4) d.data[i] = d.data[i] > 110 ? 255 : 0; g.putImageData(d, 0, 0); return o; }

function plainText(w, h, text, color, outline) { const o = document.createElement('canvas'), k = 6; o.width = w * k; o.height = h * k; const g = o.getContext('2d'); let s = h * k * .74; const F = () => { g.font = `600 ${s}px system-ui, Roboto, sans-serif`; }; F(); s = Math.min(s, s * w * k * .92 / g.measureText(text).width); F(); g.textAlign = 'center'; g.textBaseline = 'middle'; if (outline) { g.lineWidth = s * .14; g.lineJoin = 'round'; g.strokeStyle = outline; g.strokeText(text, o.width / 2, o.height * .53); } g.fillStyle = color; g.fillText(text, o.width / 2, o.height * .53); return o; }
const KEY = { k: '#1c121c', w: '#ffffff', r: '#ea323c', R: '#891e2b', o: '#ed7614', y: '#ffc825', Y: '#ffeb57', g: '#5ac54f', G: '#1e6f50', b: '#0098dc', B: '#00396d', c: '#94fdff', n: '#8a4836', N: '#5d2c28', s: '#f6ca9f', S: '#bf6f4a', l: '#b4b4b4', d: '#5d5d5d', e: '#33984b' };
const ART = {
  heart: '.kkk...kkk.|krrrk.krrrk|krwrrkrrrrk|krwrrrrrrRk|krrrrrrrrRk|.krrrrrrRk.|..krrrrRk..|...krrRk...|....kRk....|.....k.....',
  shield: 'kkkkkkkkkkk|kcccbbbbbBk|kcwcbbbbbBk|kccbbwbbbBk|kcbbwwwbbBk|kcbbbwbbbBk|.kbbbbbbBk.|.kbbbbbBBk.|..kbbbBBk..|...kkkkk...',
  coin: '...kkkkk...|..kYYYYYk..|.kYyyyyyok.|kYyyYYyyyok|kYyYyyyoyok|kYyYyyyoyok|kYyyoooyyok|.kyyyyyyok.|..koooook..|...kkkkk...',
  ammo: '.kk..kk..kk|kYyk.Yyk.Yy|kyykkyykkyy|kyykkyykkyy|kkkkkkkkkkk|keeeeeeeeGk|keyyyyyyeGk|keeeeeeeeGk|kGGGGGGGGGk|kkkkkkkkkkk',
  health: '...kkkkk...|...kwwwk...|kkkkkkkkkkk|kwwwwwwwwlk|kwwwwrwwwlk|kwwwrrrwwlk|kwwrrrrrwlk|kwwwrrrwwlk|kwwwwrwwwlk|kkkkkkkkkkk',
  skull: '..kkkkkkk..|.kwwwwwwwk.|kwwwwwwwwwk|kwkkwwwkkwk|kwkrwwwrkwk|kwwwwkwwwlk|.kwwwwwwlk.|.kkwkwkwkk.|..kwkwkwk..|..kkkkkkk..',
  nade: '.....kkk...|...kkylyk..|..kllkkyyk.|..kkkk..kyk|.keeeek.kyk|keewweek.k.|keeweeGk...|keeeeeGk...|.keeeGk....|..kkkk.....',
  bomb: '......k.y..|.....k.yoy.|....k...y..|..kkkkk....|.kdddddk...|kdwdddddk..|kdwdddddk..|kddddddkk..|.kddddkk...|..kkkkk....',
  hammer: '.kkkkkkk...|kllllllkk..|kldddddlk..|kddddddkk..|.kkknnkk...|....knk....|....knk....|....knk....|....kNk....|....kkk....',
  knife: '.........kk|........kwk|.......kwlk|......kwlk.|.....kwlk..|.kk.kwlk...|.kykwlk....|..kylk.....|.kNkyk.....|kNNk.kk....|kkk........',
  breath: '..www......|.w...w.....|.....w.wwww|wwwww.....w|.........w.|wwwwwwwww..|...........|wwwww......|.....w.....|..w..w.....|...ww......',
  zoom: '..wwww.....|.w....w....|w..ww..w...|w..ww..w...|w.wwww.w...|w..ww..w...|.w....w....|..wwwwww...|......www..|.......www.|........ww.',
  fire: '.....w.....|.....w.....|...wwwww...|..w..w..w..|..w.....w..|www.www.www|..w.....w..|..w..w..w..|...wwwww...|.....w.....|.....w.....',
  ads: '..wwwwwww..|.w...w...w.|w....w....w|w....w....w|w.........w|wwww...wwww|w.........w|w....w....w|w....w....w|.w...w...w.|..wwwwwww..',
  jump: '.....w.....|....www....|...wwwww...|..ww.w.ww..|.ww..w..ww.|.....w.....|.....w.....|.....w.....|...........|wwwwwwwwwww',
  crouch: '.....w.....|.....w.....|.....w.....|.....w.....|.ww..w..ww.|..ww.w.ww..|...wwwww...|....www....|.....w.....|wwwwwwwwwww',
  reload: '...wwwww..w|..w.....www|.w......www|w......wwww|w..........|w.........w|w.........w|.w.......w.|..w.....w..|...wwwww...',
  pause: 'www..www|www..www|www..www|www..www|www..www|www..www|www..www|www..www',
  tree: '.......kkkkkk.......|.....kkggggggkk.....|....kgYgggggggGk....|...kgYggggGggggGk...|..kgggggggggggGGkk..|.kggGgggggggggggGgk.|kggggggGgggYggggGGgk|kgYggggggggggggGggGk|kggggGggggGggggggGGk|kgggggggggggggGgGGGk|.kGggggYggggGggGGGk.|kkgGgggggggggggGGGkk|kggggggGggggGggggGGk|kGgggggggGggggGggGGk|.kGGgGggggggGggGGGk.|..kkGGGggGGgGGGGkk..|....kkkGGkNkGGkk....|.......kknNkk.......|........knNk........|........knNk........|........knNk........|........knNk........|........knNk........|........knNk........|.......knnNNk.......|......kkkkkkkk......'
};
// Autumn trees share the drawing with warmer leaves
const swap = (a, m) => a.replace(/[a-zA-Z]/g, c => m[c] || c);
ART.tree2 = swap(ART.tree, { g: 'o', G: 'R', Y: 'y' });
const cache = {};
export function art(name) { if (cache[name]) return cache[name]; const rows = ART[name].split('|'), w = Math.max(...rows.map(r => r.length)), c = document.createElement('canvas'); c.width = w; c.height = rows.length; const g = c.getContext('2d'); rows.forEach((r, y) => [...r].forEach((p, x) => { if (KEY[p]) { g.fillStyle = KEY[p]; g.fillRect(x, y, 1, 1); } })); return cache[name] = c; }
export const url = name => art(name).toDataURL();
export function crisp(c, srgb = true) { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; if (REAL && c.width > 200) { t.anisotropy = 4; return t; } t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; return t; }

// Status portrait, 18 by 18: mood 0 calm, 1 bruised, 2 bloody, 3 hit, 4 dead, 5 grin
export function face(g, mood, look) {
  const p = (c, x, y, w = 1, h = 1) => { g.fillStyle = KEY[c] || c; g.fillRect(x, y, w, h); }; g.clearRect(0, 0, 18, 18);
  p('k', 3, 1, 12, 16); p('k', 2, 3, 14, 11); p('s', 4, 7, 10, 9); p('s', 3, 8, 12, 5); p('S', 13, 8, 2, 5); p('S', 5, 15, 8, 1); p('e', 4, 2, 10, 4); p('e', 3, 4, 12, 2); p('G', 11, 2, 3, 2); p('G', 3, 6, 12, 1); p('y', 8, 3, 2, 2);
  if (mood === 4) { for (const x of [5, 10]) { p('k', x, 8); p('k', x + 2, 8); p('k', x + 1, 9); p('k', x, 10); p('k', x + 2, 10); } } else { const l = mood === 3 ? 0 : look; for (const x of [5, 10]) { p('w', x, 9, 3, mood === 3 ? 1 : 2); p('k', x + 1 + l, 9, 1, mood === 3 ? 1 : 2); p('N', x, 8, 3, 1); } }
  p('S', 8, 11, 2, 1); if (mood === 3) p('k', 7, 13, 4, 2); else if (mood === 5) { p('k', 6, 13, 6, 2); p('w', 7, 13, 4, 1); } else p('N', 7, 13 + (mood === 4 ? 1 : 0), 4, 1);
  if (mood >= 1 && mood < 5) { p('r', 5, 11, 1, 3); p('r', 12, 7, 1, 2); } if (mood === 2 || mood === 4) { p('r', 4, 7, 3, 1); p('r', 6, 12, 1, 4); p('r', 11, 12, 2, 1); p('R', 12, 13, 1, 3); }
}

export class PixelScreen {
  constructor(renderer) {
    this.r = renderer; this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, magFilter: THREE.NearestFilter, minFilter: THREE.NearestFilter });
    const lut = new THREE.Data3DTexture(LUT, N, N, N); lut.magFilter = lut.minFilter = THREE.NearestFilter; lut.needsUpdate = true;
    this.q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { t: { value: this.rt.texture }, lut: { value: lut } },
      vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader: `precision highp sampler3D;uniform sampler2D t;uniform sampler3D lut;varying vec2 v;
      float b2(vec2 a){a=floor(a);return fract(a.x*.5+a.y*a.y*.75);}
      void main(){gl_FragColor=vec4(texture2D(t,v).rgb,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        vec3 c=gl_FragColor.rgb;float l=dot(c,vec3(.3,.59,.11));c=clamp(mix(vec3(l),c,1.18),0.,1.);
        float d=b2(gl_FragCoord.xy*.5)*.25+b2(gl_FragCoord.xy)-.47;c=clamp(c+d*.034,0.,1.);
        gl_FragColor=vec4(texture(lut,c*(31./32.)+.5/32.).rgb,1.);}` }));
    this.q.frustumCulled = false; this.s = new THREE.Scene(); this.s.add(this.q); this.c = new THREE.Camera();
  }
  size(w, h) { this.rt.setSize(w, h); }
  render(scene, cam) { this.r.setRenderTarget(this.rt); this.r.render(scene, cam); this.r.setRenderTarget(null); this.r.render(this.s, this.c); }
}
