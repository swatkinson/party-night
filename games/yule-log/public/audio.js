// Every sound on the TV, made with Web Audio: the crackle, the effects, and a quiet music box that plays
// public-domain carols. Nothing plays until SFX.start() runs from a click or key press.
(() => {
  let ac = null, master = null, fxBus = null, musicBus = null, noise = null, rumble = null, rumbleGain = null;
  let heat = 0.5;
  let musicOn = true;

  const midi = (n) => 440 * Math.pow(2, (n - 69) / 12);
  const NOTE = (s) => { const m = /^([A-G])(#|b)?(\d)$/.exec(s); const base = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[m[1]]; return 12 * (Number(m[3]) + 1) + base + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0); };

  function start() {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ac = new AC();
    master = ac.createGain(); master.gain.value = 0.9; master.connect(ac.destination);
    fxBus = ac.createGain(); fxBus.gain.value = 0.8; fxBus.connect(master);
    musicBus = ac.createGain(); musicBus.gain.value = musicOn ? 0.22 : 0; musicBus.connect(master);
    const len = ac.sampleRate * 2;
    noise = ac.createBuffer(1, len, ac.sampleRate);
    const d = noise.getChannelData(0);
    let b = 0;
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    // A brown-noise loop for the fire's low roar
    const brown = ac.createBuffer(1, len, ac.sampleRate);
    const bd = brown.getChannelData(0);
    for (let i = 0; i < len; i++) { b = (b + 0.02 * (Math.random() * 2 - 1)) / 1.02; bd[i] = b * 3.5; }
    rumble = ac.createBufferSource(); rumble.buffer = brown; rumble.loop = true;
    const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 420;
    rumbleGain = ac.createGain(); rumbleGain.gain.value = 0.15;
    rumble.connect(lp).connect(rumbleGain).connect(master); rumble.start();
    setInterval(crackleTick, 45);
    musicLoop();
  }

  const t0 = () => ac.currentTime;
  function noiseBurst({ dur = 0.05, freq = 3000, q = 1, gain = 0.2, type = 'bandpass', sweepTo = null, at = 0, attack = 0.002 } = {}) {
    if (!ac) return;
    const s = ac.createBufferSource(); s.buffer = noise;
    const f = ac.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = ac.createGain();
    const t = t0() + at;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    if (sweepTo) f.frequency.exponentialRampToValueAtTime(sweepTo, t + dur);
    s.connect(f).connect(g).connect(fxBus);
    s.start(t, Math.random() * 1.5); s.stop(t + dur + 0.05);
  }
  function tone({ freq = 440, dur = 0.3, type = 'sine', gain = 0.15, to = null, at = 0, bus = fxBus, attack = 0.01 } = {}) {
    if (!ac) return;
    const o = ac.createOscillator(); o.type = type; const g = ac.createGain();
    const t = t0() + at;
    o.frequency.setValueAtTime(freq, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(bus); o.start(t); o.stop(t + dur + 0.05);
    return o;
  }

  function crackleTick() {
    if (!ac) return;
    rumbleGain.gain.setTargetAtTime(0.08 + Math.min(1.6, heat) * 0.1, t0(), 0.3);
    if (Math.random() < 0.12 + heat * 0.25) noiseBurst({ dur: 0.012 + Math.random() * 0.03, freq: 1500 + Math.random() * 4500, q: 0.7 + Math.random() * 2, gain: 0.04 + Math.random() * 0.12 * Math.min(1.5, heat) });
    if (Math.random() < 0.01 + heat * 0.01) for (let i = 0; i < 3 + Math.random() * 4; i++) noiseBurst({ dur: 0.02, freq: 2500 + Math.random() * 3000, gain: 0.12, at: i * (0.03 + Math.random() * 0.06) });
  }

  const SFX = {
    start,
    get on() { return !!ac && ac.state === 'running'; },
    setHeat: (h) => { heat = h; },
    setMusic: (on) => { musicOn = on; if (musicBus) musicBus.gain.setTargetAtTime(on ? 0.22 : 0, t0(), 0.5); },
    whoosh: () => noiseBurst({ dur: 0.5, freq: 400, sweepTo: 2400, q: 0.8, gain: 0.25, attack: 0.15 }),
    thud: (mass = 1) => { tone({ freq: 90 + 40 / mass, to: 45, dur: 0.25, gain: 0.25 * Math.min(1.5, mass) }); noiseBurst({ dur: 0.15, freq: 600, type: 'lowpass', gain: 0.2 }); for (let i = 0; i < 6; i++) noiseBurst({ dur: 0.02, freq: 3000 + Math.random() * 2000, gain: 0.1, at: 0.05 + i * 0.04 }); },
    pop: () => { noiseBurst({ dur: 0.06, freq: 1200, q: 3, gain: 0.5 }); tone({ freq: 500, to: 180, dur: 0.08, gain: 0.15, type: 'triangle' }); },
    bonk: () => { tone({ freq: 220, to: 120, dur: 0.25, gain: 0.35, type: 'triangle' }); noiseBurst({ dur: 0.08, freq: 900, gain: 0.3 }); },
    boom: () => { noiseBurst({ dur: 1.4, freq: 900, type: 'lowpass', sweepTo: 80, gain: 0.9, attack: 0.005 }); tone({ freq: 70, to: 30, dur: 0.8, gain: 0.5 }); },
    whistle: (at = 0) => tone({ freq: 900 + Math.random() * 600, to: 2600, dur: 0.6, gain: 0.06, type: 'sine', at }),
    bang: (at = 0) => noiseBurst({ dur: 0.35, freq: 1400, type: 'lowpass', sweepTo: 200, gain: 0.5, at }),
    hiss: (dur = 2) => noiseBurst({ dur, freq: 6000, type: 'highpass', gain: 0.18, attack: 0.05 }),
    roar: () => { noiseBurst({ dur: 1.8, freq: 200, sweepTo: 1200, type: 'lowpass', gain: 0.6, attack: 0.2 }); },
    sparkle: () => { for (let i = 0; i < 8; i++) tone({ freq: midi(84 + Math.floor(Math.random() * 12)), dur: 0.25, gain: 0.04, at: i * 0.07 }); },
    puff: () => noiseBurst({ dur: 0.7, freq: 300, sweepTo: 900, type: 'bandpass', q: 0.5, gain: 0.3, attack: 0.1 }),
    rip: () => noiseBurst({ dur: 0.35, freq: 2500, q: 0.6, gain: 0.25, sweepTo: 5000 }),
    // A tiny shriek that falls
    scream: () => { const o = tone({ freq: 900, to: 300, dur: 0.9, type: 'sawtooth', gain: 0.07, attack: 0.03 }); if (o) { const v = ac.createOscillator(); const vg = ac.createGain(); v.frequency.value = 18; vg.gain.value = 40; v.connect(vg).connect(o.frequency); v.start(); v.stop(t0() + 1); } },
    hoho: () => { [0, 0.28, 0.56].forEach((at, i) => tone({ freq: i === 2 ? 150 : 120, to: i === 2 ? 70 : 105, dur: i === 2 ? 1.1 : 0.22, type: 'sawtooth', gain: 0.08, at })); },
    squeal: () => tone({ freq: 700, to: 2400, dur: 1.4, type: 'triangle', gain: 0.08, attack: 0.3 }),
    // Combo found: sleigh bells and a rising arpeggio
    jingle: () => {
      for (let i = 0; i < 14; i++) noiseBurst({ dur: 0.08, freq: 7000 + Math.random() * 2000, q: 5, gain: 0.15, at: i * 0.07 });
      [72, 76, 79, 84, 88].forEach((n, i) => tone({ freq: midi(n), dur: 0.6, gain: 0.12, type: 'triangle', at: 0.1 + i * 0.09 }));
    },
    unlock: () => [60, 64, 67, 72, 67, 72, 76].forEach((n, i) => tone({ freq: midi(n), dur: 0.35, gain: 0.1, type: 'square', at: i * 0.12 })),
    // The singing reindeer: one carol, slowing down and dropping in pitch as it melts
    singer() {
      const tune = JINGLE;
      let i = 0, next = 0, alive = true, p = 0;
      const step = () => {
        if (!alive || !ac) return;
        const [n, beats] = tune[i % tune.length];
        const slow = 1 + p * 2.2;
        const drop = -p * 9 + (Math.random() - 0.5) * p * 2;
        tone({ freq: midi(NOTE(n) + 12 + drop), dur: beats * 0.16 * slow, type: 'square', gain: 0.05 });
        i++;
        next = setTimeout(step, beats * 170 * slow);
      };
      step();
      return { set progress(v) { p = v; }, stop() { alive = false; clearTimeout(next); } };
    },
  };

  // ---------- the music box ----------
  const SILENT = [['G4', 1.5], ['A4', 0.5], ['G4', 1], ['E4', 3], ['G4', 1.5], ['A4', 0.5], ['G4', 1], ['E4', 3], ['D5', 2], ['D5', 1], ['B4', 3], ['C5', 2], ['C5', 1], ['G4', 3],
    ['A4', 2], ['A4', 1], ['C5', 1.5], ['B4', 0.5], ['A4', 1], ['G4', 1.5], ['A4', 0.5], ['G4', 1], ['E4', 3], ['A4', 2], ['A4', 1], ['C5', 1.5], ['B4', 0.5], ['A4', 1], ['G4', 1.5], ['A4', 0.5], ['G4', 1], ['E4', 3],
    ['D5', 2], ['D5', 1], ['F5', 1.5], ['D5', 0.5], ['B4', 1], ['C5', 3], ['E5', 3], ['C5', 1], ['G4', 1], ['E4', 1], ['G4', 1.5], ['F4', 0.5], ['D4', 1], ['C4', 6]];
  const DECK = [['G4', 1.5], ['F4', 0.5], ['E4', 1], ['D4', 1], ['C4', 1], ['D4', 1], ['E4', 1], ['C4', 1], ['D4', 0.5], ['E4', 0.5], ['F4', 0.5], ['D4', 0.5], ['E4', 1.5], ['D4', 0.5], ['C4', 1], ['B3', 1], ['C4', 2],
    ['G4', 1.5], ['F4', 0.5], ['E4', 1], ['D4', 1], ['C4', 1], ['D4', 1], ['E4', 1], ['C4', 1], ['D4', 0.5], ['E4', 0.5], ['F4', 0.5], ['D4', 0.5], ['E4', 1.5], ['D4', 0.5], ['C4', 1], ['B3', 1], ['C4', 2],
    ['D4', 1.5], ['E4', 0.5], ['F4', 1], ['D4', 1], ['E4', 1.5], ['F4', 0.5], ['G4', 1], ['D4', 1], ['E4', 0.5], ['F#4', 0.5], ['G4', 1], ['A4', 0.5], ['B4', 0.5], ['C5', 1], ['B4', 1], ['A4', 1], ['G4', 2],
    ['G4', 1.5], ['F4', 0.5], ['E4', 1], ['D4', 1], ['C4', 1], ['D4', 1], ['E4', 1], ['C4', 1], ['A4', 0.5], ['A4', 0.5], ['A4', 0.5], ['A4', 0.5], ['G4', 1.5], ['F4', 0.5], ['E4', 1], ['D4', 1], ['C4', 2]];
  const JINGLE = [['E4', 1], ['E4', 1], ['E4', 2], ['E4', 1], ['E4', 1], ['E4', 2], ['E4', 1], ['G4', 1], ['C4', 1.5], ['D4', 0.5], ['E4', 4],
    ['F4', 1], ['F4', 1], ['F4', 1.5], ['F4', 0.5], ['F4', 1], ['E4', 1], ['E4', 1], ['E4', 0.5], ['E4', 0.5], ['E4', 1], ['D4', 1], ['D4', 1], ['E4', 1], ['D4', 2], ['G4', 2],
    ['E4', 1], ['E4', 1], ['E4', 2], ['E4', 1], ['E4', 1], ['E4', 2], ['E4', 1], ['G4', 1], ['C4', 1.5], ['D4', 0.5], ['E4', 4],
    ['F4', 1], ['F4', 1], ['F4', 1], ['F4', 1], ['F4', 1], ['E4', 1], ['E4', 1], ['E4', 0.5], ['E4', 0.5], ['G4', 1], ['G4', 1], ['F4', 1], ['D4', 1], ['C4', 4]];
  const SONGS = [{ tune: SILENT, beat: 0.62 }, { tune: DECK, beat: 0.42 }, { tune: JINGLE, beat: 0.36 }];

  function bell(n, at, dur) {
    const f = midi(NOTE(n) + 12);
    tone({ freq: f, dur: Math.max(0.6, dur * 1.6), gain: 0.16, type: 'sine', at, bus: musicBus, attack: 0.004 });
    tone({ freq: f * 2.01, dur: 0.5, gain: 0.04, type: 'sine', at, bus: musicBus, attack: 0.002 });
    tone({ freq: f * 3.98, dur: 0.18, gain: 0.015, type: 'sine', at, bus: musicBus, attack: 0.002 });
  }
  let song = 0;
  function musicLoop() {
    const { tune, beat } = SONGS[song % SONGS.length];
    song++;
    let at = 0.2;
    for (const [n, b] of tune) { bell(n, at, b * beat); at += b * beat; }
    // A rest between carols, so it stays in the background
    setTimeout(musicLoop, (at + 14) * 1000);
  }

  window.SFX = SFX;
})();
