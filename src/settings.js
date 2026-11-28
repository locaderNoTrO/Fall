const KEY = 'notroFall.v1';

export const defaultLayout = {
  joy: { x: 15, y: 68 },
  btnL: { x: 73, y: 76 },
  btnR: { x: 89, y: 58 },
  btnJump: { x: 89, y: 85 },
};

export const defaults = {
  name: 'NoTrO',
  color: '#f4f4f2',
  quality: 'medium',   // low | medium | high | ultra
  shadows: true,
  fps: true,
  holdMode: 'hold',    // hold = فقط وقتی انگشت روی دکمه است | toggle = با یک بار زدن می‌ماند
  sens: 1,
  btnScale: 1,
  layout: null,
  sound: true,
  camMode: 'tp',       // tp = سوم شخص | fp = اول شخص
};

function load() {
  try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; }
}

export const settings = Object.assign({}, defaults, load());

export function save() {
  try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch (e) { /* ignore */ }
}

export function getLayout() {
  return Object.assign({}, defaultLayout, settings.layout || {});
}
