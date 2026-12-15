// Era 4 (1967–1971): Linear Predictive Coding (Itakura-Saito PARCOR & Atal-Hanauer LPC)
// Dedicated decoder: decodeEra1971LPC

export function create1971State(fs = 10000, order = 10) {
  return {
    fs,
    order,
    phase: 0,
    b: new Float64Array(order + 2)
  };
}

/**
 * Levinson-Durbin autocorrelation recursion: computes PARCOR reflection coefficients k[1..p]
 * from a windowed speech frame (used by Live Mic LPC Analyzer).
 */
export function computePARCOR(frame, order = 10) {
  const N = frame.length;
  const R = new Float64Array(order + 1);
  for (let lag = 0; lag <= order; lag++) {
    let sum = 0;
    for (let i = 0; i < N - lag; i++) sum += frame[i] * frame[i + lag];
    R[lag] = sum;
  }
  if (R[0] < 1e-8) return { k: new Float64Array(order), gain: 0 };

  const k = new Float64Array(order);
  let a = new Float64Array(order + 1);
  let E = R[0];
  for (let m = 1; m <= order; m++) {
    let sum = R[m];
    for (let j = 1; j < m; j++) sum -= a[j] * R[m - j];
    const km = Math.max(-0.99, Math.min(0.99, sum / E));
    k[m - 1] = km;
    const aNew = new Float64Array(order + 1);
    aNew[m] = km;
    for (let j = 1; j < m; j++) aNew[j] = a[j] - km * a[m - j];
    a = aNew;
    E *= (1 - km * km);
  }
  return { k, gain: Math.sqrt(Math.max(1e-8, E / N)) };
}

/**
 * Converts formant frequencies (F1, F2, F3) into stable 10-pole PARCOR coefficients.
 */
export function formantsToPARCOR(f1, f2, f3, fs = 10000) {
  const poles = [
    { f: f1, bw: 70 },
    { f: f2, bw: 100 },
    { f: f3, bw: 140 },
    { f: 3400, bw: 220 },
    { f: 4200, bw: 300 }
  ];
  // Expand 5 conjugate pole pairs -> a[0..10]
  let a = [1];
  for (const p of poles) {
    const r = Math.exp(-Math.PI * p.bw / fs);
    const c1 = -2 * r * Math.cos((2 * Math.PI * p.f) / fs);
    const c2 = r * r;
    const next = new Array(a.length + 2).fill(0);
    for (let i = 0; i < a.length; i++) {
      next[i] += a[i];
      next[i + 1] += a[i] * c1;
      next[i + 2] += a[i] * c2;
    }
    a = next;
  }
  // Step-down to PARCOR k[0..9]
  const k = new Float64Array(10);
  let cur = a.slice();
  for (let m = 10; m >= 1; m--) {
    const km = Math.max(-0.98, Math.min(0.98, -cur[m]));
    k[m - 1] = km;
    const prev = new Array(m).fill(0);
    const denom = Math.max(1e-6, 1 - km * km);
    for (let j = 1; j < m; j++) prev[j] = (cur[j] + km * cur[m - j]) / denom;
    prev[0] = 1;
    cur = prev;
  }
  return k;
}

/**
 * Dedicated Era 4 Decoder: Itakura-Saito PARCOR All-Pole Lattice Filter
 * with Atal-Hanauer pitch-period impulse train / white noise excitation.
 */
export function decodeEra1971LPC({ parcorK, gainG = 0.25, f0 = 125, voiced = 1, locked = true }, state, outBuf) {
  const fs = state.fs;
  const p = Math.min(parcorK.length, state.order);
  const N = outBuf.length;

  for (let n = 0; n < N; n++) {
    state.phase += f0 / fs;
    let exc;
    if (voiced >= 0.5) {
      if (state.phase >= 1) {
        state.phase -= 1;
        exc = 2.6;
      } else {
        exc = -0.05;
      }
    } else {
      exc = (Math.random() * 2 - 1) * 0.6;
    }

    // Itakura-Saito backward-prediction lattice
    let f = gainG * exc;
    for (let m = p; m >= 1; m--) {
      const km = locked ? Math.round(parcorK[m - 1] * 16) / 16 : parcorK[m - 1]; // 5-bit LPC-10 quantization when locked
      f = f - km * state.b[m - 1];
      state.b[m] = state.b[m - 1] + km * f;
    }
    state.b[0] = f;
    outBuf[n] = Math.max(-0.98, Math.min(0.98, f * 0.45));
  }

  return { f0, f1: 500, f2: 1400, voicing: voiced };
}

