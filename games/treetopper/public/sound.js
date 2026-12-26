// Every sound on the TV, made with Web Audio. Each theme has its own voice: bells, a sleigh and a
// little waltz at Christmas; spoons, tins, an oven timer and a bouncy polka in the kitchen. Both tunes
// (for the finale) are original. Browsers keep audio off until a click, so enable() runs on one.
window.Sound = (() => {
  let ac = null, master = null, noiseBuf = null, musicTimer = null;
  const on = () => !!ac && ac.state === 'running';
  function enable() {
    try {
      if (!ac) {
        ac = new (window.AudioContext || window.webkitAudioContext)();
        master = ac.createGain(); master.gain.value = .55; master.connect(ac.destination);
        noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
        const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      }
      if (ac.state !== 'running') ac.resume();
    } catch { ac = null; }
    return on();
  }
  const hz = (n) => 440 * 2 ** ((n - 69) / 12); // MIDI note → frequency
  function env(g, t, a, peak, d) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
  function tone(freq, t, { type = 'sine', a = .005, d = .4, vol = .3, to = master, detune = 0 } = {}) {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.value = freq; o.detune.value = detune;
    env(g, t, a, vol, d); o.connect(g); g.connect(to);
    o.start(t); o.stop(t + a + d + .05);
  }
  function bell(n, t, vol = .25, d = 1.2) { const f = hz(n); tone(f, t, { vol, d }); tone(f * 2.76, t, { vol: vol * .3, d: d * .5 }); tone(f * 5.4, t, { vol: vol * .12, d: d * .25 }); }
  function noise(t, { d = .2, vol = .3, type = 'bandpass', f = 1200, q = 1, sweep } = {}) {
    const s = ac.createBufferSource(), fl = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = noiseBuf; fl.type = type; fl.frequency.setValueAtTime(f, t); fl.Q.value = q;
    if (sweep) fl.frequency.exponentialRampToValueAtTime(sweep, t + d);
    env(g, t, .005, vol, d); s.connect(fl); fl.connect(g); g.connect(master);
    s.start(t, Math.random() * .5); s.stop(t + d + .05);
  }
  // What both themes share; a theme's own versions below win
  const SHARED = {
    pop: (t) => { tone(hz(84), t, { type: 'triangle', d: .08, vol: .25 }); tone(hz(91), t + .04, { type: 'sine', d: .1, vol: .15 }); },
    tick: (t) => noise(t, { d: .04, vol: .25, f: 3000, q: 4 }),
    ding: (t) => bell(88, t, .16, .5),
    whoosh: (t) => noise(t, { d: .45, vol: .22, type: 'bandpass', f: 400, sweep: 3000, q: .8 }),
    crunch: (t) => { for (let i = 0; i < 7; i++) noise(t + i * .028 + Math.random() * .02, { d: .05 + Math.random() * .05, vol: .5, f: 900 + Math.random() * 2500, q: 1.5 }); noise(t, { d: .25, vol: .2, type: 'lowpass', f: 600 }); },
    drumroll: (t) => { for (let i = 0; i < 26; i++) noise(t + i * .045, { d: .05, vol: .08 + i * .006, f: 260, q: .7, type: 'lowpass' }); noise(t + 1.2, { d: .4, vol: .35, f: 180, type: 'lowpass' }); },
  };
  // A spoon on a mixing bowl: duller than a bell, with a woody knock
  function clink(n, t, vol = .22, d = .35) { const f = hz(n); tone(f, t, { type: 'triangle', vol, d }); tone(f * 2.02, t, { vol: vol * .35, d: d * .6 }); noise(t, { d: .025, vol: vol * .6, f: 2400, q: 3 }); }
  const THEMED = {
    classic: {
      chime: (t) => [67, 71, 74, 79].forEach((n, i) => clink(n, t + i * .085, .22, .4)),
      // The next job: a whisk round the bowl, then the oven timer pings
      step: (t) => { for (let i = 0; i < 9; i++) noise(t + i * .055, { d: .05, vol: .1 + (i % 3) * .05, f: 1900 + (i % 3) * 700, q: 5 }); clink(86, t + .54, .22, .7); },
      splat: (t) => { noise(t, { d: .22, vol: .6, type: 'lowpass', f: 900, sweep: 160 }); noise(t + .05, { d: .3, vol: .25, f: 500, sweep: 1500, q: 2 }); tone(90, t, { type: 'sine', d: .18, vol: .5 }); },
      fanfare: (t) => {
        [[67, 0], [67, .12], [71, .24], [74, .42], [71, .6], [74, .72], [79, .9]].forEach(([n, at]) => { tone(hz(n), t + at, { type: 'square', a: .015, d: .16, vol: .05 }); tone(hz(n - 12), t + at, { type: 'triangle', a: .015, d: .2, vol: .12 }); });
        [55, 62, 67, 71, 74].forEach((n) => { tone(hz(n), t + 1.1, { type: 'square', a: .03, d: 1, vol: .03 }); tone(hz(n), t + 1.1, { type: 'triangle', a: .03, d: 1.2, vol: .07, detune: 5 }); });
        for (let i = 0; i < 5; i++) noise(t + .9 + i * .06, { d: .05, vol: .16, f: 3200, q: 2 });
      },
      tada: (t) => { [67, 71, 74, 79, 83].forEach((n, i) => clink(n, t + i * .055, .18, .8)); noise(t + .3, { d: .5, vol: .12, type: 'highpass', f: 5000 }); },
      sparkle: (t) => { for (let i = 0; i < 6; i++) clink([91, 95, 98][i % 3], t + i * .06, .07, .2); },
      win: (t) => { clink(74, t, .24, .4); clink(79, t + .1, .24, .4); clink(83, t + .2, .26, .9); },
    },
    christmas: {
      chime: (t) => [76, 79, 84].forEach((n, i) => bell(n, t + i * .09, .18, .9)),
      step: (t) => { for (let i = 0; i < 8; i++) noise(t + i * .07 + (i % 2) * .02, { d: .08, vol: .16, type: 'highpass', f: 6000 }); [91, 96].forEach((n, i) => bell(n, t + .1 + i * .14, .08, .3)); },
      fanfare: (t) => {
        [[60, 0], [64, .14], [67, .28], [72, .42], [67, .62], [72, .76]].forEach(([n, at]) => { tone(hz(n), t + at, { type: 'sawtooth', a: .02, d: .3, vol: .09 }); tone(hz(n + 12), t + at, { type: 'triangle', a: .02, d: .3, vol: .07 }); });
        [60, 64, 67, 72].forEach((n) => { tone(hz(n), t + .95, { type: 'sawtooth', a: .04, d: 1.4, vol: .07 }); tone(hz(n), t + .95, { type: 'triangle', a: .04, d: 1.6, vol: .06, detune: 6 }); });
        bell(96, t + .95, .12, 1.5);
      },
      tada: (t) => { [72, 76, 79, 84].forEach((n, i) => bell(n, t + i * .06, .14, 1)); },
      sparkle: (t) => { for (let i = 0; i < 6; i++) bell(96 + (i % 3) * 3, t + i * .07, .06, .35); },
      win: (t) => { bell(79, t, .2, .6); bell(84, t + .12, .22, 1.2); },
    },
  };
  function play(name, delay = 0) { const sound = THEMED[Theme.name][name] || SHARED[name]; if (on() && sound) sound(ac.currentTime + delay + .01); }

  // The finale's tunes. Lengths are in beats; `play` sounds one melody note, `under` one beat of the
  // accompaniment (bar number, beat in the bar).
  const TUNES = {
    // A village-hall polka in G: a reedy melody over an oom-pah and spoons
    classic: (to) => {
      const BASS = [43, 43, 48, 43, 50, 40, 50, 43, 43, 47, 48, 43, 48, 50, 50, 43, 48, 48, 43, 43, 45, 45, 50, 50], MINOR = [40, 45, 47];
      return {
        beat: .19, perBar: 4,
        tune: [[67, 1], [71, 1], [74, 1], [71, 1], [76, 1], [74, 1], [71, 2], [72, 1], [76, 1], [79, 1], [76, 1], [74, 3], [0, 1],
          [74, 1], [78, 1], [81, 1], [78, 1], [79, 1], [78, 1], [76, 2], [74, 1], [72, 1], [71, 1], [69, 1], [67, 2], [62, 2],
          [71, 1], [74, 1], [79, 2], [78, 1], [76, 1], [74, 2], [72, 1], [76, 1], [84, 1], [81, 1], [79, 1], [74, 1], [71, 2],
          [76, 1], [79, 1], [84, 1], [79, 1], [81, 2], [78, 2], [74, 1], [78, 1], [81, 1], [78, 1], [79, 3], [0, 1],
          [84, 2], [83, 1], [81, 1], [79, 1], [76, 1], [72, 2], [83, 2], [81, 1], [79, 1], [74, 1], [71, 1], [67, 2],
          [69, 1], [72, 1], [76, 1], [72, 1], [73, 1], [76, 1], [81, 2], [78, 1], [81, 1], [78, 1], [76, 1], [74, 2], [62, 1], [64, 1]],
        play(n, t, d) { tone(hz(n), t, { type: 'square', a: .012, vol: .035, d: d * .9, to }); tone(hz(n), t, { type: 'triangle', a: .012, vol: .12, d, to, detune: 4 }); if (d > .3) tone(hz(n + 12), t + .02, { vol: .03, d: d * .7, to }); },
        under(bar, b, t) {
          const root = BASS[bar % BASS.length];
          if (b % 2 === 0) tone(hz(b ? root - 5 : root), t, { type: 'triangle', vol: .2, d: .22, to });
          else for (const q of [MINOR.includes(root) ? 15 : 16, 19]) tone(hz(root + q), t, { type: 'triangle', vol: .05, d: .1, to });
          noise(t, { d: .03, vol: b % 2 ? .05 : .025, f: 2600, q: 4 });
        },
      };
    },
    // A little waltz: melody on bells, plucked bass, three beats to the bar
    christmas: (to) => {
      const BASS = [48, 43, 45, 43, 41, 41, 43, 48, 45, 41, 43, 43, 48, 43, 48, 48];
      return {
        beat: .36, perBar: 3,
        tune: [[76, 1], [79, 1], [84, 1], [83, 2], [79, 1], [81, 1], [79, 1], [76, 1], [74, 3], [77, 1], [81, 1], [86, 1], [84, 2], [81, 1], [79, 1], [76, 1], [74, 1], [72, 3],
          [72, 1], [76, 1], [79, 1], [81, 2], [77, 1], [79, 1], [76, 1], [72, 1], [74, 3], [76, 1], [79, 1], [84, 1], [86, 2], [83, 1], [84, 3], [0, 3]],
        play(n, t, d) { tone(hz(n), t, { vol: .12, d: d * 1.3, to }); tone(hz(n) * 2, t, { vol: .03, d: d * .6, to }); },
        under(bar, b, t) { const root = BASS[bar % BASS.length]; if (b === 0) tone(hz(root), t, { type: 'triangle', vol: .16, d: .5, to }); else tone(hz(root + 19), t, { type: 'triangle', vol: .05, d: .2, to }); },
      };
    },
  };
  function music(play_ = true) {
    clearTimeout(musicTimer); musicTimer = null;
    if (!play_ || !on()) return;
    const music = ac.createGain(); music.gain.value = .8; music.connect(master);
    const song = TUNES[Theme.name](music), { beat, perBar, tune } = song;
    let t = ac.currentTime + .1, i = 0, beatN = 0;
    (function schedule() {
      while (t < ac.currentTime + .6) {
        const [n, len] = tune[i % tune.length];
        if (n) song.play(n, t, len * beat);
        for (let k = 0; k < len; k++, beatN++) song.under(Math.floor(beatN / perBar), beatN % perBar, t + k * beat);
        t += len * beat; i++;
      }
      musicTimer = setTimeout(schedule, 150);
    })();
    musicGain = music;
  }
  let musicGain = null;
  function stopMusic() { clearTimeout(musicTimer); musicTimer = null; if (musicGain && on()) { musicGain.gain.setTargetAtTime(0.0001, ac.currentTime, .3); } musicGain = null; }
  return { enable, on, play, music, stopMusic };
})();
