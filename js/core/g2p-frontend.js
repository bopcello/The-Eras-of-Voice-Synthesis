// Shared G2P Dictionary, Acoustic Phoneme Tables, and 1961 "Daisy Bell" Score

export const PHONEME_DATA = {
  AA: { f: [730, 1090, 2440], b: [60, 90, 130], v: 1, n: 0, nas: 0, dur: 0.14, area: [1.6,1.0,0.7,0.7,1.0,1.6,2.0,1.6,1.0,1.0,1.3,2.0,3.2,5.0,6.5,8.0,8.0,6.5,5.0,5.0,5.0] },
  AE: { f: [660, 1720, 2410], b: [65, 95, 130], v: 1, n: 0, nas: 0, dur: 0.14, area: [1.8,1.3,1.0,1.0,1.3,2.0,2.6,2.0,1.6,1.6,2.0,2.6,4.0,5.0,6.5,6.5,6.5,5.0,4.0,4.0,4.0] },
  IY: { f: [270, 2290, 3010], b: [50, 85, 120], v: 1, n: 0, nas: 0, dur: 0.13, area: [2.0,2.0,3.2,5.0,8.0,10.5,10.5,10.5,8.0,6.5,3.2,1.6,0.65,0.65,0.65,1.0,1.6,2.6,4.0,3.2,4.0] },
  UW: { f: [300, 870, 2240], b: [55, 80, 120], v: 1, n: 0, nas: 0, dur: 0.14, area: [2.0,2.6,4.0,6.5,8.0,8.0,6.5,4.0,2.0,1.3,1.0,1.3,2.0,4.0,6.5,8.0,8.0,5.0,1.6,0.32,0.32] },
  EY: { f: [450, 1950, 2600], b: [60, 90, 130], v: 1, n: 0, nas: 0, dur: 0.15, area: [2.0,1.6,2.6,4.0,6.5,8.0,8.0,6.5,5.0,4.0,3.2,2.0,1.6,1.6,2.0,2.6,3.2,4.0,5.0,6.5,6.5] },
  OW: { f: [450, 900, 2350], b: [60, 85, 130], v: 1, n: 0, nas: 0, dur: 0.14, area: [2.0,1.6,1.3,1.0,1.3,2.0,3.2,4.0,3.2,2.0,1.6,2.0,3.2,5.0,6.5,8.0,6.5,3.2,1.3,0.8,0.8] },
  AH: { f: [520, 1190, 2390], b: [65, 95, 130], v: 1, n: 0, nas: 0, dur: 0.10, area: Array(21).fill(2.5) },
  IH: { f: [390, 1990, 2550], b: [55, 90, 130], v: 1, n: 0, nas: 0, dur: 0.10, area: [2.0,1.8,2.8,4.2,6.0,7.5,7.5,6.0,4.5,3.5,2.2,1.6,1.2,1.2,1.5,2.2,3.0,3.5,4.0,4.0,4.0] },
  EH: { f: [530, 1840, 2480], b: [60, 90, 130], v: 1, n: 0, nas: 0, dur: 0.11, area: [1.8,1.5,2.0,3.0,4.5,5.5,5.5,4.5,3.5,2.8,2.2,1.8,1.8,2.2,2.8,3.5,4.2,4.5,4.5,4.5,4.5] },
  M:  { f: [280, 900, 2200], b: [80, 120, 160], v: 1, n: 0, nas: 2.0, dur: 0.08, area: [2.0,2.0,2.6,3.2,4.0,4.0,3.2,2.6,2.0,2.0,2.6,3.2,4.0,4.0,3.2,2.6,2.0,1.6,1.0,0.01,0.01] },
  N:  { f: [280, 1450, 2300], b: [80, 120, 160], v: 1, n: 0, nas: 2.0, dur: 0.08, area: [2.0,2.0,2.6,3.2,4.0,4.0,3.2,2.6,2.0,2.0,2.6,3.2,3.2,2.0,0.8,0.01,0.01,1.0,2.0,3.0,3.0] },
  S:  { f: [350, 1800, 4200], b: [150, 220, 400], v: 0, n: 1, nas: 0, dur: 0.09, area: [2.0,2.6,3.2,4.0,4.0,3.2,2.6,2.0,1.6,1.3,1.0,0.8,0.5,0.25,0.12,0.08,0.12,0.4,1.0,2.0,2.5] },
  Z:  { f: [320, 1750, 3900], b: [120, 200, 350], v: 0.7, n: 0.7, nas: 0, dur: 0.09, area: [2.0,2.6,3.2,4.0,4.0,3.2,2.6,2.0,1.6,1.3,1.0,0.8,0.5,0.25,0.15,0.12,0.16,0.4,1.0,2.0,2.5] },
  D:  { f: [300, 1800, 2600], b: [80, 140, 200], v: 0.6, n: 0.4, nas: 0, dur: 0.06, area: [2.0,2.0,2.6,3.2,4.0,4.0,3.2,2.6,2.0,2.0,2.6,3.2,3.2,2.0,0.6,0.05,0.05,1.0,2.0,3.0,3.0] },
  G:  { f: [280, 2100, 2600], b: [80, 140, 200], v: 0.6, n: 0.4, nas: 0, dur: 0.06, area: [2.0,2.0,2.6,3.2,4.0,4.0,2.5,1.2,0.2,0.05,0.2,1.0,2.5,3.5,4.0,4.0,3.5,3.0,2.5,2.5,2.5] },
  V:  { f: [300, 1100, 2400], b: [90, 140, 220], v: 0.7, n: 0.5, nas: 0, dur: 0.07, area: [2.0,2.0,2.5,3.0,3.5,3.5,3.0,2.5,2.0,2.0,2.5,3.0,3.5,3.5,3.0,2.5,2.0,1.2,0.3,0.15,0.8] },
  Y:  { f: [280, 2200, 2950], b: [55, 85, 130], v: 1, n: 0, nas: 0, dur: 0.08, area: [2.0,2.0,3.2,5.0,8.0,9.5,9.5,9.0,7.5,6.0,3.2,1.6,0.7,0.7,0.7,1.0,1.6,2.6,4.0,3.2,4.0] },
  R:  { f: [380, 1300, 1750], b: [65, 95, 140], v: 1, n: 0, nas: 0, dur: 0.08, area: [2.0,2.0,2.5,3.2,4.0,4.0,3.2,2.0,1.2,0.8,1.0,1.8,2.8,3.2,2.2,1.2,1.5,2.5,3.2,2.5,2.5] },
  SIL:{ f: [400, 1200, 2400], b: [100, 150, 200], v: 0, n: 0, nas: 0, dur: 0.08, area: Array(21).fill(2.5) }
};

