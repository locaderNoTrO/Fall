import * as THREE from 'three';

// آدمک تپل سفید و بی‌صورت
export function createCharacter(color) {
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.5, metalness: 0 });
  const torso = new THREE.Group();

  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.44, 0.5, 8, 24), mat);
  body.position.y = 0.04; body.scale.set(1, 1, 0.9);
  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.4, 24, 16), mat);
  belly.position.set(0, -0.08, -0.06); belly.scale.set(1.05, 0.95, 1);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.31, 28, 20), mat);
  head.position.y = 0.9; head.scale.set(1, 1.05, 1);
  torso.add(body, belly, head);

  const arms = [-1, 1].map(() => {
    const g = new THREE.Group();
    const a = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.36, 6, 14), mat);
    a.position.y = 0.06;
    const h = new THREE.Mesh(new THREE.SphereGeometry(0.16, 18, 14), mat);
    h.position.y = -0.28; h.scale.set(1, 1, 0.85);
    g.add(a, h);
    return g;
  });

  const legsRoot = new THREE.Group();
  const legs = [-1, 1].map((s) => {
    const pivot = new THREE.Group();
    pivot.position.set(s * 0.2, 0, 0);
    const l = new THREE.Mesh(new THREE.CapsuleGeometry(0.17, 0.26, 6, 14), mat);
    l.position.y = -0.3;
    pivot.add(l);
    legsRoot.add(pivot);
    return pivot;
  });

  [torso, ...arms, legsRoot].forEach((o) => o.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } }));

  return {
    mat, torso, head, arms, legs, legsRoot,
    setColor(c) { mat.color.set(c); },
    addTo(scene) { scene.add(torso, arms[0], arms[1], legsRoot); },
    removeFrom(scene) { scene.remove(torso, arms[0], arms[1], legsRoot); },
  };
}

export function makeLabel(text) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 128;
  const g = c.getContext('2d');
  g.font = 'bold 64px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineWidth = 10; g.strokeStyle = 'rgba(0,0,0,0.55)'; g.strokeText(text, 256, 64);
  g.fillStyle = '#fff'; g.fillText(text, 256, 64);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true }));
  s.scale.set(1.6, 0.4, 1);
  s.renderOrder = 10;
  return s;
}
