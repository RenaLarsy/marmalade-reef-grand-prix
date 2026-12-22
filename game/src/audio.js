// audio.js — all sound is synthesised in the browser: a puttering engine
// that climbs with speed, item chimes, drift sparks, and a breezy marimba
// loop. No audio files, no network, starts on the first user gesture.

export function createAudio() {
  let ctx = null;
  let engineOsc = null;
  let engineGain = null;
  let musicTimer = null;
  let step = 0;
  const scale = [523.25, 587.33, 659.25, 783.99, 880.0, 783.99, 659.25, 587.33];

  function ensure() {
    if (ctx) { if (ctx.state === "suspended") ctx.resume(); return true; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    engineOsc = ctx.createOscillator();
    engineOsc.type = "sawtooth";
    engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 900;
    engineOsc.connect(filter).connect(engineGain).connect(ctx.destination);
    engineOsc.start();
    return true;
  }

  function tone(freq, dur, type = "sine", gain = 0.12, slideTo = null) {
    if (!ensure()) return;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
    g.gain.setValueAtTime(gain, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    osc.connect(g).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + dur + 0.02);
  }

  return {
    unlock() { ensure(); },
    engine(speedPct, boosting) {
      if (!ctx || !engineOsc) return;
      engineOsc.frequency.value = 55 + speedPct * 165 + (boosting ? 40 : 0);
      engineGain.gain.value = 0.015 + speedPct * 0.035;
    },
    silence() { if (engineGain) engineGain.gain.value = 0; },
    countBeep(final) { tone(final ? 880 : 440, final ? 0.45 : 0.16, "square", 0.1); },
    itemBox() { tone(1046, 0.12, "triangle", 0.14); setTimeout(() => tone(1568, 0.16, "triangle", 0.14), 70); },
    boost() { tone(392, 0.5, "sawtooth", 0.1, 1175); },
    driftBoost() { tone(659, 0.35, "triangle", 0.13, 1318); },
    spin() { tone(880, 0.55, "square", 0.09, 196); },
    shield() { tone(784, 0.3, "sine", 0.13, 1175); },
    pepper() { tone(311, 0.18, "square", 0.1, 466); },
    lap(final) {
      tone(784, 0.16, "triangle", 0.15);
      setTimeout(() => tone(final ? 1318 : 1046, 0.3, "triangle", 0.15), 130);
    },
    fanfare() {
      [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.42, "triangle", 0.16), i * 150));
    },
    startMusic() {
      if (!ensure() || musicTimer) return;
      musicTimer = setInterval(() => {
        if (step % 2 === 0) tone(scale[(step / 2) % scale.length], 0.34, "triangle", 0.045);
        if (step % 8 === 0) tone(261.63, 0.7, "sine", 0.05);
        if (step % 8 === 4) tone(196.0, 0.7, "sine", 0.045);
        step += 1;
      }, 210);
    },
  };
}
