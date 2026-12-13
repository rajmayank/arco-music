import { INSTRUMENTS, noteName } from './music.js';

// The Bravura outlines use one staff space = 14 units. Their origins sit on
// the G, middle C and F lines respectively. See assets/licenses/Bravura-OFL.txt.
const outlines = {
  treble: 'M21.1 -23.2C20.9 -23.9 21.1 -24 21.4 -24.3C22.3 -25.1 23.5 -26.3 24.5 -27.5C29.2 -32.6 32 -39.3 32 -45.6C32 -50.5 30.7 -55.3 28.4 -58.7C27.6 -59.9 26.1 -61.5 25.5 -61.5C24.7 -61.5 23 -60 21.8 -58.8C17.7 -54.2 16.4 -47.2 16.4 -41.4C16.4 -38.1 16.7 -34.5 17.1 -32.2C17.2 -31.5 17.3 -31.4 16.6 -30.9C13 -27.9 9.2 -24.5 6.3 -20.9C2.4 -16.1 0 -10.9 0 -4.9C0 4.9 6.7 14.1 20.4 14.1C21.7 14.1 23.1 14 24.2 13.8C24.9 13.7 25 13.6 25.1 14.3C25.8 18 26.6 22.9 26.6 25.5C26.6 33.8 21 34.8 17.7 34.8C14.7 34.8 13.2 33.9 13.2 33.2C13.2 32.8 13.7 32.6 15 32.3C16.7 31.8 18.8 30.2 18.8 27C18.8 23.9 16.8 21.3 13.4 21.3C9.6 21.3 7.4 24.2 7.4 27.7C7.4 31.4 9.6 36.8 18 36.8C21.8 36.8 29.1 35.2 29.1 25.6C29.1 22.5 28.1 17.1 27.4 13.7C27.3 13 27.4 13 28.2 12.7C33.8 10.5 37.6 5.7 37.6 -0.6C37.6 -7.8 32.3 -14.1 24.1 -14.1C22.6 -14.1 22.6 -14.1 22.5 -15.1ZM26.3 -52.8C28.2 -52.8 29.7 -51.3 29.7 -48.2C29.7 -44.4 27.8 -40.8 23.5 -36.4C22.6 -35.5 21.2 -34.2 19.9 -33.1C19.5 -32.8 19.3 -32.8 19.2 -33.5C19 -35 18.9 -36.9 18.9 -38.7C18.9 -47.4 22.9 -52.8 26.3 -52.8ZM20.2 -14.7C20.4 -13.6 20.4 -13.7 19.4 -13.3C14.4 -11.6 11.3 -7.2 11.3 -2.5C11.3 2.6 13.9 6.2 17.7 7.4C18.1 7.6 18.8 7.8 19.2 7.8C19.7 7.8 19.9 7.5 19.9 7.2C19.9 6.8 19.4 6.6 19 6.4C16.7 5.4 15 3 15 0.4C15 -2.7 17.2 -5.2 20.6 -6.1C21.5 -6.3 21.6 -6.3 21.7 -5.7L24.5 11C24.6 11.6 24.6 11.6 23.7 11.8C22.8 12 21.7 12.1 20.6 12.1C10.8 12.1 4.5 6.7 4.5 -1.1C4.5 -4.4 5 -8.8 9.7 -14.1C13 -17.9 15.6 -19.9 18.3 -22.1C18.8 -22.5 18.9 -22.5 19 -21.8ZM24.1 -5.8C24 -6.4 24 -6.6 24.7 -6.6C29.2 -6.2 33 -2.4 33 2.6C33 6.1 30.9 9 27.7 10.5C27 10.9 26.9 10.9 26.8 10.2Z',
  alto: 'M12.9 -27C12.9 -27.8 12.5 -28.2 11.7 -28.2L11.6 -28.2C10.9 -28.2 10.5 -27.8 10.5 -27L10.5 27C10.5 27.8 10.9 28.2 11.6 28.2L11.7 28.2C12.5 28.2 12.9 27.8 12.9 27L12.9 2.5C12.9 2 13.2 2.1 13.4 2.1C14.8 2.5 17.2 4 18.4 10.3C18.5 11.2 18.9 11.7 19.4 11.7C20 11.7 20.3 11.1 20.6 10.2C21.3 7.7 22.6 5 26.6 5C30.2 5 31.2 8.6 31.2 15.9C31.2 23.2 30 26.5 25.3 26.5C24.1 26.5 23 26.4 22.1 26.1C21.1 25.8 20.6 25.4 20.6 25C20.6 24.8 21.4 24.4 22.1 24.2C23.2 23.8 24.3 22.7 24.3 20.6C24.3 18.1 22.7 16.7 20.5 16.7C18.1 16.7 16.2 18.3 16.2 21.3C16.2 24.8 19.3 28.3 25.9 28.3C35.1 28.3 39.1 21.9 39.1 16.1C39.1 8.3 34.9 3 27.4 3C25.8 3 24.8 3.2 24 3.5C23.7 3.6 23.4 3.6 23.1 3.6C22.9 3.6 22.6 3.6 22.4 3.4C21.6 2.9 20.4 1.1 20.4 0C20.4 -1.1 21.6 -2.9 22.4 -3.4C22.6 -3.6 22.9 -3.6 23.1 -3.6C23.4 -3.6 23.7 -3.6 24 -3.5C24.8 -3.2 25.8 -3 27.4 -3C34.9 -3 39.1 -8.3 39.1 -16.1C39.1 -21.9 35.1 -28.3 25.9 -28.3C19.3 -28.3 16.2 -24.8 16.2 -21.3C16.2 -18.3 18.1 -16.7 20.5 -16.7C22.7 -16.7 24.3 -18.1 24.3 -20.6C24.3 -22.7 23.2 -23.8 22.1 -24.2C21.4 -24.4 20.6 -24.8 20.6 -25C20.6 -25.4 21.1 -25.8 22.1 -26.1C23 -26.4 24.1 -26.5 25.3 -26.5C30 -26.5 31.2 -23.2 31.2 -15.9C31.2 -8.6 30.2 -5 26.6 -5C22.6 -5 21.3 -7.7 20.6 -10.2C20.3 -11.1 20 -11.7 19.4 -11.7C18.9 -11.7 18.5 -11.2 18.4 -10.3C17.2 -4 14.8 -2.5 13.4 -2.1C13.2 -2.1 12.9 -2 12.9 -2.5ZM1.2 -28.2C0.4 -28.2 0 -27.8 0 -27L0 27C0 27.8 0.4 28.2 1.2 28.2L6 28.2C6.8 28.2 7.2 27.8 7.2 27L7.2 -27C7.2 -27.8 6.8 -28.2 6 -28.2Z',
  bass: 'M14.1 -14.7C4.4 -14.7 0 -7.6 0 -2.2C0 2.3 2.4 6.2 6.9 6.2C10.4 6.2 12.8 3.7 12.8 0.2C12.8 -3.4 10.2 -5.6 7.4 -5.6C5.9 -5.6 5.4 -5.2 4.6 -5.2C3.9 -5.2 3.8 -5.7 3.8 -6.2C3.8 -8.5 7.1 -12.5 12.8 -12.5C18.8 -12.5 21.3 -6.7 21.3 2.1C21.3 7.8 20.1 14.6 16.6 19.9C13.3 25.1 7.5 29.9 0.6 33.9C0.1 34.2 -0.3 34.4 -0.3 34.9C-0.3 35.2 -0.1 35.6 0.4 35.6C0.7 35.6 1.1 35.4 1.4 35.3C8.8 31.6 16 27.4 22 21C26.8 15.7 29.7 8.9 29.7 1.6C29.7 -8.2 23.8 -14.7 14.1 -14.7ZM35.2 -10.1C33.5 -10.1 32.1 -8.7 32.1 -7C32.1 -5.3 33.5 -3.9 35.2 -3.9C37 -3.9 38.3 -5.3 38.3 -7C38.3 -8.7 37 -10.1 35.2 -10.1ZM35.3 4C33.5 4 32.3 5.3 32.3 7C32.3 8.7 33.5 10 35.3 10C37 10 38.3 8.7 38.3 7C38.3 5.3 37 4 35.3 4Z',
  sharp: 'M13.3 -6.6C13.7 -6.8 13.9 -7.2 13.9 -7.6L13.9 -11.5C13.9 -11.8 13.8 -12 13.6 -12C13.4 -12 13.4 -12 13.3 -11.9C13.3 -11.9 12.2 -11.5 11.9 -11.4C11.5 -11.4 11.1 -11.7 11.1 -12.2L11.1 -19C11.1 -19.3 10.8 -19.6 10.3 -19.6C9.7 -19.6 9.4 -19.3 9.4 -19L9.4 -11.7C9.4 -11.1 9.2 -10.4 8.7 -10.1C8 -9.7 6.1 -8.9 5.2 -8.7C4.6 -8.7 4.5 -9.4 4.5 -9.8L4.5 -16.5C4.5 -16.9 4.1 -17.1 3.7 -17.1C3.1 -17.1 2.8 -16.9 2.8 -16.5L2.8 -9C2.8 -8.2 2.5 -7.6 2.1 -7.4C1.8 -7.3 0.7 -6.8 0.7 -6.8C0.3 -6.7 0 -6.3 0 -5.9L0 -2C0 -1.6 0.2 -1.5 0.4 -1.5C0.5 -1.5 0.6 -1.5 0.7 -1.5C0.7 -1.5 1.5 -1.8 1.9 -2.1C2 -2.1 2 -2.1 2.1 -2.1C2.5 -2.1 2.8 -1.6 2.8 -1.1L2.8 4.4C2.8 5 2.5 5.5 2.2 5.7C1.8 5.8 0.7 6.3 0.7 6.3C0.3 6.4 0 6.9 0 7.2L0 11.2C0 11.5 0.2 11.7 0.4 11.7C0.5 11.7 0.6 11.6 0.7 11.6C0.7 11.6 1.5 11.3 2 11.1C2 11.1 2.1 11.1 2.1 11.1C2.5 11.1 2.8 11.7 2.8 12L2.8 18.9C2.8 19.2 3.1 19.5 3.5 19.5C4.1 19.5 4.5 19.2 4.5 18.9L4.5 11.1C4.5 10.4 4.8 10 5 9.9L8.5 8.5C8.5 8.5 8.6 8.4 8.7 8.4C9.1 8.4 9.4 9.1 9.4 9.4L9.4 16.4C9.4 16.7 9.7 17 10.1 17C10.8 17 11.1 16.7 11.1 16.4L11.1 8.5C11.1 8 11.3 7.3 11.7 7.2C12.1 7 13.3 6.6 13.3 6.6C13.7 6.4 13.9 5.9 13.9 5.6L13.9 1.6C13.9 1.3 13.8 1.2 13.6 1.2C13.4 1.2 13.4 1.2 13.3 1.2L11.8 1.8C11.5 1.8 11.1 1.5 11.1 0.8L11.1 -4.4C11.1 -4.8 11.4 -5.9 11.8 -6ZM9.4 2.5C9.1 3.6 6.4 4.8 5.2 4.8C4.8 4.8 4.5 4.6 4.5 4.5C4.4 4.3 4.3 3 4.3 1.7C4.3 -0.1 4.4 -2 4.5 -2.5C4.6 -3.4 7.2 -4.6 8.6 -4.6C9 -4.6 9.3 -4.5 9.4 -4.3C9.5 -4 9.6 -2.6 9.6 -1.1C9.6 0.4 9.5 2 9.4 2.5Z',
  natural: 'M7.9 -10.1C7.8 -10.1 7.7 -10.1 7.7 -10.1C7.7 -10.1 4.1 -8.8 2.6 -8.8C2.3 -8.8 2.1 -8.8 2.1 -9.1L2.1 -18.4C2.1 -18.8 1.7 -19.1 1.4 -19.1L0.7 -19.1C0.3 -19.1 0 -18.8 0 -18.4L0 10.4C0 10.8 0.2 10.9 0.4 10.9C0.5 10.9 0.6 10.9 0.7 10.9C0.7 10.9 0.8 10.9 0.8 10.8C1.6 10.5 4.8 9.1 6.4 9.1C6.9 9.1 7.3 9.3 7.3 9.7L7.3 18.1C7.3 18.5 7.6 18.8 8 18.8L8.7 18.8C9.1 18.8 9.4 18.5 9.4 18.1L9.4 -10C9.4 -10.3 9.2 -10.5 9 -10.5C8.9 -10.5 8.8 -10.5 8.7 -10.4ZM2.1 -2.2C2.1 -3 5.5 -4.4 6.8 -4.4C7.2 -4.4 7.3 -4.4 7.3 -4.1L7.3 1.6C7.3 2.6 4.1 3.9 2.7 3.9C2.4 3.9 2.1 3.8 2.1 3.6Z',
};

