// Aira Lab — interactive 3D mascot hero
// models/aira-3d-web.glb is a real 3D bust built from the character art + an AI depth map
// (tools/build_3d.py). The page textures it with assets/aira-color.webp and adds:
//   • head that turns on the neck toward the pointer, body that swivels when dragged
//   • skin you can grab and pull out in 3D (cheeks!), with a jelly spring back
//   • eyes that follow, blink and wink; expression stages from Calm to Furious
import * as THREE from 'three';
import { GLTFLoader } from './vendor/loaders/GLTFLoader.js';

const canvas = document.getElementById('mascot');
const stage = document.getElementById('stage');
const bubble = document.getElementById('bubble');
const sun = document.getElementById('sun');
const moodBar = document.getElementById('moodBar');
const moodPct = document.getElementById('moodPct');
const pokesEl = document.getElementById('pokes');
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- image facts (pixel coords in the 1122×1402 art) ---------- */
const IMG = { w: 1122, h: 1402 };
const EYE_L = { c: [434, 501], r: [52, 38] };
const EYE_R = { c: [622, 462], r: [55, 37] };
const EYE_ANGLE = -0.2;           // head is tilted, so eyes sit on a slanted line
const REGIONS = [                 // click targets (pixel boxes)
  { name: 'nose',  x: [480, 580], y: [500, 580] },
  { name: 'eyes',  x: [380, 680], y: [420, 545] },
  { name: 'smile', x: [460, 650], y: [580, 650] },
  { name: 'badge', x: [620, 790], y: [1150, 1250] },
  { name: 'sleeve', x: [960, 1080], y: [1200, 1330] },
  { name: 'hair',  x: [180, 920], y: [30, 400] },
  { name: 'hoodie', x: [0, 1122], y: [700, 1402] },
];

/* ---------- renderer ---------- */
/* stat counters */
document.querySelectorAll('[data-count]').forEach((el) => {
  const end = +el.dataset.count, t0 = performance.now();
  const step = (t) => {
    const k = Math.min(1, (t - t0) / 1600);
    el.textContent = Math.round(end * (1 - Math.pow(1 - k, 3)));
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
});

// a plain picture of Aira shows while the 3D model loads, and stays if 3D can't run here
const poster = document.createElement('img');
poster.className = 'poster'; poster.alt = 'Aira, the Aira Lab mascot';
stage.insertBefore(poster, canvas);
fetch('assets/aira-color.webp').then(r => r.blob()).then(b => { poster.src = URL.createObjectURL(b); }).catch(() => {});
const no3d = (why) => {
  console.warn('3D off:', why);
  bubble.textContent = 'Hi, I’m Aira! (Your browser can’t show my 3D side 😅)';
  canvas.style.display = 'none';
  throw new Error('WebGL unavailable');
};
const probe = document.createElement('canvas');
if (!(probe.getContext('webgl2') || probe.getContext('webgl'))) no3d('no WebGL');
let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }); } catch (e) { no3d(e); }
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(25, 1, 0.1, 50);
const TAN = Math.tan(THREE.MathUtils.degToRad(12.5));

// images are fetched and handed to three.js as blob: URLs (works on strict hosts too)
const loader = new THREE.TextureLoader();
const colorTex = new THREE.Texture(), depthTex = new THREE.Texture();
const loadInto = async (tex, url) => {
  const res = await fetch(url);
  if (!res.ok) throw new Error(url + ' ' + res.status);
  const blobUrl = URL.createObjectURL(await res.blob());
  const t = await loader.loadAsync(blobUrl);
  tex.image = t.image; tex.needsUpdate = true;
};
let front = null, back = null;
// glTF JSON (buffer as base64 inside) -> GLB bytes, so nothing is fetched from a data: address
function gltfJsonToGlb(json) {
  const uri = json.buffers[0].uri;
  const raw = atob(uri.slice(uri.indexOf(',') + 1));
  delete json.buffers[0].uri;
  const pad4 = (n) => (n + 3) & ~3;
  const jsonBytes = new TextEncoder().encode(JSON.stringify(json));
  const jl = pad4(jsonBytes.length), bl = pad4(raw.length);
  const out = new ArrayBuffer(12 + 8 + jl + 8 + bl);
  const dv = new DataView(out), u8 = new Uint8Array(out);
  dv.setUint32(0, 0x46546c67, true); dv.setUint32(4, 2, true); dv.setUint32(8, out.byteLength, true);
  dv.setUint32(12, jl, true); dv.setUint32(16, 0x4e4f534a, true);
  u8.set(jsonBytes, 20); u8.fill(0x20, 20 + jsonBytes.length, 20 + jl);
  dv.setUint32(20 + jl, bl, true); dv.setUint32(24 + jl, 0x004e4942, true);
  for (let i = 0; i < raw.length; i++) u8[28 + jl + i] = raw.charCodeAt(i);
  return out;
}
const loadModel = async () => {
  // .glb on a normal web host; the same model as glTF JSON where .glb isn't served
  let res = await fetch('models/aira-3d-web.glb');
  let buf;
  if (res.ok) buf = await res.arrayBuffer();
  else buf = gltfJsonToGlb(await (await fetch('models/aira-3d-web.gltf.json')).json());
  const gltf = await new GLTFLoader().parseAsync(buf, '');
  gltf.scene.traverse((o) => {
    if (!o.isMesh) return;
    if (o.name.startsWith('Front')) { front = o; o.material = material; }
    else { back = o; o.material = backMaterial; }
  });
  bust.add(gltf.scene);
};
Promise.all([loadInto(colorTex, 'assets/aira-color.webp'), loadInto(depthTex, 'assets/aira-depth.png'), loadModel()])
  .then(() => { ready = true; stage.classList.add('loaded'); poster.classList.add('gone'); })
  .catch((e) => { console.error(e); bubble.textContent = 'Couldn’t load Aira 😢'; });
