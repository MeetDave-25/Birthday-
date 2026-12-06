// Aira Lab — interactive 3D mascot hero
// Built procedurally with three.js (no model files needed). Swap in a GLB later if you like.
import * as THREE from 'three';
import { RoomEnvironment } from './vendor/RoomEnvironment.js';
import { GLTFLoader } from './vendor/loaders/GLTFLoader.js';

const canvas = document.getElementById('mascot');
const stage = document.getElementById('stage');
const bubble = document.getElementById('bubble');
const sun = document.getElementById('sun');
const moodBar = document.getElementById('moodBar');
const moodPct = document.getElementById('moodPct');
const pokesEl = document.getElementById('pokes');
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- renderer / scene / camera ---------- */
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.6;

const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
const CAM_Z = 10;
camera.position.set(0, 0.1, CAM_Z);

const key = new THREE.DirectionalLight(0xfff1e0, 2.4);
key.position.set(-3, 4, 5);
const rim = new THREE.DirectionalLight(0xff7a3c, 3.0);
rim.position.set(4, 2, -4);
const fill = new THREE.HemisphereLight(0xcfeee2, 0x2a1a12, 0.7);
scene.add(key, rim, fill);

/* ---------- character (Blender-made GLB, see blender/build_mascot.py) ---------- */
const character = new THREE.Group();
scene.add(character);
const rig = {};            // named nodes from the GLB
const mouthMeshes = [];    // meshes carrying Smile / Open / Sad morphs
let ready = false;

new GLTFLoader().load('models/aira.glb', (gltf) => {
  const root = gltf.scene;
  root.traverse((o) => {
    if (o.name) rig[o.name] = rig[o.name] || o;
    if (o.isMesh && o.morphTargetDictionary && 'Smile' in o.morphTargetDictionary) mouthMeshes.push(o);
    if (o.isMesh && o.material) {
      o.material.envMapIntensity = 0.9;
      if (o.material.name === 'Shine') o.material.toneMapped = false;
    }
  });
  for (const k of ['BrowL', 'BrowR']) rig[k].userData.base = rig[k].position.clone();
  rig.Glasses.scale.setScalar(0.001);
  character.add(root);
  ready = true;
  stage.classList.add('loaded');
}, undefined, (err) => { console.error(err); say('Couldn’t load my 3D body 😢'); });

const ancestorNamed = (o, names) => { for (; o; o = o.parent) if (names.includes(o.name)) return o.name; return null; };

// zig-zag energy waves either side of the head (the squiggles in the sketch)
const waveMat = new THREE.MeshStandardMaterial({ color: 0x9fe3c6, emissive: 0x9fe3c6, emissiveIntensity: 0.6, roughness: 0.4 });
const waves = [];
for (const s of [-1, 1]) {
  const pts = [];
  for (let i = 0; i <= 6; i++) pts.push(new THREE.Vector3((i % 2 ? 0.25 : -0.25), i * 0.22, 0));
  const w = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 80, 0.025, 8), waveMat);
  w.position.set(s * 2.0, -0.1, -0.3);
  scene.add(w); waves.push(w);
}

/* ---------- interaction state ---------- */
const pointer = new THREE.Vector2(0, 0);        // -1..1 across the window
const look = new THREE.Vector2(0, 0);           // smoothed
let lastMove = performance.now();
let idleTarget = new THREE.Vector2();

const expr = {      // current -> target lerp
  cur: { lidL: -1.1, lidR: -1.1, browY: 0, browTilt: 0, smile: 0.2, oh: 0, sad: 0, glasses: 0 },
  tgt: { lidL: -1.1, lidR: -1.1, browY: 0, browTilt: 0, smile: 0.2, oh: 0, sad: 0, glasses: 0 },
};
const BASE = { ...expr.tgt };
let blinkUntil = 0, nextBlink = performance.now() + 2000;
let squash = { s: 1, v: 0 };
let spin = { angle: 0, v: 0, extra: 0 };
let camZoom = 0, camZoomTgt = 0;
let mood = 60, pokes = 0;
let exprTimer = 0;
let activeMood = null;

const say = (text) => {
  bubble.textContent = text;
  bubble.classList.remove('pop'); void bubble.offsetWidth; bubble.classList.add('pop');
  setTimeout(() => bubble.classList.remove('pop'), 250);
};
const setMood = (delta) => {
  mood = Math.max(5, Math.min(100, mood + delta));
  moodBar.style.width = mood + '%';
  moodBar.style.background = mood > 80 ? '#ff5a2c' : mood > 40 ? '#9fe3c6' : '#ffb547';
  moodPct.textContent = Math.round(mood) + '%';
};
const express = (patch, ms = 1400) => {
  Object.assign(expr.tgt, BASE, patch);
  clearTimeout(exprTimer);
  if (ms) exprTimer = setTimeout(() => { if (!activeMood) Object.assign(expr.tgt, BASE); }, ms);
};
const boing = (amt = 0.18) => { squash.v -= amt; };

addEventListener('pointermove', (e) => {
  pointer.set((e.clientX / innerWidth) * 2 - 1, -((e.clientY / innerHeight) * 2 - 1));
  lastMove = performance.now();
});

