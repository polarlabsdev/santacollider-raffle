// A: Collider Slot. One vertical reel per digit, in "detector chamber" frames.
// Each reel's position is a function of time, so it lands exactly on its digit at its lock time.

const STRIP = 30; // digits in the strip (0-9 repeated); we only ever show pos % 10 + 10
const SPEED = 28; // digits per second at full spin
const SLOW = 1500; // ms of ease-out before each lock

let root, reels = [], raf = 0;

function el(tag, cls, html) { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }

export default {
  id: 'slot',
  label: 'Collider Slot',

  mount(stage, { nDigits }) {
    root = el('div', 'concept slot');
    const row = el('div', 'slot-row');
    reels = [];
    for (let i = 0; i < nDigits; i++) {
      const wrap = el('div', 'slot-chamber');
      const win = el('div', 'slot-window cell');
      const strip = el('div', 'slot-strip');
      strip.innerHTML = Array.from({ length: STRIP }, (_, k) => `<div class="slot-num digit-glyph">${k % 10}</div>`).join('');
      const idle = el('div', 'slot-idle digit-glyph', '?');
      win.append(strip, idle);
      wrap.append(win, el('div', 'chan-label', `CH-${String(i + 1).padStart(2, '0')}`));
      row.append(wrap);
      reels.push({ wrap, win, strip, idle, pos: 0 });
    }
    root.append(row);
    stage.append(root);
  },

  reset() {
    cancelAnimationFrame(raf);
    for (const r of reels) {
      r.wrap.classList.remove('locked');
      r.idle.hidden = false;
      r.strip.style.transform = '';
      r.strip.style.filter = '';
    }
  },

  run(digits, sched) {
    const n = digits.length;
    // Build a position function for each reel: constant speed, then ease-out onto the target.
    const plans = reels.map((r, i) => {
      const L = sched.locks[i];
      const target = Number(digits[i]);
      const s = Math.max(0, L - SLOW);
      const p0 = (SPEED * s) / 1000;
      // ease-out cubic covers SPEED*SLOW/3 at matching start velocity. Pick the nearest end position on the target digit.
      const ideal = p0 + (SPEED * SLOW) / 3000;
      let pf = Math.floor(ideal / 10) * 10 + target;
      if (pf < ideal - 5) pf += 10;
      if (pf > ideal + 5) pf -= 10;
      const last = i === n - 1;
      return { L, s, p0, pf, last, nearAt: sched.nearMissAt };
    });

    const posAt = (p, t) => {
      if (t <= p.s) return (SPEED * t) / 1000;
      if (t >= p.L) return p.pf;
      if (!p.last) {
        const u = (t - p.s) / (p.L - p.s);
        return p.p0 + (p.pf - p.p0) * (1 - (1 - u) ** 3);
      }
      // Near miss on the last reel: ease to halfway between the previous digit and the target (teasing both),
      // creep, then snap onto the target.
      const tease = p.pf - 0.5;
      const creepEnd = p.L - 260;
      if (t < creepEnd) {
        const u = Math.min(1, (t - p.s) / (creepEnd - p.s));
        return p.p0 + (tease - p.p0) * (1 - (1 - u) ** 4) + 0.18 * Math.max(0, (t - (creepEnd - 900)) / 900);
      }
      const u = (t - creepEnd) / 260;
      return tease + 0.18 + (p.pf - tease - 0.18) * (u * u);
    };

    reels.forEach((r) => (r.idle.hidden = true));
    const t0 = performance.now();
    return new Promise((resolve) => {
      const locked = new Set();
      const frame = () => {
        const t = performance.now() - t0;
        reels.forEach((r, i) => {
          const p = plans[i];
          const pos = posAt(p, t);
          const shown = (((pos % 10) + 10) % 10) + 10; // stay inside the strip
          const prev = r.pos;
          r.pos = pos;
          r.strip.style.transform = `translateY(${-shown}em)`;
          const v = Math.abs(pos - prev) * 60; // ≈ digits/sec
          r.strip.style.filter = v > 4 ? `blur(${Math.min(6, v / 6)}px)` : '';
          if (t >= p.L && !locked.has(i)) {
            locked.add(i);
            r.wrap.classList.add('locked');
            r.win.classList.remove('pop'); void r.win.offsetWidth; r.win.classList.add('pop');
          }
        });
        if (locked.size < reels.length) raf = requestAnimationFrame(frame);
        else setTimeout(resolve, 250);
      };
      raf = requestAnimationFrame(frame);
    });
  },

  unmount() { cancelAnimationFrame(raf); root?.remove(); reels = []; },
};
