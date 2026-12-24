// Taylor's Highly Specific Music Game — the TV's audio engine. Loads each song's 30-second preview,
// finds the chorus (the loudest stretch, preferring where it suddenly gets loud), and plays it with a
// round's twist: straight, vocals removed, muffled, backwards, slowed + reverb, sped up, or two at once.
window.Tunes = (() => {
  let ac = null;
  let master = null;
  let analyser = null;
  const songs = new Map(); // id -> Promise<{ buf, hook, rev }>
  let playing = []; // { stop() }

  function ctx() {
    if (!ac) {
      ac = new (window.AudioContext || window.webkitAudioContext)();
      master = ac.createGain();
      master.gain.value = 0.9;
      analyser = ac.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.75;
      master.connect(analyser);
      analyser.connect(ac.destination);
    }
    return ac;
  }
  const unlock = () => { ctx(); return ac.resume().then(() => ac.state === 'running'); };
  const isOn = () => !!ac && ac.state === 'running';

  // The chorus finder: RMS in quarter-second frames, then the start that maximises "loud for the next
  // 7 seconds" plus "louder than the 2 seconds before" (a chorus usually kicks in), leaving room to play.
  function findHook(buf, room) {
    const frame = Math.floor(buf.sampleRate / 4);
    const n = Math.floor(buf.length / frame);
    const chans = [...Array(buf.numberOfChannels)].map((_, c) => buf.getChannelData(c));
    const rms = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      let sum = 0;
      for (const d of chans) for (let j = i * frame, e = j + frame; j < e; j += 4) sum += d[j] * d[j];
      rms[i] = Math.sqrt(sum / (frame / 4) / chans.length);
    }
    const peak = Math.max(...rms, 1e-6);
    const avg = (a, b) => { let s = 0; for (let i = Math.max(0, a); i < Math.min(n, b); i++) s += rms[i]; return s / Math.max(1, Math.min(n, b) - Math.max(0, a)) / peak; };
    const last = Math.max(0, n - Math.ceil(room * 4));
    let best = 0;
    let bestScore = -1;
    for (let i = 0; i <= last; i++) {
      // The jump bonus needs a couple of seconds of "before" to compare with, so the very start never gets it
      const jump = i >= 8 ? Math.max(0, avg(i, i + 4) - avg(i - 8, i)) : 0;
      const score = avg(i, i + 28) + 0.6 * jump - 0.002 * i;
      if (score > bestScore) { bestScore = score; best = i; }
    }
    return best / 4;
  }

  function load(id) {
    if (!songs.has(id)) {
      const p = fetch(`audio/${id}`)
        .then((r) => { if (!r.ok) throw new Error('http ' + r.status); return r.arrayBuffer(); })
        .then((ab) => new Promise((res, rej) => ctx().decodeAudioData(ab, res, rej)))
        .then((buf) => ({ buf, hook: findHook(buf, Math.min(16, buf.duration * 0.5)) }));
      p.catch(() => songs.delete(id)); // let a later attempt retry
      songs.set(id, p);
    }
    return songs.get(id);
  }

  function reversed(song) {
    if (song.rev) return song.rev;
    const { buf, hook } = song;
    const start = Math.floor(hook * buf.sampleRate);
    const len = Math.min(buf.length - start, Math.floor(14 * buf.sampleRate));
    const out = ctx().createBuffer(buf.numberOfChannels, len, buf.sampleRate);
    for (let c = 0; c < buf.numberOfChannels; c++) {
      const src = buf.getChannelData(c);
      const dst = out.getChannelData(c);
      for (let i = 0; i < len; i++) dst[i] = src[start + len - 1 - i];
    }
    song.rev = out;
    return out;
  }

  let impulse = null;
  function reverbImpulse() {
    if (impulse) return impulse;
    const len = Math.floor(ac.sampleRate * 3);
    impulse = ac.createBuffer(2, len, ac.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = impulse.getChannelData(c);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6);
    }
    return impulse;
  }

  function stopAll(fade = 0.25) {
    for (const p of playing) p.stop(fade);
    playing = [];
  }

  // Builds the effect chain for one song and returns its input node and output gain
  function chain(fx, buf) {
    const out = ac.createGain();
    out.gain.value = 0;
    out.connect(master);
    let input = out;
    if (fx === 'muffled') {
      const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 380; lp.Q.value = 0.9;
      const bass = ac.createBiquadFilter(); bass.type = 'lowshelf'; bass.frequency.value = 120; bass.gain.value = 6;
      const boost = ac.createGain(); boost.gain.value = 1.6;
      lp.connect(bass); bass.connect(boost); boost.connect(out);
      input = lp;
    } else if (fx === 'novocals') {
      // Vocals sit in the middle of the stereo mix, so left minus right cancels them out.
      // The bass (also in the middle) comes back through a low-pass of left plus right.
      const split = ac.createChannelSplitter(2);
      const l = ac.createGain(); l.gain.value = 1;
      const r = ac.createGain(); r.gain.value = -1;
      const side = ac.createGain(); side.gain.value = 1.3;
      const mid = ac.createGain(); mid.gain.value = 0.5;
      const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 140;
      split.connect(l, 0); split.connect(r, 1); l.connect(side); r.connect(side);
      split.connect(mid, 0); split.connect(mid, 1); mid.connect(lp); lp.connect(out); side.connect(out);
      if (buf.numberOfChannels < 2) {
        // A mono preview can't be split: notch out the vocal range instead
        const notch = ac.createBiquadFilter(); notch.type = 'bandstop'; notch.frequency.value = 1100; notch.Q.value = 0.35;
        notch.connect(out);
        return { input: notch, out };
      }
      input = split;
    } else if (fx === 'slowed') {
      const conv = ac.createConvolver(); conv.buffer = reverbImpulse();
      const wet = ac.createGain(); wet.gain.value = 0.55;
      const dry = ac.createGain(); dry.gain.value = 0.8;
      const pre = ac.createGain();
      pre.connect(dry); pre.connect(conv); conv.connect(wet); dry.connect(out); wet.connect(out);
      input = pre;
    }
    return { input, out };
  }

  // fx: normal | novocals | muffled | reverse | slowed | helium. dur in seconds (null = loop until stopped)
  async function play(ids, fx, { dur = null, volume = 1, fadeIn = 0.04 } = {}) {
    stopAll(0.08);
    const list = await Promise.all(ids.map(load));
    if (!isOn()) return;
    const mine = [];
    const now = ac.currentTime + 0.05;
    list.forEach((song, i) => {
      const src = ac.createBufferSource();
      let offset = song.hook;
      let span = Math.min(15, song.buf.duration - song.hook);
      if (fx === 'reverse') { src.buffer = reversed(song); offset = 0; span = src.buffer.duration; } else src.buffer = song.buf;
      if (fx === 'slowed') src.playbackRate.value = 0.78;
      if (fx === 'helium') { src.playbackRate.value = 1.38; span = Math.min(song.buf.duration - song.hook, 21); }
      const { input, out } = chain(fx, song.buf);
      let node = src;
      if (ids.length > 1) { const pan = ac.createStereoPanner(); pan.pan.value = i ? 0.35 : -0.35; src.connect(pan); node = pan; }
      node.connect(input);
      const vol = volume * (ids.length > 1 ? 0.75 : 1);
      out.gain.setValueAtTime(0, now);
      out.gain.linearRampToValueAtTime(vol, now + fadeIn);
      if (dur == null) { src.loop = true; src.loopStart = offset; src.loopEnd = offset + span; src.start(now, offset); } else {
        src.start(now, offset);
        const end = now + dur;
        out.gain.setValueAtTime(vol, Math.max(now + fadeIn, end - 0.06));
        out.gain.linearRampToValueAtTime(0, end);
        src.stop(end + 0.05);
      }
      const h = {
        stop(fade = 0.25) {
          try {
            const t = ac.currentTime;
            out.gain.cancelScheduledValues(t);
            out.gain.setValueAtTime(out.gain.value, t);
            out.gain.linearRampToValueAtTime(0, t + fade);
            src.stop(t + fade + 0.02);
          } catch { /* already stopped */ }
        },
      };
      mine.push(h);
    });
    playing.push(...mine);
  }

  // Little synth stings for the game show feel
  function sting(kind) {
    if (!isOn()) return;
    const t = ac.currentTime;
    const note = (f, at, len, type = 'triangle', vol = 0.18) => {
      const o = ac.createOscillator(); const g = ac.createGain();
      o.type = type; o.frequency.value = f;
      g.gain.setValueAtTime(0, t + at); g.gain.linearRampToValueAtTime(vol, t + at + 0.01); g.gain.exponentialRampToValueAtTime(0.001, t + at + len);
      o.connect(g); g.connect(master); o.start(t + at); o.stop(t + at + len + 0.05);
    };
    if (kind === 'round') { [392, 523, 659, 784].forEach((f, i) => note(f, i * 0.09, 0.35, 'square', 0.08)); note(1046, 0.38, 0.8, 'triangle', 0.15); }
    if (kind === 'reveal') { note(659, 0, 0.15); note(988, 0.1, 0.5); }
    if (kind === 'lock') note(1318, 0, 0.08, 'sine', 0.1);
    if (kind === 'tick') note(880, 0, 0.05, 'square', 0.05);
    if (kind === 'win') [523, 659, 784, 1046, 784, 1046].forEach((f, i) => note(f, i * 0.12, 0.4, 'triangle', 0.14));
  }

  const levels = new Uint8Array(128);
  function spectrum() { if (analyser) analyser.getByteFrequencyData(levels); return levels; }

  return { unlock, isOn, load, play, stopAll, sting, spectrum };
})();
