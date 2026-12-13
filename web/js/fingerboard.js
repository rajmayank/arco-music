import { INSTRUMENTS, getFingering, noteName } from './music.js';

// Coordinates follow the strings from the scroll to the bridge. All four
// strings fan out from the nut, including their labels and pitch markers.
const NUT = 283;
const Y = 94;
const yAt = (i, x) => Y + (1.5 - i) * (25.5 + .012 * (x - NUT));
const to = n => Number(n.toFixed(2));
const range = (n, draw) => Array.from({length: n}, (_, i) => draw(i)).join('');
const at = (x, y) => 'translate(' + to(x) + ' ' + to(y) + ')';
const paint = id => 'url(#fb-' + id + ')';

function gradient(id, stops, direction = 'x1="0" y1="0" x2="0" y2="1"') {
  return `<linearGradient id="fb-${id}" ${direction}>${stops.map(([offset, color, opacity = 1]) =>
    `<stop offset="${offset}%" stop-color="#${color}" stop-opacity="${opacity}"/>`).join('')}</linearGradient>`;
}

const across = 'x1="0" x2="1" y1="0" y2="0"';
const definitions = `<defs>
  ${gradient('ebony', [
    [0,'080807'], [1,'292622'], [2,'161513'], [4,'262321'], [8,'393631'], [19,'403f3c'],
    [31,'32312f'], [47,'201f1e'], [67,'171615'], [84,'191816'], [94,'0d0d0d'],
    [97,'0b0a09'], [99,'24201c'], [100,'0a0808']
  ])}
  ${gradient('bloom', [[0,'000000',.45],[3,'000000',.12],[15,'f1daae',.018],
    [33,'ffffff',.03],[47,'000000',.012],[77,'050507',.14],[100,'ebd8bd',.055]], across)}
  ${gradient('maple', [
    [0,'552713'], [2,'a4511d'], [4,'f3bc6c'], [8,'b76529'], [16,'8d4117'], [28,'c98039'],
    [45,'eaaa53'], [60,'b66622'], [72,'954819'], [88,'662907'], [93,'a94c10'], [97,'e69e4b'], [100,'4c210f']
  ])}
  ${gradient('neck', [[0,'6e3109'],[1.5,'f2bd70'],[4,'b16726'],[11,'dfa965'],
    [91,'b7702a'],[95,'b67838'],[98,'f0b968'],[100,'7e3c17']])}
  ${gradient('peg', [[0,'060504'],[5,'25221e'],[17,'453e36'],[24,'615b52'],[33,'342e28'],
    [44,'211e1a'],[67,'0a0908'],[84,'171616'],[95,'38342d'],[100,'070505']], across)}
  ${gradient('nut', [[0,'463427'],[8,'bc9f74'],[28,'f3e2ba'],[46,'ebe1c4'],[84,'b19a78'],[98,'655542']], across)}
  ${gradient('slot', [[0,'251107'],[11,'582810'],[43,'331708'],[77,'1a0d05'],[100,'693413']])}
  ${gradient('carve', [[0,'371308'],[2,'924211'],[7,'ebae56'],[13,'923e0c'],[23,'a85921'],[30,'da8a30'],
    [43,'e5a554'],[59,'af521a'],[73,'7c2d0b'],[88,'411900'],[98,'c16320'],[100,'5b2504']])}
  ${gradient('edge', [[0,'682502'],[16,'8f3d09'],[33,'f5bb5b'],[44,'ffcd79'],
    [64,'943e0c'],[87,'d1792d'],[100,'3d1603']], across)}
  ${gradient('glint', [[0,'ffffff',0],[33,'ffffff',.1],[59,'ffffff',.38],[88,'ffffff',.08],[100,'ffffff',0]], across)}
  ${gradient('silk', [[0,'14100f',.4],[21,'e7d3ad',.35],[45,'655a49',.12],
    [62,'f9efe0',.7],[83,'362c25',.18],[100,'e4c99a',.18]], across)}
  ${gradient('target', [[0,'ffe0a2'],[33,'f8c878'],[100,'e6a044']])}
  <radialGradient id="fb-top" cx=".97" cy=".48" r=".88">
    <stop offset="0" stop-color="#70300b"/><stop offset=".32" stop-color="#ad4b13"/>
    <stop offset=".6" stop-color="#db7a2c"/><stop offset=".78" stop-color="#e99a3c"/>
    <stop offset=".87" stop-color="#b15514"/><stop offset=".96" stop-color="#81350c"/>
    <stop offset="1" stop-color="#521b07"/>
  </radialGradient>
  <radialGradient id="fb-peg-pear" cx=".36" cy=".25" r=".79">
    <stop offset="0" stop-color="#655f55"/><stop offset=".22" stop-color="#3e3a35"/>
    <stop offset=".58" stop-color="#1c1917"/><stop offset=".83" stop-color="#12100f"/>
    <stop offset=".99" stop-color="#080705"/>
  </radialGradient>
  <filter id="fb-cast" x="-5%" y="-35%" width="110%" height="180%" color-interpolation-filters="sRGB">
    <feGaussianBlur stdDeviation="4"/>
  </filter>
  <pattern id="fb-spruce" patternUnits="userSpaceOnUse" width="240" height="28">
    ${range(26, i => `<path d="M0 ${i+1}q60 ${to(Math.sin(i*22)*1.3)} 120 0t120 0"
      stroke="${i%4 ? '#4b1a01' : '#ffdb8f'}" stroke-width="${to(.31+.11*(i%4))}"
      stroke-opacity="${to(.13+.034*(i%5))}" fill="none"/>`)}
  </pattern>
  <pattern id="fb-fibre" patternUnits="userSpaceOnUse" width="311" height="28" patternTransform="rotate(-.45)">
    ${range(20, i => `<path d="M${to(85*Math.sin(i*17)+95)} ${to((i*2.812)%27.5)}l${to(100+30*Math.cos(i))} .16"
      stroke="${i%3 ? '#030202' : '#f2e9cd'}" stroke-width="${to(.17+.2*(i%4))}"
      stroke-opacity="${i%3 ? .19 : .068}"/>`)}
  </pattern>
</defs>`;

