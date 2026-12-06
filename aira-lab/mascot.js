// Aira Lab — interactive 3D mascot hero
// Built procedurally with three.js (no model files needed). Swap in a GLB later if you like.
import * as THREE from 'three';
import { RoomEnvironment } from './vendor/RoomEnvironment.js';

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

/* ---------- materials ---------- */
const M = {
  skin: new THREE.MeshPhysicalMaterial({ color: 0xe9a678, roughness: 0.55, clearcoat: 0.15, sheen: 0.4, sheenColor: 0xffc9a8 }),
  hair: new THREE.MeshPhysicalMaterial({ color: 0x1c1512, roughness: 0.45, clearcoat: 0.4 }),
  white: new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.15, clearcoat: 1 }),
  iris: new THREE.MeshPhysicalMaterial({ color: 0x4a2a17, roughness: 0.3, clearcoat: 1 }),
  pupil: new THREE.MeshPhysicalMaterial({ color: 0x050505, roughness: 0.1, clearcoat: 1 }),
  shine: new THREE.MeshBasicMaterial({ color: 0xffffff }),
  mouth: new THREE.MeshPhysicalMaterial({ color: 0x5a1a14, roughness: 0.4 }),
  blush: new THREE.MeshBasicMaterial({ color: 0xff6b6b, transparent: true, opacity: 0.35, depthWrite: false }),
  shirt: new THREE.MeshPhysicalMaterial({ color: 0x9fe3c6, roughness: 0.75, sheen: 1, sheenColor: 0xffffff }),
  glow: new THREE.MeshStandardMaterial({ color: 0x9fe3c6, emissive: 0x9fe3c6, emissiveIntensity: 1.6 }),
  frame: new THREE.MeshPhysicalMaterial({ color: 0x111111, roughness: 0.2, metalness: 0.6, clearcoat: 1 }),
  lens: new THREE.MeshPhysicalMaterial({ color: 0xbfe9ff, transmission: 0.9, roughness: 0.05, thickness: 0.05, transparent: true, opacity: 0.35 }),
  wave: new THREE.MeshStandardMaterial({ color: 0x9fe3c6, emissive: 0x9fe3c6, emissiveIntensity: 0.6, roughness: 0.4 }),
};

const mesh = (geo, mat, parent, pos = [0, 0, 0], scale) => {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(...pos);
  if (scale) m.scale.set(...scale);
  parent.add(m);
  return m;
};
const onSurface = (m, normal) => m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal.clone().normalize());

/* ---------- character ---------- */
const character = new THREE.Group();   // whole bust (drag-spin, squash)
const body = new THREE.Group();
const head = new THREE.Group();
head.position.y = 0.35;
character.add(body, head);
scene.add(character);

// body
mesh(new THREE.CapsuleGeometry(0.85, 0.6, 12, 32), M.shirt, body, [0, -1.95, 0], [1.3, 1, 0.8]);
mesh(new THREE.CylinderGeometry(0.28, 0.32, 0.6, 24), M.skin, body, [0, -0.72, 0]);
const collar = mesh(new THREE.TorusGeometry(0.36, 0.07, 12, 40), M.shirt, body, [0, -0.98, 0.02]);
collar.rotation.x = Math.PI / 2;

// chest badge with logo text
const badgeTex = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#ff5a2c'; g.beginPath(); g.arc(128, 128, 124, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#fff'; g.font = '900 110px "Archivo Black", Arial Black, sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('AL', 128, 136);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
})();
const badge = mesh(new THREE.CircleGeometry(0.2, 40), new THREE.MeshStandardMaterial({ map: badgeTex, roughness: 0.4 }), body, [0.5, -1.45, 0.66]);
onSurface(badge, new THREE.Vector3(0.35, 0.15, 1));

// head
mesh(new THREE.SphereGeometry(1, 64, 48), M.skin, head, [0, 0, 0], [1, 1.05, 0.95]);
for (const s of [-1, 1]) {
  mesh(new THREE.SphereGeometry(0.2, 24, 16), M.skin, head, [s * 0.98, 0, -0.05], [0.5, 1, 0.8]);
}
const nose = mesh(new THREE.SphereGeometry(0.13, 32, 24), M.skin, head, [0, -0.08, 0.95], [1, 0.9, 0.9]);
nose.name = 'nose';

// cheeks
for (const s of [-1, 1]) {
  const n = new THREE.Vector3(s * 0.58, -0.2, 0.75);
  const c = mesh(new THREE.CircleGeometry(0.14, 32), M.blush, head, [s * 0.6, -0.2, 0.775]);
  onSurface(c, n);
}

