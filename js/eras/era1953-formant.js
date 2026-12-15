// Era 2 (1953): Formant Synthesis — Walter Lawrence PAT (Parallel) & Gunnar Fant OVE I (Cascade)
// Dedicated decoder: decodeEra1953Formant

export function create1953State(fs = 10000) {
  return {
    fs,
    phase: 0,
    prevRad: 0,
    r: [
      { y1: 0, y2: 0 },
      { y1: 0, y2: 0 },
      { y1: 0, y2: 0 },
      { y1: 0, y2: 0 }
    ]
  };
}

function stepResonator(res, x, F, B, fs) {
  const T = 1 / fs;
  const a2 = Math.exp(-2 * Math.PI * B * T);
  const a1 = -2 * Math.exp(-Math.PI * B * T) * Math.cos(2 * Math.PI * F * T);
  const a0 = 1 + a1 + a2;
  const y = a0 * x - a1 * res.y1 - a2 * res.y2;
  res.y2 = res.y1;
  res.y1 = y;
  return y;
}

/**
 * Dedicated Era 2 Decoder: Impulse-invariant 2nd-order resonators
 * supporting both Lawrence's PAT (Parallel) and Fant's OVE I (Cascade).
 */
export function decodeEra1953Formant(
  { f0 = 125, f1 = 520, f2 = 1190, f3 = 2390, b1 = 60, b2 = 90, b3 = 130, av = 1, an = 0, topology = 'cascade', locked = true },
  state,
  outBuf
) {
  const fs = state.fs;
  const N = outBuf.length;
  const B1 = locked ? 60 : b1;
  const B2 = locked ? 90 : b2;
  const B3 = locked ? 130 : b3;

  for (let n = 0; n < N; n++) {
    state.phase += f0 / fs;
    if (state.phase >= 1) state.phase -= 1;
    // Glottal buzz (softened impulse/saw) + hiss noise
    const buzz = state.phase < 0.08 ? Math.sin(Math.PI * state.phase / 0.08) : -0.06;
    const noise = (Math.random() * 2 - 1) * 0.35;
    const exc = av * buzz + an * noise;

    let y;
    if (topology === 'parallel') {
      // Lawrence PAT: parallel F1 - F2 + F3 (alternating polarity)
      const y1 = stepResonator(state.r[0], av * buzz, f1, B1, fs);
      const y2 = stepResonator(state.r[1], av * buzz, f2, B2, fs);
      const y3 = stepResonator(state.r[2], exc, f3, B3, fs);
      y = (y1 - 0.7 * y2 + 0.45 * y3) * 0.45;
    } else {
      // Fant OVE I: cascade R1 -> R2 -> R3 -> R4 + lip radiation
      const y1 = stepResonator(state.r[0], exc, f1, B1, fs);
      const y2 = stepResonator(state.r[1], y1, f2, B2, fs);
      const y3 = stepResonator(state.r[2], y2, f3, B3, fs);
      const y4 = stepResonator(state.r[3], y3, 3500, 200, fs);
      y = (y4 - 0.95 * state.prevRad) * 0.55;
      state.prevRad = y4;
    }

    outBuf[n] = Math.max(-0.98, Math.min(0.98, y));
  }

  return { f0, f1, f2, voicing: av };
}