for (const t of [colorTex, depthTex]) {
  t.colorSpace = THREE.NoColorSpace;   // shader writes the art's own sRGB values straight out
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.anisotropy = 4;
}
let ready = false;

// shared vertex shader: pulls the skin out in 3D and turns the head on the neck
const DEFORM_VERT = /* glsl */`
  uniform vec4 uGrab[2];
  uniform vec2 uImg, uHead;
  uniform float uS;
  varying vec2 vPx;
  varying vec3 vN;
  varying vec3 vCol;
  mat3 rotY(float a) { float c = cos(a), s = sin(a); return mat3(c, 0., -s, 0., 1., 0., s, 0., c); }
  mat3 rotX(float a) { float c = cos(a), s = sin(a); return mat3(1., 0., 0., 0., c, s, 0., -s, c); }
  void main() {
    vec3 p = position;
    vec3 n = normal;
    vec2 px = vec2(p.x / uS + uImg.x * 0.5, uImg.y - p.y / uS);   // image pixel under this vertex
    vPx = px;
    #ifdef USE_COLOR
      vCol = color.rgb;
    #else
      vCol = vec3(1.0);
    #endif
    for (int i = 0; i < 2; i++) {
      vec2 g = uGrab[i].xy, D = uGrab[i].zw;
      float w = exp(-dot(px - g, px - g) / (2.0 * 70.0 * 70.0));
      p.xy += vec2(D.x, -D.y) * uS * w;
      p.z += length(D) * uS * w * 0.45;
    }
    float h = smoothstep(735.0, 640.0, px.y);                        // 1 = head, 0 = body
    vec3 pivot = vec3(0.0, (uImg.y - 700.0) * uS, 0.0);
    mat3 R = rotY(uHead.x * h) * rotX(uHead.y * h);
    p = pivot + R * (p - pivot);
    n = R * n;
    vN = normalize(normalMatrix * n);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }
`;

const uniforms = {
  uColor: { value: colorTex },
  uDepth: { value: depthTex },
  uImg: { value: new THREE.Vector2(IMG.w, IMG.h) },
  uMouse: { value: new THREE.Vector2() },     // parallax / light direction
  uLook: { value: new THREE.Vector2() },      // where the eyes look
  uBlink: { value: new THREE.Vector2() },     // left, right (0 open … 1 shut)
  uEyeL: { value: new THREE.Vector4(...EYE_L.c, ...EYE_L.r) },
  uEyeR: { value: new THREE.Vector4(...EYE_R.c, ...EYE_R.r) },
  uEyeAngle: { value: EYE_ANGLE },
  uGlitch: { value: 0 },
  uFocus: { value: 0 },
  uLightCol: { value: new THREE.Color('#ff7a3c') },
  uTime: { value: 0 },
  uHead: { value: new THREE.Vector2() },          // head yaw, pitch (radians)
  uS: { value: 2 / IMG.h },                       // model units per image pixel
  uGrab: { value: [new THREE.Vector4(), new THREE.Vector4()] },   // xy grab point, zw pull (image px)
  uAnger: { value: 0 },
  uWorry: { value: 0 },
  uWide: { value: 0 },
  uEyesOn: { value: 1 },
  uSkinL: { value: new THREE.Vector3(172, 100, 65).divideScalar(255) },
  uSkinR: { value: new THREE.Vector3(179, 106, 69).divideScalar(255) },
};

