import { ERAS, isEraLocked, toggleEraLock } from './core/era-locks.js';
import { daisyBellEvents, textToPhonemeFrames, PHONEME_DATA } from './core/g2p-frontend.js';
import { AudioEngine } from './core/audio-engine.js';
import { encodeWAV16, resampleLinear, downloadBlob, exportOpusBlob } from './core/export-engine.js';
import { Head3DEngine } from './ui/head-3d-engine.js';
import { drawOscilloscope, drawSpectrum, drawSagittalOrEraGraphic } from './ui/visualizers.js';

import { VODER_BANDS, create1939State, phonemeToVoderKeys, decodeEra1939Voder } from './eras/era1939-voder.js';
import { create1953State, decodeEra1953Formant } from './eras/era1953-formant.js';
import { create1962State, decodeEra1962KellyLochbaum } from './eras/era1962-kelly.js';
import { create1971State, formantsToPARCOR, computePARCOR, decodeEra1971LPC } from './eras/era1971-lpc.js';
import { create1980State, decodeEra1980Klatt } from './eras/era1980-klatt.js';
import { decodeEra1990PSOLA } from './eras/era1990-psola.js';
import { decodeEra1996UnitSelection } from './eras/era1996-unit.js';
import { decodeEra2000MLPG } from './eras/era2000-hmm.js';
import { decodeEra2016WaveNet } from './eras/era2016-wavenet.js';
import { decodeEra2017Tacotron } from './eras/era2017-tacotron.js';
import { NEURAL_TIERS, detectNeuralTier, loadFrontierNeuralModel, decodeMobileFrontier } from './eras/mobile-frontier.js';

const audio = new AudioEngine();
let activeEraId = '1962';
let lastRender = { audio: new Float32Array(0), sampleRate: 10000 };
let liveControlTelemetry = { f0: 125, f1: 450, f2: 1200, voicing: 0 };

// Physical device states for pre-TTS eras
const voderState = { keys: new Float32Array(10), wristBar: 1.0, footHz: 125, stopKey: 0 };
voderState.keys[1] = 0.8; voderState.keys[3] = 0.6;
const formant1953State = { f1: 520, f2: 1190, f3: 2390, f0: 125, topology: 'cascade', av: 1 };
const kl1962Deck = ['D', 'EY', 'Z', 'IY', 'G', 'IH', 'V', 'M', 'IY', 'D', 'UW'];

const headCanvas = document.getElementById('head-canvas');
const head3D = new Head3DEngine(headCanvas, (tris) => {
  document.getElementById('head-tri-badge').textContent = `${tris.toLocaleString()} tris`;
});

function buildTelemetryTrack(events) {
  return events.map(ev => ({
    dur: ev.dur,
    f0: ev.f0 || 125,
    f1: ev.f[0],
    f2: ev.f[1],
    voicing: ev.v,
    area21: ev.area,
    keys10: phonemeToVoderKeys(ev)
  }));
}

