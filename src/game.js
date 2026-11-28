import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import { G } from './physics.js';
import { Player } from './player.js';
import { createCharacter } from './character.js';
import { boxGeo, mat, skyTexture } from './textures.js';
import { settings } from './settings.js';
import { sfx, startWind, stopWind } from './audio.js';

const QUALITY = {
  low: { pr: 0.75, shadow: 0, far: 90 },
  medium: { pr: 1, shadow: 1024, far: 140 },
  high: { pr: 1.5, shadow: 2048, far: 200 },
  ultra: { pr: 2, shadow: 4096, far: 260 },
};

export class Game {
  constructor(canvas, input, ui) {
    this.input = input;
    this.ui = ui;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: settings.quality !== 'low', powerPreference: 'high-performance' });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.camera = new THREE.PerspectiveCamera(62, 1, 0.1, 500);
    this.state = 'menu';
    this.yaw = 0; this.pitch = -0.25;
    this.camTarget = new THREE.Vector3();
    this.camRes = new CANNON.RaycastResult();
    this.prevBtn = { btnL: false, btnR: false };
    this.toggle = [false, false];
    this.fpsT = 0; this.fpsN = 0;
    this.buildMenuScene();
    this.resize();
    addEventListener('resize', () => this.resize());
    this.last = performance.now();
    this.renderer.setAnimationLoop((t) => this.loop(t));
  }

  resize() {
    const w = innerWidth, h = innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
    if (this.menuCam) { this.menuCam.aspect = w / h; this.menuCam.updateProjectionMatrix(); }
  }

  applyQuality() {
    const q = QUALITY[settings.quality] || QUALITY.medium;
    this.renderer.setPixelRatio(Math.min(q.pr, devicePixelRatio || 1));
    const useShadow = settings.shadows && q.shadow > 0;
    this.renderer.shadowMap.enabled = useShadow;
    if (this.sun) {
      this.sun.castShadow = useShadow;
      if (useShadow && this.sun.shadow.mapSize.x !== q.shadow) {
        this.sun.shadow.mapSize.set(q.shadow, q.shadow);
        if (this.sun.shadow.map) { this.sun.shadow.map.dispose(); this.sun.shadow.map = null; }
      }
    }
    if (this.scene && this.scene.fog) { this.scene.fog.far = q.far; this.camera.far = q.far + 60; this.camera.updateProjectionMatrix(); }
    this.scene && this.scene.traverse((o) => { if (o.material) o.material.needsUpdate = true; });
    this.resize();
  }

  // ---------------- منوی اصلی (پس‌زمینه سه‌بعدی) ----------------
  buildMenuScene() {
    const s = this.menuScene = new THREE.Scene();
    s.background = skyTexture('#4f8fe6', '#9dc5f2', '#f1e6d6');
    s.fog = new THREE.Fog('#e6e9ee', 20, 70);
    s.add(new THREE.HemisphereLight('#cfe3ff', '#7a6a55', 1.0));
    const sun = new THREE.DirectionalLight('#fff4e0', 2.2);
    sun.position.set(4, 8, 5); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
    s.add(sun);
    const island = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 1.6, 1.2, 10), mat('grass'));
    island.position.y = -0.6; island.receiveShadow = true; s.add(island);
    const rock = new THREE.Mesh(new THREE.ConeGeometry(1.6, 2.6, 9), mat('stone'));
    rock.position.y = -2.4; rock.rotation.x = Math.PI; s.add(rock);
    for (let i = 0; i < 14; i++) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), mat('stone'));
      const a = i / 14 * Math.PI * 2, r = 12 + Math.random() * 14;
      m.position.set(Math.cos(a) * r, -2 + Math.random() * 6, -10 + Math.sin(a) * r);
      m.scale.setScalar(1 + Math.random() * 2.5); m.rotation.set(Math.random(), Math.random(), 0);
      s.add(m);
    }
    this.menuChar = createCharacter(settings.color);
    this.menuChar.addTo(s);
    const c = this.menuChar;
    c.torso.position.set(0, 1, 0);
    c.legsRoot.position.set(0, 0.64, 0);
    c.arms[0].position.set(-0.53, 1.12, 0); c.arms[0].rotation.z = -0.12;
    c.arms[1].position.set(0.53, 1.12, 0); c.arms[1].rotation.z = 0.12;
    this.menuRoot = new THREE.Group();
    s.add(this.menuRoot);
    this.menuCam = new THREE.PerspectiveCamera(45, 1, 0.1, 200);
    this.menuCam.position.set(-1.6, 1.7, 5.2);
    this.menuCam.lookAt(-1.6 + 1.0, 1.0, 0);
  }

  setMenuColor(col) { this.menuChar.setColor(col); }

  renderMenu(t) {
    const c = this.menuChar, k = t * 0.001;
    const g = [c.torso, c.legsRoot, c.arms[0], c.arms[1]];
    const rot = Math.sin(k * 0.5) * 0.6 + 0.3;
    // چرخش آرام دور محور
    for (const o of g) {
      if (!o.userData.base) o.userData.base = o.position.clone();
      const b = o.userData.base;
      o.position.set(b.x * Math.cos(rot), b.y + (o === c.legsRoot ? 0 : Math.sin(k * 2) * 0.02), -b.x * Math.sin(rot));
      o.rotation.y = rot;
    }
    c.arms[1].rotation.z = 0.12 + Math.max(0, Math.sin(k * 1.3)) * 0.4;
    this.renderer.shadowMap.enabled = true;
    this.renderer.render(this.menuScene, this.menuCam);
  }

  // ---------------- شروع مپ ----------------
  startMap(mapDef, opts = {}) {
    this.cleanup();
    const scene = this.scene = new THREE.Scene();
    const sky = mapDef.sky || ['#5c9cf2', '#a9cdf5', '#e8f1f8'];
    scene.background = skyTexture(sky[0], sky[1], sky[2]);
    scene.fog = new THREE.Fog(mapDef.fog || '#dbe7f3', 40, 140);
    const W = this.world = new CANNON.World({ gravity: new CANNON.Vec3(0, -9.82, 0) });
    W.broadphase = new CANNON.SAPBroadphase(W);
    W.allowSleep = false;
    W.solver.iterations = 14;
    W.defaultContactMaterial.friction = 0.3;
    const mats = this.mats = {
      ground: new CANNON.Material('ground'), player: new CANNON.Material('player'),
      hand: new CANNON.Material('hand'), prop: new CANNON.Material('prop'),
    };
    const cm = (a, b, friction, restitution = 0) => W.addContactMaterial(new CANNON.ContactMaterial(a, b, { friction, restitution }));
    cm(mats.player, mats.ground, 0); cm(mats.player, mats.prop, 0); cm(mats.player, mats.player, 0);
    cm(mats.hand, mats.ground, 0.9); cm(mats.hand, mats.prop, 0.9);
    cm(mats.prop, mats.ground, 0.45); cm(mats.prop, mats.prop, 0.5);

    scene.add(new THREE.HemisphereLight('#c9dcff', '#6e5d48', 0.85));
    const sun = this.sun = new THREE.DirectionalLight('#fff1d6', 2.4);
    sun.shadow.camera.left = -22; sun.shadow.camera.right = 22;
    sun.shadow.camera.top = 22; sun.shadow.camera.bottom = -22;
    sun.shadow.camera.near = 1; sun.shadow.camera.far = 90;
    sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
    scene.add(sun, sun.target);

    this.dynamics = [];
    this.npcs = [];
    this.score = 0;
    this.updaters = [];
    this.triggers = [];
    this.hintsShown = new Set();
    this.mapDef = mapDef;
    this.spawn = { x: 0, y: 1.2, z: 0, yaw: 0 };
    this.time = 0;

    W.addEventListener('preStep', () => {
      if (this.player) this.player.physicsStep(1 / 60);
      for (const n of this.npcs) n.physicsStep(1 / 60);
      for (const u of this.updaters) if (u.pre) u.pre(1 / 60);
    });

    mapDef.build(this);

    this.player = new Player(this, { color: settings.color, name: opts.showName ? settings.name : null });
    this.respawn(true);
    this.applyQuality();
    this.state = 'play';
    this.input.enabled = true;
    startWind();
  }

  cleanup() {
    stopWind();
    if (this.player) { this.player.dispose(); this.player = null; }
    if (this.npcs) { for (const n of this.npcs) n.dispose(); this.npcs = []; }
    if (this.scene) {
      this.scene.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
      this.scene = null;
    }
    this.world = null;
    this.input.enabled = false;
  }

  // ---------------- ابزار ساخت مپ ----------------
  box({ pos, size, mass = 0, tex = 'stone', color, kinematic = false, visible = true, noGrab = false, rot = 0, matOpts, shadow = true }) {
    const [w, h, d] = size;
    const body = new CANNON.Body({
      mass: kinematic ? 0 : mass,
      type: kinematic ? CANNON.Body.KINEMATIC : undefined,
      material: mass > 0 ? this.mats.prop : this.mats.ground,
      collisionFilterGroup: mass > 0 ? G.PROP : G.WORLD,
      collisionFilterMask: G.WORLD | G.PROP | G.PLAYER | G.ARM,
      linearDamping: 0.05, angularDamping: 0.1,
    });
    body.addShape(new CANNON.Box(new CANNON.Vec3(w / 2, h / 2, d / 2)));
    body.position.set(pos[0], pos[1], pos[2]);
    if (rot) body.quaternion.setFromAxisAngle(new CANNON.Vec3(0, 1, 0), rot);
    body.userData = { noGrab };
    this.world.addBody(body);
    let mesh = null;
    if (visible) {
      const m = color ? mat(tex, Object.assign({ color }, matOpts || {})) : mat(tex, matOpts || {});
      mesh = new THREE.Mesh(boxGeo(w, h, d), m);
      mesh.position.copy(body.position); mesh.quaternion.copy(body.quaternion);
      mesh.castShadow = shadow; mesh.receiveShadow = true;
      this.scene.add(mesh);
    }
    const obj = { body, mesh, home: pos.slice(), homeRot: rot };
    if ((mass > 0 || kinematic) && mesh) this.dynamics.push(obj);
    return obj;
  }

  // تبدیل یک جسم ثابت به جسم فیزیکی (مثلاً تخته‌ی پل که می‌ریزه)
  makeDynamic(obj, mass) {
    const b = obj.body;
    b.type = CANNON.Body.DYNAMIC; b.mass = mass;
    b.material = this.mats.prop; b.collisionFilterGroup = G.PROP;
    b.updateMassProperties(); b.wakeUp && b.wakeUp();
    obj.noReset = true;
    if (!this.dynamics.includes(obj)) this.dynamics.push(obj);
  }

  add(mesh, shadow = false) {
    mesh.traverse((m) => { if (m.isMesh) { m.castShadow = shadow; m.receiveShadow = true; } });
    this.scene.add(mesh); return mesh;
  }

  onUpdate(fn, pre) { this.updaters.push({ fn, pre }); }

  trigger(min, max, fn, once = true) { this.triggers.push({ min, max, fn, once, done: false }); }

  checkpoint(min, max, spawn) {
    this.trigger(min, max, () => {
      if (this.spawn === spawn) return;
      this.spawn = spawn; sfx.checkpoint(); this.ui.toast('✔ نقطه‌ی ذخیره');
    });
  }

  hint(min, max, text) { this.trigger(min, max, () => this.ui.toast(text, 5500)); }

  resetProp(o) {
    o.body.position.set(o.home[0], o.home[1], o.home[2]);
    o.body.quaternion.setFromAxisAngle(new CANNON.Vec3(0, 1, 0), o.homeRot || 0);
    o.body.velocity.setZero(); o.body.angularVelocity.setZero();
    if (this.player) for (const a of this.player.arms) if (a.grabBody === o.body) this.player.release(a);
  }

  respawn(first) {
    const s = this.spawn;
    this.player.placeAt(s.x, s.y, s.z, s.yaw);
    this.yaw = s.yaw; this.pitch = -0.25;
    this.camTarget.set(s.x, s.y + 0.7, s.z);
    this.toggle = [false, false];
    if (!first) sfx.splash();
  }

  win(title, sub) {
    if (this.state !== 'play') return;
    this.state = 'win';
    this.input.enabled = false; this.input.reset();
    sfx.win();
    this.ui.showWin(this.time, title, sub);
  }

  lose(title, sub) {
    if (this.state !== 'play') return;
    this.state = 'win';
    this.input.enabled = false; this.input.reset();
    sfx.splash();
    this.ui.showWin(this.time, title || '😵 باختی!', sub, true);
  }

  // آدمک‌های کامپیوتری (زامبی و ربات)
  spawnNPC(x, y, z, opts) {
    const n = new Player(this, Object.assign({ npc: true }, opts));
    n.placeAt(x, y, z, opts.yaw || 0);
    n.ai = opts.ai || null;
    n.data = {};
    this.npcs.push(n);
    return n;
  }

  removeNPC(n) {
    const i = this.npcs.indexOf(n);
    if (i < 0) return;
    for (const a of this.player.arms) if (a.grabBody === n.torso) this.player.release(a);
    for (const m of this.npcs) for (const a of m.arms) if (a.grabBody === n.torso) m.release(a);
    this.npcs.splice(i, 1);
    n.dispose();
  }

  // ---------------- حلقه‌ی اصلی ----------------
  loop(t) {
    const dt = Math.min(0.05, (t - this.last) / 1000);
    this.last = t;
    this.fpsN++; this.fpsT += dt;
    if (this.fpsT >= 0.5) { this.ui.fps(Math.round(this.fpsN / this.fpsT)); this.fpsN = 0; this.fpsT = 0; }

    if (this.state === 'menu' || !this.scene) { this.renderMenu(t); return; }

    if (this.state === 'play') {
      this.time += dt;
      this.handleInput(dt);
      this.world.step(1 / 60, dt, 4);
      for (const o of this.dynamics) {
        o.mesh.position.copy(o.body.position); o.mesh.quaternion.copy(o.body.quaternion);
        if (o.body.position.y < -12 && !o.noReset) this.resetProp(o);
      }
      this.player.updateVisual(dt);
      // کی کی رو گرفته؟ کسی که ولش کنن تا زمین نخوره بلند نمی‌شه
      const chars = [this.player, ...this.npcs];
      for (const c of chars) {
        const held = chars.some((o) => o !== c && o.arms.some((a) => a.grabBody === c.torso));
        if (c.stunned && !held) c.knock = Math.max(c.knock, 1.2);
        c.stunned = held;
      }
      for (const n of this.npcs.slice()) {
        if (n.ai) n.ai(n, dt);
        n.updateVisual(dt);
      }
      const p = this.player.torso.position;
      for (const tr of this.triggers) {
        if (tr.once && tr.done) continue;
        if (p.x > tr.min[0] && p.x < tr.max[0] && p.y > tr.min[1] && p.y < tr.max[1] && p.z > tr.min[2] && p.z < tr.max[2]) {
          tr.done = true; tr.fn();
        }
      }
      for (const u of this.updaters) if (u.fn) u.fn(dt, t);
      if (p.y < (this.mapDef.killY ?? -8) && this.state === 'play') {
        if (this.mapDef.onPlayerFall) this.mapDef.onPlayerFall(this);
        else { this.respawn(false); this.ui.toast('افتادی! دوباره 💪', 1800); }
      }
      this.ui.timer(this.time);
    }
    this.updateCamera(dt);
    this.renderer.render(this.scene, this.camera);
  }

  handleInput(dt) {
    const inp = this.input, pl = this.player;
    const look = inp.consumeLook();
    const s = 0.0055 * settings.sens;
    this.yaw -= look.x * s;
    this.pitch = Math.max(-1.05, Math.min(1.15, this.pitch - look.y * s));
    const m = inp.getMove();
    const grab = [inp.btn('btnL'), inp.btn('btnR')];
    if (settings.holdMode === 'toggle') {
      ['btnL', 'btnR'].forEach((id, i) => {
        if (grab[i] && !this.prevBtn[id]) { this.toggle[i] = !this.toggle[i]; sfx.click(); }
        this.prevBtn[id] = grab[i];
      });
      this.ui.setToggle(this.toggle);
      pl.input.grab = this.toggle.slice();
    } else {
      pl.input.grab = grab;
    }
    pl.input.mx = m.x; pl.input.my = m.y;
    pl.input.jump = inp.btn('btnJump');
    pl.input.yaw = this.yaw;
    pl.input.pitch = this.pitch;
  }

  updateCamera(dt) {
    const pl = this.player, t = pl.torso, p = t.position;
    const fp = settings.camMode === 'fp';
    const cp = Math.cos(this.pitch);
    const dx = -Math.sin(this.yaw) * cp, dy = Math.sin(this.pitch), dz = -Math.cos(this.yaw) * cp;
    // لرزش صفحه از ضربه‌ها و سقوط
    if (!this.prevVel) this.prevVel = new THREE.Vector3();
    const acc = Math.hypot(t.velocity.x - this.prevVel.x, t.velocity.y - this.prevVel.y, t.velocity.z - this.prevVel.z) / Math.max(dt, 0.001);
    this.prevVel.set(t.velocity.x, t.velocity.y, t.velocity.z);
    this.shake = Math.max((this.shake || 0) * Math.exp(-5 * dt), Math.min(1, Math.max(0, acc - 12) / 45));
    if (t.velocity.y < -7) this.shake = Math.max(this.shake, Math.min(0.6, (-t.velocity.y - 7) * 0.08));
    if (pl.stunned || pl.knock > 0) this.shake = Math.max(this.shake, 0.25);
    pl.vis.head.visible = !fp;
    if (pl.label) pl.label.visible = !fp;

    if (fp) {
      // ---- دوربین اول شخص ----
      const head = t.pointToWorldFrame(new CANNON.Vec3(0, 0.9, -0.12));
      const speed = Math.hypot(t.velocity.x, t.velocity.z);
      const bobA = pl.grounded ? Math.min(1, speed / 4) : 0;
      const bob = Math.sin(pl.walkPhase * 2) * 0.06 * bobA;
      const sway = Math.cos(pl.walkPhase) * 0.04 * bobA;
      const sh = this.shake * 0.12;
      const rx = Math.cos(this.yaw), rz = -Math.sin(this.yaw);
      this.camera.position.set(
        head.x + rx * sway + (Math.random() - 0.5) * sh,
        head.y + bob + (Math.random() - 0.5) * sh,
        head.z + rz * sway + (Math.random() - 0.5) * sh);
      this.camera.near = 0.08;
      this.camera.up.set(0, 1, 0);
      // وقتی شل و ولی، دوربین با سرت می‌چرخه
      if (pl.stunned || pl.knock > 0) {
        const u = t.quaternion.vmult(new CANNON.Vec3(0, 1, 0));
        this.camera.up.set(u.x * 0.6, 0.4 + Math.max(0, u.y) * 0.6, u.z * 0.6).normalize();
      }
      this.camera.lookAt(this.camera.position.x + dx, this.camera.position.y + dy, this.camera.position.z + dz);
      this.camera.rotateZ(Math.sin(pl.walkPhase) * 0.015 * bobA + (Math.random() - 0.5) * this.shake * 0.08);
      const air = pl.grounded ? 0 : Math.min(14, Math.abs(t.velocity.y) * 1.6);
      const fovT = 74 + Math.min(10, speed * 1.8) + air;
      this.camera.fov += (fovT - this.camera.fov) * (1 - Math.exp(-6 * dt));
      this.camera.updateProjectionMatrix();
    } else {
      // ---- دوربین سوم شخص ----
      const k = 1 - Math.exp(-14 * dt);
      this.camTarget.x += (p.x - this.camTarget.x) * k;
      this.camTarget.y += (p.y + 0.75 - this.camTarget.y) * k;
      this.camTarget.z += (p.z - this.camTarget.z) * k;
      let dist = 4.3;
      const T = this.camTarget;
      const from = new CANNON.Vec3(T.x, T.y, T.z), to = new CANNON.Vec3(T.x - dx * dist, T.y - dy * dist, T.z - dz * dist);
      this.camRes.reset();
      this.world.raycastClosest(from, to, { collisionFilterMask: G.WORLD, skipBackfaces: true }, this.camRes);
      if (this.camRes.hasHit) dist = Math.max(0.5, this.camRes.distance - 0.3);
      const sh = this.shake * 0.05;
      this.camera.position.set(T.x - dx * dist + (Math.random() - 0.5) * sh, T.y - dy * dist + (Math.random() - 0.5) * sh, T.z - dz * dist);
      this.camera.near = 0.1;
      this.camera.up.set(0, 1, 0);
      this.camera.lookAt(T);
      if (Math.abs(this.camera.fov - 62) > 0.1) { this.camera.fov += (62 - this.camera.fov) * 0.2; this.camera.updateProjectionMatrix(); }
    }
    // سایه همراه بازیکن
    this.sun.position.set(p.x + 14, p.y + 24, p.z + 9);
    this.sun.target.position.set(p.x, p.y, p.z);
  }

}
