<div align="center">

  <h1>The Eras of Voice Synthesis (1939-2025+)</h1>

  <p>
    <strong>An interactive, zero-build-step Web Audio &amp; WebGL2 museum recreating 85+ years of speech synthesis—from Homer Dudley's 1939 Voder and the 1961 IBM 704 Kelly-Lochbaum waveguide to WaveNet, Tacotron, and on-device Kokoro-82M / Piper VITS neural voices.</strong>
  </p>

  <p>
    <a href="https://bopcello.github.io/The-Eras-of-Voice-Synthesis/">
      <img alt="GitHub Pages" src="https://img.shields.io/badge/GitHub%20Pages-Live%20Demo-38bdf8?style=for-the-badge&logo=github">
    </a>
    <img alt="Zero Build" src="https://img.shields.io/badge/Build-Zero%20Dependencies-22c55e?style=for-the-badge">
    <img alt="WebGL2" src="https://img.shields.io/badge/WebGL2-3D%20Vocal%20Tract-f59e0b?style=for-the-badge">
    <img alt="Web Audio" src="https://img.shields.io/badge/Web%20Audio-DSP%20%2B%20WASM-8b5cf6?style=for-the-badge">
  </p>

  <p>
    <a href="https://bopcello.github.io/The-Eras-of-Voice-Synthesis/"><strong>Launch Live App »</strong></a>
    &nbsp;·&nbsp;
    <a href="#-the-eras-matrix">Eras Matrix</a>
    &nbsp;·&nbsp;
    <a href="#-getting-started">Run Locally</a>
    &nbsp;·&nbsp;
    <a href="https://github.com/bopcello/The-Eras-of-Voice-Synthesis/issues">Report Bug</a>
  </p>

</div>

---

## Table of Contents