/* drag to spin, click to poke */
let down = null;
canvas.addEventListener('pointerdown', (e) => {
  down = { x: e.clientX, t: performance.now(), moved: 0 };
  canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointermove', (e) => {
  if (!down) return;
  const dx = e.clientX - down.x;
  down.x = e.clientX; down.moved += Math.abs(dx);
  spin.v += dx * 0.004;
});
canvas.addEventListener('pointerup', (e) => {
  if (down && down.moved < 6) poke(e);
  else if (down) { say('Wheeee! 🌀'); setMood(4); }
  down = null;
});

const ray = new THREE.Raycaster();
function poke(e) {
  const r = canvas.getBoundingClientRect();
  ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), camera);
  const hit = ray.intersectObject(character, true)[0];
  if (!hit) return;
  pokes++; pokesEl.textContent = pokes; setMood(6);
  boing(0.22);
  const obj = hit.object;
  const part = ancestorNamed(obj, ['Nose', 'HairTufts', 'HairCap', 'Headphones', 'Badge', 'BadgeText', 'Glasses']);
  if (part === 'Nose') { express({ lidL: -0.55, lidR: -0.55, oh: 1, smile: 0, browY: 0.08 }); say("Hey! That's my nose 👃"); return; }
  if (part === 'HairTufts' || part === 'HairCap') { express({ lidL: -0.5, lidR: -0.5, smile: 0.6, browY: 0.08 }); say('Careful, the hair took 2 hours 💇'); return; }
  if (part === 'Headphones') { express({ smile: 1, lidL: -0.35, lidR: -0.35 }); say('Now playing: lo-fi beats to build to 🎧'); return; }
  if (part === 'Badge' || part === 'BadgeText') { express({ smile: 0.85 }); say('Aira Lab, est. 2026 🧪'); return; }
  const lines = [
    ['Hehe, that tickles 😆', { lidL: -0.35, lidR: -0.35, smile: 1 }],
    ["Wanna build something weird? 😉", { lidL: 1.45, smile: 0.85, browTilt: 0.2 }],
    ['Ooh! A visitor! 👋', { oh: 1, smile: 0, browY: 0.1 }],
    ['I was made in a lab. Literally.', { browY: 0.05, browTilt: -0.25 }],
  ];
  const [text, face] = lines[pokes % lines.length];
  express(face); say(text);
}


/* keyword list -> moods */
const moodsEl = document.getElementById('moods');
const MOODS = {
  zoom:    { say: 'Zooooom 🔍', face: { oh: 1, smile: 0, browY: 0.1, lidL: -1.3, lidR: -1.3 }, zoom: 2.6 },
  stretch: { say: 'Boing boing! 🤸', face: { smile: 1, lidL: -0.4, lidR: -0.4 }, stretch: true },
  think:   { say: 'Hmm… thinking 🤔', face: { browTilt: 0.35, smile: 0, sad: 0.6, lidL: -0.8, lidR: -0.8 }, lookAt: [0.6, 0.6] },
  design:  { say: 'Every pixel on purpose 🎨', face: { smile: 0.85 }, design: true },
  focus:   { say: 'Focus mode: ON 🤓', face: { glasses: 1, browY: -0.03, smile: 0.35 } },
  unique:  { say: 'One of one. ✨', face: { lidL: 1.45, smile: 1 }, spin: true },
};
const sunColors = ['#ff5a2c', '#7c5cff', '#00b894', '#ffb547', '#ff4f9a'];
let designTick = 0, designIdx = 0;

moodsEl.querySelectorAll('li').forEach((li) => {
  const enter = () => {
    const m = MOODS[li.dataset.mood];
    activeMood = m;
    moodsEl.querySelectorAll('li').forEach(x => x.classList.toggle('on', x === li));
    express(m.face, 0); say(m.say); setMood(3);
    camZoomTgt = m.zoom || 0;
    if (m.stretch) boing(0.35);
    if (m.spin) spin.extra += Math.PI * 2;
    if (!m.design) sun.style.background = '';
  };
  const leave = () => {
    activeMood = null; camZoomTgt = 0;
    li.classList.remove('on');
    Object.assign(expr.tgt, BASE);
    sun.style.background = '';
  };
  li.addEventListener('pointerenter', enter);
  li.addEventListener('pointerleave', leave);
  li.addEventListener('focus', enter);
  li.addEventListener('blur', leave);
  li.tabIndex = 0;
});

