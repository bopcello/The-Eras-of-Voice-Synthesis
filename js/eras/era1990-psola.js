// Era 6 (1989–1990): Pitch-Synchronous Overlap-Add (TD-PSOLA, Charpentier & Moulines)
// Dedicated decoder: decodeEra1990PSOLA

function synthDiphonePeriod(f, b, v, n, fs, T0) {
  const buf = new Float32Array(Math.ceil(T0 * 2.5));
  // Generate 2.5 pitch periods of natural formant impulse response for the diphone bank
  const r = f.map((freq, idx) => ({ y1: 0, y2: 0, F: freq, B: b[idx] }));
  for (let i = 0; i < buf.length; i++) {
    const imp = (i === 0 || i === Math.round(T0) || i === Math.round(2 * T0)) ? v : 0;
    let x = imp + (Math.random() * 2 - 1) * n * 0.25;
    for (let k = 0; k < 3; k++) {
      const T = 1 / fs;
      const a2 = Math.exp(-2 * Math.PI * r[k].B * T);
      const a1 = -2 * Math.exp(-Math.PI * r[k].B * T) * Math.cos(2 * Math.PI * r[k].F * T);
      const a0 = 1 + a1 + a2;
      const y = a0 * x - a1 * r[k].y1 - a2 * r[k].y2;
      r[k].y2 = r[k].y1; r[k].y1 = y;
      x = y;
    }
    buf[i] = x;
  }
  return buf;
}

/**
 * Dedicated Era 6 Decoder: TD-PSOLA with 2*T0 Hanning analysis windows,
 * target synthesis pitch marks, and normalized overlap-add.
 */
export function decodeEra1990PSOLA(events, { pitchScale = 1.0, timeScale = 1.0, locked = true } = {}) {
  const fs = 16000;
  const beta = locked ? Math.max(0.6, Math.min(1.6, pitchScale)) : pitchScale;
  const alpha = locked ? Math.max(0.5, Math.min(2.0, timeScale)) : timeScale;

  const totalDur = events.reduce((s, e) => s + e.dur * alpha, 0);
  const out = new Float32Array(Math.ceil(totalDur * fs));
  const norm = new Float32Array(out.length);

  let tCursor = 0;
  for (const ev of events) {
    const segDur = ev.dur * alpha;
    const baseF0 = 120;
    const targetF0 = (ev.f0 || 125) * beta;
    const T0a = fs / baseF0;
    const T0s = fs / Math.max(55, Math.min(480, targetF0));
    const grain = synthDiphonePeriod(ev.f, ev.b, ev.v, ev.n, fs, T0a);

    const winLen = Math.max(32, Math.round(2 * T0a));
    const halfW = Math.floor(winLen / 2);
    const segEnd = Math.min(out.length - 1, Math.round((tCursor + segDur) * fs));
    let pos = Math.round(tCursor * fs);

    while (pos < segEnd) {
      for (let m = -halfW; m <= halfW; m++) {
        const idx = pos + m;
        if (idx < 0 || idx >= out.length) continue;
        const w = 0.5 * (1 - Math.cos((2 * Math.PI * (m + halfW)) / winLen));
        const gIdx = Math.max(0, Math.min(grain.length - 1, Math.round(T0a) + m));
        out[idx] += grain[gIdx] * w;
        norm[idx] += w;
      }
      pos += Math.max(16, Math.round(T0s));
    }
    tCursor += segDur;
  }

  for (let i = 0; i < out.length; i++) {
    out[i] = Math.max(-0.98, Math.min(0.98, (norm[i] > 1e-4 ? out[i] / norm[i] : out[i]) * 0.7));
  }
  return { audio: out, sampleRate: fs };
}

