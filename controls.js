/* Every control on the front panel: where it sits, how it reads, where it starts.
   Positions are in drawing units inside each section. Angles are degrees from 12 o'clock. */

const SCALES = {
  // Plain 0 to 10 knob.
  ten: { min: 0, max: 10, step: 0.1, zero: 0, sweep: 150, ticks: 10,
         marks: { 0: '0', 2: '2', 4: '4', 6: '6', 8: '8', 10: '10' } },
  tune: { min: -2.5, max: 2.5, step: 0.05, zero: 0, sweep: 150, ticks: 10,
          marks: { '-2': '-2', '-1': '-1', 1: '1', 2: '2' } },
  semis: { min: -7, max: 7, step: 0.1, zero: 0, sweep: 150, ticks: 14,
           marks: { '-7': '-7', '-5': '-5', '-3': '-3', '-1': '-1', 1: '1', 3: '3', 5: '5', 7: '7' } },
  cutoff: { min: -5, max: 5, step: 0.1, zero: 0, sweep: 150, ticks: 10,
            marks: { '-4': '-4', '-2': '-2', 2: '2', 4: '4' } },
  // Attack and decay are stored as knob travel, 0 to 100, because their printed scale is uneven.
  // `times` pairs a travel position with the time printed there, in milliseconds.
  time: { min: 0, max: 100, step: 1, zero: 0, sweep: 150, ticks: 10,
          marks: { 0: 'ms', 12: '10', 20: '200', 40: '600', 60: '1', 70: '5', 85: '10', 100: 'sec' },
          times: [[12, 10], [20, 200], [40, 600], [60, 1000], [70, 5000], [85, 10000]] }
};

const RANGES = ['Lo', "32'", "16'", "8'", "4'", "2'"];
const WAVES = ['Triangle', 'Triangle-saw', 'Sawtooth', 'Square', 'Medium pulse', 'Narrow pulse'];
const WAVES_3 = ['Triangle', 'Reverse saw', 'Sawtooth', 'Square', 'Medium pulse', 'Narrow pulse'];

const knob = (id, name, label, x, y, scale = 'ten', extra) => ({ type: 'knob', id, name, label, x, y, scale, ...extra });
const pick = (id, name, label, x, y, options) => ({ type: 'pick', id, name, label, x, y, options });
// The switches are rockers, and the block on screen marks the side that is pressed in.
// Options read left to right. When upright they read bottom to top, or top to bottom if `upright` is 'down'.
const flip = (id, name, label, x, y, options = ['Off', 'On'], upright = false) => ({ type: 'flip', id, name, label, x, y, options, upright });

