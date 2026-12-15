// Era 5 (1980): Dennis H. Klatt Cascade/Parallel Formant Synthesizer (KLSYN80, JASA 1980)
// Modeled after chdh/klatt-syn reference architecture
// Dedicated decoder: decodeEra1980Klatt

export function create1980State(fs = 10000) {
  const mk = () => ({ y1: 0, y2: 0, x1: 0, x2: 0 });
  return {
    fs,
    phase: 0,
    prevRad: 0,
    rgp: mk(), rgz: mk(),
    rnz: mk(), rnp: mk(),
    rc: [mk(), mk(), mk(), mk(), mk()],
    rp: [mk(), mk(), mk(), mk(), mk(), mk()]
  };
}

function klattRes(st, x, F, B, fs) {
  const T = 1 / fs;
  const C = -Math.exp(-2 * Math.PI * B * T);
  const Bcoef = 2 * Math.exp(-Math.PI * B * T) * Math.cos(2 * Math.PI * F * T);
  const A = 1 - Bcoef - C;
  const y = A * x + Bcoef * st.y1 + C * st.y2;
  st.y2 = st.y1; st.y1 = y;
  return y;
}

function klattAntiRes(st, x, F, B, fs) {
  const T = 1 / fs;
  const C = -Math.exp(-2 * Math.PI * B * T);
  const Bcoef = 2 * Math.exp(-Math.PI * B * T) * Math.cos(2 * Math.PI * F * T);
  const A = Math.max(1e-5, 1 - Bcoef - C);
  const y = (1 / A) * x + (-Bcoef / A) * st.x1 + (-C / A) * st.x2;
  st.x2 = st.x1; st.x1 = x;
  return y;
}

function dbToLin(db) {
  return db <= 0 ? 0 : Math.pow(10, (db - 60) / 20);
}

/**
 * Dedicated Era 5 Decoder: KLSYN80 Hybrid Cascade/Parallel Formant Synthesizer
 * Impulse train -> RGP (0 Hz, 100 Hz) glottal shaper -> R1..R5 cascade (sonorants)
 * and parallel A1..A6 frication branch, followed by 1 - z^-1 lip radiation.
 */
export function decodeEra1980Klatt(
  { f0 = 125, f1 = 520, f2 = 1190, f3 = 2390, b1 = 60, b2 = 90, b3 = 130, av = 60, ah = 0, af = 0, fnz = 270, fnp = 270, sw = 0 },
  state,
  outBuf
) {
  const fs = state.fs;
  const N = outBuf.length;
  const gV = dbToLin(av), gH = dbToLin(ah), gF = dbToLin(af);

  for (let n = 0; n < N; n++) {
    state.phase += f0 / fs;
    let imp = 0;
    if (state.phase >= 1) {
      state.phase -= 1;
      imp = 1.0;
    }

    // Authentic KLSYN80 glottal source: impulse train shaped by RGP (0 Hz, 100 Hz)
    // Giving -12 dB/oct natural glottal rolloff (canceled to -6 dB/oct by lip radiation 1 - z^-1)
    const glot = klattRes(state.rgp, imp, 0, 100, fs) * gV * 18.0;
    const asp = (Math.random() * 2 - 1) * gH * 0.25;
    const fric = (Math.random() * 2 - 1) * gF * 0.35;

    // Cascade branch (sonorants: vowels, glides, nasals)
    let cas = 0;
    if (sw === 0) {
      let x = glot + asp;
      if (Math.abs(fnz - fnp) > 10) {
        x = klattAntiRes(state.rnz, x, fnz, 100, fs);
        x = klattRes(state.rnp, x, fnp, 100, fs);
      }
      x = klattRes(state.rc[0], x, f1, b1, fs);
      x = klattRes(state.rc[1], x, f2, b2, fs);
      x = klattRes(state.rc[2], x, f3, b3, fs);
      x = klattRes(state.rc[3], x, 3300, 220, fs);
      x = klattRes(state.rc[4], x, 3850, 280, fs);
      cas = x;
    }

    // Parallel branch (driven purely by frication noise when sw=0, or full parallel when sw=1)
    let par = 0;
    if (gF > 0.001 || sw === 1) {
      const pIn = fric + (sw === 1 ? glot * 0.2 : 0);
      par =
        klattRes(state.rp[1], pIn, f2, b2, fs) * 0.25 -
        klattRes(state.rp[2], pIn, f3, b3, fs) * 0.45 +
        klattRes(state.rp[3], pIn, 3800, 350, fs) * 0.75 +
        pIn * 0.12;
    }

    const sum = cas + par;
    const rad = (sum - state.prevRad) * 1.5;
    state.prevRad = sum;
    outBuf[n] = Math.max(-0.98, Math.min(0.98, rad));
  }

  return { f0, f1, f2, voicing: gV };
}
