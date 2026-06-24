import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';

const GOAL = 10;
const TAU = Math.PI * 2;
const sceneHost = document.querySelector('#scene');
const scoreElement = document.querySelector('#score');
const growthElement = document.querySelector('#growth');
const introModal = document.querySelector('#intro');
const pausedModal = document.querySelector('#paused');
const completeModal = document.querySelector('#complete');
const toast = document.querySelector('#toast');
const compassArrow = document.querySelector('#compass span');

document.querySelector('#goal').textContent = String(GOAL);

const state = {
  started: false,
  paused: false,
  complete: false,
  score: 0,
  sound: true,
  target: null,
  joystick: new THREE.Vector2(),
  keys: new Set(),
};

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.8));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.78;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
sceneHost.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x91e6ff);
scene.fog = new THREE.Fog(0x91e6ff, 24, 49);
const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 10, 15);

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.2, 0.55, 0.88);
composer.addPass(bloom);

scene.add(new THREE.HemisphereLight(0xcdf5ff, 0x6f9d43, 1.25));
const sun = new THREE.DirectionalLight(0xfff5cb, 1.85);
sun.position.set(-9, 18, 10);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -20;
sun.shadow.camera.right = 20;
sun.shadow.camera.top = 20;
sun.shadow.camera.bottom = -20;
scene.add(sun);

const sky = new THREE.Mesh(
  new THREE.SphereGeometry(58, 32, 20),
  new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: { uTop: { value: new THREE.Color(0x68ccff) }, uBottom: { value: new THREE.Color(0xfff4b7) } },
    vertexShader: 'varying vec3 vWorld; void main(){ vec4 w=modelMatrix*vec4(position,1.); vWorld=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader: 'uniform vec3 uTop; uniform vec3 uBottom; varying vec3 vWorld; void main(){ float h=normalize(vWorld).y*.5+.5; gl_FragColor=vec4(mix(uBottom,uTop,smoothstep(.05,.8,h)),1.); }',
  }),
);
scene.add(sky);

const island = new THREE.Group();
scene.add(island);
const grassMaterial = new THREE.MeshStandardMaterial({ color: 0x54b95a, roughness: .9 });
const grassTop = new THREE.Mesh(new THREE.CylinderGeometry(16, 14.3, 1.3, 64), grassMaterial);
grassTop.position.y = -.65;
grassTop.receiveShadow = true;
island.add(grassTop);
const earth = new THREE.Mesh(
  new THREE.CylinderGeometry(14.3, 8.7, 5.2, 48),
  new THREE.MeshStandardMaterial({ color: 0xb97951, roughness: 1, flatShading: true }),
);
earth.position.y = -3.85;
earth.receiveShadow = true;
island.add(earth);

const pathMaterial = new THREE.MeshStandardMaterial({ color: 0xe8bd68, roughness: 1 });
for (let i = 0; i < 26; i += 1) {
  const angle = i * .53;
  const radius = 2.3 + i * .42;
  const stone = new THREE.Mesh(new THREE.CylinderGeometry(.42, .48, .06, 12), pathMaterial);
  stone.position.set(Math.cos(angle) * radius, .035, Math.sin(angle) * radius);
  stone.scale.z = .7;
  stone.rotation.y = -angle;
  stone.receiveShadow = true;
  island.add(stone);
}

function makeGlowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const context = canvas.getContext('2d');
  const gradient = context.createRadialGradient(32, 32, 0, 32, 32, 32);
  gradient.addColorStop(0, 'rgba(255,255,255,1)');
  gradient.addColorStop(.18, 'rgba(255,224,82,.95)');
  gradient.addColorStop(1, 'rgba(255,224,82,0)');
  context.fillStyle = gradient;
  context.fillRect(0, 0, 64, 64);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}
const glowTexture = makeGlowTexture();

