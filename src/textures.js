import * as THREE from 'three';

const cache = {};
const matCache = {};

function rnd(a, b) { return a + Math.random() * (b - a); }

function canvas(size = 256) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  return [c, c.getContext('2d')];
}

function shade(base, v) {
  const c = new THREE.Color(base); c.offsetHSL(0, 0, v); return '#' + c.getHexString();
}

function speckle(g, size, n, alpha) {
  for (let i = 0; i < n; i++) {
    g.fillStyle = Math.random() < 0.5 ? `rgba(0,0,0,${alpha})` : `rgba(255,255,255,${alpha * 0.7})`;
    g.fillRect(Math.random() * size, Math.random() * size, rnd(1, 3), rnd(1, 3));
  }
}

const painters = {
  stone(g, s) { // آجر سنگی دیوار قلعه
    g.fillStyle = '#5d5f63'; g.fillRect(0, 0, s, s);
    const rows = 4, h = s / rows;
    for (let r = 0; r < rows; r++) {
      const off = (r % 2) * s / 4, w = s / 2;
      for (let x = -w; x < s + w; x += w) {
        g.fillStyle = shade('#8d9096', rnd(-0.07, 0.06));
        g.fillRect(x + off + 3, r * h + 3, w - 6, h - 6);
      }
    }
    speckle(g, s, 2500, 0.12);
  },
  floor(g, s) { // کف سنگفرش
    g.fillStyle = '#5a5650'; g.fillRect(0, 0, s, s);
    const n = 2, w = s / n;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      g.fillStyle = shade('#9a948a', rnd(-0.06, 0.05));
      g.fillRect(i * w + 3, j * w + 3, w - 6, w - 6);
    }
    speckle(g, s, 3000, 0.1);
  },
  wood(g, s) { // جعبه چوبی
    g.fillStyle = '#7a4f28'; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 4; i++) {
      g.fillStyle = shade('#b07a43', rnd(-0.05, 0.05));
      g.fillRect(4, i * s / 4 + 3, s - 8, s / 4 - 6);
    }
    g.strokeStyle = '#5b3818'; g.lineWidth = 18; g.strokeRect(9, 9, s - 18, s - 18);
    g.beginPath(); g.moveTo(14, 14); g.lineTo(s - 14, s - 14); g.stroke();
    speckle(g, s, 1500, 0.1);
  },
  grass(g, s) {
    g.fillStyle = '#5f8f3e'; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 4000; i++) {
      g.fillStyle = shade('#6fa046', rnd(-0.1, 0.08));
      g.fillRect(Math.random() * s, Math.random() * s, 2, rnd(2, 6));
    }
  },
  metal(g, s) {
    g.fillStyle = '#7d8187'; g.fillRect(0, 0, s, s);
    g.fillStyle = '#9aa0a6';
    for (let x = 16; x < s; x += 48) for (let y = 16; y < s; y += 48) { g.beginPath(); g.arc(x, y, 4, 0, 7); g.fill(); }
    speckle(g, s, 800, 0.08);
  },
  sand(g, s) {
    g.fillStyle = '#d9b47a'; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 6000; i++) { g.fillStyle = shade('#dcb983', rnd(-0.08, 0.06)); g.fillRect(Math.random() * s, Math.random() * s, 2, 2); }
    g.strokeStyle = 'rgba(150,110,60,.18)'; g.lineWidth = 3;
    for (let y = 20; y < s; y += 40) { g.beginPath(); for (let x = 0; x <= s; x += 16) g.lineTo(x, y + Math.sin(x / 30) * 6); g.stroke(); }
  },
  sandstone(g, s) {
    g.fillStyle = '#b97f4a'; g.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y += 22) { g.fillStyle = shade('#c98f57', rnd(-0.07, 0.07)); g.fillRect(0, y, s, 20); }
    speckle(g, s, 3000, 0.12);
  },
  coal(g, s) {
    g.fillStyle = '#1b1b1d'; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 400; i++) { g.fillStyle = `rgba(120,130,150,${rnd(0.05, 0.25)})`; g.fillRect(Math.random() * s, Math.random() * s, rnd(2, 8), rnd(2, 8)); }
  },
  brick(g, s) {
    g.fillStyle = '#3d2b25'; g.fillRect(0, 0, s, s);
    const rows = 8, h = s / rows;
    for (let r = 0; r < rows; r++) { const off = (r % 2) * s / 8; for (let x = -s / 4; x < s + s / 4; x += s / 4) { g.fillStyle = shade('#8a4a36', rnd(-0.08, 0.05)); g.fillRect(x + off + 2, r * h + 2, s / 4 - 4, h - 4); } }
    speckle(g, s, 1500, 0.12);
  },
  roof(g, s) {
    g.fillStyle = '#7d2a22'; g.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y += 32) for (let x = (y / 32 % 2) * 16; x < s; x += 32) {
      g.fillStyle = shade('#a83c2e', rnd(-0.06, 0.05)); g.fillRect(x + 2, y + 2, 28, 28);
    }
  },
};

export function tex(kind) {
  if (cache[kind]) return cache[kind];
  const [c, g] = canvas(256);
  (painters[kind] || painters.stone)(g, 256);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  cache[kind] = t;
  return t;
}

export function mat(kind, opts = {}) {
  const key = kind + JSON.stringify(opts);
  if (matCache[key]) return matCache[key];
  const m = new THREE.MeshStandardMaterial(Object.assign({ map: tex(kind), roughness: 0.92, metalness: 0 }, opts));
  matCache[key] = m;
  return m;
}

// UV به اندازه‌ی واقعی جعبه تا بافت کش نیاید
export function boxGeo(w, h, d, scale = 2) {
  const geo = new THREE.BoxGeometry(w, h, d);
  const uv = geo.attributes.uv;
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let i = 0; i < 4; i++) {
    const k = f * 4 + i;
    uv.setXY(k, uv.getX(k) * dims[f][0] / scale, uv.getY(k) * dims[f][1] / scale);
  }
  return geo;
}

export function skyTexture(top = '#5c9cf2', mid = '#a9cdf5', bottom = '#e8f1f8') {
  const c = document.createElement('canvas'); c.width = 4; c.height = 256;
  const g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0, top); gr.addColorStop(0.55, mid); gr.addColorStop(1, bottom);
  g.fillStyle = gr; g.fillRect(0, 0, 4, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