const material = new THREE.ShaderMaterial({
  uniforms,
  vertexShader: DEFORM_VERT,
  fragmentShader: /* glsl */`
    uniform sampler2D uColor, uDepth;
    uniform vec2 uImg, uMouse, uLook, uBlink;
    uniform vec4 uEyeL, uEyeR;
    uniform float uEyeAngle, uGlitch, uFocus, uTime, uAnger, uWorry, uWide, uEyesOn;
    uniform vec4 uGrab[2];
    uniform vec3 uLightCol, uSkinL, uSkinR;
    varying vec2 vPx;
    varying vec3 vN;

    vec2 toPx(vec2 uv) { return vec2(uv.x, 1.0 - uv.y) * uImg; }
    vec2 toUv(vec2 px) { px /= uImg; return vec2(px.x, 1.0 - px.y); }
    mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }

    // eye: moves the iris toward uLook and draws an eyelid for blinks
    void eye(vec2 px, vec4 E, float blink, float side, vec3 skinCol, inout vec2 samplePx, inout float lid, inout float lash, inout vec3 lidCol) {
      vec2 c = E.xy, r = E.zw;
      vec2 p = rot(-uEyeAngle) * (px - c);
      vec2 q = p / r;
      float L = length(q);
      float f = smoothstep(1.05, 0.25, L);
      samplePx -= rot(uEyeAngle) * vec2(uLook.x * 10.0, -uLook.y * 6.0) * f;
      if (blink > 0.01) {
        vec2 qb = q / vec2(1.22, 1.3);                       // lid is a bit bigger than the eye
        float Lb = length(qb);
        float edge = mix(-1.35, 0.9, blink) + mix(0.35, -0.4, blink) * q.x * q.x + uAnger * 0.55 * side * q.x;
        float inside = smoothstep(1.0, 0.82, Lb);
        float l = smoothstep(edge + 0.05, edge - 0.05, q.y) * inside;
        if (l > lid) {
          lid = l;
          float shade = mix(0.78, 1.0, smoothstep(0.0, 0.9, edge - q.y));   // crease shadow near the lashes
          lidCol = skinCol * shade * (1.0 - 0.06 * q.x * q.x);
        }
        lash = max(lash, smoothstep(0.14, 0.04, abs(q.y - edge)) * smoothstep(1.0, 0.75, Lb) * smoothstep(0.3, 0.7, blink));
      }
    }

    void main() {
      vec2 px = vPx;

      // redness where the skin is being pulled (the pull itself moves the 3D surface)
      float pinch = 0.0;
      for (int i = 0; i < 2; i++) {
        vec2 g = uGrab[i].xy, D = uGrab[i].zw;
        float w = exp(-dot(px - g, px - g) / (2.0 * 70.0 * 70.0));
        pinch = max(pinch, w * clamp(length(D) / 110.0, 0.0, 1.0));
      }

      // angry face: brows pinch down, mouth corners drop (gritted teeth)
      if (uAnger > 0.001) {
        vec2 a = vec2(0.0);
        a += vec2( 10.0, 22.0) * exp(-dot(px - vec2(495.0, 418.0), px - vec2(495.0, 418.0)) / 2400.0);
        a += vec2(-10.0, 24.0) * exp(-dot(px - vec2(540.0, 386.0), px - vec2(540.0, 386.0)) / 2400.0);
        a += vec2(  6.0, 24.0) * exp(-dot(px - vec2(476.0, 622.0), px - vec2(476.0, 622.0)) / 1300.0);
        a += vec2( -8.0, 32.0) * exp(-dot(px - vec2(630.0, 582.0), px - vec2(630.0, 582.0)) / 1300.0);
        a += vec2(  0.0, -6.0) * exp(-dot(px - vec2(552.0, 640.0), px - vec2(552.0, 640.0)) / 1500.0);
        px -= a * uAnger;
      }
      // worried: inner brows lift, mouth corners sag
      if (uWorry > 0.001) {
        vec2 a = vec2(0.0);
        a += vec2(0.0, -16.0) * exp(-dot(px - vec2(495.0, 418.0), px - vec2(495.0, 418.0)) / 2400.0);
        a += vec2(0.0, -18.0) * exp(-dot(px - vec2(545.0, 384.0), px - vec2(545.0, 384.0)) / 2400.0);
        a += vec2(4.0, 16.0) * exp(-dot(px - vec2(476.0, 622.0), px - vec2(476.0, 622.0)) / 1300.0);
        a += vec2(-6.0, 26.0) * exp(-dot(px - vec2(630.0, 582.0), px - vec2(630.0, 582.0)) / 1300.0);
        px -= a * uWorry;
      }
      // surprised: eyes grow, brows jump up
      if (uWide > 0.001) {
        for (int i = 0; i < 2; i++) {
          vec2 c = i == 0 ? uEyeL.xy : uEyeR.xy;
          float f = exp(-dot(px - c, px - c) / (2.0 * 62.0 * 62.0));
          px = c + (px - c) * (1.0 - 0.3 * uWide * f);
        }
        vec2 a = vec2(0.0);
        a += vec2(0.0, -20.0) * exp(-dot(px - vec2(440.0, 425.0), px - vec2(440.0, 425.0)) / 3500.0);
        a += vec2(0.0, -22.0) * exp(-dot(px - vec2(610.0, 372.0), px - vec2(610.0, 372.0)) / 3500.0);
        px -= a * uWide;
      }
      vec2 spx = px;
      vec3 lidCol = vec3(0.0);
      float lid = 0.0, lash = 0.0;
      if (uEyesOn > 0.5) {
        eye(px, uEyeL, max(uBlink.x, uAnger * 0.42), 1.0, uSkinL, spx, lid, lash, lidCol);
        eye(px, uEyeR, max(uBlink.y, uAnger * 0.42), -1.0, uSkinR, spx, lid, lash, lidCol);
      }

      // glitch: slice offsets + RGB split
      if (uGlitch > 0.001) {
        float band = floor(px.y / 18.0);
        float n = fract(sin(band * 91.7 + floor(uTime * 14.0) * 7.3) * 4375.5);
        spx.x += (n - 0.5) * 40.0 * uGlitch * step(0.6, n);
      }
      vec4 col = texture2D(uColor, toUv(spx));
      if (uGlitch > 0.001) {
        col.r = texture2D(uColor, toUv(spx + vec2(8.0, 0.0) * uGlitch)).r;
        col.b = texture2D(uColor, toUv(spx - vec2(8.0, 0.0) * uGlitch)).b;
      }

      // eyelids
      if (lid > 0.0) {
        col.rgb = mix(col.rgb, lidCol, lid);
      }
      // skin goes red: where it is pinched, and all over the face when angry
      float skin = smoothstep(0.08, 0.2, col.r - col.b) * step(col.b, col.g) * smoothstep(0.25, 0.45, col.r);
      float face = exp(-dot(px - vec2(560.0, 530.0), px - vec2(560.0, 530.0)) / (2.0 * 190.0 * 190.0));
      float red = clamp(pinch * 0.45 + uAnger * 0.42 * face, 0.0, 0.6) * skin;
      col.rgb = mix(col.rgb, col.rgb * vec3(1.18, 0.7, 0.66), red);
      col.rgb = mix(col.rgb, vec3(0.07, 0.04, 0.03), lash * 0.92);

      // light that follows the cursor, using the model's real normals
      if (col.a < 0.6) discard;
      vec3 n = normalize(vN);
      vec3 Ld = normalize(vec3(uMouse.x, uMouse.y, 0.8));
      float diff = max(dot(n, Ld), 0.0);
      col.rgb *= 0.86 + 0.2 * diff;
      col.rgb += uLightCol * pow(1.0 - max(n.z, 0.0), 3.0) * max(dot(n.xy, Ld.xy), 0.0) * 0.25 * smoothstep(0.85, 1.0, col.a);

      // focus spotlight on the face
      if (uFocus > 0.001) {
        float s = smoothstep(260.0, 120.0, distance(px, vec2(540.0, 500.0)));
        col.rgb *= mix(1.0, 0.25 + 0.75 * s, uFocus);
      }
      gl_FragColor = vec4(col.rgb, 1.0);
    }
  `,
});