function renderEventsForEra(eraId, events, textStr = '') {
  const locked = isEraLocked(eraId);
  const era = ERAS.find(e => e.id === eraId);
  const fs = era.sampleRate;

  if (eraId === '1939') {
    const st = create1939State(fs);
    const chunks = [];
    for (const ev of events) {
      const n = Math.max(1, Math.round(ev.dur * fs));
      const buf = new Float32Array(n);
      decodeEra1939Voder({
        keys10: phonemeToVoderKeys(ev),
        wristBar: ev.v,
        footPedalHz: ev.f0 || 125,
        stopKey: (ev.ph === 'D' || ev.ph === 'G') ? 1 : 0,
        locked
      }, st, buf);
      chunks.push(buf);
    }
    return { audio: concatFloat32(chunks), sampleRate: fs };
  }

  if (eraId === '1953') {
    const st = create1953State(fs);
    const chunks = [];
    for (const ev of events) {
      const n = Math.max(1, Math.round(ev.dur * fs));
      const buf = new Float32Array(n);
      decodeEra1953Formant({
        f0: ev.f0 || 125, f1: ev.f[0], f2: ev.f[1], f3: ev.f[2],
        av: ev.v, an: ev.n, topology: formant1953State.topology, locked
      }, st, buf);
      chunks.push(buf);
    }
    return { audio: concatFloat32(chunks), sampleRate: fs };
  }

  if (eraId === '1962') {
    const st = create1962State();
    const chunks = [];
    const gamma = locked ? 0.995 : parseFloat(document.getElementById('lab-kl-gamma')?.value || 0.995);
    for (const ev of events) {
      const n = Math.max(1, Math.round(ev.dur * st.fsOut));
      const buf = new Float32Array(n);
      decodeEra1962KellyLochbaum({
        area21: ev.area,
        velumArea: ev.nas || 0,
        f0: ev.f0 || 130,
        glottalGain: ev.v,
        noiseGain: ev.n,
        gamma,
        locked
      }, st, buf);
      chunks.push(buf);
    }
    return { audio: concatFloat32(chunks), sampleRate: st.fsOut };
  }

  if (eraId === '1971') {
    const st = create1971State(fs, 10);
    const chunks = [];
    for (const ev of events) {
      const n = Math.max(1, Math.round(ev.dur * fs));
      const buf = new Float32Array(n);
      const k = formantsToPARCOR(ev.f[0], ev.f[1], ev.f[2], fs);
      decodeEra1971LPC({ parcorK: k, gainG: 0.25, f0: ev.f0 || 125, voiced: ev.v, locked }, st, buf);
      chunks.push(buf);
    }
    return { audio: concatFloat32(chunks), sampleRate: fs };
  }

  if (eraId === '1980') {
    const st = create1980State(fs);
    const chunks = [];
    for (const ev of events) {
      const n = Math.max(1, Math.round(ev.dur * fs));
      const buf = new Float32Array(n);
      decodeEra1980Klatt({
        f0: ev.f0 || 125, f1: ev.f[0], f2: ev.f[1], f3: ev.f[2],
        b1: ev.b[0], b2: ev.b[1], b3: ev.b[2],
        av: ev.v > 0.2 ? 60 : 0,
        af: ev.n > 0.2 ? 56 : 0,
        fnz: ev.nas > 0 ? 450 : 270,
        sw: ev.n > 0.6 && ev.v < 0.2 ? 1 : 0
      }, st, buf);
      chunks.push(buf);
    }
    return { audio: concatFloat32(chunks), sampleRate: fs };
  }

  if (eraId === '1990') {
    const pitchScale = locked ? 1.0 : parseFloat(document.getElementById('lab-psola-pitch')?.value || 1.0);
    const timeScale = locked ? 1.0 : parseFloat(document.getElementById('lab-psola-time')?.value || 1.0);
    return decodeEra1990PSOLA(events, { pitchScale, timeScale, locked });
  }

  if (eraId === '1996') {
    return decodeEra1996UnitSelection(events, { wTarget: 1.0, wJoin: 1.2 });
  }

  if (eraId === '2000') {
    const useMLPG = locked ? true : (document.getElementById('lab-hmm-mlpg')?.checked ?? true);
    return decodeEra2000MLPG(events, { useMLPG });
  }

  if (eraId === '2016') {
    const temp = locked ? 0.85 : parseFloat(document.getElementById('lab-wn-temp')?.value || 0.85);
    return decodeEra2016WaveNet(events, { temperature: temp });
  }

  if (eraId === '2017') {
    const gl = locked ? 24 : parseInt(document.getElementById('lab-taco-gl')?.value || 24, 10);
    return decodeEra2017Tacotron(textStr || 'DAISY', events, { glIterations: gl, reductionR: 5 });
  }

  return renderEventsForEra('2017', events, textStr);
}

function concatFloat32(arrays) {
  const total = arrays.reduce((s, a) => s + a.length, 0);
  const out = new Float32Array(total);
  let off = 0;
  for (const a of arrays) { out.set(a, off); off += a.length; }
  return out;
}