const tree = new THREE.Group();
island.add(tree);
const trunkMaterial = new THREE.MeshStandardMaterial({ color: 0x8f573f, roughness: .88 });
const trunk = new THREE.Mesh(new THREE.CylinderGeometry(.5, .82, 5.5, 12), trunkMaterial);
trunk.position.y = 2.7;
trunk.castShadow = true;
tree.add(trunk);
for (let i = 0; i < 6; i += 1) {
  const branch = new THREE.Mesh(new THREE.CylinderGeometry(.13, .25, 2.9, 8), trunkMaterial);
  branch.position.set(Math.cos(i * 1.8) * .72, 3.5 + (i % 3) * .55, Math.sin(i * 1.8) * .72);
  branch.rotation.z = .82;
  branch.rotation.y = i * 1.8;
  branch.castShadow = true;
  tree.add(branch);
}
const canopyColors = [0x58c85c, 0x7ed95c, 0xa7df5e, 0xffcf61, 0xff8e76, 0x8dd9ce];
const canopy = [];
for (let i = 0; i < 18; i += 1) {
  const puff = new THREE.Mesh(
    new THREE.IcosahedronGeometry(.8 + Math.random() * .5, 1),
    new THREE.MeshStandardMaterial({ color: canopyColors[i % canopyColors.length], roughness: .72, flatShading: true }),
  );
  const angle = i * 2.4;
  const radius = 1 + (i % 4) * .47;
  puff.position.set(Math.cos(angle) * radius, 5.2 + (i % 5) * .42, Math.sin(angle) * radius);
  puff.castShadow = true;
  canopy.push(puff);
  tree.add(puff);
}
const treeStar = createStarMesh(.62, 0xffd84e);
treeStar.position.y = 8;
treeStar.scale.setScalar(.001);
tree.add(treeStar);
tree.scale.set(.26, .25, .26);

function createStarShape(outer = 1, inner = .46) {
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i += 1) {
    const radius = i % 2 === 0 ? outer : inner;
    const angle = -Math.PI / 2 + (i / 10) * TAU;
    const x = Math.cos(angle) * radius;
    const y = Math.sin(angle) * radius;
    if (i === 0) shape.moveTo(x, y); else shape.lineTo(x, y);
  }
  shape.closePath();
  return shape;
}

function createStarMesh(size = .48, color = 0xffd84e) {
  const mesh = new THREE.Mesh(
    new THREE.ExtrudeGeometry(createStarShape(size, size * .46), { depth: size * .22, bevelEnabled: true, bevelSize: .06, bevelThickness: .06, bevelSegments: 2 }),
    new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: .28, roughness: .32 }),
  );
  mesh.geometry.center();
  mesh.castShadow = true;
  return mesh;
}

const player = new THREE.Group();
player.position.set(0, 0, 8.2);
scene.add(player);
const cream = new THREE.MeshStandardMaterial({ color: 0xfffdf1, roughness: .55 });
const dark = new THREE.MeshStandardMaterial({ color: 0x173748, roughness: .5 });
const leaf = new THREE.MeshStandardMaterial({ color: 0x55bd5b, roughness: .62 });
const body = new THREE.Mesh(new THREE.SphereGeometry(.58, 24, 18), cream);
body.position.y = .76;
body.scale.y = 1.12;
body.castShadow = true;
player.add(body);
for (const side of [-1, 1]) {
  const eye = new THREE.Mesh(new THREE.SphereGeometry(.075, 12, 8), dark);
  eye.position.set(side * .19, .86, .52);
  player.add(eye);
}
const smile = new THREE.Mesh(new THREE.TorusGeometry(.11, .022, 6, 16, Math.PI), dark);
smile.position.set(0, .68, .57);
smile.rotation.z = Math.PI;
player.add(smile);
const legs = [];
for (const side of [-1, 1]) {
  const leg = new THREE.Mesh(new THREE.CapsuleGeometry(.11, .27, 5, 8), cream);
  leg.position.set(side * .25, .2, 0);
  leg.castShadow = true;
  legs.push(leg);
  player.add(leg);
  const hatLeaf = new THREE.Mesh(new THREE.SphereGeometry(.28, 14, 8), leaf);
  hatLeaf.scale.set(1.55, .25, .65);
  hatLeaf.position.set(side * .23, 1.42, 0);
  hatLeaf.rotation.z = side * .5;
  player.add(hatLeaf);
}
const playerShadow = new THREE.Mesh(
  new THREE.CircleGeometry(.58, 24),
  new THREE.MeshBasicMaterial({ color: 0x315a44, transparent: true, opacity: .23, depthWrite: false }),
);
playerShadow.rotation.x = -Math.PI / 2;
playerShadow.position.y = .015;
player.add(playerShadow);

