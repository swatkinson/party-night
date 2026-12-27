// All sound, made on the spot with Web Audio: nothing is downloaded except the Guess the Song clips.
// The music is a small loop whose layers come in one by one (Sound.level) as the streak grows.
window.Sound = (() => {
  let ac = null;
  let master; let music; let fx; let noise;
  let mode = 'lobby';
  let level = 0;
  let nextAt = 0;
  let step = 0;
  let clip = null; // the song playing now
  const wants = [];

  const hz = (n) => 440 * 2 ** ((n - 69) / 12);
  // Four chords per mode, as MIDI notes; planets and launches are darker and tenser
  const MODES = {
    lobby: { bpm: 92, chords: [[57, 60, 64, 67], [53, 57, 60, 64], [48, 55, 60, 64], [55, 59, 62, 65]], base: 2 },
    board: { bpm: 104, chords: [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]], base: 1 },
    question: { bpm: 104, chords: [[57, 60, 64], [57, 60, 65], [55, 59, 62], [52, 56, 59]], base: 0 },
    planet: { bpm: 84, chords: [[45, 52, 57, 58], [45, 52, 56, 58], [43, 50, 55, 58], [44, 51, 56, 59]], base: 0, dark: true },
    launch: { bpm: 132, chords: [[45, 52, 57, 60], [46, 53, 58, 61], [48, 55, 60, 63], [47, 54, 59, 62]], base: 3, dark: true },
    over: { bpm: 112, chords: [[60, 64, 67, 72], [57, 60, 64, 69], [53, 57, 60, 65], [55, 59, 62, 67]], base: 4 },
    silent: null,
  };

  function tone(at, f, len, { type = 'sine', gain = 0.2, to, out = fx, attack = 0.005, cut } = {}) {
    const o = ac.createOscillator();
    const g = ac.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f, at);
    if (to) o.frequency.exponentialRampToValueAtTime(Math.max(1, to), at + len);
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(gain, at + attack);
    g.gain.exponentialRampToValueAtTime(0.0008, at + len);
    let last = o;
    if (cut) { const b = ac.createBiquadFilter(); b.type = 'lowpass'; b.frequency.value = cut; o.connect(b); last = b; }
    last.connect(g).connect(out);
    o.start(at);
    o.stop(at + len + 0.05);
  }
  function hiss(at, len, { gain = 0.2, from = 2000, to = from, type = 'bandpass', q = 1, out = fx } = {}) {
    const s = ac.createBufferSource();
    const b = ac.createBiquadFilter();
    const g = ac.createGain();
    s.buffer = noise; s.loop = true;
    b.type = type; b.Q.value = q;
    b.frequency.setValueAtTime(from, at);
    b.frequency.exponentialRampToValueAtTime(to, at + len);
    g.gain.setValueAtTime(gain, at);
    g.gain.exponentialRampToValueAtTime(0.0008, at + len);
    s.connect(b).connect(g).connect(out);
    s.start(at, Math.random());
    s.stop(at + len + 0.05);
  }

  // Sixteenth notes, a bar per chord
  function beat(at, n) {
    const m = MODES[mode];
    if (!m) return;
    const len = 15 / m.bpm;
    const chord = m.chords[Math.floor(n / 16) % m.chords.length];
    const s = n % 16;
    const layers = m.base + level;
    if (s === 0) for (const c of chord) tone(at, hz(c), len * 17, { type: 'triangle', gain: m.dark ? 0.05 : 0.04, attack: 0.25, out: music, cut: 900 }); // pad
    if (m.dark && s % 8 === 0) tone(at, 55, 0.5, { gain: 0.24, to: 38, out: music }); // heartbeat
    if (layers >= 1 && [0, 6, 10].includes(s)) tone(at, hz(chord[0] - 12), len * 3, { type: 'sawtooth', gain: 0.11, out: music, cut: 420 });
    if (layers >= 2 && s % 4 === 2) hiss(at, 0.05, { gain: 0.05, from: 9000, out: music });
    if (layers >= 3 && s % 4 === 0) tone(at, 130, 0.16, { gain: 0.32, to: 42, out: music });
    if (layers >= 4 && s % 2 === 0) tone(at, hz(chord[(s / 2) % chord.length] + 12), len * 2, { type: 'square', gain: 0.03, out: music, cut: 2600 });
    if (layers >= 5 && s % 8 === 4) { hiss(at, 0.16, { gain: 0.14, from: 1900, out: music }); tone(at, 190, 0.1, { gain: 0.1, to: 120, out: music }); }
    if (layers >= 6 && [0, 3, 6, 8, 11, 14].includes(s)) tone(at, hz(chord[(s * 5 + Math.floor(n / 16)) % chord.length] + 24), len * 2.5, { type: 'triangle', gain: 0.07, out: music });
  }
  function schedule() {
    if (!ac || ac.state !== 'running') return;
    if (nextAt < ac.currentTime) nextAt = ac.currentTime + 0.05;
    while (nextAt < ac.currentTime + 0.25) {
      beat(nextAt, step++);
      nextAt += 15 / (MODES[mode]?.bpm || 100);
    }
  }

  const FX = {
    tick: (t) => tone(t, 1250, 0.04, { type: 'square', gain: 0.04 }),
    pop: (t) => tone(t, 380, 0.09, { gain: 0.16, to: 760 }),
    join: (t) => [0, 4, 7].forEach((n, i) => tone(t + i * 0.07, hz(69 + n), 0.2, { type: 'triangle', gain: 0.14 })),
    roll: (t) => { for (let i = 0; i < 9; i++) hiss(t + i * i * 0.014, 0.045, { gain: 0.24, from: 2300 + Math.random() * 1600, q: 5 }); tone(t + 1.2, 190, 0.2, { gain: 0.3, to: 90 }); },
    puff: (t) => { hiss(t, 0.15, { gain: 0.1, from: 900, to: 260 }); tone(t, 260 + Math.random() * 60, 0.09, { gain: 0.07, to: 480 }); },
    whoosh: (t) => hiss(t, 0.7, { gain: 0.26, from: 260, to: 3200, q: 1.5 }),
    lock: (t) => { tone(t, 620, 0.06, { type: 'square', gain: 0.05 }); tone(t + 0.06, 930, 0.1, { type: 'square', gain: 0.05 }); },
    open: (t) => [64, 71, 76].forEach((n, i) => tone(t + i * 0.09, hz(n), 0.3, { type: 'triangle', gain: 0.12 })),
    right: (t, n = 0) => [0, 4, 7, 12].forEach((k, i) => tone(t + i * 0.08, hz(69 + Math.min(n, 7) + k), 0.38, { type: 'triangle', gain: 0.18 })),
    wrong: (t) => { tone(t, 220, 0.3, { type: 'sawtooth', gain: 0.1, to: 150, cut: 900 }); tone(t + 0.26, 165, 0.55, { type: 'sawtooth', gain: 0.12, to: 82, cut: 800 }); },
    coin: (t) => { tone(t, 988, 0.08, { type: 'square', gain: 0.05 }); tone(t + 0.07, 1319, 0.26, { type: 'square', gain: 0.05 }); },
    planet: (t) => { tone(t, 82, 2.4, { type: 'sawtooth', gain: 0.2, to: 41, cut: 320 }); hiss(t, 1.8, { gain: 0.12, from: 180, to: 1500 }); [58, 63, 64].forEach((n) => tone(t + 0.9, hz(n), 1.6, { type: 'triangle', gain: 0.07 })); },
    relic: (t) => { for (let i = 0; i < 3; i++) { tone(t + 0.5 + i * 0.2, 210, 0.07, { type: 'square', gain: 0.14, to: 110 }); hiss(t + 0.5 + i * 0.2, 0.09, { gain: 0.25, from: 3600, q: 4 }); } [60, 64, 67, 72, 76].forEach((n, i) => tone(t + 1.25 + i * 0.09, hz(n), 0.6, { type: 'triangle', gain: 0.17 })); },
    fanfare: (t) => [[0, 60], [0.16, 60], [0.32, 60], [0.48, 67], [0.8, 65], [1, 67], [1.25, 72]].forEach(([d, n]) => [0, 4, 7].forEach((k) => tone(t + d, hz(n + k), 0.42, { type: 'sawtooth', gain: 0.06, cut: 2400 }))),
    event: (t) => [72, 75, 78, 81, 84].forEach((n, i) => tone(t + i * 0.06, hz(n), 0.24, { type: 'square', gain: 0.05 })),
    hole: (t) => { tone(t, 420, 0.95, { type: 'sawtooth', gain: 0.14, to: 32, cut: 1200 }); hiss(t, 0.9, { gain: 0.2, from: 2600, to: 110 }); },
    boom: (t) => { hiss(t, 0.8, { gain: 0.45, from: 850, to: 60, type: 'lowpass' }); tone(t, 95, 0.6, { gain: 0.4, to: 32 }); },
    duel: (t) => { [57, 58].forEach((n) => tone(t, hz(n), 0.7, { type: 'sawtooth', gain: 0.12, cut: 1300 })); tone(t + 0.36, hz(64), 0.9, { type: 'sawtooth', gain: 0.12, cut: 1500 }); },
    alarm: (t) => { for (let i = 0; i < 3; i++) { tone(t + i * 0.3, 880, 0.13, { type: 'square', gain: 0.05 }); tone(t + i * 0.3 + 0.14, 660, 0.13, { type: 'square', gain: 0.05 }); } },
    light: (t, n = 0) => { tone(t, hz(64 + n * 2), 0.32, { type: 'triangle', gain: 0.2 }); hiss(t, 0.22, { gain: 0.12, from: 1200, to: 3200 }); },
    dud: (t) => tone(t, 140, 0.24, { type: 'square', gain: 0.08, to: 72 }),
    rumble: (t) => { hiss(t, 4.5, { gain: 0.45, from: 70, to: 520, type: 'lowpass' }); tone(t, 38, 4.5, { type: 'sawtooth', gain: 0.22, to: 105, cut: 300 }); },
    stall: (t) => { tone(t, 330, 1.3, { type: 'sawtooth', gain: 0.13, to: 45, cut: 900 }); hiss(t + 0.7, 0.8, { gain: 0.16, from: 900, to: 150 }); },
    cheer: (t) => tone(t, 520 + Math.random() * 420, 0.11, { type: 'triangle', gain: 0.08, to: 950 }),
  };

  // Browsers only allow sound after a click or key press on the page
  async function start() {
    if (!ac) {
      ac = new (window.AudioContext || window.webkitAudioContext)();
      const squash = ac.createDynamicsCompressor();
      master = ac.createGain(); music = ac.createGain(); fx = ac.createGain();
      master.gain.value = 0.9; music.gain.value = 0.55;
      music.connect(master); fx.connect(master); master.connect(squash).connect(ac.destination);
      noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
      const d = noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      setInterval(schedule, 60);
    }
    await ac.resume();
    return ac.state === 'running';
  }
  const on = () => !!ac && ac.state === 'running';
  const play = (name, arg) => { if (on() && FX[name]) FX[name](ac.currentTime + 0.01, arg); };
  function fade(to, s = 0.5) { if (ac) { music.gain.cancelScheduledValues(ac.currentTime); music.gain.setTargetAtTime(to, ac.currentTime, s / 3); } }

  // Guess the Song: the clip plays on a loop while the question is open
  const loaded = new Map();
  function load(url) {
    if (!loaded.has(url)) {
      loaded.set(url, fetch(url).then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).then((b) => ac.decodeAudioData(b)));
      loaded.get(url).catch(() => loaded.delete(url));
      if (loaded.size > 6) loaded.delete(loaded.keys().next().value);
    }
    return loaded.get(url);
  }
  async function song(url) {
    if (!on() || wants[0] === url) return;
    stopSong();
    wants[0] = url;
    fade(0, 0.3);
    try {
      const buf = await load(url);
      if (wants[0] !== url) return;
      const s = ac.createBufferSource();
      const g = ac.createGain();
      s.buffer = buf; s.loop = true;
      g.gain.setValueAtTime(0, ac.currentTime);
      g.gain.linearRampToValueAtTime(0.85, ac.currentTime + 0.25);
      s.connect(g).connect(master);
      s.start();
      clip = { s, g };
    } catch { wants[0] = null; fade(0.55); }
  }
  function stopSong() {
    wants[0] = null;
    if (!clip) return;
    clip.g.gain.setTargetAtTime(0, ac.currentTime, 0.2);
    clip.s.stop(ac.currentTime + 1);
    clip = null;
    fade(0.55, 1.5);
  }
  return {
    start, on, play, song, stopSong,
    preload: (url) => { if (on()) load(url).catch(() => {}); },
    music(m, l = 0) { if (m !== mode) { mode = m; step = 0; } level = Math.min(6, l); },
  };
})();