const SECTIONS = [
  { id: 'controllers', title: 'Controllers', width: 270, titles: [], controls: [
    knob('tune', 'Tune', 'Tune', 135, 100, 'tune'),
    knob('glide', 'Glide', 'Glide', 55, 270),
    knob('modMix', 'Mod mix', 'Mod mix', 215, 270, 'ten', { ends: [['Osc 3', 'or EG'], ['Noise', 'or LFO']] }),
    flip('modSourceA', 'Mod source, osc 3 or filter EG', '', 55, 380, ['Osc 3', 'Filter EG']),
    flip('modSourceB', 'Mod source, noise or LFO', '', 215, 380, ['Noise', 'LFO']),
    knob('modDepth', 'Mod depth', 'Mod depth', 55, 525),
    flip('lfoShape', 'LFO shape', '', 135, 525, ['Triangle', 'Square'], true),
    knob('lfoRate', 'LFO rate', 'LFO rate', 215, 525)
  ] },
  { id: 'oscillators', title: 'Oscillator bank', tab: 'Oscillators', width: 400,
    titles: [['Oscillator 1', 240, 105]], controls: [
    flip('oscMod', 'Oscillator modulation', 'Osc mod', 42, 100),
    flip('osc3Control', 'Oscillator 3 control', 'Osc 3 ctrl', 42, 525, ['Off', 'On'], 'down'),
    pick('osc1Range', 'Oscillator 1 range', 'Range', 132, 100, RANGES),
    pick('osc1Wave', 'Oscillator 1 waveform', 'Waveform', 340, 100, WAVES),
    pick('osc2Range', 'Oscillator 2 range', 'Range', 132, 315, RANGES),
    knob('osc2Freq', 'Oscillator 2 frequency', 'Oscillator 2', 236, 315, 'semis'),
    pick('osc2Wave', 'Oscillator 2 waveform', 'Waveform', 340, 315, WAVES),
    pick('osc3Range', 'Oscillator 3 range', 'Range', 132, 525, RANGES),
    knob('osc3Freq', 'Oscillator 3 frequency', 'Oscillator 3', 236, 525, 'semis'),
    pick('osc3Wave', 'Oscillator 3 waveform', 'Waveform', 340, 525, WAVES_3)
  ] },
  { id: 'mixer', title: 'Mixer', width: 350, titles: [], controls: [
    knob('osc1Vol', 'Oscillator 1 volume', 'Osc 1 volume', 56, 100),
    flip('osc1On', 'Oscillator 1 in the mix', 'Osc 1', 148, 100),
    knob('extVol', 'External input volume', 'Ext in volume', 240, 206),
    flip('extOn', 'External input in the mix', 'Ext in', 148, 206),
    knob('osc2Vol', 'Oscillator 2 volume', 'Osc 2 volume', 56, 315),
    flip('osc2On', 'Oscillator 2 in the mix', 'Osc 2', 148, 315),
    knob('noiseVol', 'Noise volume', 'Noise volume', 240, 420),
    flip('noiseOn', 'Noise in the mix', 'Noise', 148, 420),
    flip('noiseColor', 'Noise colour', '', 320, 420, ['Pink', 'White'], true),
    knob('osc3Vol', 'Oscillator 3 volume', 'Osc 3 volume', 56, 525),
    flip('osc3On', 'Oscillator 3 in the mix', 'Osc 3', 148, 525)
  ] },
  { id: 'modifiers', title: 'Modifiers', width: 410,
    titles: [['Filter contour', 249, 226], ['Loudness contour', 249, 436]], controls: [
    flip('filterMode', 'Filter mode', 'Filter mode', 46, 60, ['Lo', 'Hi']),
    flip('filterMod', 'Filter modulation', 'Filter mod', 46, 164),
    flip('keyboard1', 'Keyboard control 1', 'Keyboard 1', 46, 268),
    flip('keyboard2', 'Keyboard control 2', 'Keyboard 2', 46, 372),
    flip('filterDecay', 'Filter decay switch', 'Filter decay', 46, 476),
    flip('loudDecay', 'Loudness decay switch', 'Loud decay', 46, 580),
    knob('cutoff', 'Cutoff frequency', 'Cutoff', 142, 100, 'cutoff'),
    knob('emphasis', 'Filter emphasis', 'Emphasis', 249, 100),
    knob('contour', 'Amount of contour', 'Contour amt', 356, 100),
    knob('fAttack', 'Filter attack', 'Attack', 142, 315, 'time'),
    knob('fDecay', 'Filter decay', 'Decay', 249, 315, 'time'),
    knob('fSustain', 'Filter sustain', 'Sustain', 356, 315),
    knob('lAttack', 'Loudness attack', 'Attack', 142, 525, 'time'),
    knob('lDecay', 'Loudness decay', 'Decay', 249, 525, 'time'),
    knob('lSustain', 'Loudness sustain', 'Sustain', 356, 525)
  ] },
  { id: 'output', title: 'Output', width: 190, titles: [], controls: [
    knob('mainVol', 'Main volume', 'Volume', 56, 100),
    flip('mainOut', 'Main out', 'Main out', 146, 100),
    flip('a440', 'A-440 tone', 'A-440', 56, 315, ['Voice', 'On']),
    knob('phonesVol', 'Phones volume', 'Phones vol', 56, 525)
  ] }
];

const OUTPUTS = [['lfoTri', 'LFO triangle'], ['lfoSq', 'LFO square'], ['mix', 'Mix'], ['filtCont', 'Filter contour'],
  ['loudCont', 'Loudness contour'], ['main', 'Main'], ['otherOut', 'Other gear']];
const INPUTS = [['modSource', 'Mod source'], ['osc1v', 'Osc 1V/oct'], ['lfoCv', 'LFO CV'], ['ext', 'Ext audio'],
  ['cutCv', 'Cutoff CV'], ['fcGate', 'Filter gate'], ['lcGate', 'Loudness gate'], ['loudCv', 'Loudness CV'], ['otherIn', 'Other gear']];

// Cable colours: id, name, shade on the dark panel, shade on the white picture.
const CABLE_COLOURS = [['yellow', 'yellow', '#ffd23f', '#a87900'], ['blue', 'blue', '#4da3ff', '#1668c7'], ['pink', 'pink', '#ff7ac6', '#c42a86'],
  ['green', 'green', '#3ddc84', '#16834a'], ['purple', 'purple', '#b48cff', '#7440d0'], ['red', 'red', '#ff5a5a', '#c8202a'],
  ['cyan', 'light blue', '#4be0e6', '#0b7f88'], ['grey', 'grey', '#b9bec7', '#646b76']];

const EXAMPLE = {
  values: { glide: 1.5, modMix: 7, modSourceB: 1, modDepth: 2, lfoRate: 5.5, osc1Range: 2, osc1Wave: 2, osc2Range: 2, osc2Freq: 0.1,
    osc2Wave: 2, osc3Range: 1, osc3Freq: -0.1, osc3Wave: 3, osc3Control: 1, osc1Vol: 8, osc1On: 1, osc2Vol: 7, osc2On: 1,
    osc3Vol: 5.5, osc3On: 1, filterMod: 1, keyboard1: 1, filterDecay: 1, cutoff: -2.5, emphasis: 4, contour: 6,
    fDecay: 38, fSustain: 2.5, lDecay: 55, lSustain: 7, loudDecay: 1, mainVol: 6, mainOut: 1 },
  cables: [['lfoTri', 'cutCv', 'yellow']]
};