const flowers = [];
const flowerColors = [0xff766f, 0xffd84e, 0x866ee8, 0xffffff, 0x65cad5];
function createFlower(x, z, scale = 1) {
  const flower = new THREE.Group();
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(.025, .035, .42 * scale, 6), leaf);
  stem.position.y = .2 * scale;
  flower.add(stem);
  for (let i = 0; i < 5; i += 1) {
    const petal = new THREE.Mesh(new THREE.SphereGeometry(.09 * scale, 8, 6), new THREE.MeshStandardMaterial({ color: flowerColors[(i + Math.floor(x * 3)) % flowerColors.length], roughness: .7 }));
    petal.position.set(Math.cos(i * TAU / 5) * .11 * scale, .45 * scale, Math.sin(i * TAU / 5) * .11 * scale);
    flower.add(petal);
  }
  flower.position.set(x, 0, z);
  flower.rotation.y = Math.random() * TAU;
  flower.scale.setScalar(.001);
  island.add(flower);
  flowers.push({ group: flower, targetScale: scale, phase: Math.random() * TAU });
}
for (let i = 0; i < 70; i += 1) {
  const radius = 3.5 + Math.sqrt(Math.random()) * 11.4;
  const angle = Math.random() * TAU;
  createFlower(Math.cos(angle) * radius, Math.sin(angle) * radius, .55 + Math.random() * .65);
}

const clouds = [];
for (let c = 0; c < 9; c += 1) {
  const cloud = new THREE.Group();
  for (let i = 0; i < 5; i += 1) {
    const puff = new THREE.Mesh(new THREE.SphereGeometry(1 + Math.random() * .7, 12, 8), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .72 }));
    puff.position.set(i * .8, Math.sin(i) * .25, Math.cos(i * 1.7) * .4);
    cloud.add(puff);
  }
  cloud.position.set(THREE.MathUtils.randFloatSpread(42), 10 + Math.random() * 8, THREE.MathUtils.randFloatSpread(32) - 10);
  cloud.scale.setScalar(.55 + Math.random() * .65);
  scene.add(cloud);
  clouds.push({ group: cloud, speed: .22 + Math.random() * .22 });
}

const collectibles = [];
function clearCollectibles() {
  collectibles.splice(0).forEach((item) => scene.remove(item.group));
}

function spawnStars() {
  clearCollectibles();
  const positions = [];
  while (positions.length < GOAL) {
    const radius = 4.6 + Math.sqrt(Math.random()) * 9.2;
    const angle = Math.random() * TAU;
    const candidate = new THREE.Vector3(Math.cos(angle) * radius, 1.05, Math.sin(angle) * radius);
    if (positions.every((position) => position.distanceTo(candidate) > 2.2)) positions.push(candidate);
  }
  positions.forEach((position, index) => {
    const group = new THREE.Group();
    group.position.copy(position);
    const mesh = createStarMesh(.47, index % 3 === 0 ? 0xfff28a : 0xffd84e);
    group.add(mesh);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture, color: 0xffd84e, transparent: true, opacity: .75, depthWrite: false, blending: THREE.AdditiveBlending }));
    halo.scale.setScalar(2.3);
    group.add(halo);
    const light = new THREE.PointLight(0xffd84e, 5, 4, 2);
    group.add(light);
    scene.add(group);
    collectibles.push({ group, mesh, halo, phase: index * 1.37, collected: false });
  });
}

const particleGeometry = new THREE.SphereGeometry(.055, 5, 4);
const particles = [];
const confetti = [];
function burst(position, amount = 26, celebration = false) {
  for (let i = 0; i < amount; i += 1) {
    const color = flowerColors[i % flowerColors.length];
    const mesh = celebration
      ? new THREE.Mesh(new THREE.BoxGeometry(.1, .04, .16), new THREE.MeshBasicMaterial({ color }))
      : new THREE.Mesh(particleGeometry, new THREE.MeshBasicMaterial({ color }));
    mesh.position.copy(position);
    scene.add(mesh);
    const item = {
      mesh, age: 0, life: celebration ? 3.5 : 1.1,
      velocity: new THREE.Vector3(THREE.MathUtils.randFloatSpread(celebration ? 8 : 3), celebration ? Math.random() * 7 + 3 : Math.random() * 2.4 + .8, THREE.MathUtils.randFloatSpread(celebration ? 8 : 3)),
    };
    (celebration ? confetti : particles).push(item);
  }
}

