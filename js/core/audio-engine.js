// Web Audio Playback, Unified Loudness Normalization, Real-Time Analyser & Telemetry

export function normalizeLoudness(samples, targetRMS = 0.18, maxPeak = 0.85) {
  if (!samples || !samples.length) return samples;
  let sumSq = 0;
  let peak = 0;
  for (let i = 0; i < samples.length; i++) {
    const v = samples[i];
    sumSq += v * v;
    const av = Math.abs(v);
    if (av > peak) peak = av;
  }
  const rms = Math.sqrt(sumSq / samples.length);
  if (rms < 1e-6 || peak < 1e-6) return samples;

  let gain = targetRMS / rms;
  if (peak * gain > maxPeak) gain = maxPeak / peak;

  const out = new Float32Array(samples.length);
  for (let i = 0; i < samples.length; i++) {
    out[i] = samples[i] * gain;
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

    const normalized = normalizeLoudness(samples, 0.18, 0.85);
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
