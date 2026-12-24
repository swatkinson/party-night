// Hat Trick: tiny Web Audio sound kit. Browsers keep audio locked until the first click or key press.
window.SFX = (() => {
  let ac = null;
  const unlock = () => {
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)();
      if (ac.state === 'suspended') ac.resume();
    } catch { /* no audio */ }
    return ac;
  };
  const tone = (freq, at, dur, { type = 'sine', vol = 0.18, slide = 0 } = {}) => {
    if (!ac || ac.state !== 'running') return;
    const t = ac.currentTime + at;
    const o = ac.createOscillator();
    const g = ac.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(freq * slide, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(ac.destination);
    o.start(t);
    o.stop(t + dur + 0.05);
  };
  const bell = (f, at, vol = 0.16) => { tone(f, at, 0.9, { vol }); tone(f * 2.76, at, 0.4, { vol: vol / 4 }); tone(f * 5.4, at, 0.2, { vol: vol / 8 }); };
  return {
    unlock,
    get on() { return !!ac && ac.state === 'running'; },
    tick: () => tone(1400, 0, 0.05, { type: 'square', vol: 0.05 }),
    lock: () => tone(660, 0, 0.08, { type: 'triangle', vol: 0.12 }),
    whoosh: () => tone(220, 0, 0.5, { type: 'sawtooth', vol: 0.05, slide: 4 }),
    // Jingly sleigh-bell sparkle when the picture appears
    start: () => { [1568, 1760, 2093, 1760, 2349].forEach((f, i) => bell(f, i * 0.07, 0.07)); },
    reveal: () => { bell(523, 0); bell(659, 0.12); bell(784, 0.24); bell(1047, 0.36, 0.2); },
    nobody: () => { tone(330, 0, 0.35, { type: 'triangle', slide: 0.6 }); tone(247, 0.3, 0.6, { type: 'triangle', slide: 0.6 }); },
    fanfare: () => {
      const n = [523, 523, 523, 659, 784, 659, 784, 1047];
      const at = [0, 0.15, 0.3, 0.45, 0.75, 0.95, 1.1, 1.4];
      n.forEach((f, i) => { tone(f, at[i], i === n.length - 1 ? 1.2 : 0.25, { type: 'triangle', vol: 0.14 }); bell(f * 2, at[i], 0.04); });
    },
  };
})();