const staff = {
  treble: { bottomMidi: 64, clefLine: 1 },
  alto:   { bottomMidi: 53, clefLine: 2 },
  bass:   { bottomMidi: 43, clefLine: 3 },
};

const ink = 'var(--score-ink, #332b26)';
const muted = 'var(--score-muted, #786859)';
const line = 'var(--score-line, #bab0a5)';
const accent = 'var(--score-accent, #b56425)';
const liveInk = 'var(--score-live, #506e82)';
const highlight = 'var(--score-highlight, #f7e8d5)';
const past = 'var(--score-done, #9f9080)';

const space = 14;
const top = 34;
const middle = top + space * 2;
const bottom = top + space * 4;
const scale = 1.2;

function diatonic(midi) {
  const octave = Math.floor(midi / 12) - 1;
  return octave * 7 + 'CDEFGAB'.indexOf(noteName(midi)[0]);
}

function ledgerLines(x, y, live = false) {
  const lines = [];
  for (let position = top - space; position >= y; position -= space) lines.push(position);
  for (let position = bottom + space; position <= y; position += space) lines.push(position);
  return lines.map(position => `<path ${live ? 'data-live-ledger' : 'data-ledger'} d="M${x - 14} ${position}h28" fill="none" stroke="currentColor" stroke-width="1.25"/>`).join('');
}

