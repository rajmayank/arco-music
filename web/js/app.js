import { AudioEngine } from './audio.js';
import {
  INSTRUMENTS,
  EXERCISES,
  midiToFrequency,
  frequencyToNote,
  noteName,
  getFingering,
  getSequence,
} from './music.js';
import { renderStaff } from './visuals.js';
import { renderFingerboard, updateFingerboardPitch } from './fingerboard.js';
import { icon } from './icons.js';
import { practiceCue, describeTarget, sessionTip } from './coach.js';
import { PracticeSession } from './session.js';
import { initTheme, setTheme, getTheme, resolvedTheme } from './theme.js';
import { exerciseList, libraryView, notePicker, tunerView, helpView } from './screens.js';
import { progressView } from './progress.js';
import { changeDrill, slowestChange } from './transitions.js';

initTheme();
const esc = (value) =>
  String(value).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
const clamp = (x, min, max) => Math.max(min, Math.min(max, x));
const readLocal = (key, fallback) => {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
};
const stored = readLocal('arco.settings.v1', {});
const settings = {
  instrument: Object.hasOwn(INSTRUMENTS, stored.instrument) ? stored.instrument : 'violin',
  a4: Number.isFinite(stored.a4) ? clamp(stored.a4, 430, 450) : 440,
  tolerance: [15, 25, 40].includes(stored.tolerance) ? stored.tolerance : 25,
  holdMs: [250, 350, 600].includes(stored.holdMs) ? stored.holdMs : 350,
  threshold: Number.isFinite(stored.threshold) ? clamp(stored.threshold, 0.002, 0.04) : 0.006,
  duration: [0, 60, 120, 300].includes(stored.duration) ? stored.duration : 60,
  bpm: Number.isFinite(stored.bpm) ? clamp(stored.bpm, 30, 180) : 60,
  labels: stored.labels !== false,
  details: stored.details === true,
  beatEnabled: stored.beatEnabled === true,
  deviceId: typeof stored.deviceId === 'string' ? stored.deviceId : '',
};
let history = readLocal('arco.history.v1', []);
history = Array.isArray(history)
  ? history
      .filter(
        (s) =>
          s &&
          Number.isFinite(s.npm) &&
          Number.isFinite(s.hits) &&
          Number.isFinite(s.elapsed) &&
          typeof s.date === 'string',
      )
      .slice(-200)
  : [];
let storageWarning = false;
function persist() {
  try {
    localStorage.setItem('arco.settings.v1', JSON.stringify(settings));
    localStorage.setItem('arco.history.v1', JSON.stringify(history));
  } catch {
    if (!storageWarning) {
      toast('Browser storage is unavailable. Progress will last for this visit.');
      storageWarning = true;
    }
  }
}
const audio = new AudioEngine();
audio.setThreshold(settings.threshold);

const $ = (selector) => document.querySelector(selector);
const app = $('#app');
const measurementId = $('meta[name="arco-ga4"]')?.content;
let practiceStarted;
if (measurementId) {
  // Optional measurement must never block the practice studio or microphone.
  import('./analytics.js')
    .then(({ startAnalytics }) => { practiceStarted = startAnalytics(window, measurementId); })
    .catch(() => {});
}
const film = $('.film');
const player = film.querySelector('video');
const filmPlay = film.querySelector('.film-play');
const filmLink = film.querySelector('a');
const isFilmLink = () => location.hash === '#film' || location.hash === '#film-vertical';
const now = () => performance.now();
const instrument = () => INSTRUMENTS[settings.instrument];
const defaultNote = () => instrument().strings.find((string) => string.name === 'A').midi;
const isPlaying = () => session?.state === 'running';
const hasSession = () => isPlaying() || session?.state === 'paused';
const clock = (seconds) => {
  const s = Math.max(0, Math.ceil(seconds));
  return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
};
const label = (midi) => noteName(midi).replace(/(-?\d+)$/, '<sub>$1</sub>');
const setText = (selector, text) => {
  const el = $(selector);
  if (el && el.textContent !== String(text)) el.textContent = text;
};
const actionIcon = (action, symbol, title) =>
  `<button class="icon-button" data-action="${action}" title="${title}" aria-label="${title}">${icon(symbol)}</button>`;
const viewIds = ['practice', 'library', 'tuner', 'progress'];
const navigateHash = () => (viewIds.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'practice');
let view = navigateHash(),
  selectedString = null,
  filter = 'All';
let exerciseId = EXERCISES.some((e) => e.id === stored.exercise) ? stored.exercise : 'open-strings';
let customMidi =
  Number.isInteger(stored.customMidi) && getFingering(stored.customMidi, settings.instrument)
    ? stored.customMidi
    : defaultNote();
let pendingNote = customMidi;
let drill = null;
let guideOpen = stored.guideOpen !== false,
  namesVisible = stored.namesVisible !== false;
let session = null,
  armed = false,
  focusMode = false,
  micGeneration = 0,
  micBusy = false,
  error = '';
let lastNote = null,
  lastFrameAt = -Infinity,
  lastRms = 0,
  lastWaveform = null,
  lastHitAt = -Infinity;
let demo = false,
  demoTimer = null,
  demoOffset = 0,
  demoStage = null;
let previewIndex = null,
  previewTimer = null,
  auditionIndex = null,
  sounding = null,
  toneTicket = 0;
let modal = null,
  modalOrigin = null,
  toastTimer,
  saved = false;
let staffKey = '',
  boardKey = '',
  playedMidi = null,
  lastDraw = -Infinity;
let screenLock = null,
  requestingLock = false;
const config = () => ({ instrument: settings.instrument, customMidi, exerciseId, filter });
const original = () => EXERCISES.find((e) => e.id === exerciseId);
const exercise = () =>
  drill ? { title: drill.slice(0, 2).map(noteName).join(' to '), level: 'Two-note practice' } : original();
const sequence = () => drill ?? getSequence(exerciseId, settings.instrument, customMidi);
const position = () => auditionIndex ?? previewIndex ?? session?.index ?? 0;
const currentTarget = () => sequence()[position()];
const currentInput = () => demo || (audio.isRunning && !audio.isPlayingTone);
const detected = () => (currentInput() && now() - lastFrameAt < 400 && previewIndex === null ? lastNote : null);
const busy = () => hasSession() || armed || micBusy;
const untimed = () => demo || settings.duration === 0;
const durationLabel = () => (settings.duration ? settings.duration / 60 + ' min' : 'One round');

function remember() {
  Object.assign(settings, { exercise: exerciseId, customMidi, guideOpen, namesVisible });
  persist();
}
function toast(message) {
  const el = $('#toast');
  el.textContent = message;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 3200);
}

