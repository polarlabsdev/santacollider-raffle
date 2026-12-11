import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseRanges, parseExcluded, pickEntry, countEntries, countNumbers, entryKey, formatEntry, secureInt } from '../js/draw.js';
import { lockSchedule, redrawScale } from '../js/timing.js';

test('parseRanges handles count-down strips, mixed formats, and merges overlaps', () => {
  assert.deepEqual(parseRanges('214750-214651\n124001 - 124200, 214660-214640; 999'), [
    { lo: 999, hi: 999 },
    { lo: 124001, hi: 124200 },
    { lo: 214640, hi: 214750 },
  ]);
  assert.deepEqual(parseRanges('junk, , abc'), []);
});

test('parseExcluded: word means one half, bare number means both halves', () => {
  const ex = parseExcluded('TICKET 214750, coupon 214749\nC214748, 214747');
  assert.deepEqual([...ex].sort(), ['0:214747', '0:214750', '1:214747', '1:214748', '1:214749'].sort());
});

test('formatEntry round-trips through parseExcluded', () => {
  const e = { side: 1, number: 214750 };
  assert.equal(formatEntry(e, 6), 'COUPON 214750');
  assert.ok(parseExcluded(formatEntry(e, 6)).has(entryKey(e)));
  assert.ok(!parseExcluded(formatEntry(e, 6)).has(entryKey({ side: 0, number: 214750 })));
});

test('secureInt stays in bounds', () => {
  for (let i = 0; i < 10000; i++) {
    const v = secureInt(7);
    assert.ok(v >= 0 && v < 7);
  }
});

test('entries are always inside a range and never excluded', () => {
  const ranges = parseRanges('109-100, 502-500');
  const excluded = parseExcluded('TICKET 101, 105, COUPON 501');
  for (let i = 0; i < 20000; i++) {
    const { side, number } = pickEntry(ranges, excluded);
    assert.ok(side === 0 || side === 1);
    assert.ok(ranges.some((r) => number >= r.lo && number <= r.hi), `out of range: ${number}`);
    assert.ok(!excluded.has(entryKey({ side, number })), `excluded picked: ${side}:${number}`);
  }
  // TICKET 101 is excluded but COUPON 101 is still drawable
  let sawCoupon101 = false;
  for (let i = 0; i < 20000 && !sawCoupon101; i++) {
    const e = pickEntry(ranges, excluded);
    if (e.number === 101) { assert.equal(e.side, 1); sawCoupon101 = true; }
  }
  assert.ok(sawCoupon101);
});

test('uniform across every entry: both halves, uneven strips', () => {
  const ranges = parseRanges('10-1, 1002-1001'); // 12 numbers → 24 entries
  const counts = new Map();
  const N = 240000;
  for (let i = 0; i < N; i++) {
    const k = entryKey(pickEntry(ranges));
    counts.set(k, (counts.get(k) || 0) + 1);
  }
  assert.equal(counts.size, 24);
  const expected = N / 24;
  for (const [k, c] of counts) assert.ok(Math.abs(c - expected) / expected < 0.06, `${k}: ${c} vs ~${expected}`);
});

test('drawing and excluding never repeats, and exhausts every entry exactly once', () => {
  const ranges = parseRanges('5-1');
  let ex = new Set();
  const seen = new Set();
  for (let i = 0; i < 10; i++) {
    const k = entryKey(pickEntry(ranges, ex));
    assert.ok(!seen.has(k), `repeat: ${k}`);
    seen.add(k);
    ex = new Set([...ex, k]);
  }
  assert.equal(seen.size, 10);
  assert.throws(() => pickEntry(ranges, ex), /already been drawn/);
});

test('counts', () => {
  // The real pack: 4 strips of 250, the two 214xxx strips are back to back.
  const r = parseRanges('214750-214501\n214500-214251\n825000-824751\n627000-626751');
  assert.equal(countNumbers(r), 1000);
  assert.equal(countEntries(r), 2000);
  assert.deepEqual(r.map(({ lo, hi }) => hi - lo + 1), [500, 250, 250]); // 214 strips merge into one 500-number run
  assert.equal(countEntries(r, parseExcluded('TICKET 214750, 214749, 999999')), 1997); // out-of-range ignored
  assert.throws(() => pickEntry([]), /No ticket ranges/);
});

test('lock schedule: reels lock left to right with growing gaps; re-draws get shorter to a floor', () => {
  for (let k = 0; k < 200; k++) {
    const { locks, nearMissAt, total } = lockSchedule(7);
    assert.equal(locks.length, 7);
    const gaps = locks.slice(1).map((t, i) => t - locks[i]);
    assert.ok(gaps.every((g) => g > 0));
    assert.ok(gaps[5] > gaps[0]);
    assert.ok(nearMissAt < total && nearMissAt > locks[5]);
  }
  const scales = [0, 1, 2, 3, 4, 5, 10].map(redrawScale);
  assert.equal(scales[0], 1);
  for (let i = 1; i < scales.length; i++) assert.ok(scales[i] <= scales[i - 1]);
  assert.equal(redrawScale(50), 0.35);
  assert.ok(lockSchedule(7, 0.35).total < lockSchedule(7, 1).total * 0.45);
});
