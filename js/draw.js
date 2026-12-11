// Fair winner selection. The winner is chosen BEFORE any animation runs;
// the reels only animate a result that already exists.
//
// An ENTRY is a word plus a number. Each double ticket is split, so every number in the
// ranges exists twice: "TICKET 214750" and "COUPON 214750" are two separate entries.

export const SIDES = ['TICKET', 'COUPON'];

/** Parse "214750-214651, 825000 - 824901, 999" into merged [{lo, hi}] ranges. Strips count down; order doesn't matter. */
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

const key = (side, number) => `${side}:${number}`;

/**
 * Parse excluded entries into a Set of "SIDE:number" keys.
 * "TICKET 214750" / "T214750" → that half only; "COUPON 214750" / "C214750" → that half only;
 * a bare "214750" → both halves.
 */
export function parseExcluded(text) {
  const out = new Set();
  for (const m of String(text).matchAll(/\b(ticket|coupon|t|c)?\s*(\d+)/gi)) {
    const n = Number(m[2]);
    const w = (m[1] || '').toLowerCase();
    if (w.startsWith('t')) out.add(key(0, n));
    else if (w.startsWith('c')) out.add(key(1, n));
    else { out.add(key(0, n)); out.add(key(1, n)); }
  }
  return out;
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

/** Entries that can still be drawn: two per number, minus excluded entries inside the ranges. */
export function countEntries(ranges, excluded = new Set()) {
  let total = 2 * countNumbers(ranges);
  for (const k of excluded) {
    const n = Number(k.split(':')[1]);
    if (ranges.some((r) => n >= r.lo && n <= r.hi)) total--;
  }
  return total;
}

/**
 * Pick one entry uniformly from every (side, number) pair in the ranges, skipping excluded entries.
 * Returns { side: 0 | 1, number }, where side 0 = TICKET and 1 = COUPON.
 */
export function pickEntry(ranges, excluded = new Set(), rand = secureInt) {
  if (!ranges.length) throw new Error('No ticket ranges set. Press S to open settings.');
  if (countEntries(ranges, excluded) <= 0) throw new Error('Every entry has already been drawn.');
  const N = countNumbers(ranges);
  for (;;) {
    const i = rand(2 * N);
    const side = i < N ? 0 : 1;
    let j = i % N;
    for (const { lo, hi } of ranges) {
      const size = hi - lo + 1;
      if (j < size) {
        const number = lo + j;
        if (!excluded.has(key(side, number))) return { side, number };
        break; // excluded: re-roll (rejection keeps it uniform over the rest)
      }
      j -= size;
    }
  }
}

export function entryKey(entry) { return key(entry.side, entry.number); }

export function formatEntry(entry, digits) { return `${SIDES[entry.side]} ${pad(entry.number, digits)}`; }

export function pad(n, digits) {
  return String(n).padStart(digits, '0');
}
