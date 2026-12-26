// Every sound on the TV, made with Web Audio: the crackle, the effects and the music. Classic has a
// plucked guitar by a lake at night (crickets, an owl, water); Christmas has a music box that plays
// public-domain carols. THEMES at the bottom says which is which. Nothing plays until SFX.start() runs
// from a click or key press.
(() => {
  let ac = null, master = null, fxBus = null, musicBus = null, noise = null, rumble = null, rumbleGain = null;
  let heat = 0.5;
  let musicOn = true;
  let theme = 'classic';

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
    startLake();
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
    // Swaps the music and the night sounds at once
    setTheme(next) {
      if (next === theme || !THEMES[next]) return;
      theme = next; song = 0;
      if (!ac) return;
      clearTimeout(musicTimer);
      songBus?.disconnect();
      setLake();
      musicLoop();
    },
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
    hoho: () => THEMES[theme].hoho(),
    squeal: () => tone({ freq: 700, to: 2400, dur: 1.4, type: 'triangle', gain: 0.08, attack: 0.3 }),
    // Combo found
    combo: () => THEMES[theme].combo(),
    unlock: () => [60, 64, 67, 72, 67, 72, 76].forEach((n, i) => tone({ freq: midi(n), dur: 0.35, gain: 0.1, type: 'square', at: i * 0.12 })),
    // The singing reindeer or fish: one song, slowing down and dropping in pitch as it melts
    singer() {
      const tune = THEMES[theme].singer;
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

  // ---------- Christmas: a music box ----------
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
  const CAROLS = [{ tune: SILENT, beat: 0.62 }, { tune: DECK, beat: 0.42 }, { tune: JINGLE, beat: 0.36 }];

  function bell(n, at, dur) {
    const f = midi(NOTE(n) + 12);
    tone({ freq: f, dur: Math.max(0.6, dur * 1.6), gain: 0.16, type: 'sine', at, bus: songBus, attack: 0.004 });
    tone({ freq: f * 2.01, dur: 0.5, gain: 0.04, type: 'sine', at, bus: songBus, attack: 0.002 });
    tone({ freq: f * 3.98, dur: 0.18, gain: 0.015, type: 'sine', at, bus: songBus, attack: 0.002 });
  }

  // ---------- classic: a guitar by the lake ----------
  // A plucked string (Karplus-Strong), made once per note and kept
  const strings = {};
  function string(n) {
    if (strings[n]) return strings[n];
    const sr = ac.sampleRate, len = Math.floor(sr * 2.6), period = Math.round(sr / midi(n));
    const buf = ac.createBuffer(1, len, sr), d = buf.getChannelData(0);
    let prev = 0;
    for (let i = 0; i < period; i++) { prev = prev * 0.55 + (Math.random() * 2 - 1) * 0.45; d[i] = prev; } // soft fingers, not a pick
    for (let i = period; i < len; i++) d[i] = (d[i - period] + (d[i - period - 1] || 0)) * 0.4985;
    let top = 0;
    for (let i = 0; i < period * 4; i++) top = Math.max(top, Math.abs(d[i]));
    for (let i = 0; i < len; i++) d[i] *= Math.min(1, i / 60) * Math.min(1, (len - i) / (sr * 0.4)) / top;
    return (strings[n] = buf);
  }
  function pluck(n, at, gain, bus) {
    if (!ac) return;
    const s = ac.createBufferSource(); s.buffer = string(n);
    const g = ac.createGain(); g.gain.value = gain;
    s.connect(g).connect(bus); s.start(t0() + at);
  }
  // Chords as MIDI notes, bass first
  const CHORD = { C: [48, 52, 55, 60, 64], G: [43, 50, 55, 59, 62], Am: [45, 52, 57, 60, 64], F: [41, 53, 57, 60, 65], Em: [40, 52, 55, 59, 64], D: [50, 57, 62, 66, 69], D7: [50, 57, 60, 66, 69], Dm: [50, 57, 62, 65, 69], G7: [43, 50, 53, 59, 62], Cmaj: [48, 55, 59, 64, 67] };
  // tune: [note or null for a rest, beats]. chords: one per bar. Two tunes written for this game, and
  // Red River Valley, which is traditional.
  const EMBERS = { beat: 0.5, bar: 4, chords: ['C', 'Am', 'F', 'G', 'C', 'Em', 'F', 'G7', 'Am', 'Em', 'F', 'C', 'Dm', 'G7', 'C', 'C'],
    tune: [['E5', 1.5], ['D5', 0.5], ['C5', 2], ['A4', 1], ['C5', 1], ['E5', 2], ['F5', 1.5], ['E5', 0.5], ['C5', 2], ['D5', 3], [null, 1],
      ['E5', 1.5], ['G5', 0.5], ['E5', 2], ['B4', 1], ['D5', 1], ['G4', 2], ['A4', 1], ['C5', 1], ['F5', 1], ['E5', 1], ['D5', 3], [null, 1],
      ['C5', 1], ['E5', 1], ['A5', 2], ['G5', 1.5], ['E5', 0.5], ['B4', 2], ['A4', 1], ['C5', 1], ['F5', 1.5], ['A5', 0.5], ['G5', 3], [null, 1],
      ['F5', 1.5], ['E5', 0.5], ['D5', 2], ['B4', 1], ['D5', 1], ['F5', 1], ['D5', 1], ['C5', 4], [null, 4]] };
  const LOW_WATER = { beat: 0.56, bar: 3, chords: ['Am', 'F', 'C', 'G', 'Am', 'F', 'G', 'G', 'F', 'C', 'Dm', 'Am', 'F', 'G7', 'C', 'C'],
    tune: [['A4', 1], ['C5', 1], ['E5', 1], ['F5', 2], ['E5', 1], ['G5', 2], ['E5', 1], ['D5', 3], ['C5', 1], ['E5', 1], ['A5', 1], ['A5', 2], ['G5', 1], ['D5', 3], [null, 3],
      ['F5', 2], ['A5', 1], ['G5', 2], ['E5', 1], ['F5', 1], ['E5', 1], ['D5', 1], ['E5', 3], ['C5', 1], ['A4', 1], ['C5', 1], ['D5', 1], ['B4', 1], ['G4', 1], ['C5', 3], [null, 3]] };
  const RED_RIVER = { beat: 0.46, bar: 4, pickup: 2, chords: ['G', 'G', 'G', 'G', 'G', 'G', 'D7', 'D7', 'G', 'G', 'C', 'C', 'D7', 'D7', 'G', 'G'],
    tune: [['D4', 1], ['G4', 1], ['B4', 1.5], ['B4', 0.5], ['A4', 1], ['G4', 1], ['A4', 1.5], ['G4', 0.5], ['E4', 1], ['G4', 5], [null, 2], ['D4', 1], ['G4', 1],
      ['B4', 1], ['G4', 1], ['B4', 1], ['D5', 1], ['C5', 2], ['B4', 2], ['A4', 6], ['D5', 1], ['C5', 1],
      ['B4', 1.5], ['B4', 0.5], ['A4', 1], ['G4', 1], ['A4', 1], ['B4', 1], ['D5', 1], ['C5', 1], ['C5', 4], [null, 2], ['E4', 1], ['E4', 1],
      ['F#4', 1.5], ['F#4', 0.5], ['G4', 1], ['A4', 1], ['B4', 2], ['A4', 2], ['G4', 6]] };
  // Row, Row, Row Your Boat (traditional), for the fish
  const ROW = [['C4', 1.5], ['C4', 1.5], ['C4', 1], ['D4', 0.5], ['E4', 1.5], ['E4', 1], ['D4', 0.5], ['E4', 1], ['F4', 0.5], ['G4', 3],
    ['C5', 0.5], ['C5', 0.5], ['C5', 0.5], ['G4', 0.5], ['G4', 0.5], ['G4', 0.5], ['E4', 0.5], ['E4', 0.5], ['E4', 0.5], ['C4', 0.5], ['C4', 0.5], ['C4', 0.5],
    ['G4', 1], ['F4', 0.5], ['E4', 1], ['D4', 0.5], ['C4', 3]].map(([n, b]) => [n, b * 1.4]);

  // Fingerpicking under the melody; returns how long it lasts in seconds
  function playGuitar({ tune, chords, beat, bar, pickup = 0 }) {
    let at = 0.2;
    for (const [n, b] of tune) { if (n) pluck(NOTE(n), at + Math.random() * 0.012, 0.58, songBus); at += b * beat; }
    const pattern = bar === 3 ? [0, 2, 3, 4, 3, 2] : [0, 2, 3, 2, 4, 2, 3, 2]; // eighth notes, which string of the chord
    chords.forEach((c, i) => pattern.forEach((s, k) => pluck(CHORD[c][s], 0.2 + (pickup + i * bar + k / 2) * beat + Math.random() * 0.015, s ? 0.17 : 0.34, songBus)));
    return at;
  }

  // The night: crickets, water on the shore, and an owl now and then
  let lakeBus = null;
  const setLake = () => lakeBus?.gain.setTargetAtTime(theme === 'classic' ? 1 : 0, t0(), 0.15);
  function startLake() {
    lakeBus = ac.createGain(); lakeBus.gain.value = theme === 'classic' ? 1 : 0; lakeBus.connect(master);
    const water = ac.createBufferSource(); water.buffer = noise; water.loop = true; water.playbackRate.value = 0.6;
    const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 480; f.Q.value = 0.6;
    const g = ac.createGain(); g.gain.value = 0.012;
    // Two slow waves out of step, so the lapping never quite repeats
    for (const [hz, depth] of [[0.13, 0.007], [0.21, 0.005]]) { const o = ac.createOscillator(), og = ac.createGain(); o.frequency.value = hz; og.gain.value = depth; o.connect(og).connect(g.gain); o.start(); }
    water.connect(f).connect(g).connect(lakeBus); water.start();
    const cricket = (freq, gain, gap) => {
      if (theme === 'classic') { const n = 2 + Math.floor(Math.random() * 3); for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) tone({ freq: freq + Math.random() * 40, dur: 0.035, gain, at: i * 0.17 + k * 0.042, bus: lakeBus, attack: 0.008 }); }
      setTimeout(() => cricket(freq, gain, gap), gap * (0.7 + Math.random() * 1.2) * 1000);
    };
    cricket(4300, 0.011, 1.1); cricket(4750, 0.006, 1.7); cricket(3900, 0.004, 2.6);
    const owl = () => {
      if (theme === 'classic') for (const [at, dur, f0] of [[0, 0.32, 392], [0.62, 0.16, 385], [0.84, 0.16, 385], [1.12, 0.6, 370]]) { tone({ freq: f0, to: f0 * 0.93, dur, gain: 0.022, at, bus: lakeBus, attack: 0.07 }); tone({ freq: f0 * 2, to: f0 * 1.86, dur, gain: 0.003, at, bus: lakeBus, attack: 0.07 }); }
      setTimeout(owl, (28 + Math.random() * 50) * 1000);
    };
    setTimeout(owl, 9000);
  }

  // ---------- which theme sounds like what ----------
  const THEMES = {
    classic: {
      songs: [EMBERS, RED_RIVER, LOW_WATER].map((s) => () => playGuitar(s)),
      singer: ROW,
      // The gnome: a small grumble that gives up
      hoho: () => { [[0, 210, 180, 0.16], [0.24, 235, 190, 0.16], [0.55, 220, 95, 1.2]].forEach(([at, freq, to, dur]) => tone({ freq, to, dur, type: 'triangle', gain: 0.2, at, attack: 0.03 })); noiseBurst({ dur: 0.9, freq: 700, sweepTo: 250, q: 2, gain: 0.05, at: 0.55, attack: 0.1 }); },
      // Combo found: a big strum up the neck and a shower of sparks
      combo: () => {
        [48, 55, 60, 64, 67, 72].forEach((n, i) => pluck(n, i * 0.028, 0.34, fxBus));
        [53, 60, 65, 69, 72, 77].forEach((n, i) => pluck(n, 0.34 + i * 0.024, 0.34, fxBus));
        [48, 60, 67, 72, 76, 84].forEach((n, i) => pluck(n, 0.68 + i * 0.02, 0.42, fxBus));
        noiseBurst({ dur: 0.9, freq: 500, sweepTo: 3200, q: 0.6, gain: 0.16, attack: 0.3 });
        for (let i = 0; i < 12; i++) noiseBurst({ dur: 0.025, freq: 2500 + Math.random() * 3000, gain: 0.14, at: 0.68 + i * 0.05 });
      },
    },
    christmas: {
      songs: CAROLS.map(({ tune, beat }) => () => { let at = 0.2; for (const [n, b] of tune) { bell(n, at, b * beat); at += b * beat; } return at; }),
      singer: JINGLE,
      hoho: () => { [0, 0.28, 0.56].forEach((at, i) => tone({ freq: i === 2 ? 150 : 120, to: i === 2 ? 70 : 105, dur: i === 2 ? 1.1 : 0.22, type: 'sawtooth', gain: 0.08, at })); },
      // Combo found: sleigh bells and a rising arpeggio
      combo: () => {
        for (let i = 0; i < 14; i++) noiseBurst({ dur: 0.08, freq: 7000 + Math.random() * 2000, q: 5, gain: 0.15, at: i * 0.07 });
        [72, 76, 79, 84, 88].forEach((n, i) => tone({ freq: midi(n), dur: 0.6, gain: 0.12, type: 'triangle', at: 0.1 + i * 0.09 }));
      },
    },
  };

  let song = 0, songBus = null, musicTimer = 0;
  function musicLoop() {
    songBus = ac.createGain(); songBus.connect(musicBus); // one per song, so a theme switch can cut it off
    const { songs } = THEMES[theme];
    const lasts = songs[song++ % songs.length]();
    // A rest between songs, so it stays in the background
    musicTimer = setTimeout(musicLoop, (lasts + 14) * 1000);
  }

  window.SFX = SFX;
})();
