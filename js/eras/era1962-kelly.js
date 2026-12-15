// Era 3 (1962): Exact Kelly-Lochbaum (1961 IBM 704 / 1962 Stockholm) Articulatory Waveguide
// Dedicated decoder: decodeEra1962KellyLochbaum

export const NASAL_FIXED_AREAS = [2.40, 3.60, 4.80, 4.20, 2.80, 1.40];

export function create1962State() {
  return {
    fsOut: 10000,
    fsInt: 20000,
    oralCount: 21,
    nasalCount: 6,
    pPlus: new Float64Array(23),
    pMinus: new Float64Array(23),
    nPlus: new Float64Array(8),
    nMinus: new Float64Array(8),
    phase: 0,
    tick: 0,
    prevRad: 0,
    seed36: 123456789n,
    // 4-pole Butterworth 4.2 kHz @ 10 kHz DAC reconstruction filter
    b1: { x1: 0, x2: 0, y1: 0, y2: 0 },
    b2: { x1: 0, x2: 0, y1: 0, y2: 0 }
  };
}

function biquadLPF(sample, st, fc, Q, fs) {
  const w0 = 2 * Math.PI * fc / fs;
  const alpha = Math.sin(w0) / (2 * Q);
  const cosW = Math.cos(w0);
  const a0 = 1 + alpha;
  const b0 = ((1 - cosW) / 2) / a0;
  const b1 = (1 - cosW) / a0;
  const b2 = b0;
  const a1 = (-2 * cosW) / a0;
  const a2 = (1 - alpha) / a0;
  const y = b0 * sample + b1 * st.x1 + b2 * st.x2 - a1 * st.y1 - a2 * st.y2;
  st.x2 = st.x1; st.x1 = sample;
  st.y2 = st.y1; st.y1 = y;
  return y;
}

function glottalPulse1961(phi) {
  const Tp = 0.40, Tn = 0.16;
  if (phi < Tp) return 0.5 * (1 - Math.cos((Math.PI * phi) / Tp));
  if (phi < Tp + Tn) return Math.cos((Math.PI * (phi - Tp)) / (2 * Tn));
  return 0;
}

/**
 * Dedicated Era 3 Decoder: Exact 1-multiply half-sample staggered Kelly-Lochbaum
 * waveguide (21 oral + 6+1 nasal @ Junction 11) + 12-bit 10 kHz DAC + 4.2 kHz LPF.
 */
export function decodeEra1962KellyLochbaum(
  { area21, velumArea = 0, f0 = 130, glottalGain = 1, noiseGain = 0, gamma = 0.995, locked = true },
  state,
  outBuf10k
) {
  const N = outBuf10k.length;
  const gLoss = locked ? 0.995 : gamma;
  const A = area21;
  const An = [velumArea, ...NASAL_FIXED_AREAS];

  for (let n = 0; n < N; n++) {
    let rad20k = 0;
    for (let sub = 0; sub < 2; sub++) {
      state.phase += f0 / state.fsInt;
      if (state.phase >= 1) state.phase -= 1;

      const ug = glottalGain * glottalPulse1961(state.phase);
      // 36-bit IBM 704 LCG noise
      state.seed36 = (state.seed36 * 3125n) & 0xFFFFFFFFFn;
      const uNoise = (Number(state.seed36) / 34359738368.0 - 1.0) * noiseGain * 0.25;

      const even = (state.tick % 2) === 0;
      if (even) {
        // Glottal boundary i=0
        state.pPlus[1] = ug + 0.75 * state.pMinus[1];
        // Odd oral junctions (1,3,5,7,9, 11[velum], 13,15,17,19)
        for (let i = 1; i <= 19; i += 2) {
          if (i === 11) {
            const Asum = A[10] + A[11] + An[0];
            const a1 = (2 * A[10]) / Asum, a2 = (2 * A[11]) / Asum, a3 = (2 * An[0]) / Asum;
            const Pj = a1 * state.pPlus[11] + a2 * state.pMinus[12] + a3 * state.nMinus[1];
            state.pMinus[11] = gLoss * (Pj - state.pPlus[11]);
            state.pPlus[12]  = gLoss * (Pj - state.pMinus[12]);
            state.nPlus[1]   = gLoss * (Pj - state.nMinus[1]);
          } else {
            const k = (A[i - 1] - A[i]) / (A[i - 1] + A[i]);
            const w = k * (state.pPlus[i] - state.pMinus[i + 1]);
            state.pPlus[i + 1] = gLoss * (state.pPlus[i] + w);
            state.pMinus[i]    = gLoss * (state.pMinus[i + 1] + w);
          }
        }
        // Inject alveolar fricative noise at Section 17
        state.pPlus[17] += uNoise;
        // Odd nasal junctions (1,3,5)
        for (let j = 1; j <= 5; j += 2) {
          const k = (An[j - 1] - An[j]) / (An[j - 1] + An[j]);
          const w = k * (state.nPlus[j] - state.nMinus[j + 1]);
          state.nPlus[j + 1] = gLoss * (state.nPlus[j] + w);
          state.nMinus[j]    = gLoss * (state.nMinus[j + 1] + w);
        }
      } else {
        // Even oral junctions (2,4,...,20)
        for (let i = 2; i <= 20; i += 2) {
          const k = (A[i - 1] - A[i]) / (A[i - 1] + A[i]);
          const w = k * (state.pPlus[i] - state.pMinus[i + 1]);
          state.pPlus[i + 1] = gLoss * (state.pPlus[i] + w);
          state.pMinus[i]    = gLoss * (state.pMinus[i + 1] + w);
        }
        // Even nasal junctions (2,4)
        for (let j = 2; j <= 4; j += 2) {
          const k = (An[j - 1] - An[j]) / (An[j - 1] + An[j]);
          const w = k * (state.nPlus[j] - state.nMinus[j + 1]);
          state.nPlus[j + 1] = gLoss * (state.nPlus[j] + w);
          state.nMinus[j]    = gLoss * (state.nMinus[j + 1] + w);
        }
        // Lip & Nostril boundaries
        const rL = -0.85;
        state.pMinus[21] = rL * state.pPlus[21];
        state.nMinus[6]  = rL * state.nPlus[6];
      }

      const pRad = (1 - 0.85) * (state.pPlus[21] + state.nPlus[6]);
      rad20k = pRad - 0.95 * state.prevRad;
      state.prevRad = pRad;
      state.tick++;
    }

    // 12-bit DAC quantization + 4-pole Butterworth 4.2 kHz @ 10 kHz
    const clamped = Math.max(-1, Math.min(1, rad20k * 45.0));
    const q12 = locked ? Math.round(clamped * 2047) / 2047 : clamped;
    const f1 = biquadLPF(q12, state.b1, 4200, 0.5412, 10000);
    const f2 = biquadLPF(f1, state.b2, 4200, 1.3066, 10000);
    outBuf10k[n] = f2;
  }

  return { f0, f1: 300 + (area21[20] / 8) * 500, f2: 1200, voicing: glottalGain };
}