const backMaterial = new THREE.ShaderMaterial({
  uniforms,
  side: THREE.DoubleSide,                         // fills the outline gap when swivelled
  vertexColors: true,
  vertexShader: DEFORM_VERT,
  fragmentShader: /* glsl */`
    uniform vec2 uMouse;
    varying vec3 vN;
    varying vec3 vCol;
    void main() {
      vec3 n = normalize(vN);
      float diff = max(dot(n, normalize(vec3(uMouse.x, uMouse.y, 0.8))), 0.0);
      gl_FragColor = vec4(vCol * (0.6 + 0.5 * diff), 1.0);
    }
  `,
});

const PLANE_H = 2, PLANE_W = PLANE_H * IMG.w / IMG.h;
const bust = new THREE.Group();                    // pivot at the bottom (for squash & stretch)
const rig = new THREE.Group();
rig.add(bust);
scene.add(rig);

// zig-zag energy waves either side of the head (the squiggles in the sketch)
const waveMat = new THREE.MeshBasicMaterial({ color: 0x9fe3c6 });
const waves = [];
for (const s of [-1, 1]) {
  const pts = [];
  for (let i = 0; i <= 6; i++) pts.push(new THREE.Vector3((i % 2 ? 0.09 : -0.09), i * 0.07, 0));
  const w = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 80, 0.009, 8), waveMat);
  w.position.set(s * 0.78, 1.25, -0.15);
  rig.add(w); waves.push(w);
}