// A narrow groove of three strips of wood follows the edge of each bout.
function body(compact) {
  const contour = 'M831 94 C829 54 853 13 894 -11 C946 -44 1029 -52 1220 -34 V222 C1029 240 946 232 894 199 C853 175 829 134 831 94Z';
  return `<g transform="translate(${compact ? -268 : -63} 0)">
    <path d="${contour}" transform="translate(-2 5)" fill="#351404" opacity=".3" filter="${paint('cast')}"/>
    <path d="${contour}" transform="translate(-3 2)" fill="#482008"/>
    <path d="${contour}" fill="${paint('top')}" stroke="#a8511e" stroke-width="4"/>
    <path d="${contour}" fill="${paint('spruce')}" stroke="#ffc576" stroke-width="2.2"/>
    <path d="${contour}" transform="translate(3)" fill="none" stroke="#69330b" stroke-width="2.7" opacity=".72"/>
    <path d="${contour}" transform="translate(7)" fill="none" stroke="#f6b069" stroke-width="1.5" opacity=".82"/>
    <path d="${contour}" transform="translate(17)" fill="none" stroke="#421908" stroke-width="6"/>
    <path d="${contour}" transform="translate(17)" fill="none" stroke="#e7b05e" stroke-width="2"/>
    <path d="${contour}" transform="translate(20.5)" fill="none" stroke="#f2a04f" stroke-width=".85" opacity=".6"/>
    <path d="M829 106Q838 5 965 -13L1100 -6V16Q907 10 862 100Z" fill="${paint('glint')}" opacity=".4"/>
  </g>`;
}

function peg(x, top, length) {
  // The ebony keys sit at slightly different rotations after tuning.
  return `<g transform="translate(${x} ${top ? 0 : 188}) scale(1 ${top ? 1 : -1})">
    <rect x="-5.5" y="${length+21}" width="11" height="45" rx="1" fill="${paint('peg')}"/>
    <rect x="-7.7" y="${length+26}" width="15.4" height="3" rx="1.25" fill="${paint('peg')}"/>
    <rect x="-7" y="${length+25}" width="14" height="1.3" rx=".65" fill="#b79561"/>
    <g transform="translate(0 ${length})">
      <path d="M-4 1C-15 1 -24 7 -23 13C-22 20 -9 17 -6 24L6 24C9 17 22 19 23 13C24 7 15 1 4 1Z"
        fill="${paint('peg-pear')}" stroke="#0e0d0b" stroke-width=".9"/>
      <path d="M-20 9Q-12 -1 6 3Q11 3 17 7C5 3 -12 5 -20 9Z" fill="#aaa89e" opacity=".28"/>
      <path d="M-22 15Q-21 18 -10 18L-6 22M22 15Q21 18 10 18L6 22" fill="none" stroke="#62594d" opacity=".7"/>
      <ellipse cy="1.6" rx="4.7" ry="1.7" fill="#141211"/>
      <ellipse cy="1" rx="2.3" ry="1" fill="#ceaf7b"/>
    </g>
  </g>`;
}

