import { getFingering, noteName } from './music.js';

const names = ['open', 'first', 'second', 'third', 'fourth'];

export function describeTarget(midi, instrument) {
  const position = getFingering(midi, instrument);
  if (!position) return { title: noteName(midi), hint: 'Listen to the note, then match it.' };
  const { stringName, finger } = position;
  if (!finger)
    return {
      title: 'Open ' + stringName + ' string',
      hint: 'Play the ' + stringName + ' string without pressing it.',
    };
  return {
    title: position.position + ' on the ' + stringName + ' string',
    hint: 'Place your ' + names[finger] + ' finger on the highlighted spot.',
  };
}

// Use the full interval for coaching. An in-tune note in the wrong octave
// still needs a clear direction, even when a chromatic tuner would read zero.
export function practiceCue({ midi, instrument, note, tolerance, release, holding, details }) {
  if (release) return 'Lift your bow briefly, then play ' + noteName(midi) + ' again.';
  if (!note) return describeTarget(midi, instrument).hint;
  const delta = (note.midi - midi) * 100 + note.cents;
  const direction = delta > 0 ? 'high' : 'low';
  const cents = Math.round(Math.abs(delta));
  const extra = details ? ' · ' + cents + '¢ ' + direction : '';
  if (Math.abs(delta) <= tolerance)
    return holding ? 'In tune. Hold steady…' : 'In tune with ' + noteName(midi) + '.';
  if (Math.abs(note.midi - midi) === 12) {
    return 'One octave ' + direction + '. Play ' + noteName(midi) + '.' + extra;
  }
  if (midi !== note.midi) {
    return (delta > 0 ? '↓ Play lower' : '↑ Play higher') + ' to reach ' + noteName(midi) + '.' + extra;
  }
  const finger = getFingering(midi, instrument)?.finger;
  if (finger === 0)
    return 'A little ' + (delta > 0 ? 'sharp' : 'flat') + '. Check the open string in Tuner.' + extra;
  return 'Move slightly toward the ' + (delta > 0 ? 'scroll.' : 'bridge.') + extra;
}

export function sessionTip(snap, sequence, namesVisible = true) {
  if (!snap.hits)
    return 'Try listening to ' + noteName(sequence[0]) + ' first. Match it slowly, then hold it steady.';
  const full = Math.floor(snap.hits / sequence.length);
  if (full) {
    const count = full === 1 ? 'one full round' : full + ' full rounds';
    return (
      'You played ' +
      count +
      (namesVisible
        ? '. Try the same phrase with the note names hidden.'
        : '. Play the phrase again, keeping each note as steady as the last.')
    );
  }
  const last = sequence[snap.hits - 1],
    next = sequence[snap.hits];
  if (last === next) return 'Leave a moment of silence before you play ' + noteName(next) + ' again.';
  return 'Next time, listen for the change from ' + noteName(last) + ' to ' + noteName(next) + '.';
}
