// All of Dust-Up's sound, made with Web Audio: the band that plays music.js, and the effects.
//
//   play(name, { x, gadget, vol })   an effect; x is where on the screen it comes from, -1 (left) to 1
//   song(name, mood) / heat(n)       which song, for which level, and how hot (music.js)
//   sting(name)                      stops the song and plays a flourish: 'round', 'draw'
//   vacuum(k)                        the motor, from 0 (off) to 1 (it's got you)
//   attach(ctx), fill(until)         for rendering offline (an OfflineAudioContext), to measure or export a song
window.DU_SOUND = (() => {
  const M = window.DU_MUSIC;
  let ac = null, master, sfx, music, duck, room, noiseBuf, motor = null, muted = false, dest = null;
  let now = null, timer = null; // now: { song, mood, heat, bar, at, gain }
  const ready = () => ac && (ac.state === 'running' || !!ac.startRendering);
  const hz = (n) => 440 * 2 ** ((n - 69) / 12);

  function attach(ctx) {
    ac = ctx;
    const gain = (v, to) => { const g = ac.createGain(); g.gain.value = v; g.connect(to); return g; };
    const limit = ac.createDynamicsCompressor(); limit.threshold.value = -12; limit.ratio.value = 6; limit.release.value = 0.18; limit.connect(ac.destination);
    master = gain(muted ? 0 : 1, limit); sfx = gain(0.9, master); duck = gain(1, master); music = gain(0.42, duck);
    noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // A small room, so the band isn't playing in a vacuum
    const ir = ac.createBuffer(2, ac.sampleRate * 1.1, ac.sampleRate);
    for (let c = 0; c < 2; c++) { const q = ir.getChannelData(c); for (let i = 0; i < q.length; i++) q[i] = (Math.random() * 2 - 1) * (1 - i / q.length) ** 3.2; }
    const verb = ac.createConvolver(); verb.buffer = ir; verb.connect(gain(0.3, duck)); room = gain(0.35, verb);
    dest = sfx;
  }
  function unlock() { if (!ac) attach(new (window.AudioContext || window.webkitAudioContext)()); return ac.resume(); }

  // ---------- the band ----------
  // osc: [type, times the pitch, loudness, detune]; a attack, d decay, s how loud it holds, r release (seconds)
  // f: a low-pass filter closing from f[0] to f[1] times the pitch; vib: vibrato depth; wet: how much room
  const VOICES = {
    synth: { osc: [['sawtooth', 1, 0.45], ['square', 1, 0.35, 5], ['sine', 1, 0.6]], a: 0.004, d: 0.22, s: 0.5, r: 0.05, f: [9, 3], v: 0.5, wet: 0 },
    pizz: { osc: [['triangle', 1, 1], ['sine', 2, 0.25]], a: 0.003, d: 0.34, s: 0, r: 0.05, f: [10, 2], v: 1.5, wet: 0.25 },
    tuba: { osc: [['sawtooth', 1, 0.5], ['triangle', 1, 0.8]], a: 0.02, d: 0.25, s: 0.55, r: 0.07, f: [5, 3], v: 0.75, wet: 0.1 },
    dub: { osc: [['sine', 1, 1], ['triangle', 2, 0.18], ['square', 1, 0.08]], a: 0.006, d: 0.4, s: 0.6, r: 0.08, v: 0.55, wet: 0 },
    clav: { osc: [['square', 1, 0.5], ['sawtooth', 1, 0.4, 7]], a: 0.002, d: 0.14, s: 0.12, r: 0.03, f: [9, 2], v: 0.75, wet: 0.15 },
    uke: { osc: [['triangle', 1, 0.9], ['sawtooth', 1, 0.14], ['sine', 3, 0.15]], a: 0.002, d: 0.24, s: 0, r: 0.04, f: [10, 3], v: 0.85, wet: 0.2 },
    keys: { osc: [['sine', 1, 0.9], ['sine', 4, 0.12], ['triangle', 1, 0.3, 4]], a: 0.006, d: 0.7, s: 0.25, r: 0.15, v: 0.46, wet: 0.4 },
    organ: { osc: [['sine', 0.5, 0.35], ['sine', 1, 0.6], ['sine', 2, 0.35], ['sine', 3, 0.2]], a: 0.012, d: 0.1, s: 0.8, r: 0.07, vib: 4, v: 0.42, wet: 0.5 },
    harpsi: { osc: [['sawtooth', 1, 0.45], ['square', 2, 0.22]], a: 0.002, d: 0.5, s: 0, r: 0.03, f: [14, 4], v: 2.6, wet: 0.3 },
    square: { osc: [['square', 1, 0.42], ['square', 1, 0.3, 9], ['triangle', 1, 0.4]], a: 0.006, d: 0.12, s: 0.62, r: 0.05, f: [7, 4], vib: 9, v: 0.85, wet: 0.3 },
    brass: { osc: [['sawtooth', 1, 0.5, -6], ['sawtooth', 1, 0.5, 6]], a: 0.018, d: 0.14, s: 0.65, r: 0.06, f: [3, 5.5], vib: 6, v: 1.35, wet: 0.35 },
    whistle: { osc: [['sine', 1, 1], ['triangle', 1, 0.16]], a: 0.03, d: 0.1, s: 0.8, r: 0.09, vib: 14, breath: 0.05, v: 0.62, wet: 0.5 },
    clarinet: { osc: [['square', 1, 0.42], ['sine', 1, 0.5]], a: 0.025, d: 0.1, s: 0.75, r: 0.06, f: [4, 3], vib: 7, v: 0.6, wet: 0.35 },
    marimba: { osc: [['sine', 1, 1], ['sine', 4, 0.35], ['triangle', 1, 0.2]], a: 0.002, d: 0.32, s: 0, r: 0.05, v: 1.15, wet: 0.35 },
    toy: { osc: [['sine', 1, 0.7], ['sine', 3.01, 0.32], ['triangle', 2, 0.24]], a: 0.001, d: 0.42, s: 0, r: 0.05, v: 1.5, wet: 0.35 },
    vibes: { osc: [['sine', 1, 0.9], ['sine', 4, 0.12], ['triangle', 1, 0.2]], a: 0.003, d: 0.9, s: 0.12, r: 0.25, vib: 10, v: 0.7, wet: 0.6 },
    spooky: { osc: [['sine', 1, 0.9], ['triangle', 1, 0.3]], a: 0.05, d: 0.1, s: 0.9, r: 0.12, vib: 28, v: 0.62, wet: 0.7 },
    arp: { osc: [['square', 1, 0.5]], a: 0.002, d: 0.07, s: 0.1, r: 0.02, f: [6, 2], v: 0.36, wet: 0.25 },
  };
  function voice(name, note, t, len, vol, to) {
    const V = VOICES[name], f = hz(note), g = ac.createGain(), v = vol * V.v, hold = V.s ? Math.max(len, V.a + 0.03) : V.a + V.d, end = t + hold + V.r;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + V.a);
    if (V.s) { g.gain.setTargetAtTime(v * V.s, t + V.a, V.d / 3); g.gain.setTargetAtTime(0, t + hold, V.r / 3); } else g.gain.exponentialRampToValueAtTime(0.0008, end);
    let head = g;
    if (V.f) { head = ac.createBiquadFilter(); head.type = 'lowpass'; head.Q.value = 1.4; const top = (k) => Math.min(15000, f * k); head.frequency.setValueAtTime(top(V.f[0]), t); head.frequency.exponentialRampToValueAtTime(top(V.f[1]), t + V.a + V.d); head.connect(g); }
    let lfo = null;
    if (V.vib && len > 0.2) { lfo = ac.createOscillator(); lfo.frequency.value = 5.6; const depth = ac.createGain(); depth.gain.setValueAtTime(0, t); depth.gain.linearRampToValueAtTime(V.vib, t + Math.min(0.35, len)); lfo.connect(depth); lfo.start(t); lfo.stop(end + 0.02); lfo.depth = depth; }
    for (const [type, k, loud, cents = 0] of V.osc) {
      const o = ac.createOscillator(), a = ac.createGain();
      o.type = type; o.frequency.value = f * k; o.detune.value = cents; a.gain.value = loud;
      if (lfo) lfo.depth.connect(o.detune);
      o.connect(a); a.connect(head); o.start(t); o.stop(end + 0.02);
    }
    if (V.breath) hiss(t, hold, f * 2, V.breath * vol, 'bandpass', 1, to);
    g.connect(to);
    if (V.wet) { const w = ac.createGain(); w.gain.value = V.wet; g.connect(w); w.connect(room); }
  }
  function hiss(t, len, freq, vol, type, sweep, to) {
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = noiseBuf; s.loop = true; f.type = type; f.frequency.setValueAtTime(freq, t); f.frequency.exponentialRampToValueAtTime(Math.max(30, freq * sweep), t + len);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0008, t + len);
    s.connect(f); f.connect(g); g.connect(to); s.start(t, Math.random() * 0.8); s.stop(t + len);
  }
  function thud(t, from, to2, len, vol, type, to) {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to2, t + len * 0.7);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0008, t + len);
    o.connect(g); g.connect(to); o.start(t); o.stop(t + len);
  }
  const DRUMS = {
    kick: (t, v, to) => { thud(t, 150, 46, 0.22, v * 1.1, 'sine', to); hiss(t, 0.012, 3000, v * 0.3, 'lowpass', 0.5, to); },
    snare: (t, v, to) => { hiss(t, 0.15, 2100, v * 0.75, 'highpass', 0.7, to); thud(t, 240, 150, 0.1, v * 0.5, 'triangle', to); },
    rim: (t, v, to) => { thud(t, 900, 620, 0.04, v * 0.5, 'triangle', to); hiss(t, 0.03, 3200, v * 0.4, 'bandpass', 1, to); },
    clap: (t, v, to) => { for (const d of [0, 0.011, 0.023]) hiss(t + d, d ? 0.13 : 0.02, 1500, v * 0.7, 'bandpass', 0.8, to); },
    hat: (t, v, to) => hiss(t, 0.045, 8200, v * 0.7, 'highpass', 1, to),
    shaker: (t, v, to) => hiss(t, 0.07, 6200, v * 0.6, 'bandpass', 1.2, to),
    crash: (t, v, to) => { hiss(t, 1.1, 5200, v * 0.55, 'highpass', 0.8, to); },
    tom: (t, v, to, n) => thud(t, hz(n - 6), hz(n - 18), 0.2, v * 1.1, 'sine', to),
    wood: (t, v, to) => thud(t, 1180, 1020, 0.06, v * 0.6, 'sine', to),
    tick: (t, v, to) => { thud(t, 2600, 2200, 0.025, v * 0.5, 'square', to); },
    ping: (t, v, to) => { thud(t, 3130, 3120, 0.25, v * 0.3, 'sine', to); thud(t, 4710, 4700, 0.16, v * 0.18, 'sine', to); },
    drip: (t, v, to) => thud(t, 620, 1500, 0.09, v * 0.7, 'sine', to),
  };

  function schedule(until) {
    if (!now || !ready()) return;
    if (now.at < ac.currentTime - 0.1) now.at = ac.currentTime + 0.05; // the page was asleep
    while (now.at < until) {
      const s = 60 / M.tempo(now.song, now.mood, now.heat) / 4;
      for (const e of M.bar(now.song, now.mood, now.bar, now.heat)) {
        const t = now.at + e.at * s;
        if (DRUMS[e.i]) DRUMS[e.i](t, e.v, now.gain, e.n); else voice(e.i, e.n, t, e.l * s, e.v * 0.62, now.gain);
      }
      now.at += 16 * s; now.bar += 1;
    }
  }
  const fade = (g, len) => { const t = ac.currentTime; g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(0, t + len); setTimeout(() => g.disconnect(), len * 1000 + 2500); };
  let want = null; // asked for before sound was allowed
  function song(name, mood = 'home') {
    want = name && { name, mood };
    if (!ready()) return;
    if (now && now.song === name && now.mood === mood) return;
    if (now) fade(now.gain, 0.35);
    now = null; clearInterval(timer);
    if (!name) return;
    const gain = ac.createGain(); gain.connect(music);
    now = { song: name, mood, heat: 0, bar: 0, at: ac.currentTime + 0.12, gain };
    // A bar at a time, a little ahead: short enough that a new heat is heard within a bar or so
    const run = () => schedule(ac.currentTime + 0.4);
    run(); if (!ac.startRendering) timer = setInterval(run, 90);
  }
  const STINGS = {
    round: { mood: 'party', notes: [[0, 0], [1, 2], [2, 4], [4, 7], [5, 6], [6, 7], [6, 4], [6, 2]] },
    draw: { mood: 'attic', notes: [[0, 4], [2, 3], [4, 2], [6, 1], [8, 0]] },
  };
  function sting(name) {
    song(null);
    if (!ready()) return;
    const S = STINGS[name], m = M.MOODS[S.mood], scale = M.MODES[m.mode], t0 = ac.currentTime + 0.05;
    for (const [at, d] of S.notes) { const n = m.root + 12 + scale[d % 7] + 12 * Math.floor(d / 7), last = at >= 6; voice(name === 'round' ? 'brass' : 'clarinet', n, t0 + at * 0.105, last ? 0.7 : 0.1, 0.42, music); if (name === 'round') voice('toy', n + 12, t0 + at * 0.105, 0.2, 0.3, music); }
    if (name === 'round') { DRUMS.crash(t0 + 0.63, 0.6, music); DRUMS.kick(t0 + 0.63, 0.9, music); for (let i = 0; i < 6; i++) DRUMS.snare(t0 + i * 0.105, 0.2 + i * 0.05, music); }
  }

  // ---------- effects ----------
  // Nothing plays exactly the same twice
  let wobble = 1;
  function tone(f, f2, len, { type = 'triangle', vol = 0.2, at = 0 } = {}) { const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f * wobble, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f2 * wobble), t + len); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0008, t + len); o.connect(g); g.connect(dest); o.start(t); o.stop(t + len + 0.01); }
  const noise = (len, freq, { vol = 0.25, at = 0, type = 'lowpass', sweep = 1 } = {}) => hiss(ac.currentTime + at, len, freq * wobble, vol, type, sweep, dest);
  const several = (n, gap, fn) => { for (let i = 0; i < n; i++) fn(i, i * gap); };
  const FX = {
    jump: () => tone(260, 520, 0.12, { vol: 0.1 }), hop: () => tone(380, 760, 0.12, { vol: 0.1 }), land: () => noise(0.07, 500, { vol: 0.12 }),
    walljump: () => { tone(300, 640, 0.12, { vol: 0.12 }); noise(0.05, 900, { vol: 0.14 }); },
    blast: () => { noise(0.6, 1600, { vol: 0.7, sweep: 0.05 }); tone(160, 34, 0.45, { type: 'sine', vol: 0.65 }); noise(0.05, 5000, { vol: 0.4, type: 'highpass' }); },
    slam: () => { noise(0.25, 700, { vol: 0.5, sweep: 0.1 }); tone(190, 40, 0.3, { type: 'sine', vol: 0.5 }); tone(1900, 1850, 0.35, { type: 'sine', vol: 0.05 }); },
    zap: () => { several(7, 0.028, (i, at) => tone(700 + Math.random() * 2000, 180, 0.06, { type: 'sawtooth', vol: 0.13, at })); noise(0.2, 5000, { vol: 0.2, type: 'highpass' }); },
    snip: () => { tone(2400, 3200, 0.05, { type: 'square', vol: 0.07 }); tone(1900, 2900, 0.06, { type: 'square', vol: 0.07, at: 0.06 }); },
    boing: () => { tone(140, 620, 0.16, { vol: 0.25 }); tone(620, 300, 0.2, { vol: 0.14, at: 0.14 }); },
    twang: () => several(3, 0.05, (i, at) => tone(720 - i * 90, 150, 0.2, { type: 'sawtooth', vol: 0.08 - i * 0.02, at })),
    block: () => { tone(1300, 1900, 0.12, { vol: 0.16 }); tone(2600, 2500, 0.25, { type: 'sine', vol: 0.07 }); },
    bubble: () => tone(300, 900, 0.2, { type: 'sine', vol: 0.2 }), pop: () => tone(900, 200, 0.06, { vol: 0.25 }), puff: () => noise(0.18, 2200, { vol: 0.16, sweep: 0.2 }),
    crumble: () => several(6, 0.045, (i, at) => noise(0.1, 1000 - i * 120, { vol: 0.28, at })), stick: () => tone(200, 120, 0.08, { type: 'square', vol: 0.1 }), tie: () => tone(500, 800, 0.14, { vol: 0.12 }),
    toast: () => { tone(1500, 1500, 0.25, { type: 'sine', vol: 0.1 }); noise(0.08, 900, { vol: 0.2, sweep: 2 }); }, bump: () => tone(180, 90, 0.08, { vol: 0.2 }), tick: () => tone(1100, 900, 0.03, { vol: 0.05 }),
    fuse: () => several(5, 0.1, (i, at) => tone(1200 + i * 160, 1200, 0.05, { type: 'square', vol: 0.09, at })), swap: () => { tone(400, 1200, 0.12, { type: 'sine', vol: 0.18 }); tone(1200, 400, 0.12, { type: 'sine', vol: 0.18, at: 0.1 }); },
    party: () => { noise(0.14, 3200, { vol: 0.4, sweep: 0.3 }); tone(700, 1500, 0.12, { vol: 0.12 }); },
    snap: () => { tone(1800, 300, 0.06, { type: 'square', vol: 0.18 }); noise(0.08, 3000, { vol: 0.45 }); }, fluff: () => noise(0.25, 1600, { vol: 0.3, sweep: 0.3 }),
    place: () => { tone(170, 80, 0.13, { type: 'sine', vol: 0.4 }); noise(0.07, 1100, { vol: 0.3 }); tone(660, 700, 0.07, { vol: 0.08, at: 0.05 }); },
    gulp: () => { noise(0.6, 500, { vol: 0.4, sweep: 6, type: 'bandpass' }); tone(120, 620, 0.5, { type: 'sawtooth', vol: 0.12 }); },
    ko: () => { noise(0.05, 2400, { vol: 0.6 }); tone(210, 52, 0.22, { type: 'sine', vol: 0.6 }); tone(880, 150, 0.5, { type: 'square', vol: 0.09, at: 0.05 }); noise(0.4, 2600, { vol: 0.28, sweep: 0.1, at: 0.03 }); },
    slurp: () => { noise(0.5, 300, { vol: 0.5, sweep: 9, type: 'bandpass' }); tone(200, 1100, 0.42, { type: 'sawtooth', vol: 0.09 }); tone(700, 120, 0.09, { vol: 0.35, at: 0.42 }); },
    vacuum: () => { several(3, 0.36, (i, at) => { tone(620, 620, 0.16, { type: 'square', vol: 0.09, at }); tone(470, 470, 0.16, { type: 'square', vol: 0.09, at: at + 0.18 }); }); },
    ui: () => tone(520, 660, 0.07, { vol: 0.12 }), pick: () => { tone(520, 520, 0.09, { vol: 0.16 }); tone(780, 780, 0.14, { vol: 0.16, at: 0.08 }); }, no: () => tone(200, 140, 0.16, { type: 'square', vol: 0.1 }),
    hurry: () => { tone(1500, 1300, 0.035, { type: 'square', vol: 0.09 }); }, count: () => tone(440, 440, 0.12, { type: 'square', vol: 0.1 }), go: () => { tone(880, 880, 0.35, { type: 'square', vol: 0.11 }); tone(1320, 1320, 0.35, { type: 'triangle', vol: 0.12 }); },
    point: () => tone(700, 1050, 0.09, { vol: 0.18 }), climb: () => several(3, 0.06, (i, at) => tone(500 + i * 170, 560 + i * 170, 0.07, { vol: 0.12, at })), award: () => { tone(660, 660, 0.1, { vol: 0.16 }); tone(990, 990, 0.25, { vol: 0.16, at: 0.09 }); },
  };
  // What each gadget sounds like as it's used
  const USE = {
    popcorn: () => { tone(300, 700, 0.08, { vol: 0.18 }); noise(0.05, 2500, { vol: 0.15, at: 0.05 }); }, scissors: () => { noise(0.22, 3800, { vol: 0.18, type: 'bandpass', sweep: 0.5 }); FX.snip(); },
    dryer: () => { noise(0.65, 1100, { vol: 0.32, type: 'bandpass', sweep: 1.6 }); tone(170, 230, 0.6, { type: 'sawtooth', vol: 0.05 }); }, band: () => { tone(250, 1100, 0.1, { type: 'sawtooth', vol: 0.09 }); noise(0.1, 3000, { vol: 0.08, type: 'highpass' }); },
    umbrella: () => { noise(0.1, 700, { vol: 0.35, sweep: 4 }); tone(240, 420, 0.1, { vol: 0.14, at: 0.03 }); }, spring: () => { tone(220, 480, 0.09, { vol: 0.14 }); tone(480, 260, 0.1, { vol: 0.1, at: 0.08 }); },
    static: () => several(9, 0.048, (i, at) => noise(0.03, 3000 + i * 500, { vol: 0.06 + i * 0.018, at, type: 'highpass' })), balloon: () => tone(240, 520, 0.18, { type: 'sine', vol: 0.18 }),
    marble: () => { tone(2100, 2060, 0.4, { type: 'sine', vol: 0.12 }); noise(0.5, 260, { vol: 0.4, sweep: 1.6 }); }, plane: () => noise(0.4, 1500, { vol: 0.2, type: 'bandpass', sweep: 2.4 }),
    bubble: () => several(3, 0.05, (i, at) => tone(380 + i * 160, 700 + i * 220, 0.1, { type: 'sine', vol: 0.14, at })), sock: () => noise(0.2, 700, { vol: 0.24, type: 'bandpass', sweep: 2 }),
    iron: () => { tone(500, 1000, 0.12, { type: 'sine', vol: 0.12 }); noise(0.3, 4500, { vol: 0.14, type: 'highpass', at: 0.05 }); }, yoyo: () => several(5, 0.21, (i, at) => noise(0.16, 700, { vol: 0.2, type: 'bandpass', sweep: 2, at })),
    ball: () => { tone(420, 210, 0.09, { vol: 0.24 }); tone(840, 500, 0.05, { vol: 0.08 }); }, jacks: () => several(4, 0.035, (i, at) => tone(2500 + Math.random() * 1400, 2300, 0.09, { type: 'sine', vol: 0.09, at })),
    popper: () => tone(180, 90, 0.15, { type: 'sine', vol: 0.4 }), feather: () => several(4, 0.05, (i, at) => tone(700 + i * 180, 760 + i * 180, 0.09, { type: 'sine', vol: 0.08, at })), box: () => { tone(150, 95, 0.12, { vol: 0.34 }); noise(0.08, 700, { vol: 0.3 }); },
    swap: () => tone(500, 1400, 0.14, { type: 'sine', vol: 0.15 }), gum: () => { noise(0.08, 900, { vol: 0.2 }); tone(320, 130, 0.13, { vol: 0.18 }); }, magnet: () => several(4, 0.18, (i, at) => tone(130, 190, 0.17, { type: 'sawtooth', vol: 0.1, at })),
  };
  const last = {}, BIG = { blast: 0.4, ko: 0.3, slurp: 0.45, slam: 0.5 };
  function play(name, { x = 0, gadget, vol = 1 } = {}) {
    const f = name === 'use' ? USE[gadget] : FX[name], key = gadget || name, t = performance.now();
    if (!f || !ready() || t - (last[key] || 0) < 35) return;
    last[key] = t; wobble = 0.95 + Math.random() * 0.1;
    const pan = ac.createStereoPanner(), g = ac.createGain();
    pan.pan.value = Math.max(-0.75, Math.min(0.75, x * 0.75)); g.gain.value = vol; g.connect(pan); pan.connect(sfx);
    dest = g; f(); dest = sfx; wobble = 1;
    setTimeout(() => pan.disconnect(), 2500);
    if (BIG[name]) { const q = duck.gain, c = ac.currentTime; q.cancelScheduledValues(c); q.setTargetAtTime(BIG[name], c, 0.012); q.setTargetAtTime(1, c + 0.14, 0.16); }
  }
  function vacuum(k) {
    if (!ready() || (!motor && !k)) return;
    if (!motor) {
      const g = ac.createGain(), o = ac.createOscillator(), o2 = ac.createOscillator(), low = ac.createBiquadFilter(), n = ac.createBufferSource(), band = ac.createBiquadFilter(), ng = ac.createGain();
      g.gain.value = 0; o.type = o2.type = 'sawtooth'; low.frequency.value = 420; n.buffer = noiseBuf; n.loop = true; band.type = 'bandpass'; band.Q.value = 0.6; ng.gain.value = 1.5;
      o.connect(low); o2.connect(low); low.connect(g); n.connect(band); band.connect(ng); ng.connect(g); g.connect(sfx); o.start(); o2.start(); n.start();
      motor = { g, o, o2, band };
    }
    const t = ac.currentTime;
    motor.g.gain.setTargetAtTime(k ? 0.05 + k * 0.1 : 0, t, k ? 0.5 : 0.12);
    motor.o.frequency.setTargetAtTime(62 + k * 60, t, 0.4); motor.o2.frequency.setTargetAtTime(63.5 + k * 61, t, 0.4); motor.band.frequency.setTargetAtTime(700 + k * 1300, t, 0.4);
  }
  return {
    unlock: () => unlock().then(() => { if (want && !now) song(want.name, want.mood); }), ready, play, song, sting, vacuum, attach, fill: schedule,
    heat(n) { if (now && n > now.heat) now.heat = n; },
    mute() { muted = !muted; if (master) master.gain.setTargetAtTime(muted ? 0 : 1, ac.currentTime, 0.02); return muted; },
    NAMES: { VOICES: Object.keys(VOICES), DRUMS: Object.keys(DRUMS), USE: Object.keys(USE) },
  };
})();