// Keep the score visible while both hands are occupied. Unsupported browsers
// and power-saving mode can decline the request without interrupting practice.
async function keepScoreAwake() {
  if (!navigator.wakeLock || requestingLock || screenLock || document.hidden || demo) return;
  requestingLock = true;
  try {
    const lock = await navigator.wakeLock.request('screen');
    if (!isPlaying() || demo || document.hidden) {
      await lock.release();
      return;
    }
    screenLock = lock;
    lock.addEventListener(
      'release',
      () => {
        if (screenLock === lock) screenLock = null;
      },
      { once: true },
    );
  } catch {
    /* Allow the device's usual screen timeout. */
  } finally {
    requestingLock = false;
  }
}

function header() {
  const dark = resolvedTheme() === 'dark';
  return `<header><div class="topbar">
    <a class="brand" href="#practice" data-view="practice" aria-label="Arco practice studio">
      <svg viewBox="8 10 48 48" aria-hidden="true"><path fill="currentColor" d="M17 20Q32 13 47 20L48 28C43 28 42 30 43 33S47 37 50 36L54 51H40L38 42C37 38 27 38 26 42L24 51H10L14 36C17 37 20 36 21 33S21 28 16 28L17 20Z"/></svg>arco</a>
    <nav aria-label="Main navigation">${[
      ['practice', 'Practice'],
      ['library', 'Exercises'],
      ['tuner', 'Tuner'],
      ['progress', 'Progress'],
    ]
      .map(
        ([id, text]) =>
          `<a href="#${id}" data-view="${id}" ${id === view ? 'aria-current="page"' : ''}>${icon(id === 'tuner' ? 'tune' : id)}${text}</a>`,
      )
      .join('')}</nav>
    <div class="tools">
      <button class="instrument" data-action="instrument" aria-label="Choose instrument, ${instrument().name}">${icon('violin')}${instrument().name}${icon('down')}</button>
      <span class="rule"></span>
      ${actionIcon('theme', dark ? 'sun' : 'moon', dark ? 'Switch to light mode' : 'Switch to dark mode')}
      ${actionIcon('settings', 'gear', 'Settings')}
    </div></div></header>`;
}
function microphone() {
  const state = micBusy ? 'Connecting…' : audio.isRunning ? 'Listening' : 'Mic off';
  return `<button class="mic-state ${audio.isRunning ? 'live' : ''}" data-action="mic"
    title="${audio.isRunning ? 'Disconnect microphone' : micBusy ? 'Cancel connection' : 'Connect microphone'}">
      ${audio.isRunning ? '<span class="mic-level" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span>' : icon('micOff')}${state}</button>`;
}
function renderError() {
  if (!error) return '';
  return `<section class="warning" role="alert">${icon('micOff')}<p>${esc(error)}</p><button class="link" data-action="mic">Retry</button>
  <button class="link" data-action="demo">Try demo</button>${actionIcon('dismiss-error', 'close', 'Dismiss')}</section>`;
}

function controls() {
  const running = isPlaying() || armed;
  const active = busy();
  const preview = previewIndex !== null;
  const buttonLabel = micBusy
    ? 'Connecting…'
    : running
      ? 'Pause'
      : session?.state === 'paused'
        ? 'Resume'
        : 'Start practice';
  return `<div class="transport">
    <div class="control-left">${
      active
        ? `<div class="run-metrics">
       <span>${icon('timer')}<b id="time"></b></span>
       <span><b id="hits">0</b> <span id="hits-unit">notes</span></span><span><b id="pace">0</b> / min</span>
       ${settings.details ? '<span class="streak"><b id="streak">0</b> streak</span>' : ''}</div>`
        : `<button class="plain" data-action="duration" aria-label="Session length, ${durationLabel()}">${icon('timer')}${durationLabel()}${icon('down')}</button>
      <i class="rule"></i><button data-action="beat" class="plain beat" aria-pressed="${settings.beatEnabled}" title="Metronome settings">${icon('metronome')}${settings.beatEnabled ? settings.bpm + ' bpm' : 'Metronome off'}</button>`
    }
    </div>
    <div class="transport-actions">
      ${
        active
          ? `<button class="secondary finish" data-action="stop">${icon('stop')}${hasSession() ? 'Finish' : 'Cancel'}</button>`
          : `<button class="secondary listen" data-action="listen" aria-pressed="${preview}">${icon(preview ? 'stop' : 'headphones')} ${preview ? 'Stop' : 'Listen'}</button>`
      }
      <button class="primary start" data-action="start" ${micBusy ? 'disabled' : ''}>${icon(running ? 'pause' : 'play')}${buttonLabel}</button>
    </div>
  </div>`;
}

function lessonHeader() {
  return `<div class="lesson-heading">
    <div class="landscape" aria-hidden="true"></div>
    <div class="lesson-copy">
      <div class="eyebrow">${exercise().level} <i></i> ${sequence().length} notes</div>
      <h1><button data-action="exercise" title="Change exercise" aria-haspopup="dialog">${exercise().title}${icon('down')}</button></h1>
      ${drill ? `<button class="link change-note" data-exercise="${exerciseId}">${icon('back')} Back to ${original().title}</button>` : ''}
      ${exerciseId === 'custom' ? `<button class="link change-note" data-action="pick">Change note ${icon('down')}</button>` : ''}
    </div>
  </div>`;
}

function practiceView() {
  if (session?.state === 'finished') return recap();
  return `<section class="practice${namesVisible ? '' : ' hide-names'}${demo ? ' demo' : ''}">
    ${lessonHeader()}
    ${demo ? demoControls() : ''}
    <section class="card sheet" aria-label="Practice score">
      <div class="cue-row">
        <div class="cue-target">
          <span class="target" id="target"></span>
          <button class="audition" aria-label="Hear target note" title="Hear note (H)" data-action="hear">${icon('volume')}</button>
          <div class="instructions"><strong id="target-title"></strong><p id="cue"></p></div>
        </div>
        <div class="score-tools">
          ${!busy() && !audio.isRunning && !error ? `<button class="link quick-demo" data-action="demo">${icon('play')} Try demo</button><span class="rule quick-demo"></span>` : ''}
          ${demo ? '<span class="demo-label">Demo</span>' : microphone()}
          <span class="rule"></span>
          ${actionIcon('focus', focusMode ? 'minimize' : 'focus', focusMode ? 'Exit focus mode' : 'Focus mode')}
        </div>
      </div>
      <div class="score-area"><div id="staff"></div></div>
      <div class="sheet-bottom">
        <div class="legend"><span><i></i>Target</span><span><i></i>Your sound <b id="heard"></b></span></div>
        <div class="note-index"><span id="note-count"></span>
          <button data-action="names" class="tiny" aria-pressed="${namesVisible}" title="Show or hide written note names">Note names <i class="switch"></i></button>
        </div>
      </div>
      <div class="progress-track" role="progressbar" aria-label="Session progress" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><i></i></div>
      ${controls()}
    </section>
    <section class="guide">
      <div class="guide-title">
        <button data-action="guide" aria-expanded="${guideOpen}" aria-controls="fingerboard">${icon(guideOpen ? 'down' : 'arrow')} Fingerboard</button>
        ${guideOpen ? `<span id="finger-hint"></span>` : ''}
      </div>
      <div id="fingerboard" class="board" ${guideOpen ? '' : 'hidden'}></div>
    </section>
    <div class="practice-links">
      <span class="key-hints"><kbd>Space</kbd> Start / pause <kbd>H</kbd> Hear note <kbd>F</kbd> Focus</span>
      ${busy() || error ? '' : `<button data-action="demo" class="link mobile-demo">${icon('play')} Try without a microphone</button>`}
      <button class="link" data-action="help">${icon('help')} How to practice</button>
    </div>
  </section>`;
}

