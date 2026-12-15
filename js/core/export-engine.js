// Vanilla JS Offline Multi-Format Audio Export Engine (RIFF/WAVE + OGG/WebM Opus)

export function resampleLinear(samples, srcRate, dstRate) {
  if (srcRate === dstRate) return samples;
  const ratio = srcRate / dstRate;
  const outLen = Math.max(1, Math.round(samples.length / ratio));
  const out = new Float32Array(outLen);
  for (let i = 0; i < outLen; i++) {
    const pos = i * ratio;
    const idx = Math.floor(pos);
    const frac = pos - idx;
    const s0 = samples[idx] || 0;
    const s1 = samples[Math.min(samples.length - 1, idx + 1)] || 0;
    out[i] = s0 + (s1 - s0) * frac;
  }
  return out;
}

export function encodeWAV16(samples, sampleRate) {
  const numSamples = samples.length;
  const buf = new ArrayBuffer(44 + numSamples * 2);
  const view = new DataView(buf);
  const writeStr = (off, str) => {
    for (let i = 0; i < str.length; i++) view.setUint8(off + i, str.charCodeAt(i));
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + numSamples * 2, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // Mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, numSamples * 2, true);

  let off = 44;
  for (let i = 0; i < numSamples; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(off, s < 0 ? s * 0x8000 : s * 0x7FFF, true);
    off += 2;
  }
  return new Blob([buf], { type: 'audio/wav' });
}

export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export async function exportOpusBlob(samples, sampleRate) {
  const ctx = new (window.AudioContext || window.webkitAudioContext)();
  const audioBuf = ctx.createBuffer(1, samples.length, sampleRate);
  audioBuf.getChannelData(0).set(samples);

  const src = ctx.createBufferSource();
  src.buffer = audioBuf;
  const dest = ctx.createMediaStreamDestination();
  src.connect(dest);

  const mime = MediaRecorder.isTypeSupported('audio/ogg; codecs=opus')
    ? 'audio/ogg; codecs=opus'
    : 'audio/webm; codecs=opus';

  return new Promise((resolve) => {
    const rec = new MediaRecorder(dest.stream, { mimeType: mime });
    const chunks = [];
    rec.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
    rec.onstop = () => {
      ctx.close();
      resolve({ blob: new Blob(chunks, { type: mime }), ext: mime.includes('ogg') ? 'ogg' : 'webm' });
    };
    rec.start();
    src.start();
    src.onended = () => setTimeout(() => rec.stop(), 80);
  });
}

