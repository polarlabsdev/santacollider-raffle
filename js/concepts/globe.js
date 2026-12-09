// E: Snow-Globe Ball Draw. Ten ornament balls (0–9) tumble in a snow globe on air jets.
// For each digit the matching ornament drops out the chute and into its slot. Balls go back in after,
// so repeated digits work. Near miss: a wrong ornament jams in the neck, rattles, and pops back up.
// Hand-written circle physics, no library.

let root, canvas, ctx, ro, slots = [], raf = 0, colors, getColors;
let W = 0, H = 0;
let balls = [], flyers = [], snow = [], run = null;

function geom() {
  const R = Math.min(W * 0.28, H * 0.4);
  return { cx: W / 2, cy: H * 0.45, R, b: R * 0.15 };
}

function resize() {
  const r = canvas.parentElement.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  W = r.width; H = r.height;
  canvas.width = W * dpr; canvas.height = H * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function seed() {
  const { cx, cy, R } = geom();
  balls = Array.from({ length: 10 }, (_, d) => ({
    d, x: cx + (Math.random() - 0.5) * R, y: cy + R * 0.4 * Math.random(),
    vx: 0, vy: 0, hidden: false, hiddenUntil: 0,
  }));
  snow = Array.from({ length: 60 }, () => ({ a: Math.random() * 6.28, r: Math.random(), v: 0.2 + Math.random() * 0.5 }));
}

const ballColor = (d) => [colors.red, colors.gold, colors.green, colors.primary][d % 4];

function drawBall(x, y, d, r) {
  ctx.save();
  ctx.fillStyle = colors.gold; // cap
  ctx.fillRect(x - r * 0.28, y - r * 1.12, r * 0.56, r * 0.3);
  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.1, x, y, r);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.25, ballColor(d));
  g.addColorStop(1, '#000000');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = `900 ${r * 1.05}px ${colors.digitFont}`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.shadowColor = '#000'; ctx.shadowBlur = 6;
  ctx.fillText(d, x, y + r * 0.06);
  ctx.restore();
}

function physics(dt, now, blow) {
  const { cx, cy, R, b } = geom();
  const g = R * 2.6;
  const live = balls.filter((p) => !p.hidden);
  for (const p of balls) {
    if (p.hidden && now >= p.hiddenUntil && p.hiddenUntil) { // drop back in at the top
      p.hidden = false; p.hiddenUntil = 0; p.x = cx + (Math.random() - 0.5) * R * 0.5; p.y = cy - R * 0.6; p.vx = 0; p.vy = 0;
    }
  }
  for (const p of live) {
    p.vy += g * dt;
    if (blow > 0 && p.y > cy - R * 0.1 && Math.random() < 0.25) {
      p.vy -= R * (4 + Math.random() * 6) * blow * dt * 4;
      p.vx += (Math.random() - 0.5) * R * 3 * blow * dt * 4;
    }
    p.vx *= 0.995; p.vy *= 0.995;
    p.x += p.vx * dt; p.y += p.vy * dt;
    const dx = p.x - cx, dy = p.y - cy, dist = Math.hypot(dx, dy), max = R - b;
    if (dist > max) {
      const nx = dx / dist, ny = dy / dist;
      p.x = cx + nx * max; p.y = cy + ny * max;
      const vn = p.vx * nx + p.vy * ny;
      if (vn > 0) { p.vx -= 1.8 * vn * nx; p.vy -= 1.8 * vn * ny; }
    }
  }
  for (let i = 0; i < live.length; i++) for (let j = i + 1; j < live.length; j++) {
    const a = live[i], c = live[j];
    const dx = c.x - a.x, dy = c.y - a.y, dist = Math.hypot(dx, dy) || 0.01;
    if (dist < 2 * b) {
      const nx = dx / dist, ny = dy / dist, push = (2 * b - dist) / 2;
      a.x -= nx * push; a.y -= ny * push; c.x += nx * push; c.y += ny * push;
      const rel = (c.vx - a.vx) * nx + (c.vy - a.vy) * ny;
      if (rel < 0) { a.vx += rel * nx * 0.9; a.vy += rel * ny * 0.9; c.vx -= rel * nx * 0.9; c.vy -= rel * ny * 0.9; }
    }
  }
}