function recap() {
  const snap = session.snapshot(now());
  const samples = sequence();
  const complete = snap.hits >= samples.length;
  const next = samples[snap.index];
  const change = demo || drill ? null : slowestChange(snap.results, settings.instrument);
  const tip = change
    ? `Your longest change was ${noteName(change.from)} to ${noteName(change.to)} (${change.seconds.toFixed(1)}s). Try just those two notes, then return to the phrase.`
    : sessionTip(snap, samples, namesVisible);
  const headline = snap.hits
    ? snap.hits + ' ' + (snap.hits === 1 ? 'note' : 'notes') + ' played'
    : 'A moment to listen';
  const metric = (title, value) => `<div><dt>${title}</dt><dd>${value}</dd></div>`;
  return `<section class="card recap">
    <div class="landscape" aria-hidden="true"></div>
    <div class="eyebrow">${demo ? 'Demo complete' : exercise().title + ' · ' + instrument().name}</div>
    <h1>${headline}</h1><p>${demo ? 'You’ve seen how Arco follows your pitch. Try the phrase with your instrument.' : tip}</p>
    <dl>${metric('Time', clock(snap.elapsed))}${metric('Notes / min', Math.round(snap.npm))}${metric('On target', snap.accuracy === null ? 'N/A' : Math.round(snap.accuracy) + '%')}${metric('Best streak', snap.bestStreak)}</dl>
    <div class="recap-actions"><button class="primary" data-action="new-session">${icon(demo ? 'mic' : 'loop')}${demo ? 'Try with microphone' : 'Play again'}</button>
    ${
      change
        ? `<button class="secondary" data-exercise="${exerciseId}" data-pair="${change.from},${change.to}">Practice ${noteName(change.from)} to ${noteName(change.to)}</button>`
        : drill && !demo
          ? `<button class="secondary" data-exercise="${exerciseId}">Back to ${original().title}</button>`
          : !complete && !demo && exerciseId !== 'custom'
            ? `<button class="secondary" data-exercise="custom" data-focus-midi="${next}">Focus on ${noteName(next)}</button>`
            : `<button class="secondary" data-view="library">Choose exercise</button>`
    }
    ${demo ? '<button class="link" data-action="demo">Repeat demo</button>' : '<button class="link" data-view="progress">View progress</button>'}</div>
    <small>${demo ? 'Demo sessions stay out of your history.' : storageWarning ? 'Saved for this visit only.' : 'Saved on this device.'}</small>
  </section>`;
}

function render(focus) {
  const screens = {
    practice: practiceView,
    library: () => libraryView(config()),
    tuner: () => tunerView({ settings, selectedString, micBusy, running: audio.isRunning }),
    progress: () => progressView({ history, settings }),
  };
  app.innerHTML = `<div class="shell ${focusMode ? 'focused' : ''}">${header()}
    <main>${renderError()}${screens[view]()}</main>
    <footer>
      <span>${icon('shield')} Audio stays on your device.</span>
      <button data-action="film" aria-haspopup="dialog">${icon('play')} Watch the film <span>0:36</span></button>
    </footer></div>
    <div id="modal-root"></div><div id="announcer" class="sr-only" role="status"></div>`;
  staffKey = boardKey = '';
  lastDraw = -Infinity;
  if (modal) renderModal();
  updateScreen();
  if (focus) $(focus)?.focus({ preventScroll: true });
}
function updateStaff(note) {
  const stage = $('#staff');
  if (!stage) return;
  const compact = stage.clientWidth < 490,
    medium = stage.clientWidth < 820;
  const key = [
    position(),
    auditionIndex,
    note?.midi,
    note ? Math.round(note.cents / 3) : '',
    compact,
    medium,
    settings.instrument,
    exerciseId,
    customMidi,
  ].join('/');
  if (key === staffKey || (note && now() - lastDraw < 52)) return;
  const selected = document.activeElement?.dataset.scoreIndex;
  const markup = renderStaff({
    notes: sequence(),
    activeIndex: position(),
    instrument: settings.instrument,
    compact,
    medium,
    interactive: true,
    detectedNote: note,
    tolerance: settings.tolerance,
    playedUntil: session?.index ?? 0,
  });
  // Retain note controls and keyboard focus while only the played pitch moves.
  const next = document.createElement('template');
  next.innerHTML = markup;
  const svg = next.content.firstElementChild;
  const old = stage.firstElementChild;
  if (
    old &&
    old.getAttribute('viewBox') === svg.getAttribute('viewBox') &&
    old.querySelector('.is-active')?.dataset.scoreIndex === String(position()) &&
    staffKey
  ) {
    old.querySelector('[data-live-note]').replaceWith(svg.querySelector('[data-live-note]'));
    old.setAttribute('aria-label', svg.getAttribute('aria-label'));
  } else {
    stage.replaceChildren(svg);
    if (selected) stage.querySelector('[data-score-index="' + selected + '"]')?.focus({ preventScroll: true });
  }
  staffKey = key;
  lastDraw = now();
}

function updateBoard(target, note) {
  const frame = $('#fingerboard');
  if (!frame || frame.hidden) return;
  const compact = frame.clientWidth < 550;
  const key = [target, settings.instrument, settings.labels, compact].join('-');
  if (key !== boardKey) {
    const selected = document.activeElement?.dataset.midi;
    frame.innerHTML = renderFingerboard({
      instrument: settings.instrument,
      targetMidi: target,
      detectedMidi: note?.midi,
      showLabels: settings.labels,
      compact,
    });
    if (selected) frame.querySelector('[data-midi="' + selected + '"]')?.focus({ preventScroll: true });
    boardKey = key;
  } else if (playedMidi !== note?.midi) {
    updateFingerboardPitch(frame.firstElementChild, note?.midi);
  }
  playedMidi = note?.midi;
}

