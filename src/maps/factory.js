import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import { mat } from '../textures.js';
import { G } from '../physics.js';
import { sfx } from '../audio.js';
import { exitArch } from './common.js';

const NEED = 6; // تعداد زغال لازم برای کوره

function wheelbarrow(g, x, z) {
  const wm = new CANNON.Material('barrow');
  g.world.addContactMaterial(new CANNON.ContactMaterial(wm, g.mats.ground, { friction: 0.1, restitution: 0 }));
  const body = new CANNON.Body({
    mass: 14, material: wm, linearDamping: 0.1, angularDamping: 0.3,
    collisionFilterGroup: G.PROP, collisionFilterMask: G.WORLD | G.PROP | G.PLAYER | G.ARM,
  });
  const parts = [
    // [halfExtents, offset, color]
    [[0.5, 0.05, 0.65], [0, 0.5, 0], '#c0392b'],
    [[0.05, 0.18, 0.65], [-0.5, 0.68, 0], '#c0392b'],
    [[0.05, 0.18, 0.65], [0.5, 0.68, 0], '#c0392b'],
    [[0.5, 0.18, 0.05], [0, 0.68, -0.65], '#c0392b'],
    [[0.5, 0.18, 0.05], [0, 0.68, 0.65], '#c0392b'],
    [[0.04, 0.22, 0.04], [-0.35, 0.22, 0.5], '#555'],
    [[0.04, 0.22, 0.04], [0.35, 0.22, 0.5], '#555'],
    [[0.045, 0.045, 0.45], [-0.42, 0.72, 1.1], '#8b5a2b'],
    [[0.045, 0.045, 0.45], [0.42, 0.72, 1.1], '#8b5a2b'],
  ];
  const group = new THREE.Group();
  for (const [he, off, col] of parts) {
    body.addShape(new CANNON.Box(new CANNON.Vec3(...he)), new CANNON.Vec3(...off));
    const m = new THREE.Mesh(new THREE.BoxGeometry(he[0] * 2, he[1] * 2, he[2] * 2), mat('metal', { color: col }));
    m.position.set(...off); m.castShadow = true; m.receiveShadow = true; group.add(m);
  }
  body.addShape(new CANNON.Sphere(0.25), new CANNON.Vec3(0, 0.25, -0.78));
  const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.14, 16), new THREE.MeshStandardMaterial({ color: '#222', roughness: 0.9 }));
  wheel.rotation.z = Math.PI / 2; wheel.position.set(0, 0.25, -0.78); wheel.castShadow = true; group.add(wheel);
  body.position.set(x, 0.05, z);
  body.userData = {};
  g.world.addBody(body);
  g.scene.add(group);
  const obj = { body, mesh: group, home: [x, 0.05, z], homeRot: 0 };
  g.dynamics.push(obj);
  return obj;
}

