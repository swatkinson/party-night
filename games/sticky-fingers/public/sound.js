// Sticky Fingers: the band and the noises, all Web Audio. TV only.
//   play(name, x)         an effect; x from -1 (left) to 1
//   song(name)            'lobby', 'prowl', 'chase', 'panic', 'after' or null
// The music follows what's on the screen and nothing else, or it would give the burglar away.
window.SF_SOUND = (() => {
  let ac = null, master, band, fx, room, noise, muted = false, now = null, want = null, timer = null, dest = null;
  const NOTE = { C: 0, 'C#': 1, Db: 1, D: 2, Eb: 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, Ab: 8, A: 9, Bb: 10, B: 11 };
  const midi = (s) => { const m = s.match(/^([A-G][#b]?)(\d)$/); return NOTE[m[1]] + 12 * (Number(m[2]) + 1); };
  const hz = (n) => 440 * 2 ** ((n - 69) / 12);

  // One tune in D minor. It tiptoes, then it runs. Each bar: chord, then eight eighths of melody
  const CHORDS = { Dm: ['D2', 'F3', 'A3', 'B3'], Gm: ['G2', 'F3', 'Bb3', 'D4'], A7: ['A2', 'G3', 'C#4', 'E4'], Bb: ['Bb2', 'F3', 'G#3', 'D4'], E7: ['E2', 'G#3', 'B3', 'D4'], Am: ['A2', 'E3', 'G3', 'C4'] };
  const A = [['Dm', 'D4 . F4 . . A4 G#4 A4'], ['Dm', 'F4 . D4 . . . . .'], ['Gm', 'G4 . Bb4 . . D5 C#5 D5'], ['A7', 'Bb4 . A4 . . . . .'], ['Dm', 'A4 . D5 . . C5 A4 F4'], ['Bb', 'D4 . F4 G#4 . A4 . .'], ['E7', 'G4 . E4 . C#4 . E4 .'], ['Dm', 'D4 . . . D5 . . .']];
  const B = [['Gm', 'Bb4 . . G4 . Bb4 D5 .'], ['Dm', 'A4 . . F4 . A4 . .'], ['E7', 'G#4 . B4 . D5 . B4 .'], ['A7', 'C#5 . A4 . G4 . E4 .'], ['Gm', 'D5 . . Bb4 . G4 . .'], ['Dm', 'F4 . A4 . D5 . . .'], ['Bb', 'F4 . G#4 . Bb4 . D5 .'], ['A7', 'C#5 . . . A4 . . .']];
  const C = [['Dm', '. . . . . . . .'], ['Dm', '. . . . . A4 G#4 A4'], ['Am', '. . . . . . . .'], ['A7', '. . E4 . . C#4 . .']];
  const SONGS = {
    lobby: { bpm: 112, form: [A, B, A, C], lead: 'clarinet', feel: 'stroll', vol: 0.75 },
    prowl: { bpm: 96, form: [C, A, C, B], lead: 'vibes', feel: 'tiptoe', vol: 0.55 },
    chase: { bpm: 190, form: [A, B], lead: 'brass', feel: 'run', vol: 0.8 },
    panic: { bpm: 214, form: [B, A], lead: 'brass', feel: 'panic', vol: 0.9 },
    after: { bpm: 124, form: [A, B], lead: 'clarinet', feel: 'stroll', vol: 0.65 },
  };
  const VOICES = {
    pizz: { osc: [['triangle', 1, 1], ['sine', 2, 0.2]], a: 0.004, d: 0.36, s: 0, v: 0.75, f: 1400 },
    vibes: { osc: [['sine', 1, 1], ['sine', 4, 0.14]], a: 0.003, d: 0.9, s: 0, v: 0.4, wet: 0.6 },
    clarinet: { osc: [['square', 1, 0.4], ['sine', 1, 0.6]], a: 0.03, d: 0.1, s: 0.75, v: 0.3, f: 1700, wet: 0.35 },
    brass: { osc: [['sawtooth', 1, 0.5], ['sawtooth', 1.006, 0.5]], a: 0.015, d: 0.12, s: 0.6, v: 0.28, f: 2300, wet: 0.3 },
    keys: { osc: [['sine', 1, 0.9], ['triangle', 2, 0.15]], a: 0.005, d: 0.4, s: 0, v: 0.17, wet: 0.4 },
  };
  function voice(name, n, t, len, vol, to = now?.gain || band) {
    const V = VOICES[name], g = ac.createGain(), end = t + (V.s ? len : V.d) + 0.08, v = vol * V.v;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + V.a);
    if (V.s) { g.gain.setTargetAtTime(v * V.s, t + V.a, V.d); g.gain.setTargetAtTime(0, t + len, 0.03); } else g.gain.exponentialRampToValueAtTime(0.0006, end);
    let head = g; if (V.f) { head = ac.createBiquadFilter(); head.type = 'lowpass'; head.frequency.value = V.f; head.connect(g); }
    for (const [type, k, loud] of V.osc) { const o = ac.createOscillator(), q = ac.createGain(); o.type = type; o.frequency.value = hz(n) * k; q.gain.value = loud; o.connect(q); q.connect(head); o.start(t); o.stop(end + 0.1); }
    g.connect(to); if (V.wet) { const w = ac.createGain(); w.gain.value = V.wet; g.connect(w); w.connect(room); }
  }
  function hiss(t, len, freq, vol, { type = 'bandpass', to = dest || fx, end = freq } = {}) {
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise; s.loop = true;
    f.type = type; f.frequency.setValueAtTime(freq, t); f.frequency.exponentialRampToValueAtTime(Math.max(30, end), t + len);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0006, t + len); s.connect(f); f.connect(g); g.connect(to); s.start(t, Math.random()); s.stop(t + len + 0.02);
  }
  function tone(t, a, b, len, vol, { type = 'sine', to = dest || fx } = {}) {
    const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(a, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, b), t + len);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0006, t + len); o.connect(g); g.connect(to); o.start(t); o.stop(t + len + 0.02);
  }

  function bar(S, n, t0, beat) {
    const all = S.form.flat(), [name, line] = all[n % all.length], ch = CHORDS[name].map(midi), to = now.gain, eighth = beat / 2;
    const fast = S.feel === 'run' || S.feel === 'panic', swing = fast ? 0.04 : 0.16, at = (i) => t0 + i * eighth + (i % 2 ? eighth * swing * 2 : 0), v = S.vol;
    line.split(' ').forEach((k, i, L) => { if (k === '.') return; let len = 1; while (i + len < 8 && L[i + len] === '.' && len < 3) len++; voice(S.lead, midi(k) + (S.lead === 'brass' ? 0 : 12), at(i), eighth * len * 0.8, v); });
    const root = ch[0], walk = fast ? [0, 3, 7, 10] : S.feel === 'tiptoe' ? [0, null, 7, null] : [0, 7, 12, 7];
    walk.forEach((d, i) => { if (d !== null) voice('pizz', root + d + (root < 40 ? 12 : 0) - (fast ? 0 : 0), t0 + i * beat, beat * 0.8, v); });
    if (S.feel === 'tiptoe') { if (n % 4 === 3) voice('pizz', root + 11, at(7), 0.1, v * 0.7); }
    for (const i of fast ? [1, 3, 6] : [3, 7]) for (const m of ch.slice(1)) voice('keys', m, at(i), eighth * 0.6, v * (fast ? 1.2 : 0.9));
    for (let i = 0; i < 8; i++) {
      if (fast) hiss(at(i), 0.05, 7500, (i % 2 ? 0.05 : 0.09) * v, { type: 'highpass', to });
      else if (i % 2 === 0 || i === 3 || i === 7) hiss(at(i), 0.13, 4200, 0.035 * v, { to });
    }
    for (const i of [2, 6]) { hiss(at(i), 0.07, 1900, (fast ? 0.22 : 0.16) * v, { to }); if (!fast) tone(at(i), 1500, 1100, 0.04, 0.05 * v, { to }); }
    if (fast) for (const i of [0, 4]) tone(at(i), 130, 45, 0.16, 0.5 * v, { to });
    if (S.feel === 'panic') { tone(t0, 620, 930, beat * 2, 0.05, { type: 'triangle', to }); tone(t0 + beat * 2, 930, 620, beat * 2, 0.05, { type: 'triangle', to }); for (let i = 0; i < 16; i++) hiss(t0 + i * beat / 4, 0.04, 2600, i % 4 ? 0.04 : 0.1, { to }); }
  }
  function run() {
    if (!now) return;
    if (now.at < ac.currentTime - 0.2) now.at = ac.currentTime + 0.05; // the page was asleep
    while (now.at < ac.currentTime + 0.5) { const beat = 60 / now.S.bpm; bar(now.S, now.n++, now.at, beat); now.at += beat * 4; }
  }
  function song(name) {
    want = name;
    if (!ac || ac.state !== 'running' || now?.name === name || (!now && !name)) return;
    if (now) { const g = now.gain, t = ac.currentTime; g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(0, t + 0.25); setTimeout(() => g.disconnect(), 3000); }
    now = null; clearInterval(timer);
    if (!name) return;
    const gain = ac.createGain(); gain.connect(band);
    now = { name, S: SONGS[name], n: 0, at: ac.currentTime + 0.1, gain }; run(); timer = setInterval(run, 100);
  }

  const each = (n, gap, fn) => { for (let i = 0; i < n; i++) fn(i, ac.currentTime + i * gap); };
  const FX = {
    step: (t) => { tone(t, 210, 120, 0.07, 0.16); hiss(t, 0.05, 900, 0.1); },
    heart: (t) => { tone(t, 70, 42, 0.14, 0.75); tone(t + 0.19, 60, 38, 0.16, 0.55); },
    beep: () => each(3, 0.12, (i, t) => tone(t, 1760, 1760, 0.08, 0.2, { type: 'square' })),
    spotted: (t) => { for (const n of [62, 65, 68, 71]) tone(t, hz(n), hz(n + 1), 0.4, 0.13, { type: 'sawtooth' }); hiss(t, 0.3, 5000, 0.15, { type: 'highpass' }); },
    catch: (t) => { hiss(t, 0.1, 900, 0.6, { type: 'lowpass' }); tone(t, 180, 45, 0.3, 0.7); hiss(t + 0.08, 0.7, 1800, 0.35, { end: 300 }); [74, 69, 65, 62].forEach((n, i) => tone(t + 0.15 + i * 0.1, hz(n), hz(n), 0.16, 0.16, { type: 'square' })); },
    tackle: (t) => hiss(t, 0.18, 700, 0.35, { end: 2200 }), miss: (t) => { tone(t, 130, 50, 0.18, 0.6); hiss(t, 0.1, 500, 0.4, { type: 'lowpass' }); },
    sack: (t) => { hiss(t, 0.28, 1500, 0.45, { end: 350 }); tone(t + 0.05, 420, 130, 0.3, 0.2, { type: 'triangle' }); }, free: (t) => { tone(t, 380, 980, 0.12, 0.25); tone(t + 0.1, 900, 1300, 0.1, 0.15); },
    zap: () => each(9, 0.03, (i, t) => tone(t, 500 + Math.random() * 2400, 160, 0.06, 0.16, { type: 'sawtooth' })),
    topple: (t) => { tone(t, 150, 40, 0.35, 0.7); each(9, 0.05, (i, q) => { hiss(q + 0.08, 0.12, 2600 - i * 200, 0.32); tone(q + 0.08, 1900 - i * 120, 1500, 0.05, 0.08, { type: 'triangle' }); }); },
    lock: (t) => { tone(t, 900, 700, 0.05, 0.22, { type: 'square' }); hiss(t, 0.05, 3200, 0.35); tone(t + 0.12, 500, 420, 0.08, 0.25, { type: 'square' }); }, unlocked: (t) => { tone(t, 600, 1100, 0.08, 0.2, { type: 'square' }); },
    klaxon: () => each(4, 0.52, (i, t) => { tone(t, 466, 455, 0.4, 0.3, { type: 'sawtooth' }); tone(t, 349, 340, 0.4, 0.3, { type: 'sawtooth' }); }),
    fuse: (t) => { hiss(t, 0.3, 5200, 0.3, { type: 'highpass' }); each(5, 0.05, (i, q) => tone(q, 2200 + Math.random() * 1500, 400, 0.04, 0.09, { type: 'square' })); }, art: (t) => { tone(t, 560, 420, 0.28, 0.24, { type: 'triangle' }); tone(t + 0.26, 420, 300, 0.4, 0.24, { type: 'triangle' }); },
    smoke: (t) => hiss(t, 1.1, 2600, 0.35, { end: 500 }), place: (t) => tone(t, 500, 260, 0.08, 0.25), pickup: (t) => tone(t, 300, 620, 0.09, 0.22),
    ui: (t) => tone(t, 620, 780, 0.06, 0.16), join: (t) => { tone(t, 587, 587, 0.09, 0.2); tone(t + 0.08, 880, 880, 0.16, 0.2); }, no: (t) => tone(t, 190, 130, 0.16, 0.18, { type: 'square' }),
    count: (t) => tone(t, 440, 440, 0.12, 0.25, { type: 'triangle' }), go: (t) => { tone(t, 880, 880, 0.4, 0.25, { type: 'triangle' }); hiss(t, 0.5, 6000, 0.15, { type: 'highpass' }); }, tick: (t) => tone(t, 1100, 900, 0.03, 0.12), pass: (t) => { tone(t, 700, 260, 0.35, 0.22, { type: 'triangle' }); },
    escaped: () => [62, 65, 69, 74, 77, 81].forEach((n, i) => { const t = ac.currentTime + i * 0.11; voice('brass', n, t, 0.25, 0.8, fx); }), lost: () => [69, 68, 67, 66, 62].forEach((n, i) => voice('clarinet', n, ac.currentTime + i * 0.2, i === 4 ? 0.8 : 0.17, 0.7, fx)),
    win: () => [62, 65, 69, 74, 69, 74, 78, 81].forEach((n, i) => { voice('brass', n, ac.currentTime + i * 0.13, i === 7 ? 1 : 0.12, 0.6, fx); voice('brass', n - 5, ac.currentTime + i * 0.13, i === 7 ? 1 : 0.12, 0.4, fx); }),
  };
  const lastAt = {};
  function play(name, x = 0) {
    if (!ac || ac.state !== 'running' || !FX[name]) return;
    const t = ac.currentTime; if (t - (lastAt[name] ?? -9) < 0.04) return; lastAt[name] = t;
    const p = ac.createStereoPanner(); p.pan.value = Math.max(-0.8, Math.min(0.8, x)); p.connect(fx); dest = p; FX[name](t); dest = null; setTimeout(() => p.disconnect(), 4000);
  }
  function unlock() {
    if (!ac) {
      ac = new (window.AudioContext || window.webkitAudioContext)();
      const gain = (v, to) => { const g = ac.createGain(); g.gain.value = v; g.connect(to); return g; }, limit = ac.createDynamicsCompressor(); limit.threshold.value = -14; limit.connect(ac.destination);
      master = gain(muted ? 0 : 1, limit); band = gain(0.6, master); fx = gain(1.2, master);
      noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      const ir = ac.createBuffer(2, ac.sampleRate * 1.6, ac.sampleRate); for (let k = 0; k < 2; k++) { const q = ir.getChannelData(k); for (let i = 0; i < q.length; i++) q[i] = (Math.random() * 2 - 1) * (1 - i / q.length) ** 3; } // a big empty hall
      const verb = ac.createConvolver(); verb.buffer = ir; verb.connect(gain(0.25, master)); room = gain(0.5, verb);
    }
    return ac.resume().then(() => { const s = want; if (s && !now) song(s); });
  }
  return { unlock, play, song, ready: () => ac?.state === 'running', mute() { muted = !muted; if (master) master.gain.value = muted ? 0 : 1; return muted; } };
})();