const scroll = `
  <g>
    <path d="M86 61C99 47 115 48 138 50L279 43V145L138 138Q98 140 86 127Z" fill="${paint('carve')}" stroke="#703512"/>
    <path d="M100 63Q113 57 138 59L278 51V137L136 129Q110 131 100 125Q94 94 100 63Z" fill="${paint('slot')}" stroke="#e2933b" stroke-width="1.4"/>
    <path d="M97 58Q113 50 139 53L277 47M97 130Q113 138 139 135L277 141" stroke="#fedda0" stroke-opacity=".55" stroke-width="1.1" fill="none"/>
    <path d="M93 54Q97 42 143 46L277 39V149L143 142Q98 146 93 134H116L276 142V46L116 54Z" fill="${paint('maple')}" opacity=".6"/>
    <path d="M110 66Q128 62 152 63L265 56M110 123Q128 127 152 126L265 132" stroke="#0e0804" opacity=".66" stroke-width="1.4" fill="none"/>
    ${[117,151,187,222].map((x,i)=>`<g transform="translate(${x} 0)">
      <path d="M-5 ${61-i*2}h10V${128+i*2}h-10Z" fill="${paint('peg')}"/>
      <rect x="-5.5" y="${[78,96,66,111][i]}" width="11.5" height="13" rx="2" fill="${paint('peg')}"/>
      ${range(9,n=>`<path d="M-5.2 ${[78,96,66,111][i]+n*1.42}l10.4 .4" stroke="${['#cca157','#bf683d','#876c53','#947245'][i]}" stroke-width="1"/>`)}
    </g>`).join('')}
    ${[3,2,1,0].map((i,j)=>`<path d="M${[187,117,151,222][j]} ${[69,85,101,120][j]}L283 ${yAt(i,NUT)}" stroke="#af9d7a" stroke-width="${1+j*.22}"/>`).join('')}
  </g>
  <g>
    <path d="M86 54C73 47 49 49 39 59L25 59Q16 58 14 68Q9 94 14 120Q16 130 25 129L39 129C49 139 73 141 86 134Q95 130 97 123V65Q95 58 86 54Z" fill="${paint('maple')}" stroke="#552309"/>
    <path d="M74 57Q91 61 102 66L103 122Q91 127 74 131Q66 94 74 57Z" fill="${paint('edge')}" stroke="#692807" stroke-width="1.25"/>
    <path d="M82 62Q92 65 99 68V120Q92 123 82 126Q76 94 82 62Z" fill="${paint('carve')}"/>
    <path d="M22 63C37 57 39 57 48 55Q56 56 61 60L66 128Q56 133 48 133C39 131 37 131 22 125Q14 93 22 63Z" fill="${paint('carve')}" stroke="#763508"/>
    <path d="M21 64Q14 94 21 124L28 127Q21 93 28 61Z" fill="${paint('edge')}" stroke="#7c380b"/>
    <path d="M34 60C27 69 27 119 34 128L41 131Q35 94 41 57Z" fill="${paint('edge')}" stroke="#642602"/>
    <path d="M44 56Q54 53 70 54Q77 54 84 58C76 65 76 123 84 130Q77 134 70 134Q54 135 44 132C37 119 37 69 44 56Z" fill="${paint('maple')}" stroke="#512104" stroke-width="1.3"/>
    <path d="M49 57Q41 94 49 131M79 59Q71 94 79 129" stroke="#e5993e" stroke-width="1.5" stroke-opacity=".82" fill="none"/>
    <path d="M52 60Q61 57 72 60Q63 94 72 128Q61 131 52 128Q44 94 52 60Z" fill="${paint('edge')}" opacity=".92"/>
    <path d="M60 59Q54 94 60 129" fill="none" stroke="#622500" opacity=".9" stroke-width="2"/>
    <path d="M63 59Q57 94 63 129" fill="none" stroke="#ffcb7a" opacity=".8" stroke-width="2"/>
    <path d="M44 53Q58 47 78 50L87 53L87 59Q68 54 46 57Z" fill="${paint('carve')}" stroke="#6a2605"/>
    <path d="M44 135Q58 141 78 138L87 135L87 129Q68 134 46 131Z" fill="${paint('carve')}" stroke="#6a2605"/>
    <path d="M45 54Q63 47 86 54M45 133Q62 138 86 132" fill="none" stroke="#ffce82" stroke-width="1.15" opacity=".7"/>
  </g>`;

