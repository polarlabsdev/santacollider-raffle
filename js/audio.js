// All sound is made in code with Web Audio: no files, works offline.
// Optional: nothing visual depends on it. The context starts on the first key press (autoplay rules).

let ac = null;
let master = null;
let enabled = true;
let roll = null;

export function setEnabled(on) {
  enabled = on;
  if (master) master.gain.value = on ? 0.9 : 0;
}

export function unlock() {
  if (!ac) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ac = new AC();
    master = ac.createGain();
    master.gain.value = enabled ? 0.9 : 0;
    master.connect(ac.destination);
  }
  if (ac.state === 'suspended') ac.resume();
}

function tone({ freq = 440, type = 'square', dur = 0.06, vol = 0.2, at = 0, slideTo = null }) {
  if (!ac || !enabled) return;
  const t = ac.currentTime + at;
  const o = ac.createOscillator();
  const g = ac.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(master);
  o.start(t);
  o.stop(t + dur + 0.02);
}

let noiseBuf = null;
function noise({ dur = 0.08, vol = 0.25, at = 0, hp = 1200 }) {
  if (!ac || !enabled) return;
  if (!noiseBuf) {
    noiseBuf = ac.createBuffer(1, ac.sampleRate * 0.5, ac.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const t = ac.currentTime + at;
  const src = ac.createBufferSource();
  src.buffer = noiseBuf;
  const f = ac.createBiquadFilter();
  f.type = 'highpass'; f.frequency.value = hp;
  const g = ac.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g).connect(master);
  src.start(t);
  src.stop(t + dur + 0.02);
}

/** Reel or flap tick while spinning. */
export function tick() { tone({ freq: 1800 + Math.random() * 300, type: 'square', dur: 0.025, vol: 0.06 }); noise({ dur: 0.02, vol: 0.05, hp: 4000 }); }

/** A digit locks into place: a heavy thunk plus a bell. */
export function lock(i = 0) {
  tone({ freq: 140, type: 'sine', dur: 0.25, vol: 0.5, slideTo: 60 });
  noise({ dur: 0.07, vol: 0.25, hp: 800 });
  const bell = [784, 880, 988, 1047, 1175, 1319, 1397, 1568][i % 8];
  tone({ freq: bell, type: 'triangle', dur: 0.5, vol: 0.18, at: 0.02 });
  tone({ freq: bell * 2, type: 'sine', dur: 0.35, vol: 0.06, at: 0.02 });
}

/** Snare drumroll that builds until stopRoll(). */
export function startRoll() {
  if (!ac || !enabled || roll) return;
  let n = 0;
  roll = setInterval(() => { n++; noise({ dur: 0.05, vol: Math.min(0.08 + n * 0.004, 0.32), hp: 1500 }); }, 45);
}
export function stopRoll() { clearInterval(roll); roll = null; }

/** Rising whoosh for the near miss. */
export function whoosh() { tone({ freq: 200, type: 'sawtooth', dur: 1.1, vol: 0.07, slideTo: 1400 }); }

/** Winner fanfare: a quick jingle-style arpeggio with sleigh bells.
 *  scale < 1 plays it faster (same factor as the reel schedule). */
export function fanfare(scale = 1) {
  stopRoll();
  noise({ dur: 0.4, vol: 0.4, hp: 300 }); // cymbal
  const notes = [659, 659, 659, 0, 659, 659, 659, 0, 659, 784, 523, 587, 659];
  const lens = [1, 1, 2, 0, 1, 1, 2, 0, 1, 1, 1.5, 0.5, 3];
  let t = 0.15 * scale;
  notes.forEach((f, i) => {
    const d = 0.14 * scale * lens[i];
    if (f) { tone({ freq: f, type: 'triangle', dur: d * 1.1, vol: 0.22, at: t }); tone({ freq: f / 2, type: 'sine', dur: d, vol: 0.12, at: t }); }
    t += d || 0.14 * scale;
  });
  for (let i = 0; i < 24; i++) noise({ dur: 0.04, vol: 0.12, hp: 6000, at: (0.15 + i * 0.09) * scale }); // sleigh bells
}
