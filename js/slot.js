// Slot machine: a TICKET/COUPON word reel, then one vertical reel per digit, in "detector chamber" frames.
// Each reel's position is a function of time, so it lands exactly on its symbol at its lock time.

import { SIDES } from './draw.js';

const DIGITS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];
const COPIES = 3; // the strip holds the symbols 3 times; we always show the middle copy

let root, reels = [], raf = 0;

function el(tag, cls, html) { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }

function makeReel(symbols, label, { word = false, speed }) {
  const wrap = el('div', `slot-chamber${word ? ' word' : ''}`);
  const win = el('div', 'slot-window');
  const strip = el('div', 'slot-strip');
  const k = symbols.length;
  strip.innerHTML = Array.from({ length: k * COPIES }, (_, i) => `<div class="slot-num"><span>${symbols[i % k]}</span></div>`).join('');
  win.append(strip);
  wrap.append(win, el('div', 'chan-label', label));
  const reel = { wrap, win, strip, k, speed, pos: 0 };
  rest(reel);
  return reel;
}

/** Show symbol 0 from the middle copy, so neighbours peek in above and below. */
function rest(r) { r.strip.style.transform = `translateY(${-r.k}em)`; }

export default {
  mount(container, { nDigits }) {
    root = el('div', 'slot-row');
    reels = [makeReel(SIDES, 'ENTRY', { word: true, speed: 9 })];
    for (let i = 0; i < nDigits; i++) reels.push(makeReel(DIGITS, `CH-${String(i + 1).padStart(2, '0')}`, { speed: 28 }));
    reels.forEach((r) => root.append(r.wrap));
    container.append(root);
  },

  reset() {
    cancelAnimationFrame(raf);
    for (const r of reels) {
      r.wrap.classList.remove('locked');
      r.strip.style.filter = '';
      rest(r);
    }
  },

  /** targets[i] = symbol index for reel i (word reel first: 0 TICKET / 1 COUPON, then the digits). */
  run(targets, sched) {
    const n = reels.length;
    const SLOW = Math.max(600, 1500 * sched.scale); // ms of ease-out before each lock
    const plans = reels.map((r, i) => {
      const L = sched.locks[i];
      const s = Math.max(0, L - SLOW);
      const p0 = (r.speed * s) / 1000;
      // An ease-out cubic covers speed*SLOW/3 at a matching start velocity. Pick the nearest end position on the target.
      const ideal = p0 + (r.speed * (L - s)) / 3000;
      let pf = Math.floor(ideal / r.k) * r.k + targets[i];
      if (pf < ideal - r.k / 2) pf += r.k;
      if (pf > ideal + r.k / 2) pf -= r.k;
      if (pf <= p0) pf += r.k;
      return { L, s, p0, pf, last: i === n - 1, speed: r.speed };
    });

    const posAt = (p, t) => {
      if (t <= p.s) return (p.speed * t) / 1000;
      if (t >= p.L) return p.pf;
      if (!p.last) {
        const u = (t - p.s) / (p.L - p.s);
        return p.p0 + (p.pf - p.p0) * (1 - (1 - u) ** 3);
      }
      // Near miss on the last reel: ease to halfway between the previous digit and the target (teasing both),
      // creep, then snap onto the target.
      const tease = p.pf - 0.5;
      const snap = 260;
      const creepEnd = p.L - snap;
      if (t < creepEnd) {
        const u = Math.min(1, (t - p.s) / (creepEnd - p.s));
        return p.p0 + (tease - p.p0) * (1 - (1 - u) ** 4) + 0.18 * Math.max(0, Math.min(1, (t - (creepEnd - 900)) / 900));
      }
      const u = (t - creepEnd) / snap;
      return tease + 0.18 + (p.pf - tease - 0.18) * (u * u);
    };

    const t0 = performance.now();
    return new Promise((resolve) => {
      const locked = new Set();
      const frame = () => {
        const t = performance.now() - t0;
        reels.forEach((r, i) => {
          if (locked.has(i)) return;
          const p = plans[i];
          const pos = posAt(p, t);
          const shown = (((pos % r.k) + r.k) % r.k) + r.k; // stay inside the middle copy
          const v = Math.abs(pos - r.pos) * 60; // ≈ symbols/sec
          r.pos = pos;
          r.strip.style.transform = `translateY(${-shown}em)`;
          r.strip.style.filter = v > 4 ? `blur(${Math.min(6, v / 6)}px)` : '';
          if (t >= p.L) {
            locked.add(i);
            r.strip.style.filter = '';
            r.strip.style.transform = `translateY(${-(targets[i] + r.k)}em)`;
            r.wrap.classList.add('locked');
            r.win.classList.remove('pop'); void r.win.offsetWidth; r.win.classList.add('pop');
          }
        });
        if (locked.size < n) raf = requestAnimationFrame(frame);
        else setTimeout(resolve, 250);
      };
      raf = requestAnimationFrame(frame);
    });
  },

  unmount() { cancelAnimationFrame(raf); root?.remove(); reels = []; },
};
