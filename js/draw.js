// Fair winner selection. The winner is chosen BEFORE any animation runs;
// concepts only animate a result that already exists.

/** Parse "123001-123250, 124001-124200, 125000" into merged [{lo, hi}] ranges. */
export function parseRanges(text) {
  const ranges = [];
  for (const part of String(text).split(/[,\n;]+/)) {
    const m = part.trim().match(/^(\d+)\s*(?:[-–—]|to|\.\.)\s*(\d+)$|^(\d+)$/i);
    if (!m) continue;
    let lo = Number(m[1] ?? m[3]);
    let hi = Number(m[2] ?? m[3]);
    if (lo > hi) [lo, hi] = [hi, lo];
    ranges.push({ lo, hi });
  }
  // Merge overlaps so no ticket is counted twice (which would double its odds).
  ranges.sort((a, b) => a.lo - b.lo);
  const merged = [];
  for (const r of ranges) {
    const last = merged[merged.length - 1];
    if (last && r.lo <= last.hi + 1) last.hi = Math.max(last.hi, r.hi);
    else merged.push({ ...r });
  }
  return merged;
}

/** Parse a free-form list of numbers ("123004 123117, 124050") into a Set. */
export function parseList(text) {
  return new Set((String(text).match(/\d+/g) || []).map(Number));
}

/** Uniform integer in [0, n) from the CSPRNG, without modulo bias. */
export function secureInt(n) {
  if (!Number.isSafeInteger(n) || n <= 0 || n > 2 ** 32) throw new RangeError(`bad n: ${n}`);
  const limit = 2 ** 32 - (2 ** 32 % n);
  const buf = new Uint32Array(1);
  for (;;) {
    crypto.getRandomValues(buf);
    if (buf[0] < limit) return buf[0] % n;
  }
}

/** Number of tickets in the ranges that are not excluded. */
export function countEligible(ranges, excluded = new Set()) {
  let total = 0;
  for (const { lo, hi } of ranges) total += hi - lo + 1;
  for (const x of excluded) if (ranges.some((r) => x >= r.lo && x <= r.hi)) total--;
  return total;
}

/**
 * Pick one ticket uniformly across the union of all ranges, skipping excluded numbers.
 * Picks a position in the combined list of tickets, so a roll of 250 has
 * 250 chances, not "one chance per roll".
 */
export function pickWinner(ranges, excluded = new Set(), rand = secureInt) {
  if (!ranges.length) throw new Error('No ticket ranges set. Press S to open settings.');
  if (countEligible(ranges, excluded) <= 0) throw new Error('Every ticket is excluded.');
  let total = 0;
  for (const { lo, hi } of ranges) total += hi - lo + 1;
  for (;;) {
    let i = rand(total);
    for (const { lo, hi } of ranges) {
      const size = hi - lo + 1;
      if (i < size) {
        const n = lo + i;
        if (!excluded.has(n)) return n;
        break; // excluded: re-roll (rejection keeps it uniform over the rest)
      }
      i -= size;
    }
  }
}

export function pad(n, digits) {
  return String(n).padStart(digits, '0');
}
