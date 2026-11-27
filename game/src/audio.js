// audio.js — all sound is synthesized with WebAudio: an engine hum, wind,
// a ring chime and a touchdown thud. No audio files, no network.
export function createAudio() {
  let ctx = null;
  let engineOsc = null;
  let engineOsc2 = null;
  let engineGain = null;
  let windGain = null;
  let windSource = null;
  let muted = false;
  let started = false;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      // Engine: two detuned saws through a low-pass, gain follows throttle.
      engineOsc = ctx.createOscillator();
      engineOsc.type = 'sawtooth';
      engineOsc.frequency.value = 55;
      engineOsc2 = ctx.createOscillator();
      engineOsc2.type = 'sawtooth';
      engineOsc2.frequency.value = 82.5;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 420;
      engineGain = ctx.createGain();
      engineGain.gain.value = 0;
      engineOsc.connect(filter);
      engineOsc2.connect(filter);
      filter.connect(engineGain);
      engineGain.connect(ctx.destination);
      engineOsc.start();
      engineOsc2.start();
      // Wind: looped noise buffer through a band-pass, gain follows airspeed.
      const len = ctx.sampleRate * 2;
      const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      windSource = ctx.createBufferSource();
      windSource.buffer = buffer;
      windSource.loop = true;
      const windFilter = ctx.createBiquadFilter();
      windFilter.type = 'bandpass';
      windFilter.frequency.value = 700;
      windFilter.Q.value = 0.6;
      windGain = ctx.createGain();
      windGain.gain.value = 0;
      windSource.connect(windFilter);
      windFilter.connect(windGain);
      windGain.connect(ctx.destination);
      windSource.start();
      started = true;
      return true;
    } catch {
      return false;
    }
  }

  function tone(freq, dur, type, vol, when = 0) {
    if (!ctx || muted) return;
    const t0 = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.value = freq;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(vol, t0 + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  return {
    // Call from a user gesture (key/click) so the browser allows audio.
    unlock() { if (ensure() && ctx.state === 'suspended') ctx.resume(); },
    get muted() { return muted; },
    toggleMute() {
      muted = !muted;
      if (engineGain) engineGain.gain.value = 0;
      if (windGain) windGain.gain.value = 0;
      return muted;
    },
    update(throttle, speed, onGround) {
      if (!ctx || muted || !started) return;
      const t = ctx.currentTime;
      engineGain.gain.setTargetAtTime(0.05 + throttle * 0.075, t, 0.1);
      const rpm = 48 + throttle * 55 + speed * 0.12;
      engineOsc.frequency.setTargetAtTime(rpm, t, 0.1);
      engineOsc2.frequency.setTargetAtTime(rpm * 1.5, t, 0.1);
      const wind = onGround ? 0 : Math.min(0.16, Math.max(0, (speed - 20) * 0.0022));
      windGain.gain.setTargetAtTime(wind, t, 0.15);
    },
    ring() {
      tone(880, 0.35, 'sine', 0.22);
      tone(1318, 0.45, 'sine', 0.18, 0.09);
    },
    touchdown() {
      tone(70, 0.35, 'sine', 0.4);
      tone(140, 0.2, 'triangle', 0.2, 0.02);
    },
    crash() {
      tone(55, 0.8, 'sawtooth', 0.3);
      tone(38, 1.0, 'square', 0.2, 0.05);
    },
    click() { tone(1200, 0.06, 'square', 0.08); },
    shoot() {
      tone(190, 0.09, 'square', 0.14);
      tone(95, 0.07, 'sawtooth', 0.1, 0.01);
    },
    missile() {
      tone(420, 0.25, 'sawtooth', 0.1);
      tone(840, 0.3, 'sine', 0.08, 0.08);
    },
    hit() { tone(300, 0.08, 'square', 0.12); },
    explosion() {
      tone(70, 0.5, 'sawtooth', 0.3);
      tone(45, 0.7, 'square', 0.2, 0.05);
    },
    coin() {
      tone(1320, 0.08, 'sine', 0.12);
      tone(1760, 0.12, 'sine', 0.1, 0.07);
    },
  };
}
