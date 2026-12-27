// Forgery's sound, all made here with Web Audio: a hushed string quartet, a heartbeat, a ripping
// canvas, a heavy stamp and a fanfare. Browsers stay silent until the page is clicked.
const Sound = (() => {
  let ac = null, out, hall, music, muted = false, playing = null, beat = null;
  const hz = (m) => 440 * 2 ** ((m - 69) / 12);
  function init() {
    if (ac) { ac.resume(); return; }
    ac = new (window.AudioContext || window.webkitAudioContext)();
    out = ac.createDynamicsCompressor(); out.connect(ac.destination);
    hall = ac.createConvolver();
    const len = ac.sampleRate * 2.6, ir = ac.createBuffer(2, len, ac.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3.2; }
    hall.buffer = ir;
    const wet = ac.createGain(); wet.gain.value = .3; hall.connect(wet); wet.connect(out);
    music = ac.createGain(); music.gain.value = muted ? 0 : 1; music.connect(out); music.connect(hall);
    if (playing) { const p = playing; playing = null; play(p); }
  }
  const on = () => !!ac && ac.state === 'running';

  function env(g, t, a, peak, hold, r) { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.setValueAtTime(peak, t + a + hold); g.gain.exponentialRampToValueAtTime(0.0001, t + a + hold + r); }
  function voice(f, t, d, { type = 'sawtooth', vol = .05, cut = 1200, a = .25, r = .6, to = out, detune = 6, vib = 0 } = {}) {
    const g = ac.createGain(), lp = ac.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = cut;
    env(g, t, a, vol, Math.max(.01, d - a), r);
    for (const c of [-detune, detune]) {
      const o = ac.createOscillator(); o.type = type; o.frequency.value = f; o.detune.value = c;
      if (vib) { const l = ac.createOscillator(), lg = ac.createGain(); l.frequency.value = 5.2; lg.gain.value = vib; l.connect(lg); lg.connect(o.detune); l.start(t + .2); l.stop(t + d + r + .1); }
      o.connect(lp); o.start(t); o.stop(t + d + r + .1);
    }
    lp.connect(g); g.connect(to); if (to === out) g.connect(hall);
  }
  let noiseBuf;
  function noise(t, d, { from = 800, to = from, q = 1, vol = .3, type = 'bandpass', a = .005 } = {}) {
    if (!noiseBuf) { noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const x = noiseBuf.getChannelData(0); for (let i = 0; i < x.length; i++) x[i] = Math.random() * 2 - 1; }
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = noiseBuf; s.loop = true; f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + d);
    env(g, t, a, vol, 0, d);
    s.connect(f); f.connect(g); g.connect(out); g.connect(hall); s.start(t, Math.random()); s.stop(t + d + .1);
  }
  function thump(t, vol = .6, f = 70, d = .25) {
    const o = ac.createOscillator(), g = ac.createGain();
    o.frequency.setValueAtTime(f * 1.7, t); o.frequency.exponentialRampToValueAtTime(f * .6, t + d);
    env(g, t, .004, vol, 0, d); o.connect(g); g.connect(out); o.start(t); o.stop(t + d + .1);
  }

  // ---------- the quartet: a slow piece in G, eight bars, then a turn through E minor ----------
  // Each bar: [cello, viola, second violin, first violin's melody as [beat, note, beats]]
  const BARS = [
    [43, 59, 62, [[0, 71, 2], [2, 74, 1]]], [47, 57, 62, [[0, 74, 1.5], [1.5, 72, .5], [2, 71, 1]]],
    [48, 60, 64, [[0, 67, 2], [2, 72, 1]]], [50, 57, 66, [[0, 69, 3]]],
    [52, 59, 67, [[0, 71, 1], [1, 72, 1], [2, 74, 1]]], [48, 60, 64, [[0, 76, 2], [2, 72, 1]]],
    [50, 60, 66, [[0, 71, 1.5], [1.5, 69, 1.5]]], [43, 59, 62, [[0, 67, 3]]],
    [40, 55, 64, [[0, 71, 2], [2, 76, 1]]], [47, 57, 63, [[0, 75, 2], [2, 71, 1]]],
    [48, 55, 64, [[0, 72, 1.5], [1.5, 71, .5], [2, 67, 1]]], [47, 55, 62, [[0, 71, 3]]],
    [45, 57, 64, [[0, 72, 1], [1, 71, 1], [2, 69, 1]]], [38, 57, 66, [[0, 74, 2], [2, 72, 1]]],
    [43, 59, 62, [[0, 71, 1], [1, 69, 1], [2, 66, 1]]], [43, 59, 62, [[0, 67, 3]]],
  ];
  const TUNES = { quartet: { beat: .82, melody: true }, pluck: { beat: .52, pizz: true, melody: true }, low: { beat: .95 } };
  let bar = 0, nextAt = 0, timer = null;
  function schedule() {
    if (!on() || !playing) return;
    if (nextAt < ac.currentTime) nextAt = ac.currentTime + .1;
    const tune = TUNES[playing];
    while (nextAt < ac.currentTime + 1.2) {
      const [c, v, s, m] = BARS[bar % BARS.length], b = tune.beat, t = nextAt;
      if (tune.pizz) {
        const pz = (n, at, vol) => voice(hz(n), at, .05, { type: 'triangle', vol, cut: 1600, a: .005, r: .35, to: music, detune: 2 });
        pz(c, t, .2); for (const k of [1, 2]) { pz(v, t + k * b, .07); pz(s, t + k * b, .07); }
        for (const [at, n, l] of m) voice(hz(n), t + at * b, l * b * .7, { vol: .02, cut: 1900, a: .06, r: .2, to: music, vib: 8 });
      } else {
        voice(hz(c), t, b * 2.8, { vol: .04, cut: 520, to: music, a: .3 });
        for (const n of [v, s]) voice(hz(n), t + .03, b * 2.8, { vol: .014, cut: 1000, to: music, a: .4 });
        if (tune.melody) for (const [at, n, l] of m) voice(hz(n), t + at * b, l * b * .92, { vol: .021, cut: 2100, a: .14, r: .4, to: music, vib: 9 });
      }
      nextAt += b * 3; bar++;
    }
  }
  function play(name) {
    if (playing === name) return;
    playing = name; clearInterval(timer); timer = null;
    if (!ac) return;
    const t = ac.currentTime;
    music.gain.cancelScheduledValues(t); music.gain.setTargetAtTime(name && !muted ? 1 : 0, t, name ? .3 : .5);
    if (name) { bar = 0; nextAt = t + .4; timer = setInterval(schedule, 300); schedule(); }
  }
  function mute() { muted = !muted; if (ac) music.gain.setTargetAtTime(muted || !playing ? 0 : 1, ac.currentTime, .1); return muted; }

  function heartbeat(ms) { // ms between beats, or 0 to stop
    clearTimeout(beat); beat = null;
    if (!ms) return;
    const go = () => { if (on()) { const t = ac.currentTime + .02; thump(t, .7, 58, .2); thump(t + .19, .45, 50, .22); } beat = setTimeout(go, ms); };
    go();
  }
  const safe = (fn) => (...a) => { if (on()) fn(ac.currentTime + .01, ...a); };
  return {
    init, on, play, mute, heartbeat,
    hang: safe((t) => { noise(t, .09, { from: 1800, to: 500, vol: .25 }); thump(t, .4, 120, .12); voice(hz(79), t + .02, .02, { type: 'sine', vol: .04, a: .003, r: .8 }); }),
    slash: safe((t) => { noise(t, .1, { from: 5200, to: 2600, vol: .5, q: .8 }); for (let i = 0; i < 9; i++) noise(t + .05 + i * .035 + Math.random() * .012, .06, { from: 3800 - i * 260, to: 1500, vol: .34, q: 1.6 }); noise(t + .1, .5, { from: 2600, to: 420, vol: .3, q: .6 }); thump(t + .45, .35, 90, .2); }),
    stamp: safe((t) => {
      thump(t, 1, 62, .5); noise(t, .16, { from: 900, to: 160, vol: .8, type: 'lowpass' });
      const chord = (at, notes, d, v = .035) => notes.forEach((n) => voice(hz(n), at, d, { vol: v, cut: 2300, a: .04, r: .5, vib: 5 }));
      chord(t + .55, [55, 62, 67], .16); chord(t + .8, [55, 62, 67], .16); chord(t + 1.05, [59, 62, 67, 71], .3); chord(t + 1.5, [55, 62, 67, 71, 74, 79], 1.7, .04);
      thump(t + 1.5, .5, 80, .5);
    }),
    gasp: safe((t) => { noise(t, .5, { from: 600, to: 2100, vol: .1, q: 2.5, a: .25 }); }),
    ribbon: safe((t) => [74, 79, 83].forEach((n, i) => voice(hz(n), t + i * .13, .1, { type: 'triangle', vol: .09, a: .01, r: .7, cut: 4000 }))),
    knew: safe((t) => [67, 68, 74].forEach((n, i) => voice(hz(n), t + i * .2, .15, { vol: .04, a: .02, r: .5, cut: 1800 }))),
    coins: safe((t) => { for (let i = 0; i < 8; i++) voice(hz(88 + (i % 3) * 3), t + i * .07, .01, { type: 'sine', vol: .05, a: .002, r: .2, cut: 6000 }); }),
    tick: safe((t) => { noise(t, .03, { from: 3000, vol: .12, q: 4 }); }),
    done: safe((t) => voice(hz(83), t, .02, { type: 'sine', vol: .06, a: .003, r: .4 })),
    step: safe((t) => { thump(t, .3, 110, .1); noise(t + .03, .05, { from: 1200, vol: .1 }); }),
    react: safe((t) => voice(hz(70 + Math.random() * 14), t, .03, { type: 'triangle', vol: .07, a: .004, r: .25 })),
    stolen: safe((t) => [71, 70, 69, 68].forEach((n, i) => voice(hz(n - 12), t + i * .32, i === 3 ? .9 : .22, { vol: .05, cut: 1300, a: .03, r: .3, vib: i === 3 ? 30 : 0 }))),
  };
})();
