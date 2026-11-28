import { Game } from './game.js';
import { Input } from './input.js';
import { MAPS } from './maps/index.js';
import { settings, save } from './settings.js';
import { initAudio, sfx } from './audio.js';

const $ = (id) => document.getElementById(id);
const screens = ['menu', 'maps', 'mp', 'custom', 'settings', 'about', 'pause', 'win'];
let returnTo = 'menu';
let currentMap = null;

// ---------- رابط HUD ----------
let toastTimer = 0;
const ui = {
  toast(text, ms = 2500) {
    const t = $('toast'); t.textContent = text; t.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), ms);
  },
  fps(n) { $('fps').textContent = settings.fps ? n + ' FPS' : ''; },
  timer(s) { const m = Math.floor(s / 60), r = Math.floor(s % 60); $('timer').textContent = `${m}:${String(r).padStart(2, '0')}`; },
  setToggle(t) { $('btnL').classList.toggle('on', t[0]); $('btnR').classList.toggle('on', t[1]); },
  showWin(time, title, sub, lost) {
    const m = Math.floor(time / 60), r = Math.floor(time % 60);
    document.querySelector('.win-title').textContent = title || '🎉 فرار کردی!';
    $('winTime').textContent = (sub ? sub + ' • ' : '') + `زمان: ${m} دقیقه و ${r} ثانیه`;
    $('winAgain').textContent = lost ? 'دوباره تلاش کن' : 'دوباره';
    $('hud').classList.add('hidden');
    show('win');
  },
};

const input = new Input($('hud'));
const game = new Game($('c'), input, ui);
game.applyQuality();

function show(name) {
  for (const s of screens) $(s).classList.toggle('hidden', s !== name);
}

function goMenu() {
  game.cleanup();
  game.state = 'menu';
  $('hud').classList.add('hidden');
  show('menu');
}

function startMap(m) {
  currentMap = m;
  show(null);
  $('hud').classList.remove('hidden');
  $('btnL').classList.remove('on'); $('btnR').classList.remove('on');
  input.applyLayout();
  input.reset();
  game.startMap(m.def, { showName: false });
  ui.toast(m.name, 2000);
}

// ---------- ناوبری ----------
document.querySelectorAll('[data-go]').forEach((b) => b.addEventListener('click', () => {
  initAudio(); sfx.click();
  const go = b.dataset.go;
  if (go === 'menu' && returnTo === 'pause' && (b.closest('#settings'))) { returnTo = 'menu'; show('pause'); return; }
  show(go);
}));
document.addEventListener('pointerdown', () => initAudio(), { once: true });

// ---------- لیست مپ‌ها ----------
const list = $('mapList');
for (const m of MAPS) {
  const c = document.createElement('div');
  c.className = 'map-card ready';
  c.innerHTML = `<span class="tag">${m.tag || 'آماده'}</span><span class="ic">${m.icon}</span><h3>${m.name}</h3><p>${m.desc}</p>`;
  c.addEventListener('click', () => { sfx.click(); startMap(m); });
  list.appendChild(c);
}
ui.toastMenu = (t) => {
  // پیام کوتاه روی منو
  let el = $('menuToast');
  if (!el) { el = document.createElement('div'); el.id = 'menuToast'; el.style.cssText = 'position:fixed;bottom:6vh;left:50%;transform:translateX(-50%);background:#1d2430e0;color:#fff;padding:10px 18px;border-radius:12px;z-index:50;font-size:14px;transition:opacity .3s'; document.body.appendChild(el); }
  el.textContent = t; el.style.opacity = 1;
  clearTimeout(el._t); el._t = setTimeout(() => { el.style.opacity = 0; }, 2200);
};

// ---------- شخصی‌سازی ----------
const COLORS = ['#f4f4f2', '#ffd84a', '#ff8c42', '#e74c3c', '#ff6fb5', '#9b59b6', '#3f6fe0', '#38c0e8', '#2ecc71', '#1e8a5a', '#8d6e63', '#3a3f4b'];
function refreshPlayer() {
  $('chipColor').style.background = settings.color;
  $('chipName').textContent = settings.name || 'NoTrO';
  game.setMenuColor(settings.color);
  $('colorPick').value = settings.color;
  document.querySelectorAll('#colors button').forEach((b) => b.classList.toggle('sel', b.dataset.c === settings.color));
}
for (const col of COLORS) {
  const b = document.createElement('button');
  b.style.background = col; b.dataset.c = col;
  b.addEventListener('click', () => { settings.color = col; save(); refreshPlayer(); sfx.click(); });
  $('colors').appendChild(b);
}
$('colorPick').addEventListener('input', (e) => { settings.color = e.target.value; save(); refreshPlayer(); });
$('nameInput').value = settings.name;
$('nameInput').addEventListener('input', (e) => { settings.name = e.target.value.trim() || 'NoTrO'; save(); refreshPlayer(); });
refreshPlayer();

