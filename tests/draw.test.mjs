import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseRanges, parseList, pickWinner, countEligible, secureInt } from '../js/draw.js';
import { lockSchedule } from '../js/timing.js';

test('parseRanges handles mixed formats and merges overlaps', () => {
  assert.deepEqual(parseRanges('124001-124200, 123001 - 123250\n123240-123260; 999'), [
    { lo: 999, hi: 999 },
    { lo: 123001, hi: 123260 },
    { lo: 124001, hi: 124200 },
  ]);
  assert.deepEqual(parseRanges('10 to 5'), [{ lo: 5, hi: 10 }]);
  assert.deepEqual(parseRanges('junk, , abc'), []);
});

test('parseList extracts numbers', () => {
  assert.deepEqual([...parseList('123004 123117,\n124050')], [123004, 123117, 124050]);
});

test('secureInt stays in bounds', () => {
  for (let i = 0; i < 10000; i++) {
    const v = secureInt(7);
    assert.ok(v >= 0 && v < 7);
  }
});

test('winner is always inside a range and never excluded', () => {
  const ranges = parseRanges('100-109, 500-502');
  const excluded = parseList('101 105 501');
  for (let i = 0; i < 20000; i++) {
    const w = pickWinner(ranges, excluded);
    assert.ok(ranges.some((r) => w >= r.lo && w <= r.hi), `out of range: ${w}`);
    assert.ok(!excluded.has(w), `excluded picked: ${w}`);
  }
});

test('uniform across uneven ranges (each ticket, not each roll, gets equal odds)', () => {
  const ranges = parseRanges('1-10, 1001-1002'); // 12 tickets in two very uneven rolls
  const counts = new Map();
  const N = 120000;
  for (let i = 0; i < N; i++) {
    const w = pickWinner(ranges);
    counts.set(w, (counts.get(w) || 0) + 1);
  }
  assert.equal(counts.size, 12);
  const expected = N / 12;
  for (const [n, c] of counts) {
    assert.ok(Math.abs(c - expected) / expected < 0.06, `ticket ${n}: ${c} vs ~${expected}`);
  }
});

test('errors when nothing is eligible', () => {
  assert.throws(() => pickWinner([]), /No ticket ranges/);
  const r = parseRanges('1-2');
  assert.equal(countEligible(r, parseList('1 2 99')), 0);
  assert.throws(() => pickWinner(r, parseList('1 2')), /excluded/);
});

test('lock schedule: digits lock left to right with growing gaps', () => {
  for (let k = 0; k < 200; k++) {
    const { locks, nearMissAt, total } = lockSchedule(6);
    assert.equal(locks.length, 6);
    const gaps = locks.slice(1).map((t, i) => t - locks[i]);
    assert.ok(gaps.every((g) => g > 0));
    assert.ok(gaps[4] > gaps[0], 'final gap longer than first');
    assert.ok(nearMissAt < total && nearMissAt > locks[4]);
  }
});
