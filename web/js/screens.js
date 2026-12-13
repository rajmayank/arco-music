import { EXERCISES, INSTRUMENTS, getSequence, getFingering, noteName, midiToFrequency } from './music.js';
import { icon } from './icons.js';

export const lessons = {
  'open-strings': ['Foundations', 'Play each open string, then work your way back.'],
  'd-major': ['Scale', 'Climb from D to the next D and back down.'],
  'a-major': ['Scale', 'Listen for the bright sound of C♯, F♯ and G♯.'],
  'g-major': ['Scale', 'Take each step slowly and listen for F♯.'],
  'string-crossings': ['Technique', 'Move between two strings with a steady bow.'],
  'ode-to-joy': ['Melody', 'Give each repeated note a fresh start.'],
  twinkle: ['Melody', 'Listen for the leap between the first two pitches.'],
  custom: ['Focus', 'Choose a note and find it eight times in a row.'],
};

function contour(notes) {
  const low = Math.min(...notes);
  const span = Math.max(1, Math.max(...notes) - low);
  const positions = notes.map((n, i) => [4 + (i * 112) / (notes.length - 1), 28 - (21 * (n - low)) / span]);
  return `<svg class="contour" viewBox="0 0 120 36" aria-hidden="true">
    <path d="M${positions.map((p) => p.join(' ')).join(' L')}" stroke="currentColor" stroke-width="1" opacity=".46" fill="none"/>
    ${positions.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.35" fill="currentColor"/>`).join('')}
  </svg>`;
}

export function exerciseList({ instrument, exerciseId, customMidi, compact = false, filter = 'All' }) {
  return `<div class="exercise-list ${compact ? 'compact-list' : ''}">${EXERCISES.map((item) => {
    const [category, description] = lessons[item.id];
    const family = { Scale: 'Scales', Melody: 'Melodies' }[category] || 'Basics';
    if (filter !== 'All' && filter !== family) return '';
    const notes = getSequence(item.id, instrument, customMidi);
    return `<button class="piece" data-exercise="${item.id}" ${exerciseId === item.id ? 'aria-current="true"' : ''}>
      ${compact ? '' : contour(notes)}<span class="piece-copy"><strong>${item.title}</strong>
      <span>${compact ? category + ' · ' + notes.length + ' notes' : description}</span></span>
      ${compact ? '' : `<small>${notes.length} notes</small>`}${icon(exerciseId === item.id ? 'check' : 'arrow')}
    </button>`;
  }).join('')}</div>`;
}

export function libraryView(config) {
  return `<div class="page-heading"><div><h1>Exercises</h1><p>Choose a phrase to play on your ${config.instrument}.</p></div>
    <div class="tabs" aria-label="Filter exercises">${['All', 'Basics', 'Scales', 'Melodies']
      .map(
        (filter) =>
          `<button data-filter="${filter}" aria-pressed="${config.filter === filter}">${filter}</button>`,
      )
      .join('')}</div></div>
    ${exerciseList(config)}`;
}

export function notePicker({ instrument, customMidi }) {
  return `<p>Choose a pitch to practice. Tap it to hear a preview.</p>
    ${INSTRUMENTS[instrument].strings
      .map(
        ({ name, midi }) => `<fieldset class="note-row"><legend>${name} string</legend>
    ${Array.from({ length: instrument === 'cello' ? 7 : 8 }, (_, n) => midi + n)
      .filter((m) => getFingering(m, instrument).stringName === name)
      .map((m) => `<button data-pick="${m}" aria-pressed="${m === customMidi}">${noteName(m)}</button>`)
      .join('')}
    </fieldset>`,
      )
      .join('')}
    <div class="modal-footer"><button class="primary" data-action="choose-note">Practice <span id="chosen-midi">${noteName(customMidi)}</span> ${icon('arrow')}</button></div>`;
}

export function tunerView({ settings, selectedString, micBusy, running }) {
  const { name, strings } = INSTRUMENTS[settings.instrument];
  const selected = strings[selectedString];
  const ticks = Array.from({ length: 51 }, (_, i) => {
    const angle = (i - 25) * 2.4;
    return `<path d="M0 -193v${i % 5 ? 7 : 16}" transform="rotate(${angle})" stroke="currentColor" stroke-width="${i % 5 ? 1 : 1.6}"/>`;
  }).join('');
  return `<div class="page-heading"><div><h1>Tuner</h1><p>${name} · A4 = ${settings.a4} Hz</p></div>
    <button class="secondary" data-view="practice">Back to practice ${icon('arrow')}</button></div>
    <section class="card tuner">
      <div class="dial">
        <svg viewBox="0 0 420 144" aria-hidden="true">
          <g transform="translate(210 212)">
            <path d="M-174 -100A201 201 0 0 1 174 -100" stroke="var(--line)" fill="none" stroke-width="4"/>
            <path d="M-42 -197A201 201 0 0 1 42 -197" stroke="var(--accent)" fill="none" stroke-linecap="round" stroke-width="4"/>
            ${ticks}
            <g id="needle"><path d="M0 -207L-4 -149Q0 -145 4 -149Z" fill="var(--accent)"/></g>
          </g>
          <text x="24" y="139" text-anchor="middle">Flat</text><text x="396" y="139" text-anchor="middle">Sharp</text>
        </svg>
        <div class="tuner-reading"><div id="heard">${selected ? noteName(selected.midi) : '·'}</div>
        <div id="hertz">${selected ? 'Target ' + midiToFrequency(selected.midi, settings.a4).toFixed(1) + ' Hz' : 'Automatic'}</div></div>
      </div>
      <div id="tuning-cue" role="status"></div>
      <canvas class="waveform" aria-label="Input waveform"></canvas>
      <button class="primary" data-action="mic">${icon(running ? 'micOff' : 'mic')} ${micBusy ? 'Cancel connection' : running ? 'Disconnect microphone' : 'Enable microphone'}</button>
      <div class="strings"><button data-string="auto" aria-pressed="${!selected}">Auto</button>
      ${strings.map((s, i) => `<button data-string="${i}" aria-pressed="${i === selectedString}">${noteName(s.midi)} ${icon('volume')}</button>`).join('')}</div>
      <p>Choose a string to hear it and tune to that pitch. Auto follows any note.</p>
    </section>
    <div class="board" id="fingerboard"></div>`;
}

export function helpView() {
  return `<ol class="help">
    <li><strong>Hear the phrase</strong><p>Listen plays the exercise. Tap any written note or a letter on the fingerboard to hear it on its own.</p></li>
    <li><strong>Follow the amber note</strong><p>The marker shows where to put your finger. Zero means an open string. Press Start practice and allow microphone access. Your first clear note starts the clock.</p></li>
    <li><strong>Bring the two notes together</strong><p>Your pitch appears in blue on the same staff. Follow the arrow, then hold steady to advance. Lift your bow briefly before a repeated note.</p></li>
    <li><strong>Play at your own pace</strong><p>Choose One round for an untimed exercise. Arco listens for single pitches. Fingering is a suggestion, and rhythm and bow technique are up to you.</p></li>
  </ol><div class="modal-footer"><button class="secondary" data-action="close-modal">Close</button>
  <button class="primary" data-action="demo">${icon('play')} Try demo</button></div>`;
}
