import { getFingering, INSTRUMENTS } from './music.js';

export function changeDrill(pair, instrument) {
  if (
    !Array.isArray(pair) ||
    pair.length !== 2 ||
    pair[0] === pair[1] ||
    !Object.hasOwn(INSTRUMENTS, instrument) ||
    !pair.every((n) => Number.isInteger(n) && getFingering(n, instrument))
  )
    return null;
  return [...pair, ...pair, ...pair, ...pair];
}

// Session timestamps measure active seconds, so pauses never count toward a change.
export function slowestChange(results, instrument) {
  if (!Array.isArray(results) || !Object.hasOwn(INSTRUMENTS, instrument)) return null;
  const changes = new Set();
  let slowest = null,
    previous = null,
    lastTime = -1;
  for (const hit of results) {
    if (
      !Number.isInteger(hit?.midi) ||
      !getFingering(hit.midi, instrument) ||
      !Number.isFinite(hit.at) ||
      hit.at < 0 ||
      hit.at <= lastTime ||
      (hit.cents !== undefined && !Number.isFinite(hit.cents))
    ) {
      // Never invent a transition across a missing or damaged record.
      previous = null;
      continue;
    }
    if (previous && previous.midi !== hit.midi) {
      const from = previous.midi,
        to = hit.midi;
      const seconds = hit.at - previous.at;
      changes.add(`${from}:${to}`);
      if (!slowest || seconds > slowest.seconds) slowest = { from, to, seconds };
    }
    previous = hit;
    lastTime = hit.at;
  }
  return changes.size >= 2 && slowest.seconds >= 1.5 ? slowest : null;
}