// eyes (each: socket group -> eyeball group that rotates to look)
const eyes = [];
for (const s of [-1, 1]) {
  const socket = new THREE.Group();
  socket.position.set(s * 0.34, 0.14, 0.78);
  head.add(socket);
  const ball = new THREE.Group();
  socket.add(ball);
  mesh(new THREE.SphereGeometry(0.2, 32, 24), M.white, ball);
  mesh(new THREE.SphereGeometry(0.11, 32, 24), M.iris, ball, [0, 0, 0.155], [1, 1, 0.5]);
  mesh(new THREE.SphereGeometry(0.06, 24, 16), M.pupil, ball, [0, 0, 0.185], [1, 1, 0.45]);
  mesh(new THREE.SphereGeometry(0.022, 12, 8), M.shine, ball, [0.035, 0.04, 0.21]);
  // eyelid: top hemisphere, rotates over the eye to blink
  const lid = mesh(new THREE.SphereGeometry(0.214, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), M.skin, socket);
  // brow
  const brow = mesh(new THREE.CapsuleGeometry(0.045, 0.26, 8, 16), M.hair, head, [s * 0.36, 0.45, 0.86]);
  brow.rotation.z = Math.PI / 2;
  eyes.push({ side: s, socket, ball, lid, brow });
}

// mouth: smile arc + "O" mouth
const smile = mesh(new THREE.TorusGeometry(0.19, 0.045, 12, 40, Math.PI), M.mouth, head, [0, -0.36, 0.86]);
smile.rotation.set(0.25, 0, Math.PI);
const ohMouth = mesh(new THREE.SphereGeometry(0.11, 24, 16), M.mouth, head, [0, -0.42, 0.86], [1, 1.25, 0.5]);
ohMouth.scale.setScalar(0.001);

// hair cap + spikes
const cap = mesh(new THREE.SphereGeometry(1.045, 48, 24, 0, Math.PI * 2, 0, 1.05), M.hair, head, [0, 0.02, -0.02], [1, 1.05, 0.97]);
cap.rotation.x = -0.32;
const spikes = new THREE.Group();
head.add(spikes);
const spikeDefs = [
  [-0.55, 0.85, 0.1, 0.55, -0.6], [0.55, 0.85, 0.1, 0.55, 0.6],
  [-0.3, 0.98, 0.35, 0.5, -0.25], [0.3, 0.98, 0.35, 0.5, 0.25],
  [0, 1.0, 0.45, 0.55, 0], [-0.75, 0.55, -0.1, 0.45, -1.0], [0.75, 0.55, -0.1, 0.45, 1.0],
  [-0.4, 0.85, -0.45, 0.5, -0.4], [0.4, 0.85, -0.45, 0.5, 0.4],
];
for (const [x, y, z, h, tilt] of spikeDefs) {
  const sp = mesh(new THREE.ConeGeometry(0.2, h, 20), M.hair, spikes, [x, y + h * 0.35, z]);
  sp.rotation.set(z * 0.6, 0, -tilt);
}
// the two tall antenna-spikes from the sketch, with glowing "lab" tips
const antennas = [];
for (const s of [-1, 1]) {
  const a = new THREE.Group();
  a.position.set(s * 0.22, 0.95, 0.05);
  a.rotation.z = -s * 0.18;
  head.add(a);
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0), new THREE.Vector3(s * 0.05, 0.45, 0), new THREE.Vector3(s * 0.2, 0.85, 0),
  ]);
  mesh(new THREE.TubeGeometry(curve, 24, 0.06, 12), M.hair, a);
  const tip = mesh(new THREE.SphereGeometry(0.1, 24, 16), M.glow, a, [s * 0.2, 0.88, 0]);
  antennas.push({ group: a, tip, side: s });
}

// glasses (shown for "focus")
const glasses = new THREE.Group();
head.add(glasses);
for (const s of [-1, 1]) {
  mesh(new THREE.TorusGeometry(0.23, 0.025, 12, 40), M.frame, glasses, [s * 0.34, 0.14, 1.0]);
  mesh(new THREE.CircleGeometry(0.22, 32), M.lens, glasses, [s * 0.34, 0.14, 0.99]);
}
mesh(new THREE.CapsuleGeometry(0.02, 0.18, 4, 8), M.frame, glasses, [0, 0.17, 1.02]).rotation.z = Math.PI / 2;
glasses.scale.setScalar(0.001);

// zig-zag energy waves either side of the head (the squiggles in the sketch)
const waves = [];
for (const s of [-1, 1]) {
  const pts = [];
  for (let i = 0; i <= 6; i++) pts.push(new THREE.Vector3((i % 2 ? 0.25 : -0.25), i * 0.22, 0));
  const w = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 80, 0.025, 8), M.wave, scene, [s * 1.85, -0.2, -0.3]);
  waves.push(w);
}

/* ---------- interaction state ---------- */
const pointer = new THREE.Vector2(0, 0);        // -1..1 across the window
const look = new THREE.Vector2(0, 0);           // smoothed
let lastMove = performance.now();
let idleTarget = new THREE.Vector2();