function accidental(symbol, x, y, live = false) {
  if (!symbol) return '';
  const sharp = symbol === '♯';
  return `<g transform="translate(${x - (sharp ? 28 : 24)} ${y})" fill="currentColor">
    <title ${live ? 'data-live-accidental' : ''}>${symbol}</title>
    <path d="${sharp ? outlines.sharp : outlines.natural}"/>
  </g>`;
}

function stem(x, y) {
  const direction = y > middle ? -1 : 1;
  return `<path d="M${x - direction * 7.6} ${y + direction * 2}V${y + direction * 49}" fill="none" stroke="currentColor" stroke-width="1.6"/>`;
}

function livePitch(targetMidi, x, note, yFor, tolerance) {
  const midi = note?.midi;
  if (!Number.isInteger(targetMidi) || !Number.isInteger(midi) || midi < 0 || midi > 127) return null;

  const cents = Number.isFinite(note.cents) ? Math.min(50, Math.max(-50, note.cents)) : 0;
  const delta = (midi - targetMidi) * 100 + cents;
  const match = midi === targetMidi && Math.abs(cents) <= tolerance;
  const direction = match ? 'match' : delta > 0 ? 'lower' : 'raise';
  const advice = match ? 'In tune with the target' : delta > 0 ? 'Lower your pitch' : 'Raise your pitch';
  const description = ` Playing ${noteName(midi)}, ${Math.abs(Math.round(delta))} cents ${delta >= 0 ? 'above' : 'below'} the target. ${advice}.`;

  // Keep ledger lines in their written position as the performance moves
  // continuously above and below a note. On a match, circle the target.
  const writtenY = yFor(midi);
  const y = match ? writtenY : writtenY - cents * .055;
  if (!match) x += 42;
  const natural = noteName(targetMidi).includes('♯') && diatonic(midi) === diatonic(targetMidi);
  const symbol = noteName(midi).includes('♯') ? '♯' : natural ? '♮' : '';
  const body = match
    ? `<ellipse data-live-head cx="${x}" cy="${y}" rx="12" ry="9.5" fill="none" transform="rotate(-26 ${x} ${y})" stroke="currentColor" stroke-width="2" opacity=".9"/>`
    : `<g opacity=".68">${ledgerLines(x, writtenY, true)}${stem(x, y)}${accidental(symbol, x, y, true)}</g>
      <ellipse data-live-head cx="${x}" cy="${y}" rx="9.5" ry="7" fill="currentColor" fill-opacity=".28" stroke="currentColor" stroke-opacity=".85" stroke-width="1.8" transform="rotate(-26 ${x} ${y})"/>
      <path data-live-direction transform="translate(${x + 21} ${y}) scale(1 ${delta > 0 ? 1 : -1})" d="M0 -9V9M-4 5L0 9L4 5" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>`;
  const svg = `<g data-live-note data-midi="${midi}" data-delta-cents="${delta.toFixed(1)}" data-direction="${direction}" color="${liveInk}" pointer-events="none" role="img" aria-label="${description.trim()}">${body}</g>`;
  return { writtenY, description, svg };
}

