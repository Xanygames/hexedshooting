// The two looks. Realistic: layered photo surfaces, golden hour, low fog, bloom. 8-bit: the palette look in pixel.js.
import * as THREE from 'three';
let look = 'real';
try { look = JSON.parse(localStorage.getItem('hexedshooting.v1') || '{}').set?.look || 'real'; } catch { /* storage unavailable */ }
export const REAL = look !== '8bit';

// Shared by every material: sun direction and glow colour for the haze, and the low fog bank (density, falloff with height)
export const AIR = { airSun: { value: new THREE.Vector3(-1, .4, 0).normalize() }, airGlow: { value: new THREE.Color(0) }, airLow: { value: new THREE.Vector2(0, .3) }, airIn: { value: new THREE.Vector4(-26.8, -9.2, -25.8, -10.2) } };
const T = {}, one = () => { const c = document.createElement('canvas'); c.width = c.height = 4; const g = c.getContext('2d'); g.fillStyle = '#b0b0b0'; g.fillRect(0, 0, 4, 4); return c; };
async function load(n) {
  const t = new THREE.Texture(one()); T[n] = t; t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; t.needsUpdate = true;
  try { const i = new Image(); i.src = new URL(`../tex/${n}.jpg`, import.meta.url).href; await i.decode(); t.dispose(); t.image = i; t.needsUpdate = true; } catch { /* the surface stays plain grey */ }
}
if (REAL) await Promise.race([Promise.all(['paint', 'steel', 'cloth', 'rock', 'road', 'concrete', 'wood', 'snow'].map(load)), new Promise(r => setTimeout(r, 9000))]);
export const surf = T;

if (REAL) {
  const C = THREE.ShaderChunk;
  C.fog_pars_vertex = '#ifdef USE_FOG\n varying float vFogDepth;\n varying vec3 vAir;\n#endif';
  C.fog_vertex = '#ifdef USE_FOG\n vFogDepth=-mvPosition.z;\n vAir=mvPosition.xyz*mat3(viewMatrix);\n#endif';
  C.fog_pars_fragment = `#ifdef USE_FOG
    uniform vec3 fogColor;uniform float fogDensity;uniform vec3 airSun,airGlow;uniform vec2 airLow;varying float vFogDepth;varying vec3 vAir;
    vec4 air(){float d=length(vAir),k=airLow.y*vAir.y,w=abs(k)<.001?1.:(1.-exp(-clamp(k,-20.,20.)))/k;float a=airLow.x*exp(-airLow.y*max(cameraPosition.y,0.))*w*d+fogDensity*fogDensity*d*d;
      float s=max(dot(vAir/max(d,.001),airSun),0.);return vec4(fogColor+airGlow*(s*s*.35+pow(s,14.)*.6),1.-exp(-a));}
  #endif`;
  C.fog_fragment = '#ifdef USE_FOG\n vec4 hz=air(); gl_FragColor.rgb=mix(gl_FragColor.rgb,hz.rgb,hz.a);\n#endif';
  THREE.Material.prototype.onBeforeCompile = function (s) { Object.assign(s.uniforms, AIR); };
}

const BUMP = `vec3 bumped(vec3 n,float h,float k){vec3 p=-vViewPosition,sx=dFdx(p),sy=dFdy(p),r1=cross(sy,n),r2=cross(n,sx);float det=dot(sx,r1)*faceDirection;vec3 g=sign(det)*(dFdx(h)*r1+dFdy(h)*r2)*k;float e=length(g),m=abs(det)*.45;return abs(det)<1e-12?n:normalize(n-g/abs(det)*(e>m?m/e:1.));}
  float lum(vec3 c){return dot(c,vec3(.3,.59,.11));}\n`;
