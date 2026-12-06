// مَجاز — procedural 3D bracelet (three.js)
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/RoomEnvironment.js';
import { OrbitControls } from 'three/addons/OrbitControls.js';

const STATE_COLORS = {
  idle: 0x8b6cf0,
  accept: 0x19c08f,
  confirm: 0xf2b124,
  reject: 0xf0506e,
  listen: 0x6fb7ff,
};
const PULSES = { // [on, off, on, off...] ms — mirrors common.js PATTERNS
  accept: [90],
  confirm: [420],
  reject: [80, 110, 80],
  cancel: [70, 90, 70, 90, 70],
};

const R_IN = 0.93, R_OUT = 1.0, BAND_W = 0.40;
const MOD_HALF = 0.34;          // half angle (rad) of the module on the band
const MOD_W = 0.46;             // module height along the band axis

function sectorShape(r0, r1, a0, a1, seg = 48) {
  const s = new THREE.Shape();
  for (let i = 0; i <= seg; i++) {
    const a = a0 + (a1 - a0) * i / seg;
    const p = [Math.cos(a) * r1, Math.sin(a) * r1];
    i === 0 ? s.moveTo(p[0], p[1]) : s.lineTo(p[0], p[1]);
  }
  for (let i = seg; i >= 0; i--) {
    const a = a0 + (a1 - a0) * i / seg;
    s.lineTo(Math.cos(a) * r0, Math.sin(a) * r0);
  }
  s.closePath();
  return s;
}
// curved block centred on +Z, spanning the band axis (Y)
function curvedBlock(r0, r1, half, width, bevel = 0.025) {
  const a0 = -Math.PI / 2 - half, a1 = -Math.PI / 2 + half;
  const g = new THREE.ExtrudeGeometry(sectorShape(r0, r1, a0, a1), {
    depth: width - bevel * 2, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel,
    bevelSegments: 5, curveSegments: 48,
  });
  g.rotateX(-Math.PI / 2);
  g.translate(0, -(width - bevel * 2) / 2, 0);
  g.computeVertexNormals();
  return g;
}
function onArc(r, phi, y = 0) { return new THREE.Vector3(Math.sin(phi) * r, y, Math.cos(phi) * r); }

function bandGeometry() {
  const pts = [], c = 0.028, h = BAND_W / 2, seg = 6;
  const corner = (cx, cy, a0) => { for (let i = 0; i <= seg; i++) { const a = a0 + (Math.PI / 2) * i / seg; pts.push(new THREE.Vector2(cx + Math.cos(a) * c, cy + Math.sin(a) * c)); } };
  corner(R_OUT - c, -h + c, -Math.PI / 2);
  corner(R_OUT - c, h - c, 0);
  corner(R_IN + c, h - c, Math.PI / 2);
  corner(R_IN + c, -h + c, Math.PI);
  pts.push(pts[0].clone());
  return new THREE.LatheGeometry(pts, 200);
}

function glowTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.25, 'rgba(255,255,255,.55)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function grainTexture(scaleX = 8, scaleY = 1) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 128;
  const g = c.getContext('2d'), img = g.createImageData(512, 128);
  let x = 12345; const r = () => ((x = (x * 1103515245 + 12345) >>> 0) / 4294967296);
  for (let i = 0; i < img.data.length; i += 4) { const v = 118 + r() * 20; img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 255; }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(scaleX, scaleY); return t;
}
function shadowTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d'), r = g.createRadialGradient(128, 128, 10, 128, 128, 128);
  r.addColorStop(0, 'rgba(0,0,0,.55)'); r.addColorStop(0.6, 'rgba(0,0,0,.18)'); r.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = r; g.fillRect(0, 0, 256, 256);
  return new THREE.CanvasTexture(c);
}