- [About The Project](#-about-the-project)
- [Key Features](#-key-features)
- [The Eras Matrix](#-the-eras-matrix)
- [Built With](#-built-with)
- [Getting Started](#-getting-started)
- [Project Structure](#-project-structure)
- [Contributing](#-contributing)

---

## About The Project

Every era of speech synthesis solved the same problem—turning human intent into intelligible acoustic pressure—using radically different physics, mathematics, and hardware. **The Eras of Voice Synthesis** implements each seminal paper's exact DSP/ML algorithm in client-side JavaScript so you can **hear, inspect, and compare** them side-by-side on the exact same benchmark (*"Daisy, Daisy, give me your answer, do..."*).

---

## Key Features

- **Historical Mode Accuracy:** Every era enforces its authentic original sample rates (`10 kHz` / `16 kHz` / `24 kHz`), 12-bit DAC quantization, filter orders, and hardware limits.
- **Hardware-Faithful Physical Controls:** Pre-TTS eras **replace the text box** with the actual physical controls of the era:
  - **1939:** 10-Key Fingerboard, Buzz/Hiss Wrist-Bar, Foot Pedal Pitch, and `/p, t, k/` Stop Keys.
  - **1953:** 2D $F_1\text{--}F_2$ Stylus Coordinate Pad with switchable Lawrence PAT (Parallel) vs. Fant OVE I (Cascade) topologies.
  - **1962:** IBM 80-Column Punch-Card Deck Sequencer.
  - **1971:** 10-Pole PARCOR Parameter Tape & Live Microphone LPC Re-Synthesizer.
- **Dedicated Per-Era Decoders:** No generic shared synth—each era runs its own faithful decoder (`decodeEra1939Voder`, `decodeEra1962KellyLochbaum`, `decodeEra1971LPC`, `decodeEra1980Klatt`, `decodeEra1990PSOLA`, `decodeEra1996UnitSelection`, `decodeEra2000MLPG`, `decodeEra2016WaveNet`, `decodeEra2017Tacotron`, `decodeMobileFrontier`).
- **Progressive 3D Anatomical Head Engine (WebGL2 + 2D Fallback):**
  - **10 progressive meshes** scaling from **16 triangles** (1939 geometric prism) to **42,000+ triangles** (2017+ sculpted anatomical head).
  - **Opaque / Transparent (X-Ray) toggle** revealing the internal vocal tract and glottis.
  - **Full 3-axis quaternion rotation** (Yaw, Pitch, Roll — zero gimbal lock) with **live moving lips, jaw, and throat** synced to synthesis telemetry.
- **Tiered Frontier Neural Voice (`2025+`):** Auto-detects hardware to run **Kokoro-82M** (`fp32` 326 MB / `q8` 86 MB on Laptops & Desktops, `q4f16` 42 MB on Mobile WebGPU) or **Piper VITS** (~21 MB WASM SIMD for midrange Android phones) with real-time download progress bar and browser `SpeechSynthesis` fallback offline.
- **Offline Multi-Format Export:** Export any rendered utterance as **Native Era WAV**, **44.1 kHz Studio WAV**, or **OGG/WebM Opus**.

---

## The Eras Matrix

| Year | Synthesis Method | Seminal Paper | Dedicated Decoder | 3D Head LOD |
| :--- | :--- | :--- | :--- | :--- |
| **1939** | Voder & Channel Vocoder | Dudley, Riesz, & Watkins (*J. Franklin Inst.*, 1939) | `decodeEra1939Voder` | ~16 tris |
| **1953** | Formant Synthesis (PAT & OVE I) | Lawrence (1953) & Fant (1953) | `decodeEra1953Formant` | ~56 tris |
| **1962** | Articulatory Waveguide (21+6+1) | Kelly & Lochbaum (*4th ICA*, Paper G42, 1962) | `decodeEra1962KellyLochbaum` | ~192 tris |
| **1971** | Linear Predictive Coding (PARCOR) | Itakura & Saito (1968); Atal & Hanauer (*JASA*, 1971) | `decodeEra1971LPC` | ~512 tris |
| **1980** | Cascade/Parallel Formant (`KLSYN80`) | Dennis H. Klatt (*JASA*, 1980) | `decodeEra1980Klatt` | ~1,240 tris |
| **1990** | TD-PSOLA Diphone Synthesis | Charpentier & Moulines (*Speech Comm.*, 1990) | `decodeEra1990PSOLA` | ~2,880 tris |
| **1996** | Corpus-Based Unit Selection (`CHATR`) | Hunt & Black (*IEEE ICASSP*, 1996) | `decodeEra1996UnitSelection` | ~5,760 tris |
| **2000** | HMM-Based SPSS (`HTS` / MLPG) | Tokuda et al. (*IEEE ICASSP*, 2000) | `decodeEra2000MLPG` | ~11,200 tris |
| **2016** | Autoregressive Raw Waveform (`WaveNet`) | van den Oord et al. (*arXiv:1609.03499*, 2016) | `decodeEra2016WaveNet` | ~22,400 tris |
| **2017** | End-to-End Seq2Seq (`Tacotron`) | Wang et al. (*INTERSPEECH*, 2017) | `decodeEra2017Tacotron` | ~42,000+ tris |
| **2025+** | Frontier Neural (Desktop & Android) | Kokoro-82M (StyleTTS2) / Piper VITS | `decodeMobileFrontier` | ~42,000+ tris |

---

## Built With

- ![HTML5](https://img.shields.io/badge/HTML5-E34F26?style=flat-square&logo=html5&logoColor=white) **Zero-Build Static ES6 Modules**
- ![JavaScript](https://img.shields.io/badge/Web%20Audio%20API-F7DF1E?style=flat-square&logo=javascript&logoColor=black) **Custom DSP, Levinson-Durbin, Cholesky MLPG, & Cooley-Tukey Griffin-Lim**
- ![WebGL2](https://img.shields.io/badge/WebGL2-990000?style=flat-square&logo=webgl&logoColor=white) **Procedural 10-LOD 3D Head & X-Ray Shader**
- ![ONNX](https://img.shields.io/badge/WebGPU%20%2F%20WASM-005CED?style=flat-square) **On-Demand `kokoro-js` & `onnxruntime-web`**

---

## Getting Started

Because the app uses ES6 modules (`type="module"`), serve it over any local static HTTP server (or host directly on GitHub Pages):

```sh
git clone https://github.com/bopcello/The-Eras-of-Voice-Synthesis.git
cd The-Eras-of-Voice-Synthesis

# Serve with Python, Node, or VS Code Live Server
python -m http.server 8080
```

Then open `http://localhost:8080` in Chrome, Edge, Firefox, or Safari.

---

## Project Structure

```text
The-Eras-of-Voice-Synthesis/
├── index.html                  # Unified museum shell, timeline & 3D viewport
├── css/
│   └── studio.css              # Responsive dark lab theme
└── js/
    ├── app.js                  # UI orchestration, Daisy Bell benchmark & live loop
    ├── core/
    │   ├── audio-engine.js     # Web Audio playback, AnalyserNode & telemetry sync
    │   ├── era-locks.js        # Per-era independent Historical Lock registry
    │   ├── export-engine.js    # RIFF/WAVE 16-bit PCM & OGG/WebM Opus exporter
    │   └── g2p-frontend.js     # Phoneme tables, dictionary & 1961 Daisy Bell score
    ├── eras/
    │   ├── era1939-voder.js    # 10-band 4th-order Butterworth Voder
    │   ├── era1953-formant.js  # PAT (Parallel) & OVE I (Cascade) resonators
    │   ├── era1962-kelly.js    # 21+6+1 staggered waveguide + 12-bit 10 kHz DAC
    │   ├── era1971-lpc.js      # Levinson-Durbin + Itakura-Saito PARCOR lattice
    │   ├── era1980-klatt.js    # KLSYN80 hybrid cascade/parallel + RGP/RGZ/RNP/RNZ
    │   ├── era1990-psola.js    # Pitch-synchronous 2*T0 Hanning TD-PSOLA
    │   ├── era1996-unit.js     # Target + Join cost Viterbi unit selection
    │   ├── era2000-hmm.js      # Case 1 MLPG trajectory solver + MLSA vocoder
    │   ├── era2016-wavenet.js  # Causal dilated ring-buffer + 256-way mu-law
    │   ├── era2017-tacotron.js # Attention matrix + 24-60 iter Griffin-Lim
    │   └── mobile-frontier.js  # Tiered Kokoro-82M (FP32/Q8/Q4) & Piper VITS
    └── ui/
        ├── head-3d-engine.js   # WebGL2 10-LOD progressive 3D head + 3-axis trackball
        └── visualizers.js      # Oscilloscope, FFT spectrum & articulatory telemetry
```

---

## Open-Source Reference Implementations Researched

* **1962 Kelly-Lochbaum:** [`IMAGINARY/pink-trombone`](https://github.com/IMAGINARY/pink-trombone) & [`zakaton/pink-trombone`](https://github.com/zakaton/pink-trombone)
* **1971 LPC / Vocoder:** [`Web-based-vocoder`](https://github.com/Web-based-vocoder/web-based-vocoder.github.io) & [`davidedc/JS-LPC-speech-synthesizer`](https://github.com/davidedc/JS-LPC-speech-synthesizer)
* **1980 Klatt (`KLSYN80`):** [`chdh/klatt-syn`](https://github.com/chdh/klatt-syn)
* **1990 PSOLA / DSP:** [`@audio/shift`](https://github.com/audiojs/shift)
* **2025+ Frontier Neural:** [`kokoro-js`](https://github.com/hexgrad/kokoro) (`onnx-community/Kokoro-82M-ONNX`) & Piper VITS (`onnxruntime-web`)

---

## Contributing

Contributions, historical DSP refinements, and new corpus samples are welcome!

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/AmazingImprovement`)
3. Commit your changes (`git commit -m 'Add AmazingImprovement'`)
4. Push to the branch (`git push origin feature/AmazingImprovement`)
5. Open a Pull Request
