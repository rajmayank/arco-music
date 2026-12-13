import test from 'node:test';
import assert from 'node:assert/strict';
import { changeDrill, slowestChange } from '../web/js/transitions.js';

const hit = (midi, at) => ({ midi, at, cents: 0 });

test('a drill alternates two playable notes on the same instrument', () => {
  assert.deepEqual(changeDrill([55, 62], 'violin'), [55, 62, 55, 62, 55, 62, 55, 62]);
  for (const pair of [null, [], [55, 55], [55, 62, 69], [36, 43], [55, '62'], [55, NaN]]) {
    assert.equal(changeDrill(pair, 'violin'), null);
  }
});

test('uses real gaps between successive pitches, ignoring the first attack and repeated notes', () => {
  const hits = [hit(55, 8), hit(62, 9), hit(62, 15), hit(69, 17.5), hit(62, 19)];
  assert.deepEqual(slowestChange(hits, 'violin'), { from: 62, to: 69, seconds: 2.5 });
});

test('needs two distinct changes and at least one gap of 1.5 seconds', () => {
  assert.equal(slowestChange([hit(55, 1), hit(62, 4), hit(62, 7)], 'violin'), null);
  assert.equal(slowestChange([hit(55, 1), hit(62, 4), null, hit(55, 6), hit(62, 8)], 'violin'), null);
  assert.equal(slowestChange([hit(55, 1), hit(62, 2), hit(69, 3.49)], 'violin'), null);
  assert.deepEqual(slowestChange([hit(55, 1), hit(62, 2), hit(55, 3.5)], 'violin'), {
    from: 62,
    to: 55,
    seconds: 1.5,
  });
});

test('invalid, out-of-order or unplayable hits cannot create spurious recommendations', () => {
  for (const invalid of [
    null,
    hit(90, 6),
    hit(62.5, 6),
    hit(62, 0),
    hit(62, NaN),
    { midi: 69, at: 6, cents: Infinity },
  ]) {
    const hits = [hit(55, 1), hit(62, 3), invalid, hit(69, 12), hit(76, 13)];
    assert.deepEqual(slowestChange(hits, 'violin'), { from: 55, to: 62, seconds: 2 });
  }
  const low = [hit(36, 1), hit(43, 3), hit(50, 4)];
  assert.deepEqual(slowestChange(low, 'cello'), { from: 36, to: 43, seconds: 2 });
  assert.equal(slowestChange(low, 'violin'), null);
  assert.equal(slowestChange(low, 'unknown'), null);
  assert.equal(slowestChange(undefined, 'viola'), null);
});
