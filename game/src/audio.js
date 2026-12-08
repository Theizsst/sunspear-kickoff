'use strict';
/* Sunspear Kickoff - procedural sound.
   One job: every sound is synthesized with WebAudio, no audio files.
   The crowd is a looped bed of filtered noise whose level follows the
   match excitement; the whistle, kicks and the goal roar sit on top. */

const Sound = (() => {
  let ctx = null;
  let crowdGain = null;
  let crowdLevel = 0.16;   // what the crowd wants to be at
  let unlocked = false;

  function unlock() {
    if (unlocked) return;
    unlocked = true;
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      const len = ctx.sampleRate * 2;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < len; i++) {           // pinkish noise bed
        const white = Math.random() * 2 - 1;
        last = last * 0.94 + white * 0.06;
        data[i] = last * 2.4;
      }
      const src = ctx.createBufferSource();
      src.buffer = buf; src.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass'; filter.frequency.value = 620; filter.Q.value = 0.6;
      crowdGain = ctx.createGain(); crowdGain.gain.value = crowdLevel;
      src.connect(filter).connect(crowdGain).connect(ctx.destination);
      src.start();
    } catch (err) {
      ctx = null; // no audio on this machine: the game plays silently
    }
  }

  function tick(dt) {
    if (!ctx || !crowdGain) return;
    const g = crowdGain.gain;
    const cur = g.value;
    g.value = cur + (crowdLevel - cur) * Math.min(1, dt * 1.6);
  }

  function setCrowd(level) { crowdLevel = Math.max(0.05, Math.min(0.85, level)); }

  function blip(freq, dur, type, gain, slideTo) {
    if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type; osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g).connect(ctx.destination);
    osc.start(t); osc.stop(t + dur + 0.02);
  }

  function thump(power) { // a boot meeting the ball
    if (!ctx) return;
    blip(120 - power * 40, 0.09, 'sine', 0.20 + power * 0.25, 45);
  }

  function whistle(long) {
    if (!ctx) return;
    const n = long ? 3 : 1;
    for (let i = 0; i < n; i++) {
      setTimeout(() => blip(2350, long ? 0.34 : 0.16, 'square', 0.045, 2250), i * 210);
    }
  }

  function goalRoar() {
    setCrowd(0.85);
    blip(523, 0.5, 'triangle', 0.10, 784);
    setTimeout(() => blip(659, 0.6, 'triangle', 0.10, 988), 110);
    setTimeout(() => setCrowd(0.30), 2600);
  }

  return { unlock, tick, setCrowd, thump, whistle, goalRoar };
})();