/** Slot centre in canvas coordinates (slots sit just below the canvas). */
function slotPoint(i) {
  const cr = canvas.getBoundingClientRect(), sr = slots[i].getBoundingClientRect();
  return [sr.left + sr.width / 2 - cr.left, sr.top + sr.height / 2 - cr.top];
}

const lerp = (a, b, u) => a + (b - a) * u;
const ease = (u) => u * u * (3 - 2 * u);

function startFlight(digit, startAt, dur, kind, slotIdx) {
  const ball = balls[digit];
  const { cx, cy } = geom();
  const from = ball.hidden ? [cx, cy] : [ball.x, ball.y];
  ball.hidden = true;
  ball.hiddenUntil = kind === 'jam' ? 0 : startAt + dur + 400;
  flyers.push({ digit, from, startAt, dur, kind, slotIdx });
}

function updateFlyers(now) {
  const { cx, cy, R, b } = geom();
  const neck = [cx, cy + R - b * 0.6];
  for (const f of flyers) {
    const u = Math.min(1, Math.max(0, (now - f.startAt) / f.dur));
    let x, y;
    if (f.kind === 'jam') {
      // Into the neck, rattle, then shoot back up into the globe.
      const into = Math.min(1, u / 0.4);
      x = lerp(f.from[0], neck[0], ease(into)); y = lerp(f.from[1], neck[1], ease(into));
      if (u > 0.4 && u < 0.85) { x += (Math.random() - 0.5) * b * 0.5; y += (Math.random() - 0.5) * b * 0.3; }
      if (u >= 1 && !f.done) {
        f.done = true;
        const ball = balls[f.digit];
        Object.assign(ball, { hidden: false, x: neck[0], y: neck[1] - b, vx: (Math.random() - 0.5) * R, vy: -R * 3.2 });
      }
    } else {
      const [sx, sy] = slotPoint(f.slotIdx);
      if (u < 0.45) { const v = ease(u / 0.45); x = lerp(f.from[0], neck[0], v); y = lerp(f.from[1], neck[1], v); }
      else { const v = (u - 0.45) / 0.55; x = lerp(neck[0], sx, ease(v)); y = lerp(neck[1], sy, v * v) - Math.sin(v * Math.PI) * R * 0.15; }
      if (u >= 1 && !f.done) {
        f.done = true;
        const s = slots[f.slotIdx];
        s.textContent = f.digit; s.dataset.d = f.digit % 4; s.classList.add('locked', 'pop');
        run?.locked.add(f.slotIdx);
      }
    }
    f.x = x; f.y = y;
  }
  flyers = flyers.filter((f) => !f.done);
}