export const MINI_DICT = {
  DAISY: ['D', 'EY', 'Z', 'IY'],
  GIVE: ['G', 'IH', 'V'],
  ME: ['M', 'IY'],
  YOUR: ['Y', 'OW', 'R'],
  ANSWER: ['AE', 'N', 'S', 'AH', 'R'],
  DO: ['D', 'UW'],
  HELLO: ['AH', 'EH', 'OW'],
  WORLD: ['UW', 'AH', 'R', 'D'],
  SPEECH: ['S', 'IY', 'S'],
  VOICE: ['V', 'OW', 'IY', 'S'],
  SYNTHESIS: ['S', 'IH', 'N', 'S', 'AH', 'S'],
  HALF: ['AH', 'AE', 'V'],
  CRAZY: ['G', 'R', 'EY', 'Z', 'IY'],
  TRUE: ['D', 'R', 'UW'],
  LOVE: ['AH', 'V']
};

export const NOTE_HZ = {
  G3: 196.0, A3: 220.0, B3: 246.94, C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392.0
};

export const DAISY_BELL_SCORE = [
  { word: 'DAISY', ph: ['D', 'EY', 'Z', 'IY'], note: 'G4', dur: 0.72 },
  { word: 'DAISY', ph: ['D', 'EY', 'Z', 'IY'], note: 'E4', dur: 0.72 },
  { word: 'GIVE',  ph: ['G', 'IH', 'V'],       note: 'C4', dur: 0.68 },
  { word: 'ME',    ph: ['M', 'IY'],            note: 'G3', dur: 0.68 },
  { word: 'YOUR',  ph: ['Y', 'OW', 'R'],       note: 'A3', dur: 0.42 },
  { word: 'ANSWER',ph: ['AE', 'N', 'S', 'AH', 'R'], note: 'B3', dur: 0.70 },
  { word: 'DO',    ph: ['D', 'UW'],            note: 'C4', dur: 0.90 }
];

