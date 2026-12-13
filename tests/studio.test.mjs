import test from 'node:test';
import assert from 'node:assert/strict';
import { describeTarget, practiceCue, sessionTip } from '../web/js/coach.js';
import { progressView } from '../web/js/progress.js';
import { exerciseList, notePicker } from '../web/js/screens.js';
import { INSTRUMENTS, getFingering } from '../web/js/music.js';

const settings = { instrument: 'violin' };
const cue = (target, midi, cents, options = {}) =>
  practiceCue({ ...settings, midi: target, note: { midi, cents }, tolerance: 25, ...options });

test('coaching distinguishes tuning an open string from adjusting finger position', () => {
  assert.match(cue(69, 69, 30), /sharp.*Tuner/);
  assert.match(cue(66, 66, 30), /scroll/);
  assert.match(cue(66, 66, -35), /bridge/);
  assert.match(cue(66, 66, 25, { holding: true }), /Hold steady/);
  assert.match(cue(66, 66, 2, { release: true }), /Lift your bow/);
  assert.match(cue(66, 78, -35), /octave high/);
  assert.match(cue(66, 65, 40, { details: true }), /higher.*60¢ low/);
  assert.match(describeTarget(66, 'violin').title, /Finger 2 on the D string/);
});

test('recap suggestions reflect repetition, incomplete phrases and hidden labels', () => {
  assert.match(sessionTip({ hits: 0 }, [55, 62]), /G3/);
  assert.match(sessionTip({ hits: 1 }, [55, 62]), /G3 to D4/);
  assert.match(sessionTip({ hits: 1 }, [69, 69]), /silence/);
  assert.doesNotMatch(sessionTip({ hits: 4 }, [55, 62], false), /hidden/);
});

test('one-note focus lists each playable pitch once, including the highest note', () => {
  for (const instrument of Object.keys(INSTRUMENTS)) {
    const markup = notePicker({ instrument, customMidi: INSTRUMENTS[instrument].strings[1].midi });
    const pitches = [...markup.matchAll(/data-pick="(\d+)"/g)].map((m) => Number(m[1]));
    const all = Array.from({ length: 128 }, (_, m) => m).filter((m) => getFingering(m, instrument));
    assert.deepEqual(pitches, all);
    assert.equal(markup.match(/aria-pressed="true"/g).length, 1);
    const scales = exerciseList({ instrument, filter: 'Scales' });
    assert.equal(scales.match(/data-exercise/g).length, 3);
    assert.doesNotMatch(scales, /open-strings/);
  }
});

const entry = {
  date: new Date().toISOString(),
  exercise: 'open-strings',
  instrument: 'violin',
  npm: 30,
  hits: 3,
  elapsed: 6,
  accuracy: 85,
  results: [
    { midi: 55, at: 1 },
    { midi: 62, at: 2 },
    { midi: 69, at: 5 },
  ],
};

test('journal suggests the longest transition and reopens a completed drill as a pair', () => {
  const history = [entry, { ...entry, instrument: 'cello', hits: 456 }];
  const journal = progressView({ history, settings });
  assert.match(journal, /data-pair="62,69"/);
  assert.doesNotMatch(journal, /456/);
  const drill = progressView({ history: [{ ...entry, pair: [62, 69] }], settings });
  assert.match(drill, /Practice D4 to A4 again/);
  assert.match(drill, /back into the full phrase/);
  assert.equal((drill.match(/data-pair=/g) || []).length, 1);
});

test('journal handles first visits, old summaries and unfinished one-note exercises', () => {
  assert.match(progressView({ history: [], settings }), /Your first session/);
  const legacy = progressView({ history: [{ ...entry, results: undefined }], settings });
  assert.match(legacy, /data-focus-midi="76"/);
  const custom = progressView({
    history: [{ ...entry, exercise: 'custom', hits: 0, customMidi: 70, results: [] }],
    settings,
  });
  assert.match(custom, /data-focus-midi="70"/);
  assert.doesNotMatch(custom, /undefined|NaN/);
});
