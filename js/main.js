import { parseRanges, parseList, pickWinner, countEligible, pad } from './draw.js';
import { lockSchedule, spinSpeed } from './timing.js';
import * as audio from './audio.js';
import { burstConfetti, pulseBody } from './fx.js';
import slots from './slot.js';

const STORE = 'santacollider-raffle-v1';
const defaults = { ranges: '000001-000500', digits: 6, excluded: '', sound: true };
let settings = { ...defaults, ...JSON.parse(localStorage.getItem(STORE) || '{}') };
let busy = false;
let lastWinner = null;

const $ = (id) => document.getElementById(id);
const save = () => localStorage.setItem(STORE, JSON.stringify(settings));
const ranges = () => parseRanges(settings.ranges);
const excluded = () => parseList(settings.excluded);

/** Digit count: what's set, but never fewer than the longest ticket number. */
function digitCount() {
  const r = ranges();
  const maxLen = r.length ? String(r[r.length - 1].hi).length : 1;
  return Math.max(Number(settings.digits) || 6, maxLen);
}

function mountSlots() {
  slots.unmount();
  slots.mount($('slots'), { nDigits: digitCount() });
  document.body.dataset.status = 'armed';
}

function toast(msg) {
  const t = $('toast');
  t.textContent = msg;
  t.hidden = false;
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => (t.hidden = true), 3500);
}

/** Sound and screen effects follow the same schedule as the reels. */
function runSoundtrack(sched) {
  const t0 = performance.now();
  const timers = [];
  sched.locks.forEach((at, i) => timers.push(setTimeout(() => {
    audio.lock(i);
    if (i === sched.locks.length - 1) { pulseBody('shake', 400); pulseBody('flash', 500); }
  }, at)));
  timers.push(setTimeout(() => { audio.whoosh(); audio.startRoll(); }, sched.nearMissAt));
  let alive = true;
  const tickLoop = () => {
    if (!alive) return;
    const t = performance.now() - t0;
    const next = sched.locks.find((l) => l > t);
    if (next === undefined) return;
    if (t < sched.nearMissAt) audio.tick();
    timers.push(setTimeout(tickLoop, 55 + (1 - spinSpeed(t, next, 1400)) * 260));
  };
  tickLoop();
  return () => { alive = false; timers.forEach(clearTimeout); audio.stopRoll(); };
}

async function draw() {
  if (busy) return;
  let winner;
  try {
    winner = pickWinner(ranges(), excluded());
  } catch (e) {
    toast(e.message);
    return;
  }
  busy = true;
  const n = digitCount();
  slots.reset();
  document.body.dataset.status = 'spinning';
  const sched = lockSchedule(n);
  const stopSound = runSoundtrack(sched);
  try {
    await slots.run(pad(winner, n), sched);
  } finally {
    stopSound();
  }
  lastWinner = winner;
  document.body.dataset.status = 'winner';
  burstConfetti();
  audio.fanfare();
  setTimeout(burstConfetti, 900);
  busy = false;
}

/** Winner not in the room: exclude them and draw again. */
function redraw() {
  if (busy || lastWinner === null) return;
  if (!excluded().has(lastWinner)) {
    settings.excluded = [settings.excluded.trim(), pad(lastWinner, digitCount())].filter(Boolean).join(', ');
    save();
  }
  toast(`Ticket #${pad(lastWinner, digitCount())} excluded, drawing again…`);
  lastWinner = null;
  setTimeout(draw, 900);
}

// ---------- Settings (press S) ----------
const dlg = $('settings');
const form = $('settings-form');
const updateCount = () => ($('settings-eligible').textContent = countEligible(parseRanges(form.ranges.value), parseList(form.excluded.value)).toLocaleString());
form.addEventListener('input', updateCount);

function openSettings() {
  if (busy) return;
  form.ranges.value = settings.ranges;
  form.digits.value = settings.digits;
  form.excluded.value = settings.excluded;
  form.sound.checked = settings.sound;
  updateCount();
  dlg.showModal();
}
dlg.addEventListener('close', () => {
  if (dlg.returnValue !== 'save') return;
  settings = {
    ranges: form.ranges.value.trim() || defaults.ranges,
    digits: Math.min(10, Math.max(1, Number(form.digits.value) || 6)),
    excluded: form.excluded.value.trim(),
    sound: form.sound.checked,
  };
  save();
  audio.setEnabled(settings.sound);
  mountSlots();
});

// ---------- Keys: Space draws (clickers send PageDown / ArrowRight) ----------
window.addEventListener('keydown', (e) => {
  if (dlg.open) return;
  audio.unlock();
  const k = e.key.toLowerCase();
  if ([' ', 'enter', 'pagedown', 'arrowright'].includes(k)) { e.preventDefault(); draw(); return; }
  if (busy) return;
  if (k === 'r') redraw();
  else if (k === 's') { e.preventDefault(); openSettings(); }
  else if (k === 'm') { settings.sound = !settings.sound; save(); audio.setEnabled(settings.sound); toast(settings.sound ? 'Sound on' : 'Sound off'); }
  else if (k === 'f') { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen(); }
  else if (k === 'escape') { slots.reset(); document.body.dataset.status = 'armed'; }
});

audio.setEnabled(settings.sound);
mountSlots();