export function textToPhonemeFrames(text, baseF0 = 130) {
  const words = (text || 'DAISY GIVE ME YOUR ANSWER DO')
    .toUpperCase()
    .replace(/[^A-Z\s]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  const events = [];
  for (let wIdx = 0; wIdx < words.length; wIdx++) {
    const w = words[wIdx];
    const phs = MINI_DICT[w] || wordFallbackPhonemes(w);
    const f0 = baseF0 * (1 + 0.08 * Math.sin(wIdx * 1.1));
    for (const p of phs) {
      const def = PHONEME_DATA[p] || PHONEME_DATA.AH;
      events.push({ ph: p, ...def, f0 });
    }
    events.push({ ph: 'SIL', ...PHONEME_DATA.SIL, dur: 0.04, f0 });
  }
  return events;
}

export function daisyBellEvents(singing = true) {
  const events = [];
  for (const item of DAISY_BELL_SCORE) {
    const f0 = singing ? (NOTE_HZ[item.note] * 0.5) : 130; // baritone/tenor register
    const perPh = item.dur / item.ph.length;
    for (const p of item.ph) {
      const def = PHONEME_DATA[p] || PHONEME_DATA.AH;
      events.push({ ph: p, ...def, dur: perPh, f0 });
    }
    events.push({ ph: 'SIL', ...PHONEME_DATA.SIL, dur: 0.04, f0 });
  }
  return events;
}

function wordFallbackPhonemes(word) {
  const out = [];
  const map = {
    A: 'AE', E: 'EH', I: 'IH', O: 'OW', U: 'UW',
    M: 'M', N: 'N', S: 'S', Z: 'Z', D: 'D', T: 'D',
    G: 'G', K: 'G', V: 'V', F: 'S', Y: 'Y', R: 'R', L: 'AH', B: 'D', P: 'D', H: 'S', W: 'UW'
  };
  for (const ch of word) out.push(map[ch] || 'AH');
  return out.length ? out : ['AH'];
}

/**
 * Splits phoneme events into smooth 15 ms coarticulated sub-frames so formants,
 * vocal tract areas, and pitch glide naturally between adjacent phonemes.
 */
export function smoothCoarticulation(events, stepSec = 0.015) {
  const out = [];
  for (let i = 0; i < events.length; i++) {
    const cur = events[i];
    const prev = i > 0 ? events[i - 1] : cur;
    const steps = Math.max(1, Math.round(cur.dur / stepSec));
    const dt = cur.dur / steps;
    for (let s = 0; s < steps; s++) {
      // Smooth first 35% of phoneme from previous target
      const alpha = Math.min(1, (s + 1) / Math.max(1, steps * 0.35));
      const lerp = (a, b) => a + (b - a) * alpha;
      out.push({
        ph: cur.ph,
        dur: dt,
        f0: lerp(prev.f0 || 130, cur.f0 || 130),
        f: [lerp(prev.f[0], cur.f[0]), lerp(prev.f[1], cur.f[1]), lerp(prev.f[2], cur.f[2])],
        b: cur.b,
        v: lerp(prev.v, cur.v),
        n: lerp(prev.n, cur.n),
        nas: lerp(prev.nas || 0, cur.nas || 0),
        area: cur.area.map((a, k) => lerp(prev.area[k], a))
      });
    }
  }
  return out;
}

