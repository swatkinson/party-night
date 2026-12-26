// Dust-Up's songs, as data: no sound in here, just which notes to play (sound.js plays them). Original, and
// all built on one tune, the "0 2 4 3 2" hook, which sneaks, brawls and marches depending on the screen.
//
//   SONGS   sections of bars. `chords` has one scale degree per bar; `lead` has one string per bar of 8 or 16
//           tokens: a number is a scale degree (0 is home, 7 an octave up, -1 one step below), "-" holds the
//           note before it and "." is a rest. `form` is the order the sections play in, then it loops
//   MOODS   how each level bends a song: key, scale, tempo, instruments (names from VOICES in sound.js), groove
//   bar(song, mood, n, heat)   everything in the n-th bar, as [{ at, i, n, l, v }]: when (in 16ths), instrument,
//           MIDI note, length (16ths), volume. heat adds layers: 1 when two bunnies are left, 2 when the vacuum climbs
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.DU_MUSIC = factory();
})(typeof self !== 'undefined' ? self : this, () => {
  const MODES = {
    major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10], dorian: [0, 2, 3, 5, 7, 9, 10], harmonic: [0, 2, 3, 5, 7, 8, 11],
    mixolydian: [0, 2, 4, 5, 7, 9, 10], lydian: [0, 2, 4, 6, 7, 9, 11],
  };
  const MOODS = {
    home: { root: 53, mode: 'mixolydian', tempo: 1, groove: 'shuffle', lead: 'whistle', comp: 'keys', bass: 'pizz', perc: 'shaker', swing: 0.3 },
    bookshelf: { root: 50, mode: 'dorian', tempo: 1, groove: 'drive', lead: 'square', comp: 'clav', bass: 'synth', perc: 'wood', fight: 'scrap' },
    laundry: { root: 55, mode: 'mixolydian', tempo: 0.95, groove: 'shuffle', lead: 'whistle', comp: 'uke', bass: 'pizz', perc: 'shaker', swing: 0.28, fight: 'tumble' },
    kitchen: { root: 57, mode: 'minor', tempo: 1.02, groove: 'latin', lead: 'marimba', comp: 'uke', bass: 'synth', perc: 'ping', fight: 'scrap' },
    toybox: { root: 48, mode: 'major', tempo: 1.05, groove: 'march', lead: 'toy', comp: 'uke', bass: 'tuba', perc: 'wood', fight: 'tumble' },
    bath: { root: 52, mode: 'lydian', tempo: 0.88, groove: 'half', lead: 'vibes', comp: 'keys', bass: 'dub', perc: 'drip', fight: 'tumble' },
    clock: { root: 48, mode: 'harmonic', tempo: 1, groove: 'march', lead: 'harpsi', comp: 'harpsi', bass: 'tuba', perc: 'tick', fight: 'scrap' },
    attic: { root: 54, mode: 'harmonic', tempo: 0.93, groove: 'drive', lead: 'spooky', comp: 'organ', bass: 'synth', perc: 'wood', fight: 'scrap' },
    couch: { root: 52, mode: 'dorian', tempo: 0.92, groove: 'latin', lead: 'brass', comp: 'clav', bass: 'dub', perc: 'shaker', fight: 'scrap' },
    party: { root: 53, mode: 'major', tempo: 1, groove: 'march', lead: 'brass', comp: 'uke', bass: 'tuba', perc: 'wood' },
  };

  const SONGS = {
    // The lobby and the scores: in no hurry
    lobby: { bpm: 94, form: ['I', 'A', 'B', 'A', 'C'], sections: {
      I: { chords: [0, 3, 0, 3], lead: ['', '', '', ''] },
      A: { chords: [0, 3, 0, 3, 5, 3, 4, 0], lead: ['4 . . 5 4 . 2 .', '3 - . . 2 . 0 .', '4 . . 5 4 . 7 .', '5 - - - . . . .', '4 . . 5 4 . 2 .', '3 . 5 . 5 . 2 .', '1 - . 2 1 . -1 .', '0 - - - . . . .'] },
      B: { chords: [3, 0, 6, 0, 3, 0, 1, 4], lead: ['7 - . 6 7 . 5 .', '4 - - . . . 4 5', '6 - . 5 6 . 4 .', '2 - - . . . . .', '5 . 5 4 . 5 7 .', '4 . 2 . 4 - . .', '3 . 2 1 . 2 3 .', '4 - - - . . . .'] },
      C: { chords: [0, 3, 0, 4], lead: ['0 . 2 4 . 3 2 .', '. . . . . . . .', '0 . 2 4 . 3 2 .', '. . 1 . 1 . 4 .'], quiet: true },
    } },
    // Building: tiptoeing about with something heavy
    build: { bpm: 112, sneaky: true, form: ['I', 'A', 'B', 'A', 'B'], sections: {
      I: { chords: [0, 0], lead: ['', ''] },
      A: { chords: [0, 0, 4, 4, 4, 4, 0, 0], lead: ['0 . . . 0 1 2 .', '1 . 0 . . . . .', '-1 . . . -1 0 1 .', '0 . -1 . . . . .', '4 . . . 4 3 1 .', '1 . 3 . . . . .', '2 1 0 -1 . -3 . -1', '0 . . . 4 . 0 .'] },
      B: { chords: [3, 3, 0, 0, 5, 1, 4, 4], lead: ['5 . 3 . 5 . 7 .', '5 - . . . . . .', '4 . 2 . 4 . 7 .', '4 - . . . . . .', '5 . 7 . 9 . 7 .', '5 . 3 . 1 . . .', '4 . 6 . 8 . 6 .', '4 . . 4 . 4 . .'] },
    } },
    // Fights, in the darker levels
    scrap: { bpm: 148, form: ['I', 'A', 'A2', 'B', 'A', 'C', 'B', 'A2'], sections: {
      I: { chords: [0, 0], lead: ['', '0 . 2 4 . 3 2 .'] },
      A: { chords: [0, 0, 5, 6, 0, 0, 3, 4], lead: ['0 . 2 4 . 3 2 .', '0 . 2 4 - 7 4 .', '5 . 4 2 . 4 5 .', '6 . 5 4 - 3 1 .', '0 . 2 4 . 3 2 .', '4 . 7 9 . 8 7 .', '5 . 7 5 3 . 5 .', '4 4 . 6 . 4 8 -'] },
      A2: { chords: [0, 0, 5, 6, 0, 5, 4, 0], lead: ['7 . 9 11 . 10 9 .', '7 . 4 . 7 - . .', '9 . 7 5 . 7 9 .', '8 . 6 . 8 - . .', '7 . 9 11 . 10 9 .', '9 . 7 . 5 . 7 9', '8 8 . 6 . 4 1 .', '0 . 0 . 0 - . .'] },
      B: { chords: [5, 6, 0, 0, 5, 6, 2, 4], lead: ['7 - - 9 - - 7 -', '8 - - 6 - - 8 -', '9 - - 7 - - 11 -', '9 - - - 7 - 4 -', '7 - - 9 - - 12 -', '10 - - 8 - - 10 -', '11 - 9 - 6 - 9 -', '8 - - - 6 - 4 -'] },
      C: { chords: [0, 0, 0, 4], stabs: true, lead: ['0 0 . 0 . 3 . 2', '0 0 . 0 . 4 3 2', '0 0 . 0 . 3 . 2', '4 . 4 . 4 4 6 8'] },
    } },
    // Fights, in the brighter levels
    tumble: { bpm: 150, form: ['I', 'A', 'B', 'A', 'C', 'A', 'B'], sections: {
      I: { chords: [0, 0], lead: ['', '0 . 2 4 . 3 2 .'] },
      A: { chords: [0, 0, 3, 4, 0, 5, 1, 4], lead: ['4 . 7 . 6 7 . 4', '2 . 4 . 2 0 . .', '5 . 7 . 5 3 . 5', '4 - . 1 4 6 8 .', '4 . 7 . 6 7 . 9', '7 . 5 . 2 5 . .', '3 5 . 8 . 7 5 3', '4 . 6 . 8 - . .'] },
      B: { chords: [3, 4, 2, 5, 3, 4, 0, 0], lead: ['7 - 5 - 7 - 10 -', '8 - 6 - 4 - . .', '9 - 6 - 4 - 6 9', '7 - - - 5 - . .', '7 - 5 - 7 - 10 -', '11 - 8 - 6 - 8 -', '7 - - - - - 4 -', '7 . 7 . 7 - . .'] },
      C: { chords: [0, 5, 3, 4], stabs: true, lead: ['0 . 0 2 . 4 . .', '5 . 5 7 . 9 . .', '3 . 3 5 . 7 . .', '4 4 6 6 8 8 10 11'] },
    } },
    // The podium: the hook again, with its chest out
    victory: { bpm: 124, form: ['A', 'B', 'A', 'B'], sections: {
      A: { chords: [0, 0, 3, 4, 0, 5, 4, 0], lead: ['0 . 2 4 . 3 2 .', '0 . 2 4 - 7 4 .', '5 . 7 9 . 8 7 .', '8 . 6 4 - - . .', '7 . 9 11 . 10 9 .', '7 . 5 9 - - 7 .', '6 . 8 . 6 . 8 .', '7 . 4 . 7 - . .'] },
      B: { chords: [3, 4, 0, 5, 3, 4, 0, 0], lead: ['10 - 9 - 8 - 7 -', '8 - - 6 8 - . .', '9 - 7 - 4 - 7 -', '9 - - 7 5 - . .', '10 - 9 - 8 - 7 -', '8 - 6 - 8 - 11 -', '7 . 7 . 4 . 2 .', '0 . 4 . 7 - . .'] },
    } },
  };

  // One character per 16th: x plays, o plays softly
  const GROOVES = {
    drive: { kick: 'x.....x.x.....x.', snare: '....x..o....x...', hat: 'x.x.x.x.x.x.x.x.', perc: '..........x..x..', bass: [[0, 0], [2, 0], [4, 7], [6, 0], [8, 0], [10, 7], [12, 0], [14, 4]] },
    shuffle: { kick: 'x.....x.x.......', snare: '....x.......x..o', hat: 'x..ox..ox..ox..o', perc: 'o.x.o.x.o.x.o.x.', bass: [[0, 0], [4, 2], [8, 4], [12, 5]] },
    latin: { kick: 'x..x....x..x....', snare: '....x..o....x.o.', hat: 'x.xxx.xxx.xxx.xx', perc: 'x..x..x...x.x...', bass: [[0, 0], [3, 0], [6, 4], [8, 0], [11, 7], [14, 4]] },
    march: { kick: 'x.......x.......', snare: '....x..o....x.oo', hat: '..x...x...x...x.', perc: 'x...o...x...o...', bass: [[0, 0], [8, 4 - 7]] },
    half: { kick: 'x.....x...x.....', snare: '........x......o', hat: 'x.x.x.x.x.xox.x.', perc: '...x......x..x..', bass: [[0, 0], [6, 0], [10, 0], [14, 4]] },
  };
  const FILL = '....x...x.x.xxxx';

  const cache = {};
  function outline(song) {
    if (cache[song]) return cache[song];
    const S = SONGS[song], list = [];
    S.form.forEach((id) => S.sections[id].chords.forEach((chord, i, all) => list.push({ id, sec: S.sections[id], i, chord, first: i === 0, last: i === all.length - 1 })));
    return (cache[song] = list);
  }
  const length = (song) => outline(song).length;
  const tempo = (song, mood, heat = 0) => SONGS[song].bpm * MOODS[mood].tempo * (heat > 1 ? 1.13 : heat ? 1.04 : 1);

  // "4 . 5 -" → [{ at, l, d }]
  function read(line) {
    const tokens = line.split(' ').filter(Boolean), step = 16 / (tokens.length || 1), notes = [];
    tokens.forEach((k, i) => { if (k === '-') { if (notes.length) notes.at(-1).l += step; } else if (k !== '.') notes.push({ at: i * step, l: step, d: Number(k) }); });
    return notes;
  }

  function bar(song, mood, n, heat = 0) {
    const M = MOODS[mood], S = SONGS[song], all = outline(song), b = all[n % all.length], scale = MODES[M.mode], G = GROOVES[M.groove];
    const root = M.root + (heat > 1 ? 2 : 0), out = [];
    const midi = (d) => root + scale[((d % 7) + 7) % 7] + 12 * Math.floor(d / 7);
    const add = (at, i, note, l, v) => out.push({ at, i, n: note, l, v });
    const hits = (row, i, v) => { [...row].forEach((c, at) => { if (c !== '.') add(at, i, 60, 1, c === 'x' ? v : v * 0.45); }); };
    const fold = (d) => { let m = midi(d); while (m > root + 16) m -= 12; while (m < root + 5) m += 12; return m; };
    const quiet = b.sec.quiet, intro = b.id === 'I', loud = song === 'scrap' || song === 'tumble' || song === 'victory';

    // Drums
    if (S.sneaky) {
      hits('x.......x.....o.', 'kick', 0.5); hits('....x.......x...', 'rim', 0.5); hits('x.o.x.o.x.o.x.o.', 'tick', 0.3);
      if (b.last) hits('..........x.x.xx', 'wood', 0.4);
    } else if (b.sec.stabs) {
      hits(b.last ? FILL : 'xx.x..x.........', b.last ? 'snare' : 'kick', b.last ? 0.55 : 0.8); hits('x...x...x...x...', 'hat', 0.35); hits(b.last ? '................' : '............x...', 'clap', 0.5);
    } else {
      hits(quiet ? 'x.......x.......' : G.kick, 'kick', loud ? 0.9 : 0.65);
      if (b.last && !quiet) [...FILL].forEach((c, at) => { if (c === 'x') add(at, at > 11 ? 'snare' : 'tom', 60 - at, 1, 0.3 + at * 0.022); });
      else if (!quiet) hits(G.snare, loud ? 'snare' : 'rim', loud ? 0.6 : 0.5);
      hits(heat > 1 ? 'xoxoxoxoxoxoxoxo' : G.hat, 'hat', loud ? 0.34 : 0.22);
      if (!intro) hits(G.perc, M.perc, 0.3);
      if (heat) hits('....x.......x...', 'clap', 0.4);
    }
    if (b.first && loud && n) add(0, 'crash', 60, 8, 0.4);

    // Bass
    const low = (d) => { let m = midi(b.chord + d) - 12; while (m > root + 1) m -= 12; while (m < root - 13) m += 12; return m; };
    if (S.sneaky) { for (const [at, d] of [[0, 0], [6, 0], [8, 4], [14, 4]]) add(at, 'pizz', low(d), 1.6, 0.75); } else if (b.sec.stabs) { for (const q of read(b.sec.lead[b.i])) { let m = midi(q.d) - 12; while (m > root + 1) m -= 12; add(q.at, M.bass, m, q.l, 0.9); } } else {
      const line = quiet ? [[0, 0], [8, 4]] : heat > 1 ? [0, 2, 4, 6, 8, 10, 12, 14].map((at) => [at, at % 4 ? 7 : 0]) : G.bass;
      line.forEach(([at, d], k) => add(at, M.bass, low(d), ((line[k + 1]?.[0] ?? 16) - at) * 0.85, 0.85));
    }

    // Chords
    const tones = [0, 2, 4].map((d) => fold(b.chord + d));
    if (!loud) tones.push(fold(b.chord + 6));
    const stab = S.sneaky ? [[4, 0.8], [12, 0.8]] : b.sec.stabs ? [[0, 1.5], [6, 1]] : M.groove === 'march' ? [[4, 1.4], [12, 1.4]] : M.groove === 'half' || quiet ? [[0, 7], [10, 5]] : M.groove === 'latin' ? [[0, 2], [3, 2], [6, 2], [10, 2], [12, 2]] : [[2, 1.2], [6, 1.2], [10, 1.2], [14, 1.2]];
    if (!intro || !loud) for (const [at, l] of stab) for (const m of tones) add(at, S.sneaky ? 'pizz' : M.comp, m, l, S.sneaky ? 0.3 : 0.5);

    // The tune, an octave up, with a harmony when it gets close
    for (const q of read(b.sec.lead[b.i])) {
      add(q.at, S.sneaky ? 'clarinet' : M.lead, midi(q.d) + (S.sneaky ? 0 : 12), q.l * 0.92, S.sneaky ? 0.7 : 0.8);
      if (heat && !b.sec.stabs) add(q.at, M.lead, midi(q.d + 2) + 12, q.l * 0.9, 0.34);
    }
    // Two left: a running line underneath
    if (heat && loud && !b.sec.stabs) for (let at = 0; at < 16; at++) add(at, 'arp', midi(b.chord + [0, 2, 4, 7, 4, 2][at % 6]) + 12, 0.8, at % 4 ? 0.2 : 0.3);

    // Swing: the off 16ths and 8ths come late
    if (M.swing && !S.sneaky) for (const e of out) { if (e.at % 4 === 2) e.at += M.swing * 1.6; else if (e.at % 2 === 1) e.at += M.swing; }
    return out.sort((x, y) => x.at - y.at);
  }
  const fightSong = (level) => MOODS[level]?.fight || 'scrap';
  return { MODES, MOODS, SONGS, GROOVES, bar, length, tempo, fightSong, read };
});