function updateScreen() {
  if (view === 'tuner') return updateTuner();
  if (view !== 'practice' || !$('#staff')) return;
  const snap = session?.snapshot(now());
  if (snap?.finished) return finishSession(snap);
  const note = detected(),
    midi = currentTarget();
  const copy = describeTarget(midi, settings.instrument);
  const target = $('#target');
  if (target.dataset.midi !== String(midi)) {
    target.dataset.midi = midi;
    target.innerHTML = label(midi);
    setText('#target-title', copy.title);
  }
  const matching = note && midi === note.midi && Math.abs(note.cents) <= settings.tolerance;
  const justHit = now() - lastHitAt < 550;
  let cue = practiceCue({
    midi,
    instrument: settings.instrument,
    note,
    tolerance: settings.tolerance,
    holding: isPlaying(),
    release: snap?.releaseRequired,
    details: settings.details,
  });
  if (previewIndex !== null) cue = 'Listening to the phrase…';
  else if (sounding !== null && !demo) cue = 'Playing ' + noteName(sounding) + '…';
  else if (armed) cue = untimed() ? 'Play when ready. Take your time.' : 'Your first note starts the clock.';
  else if (snap?.state === 'paused') cue = 'Paused. Resume when you’re ready.';
  else if (micBusy) cue = 'Allow microphone access to begin.';
  else if (!snap?.releaseRequired && justHit && !matching) cue = 'Got it! Next, ' + noteName(midi) + '.';
  else if (!note && lastRms > settings.threshold && audio.isRunning && !snap?.releaseRequired)
    cue = 'Play one clear note at a time.';
  setText('#cue', cue);
  $('.mic-level')?.style.setProperty('--level', Math.min(1, Math.sqrt(lastRms * 9)));
  setText(
    '#heard',
    note ? noteName(note.midi) + (settings.details ? ' · ' + note.frequency.toFixed(1) + ' Hz' : '') : '',
  );
  setText('#note-count', position() + 1 + ' / ' + sequence().length);
  $('.sheet').classList.toggle('matching', Boolean(matching || justHit));
  $('.sheet').classList.toggle('previewing', previewIndex !== null);
  $('.audition').classList.toggle('sounding', sounding === midi);
  $('#staff').style.setProperty('--score-hold', snap?.holdProgress ?? 0);
  if (busy()) {
    setText(
      '#time',
      untimed() ? clock(Math.floor(snap?.elapsed ?? 0)) : clock(snap?.remaining ?? settings.duration),
    );
    const hits = snap?.hits ?? 0;
    setText('#hits', untimed() ? hits + '/' + sequence().length : hits);
    setText('#hits-unit', !untimed() && hits === 1 ? 'note' : 'notes');
    setText('#pace', Math.round(snap?.npm ?? 0));
    setText('#streak', snap?.streak ?? 0);
  }
  if (snap) {
    const bar = $('.progress-track');
    bar.firstElementChild.style.width = snap.progress * 100 + '%';
    bar.setAttribute('aria-valuenow', Math.round(snap.progress * 100));
  }
  updateStaff(note);
  const reference = !demo && sounding !== null && !modal ? sounding : midi;
  const finger = getFingering(reference, settings.instrument);
  setText(
    '#finger-hint',
    finger.finger
      ? finger.position + ' · ' + finger.stringName + ' string'
      : settings.labels
        ? '0 = open string'
        : 'Open ' + finger.stringName + ' string',
  );
  updateBoard(reference, note);
}
function updateTuner() {
  const note = detected(),
    locked = instrument().strings[selectedString];
  const target = locked?.midi ?? note?.midi ?? defaultNote();
  const reference = midiToFrequency(target, settings.a4);
  const cents = note ? (note.midi - target) * 100 + note.cents : 0;
  let message = audio.isRunning ? 'Play one steady note.' : 'Enable your microphone or listen to a string.';
  if (note)
    message =
      (Math.abs(cents) <= 10 ? 'In tune' : cents < 0 ? 'Raise the pitch' : 'Lower the pitch') +
      ' · ' +
      (cents > 0.5 ? '+' : '') +
      Math.round(cents) +
      '¢';
  if (sounding !== null) message = 'Playing the ' + noteName(sounding) + ' reference.';
  setText('#tuning-cue', message);
  setText('#heard', note ? noteName(note.midi) : locked ? noteName(target) : '·');
  setText(
    '#hertz',
    note ? note.frequency.toFixed(1) + ' Hz' : locked ? 'Target ' + reference.toFixed(1) + ' Hz' : 'Automatic',
  );
  const needle = $('#needle');
  needle.style.transform = 'rotate(' + clamp(cents * 1.2, -60, 60) + 'deg)';
  needle.style.opacity = note ? '1' : '.35';
  const canvas = $('.waveform');
  const ctx = canvas.getContext('2d');
  const width = canvas.width,
    height = canvas.height;
  ctx.clearRect(0, 0, width, height);
  ctx.strokeStyle = getComputedStyle(canvas).color;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  for (let i = 0; i < 128; i++) {
    const amplitude = lastWaveform && audio.isRunning && now() - lastFrameAt < 400 ? lastWaveform[i] : 0;
    ctx.lineTo((i * width) / 127, height / 2 + clamp(amplitude * 3, -1, 1) * height * 0.46);
  }
  ctx.stroke();
  updateBoard(sounding ?? target, note);
}

function clearPitch() {
  lastNote = null;
  lastFrameAt = -Infinity;
  lastRms = 0;
  lastWaveform = null;
  lastHitAt = -Infinity;
}
function cancelPlayback() {
  clearTimeout(previewTimer);
  previewIndex = null;
  auditionIndex = null;
  sounding = null;
  toneTicket++;
  audio.stopTone();
}
async function sound(midi, seconds = 1.25) {
  const ticket = ++toneTicket;
  sounding = midi;
  try {
    await audio.playTone(midiToFrequency(midi, settings.a4), seconds);
    if (ticket !== toneTicket) return;
    setTimeout(
      () => {
        if (ticket === toneTicket) {
          sounding = null;
          auditionIndex = null;
          updateScreen();
        }
      },
      seconds * 1000 + 20,
    );
  } catch {
    if (ticket !== toneTicket) return;
    sounding = null;
    auditionIndex = null;
    toast('Couldn’t play audio. Check your browser’s sound settings.');
    if (previewIndex !== null) {
      cancelPlayback();
      render();
    }
  }
}
function hearNote(midi = currentTarget(), index = null) {
  if (isPlaying() || armed || previewIndex !== null) {
    pause();
    render();
  }
  clearPitch();
  auditionIndex = index;
  sound(midi);
  updateScreen();
}
function listen() {
  const stopping = previewIndex !== null;
  cancelPlayback();
  clearPitch();
  if (stopping) {
    render();
    return;
  }
  const phrase = sequence();
  const interval = 60000 / settings.bpm;
  previewIndex = 0;
  render('[data-action="listen"]');
  function playNext() {
    if (previewIndex === null) return;
    if (previewIndex >= phrase.length) {
      cancelPlayback();
      render('[data-action="listen"]');
      return;
    }
    sound(phrase[previewIndex], interval * 0.00089);
    updateScreen();
    previewTimer = setTimeout(() => {
      previewIndex++;
      playNext();
    }, interval);
  }
  playNext();
}

