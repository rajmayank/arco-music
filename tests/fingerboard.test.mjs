import test from 'node:test';
import assert from 'node:assert/strict';
import { INSTRUMENTS, getFingering } from '../web/js/music.js';
import { renderFingerboard, updateFingerboardPitch } from '../web/js/fingerboard.js';

function position(svg, type = 'target') {
  const match = svg.match(new RegExp('data-' + type + '-finger="(\\d+)" transform="translate\\(([\\d.]+) ([\\d.]+)\\)"'));
  assert.ok(match, 'expected a visible ' + type + ' marker');
  return match.slice(1).map(Number);
}

test('each pitch stays on the correct string and inside the desktop and compact fingerboard', () => {
  for (const {id:instrument, strings} of Object.values(INSTRUMENTS)) {
    for (const compact of [true, false]) {
      let previousStringY = Infinity;
      for (const [index, {midi: open}] of strings.entries()) {
        const svg = renderFingerboard({instrument, compact, targetMidi:open});
        const [left,top,width,height] = svg.match(/viewBox="([^"]+)"/)[1].split(' ').map(Number);
        const [finger,openX,openY] = position(svg);
        assert.equal(finger, 0);
        assert.ok(openY < previousStringY, 'higher open strings appear above lower ones');
        previousStringY = openY;
        const controls = [...svg.matchAll(/role="button"[^>]* data-midi="(\d+)"/g)];
        assert.deepEqual(controls.map(m => Number(m[1])), strings.map(s => s.midi));
        let lastX = openX;
        for (let interval = 0; interval <= (instrument === 'cello' ? 6 : 7); interval++) {
          const midi = open + interval;
          const board = renderFingerboard({instrument, compact, targetMidi: midi, preferredString: index});
          const [label,x,y] = position(board);
          assert.equal(label, getFingering(midi, instrument, index).finger);
          assert.ok(!interval || x > lastX, 'pitch rises towards the bridge');
          assert.ok(x - 19 >= left && x + 19 <= left + width && y - 19 >= top && y + 19 <= top + height);
          lastX = x;
        }
      }
    }
  }
});

test('live marker updates preserve the player’s target and omit unplayable or matching input', () => {
  const svg = renderFingerboard({targetMidi: 66, detectedMidi: 64});
  const live = {innerHTML:''};
  const board = {
    dataset: {instrument:'violin', target:'66', stringIndex:'1', labels:'true', compact:'false'},
    querySelector: selector => selector === '.fb-live' ? live : null
  };
  updateFingerboardPitch(board, 64);
  const first = position(live.innerHTML, 'live');
  assert.deepEqual(first, position(svg, 'live'));
  assert.ok(first[1] < position(svg)[1]);
  updateFingerboardPitch(board, 67);
  assert.ok(position(live.innerHTML, 'live')[1] > position(svg)[1]);
  for (const midi of [null, 9, 66, 109]) {
    updateFingerboardPitch(board, midi);
    assert.equal(live.innerHTML, '');
  }
});