/**
 * Page the exercise in phrases. Note positions stay put while the player
 * moves through the page. On a short final page, retain the preceding notes.
 */
export function renderStaff({
  notes = [], activeIndex = 0, instrument = 'violin', completed = [], playedUntil = activeIndex,
  compact = false, medium = false, detectedNote = null, tolerance = 25, interactive = false,
} = {}) {
  const { clef } = INSTRUMENTS[instrument] || INSTRUMENTS.violin;
  const { bottomMidi, clefLine } = staff[clef];
  const yFor = midi => bottom - (diatonic(midi) - diatonic(bottomMidi)) * space / 2;
  const [viewWidth, count] = compact ? [460, 3] : medium ? [700, 5] : [1060, 8];
  const width = viewWidth / scale;
  const index = Math.max(0, Math.min(notes.length - 1, activeIndex));
  const start = Math.max(0, Math.min(Math.floor(index / count) * count, notes.length - count));
  const visible = notes.slice(start, start + count);

  const firstX = compact ? 97 : 112;
  const slot = (width - firstX - 80) / (count - 1);
  const xFor = i => Math.round(firstX + (i - start) * slot);
  const target = notes[index];
  const activeX = xFor(index);
  const live = livePitch(target, activeX, detectedNote, yFor, tolerance);

  // Expand only at a staff-line boundary. A few cents of movement should
  // never make the score jump or the note labels shift.
  const pitches = visible.map(yFor);
  if (live) pitches.push(live.writtenY);
  const extraTop = Math.max(0, Math.ceil((top - Math.min(...pitches)) / space)) * space;
  const extraBottom = Math.max(0, Math.ceil((Math.max(...pitches) - 125) / space)) * space;
  const height = 175 + extraTop + extraBottom;
  const labelY = 155 + extraBottom;
  const ribbon = visible.length ? `<rect x="${activeX - 32}" y="${3 - extraTop}" width="64" height="${height - 6}" rx="15" fill="${highlight}"/>
    <path d="M${activeX - 16} ${labelY + 9}h32" pathLength="1" fill="none" stroke="${accent}" stroke-width="2.5" stroke-linecap="round" style="stroke-dasharray:var(--score-hold, 0) 1;opacity:calc(var(--score-hold, 0) * 12)"/>` : '';

  const rules = Array.from({length: 5}, (_, j) => `M1 ${top + j * space}H${width - 1}`).join('');
  const groups = visible.map((midi, j) => {
    const i = start + j, x = xFor(i), y = yFor(midi);
    const active = i === index;
    const done = !active && (i < playedUntil || completed[i] === true || completed.includes(i));
    const color = active ? accent : done ? past : ink;
    const name = noteName(midi);
    const label = active ? accent : done ? past : muted;
    const control = interactive
      ? `data-score-index="${i}" data-score-midi="${midi}" role="button" tabindex="0" aria-label="Hear ${name}${active ? ', current target' : ''}" style="cursor:pointer"`
      : `aria-label="${name}"`;
    return `<g ${control} color="${color}" class="score-note${active ? ' is-active' : done ? ' is-done' : ''}">
      ${interactive ? `<title>Hear ${name}</title><rect class="score-hitbox" x="${x - 34}" y="${3 - extraTop}" width="68" height="${height - 6}" rx="15" fill="currentColor" fill-opacity="0"/>` : ''}
      ${ledgerLines(x, y)}
      ${name.includes('♯') ? accidental('♯', x, y) : ''}
      ${stem(x, y)}
      <ellipse ${active ? 'data-target-head' : ''} cx="${x}" cy="${y}" rx="9" ry="6.2" transform="rotate(-29 ${x} ${y})" fill="currentColor"/>
      <text x="${x}" y="${labelY}" text-anchor="middle" fill="${label}" font-size="${compact ? 17 : 15.5}" font-weight="${active ? 700 : 500}">${name}</text>
      ${done ? `<path d="M${x - 5} ${16 - extraTop}l3.5 3.5 7-8" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="none"/>` : ''}
    </g>`;
  }).join('');

  const description = `${clef} clef. ${visible.map(noteName).join(', ')}. Current note ${visible.length ? noteName(target) : 'none'}.${live?.description || ''}`;
  return `<svg class="staff-svg" viewBox="0 ${-extraTop * scale} ${viewWidth} ${height * scale}" role="${interactive ? 'group' : 'img'}" aria-label="${description}" xmlns="http://www.w3.org/2000/svg">
    <g transform="scale(${scale})">
      ${ribbon}
      <path d="${rules}" stroke="${line}" stroke-width=".9" fill="none"/>
      <path d="M${width - 1} ${top}V${bottom}" stroke="${ink}" stroke-width="1.25" opacity=".72"/>
      <path d="${outlines[clef]}" transform="translate(12 ${bottom - clefLine * space})" fill="${ink}"/>
      ${groups}
      ${live?.svg || '<g data-live-note aria-hidden="true"></g>'}
    </g>
  </svg>`;
}