/* ---------- state ---------- */
const pointer = new THREE.Vector2();
const look = new THREE.Vector2();
const idle = new THREE.Vector2();
let lastMove = performance.now();
let blink = { l: 0, r: 0, tl: 0, tr: 0 }, nextBlink = performance.now() + 2500, blinkEnd = 0, winkUntil = 0, winkSide = 'l';
let squash = { s: 1, v: 0 }, spin = { a: 0, v: 0 };
let zoom = 0, zoomT = 0, glitch = 0, glitchT = 0, focus = 0, focusT = 0;
let activeMood = null, designTick = 0, designIdx = 0;

const say = (text) => {
  bubble.textContent = text;
  bubble.classList.remove('pop'); void bubble.offsetWidth; bubble.classList.add('pop');
  setTimeout(() => bubble.classList.remove('pop'), 250);
};
const setMood = (delta) => {                       // the meter shows Aira's patience
  patience = Math.max(0, Math.min(100, patience + delta));
  moodBar.style.width = patience + '%';
  moodBar.style.background = patience > 60 ? '#9fe3c6' : patience > 20 ? '#ffb547' : '#ff3b2c';
  moodPct.textContent = Math.round(patience) + '%';
};
const boing = (amt = 0.06) => { squash.v -= amt; };
const wink = (side = 'l', ms = 700) => { winkSide = side; winkUntil = performance.now() + ms; };

addEventListener('pointermove', (e) => {
  pointer.set((e.clientX / innerWidth) * 2 - 1, -((e.clientY / innerHeight) * 2 - 1));
  lastMove = performance.now();
});

const ray = new THREE.Raycaster();

/* grab & pull the skin (face) — drag to swivel (body) — tap to poke */
const CHEEKS = [[430, 590], [670, 555]];
const MAX_PULL = 120;
const grabs = [0, 1].map(() => ({ id: null, g: new THREE.Vector2(), D: new THREE.Vector2(), V: new THREE.Vector2(), T: new THREE.Vector2(), sx: 0, sy: 0, cheek: false }));
let down = null;            // swivel / tap state for the body
let patience = 100, pulls = 0, lastPull = 0, stageKey = 'calm';
const fx = { anger: 0, worry: 0, wide: 0 };          // smoothed fake-expression amounts
const sheetName = document.getElementById('sheetName');

// expression stages, worst last. Lines escalate like the reference.
const STAGES = [
  { key: 'calm',      label: 'Calm',      min: 80, fx: {},                       line: 'Okay… we’re cool. 😤' },
  { key: 'wince',     label: 'Wince',     min: 60, fx: { anger: 0.25 }, winkL: true, line: 'Ai! Not the cheeks! 😣' },
  { key: 'worried',   label: 'Worried',   min: 40, fx: { worry: 1 },              line: 'Arre… you paid for this cheek? 😟' },
  { key: 'surprised', label: 'Surprised', min: 20, fx: { wide: 1 },               line: 'Oh! You have done this before. 😳' },
  { key: 'furious',   label: 'Furious',   min: -1, fx: { anger: 1 },              line: 'Count to ten, Aira. Count to ten. 😡' },
];
// Optional real expression art: drop files in assets/expressions/ (see tools/prepare_art.py)
// e.g. furious.webp + furious-depth.png. Missing files fall back to the shader-made faces.
const exprArt = {};
const baseArt = { color: colorTex, depth: depthTex };
for (const st of STAGES.slice(1)) {
  const c = new THREE.Texture(), d = new THREE.Texture();
  for (const t of [c, d]) { t.colorSpace = THREE.NoColorSpace; t.minFilter = THREE.LinearMipmapLinearFilter; }
  Promise.all([loadInto(c, `assets/expressions/${st.key}.webp`), loadInto(d, `assets/expressions/${st.key}-depth.png`)])
    .then(() => { exprArt[st.key] = { color: c, depth: d }; if (stageKey === st.key) applyStage(st, true); })
    .catch(() => {});
}
function applyStage(st, quiet) {
  const art = exprArt[st.key];
  uniforms.uColor.value = (art || baseArt).color;
  uniforms.uDepth.value = (art || baseArt).depth;
  uniforms.uEyesOn.value = art ? 0 : 1;
  if (sheetName) sheetName.textContent = st.label;
  if (!quiet) { say(st.line); boing(st.key === 'furious' ? 0.09 : 0.05); }
}


