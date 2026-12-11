// Fair winner selection. The winner is chosen BEFORE any animation runs;
// the reels only animate a result that already exists.

/** Parse "214750-214501, 825000 - 824751, 999" into merged [{lo, hi}] ranges. Strips count down; order doesn't matter. */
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
  // Merge overlaps so no number is counted twice (which would double its odds).
  ranges.sort((a, b) => a.lo - b.lo);
  const merged = [];
  for (const r of ranges) {
    const last = merged[merged.length - 1];
    if (last && r.lo <= last.hi + 1) last.hi = Math.max(last.hi, r.hi);
    else merged.push({ ...r });
  }
  return merged;
}

/** Parse a free-form list of numbers ("214750 214749, 825000") into a Set. */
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

export function countNumbers(ranges) {
  return ranges.reduce((s, { lo, hi }) => s + hi - lo + 1, 0);
}

/** Tickets that can still be drawn: every number in the ranges minus excluded ones. */
export function countEligible(ranges, excluded = new Set()) {
  let total = countNumbers(ranges);
  for (const x of excluded) if (ranges.some((r) => x >= r.lo && x <= r.hi)) total--;
  return total;
}

/** Pick one ticket uniformly across every number in every range, skipping excluded numbers. */
export function pickWinner(ranges, excluded = new Set(), rand = secureInt) {
  if (!ranges.length) throw new Error('No ticket ranges set. Press S to open settings.');
  if (countEligible(ranges, excluded) <= 0) throw new Error('Every ticket has already been drawn.');
  const total = countNumbers(ranges);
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
