import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { CONFIG } from './config.js';
import { PosterFX } from './poster-fx.js';
import { loadSpider } from './spider-loader.js';
import { SpiderPhysics } from './spider-physics.js';
import { SpiderAnimator } from './spider-animation.js';
import { FallingSpiders } from './falling-spiders.js';

const $ = id => document.getElementById(id);
const dprNow = () => Math.min(window.devicePixelRatio || 1, CONFIG.perf.maxPixelRatio);

let paused = false, rafId = 0, last = 0, accSpider = 0, accPoster = 0;
let poster = null, falling = null, renderer = null, scene = null, camera = null;
let pivot = null, model = null, anim = null, phys = null, shadowLight = null, shadowPlane = null;
let envTex = null, pmrem = null, materials = [];
const target = { x: 0, z: 0, have: false };
const ray = new THREE.Raycaster(), groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const hit = new THREE.Vector3(), ndc = new THREE.Vector2();
let lastClient = null;

// ---------------------------------------------------------------- 3D scene
function buildScene() {
  const cv = $('spiderGL');
  renderer = new THREE.WebGLRenderer({ canvas: cv, alpha: true, antialias: true, powerPreference: 'default' });
  renderer.setClearColor(0x000000, 0);                       // fully transparent canvas
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  scene = new THREE.Scene();
  pmrem = new THREE.PMREMGenerator(renderer);
  envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;

  // Warm key from the upper left, red rim from behind-right to tie into the poster.
  const key = new THREE.DirectionalLight(0xfff0e6, 2.2);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  const sc = key.shadow.camera; sc.left = -140; sc.right = 140; sc.top = 140; sc.bottom = -140; sc.near = 10; sc.far = 900;
  key.shadow.bias = -0.0006; key.shadow.normalBias = 0.6; key.shadow.radius = 3;
  scene.add(key, key.target); shadowLight = key;
  const rim = new THREE.DirectionalLight(0xff4a3a, 2.6); rim.position.set(160, 80, -200); scene.add(rim);
  scene.add(new THREE.HemisphereLight(0xffd9d0, 0x300606, 0.55));

  // Invisible ground that only receives the spider's shadow (so it looks like it is ON the poster).
  shadowPlane = new THREE.Mesh(new THREE.PlaneGeometry(500, 500),
    new THREE.ShadowMaterial({ opacity: 0.5, color: 0x120000 }));
  shadowPlane.rotation.x = -Math.PI / 2; shadowPlane.receiveShadow = true; scene.add(shadowPlane);

  camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 4000);
  placeCamera();
}

function placeCamera() {
  const w = window.innerWidth, h = window.innerHeight;
  const tilt = THREE.MathUtils.degToRad(CONFIG.spider.cameraTiltDeg), D = 1500;
  camera.left = -w / 2; camera.right = w / 2;
  // Ground z is foreshortened by cos(tilt) on screen (~4% at 16 deg); x is exact.
  camera.top = h / 2; camera.bottom = -h / 2;
  camera.up.set(0, 0, -1);
  camera.position.set(0, D * Math.cos(tilt), D * Math.sin(tilt));
  camera.lookAt(0, 0, 0);
  camera.updateProjectionMatrix(); camera.updateMatrixWorld(true);
}

