import * as THREE from 'three';
import { mat } from '../textures.js';
import { sfx } from '../audio.js';

// مپ ۱: فرار از قلعه
// مسیر به سمت -Z : حیاط → دیوار کوتاه → جعبه و دیوار بلند → صفحه‌ی فشاری و دروازه → ستون‌های روی خندق → برج خروج
export default {
  id: 'castle',
  killY: -5,
  build(g) {
    const S = 'stone', F = 'floor';

    // ---------- بخش ۱: حیاط ----------
    g.box({ pos: [0, -0.5, -10], size: [16, 1, 24], tex: F });
    // سکوی B (ارتفاع ۱.۸)
    g.box({ pos: [0, 0.9, -28], size: [16, 1.8, 12], tex: S });
    // جعبه‌ی تمرینی کوچک در حیاط
    g.box({ pos: [-4, 0.5, -12], size: [1, 1, 1], mass: 8, tex: 'wood' });
    g.box({ pos: [4.5, 0.45, -15], size: [0.9, 0.9, 0.9], mass: 6, tex: 'wood' });

    // ---------- بخش ۲: جعبه و دیوار بلند ----------
    // سکوی C (ارتفاع ۵.۴) تا z=-60
    g.box({ pos: [0, 2.7, -47], size: [16, 5.4, 26], tex: S });
    g.box({ pos: [2.5, 1.8 + 0.7, -30], size: [1.4, 1.4, 1.4], mass: 18, tex: 'wood' });

    // ---------- بخش ۳: صفحه‌ی فشاری و دروازه ----------
    const crateC = g.box({ pos: [4.5, 5.4 + 0.6, -39], size: [1.2, 1.2, 1.2], mass: 12, tex: 'wood' });
    const plate = g.box({ pos: [-5, 5.45, -45], size: [1.8, 0.1, 1.8], tex: 'metal', color: '#c0392b' });
    const plateBase = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.06, 2.2), mat('metal', { color: '#333' }));
    plateBase.position.set(-5, 5.41, -45); g.add(plateBase);
    // دیوار دروازه در z=-50
    g.box({ pos: [-4.75, 8.7, -50], size: [6.5, 6.6, 1], tex: S });
    g.box({ pos: [4.75, 8.7, -50], size: [6.5, 6.6, 1], tex: S });
    g.box({ pos: [0, 10.2, -50], size: [3, 3.6, 1], tex: S });
    const gate = g.box({ pos: [0, 6.9, -50], size: [3, 3, 0.5], kinematic: true, tex: 'metal', color: '#6b4a2a', noGrab: true });
    const gateClosed = 6.9, gateOpen = 9.6;
    let gateWasOpen = false;
    const plateLamp = new THREE.Mesh(new THREE.SphereGeometry(0.25, 12, 8), new THREE.MeshStandardMaterial({ color: '#ff3b30', emissive: '#ff3b30', emissiveIntensity: 1.5 }));
    plateLamp.position.set(-2, 8.9, -49.4); g.add(plateLamp);

    g.onUpdate((dt) => {
      // چیزی روی صفحه هست؟
      const px = -5, pz = -45, h = 1.0;
      let pressed = false;
      const check = (b) => Math.abs(b.position.x - px) < h && Math.abs(b.position.z - pz) < h && b.position.y > 5.3 && b.position.y < 7.2;
      for (const o of g.dynamics) if (o.body.mass > 0 && check(o.body)) pressed = true;
      if (check(g.player.torso)) pressed = true;
      plate.mesh.position.y = pressed ? 5.42 : 5.45;
      plate.mesh.material.color.set(pressed ? '#27ae60' : '#c0392b');
      plateLamp.material.color.set(pressed ? '#2ecc71' : '#ff3b30');
      plateLamp.material.emissive.set(pressed ? '#2ecc71' : '#ff3b30');
      if (pressed !== gateWasOpen) { gateWasOpen = pressed; sfx.gate(); }
    }, () => {
      const target = gateWasOpen ? gateOpen : gateClosed;
      const dy = target - gate.body.position.y;
      gate.body.velocity.set(0, Math.max(-2.5, Math.min(2.5, dy * 4)), 0);
    });

    // ---------- بخش ۴: ستون‌ها روی خندق ----------
    const pillars = [[0, -63], [1.6, -66.5], [-1, -70]];
    for (const [x, z] of pillars) g.box({ pos: [x, -0.3, z], size: [1.6, 11.4, 1.6], tex: S });
    // سکوی D و برج خروج
    g.box({ pos: [0, -0.3, -76.5], size: [10, 11.4, 7], tex: S });
    g.box({ pos: [0, 0.45, -84], size: [10, 13.5, 8], tex: S });
    // در خروج نورانی
    const arch = new THREE.Group();
    const archMat = mat('stone', { color: '#d9d2c3' });
    const p1 = new THREE.Mesh(new THREE.BoxGeometry(0.6, 3.2, 0.6), archMat); p1.position.set(-1.5, 1.6, 0);
    const p2 = p1.clone(); p2.position.x = 1.5;
    const top = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.6, 0.6), archMat); top.position.y = 3.3;
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 3), new THREE.MeshBasicMaterial({ color: '#fff6c8', transparent: true, opacity: 0.85, side: THREE.DoubleSide }));
    glow.position.y = 1.5;
    arch.add(p1, p2, top, glow);
    arch.position.set(0, 7.2, -86.5);
    g.add(arch, true);
    g.onUpdate((dt, t) => { glow.material.opacity = 0.65 + Math.sin(t * 0.004) * 0.2; });
    g.trigger([-1.6, 7, -88], [1.6, 11, -85.6], () => g.win());

    // ---------- دیوارهای قلعه (مرز) ----------
    for (const s of [-1, 1]) {
      g.box({ pos: [s * 8.5, 4, -29], size: [1, 20, 63], tex: S });
      // کنگره‌ها (فقط ظاهر)
      for (let z = 1.5; z > -60; z -= 1.6) {
        const m = new THREE.Mesh(new THREE.BoxGeometry(1, 0.9, 0.8), mat(S));
        m.position.set(s * 8.5, 14.45, z); g.add(m, true);
      }
      // دیوار نامرئی کناری بعد از قلعه
      g.box({ pos: [s * 5.6, 12, -75], size: [0.5, 30, 30], visible: false, noGrab: true });
    }
    g.box({ pos: [0, 4, 2.5], size: [18, 20, 1], tex: S });

    // برج‌های گوشه
    const towerMat = mat(S), roofMat = mat('roof');
    for (const [x, z] of [[-9.5, 2.5], [9.5, 2.5], [-9.5, -60], [9.5, -60]]) {
      const tw = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.4, 26, 14), towerMat);
      tw.position.set(x, 7, z); g.add(tw, true);
      const rf = new THREE.Mesh(new THREE.ConeGeometry(2.8, 4.5, 14), roofMat);
      rf.position.set(x, 22.2, z); g.add(rf, true);
    }

    // مشعل‌ها و پرچم‌ها
    const flameMat = new THREE.MeshStandardMaterial({ color: '#ffb340', emissive: '#ff8a1a', emissiveIntensity: 2.5 });
    const flames = [];
    const torchZ = [[-6, 2.2], [-18, 2.2], [-26, 4.2], [-38, 7.6], [-46, 7.6], [-56, 7.6]];
    for (const s of [-1, 1]) for (const [z, y] of torchZ) {
      const holder = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.5, 0.15), mat('metal', { color: '#3a3a3a' }));
      holder.position.set(s * 7.9, y, z); g.add(holder);
      const f = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.4, 8), flameMat);
      f.position.set(s * 7.9, y + 0.42, z); g.add(f); flames.push(f);
    }
    const bannerCols = ['#b0302a', '#2a5bb0'];
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) {
      const b = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 3.6), new THREE.MeshStandardMaterial({ color: bannerCols[i % 2], side: THREE.DoubleSide, roughness: 1 }));
      b.position.set(s * 7.98, i < 2 ? 4.5 : 9.8, -10 - i * 13);
      b.rotation.y = s * -Math.PI / 2; g.add(b);
    }
    g.onUpdate((dt, t) => {
      for (let i = 0; i < flames.length; i++) {
        const k = 1 + Math.sin(t * 0.02 + i * 1.7) * 0.15;
        flames[i].scale.set(k, 1 + Math.sin(t * 0.03 + i) * 0.2, k);
      }
    });

    // ---------- بیرون: خندق، زمین، کوه‌ها ----------
    const water = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), new THREE.MeshStandardMaterial({ color: '#2f7096', roughness: 0.15, metalness: 0.2, transparent: true, opacity: 0.92 }));
    water.rotation.x = -Math.PI / 2; water.position.y = -4.6; g.add(water);
    g.onUpdate((dt, t) => { water.position.y = -4.6 + Math.sin(t * 0.001) * 0.05; });
    const landMat = mat('grass');
    for (const [x, z, w, d] of [[-60, -40, 80, 200], [60, -40, 80, 200], [0, -150, 200, 60], [0, 50, 200, 60]]) {
      const l = new THREE.Mesh(new THREE.BoxGeometry(w, 2, d), landMat);
      l.position.set(x, -4.2, z); g.add(l);
    }
    const mCols = ['#6b7f5a', '#7c8a6a', '#8a8f7d', '#5f7350'];
    for (let i = 0; i < 26; i++) {
      const a = i / 26 * Math.PI * 2;
      const r = 110 + Math.random() * 50;
      const h = 30 + Math.random() * 45;
      const m = new THREE.Mesh(new THREE.ConeGeometry(18 + Math.random() * 18, h, 7), new THREE.MeshStandardMaterial({ color: mCols[i % 4], flatShading: true, roughness: 1 }));
      m.position.set(Math.cos(a) * r, -4 + h / 2, -40 + Math.sin(a) * r);
      g.add(m);
      const snow = new THREE.Mesh(new THREE.ConeGeometry(m.geometry.parameters.radius * 0.28, h * 0.28, 7), new THREE.MeshStandardMaterial({ color: '#f4f6f8', flatShading: true }));
      snow.position.set(m.position.x, -4 + h * 0.86, m.position.z); g.add(snow);
    }
    // ابرها
    const cloudMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1, transparent: true, opacity: 0.9 });
    const clouds = [];
    for (let i = 0; i < 12; i++) {
      const c = new THREE.Group();
      for (let j = 0; j < 4; j++) {
        const s = new THREE.Mesh(new THREE.SphereGeometry(3 + Math.random() * 3, 10, 8), cloudMat);
        s.position.set(j * 4 - 6, Math.random() * 2, Math.random() * 3); s.scale.y = 0.6; c.add(s);
      }
      c.position.set(-120 + Math.random() * 240, 35 + Math.random() * 20, -160 + Math.random() * 200);
      g.add(c); clouds.push(c);
    }
    g.onUpdate((dt) => { for (const c of clouds) { c.position.x += dt * 1.5; if (c.position.x > 130) c.position.x = -130; } });

    // ---------- نقاط ذخیره و راهنما ----------
    g.spawn = { x: 0, y: 1.2, z: -3, yaw: 0 };
    g.checkpoint([-8, 1.6, -34], [8, 5, -22.5], { x: 0, y: 3, z: -25, yaw: 0 });
    g.checkpoint([-8, 5.2, -49], [8, 9, -34.5], { x: 0, y: 6.6, z: -37, yaw: 0 });
    g.checkpoint([-8, 5.2, -60], [8, 9, -50.6], { x: 0, y: 6.6, z: -54, yaw: 0 });
    g.checkpoint([-5, 5.2, -80], [5, 9, -73], { x: 0, y: 6.6, z: -75, yaw: 0 });

    g.hint([-8, -1, -6], [8, 4, 2], 'با جوی‌استیک راه برو و با کشیدن صفحه دوربین رو بچرخون');
    g.hint([-8, -1, -22], [8, 4, -16], 'دکمه‌ی دست رو بزن تا دستت بیاد بالا • به بالا نگاه کن و لبه رو بگیر، بعد دوربین رو پایین بکش تا خودت رو بالا بکشی');
    g.hint([-8, 1.6, -33], [8, 5, -29], 'دیوار بلنده! جعبه رو هل بده کنار دیوار و ازش برو بالا');
    g.hint([-8, 5.2, -42], [8, 9, -36], 'دروازه بسته‌ست… یه چیز سنگین بذار روی صفحه‌ی قرمز');
    g.hint([-8, 5.2, -60], [8, 9, -57], 'از روی ستون‌ها بپر! نیفتی تو آب 😅');
  },
};
