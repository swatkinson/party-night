// Sleighguard: music and sound, all made live with Web Audio (no files). The music is chiptune
// arrangements of public-domain carols; the sound effects are synthesised. Browsers block audio
// until a click or key press, so the TV calls SG_AUDIO.unlock() from its "enable sound" moment.
(() => {
  let ctx = null;
  let master = null;
  let sfxBus = null;
  let noise = null;
  let muted = false;
  let current = null; // { name, gain, timer }

  // ---------- notes ----------
  const SEMI = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  function midi(n) {
    const m = /^([A-G])(#|b)?(-?\d)$/.exec(n);
    if (!m) return null;
    return 12 * (Number(m[3]) + 1) + SEMI[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
  }
  const freq = (m) => 440 * 2 ** ((m - 69) / 12);
  function chord(name) {
    const m = /^([A-G])(#|b)?(m)?/.exec(name);
    const root = SEMI[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
    return { root, third: m[3] ? 3 : 4 };
  }

  // ---------- songs (melody as "note:beats", chords one per bar) ----------
  const SONGS = {
    // Deck the Halls
    lobby: { bpm: 126, bar: 4, drums: 'rock', bells: true, transpose: 0,
      lead: 'C5:1.5 Bb4:.5 A4:1 G4:1 F4:1 G4:1 A4:1 F4:1 G4:.5 A4:.5 Bb4:.5 G4:.5 A4:1.5 G4:.5 F4:1 E4:1 F4:2 ' +
        'C5:1.5 Bb4:.5 A4:1 G4:1 F4:1 G4:1 A4:1 F4:1 G4:.5 A4:.5 Bb4:.5 G4:.5 A4:1.5 G4:.5 F4:1 E4:1 F4:2 ' +
        'G4:1.5 A4:.5 Bb4:1 G4:1 A4:1.5 Bb4:.5 C5:1 G4:1 A4:.5 B4:.5 C5:1 D5:.5 E5:.5 F5:1 E5:1 D5:1 C5:2 ' +
        'C5:1.5 Bb4:.5 A4:1 G4:1 F4:1 G4:1 A4:1 F4:1 D5:.5 D5:.5 D5:.5 D5:.5 C5:1.5 Bb4:.5 A4:1 G4:1 F4:2',
      chords: 'F F C F F F C F C F C C F F Bb F' },
    // Jingle Bells
    stage0: { bpm: 152, bar: 4, drums: 'rock', bells: true, transpose: 0,
      lead: 'B4:1 B4:1 B4:2 B4:1 B4:1 B4:2 B4:1 D5:1 G4:1.5 A4:.5 B4:4 C5:1 C5:1 C5:1.5 C5:.5 C5:1 B4:1 B4:1 B4:.5 B4:.5 B4:1 A4:1 A4:1 B4:1 A4:2 D5:2 ' +
        'B4:1 B4:1 B4:2 B4:1 B4:1 B4:2 B4:1 D5:1 G4:1.5 A4:.5 B4:4 C5:1 C5:1 C5:1.5 C5:.5 C5:1 B4:1 B4:1 B4:.5 B4:.5 D5:1 D5:1 C5:1 A4:1 G4:4',
      chords: 'G G G G C G A D G G G G C G D G' },
    // We Wish You a Merry Christmas
    stage1: { bpm: 176, bar: 3, drums: 'waltz', bells: true, transpose: 0,
      lead: 'r:2 D4:1 G4:1 G4:.5 A4:.5 G4:.5 F#4:.5 E4:1 E4:1 E4:1 A4:1 A4:.5 B4:.5 A4:.5 G4:.5 F#4:1 D4:1 D4:1 B4:1 B4:.5 C5:.5 B4:.5 A4:.5 G4:1 E4:1 D4:.5 D4:.5 E4:1 A4:1 F#4:1 G4:2 D4:1 ' +
        'G4:1 G4:.5 A4:.5 G4:.5 F#4:.5 E4:1 E4:1 E4:1 A4:1 A4:.5 B4:.5 A4:.5 G4:.5 F#4:1 D4:1 D4:1 B4:1 B4:.5 C5:.5 B4:.5 A4:.5 G4:1 E4:1 D4:.5 D4:.5 E4:1 A4:1 F#4:1 G4:3',
      chords: 'D G C A D B Em C G G C A D B Em C G', loopFrom: 3 },
    // God Rest Ye Merry Gentlemen
    stage2: { bpm: 158, bar: 4, drums: 'rock', bells: true, transpose: 0,
      lead: 'E4:1 B4:1 B4:1 A4:1 G4:1 F#4:1 E4:1 D4:1 E4:1 F#4:1 G4:1 A4:1 B4:3 E4:1 E4:1 B4:1 B4:1 A4:1 G4:1 F#4:1 E4:1 D4:1 E4:1 F#4:1 G4:1 A4:1 B4:3 B4:1 ' +
        'C5:1 A4:1 B4:1 C5:1 D5:1 E5:1 B4:1 A4:1 G4:1 E4:1 F#4:1 G4:1 A4:2 G4:1 A4:1 B4:2 C5:1 B4:1 B4:1 A4:1 G4:1 F#4:1 E4:2 G4:.5 F#4:.5 E4:1 A4:2 G4:1 A4:1 B4:1 C5:1 D5:1 E5:1 B4:1 A4:1 G4:1 F#4:1 E4:4',
      chords: 'Em Em Em B Em Em Em B C Em Em D G B Em Am Em B Em' },
    // Carol of the Bells (Shchedryk)
    boss: { bpm: 200, bar: 3, drums: 'boss', bells: true, transpose: 0,
      lead: 'Bb4:1 A4:.5 Bb4:.5 G4:1 Bb4:1 A4:.5 Bb4:.5 G4:1 Bb4:1 A4:.5 Bb4:.5 G4:1 Bb4:1 A4:.5 Bb4:.5 G4:1 ' +
        'D5:1 C5:.5 D5:.5 Bb4:1 D5:1 C5:.5 D5:.5 Bb4:1 D5:1 C5:.5 D5:.5 Bb4:1 D5:1 C5:.5 D5:.5 Bb4:1 ' +
        'G5:.5 G5:.5 G5:.5 F5:.5 Eb5:.5 D5:.5 C5:.5 C5:.5 C5:.5 Bb4:.5 A4:.5 G4:.5 Bb4:.5 Bb4:.5 Bb4:.5 A4:.5 G4:.5 F4:.5 D4:.5 E4:.5 F#4:.5 G4:.5 A4:.5 Bb4:.5 ' +
        'Bb4:1 A4:.5 Bb4:.5 G4:1 Bb4:1 A4:.5 Bb4:.5 G4:1 Bb4:1 A4:.5 Bb4:.5 G4:1 Bb4:1 A4:.5 Bb4:.5 G4:1',
      chords: 'Gm F Eb D Gm F Eb D Eb Cm Gm D Gm F Eb D' },
    // Joy to the World, then a bright tag
    won: { bpm: 112, bar: 4, drums: 'rock', bells: true, transpose: 0, once: true,
      lead: 'D5:1 C#5:.75 B4:.25 A4:1.5 G4:.5 F#4:1 E4:1 D4:1.5 A4:.5 B4:1.5 B4:.5 C#5:1.5 C#5:.5 D5:3 r:1 ' +
        'D5:.5 D5:.5 C#5:.5 B4:.5 A4:.5 A4:.75 G4:.25 F#4:.5 D5:.5 D5:.5 C#5:.5 B4:.5 A4:.5 A4:.75 G4:.25 F#4:.5 F#4:.5 F#4:.5 F#4:.5 F#4:.25 G4:.25 A4:1.5 G4:.25 F#4:.25 E4:.5 E4:.5 E4:.5 E4:.25 F#4:.25 G4:1.5 F#4:.25 E4:.25 ' +
        'D4:.5 D5:1 B4:.5 A4:.75 G4:.25 F#4:.5 G4:.5 F#4:1 E4:1 D4:4',
      chords: 'D G D A D D D D D A D G D A D' },
    // Chopin's funeral march, on a music box
    lost: { bpm: 54, bar: 4, drums: 'none', bells: false, voice: 'box', transpose: 12,
      lead: 'Bb3:1 Bb3:.75 Bb3:.25 Bb3:2 Db4:1 C4:.75 C4:.25 Bb3:1 Bb3:.75 A3:.25 Bb3:4 ' +
        'Bb3:1 Bb3:.75 Bb3:.25 Bb3:2 Db4:1 C4:.75 C4:.25 Bb3:1 Bb3:.75 A3:.25 Bb3:4',
      chords: 'Bbm Bbm Bbm Bbm Bbm Bbm', soft: true },
  };

  function compile(song) {
    const ev = [];
    let b = 0;
    for (const tok of song.lead.trim().split(/\s+/)) {
      const [n, d] = tok.split(':');
      const dur = Number(d);
      if (n !== 'r') ev.push({ b, kind: 'lead', m: midi(n) + (song.transpose || 0), dur });
      b += dur;
    }
    const chords = song.chords.trim().split(/\s+/);
    const bars = Math.max(Math.ceil(b / song.bar - 1e-6), chords.length);
    const total = bars * song.bar;
    for (let i = 0; i < bars; i++) {
      const ch = chord(chords[i % chords.length]);
      const r = 36 + ch.root + (ch.root > 6 ? -12 : 0) + 12; // octave 2–3
      const base = i * song.bar;
      ev.push({ b: base, kind: 'pad', notes: [r + 12, r + 12 + ch.third, r + 19], dur: song.bar });
      const line = song.bar === 3 ? [r, r + 7, r + 12] : [r, r + 12, r + 7, r + 12];
      if (!song.soft) line.forEach((m, j) => ev.push({ b: base + j, kind: 'bass', m, dur: 0.9 }));
      else ev.push({ b: base, kind: 'bass', m: r, dur: song.bar });
      for (let j = 0; j < song.bar; j++) {
        const at = base + j;
        if (song.drums === 'rock') {
          if (j === 0 || j === 2) ev.push({ b: at, kind: 'kick' });
          if (j === 1 || j === 3) ev.push({ b: at, kind: 'snare' });
          if (j === 3 && i % 4 === 3) ev.push({ b: at + 0.5, kind: 'kick' });
        } else if (song.drums === 'waltz') {
          ev.push({ b: at, kind: j === 0 ? 'kick' : 'snare', soft: j !== 0 });
        } else if (song.drums === 'boss') {
          if (j === 0) ev.push({ b: at, kind: 'kick' });
          if (j === 1) ev.push({ b: at + 0.5, kind: 'kick' });
          if (j >= 1) ev.push({ b: at, kind: 'snare' });
        }
        if (song.bells) { ev.push({ b: at, kind: 'bells' }); ev.push({ b: at + 0.5, kind: 'bells', soft: true }); }
      }
    }
    ev.sort((x, y) => x.b - y.b);
    const loopFrom = song.loopFrom || 0;
    return { ev, total, loopFrom };
  }

  // ---------- instruments ----------
  function env(g, t, a, peak, hold, rel) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.setValueAtTime(peak, t + a + hold);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + hold + rel);
  }
  function tone(out, type, f, t, dur, vol, opts = {}) {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    if (opts.to) o.frequency.exponentialRampToValueAtTime(opts.to, t + dur);
    if (opts.detune) o.detune.value = opts.detune;
    let node = o;
    if (opts.lp) { const f2 = ctx.createBiquadFilter(); f2.type = 'lowpass'; f2.frequency.value = opts.lp; o.connect(f2); node = f2; }
    node.connect(g); g.connect(out);
    env(g, t, opts.a ?? 0.008, vol, Math.max(0, dur - (opts.rel ?? 0.08)), opts.rel ?? 0.08);
    o.start(t); o.stop(t + dur + (opts.rel ?? 0.08) + 0.05);
  }
  function noiseHit(out, t, dur, vol, type, f, q = 1, to) {
    const s = ctx.createBufferSource(); s.buffer = noise;
    const fl = ctx.createBiquadFilter(); fl.type = type; fl.frequency.setValueAtTime(f, t); fl.Q.value = q;
    if (to) fl.frequency.exponentialRampToValueAtTime(to, t + dur);
    const g = ctx.createGain();
    s.connect(fl); fl.connect(g); g.connect(out);
    env(g, t, 0.003, vol, 0, dur);
    s.start(t, Math.random() * 1.5); s.stop(t + dur + 0.05);
  }

  function play(e, t, spb, out, song) {
    const dur = (e.dur || 0.25) * spb;
    switch (e.kind) {
      case 'lead':
        if (song.voice === 'box') {
          tone(out, 'sine', freq(e.m), t, Math.max(dur, 1.2), 0.16, { a: 0.003, rel: 1.1 });
          tone(out, 'triangle', freq(e.m + 12), t, 0.4, 0.05, { a: 0.002, rel: 0.4 });
        } else {
          tone(out, 'square', freq(e.m + 12), t, dur * 0.92, 0.055, { lp: 3200, rel: 0.06 });
          tone(out, 'square', freq(e.m + 12), t, dur * 0.92, 0.03, { lp: 2400, detune: 9, rel: 0.06 });
        }
        break;
      case 'bass': tone(out, 'triangle', freq(e.m), t, dur, song.soft ? 0.08 : 0.2, { rel: 0.05 }); break;
      case 'pad': for (const m of e.notes) tone(out, 'sine', freq(m), t, dur, song.soft ? 0.035 : 0.022, { a: 0.08, rel: 0.3 }); break;
      case 'kick': tone(out, 'sine', 150, t, 0.14, 0.5, { to: 42, a: 0.002, rel: 0.1 }); break;
      case 'snare': noiseHit(out, t, e.soft ? 0.06 : 0.12, e.soft ? 0.07 : 0.16, 'bandpass', 1900, 0.8); break;
      case 'bells':
        for (const d of [0, 0.018, 0.04]) noiseHit(out, t + d, 0.05, e.soft ? 0.025 : 0.045, 'bandpass', 8500, 3);
        break;
    }
  }

  function playSong(name) {
    if (!ctx || (current && current.name === name)) return;
    stopSong(0.6);
    const song = SONGS[name];
    if (!song) return;
    const { ev, total, loopFrom } = compile(song);
    const gain = ctx.createGain(); gain.gain.value = 0.0001; gain.connect(master);
    gain.gain.exponentialRampToValueAtTime(1, ctx.currentTime + 0.4);
    const spb = 60 / song.bpm;
    const me = { name, gain, start: ctx.currentTime + 0.1, i: 0, offset: 0 };
    const loopStart = ev.findIndex((e) => e.b >= loopFrom * song.bar);
    me.timer = setInterval(() => {
      const until = ctx.currentTime + 0.2;
      for (;;) {
        if (me.i >= ev.length) {
          if (song.once) { clearInterval(me.timer); return; }
          me.offset += total - loopFrom * song.bar;
          me.i = Math.max(0, loopStart);
        }
        const e = ev[me.i];
        const t = me.start + (e.b + me.offset) * spb;
        if (t > until) break;
        if (t > ctx.currentTime - 0.05) play(e, t, spb, gain, song);
        me.i += 1;
      }
    }, 40);
    current = me;
  }
  function stopSong(fade = 0.5) {
    if (!current) return;
    const c = current;
    current = null;
    clearInterval(c.timer);
    c.gain.gain.cancelScheduledValues(ctx.currentTime);
    c.gain.gain.setValueAtTime(Math.max(0.0001, c.gain.gain.value), ctx.currentTime);
    c.gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + fade);
    setTimeout(() => c.gain.disconnect(), fade * 1000 + 300);
  }

  // ---------- sound effects ----------
  const lastAt = {};
  const limit = (k, ms) => { const n = performance.now(); if (n - (lastAt[k] || 0) < ms) return true; lastAt[k] = n; return false; };
  const SFX = {
    boom(size = 24) {
      if (limit('boom', 45)) return;
      const t = ctx.currentTime, big = size > 30;
      noiseHit(sfxBus, t, big ? 0.5 : 0.25, big ? 0.35 : 0.22, 'lowpass', big ? 1400 : 2400, 0.7, 120);
      tone(sfxBus, 'sine', big ? 110 : 180, t, 0.18, 0.3, { to: 40, a: 0.002 });
    },
    ko() {
      const t = ctx.currentTime;
      tone(sfxBus, 'square', 620, t, 0.45, 0.08, { to: 140, lp: 2000 });
      tone(sfxBus, 'triangle', 300, t + 0.05, 0.3, 0.12, { to: 90 });
    },
    santa() {
      if (limit('santa', 160)) return;
      const t = ctx.currentTime;
      tone(sfxBus, 'sawtooth', 190, t, 0.16, 0.08, { to: 120, lp: 900 });
      noiseHit(sfxBus, t, 0.12, 0.18, 'lowpass', 700);
    },
    gift() {
      const t = ctx.currentTime;
      [72, 76, 79, 84].forEach((m, i) => tone(sfxBus, 'square', freq(m), t + i * 0.055, 0.09, 0.06, { lp: 4000 }));
      for (const d of [0, 0.06, 0.12]) noiseHit(sfxBus, t + d, 0.06, 0.05, 'bandpass', 9000, 3);
    },
    heal() {
      const t = ctx.currentTime;
      [76, 79, 83, 88].forEach((m, i) => tone(sfxBus, 'sine', freq(m), t + i * 0.09, 0.5, 0.09, { rel: 0.4 }));
    },
    bomb() {
      const t = ctx.currentTime;
      noiseHit(sfxBus, t, 0.9, 0.35, 'bandpass', 300, 1.2, 6000);
      tone(sfxBus, 'sine', 90, t, 0.6, 0.45, { to: 30 });
      for (let i = 0; i < 10; i++) noiseHit(sfxBus, t + 0.15 + i * 0.05, 0.08, 0.06, 'bandpass', 9000, 3);
      [84, 88, 91, 96].forEach((m, i) => tone(sfxBus, 'triangle', freq(m), t + 0.2 + i * 0.07, 0.4, 0.06));
    },
    block() { if (limit('block', 50)) return; const t = ctx.currentTime; tone(sfxBus, 'sine', 1800, t, 0.12, 0.08); tone(sfxBus, 'sine', 2710, t, 0.08, 0.05); },
    stage() {
      const t = ctx.currentTime;
      [[67, 0], [72, 0.15], [76, 0.3], [79, 0.45]].forEach(([m, d]) => tone(sfxBus, 'square', freq(m), t + d, d === 0.45 ? 0.5 : 0.13, 0.07, { lp: 3000 }));
    },
    warn() {
      const t = ctx.currentTime;
      for (let i = 0; i < 6; i++) tone(sfxBus, 'square', i % 2 ? 440 : 587, t + i * 0.32, 0.3, 0.07, { lp: 1600 });
    },
    roar() {
      const t = ctx.currentTime;
      tone(sfxBus, 'sawtooth', 80, t, 1.2, 0.18, { to: 45, lp: 600, a: 0.1, rel: 0.4 });
      tone(sfxBus, 'sawtooth', 83, t, 1.2, 0.12, { to: 47, lp: 500, a: 0.1, rel: 0.4 });
      noiseHit(sfxBus, t, 1.2, 0.15, 'lowpass', 500);
    },
    dash() { if (limit('dash', 80)) return; noiseHit(sfxBus, ctx.currentTime, 0.25, 0.08, 'bandpass', 800, 1, 3000); },
    burst() { const t = ctx.currentTime; for (let i = 0; i < 5; i++) noiseHit(sfxBus, t + i * 0.025, 0.06, 0.12, 'highpass', 3000); tone(sfxBus, 'square', 900, t, 0.2, 0.05, { to: 200 }); },
    defuse() { const t = ctx.currentTime; tone(sfxBus, 'sine', 2093, t, 0.25, 0.08, { rel: 0.2 }); tone(sfxBus, 'sine', 3136, t + 0.04, 0.2, 0.05, { rel: 0.2 }); SFX.boom(20); },
    join() { const t = ctx.currentTime; for (const d of [0, 0.05, 0.1, 0.2, 0.25]) noiseHit(sfxBus, t + d, 0.06, 0.07, 'bandpass', 8000, 3); tone(sfxBus, 'triangle', 988, t, 0.15, 0.06); },
    back() { tone(sfxBus, 'square', 440, ctx.currentTime, 0.15, 0.04, { to: 880, lp: 2500 }); },
    bossdie() {
      const t = ctx.currentTime;
      for (let i = 0; i < 9; i++) {
        noiseHit(sfxBus, t + i * 0.22, 0.6, 0.3, 'lowpass', 1500, 0.7, 100);
        tone(sfxBus, 'sine', 120, t + i * 0.22, 0.3, 0.35, { to: 35 });
      }
      noiseHit(sfxBus, t + 2.1, 2.2, 0.45, 'lowpass', 2000, 0.6, 60);
    },
    scratch() {
      const t = ctx.currentTime;
      noiseHit(sfxBus, t, 0.18, 0.25, 'bandpass', 1500, 4, 300);
      noiseHit(sfxBus, t + 0.2, 0.3, 0.25, 'bandpass', 400, 4, 2200);
    },
    thud() { const t = ctx.currentTime; tone(sfxBus, 'sine', 70, t, 0.6, 0.6, { to: 30 }); noiseHit(sfxBus, t, 0.5, 0.3, 'lowpass', 300); },
    ho() {
      // a synthesised "ho ho ho": three low vowel-ish pulses
      const t = ctx.currentTime;
      for (let i = 0; i < 3; i++) {
        tone(sfxBus, 'sawtooth', 130 - i * 6, t + i * 0.28, 0.2, 0.12, { lp: 700, a: 0.02, rel: 0.1 });
        tone(sfxBus, 'sine', 260 - i * 12, t + i * 0.28, 0.2, 0.06, { a: 0.02 });
      }
    },
    firework() { const t = ctx.currentTime; noiseHit(sfxBus, t, 0.35, 0.18, 'highpass', 2000); for (let i = 0; i < 6; i++) noiseHit(sfxBus, t + 0.1 + Math.random() * 0.4, 0.05, 0.05, 'highpass', 5000); },
  };

  window.SG_AUDIO = {
    get ready() { return !!ctx && ctx.state === 'running'; },
    unlock() {
      if (!ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        ctx = new AC();
        master = ctx.createGain(); master.gain.value = 0.8;
        const comp = ctx.createDynamicsCompressor();
        master.connect(comp); comp.connect(ctx.destination);
        sfxBus = ctx.createGain(); sfxBus.gain.value = 0.9; sfxBus.connect(master);
        noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
        const d = noise.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      }
      if (ctx.state !== 'running') ctx.resume();
    },
    music(name) { if (ctx) (name ? playSong(name) : stopSong()); },
    stopMusic(fade) { if (ctx) stopSong(fade); },
    sfx(name, arg) { if (ctx && !muted && SFX[name]) { try { SFX[name](arg); } catch { /* audio is a nicety */ } } },
    toggleMute() { muted = !muted; if (master) master.gain.value = muted ? 0 : 0.8; return muted; },
    get muted() { return muted; },
    SONGS, compile,
  };
})();
