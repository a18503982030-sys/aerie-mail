// AERIE MAIL — all sound is synthesised live with WebAudio.
// No audio files: the engine is a low sawtooth plus filtered noise whose
// pitch follows throttle, and every jingle is a small hand-written melody.
window.Aerie = window.Aerie || {};

Aerie.Audio = (function () {
  let context = null;
  let engineOsc = null;
  let engineGain = null;
  let windGain = null;
  let started = false;

  function ensureContext() {
    if (context) return true;
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return false;
    context = new Ctor();
    return true;
  }

  function startEngine() {
    if (started || !ensureContext()) return;
    started = true;
    engineOsc = context.createOscillator();
    engineOsc.type = "sawtooth";
    engineOsc.frequency.value = 62;
    const engineFilter = context.createBiquadFilter();
    engineFilter.type = "lowpass";
    engineFilter.frequency.value = 320;
    engineGain = context.createGain();
    engineGain.gain.value = 0.05;
    engineOsc.connect(engineFilter).connect(engineGain).connect(context.destination);
    engineOsc.start();

    const noiseBuffer = context.createBuffer(1, context.sampleRate, context.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const noise = context.createBufferSource();
    noise.buffer = noiseBuffer;
    noise.loop = true;
    const windFilter = context.createBiquadFilter();
    windFilter.type = "bandpass";
    windFilter.frequency.value = 700;
    windGain = context.createGain();
    windGain.gain.value = 0.012;
    noise.connect(windFilter).connect(windGain).connect(context.destination);
    noise.start();
  }

  function updateEngine(throttle, speedRatio, muted) {
    if (!started || !context) return;
    const t = context.currentTime;
    engineOsc.frequency.setTargetAtTime(52 + throttle * 58, t, 0.08);
    engineGain.gain.setTargetAtTime(muted ? 0 : 0.028 + throttle * 0.05, t, 0.1);
    windGain.gain.setTargetAtTime(muted ? 0 : 0.006 + speedRatio * 0.05, t, 0.1);
  }

  function tone(freq, at, dur, type, vol) {
    if (!ensureContext()) return;
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = type || "sine";
    osc.frequency.value = freq;
    const start = context.currentTime + at;
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(vol || 0.12, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    osc.connect(gain).connect(context.destination);
    osc.start(start);
    osc.stop(start + dur + 0.05);
  }

  function ringChime() {
    tone(880, 0, 0.16, "sine", 0.14);
    tone(1318, 0.09, 0.24, "sine", 0.12);
  }

  function dropThunk() {
    tone(140, 0, 0.18, "triangle", 0.16);
    tone(92, 0.05, 0.22, "sine", 0.14);
  }

  function scrapeCrack() {
    tone(70, 0, 0.3, "sawtooth", 0.16);
    tone(190, 0.02, 0.2, "square", 0.07);
  }

  function successJingle() {
    const notes = [523, 659, 784, 1046];
    notes.forEach(function (freq, i) { tone(freq, i * 0.13, 0.3, "triangle", 0.13); });
  }

  function sadDescending() {
    const notes = [392, 330, 262, 196];
    notes.forEach(function (freq, i) { tone(freq, i * 0.17, 0.32, "triangle", 0.11); });
  }

  return {
    startEngine, updateEngine, ringChime, dropThunk, scrapeCrack,
    successJingle, sadDescending,
  };
})();
