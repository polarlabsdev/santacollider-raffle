import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseRanges, parseList, pickWinner, countEligible, countNumbers, secureInt } from '../js/draw.js';
import { lockSchedule, redrawScale } from '../js/timing.js';

const PACK = '214750-214501\n214500-214251\n825000-824751\n627000-626751';

test('parseRanges handles count-down strips, mixed formats, and merges overlaps', () => {
  assert.deepEqual(parseRanges('214750-214651\n124001 - 124200, 214660-214640; 999'), [
    { lo: 999, hi: 999 },
    { lo: 124001, hi: 124200 },
    { lo: 214640, hi: 214750 },
  ]);
  assert.deepEqual(parseRanges('junk, , abc'), []);
});

test('parseList extracts numbers', () => {
  assert.deepEqual([...parseList('214750 214749,\n825000')], [214750, 214749, 825000]);
});

test('secureInt stays in bounds', () => {
  for (let i = 0; i < 10000; i++) {
    const v = secureInt(7);
    assert.ok(v >= 0 && v < 7);
  }
});

test('the real pack: 4 strips × 250 = 1,000 tickets', () => {
  const r = parseRanges(PACK);
  assert.equal(countNumbers(r), 1000);
  assert.equal(countEligible(r), 1000);
  assert.equal(countEligible(r, parseList('214750, 999999')), 999); // out-of-range ignored
});

test('winner is always inside a strip and never excluded', () => {
  const ranges = parseRanges(PACK);
  const excluded = parseList('214750 825000 626751');
  for (let i = 0; i < 20000; i++) {
    const w = pickWinner(ranges, excluded);
    assert.ok(ranges.some((r) => w >= r.lo && w <= r.hi), `out of range: ${w}`);
    assert.ok(!excluded.has(w), `excluded picked: ${w}`);
  }
});

test('uniform across uneven strips (each ticket, not each strip, gets equal odds)', () => {
  const ranges = parseRanges('10-1, 1002-1001'); // 12 tickets in two very uneven strips
  const counts = new Map();
  const N = 120000;
  for (let i = 0; i < N; i++) {
    const w = pickWinner(ranges);
    counts.set(w, (counts.get(w) || 0) + 1);
  }
  assert.equal(counts.size, 12);
  const expected = N / 12;
  for (const [n, c] of counts) assert.ok(Math.abs(c - expected) / expected < 0.06, `ticket ${n}: ${c} vs ~${expected}`);
});

test('drawing and excluding never repeats, and exhausts every ticket exactly once', () => {
  const ranges = parseRanges('5-1');
  const ex = new Set();
  for (let i = 0; i < 5; i++) {
    const w = pickWinner(ranges, ex);
    assert.ok(!ex.has(w), `repeat: ${w}`);
    ex.add(w);
  }
  assert.equal(ex.size, 5);
  assert.throws(() => pickWinner(ranges, ex), /already been drawn/);
  assert.throws(() => pickWinner([]), /No ticket ranges/);
});

test('lock schedule: reels lock left to right with growing gaps; re-draws get shorter to a floor', () => {
  for (let k = 0; k < 200; k++) {
    const { locks, nearMissAt, total } = lockSchedule(6);
    assert.equal(locks.length, 6);
    const gaps = locks.slice(1).map((t, i) => t - locks[i]);
    assert.ok(gaps.every((g) => g > 0));
    assert.ok(gaps[4] > gaps[0]);
    assert.ok(nearMissAt < total && nearMissAt > locks[4]);
  }
  const scales = [0, 1, 2, 3, 4, 5, 10].map(redrawScale);
  assert.equal(scales[0], 1);
  for (let i = 1; i < scales.length; i++) assert.ok(scales[i] <= scales[i - 1]);
  assert.equal(redrawScale(50), 0.35);
  assert.ok(lockSchedule(6, 0.35).total < lockSchedule(6, 1).total * 0.45);
});