function renderTimeline() {
  const bar = document.getElementById('timeline');
  bar.innerHTML = '';
  for (const era of ERAS) {
    const btn = document.createElement('button');
    btn.className = `era-tab ${era.id === activeEraId ? 'active' : ''}`;
    const lockIcon = isEraLocked(era.id) ? '🔒' : '🔓';
    btn.innerHTML = `<span class="yr">${era.year} ${lockIcon}</span>${era.name}`;
    btn.onclick = () => selectEra(era.id);
    bar.appendChild(btn);
  }
}

function selectEra(eraId) {
  activeEraId = eraId;
  audio.stop();
  head3D.setEra(eraId);
  renderTimeline();
  renderEraPanel();
}

async function renderEraPanel() {
  const era = ERAS.find(e => e.id === activeEraId);
  const locked = isEraLocked(era.id);

  document.getElementById('era-title').textContent = `${era.year} — ${era.name}`;
  document.getElementById('era-authors').textContent = era.authors;
  document.getElementById('decoder-badge').textContent = `${era.decoderName}()`;
  document.getElementById('era-spec').textContent =
    `Hardware/DSP: ${era.lockedSpec}\nInput: ${era.inputLabel}\n3D Head: ${era.headTrisLabel}`;

  const lockBtn = document.getElementById('era-lock-btn');
  lockBtn.className = `btn ${locked ? 'locked' : 'unlocked'}`;
  lockBtn.textContent = locked ? '🔒 Historical Mode (Locked)' : '🔓 Custom Lab Mode (Unlocked)';

  const host = document.getElementById('era-controls-host');
  host.innerHTML = '';

  // AUTHENTIC PHYSICAL INPUT REPLACEMENT FOR PRE-TTS ERAS (1939, 1953, 1962, 1971)
  if (era.id === '1939') {
    host.innerHTML = `
      <div class="spec-box">1939 Voder Physical Console (No text input existed — play keys & wrist-bar directly or run Daisy Bell benchmark)</div>
      <div class="voder-keys" id="voder-keys-grid"></div>
      <div class="row">
        <label class="ctrl" style="flex:1">Wrist-Bar (0=Hiss, 1=Buzz)
          <input type="range" id="voder-wrist" min="0" max="1" step="0.01" value="${voderState.wristBar}">
        </label>
        <label class="ctrl" style="flex:1">Foot Pedal Pitch (<span id="voder-f0-lbl">${voderState.footHz}</span> Hz)
          <input type="range" id="voder-pedal" min="70" max="280" step="1" value="${voderState.footHz}">
        </label>
      </div>
      <div class="row">
        <button class="btn primary" id="voder-play-live">Hold &amp; Sound Voder</button>
        <button class="btn warn" id="voder-stop-p">Stop Key /p/</button>
        <button class="btn warn" id="voder-stop-t">Stop Key /t/</button>
        <button class="btn warn" id="voder-stop-k">Stop Key /k/</button>
      </div>`;
    const grid = document.getElementById('voder-keys-grid');
    VODER_BANDS.forEach((b, i) => {
      const div = document.createElement('div');
      div.className = 'voder-key';
      div.innerHTML = `<div>K${i + 1}</div><input type="range" min="0" max="1" step="0.02" value="${voderState.keys[i]}" data-k="${i}"><div>${b.fc}Hz</div>`;
      div.querySelector('input').oninput = (e) => { voderState.keys[i] = parseFloat(e.target.value); };
      grid.appendChild(div);
    });
    document.getElementById('voder-wrist').oninput = e => { voderState.wristBar = parseFloat(e.target.value); };
    document.getElementById('voder-pedal').oninput = e => {
      voderState.footHz = parseFloat(e.target.value);
      document.getElementById('voder-f0-lbl').textContent = voderState.footHz;
    };
    const triggerVoderBurst = (stopK = 0) => {
      const st = create1939State(16000);
      const buf = new Float32Array(16000 * 0.45);
      const tel = decodeEra1939Voder({ keys10: voderState.keys, wristBar: voderState.wristBar, footPedalHz: voderState.footHz, stopKey: stopK, locked }, st, buf);
      liveControlTelemetry = tel;
      lastRender = { audio: buf, sampleRate: 16000 };
      audio.playBuffer(buf, 16000, [{ dur: 0.45, ...tel, keys10: voderState.keys }]);
    };
    document.getElementById('voder-play-live').onclick = () => triggerVoderBurst(0);
    document.getElementById('voder-stop-p').onclick = () => triggerVoderBurst(1);
    document.getElementById('voder-stop-t').onclick = () => triggerVoderBurst(1);
    document.getElementById('voder-stop-k').onclick = () => triggerVoderBurst(1);
  } else if (era.id === '1953') {
    host.innerHTML = `
      <div class="spec-box">1953 PAT / OVE I Stylus Pad (No text input existed — drag stylus across F1–F2 vowel space)</div>
      <div class="row">
        <button class="btn ${formant1953State.topology === 'cascade' ? 'primary' : ''}" id="topo-ove">Fant OVE I (Cascade)</button>
        <button class="btn ${formant1953State.topology === 'parallel' ? 'primary' : ''}" id="topo-pat">Lawrence PAT (Parallel)</button>
      </div>
      <canvas class="pad" id="stylus-pad" width="320" height="170"></canvas>
      <label class="ctrl">Pitch F0 (<span id="f1953-lbl">${formant1953State.f0}</span> Hz)
        <input type="range" id="f1953-f0" min="75" max="250" value="${formant1953State.f0}">
      </label>`;
    document.getElementById('topo-ove').onclick = () => { formant1953State.topology = 'cascade'; renderEraPanel(); };
    document.getElementById('topo-pat').onclick = () => { formant1953State.topology = 'parallel'; renderEraPanel(); };
    document.getElementById('f1953-f0').oninput = (e) => {
      formant1953State.f0 = parseFloat(e.target.value);
      document.getElementById('f1953-lbl').textContent = formant1953State.f0;
    };
    const pad = document.getElementById('stylus-pad');
    const drawPad = () => {
      const ctx = pad.getContext('2d');
      ctx.fillStyle = '#070a10'; ctx.fillRect(0, 0, pad.width, pad.height);
      ctx.fillStyle = '#64748b'; ctx.font = '11px monospace';
      ctx.fillText('F2: 2600 Hz <---               ---> 600 Hz', 10, 16);
      ctx.fillText('/i/', 18, 36); ctx.fillText('/u/', 280, 36); ctx.fillText('/a/', 240, 154);
      const px = (1 - (formant1953State.f2 - 600) / 2000) * pad.width;
      const py = ((formant1953State.f1 - 220) / 680) * pad.height;
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath(); ctx.arc(px, py, 7, 0, Math.PI * 2); ctx.fill();
    };
    drawPad();
    pad.onpointerdown = (e) => {
      const rect = pad.getBoundingClientRect();
      const nx = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
      const ny = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
      formant1953State.f2 = 2600 - nx * 2000;
      formant1953State.f1 = 220 + ny * 680;
      drawPad();
      const st = create1953State(10000);
      const buf = new Float32Array(10000 * 0.35);
      const tel = decodeEra1953Formant({ ...formant1953State, locked }, st, buf);
      liveControlTelemetry = tel;
      lastRender = { audio: buf, sampleRate: 10000 };
      audio.playBuffer(buf, 10000, [{ dur: 0.35, ...tel }]);
    };
  } else if (era.id === '1962') {
    host.innerHTML = `
      <div class="spec-box">1961 IBM 704 Punch-Card Deck (21 oral + 6+1 nasal @ J11, 15 ms frames)</div>
      <div class="spec-box" id="kl-deck-view">CARD DECK: ${kl1962Deck.join(' | ')}</div>
      <div class="row" id="kl-punch-btns"></div>
      <div class="row">
        <button class="btn primary" id="kl-run-deck">Run Punch-Card Deck</button>
        <button class="btn" id="kl-clear-deck">Clear Deck</button>
      </div>
      ${!locked ? `<label class="ctrl">Custom Lab Wall Damping γ (<span id="kl-g-lbl">0.995</span>)
        <input type="range" id="lab-kl-gamma" min="0.88" max="1.004" step="0.001" value="0.995"></label>` : ''}`;
    const pb = document.getElementById('kl-punch-btns');
    ['AA', 'IY', 'UW', 'EY', 'OW', 'M', 'N', 'S', 'D', 'G'].forEach(ph => {
      const b = document.createElement('button');
      b.className = 'btn'; b.textContent = `+${ph}`;
      b.onclick = () => {
        kl1962Deck.push(ph);
        document.getElementById('kl-deck-view').textContent = `CARD DECK: ${kl1962Deck.join(' | ')}`;
      };
      pb.appendChild(b);
    });
    document.getElementById('kl-clear-deck').onclick = () => {
      kl1962Deck.length = 0;
      document.getElementById('kl-deck-view').textContent = 'CARD DECK: (empty)';
    };
    document.getElementById('kl-run-deck').onclick = () => {
      const evs = (kl1962Deck.length ? kl1962Deck : ['AA']).map(p => ({ ph: p, ...(PHONEME_DATA[p] || PHONEME_DATA.AA), f0: 130 }));
      const res = renderEventsForEra('1962', evs);
      lastRender = res;
      audio.playBuffer(res.audio, res.sampleRate, buildTelemetryTrack(evs));
    };
    if (!locked) {
      document.getElementById('lab-kl-gamma').oninput = e => {
        document.getElementById('kl-g-lbl').textContent = e.target.value;
      };
    }
  } else if (era.id === '1971') {
    host.innerHTML = `
      <div class="spec-box">1971 LPC-10 / Atal-Hanauer Parameter Tape &amp; Live Mic PARCOR Analyzer</div>
      <div class="row">
        <button class="btn primary" id="lpc-mic-btn">Capture 1.5s Mic &amp; Re-Synthesize via 10-Pole PARCOR</button>
      </div>
      <div class="spec-box" id="lpc-status">Ready. Click "Play Daisy Bell" above or capture live microphone speech.</div>`;
    document.getElementById('lpc-mic-btn').onclick = async () => {
      const stEl = document.getElementById('lpc-status');
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        const ctx = audio.ensureContext();
        const src = ctx.createMediaStreamSource(stream);
        const proc = ctx.createScriptProcessor(2048, 1, 1);
        const rec = [];
        stEl.textContent = 'Recording 1.5s from microphone...';
        proc.onaudioprocess = (ev) => rec.push(new Float32Array(ev.inputBuffer.getChannelData(0)));
        src.connect(proc); proc.connect(ctx.destination);
        setTimeout(() => {
          src.disconnect(); proc.disconnect();
          stream.getTracks().forEach(t => t.stop());
          const raw = resampleLinear(concatFloat32(rec), ctx.sampleRate, 10000);
          const lpcSt = create1971State(10000, 10);
          const frameLen = 150;
          const outChunks = [];
          for (let i = 0; i + frameLen < raw.length; i += frameLen) {
            const fr = raw.subarray(i, i + frameLen);
            const { k, gain } = computePARCOR(fr, 10);
            const outF = new Float32Array(frameLen);
            decodeEra1971LPC({ parcorK: k, gainG: gain * 1.4, f0: 120, voiced: gain > 0.015 ? 1 : 0, locked }, lpcSt, outF);
            outChunks.push(outF);
          }
          const synth = concatFloat32(outChunks);
          lastRender = { audio: synth, sampleRate: 10000 };
          audio.playBuffer(synth, 10000, [{ dur: 1.5, f0: 120, f1: 500, f2: 1400, voicing: 0.9 }]);
          stEl.textContent = `Re-synthesized ${Math.round(raw.length / 150)} PARCOR frames @ 10 kHz.`;
        }, 1500);
      } catch (err) {
        stEl.textContent = `Mic unavailable (${err.message}). Use Daisy Bell benchmark above.`;
      }
    };
  } else {
    // 1980 - 2025+ Text / Phonetic / Neural Input
    host.innerHTML = `
      <label class="ctrl">Text Input (${era.inputLabel})
        <textarea id="era-text-input" rows="2">DAISY GIVE ME YOUR ANSWER DO</textarea>
      </label>
      <div class="row">
        <button class="btn primary" id="tts-speak-btn">Synthesize Text</button>
      </div>
      <div id="era-lab-extras"></div>`;

    const extras = document.getElementById('era-lab-extras');
    if (era.id === '1990' && !locked) {
      extras.innerHTML = `
        <label class="ctrl">PSOLA Pitch Scale β <input type="range" id="lab-psola-pitch" min="0.5" max="2.0" step="0.05" value="1.0"></label>
        <label class="ctrl">PSOLA Time Scale α <input type="range" id="lab-psola-time" min="0.5" max="2.0" step="0.05" value="1.0"></label>`;
    } else if (era.id === '2000' && !locked) {
      extras.innerHTML = `<label class="row" style="font-size:0.8rem"><input type="checkbox" id="lab-hmm-mlpg" checked> Enable Case 1 MLPG Trajectory Smoothing</label>`;
    } else if (era.id === '2016' && !locked) {
      extras.innerHTML = `<label class="ctrl">WaveNet Softmax Temperature τ <input type="range" id="lab-wn-temp" min="0.1" max="2.0" step="0.05" value="0.85"></label>`;
    } else if (era.id === '2017' && !locked) {
      extras.innerHTML = `<label class="ctrl">Griffin-Lim Iterations <input type="range" id="lab-taco-gl" min="2" max="60" step="1" value="24"></label>`;
    } else if (era.id === 'mobile') {
      const probe = await detectNeuralTier();
      const opts = Object.values(NEURAL_TIERS).map(t =>
        `<option value="${t.id}" ${t.id === probe.id ? 'selected' : ''}>${t.label}</option>`
      ).join('');
      extras.innerHTML = `
        <label class="ctrl">Model Quality Tier (Auto-detected: ${probe.isMobile ? 'Mobile' : 'Desktop/Laptop'})
          <select id="neural-tier-select">${opts}</select>
        </label>
        <label class="ctrl">Speaker Voice (Kokoro-82M)
          <select id="neural-voice-select">
            <option value="af_heart">af_heart (Warm Female US)</option>
            <option value="af_bella">af_bella (Expressive Female US)</option>
            <option value="am_michael">am_michael (Natural Male US)</option>
            <option value="bf_emma">bf_emma (British Female)</option>
          </select>
        </label>
        <div class="row">
          <button class="btn warn" id="btn-load-neural" style="flex:1">Download &amp; Cache Neural Model</button>
        </div>
        <div class="spec-box" id="neural-status">Hardware Probe: ${probe.cores} cores, ${probe.memGB} GB RAM, WebGPU=${probe.hasWebGPU}\nRecommended: ${probe.label} (${probe.expectedRTF})</div>`;
      document.getElementById('btn-load-neural').onclick = async () => {
        const tierId = document.getElementById('neural-tier-select').value;
        const stEl = document.getElementById('neural-status');
        try {
          await loadFrontierNeuralModel(tierId, (msg) => { stEl.textContent = msg; });
        } catch (err) {
          stEl.textContent = `Could not load ONNX weights (${err.message}). Browser TTS fallback remains active.`;
        }
      };
    }

    document.getElementById('tts-speak-btn').onclick = async () => {
      const txt = document.getElementById('era-text-input').value;
      if (era.id === 'mobile') {
        const voice = document.getElementById('neural-voice-select')?.value || 'af_heart';
        const res = await decodeMobileFrontier(txt, { voice });
        if (res.audio) {
          lastRender = res;
          audio.playBuffer(res.audio, res.sampleRate, [{ dur: res.audio.length / res.sampleRate, f0: 145, f1: 540, f2: 1450, voicing: 0.9 }]);
          return;
        }
        if (res.useBrowserTTS && 'speechSynthesis' in window) {
          window.speechSynthesis.cancel();
          const u = new SpeechSynthesisUtterance(txt);
          window.speechSynthesis.speak(u);
          liveControlTelemetry = { f0: 140, f1: 540, f2: 1450, voicing: 0.9 };
          return;
        }
      }
      const evs = textToPhonemeFrames(txt, 130);
      const res = renderEventsForEra(era.id, evs, txt);
      lastRender = res;
      audio.playBuffer(res.audio, res.sampleRate, buildTelemetryTrack(evs));
    };
  }
}

