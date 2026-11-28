import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import { mat } from '../textures.js';
import { exitArch, mountains } from './common.js';

// مپ ۲: فرار از صخره‌های صحرا
export default {
  id: 'desert',
  killY: -6,
  sky: ['#3f86d6', '#f0d29a', '#f7e2bd'],
  fog: '#efd9b0',
  build(g) {
    const SS = 'sandstone';
    // شروع: زمین شنی
    g.box({ pos: [0, -0.5, -8], size: [14, 1, 20], tex: 'sand' });
    // لبه‌ی ۱ (۱.۸ متر)
    g.box({ pos: [0, 0.9, -24], size: [14, 1.8, 12], tex: SS });
    // سنگ برای هل دادن
    g.box({ pos: [-3, 1.8 + 0.7, -26], size: [1.4, 1.4, 1.4], mass: 20, tex: SS, color: '#d9a46c' });
    g.box({ pos: [3, 0.4, -10], size: [0.8, 0.8, 0.8], mass: 6, tex: SS, color: '#e0b07a' });
    // لبه‌ی ۲ (۵.۴ متر)
    g.box({ pos: [0, 2.7, -36], size: [14, 5.4, 12], tex: SS });

    // دره با سکوی متحرک
    const plat = g.box({ pos: [0, 5.2, -45.5], size: [3, 0.4, 3], kinematic: true, tex: 'wood' });
    let tt = 0;
    g.onUpdate(null, (dt) => {
      tt += dt;
      const z = -50 + Math.sin(tt * 0.55 + Math.PI / 2) * 4.5;
      const x = Math.sin(tt * 0.3) * 1.2;
      plat.body.velocity.set((x - plat.body.position.x) / dt, (5.2 - plat.body.position.y) / dt, (z - plat.body.position.z) / dt);
    });
    // کف دره (فقط ظاهر)
    const floor = new THREE.Mesh(new THREE.BoxGeometry(30, 1, 40), mat('sand'));
    floor.position.set(0, -10, -50); g.add(floor);

    // لبه‌ی دوم دره و ستون پایانی
    g.box({ pos: [0, -1.3, -63], size: [12, 13.4, 10], tex: SS });
    // کاکتوس‌های ستونی برای بالا رفتن
    g.box({ pos: [-2.5, 6.0, -66], size: [1.2, 1.2, 1.2], mass: 10, tex: SS, color: '#d9a46c' });
    g.box({ pos: [0, -0.4, -71], size: [8, 15.2, 6], tex: SS });
    exitArch(g, 0, 7.2, -72.5, SS, '#e8c79a');

    // دیواره‌های بلند صخره در دو طرف
    for (const s of [-1, 1]) {
      g.box({ pos: [s * 8, 6, -36], size: [2, 30, 80], tex: SS });
      for (let i = 0; i < 9; i++) {
        const r = new THREE.Mesh(new THREE.BoxGeometry(3 + Math.random() * 3, 6 + Math.random() * 10, 6 + Math.random() * 6), mat(SS));
        r.position.set(s * (10 + Math.random() * 3), 18 + Math.random() * 6, -i * 9 + 2);
        r.rotation.y = Math.random(); g.add(r);
      }
    }
    g.box({ pos: [0, 6, 2.5], size: [16, 30, 1], tex: SS });

    // کاکتوس‌ها
    const cMat = new THREE.MeshStandardMaterial({ color: '#4f8a3a', roughness: 0.8 });
    for (const [x, z] of [[-5, -3], [5.5, -14], [-5.5, -16], [5, -60], [-4.5, -61]]) {
      const y = z < -55 ? 5.4 : 0;
      const c = new THREE.Group();
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.28, 2.2, 10), cMat); trunk.position.y = 1.1;
      const arm1 = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.9, 8), cMat); arm1.position.set(0.4, 1.3, 0);
      const arm2 = arm1.clone(); arm2.position.set(-0.4, 1.0, 0);
      c.add(trunk, arm1, arm2); c.position.set(x, y, z); g.add(c, true);
    }
    // تپه‌های شنی دور
    const dMat = mat('sand');
    for (let i = 0; i < 20; i++) {
      const d = new THREE.Mesh(new THREE.SphereGeometry(20 + Math.random() * 20, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), dMat);
      const a = Math.random() * Math.PI * 2, r = 60 + Math.random() * 60;
      d.position.set(Math.cos(a) * r, -8, -40 + Math.sin(a) * r); d.scale.y = 0.35; g.add(d);
    }
    mountains(g, 0, -40, ['#c9925a', '#b97f4a', '#d6a46e'], 18, -8);

    g.spawn = { x: 0, y: 1.2, z: -3, yaw: 0 };
    g.checkpoint([-7, 1.6, -30], [7, 5, -18.5], { x: 0, y: 3, z: -21, yaw: 0 });
    g.checkpoint([-7, 5.2, -42], [7, 9, -30.5], { x: 0, y: 6.6, z: -33, yaw: 0 });
    g.checkpoint([-6, 5.2, -68], [6, 9, -58.5], { x: 0, y: 6.6, z: -60, yaw: 0 });
    g.hint([-7, -1, -6], [7, 4, 2], 'از صخره‌های صحرا فرار کن! اول از لبه برو بالا');
    g.hint([-7, 1.6, -29], [7, 5, -22], 'سنگ رو هل بده کنار دیوار و ازش برو بالا');
    g.hint([-7, 5.2, -42], [7, 9, -38], 'منتظر سکوی چوبی بمون و بپر روش!');
    g.hint([-6, 5.2, -66], [6, 9, -60], 'سنگ رو بیار کنار ستون آخر، یا بپر لبه رو بگیر');
  },
};
