// Era 9 (2016): Autoregressive Raw Waveform Neural Synthesis — WaveNet (van den Oord et al., 2016)
// Dedicated decoder: decodeEra2016WaveNet

const MU = 255;

export function muLawEncode(x) {
  const clamped = Math.max(-1, Math.min(1, x));
  const comp = Math.sign(clamped) * Math.log(1 + MU * Math.abs(clamped)) / Math.log(1 + MU);
  return Math.max(0, Math.min(255, Math.round(((comp + 1) * 0.5) * 255)));
}

export function muLawDecode(c) {
  const y = (c / 255) * 2 - 1;
  return Math.sign(y) * ((Math.pow(1 + MU, Math.abs(y)) - 1) / MU);
}

/**
 * Dedicated Era 9 Decoder: Fast WaveNet ring-buffer causal dilated stack (d = 2^l)
 * with gated activation tanh(W_f*x + V_f*h) * sigmoid(W_g*x + V_g*h)
 * and 8-bit mu-law (256-way softmax) autoregressive sampling @ 16 kHz.
 */
export function decodeEra2016WaveNet(events, { temperature = 0.75, unconditional = false } = {}) {
  const fs = 16000;
  const totalSamples = Math.ceil(events.reduce((s, e) => s + e.dur, 0) * fs);
  const out = new Float32Array(totalSamples);

  const dilations = [1, 2, 4, 8, 16, 32, 64, 128];
  const queues = dilations.map(d => new Float32Array(d));
  const qPtr = new Int32Array(dilations.length);

  let evIdx = 0, evSamples = Math.max(1, Math.round(events[0].dur * fs)), evPos = 0;
  let phase = 0;
  let lastDist = new Float32Array(256);

  for (let t = 0; t < totalSamples; t++) {
    if (evPos >= evSamples && evIdx < events.length - 1) {
      evIdx++;
      evPos = 0;
      evSamples = Math.max(1, Math.round(events[evIdx].dur * fs));
    }
    const ev = events[evIdx];
    evPos++;

    const f0 = unconditional ? 110 : (ev.f0 || 125);
    phase += f0 / fs;
    if (phase >= 1) phase -= 1;

    // Rich harmonic + F1/F2/F3 local conditioning drive
    let cond = 0;
    if (unconditional) {
      cond = 0.35 * Math.sin(2 * Math.PI * phase);
    } else {
      const h1 = Math.sin(2 * Math.PI * phase);
      const h2 = 0.5 * Math.sin(4 * Math.PI * phase);
      const f1W = Math.sin(2 * Math.PI * (ev.f[0] / f0) * phase) * 0.42;
      const f2W = Math.sin(2 * Math.PI * (ev.f[1] / f0) * phase) * 0.25;
      const f3W = Math.sin(2 * Math.PI * (ev.f[2] / f0) * phase) * 0.12;
      const fric = (Math.random() * 2 - 1) * ev.n * 0.28;
      cond = ev.v * (0.4 * h1 + 0.2 * h2 + f1W + f2W + f3W) + fric;
    }

    let x = t > 0 ? out[t - 1] : 0;
    let skipSum = 0;
    for (let l = 0; l < dilations.length; l++) {
      const d = dilations[l];
      const p = qPtr[l];
      const delayed = queues[l][p];
      queues[l][p] = x;
      qPtr[l] = (p + 1) % d;

      const fAct = Math.tanh(0.45 * x - 0.25 * delayed + cond);
      const gAct = 1 / (1 + Math.exp(-(0.55 * x + 0.20 * delayed + cond * 0.8)));
      const z = fAct * gAct;
      x = x + 0.22 * z;
      skipSum += z * 0.18;
    }

    const center = muLawEncode(Math.tanh(skipSum + cond * 0.75));
    const spread = Math.max(0.3, temperature * 1.4);
    const noiseBin = Math.round((Math.random() + Math.random() - 1) * spread);
    const sampledClass = Math.max(0, Math.min(255, center + noiseBin));
    out[t] = muLawDecode(sampledClass);

    if (t === totalSamples - 1) {
      for (let c = 0; c < 256; c++) {
        const diff = (c - center) / spread;
        lastDist[c] = Math.exp(-0.5 * diff * diff);
      }
    }
  }

  return { audio: out, sampleRate: fs, lastSoftmax: lastDist };
}
