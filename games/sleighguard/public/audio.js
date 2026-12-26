// Sliceguard: music and sound, all made live with Web Audio (no files). The songs are
// in songs.js, one set per theme; the sound effects are synthesised. Browsers block audio
// until a click or key press, so the TV calls SG_AUDIO.unlock() from its "enable sound" moment.
(() => {
  let ctx = null;
  let master = null;
  let sfxBus = null;
  let noise = null;
  let muted = false;
  let theme = 'classic';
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
    const m = /^([A-G])(#|b)?(m|5)?/.exec(name);
    const root = SEMI[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
    return { root, third: m[3] === '5' ? 12 : m[3] ? 3 : 4 }; // a '5' chord is a bare fifth and octave
  }

  // ---------- songs (from songs.js) into timed events ----------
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
      const line = song.bar === 6 ? [r, null, null, r + 7, null, null] : song.bar === 3 ? [r, r + 7, r + 12] : [r, r + 12, r + 7, r + 12].slice(0, song.bar);
      if (!song.soft) line.forEach((m, j) => { if (m !== null) ev.push({ b: base + j, kind: 'bass', m, dur: song.bar === 6 ? 1.8 : 0.9 }); });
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
        } else if (song.drums === 'tarantella') { // oom-pah, two to the bar, with a chop on each offbeat
          if (j === 0) ev.push({ b: at, kind: 'kick' });
          if (j === 3) ev.push({ b: at, kind: 'snare' });
          if (j % 3 === 2) ev.push({ b: at, kind: 'chop', notes: [r + 24, r + 24 + ch.third, r + 31], dur: 0.6 });
        } else if (song.drums === 'gallop') {
          ev.push({ b: at, kind: j ? 'snare' : 'kick' }, { b: at + 0.5, kind: 'snare', soft: true }, { b: at + 0.75, kind: 'snare', soft: true });
          ev.push({ b: at + 0.5, kind: 'chop', notes: [r + 24, r + 24 + ch.third, r + 31], dur: 0.2 });
        } else if (song.drums === 'stomp') { // creeps in, then stamps
          if (j % 2 === 0 || i >= 8) ev.push({ b: at, kind: 'kick' });
          if (j % 2 === 1) ev.push({ b: at, kind: 'snare', soft: i < 8 });
          if (i >= 16) ev.push({ b: at + 0.5, kind: 'snare', soft: true });
        }
        if (song.shaker) ev.push({ b: at, kind: 'shaker', soft: song.bar !== 6 || j % 3 !== 0 });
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
        } else if (song.voice === 'mandolin') { // plucked, and trilled when a note is held
          const pick = 0.085, n = dur > 0.4 ? Math.floor(dur / pick) : 1;
          for (let i = 0; i < n; i++) {
            const at = t + i * pick, len = n > 1 ? pick * 1.5 : Math.min(dur, 0.3), v = i ? 0.62 : 1;
            tone(out, 'triangle', freq(e.m + 12), at, len, 0.13 * v, { a: 0.003, rel: 0.07 });
            tone(out, 'sawtooth', freq(e.m + 12), at, len * 0.6, 0.032 * v, { a: 0.002, rel: 0.05, lp: 3800, detune: 7 });
          }
        } else if (song.voice === 'accordion') { // two reeds, a hair out of tune
          for (const [d, v] of [[-7, 0.042], [8, 0.038]]) tone(out, 'sawtooth', freq(e.m + 12), t, dur * 0.95, v, { lp: 2600, detune: d, a: 0.02, rel: 0.07 });
          tone(out, 'square', freq(e.m), t, dur * 0.95, 0.022, { lp: 1500, a: 0.02, rel: 0.07 });
        } else if (song.voice === 'reed') {
          tone(out, 'sawtooth', freq(e.m), t, dur * 0.7, 0.09, { lp: 1700, a: 0.006, rel: 0.06 });
          tone(out, 'square', freq(e.m + 12), t, dur * 0.6, 0.035, { lp: 2200, rel: 0.06 });
        } else {
          tone(out, 'square', freq(e.m + 12), t, dur * 0.92, 0.055, { lp: 3200, rel: 0.06 });
          tone(out, 'square', freq(e.m + 12), t, dur * 0.92, 0.03, { lp: 2400, detune: 9, rel: 0.06 });
        }
        break;
      case 'bass': tone(out, 'triangle', freq(e.m), t, dur, song.soft ? 0.08 : 0.2, { rel: 0.05 }); break;
      case 'pad': for (const m of e.notes) tone(out, 'sine', freq(m), t, dur, song.soft ? 0.035 : 0.022, { a: 0.08, rel: 0.3 }); break;
      case 'chop': for (const m of e.notes) tone(out, 'triangle', freq(m), t, dur, 0.045, { a: 0.003, rel: 0.05 }); break;
      case 'shaker': noiseHit(out, t, 0.035, e.soft ? 0.035 : 0.06, 'bandpass', 5200, 0.8); break;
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
    const song = window.SG_SONGS[theme][name];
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

  // sounds that belong to one theme; the ones above, with their little bells, are Christmas mode's
  const THEMED = {
    classic: {
      gift() { // the counter bell: order up
        const t = ctx.currentTime;
        for (const [f, v] of [[1568, 0.1], [3951, 0.05], [6272, 0.02]]) tone(sfxBus, 'sine', f, t, 0.5, v, { a: 0.002, rel: 0.45 });
        [67, 71, 74].forEach((m, i) => tone(sfxBus, 'triangle', freq(m), t + 0.04 + i * 0.05, 0.1, 0.08));
      },
      bomb() { // a wheel of cheese, landing everywhere at once
        const t = ctx.currentTime;
        noiseHit(sfxBus, t, 0.8, 0.4, 'lowpass', 3000, 0.8, 90);
        tone(sfxBus, 'sine', 95, t, 0.6, 0.45, { to: 30 });
        for (let i = 0; i < 6; i++) { const at = t + 0.12 + i * 0.07; tone(sfxBus, 'sine', 420 - i * 45, at, 0.09, 0.12, { to: 130, a: 0.003 }); noiseHit(sfxBus, at, 0.07, 0.1, 'bandpass', 900 - i * 70, 2, 300); }
      },
      block() { if (limit('block', 50)) return; const t = ctx.currentTime; tone(sfxBus, 'sine', 210, t, 0.16, 0.16, { to: 380, a: 0.004 }); noiseHit(sfxBus, t, 0.05, 0.08, 'lowpass', 900); },
      join() { // coo, coo
        const t = ctx.currentTime;
        for (const [d, f, len] of [[0, 430, 0.13], [0.17, 520, 0.3]]) { tone(sfxBus, 'sine', f, t + d, len, 0.13, { to: f * 0.8, a: 0.03, rel: 0.08 }); for (let i = 0; i < len / 0.04; i++) tone(sfxBus, 'triangle', f * 0.98, t + d + i * 0.04, 0.02, 0.035, { a: 0.006, rel: 0.012 }); }
      },
      horn() { // Nonna leans on it
        const t = ctx.currentTime;
        for (const [d, len] of [[0, 0.13], [0.2, 0.13], [0.42, 0.6]]) for (const f of [349, 440]) tone(sfxBus, 'sawtooth', f, t + d, len, 0.07, { lp: 1800, a: 0.012, rel: 0.06 });
      },
    },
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
    sfx(name, arg) { if (ctx && !muted && SFX[name]) { try { (THEMED[theme]?.[name] || SFX[name])(arg); } catch { /* audio is a nicety */ } } },
    toggleMute() { muted = !muted; if (master) master.gain.value = muted ? 0 : 0.8; return muted; },
    get muted() { return muted; },
    setTheme(name) { if (name === theme) return; theme = name; if (ctx) stopSong(0.15); },
    compile,
  };
})();