const targetMarker = new THREE.Mesh(
  new THREE.RingGeometry(.3, .37, 28),
  new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }),
);
targetMarker.rotation.x = -Math.PI / 2;
targetMarker.position.y = .05;
scene.add(targetMarker);

let audioContext = null;
function ensureAudio() {
  if (!audioContext) audioContext = new AudioContext();
  if (audioContext.state === 'suspended') audioContext.resume();
}
function tone(frequency, duration = .15, delay = 0, type = 'sine') {
  if (!state.sound || !audioContext) return;
  const oscillator = audioContext.createOscillator();
  const gain = audioContext.createGain();
  oscillator.type = type;
  oscillator.frequency.value = frequency;
  gain.gain.setValueAtTime(.0001, audioContext.currentTime + delay);
  gain.gain.exponentialRampToValueAtTime(.13, audioContext.currentTime + delay + .015);
  gain.gain.exponentialRampToValueAtTime(.0001, audioContext.currentTime + delay + duration);
  oscillator.connect(gain).connect(audioContext.destination);
  oscillator.start(audioContext.currentTime + delay);
  oscillator.stop(audioContext.currentTime + delay + duration + .03);
}
function collectSound(score) {
  const notes = [523, 587, 659, 784, 880];
  tone(notes[score % notes.length], .18, 0, 'triangle');
  tone(notes[(score + 2) % notes.length], .2, .08, 'sine');
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.remove('show');
  requestAnimationFrame(() => toast.classList.add('show'));
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => toast.classList.remove('show'), 900);
}

function updateTree() {
  const progress = state.score / GOAL;
  growthElement.style.width = `${progress * 100}%`;
  const horizontal = .26 + progress * .74;
  const vertical = .25 + progress * .75;
  tree.scale.set(horizontal, vertical, horizontal);
  canopy.forEach((puff, index) => {
    const visibleAt = (index / canopy.length) * .75;
    const scale = THREE.MathUtils.clamp((progress - visibleAt) * 4, .001, 1);
    puff.scale.setScalar(scale);
  });
  treeStar.scale.setScalar(progress >= 1 ? 1 : .001);
}

function collect(item) {
  if (item.collected) return;
  item.collected = true;
  state.score += 1;
  scoreElement.textContent = String(state.score);
  burst(item.group.position, 30);
  collectSound(state.score);
  scene.remove(item.group);
  updateTree();
  showToast(state.score === GOAL ? 'できた！' : ['キラリン！', 'みつけた！', 'すてき！'][state.score % 3]);
  if (state.score === GOAL) finishGame();
}

function finishGame() {
  state.complete = true;
  state.target = null;
  for (let i = 0; i < 180; i += 1) burst(new THREE.Vector3(THREE.MathUtils.randFloatSpread(12), 5 + Math.random() * 5, THREE.MathUtils.randFloatSpread(8)), 1, true);
  [523, 659, 784, 1046].forEach((note, index) => tone(note, .55, index * .13, 'triangle'));
  setTimeout(() => { completeModal.hidden = false; }, 1100);
}

function resetGame() {
  state.score = 0;
  state.complete = false;
  state.paused = false;
  state.target = null;
  scoreElement.textContent = '0';
  player.position.set(0, 0, 8.2);
  completeModal.hidden = true;
  pausedModal.hidden = true;
  spawnStars();
  updateTree();
}

const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
renderer.domElement.addEventListener('pointerdown', (event) => {
  if (!state.started || state.paused || state.complete) return;
  pointer.set((event.clientX / window.innerWidth) * 2 - 1, -(event.clientY / window.innerHeight) * 2 + 1);
  raycaster.setFromCamera(pointer, camera);
  const hit = raycaster.intersectObject(grassTop)[0];
  if (!hit) return;
  state.target = hit.point.clone().setY(0);
  if (state.target.length() > 14.2) state.target.setLength(14.2);
  targetMarker.position.set(state.target.x, .055, state.target.z);
  targetMarker.material.opacity = .8;
});