let anger = 0;
const vein = document.createElement('div');
vein.className = 'vein'; vein.textContent = '💢'; vein.setAttribute('aria-hidden', 'true');
stage.appendChild(vein);

function hitPx(e) {
  const r = canvas.getBoundingClientRect();
  ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), camera);
  if (!front) return null;
  const hit = ray.intersectObject(front)[0];
  if (!hit) return null;
  const p = front.worldToLocal(hit.point.clone());
  return new THREE.Vector2(p.x / uniforms.uS.value + IMG.w / 2, IMG.h - p.y / uniforms.uS.value);
}
// screen pixels -> image pixels at the bust's distance
const screenToImg = () => IMG.h / (canvas.getBoundingClientRect().height * PLANE_H / (2 * TAN * camera.position.z));

canvas.addEventListener('pointerdown', (e) => {
  canvas.setPointerCapture(e.pointerId);
  const px = hitPx(e);
  if (px && px.y < 760) {                                   // head / face / neck: grab the skin
    const slot = grabs.find(s => s.id === null && s.D.length() < 3) || grabs.find(s => s.id === null);
    if (slot) {
      Object.assign(slot, { id: e.pointerId, sx: e.clientX, sy: e.clientY, moved: 0 });
      slot.g.copy(px); slot.D.set(0, 0); slot.V.set(0, 0); slot.T.set(0, 0);
      slot.cheek = CHEEKS.some(([x, y]) => Math.hypot(px.x - x, px.y - y) < 110);
      return;
    }
  }
  down = { id: e.pointerId, x: e.clientX, moved: 0 };
});
canvas.addEventListener('pointermove', (e) => {
  const slot = grabs.find(s => s.id === e.pointerId);
  if (slot) {
    const k = screenToImg();
    slot.T.set((e.clientX - slot.sx) * k, (e.clientY - slot.sy) * k);
    const len = slot.T.length();
    if (len > 0) slot.T.multiplyScalar(MAX_PULL * Math.tanh(len / MAX_PULL) / len);   // rubbery limit
    slot.moved = Math.max(slot.moved, Math.hypot(e.clientX - slot.sx, e.clientY - slot.sy));
    return;
  }
  if (!down || down.id !== e.pointerId) return;
  const dx = e.clientX - down.x; down.x = e.clientX; down.moved += Math.abs(dx);
  spin.v += dx * 0.004;
});
const release = (e) => {
  const slot = grabs.find(s => s.id === e.pointerId);
  if (slot) {
    slot.id = null;                                        // spring back (jelly wobble) in tick()
    if (slot.moved < 6) { poke(e); return; }
    pulls++; pokesEl.textContent = pulls;
    patience -= (slot.cheek ? 12 : 7) * (0.6 + slot.D.length() / MAX_PULL);
    lastPull = performance.now();
    if (stageKey === 'calm' && patience >= 80) say(slot.cheek ? 'Hehe… my cheeks are stretchy 😅' : 'Hey, that’s attached to me! 😳');
    return;
  }
  if (down && down.id === e.pointerId) {
    if (down.moved < 6) poke(e);
    else { say('Whoa, easy! 😵‍💫'); setMood(3); }
    down = null;
  }
};
canvas.addEventListener('pointerup', release);
canvas.addEventListener('pointercancel', release);