let lastNow = performance.now();
function frame(now) {
  const dt = Math.min(0.033, (now - lastNow) / 1000);
  lastNow = now;
  const { cx, cy, R, b } = geom();

  // How hard the air jets blow: strong while digits are spinning, gentle when idle.
  let blow = 0.12;
  if (run) {
    const t = now - run.t0;
    const next = run.sched.locks.find((l) => l > t);
    blow = next === undefined ? 0.1 : Math.min(1, 0.35 + (next - t) / 2500);
    // Schedule flights as their start times arrive.
    run.plan.forEach((p) => { if (!p.started && t >= p.at) { p.started = true; startFlight(p.digit, now, p.dur, p.kind, p.slot); } });
    if (run.locked.size === slots.length && !run.finished) { run.finished = true; setTimeout(run.resolve, 300); }
  }
  for (let s = 0; s < 3; s++) physics(dt / 3, now, blow);
  updateFlyers(now);

  ctx.clearRect(0, 0, W, H);
  // Glass
  ctx.save();
  const glass = ctx.createRadialGradient(cx - R * 0.3, cy - R * 0.4, R * 0.1, cx, cy, R);
  glass.addColorStop(0, 'rgba(255,255,255,0.10)');
  glass.addColorStop(1, 'rgba(120,200,255,0.04)');
  ctx.fillStyle = glass;
  ctx.strokeStyle = colors.primary;
  ctx.lineWidth = Math.max(3, R * 0.02);
  ctx.shadowColor = colors.primary; ctx.shadowBlur = 20;
  ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.restore();
  // Snow inside the globe
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  for (const f of snow) {
    f.a += f.v * dt * (1 + blow * 3);
    const rr = (R - 6) * Math.sqrt(f.r);
    ctx.fillRect(cx + Math.cos(f.a) * rr, cy + Math.sin(f.a * 1.3) * rr * 0.9, 2.5, 2.5);
  }
  for (const p of balls) if (!p.hidden) drawBall(p.x, p.y, p.d, b);
  // Highlight
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = R * 0.03;
  ctx.beginPath(); ctx.arc(cx, cy, R * 0.86, Math.PI * 1.1, Math.PI * 1.45); ctx.stroke();
  // Base
  const top = cy + R * 0.82, bh = R * 0.42;
  ctx.save();
  ctx.fillStyle = colors.red;
  ctx.shadowColor = colors.red; ctx.shadowBlur = 16;
  ctx.beginPath();
  ctx.moveTo(cx - R * 0.78, top); ctx.lineTo(cx + R * 0.78, top);
  ctx.lineTo(cx + R * 0.98, top + bh); ctx.lineTo(cx - R * 0.98, top + bh); ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.fillStyle = colors.gold;
  ctx.fillRect(cx - R * 0.98, top + bh - R * 0.06, R * 1.96, R * 0.06);
  ctx.fillStyle = '#000';
  ctx.beginPath(); ctx.ellipse(cx, top + R * 0.04, b * 1.25, b * 0.45, 0, 0, Math.PI * 2); ctx.fill(); // chute
  ctx.fillStyle = '#fff';
  ctx.font = `900 ${R * 0.11}px ${colors.digitFont}`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('SANTACOLLIDER 2', cx, top + bh * 0.55);
  // Ornaments in flight are drawn on top of everything
  for (const f of flyers) if (f.x != null) drawBall(f.x, f.y, f.digit, b);

  raf = requestAnimationFrame(frame);
}

export default {
  id: 'globe',
  label: 'Snow-Globe Draw',

  mount(stage, { nDigits, colors: c }) {
    getColors = c; colors = c();
    root = document.createElement('div');
    root.className = 'concept globe';
    root.innerHTML = `<div class="acc-viz"><canvas></canvas></div><div class="globe-slots"></div>`;
    canvas = root.querySelector('canvas');
    ctx = canvas.getContext('2d');
    const row = root.querySelector('.globe-slots');
    slots = Array.from({ length: nDigits }, () => { const s = document.createElement('div'); s.className = 'globe-slot digit-glyph'; s.textContent = '?'; row.append(s); return s; });
    stage.append(root);
    ro = new ResizeObserver(resize); ro.observe(canvas.parentElement);
    resize();
    seed();
    flyers = [];
    raf = requestAnimationFrame(frame);
  },

  onTheme() { colors = getColors(); },

  reset() {
    run = null; flyers = [];
    seed();
    slots.forEach((s) => { s.textContent = '?'; s.classList.remove('locked', 'pop'); delete s.dataset.d; });
  },

  run(digits, sched) {
    colors = getColors();
    const n = digits.length;
    const plan = [];
    for (let i = 0; i < n; i++) {
      const L = sched.locks[i];
      const dur = Math.min(900, i > 0 ? (L - sched.locks[i - 1]) * 0.9 : 900);
      if (i === n - 1) {
        let wrong; do { wrong = (Math.random() * 10) | 0; } while (wrong === Number(digits[i]));
        plan.push({ at: L - 2300, dur: 1100, kind: 'jam', digit: wrong });
      }
      plan.push({ at: L - dur, dur, kind: 'drop', digit: Number(digits[i]), slot: i });
    }
    return new Promise((resolve) => { run = { t0: performance.now(), sched, plan, resolve, locked: new Set() }; });
  },

  unmount() { cancelAnimationFrame(raf); ro?.disconnect(); root?.remove(); run = null; },
};
