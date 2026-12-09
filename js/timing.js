// One suspense schedule shared by every concept, so all of them feel equally dramatic.
// Times are ms from the start of the draw.

const jitter = (ms, amt = 0.12) => ms * (1 + (Math.random() * 2 - 1) * amt);

/**
 * locks[i] = when digit i settles (left to right). Each gap is longer than the one
 * before it, and the last digit gets an extra-long "near miss" stretch.
 */
export function lockSchedule(nDigits, { spinUp = 2400, firstGap = 900, growth = 1.28, finalHold = 2200 } = {}) {
  const locks = [];
  let t = jitter(spinUp, 0.05);
  let gap = firstGap;
  for (let i = 0; i < nDigits; i++) {
    if (i > 0) {
      t += jitter(gap);
      gap *= growth;
    }
    if (i === nDigits - 1) t += jitter(finalHold, 0.2); // the drawn-out last digit
    locks.push(Math.round(t));
  }
  // The near miss starts this many ms before the final lock. The concepts handle it.
  const nearMissAt = locks[nDigits - 1] - Math.min(1400, finalHold * 0.6);
  return { locks, nearMissAt, total: locks[nDigits - 1] };
}

/**
 * How fast digit i is spinning at time t (0..1). Full speed until shortly before its lock,
 * then eases out. Concepts can use this to drive their own animation speed.
 */
export function spinSpeed(t, lockAt, slowWindow = 1100) {
  if (t >= lockAt) return 0;
  const left = lockAt - t;
  if (left > slowWindow) return 1;
  const p = left / slowWindow; // 1 → 0
  return 0.08 + 0.92 * p * p;
}

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