const pegbox = `<g transform="translate(13 0) scale(.953 1)">
  <path d="M20 67H282V136H20Z" fill="#45240d" filter="${paint('cast')}" opacity=".32" transform="translate(0 4)"/>
  ${peg(117,true,14)}${peg(151,false,10)}${peg(187,true,8)}${peg(222,false,9)}
  ${scroll}</g>`;

function neck(compact) {
  const heel = compact ? 539 : 740;
  const board = 'M282 41L1070 26V162L282 147Z';
  return `
    <g>
      <path d="M272 39L${heel} 28Q${heel+35} 28 ${heel+70} 17V171Q${heel+35} 160 ${heel} 160L272 149Z" fill="${paint('neck')}" stroke="#824417" stroke-width="1.2"/>
      <path d="${board}" transform="translate(0 6)" fill="#231507" filter="${paint('cast')}" opacity=".65"/>
      <path d="${board}" fill="${paint('ebony')}" stroke="#171411"/>
      <path d="${board}" fill="${paint('bloom')}"/>
      <path d="${board}" fill="${paint('fibre')}"/>
      <path d="M287 43L1070 28M287 144L1070 159" stroke="#b6b1a3" opacity=".2" fill="none"/>
      <path d="M287 47L1070 32" stroke="#d8ccb4" opacity=".12" fill="none"/>
      <path d="M272 41Q275 39 284 41V147Q275 149 272 147Z" fill="${paint('nut')}" stroke="#3a2d20"/>
      <path d="M286 42V146" stroke="#000" opacity=".5" stroke-width="3"/>
    </g>`;
}

function strings(info, target, compact) {
  const end = compact ? 637 : 1062;
  const labelX = compact ? 305 : 317;
  return info.strings.map(({name,midi}, i) => {
    const thickness = [3.35, 2.65, 2.05, 1.55][i];
    const selected = target?.stringIndex === i;
    const line = `M273 ${to(yAt(i,273))}L${end} ${to(yAt(i,end))}`;
    const offset = (n, stroke, width, opacity) => `<path d="${line}" transform="translate(0 ${n})" stroke="${stroke}" stroke-width="${to(width)}" opacity="${opacity}"/>`;
    return `<g>
        ${offset(2.2,'#030000',thickness+1,.74)}
        ${selected ? offset(0,'#f2ab48',7,.095) : ''}
        ${offset(0,'#12100d',thickness+.55,.86)}
        ${offset(0,selected?'#d3963b':'#9c9588',thickness,1)}
        ${offset(-thickness*.21,selected?'#ffdf98':'#eee9dd',thickness*.35,.96)}
        ${offset(thickness*.3,selected?'#9b6214':'#514e49',thickness*.2,.8)}
        ${offset(0,paint('silk'),thickness,.5)}
        <path d="${line}" stroke="#272222" opacity=".35" stroke-width="${thickness}" stroke-dasharray=".28 1.05"/>
        <g class="fb-key" role="button" aria-label="Hear the open ${name} string, ${noteName(midi)}" data-midi="${midi}" tabindex="0" transform="${at(labelX,yAt(i,labelX))}">
          <title>Play ${noteName(midi)}</title>
          <rect fill="transparent" x="-16" y="-12.75" width="${compact?38:69}" height="25.5"/>
          <circle r="10.5" fill="#211f1d" stroke="${selected?'#f5ca83':'#655f55'}" stroke-width=".85"/>
          <text text-anchor="middle" fill="${selected?'#ffdc94':'#f8f3ea'}" font-size="13" font-weight="600" y="4.6">${name}</text>
        </g>
      </g>`;
  }).join('');
}

