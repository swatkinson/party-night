// Sandcastle Siege: every sound is made here with Web Audio, so there are no files to load.
// window.SFX.play(name) for effects, SFX.music(on) for the loop, SFX.setTheme(name) for which set to use.
// Each theme has its own effects (the same names in both) and its own tune.
(() => {
  let ac = null, master = null, musicGain = null, noiseBuf = null;
  const last = {};
  let musicOn = false, musicTimer = null, beat = 0;

  function init() {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return true; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ac = new AC();
    master = ac.createGain();
    master.gain.value = 0.55;
    master.connect(ac.destination);
    musicGain = ac.createGain();
    musicGain.gain.value = 0.22;
    musicGain.connect(master);
    noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return true;
  }

  function tone(freq, dur, { type = 'sine', vol = 0.3, to = null, at = 0, out = master, attack = 0.005 } = {}) {
    const t = ac.currentTime + at;
    const o = ac.createOscillator(), gn = ac.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
    gn.gain.setValueAtTime(0.0001, t);
    gn.gain.exponentialRampToValueAtTime(vol, t + attack);
    gn.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(gn).connect(out);
    o.start(t);
    o.stop(t + dur + 0.05);
  }
  function noise(dur, { freq = 1200, q = 1, vol = 0.3, type = 'bandpass', at = 0, to = null } = {}) {
    const t = ac.currentTime + at;
    const src = ac.createBufferSource(), f = ac.createBiquadFilter(), gn = ac.createGain();
    src.buffer = noiseBuf;
    src.loop = true;
    f.type = type;
    f.frequency.setValueAtTime(freq, t);
    if (to) f.frequency.exponentialRampToValueAtTime(to, t + dur);
    f.Q.value = q;
    gn.gain.setValueAtTime(vol, t);
    gn.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(gn).connect(master);
    src.start(t, Math.random() * 0.5);
    src.stop(t + dur + 0.05);
  }

  let theme = 'classic';
  // A steel-pan note: a bright strike that rings
  function pan(freq, dur, { vol = 0.14, at = 0, out = master } = {}) {
    tone(freq, dur, { vol, at, out });
    tone(freq * 2, dur * 0.7, { vol: vol * 0.45, at, out });
    tone(freq * 3.01, dur * 0.25, { vol: vol * 0.18, at, out });
  }
  const clack = (at = 0, vol = 0.12) => noise(0.035, { freq: 2600 + Math.random() * 900, q: 5, vol, at });
  const classic = {
    throw: () => noise(0.25, { freq: 500, to: 1900, q: 2, vol: 0.12 }),
    splat: () => { noise(0.28, { freq: 2600, to: 500, q: 0.9, vol: 0.3 }); tone(420, 0.09, { vol: 0.12, to: 120 }); [0.09, 0.15].forEach((at) => tone(700 + Math.random() * 500, 0.06, { vol: 0.05, to: 1500, at })); },
    shot: () => tone(240 + Math.random() * 60, 0.09, { vol: 0.14, to: 620 }),
    mortar: () => { tone(150, 0.2, { type: 'triangle', vol: 0.32, to: 60 }); clack(0, 0.2); },
    boom: () => { noise(0.05, { freq: 1400, q: 2, vol: 0.5 }); tone(230, 0.12, { type: 'triangle', vol: 0.3, to: 80 }); noise(0.4, { freq: 900, to: 150, vol: 0.32, type: 'lowpass', at: 0.03 }); },
    frost: () => noise(0.45, { freq: 700, to: 1500, q: 1.2, vol: 0.05 }),
    kill: () => { clack(0, 0.22); tone(520 + Math.random() * 160, 0.1, { type: 'triangle', vol: 0.08, to: 180 }); },
    bigkill: () => { [0, 0.05, 0.11].forEach((at) => clack(at, 0.35)); tone(260, 0.35, { type: 'sawtooth', vol: 0.12, to: 60 }); noise(0.4, { freq: 600, vol: 0.25, type: 'lowpass' }); pan(784, 0.4, { at: 0.18 }); pan(1175, 0.5, { at: 0.28 }); },
    coin: () => { tone(1319, 0.07, { vol: 0.05, type: 'triangle' }); tone(1760, 0.14, { vol: 0.05, type: 'triangle', at: 0.05 }); },
    bite: () => { clack(0, 0.4); clack(0.07, 0.4); noise(0.45, { freq: 900, to: 250, q: 0.6, vol: 0.4 }); tone(120, 0.3, { type: 'sawtooth', vol: 0.14, to: 50 }); },
    groan: () => { for (let i = 0; i < 6; i++) clack(i * 0.07 + Math.random() * 0.03, 0.09); tone(95 + Math.random() * 30, 0.8, { type: 'sawtooth', vol: 0.045, to: 62, attack: 0.2 }); },
    build: () => { noise(0.12, { freq: 900, vol: 0.2, type: 'lowpass' }); [392, 494, 587, 784].forEach((f, i) => pan(f, 0.3, { at: 0.05 + i * 0.06 })); },
    upgrade: () => [587, 784, 988, 1175].forEach((f, i) => pan(f, 0.35, { at: i * 0.065 })),
    sell: () => [784, 587, 440].forEach((f, i) => pan(f, 0.2, { vol: 0.1, at: i * 0.07 })),
    repair: () => { [0, 0.13, 0.26].forEach((at) => noise(0.09, { freq: 700, vol: 0.28, at, type: 'lowpass' })); pan(880, 0.4, { at: 0.36 }); },
    // a conch shell blown across the beach
    wave: () => { [[147, 0.13], [220, 0.07], [294, 0.03]].forEach(([f, vol]) => { tone(f * 0.94, 0.3, { type: 'triangle', vol, to: f, attack: 0.08 }); tone(f, 1.2, { type: 'triangle', vol, at: 0.24, attack: 0.1 }); }); noise(1.4, { freq: 500, vol: 0.04, type: 'lowpass' }); },
    cleared: () => [392, 494, 587, 784, 659, 784].forEach((f, i) => pan(f, 0.4, { at: i * 0.1 })),
    ready: () => { pan(784, 0.2, { vol: 0.13 }); pan(1175, 0.4, { vol: 0.13, at: 0.1 }); },
    tick: () => clack(0, 0.14),
    avalanche: () => { noise(3.2, { freq: 300, to: 90, vol: 0.55, type: 'lowpass' }); noise(2.6, { freq: 900, to: 2600, q: 0.5, vol: 0.3 }); noise(1.6, { freq: 5000, to: 1500, q: 0.5, vol: 0.2, at: 0.9 }); tone(70, 1.8, { vol: 0.25, to: 38 }); },
    win: () => { [392, 494, 587, 784, 988, 1175].forEach((f, i) => pan(f, 0.7, { at: i * 0.13 })); [784, 988, 1175].forEach((f) => pan(f, 1.2, { vol: 0.09, at: 0.9 })); },
    lose: () => { [392, 349, 311, 262].forEach((f, i) => pan(f, i === 3 ? 1.4 : 0.5, { at: i * 0.42 })); noise(1.6, { freq: 1200, to: 200, vol: 0.12, at: 1.2, type: 'lowpass' }); },
  };
  const christmas = {
    throw: () => noise(0.25, { freq: 600, to: 2400, q: 2, vol: 0.12 }),
    splat: () => { noise(0.18, { freq: 900, q: 0.8, vol: 0.3, type: 'lowpass' }); tone(140, 0.1, { vol: 0.12, to: 60 }); },
    shot: () => tone(520 + Math.random() * 80, 0.08, { type: 'triangle', vol: 0.08, to: 300 }),
    mortar: () => { tone(90, 0.25, { vol: 0.3, to: 45 }); noise(0.15, { freq: 300, vol: 0.15, type: 'lowpass' }); },
    boom: () => { noise(0.5, { freq: 700, to: 120, vol: 0.4, type: 'lowpass' }); tone(70, 0.4, { vol: 0.3, to: 35 }); },
    frost: () => noise(0.35, { freq: 5000, q: 3, vol: 0.04 }),
    kill: () => { tone(700 + Math.random() * 200, 0.12, { type: 'square', vol: 0.05, to: 1400 }); },
    bigkill: () => { tone(300, 0.3, { type: 'sawtooth', vol: 0.12, to: 80 }); noise(0.4, { freq: 500, vol: 0.25, type: 'lowpass' }); tone(880, 0.2, { vol: 0.12, at: 0.15 }); tone(1320, 0.3, { vol: 0.1, at: 0.25 }); },
    coin: () => { tone(1568, 0.08, { vol: 0.05, type: 'triangle' }); tone(2093, 0.15, { vol: 0.05, type: 'triangle', at: 0.06 }); },
    bite: () => { noise(0.3, { freq: 400, q: 0.7, vol: 0.45 }); tone(110, 0.35, { type: 'sawtooth', vol: 0.15, to: 50 }); },
    groan: () => { tone(110 + Math.random() * 40, 0.9, { type: 'sawtooth', vol: 0.05, to: 70, attack: 0.2 }); },
    build: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.18, { type: 'triangle', vol: 0.12, at: i * 0.05 })),
    upgrade: () => [659, 880, 1175, 1568].forEach((f, i) => tone(f, 0.2, { type: 'triangle', vol: 0.12, at: i * 0.06 })),
    sell: () => [784, 523, 392].forEach((f, i) => tone(f, 0.15, { type: 'triangle', vol: 0.1, at: i * 0.06 })),
    repair: () => { [0, 0.12, 0.24].forEach((at) => noise(0.08, { freq: 2500, vol: 0.15, at })); tone(784, 0.3, { vol: 0.1, at: 0.3 }); },
    wave: () => { tone(196, 1.1, { type: 'sawtooth', vol: 0.12, to: 147, attack: 0.1 }); tone(233, 1.1, { type: 'sawtooth', vol: 0.08, to: 175, attack: 0.1 }); noise(1.2, { freq: 300, vol: 0.06, type: 'lowpass' }); },
    cleared: () => [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, 0.25, { type: 'triangle', vol: 0.14, at: i * 0.09 })),
    ready: () => { tone(880, 0.12, { vol: 0.15 }); tone(1760, 0.3, { vol: 0.12, at: 0.1 }); },
    tick: () => tone(1200, 0.05, { type: 'square', vol: 0.04 }),
    avalanche: () => { noise(3, { freq: 200, to: 60, vol: 0.7, type: 'lowpass' }); noise(2, { freq: 1200, to: 300, vol: 0.25, type: 'lowpass' }); tone(55, 2.5, { type: 'sawtooth', vol: 0.15, to: 30 }); },
    win: () => [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => { tone(f, 0.6, { type: 'triangle', vol: 0.15, at: i * 0.14 }); tone(f / 2, 0.6, { vol: 0.08, at: i * 0.14 }); }),
    lose: () => [392, 370, 349, 294].forEach((f, i) => tone(f, i === 3 ? 1.2 : 0.4, { type: 'sawtooth', vol: 0.12, at: i * 0.45, to: i === 3 ? 220 : null })),
  };
  const SOUNDS = { classic, christmas };
  const gaps = { kill: 0.04, shot: 0.05, splat: 0.05, coin: 0.12, groan: 1.4, frost: 0.2, boom: 0.06 };

  function play(name) {
    if (!ac || ac.state !== 'running' || !SOUNDS[theme][name]) return;
    const now = ac.currentTime;
    if (last[name] && now - last[name] < (gaps[name] || 0.02)) return;
    last[name] = now;
    SOUNDS[theme][name]();
  }

  function shaker(vol, dur, freq) {
    const t = ac.currentTime;
    const src = ac.createBufferSource(), f = ac.createBiquadFilter(), gn = ac.createGain();
    src.buffer = noiseBuf; f.type = 'highpass'; f.frequency.value = freq;
    gn.gain.setValueAtTime(vol, t); gn.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(gn).connect(musicGain); src.start(t); src.stop(t + dur + 0.02);
  }

  // Christmas mode: a little minor-key loop with a bass, a music-box melody and a sleigh-bell shimmer
  const BASS = [110, 110, 87.3, 87.3, 98, 98, 82.4, 82.4];
  const MEL = [440, 0, 523, 494, 440, 0, 330, 0, 349, 0, 440, 392, 330, 0, 0, 0, 440, 0, 523, 587, 659, 0, 587, 523, 494, 0, 392, 440, 494, 0, 0, 0];
  function christmasStep(b) {
    if (b % 4 === 0) tone(BASS[(b / 4) % BASS.length], 0.5, { type: 'triangle', vol: 0.5, out: musicGain });
    const m = MEL[b % MEL.length];
    if (m) tone(m * 2, 0.35, { type: 'sine', vol: 0.25, out: musicGain });
    if (b % 2 === 1) shaker(0.12, 0.06, 7000);
  }

  // Classic: a sunny calypso with a bouncing bass, offbeat ukulele, a steel pan and a shaker
  const CHORDS = [[130.8, 392, 523, 659], [174.6, 440, 523, 698], [196, 392, 494, 587], [130.8, 392, 523, 659]];
  const PAN = [
    659, 0, 784, 0, 0, 784, 659, 0, 880, 0, 698, 0, 0, 523, 0, 0, 587, 0, 698, 0, 0, 784, 698, 0, 659, 0, 523, 0, 0, 0, 0, 0,
    784, 0, 659, 523, 0, 659, 784, 0, 880, 0, 1047, 880, 0, 698, 0, 0, 988, 0, 784, 0, 587, 0, 698, 587, 523, 0, 659, 0, 523, 0, 0, 0,
  ];
  function calypsoStep(b) {
    const [root, ...chord] = CHORDS[Math.floor(b / 8) % CHORDS.length], q = b % 8;
    if (q === 0 || q === 3 || q === 6) tone(q === 3 ? root * 1.5 : root, 0.3, { type: 'triangle', vol: 0.5, out: musicGain });
    if (q === 2 || q === 5 || q === 7) chord.forEach((f, i) => tone(f, 0.12, { type: 'triangle', vol: 0.1, at: i * 0.012, out: musicGain }));
    const m = PAN[b % PAN.length];
    if (m) pan(m, 0.4, { vol: 0.24, out: musicGain });
    shaker(q % 2 ? 0.06 : 0.12, 0.04, 6000);
  }

  const TUNES = { classic: { step: calypsoStep, ms: 150 }, christmas: { step: christmasStep, ms: 200 } };
  function stepMusic() {
    if (ac && ac.state === 'running') TUNES[theme].step(beat++);
  }
  function music(on) {
    musicOn = on;
    clearInterval(musicTimer);
    if (on) musicTimer = setInterval(stepMusic, TUNES[theme].ms);
  }
  function setTheme(name) {
    if (!SOUNDS[name] || name === theme) return;
    theme = name;
    beat = 0;
    if (musicOn) music(true);
  }

  window.SFX = { init, play, music, setTheme, get musicOn() { return musicOn; }, get ready() { return !!ac && ac.state === 'running'; } };
})();