function screenToGround(cx, cy, out) {
  ndc.set((cx / window.innerWidth) * 2 - 1, -(cy / window.innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  return ray.ray.intersectPlane(groundPlane, out);
}

function setTargetFromClient(cx, cy) {
  const m = CONFIG.spider.margin;
  const x = Math.min(window.innerWidth - m, Math.max(m, cx));
  const y = Math.min(window.innerHeight - m, Math.max(m, cy));
  if (screenToGround(x, y, hit)) { target.x = hit.x; target.z = hit.z; target.have = true; }
}

// ---------------------------------------------------------------- resize
function onResize() {
  const w = window.innerWidth, h = window.innerHeight, dpr = dprNow();
  poster?.resize();
  falling?.resize(w, h, dpr);
  if (renderer) {
    renderer.setPixelRatio(dpr); renderer.setSize(w, h, false);
    $('spiderGL').style.width = w + 'px'; $('spiderGL').style.height = h + 'px';
    placeCamera();
    if (lastClient) setTargetFromClient(lastClient.x, lastClient.y);
  }
}

// ---------------------------------------------------------------- loop
function frame(now) {
  rafId = requestAnimationFrame(frame);
  if (!last) last = now;
  let dt = (now - last) / 1000; last = now;
  if (dt > 0.1) dt = 0.05;                                 // resume after stall: no big jump

  accPoster += dt; accSpider += dt;
  const spiderStep = 1 / CONFIG.perf.spiderFps, posterStep = 1 / CONFIG.perf.posterFps;

  if (poster && accPoster >= posterStep - 0.001) { poster.render(accPoster); accPoster = 0; }

  if (accSpider >= spiderStep - 0.001) {
    const sdt = accSpider; accSpider = 0;
    falling.update(sdt); falling.draw();
    if (phys) {
      const tx = target.have ? target.x : phys.x, tz = target.have ? target.z : phys.z;
      phys.update(sdt, tx, tz);
      anim.update(sdt, phys.speed, phys.turnRate, phys.moving);
      applyPose(sdt);
      renderer.render(scene, camera);
    }
  }
}

let roll = 0, pitch = 0, idleT = 0;
function applyPose(dt) {
  const c = CONFIG.spider;
  idleT += dt;
  // Lean into turns, tip slightly while accelerating; plus tiny idle yaw wobble when standing.
  const wantRoll = THREE.MathUtils.clamp(-phys.turnRate * 0.05 * (phys.speed / c.maxSpeed + 0.2), -0.08, 0.08);
  roll += (wantRoll - roll) * Math.min(1, dt * 6);
  const idle = phys.moving ? 0 : 1;
  const wobble = Math.sin(idleT * 0.9) * 0.035 * idle + Math.sin(idleT * 0.37 + 1) * 0.02 * idle;
  pivot.position.set(phys.x, 0, phys.z);
  pivot.rotation.set(0, phys.heading + wobble, 0);
  model.rotation.set(pitch, 0, roll);
  shadowLight.position.set(phys.x - 150, 420, phys.z + 90);
  shadowLight.target.position.set(phys.x, 0, phys.z);
  shadowPlane.position.set(phys.x, -0.5, phys.z);
}

function start() { if (!rafId && !paused) { last = 0; rafId = requestAnimationFrame(frame); } }
function stop() { if (rafId) cancelAnimationFrame(rafId); rafId = 0; }
function setPaused(p) { paused = p; if (p) stop(); else if (!document.hidden) start(); }

// ---------------------------------------------------------------- init
async function init() {
  const w = window.innerWidth, h = window.innerHeight, dpr = dprNow();

  falling = new FallingSpiders($('fallCanvas'), CONFIG.falling);
  falling.resize(w, h, dpr);

  // Poster layer (shader). If anything fails, the plain CSS poster underneath stays visible.
  try {
    poster = new PosterFX($('posterGL'), window.__POSTER_DATA_URI, CONFIG.perf.maxPixelRatio);
    await poster.ready;
    poster.render(0);
    $('posterGL').classList.add('on');
  } catch (e) {
    console.warn('[poster] shader layer disabled, using static poster:', e.message);
    poster?.dispose?.(); poster = null;
  }

  buildScene();
  renderer.setPixelRatio(dpr); renderer.setSize(w, h, false);
  $('spiderGL').style.width = w + 'px'; $('spiderGL').style.height = h + 'px';

  try {
    const s = await loadSpider();
    model = s.model; materials = s.materials;
    pivot = new THREE.Group();
    model.scale.setScalar(CONFIG.spider.scale);
    model.position.set(0, 0, 3 * CONFIG.spider.scale);        // centre the body (not the leg tips) on the pivot
    pivot.add(model); scene.add(pivot);
    anim = new SpiderAnimator(model, s.clips, CONFIG.spider);

    // Start resting at the lower-left third of the screen until the pointer moves.
    screenToGround(w * 0.22, h * 0.82, hit);
    phys = new SpiderPhysics(CONFIG.spider, hit.x, hit.z, 0.5);
    applyPose(0);
  } catch (e) {
    console.error('[spider] failed to load 3D model:', e);   // never silently swap in a fake spider
  }

  const onMove = e => {
    lastClient = { x: e.clientX, y: e.clientY };
    setTargetFromClient(e.clientX, e.clientY);
  };
  addEventListener('pointermove', onMove, { passive: true });
  addEventListener('mousemove', onMove, { passive: true });
  addEventListener('resize', onResize);
  document.addEventListener('visibilitychange', () => document.hidden ? stop() : (paused || start()));
  addEventListener('beforeunload', dispose);

  // Lively playback hook (pause/resume from the Lively tray menu or auto-pause rules).
  window.livelyWallpaperPlaybackChanged = data => {
    try { const o = typeof data === 'string' ? JSON.parse(data) : data; setPaused(!!(o.IsPaused ?? o.isPaused)); } catch (_) {}
  };
  const cv = $('spiderGL');
  cv.addEventListener('webglcontextlost', e => { e.preventDefault(); stop(); });
  cv.addEventListener('webglcontextrestored', () => location.reload());

  start();
  window.__spiderV4 = { info: () => renderer.info, falling: () => falling, poster: () => poster, phys: () => phys, anim: () => anim, setTarget: (x, y) => { lastClient = { x, y }; setTargetFromClient(x, y); } };
}

function dispose() {
  stop();
  falling?.dispose();
  poster?.dispose();
  anim?.dispose(model);
  scene?.traverse(o => { if (o.geometry) o.geometry.dispose(); });
  materials.forEach(m => m.dispose());
  shadowPlane?.material.dispose();
  envTex?.dispose(); pmrem?.dispose();
  renderer?.dispose(); renderer?.forceContextLoss();
}

init();