export function mountBracelet(el, opts = {}) {
  const o = Object.assign({ intro: false, controls: false, sway: true, tilt: 0.55, distance: 4.4, shadow: true, zoom: false, targetY: -0.05, camY: 0.55 }, opts);
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  } catch (e) {
    el.classList.add('no-webgl');
    return { setState() {}, pulse() {}, setExplode() {}, setMotion() {}, highlight() {}, ok: false };
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  el.appendChild(renderer.domElement);
  renderer.domElement.setAttribute('aria-hidden', 'true');

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.85;

  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
  camera.position.set(0, o.camY, o.distance);
  camera.lookAt(0, o.targetY, 0);

  const key = new THREE.DirectionalLight(0xffffff, 1.6); key.position.set(2.5, 3, 3); scene.add(key);
  const rim = new THREE.DirectionalLight(0x9d7bff, 2.2); rim.position.set(-3, 1.5, -2.5); scene.add(rim);
  const fill = new THREE.DirectionalLight(0xffe7c4, 0.5); fill.position.set(0, -2, 3); scene.add(fill);

  const root = new THREE.Group(); scene.add(root);
  const rig = new THREE.Group(); root.add(rig);
  rig.rotation.x = o.tilt;

  // materials
  const M = {
    band: new THREE.MeshPhysicalMaterial({ color: 0x3a2d78, roughness: 0.72, metalness: 0, sheen: 1, sheenColor: new THREE.Color(0xa58cff), sheenRoughness: 0.55, clearcoat: 0.08, clearcoatRoughness: 0.8, bumpMap: grainTexture(40, 2), bumpScale: 0.6 }),
    glass: new THREE.MeshPhysicalMaterial({ color: 0x07060f, roughness: 0.04, metalness: 0.1, clearcoat: 1, clearcoatRoughness: 0.03, reflectivity: 0.9 }),
    trim: new THREE.MeshPhysicalMaterial({ color: 0xd9d4ea, roughness: 0.18, metalness: 1, bumpMap: grainTexture(60, 1), bumpScale: 0.15 }),
    shell: new THREE.MeshPhysicalMaterial({ color: 0x17122e, roughness: 0.26, metalness: 0.35, clearcoat: 1, clearcoatRoughness: 0.1 }),
    base: new THREE.MeshPhysicalMaterial({ color: 0x241c47, roughness: 0.45, metalness: 0.2 }),
    metal: new THREE.MeshPhysicalMaterial({ color: 0xcfcae2, roughness: 0.22, metalness: 1 }),
    pcb: new THREE.MeshPhysicalMaterial({ color: 0x1b4a52, roughness: 0.5, metalness: 0.1 }),
    chip: new THREE.MeshPhysicalMaterial({ color: 0x111018, roughness: 0.35, metalness: 0.3 }),
    battery: new THREE.MeshPhysicalMaterial({ color: 0xb9b6c8, roughness: 0.3, metalness: 0.85 }),
    copper: new THREE.MeshPhysicalMaterial({ color: 0xc58a4b, roughness: 0.3, metalness: 1 }),
    led: new THREE.MeshBasicMaterial({ color: STATE_COLORS.idle }),
  };

  // band
  const band = new THREE.Mesh(bandGeometry(), M.band); rig.add(band);

  // module parts (curved, centred on +Z)
  const parts = {};
  const mk = (name, geo, mat) => { const m = new THREE.Mesh(geo, mat.clone()); m.name = name; m.userData.home = m.position.clone(); rig.add(m); parts[name] = m; return m; };
  mk('base', curvedBlock(0.985, 1.05, MOD_HALF, MOD_W), M.base);
  mk('shell', curvedBlock(1.05, 1.13, MOD_HALF, MOD_W), M.shell);
  mk('battery', curvedBlock(1.0, 1.03, MOD_HALF * 0.62, MOD_W * 0.62, 0.008), M.battery);
  mk('pcb', curvedBlock(1.036, 1.044, MOD_HALF * 0.82, MOD_W * 0.78, 0.003), M.pcb);

  // chips on the PCB
  const chipGroup = new THREE.Group(); chipGroup.name = 'chips'; rig.add(chipGroup);
  const addChip = (name, phi, y, w, h, d, mat) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat.clone());
    m.position.copy(onArc(1.044 + d / 2, phi, y)); m.rotation.y = phi; m.name = name;
    chipGroup.add(m); parts[name] = m; return m;
  };
  addChip('mcu', 0.0, 0.03, 0.15, 0.15, 0.022, M.chip);
  addChip('imu', -0.17, -0.09, 0.07, 0.07, 0.018, M.chip);
  addChip('ble', 0.17, -0.1, 0.09, 0.06, 0.016, M.metal);
  // haptic motor (coin type)
  const motor = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.03, 32), M.metal.clone());
  motor.rotation.x = Math.PI / 2; motor.rotation.z = 0; motor.position.copy(onArc(1.06, 0.18, 0.1));
  motor.lookAt(onArc(2, 0.18, 0.1)); motor.rotateX(Math.PI / 2);
  motor.name = 'motor'; chipGroup.add(motor); parts.motor = motor;

  // LED strip on top of the shell
  const ledPts = []; for (let i = 0; i <= 30; i++) { const p = -MOD_HALF * 0.55 + (MOD_HALF * 1.1) * i / 30; ledPts.push(onArc(1.158, p, 0)); }
  const led = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ledPts), 60, 0.011, 10, false), M.led);
  led.name = 'led'; parts.shell.add(led);
  const glowMat = new THREE.SpriteMaterial({ map: glowTexture(), color: STATE_COLORS.idle, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.55 });
  const glow = new THREE.Sprite(glowMat); glow.scale.set(0.9, 0.35, 1); glow.position.copy(onArc(1.2, 0, 0)); parts.shell.add(glow);

  // glass window on top of the shell
  const win = new THREE.Mesh(curvedBlock(1.128, 1.142, MOD_HALF * 0.78, MOD_W * 0.62, 0.006), M.glass);
  parts.shell.add(win);
  // metal lugs joining module and band
  [-1, 1].forEach(sd => {
    const lug = new THREE.Mesh(curvedBlock(0.99, 1.07, 0.035, BAND_W * 1.02, 0.01), M.trim);
    lug.rotation.y = sd * (MOD_HALF + 0.03); rig.add(lug);
  });
  // side buttons
  [-1, 1].forEach(s => {
    const b = new THREE.Mesh(new THREE.CapsuleGeometry(0.018, 0.07, 6, 12), M.metal);
    b.position.copy(onArc(1.09, s * (MOD_HALF + 0.03), 0)); b.rotation.z = Math.PI / 2; b.rotation.y = s * (MOD_HALF + 0.03);
    parts.shell.add(b);
  });

  // EMG electrodes on the inner surface
  const electrodes = new THREE.Group(); electrodes.name = 'electrodes'; rig.add(electrodes); parts.electrodes = electrodes;
  [-0.22, 0, 0.22].forEach(phi => {
    const e = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.012, 32), M.metal.clone());
    e.position.copy(onArc(R_IN - 0.004, phi, 0)); e.lookAt(0, 0, 0); e.rotateX(Math.PI / 2);
    electrodes.add(e);
  });

  // clasp at the back
  const clasp = new THREE.Mesh(curvedBlock(0.995, 1.035, 0.12, BAND_W * 1.04, 0.012), M.metal);
  clasp.rotation.y = Math.PI; rig.add(clasp);

  // vibration waves
  const waves = [];
  const waveGeo = new THREE.TorusGeometry(1.0, 0.006, 8, 160);
  function spawnWave(color) {
    const m = new THREE.Mesh(waveGeo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.8, depthWrite: false }));
    m.rotation.x = Math.PI / 2; m.userData.t = 0; rig.add(m); waves.push(m);
  }

  // contact shadow
  if (o.shadow) {
    const sh = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 3.4), new THREE.MeshBasicMaterial({ map: shadowTexture(), transparent: true, depthWrite: false, opacity: 0.55 }));
    sh.rotation.x = -Math.PI / 2; sh.position.y = -1.0; root.add(sh);
  }

  let controls = null;
  if (o.controls) {
    controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true; controls.enablePan = false; controls.enableZoom = o.zoom;
    controls.minDistance = 2.6; controls.maxDistance = 7;
    controls.target.set(0, o.targetY, 0);
    controls.addEventListener('start', () => { userDragged = true; });
  }
  let userDragged = false;

  // state
  let color = new THREE.Color(STATE_COLORS.idle), target = color.clone();
  let pulseQueue = [], pulseT0 = 0, shakeAmp = 0, explode = o.intro ? 1 : 0, explodeTarget = 0, hl = null, motion = 0, motionS = 0, motionF = 0;
  const born = performance.now();

  function setState(s) { target = new THREE.Color(STATE_COLORS[s] ?? STATE_COLORS.idle); }
  function pulse(kind) {
    const seq = PULSES[kind] || PULSES.accept;
    const t = performance.now(); let acc = 0; pulseQueue = [];
    seq.forEach((d, i) => { if (i % 2 === 0) pulseQueue.push([t + acc, t + acc + d]); acc += d; });
    pulseT0 = t;
  }
  function setMotion(v) { motion = v; }
  function setExplode(v) { explodeTarget = Math.max(0, Math.min(1, v)); }
  function highlight(name) {
    hl = name;
    Object.entries(parts).forEach(([n, m]) => {
      const set = (mesh) => { if (mesh.material && mesh.material.emissive) { mesh.material.emissive.set(n === name ? 0x5a34c8 : 0x000000); mesh.material.emissiveIntensity = n === name ? 0.9 : 0; } };
      if (m.isGroup) m.children.forEach(set); else set(m);
    });
  }

  // explode offsets (radial, along +Z of the rig)
  const EXP = { shell: 0.62, pcb: 0.36, chips: 0.36, battery: 0.16, base: 0.0, electrodes: -0.28 };

  function resize() {
    const w = el.clientWidth, h = el.clientHeight || 1;
    renderer.setSize(w, h, false);
    renderer.domElement.style.width = '100%'; renderer.domElement.style.height = '100%';
    camera.aspect = w / h; camera.updateProjectionMatrix();
    // keep the whole bracelet in frame on narrow panes
    const d = o.distance * Math.max(1, 1.3 / camera.aspect);
    const tgt = new THREE.Vector3(0, o.targetY, 0);
    camera.position.sub(tgt).setLength(d).add(tgt);
  }
  new ResizeObserver(resize).observe(el); resize();

  let running = true, last = performance.now();
  const io = new IntersectionObserver(es => { running = es[0].isIntersecting; if (running) { last = performance.now(); requestAnimationFrame(loop); } });
  io.observe(el);
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function loop(now) {
    if (!running) return;
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    const t = now / 1000;

    // the wrist follows the simulated IMU signal: slow part lifts, fast part shakes
    motionS += (motion - motionS) * Math.min(1, dt * 4);
    motionF = motion - motionS;
    rig.rotation.z = reduce ? 0 : motionS * 0.35 + motionF * 0.22;
    rig.rotation.x = o.tilt - (reduce ? 0 : motionS * 0.18);
    if (o.intro && now - born < 600) explodeTarget = 1; else if (o.intro && !o._introDone) { explodeTarget = 0; o._introDone = true; }
    if (o.sway && !userDragged && !reduce) {
      root.rotation.y = Math.sin(t * 0.35) * 0.55 + (o.baseYaw || 0);
      root.position.y = Math.sin(t * 0.9) * 0.025;
    } else if (!userDragged) root.rotation.y = o.baseYaw || 0;

    // colour easing
    color.lerp(target, 1 - Math.pow(0.001, dt));
    parts.shell.children.forEach(c => { if (c === led) c.material.color.copy(color); });
    glow.material.color.copy(color);

    // pulses
    let on = false;
    pulseQueue.forEach(([a, b], i) => {
      if (now >= a && now <= b) { on = true; if (!pulseQueue[i].spawned) { pulseQueue[i].spawned = true; spawnWave(color.getHex()); } }
    });
    shakeAmp += ((on ? 1 : 0) - shakeAmp) * Math.min(1, dt * 30);
    const jit = reduce ? 0 : shakeAmp * 0.012;
    rig.position.set(Math.sin(now * 0.37) * jit, Math.cos(now * 0.53) * jit, 0);
    glow.material.opacity = 0.45 + shakeAmp * 0.55;
    glow.scale.set(0.9 + shakeAmp * 0.5, 0.35 + shakeAmp * 0.2, 1);

    for (let i = waves.length - 1; i >= 0; i--) {
      const w = waves[i]; w.userData.t += dt;
      const k = w.userData.t / 0.9; const s = 1 + k * 0.55;
      w.scale.set(s, s, 1 + k * 4); w.material.opacity = Math.max(0, 0.8 * (1 - k));
      if (k >= 1) { rig.remove(w); w.material.dispose(); waves.splice(i, 1); }
    }

    // explode
    explode += (explodeTarget - explode) * Math.min(1, dt * (o.intro && now - born < 3500 ? 1.8 : 6));
    Object.entries(EXP).forEach(([n, d]) => {
      const m = n === 'chips' ? chipGroup : parts[n]; if (!m) return;
      m.position.z = d * explode; m.position.y = 0;
    });
    band.material.opacity = 1;

    controls?.update();
    renderer.render(scene, camera);
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);

  return { setState, pulse, setExplode, setMotion, highlight, ok: true, parts, camera, root };
}
