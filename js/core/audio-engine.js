// Web Audio Playback, Active-RMS Loudness Normalization, Real-Time Analyser & Telemetry

export function normalizeLoudness(samples, targetRMS = 0.22) {
  if (!samples || !samples.length) return samples;
  let peak = 0;
  for (let i = 0; i < samples.length; i++) {
    const av = Math.abs(samples[i]);
    if (av > peak) peak = av;
  }
  if (peak < 1e-6) return samples;

  const out = Float32Array.from(samples);
  const norm = Math.tanh(0.85);
  for (let pass = 0; pass < 2; pass++) {
    let p = 0;
    for (let i = 0; i < out.length; i++) p = Math.max(p, Math.abs(out[i]));
    if (p < 1e-6) return out;
    const thresh = p * 0.02;
    let sumSq = 0, activeCount = 0;
    for (let i = 0; i < out.length; i++) {
      if (Math.abs(out[i]) > thresh) { sumSq += out[i] * out[i]; activeCount++; }
    }
    const rms = activeCount > 0 ? Math.sqrt(sumSq / activeCount) : p * 0.5;
    if (rms < 1e-6) return out;
    const gain = targetRMS / rms;
    for (let i = 0; i < out.length; i++) {
      out[i] = Math.tanh((out[i] * gain) * 0.85) / norm;
    }
  }
  return out;
}

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.analyser = null;
    this.curSource = null;
    this.telemetryTrack = [];
    this.playStartCtxTime = 0;
    this.isPlaying = false;
  }

  ensureContext() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AC();
      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 512;
      this.analyser.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
    return this.ctx;
  }

  stop() {
    if (this.curSource) {
      try { this.curSource.stop(); } catch (_) {}
      this.curSource = null;
    }
    this.isPlaying = false;
  }

  playBuffer(samples, sampleRate, telemetryTrack = []) {
    const ctx = this.ensureContext();
    this.stop();

    const normalized = normalizeLoudness(samples, 0.22);
    const buf = ctx.createBuffer(1, normalized.length, sampleRate);
    buf.getChannelData(0).set(normalized);

    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.connect(this.analyser);
    this.telemetryTrack = telemetryTrack;
    this.playStartCtxTime = ctx.currentTime;
    this.isPlaying = true;
    this.curSource = src;

    src.onended = () => {
      this.isPlaying = false;
    };
    src.start();
  }

  getLiveTelemetry() {
    if (!this.isPlaying || !this.ctx || !this.telemetryTrack.length) return null;
    const elapsed = this.ctx.currentTime - this.playStartCtxTime;
    let acc = 0;
    for (const seg of this.telemetryTrack) {
      acc += seg.dur;
      if (elapsed <= acc) return seg;
    }
    return null;
  }

  getTimeAndFreq(timeOut, freqOut) {
    if (!this.analyser) return;
    this.analyser.getFloatTimeDomainData(timeOut);
    this.analyser.getByteFrequencyData(freqOut);
  }
}
