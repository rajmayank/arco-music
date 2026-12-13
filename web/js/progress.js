import { EXERCISES, INSTRUMENTS, getFingering, getSequence, noteName } from './music.js';
import { icon } from './icons.js';
import { changeDrill, slowestChange } from './transitions.js';

function duration(seconds) {
  const total = Math.round(seconds);
  if (!total && seconds > 0) return '&lt;1s';
  if (total < 60) return `${total}s`;
  const minutes = Math.floor(total / 60);
  if (minutes >= 60) return `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
  return `${minutes}m${total % 60 ? ' ' + (total % 60) + 's' : ''}`;
}

function weeklyActivity(sessions) {
  const today = new Date();
  const days = Array.from({ length: 7 }, (_, i) => {
    const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() + i - 6);
    const entries = sessions.filter((s) => new Date(s.date).toDateString() === date.toDateString());
    const seconds = entries.reduce((sum, s) => sum + s.elapsed, 0);
    return { date, seconds, label: i === 6 ? 'Today' : date.toLocaleDateString(undefined, { weekday: 'short' }) };
  });
  const max = Math.max(1, ...days.map((d) => d.seconds));
  const count = days.filter((d) => d.seconds > 0).length;
  const time = days.reduce((sum, d) => sum + d.seconds, 0);
  return `<section class="journal-week">
    <div class="journal-week-title"><h2>Last 7 days</h2>
      <span>${count ? `${duration(time)} across ${count} ${count === 1 ? 'day' : 'days'}` : 'No sessions this week'}</span>
    </div>
    <ol class="journal-week-days">${days
      .map(
        ({ label, date, seconds }) =>
          `<li title="${date.toLocaleDateString()} · ${duration(seconds)}">
        <span class="journal-bar" aria-hidden="true" style="height:${seconds ? Math.max(5, (seconds / max) * 66) : 2}px"></span>
        <b>${label}</b><span>${duration(seconds)}</span>
      </li>`,
      )
      .join('')}
    </ol>
  </section>`;
}

function recommendation(session) {
  const { instrument, exercise, hits, accuracy } = session;
  const item = EXERCISES.find((e) => e.id === exercise);
  if (!item || !hits) {
    return [
      'Open strings',
      'Start with a slow bow on each open string. Listen for one steady pitch before moving on.',
      'open-strings',
    ];
  }
  if (changeDrill(session.pair, instrument)) {
    return [
      item.title,
      'Bring your two notes back into the full phrase. Try to keep the same pace through the change.',
      exercise,
    ];
  }
  const change = slowestChange(session.results, instrument);
  if (change) {
    return [
      `${noteName(change.from)} to ${noteName(change.to)}`,
      `That change took ${change.seconds.toFixed(1)} seconds in ${item.title}. Alternate between the two notes, then try the whole phrase.`,
      item.id,
      null,
      [change.from, change.to],
    ];
  }
  const phrase = getSequence(exercise, instrument);
  if (exercise !== 'custom' && hits < phrase.length) {
    const midi = phrase[hits];
    const fingering = getFingering(midi, instrument);
    if (fingering) {
      const hint = fingering.finger
        ? `Find it on the ${fingering.stringName} string.`
        : `Play the open ${fingering.stringName} string.`;
      return [
        `Spend a minute on ${noteName(midi)}`,
        `This was the next note in ${item.title}. ${hint} Try matching it three times.`,
        'custom',
        midi,
      ];
    }
  }
  if (Number.isFinite(accuracy) && accuracy < 70 && exercise !== 'custom') {
    return [
      item.title,
      'Take another pass at a slower pace. Listen to the reference note, then try to match it with a relaxed bow.',
      exercise,
    ];
  }
  if (exercise === 'open-strings' || exercise === 'custom') {
    return [
      'D major scale',
      'Start on D and climb one note at a time. Aim for a steady sound as you change fingers.',
      'd-major',
    ];
  }
  if (item.type === 'scales') {
    return [
      'Ode to Joy',
      'Bring the notes into a melody. Lift your bow briefly between the two opening notes.',
      'ode-to-joy',
    ];
  }
  return [
    'String crossings',
    'Practice changing strings quietly. Keep your bow moving at an even speed.',
    'string-crossings',
  ];
}

function suggestion(session) {
  const [title, prompt, exercise, midi, pair] = recommendation(session);
  return `<section class="journal-next">
    <span class="journal-label">Try next</span>
    <h2>${title}</h2><p>${prompt}</p>
    <button class="secondary" data-exercise="${exercise}" ${pair ? `data-pair="${pair}"` : ''} ${midi ? `data-focus-midi="${midi}"` : ''}>Practice this ${icon('arrow')}</button>
  </section>`;
}

function historyRows(entries) {
  return entries
    .map((s) => {
      const date = new Date(s.date);
      const day = date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
      const time = date.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
      const exercise = EXERCISES.find((e) => e.id === s.exercise);
      const midi = s.exercise === 'custom' ? (s.customMidi ?? s.results?.[0]?.midi) : null;
      const focus = Number.isInteger(midi) && getFingering(midi, s.instrument) ? midi : null;
      const pair = changeDrill(s.pair, s.instrument)?.slice(0, 2);
      const title = pair
        ? pair.map(noteName).join(' to ')
        : (exercise?.title ?? 'Practice') + (focus ? ' · ' + noteName(focus) : '');
      return `<li class="journal-row">
      <div><strong>${title}</strong><small>${day} · ${time}</small></div>
      <span>${duration(s.elapsed)}<small>Time</small></span>
      <span>${s.hits}<small>Notes</small></span>
      <span>${Math.round(s.npm)}<small>Notes/min</small></span>
      <span>${Number.isFinite(s.accuracy) ? Math.round(s.accuracy) + '%' : 'N/A'}<small>On target</small></span>
      <button class="icon-button" data-exercise="${exercise?.id ?? 'open-strings'}" ${pair ? `data-pair="${pair}"` : ''} ${focus ? `data-focus-midi="${focus}"` : ''} aria-label="Practice ${title} again" title="Practice again">${icon('loop')}</button>
    </li>`;
    })
    .join('');
}

export function progressView({ history, settings }) {
  const name = INSTRUMENTS[settings.instrument].name;
  const sessions = history
    .filter((s) => s.instrument === settings.instrument && s.elapsed > 0 && Number.isFinite(Date.parse(s.date)))
    .reverse();
  const heading = `<div class="page-heading">
    <div><h1>Your progress</h1><p>${name} · Saved on this device</p></div>
    ${
      history.length
        ? `<div class="journal-actions">
      <button class="secondary" data-action="export" title="Export all sessions">${icon('download')} Export</button>
      <button class="icon-button" data-action="clear-history" title="Clear all practice history" aria-label="Clear all practice history">${icon('reset')}</button>
    </div>`
        : ''
    }
  </div>`;
  if (!sessions.length) {
    return `<section class="journal">${heading}
      <div class="journal-empty">
        <h2>Your first session</h2>
        <p>Try a minute of open strings. When you finish, you’ll see your notes, pitch accuracy and a suggestion for what to play next.</p>
        <button class="primary" data-exercise="open-strings">${icon('play')} Practice open strings</button>
      </div>
    </section>`;
  }
  const metrics = [
    ['Sessions', sessions.length],
    ['Practice time', duration(sessions.reduce((sum, s) => sum + s.elapsed, 0))],
    ['Notes played', sessions.reduce((sum, s) => sum + s.hits, 0).toLocaleString()],
    ['Best notes/min', Math.round(Math.max(...sessions.map((s) => s.npm)))],
  ];
  return `<section class="journal">${heading}
    <dl class="journal-totals">${metrics.map(([label, value]) => `<div><dt>${label}</dt><dd>${value}</dd></div>`).join('')}</dl>
    <div class="journal-insights">${weeklyActivity(sessions)}${suggestion(sessions[0])}</div>
    <section class="journal-log">
      <h2>Recent sessions</h2>
      <p>On target shows how much of your playing time matched the requested pitch. Pauses and silence are excluded.</p>
      <ol>${historyRows(sessions.slice(0, 5))}</ol>
      ${sessions.length > 5 ? `<details><summary>Earlier sessions (${sessions.length - 5})</summary><ol>${historyRows(sessions.slice(5))}</ol></details>` : ''}
    </section>
  </section>`;
}