const inject = (m, key, uniforms, pars, body, vPars = '', vBody = '') => {
  m.onBeforeCompile = s => { Object.assign(s.uniforms, AIR, uniforms);
    if (vPars) s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + vPars).replace('#include <begin_vertex>', '#include <begin_vertex>\n' + vBody);
    s.fragmentShader = s.fragmentShader.replace('void main() {', pars + BUMP.replace(/faceDirection/, '(gl_FrontFacing?1.:-1.)') + 'void main() {').replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + body); };
  m.customProgramCacheKey = () => key; return m;
};
// World surfaces: photo detail by facing direction, frost creeping up walls, snow lying on whatever faces up
export function layer(m, { detail = 'concrete', scale = .3, amount = 1, snow = 1, bump = .03, base = 1.55 } = {}) {
  if (!REAL) return m;
  return inject(m, 'layer', { lDetail: { value: T[detail] }, lSnow: { value: T.snow }, lK: { value: new THREE.Vector4(scale, amount, snow, bump) }, lBase: { value: base } }, 'uniform sampler2D lDetail,lSnow;uniform vec4 lK,airIn;uniform float lBase;\n', `{
    vec3 wp=cameraPosition+vAir,wn=inverseTransformDirection(normal,viewMatrix),an=abs(wn);
    vec2 q=an.y>.6?wp.xz:an.x>an.z?wp.zy:wp.xy;vec3 dt=texture2D(lDetail,q*lK.x).rgb;
    float n1=texture2D(lSnow,wp.xz*.021).g,n2=texture2D(lDetail,q*lK.x*.23+.37).g;vec3 sn=texture2D(lSnow,wp.xz*.23).rgb;
    diffuseColor.rgb*=mix(vec3(1.),dt*lBase*(.75+.5*n2),lK.y);
    bool inside=wp.y<4.1&&wp.x>airIn.x&&wp.x<airIn.y&&wp.z>airIn.z&&wp.z<airIn.w;
    float lie=smoothstep(.42,.72,wn.y+(n2-.5)*.5)*smoothstep(.56-lK.z*.16,.62-lK.z*.08,n1+(n2-.4)*.12+(lK.z>1.?.3:0.)),drift=(1.-smoothstep(.0,.75,wp.y+(n2-.4)*1.1))*step(wn.y,.5)*.75;
    float c=inside?0.:clamp(lie+drift*min(lK.z,1.),0.,1.);
    float near=1./(1.+vFogDepth*vFogDepth*.006);normal=bumped(normal,mix(lum(texture2D(lDetail,q*lK.x,1.4).rgb)*lK.w,lum(texture2D(lSnow,wp.xz*.23,2.6).rgb)*.06,c),near);diffuseColor.rgb=mix(diffuseColor.rgb,sn*1.12,c);roughnessFactor=mix(roughnessFactor,.95,c);metalnessFactor*=1.-c;
    totalEmissiveRadiance*=1.-c;}`);
}
// Weapons, gear and bodies: photo surface wrapped from three sides, paint rubbed to bare steel along the edges
export function wrap(m, { detail = 'paint', scale = 4, bump = .004, wear = 1, base = 1.5, sat = .85 } = {}) {
  if (!REAL) return m;
  return inject(m, 'wrap', { wDetail: { value: T[detail] }, wK: { value: new THREE.Vector4(scale, bump, wear, base) }, wSat: { value: sat } }, 'uniform sampler2D wDetail;uniform vec4 wK;uniform float wSat;varying vec3 vOP,vON;\n', `{
    vec3 a=pow(abs(normalize(vON)),vec3(4.));a/=a.x+a.y+a.z;vec3 p=vOP*wK.x;
    vec3 dt=texture2D(wDetail,p.zy,.7).rgb*a.x+texture2D(wDetail,p.xz,.7).rgb*a.y+texture2D(wDetail,p.xy,.7).rgb*a.z;float l=lum(dt);
    vec3 un=abs(normalize(vON));float edge=(1.-max(un.x,max(un.y,un.z)))*3.4;edge=clamp(edge,0.,1.)*smoothstep(.2,.5,l+.12)*wK.z;float bare=clamp(max(edge*.55,smoothstep(.62,.8,l)*.85*wK.z),0.,1.);
    diffuseColor.rgb=mix(vec3(lum(diffuseColor.rgb)),diffuseColor.rgb,wSat);diffuseColor.rgb*=dt*wK.w;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.42,.41,.39)*(.5+l),bare);metalnessFactor=mix(metalnessFactor,.95,bare);roughnessFactor=mix(roughnessFactor*(1.15-l*.35),.34,bare);
    vec2 bq=un.y>un.x&&un.y>un.z?p.xz:un.x>un.z?p.zy:p.xy;normal=bumped(normal,lum(texture2D(wDetail,bq,2.4).rgb)*wK.y,1.);}`, 'varying vec3 vOP,vON;', 'vOP=position;vON=normal;');
}