// مپ ۳: کارخانه‌ی زغال
export default {
  id: 'factory',
  killY: -6,
  sky: ['#48525d', '#8f9294', '#bdb5a8'],
  fog: '#9d978d',
  build(g) {
    const B = 'brick', M = 'metal';
    // کف سالن
    g.box({ pos: [0, -0.5, -12], size: [16, 1, 28], tex: 'floor', color: '#8a8580' });
    for (const s of [-1, 1]) g.box({ pos: [s * 8.5, 5, -12], size: [1, 12, 29], tex: B });
    g.box({ pos: [0, 5, 2.5], size: [18, 12, 1], tex: B });
    // دیوار جلو با در
    g.box({ pos: [-4.75, 5, -26.5], size: [6.5, 12, 1], tex: B });
    g.box({ pos: [4.75, 5, -26.5], size: [6.5, 12, 1], tex: B });
    g.box({ pos: [0, 7.5, -26.5], size: [3, 7, 1], tex: B });
    const door = g.box({ pos: [0, 1.5, -26.5], size: [3, 3, 0.4], kinematic: true, tex: M, color: '#d4a017', noGrab: true });
    // تیرهای سقف (ظاهر)
    for (let z = 0; z > -26; z -= 4) {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(17, 0.4, 0.4), mat(M, { color: '#555' }));
      beam.position.set(0, 10.5, z); g.add(beam, true);
    }

    // کپه‌ی زغال
    const coals = [];
    for (let i = 0; i < 14; i++) {
      const c = g.box({ pos: [4.5 + (i % 3) * 0.45, 0.2 + Math.floor(i / 6) * 0.42, -2 - (i % 5) * 0.45], size: [0.38, 0.38, 0.38], mass: 2.5, tex: 'coal' });
      c.coal = true; coals.push(c);
    }
    wheelbarrow(g, 1.5, -5);

    // کوره
    const fx = -5, fz = -22.5;
    g.box({ pos: [fx - 1.6, 1.5, fz], size: [0.4, 3, 3], tex: B });
    g.box({ pos: [fx + 1.6, 1.5, fz], size: [0.4, 3, 3], tex: B });
    g.box({ pos: [fx, 1.5, fz - 1.7], size: [3.6, 3, 0.4], tex: B });
    g.box({ pos: [fx, 2.2, fz + 1.7], size: [3.6, 1.6, 0.4], tex: B });
    g.box({ pos: [fx, 3.2, fz], size: [3.6, 0.4, 3.8], tex: B });
    const chimney = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.8, 9, 12), mat(B));
    chimney.position.set(fx, 7.6, fz - 0.5); g.add(chimney, true);
    const fireMat = new THREE.MeshStandardMaterial({ color: '#331100', emissive: '#ff5a00', emissiveIntensity: 0.05 });
    const fire = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.3, 2.6), fireMat);
    fire.position.set(fx, 0.15, fz); g.add(fire);
    const fireLight = new THREE.PointLight('#ff7a20', 0, 10);
    fireLight.position.set(fx, 1, fz + 1); g.scene.add(fireLight);
    // تابلو شمارنده
    const sign = document.createElement('canvas'); sign.width = 256; sign.height = 128;
    const sctx = sign.getContext('2d');
    const signTex = new THREE.CanvasTexture(sign); signTex.colorSpace = THREE.SRGBColorSpace;
    const signMesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 1), new THREE.MeshBasicMaterial({ map: signTex }));
    signMesh.position.set(fx, 4.3, fz + 1.95); g.add(signMesh);
    let count = 0;
    const drawSign = () => {
      sctx.fillStyle = '#111'; sctx.fillRect(0, 0, 256, 128);
      sctx.fillStyle = count >= NEED ? '#2ecc71' : '#ffb340'; sctx.font = 'bold 60px sans-serif';
      sctx.textAlign = 'center'; sctx.textBaseline = 'middle';
      sctx.fillText(`${count} / ${NEED}`, 128, 64); signTex.needsUpdate = true;
    };
    drawSign();

    let doorOpen = false;
    g.onUpdate((dt, t) => {
      for (const c of coals) {
        if (c.burned) continue;
        const p = c.body.position;
        if (p.x > fx - 1.4 && p.x < fx + 1.4 && p.z > fz - 1.5 && p.z < fz + 1.4 && p.y < 1.5 && p.y > -0.5) {
          c.burned = true; count++;
          for (const a of g.player.arms) if (a.grabBody === c.body) g.player.release(a);
          g.world.removeBody(c.body); g.scene.remove(c.mesh);
          g.dynamics.splice(g.dynamics.indexOf(c), 1);
          sfx.checkpoint(); drawSign();
          g.ui.toast(count >= NEED ? '🔥 کوره روشن شد! در باز شد' : `🔥 زغال ${count} از ${NEED}`);
          if (count >= NEED && !doorOpen) { doorOpen = true; sfx.gate(); }
        }
      }
      const k = Math.min(1, count / NEED);
      fireMat.emissiveIntensity = 0.05 + k * 2.5 + Math.sin(t * 0.02) * 0.2 * k;
      fireLight.intensity = k * 25;
    }, () => {
      const target = doorOpen ? 4.6 : 1.5;
      door.body.velocity.set(0, Math.max(-2, Math.min(2, (target - door.body.position.y) * 4)), 0);
    });

    // پل خراب
    g.box({ pos: [0, -0.5, -28.5], size: [4, 1, 3], tex: 'floor', color: '#8a8580' });
    const planks = [];
    for (let i = 0; i < 8; i++) {
      const p = g.box({ pos: [(Math.random() - 0.5) * 0.3, -0.12, -30.9 - i * 1.75], size: [2.2, 0.24, 1.65], tex: 'wood', rot: (Math.random() - 0.5) * 0.08 });
      p.fallT = -1; planks.push(p);
    }
    const ropeMat = new THREE.MeshStandardMaterial({ color: '#8b6b3e' });
    for (const s of [-1, 1]) {
      const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 15, 6), ropeMat);
      rope.rotation.x = Math.PI / 2; rope.position.set(s * 1.25, 0.9, -37); g.add(rope);
    }
    g.onUpdate((dt) => {
      const pp = g.player.torso.position;
      for (const p of planks) {
        if (p.fallT === -1) {
          const b = p.body.position;
          if (Math.abs(pp.x - b.x) < 1.3 && Math.abs(pp.z - b.z) < 1.0 && pp.y > 0 && pp.y < 2.2) { p.fallT = 0.45; sfx.land(0.6); }
        } else if (p.fallT > 0) {
          p.fallT -= dt;
          p.mesh.position.x = p.body.position.x + (Math.random() - 0.5) * 0.05; // لرزش
          if (p.fallT <= 0) {
            g.makeDynamic(p, 10);
            p.body.angularVelocity.set((Math.random() - 0.5) * 2, 0, (Math.random() - 0.5) * 2);
          }
        }
      }
    });
    // گودال زیر پل
    const pit = new THREE.Mesh(new THREE.BoxGeometry(30, 1, 30), new THREE.MeshStandardMaterial({ color: '#1a1410' }));
    pit.position.set(0, -14, -40); g.add(pit);
    const lava = new THREE.Mesh(new THREE.PlaneGeometry(30, 22), new THREE.MeshStandardMaterial({ color: '#ff4a00', emissive: '#ff3300', emissiveIntensity: 1.2 }));
    lava.rotation.x = -Math.PI / 2; lava.position.set(0, -12, -38); g.add(lava);

    // سکوی پایانی
    g.box({ pos: [0, -0.5, -49.5], size: [8, 1, 10], tex: 'floor', color: '#8a8580' });
    exitArch(g, 0, 0, -53, M, '#9aa0a6');
    for (const s of [-1, 1]) g.box({ pos: [s * 6, 12, -40], size: [0.5, 40, 30], visible: false, noGrab: true });

    // بیرون کارخانه
    const ground = new THREE.Mesh(new THREE.BoxGeometry(300, 1, 300), new THREE.MeshStandardMaterial({ color: '#5b5a52', roughness: 1 }));
    ground.position.set(0, -15, -40); g.add(ground);
    for (let i = 0; i < 10; i++) {
      const ch = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 2, 30 + Math.random() * 20, 10), mat(B));
      const a = Math.random() * Math.PI * 2, r = 50 + Math.random() * 60;
      ch.position.set(Math.cos(a) * r, 5, -40 + Math.sin(a) * r); g.add(ch);
    }

    g.spawn = { x: 0, y: 1.2, z: -8, yaw: 0 };
    g.checkpoint([-2, -1, -30], [2, 4, -27], { x: 0, y: 1.2, z: -28.5, yaw: 0 });
    g.hint([-8, -1, -12], [8, 4, -4], 'زغال‌ها رو بریز تو فرقون، دسته‌هاش رو با دو دست بگیر و ببر تو کوره (۶ تا)');
    g.hint([-2, -1, -30], [2, 4, -27], 'پل داره می‌ریزه! سریع بدو و رد شو 🏃');
  },
};