const expr = {      // current -> target lerp
  cur: { lidL: -1.1, lidR: -1.1, browY: 0, browTilt: 0, smile: 1, oh: 0, glasses: 0, blush: 0.35 },
  tgt: { lidL: -1.1, lidR: -1.1, browY: 0, browTilt: 0, smile: 1, oh: 0, glasses: 0, blush: 0.35 },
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
  if (obj === nose) { express({ lidL: 0.2, lidR: 0.2, oh: 1, smile: 0, browY: 0.08 }); say("Hey! That's my nose 👃"); return; }
  if (antennas.some(a => a.tip === obj || a.group.children.includes(obj))) {
    express({ oh: 1, smile: 0, browY: 0.1 }); say('Bzzt! New idea loaded ⚡'); flashAntennas(); return;
  }
  const lines = [
    ['Hehe, that tickles 😆', { lidL: 0.5, lidR: 0.5, smile: 1.3, blush: 0.7 }],
    ["Wanna build something weird? 😉", { lidL: 1.45, smile: 1.2, browTilt: 0.2 }],
    ['Ooh! A visitor! 👋', { oh: 1, smile: 0, browY: 0.1 }],
    ['I was made in a lab. Literally.', { browY: 0.05, browTilt: -0.25 }],
  ];
  const [text, face] = lines[pokes % lines.length];
  express(face); say(text);
}

let antennaFlash = 0;
const flashAntennas = () => { antennaFlash = 1; };

/* keyword list -> moods */
const moodsEl = document.getElementById('moods');
const MOODS = {
  zoom:    { say: 'Zooooom 🔍', face: { oh: 1, smile: 0, browY: 0.1, lidL: -1.3, lidR: -1.3 }, zoom: 2.6 },
  stretch: { say: 'Boing boing! 🤸', face: { smile: 1.3, lidL: 0.4, lidR: 0.4 }, stretch: true },
  think:   { say: 'Hmm… thinking 🤔', face: { browTilt: 0.35, smile: 0.4, lidL: -0.6, lidR: -0.6 }, lookAt: [0.6, 0.6] },
  design:  { say: 'Every pixel on purpose 🎨', face: { smile: 1.2, blush: 0.6 }, design: true },
  focus:   { say: 'Focus mode: ON 🤓', face: { glasses: 1, browY: -0.03, smile: 0.6 } },
  unique:  { say: 'One of one. ✨', face: { lidL: 1.45, smile: 1.3, blush: 0.6 }, spin: true },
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

  // head + eyes follow
  head.rotation.y = look.x * 0.55;
  head.rotation.x = -look.y * 0.3 + Math.sin(t * 1.3) * 0.02;
  head.rotation.z = -look.x * 0.08 + (activeMood?.lookAt ? 0.12 : 0);
  body.rotation.y = look.x * 0.18;
  for (const e of eyes) {
    e.ball.rotation.y = look.x * 0.45;
    e.ball.rotation.x = -look.y * 0.35;
  }

  // blinking
  if (now > nextBlink) { blinkUntil = now + 140; nextBlink = now + 1800 + Math.random() * 3500; }
  const blinking = now < blinkUntil && !reduceMotion;

  // expression lerp
  for (const key in expr.cur) expr.cur[key] = lerp(expr.cur[key], expr.tgt[key], k);
  const c = expr.cur;
  eyes[0].lid.rotation.x = blinking ? 1.45 : c.lidL;
  eyes[1].lid.rotation.x = blinking ? 1.45 : c.lidR;
  for (const e of eyes) {
    e.brow.position.y = 0.45 + c.browY + (e.lid.rotation.x > 1 ? -0.04 : 0);
    e.brow.rotation.z = Math.PI / 2 + e.side * -c.browTilt * (e.side < 0 ? 1 : -0.6);
  }
  smile.scale.set(Math.max(0.001, c.smile), Math.max(0.001, c.smile), 1);
  ohMouth.scale.set(Math.max(0.001, c.oh), Math.max(0.001, c.oh * 1.25), Math.max(0.001, c.oh * 0.5));
  glasses.scale.setScalar(Math.max(0.001, c.glasses));
  M.blush.opacity = c.blush;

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

  // antennas wobble + glow
  antennaFlash = Math.max(0, antennaFlash - dt * 1.5);
  for (const a of antennas) {
    a.group.rotation.z = -a.side * 0.18 + Math.sin(t * 3 + a.side) * 0.05 - squash.v * 1.5 * a.side;
    a.tip.material.emissiveIntensity = 1.2 + Math.sin(t * 4) * 0.4 + antennaFlash * 4;
  }

  // waves
  waves.forEach((w, i) => {
    w.scale.x = 1 + Math.sin(t * 3 + i * Math.PI) * 0.35;
    w.position.y = -0.2 + Math.sin(t * 1.2 + i) * 0.1;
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
setTimeout(() => { express({ lidL: 1.45, smile: 1.3, blush: 0.6 }, 900); say('Hi, I’m Aira! Poke me 👀'); boing(0.2); }, 900);