window.addEventListener('keydown', (event) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(event.key)) event.preventDefault();
  state.keys.add(event.key.toLowerCase());
  if (event.key === 'Escape' && state.started) togglePause();
});
window.addEventListener('keyup', (event) => state.keys.delete(event.key.toLowerCase()));

const joystick = document.querySelector('#joystick');
const knob = joystick.querySelector('.joystick-knob');
let joystickPointer = null;
function moveJoystick(event) {
  const rect = joystick.getBoundingClientRect();
  const offset = new THREE.Vector2(event.clientX - rect.left - rect.width / 2, event.clientY - rect.top - rect.height / 2);
  const max = rect.width * .3;
  if (offset.length() > max) offset.setLength(max);
  knob.style.transform = `translate(${offset.x}px, ${offset.y}px)`;
  state.joystick.set(offset.x / max, offset.y / max);
  state.target = null;
}
joystick.addEventListener('pointerdown', (event) => {
  joystickPointer = event.pointerId;
  joystick.setPointerCapture(event.pointerId);
  moveJoystick(event);
});
joystick.addEventListener('pointermove', (event) => { if (event.pointerId === joystickPointer) moveJoystick(event); });
function releaseJoystick(event) {
  if (event.pointerId !== joystickPointer) return;
  joystickPointer = null;
  state.joystick.set(0, 0);
  knob.style.transform = '';
}
joystick.addEventListener('pointerup', releaseJoystick);
joystick.addEventListener('pointercancel', releaseJoystick);

function togglePause(force) {
  if (!state.started || state.complete) return;
  state.paused = typeof force === 'boolean' ? force : !state.paused;
  pausedModal.hidden = !state.paused;
  document.querySelector('#pause').textContent = state.paused ? '▶' : 'Ⅱ';
}

document.querySelector('#start').addEventListener('click', () => {
  ensureAudio();
  state.started = true;
  introModal.hidden = true;
  tone(523, .25, 0, 'triangle');
  tone(784, .35, .12, 'triangle');
});
document.querySelector('#pause').addEventListener('click', () => togglePause());
document.querySelector('#resume').addEventListener('click', () => togglePause(false));
document.querySelector('#again').addEventListener('click', resetGame);
document.querySelector('#restart-pause').addEventListener('click', resetGame);
document.querySelector('#sound').addEventListener('click', (event) => {
  state.sound = !state.sound;
  event.currentTarget.textContent = state.sound ? '♪' : '×';
  event.currentTarget.setAttribute('aria-label', state.sound ? '音を切る' : '音を出す');
  if (state.sound) { ensureAudio(); tone(659, .15); }
});

const clock = new THREE.Clock();
const movement = new THREE.Vector3();
const cameraTarget = new THREE.Vector3();
function updatePlayer(delta, time) {
  movement.set(0, 0, 0);
  if (state.keys.has('arrowleft') || state.keys.has('a')) movement.x -= 1;
  if (state.keys.has('arrowright') || state.keys.has('d')) movement.x += 1;
  if (state.keys.has('arrowup') || state.keys.has('w')) movement.z -= 1;
  if (state.keys.has('arrowdown') || state.keys.has('s')) movement.z += 1;
  movement.x += state.joystick.x;
  movement.z += state.joystick.y;

  if (movement.lengthSq() > .02) {
    state.target = null;
    movement.normalize();
  } else if (state.target) {
    movement.copy(state.target).sub(player.position).setY(0);
    if (movement.length() < .16) {
      state.target = null;
      targetMarker.material.opacity = 0;
      movement.set(0, 0, 0);
    } else movement.normalize();
  }

  const moving = movement.lengthSq() > 0;
  if (moving) {
    player.position.addScaledVector(movement, delta * 5.4);
    const radius = Math.hypot(player.position.x, player.position.z);
    if (radius > 14.25) {
      player.position.x *= 14.25 / radius;
      player.position.z *= 14.25 / radius;
    }
    const targetRotation = Math.atan2(movement.x, movement.z);
    let difference = targetRotation - player.rotation.y;
    difference = Math.atan2(Math.sin(difference), Math.cos(difference));
    player.rotation.y += difference * Math.min(1, delta * 12);
  }
  const bounce = moving ? Math.abs(Math.sin(time * 9)) * .13 : Math.sin(time * 2.4) * .025;
  body.position.y = .76 + bounce;
  legs[0].rotation.x = moving ? Math.sin(time * 9) * .55 : 0;
  legs[1].rotation.x = moving ? -Math.sin(time * 9) * .55 : 0;
  targetMarker.rotation.z += delta * 1.5;

  collectibles.forEach((item) => {
    if (!item.collected && player.position.distanceToSquared(item.group.position) < 1.35) collect(item);
  });
}