let devices = [];
function microphoneError(err) {
  const messages = {
    NotAllowedError:
      'Microphone access was blocked. Allow microphone access in your browser’s site settings, then try again.',
    PermissionDeniedError: 'Microphone access was blocked. Allow it in your browser’s site settings and retry.',
    NotFoundError: 'No microphone was found. Connect one, then try again.',
    DevicesNotFoundError: 'No microphone was found. Connect one, then try again.',
    NotReadableError:
      'The microphone is busy or unavailable. Check your system microphone permission and close other apps using it.',
    OverconstrainedError: 'That microphone is unavailable. Select the default input in Settings.',
    SecurityError: 'Microphone access needs HTTPS or localhost. Open the app on a secure address.',
  };
  return (
    messages[err?.name] ||
    err?.message ||
    'Could not start the microphone. Check your input device and browser permission.'
  );
}
function disconnectMic() {
  micGeneration++;
  micBusy = false;
  audio.stop();
  clearPitch();
}
async function connectMic() {
  if (audio.isRunning) return true;
  if (micBusy) return false;
  cancelPlayback();
  clearPitch();
  const generation = ++micGeneration;
  micBusy = true;
  error = '';
  render();
  try {
    await audio.start({
      deviceId: settings.deviceId || undefined,
      onFrame: processFrame,
      onError: (err) => {
        if (generation !== micGeneration) return;
        pause();
        disconnectMic();
        error = microphoneError(err);
        render();
      },
    });
    if (generation !== micGeneration) return false;
    audio
      .listDevices()
      .then((list) => {
        if (generation === micGeneration) devices = list;
      })
      .catch(() => {});
    return audio.isRunning;
  } catch (err) {
    if (generation === micGeneration) error = microphoneError(err);
    return false;
  } finally {
    if (generation === micGeneration) {
      micBusy = false;
      render();
    }
  }
}
function begin() {
  const oneRound = untimed();
  session = new PracticeSession({
    sequence: sequence(),
    duration: oneRound ? null : settings.duration,
    repeat: !oneRound,
    tolerance: settings.tolerance,
    holdMs: settings.holdMs,
  });
  session.start(now());
  keepScoreAwake();
  saved = false;
  armed = false;
}
function beat() {
  if (settings.beatEnabled && !demo)
    audio.startMetronome(settings.bpm).catch(() => toast('Metronome unavailable.'));
}
function processFrame(frame) {
  lastFrameAt = now();
  lastRms = frame.rms || 0;
  lastWaveform = frame.waveform;
  lastNote =
    frame.frequency && frame.confidence >= 0.75 && currentInput()
      ? frequencyToNote(frame.frequency, settings.a4)
      : null;
  if (armed && lastNote && !modal && !document.hidden) {
    begin();
    if (!demo) practiceStarted?.(settings.instrument);
    beat();
    render();
  }
  if (isPlaying()) {
    const snap = session.update(lastNote || {}, lastFrameAt);
    if (snap.hit) {
      lastHitAt = now();
      setText('#announcer', 'Good note. Next, ' + noteName(snap.targetMidi) + '.');
      if (demo) demoStage = { started: now(), index: snap.hits };
    }
    if (snap.finished) {
      finishSession(snap);
      return;
    }
  }
  updateScreen();
}

function pause() {
  armed = false;
  screenLock?.release().catch(() => {});
  screenLock = null;
  if (isPlaying()) {
    const snap = session.pause(now());
    if (snap.finished) recordSession(snap);
  }
  audio.stopMetronome();
  cancelPlayback();
  clearInterval(demoTimer);
  demoTimer = null;
  clearPitch();
}
async function startPractice() {
  if (micBusy) return;
  if (isPlaying() || armed) {
    pause();
    render();
    return;
  }
  cancelPlayback();
  if (!demo && !(await connectMic())) return;
  if (view !== 'practice' || modal || document.hidden) return;
  clearPitch();
  if (session?.state === 'paused') {
    session.resume(now());
    keepScoreAwake();
    if (demo) runDemo();
    else beat();
  } else {
    armed = true;
  }
  render();
}

function recordSession(snap) {
  focusMode = false;
  if (!saved && !demo && snap.elapsed > 0) {
    saved = true;
    history.push({
      date: new Date().toISOString(),
      instrument: settings.instrument,
      exercise: exerciseId,
      customMidi: exerciseId === 'custom' ? customMidi : undefined,
      pair: drill?.slice(0, 2),
      elapsed: snap.elapsed,
      hits: snap.hits,
      npm: snap.npm,
      accuracy: snap.accuracy,
      bestStreak: snap.bestStreak,
      a4: settings.a4,
      tolerance: settings.tolerance,
      holdMs: settings.holdMs,
      results: snap.results,
    });
    history = history.slice(-200);
    remember();
  }
  if (!demo) disconnectMic();
}
function finishSession(snap) {
  pause();
  recordSession(snap);
  render();
  if (view === 'practice') window.scrollTo({ top: 0, behavior: 'instant' });
}
function stopPractice() {
  if (hasSession()) {
    finishSession(session.stop(now()));
    return;
  }
  pause();
  disconnectMic();
  render();
}
function resetPractice() {
  pause();
  session = null;
  demo = false;
  demoOffset = 0;
  error = '';
  saved = false;
}
function demoControls() {
  const options = [
    [0, 'Follow the notes'],
    [12, 'An octave high'],
    [-12, 'An octave low'],
    [1, 'A semitone high'],
    [-1, 'A semitone low'],
    [0.45, 'Slightly sharp'],
    [-0.45, 'Slightly flat'],
  ];
  return `<div class="demo-bar"><span>${icon('waveform')} Simulated pitch</span>
    <select id="demo-pitch" aria-label="Simulated pitch">${options
      .map(([step, name]) => `<option value="${step}" ${demoOffset === step ? 'selected' : ''}>${name}</option>`)
      .join('')}</select>
    <button class="link" data-action="exit-demo">Exit demo ${icon('close')}</button></div>`;
}
function startDemo() {
  if (modal) closeModal();
  if (hasSession()) stopPractice();
  resetPractice();
  disconnectMic();
  demo = true;
  view = 'practice';
  if (navigateHash() !== view) window.history.pushState(null, '', '#practice');
  begin();
  render();
  window.scrollTo({ top: 0, behavior: 'instant' });
  runDemo();
}
function runDemo() {
  clearInterval(demoTimer);
  demoStage = { started: now() - 300, index: session.totalHits };
  function tick() {
    if (!demo || !isPlaying()) return;
    const elapsed = now() - demoStage.started;
    // The first pitch drifts into tune so the player can see the correction.
    const offset = demoOffset || (demoStage.index === 0 && elapsed < 1650 ? 1 : 0);
    const midi = currentTarget() + offset;
    const playing = elapsed > 500;
    if (playing && (demoStage.midi !== midi || elapsed - demoStage.lastSound > 1900)) {
      demoStage.midi = midi;
      demoStage.lastSound = elapsed;
      sound(midi, offset ? 1.25 : 0.65);
    }
    processFrame({
      frequency: playing ? midiToFrequency(midi, settings.a4) : null,
      confidence: 1,
      rms: playing ? 0.08 : 0,
    });
  }
  demoTimer = setInterval(tick, 35);
  tick();
}