// Colour picture first, then a small blurred copy of the bright parts, then grading
export class PhotoScreen {
  constructor(r) {
    this.r = r; const half = { type: THREE.HalfFloatType }; this.rt = new THREE.WebGLRenderTarget(4, 4, { ...half, samples: 4 }); this.a = new THREE.WebGLRenderTarget(4, 4, { ...half, depthBuffer: false }); this.b = this.a.clone();
    const V = 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}', M = (u, f) => new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: u, vertexShader: V, fragmentShader: f });
    this.pick = M({ t: { value: this.rt.texture }, p: { value: new THREE.Vector2() } }, 'uniform sampler2D t;uniform vec2 p;varying vec2 v;void main(){vec3 c=min(max((texture2D(t,v+p).rgb+texture2D(t,v-p).rgb+texture2D(t,v+p*vec2(1.,-1.)).rgb+texture2D(t,v+p*vec2(-1.,1.)).rgb)*.25,0.),vec3(6.));float l=max(c.r,max(c.g,c.b));gl_FragColor=vec4(c*smoothstep(.85,1.7,l),1.);}');
    this.blur = M({ t: { value: null }, p: { value: new THREE.Vector2() } }, 'uniform sampler2D t;uniform vec2 p;varying vec2 v;void main(){vec3 c=texture2D(t,v).rgb*.227;c+=(texture2D(t,v+p*1.385).rgb+texture2D(t,v-p*1.385).rgb)*.316;c+=(texture2D(t,v+p*3.231).rgb+texture2D(t,v-p*3.231).rgb)*.0703;gl_FragColor=vec4(c,1.);}');
    this.mix = M({ t: { value: this.rt.texture }, g: { value: this.a.texture }, k: { value: 0 }, flat_: { value: 1 } }, `uniform sampler2D t,g;uniform float k,flat_;varying vec2 v;float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
      void main(){vec3 c=texture2D(t,v).rgb+texture2D(g,v).rgb*.55*flat_;gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      c=gl_FragColor.rgb;float l=dot(c,vec3(.3,.59,.11));c+=mix(vec3(-.012,.0,.03),vec3(.03,.008,-.03),smoothstep(.1,.75,l));c=mix(vec3(l),c,1.08);c=mix(c,c*c*(3.-2.*c),.35);
      vec2 q=v-.5;c*=1.-dot(q,q)*.55*flat_;c+=(h(gl_FragCoord.xy+k)-.5)*.028*flat_;gl_FragColor=vec4(c,1.);}`);
    this.q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mix); this.q.frustumCulled = false; this.s = new THREE.Scene(); this.s.add(this.q); this.c = new THREE.Camera(); this.glow = true;
  }
  size(w, h) { this.rt.setSize(w, h); const a = Math.max(2, w >> 2), b = Math.max(2, h >> 2); this.a.setSize(a, b); this.b.setSize(a, b); this.pick.uniforms.p.value.set(1 / w, 1 / h); this.w = a; this.h = b; }
  pass(m, to) { this.q.material = m; this.r.setRenderTarget(to); this.r.render(this.s, this.c); }
  render(scene, cam) {
    this.r.setRenderTarget(this.rt); this.r.render(scene, cam); const u = this.blur.uniforms;
    this.pass(this.pick, this.a); if (this.glow) for (const k of [1, 2.2]) { u.t.value = this.a.texture; u.p.value.set(k / this.w, 0); this.pass(this.blur, this.b); u.t.value = this.b.texture; u.p.value.set(0, k / this.h); this.pass(this.blur, this.a); }
    this.mix.uniforms.k.value = Math.random() * 50; this.pass(this.mix, null);
  }
}
