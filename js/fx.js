// One full-screen canvas: background snow (changes with the theme) plus a confetti burst for the winner.

const canvas = document.getElementById('fx');
const ctx = canvas.getContext('2d');
let W = 0, H = 0, dpr = 1;
let flakes = [];
let confetti = [];
let mode = 'brand';

/** Read the current theme's CSS custom properties (for canvas drawing). */
export function themeColors() {
  const s = getComputedStyle(document.body);
  const get = (k) => s.getPropertyValue(k).trim();
  return {
    bg: get('--bg'), fg: get('--fg'), primary: get('--primary'), gold: get('--gold'),
    accent: get('--accent'), red: get('--xmas-red'), green: get('--xmas-green'),
    digit: get('--digit-color'), digitFont: get('--font-digit'),
  };
}

function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  W = window.innerWidth; H = window.innerHeight;
  canvas.width = W * dpr; canvas.height = H * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  seedSnow();
}

function seedSnow() {
  const n = mode === 'sweater' ? 70 : mode === 'arcade' ? 90 : 140;
  flakes = Array.from({ length: n }, () => ({
    x: Math.random() * W, y: Math.random() * H,
    r: mode === 'sweater' ? 3 + Math.random() * 4 : 0.8 + Math.random() * 2.6,
    vy: 18 + Math.random() * 40, drift: Math.random() * Math.PI * 2,
  }));
}

export function setSnowMode(m) { mode = m; seedSnow(); }

export function burstConfetti() {
  const c = themeColors();
  const colors = [c.red, c.green, c.gold, c.accent, c.primary, '#ffffff'];
  for (let i = 0; i < 260; i++) {
    const fromLeft = i % 2 === 0;
    confetti.push({
      x: fromLeft ? -10 : W + 10, y: H * (0.55 + Math.random() * 0.3),
      vx: (fromLeft ? 1 : -1) * (300 + Math.random() * 700), vy: -(500 + Math.random() * 700),
      w: 6 + Math.random() * 8, h: 4 + Math.random() * 6, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 14,
      color: colors[(Math.random() * colors.length) | 0], life: 0,
    });
  }
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  ctx.clearRect(0, 0, W, H);

  // snow
  ctx.fillStyle = mode === 'arcade' ? 'rgba(255,240,200,0.75)' : 'rgba(255,255,255,0.8)';
  for (const f of flakes) {
    f.drift += dt * 0.9;
    f.y += f.vy * dt;
    f.x += Math.sin(f.drift) * 12 * dt;
    if (f.y > H + 6) { f.y = -6; f.x = Math.random() * W; }
    if (mode === 'sweater') {
      ctx.fillRect(Math.round(f.x / 4) * 4, Math.round(f.y / 4) * 4, f.r * 2, f.r * 2);
    } else if (mode === 'arcade') {
      const tw = 0.5 + 0.5 * Math.sin(now / 200 + f.drift * 7);
      ctx.globalAlpha = tw;
      ctx.fillRect(f.x - f.r, f.y - f.r * 0.25, f.r * 2, f.r * 0.5);
      ctx.fillRect(f.x - f.r * 0.25, f.y - f.r, f.r * 0.5, f.r * 2);
      ctx.globalAlpha = 1;
    } else {
      ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2); ctx.fill();
    }
  }

  // confetti
  for (const p of confetti) {
    p.life += dt;
    p.vy += 900 * dt; p.vx *= 0.985; p.vy *= 0.985;
    p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
    ctx.save();
    ctx.translate(p.x, p.y); ctx.rotate(p.rot);
    ctx.fillStyle = p.color;
    ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h * Math.abs(Math.cos(p.rot * 1.7)));
    ctx.restore();
  }
  confetti = confetti.filter((p) => p.y < H + 40 && p.life < 8);
  requestAnimationFrame(frame);
}

window.addEventListener('resize', resize);
resize();
requestAnimationFrame(frame);

/** Briefly add a body class (screen shake / flash) for a lock effect. */
export function pulseBody(cls, ms = 500) {
  document.body.classList.remove(cls);
  void document.body.offsetWidth; // restart the animation
  document.body.classList.add(cls);
  setTimeout(() => document.body.classList.remove(cls), ms);
}
