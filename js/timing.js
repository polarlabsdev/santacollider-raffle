// Suspense schedule for the reels. Times are ms from the start of the draw.

const jitter = (ms, amt = 0.12) => ms * (1 + (Math.random() * 2 - 1) * amt);

/**
 * locks[i] = when reel i stops (left to right). Each gap is longer than the one before it,
 * and the last reel gets an extra-long "near miss" stretch.
 * scale < 1 shortens the whole draw (used to speed up re-draws).
 */
export function lockSchedule(nReels, scale = 1, { spinUp = 2400, firstGap = 900, growth = 1.28, finalHold = 2200 } = {}) {
  spinUp *= scale; firstGap *= scale; finalHold *= scale;
  const locks = [];
  let t = jitter(spinUp, 0.05);
  let gap = firstGap;
  for (let i = 0; i < nReels; i++) {
    if (i > 0) {
      t += jitter(gap);
      gap *= growth;
    }
    if (i === nReels - 1) t += jitter(finalHold, 0.2); // the drawn-out last reel
    locks.push(Math.round(t));
  }
  // The near miss starts this many ms before the final lock.
  const nearMissAt = locks[nReels - 1] - Math.min(1400, finalHold * 0.6);
  return { locks, nearMissAt, total: locks[nReels - 1], scale };
}

/** Re-draw speed-up: each attempt is 20% shorter, down to a floor of 35% of the full draw. */
export function redrawScale(attempt) {
  return Math.max(0.35, 0.8 ** attempt);
}

/**
 * How fast a reel is spinning at time t (0..1). Full speed until shortly before its lock,
 * then eases out.
 */
export function spinSpeed(t, lockAt, slowWindow = 1100) {
  if (t >= lockAt) return 0;
  const left = lockAt - t;
  if (left > slowWindow) return 1;
  const p = left / slowWindow; // 1 → 0
  return 0.08 + 0.92 * p * p;
}
