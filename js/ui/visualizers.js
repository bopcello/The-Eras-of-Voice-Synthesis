// Dual Oscilloscope, Real-Time FFT Spectrum & Era-Specific Visualizers

export function drawOscilloscope(canvas, samples) {
  const ctx = canvas.getContext('2d');
  const w = canvas.width, h = canvas.height;
  ctx.fillStyle = '#070a10';
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = '#1e293b';
  ctx.beginPath();
  ctx.moveTo(0, h / 2);
  ctx.lineTo(w, h / 2);
  ctx.stroke();

  if (!samples || !samples.length) return;
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  const step = Math.max(1, Math.floor(samples.length / w));
  for (let x = 0; x < w; x++) {
    const idx = Math.min(samples.length - 1, x * step);
    const y = h / 2 - samples[idx] * (h * 0.44);
    if (x === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
}

export function drawSpectrum(canvas, freqBins) {
  const ctx = canvas.getContext('2d');
  const w = canvas.width, h = canvas.height;
  ctx.fillStyle = '#070a10';
  ctx.fillRect(0, 0, w, h);

  if (!freqBins || !freqBins.length) return;
  const barW = w / freqBins.length;
  for (let i = 0; i < freqBins.length; i++) {
    const mag = freqBins[i] / 255;
    const bh = mag * (h - 10);
    ctx.fillStyle = `hsl(${200 - mag * 150}, 85%, 55%)`;
    ctx.fillRect(i * barW, h - bh, Math.max(1, barW - 0.5), bh);
  }
}

export function drawSagittalOrEraGraphic(canvas, eraId, telemetry) {
  const ctx = canvas.getContext('2d');
  const w = canvas.width, h = canvas.height;
  ctx.fillStyle = '#070a10';
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = '#94a3b8';
  ctx.font = '11px monospace';
  ctx.fillText(`ERA ${eraId} TELEMETRY | F0=${Math.round(telemetry.f0)}Hz F1=${Math.round(telemetry.f1)}Hz F2=${Math.round(telemetry.f2)}Hz`, 10, 18);

  if (eraId === '1962' && telemetry.area21) {
    // Draw 21-section Kelly-Lochbaum vocal tract tube profile
    const dx = (w - 40) / 21;
    for (let i = 0; i < 21; i++) {
      const a = telemetry.area21[i];
      const bh = Math.min(h - 45, a * 8);
      ctx.fillStyle = i === 10 ? '#f59e0b' : '#38bdf8';
      ctx.fillRect(20 + i * dx, h / 2 - bh / 2 + 8, dx - 2, bh);
    }
    ctx.fillStyle = '#f59e0b';
    ctx.fillText('J11 Velum', 20 + 10 * dx - 18, h - 8);
  } else if (eraId === '1939' && telemetry.keys10) {
    const dx = (w - 40) / 10;
    for (let i = 0; i < 10; i++) {
      const bh = telemetry.keys10[i] * (h - 40);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(20 + i * dx, h - 10 - bh, dx - 4, bh);
    }
  } else {
    // Draw Formant F1/F2/F3 bars
    const bars = [
      { label: 'F1', val: telemetry.f1 / 1000, col: '#38bdf8' },
      { label: 'F2', val: telemetry.f2 / 3000, col: '#22c55e' },
      { label: 'Voicing', val: telemetry.voicing, col: '#f59e0b' }
    ];
    bars.forEach((b, idx) => {
      const y = 38 + idx * 28;
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(80, y, w - 100, 16);
      ctx.fillStyle = b.col;
      ctx.fillRect(80, y, Math.max(2, Math.min(1, b.val) * (w - 100)), 16);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillText(b.label, 12, y + 12);
    });
  }
}

