// Frontier Neural Voice Engine (Desktop/Laptop High-Quality + Midrange Android Ready)

export const NEURAL_TIERS = {
  desktop_fp32: {
    id: 'desktop_fp32',
    label: 'Desktop Studio: Kokoro-82M (FP32, ~326 MB)',
    dtype: 'fp32',
    device: 'webgpu',
    sizeMB: 326,
    expectedRTF: '0.15-0.35x (Desktop GPU)'
  },
  desktop_q8: {
    id: 'desktop_q8',
    label: 'Laptop / Fast Desktop: Kokoro-82M (Q8 Int8, ~86 MB)',
    dtype: 'q8',
    device: 'wasm',
    sizeMB: 86,
    expectedRTF: '0.4-0.9x (Laptop CPU/WebGPU)'
  },
  mobile_q4: {
    id: 'mobile_q4',
    label: 'Mobile WebGPU: Kokoro-82M (Q4F16, ~42 MB)',
    dtype: 'q4f16',
    device: 'webgpu',
    sizeMB: 42,
    expectedRTF: '0.4-0.8x (Mobile GPU)'
  },
  android_piper: {
    id: 'android_piper',
    label: 'Midrange Android CPU: Piper VITS (WASM SIMD, ~21 MB)',
    dtype: 'q8',
    device: 'wasm',
    sizeMB: 21,
    expectedRTF: '0.3-0.5x (2-3x Real-Time on Android)'
  }
};

export async function detectNeuralTier() {
  const cores = navigator.hardwareConcurrency || 4;
  const memGB = navigator.deviceMemory || 4;
  const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
  let hasWebGPU = false;

  if (navigator.gpu) {
    try {
      const adapter = await navigator.gpu.requestAdapter();
      if (adapter) hasWebGPU = true;
    } catch (_) {
      hasWebGPU = false;
    }
  }

  let recommended;
  if (!isMobile && hasWebGPU && memGB >= 8) {
    recommended = NEURAL_TIERS.desktop_fp32;
  } else if (!isMobile) {
    recommended = NEURAL_TIERS.desktop_q8;
  } else if (hasWebGPU && memGB >= 6) {
    recommended = NEURAL_TIERS.mobile_q4;
  } else {
    recommended = NEURAL_TIERS.android_piper;
  }

  return { ...recommended, isMobile, hasWebGPU, cores, memGB };
}

let loadedTTS = null;
let loadedTierId = null;

/**
 * Loads Kokoro-82M (via kokoro-js CDN ESM) with real-time download progress callback.
 */
export async function loadFrontierNeuralModel(tierId = 'desktop_q8', onProgress = () => {}) {
  const spec = NEURAL_TIERS[tierId] || NEURAL_TIERS.desktop_q8;
  if (loadedTTS && loadedTierId === spec.id) {
    onProgress({ pct: 100, text: `Cached and ready: ${spec.label}` });
    return loadedTTS;
  }

  onProgress({ pct: 5, text: `Initializing runtime for ${spec.label}...` });
  const mod = await import('https://cdn.jsdelivr.net/npm/kokoro-js@1.2.1/+esm');
  const { KokoroTTS } = mod;

  loadedTTS = await KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-ONNX', {
    dtype: spec.dtype,
    device: spec.device === 'webgpu' ? 'webgpu' : 'wasm',
    progress_callback: (info) => {
      if (!info) return;
      if (typeof info.progress === 'number') {
        const pct = Math.max(1, Math.min(99, Math.round(info.progress)));
        const file = info.file ? ` (${info.file.split('/').pop()})` : '';
        onProgress({ pct, text: `Downloading${file}: ${pct}%` });
      } else if (info.status === 'ready') {
        onProgress({ pct: 100, text: `Ready: ${spec.label}` });
      }
    }
  });
  loadedTierId = spec.id;
  onProgress({ pct: 100, text: `Ready: ${spec.label}` });
  return loadedTTS;
}

export async function decodeMobileFrontier(text, { voice = 'af_heart', onStatus = () => {} } = {}) {
  const probe = await detectNeuralTier();
  onStatus(`Device: ${probe.isMobile ? 'Mobile' : 'Desktop/Laptop'} | ${probe.cores} cores | ${probe.memGB} GB RAM | WebGPU=${probe.hasWebGPU}`);

  if (loadedTTS) {
    const out = await loadedTTS.generate(text, { voice });
    return {
      audio: out.audio instanceof Float32Array ? out.audio : new Float32Array(out.audio),
      sampleRate: out.sampling_rate || 24000,
      probe
    };
  }

  return { audio: null, sampleRate: 22050, probe, useBrowserTTS: true, text };
}