function updateWorld(delta, time) {
  collectibles.forEach((item) => {
    if (item.collected) return;
    item.group.position.y = 1.05 + Math.sin(time * 2.2 + item.phase) * .18;
    item.mesh.rotation.y += delta * 1.8;
    item.mesh.rotation.z = Math.sin(time + item.phase) * .15;
    item.halo.material.opacity = .55 + Math.sin(time * 3 + item.phase) * .2;
  });
  flowers.forEach((flower) => {
    flower.group.scale.lerp(new THREE.Vector3().setScalar(flower.targetScale * (.65 + state.score / GOAL * .35)), .025);
    flower.group.rotation.z = Math.sin(time * 1.7 + flower.phase) * .035;
  });
  clouds.forEach((cloud) => {
    cloud.group.position.x += cloud.speed * delta;
    if (cloud.group.position.x > 25) cloud.group.position.x = -25;
  });
  tree.rotation.y = Math.sin(time * .22) * .025;
  treeStar.rotation.y += delta * 1.3;

  for (const collection of [particles, confetti]) {
    for (let i = collection.length - 1; i >= 0; i -= 1) {
      const item = collection[i];
      item.age += delta;
      item.velocity.y -= delta * (collection === confetti ? 3.3 : 4.8);
      item.mesh.position.addScaledVector(item.velocity, delta);
      item.mesh.rotation.x += delta * 5;
      item.mesh.rotation.y += delta * 3.5;
      const fade = Math.max(0, 1 - item.age / item.life);
      item.mesh.scale.setScalar(fade);
      if (item.age >= item.life) {
        scene.remove(item.mesh);
        item.mesh.material.dispose();
        collection.splice(i, 1);
      }
    }
  }
}

function updateCompass() {
  const nearest = collectibles.filter((item) => !item.collected).sort((a, b) => player.position.distanceToSquared(a.group.position) - player.position.distanceToSquared(b.group.position))[0];
  if (!nearest) return;
  const direction = nearest.group.position.clone().sub(player.position);
  const angle = Math.atan2(direction.x, -direction.z);
  compassArrow.style.transform = `rotate(${angle}rad) translateY(-9px)`;
}

function animate() {
  const delta = Math.min(clock.getDelta(), .04);
  const time = clock.elapsedTime;
  if (state.started && !state.paused && !state.complete) updatePlayer(delta, time);
  if (!state.paused) updateWorld(delta, time);
  updateCompass();

  const cameraOffset = window.innerWidth < 700 ? new THREE.Vector3(0, 10.8, 13.5) : new THREE.Vector3(0, 9.4, 14.5);
  cameraTarget.copy(player.position).add(cameraOffset);
  camera.position.lerp(cameraTarget, .035);
  camera.lookAt(player.position.x, .65, player.position.z - 1.2);
  composer.render();
  requestAnimationFrame(animate);
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.8));
  renderer.setSize(window.innerWidth, window.innerHeight);
  composer.setSize(window.innerWidth, window.innerHeight);
});

spawnStars();
updateTree();
const testParams = new URLSearchParams(window.location.search);
if (testParams.has('play')) {
  state.started = true;
  introModal.hidden = true;
  document.querySelector('#loading').classList.add('hidden');
}
if (testParams.has('collect')) {
  collectibles[0].group.position.set(player.position.x, 1.05, player.position.z);
}
animate();
setTimeout(() => document.querySelector('#loading').classList.add('hidden'), 700);
