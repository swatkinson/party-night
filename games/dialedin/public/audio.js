/* Dialed In — Atomic Lounge sound + music engine.
 * Everything is synthesized at runtime with the Web Audio API: no files, no samples, no libraries.
 * All melodies are original. Exposes window.Sound (see bottom of file for the API). */
(function () {
  'use strict';
  var KEY = 'dialedin:audio';
  var S = { volume: 0.8, music: 0.35, sfx: 0.8, muted: false };
  var ducked = false; // music dips while the TV voice is talking
  try {
    var saved = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (saved && typeof saved === 'object') {
      ['volume', 'music', 'sfx'].forEach(function (k) { if (typeof saved[k] === 'number') S[k] = clamp(saved[k]); });
      if (typeof saved.muted === 'boolean') S.muted = saved.muted;
    }
  } catch (e) { /* storage unavailable */ }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* ignore */ } }
  function clamp(v) { v = +v; return isFinite(v) ? Math.min(1, Math.max(0, v)) : 0; }

  var ctx = null, master, musicBus, sfxBus, noiseBuf, timer = null;
  var players = [], current = null, pending = null;

  // ---------- graph ----------
  function build() {
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain();
    var comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16; comp.knee.value = 10; comp.ratio.value = 4;
    comp.attack.value = 0.006; comp.release.value = 0.25;
    var lim = ctx.createDynamicsCompressor();
    lim.threshold.value = -3; lim.knee.value = 0; lim.ratio.value = 20;
    lim.attack.value = 0.001; lim.release.value = 0.1;
    master.connect(comp); comp.connect(lim); lim.connect(ctx.destination);
    musicBus = ctx.createGain(); sfxBus = ctx.createGain();
    musicBus.connect(master); sfxBus.connect(master);
    // small "lounge room" reverb from a generated impulse
    var len = Math.floor(ctx.sampleRate * 1.7), ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (var c = 0; c < 2; c++) {
      var d = ir.getChannelData(c);
      for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2);
    }
    var conv = ctx.createConvolver(); conv.buffer = ir;
    var wet = ctx.createGain(); wet.gain.value = 0.5;
    conv.connect(wet); wet.connect(master);
    send(musicBus, conv, 0.22); send(sfxBus, conv, 0.14);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    var nd = noiseBuf.getChannelData(0);
    for (var j = 0; j < nd.length; j++) nd[j] = Math.random() * 2 - 1;
    applyLevels(true);
    return true;
  }
  function send(from, to, amt) { var g = ctx.createGain(); g.gain.value = amt; from.connect(g); g.connect(to); }
  function applyLevels(instant) {
    if (!ctx) return;
    var t = ctx.currentTime, tc = instant ? 0.001 : 0.04;
    master.gain.setTargetAtTime(S.muted ? 0 : S.volume, t, tc);
    musicBus.gain.setTargetAtTime(ducked ? S.music * 0.3 : S.music, t, instant ? tc : ducked ? 0.08 : 0.3);
    sfxBus.gain.setTargetAtTime(S.sfx, t, tc);
  }

  // ---------- primitives ----------
  function mtof(m) { return 440 * Math.pow(2, (m - 69) / 12); }
  // exponential attack -> optional hold -> exponential release; returns end time
  function env(p, t, a, peak, hold, rel) {
    peak = Math.max(peak, 0.0002);
    p.setValueAtTime(0.0001, t);
    p.exponentialRampToValueAtTime(peak, t + a);
    if (hold) p.setValueAtTime(peak, t + a + hold);
    p.exponentialRampToValueAtTime(0.0001, t + a + hold + rel);
    return t + a + hold + rel;
  }
  // o: {type,f,f2,glide,a,v,hold,d,lp,lp2,q,det,vib:[rate,depth]}
  function tone(out, t, o) {
    var n = ctx.createOscillator(), g = ctx.createGain(), head = n, a = o.a || 0.005, h = o.hold || 0, d = o.d || 0.2;
    n.type = o.type || 'sine';
    n.frequency.setValueAtTime(o.f, t);
    if (o.f2) n.frequency.exponentialRampToValueAtTime(o.f2, t + (o.glide || a + h + d));
    if (o.det) n.detune.value = o.det;
    if (o.lp) {
      var fl = ctx.createBiquadFilter(); fl.type = 'lowpass'; fl.Q.value = o.q || 0.7;
      fl.frequency.setValueAtTime(o.lp, t);
      if (o.lp2) fl.frequency.exponentialRampToValueAtTime(o.lp2, t + a + h + d);
      n.connect(fl); head = fl;
    }
    head.connect(g); g.connect(out);
    var end = env(g.gain, t, a, o.v || 0.2, h, d);
    if (o.vib) {
      var l = ctx.createOscillator(), lg = ctx.createGain();
      l.frequency.value = o.vib[0]; lg.gain.value = o.vib[1];
      l.connect(lg); lg.connect(n.frequency); l.start(t); l.stop(end + 0.05);
    }
    n.start(t); n.stop(end + 0.05);
    return end;
  }
  // filtered noise burst. o: {type,f,f2,glide,f3,q,a,v,hold,d}
  function noise(out, t, o) {
    var s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain();
    var a = o.a || 0.002, h = o.hold || 0, d = o.d || 0.1;
    s.buffer = noiseBuf; s.loop = true;
    fl.type = o.type || 'bandpass';
    fl.Q.value = o.q || (fl.type === 'bandpass' ? 1 : 0.7);
    fl.frequency.setValueAtTime(o.f || 2000, t);
    if (o.f2) fl.frequency.exponentialRampToValueAtTime(o.f2, t + (o.glide || a + h + d));
    if (o.f3) fl.frequency.exponentialRampToValueAtTime(o.f3, t + a + h + d);
    s.connect(fl); fl.connect(g); g.connect(out);
    var end = env(g.gain, t, a, o.v || 0.2, h, d);
    s.start(t, Math.random() * 1.8); s.stop(end + 0.05);
    return end;
  }

  // ---------- instrument voices (shared by SFX and music) ----------
  // Vibraphone: sine bar + its characteristic 4x partial that dies quickly.
  function vibe(out, t, m, dur, v) {
    var f = mtof(m);
    tone(out, t, { f: f, a: 0.003, v: v, d: dur });
    tone(out, t, { f: f * 4, a: 0.002, v: v * 0.16, d: Math.min(dur, 0.35) });
    tone(out, t, { f: f * 9.9, a: 0.001, v: v * 0.04, d: 0.05 }); // mallet strike
  }
  // Celesta / bell: inharmonic partials.
  function bell(out, t, m, dur, v) {
    var f = mtof(m);
    tone(out, t, { f: f, a: 0.002, v: v, d: dur });
    tone(out, t, { f: f * 2.76, a: 0.002, v: v * 0.35, d: dur * 0.45 });
    tone(out, t, { f: f * 5.4, a: 0.001, v: v * 0.12, d: dur * 0.2 });
  }
  // Warm upright-ish bass: plucked triangle+sine through a closing lowpass.
  function bass(out, t, m, dur, v) {
    var f = mtof(m);
    tone(out, t, { type: 'triangle', f: f, a: 0.008, v: v * 0.7, d: dur, lp: 1100, lp2: 320 });
    tone(out, t, { f: f, a: 0.01, v: v * 0.6, d: dur * 1.1 });
    noise(out, t, { type: 'lowpass', f: 900, d: 0.03, v: v * 0.12 }); // finger thump
  }
  // Muted lounge horn: two detuned saws through a swelling lowpass.
  function horn(out, t, m, hold, v) {
    var fl = ctx.createBiquadFilter(); fl.type = 'lowpass'; fl.Q.value = 1.4;
    fl.frequency.setValueAtTime(350, t);
    fl.frequency.exponentialRampToValueAtTime(2300, t + 0.06);
    fl.frequency.exponentialRampToValueAtTime(1000, t + 0.25 + hold);
    fl.connect(out);
    tone(fl, t, { type: 'sawtooth', f: mtof(m), det: -7, a: 0.03, v: v / 2, hold: hold, d: 0.18 });
    tone(fl, t, { type: 'sawtooth', f: mtof(m), det: 7, a: 0.03, v: v / 2, hold: hold, d: 0.18 });
  }
  function kick(out, t, v) { tone(out, t, { f: 105, f2: 44, glide: 0.09, a: 0.003, v: v, d: 0.3 }); }
  function snare(out, t, v) { // brushed tap
    noise(out, t, { f: 1900, q: 0.8, a: 0.003, v: v, d: 0.13 });
    tone(out, t, { type: 'triangle', f: 195, a: 0.002, v: v * 0.3, d: 0.06 });
  }
  function hat(out, t, v, d) { noise(out, t, { type: 'highpass', f: 7000, a: 0.002, v: v, d: d || 0.16 }); }
  function brush(out, t, v, d) { noise(out, t, { f: 2600, q: 0.6, a: 0.05, v: v, d: d || 0.22 }); }
  function cymbal(out, t, v, d, a) {
    noise(out, t, { type: 'highpass', f: 5500, a: a || 0.003, v: v, d: d });
    noise(out, t, { f: 9000, q: 2, a: a || 0.003, v: v * 0.5, d: d * 0.7 });
  }
  function wood(out, t, v, f) {
    f = f || 1000;
    tone(out, t, { f: f, a: 0.001, v: v, d: 0.07 });
    tone(out, t, { f: f * 2.3, a: 0.001, v: v * 0.25, d: 0.03 });
    noise(out, t, { f: f * 1.6, q: 4, v: v * 0.3, d: 0.025 });
  }
  function arp(out, t, notes, gap, dur, v, inst) {
    notes.forEach(function (m, i) { (inst || vibe)(out, t + i * gap, m, dur, v); });
  }
  function chord(out, t, notes, hold, v) { notes.forEach(function (m) { horn(out, t, m, hold, v); }); }

  // ---------- SFX ----------
  var SFX = {
    click: function (o, t) {
      tone(o, t, { type: 'triangle', f: 1700, f2: 1100, a: 0.002, v: 0.16, d: 0.04 });
      noise(o, t, { f: 4200, q: 2, v: 0.05, d: 0.02 });
    },
    join: function (o, t) { vibe(o, t, 79, 0.9, 0.26); vibe(o, t + 0.11, 84, 1.3, 0.28); },
    leave: function (o, t) { vibe(o, t, 81, 0.6, 0.2); vibe(o, t + 0.13, 74, 1.0, 0.2); },
    lock: function (o, t) {
      wood(o, t, 0.4, 950);
      tone(o, t, { f: 170, f2: 85, glide: 0.1, a: 0.002, v: 0.3, d: 0.12 });
      vibe(o, t + 0.06, 88, 1.1, 0.22); vibe(o, t + 0.06, 81, 1.1, 0.1);
    },
    unlock: function (o, t) {
      noise(o, t, { f: 1200, f2: 4500, a: 0.12, v: 0.08, d: 0.04 });
      vibe(o, t + 0.09, 84, 0.5, 0.16); vibe(o, t + 0.17, 77, 0.6, 0.14);
      wood(o, t + 0.17, 0.25, 720);
    },
    tick: function (o, t, op) {
      var p = op.pitch || 1;
      tone(o, t, { f: 2500 * p, a: 0.001, v: 0.1, d: 0.025 });
      noise(o, t, { type: 'highpass', f: 6000, v: 0.05, d: 0.015 });
    },
    whoosh: function (o, t) { noise(o, t, { f: 250, f2: 3600, glide: 0.42, f3: 600, q: 1.4, a: 0.32, v: 0.3, d: 0.48 }); },
    drumroll: function (o, t) {
      for (var x = 0; x < 1.6;) {
        var p = x / 1.6;
        snare(o, t + x, 0.04 + 0.26 * p * p);
        x += 0.075 - 0.04 * p + Math.random() * 0.008;
      }
      brush(o, t, 0.1, 0.12); noise(o, t, { f: 3000, q: 0.5, a: 1.45, v: 0.09, d: 0.15 });
    },
    reveal: function (o, t) {
      arp(o, t, [72, 76, 79, 83, 86, 91], 0.05, 1.2, 0.2);
      bell(o, t + 0.3, 96, 1.1, 0.07); cymbal(o, t, 0.03, 0.8);
    },
    points: function (o, t, op) {
      var p = op.pitch || 1, k = 12 * Math.log2(p);
      tone(o, t, { f: 880 * p, f2: 1760 * p, glide: 0.05, a: 0.002, v: 0.16, d: 0.12 });
      bell(o, t + 0.04, 93 + k, 0.45, 0.1);
    },
    bullseye: function (o, t) {
      arp(o, t, [72, 76, 79, 84, 88, 91], 0.065, 1.1, 0.2);
      bass(o, t, 36, 0.8, 0.3);
      for (var i = 0; i < 8; i++) bell(o, t + 0.42 + i * 0.06, 96 + [0, 4, 7, 12][i % 4], 0.6, 0.05);
      noise(o, t + 0.35, { type: 'highpass', f: 8000, a: 0.3, v: 0.04, d: 0.8 });
    },
    mindmeld: function (o, t) {
      kick(o, t, 0.4);
      [0, 0.12, 0.24].forEach(function (x) { chord(o, t + x, [67, 71, 74], 0.04, 0.07); });
      kick(o, t + 0.42, 0.5); bass(o, t + 0.42, 36, 1.5, 0.4);
      chord(o, t + 0.42, [64, 67, 72, 76, 79], 1.0, 0.07);
      cymbal(o, t + 0.42, 0.08, 1.5);
      arp(o, t + 0.5, [72, 76, 79, 84, 88, 91, 96], 0.07, 1.2, 0.16);
      for (var i = 0; i < 6; i++) bell(o, t + 1.1 + i * 0.09, [100, 103, 98, 103, 105, 108][i], 0.7, 0.04);
    },
    miss: function (o, t) {
      var w = { type: 'sawtooth', a: 0.03, hold: 0.12, d: 0.12, v: 0.09, lp: 1400, lp2: 450 };
      tone(o, t, Object.assign({ f: mtof(62) }, w));
      tone(o, t + 0.3, Object.assign({ f: mtof(61) }, w));
      tone(o, t + 0.6, Object.assign({}, w, { f: mtof(60), f2: mtof(57), glide: 0.7, hold: 0.5, d: 0.25, lp: 1300, lp2: 330, vib: [6, 7] }));
    },
    wheelTick: function (o, t, op) {
      tone(o, t, { type: 'triangle', f: (2200 + Math.random() * 300) * (op.pitch || 1), a: 0.001, v: 0.1, d: 0.018 });
      noise(o, t, { f: 3500, q: 3, v: 0.06, d: 0.01 });
    },
    wheelLand: function (o, t) {
      bell(o, t, 84, 1.4, 0.22); vibe(o, t, 72, 1.2, 0.14);
      vibe(o, t + 0.12, 88, 0.8, 0.16); vibe(o, t + 0.2, 91, 1.0, 0.16);
    },
    twist: function (o, t) {
      tone(o, t, { type: 'triangle', f: 392, f2: 466, glide: 0.08, a: 0.01, v: 0.18, d: 0.16 });
      tone(o, t + 0.2, { type: 'triangle', f: 330, f2: 262, glide: 0.2, a: 0.01, v: 0.18, d: 0.3 });
      tone(o, t + 0.52, { f: 170, f2: 420, glide: 0.08, a: 0.005, v: 0.14, d: 0.4, vib: [13, 28] });
    },
    powerup: function (o, t) {
      [72, 74, 76, 79, 81, 84, 86, 88, 91, 93, 96].forEach(function (m, i) { bell(o, t + i * 0.045, m, 0.5, 0.04 + i * 0.006); });
      noise(o, t, { f: 900, f2: 8000, q: 2, a: 0.5, v: 0.05, d: 0.25 });
    },
    steal: function (o, t) {
      noise(o, t, { f: 5000, f2: 800, glide: 0.18, q: 1.5, a: 0.03, v: 0.22, d: 0.17 });
      tone(o, t + 0.18, { type: 'triangle', f: 150, f2: 62, glide: 0.35, a: 0.01, v: 0.32, d: 0.42, lp: 500 });
    },
    erase: function (o, t) {
      for (var i = 0; i < 4; i++) {
        tone(o, t + i * 0.11, { f: 900 + Math.random() * 500, f2: 1300 + Math.random() * 500, glide: 0.08, a: 0.01, v: 0.07, d: 0.09, vib: [25, 60] });
      }
      noise(o, t, { f: 1800, q: 3, a: 0.02, v: 0.05, d: 0.42 });
    },
    double: function (o, t) {
      tone(o, t, { f: 330, f2: 660, glide: 0.09, a: 0.004, v: 0.2, d: 0.12 });
      tone(o, t + 0.13, { f: 495, f2: 990, glide: 0.09, a: 0.004, v: 0.2, d: 0.14 });
    },
    peek: function (o, t) {
      arp(o, t, [93, 98, 100], 0.07, 0.6, 0.05, bell);
      noise(o, t, { type: 'highpass', f: 7000, a: 0.2, v: 0.025, d: 0.4 });
    },
    roundIntro: function (o, t) {
      kick(o, t, 0.5); bass(o, t, 37, 0.25, 0.35); chord(o, t, [61, 65, 68, 72], 0.08, 0.06);
      kick(o, t + 0.28, 0.45); bass(o, t + 0.28, 39, 0.25, 0.35); chord(o, t + 0.28, [63, 67, 70, 74], 0.08, 0.06);
      cymbal(o, t + 0.1, 0.07, 0.5, 0.45);
      kick(o, t + 0.56, 0.6); bass(o, t + 0.56, 41, 1.4, 0.45);
      chord(o, t + 0.56, [65, 69, 74, 79, 81], 1.0, 0.065);
      cymbal(o, t + 0.56, 0.1, 1.6);
      arp(o, t + 0.6, [77, 81, 86, 89, 93], 0.06, 1.3, 0.16);
    },
    countdown: function (o, t) { wood(o, t, 0.35, 1300); tone(o, t, { f: 650, a: 0.002, v: 0.08, d: 0.1 }); },
    timeUp: function (o, t) {
      [196, 198.5].forEach(function (f) { tone(o, t, { type: 'square', f: f, a: 0.02, hold: 0.42, d: 0.2, v: 0.07, lp: 900 }); });
      vibe(o, t + 0.05, 67, 0.9, 0.12);
    },
    fanfare: function (o, t) {
      [[67, 0, 0.08], [72, 0.16, 0.08], [76, 0.32, 0.08], [79, 0.48, 0.3], [77, 0.9, 0.08], [76, 1.06, 0.08], [74, 1.22, 0.12]]
        .forEach(function (n) { horn(o, t + n[1], n[0], n[2], 0.11); horn(o, t + n[1], n[0] - 12, n[2], 0.05); });
      bass(o, t, 36, 0.4, 0.3); bass(o, t + 0.48, 43, 0.4, 0.3); bass(o, t + 0.9, 41, 0.5, 0.3);
      for (var x = 1.1; x < 1.46; x += 0.06) snare(o, t + x, 0.1 + (x - 1.1) * 0.5);
      kick(o, t + 1.5, 0.6); bass(o, t + 1.5, 36, 1.4, 0.45);
      chord(o, t + 1.5, [60, 64, 69, 74, 79], 1.1, 0.06);
      cymbal(o, t + 1.5, 0.11, 1.5);
      for (var i = 0; i < 14; i++) vibe(o, t + 1.55 + i * 0.085, [84, 88, 91][i % 3], 0.5, 0.06 + 0.06 * Math.sin(i / 4));
      bell(o, t + 2.7, 96, 0.9, 0.06);
    },
    newCard: function (o, t) {
      noise(o, t, { f: 2500, q: 1.5, v: 0.22, d: 0.05 });
      noise(o, t + 0.06, { f: 3300, q: 1.5, v: 0.15, d: 0.04 });
    },
    submit: function (o, t) {
      noise(o, t, { type: 'lowpass', f: 400, v: 0.4, d: 0.12 });
      tone(o, t, { f: 140, f2: 55, glide: 0.1, a: 0.002, v: 0.35, d: 0.15 });
      noise(o, t + 0.01, { type: 'highpass', f: 3000, a: 0.01, v: 0.04, d: 0.08 });
    },
    error: function (o, t) {
      tone(o, t, { type: 'triangle', f: 280, f2: 180, glide: 0.12, a: 0.004, v: 0.22, d: 0.2, lp: 1200 });
      tone(o, t + 0.13, { type: 'triangle', f: 220, f2: 150, glide: 0.15, a: 0.004, v: 0.18, d: 0.25, lp: 1000 });
    }
  };

  // ---------- music: theory helpers ----------
  var PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  var Q = {
    maj7: [0, 4, 7, 11], m7: [0, 3, 7, 10], '7': [0, 4, 7, 10], '7b9': [0, 4, 7, 10, 13], m6: [0, 3, 7, 9],
    '6': [0, 4, 7, 9], m7b5: [0, 3, 6, 10], dim7: [0, 3, 6, 9], '': [0, 4, 7], m: [0, 3, 7]
  };
  var ADD9 = { maj7: 1, m7: 1, '7': 1, '6': 1, m6: 1 };
  function acc(s) { return s === '#' ? 1 : s === 'b' ? -1 : 0; }
  function noteNum(s) {
    var r = /^([A-G])([b#]?)(\d)$/.exec(s);
    return r ? (+r[3] + 1) * 12 + PC[r[1]] + acc(r[2]) : null;
  }
  function parseChord(s) {
    var r = /^([A-G])([b#]?)(.*)$/.exec(s), root = (PC[r[1]] + acc(r[2]) + 12) % 12, iv = Q[r[3]] || Q[''];
    var tones = iv.length === 3 ? iv.slice() : iv.slice(1);
    if (ADD9[r[3]]) tones.push(14);
    return { root: root, iv: iv, pcs: tones.map(function (x) { return (root + x) % 12; }) };
  }
  // closest close-position voicing (MIDI 52..76) to the previous one = smooth voice leading
  function voice(pcs, prev) {
    var s = pcs.slice().sort(function (a, b) { return a - b; }), best = null, bc = 1e9;
    for (var r = 0; r < s.length; r++) {
      var rot = s.slice(r).concat(s.slice(0, r));
      for (var o = 4; o <= 6; o++) {
        var v = [], last = -1;
        rot.forEach(function (pc) { var m = o * 12 + pc; while (m <= last) m += 12; v.push(m); last = m; });
        if (v[0] < 52 || v[v.length - 1] > 76) continue;
        var c = prev ? v.reduce(function (a, m, i) { return a + Math.abs(m - (prev[i] != null ? prev[i] : m)); }, 0) : Math.abs(v[0] - 60);
        if (c < bc) { bc = c; best = v; }
      }
    }
    return best || s.map(function (pc) { return 60 + pc; });
  }
  function placeRoot(pc) { return 31 + (((pc - 31) % 12) + 12) % 12; } // G1..F#2

  function compile(d) {
    if (d.ch) return d;
    d.ch = d.chords.split('|').map(function (bar) { return bar.trim().split(/\s+/).map(parseChord); });
    d.nb = d.ch.length; d.beat = 60 / d.bpm;
    var flat = [], prev = null;
    d.ch.forEach(function (arr) { flat.push.apply(flat, arr); });
    for (var pass = 0; pass < 2; pass++) flat.forEach(function (c) { c.v = voice(c.pcs, prev); prev = c.v; }); // 2 passes: loop-aware
    var tk = d.mel.join(' ').trim().split(/\s+/);
    if (tk.length !== d.nb * 8 && window.console) console.warn('[Sound] melody length mismatch', tk.length, d.nb * 8);
    d.melEv = tk.map(function (x, i) {
      var m = noteNum(x), len = 1;
      if (m == null) return null;
      while (tk[i + len] === '-') len++;
      return { m: m, len: len };
    });
    // bass line: one entry per beat
    var segs = [], line = [];
    d.ch.forEach(function (arr, bi) { arr.forEach(function (c) { segs.push({ c: c, n: arr.length > 1 ? 2 : 4, bi: bi }); }); });
    segs.forEach(function (sg, i) {
      var r = placeRoot(sg.c.root), nr = placeRoot(segs[(i + 1) % segs.length].c.root), iv = sg.c.iv, ns;
      if (d.bass === 'two') ns = sg.n === 4 ? [r, null, r + iv[2], null] : [r, null];
      else {
        var mid = sg.n === 4 ? (sg.bi % 2 ? [iv[2], iv[3] || 12] : [iv[1], iv[2]]).map(function (x) { return r + x; }) : [];
        var pn = mid.length ? mid[mid.length - 1] : r;
        ns = [r].concat(mid, [Math.abs(nr - 1 - pn) <= Math.abs(nr + 1 - pn) ? nr - 1 : nr + 1]); // chromatic approach
      }
      ns.forEach(function (m) { line.push(m == null ? null : { m: m, len: d.bass === 'two' ? 2 : 1 }); });
    });
    d.bassLine = line;
    return d;
  }

  // ---------- tracks (original compositions) ----------
  // mel: one token per swung 8th; "-" holds the previous note, "." rests. drums: 8 chars per bar, digit = velocity.
  var TRACKS = {
    lobby: {
      bpm: 112, swing: 0.64, level: 0.85, bass: 'walk', bassV: 0.38, melV: 0.19, comp: '4....3..', compV: 0.065, compDur: 0.9,
      drums: { h: '3.423.42', f: '..5...5.', b: '3...3...', k: '2...2...' },
      chords: 'Fmaj7|Dm7|Gm7|C7|Am7 D7|Gm7 C7|Fmaj7|Gm7 C7|Cm7 F7|Bbmaj7|Bbm7 Eb7|Am7 D7|Gm7|C7|Fmaj7 D7|Gm7 C7',
      mel: ['. C6 A5 E6 - - C6 -', 'D6 - A5 . F5 G5 A5 C6', 'Bb5 - - D6 - F6 - D6', 'E6 - Bb5 - G5 - . .',
        'C6 E6 - C6 F#6 - D6 C6', 'Bb5 - G5 D6 E6 - Bb5 G5', 'A5 - - - . G5 A5 C6', 'D6 - Bb5 - G5 - E5 -',
        'Eb6 - G5 Bb5 A5 - C6 Eb6', 'D6 - - - F6 D6 A5 -', 'Db6 - F5 Ab5 G5 - Bb5 Db6', 'C6 - - E6 F#6 - A5 C6',
        'Bb5 - D6 F6 - D6 Bb5 A5', 'G5 - E5 G5 Bb5 - C6 Db6', 'C6 - A5 - F#5 A5 C6 Eb6', 'D6 - - Bb5 E6 - - .']
    },
    guessing: {
      bpm: 92, swing: 0.6, level: 0.55, bass: 'two', bassV: 0.26, inst: 'bell', melV: 0.07, comp: '3.......', compV: 0.045, compDur: 2.6,
      drums: { f: '..4...4.', b: '2...2...' },
      chords: 'Dm7|Bbmaj7|Em7b5|A7b9|Dm7|Gm7|Em7b5 A7|Dm6',
      mel: ['A5 - - - . . . .', '. . D6 - C6 - A5 -', 'Bb5 - - - G5 - - .', '. . C#6 - - - E6 -',
        'F6 - - - . . . .', '. . D6 - Bb5 - G5 -', 'Bb5 - G5 - E5 - C#5 -', 'D5 - - - - - . .']
    },
    finale: {
      bpm: 128, swing: 0.6, level: 0.9, bass: 'walk', bassV: 0.4, melV: 0.21, comp: '5..4..3.', compV: 0.06, compDur: 0.5,
      drums: { h: '5.646.64', f: '..6...6.', k: '3.3.3.3.', s: '...2...3' }, drumBars: { 7: { s: '..3.5.79' } },
      chords: 'Bbmaj7 G7|Cm7 F7|Dm7 G7|Cm7 F7|Bb7|Ebmaj7 Edim7|Bbmaj7 G7|Cm7 F7',
      mel: ['D6 F6 - D6 B5 - D6 -', 'Eb6 - C6 G5 A5 C6 Eb6 -', 'F6 - D6 A5 B5 D6 F6 -', 'Eb6 D6 C6 Bb5 A5 - F5 -',
        'Ab5 - Bb5 D6 F6 - Ab5 -', 'G5 - Bb5 Eb6 E6 - G5 Bb5', 'D6 - F6 D6 B5 - G5 -', 'C6 Eb6 - G6 F6 - . .']
    },
    results: {
      bpm: 100, swing: 0.56, level: 0.9, bass: 'two', bassV: 0.36, melV: 0.2, melDouble: true, comp: 'arp', compV: 0.045,
      drums: { h: '3.2.3.2.', f: '..4...4.', k: '5...3...', b: '3...3...' }, drumBars: { 0: { c: '5.......' } },
      chords: 'Cmaj7|Em7 A7|Dm7|G7|Cmaj7 C7|Fmaj7 Fm6|Em7 A7|Dm7 G7',
      mel: ['G5 - C6 - E6 - - D6', 'B5 - - G5 C#6 - E6 -', 'F6 - - - E6 D6 C6 A5', 'B5 - - D6 G5 - - .',
        'E6 - G6 - Bb5 - - G5', 'A5 - C6 F6 Ab5 - D6 -', 'G5 - B5 E6 C#6 - - A5', 'F5 - A5 D6 B5 - G5 -']
    }
  };
  var DRUM = {
    h: function (o, t, v) { hat(o, t, v * 0.1, 0.2); },
    f: function (o, t, v) { hat(o, t, v * 0.07, 0.04); },
    b: function (o, t, v) { brush(o, t, v * 0.07); },
    s: function (o, t, v) { snare(o, t, v * 0.2); },
    k: function (o, t, v) { kick(o, t, v * 0.45); },
    c: function (o, t, v) { cymbal(o, t, v * 0.08, 2, 0.4); }
  };

  // ---------- lookahead scheduler ----------
  function beatTick(p) {
    var d = p.d, B = d.beat, bar = Math.floor(p.beat / 4) % d.nb, bb = p.beat % 4, t = p.time;
    var arr = d.ch[bar], ch = arr.length > 1 && bb >= 2 ? arr[1] : arr[0];
    var bn = d.bassLine[bar * 4 + bb];
    if (bn) bass(p.out, t, bn.m, bn.len * B * 0.95, d.bassV);
    var pat = d.drumBars && d.drumBars[bar] ? Object.assign({}, d.drums, d.drumBars[bar]) : d.drums;
    for (var h = 0; h < 2; h++) {
      var s = bb * 2 + h, ts = t + (h ? d.swing * B : 0), ev = d.melEv[bar * 8 + s];
      if (ev) {
        var md = Math.max(0.6, ev.len * B * 0.7);
        (d.inst === 'bell' ? bell : vibe)(p.vib, ts, ev.m, md, d.melV);
        if (d.melDouble && ev.len >= 2) bell(p.vib, ts, ev.m + 12, md, d.melV * 0.18);
      }
      for (var k in pat) {
        var c = pat[k].charAt(s);
        if (c && c !== '.') DRUM[k](p.out, ts, +c / 9);
      }
      if (d.comp === 'arp') {
        var seq = ch.v.concat(ch.v.slice(1, -1).reverse());
        vibe(p.vib, ts, seq[(bar * 8 + s) % seq.length], 1.0, d.compV);
      } else {
        var cv = d.comp.charAt(s);
        if (cv !== '.') ch.v.forEach(function (m) { vibe(p.vib, ts, m, d.compDur, d.compV * (+cv / 9) * 2); });
      }
    }
    p.beat++; p.time += B;
  }
  function tick() {
    if (!ctx) return;
    var now = ctx.currentTime, ahead = document.hidden ? 1.5 : 0.12;
    players = players.filter(function (p) {
      if (p.stopAt && now > p.stopAt) { setTimeout(function () { try { p.out.disconnect(); } catch (e) { } }, 500); return false; }
      if (p.time < now - 0.25) p.time = now + 0.05; // fell behind (throttled tab): resync, keep the beat count
      while (p.time < now + ahead && (!p.stopAt || p.time < p.stopAt)) beatTick(p);
      return true;
    });
  }
  function startTrack(name) {
    var t = ctx.currentTime;
    if (current) {
      var g = current.out.gain;
      g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(0, t + 1);
      current.stopAt = t + 1.05; current = null;
    }
    if (!name || !TRACKS[name]) return;
    var d = compile(TRACKS[name]), out = ctx.createGain(), vib = ctx.createGain();
    out.gain.setValueAtTime(0, t); out.gain.linearRampToValueAtTime(d.level, t + 1);
    out.connect(musicBus); vib.connect(out);
    var lfo = ctx.createOscillator(), depth = ctx.createGain(); // vibraphone motor tremolo
    lfo.frequency.value = 5.2; depth.gain.value = 0.22; lfo.connect(depth); depth.connect(vib.gain); lfo.start(t);
    current = { name: name, d: d, out: out, vib: vib, beat: 0, time: t + 0.06, stopAt: 0 };
    players.push(current);
    tick();
  }

  // ---------- public API ----------
  var Sound = {
    unlock: function () {
      try {
        if (!ctx && !build()) return;
        if (ctx.state === 'suspended') ctx.resume();
        if (!timer) timer = setInterval(tick, 25);
        if (pending !== undefined && pending !== null && !current) { var n = pending; pending = null; startTrack(n); }
      } catch (e) { /* never throw from a gesture handler */ }
    },
    play: function (name, opts) {
      try {
        if (!ctx || ctx.state === 'closed' || S.muted || !SFX[name]) return;
        opts = opts || {};
        var out = sfxBus;
        if (typeof opts.volume === 'number') { out = ctx.createGain(); out.gain.value = clamp(opts.volume); out.connect(sfxBus); }
        SFX[name](out, ctx.currentTime + 0.005, opts);
      } catch (e) { /* ignore */ }
    },
    music: function (track) {
      try {
        track = track || null;
        if (!ctx) { pending = track; return; }
        if ((current ? current.name : null) === track) return;
        startTrack(track);
      } catch (e) { /* ignore */ }
    },
    setVolume: function (v) { S.volume = clamp(v); save(); applyLevels(); },
    setMusicVolume: function (v) { S.music = clamp(v); save(); applyLevels(); },
    setSfxVolume: function (v) { S.sfx = clamp(v); save(); applyLevels(); },
    setMuted: function (m) { S.muted = !!m; save(); applyLevels(); },
    duck: function (on) { if (ducked !== !!on) { ducked = !!on; applyLevels(); } },
    get muted() { return S.muted; },
    get unlocked() { return !!ctx && ctx.state === 'running'; },
    get levels() { return { volume: S.volume, music: S.music, sfx: S.sfx, muted: S.muted }; },
    sfxNames: Object.keys(SFX),
    trackNames: Object.keys(TRACKS)
  };
  window.Sound = Sound;
})();
