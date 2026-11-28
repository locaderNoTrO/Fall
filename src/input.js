import { settings, save, getLayout, defaultLayout } from './settings.js';

const CTRL_IDS = ['joy', 'btnL', 'btnR', 'btnJump'];

export class Input {
  constructor(hud) {
    this.hud = hud;
    this.els = {};
    for (const id of CTRL_IDS) this.els[id] = document.getElementById(id);
    this.knob = document.getElementById('joyKnob');
    this.move = { x: 0, y: 0 };
    this.pressed = { btnL: false, btnR: false, btnJump: false };
    this.look = { x: 0, y: 0 };
    this.pointers = new Map();
    this.keys = {};
    this.editMode = false;
    this.enabled = false;
    this.applyLayout();

    hud.addEventListener('pointerdown', (e) => this.down(e));
    hud.addEventListener('pointermove', (e) => this.moveP(e));
    hud.addEventListener('pointerup', (e) => this.up(e));
    hud.addEventListener('pointercancel', (e) => this.up(e));
    // موس: کلیک چپ = دست چپ، کلیک راست = دست راست، حرکت موس = دوربین
    this.mouse = { btnL: false, btnR: false };
    hud.addEventListener('mousedown', (e) => {
      if (this.editMode || !this.enabled || e.target.closest('.no-input')) return;
      e.preventDefault();
      hud.classList.add('kbm');
      if (e.button === 0) this.mouse.btnL = true;
      else if (e.button === 2) this.mouse.btnR = true;
      if (!document.pointerLockElement && hud.requestPointerLock) {
        try { const r = hud.requestPointerLock(); if (r && r.catch) r.catch(() => {}); } catch (err) {}
      }
    });
    window.addEventListener('mouseup', (e) => {
      if (e.button === 0) this.mouse.btnL = false;
      else if (e.button === 2) this.mouse.btnR = false;
    });
    hud.addEventListener('mousemove', (e) => {
      if (!this.enabled || this.editMode) return;
      if (document.pointerLockElement === hud || e.buttons) {
        this.look.x += e.movementX || 0; this.look.y += e.movementY || 0;
      }
    });
    hud.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener('keydown', (e) => { this.keys[e.code] = true; if (this.enabled) hud.classList.add('kbm'); });
    window.addEventListener('keyup', (e) => { this.keys[e.code] = false; });
    window.addEventListener('blur', () => this.reset());
  }

  applyLayout() {
    const L = getLayout();
    const size = 78 * settings.btnScale;
    for (const id of CTRL_IDS) {
      const el = this.els[id];
      el.style.left = L[id].x + '%';
      el.style.top = L[id].y + '%';
      const s = id === 'joy' ? size * 1.85 : size;
      el.style.width = el.style.height = s + 'px';
    }
  }

  reset() {
    this.pointers.clear();
    this.move.x = this.move.y = 0;
    for (const k in this.pressed) this.pressed[k] = false;
    for (const id of CTRL_IDS) this.els[id].classList.remove('down');
    this.knob.style.transform = 'translate(-50%,-50%)';
    this.keys = {};
    if (this.mouse) { this.mouse.btnL = this.mouse.btnR = false; }
    if (document.pointerLockElement && document.exitPointerLock) document.exitPointerLock();
  }

  hit(x, y) {
    for (const id of CTRL_IDS) {
      const r = this.els[id].getBoundingClientRect();
      const pad = id === 'joy' ? r.width * 0.35 : 12;
      if (x >= r.left - pad && x <= r.right + pad && y >= r.top - pad && y <= r.bottom + pad) return id;
    }
    return null;
  }

