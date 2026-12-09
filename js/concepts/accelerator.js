// B: Particle Accelerator. The Supercollider atom fills the stage. One glowing particle per digit races
// around the orbits and speeds up, then dives into the nucleus. Each collision reveals a digit.
// The last particle dives, misses, swings back out, then hits.

import { spinSpeed } from '../timing.js';

let root, canvas, ctx, ro, digitEls = [], raf = 0, colors, getColors;
let W = 0, H = 0;
let run = null; // { t0, digits, sched, resolve, locked:Set }
let particles = [], ambient = [], sparks = [], flashAt = -1e9;

const PHI = [0, Math.PI / 3, (2 * Math.PI) / 3];

function geom() {
  const cx = W / 2, cy = H / 2;
  const rx = Math.min(W * 0.46, H * 0.54); // tilted orbits reach ~0.88·rx vertically
  return { cx, cy, rx, ry: rx * 0.34 };
}

function orbitPoint(theta, orbit, k = 1) {
  const { cx, cy, rx, ry } = geom();
  const phi = PHI[orbit % 3];
  const ex = rx * Math.cos(theta) * k, ey = ry * Math.sin(theta) * k;
  return [cx + ex * Math.cos(phi) - ey * Math.sin(phi), cy + ex * Math.sin(phi) + ey * Math.cos(phi)];
}

function resize() {
  const r = canvas.parentElement.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  W = r.width; H = r.height;
  canvas.width = W * dpr; canvas.height = H * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function seed(n) {
  particles = Array.from({ length: n }, (_, i) => ({ orbit: i % 3, theta: (i / n) * Math.PI * 2, trail: [], done: false, k: 1 }));
  ambient = Array.from({ length: 36 }, () => ({ orbit: (Math.random() * 3) | 0, theta: Math.random() * 6.28, w: 0.3 + Math.random() * 0.9, k: 0.55 + Math.random() * 0.55 }));
}

function spark(x, y, n = 70) {
  const pal = [colors.gold, colors.accent, colors.red, colors.green, colors.primary, '#fff'];
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, v = 120 + Math.random() * 520;
    sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1, c: pal[i % pal.length] });
  }
}

let lastNow = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastNow) / 1000);
  lastNow = now;
  const { cx, cy, rx } = geom();
  ctx.clearRect(0, 0, W, H);

  // Orbits
  ctx.save();
  ctx.lineWidth = Math.max(3, rx * 0.012);
  ctx.strokeStyle = colors.primary;
  ctx.shadowColor = colors.primary;
  ctx.shadowBlur = 18;
  ctx.globalAlpha = 0.85;
  for (const phi of PHI) {
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, rx * 0.34, phi, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  // Nucleus (flashes on each collision)
  const f = Math.max(0, 1 - (now - flashAt) / 600);
  ctx.save();
  ctx.fillStyle = colors.gold;
  ctx.shadowColor = colors.accent;
  ctx.shadowBlur = 30 + f * 80;
  ctx.beginPath();
  ctx.arc(cx, cy, rx * (0.07 + 0.05 * f) * (1 + 0.04 * Math.sin(now / 180)), 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Ambient particles
  ctx.fillStyle = colors.fg;
  for (const a of ambient) {
    a.theta += a.w * dt * (run ? 2.2 : 1);
    const [x, y] = orbitPoint(a.theta, a.orbit, a.k);
    ctx.globalAlpha = 0.35;
    ctx.fillRect(x - 1.5, y - 1.5, 3, 3);
  }
  ctx.globalAlpha = 1;

  // Digit particles
  const t = run ? now - run.t0 : 0;
  particles.forEach((p, i) => {
    if (p.done) return;
    let speed = 0.9;
    if (run) {
      const L = run.sched.locks[i];
      speed = 0.9 + 9 * spinSpeed(t, L, 1600);
      const dive = 700;
      p.k = 1;
      const last = i === particles.length - 1;
      if (last && t > run.sched.nearMissAt && t < L - dive) {
        const u = (t - run.sched.nearMissAt) / (L - dive - run.sched.nearMissAt);
        p.k = 1 - 0.82 * Math.sin(Math.PI * u); // dive in… and miss
        speed = Math.max(speed, 3.5);
      }
      if (t >= L - dive) p.k = Math.max(0, 1 - ((t - (L - dive)) / dive) ** 2);
      if (t >= L && !run.locked.has(i)) {
        run.locked.add(i);
        p.done = true;
        flashAt = now;
        spark(cx, cy);
        const d = digitEls[i];
        d.textContent = run.digits[i];
        d.classList.add('locked', 'pop');
        return;
      }
    }
    p.theta += speed * dt;
    const [x, y] = orbitPoint(p.theta, p.orbit, p.k);
    p.trail.push([x, y]);
    if (p.trail.length > 22) p.trail.shift();
    ctx.save();
    ctx.strokeStyle = colors.red;
    ctx.lineCap = 'round';
    for (let j = 1; j < p.trail.length; j++) {
      ctx.globalAlpha = j / p.trail.length;
      ctx.lineWidth = (j / p.trail.length) * rx * 0.03;
      ctx.beginPath(); ctx.moveTo(...p.trail[j - 1]); ctx.lineTo(...p.trail[j]); ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#fff';
    ctx.shadowColor = colors.accent;
    ctx.shadowBlur = 25;
    ctx.beginPath(); ctx.arc(x, y, rx * 0.022, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  });

  // Sparks
  for (const s of sparks) {
    s.life -= dt * 1.1; s.vx *= 0.96; s.vy *= 0.96;
    s.x += s.vx * dt; s.y += s.vy * dt;
    ctx.globalAlpha = Math.max(0, s.life);
    ctx.fillStyle = s.c;
    ctx.fillRect(s.x - 2, s.y - 2, 4, 4);
  }
  ctx.globalAlpha = 1;
  sparks = sparks.filter((s) => s.life > 0);

  // Flicker the digits not yet revealed
  if (run) {
    digitEls.forEach((d, i) => { if (!run.locked.has(i)) d.textContent = String((Math.random() * 10) | 0); });
    if (run.locked.size === particles.length && !run.finished) {
      run.finished = true;
      setTimeout(run.resolve, 300);
    }
  }
  raf = requestAnimationFrame(frame);
}

export default {
  id: 'accelerator',
  label: 'Particle Accelerator',

  mount(stage, { nDigits, colors: c }) {
    getColors = c; colors = c();
    root = document.createElement('div');
    root.className = 'concept accelerator';
    root.innerHTML = `<div class="acc-viz"><canvas></canvas></div><div class="acc-digits"></div>`;
    canvas = root.querySelector('canvas');
    ctx = canvas.getContext('2d');
    const row = root.querySelector('.acc-digits');
    digitEls = Array.from({ length: nDigits }, () => { const d = document.createElement('div'); d.className = 'acc-digit digit-glyph cell'; d.textContent = '·'; row.append(d); return d; });
    stage.append(root);
    ro = new ResizeObserver(resize); ro.observe(canvas.parentElement);
    resize();
    seed(nDigits);
    raf = requestAnimationFrame(frame);
  },

  onTheme() { colors = getColors(); },

  reset() {
    run = null; sparks = [];
    seed(digitEls.length);
    digitEls.forEach((d) => { d.textContent = '·'; d.classList.remove('locked', 'pop'); });
  },

  run(digits, sched) {
    colors = getColors();
    return new Promise((resolve) => { run = { t0: performance.now(), digits, sched, resolve, locked: new Set() }; });
  },

  unmount() { cancelAnimationFrame(raf); ro?.disconnect(); root?.remove(); run = null; },
};
