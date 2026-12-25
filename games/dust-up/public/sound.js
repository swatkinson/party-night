// All of Dust-Up's sound, made with Web Audio: short effects and a plucky little loop.
window.DU_SOUND = (() => {
  let ac = null, out = null, music = null, timer = null, step = 0, next = 0, tempo = 1, muted = false, noiseBuf;
  const ready = () => ac && ac.state === 'running';
  function unlock() {
    if (!ac) {
      ac = new (window.AudioContext || window.webkitAudioContext)();
      out = ac.createDynamicsCompressor(); out.connect(ac.destination);
      music = ac.createGain(); music.gain.value = 0.3; music.connect(out);
      noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
      const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    return ac.resume();
  }
  function tone(f, f2, len, { type = 'triangle', vol = 0.2, at = 0, to = out } = {}) {
    if (!ready()) return;
    const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t + len);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + len);
    o.connect(g); g.connect(to); o.start(t); o.stop(t + len);
  }
  function noise(len, freq, { vol = 0.25, at = 0, type = 'lowpass', sweep = 1, to = out } = {}) {
    if (!ready()) return;
    const t = ac.currentTime + at, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = noiseBuf; s.loop = true; f.type = type; f.frequency.setValueAtTime(freq, t); f.frequency.exponentialRampToValueAtTime(Math.max(30, freq * sweep), t + len);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + len);
    s.connect(f); f.connect(g); g.connect(to); s.start(t, Math.random() * 0.5); s.stop(t + len);
  }
  const FX = {
    jump: () => tone(260, 520, 0.12, { vol: 0.12 }), hop: () => tone(380, 760, 0.12, { vol: 0.12 }), land: () => noise(0.07, 500, { vol: 0.1 }),
    shoot: () => noise(0.12, 1800, { vol: 0.12, type: 'bandpass', sweep: 0.4 }), blast: () => { noise(0.5, 1400, { vol: 0.6, sweep: 0.06 }); tone(150, 38, 0.4, { type: 'sine', vol: 0.55 }); },
    slam: () => { noise(0.25, 700, { vol: 0.5, sweep: 0.1 }); tone(190, 45, 0.25, { type: 'square', vol: 0.2 }); }, zap: () => { for (let i = 0; i < 6; i++) tone(900 + Math.random() * 1600, 200, 0.06, { type: 'sawtooth', vol: 0.13, at: i * 0.03 }); },
    snip: () => { tone(2400, 3200, 0.05, { type: 'square', vol: 0.07 }); tone(1900, 2900, 0.06, { type: 'square', vol: 0.07, at: 0.06 }); }, boing: () => { tone(140, 620, 0.16, { vol: 0.25 }); tone(620, 300, 0.2, { vol: 0.14, at: 0.14 }); },
    twang: () => tone(720, 150, 0.22, { type: 'sawtooth', vol: 0.1 }), dryer: () => noise(0.6, 1100, { vol: 0.25, type: 'bandpass', sweep: 1.5 }), open: () => noise(0.12, 900, { vol: 0.2, type: 'bandpass', sweep: 3 }),
    block: () => tone(1300, 1900, 0.12, { vol: 0.16 }), bubble: () => tone(300, 900, 0.2, { type: 'sine', vol: 0.2 }), pop: () => tone(900, 200, 0.06, { vol: 0.25 }), puff: () => noise(0.18, 2200, { vol: 0.14, sweep: 0.2 }),
    crumble: () => { for (let i = 0; i < 5; i++) noise(0.1, 900 - i * 120, { vol: 0.28, at: i * 0.05 }); }, stick: () => tone(200, 120, 0.08, { type: 'square', vol: 0.1 }), tie: () => tone(500, 800, 0.14, { vol: 0.12 }), toast: () => tone(1500, 1500, 0.25, { type: 'sine', vol: 0.12 }),
    bump: () => tone(180, 90, 0.08, { vol: 0.2 }), tick: () => tone(1100, 900, 0.03, { vol: 0.05 }),
    walljump: () => { tone(300, 640, 0.12, { vol: 0.14 }); noise(0.05, 900, { vol: 0.14 }); }, fuse: () => { for (let i = 0; i < 5; i++) tone(1200 + i * 160, 1200, 0.05, { type: 'square', vol: 0.09, at: i * 0.1 }); }, swap: () => { tone(400, 1200, 0.12, { type: 'sine', vol: 0.18 }); tone(1200, 400, 0.12, { type: 'sine', vol: 0.18, at: 0.1 }); }, party: () => { noise(0.14, 3200, { vol: 0.4, sweep: 0.3 }); tone(700, 1500, 0.12, { vol: 0.12 }); },
    snap: () => { tone(1800, 300, 0.06, { type: 'square', vol: 0.18 }); noise(0.08, 3000, { vol: 0.4 }); }, fluff: () => noise(0.25, 1600, { vol: 0.3, sweep: 0.3 }), place: () => { tone(170, 90, 0.12, { type: 'square', vol: 0.16 }); noise(0.08, 900, { vol: 0.25 }); }, gulp: () => { noise(0.6, 500, { vol: 0.4, sweep: 6, type: 'bandpass' }); tone(120, 620, 0.5, { type: 'sawtooth', vol: 0.12 }); },
    ko: () => { tone(620, 70, 0.45, { type: 'square', vol: 0.16 }); noise(0.35, 2600, { vol: 0.35, sweep: 0.1 }); }, vacuum: () => { tone(50, 190, 1.8, { type: 'sawtooth', vol: 0.22 }); noise(2, 400, { vol: 0.3, sweep: 4 }); },
    ui: () => tone(520, 660, 0.07, { vol: 0.12 }), pick: () => { tone(520, 520, 0.09, { vol: 0.16 }); tone(780, 780, 0.14, { vol: 0.16, at: 0.08 }); }, no: () => tone(200, 140, 0.16, { type: 'square', vol: 0.1 }),
    count: () => tone(440, 440, 0.12, { type: 'square', vol: 0.1 }), go: () => tone(880, 880, 0.35, { type: 'square', vol: 0.12 }), win: () => [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, f, 0.2, { type: 'square', vol: 0.1, at: i * 0.11 })),
  };
  const last = {};
  // The loop: walking bass, a plucked hook and brushes, in D minor
  const BASS = [38, 0, 45, 38, 41, 0, 45, 0, 36, 0, 43, 36, 34, 0, 41, 33];
  const HOOK = [62, 0, 65, 69, 0, 67, 65, 0, 64, 0, 67, 72, 0, 70, 69, 0, 62, 0, 65, 69, 0, 74, 72, 0, 70, 69, 67, 0, 65, 64, 61, 0];
  const hz = (n) => 440 * 2 ** ((n - 69) / 12);
  function beat() {
    if (!ready() || muted) { next = 0; return; }
    const len = 0.145 / tempo;
    if (next < ac.currentTime) next = ac.currentTime + 0.05;
    while (next < ac.currentTime + 0.25) {
      const at = next - ac.currentTime, b = step % 2 ? 0 : BASS[(step >> 1) % 16], h = step % 128 > 63 || step % 64 > 31 ? HOOK[step % 32] : 0;
      if (b) tone(hz(b), hz(b), len * 1.8, { vol: 0.5, at, to: music });
      if (h) tone(hz(h), hz(h), len * 1.3, { type: 'square', vol: 0.13, at, to: music });
      noise(0.04, 6000, { vol: step % 4 === 2 ? 0.2 : 0.08, at, type: 'highpass', to: music });
      if (step % 8 === 4) noise(0.1, 1800, { vol: 0.3, at, type: 'bandpass', to: music });
      next += len * (step % 2 ? 0.85 : 1.15); step++;
    }
  }
  return {
    unlock, ready,
    play(name) { const f = FX[name]; const now = performance.now(); if (!f || now - (last[name] || 0) < 35) return; last[name] = now; f(); },
    music(on, speed = 1) { tempo = speed; clearInterval(timer); if (on) timer = setInterval(beat, 60); },
    mute() { muted = !muted; return muted; },
  };
})();
