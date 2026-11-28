import * as THREE from 'three';
import { mat } from '../textures.js';

// در خروج نورانی
export function exitArch(g, x, y, z, stoneTex = 'stone', color = '#d9d2c3') {
  const arch = new THREE.Group();
  const m = mat(stoneTex, { color });
  const p1 = new THREE.Mesh(new THREE.BoxGeometry(0.6, 3.2, 0.6), m); p1.position.set(-1.5, 1.6, 0);
  const p2 = p1.clone(); p2.position.x = 1.5;
  const top = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.6, 0.6), m); top.position.y = 3.3;
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 3), new THREE.MeshBasicMaterial({ color: '#fff6c8', transparent: true, opacity: 0.85, side: THREE.DoubleSide }));
  glow.position.y = 1.5;
  arch.add(p1, p2, top, glow);
  arch.position.set(x, y, z);
  g.add(arch, true);
  g.onUpdate((dt, t) => { glow.material.opacity = 0.65 + Math.sin(t * 0.004) * 0.2; });
  g.trigger([x - 1.6, y - 0.2, z - 1.4], [x + 1.6, y + 4, z + 1.2], () => g.win());
}

export function mountains(g, cx, cz, cols, n = 24, base = -4) {
  for (let i = 0; i < n; i++) {
    const a = i / n * Math.PI * 2;
    const r = 110 + Math.random() * 50;
    const h = 30 + Math.random() * 40;
    const rad = 18 + Math.random() * 18;
    const m = new THREE.Mesh(new THREE.ConeGeometry(rad, h, 7), new THREE.MeshStandardMaterial({ color: cols[i % cols.length], flatShading: true, roughness: 1 }));
    m.position.set(cx + Math.cos(a) * r, base + h / 2, cz + Math.sin(a) * r);
    g.add(m);
  }
}

// هوش مصنوعی زامبی: آروم میاد سمت بازیکن با دست‌های جلو
export function zombieAI(g) {
  return (n, dt) => {
    const p = g.player.torso.position, t = n.torso.position;
    if (n.stunned) { n.climbT = 0; return; }
    if (n.climbT > 0) {
      // بالا اومدن از لبه‌ی صخره
      const d = n.data;
      n.torso.velocity.set(d.inX * 1.7, 2.8, d.inZ * 1.7);
      n.input.grab = [true, true]; n.input.pitch = 0.6; n.input.my = 0;
      return;
    }
    const dx = p.x - t.x, dz = p.z - t.z;
    n.input.yaw = Math.atan2(-dx, -dz);
    n.input.mx = 0;
    n.input.my = Math.hypot(dx, dz) > 0.8 ? 1 : 0;
    n.input.grab = [true, true];
    n.input.pitch = -0.35 + Math.sin(performance.now() * 0.003 + t.x) * 0.15;
  };
}

// هوش مصنوعی ربات نبرد: میاد بازیکن رو می‌گیره و هلش میده سمت لبه
export function botAI(g, R) {
  return (n, dt) => {
    const d = n.data, t = n.torso.position;
    d.cool = (d.cool || 0) - dt;
    const targets = [g.player, ...g.npcs.filter((m) => m !== n)];
    if (!d.target || Math.random() < 0.004) d.target = Math.random() < 0.75 ? g.player : targets[Math.floor(Math.random() * targets.length)];
    const tp = d.target.torso.position;
    const holding = n.arms.some((a) => a.grabC);
    const rFromCenter = Math.max(Math.abs(t.x), Math.abs(t.z));
    let gx = tp.x - t.x, gz = tp.z - t.z;
    n.input.grab = [false, false];
    if (holding) {
      d.holdT = (d.holdT || 0) + dt;
      gx = t.x; gz = t.z; // هل دادن به سمت بیرون
      n.input.grab = [true, true];
      if (d.holdT > 2.6 || rFromCenter > R - 0.6) { d.cool = 1.2; d.holdT = 0; n.input.grab = [false, false]; }
    } else if (rFromCenter > R - 1.6 && Math.hypot(gx, gz) > 2) {
      gx = -t.x; gz = -t.z; // از لبه دور شو
    } else if (Math.hypot(gx, gz) < 1.6 && d.cool <= 0) {
      n.input.grab = [true, true];
    }
    n.input.yaw = Math.atan2(-gx, -gz);
    n.input.mx = 0;
    n.input.my = Math.hypot(gx, gz) > 0.6 ? 1 : 0;
    n.input.pitch = -0.2;
    n.input.jump = Math.random() < 0.003;
  };
}
