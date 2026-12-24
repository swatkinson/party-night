// Every sound on the TV, made with Web Audio: bells, pops, crunches, a fanfare and a little waltz for
// the finale (an original tune). Browsers keep audio off until a click, so enable() runs on one.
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
  const SOUNDS = {
    pop: (t) => { tone(hz(84), t, { type: 'triangle', d: .08, vol: .25 }); tone(hz(91), t + .04, { type: 'sine', d: .1, vol: .15 }); },
    tick: (t) => noise(t, { d: .04, vol: .25, f: 3000, q: 4 }),
    ding: (t) => bell(88, t, .16, .5),
    chime: (t) => [76, 79, 84].forEach((n, i) => bell(n, t + i * .09, .18, .9)),
    whoosh: (t) => noise(t, { d: .45, vol: .22, type: 'bandpass', f: 400, sweep: 3000, q: .8 }),
    sleigh: (t) => { for (let i = 0; i < 8; i++) noise(t + i * .07 + (i % 2) * .02, { d: .08, vol: .16, type: 'highpass', f: 6000 }); [91, 96].forEach((n, i) => bell(n, t + .1 + i * .14, .08, .3)); },
    crunch: (t) => { for (let i = 0; i < 7; i++) noise(t + i * .028 + Math.random() * .02, { d: .05 + Math.random() * .05, vol: .5, f: 900 + Math.random() * 2500, q: 1.5 }); noise(t, { d: .25, vol: .2, type: 'lowpass', f: 600 }); },
    fanfare: (t) => {
      [[60, 0], [64, .14], [67, .28], [72, .42], [67, .62], [72, .76]].forEach(([n, at]) => { tone(hz(n), t + at, { type: 'sawtooth', a: .02, d: .3, vol: .09 }); tone(hz(n + 12), t + at, { type: 'triangle', a: .02, d: .3, vol: .07 }); });
      [60, 64, 67, 72].forEach((n) => { tone(hz(n), t + .95, { type: 'sawtooth', a: .04, d: 1.4, vol: .07 }); tone(hz(n), t + .95, { type: 'triangle', a: .04, d: 1.6, vol: .06, detune: 6 }); });
      bell(96, t + .95, .12, 1.5);
    },
    drumroll: (t) => { for (let i = 0; i < 26; i++) noise(t + i * .045, { d: .05, vol: .08 + i * .006, f: 260, q: .7, type: 'lowpass' }); noise(t + 1.2, { d: .4, vol: .35, f: 180, type: 'lowpass' }); },
    tada: (t) => { [72, 76, 79, 84].forEach((n, i) => bell(n, t + i * .06, .14, 1)); },
    sparkle: (t) => { for (let i = 0; i < 6; i++) bell(96 + (i % 3) * 3, t + i * .07, .06, .35); },
    win: (t) => { bell(79, t, .2, .6); bell(84, t + .12, .22, 1.2); },
  };
  function play(name, delay = 0) { if (!on() || !SOUNDS[name]) return; SOUNDS[name](ac.currentTime + delay + .01); }

  // An original little waltz: melody on bells, plucked bass, three beats to the bar
  const TUNE = [[76, 1], [79, 1], [84, 1], [83, 2], [79, 1], [81, 1], [79, 1], [76, 1], [74, 3], [77, 1], [81, 1], [86, 1], [84, 2], [81, 1], [79, 1], [76, 1], [74, 1], [72, 3],
    [72, 1], [76, 1], [79, 1], [81, 2], [77, 1], [79, 1], [76, 1], [72, 1], [74, 3], [76, 1], [79, 1], [84, 1], [86, 2], [83, 1], [84, 3], [0, 3]];
  const BASS = [48, 43, 45, 43, 41, 41, 43, 48, 45, 41, 43, 43, 48, 43, 48, 48];
  function music(play_ = true) {
    clearTimeout(musicTimer); musicTimer = null;
    if (!play_ || !on()) return;
    const beat = .36, music = ac.createGain(); music.gain.value = .8; music.connect(master);
    let t = ac.currentTime + .1, i = 0, bar = 0, beatN = 0;
    (function schedule() {
      while (t < ac.currentTime + .6) {
        const [n, len] = TUNE[i % TUNE.length];
        if (n) { tone(hz(n), t, { vol: .12, d: len * beat * 1.3, to: music }); tone(hz(n) * 2, t, { vol: .03, d: len * beat * .6, to: music }); }
        for (let k = 0; k < len; k++) {
          const bt = t + k * beat;
          if (beatN % 3 === 0) tone(hz(BASS[bar % BASS.length]), bt, { type: 'triangle', vol: .16, d: .5, to: music });
          else tone(hz(BASS[bar % BASS.length] + 19), bt, { type: 'triangle', vol: .05, d: .2, to: music });
          beatN++; if (beatN % 3 === 0) bar++;
        }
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
