// Era 7 (1996): Corpus-Based Unit Selection (Hunt & Black, IEEE ICASSP 1996 / CHATR)
// Dedicated decoder: decodeEra1996UnitSelection

/**
 * Builds an embedded multi-instance corpus: 4 prosodic variants per phoneme
 * (varying F0, duration, and spectral brightness).
 */
function buildMiniCorpus(ev) {
  const variants = [];
  for (let k = 0; k < 4; k++) {
    variants.push({
      id: `${ev.ph}_${k}`,
      ph: ev.ph,
      f0: 105 + k * 25,
      dur: ev.dur * (0.85 + k * 0.12),
      f: ev.f.map((x, idx) => x * (0.97 + k * 0.02 + idx * 0.002)),
      b: ev.b,
      v: ev.v,
      n: ev.n,
      corpusIdx: k
    });
  }
  return variants;
}

/**
 * Dedicated Era 7 Decoder: Pruned Viterbi Unit Selection minimizing
 * Target Cost C^t + Concatenation/Join Cost C^c, followed by OLA crossfading.
 */
export function decodeEra1996UnitSelection(events, { wTarget = 1.0, wJoin = 1.2 } = {}) {
  const fs = 16000;
  const trellis = events.map(ev => buildMiniCorpus(ev));
  const N = trellis.length;
  if (N === 0) return { audio: new Float32Array(fs * 0.1), sampleRate: fs, chosenPath: [] };

  // Viterbi DP
  const dp = Array.from({ length: N }, () => new Float64Array(4));
  const back = Array.from({ length: N }, () => new Int32Array(4));

  for (let c = 0; c < 4; c++) {
    const u = trellis[0][c];
    const t = events[0];
    dp[0][c] = wTarget * (Math.abs(u.f0 - t.f0) / 100 + Math.abs(u.dur - t.dur) / 0.1);
  }

  for (let i = 1; i < N; i++) {
    const t = events[i];
    for (let c = 0; c < 4; c++) {
      const u = trellis[i][c];
      const ct = wTarget * (Math.abs(u.f0 - t.f0) / 100 + Math.abs(u.dur - t.dur) / 0.1);
      let bestCost = Infinity, bestPrev = 0;
      for (let p = 0; p < 4; p++) {
        const prev = trellis[i - 1][p];
        // Join cost = 0 if contiguous corpus index, else spectral + F0 discontinuity
        const cc = (prev.corpusIdx === u.corpusIdx)
          ? 0
          : wJoin * (Math.abs(prev.f[1] - u.f[1]) / 800 + Math.abs(prev.f0 - u.f0) / 80);
        const total = dp[i - 1][p] + cc + ct;
        if (total < bestCost) { bestCost = total; bestPrev = p; }
      }
      dp[i][c] = bestCost;
      back[i][c] = bestPrev;
    }
  }

  // Backtrack
  const chosen = new Array(N);
  let cur = 0;
  for (let c = 1; c < 4; c++) if (dp[N - 1][c] < dp[N - 1][cur]) cur = c;
  for (let i = N - 1; i >= 0; i--) {
    chosen[i] = trellis[i][cur];
    cur = back[i][cur];
  }

  // Concatenate with 4 ms raised-cosine crossfade
  const xfade = Math.round(0.004 * fs);
  const totalSamples = chosen.reduce((s, u) => s + Math.round(u.dur * fs), 0);
  const out = new Float32Array(totalSamples + xfade);
  let cursor = 0;
  let phase = 0;

  for (const u of chosen) {
    const len = Math.round(u.dur * fs);
    const r = u.f.map((F, idx) => ({ y1: 0, y2: 0, F, B: u.b[idx] }));
    for (let i = 0; i < len; i++) {
      phase += u.f0 / fs;
      if (phase >= 1) phase -= 1;
      const glot = phase < 0.12 ? Math.sin(Math.PI * phase / 0.12) : -0.05;
      let x = u.v * glot + (Math.random() * 2 - 1) * u.n * 0.22;
      for (let k = 0; k < 3; k++) {
        const T = 1 / fs;
        const a2 = Math.exp(-2 * Math.PI * r[k].B * T);
        const a1 = -2 * Math.exp(-Math.PI * r[k].B * T) * Math.cos(2 * Math.PI * r[k].F * T);
        const a0 = 1 + a1 + a2;
        const y = a0 * x - a1 * r[k].y1 - a2 * r[k].y2;
        r[k].y2 = r[k].y1; r[k].y1 = y;
        x = y;
      }
      let env = 1;
      if (i < xfade) env = 0.5 * (1 - Math.cos(Math.PI * i / xfade));
      else if (i > len - xfade) env = 0.5 * (1 - Math.cos(Math.PI * (len - i) / xfade));
      out[cursor + i] += Math.max(-0.98, Math.min(0.98, x * 0.5 * env));
    }
    cursor += Math.max(1, len - xfade);
  }

  return { audio: out.subarray(0, cursor + xfade), sampleRate: fs, chosenPath: chosen.map(u => u.id) };
}