function updatePulls(dt, now) {
  let pull = 0;
  grabs.forEach((s, i) => {
    if (s.id !== null) {
      s.D.lerp(s.T, 1 - Math.pow(1e-4, dt));
      s.V.set(0, 0);
      pull += (s.D.length() / MAX_PULL) * (s.cheek ? 1.0 : 0.55);
    } else {                                               // springy jelly return
      s.V.addScaledVector(s.D, -0.2).multiplyScalar(0.8);
      s.D.add(s.V);
      if (s.D.length() < 0.05 && s.V.length() < 0.05) s.D.set(0, 0);
    }
    uniforms.uGrab.value[i].set(s.g.x, s.g.y, s.D.x, s.D.y);
  });
  if (pull > 0.1) { patience -= dt * 4 * pull; lastPull = now; }
  else if (now - lastPull > 2500) patience += dt * 7;
  patience = Math.max(0, Math.min(100, patience));
  setMood(0);

  const st = STAGES.find(x => patience >= x.min);
  if (st.key !== stageKey) {
    const worse = STAGES.indexOf(st) > STAGES.findIndex(x => x.key === stageKey);
    stageKey = st.key;
    applyStage(st, !worse && st.key !== 'calm');
  }
  const real = !!exprArt[st.key];
  const k = 1 - Math.pow(0.004, dt);
  for (const key of ['anger', 'worry', 'wide']) fx[key] = THREE.MathUtils.lerp(fx[key], real ? 0 : (st.fx[key] || 0), k);
  uniforms.uAnger.value = fx.anger;
  uniforms.uWorry.value = fx.worry;
  uniforms.uWide.value = fx.wide;
  if (st.winkL && !real) { winkSide = 'l'; winkUntil = now + 100; }
  anger = st.key === 'furious' ? 1 : 0;

  vein.style.opacity = st.key === 'furious' ? '1' : '0';
  vein.style.transform = `scale(${1 + Math.sin(now / 90) * 0.06 * anger})`;
}

function poke(e) {
  const px = hitPx(e);
  if (!px) return;
  const { x, y } = px;
  const region = REGIONS.find(g => x >= g.x[0] && x <= g.x[1] && y >= g.y[0] && y <= g.y[1]);
  setMood(2); boing();
  const lines = {
    nose:   ["Boop! That's my nose 👃", () => { blink.tl = blink.tr = 1; setTimeout(() => (blink.tl = blink.tr = 0), 260); }],
    eyes:   ['Hey! Eyes are not buttons 👀', () => { blink.tl = blink.tr = 1; setTimeout(() => (blink.tl = blink.tr = 0), 200); }],
    smile:  ['Thanks, I practise this smile daily 😁', () => wink('r')],
    badge:  ['AL = Aira Lab. We build cool stuff 🧪', () => wink('l')],
    sleeve: ['Limited edition hoodie 😎', () => wink('r')],
    hair:   ['Careful with the hair! Took hours 💇', () => { glitchT = 0.6; setTimeout(() => (glitchT = 0), 250); }],
    hoodie: ['Comfy, right? Mint is my colour 💚', () => wink('l')],
  };
  const [text, act] = lines[region?.name] || ['Hehe, that tickles 😆', () => wink('l')];
  say(text); act();
}

/* keyword list -> moods */
const moodsEl = document.getElementById('moods');
const sunColors = ['#ff5a2c', '#7c5cff', '#00b894', '#ffb547', '#ff4f9a'];
const MOODS = {
  zoom:    { say: 'Zooooom 🔍', on() { zoomT = 1; } },
  stretch: { say: 'Boing boing! 🤸', on() { boing(0.12); } },
  think:   { say: 'Hmm… thinking 🤔', lookAt: [0.7, 0.8] },
  design:  { say: 'Every pixel on purpose 🎨' },
  focus:   { say: 'Focus mode: ON 🎯', on() { focusT = 1; } },
  unique:  { say: 'One of one. ✨', on() { glitchT = 1; wink('l', 900); setTimeout(() => (glitchT = 0), 450); } },
};
moodsEl.querySelectorAll('li').forEach((li) => {
  const key = li.dataset.mood;
  const enter = () => {
    const m = MOODS[key]; activeMood = { key, ...m };
    moodsEl.querySelectorAll('li').forEach(x => x.classList.toggle('on', x === li));
    say(m.say); setMood(3); m.on?.();
  };
  const leave = () => {
    activeMood = null; zoomT = 0; focusT = 0; glitchT = 0;
    li.classList.remove('on'); sun.style.background = '';
    uniforms.uLightCol.value.set('#ff7a3c');
  };
  li.tabIndex = 0;
  li.addEventListener('pointerenter', enter); li.addEventListener('pointerleave', leave);
  li.addEventListener('focus', enter); li.addEventListener('blur', leave);
});