/* stat counters */
document.querySelectorAll('[data-count]').forEach((el) => {
  const end = +el.dataset.count; const t0 = performance.now();
  const step = (t) => {
    const k = Math.min(1, (t - t0) / 1600);
    el.textContent = Math.round(end * (1 - Math.pow(1 - k, 3)));
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
});

/* ---------- resize ---------- */
function resize() {
  const { width, height } = stage.getBoundingClientRect();
  renderer.setSize(width, height, false);
  camera.aspect = width / height;
  // keep the bust framed on narrow screens
  camera.userData.fit = camera.aspect < 0.75 ? 0.75 / camera.aspect : 1;
  camera.updateProjectionMatrix();
}
new ResizeObserver(resize).observe(stage);
resize();

/* ---------- loop ---------- */
const clock = new THREE.Clock();
const lerp = THREE.MathUtils.lerp;

function tick() {
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.elapsedTime;
  const now = performance.now();
  const k = 1 - Math.pow(0.0015, dt);   // frame-rate independent smoothing

  // where to look: pointer, mood override, or idle wander
  let target = pointer;
  if (activeMood?.lookAt) target = new THREE.Vector2(...activeMood.lookAt);
  else if (now - lastMove > 3500) {
    if (Math.random() < 0.01) idleTarget.set(Math.random() * 1.4 - 0.7, Math.random() * 0.8 - 0.3);
    target = idleTarget;
  }
  look.lerp(target, k * 0.9);

  if (!ready) { renderer.render(scene, camera); requestAnimationFrame(tick); return; }
  const { Head: head, Body: body } = rig;
  // head + eyes follow
  head.rotation.y = look.x * 0.55;
  head.rotation.x = -look.y * 0.3 + Math.sin(t * 1.3) * 0.02;
  head.rotation.z = -look.x * 0.08 + (activeMood?.lookAt ? 0.12 : 0);
  body.rotation.y = look.x * 0.18;
  for (const k of ['EyeL', 'EyeR']) {
    rig[k].rotation.y = look.x * 0.45;
    rig[k].rotation.x = -look.y * 0.35;
  }

  // blinking
  if (now > nextBlink) { blinkUntil = now + 140; nextBlink = now + 1800 + Math.random() * 3500; }
  const blinking = now < blinkUntil && !reduceMotion;

  // expression lerp
  for (const key in expr.cur) expr.cur[key] = lerp(expr.cur[key], expr.tgt[key], k);
  const c = expr.cur;
  rig.LidL.rotation.x = blinking ? 1.45 : c.lidL;
  rig.LidR.rotation.x = blinking ? 1.45 : c.lidR;
  for (const [k, side] of [['BrowL', -1], ['BrowR', 1]]) {
    const brow = rig[k], lid = side < 0 ? rig.LidL : rig.LidR;
    brow.position.y = brow.userData.base.y + c.browY + (lid.rotation.x > 1 ? -0.04 : 0);
    brow.rotation.z = side * -c.browTilt * (side < 0 ? 1 : -0.6);
  }
  for (const m of mouthMeshes) {
    const d = m.morphTargetDictionary, inf = m.morphTargetInfluences;
    inf[d.Smile] = Math.max(0, c.smile) * (1 - c.oh);
    inf[d.Open] = c.oh;
    inf[d.Sad] = c.sad * (1 - c.oh);
  }
  rig.Glasses.scale.setScalar(Math.max(0.001, c.glasses));

  // squash & stretch spring
  squash.v += (1 - squash.s) * 0.18; squash.v *= 0.82; squash.s += squash.v;
  if (activeMood?.stretch && Math.random() < 0.03) boing(0.12);
  const breathe = reduceMotion ? 0 : Math.sin(t * 2) * 0.012;
  character.scale.set(1 / Math.sqrt(squash.s), squash.s + breathe, 1 / Math.sqrt(squash.s));
  character.position.y = (squash.s - 1) * 0.6 + Math.sin(t * 1.6) * 0.04;

  // drag spin with spring back to front
  spin.v += (-spin.angle) * 0.02; spin.v *= 0.9;
  spin.angle += spin.v;
  if (spin.extra > 0) { const d = Math.min(spin.extra, dt * 9); spin.extra -= d; spin.angle += d; if (spin.extra <= 0) spin.angle %= Math.PI * 2; }
  character.rotation.y = spin.angle;

  // waves
  waves.forEach((w, i) => {
    w.scale.x = 1 + Math.sin(t * 3 + i * Math.PI) * 0.35;
    w.position.y = -0.1 + Math.sin(t * 1.2 + i) * 0.1;
    w.rotation.z = Math.sin(t + i) * 0.08;
  });

  // design mood: cycle the sun colour
  if (activeMood?.design && now - designTick > 600) {
    designTick = now; designIdx = (designIdx + 1) % sunColors.length;
    sun.style.background = sunColors[designIdx];
  }

  // camera zoom + parallax
  camZoom = lerp(camZoom, camZoomTgt, k * 0.6);
  const fit = camera.userData.fit || 1;
  camera.position.x = lerp(camera.position.x, look.x * 0.4, k);
  camera.position.y = lerp(camera.position.y, 0.1 + look.y * 0.25 + camZoom * 0.18, k);
  camera.position.z = CAM_Z * fit - camZoom;
  camera.lookAt(0, -0.1 + camZoom * 0.12, 0);

  renderer.render(scene, camera);
  requestAnimationFrame(tick);
}
tick();

// a friendly hello
setTimeout(() => { if (ready) { express({ lidL: 1.45, smile: 1 }, 900); boing(0.2); } say('Hi, I’m Aira! Poke me 👀'); }, 1400);
