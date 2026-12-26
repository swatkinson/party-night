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
  const drum = (at, vol = 0.3, freq = 150) => { tone(freq, at, 0.28, { vol, slide: 0.35 }); tone(freq * 2.2, at, 0.06, { type: 'triangle', vol: vol / 3 }); };
  const brass = (notes, at, dur, vol = 0.05) => notes.forEach((f) => { tone(f, at, dur, { type: 'sawtooth', vol }); tone(f * 1.004, at, dur, { type: 'sawtooth', vol: vol / 2 }); });

  // One kit per theme with the same names; SFX.use(theme) picks which one plays
  const KITS = {
    classic: {
      tick: () => tone(880, 0, 0.06, { type: 'triangle', vol: 0.14 }),
      lock: () => tone(660, 0, 0.08, { type: 'triangle', vol: 0.12 }),
      // Drum roll into a rising sweep
      whoosh: () => { drum(0); drum(0.16, 0.2); drum(0.26, 0.25); tone(180, 0.1, 0.5, { type: 'triangle', vol: 0.1, slide: 4 }); },
      // The spotlight snaps on: two hits and a plucked question
      start: () => { drum(0, 0.32, 180); [392, 466, 587].forEach((f, i) => tone(f, 0.12 + i * 0.09, 0.3, { type: 'triangle', vol: 0.13 })); },
      reveal: () => { drum(0, 0.3); brass([392, 494, 587], 0, 0.16); brass([523, 659, 784], 0.2, 0.6, 0.06); drum(0.2, 0.3); },
      // Wah, wah, waaah
      nobody: () => { [311, 294, 277].forEach((f, i) => tone(f, i * 0.28, 0.26, { type: 'sawtooth', vol: 0.06, slide: 0.94 })); tone(262, 0.84, 0.9, { type: 'sawtooth', vol: 0.07, slide: 0.8 }); },
      fanfare: () => {
        const hits = [[[392, 494], 0, 0.14], [[440, 523], 0.16, 0.14], [[494, 587], 0.32, 0.3], [[392, 494], 0.7, 0.14], [[587, 740], 0.86, 0.3], [[523, 659, 784, 1047], 1.3, 1.3]];
        hits.forEach(([notes, at, dur]) => { brass(notes, at, dur); drum(at, 0.22); });
        [1.5, 1.62, 1.74].forEach((at, i) => drum(at, 0.16 + i * 0.05));
      },
    },
    christmas: {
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
    },
  };
  let kit = KITS.classic;
  const play = (name) => () => kit[name]();
  return {
    unlock,
    kits: KITS,
    use: (theme) => { kit = KITS[theme] || KITS.classic; },
    get on() { return !!ac && ac.state === 'running'; },
    ...Object.fromEntries(Object.keys(KITS.classic).map((name) => [name, play(name)])),
  };
})();