// Top-level controls
document.getElementById('era-lock-btn').onclick = () => {
  toggleEraLock(activeEraId);
  renderTimeline();
  renderEraPanel();
};

document.getElementById('btn-daisy').onclick = () => {
  const evs = daisyBellEvents(true);
  const res = renderEventsForEra(activeEraId, evs, 'DAISY DAISY GIVE ME YOUR ANSWER DO');
  lastRender = res;
  audio.playBuffer(res.audio, res.sampleRate, buildTelemetryTrack(evs));
};

document.getElementById('btn-stop').onclick = () => audio.stop();

document.getElementById('btn-export-native').onclick = () => {
  if (!lastRender.audio.length) return;
  downloadBlob(encodeWAV16(lastRender.audio, lastRender.sampleRate), `era-${activeEraId}-native-${lastRender.sampleRate}hz.wav`);
};

document.getElementById('btn-export-studio').onclick = () => {
  if (!lastRender.audio.length) return;
  const up = resampleLinear(lastRender.audio, lastRender.sampleRate, 44100);
  downloadBlob(encodeWAV16(up, 44100), `era-${activeEraId}-studio-44100hz.wav`);
};

document.getElementById('btn-export-opus').onclick = async () => {
  if (!lastRender.audio.length) return;
  const { blob, ext } = await exportOpusBlob(lastRender.audio, lastRender.sampleRate);
  downloadBlob(blob, `era-${activeEraId}.${ext}`);
};

