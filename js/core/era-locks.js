// Independent Per-Era Historical Lock Registry & Metadata

export const ERAS = [
  {
    id: '1939',
    year: '1939',
    name: 'Voder & Channel Vocoder',
    authors: 'Dudley, Riesz & Watkins (1939)',
    sampleRate: 16000,
    hasTextInput: false,
    inputLabel: '10-Key Fingerboard, Wrist-Bar & Foot Pedal',
    decoderName: 'decodeEra1939Voder',
    headTrisLabel: '14–16 Triangles (Geometric Prism)',
    lockedSpec: '10 Butterworth bands (250–5600 Hz), Buzz/Hiss wrist-bar, 25 Hz LPF, no text input.'
  },
  {
    id: '1953',
    year: '1953',
    name: 'Formant Synthesis (PAT & OVE)',
    authors: 'Lawrence (PAT) & Fant (OVE I), 1953',
    sampleRate: 10000,
    hasTextInput: false,
    inputLabel: 'Painted Glass-Slide Scanner / F1-F2 Stylus Pad',
    decoderName: 'decodeEra1953Formant',
    headTrisLabel: '56 Triangles (Faceted Cranium & Jaw)',
    lockedSpec: '3 formants (F1–F3), fixed B1/B2/B3 (60/90/130 Hz), 10 kHz, glass-slide / stylus.'
  },
  {
    id: '1962',
    year: '1962',
    name: 'Kelly-Lochbaum Waveguide',
    authors: 'Kelly & Lochbaum (1961 IBM 704 / 1962)',
    sampleRate: 10000,
    hasTextInput: false,
    inputLabel: 'IBM 80-Column Punch-Card Deck Sequencer',
    decoderName: 'decodeEra1962KellyLochbaum',
    headTrisLabel: '192 Triangles (Sagittal Tube Mesh)',
    lockedSpec: '21 oral + 6+1 nasal @ J11, 20 kHz staggered γ=0.995, 10 kHz 12-bit DAC + 4.2 kHz LPF.'
  },
  {
    id: '1971',
    year: '1971',
    name: 'Linear Predictive Coding (LPC)',
    authors: 'Itakura & Saito (1968); Atal & Hanauer (1971)',
    sampleRate: 10000,
    hasTextInput: false,
    inputLabel: 'PARCOR Frame Tape & Live Mic LPC Analyzer',
    decoderName: 'decodeEra1971LPC',
    headTrisLabel: '512 Triangles (Low-Poly Bust)',
    lockedSpec: '10-pole PARCOR lattice, 10 kHz, 15 ms frames, 2400 bps LPC-10 quantization.'
  },
  {
    id: '1980',
    year: '1980',
    name: 'Klatt Cascade/Parallel (KLSYN80)',
    authors: 'Dennis H. Klatt (JASA, 1980)',
    sampleRate: 10000,
    hasTextInput: true,
    inputLabel: 'MITalk Phonetic / KLP Rule Input',
    decoderName: 'decodeEra1980Klatt',
    headTrisLabel: '1,240 Triangles (Articulated Facial Planes)',
    lockedSpec: '10 kHz, 5 ms ui frames, 5 cascade + 6 parallel resonators, RGP/RGZ glottal, RNP/RNZ nasal.'
  },
  {
    id: '1990',
    year: '1990',
    name: 'TD-PSOLA Diphone Synthesis',
    authors: 'Charpentier & Moulines (1989/1990)',
    sampleRate: 16000,
    hasTextInput: true,
    inputLabel: 'Diphone Text & Pitch/Duration Contour',
    decoderName: 'decodeEra1990PSOLA',
    headTrisLabel: '2,880 Triangles (Smooth Bust & Vocal Folds)',
    lockedSpec: '16 kHz, pitch-synchronous 2*T0 Hanning windows, β∈[0.6,1.6], α∈[0.5,2.0].'
  },
  {
    id: '1996',
    year: '1996',
    name: 'Corpus Unit Selection (CHATR)',
    authors: 'Hunt & Black (IEEE ICASSP, 1996)',
    sampleRate: 16000,
    hasTextInput: true,
    inputLabel: 'Text -> Viterbi Unit Selection Search',
    decoderName: 'decodeEra1996UnitSelection',
    headTrisLabel: '5,760 Triangles (High-Res Oral/Nasal Cavity)',
    lockedSpec: '16 kHz, Target + Join cost, pruned Viterbi (beam=20), 0-cost contiguous joins.'
  },
  {
    id: '2000',
    year: '2000',
    name: 'HMM Statistical Parametric (HTS)',
    authors: 'Tokuda et al. (IEEE ICASSP, 2000)',
    sampleRate: 16000,
    hasTextInput: true,
    inputLabel: 'Text -> Context-Dependent HMM + MLPG',
    decoderName: 'decodeEra2000MLPG',
    headTrisLabel: '11,200 Triangles (Subdivided Anatomical Head)',
    lockedSpec: '16 kHz, 5 ms frames, Case 1 Banded Cholesky MLPG (Δ+Δ²), MSD-HMM F0, 25-MCEP MLSA.'
  },
  {
    id: '2016',
    year: '2016',
    name: 'WaveNet Raw Waveform Neural',
    authors: 'van den Oord et al. (DeepMind, 2016)',
    sampleRate: 16000,
    hasTextInput: true,
    inputLabel: 'Linguistic Conditioning -> 256-way μ-law',
    decoderName: 'decodeEra2016WaveNet',
    headTrisLabel: '22,400 Triangles (Clinical High-Density Head)',
    lockedSpec: '16 kHz, 8-bit μ=255 companding, causal dilated d=2^l stack, gated tanh*sigmoid.'
  },
  {
    id: '2017',
    year: '2017',
    name: 'Tacotron Seq2Seq + Griffin-Lim',
    authors: 'Wang et al. (Google Brain, 2017)',
    sampleRate: 24000,
    hasTextInput: true,
    inputLabel: 'Raw Character Text -> 80-Mel -> Griffin-Lim',
    decoderName: 'decodeEra2017Tacotron',
    headTrisLabel: '42,000+ Triangles (Ultra-Detailed Sculpted Head)',
    lockedSpec: '24 kHz, 12.5 ms hop, r=5 reduction, CBHG + Bahdanau attention, 60-iter Griffin-Lim.'
  },
  {
    id: 'mobile',
    year: '2025+',
    name: 'Frontier Neural (Desktop & Mobile)',
    authors: 'Kokoro-82M (FP32/Q8/Q4) & Piper VITS (WASM)',
    sampleRate: 24000,
    hasTextInput: true,
    inputLabel: 'Natural Text-to-Speech (Desktop Studio & Android Ready)',
    decoderName: 'decodeMobileFrontier',
    headTrisLabel: '42,000+ Triangles (Full Articulatory Rig)',
    lockedSpec: 'Auto-tiered: Kokoro-82M FP32/Q8 on Laptop/Desktop, Q4F16/Piper VITS on Mobile Android.'
  }
];

// Independent lock state per era (true = Historical Mode Locked, false = Custom Lab Mode)
export const eraLocks = Object.fromEntries(ERAS.map(e => [e.id, true]));

export function isEraLocked(eraId) {
  return Boolean(eraLocks[eraId]);
}

export function toggleEraLock(eraId) {
  eraLocks[eraId] = !eraLocks[eraId];
  return eraLocks[eraId];
}

