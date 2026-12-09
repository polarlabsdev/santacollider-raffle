import { parseRanges, parseList, pickWinner, countEligible, pad } from './draw.js';
import { lockSchedule, spinSpeed } from './timing.js';
import * as audio from './audio.js';
import { burstConfetti, setSnowMode, pulseBody, themeColors } from './fx.js';
import slot from './concepts/slot.js';
import accelerator from './concepts/accelerator.js';
import terminal from './concepts/terminal.js';
import flipboard from './concepts/flipboard.js';
import globe from './concepts/globe.js';

const CONCEPTS = [slot, accelerator, terminal, flipboard, globe]; // keys 1–5
const THEMES = [
  { id: 'brand', label: 'Brand + Light Xmas' },
  { id: 'arcade', label: 'Neon Xmas Arcade' },
  { id: 'sweater', label: 'Ugly Sweater 8-bit' },
];
const STORE = 'santacollider-raffle-v1';
const DEFAULT_RANGES = '000001-000500';

const defaults = { ranges: DEFAULT_RANGES, digits: 6, excluded: '', concept: 'slot', theme: 'brand', sound: true };
let settings = { ...defaults, ...JSON.parse(localStorage.getItem(STORE) || '{}') };
let busy = false;
let lastWinner = null;
let current = null;

const $ = (id) => document.getElementById(id);
const stage = $('stage');

function save() { localStorage.setItem(STORE, JSON.stringify(settings)); }

function ranges() { return parseRanges(settings.ranges); }
function excluded() { return parseList(settings.excluded); }

/** Digit count: what's set, but never fewer than the longest ticket number. */
function digitCount() {
  const r = ranges();
  const maxLen = r.length ? String(r[r.length - 1].hi).length : 1;
  return Math.max(Number(settings.digits) || 6, maxLen);
}

function setStatus(s) {
  document.body.dataset.status = s;
  $('status-text').textContent = { armed: 'ARMED', spinning: 'COLLIDING…', winner: 'WINNER_LOCKED' }[s];
}

function refreshHud() {
  $('eligible').textContent = countEligible(ranges(), excluded()).toLocaleString();
  $('config-warning').hidden = settings.ranges.trim() !== DEFAULT_RANGES;
  const ci = CONCEPTS.findIndex((c) => c.id === settings.concept);
  const theme = THEMES.find((t) => t.id === settings.theme);
  $('mode-label').textContent = `CONCEPT 0${ci + 1} // ${CONCEPTS[ci].label.toUpperCase()}  ·  THEME // ${theme.label.toUpperCase()}`;
}

function applyTheme() {
  document.body.dataset.theme = settings.theme;
  setSnowMode(settings.theme);
}

function mountConcept() {
  current?.unmount?.();
  stage.innerHTML = '';
  current = CONCEPTS.find((c) => c.id === settings.concept) || CONCEPTS[0];
  settings.concept = current.id;
  document.body.dataset.concept = current.id;
  current.mount(stage, { nDigits: digitCount(), colors: themeColors });
  $('winner').hidden = true;
  setStatus('armed');
  refreshHud();
}

function toast(msg) {
  const t = $('toast');
  t.textContent = msg;
  t.hidden = false;
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => (t.hidden = true), 3500);
}