// ---------- تنظیمات ----------
function seg(id, key, conv = (v) => v, onChange) {
  const el = $(id);
  const sync = () => el.querySelectorAll('button').forEach((b) => b.classList.toggle('on', conv(b.dataset.v) === settings[key]));
  el.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => {
    settings[key] = conv(b.dataset.v); save(); sync(); sfx.click(); onChange && onChange();
  }));
  sync();
  return sync;
}
const bool = (v) => v === '1';
seg('segQuality', 'quality', undefined, () => game.applyQuality());
seg('segShadows', 'shadows', bool, () => game.applyQuality());
seg('segFps', 'fps', bool);
const syncCam = seg('segCam', 'camMode');
function toggleCam() {
  settings.camMode = settings.camMode === 'fp' ? 'tp' : 'fp'; save(); syncCam();
  ui.toast(settings.camMode === 'fp' ? '👁 اول شخص' : '🎥 سوم شخص', 1200);
}
$('camBtn').addEventListener('click', () => { sfx.click(); toggleCam(); });
window.addEventListener('keydown', (e) => { if (e.code === 'KeyV' && game.state === 'play') toggleCam(); });
seg('segHold', 'holdMode', undefined, () => { game.toggle = [false, false]; ui.setToggle([false, false]); });
seg('segSound', 'sound', bool);
$('sens').value = settings.sens;
$('sens').addEventListener('input', (e) => { settings.sens = parseFloat(e.target.value); save(); });
$('btnScale').value = settings.btnScale;
$('btnScale').addEventListener('input', (e) => { settings.btnScale = parseFloat(e.target.value); save(); input.applyLayout(); });

// جابه‌جایی دکمه‌ها
let editFrom = 'settings';
$('editLayout').addEventListener('click', () => {
  sfx.click();
  editFrom = 'settings';
  show(null);
  $('hud').classList.remove('hidden');
  input.startEdit();
});
function closeEdit() {
  if (game.state === 'menu') $('hud').classList.add('hidden');
  show(editFrom);
}
$('editSave').addEventListener('click', () => { input.saveEdit(); ui.toast('ذخیره شد ✔'); closeEdit(); });
$('editReset').addEventListener('click', () => input.resetEdit());
$('editCancel').addEventListener('click', () => { input.endEdit(); closeEdit(); });

// ---------- توقف ----------
function pause() {
  if (game.state !== 'play') return;
  game.state = 'pause'; input.reset(); input.enabled = false;
  show('pause');
}
function resume() {
  show(null); game.state = 'play'; input.enabled = true; game.last = performance.now();
}
$('pauseBtn').addEventListener('click', () => { sfx.click(); pause(); });
$('resume').addEventListener('click', () => { sfx.click(); resume(); });
$('respawnBtn').addEventListener('click', () => { game.respawn(true); resume(); });
$('restartBtn').addEventListener('click', () => startMap(currentMap));
$('pauseSettings').addEventListener('click', () => { returnTo = 'pause'; show('settings'); });
$('toMenu').addEventListener('click', goMenu);
$('winAgain').addEventListener('click', () => startMap(currentMap));
$('winMaps').addEventListener('click', () => {
  const i = MAPS.indexOf(currentMap);
  startMap(MAPS[(i + 1) % MAPS.length]);
});
$('mpArena').addEventListener('click', () => { sfx.click(); startMap(MAPS.find((m) => m.id === 'arena')); });
$('winMenu').addEventListener('click', goMenu);

// دکمه‌ی برگشت اندروید
import('@capacitor/app').then(({ App }) => {
  App.addListener('backButton', () => {
    if (input.editMode) { input.endEdit(); closeEdit(); return; }
    if (game.state === 'play') pause();
    else if (game.state === 'pause') resume();
    else if (!$('menu').classList.contains('hidden')) App.exitApp();
    else show('menu');
  });
  App.addListener('pause', () => pause());
}).catch(() => {});

window.addEventListener('keydown', (e) => { if (e.code === 'Escape') { game.state === 'play' ? pause() : game.state === 'pause' && resume(); } });
document.addEventListener('contextmenu', (e) => e.preventDefault());
// وقتی با Esc موس آزاد شد، بازی متوقف بشه
let wasLocked = false;
document.addEventListener('pointerlockchange', () => {
  if (document.pointerLockElement) { wasLocked = true; return; }
  if (wasLocked && game.state === 'play') pause();
  wasLocked = false;
});

show('menu');
