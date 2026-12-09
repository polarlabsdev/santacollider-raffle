// C: North Pole Mainframe. A HUD terminal types its boot log, each digit scrambles through glyphs,
// then locks with a glitch. The last digit flashes wrong values before ACCESS GRANTED.

import { spinSpeed } from '../timing.js';

const GLYPHS = '0123456789ABCDEF#$%&*@?!<>/\\';
let root, log, cells = [], raf = 0, timers = [];

const rnd = (s) => s[(Math.random() * s.length) | 0];

function line(text, cls = '') {
  const d = document.createElement('div');
  d.className = `term-line ${cls}`;
  log.append(d);
  let i = 0;
  const step = () => { d.textContent = text.slice(0, ++i); if (i < text.length) timers.push(setTimeout(step, 14)); };
  step();
  while (log.children.length > 6) log.firstChild.remove();
}

export default {
  id: 'terminal',
  label: 'North Pole Mainframe',

  mount(stage, { nDigits }) {
    root = document.createElement('div');
    root.className = 'concept terminal';
    root.innerHTML = `
      <div class="term cell">
        <div class="term-bar"><span>NORTH_POLE_MAINFRAME</span><span>// RNG: CRYPTO.GETRANDOMVALUES</span></div>
        <div class="term-log"></div>
        <div class="term-prompt">WINNER_ID&gt;</div>
        <div class="term-digits"></div>
        <div class="term-foot"><span class="term-state">AWAITING TRIGGER</span><span class="cursor">█</span></div>
      </div>`;
    log = root.querySelector('.term-log');
    const row = root.querySelector('.term-digits');
    cells = [];
    for (let i = 0; i < nDigits; i++) {
      const c = document.createElement('div');
      c.className = 'term-digit digit-glyph';
      c.textContent = '_';
      row.append(c);
      cells.push(c);
    }
    stage.append(root);
    line('> SANTACOLLIDER_RNG v2.0 ONLINE', 'dim');
    line('> PRESS [SPACE] TO BEGIN COLLISION SEQUENCE', 'dim');
  },

  reset() {
    cancelAnimationFrame(raf);
    timers.forEach(clearTimeout); timers = [];
    cells.forEach((c) => { c.textContent = '_'; c.classList.remove('locked', 'glitch', 'wrong'); });
    root.querySelector('.term-state').textContent = 'AWAITING TRIGGER';
    root.querySelector('.term').classList.remove('granted');
  },

  run(digits, sched) {
    const state = root.querySelector('.term-state');
    const n = digits.length;
    state.textContent = 'DECRYPTING…';
    const script = [
      [0, '> INIT COLLISION SEQUENCE'],
      [500, `> SCANNING TICKET_SPACE … ${document.getElementById('eligible').textContent} PARTICLES`],
      [1200, '> INJECTING HOLIDAY_CHEER.DLL … OK'],
      [1900, '> DECRYPTING WINNER_ID'],
      [sched.nearMissAt, '> !! SIGNAL UNSTABLE: FINAL BYTE CONTESTED !!'],
    ];
    script.forEach(([at, txt]) => timers.push(setTimeout(() => line(txt, at === sched.nearMissAt ? 'alert' : ''), at)));

    const t0 = performance.now();
    let lastSwap = new Array(n).fill(0);
    return new Promise((resolve) => {
      const locked = new Set();
      const frame = () => {
        const t = performance.now() - t0;
        cells.forEach((c, i) => {
          const L = sched.locks[i];
          if (locked.has(i)) return;
          if (t >= L) {
            locked.add(i);
            c.textContent = digits[i];
            c.classList.remove('wrong');
            c.classList.add('locked', 'glitch');
            timers.push(setTimeout(() => c.classList.remove('glitch'), 400));
            line(`> BYTE ${i + 1}/${n} LOCKED: ${digits[i]}`, 'ok');
            return;
          }
          // Near miss: the last digit lingers on wrong digits (red) before landing.
          const isNear = i === n - 1 && t >= sched.nearMissAt;
          const sp = spinSpeed(t, L, isNear ? L - sched.nearMissAt : 900);
          const interval = 30 + (1 - sp) * 320;
          if (t - lastSwap[i] >= interval) {
            lastSwap[i] = t;
            if (isNear) {
              let d; do { d = String((Math.random() * 10) | 0); } while (d === digits[i]);
              c.textContent = d;
              c.classList.add('wrong');
            } else {
              c.textContent = sp > 0.5 ? rnd(GLYPHS) : String((Math.random() * 10) | 0);
            }
          }
        });
        if (locked.size < n) raf = requestAnimationFrame(frame);
        else {
          state.textContent = 'ACCESS GRANTED 🎅';
          root.querySelector('.term').classList.add('granted');
          line(`> WINNER_ID = ${digits}. HO HO HO.`, 'ok');
          setTimeout(resolve, 250);
        }
      };
      raf = requestAnimationFrame(frame);
    });
  },

  unmount() { this.reset?.(); root?.remove(); cells = []; },
};