/* ---------- framing ---------- */
let baseZ = 5, viewH = 2;
function resize() {
  const { width, height } = stage.getBoundingClientRect();
  renderer.setSize(width, height, false);
  camera.aspect = width / height;
  // fit the bust's height (desktop) or width (narrow screens), bottom-aligned
  const needH = Math.max(PLANE_H / 0.97, (PLANE_W / 0.98) / camera.aspect);
  baseZ = needH / (2 * TAN);
  viewH = needH;
  camera.updateProjectionMatrix();
}
new ResizeObserver(resize).observe(stage);
resize();

/* ---------- loop ---------- */
const clock = new THREE.Clock();
const lerp = THREE.MathUtils.lerp;
function tick() {
  const dt = Math.min(clock.getDelta(), 0.05), t = clock.elapsedTime, now = performance.now();
  const k = 1 - Math.pow(0.002, dt);

  let target = pointer;
  if (activeMood?.lookAt) target = new THREE.Vector2(...activeMood.lookAt);
  else if (now - lastMove > 3500) {
    if (Math.random() < 0.012) idle.set(Math.random() * 1.6 - 0.8, Math.random() * 1.0 - 0.4);
    target = idle;
  }
  look.lerp(target, k * 0.8);
  uniforms.uMouse.value.copy(look);
  uniforms.uLook.value.set(THREE.MathUtils.clamp(look.x * 1.2, -1, 1), THREE.MathUtils.clamp(look.y * 1.2, -1, 1));

  // blinking / winking
  if (!reduceMotion && now > nextBlink) { blinkEnd = now + 130; nextBlink = now + 2000 + Math.random() * 3500; }
  const blinking = now < blinkEnd;
  const winking = now < winkUntil;
  const tl = Math.max(blink.tl, blinking || (winking && winkSide === 'l') ? 1 : 0);
  const tr = Math.max(blink.tr, blinking || (winking && winkSide === 'r') ? 1 : 0);
  blink.l = lerp(blink.l, tl, 1 - Math.pow(1e-9, dt));
  blink.r = lerp(blink.r, tr, 1 - Math.pow(1e-9, dt));
  uniforms.uBlink.value.set(blink.l, blink.r);

  updatePulls(dt, now);

  // squash & stretch + breathing
  squash.v += (1 - squash.s) * 0.2; squash.v *= 0.82; squash.s += squash.v;
  if (activeMood?.key === 'stretch' && Math.random() < 0.035) boing(0.07);
  const breathe = reduceMotion ? 0 : Math.sin(t * 2.0) * 0.006;
  bust.scale.set(1 / Math.sqrt(squash.s), squash.s + breathe, 1);

  // swivel (drag) + subtle perspective tilt toward the pointer
  spin.v += -spin.a * (down ? 0.0 : 0.03); spin.v *= 0.88; spin.a = THREE.MathUtils.clamp(spin.a + spin.v, -0.6, 0.6);
  rig.rotation.y = look.x * 0.1 + spin.a;
  rig.rotation.x = -look.y * 0.04;
  uniforms.uHead.value.set(look.x * 0.5, -look.y * 0.22);
  rig.position.x = anger > 0.5 && !reduceMotion ? Math.sin(t * 55) * 0.007 * anger : 0;
  rig.position.y = -viewH / 2 + (reduceMotion ? 0 : Math.sin(t * 1.4) * 0.008);

  // waves
  waves.forEach((w, i) => {
    w.scale.x = 1 + Math.sin(t * 3 + i * Math.PI) * 0.35;
    w.position.y = 1.25 + Math.sin(t * 1.2 + i) * 0.03;
  });

  // moods
  zoom = lerp(zoom, zoomT, k * 0.5);
  focus = lerp(focus, focusT, k);
  glitch = lerp(glitch, glitchT, k * 1.5);
  uniforms.uFocus.value = focus;
  uniforms.uGlitch.value = glitch;
  uniforms.uTime.value = t;
  if (activeMood?.key === 'design' && now - designTick > 600) {
    designTick = now; designIdx = (designIdx + 1) % sunColors.length;
    sun.style.background = sunColors[designIdx];
    uniforms.uLightCol.value.set(sunColors[designIdx]);
  }

  // camera: zoom toward the face
  camera.position.set(look.x * 0.05, zoom * 0.35, baseZ - zoom * baseZ * 0.45);
  camera.lookAt(0, zoom * 0.35, 0);

  if (ready) renderer.render(scene, camera);
  requestAnimationFrame(tick);
}
tick();

setTimeout(() => { say('Hi, I’m Aira! Just don’t pull my cheeks 😅'); wink('l', 600); boing(0.05); }, 1200);