function marker(position, xFor, isTarget, showLabels) {
  if (!position) return '';
  const x = xFor(position.semitone);
  const y = yAt(position.stringIndex, x);
  const fill = isTarget ? paint('target') : '#a0c6d3';
  const stroke = isTarget ? '#ffe3a7' : '#d5edf5';
  return `<g pointer-events="none" data-${isTarget ? 'target' : 'live'}-finger="${position.finger}" transform="${at(x,y)}">
    <circle r="20" fill="${fill}" opacity=".16"/>
    <circle r="18.5" stroke="${stroke}" stroke-width=".9" opacity=".77" fill="none"/>
    <circle r="14" fill="#140d08" opacity=".55" cy="1.5"/>
    <circle r="13.6" fill="${fill}" stroke="${stroke}" stroke-width="1.5"/>
    ${showLabels ? `<text text-anchor="middle" y="5.2" font-size="15" font-weight="700" fill="#211a11">${position.finger}</text>` : '<circle r="3.5" fill="#392a1d"/>'}
  </g>`;
}

function guideDots(instrument, xFor) {
  // First-position anchors, with alternate low/high placements left unmarked.
  const anchors = instrument === 'cello' ? [2,3,4,5] : [2,4,5,7];
  return anchors.map(semitone => `<circle cx="${to(xFor(semitone))}" cy="${Y}" r="2.3" fill="#e1d5b6" opacity=".37"/>`).join('');
}

// Equal temperament determines spacing. Fit the full reach into either crop.
function scalePositions(compact) {
  return s => s === 0 ? NUT - 7 : NUT + (compact ? 930 : 1820) * (1 - 2 ** (-s/12));
}

function playedMarker(midi, target, instrument, stringIndex, xFor, labels) {
  if (!Number.isInteger(midi) || midi === target) return '';
  return marker(getFingering(midi, instrument, stringIndex), xFor, false, labels);
}

// Keep the controls, focus and instrument artwork stable between pitches.
export function updateFingerboardPitch(svg, detectedMidi) {
  const layer = svg?.querySelector('.fb-live');
  if (!layer) return;
  const {instrument, target, stringIndex, labels, compact} = svg.dataset;
  layer.innerHTML = playedMarker(detectedMidi, Number(target), instrument,
    Number(stringIndex), scalePositions(compact === 'true'), labels === 'true');
}

export function renderFingerboard({instrument = 'violin',targetMidi = 69, detectedMidi = null,
  showLabels = true, compact = false, preferredString = null} = {}) {
  const info = INSTRUMENTS[instrument] || INSTRUMENTS.violin;
  const target = getFingering(targetMidi, info.id, preferredString);
  const xFor = scalePositions(compact);
  const label = target ? `${noteName(targetMidi)}, ${target.stringName} string, ${target.position}` : 'Select a note';
  const viewBox = compact ? '252 28 380 132' : '0 0 1060 188';
  return `<svg class="instrument-board" viewBox="${viewBox}" role="group" aria-label="${info.name} fingerboard. ${label}."
    data-instrument="${info.id}" data-target="${target?.midi ?? -1}" data-string-index="${target?.stringIndex ?? -1}"
    data-labels="${showLabels}" data-compact="${compact}"
    font-family="system-ui, sans-serif" xmlns="http://www.w3.org/2000/svg" style="display:block;width:100%;height:auto;overflow:hidden;user-select:none">
    <style>
      .instrument-board .fb-key {cursor:pointer;outline:none}
      .instrument-board .fb-key:is(:hover,:focus-visible) circle {fill:#633a14;stroke:#ffda99;stroke-width:1.5}
      .instrument-board .fb-key:focus-visible rect {stroke:#f7ca82;stroke-width:2;rx:5}
    </style>
    ${definitions}
    ${body(compact)}
    ${pegbox}
    ${neck(compact)}
    ${showLabels ? guideDots(info.id, xFor) : ''}
    ${strings(info, target, compact)}
    <g class="fb-live">${playedMarker(detectedMidi, targetMidi, info.id, target?.stringIndex, xFor, showLabels)}</g>
    ${marker(target, xFor, true, showLabels)}
  </svg>`;
}
