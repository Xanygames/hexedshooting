// Turns posed 3D figures into a palette-locked 2D sprite sheet, and draws them as upright cards.
import * as THREE from 'three';
import { snap } from './pixel.js';
import { REAL } from './look.js';

// dirs[i] = which of 8 sides cell i is seen from; pose(cells[i]) arranges the studio
export function bakeSheet(renderer, st, dirs, pose, cells, { cw, ch, cols, ww = 2.64, wh = 2.2, elev = .5 }) {
  if (REAL) { cw = Math.round(cw * 1.6); ch = Math.round(ch * 1.6); }
  const rows = Math.ceil(cells.length / cols), w = cw * cols, h = ch * rows, rt = new THREE.WebGLRenderTarget(w, h), cam = new THREE.OrthographicCamera(-ww / 2, ww / 2, wh / 2, -wh / 2, .1, 30);
  const sun = new THREE.DirectionalLight(0xffe6c8, 5), rim = new THREE.DirectionalLight(0xff9a70, 2.2), sky = new THREE.HemisphereLight(0xcfd4ff, 0x8a6a70, 3.4); st.add(sun, rim, sky); const oc = renderer.getClearColor(new THREE.Color()), oa = renderer.getClearAlpha(), auto = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false;
  renderer.setRenderTarget(rt); renderer.setClearColor(0, 0); renderer.clear(); renderer.autoClear = false; rt.scissorTest = true;
  cells.forEach((c, i) => {
    pose(c); const a = dirs[i] * Math.PI / 4; cam.position.set(Math.sin(a) * 6, .95 + elev, Math.cos(a) * 6); cam.lookAt(0, .95, 0); sun.position.set(Math.sin(a - .8) * 5, 6, Math.cos(a - .8) * 5); rim.position.set(Math.sin(a + 2.4) * 5, 2, Math.cos(a + 2.4) * 5);
    const x = (i % cols) * cw, y = Math.floor(i / cols) * ch; rt.viewport.set(x, y, cw, ch); rt.scissor.set(x, y, cw, ch); renderer.setRenderTarget(rt); renderer.render(st, cam);
  });
  const px = new Uint8Array(w * h * 4); renderer.readRenderTargetPixels(rt, 0, 0, w, h, px); renderer.setRenderTarget(null); renderer.autoClear = true; renderer.setClearColor(oc, oa); renderer.shadowMap.autoUpdate = auto; rt.dispose(); st.remove(sun, rim, sky);
  // Linear light to screen values; magenta marks a glowing visor, stored as half alpha
  const curve = new Uint8Array(256); for (let i = 0; i < 256; i++) curve[i] = Math.min(255, 255 * Math.pow(i / 255, 1 / 2.2)); const out = new Uint8Array(px.length);
  for (let i = 0; i < px.length; i += 4) { if (px[i + 3] < 100) continue; if (px[i] > 200 && px[i + 1] < 90 && px[i + 2] > 200) { out[i] = out[i + 1] = out[i + 2] = 255; out[i + 3] = 128; continue; } for (let c = 0; c < 3; c++) out[i + c] = curve[px[i + c]]; out[i + 3] = 255; }
  if (!REAL) snap(out); const W4 = w * 4; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4; if (REAL || out[i + 3] || px[i + 3] >= 100) continue; const cx = x % cw, cy = y % ch; if ((cx > 0 && px[i - 1] >= 100) || (cx < cw - 1 && px[i + 7] >= 100) || (cy > 0 && px[i - W4 + 3] >= 100) || (cy < ch - 1 && px[i + W4 + 3] >= 100)) { out[i] = 28; out[i + 1] = 18; out[i + 2] = 28; out[i + 3] = 255; } }
  const tex = new THREE.DataTexture(out, w, h); tex.colorSpace = THREE.SRGBColorSpace; tex.magFilter = tex.minFilter = REAL ? THREE.LinearFilter : THREE.NearestFilter; tex.needsUpdate = true; return { out, w, h, tex, cols, rows, ww, wh };
}
export function spriteMesh(main, sheet, max) {
  const q = new THREE.PlaneGeometry(sheet.ww, sheet.wh); q.translate(0, .95, 0); const g = new THREE.InstancedBufferGeometry(); g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv); const A = (n, s) => { const b = new THREE.InstancedBufferAttribute(new Float32Array(n * s), s); b.setUsage(THREE.DynamicDrawUsage); return b; }; g.setAttribute('at', A(max, 4)); g.setAttribute('cell', A(max, 2)); g.setAttribute('eye', A(max, 4)); g.instanceCount = 0;
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { map: { value: sheet.tex }, light: { value: new THREE.Color(1, 1, 1) }, fogC: { value: main.fog.color }, fogD: { value: .01 }, grid: { value: new THREE.Vector2(1 / sheet.cols, 1 / sheet.rows) } }, side: THREE.DoubleSide,
    vertexShader: 'attribute vec4 at,eye;attribute vec2 cell;uniform vec2 grid;varying vec2 v;varying vec4 e;varying float d;void main(){v=(cell+uv)*grid;e=eye;vec2 to=normalize(cameraPosition.xz-at.xz);vec3 p=at.xyz+(vec3(to.y,0.,-to.x)*position.x+vec3(0.,position.y,0.))*at.w;vec4 m=viewMatrix*vec4(p,1.);d=-m.z;gl_Position=projectionMatrix*m;}',
    fragmentShader: `uniform sampler2D map;uniform vec3 light,fogC;uniform float fogD;varying vec2 v;varying vec4 e;varying float d;void main(){vec4 c=texture2D(map,v);if(c.a<.25)discard;vec3 o=c.rgb*light;if(${REAL ? 'false' : 'c.a<.75'})o=e.rgb*1.6;else o=mix(o,vec3(1.),e.a);float f=1.-exp(-fogD*fogD*d*d);gl_FragColor=vec4(mix(o,fogC,f*.8),1.);}` })); m.frustumCulled = false; main.add(m); return m;
}
const C = new THREE.Color();
export function ambient(u, c) { u.light.value.copy(c.sun).multiplyScalar(c.sunI * .16).add(C.copy(c.hemi).multiplyScalar(c.hemiI * .3)).addScalar(.42); u.fogD.value = c.fogD; }
