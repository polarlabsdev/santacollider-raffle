// D: North Pole Express departure board. Split-flap tiles flip 0→9 in order (like a real Solari board)
// and slow down until each settles. The last tile stalls one digit early, then clacks over.

let root, tiles = [], alive = false;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function makeTile() {
  const t = document.createElement('div');
  t.className = 'flap';
  t.innerHTML = `
    <div class="half top"><span class="digit-glyph">-</span></div>
    <div class="half bottom"><span class="digit-glyph">-</span></div>
    <div class="half leaf-top"><span class="digit-glyph">-</span></div>
    <div class="half leaf-bottom"><span class="digit-glyph">-</span></div>`;
  const [top, bottom, leafTop, leafBottom] = [...t.querySelectorAll('.half')].map((h) => h.firstElementChild);
  return { el: t, top, bottom, leafTop, leafBottom, cur: '-' };
}

function set(tile, ch) {
  tile.cur = ch;
  tile.top.textContent = tile.bottom.textContent = tile.leafTop.textContent = tile.leafBottom.textContent = ch;
}

/** One flip from tile.cur to next, taking ms. The top leaf falls, then the bottom leaf lands. */
async function flip(tile, next, ms) {
  const prev = tile.cur;
  tile.top.textContent = next;
  tile.bottom.textContent = prev;
  tile.leafTop.textContent = prev;
  tile.leafBottom.textContent = next;
  const lt = tile.leafTop.parentElement, lb = tile.leafBottom.parentElement;
  lb.style.transform = 'rotateX(90deg)';
  await lt.animate([{ transform: 'rotateX(0deg)' }, { transform: 'rotateX(-90deg)' }], { duration: ms / 2, easing: 'ease-in', fill: 'forwards' }).finished;
  await lb.animate([{ transform: 'rotateX(90deg)' }, { transform: 'rotateX(0deg)' }], { duration: ms / 2, easing: 'ease-out', fill: 'forwards' }).finished;
  tile.bottom.textContent = next;
  tile.leafTop.textContent = next;
  lt.getAnimations().forEach((a) => a.cancel());
  lb.getAnimations().forEach((a) => a.cancel());
  lb.style.transform = '';
  tile.cur = next;
}

const nextDigit = (ch) => (ch === '-' ? '0' : String((Number(ch) + 1) % 10));

/** Spin tile until lockAt (ms from t0), landing on target. */
async function spinTile(tile, target, lockAt, t0, nearMiss) {
  const FAST = 70;
  const SLOW_WINDOW = 1600;
  const now = () => performance.now() - t0;
  while (alive && now() < lockAt - SLOW_WINDOW) await flip(tile, nextDigit(tile.cur), FAST);
  if (!alive) return;
  // Slow phase: plan exactly k flips to reach the target, with growing durations that end at lockAt.
  const stallMs = nearMiss ? 900 : 0;
  const cur = tile.cur === '-' ? -1 : Number(tile.cur);
  let k = (Number(target) - cur + 10) % 10;
  if (k < 4) k += 10;
  const remaining = Math.max(400, lockAt - now() - stallMs);
  const weights = Array.from({ length: k }, (_, j) => 1.32 ** j);
  const sum = weights.reduce((a, b) => a + b, 0);
  for (let j = 0; j < k && alive; j++) {
    if (nearMiss && j === k - 1) {
      tile.el.classList.add('stall');
      await sleep(Math.max(0, lockAt - now() - Math.min(420, (weights[j] / sum) * remaining)));
      tile.el.classList.remove('stall');
    }
    await flip(tile, nextDigit(tile.cur), Math.max(FAST, (weights[j] / sum) * remaining));
  }
}

export default {
  id: 'flipboard',
  label: 'North Pole Express',

  mount(stage, { nDigits }) {
    root = document.createElement('div');
    root.className = 'concept flipboard';
    root.innerHTML = `
      <div class="board cell">
        <div class="board-head"><span>✶ NORTH POLE EXPRESS ✶</span><span>DEPARTURES</span></div>
        <div class="board-rows">
          <div class="board-row"><span>SLEIGH</span><span>DESTINATION</span><span>STATUS</span></div>
          <div class="board-row"><span>SC-002</span><span>THE KENSINGTON ROOM</span><span class="ok">ON TIME</span></div>
          <div class="board-row"><span>SC-002</span><span>GRAND PRIZE · YOUR HOUSE</span><span class="board-status">NOW BOARDING</span></div>
        </div>
        <div class="board-label">NOW BOARDING · TICKET</div>
        <div class="flaps"></div>
      </div>`;
    const row = root.querySelector('.flaps');
    tiles = Array.from({ length: nDigits }, () => { const t = makeTile(); row.append(t.el); return t; });
    stage.append(root);
  },

  reset() {
    alive = false;
    tiles.forEach((t) => { t.el.classList.remove('locked', 'stall'); set(t, '-'); });
    const s = root?.querySelector('.board-status');
    if (s) s.textContent = 'NOW BOARDING';
  },

  async run(digits, sched) {
    alive = true;
    const t0 = performance.now();
    root.querySelector('.board-status').textContent = 'FINAL CALL';
    await Promise.all(tiles.map(async (tile, i) => {
      await spinTile(tile, digits[i], sched.locks[i], t0, i === tiles.length - 1);
      if (!alive) return;
      set(tile, digits[i]);
      tile.el.classList.add('locked', 'pop');
      setTimeout(() => tile.el.classList.remove('pop'), 500);
    }));
    root.querySelector('.board-status').textContent = 'DEPARTED ✓';
    await sleep(250);
  },

  unmount() { alive = false; root?.remove(); tiles = []; },
};
