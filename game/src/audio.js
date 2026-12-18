// EMBER & TIDE — synthesized WebAudio kit. No audio files, everything is
// oscillators and filtered noise, created lazily on the first user gesture.
(function (global) {
  'use strict';
  let ctx = null;
  let muted = false;

  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return ctx; }
    const AC = global.AudioContext || global.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    return ctx;
  }

  function tone(freq, dur, type, gain, slideTo, delay) {
    if (muted || !ensure()) return;
    const t0 = ctx.currentTime + (delay || 0);
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
    amp.gain.setValueAtTime(gain || 0.12, t0);
    amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(amp).connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  function noise(dur, gain, filterFreq, delay) {
    if (muted || !ensure()) return;
    const t0 = ctx.currentTime + (delay || 0);
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq || 1200;
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(gain || 0.15, t0);
    amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter).connect(amp).connect(ctx.destination);
    src.start(t0);
  }

  const Sfx = {
    unlock() { ensure(); },
    toggleMute() { muted = !muted; return muted; },
    get muted() { return muted; },
    draw() { noise(0.12, 0.06, 2600); },
    play() { tone(520, 0.14, 'triangle', 0.12, 780); noise(0.1, 0.05, 3200); },
    strike() { noise(0.22, 0.22, 900); tone(160, 0.24, 'sawtooth', 0.1, 60); },
    shatter() { noise(0.3, 0.2, 5200); tone(1400, 0.3, 'square', 0.05, 300); },
    guard() { tone(330, 0.25, 'sine', 0.14, 440); tone(495, 0.3, 'sine', 0.08, 660, 0.06); },
    mend() { [523, 659, 784].forEach((f, i) => tone(f, 0.28, 'sine', 0.1, null, i * 0.09)); },
    surge() { tone(392, 0.2, 'triangle', 0.1, 587); tone(587, 0.22, 'triangle', 0.1, 880, 0.1); },
    hurt() { tone(220, 0.2, 'square', 0.08, 110); },
    turn() { tone(440, 0.16, 'triangle', 0.09, 554); },
    win() { [392, 523, 659, 784, 1047].forEach((f, i) => tone(f, 0.45, 'triangle', 0.13, null, i * 0.13)); },
    lose() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.5, 'sine', 0.12, null, i * 0.16)); },
    select() { tone(880, 0.07, 'sine', 0.05); },
    denied() { tone(180, 0.16, 'square', 0.07, 140); },
  };

  global.EmberTideSfx = Sfx;
})(typeof window !== 'undefined' ? window : globalThis);
