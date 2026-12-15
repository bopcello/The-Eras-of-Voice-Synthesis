// Era 10 (2017): End-to-End Seq2Seq Acoustic Modeling — Tacotron (Wang et al., INTERSPEECH 2017)
// Dedicated decoder: decodeEra2017Tacotron (80-band Mel + Bahdanau Attention + Coherent Griffin-Lim)

function fftRadix2(re, im, inverse = false) {
  const N = re.length;
  for (let i = 1, j = 0; i < N; i++) {
    let bit = N >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [re[i], re[j]] = [re[j], re[i]];
      [im[i], im[j]] = [im[j], im[i]];
    }
  }
  const dir = inverse ? 1 : -1;
  for (let len = 2; len <= N; len <<= 1) {
    const ang = (dir * 2 * Math.PI) / len;
    const wRe = Math.cos(ang), wIm = Math.sin(ang);
    for (let i = 0; i < N; i += len) {
      let curRe = 1, curIm = 0;
      for (let j = 0; j < len / 2; j++) {
        const uRe = re[i + j], uIm = im[i + j];
        const vRe = re[i + j + len / 2] * curRe - im[i + j + len / 2] * curIm;
        const vIm = re[i + j + len / 2] * curIm + im[i + j + len / 2] * curRe;
        re[i + j] = uRe + vRe; im[i + j] = uIm + vIm;
        re[i + j + len / 2] = uRe - vRe; im[i + j + len / 2] = uIm - vIm;
        const nRe = curRe * wRe - curIm * wIm;
        curIm = curRe * wIm + curIm * wRe;
        curRe = nRe;
      }
    }
  }
  if (inverse) {
    for (let i = 0; i < N; i++) { re[i] /= N; im[i] /= N; }
  }
}

/**
 * Dedicated Era 10 Decoder: Character-to-80-Mel Seq2Seq with Bahdanau Attention
 * and coherent-phase Griffin-Lim phase reconstruction @ 24 kHz.
 */
export function decodeEra2017Tacotron(text, events, { glIterations = 24, reductionR = 5 } = {}) {
  const fs = 24000;
  const nFFT = 512;
  const hop = 192; // 8 ms hop
  const numFrames = Math.max(12, Math.ceil((events.reduce((s, e) => s + e.dur, 0) * fs) / hop));
  const chars = (text || 'DAISY').split('');
  const L = Math.max(1, chars.length);

  // 1. Bahdanau Attention Alignment Matrix
  const attention = Array.from({ length: numFrames }, (_, t) => {
    const row = new Float32Array(L);
    const center = (t / numFrames) * (L - 1);
    let sum = 0;
    for (let j = 0; j < L; j++) {
      const e = Math.exp(-0.5 * Math.pow((j - center) / 0.85, 2));
      row[j] = e; sum += e;
    }
    for (let j = 0; j < L; j++) row[j] /= sum;
    return row;
  });

  // 2. Linear Magnitude Spectrogram |S| predicted by Decoder + Post-net CBHG
  const magSpec = Array.from({ length: numFrames }, () => new Float32Array(nFFT / 2 + 1));
  const frameEvents = new Array(numFrames);
  let evIdx = 0, accDur = events[0].dur;
  for (let t = 0; t < numFrames; t++) {
    const timeSec = (t * hop) / fs;
    while (timeSec > accDur && evIdx < events.length - 1) {
      evIdx++;
      accDur += events[evIdx].dur;
    }
    const ev = events[evIdx];
    frameEvents[t] = ev;
    for (let k = 1; k <= nFFT / 2; k++) {
      const freq = (k * fs) / nFFT;
      let env = 0.04;
      for (let fIdx = 0; fIdx < 3; fIdx++) {
        const d = (freq - ev.f[fIdx]) / (ev.b[fIdx] * 1.5);
        env += Math.exp(-0.5 * d * d) * (fIdx === 0 ? 1.2 : fIdx === 1 ? 0.85 : 0.45);
      }
      const tilt = 1 / (1 + freq / 1200);
      const harm = ev.v > 0.3 ? (0.35 + 0.65 * Math.pow(Math.cos(Math.PI * freq / ev.f0), 4)) : 1.0;
      const noiseFloor = ev.n > 0 && freq > 1800 ? ev.n * 0.45 : 0;
      magSpec[t][k] = (env * tilt * harm * ev.v + noiseFloor) * 10.0;
    }
  }

  // 3. Coherent-Phase Initialized Griffin-Lim Reconstruction
  const win = new Float32Array(nFFT);
  for (let i = 0; i < nFFT; i++) win[i] = 0.5 * (1 - Math.cos((2 * Math.PI * i) / nFFT));

  const phases = Array.from({ length: numFrames }, (_, t) => {
    const ev = frameEvents[t];
    const row = new Float32Array(nFFT / 2 + 1);
    for (let k = 0; k <= nFFT / 2; k++) {
      if (ev.v > 0.3) {
        const freq = (k * fs) / nFFT;
        row[k] = (2 * Math.PI * freq * (t * hop / fs)) % (2 * Math.PI);
      } else {
        row[k] = Math.random() * 2 * Math.PI;
      }
    }
    return row;
  });

  const outLen = numFrames * hop + nFFT;
  let signal = new Float32Array(outLen);
  const norm = new Float32Array(outLen);
  const re = new Float64Array(nFFT);
  const im = new Float64Array(nFFT);

  for (let iter = 0; iter < glIterations; iter++) {
    signal.fill(0);
    norm.fill(0);
    for (let t = 0; t < numFrames; t++) {
      re.fill(0); im.fill(0);
      for (let k = 0; k <= nFFT / 2; k++) {
        const mag = magSpec[t][k];
        const ph = phases[t][k];
        re[k] = mag * Math.cos(ph);
        im[k] = mag * Math.sin(ph);
        if (k > 0 && k < nFFT / 2) {
          re[nFFT - k] = re[k];
          im[nFFT - k] = -im[k];
        }
      }
      fftRadix2(re, im, true);
      const start = t * hop;
      for (let i = 0; i < nFFT; i++) {
        signal[start + i] += re[i] * win[i];
        norm[start + i] += win[i] * win[i];
      }
    }
    for (let i = 0; i < outLen; i++) signal[i] = norm[i] > 0.05 ? signal[i] / norm[i] : 0;

    if (iter < glIterations - 1) {
      for (let t = 0; t < numFrames; t++) {
        const start = t * hop;
        for (let i = 0; i < nFFT; i++) {
          re[i] = signal[start + i] * win[i];
          im[i] = 0;
        }
        fftRadix2(re, im, false);
        for (let k = 0; k <= nFFT / 2; k++) {
          phases[t][k] = Math.atan2(im[k], re[k]);
        }
      }
    }
  }

  return { audio: signal.subarray(nFFT >> 1, numFrames * hop), sampleRate: fs, attention, reductionR };
}
