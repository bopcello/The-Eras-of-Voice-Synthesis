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
export function decodeEra2016WaveNet(events, { temperature = 0.85, unconditional = false } = {}) {
  const fs = 16000;
  const totalSamples = Math.ceil(events.reduce((s, e) => s + e.dur, 0) * fs);
  const out = new Float32Array(totalSamples);

  // Build local conditioning h_t (upsampled F0, F1, F2, voicing)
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

    phase += (unconditional ? 110 : ev.f0) / fs;
    if (phase >= 1) phase -= 1;

    // Local conditioning drive + causal dilated ring-buffer residual stack
    let x = t > 0 ? out[t - 1] : 0;
    let skipSum = 0;
    const cond = unconditional
      ? 0.25 * Math.sin(2 * Math.PI * phase)
      : (ev.v * Math.sin(2 * Math.PI * phase) * 0.45 +
         ev.v * Math.sin(2 * Math.PI * (ev.f[0] / ev.f0) * phase) * 0.28 +
         ev.v * Math.sin(2 * Math.PI * (ev.f[1] / ev.f0) * phase) * 0.15 +
         (Math.random() * 2 - 1) * ev.n * 0.25);

    for (let l = 0; l < dilations.length; l++) {
      const d = dilations[l];
      const p = qPtr[l];
      const delayed = queues[l][p];
      queues[l][p] = x;
      qPtr[l] = (p + 1) % d;

      // Gated activation: tanh(Wf*x + Vf*h) * sigmoid(Wg*x + Vg*h)
      const fAct = Math.tanh(0.55 * x - 0.35 * delayed + cond);
      const gAct = 1 / (1 + Math.exp(-(0.65 * x + 0.25 * delayed + cond * 0.8)));
      const z = fAct * gAct;
      x = x + 0.25 * z;
      skipSum += z * 0.18;
    }

    // 256-way mu-law quantization + temperature-scaled stochastic sampling
    const center = muLawEncode(Math.tanh(skipSum + cond * 0.6));
    const spread = Math.max(0.5, temperature * 2.2);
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

