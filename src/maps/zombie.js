import * as THREE from 'three';
import { mat } from '../textures.js';
import { mountains, zombieAI } from './common.js';

const GOAL = 20, R = 9, MAX_ALIVE = 5;

// مپ ۴: صخره‌ی زامبی‌ها
export default {
  id: 'zombie',
  killY: -7,
  sky: ['#2c3e5c', '#7a6f8e', '#c49a8a'],
  fog: '#8c7f8f',
  onPlayerFall(g) { g.respawn(false); g.ui.toast('افتادی! دوباره 💪', 1800); },
  build(g) {
    // بالای صخره
    g.box({ pos: [0, -6, 0], size: [R * 2, 12, R * 2], tex: 'stone', color: '#9a8f86' });
    // سنگ‌های قابل هل دادن
    g.box({ pos: [3, 0.5, 3], size: [1, 1, 1], mass: 10, tex: 'stone' });
    g.box({ pos: [-4, 0.4, -2], size: [0.8, 0.8, 0.8], mass: 7, tex: 'stone' });
    // ستون‌های سنگی
    g.box({ pos: [-5, 1.2, 5], size: [1.2, 2.4, 1.2], tex: 'stone' });
    g.box({ pos: [5.5, 0.8, -5], size: [1.6, 1.6, 1.6], tex: 'stone' });

    // دره و صخره‌های دور
    const deep = new THREE.Mesh(new THREE.CylinderGeometry(60, 60, 1, 24), new THREE.MeshStandardMaterial({ color: '#2a2a30' }));
    deep.position.y = -30; g.add(deep);
    for (let i = 0; i < 16; i++) {
      const a = i / 16 * Math.PI * 2, r = 30 + Math.random() * 20;
      const m = new THREE.Mesh(new THREE.BoxGeometry(8 + Math.random() * 8, 40 + Math.random() * 20, 8 + Math.random() * 8), mat('stone', { color: '#6f6660' }));
      m.position.set(Math.cos(a) * r, -15, Math.sin(a) * r); m.rotation.y = Math.random(); g.add(m);
    }
    mountains(g, 0, 0, ['#4a4458', '#5b5068', '#3d3a4a'], 20, -30);
    // مه پایین دره
    const mist = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.MeshBasicMaterial({ color: '#b8a8b8', transparent: true, opacity: 0.35 }));
    mist.rotation.x = -Math.PI / 2; mist.position.y = -14; g.add(mist);

    g.spawn = { x: 0, y: 1.2, z: 0, yaw: 0 };
    let timer = 2, thrown = 0;
    const ai = zombieAI(g);
    const spawnZombie = () => {
      const side = Math.floor(Math.random() * 4);
      const u = (Math.random() - 0.5) * (R * 2 - 3);
      let x, z, inX = 0, inZ = 0;
      if (side === 0) { x = u; z = R + 0.6; inZ = -1; }
      else if (side === 1) { x = u; z = -R - 0.6; inZ = 1; }
      else if (side === 2) { x = R + 0.6; z = u; inX = -1; }
      else { x = -R - 0.6; z = u; inX = 1; }
      const shades = ['#7fa35b', '#6e9150', '#8aa86a', '#5f7f47'];
      const n = g.spawnNPC(x, -1.4, z, { color: shades[Math.floor(Math.random() * 4)], torsoMass: 22, speed: 1.5, canGrab: false, ai, yaw: Math.atan2(-inX, -inZ) });
      n.data.inX = inX; n.data.inZ = inZ;
      n.climbT = 1.1;
    };
    g.onUpdate((dt) => {
      timer -= dt;
      if (timer <= 0 && g.npcs.length < MAX_ALIVE) { spawnZombie(); timer = 3.5 + Math.random() * 2; }
      for (const n of g.npcs.slice()) {
        if (n.climbT <= 0 && n.torso.position.y < -7) {
          g.removeNPC(n); thrown++;
          g.ui.toast(`🧟 ${thrown} از ${GOAL} زامبی پرت شد`);
          if (thrown >= GOAL) g.win('🏆 همه‌ی زامبی‌ها رو پرت کردی!', `${GOAL} زامبی`);
        } else if (n.torso.position.y < -30) g.removeNPC(n);
      }
    });
    g.hint([-R, -1, -R], [R, 4, R], 'زامبی‌ها دارن از صخره میان بالا! با دو دست بلندشون کن و پرتشون کن ته دره');
  },
};
