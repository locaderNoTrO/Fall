import * as THREE from 'three';
import { mat } from '../textures.js';
import { mountains, botAI } from './common.js';

const R = 7;

// مپ ۵: نبرد روی صخره (فعلاً با ربات‌ها)
export default {
  id: 'arena',
  killY: -7,
  sky: ['#4b86d9', '#f0b27a', '#f6d7b0'],
  fog: '#e9c9a6',
  onPlayerFall(g) { g.lose('😵 پرتت کردن پایین!', `${g.npcs.length} ربات هنوز بالان`); },
  build(g) {
    g.box({ pos: [0, -6, 0], size: [R * 2, 12, R * 2], tex: 'stone', color: '#a8988a' });
    g.box({ pos: [0, 0.3, 0], size: [3, 0.6, 3], tex: 'stone', color: '#c2b29f' });
    g.box({ pos: [3.5, 0.5, -3.5], size: [1, 1, 1], mass: 9, tex: 'wood' });
    g.box({ pos: [-3.5, 0.5, 3.5], size: [1, 1, 1], mass: 9, tex: 'wood' });
    // پرچم‌های گوشه
    const cols = ['#e74c3c', '#3498db', '#2ecc71', '#f1c40f'];
    [[-R + 0.4, -R + 0.4], [R - 0.4, -R + 0.4], [R - 0.4, R - 0.4], [-R + 0.4, R - 0.4]].forEach(([x, z], i) => {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 3, 8), mat('metal', { color: '#ddd' }));
      pole.position.set(x, 1.5, z); g.add(pole, true);
      const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.55), new THREE.MeshStandardMaterial({ color: cols[i], side: THREE.DoubleSide }));
      flag.position.set(x + 0.45, 2.7, z); g.add(flag);
    });
    for (let i = 0; i < 14; i++) {
      const a = i / 14 * Math.PI * 2, r = 25 + Math.random() * 25;
      const m = new THREE.Mesh(new THREE.BoxGeometry(6 + Math.random() * 6, 30 + Math.random() * 20, 6 + Math.random() * 6), mat('stone', { color: '#9c8676' }));
      m.position.set(Math.cos(a) * r, -18 + Math.random() * 6, Math.sin(a) * r); g.add(m);
    }
    mountains(g, 0, 0, ['#9c7b62', '#b58c6c', '#7f6656'], 20, -30);
    const ground = new THREE.Mesh(new THREE.CylinderGeometry(80, 80, 1, 24), new THREE.MeshStandardMaterial({ color: '#6b5444' }));
    ground.position.y = -35; g.add(ground);

    g.spawn = { x: 0, y: 1.8, z: 0, yaw: 0 };
    const ai = botAI(g, R);
    const botCols = ['#e74c3c', '#3498db', '#2ecc71'];
    [[-4.5, -4.5], [4.5, -4.5], [0, 5]].forEach(([x, z], i) => {
      g.spawnNPC(x, 1.2, z, { color: botCols[i], name: 'ربات ' + (i + 1), torsoMass: 34, speed: 3.6, ai, yaw: Math.atan2(x, z) });
    });
    g.onUpdate(() => {
      for (const n of g.npcs.slice()) {
        if (n.torso.position.y < -7) {
          g.removeNPC(n);
          if (g.npcs.length === 0) g.win('🏆 قهرمان صخره!', 'همه‌ی ربات‌ها رو پرت کردی');
          else g.ui.toast(`💥 یه ربات افتاد! ${g.npcs.length} تا مونده`);
        }
      }
    });
    g.hint([-R, -1, -R], [R, 4, R], 'ربات‌ها رو بگیر و از صخره پرتشون کن پایین! مواظب باش تو رو نندازن');
  },
};
