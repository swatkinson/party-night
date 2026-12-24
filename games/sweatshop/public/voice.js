// The TV's sound: real speech when the browser has voices, gibberish when it doesn't (or when the
// VIP turned voices off), plus effects and a small music loop, all made with Web Audio.
window.Voice = (() => {
  let ac = null, out, musicBus, voices = [], broken = false;
  const NOVELTY = /albert|bad news|bahh|bells|boing|bubbles|cellos|good news|jester|organ|superstar|trinoids|whisper|wobble|zarvox|deranged|hysterical|pipe organ/i;
  const load = () => { voices = (window.speechSynthesis?.getVoices() || []).filter((v) => /^en/i.test(v.lang) && !NOVELTY.test(v.name)); api.onvoices?.(voices.length); };
  if (window.speechSynthesis) { setTimeout(load, 300); speechSynthesis.addEventListener?.('voiceschanged', load); }

  function unlock() {
    if (!ac) {
      ac = new (window.AudioContext || window.webkitAudioContext)();
      const comp = ac.createDynamicsCompressor(); comp.connect(ac.destination);
      out = ac.createGain(); out.gain.value = .8; out.connect(comp);
      musicBus = ac.createGain(); musicBus.gain.value = 0; musicBus.connect(comp);
      setInterval(music, 60);
    }
    ac.resume();
  }
  const live = () => ac && ac.state === 'running';

  function tone(f, t, d, { type = 'triangle', g = .2, to = f, bus = out } = {}) {
    const o = ac.createOscillator(), a = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + d);
    a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(g, t + .008); a.gain.exponentialRampToValueAtTime(.0008, t + d);
    o.connect(a).connect(bus); o.start(t); o.stop(t + d + .02);
  }
  let hiss;
  function noise(t, d, { f = 2000, q = 1, g = .2, type = 'bandpass', to = f, bus = out } = {}) {
    if (!hiss) { hiss = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const b = hiss.getChannelData(0); for (let i = 0; i < b.length; i++) b[i] = Math.random() * 2 - 1; }
    const s = ac.createBufferSource(), b = ac.createBiquadFilter(), a = ac.createGain();
    s.buffer = hiss; s.loop = true; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(to, t + d);
    a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(.0008, t + d);
    s.connect(b).connect(a).connect(bus); s.start(t, Math.random() * .5); s.stop(t + d + .02);
  }
  const FX = {
    bell: (t) => { tone(1568, t, .5, { g: .14 }); tone(2093, t + .09, .6, { g: .12 }); },
    paper: (t) => noise(t, .16, { f: 3200, to: 1400, g: .16 }),
    drop: (t) => { tone(190, t, .14, { to: 80, g: .3 }); noise(t, .07, { f: 700, g: .15 }); },
    gift: (t) => [659, 784, 988].forEach((f, i) => tone(f, t + i * .07, .22, { g: .13 })),
    left: (t) => { tone(300, t, .5, { to: 90, type: 'sawtooth', g: .1 }); tone(95, t + .35, .3, { to: 50, g: .4 }); },
    tick: (t) => tone(1100, t, .05, { type: 'square', g: .05 }),
    whistle: (t) => { for (let i = 0; i < 3; i++) { tone(700, t + i * .26, .2, { type: 'square', g: .06 }); tone(880, t + i * .26, .2, { type: 'square', g: .06 }); } },
    roll: (t) => { for (let i = 0; i < 9; i++) noise(t + i * .1, .06, { f: 500 + (i % 2) * 200, g: .1 }); },
    rip: (t) => { noise(t, .32, { f: 1200, to: 5200, g: .3, q: .7 }); tone(330, t + .24, .4, { to: 880, g: .14 }); },
    slam: (t) => { tone(140, t, .3, { to: 45, g: .6 }); noise(t, .12, { f: 900, g: .35 }); },
    great: (t) => [523, 659, 784, 1047, 1319].forEach((f, i) => { tone(f, t + i * .08, .5, { g: .13 }); tone(f / 2, t + i * .08, .5, { g: .08 }); }),
    okay: (t) => [392, 440, 392].forEach((f, i) => tone(f, t + i * .16, .25, { g: .14 })),
    bad: (t) => [311, 294, 277, 233].forEach((f, i) => tone(f, t + i * .24, i === 3 ? .9 : .26, { type: 'sawtooth', g: .09, to: i === 3 ? 200 : f })),
    coal: (t) => { tone(110, t, .22, { to: 50, g: .5 }); noise(t, .1, { f: 400, g: .3 }); },
    start: (t) => [392, 523, 659, 784].forEach((f, i) => tone(f, t + i * .1, .3, { type: 'square', g: .06 })),
  };
  const sfx = (name, delay = 0) => { if (live()) FX[name](ac.currentTime + delay); };

  // Each character mumbles in their own voice. Returns how long it takes, in seconds.
  const VOWELS = [[800, 1200], [500, 1800], [320, 2300], [500, 900], [350, 700]];
  let mumbling = [];
  function babble(textLength, { kind = 'kid', seed = 0 } = {}) {
    const n = Math.max(2, Math.min(16, Math.round(textLength / 3.6))), step = kind === 'santa' ? .17 : .115;
    if (!live()) return n * step;
    const base = kind === 'santa' ? 105 : kind === 'elf' ? 400 + (seed % 5) * 30 : 235 + (seed % 7) * 24;
    let t = ac.currentTime + .02;
    for (let i = 0; i < n; i++, t += step) {
      const o = ac.createOscillator(), a = ac.createGain(), f = base * (1 + (Math.random() - .5) * .35) * (i === n - 1 ? 1.15 : 1);
      o.type = 'sawtooth'; o.frequency.setValueAtTime(f, t); o.frequency.linearRampToValueAtTime(f * (.85 + Math.random() * .3), t + step);
      a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(.5, t + .02); a.gain.linearRampToValueAtTime(0, t + step * .88);
      const v = VOWELS[Math.floor(Math.random() * VOWELS.length)];
      for (const q of v) { const b = ac.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = q * (kind === 'santa' ? .8 : 1.15); b.Q.value = 7; o.connect(b).connect(a); }
      a.connect(out); o.start(t); o.stop(t + step); mumbling.push(o);
    }
    return n * step;
  }

  let line = 0; // bumped to abandon whatever is being said
  function hush() { line++; try { window.speechSynthesis?.cancel(); } catch {} for (const o of mumbling) { try { o.stop(); } catch {} } mumbling = []; }
  // Says a line; resolves when it's over, true if it wasn't interrupted. `reach` is called once, as the
  // voice gets to character `at` of the line (at the latest, when the line ends).
  function say(words, { kind = 'kid', seed = 0, tts = true, act = false, at = 0, reach } = {}) {
    hush();
    const tidy = (s) => String(s).replace(/[*_~]/g, '').replace(/\.{2,}/g, ', ').toLowerCase();
    const mine = line, clean = tidy(words), target = tidy(String(words).slice(0, at)).trimEnd().length;
    let reached = !reach, cue;
    const hit = () => { clearTimeout(cue); if (!reached && mine === line) { reached = true; reach(); } };
    const hitIn = (s) => { clearTimeout(cue); if (!reached) cue = setTimeout(hit, s * 1000); };
    const wait = (s) => new Promise((r) => setTimeout(() => r(mine === line), s * 1000));
    if (act) return wait(1);
    const mumble = async () => {
      const long = Math.max(babble(clean.length, { kind, seed }), clean.length * .04);
      hitIn(long * target / Math.max(1, clean.length));
      const ok = await wait(long + .05); hit(); return ok;
    };
    if (!tts || !voices.length || broken || !live()) return mumble();
    return new Promise((resolve) => {
      const u = new SpeechSynthesisUtterance(clean);
      const local = voices.filter((v) => v.localService), pool = local.length ? local : voices;
      u.voice = pool[seed % pool.length]; u.lang = u.voice.lang;
      u.pitch = kind === 'santa' ? .4 : kind === 'elf' ? 1.9 : 1.35 + (seed % 5) * .12;
      u.rate = kind === 'santa' ? .9 : kind === 'elf' ? 1.15 : 1 + (seed % 3) * .07;
      let begun = false, over = false;
      const end = (v) => { if (over) return; over = true; clearTimeout(t1); clearTimeout(t2); hit(); resolve(v); };
      // Most voices report each word as they say it. For those that don't, guess from the length.
      u.onstart = () => { begun = true; hitIn(target * .065 / u.rate); };
      u.onboundary = (e) => { if (e.name && e.name !== 'word') return; clearTimeout(cue); if (e.charIndex >= target) hit(); };
      u.onend = () => end(mine === line);
      u.onerror = () => { if (begun || mine !== line) end(mine === line); else { broken = true; mumble().then(end); } };
      // Some TV browsers list voices that never speak
      const t1 = setTimeout(() => { if (!begun && mine === line) { broken = true; speechSynthesis.cancel(); mumble().then(end); } }, 2500);
      const t2 = setTimeout(() => { if (mine === line) speechSynthesis.cancel(); end(mine === line); }, 4000 + clean.length * 130);
      window.__line = u; // Chrome drops the events of an utterance nobody holds on to
      speechSynthesis.speak(u);
    });
  }

  // ---------- music: a wonky music box over a plodding bass, faster every shift ----------
  let mode = null, next = 0, beat = 0;
  const CHORDS = [[57, 60, 64], [53, 57, 60], [55, 59, 62], [52, 56, 59]], TUNE = [0, 2, 1, 2, 0, 1, 2, 1];
  const hz = (m) => 440 * 2 ** ((m - 69) / 12);
  function music() {
    if (!live()) return;
    musicBus.gain.setTargetAtTime(mode ? mode.vol : 0, ac.currentTime, .25);
    if (!mode) { next = 0; return; }
    if (next < ac.currentTime) next = ac.currentTime + .05;
    while (next < ac.currentTime + .15) {
      const len = 60 / mode.bpm / 2, bar = Math.floor(beat / 8), ch = CHORDS[bar % 4], k = beat % 8;
      if (k % 4 === 0) tone(hz(ch[0] - 24 + (k ? 7 : 0)), next, len * 1.6, { type: 'triangle', g: .5, bus: musicBus });
      if (k % 2 === 0) noise(next, .05, { f: 7500, g: k % 4 ? .1 : .05, type: 'highpass', bus: musicBus });
      if (bar % 4 !== 3 || k < 5) tone(hz(ch[TUNE[(k + bar * 3) % 8]] + (bar % 8 > 3 && k % 3 === 0 ? 24 : 12)), next, len * 1.3, { g: .2, bus: musicBus });
      next += len; beat++;
    }
  }
  const setMusic = (m) => { mode = m; };

  const api = { unlock, live, sfx, say, babble, hush, music: setMusic, count: () => voices.length, onvoices: null };
  return api;
})();