// 3D Head Controls
document.getElementById('head-xray-btn').onclick = (e) => {
  head3D.setTransparent(!head3D.transparent);
  e.target.textContent = head3D.transparent ? 'Mode: Transparent X-Ray' : 'Mode: Opaque Solid';
};
document.getElementById('head-roll-left').onclick = () => head3D.rotateZ(0.25);
document.getElementById('head-roll-right').onclick = () => head3D.rotateZ(-0.25);
document.getElementById('head-reset-btn').onclick = () => head3D.resetRotation();

// Render loop (3D Head + Dual Oscilloscope/FFT + Era Graphic)
const timeBuf = new Float32Array(512);
const freqBuf = new Uint8Array(256);
const oscCanvas = document.getElementById('vis-osc');
const fftCanvas = document.getElementById('vis-fft');
const eraCanvas = document.getElementById('vis-era');

function loop(ms) {
  const nowSec = ms * 0.001;
  const live = audio.getLiveTelemetry();
  const tel = live || (audio.isPlaying ? liveControlTelemetry : { ...liveControlTelemetry, voicing: 0 });
  head3D.setTelemetry(tel);
  head3D.render(nowSec);

  if (audio.isPlaying) {
    audio.getTimeAndFreq(timeBuf, freqBuf);
  } else {
    timeBuf.fill(0);
    freqBuf.fill(0);
  }
  drawOscilloscope(oscCanvas, timeBuf);
  drawSpectrum(fftCanvas, freqBuf);
  drawSagittalOrEraGraphic(eraCanvas, activeEraId, tel);
  requestAnimationFrame(loop);
}

selectEra('1962');
requestAnimationFrame(loop);

