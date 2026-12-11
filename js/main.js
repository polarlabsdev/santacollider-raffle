import { parseRanges, parseExcluded, pickEntry, countEntries, countNumbers, formatEntry, pad } from './draw.js';
import { lockSchedule, redrawScale, spinSpeed } from './timing.js';
import * as audio from './audio.js';
import { burstConfetti, pulseBody } from './fx.js';
import slots from './slot.js';

const STORE = 'santacollider-raffle-v2'; // v2: TICKET/COUPON entries (ignores old test settings)
// PLACEHOLDER strips: real starts from the photo, but the 125-per-strip length is a GUESS.
// Replace with the real first/last numbers from the pack (press S).
const defaults = { ranges: '214750-214626\n214500-214376\n825000-824876\n627000-626876', digits: 6, excluded: '', sound: true };
let settings = { ...defaults, ...JSON.parse(localStorage.getItem(STORE) || '{}') };
let busy = false;
let attempt = 0; // draws since the last reset (Esc); each one runs faster

const $ = (id) => document.getElementById(id);
const save = () => localStorage.setItem(STORE, JSON.stringify(settings));
const ranges = () => parseRanges(settings.ranges);
const excluded = () => parseExcluded(settings.excluded);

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

/** Draw the next entry. Every draw is excluded right away so it can never come up again,
 *  and each draw after the first runs faster (unclaimed re-draws). */
async function draw() {
  if (busy) return;
  let entry;
  try {
    entry = pickEntry(ranges(), excluded());
  } catch (e) {
    toast(e.message);
    return;
  }
  busy = true;
  const n = digitCount();
  settings.excluded = [settings.excluded.trim(), formatEntry(entry, n)].filter(Boolean).join(', ');
  save();
  slots.reset();
  document.body.dataset.status = 'spinning';
  const sched = lockSchedule(n + 1, redrawScale(attempt++)); // +1 for the word reel
  const stopSound = runSoundtrack(sched);
  try {
    await slots.run([entry.side, ...pad(entry.number, n).split('').map(Number)], sched);
  } finally {
    stopSound();
  }
  document.body.dataset.status = 'winner';
  burstConfetti();
  audio.fanfare();
  setTimeout(burstConfetti, 900);
  busy = false;
}

// ---------- Settings (press S) ----------
const dlg = $('settings');
const form = $('settings-form');
/** Live summary under the ranges: numbers per strip, totals, and a flag if it isn't ~500 numbers. */
function updateCount() {
  const r = parseRanges(form.ranges.value);
  const nums = countNumbers(r);
  const strips = r.map(({ lo, hi }) => `${hi}–${lo}: ${hi - lo + 1}`).join('  ·  ');
  $('strip-summary').textContent = r.length ? `${r.length} strip(s): ${strips}` : 'No ranges yet';
  const off = r.length && Math.abs(nums - 500) > 25;
  $('settings-eligible').textContent =
    `${nums.toLocaleString()} numbers × 2 = ${(2 * nums).toLocaleString()} entries · ${countEntries(r, parseExcluded(form.excluded.value)).toLocaleString()} still drawable` +
    (off ? '  ⚠ expected about 500 numbers' : '');
  $('settings-eligible').classList.toggle('warn', !!off);
}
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
  attempt = 0;
  mountSlots();
});

// ---------- Keys: Space draws (clickers send PageDown / ArrowRight) ----------
window.addEventListener('keydown', (e) => {
  if (dlg.open) return;
  audio.unlock();
  const k = e.key.toLowerCase();
  if ([' ', 'enter', 'pagedown', 'arrowright', 'r'].includes(k)) { e.preventDefault(); draw(); return; }
  if (busy) return;
  if (k === 's') { e.preventDefault(); openSettings(); }
  else if (k === 'm') { settings.sound = !settings.sound; save(); audio.setEnabled(settings.sound); toast(settings.sound ? 'Sound on' : 'Sound off'); }
  else if (k === 'f') { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen(); }
  else if (k === 'escape') { slots.reset(); attempt = 0; document.body.dataset.status = 'armed'; }
});

audio.setEnabled(settings.sound);
mountSlots();
