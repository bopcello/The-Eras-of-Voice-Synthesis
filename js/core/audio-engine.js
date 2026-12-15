// Web Audio Playback, Real-Time Analyser & Timeline Telemetry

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

    const buf = ctx.createBuffer(1, samples.length, sampleRate);
    buf.getChannelData(0).set(samples);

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