function navigate(next, updateURL = true) {
  if (!viewIds.includes(next)) return;
  if (modal) closeModal();
  if (next === 'practice' && session?.state === 'finished') resetPractice();
  if (next !== view) {
    pause();
    if (demo || session?.state === 'finished') resetPractice();
    if (next === 'progress' || next === 'library' || micBusy) disconnectMic();
    focusMode = false;
  }
  view = next;
  error = '';
  if (updateURL && next !== navigateHash()) window.history.pushState(null, '', '#' + next);
  render();
  window.scrollTo({ top: 0, behavior: 'instant' });
}
function chooseExercise(id, midi, pair) {
  if (id === 'custom' && !Number.isInteger(midi)) {
    showModal('pick');
    return;
  }
  if (hasSession()) stopPractice();
  resetPractice();
  drill = changeDrill(pair, settings.instrument);
  exerciseId = id;
  if (Number.isInteger(midi) && getFingering(midi, settings.instrument)) customMidi = midi;
  remember();
  navigate('practice');
}

function settingsForm() {
  const options = (items, current) =>
    items
      .map(([value, label]) => `<option value="${value}" ${current === value ? 'selected' : ''}>${label}</option>`)
      .join('');
  const row = (id, label, help, control) =>
    `<div class="form-row"><div><label for="setting-${id}">${label}</label><p>${help}</p></div>${control}</div>`;
  const select = (id, items, current) => `<select id="setting-${id}">${options(items, current)}</select>`;
  const toggle = (id, checked) =>
    `<input class="setting-toggle" id="setting-${id}" type="checkbox" ${checked ? 'checked' : ''}>`;
  return `<p class="settings-intro">Choose what feels comfortable. You can change it any time.</p>
    <section class="settings-section"><h3>Your practice</h3>
      ${row(
        'instrument',
        'Instrument',
        'Choose the instrument you’re playing.',
        select(
          'instrument',
          Object.entries(INSTRUMENTS).map(([id, i]) => [id, i.name]),
          settings.instrument,
        ),
      )}
      ${row(
        'duration',
        'Session length',
        'A short session is a good place to start.',
        select(
          'duration',
          [
            [0, 'One round'],
            [60, '1 minute'],
            [120, '2 minutes'],
            [300, '5 minutes'],
          ],
          settings.duration,
        ),
      )}
      ${row(
        'theme',
        'Appearance',
        'Use a light, dark, or device-matched theme.',
        select(
          'theme',
          [
            ['system', 'Use device setting'],
            ['light', 'Light'],
            ['dark', 'Dark'],
          ],
          getTheme(),
        ),
      )}
      ${row('labels', 'Finger labels', 'Show suggested finger positions on the guide.', toggle('labels', settings.labels))}
    </section>
    <section class="settings-section"><h3>A steady beat</h3>
      ${row('metronome', 'Metronome', 'Play a gentle click during practice. Headphones help.', toggle('metronome', settings.beatEnabled))}
      ${row('bpm', 'Tempo', 'Beats per minute. Try 60 to begin.', `<input id="setting-bpm" type="number" min="30" max="180" value="${settings.bpm}">`)}
    </section>
    <details class="settings-advanced"><summary>Fine-tune listening <span>Optional</span></summary>
      ${row(
        'tolerance',
        'How close is close enough?',
        'A relaxed range gives you more room while learning.',
        select(
          'tolerance',
          [
            [40, 'Relaxed · ±40¢'],
            [25, 'Balanced · ±25¢'],
            [15, 'Precise · ±15¢'],
          ],
          settings.tolerance,
        ),
      )}
      ${row(
        'hold',
        'How long to hold a note',
        'Keep the pitch steady for this long to move on.',
        select(
          'hold',
          [
            [250, 'Quick · 0.25s'],
            [350, 'Normal · 0.35s'],
            [600, 'Steady · 0.6s'],
          ],
          settings.holdMs,
        ),
      )}
      ${row('threshold', 'Ignore background noise', 'Raise this if room noise registers as notes. Lower it for a quiet microphone.', `<input id="setting-threshold" type="range" min="2" max="40" step="1" value="${Math.round(settings.threshold * 1000)}">`)}
      ${row('a4', 'Reference pitch (Hz)', 'Standard tuning is A4 = 440 Hz.', `<input id="setting-a4" type="number" min="430" max="450" step="1" value="${settings.a4}">`)}
      ${row(
        'device',
        'Microphone input',
        'Connect the microphone to see available inputs.',
        `<select id="setting-device"><option value="">System default</option>${devices
          .filter((d) => d.kind === 'audioinput' && d.deviceId !== 'default')
          .map(
            (d, i) =>
              `<option value="${esc(d.deviceId)}" ${settings.deviceId === d.deviceId ? 'selected' : ''}>${esc(d.label || `Microphone ${i + 1}`)}</option>`,
          )
          .join(
            '',
          )}${settings.deviceId && !devices.some((d) => d.deviceId === settings.deviceId) ? `<option value="${esc(settings.deviceId)}" selected>Saved microphone</option>` : ''}</select>`,
      )}
      ${row('details', 'Detailed feedback', 'Show frequency, pitch difference in cents, and your streak.', toggle('details', settings.details))}
    </details>
    <p class="settings-footnote">Changing instrument, session length, or note matching starts a new session. Completed practice stays saved.</p><div class="modal-footer"><button class="primary" data-action="save-settings">Save settings ${icon('check')}</button></div>`;
}

function resetFilm() {
  player.pause();
  player.controls = false;
  player.removeAttribute('src');
  player.removeAttribute('poster');
  player.load();
}

function openFilm(fromFooter = false) {
  if (modal) closeModal();
  if (film.open) resetFilm();
  pause();
  disconnectMic();
  render();
  const vertical = fromFooter ? matchMedia('(orientation: portrait)').matches : location.hash === '#film-vertical';
  const path = vertical ? './assets/film/first-light-vertical' : './assets/film/first-light';
  film.classList.toggle('vertical', vertical);
  film.querySelector('p').hidden = true;
  filmLink.href = path + '.mp4';
  player.poster = path + '.jpg';
  filmPlay.hidden = false;
  if (!film.open) film.showModal();
  if (fromFooter) playFilm();
  else filmPlay.focus({ preventScroll: true });
}

