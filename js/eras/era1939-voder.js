// Era 1 (1939): Bell Labs Voder & Channel Vocoder (Dudley, Riesz, & Watkins 1939)
// Dedicated decoder: decodeEra1939Voder

export const VODER_BANDS = [
  { fc: 250,  bw: 250 },
  { fc: 425,  bw: 280 },
  { fc: 625,  bw: 300 },
  { fc: 875,  bw: 320 },
  { fc: 1175, bw: 350 },
  { fc: 1525, bw: 420 },
  { fc: 2000, bw: 550 },
  { fc: 2650, bw: 750 },
  { fc: 3600, bw: 1100 },
  { fc: 5600, bw: 2400 }
];

function makeBandpassBiquad(fc, bw, fs) {
  const w0 = 2 * Math.PI * Math.min(fc, fs * 0.45) / fs;
  const Q = Math.max(0.5, fc / bw);
  const alpha = Math.sin(w0) / (2 * Q);
  const b0 = alpha, b1 = 0, b2 = -alpha;
  const a0 = 1 + alpha, a1 = -2 * Math.cos(w0), a2 = 1 - alpha;
  return { b0: b0 / a0, b1: b1 / a0, b2: b2 / a0, a1: a1 / a0, a2: a2 / a0 };
}

export function create1939State(fs = 16000) {
  return {
    fs,
    phase: 0,
    stopBurst: 0,
    filters: VODER_BANDS.map(b => {
      const c = makeBandpassBiquad(b.fc, b.bw, fs);
      return { c, z1: 0, z2: 0, z3: 0, z4: 0 };
    })
  };
}

/**
 * Converts phoneme target formants into 10 Voder key gains [0..1] for automated Daisy Bell playback.
 */
export function phonemeToVoderKeys(ev) {
  const keys = new Float32Array(10);
  if (ev.v === 0 && ev.n === 0) return keys;
  for (let i = 0; i < 10; i++) {
    const fc = VODER_BANDS[i].fc;
    let g = 0.05;
    for (let k = 0; k < 3; k++) {
      const d = (fc - ev.f[k]) / (ev.b[k] * 2.2);
      g += Math.exp(-0.5 * d * d) * (k === 0 ? 0.95 : k === 1 ? 0.75 : 0.45);
    }
    if (ev.n > 0 && i >= 6) g += ev.n * 0.7;
    keys[i] = Math.min(1, g);
  }
  return keys;
}

/**
 * Dedicated Era 1 Decoder: 10-band 4th-order Butterworth parallel filter bank
 * driven by relaxation-oscillator buzz + gas-discharge hiss.
 */
export function decodeEra1939Voder({ keys10, wristBar = 1.0, footPedalHz = 125, stopKey = 0, locked = true }, state, outBuf) {
  const fs = state.fs;
  const N = outBuf.length;
  if (stopKey > 0) state.stopBurst = Math.floor(0.025 * fs);

  for (let n = 0; n < N; n++) {
    // Relaxation oscillator ("buzz"): asymmetric sawtooth with soft vacuum-tube saturation
    state.phase += footPedalHz / fs;
    if (state.phase >= 1) state.phase -= 1;
    const rawSaw = 1 - 2 * state.phase;
    const buzz = Math.tanh(1.8 * rawSaw);

    // Gas-discharge tube ("hiss")
    const hiss = (Math.random() * 2 - 1) * 0.75;
    const burst = state.stopBurst > 0 ? (state.stopBurst--, (Math.random() * 2 - 1) * 1.4) : 0;

    const exc = wristBar * buzz + (1 - wristBar) * hiss + burst;

    let sum = 0;
    for (let k = 0; k < 10; k++) {
      const flt = state.filters[k];
      const { b0, b1, b2, a1, a2 } = flt.c;
      // Stage 1
      const y1 = b0 * exc + flt.z1;
      flt.z1 = b1 * exc - a1 * y1 + flt.z2;
      flt.z2 = b2 * exc - a2 * y1;
      // Stage 2 (4th-order cascade)
      const y2 = b0 * y1 + flt.z3;
      flt.z3 = b1 * y1 - a1 * y2 + flt.z4;
      flt.z4 = b2 * y1 - a2 * y2;

      const sign = (k % 2 === 0) ? 1 : -1;
      sum += sign * keys10[k] * y2;
    }
    outBuf[n] = Math.max(-0.98, Math.min(0.98, sum * (locked ? 0.55 : 0.7)));
  }

  // Return telemetry for 3D head
  const f1Est = 250 + keys10[1] * 450 + keys10[2] * 250;
  return { f0: footPedalHz, f1: f1Est, f2: 1200 + keys10[5] * 1000, voicing: wristBar };
}

