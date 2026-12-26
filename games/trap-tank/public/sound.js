// Trap Tank sounds, all synthesised with Web Audio. Browsers keep audio locked until a click or key,
// so Sound.unlock() is called from the first one.
window.Sound = (() => {
  let ac = null, master = null;
  const ok = () => ac && ac.state === 'running';
  function unlock() {
    if (!ac) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ac = new AC();
      master = ac.createGain(); master.gain.value = 0.55; master.connect(ac.destination);
    }
    if (ac.state !== 'running') ac.resume();
    return true;
  }
  function tone(freq, { at = 0, dur = 0.15, type = 'square', vol = 0.25, to, attack = 0.005 } = {}) {
    if (!ok()) return;
    const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.05);
  }
  function noise({ at = 0, dur = 0.2, vol = 0.3, freq = 1200, q = 1, type = 'bandpass', to } = {}) {
    if (!ok()) return;
    const t = ac.currentTime + at, n = Math.ceil(ac.sampleRate * dur), buf = ac.createBuffer(1, n, ac.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    const src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    src.buffer = buf; f.type = type; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
    if (to) f.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(master); src.start(t);
  }
  const fx = {
    join: () => { tone(660, { dur: 0.08 }); tone(990, { at: 0.07, dur: 0.12 }); },
    tick: () => tone(1500, { dur: 0.04, type: 'sine', vol: 0.18 }),
    lock: () => { tone(300, { dur: 0.05, type: 'square', vol: 0.2 }); noise({ at: 0.03, dur: 0.06, freq: 3000, vol: 0.2 }); },
    whoosh: () => noise({ dur: 0.45, freq: 400, to: 3000, q: 2, vol: 0.35 }),
    stamp: () => { tone(110, { dur: 0.25, type: 'sine', vol: 0.6, to: 50 }); noise({ dur: 0.15, freq: 900, vol: 0.5, type: 'lowpass' }); },
    bonk: () => { tone(520, { dur: 0.35, type: 'triangle', vol: 0.5, to: 90 }); tone(1040, { dur: 0.12, type: 'sine', vol: 0.3, to: 300 }); noise({ dur: 0.12, freq: 2000, vol: 0.4 }); },
    boing: () => tone(180, { dur: 0.6, type: 'sine', vol: 0.4, to: 700 }),
    step: () => noise({ dur: 0.05, freq: 500, vol: 0.18, type: 'lowpass' }),
    chaching: () => { noise({ dur: 0.08, freq: 5000, vol: 0.25 }); tone(1318, { at: 0.08, dur: 0.3, type: 'triangle', vol: 0.25 }); tone(1760, { at: 0.12, dur: 0.4, type: 'triangle', vol: 0.2 }); },
    pop: () => tone(900, { dur: 0.07, type: 'sine', vol: 0.2, to: 1400 }),
    drumroll: (secs = 2) => { for (let t = 0; t < secs; t += 0.045) noise({ at: t, dur: 0.05, freq: 300 + t * 120, vol: 0.12 + t * 0.06, type: 'lowpass' }); },
    fanfare: () => [523, 659, 784, 1047].forEach((f, i) => { tone(f, { at: i * 0.12, dur: i === 3 ? 0.6 : 0.14, type: 'square', vol: 0.2 }); tone(f / 2, { at: i * 0.12, dur: i === 3 ? 0.6 : 0.14, type: 'triangle', vol: 0.2 }); }),
    sad: () => [392, 370, 349, 294].forEach((f, i) => tone(f, { at: i * 0.32, dur: i === 3 ? 0.9 : 0.3, type: 'triangle', vol: 0.25 })),
    jingle: () => [659, 659, 659, 0, 659, 659, 659, 0, 659, 784, 523, 587, 659].forEach((f, i) => f && tone(f, { at: i * 0.13, dur: 0.12, type: 'triangle', vol: 0.18 })),
    // Classic: tiptoeing in on a plucked bass, then a creak of the gate
    tiptoe: () => { [147, 0, 175, 0, 165, 147, 139, 0, 147, 0, 220, 208].forEach((f, i) => { if (!f) return; tone(f, { at: i * 0.15, dur: 0.16, type: 'triangle', vol: 0.32 }); noise({ at: i * 0.15, dur: 0.03, freq: 900, vol: 0.1, type: 'lowpass' }); }); tone(330, { at: 1.95, dur: 0.5, type: 'sawtooth', vol: 0.05, to: 470 }); },
    chirp: () => { for (let i = 0; i < 3; i++) for (let k = 0; k < 3; k++) tone(4300 + k * 60, { at: i * 0.19 + k * 0.034, dur: 0.028, type: 'sine', vol: 0.035 }); },
    clock: () => { for (let i = 0; i < 12; i++) tone(i % 2 ? 1200 : 900, { at: i * 0.5, dur: 0.06, type: 'sine', vol: 0.12 }); },
  };
  // Background sound for a quiet screen: Sound.ambience('crickets') starts it, ambience(null) stops it
  const LOOPS = { crickets: () => { fx.chirp(); if (Math.random() < 0.4) setTimeout(() => loop && fx.chirp(), 900); } };
  let loop = 0, playing = null;
  function ambience(name) {
    if (name === playing) return;
    clearInterval(loop); loop = 0; playing = name;
    if (LOOPS[name]) loop = setInterval(LOOPS[name], 2300);
  }
  return { unlock, ok, ambience, ...fx };
})();