function playFilm() {
  if (!player.hasAttribute('src')) player.src = filmLink.href;
  player.controls = true;
  filmPlay.hidden = true;
  player.focus();
  player.play().catch(() => {
    if (film.open && !player.error && player.paused) {
      player.controls = false;
      filmPlay.hidden = false;
      filmPlay.focus();
    }
  });
}

filmPlay.addEventListener('click', playFilm);
player.addEventListener('error', () => {
  if (!film.open) return;
  filmPlay.hidden = true;
  film.querySelector('p').hidden = false;
});
film.addEventListener('click', (event) => {
  if (event.target === film || event.target.closest('.icon-button')) film.close();
});
film.addEventListener('close', () => {
  resetFilm();
  const linked = isFilmLink();
  if (linked) window.history.replaceState(null, '', '#' + view);
  $(linked ? '[data-action=start]' : '[data-action=film]')?.focus({ preventScroll: true });
});

function showModal(type) {
  const refresh = micBusy || armed || isPlaying() || previewIndex !== null;
  if (micBusy) disconnectMic();
  if (!modal) modalOrigin = document.activeElement;
  if (type === 'pick') pendingNote = customMidi;
  pause();
  modal = type;
  if (refresh) render();
  else {
    updateScreen();
    renderModal();
  }
}
function closeModal() {
  if (!modal) return;
  const old = modal;
  modal = null;
  document.body.classList.remove('with-modal');
  $('#modal-root').replaceChildren();
  $('.shell').inert = false;
  if (old === 'pick') {
    cancelPlayback();
    updateScreen();
  }
  if (modalOrigin?.isConnected) modalOrigin.focus({ preventScroll: true });
  else ($('[data-action=start]') ?? $('[data-action=settings]'))?.focus({ preventScroll: true });
}
function choices(action, items, current) {
  return `<div class="choices">${items
    .map(
      ([id, title, detail]) => `<button data-${action}="${id}" aria-pressed="${id === current}">
    <span><strong>${title}</strong><small>${detail}</small></span>${icon(id === current ? 'check' : 'arrow')}</button>`,
    )
    .join('')}</div>`;
}
function renderModal() {
  const root = $('#modal-root');
  document.body.classList.add('with-modal');
  $('.shell').inert = true;
  const dialogs = {
    exercise: ['Choose an exercise', () => exerciseList({ ...config(), filter: 'All', compact: true })],
    pick: ['One-note focus', () => notePicker({ ...config(), customMidi: pendingNote })],
    settings: ['Settings', settingsForm],
    help: ['How to practice', helpView],
    instrument: [
      'Your instrument',
      () =>
        choices(
          'instrument',
          Object.values(INSTRUMENTS).map((i) => [
            i.id,
            i.name,
            i.strings.map((s) => noteName(s.midi)).join(' · '),
          ]),
          settings.instrument,
        ),
    ],
    duration: [
      'Session length',
      () =>
        choices(
          'duration',
          [
            [0, 'One round', 'Play the phrase once, at your pace.'],
            [60, '1 minute', 'A quick warm-up.'],
            [120, '2 minutes', 'Repeat the phrase a few times.'],
            [300, '5 minutes', 'Settle into a longer session.'],
          ],
          settings.duration,
        ),
    ],
    beat: [
      'Metronome',
      () => `<div class="form-row"><label for="beat-on">Play a beat during practice</label>
      <input class="setting-toggle" type="checkbox" id="beat-on" ${settings.beatEnabled ? 'checked' : ''}></div>
      <div class="tempo"><output id="tempo" for="rate">${settings.bpm}</output> BPM</div>
      <input type="range" id="rate" aria-label="Tempo" min="30" max="180" value="${settings.bpm}">
      <p>Listen previews use this tempo too. Headphones help keep the click out of your microphone.</p>
      <div class="modal-footer"><button class="primary" data-action="save-beat">Done ${icon('check')}</button></div>`,
    ],
    'clear-history': [
      'Clear practice history?',
      () => `<p>This removes saved sessions for every instrument from this browser. Export first to keep a copy.</p>
       <div class="modal-footer"><button class="secondary" data-action="close-modal">Keep history</button>
       <button class="primary" data-action="confirm-clear">Clear history</button></div>`,
    ],
  };
  const [title, body] = dialogs[modal];
  root.innerHTML = `<div class="modal-backdrop"><section class="modal modal-${modal}" role="dialog" aria-modal="true" aria-labelledby="modal-title">
    <div class="modal-heading"><h2 id="modal-title">${title}</h2>${actionIcon('close-modal', 'close', 'Close dialog')}</div>
    ${body()}</section></div>`;
  $('.modal-heading button').focus({ preventScroll: true });
}
async function saveSettings() {
  const old = { ...settings };
  const value = (id) => document.getElementById(`setting-${id}`).value;
  const a4 = Number(value('a4')),
    bpm = Number(value('bpm'));
  if (!Number.isFinite(a4) || a4 < 430 || a4 > 450) {
    document.querySelector('.settings-advanced').open = true;
    document.querySelector('#setting-a4').focus();
    toast('Choose a reference pitch between 430 and 450 Hz.');
    return;
  }
  if (!Number.isFinite(bpm) || bpm < 30 || bpm > 180) {
    document.querySelector('#setting-bpm').focus();
    toast('Choose a tempo between 30 and 180 beats per minute.');
    return;
  }
  const next = {
    a4,
    bpm,
    instrument: value('instrument'),
    duration: Number(value('duration')),
    tolerance: Number(value('tolerance')),
    holdMs: Number(value('hold')),
    threshold: Number(value('threshold')) / 1000,
    deviceId: value('device'),
    labels: document.querySelector('#setting-labels').checked,
    details: document.querySelector('#setting-details').checked,
    beatEnabled: document.querySelector('#setting-metronome').checked,
  };
  const changed = ['a4', 'tolerance', 'holdMs', 'instrument', 'duration'].some((key) => old[key] !== next[key]);
  const reconnect = old.deviceId !== next.deviceId && (audio.isRunning || micBusy);
  const theme = value('theme');
  closeModal();
  if (changed) {
    if (hasSession()) stopPractice();
    resetPractice();
  }
  if (reconnect) disconnectMic();
  Object.assign(settings, next);
  if (old.instrument !== next.instrument) {
    customMidi = defaultNote();
    selectedString = null;
    drill = null;
  }
  setTheme(theme);
  audio.setThreshold(settings.threshold);
  remember();
  if (reconnect) await connectMic();
  render();
  toast('Settings saved.');
}
function exportHistory() {
  const blob = new Blob(
    [
      JSON.stringify(
        { app: 'Arco', version: 1, exportedAt: new Date().toISOString(), sessions: history },
        null,
        2,
      ),
    ],
    { type: 'application/json' },
  );
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `arco-practice-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function setInstrument(id) {
  if (id !== settings.instrument) {
    if (hasSession()) stopPractice();
    resetPractice();
    settings.instrument = id;
    drill = null;
    customMidi = defaultNote();
    selectedString = null;
    remember();
  }
  closeModal();
  render();
}
async function handleAction(button) {
  const data = button.dataset;
  if (data.view) return navigate(data.view);
  if (data.exercise)
    return chooseExercise(data.exercise, Number(data.focusMidi), data.pair?.split(',').map(Number));
  if (data.instrument) return setInstrument(data.instrument);
  if (data.filter) {
    filter = data.filter;
    render('[data-filter="' + filter + '"]');
    return;
  }
  if (data.duration) {
    if (Number(data.duration) !== settings.duration) {
      if (hasSession()) stopPractice();
      resetPractice();
      settings.duration = Number(data.duration);
      remember();
    }
    closeModal();
    render();
    return;
  }
  if (data.string) {
    selectedString = data.string === 'auto' ? null : Number(data.string);
    cancelPlayback();
    render('[data-string="' + data.string + '"]');
    if (selectedString !== null) hearNote(instrument().strings[selectedString].midi);
    return;
  }
  if (data.scoreMidi || data.midi)
    return hearNote(
      Number(data.scoreMidi ?? data.midi),
      data.scoreIndex === undefined ? null : Number(data.scoreIndex),
    );
  if (data.pick) {
    pendingNote = Number(data.pick);
    $('.modal [aria-pressed="true"]')?.setAttribute('aria-pressed', 'false');
    button.setAttribute('aria-pressed', 'true');
    setText('#chosen-midi', noteName(pendingNote));
    sound(pendingNote);
    return;
  }
  switch (data.action) {
    case 'start':
      return startPractice();
    case 'stop':
      return stopPractice();
    case 'new-session':
      resetPractice();
      render();
      return startPractice();
    case 'listen':
      return listen();
    case 'hear':
      return hearNote();
    case 'mic':
      if (audio.isRunning || micBusy) {
        pause();
        disconnectMic();
        render();
        return;
      }
      return connectMic();
    case 'focus':
      focusMode = !focusMode;
      render('[data-action=focus]');
      window.scrollTo(0, 0);
      break;
    case 'names':
      namesVisible = !namesVisible;
      remember();
      $('.practice').classList.toggle('hide-names', !namesVisible);
      button.setAttribute('aria-pressed', namesVisible);
      break;
    case 'guide':
      guideOpen = !guideOpen;
      remember();
      render('[data-action=guide]');
      break;
    case 'theme':
      setTheme(resolvedTheme() === 'dark' ? 'light' : 'dark');
      break;
    case 'close-modal':
      closeModal();
      break;
    case 'film':
      openFilm(true);
      break;
    case 'exercise':
    case 'duration':
    case 'beat':
    case 'settings':
    case 'help':
    case 'instrument':
    case 'pick':
    case 'clear-history':
      showModal(data.action);
      break;
    case 'save-settings':
      return saveSettings();
    case 'save-beat':
      settings.beatEnabled = $('#beat-on').checked;
      settings.bpm = Number($('#rate').value);
      remember();
      closeModal();
      render();
      break;
    case 'choose-note':
      chooseExercise('custom', pendingNote);
      break;
    case 'dismiss-error':
      error = '';
      render();
      break;
    case 'demo':
      startDemo();
      break;
    case 'exit-demo':
      resetPractice();
      render();
      break;
    case 'export':
      exportHistory();
      break;
    case 'confirm-clear':
      history = [];
      persist();
      closeModal();
      render();
      toast('Practice history cleared.');
      break;
  }
}
app.addEventListener('click', (event) => {
  if (event.target.classList.contains('modal-backdrop')) {
    closeModal();
    return;
  }
  const button = event.target.closest('button,a,[role="button"]');
  if (!button || button.disabled || event.metaKey || event.ctrlKey) return;
  if (button.matches('a')) event.preventDefault();
  handleAction(button);
});
app.addEventListener('input', (event) => {
  if (event.target.id === 'rate') setText('#tempo', event.target.value);
});
app.addEventListener('change', (event) => {
  if (event.target.id === 'demo-pitch') {
    demoOffset = Number(event.target.value);
    if (isPlaying()) runDemo();
  }
});
document.addEventListener('keydown', (event) => {
  if (film.open) return;
  if (modal) {
    if (event.key === 'Escape') {
      closeModal();
      return;
    }
    if (event.key === 'Tab') {
      const elements = [
        ...document.querySelectorAll('.modal button,.modal input,.modal select,.modal summary'),
      ].filter((e) => !e.disabled && e.getClientRects().length);
      const first = elements[0],
        last = elements.at(-1);
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    }
    return;
  }
  if (event.repeat || event.metaKey || event.ctrlKey || event.altKey) return;
  if (event.target.matches('[role="button"]') && ['Enter', ' '].includes(event.key)) {
    event.preventDefault();
    handleAction(event.target);
    return;
  }
  if (event.target.matches('input,select,textarea')) return;
  if (view !== 'practice' || session?.state === 'finished') return;
  if (event.key === 'Escape' && focusMode) {
    focusMode = false;
    render();
    return;
  }
  if (event.key === 'Escape' && previewIndex !== null) {
    listen();
    return;
  }
  if (event.key === ' ' && !event.target.closest('button,a,summary')) {
    event.preventDefault();
    startPractice();
  }
  if (event.key.toLowerCase() === 'h') hearNote();
  if (event.key.toLowerCase() === 'f') $('[data-action=focus]')?.click();
});
window.addEventListener('arco-theme-change', () => {
  const button = $('[data-action=theme]');
  if (!button) return;
  const dark = resolvedTheme() === 'dark';
  button.innerHTML = icon(dark ? 'sun' : 'moon');
  button.title = dark ? 'Switch to light mode' : 'Switch to dark mode';
  button.setAttribute('aria-label', button.title);
});
window.addEventListener('hashchange', () => {
  if (isFilmLink()) return openFilm();
  if (film.open) film.close();
  navigate(navigateHash(), false);
});
window.addEventListener('resize', () => {
  staffKey = boardKey = '';
  updateScreen();
});
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) return;
  if (film.open) return player.pause();
  pause();
  disconnectMic();
  render();
});
window.addEventListener('pagehide', () => {
  pause();
  disconnectMic();
});
window.addEventListener('pageshow', (e) => {
  if (e.persisted) render();
});
setInterval(() => {
  if (!document.hidden && (isPlaying() || audio.isRunning || sounding !== null || now() - lastHitAt < 800))
    updateScreen();
}, 100);
if (isFilmLink()) openFilm();
else render();