/** Sound and screen effects follow the shared schedule, so every concept gets them for free. */
function runSoundtrack(sched) {
  const t0 = performance.now();
  const timers = [];
  sched.locks.forEach((at, i) => timers.push(setTimeout(() => {
    audio.lock(i);
    if (i === sched.locks.length - 1) { pulseBody('shake', 400); pulseBody('flash', 500); }
  }, at)));
  timers.push(setTimeout(() => { audio.whoosh(); audio.startRoll(); }, sched.nearMissAt));
  // Ticks speed up and slow down with the next digit still spinning.
  let alive = true;
  const tickLoop = () => {
    if (!alive) return;
    const t = performance.now() - t0;
    const next = sched.locks.find((l) => l > t);
    if (next === undefined) return;
    const sp = spinSpeed(t, next, 1400);
    if (t < sched.nearMissAt) audio.tick();
    timers.push(setTimeout(tickLoop, 55 + (1 - sp) * 260));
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
  const digits = pad(winner, n);
  $('winner').hidden = true;
  setStatus('spinning');
  current.reset();
  const sched = lockSchedule(n);
  const stopSound = runSoundtrack(sched);
  try {
    await current.run(digits, sched);
  } finally {
    stopSound();
  }
  lastWinner = winner;
  setStatus('winner');
  $('winner-number').textContent = `#${digits}`;
  $('winner').hidden = false;
  burstConfetti();
  audio.fanfare();
  setTimeout(burstConfetti, 900);
  busy = false;
}

function redraw() {
  if (busy || lastWinner === null) return;
  const ex = excluded();
  if (!ex.has(lastWinner)) {
    settings.excluded = [settings.excluded.trim(), pad(lastWinner, digitCount())].filter(Boolean).join(', ');
    save();
  }
  toast(`Ticket #${pad(lastWinner, digitCount())} excluded, drawing again…`);
  lastWinner = null;
  refreshHud();
  setTimeout(draw, 900);
}

function resetStage() {
  if (busy) return;
  current.reset();
  $('winner').hidden = true;
  setStatus('armed');
}

// ---------- Settings dialog ----------
const dlg = $('settings');
const form = $('settings-form');
form.concept.innerHTML = CONCEPTS.map((c, i) => `<option value="${c.id}">${i + 1}. ${c.label}</option>`).join('');
form.theme.innerHTML = THEMES.map((t) => `<option value="${t.id}">${t.label}</option>`).join('');

function openSettings() {
  if (busy) return;
  form.ranges.value = settings.ranges;
  form.digits.value = settings.digits;
  form.excluded.value = settings.excluded;
  form.concept.value = settings.concept;
  form.theme.value = settings.theme;
  form.sound.checked = settings.sound;
  updateSettingsCount();
  dlg.showModal();
}
function updateSettingsCount() {
  $('settings-eligible').textContent = countEligible(parseRanges(form.ranges.value), parseList(form.excluded.value)).toLocaleString();
}
form.addEventListener('input', updateSettingsCount);
dlg.addEventListener('close', () => {
  if (dlg.returnValue !== 'save') return;
  settings = {
    ...settings,
    ranges: form.ranges.value.trim() || DEFAULT_RANGES,
    digits: Math.min(10, Math.max(1, Number(form.digits.value) || 6)),
    excluded: form.excluded.value.trim(),
    concept: form.concept.value,
    theme: form.theme.value,
    sound: form.sound.checked,
  };
  save();
  audio.setEnabled(settings.sound);
  applyTheme();
  mountConcept();
});

// ---------- Keys (presenter clickers send PageDown / ArrowRight) ----------
window.addEventListener('keydown', (e) => {
  if (dlg.open) return;
  audio.unlock();
  const k = e.key;
  if ([' ', 'Enter', 'PageDown', 'ArrowRight'].includes(k)) { e.preventDefault(); draw(); return; }
  if (busy) return;
  if (k >= '1' && k <= String(CONCEPTS.length)) { settings.concept = CONCEPTS[Number(k) - 1].id; save(); mountConcept(); }
  else if (k === 't' || k === 'T') {
    const i = THEMES.findIndex((t) => t.id === settings.theme);
    settings.theme = THEMES[(i + 1) % THEMES.length].id; save(); applyTheme(); current.onTheme?.(); refreshHud();
  }
  else if (k === 'r' || k === 'R') redraw();
  else if (k === 's' || k === 'S') { e.preventDefault(); openSettings(); }
  else if (k === 'm' || k === 'M') { settings.sound = !settings.sound; save(); audio.setEnabled(settings.sound); toast(settings.sound ? 'Sound on' : 'Sound off'); }
  else if (k === 'f' || k === 'F') { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen(); }
  else if (k === 'h' || k === 'H') document.body.classList.toggle('hide-hud');
  else if (k === 'Escape') resetStage();
});

audio.setEnabled(settings.sound);
applyTheme();
mountConcept();