  down(e) {
    if (e.target.closest('.no-input')) return;
    e.preventDefault();
    if (e.pointerType === 'mouse' && !this.editMode) return; // موس جدا مدیریت می‌شه
    if (e.pointerType === 'touch') this.hud.classList.remove('kbm');
    const id = this.hit(e.clientX, e.clientY);
    try { this.hud.setPointerCapture(e.pointerId); } catch (err) {}
    if (this.editMode) {
      if (id) {
        const r = this.els[id].getBoundingClientRect();
        this.pointers.set(e.pointerId, { role: 'edit', id, ox: e.clientX - (r.left + r.width / 2), oy: e.clientY - (r.top + r.height / 2) });
        this.els[id].classList.add('down');
      }
      return;
    }
    if (!this.enabled) return;
    if (id === 'joy') {
      const r = this.els.joy.getBoundingClientRect();
      this.pointers.set(e.pointerId, { role: 'joy', cx: r.left + r.width / 2, cy: r.top + r.height / 2, R: r.width / 2 });
      this.moveP(e);
    } else if (id) {
      this.pointers.set(e.pointerId, { role: 'btn', id });
      this.pressed[id] = true;
      this.els[id].classList.add('down');
    } else {
      this.pointers.set(e.pointerId, { role: 'cam', x: e.clientX, y: e.clientY });
    }
  }

  moveP(e) {
    const p = this.pointers.get(e.pointerId);
    if (!p) return;
    if (p.role === 'joy') {
      let dx = e.clientX - p.cx, dy = e.clientY - p.cy;
      const d = Math.hypot(dx, dy), max = p.R * 0.75;
      if (d > max) { dx *= max / d; dy *= max / d; }
      this.move.x = dx / max; this.move.y = -dy / max;
      this.knob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
    } else if (p.role === 'cam') {
      this.look.x += e.clientX - p.x; this.look.y += e.clientY - p.y;
      p.x = e.clientX; p.y = e.clientY;
    } else if (p.role === 'edit') {
      const el = this.els[p.id];
      const x = Math.max(4, Math.min(96, (e.clientX - p.ox) / innerWidth * 100));
      const y = Math.max(6, Math.min(94, (e.clientY - p.oy) / innerHeight * 100));
      el.style.left = x + '%'; el.style.top = y + '%';
    }
  }

  up(e) {
    const p = this.pointers.get(e.pointerId);
    if (!p) return;
    this.pointers.delete(e.pointerId);
    if (p.role === 'joy') {
      this.move.x = this.move.y = 0;
      this.knob.style.transform = 'translate(-50%,-50%)';
    } else if (p.role === 'btn') {
      this.pressed[p.id] = false;
      this.els[p.id].classList.remove('down');
    } else if (p.role === 'edit') {
      this.els[p.id].classList.remove('down');
    }
  }

  // جوی‌استیک + کیبورد (برای تست روی کامپیوتر)
  getMove() {
    let x = this.move.x, y = this.move.y;
    const k = this.keys;
    if (k.KeyW || k.ArrowUp) y = 1; if (k.KeyS || k.ArrowDown) y = -1;
    if (k.KeyD || k.ArrowRight) x = 1; if (k.KeyA || k.ArrowLeft) x = -1;
    return { x, y };
  }
  btn(id) {
    const k = this.keys;
    if (id === 'btnL' && (k.KeyQ || this.mouse.btnL)) return true;
    if (id === 'btnR' && (k.KeyE || this.mouse.btnR)) return true;
    if (id === 'btnJump' && k.Space) return true;
    return this.pressed[id];
  }
  consumeLook() { const l = { x: this.look.x, y: this.look.y }; this.look.x = this.look.y = 0; return l; }

  startEdit() { this.reset(); this.editMode = true; this.hud.classList.add('editing'); }
  saveEdit() {
    const layout = {};
    for (const id of CTRL_IDS) layout[id] = { x: parseFloat(this.els[id].style.left), y: parseFloat(this.els[id].style.top) };
    settings.layout = layout; save();
    this.endEdit();
  }
  resetEdit() { settings.layout = null; save(); this.applyLayout(); }
  endEdit() { this.editMode = false; this.hud.classList.remove('editing'); this.applyLayout(); this.reset(); }
}

export { defaultLayout };
