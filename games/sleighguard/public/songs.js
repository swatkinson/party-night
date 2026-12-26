// The songs, per theme, for audio.js to play: melody as "note:beats" and one chord per bar. Every tune is
// a public-domain melody, arranged here. Both themes have the same songs under the same names.
//   feel: drums and bass (audio.js, compile) · voice: the lead instrument · shaker/bells: what keeps the
//   offbeats · loopFrom: the bar to loop back to, after a pick-up bar
(() => {
  const SONGS = {
    classic: {
      // Funiculì, Funiculà (Luigi Denza, 1880). Beats are quavers.
      lobby: { bpm: 372, bar: 6, drums: 'tarantella', shaker: true, voice: 'mandolin', loopFrom: 1,
        lead: 'r:5 Bb4:1 Eb5:8 Eb5:1 D5:2 D5:1 Bb4:2 Bb4:1 C5:2 C5:1 G4:3 G4:5 G4:1 F4:2 Eb4:1 Eb4:8 G4:1 F4:2 Eb4:1 Eb4:8 r:3 Bb4:1 Eb5:8 Eb5:1 D5:2 D5:1 Bb4:2 ' +
          'Bb4:1 C5:2 C5:1 G4:3 G4:5 G4:1 F4:2 Eb4:1 Eb4:8 G4:1 F4:2 Eb4:1 Eb4:8 r:3 G4:1 G4:8 G4:1 A4:2 A4:1 G4:2 G4:1 A4:2 A4:1 G4:3 G4:5 D4:1 D4:2 D4:1 D4:8 ' +
          'D4:1 D4:2 D4:1 D4:8 r:3 Bb4:1 Bb4:8 Bb4:1 C5:2 C5:1 Bb4:2 Bb4:1 C5:2 C5:1 Bb4:3 Bb4:5 F4:1 F4:2 F4:1 F4:8 F4:1 F4:2 F4:1 F4:8 r:4 D5:3 C5:1 r:2 D5:3 ' +
          'C5:1 r:2 Eb5:2 D5:1 C5:2 Eb5:1 D5:4 r:2 D5:3 C5:1 r:2 D5:3 C5:1 r:2 Eb5:2 D5:1 C5:2 Eb5:1 Bb4:2 G4:1 G4:2 G4:1 G4:2 G4:1 G4:2 G4:1 G4:2 G4:1 G4:2 G4:1 ' +
          'G4:2 G4:1 G4:2 G4:1 Eb5:6 F5:2 Eb5:1 C5:2 Eb5:1 Bb4:2 G4:1 G4:2 Ab4:1 Bb4:2 Ab4:1 G4:2 F4:1 Eb4:2 r:4 D5:3 C5:1 r:2 D5:3 C5:1 r:2 Eb5:2 D5:1 C5:2 ' +
          'Eb5:1 D5:4 r:2 D5:3 C5:1 r:2 D5:3 C5:1 r:2 Eb5:2 D5:1 C5:2 Eb5:1 Bb4:2 G4:1 G4:2 G4:1 G4:2 G4:1 G4:2 G4:1 G4:2 G4:1 G4:2 G4:1 G4:2 G4:1 G4:2 G4:1 ' +
          'Eb5:6 F5:2 Eb5:1 C5:2 Eb5:1 Bb4:2 G4:1 G4:2 Ab4:1 Bb4:2 Ab4:1 G4:2 F4:1 Eb4:2 r:3 Bb4:1',
        chords: 'Bb Eb Bb Eb Eb Bb Eb Bb Eb Eb Eb Bb Eb Eb Bb Eb Bb Eb Eb Gm D Gm Gm D Gm D Gm Bb Bb F Bb Bb F Bb F Bb Bb Bb Bb Cm Bb Bb Bb Cm Eb Cm Gm Eb Ab Ab Eb Bb ' +
          'Eb Bb Bb Cm Bb Bb Bb Cm Eb Cm Gm Eb Ab Ab Eb Bb Eb' },
      // Tarantella Napoletana (traditional). Beats are quavers.
      stage0: { bpm: 408, bar: 6, drums: 'tarantella', shaker: true, voice: 'mandolin', loopFrom: 1,
        lead: 'r:3 A5:2 A5:1 E5:2 E5:1 A5:2 A5:1 E5:2 E5:1 E5:2 E5:1 F5:2 F5:1 F5:1 G5:1 F5:1 F5:2 E5:1 E5:1 F5:1 E5:1 E5:2 D5:1 D5:1 E5:1 D5:1 D5:2 C5:1 C5:1 D5:1 ' +
          'C5:1 C5:2 B4:1 C5:2 B4:1 A4:3 A5:2 A5:1 E5:2 E5:1 A5:2 A5:1 E5:2 E5:1 E5:2 E5:1 F5:2 F5:1 F5:1 G5:1 F5:1 F5:2 E5:1 E5:1 F5:1 E5:1 E5:2 D5:1 D5:1 E5:1 ' +
          'D5:1 D5:2 C5:1 C5:1 D5:1 C5:1 C5:2 B4:1 C5:2 B4:1 A4:3 E5:2 F5:1 G5:2 G5:1 A5:2 G5:1 F5:2 E5:1 D5:2 E5:1 F5:2 F5:1 G5:2 F5:1 E5:2 D5:1 C5:2 E5:1 G5:2 ' +
          'G5:1 A5:2 G5:1 F5:2 E5:1 D5:2 E5:1 F5:1 G5:1 F5:1 E5:2 D5:1 C5:3 E5:2 F5:1 G5:2 G5:1 A5:2 G5:1 F5:2 E5:1 D5:2 E5:1 F5:2 F5:1 G5:2 F5:1 E5:2 D5:1 C5:2 ' +
          'E5:1 G5:2 G5:1 A5:2 G5:1 F5:2 E5:1 D5:2 E5:1 F5:1 G5:1 F5:1 E5:2 D5:1 C5:3 A4:2 B4:1 C5:1 B4:1 C5:1 D5:1 C5:1 B4:1 C5:1 B4:1 C5:1 D5:1 C5:1 B4:1 C5:1 ' +
          'B4:1 A4:1 Ab4:1 A4:1 B4:1 A4:3 A4:2 B4:1 C5:1 B4:1 C5:1 D5:1 C5:1 D5:1 E5:1 D5:1 E5:1 F5:1 E5:1 D5:1 C5:1 B4:1 A4:1 Ab4:1 A4:1 B4:1 A4:3 A4:2 B4:1 ' +
          'C5:1 B4:1 C5:1 D5:1 C5:1 B4:1 C5:1 B4:1 C5:1 D5:1 C5:1 B4:1 C5:1 B4:1 A4:1 Ab4:1 A4:1 B4:1 A4:3 A4:2 B4:1 C5:1 B4:1 C5:1 D5:1 C5:1 D5:1 E5:1 D5:1 E5:1 ' +
          'F5:1 E5:1 D5:1 C5:1 B4:1 A4:1 Ab4:1 A4:1 B4:1 A4:3 G4:1 A4:1 B4:1 C5:1 B4:1 C5:1 E5:1 C5:1 E5:1 G5:2 G5:1 G5:1 A5:1 G5:1 G5:2 F5:1 F5:1 G5:1 F5:1 F5:2 ' +
          'E5:1 G4:1 A4:1 B4:1 C5:1 B4:1 C5:1 E5:1 C5:1 E5:1 G5:2 G5:1 G5:1 F#5:1 G5:1 B5:1 A5:1 G5:1 F5:1 E5:1 D5:1 C5:3 G4:1 A4:1 B4:1 C5:1 B4:1 C5:1 E5:1 C5:1 ' +
          'E5:1 G5:2 G5:1 G5:1 A5:1 G5:1 G5:2 F5:1 F5:1 G5:1 F5:1 F5:2 E5:1 G4:1 A4:1 B4:1 C5:1 B4:1 C5:1 E5:1 C5:1 E5:1 G5:2 G5:1 G5:1 F#5:1 G5:1 B5:1 A5:1 G5:1 ' +
          'F5:1 E5:1 D5:1 C5:3 A5:2 A5:1',
        chords: 'Am Am Am Dm Am G Am E Am Am Am Dm Am G Am E Am C G G C C G G C C G G C C G G C Am Am E Am Am Am E Am Am Am E Am Am Am E Am C C G C C G G C C C G C C G ' +
          'G C' },
      // La donna è mobile, from Rigoletto (Giuseppe Verdi, 1851), a little breathless. Beats are quavers.
      stage1: { bpm: 178, bar: 3, drums: 'waltz', shaker: true, voice: 'accordion',
        lead: 'D5:1 D5:1 D5:1 F5:.75 Eb5:.25 C5:2 C5:1 C5:1 C5:1 Eb5:.75 D5:.25 Bb4:2 D5:1 C5:1 Bb4:.75 C5:.25 Bb4:.75 A4:.25 A4:2 C5:1 Bb4:1 G4:.75 A4:.25 G4:.75 ' +
          'F4:.25 F4:2 D5:1 D5:1 D5:1 F5:.75 Eb5:.25 C5:2 C5:1 C5:1 C5:1 Eb5:.75 D5:.25 Bb4:2 D5:1 C5:1 Bb4:1 Bb4:.75 A4:.25 A4:2 C5:1 Bb4:1 G4:1 G4:.75 F4:.25 ' +
          'F4:2 C5:.75 D5:.25 C5:1 C5:1 F5:1 C5:2 D5:.75 Eb5:.25 D5:1 D5:1 G5:1 D5:2 F5:.75 G5:.25 F5:1 F5:1 G5:2 F5:1 Eb5:.34 F5:.33 Eb5:.33 D5:1 C5:1 Bb4:3 r:6 ' +
          'Eb5:.34 F5:.33 Eb5:.33 D5:1 C5:1 Bb4:3 F5:11 F#5:1 A5:.75 G5:.25 F5:.75 Eb5:.25 D5:.75 C5:.25 Bb4:3',
        chords: 'Bb F F Bb Bb F Gm F Bb F F Bb Bb F Gm F F F Bb Gm Bb Eb F Bb Bb F F Bb Bb F Bb F F Bb' },
      // The finale of the William Tell overture (Gioachino Rossini, 1829)
      stage2: { bpm: 152, bar: 2, drums: 'gallop', shaker: true, voice: 'chip', loopFrom: 1,
        lead: 'r:1.5 B4:.25 B4:.25 B4:.5 B4:.25 B4:.25 B4:.5 B4:.25 B4:.25 E5:.5 F#5:.5 Ab5:.5 B4:.25 B4:.25 B4:.5 B4:.25 B4:.25 E5:.5 Ab5:.25 Ab5:.25 F#5:.5 Eb5:.5 ' +
          'B4:.5 B4:.25 B4:.25 B4:.5 B4:.25 B4:.25 B4:.5 B4:.25 B4:.25 E5:.5 F#5:.5 Ab5:.5 E5:.25 Ab5:.25 B5:1.25 A5:.25 Ab5:.25 F#5:.25 E5:.5 Ab5:.5 E5:.5 ' +
          'B4:.25 B4:.25 B4:.5 B4:.25 B4:.25 B4:.5 B4:.25 B4:.25 E5:.5 F#5:.5 Ab5:.5 B4:.25 B4:.25 B4:.5 B4:.25 B4:.25 E5:.5 Ab5:.25 Ab5:.25 F#5:.5 Eb5:.5 B4:.5 ' +
          'B4:.25 B4:.25 B4:.5 B4:.25 B4:.25 B4:.5 B4:.25 B4:.25 E5:.5 F#5:.5 Ab5:.5 E5:.25 Ab5:.25 B5:1.25 A5:.25 Ab5:.25 F#5:.25 E5:.5 Ab5:.5 E5:.5 Ab4:.25 ' +
          'Ab4:.25 Ab4:.5 Ab4:.25 Ab4:.25 Ab4:.5 Ab4:.25 Ab4:.25 Ab4:.5 C#5:.5 Ab4:.5 C#5:.5 Ab4:.5 C#5:.5 Ab4:.5 F#4:.5 E4:.5 Eb4:.5 C#4:.5 Ab4:.25 Ab4:.25 ' +
          'Ab4:.5 Ab4:.25 Ab4:.25 Ab4:.5 Ab4:.25 Ab4:.25 Ab4:.5 C#5:.5 Ab4:.5 C#5:.5 Ab4:.5 C#5:.5 B4:.5 Bb4:.5 B4:.5 Bb4:.5 B4:.5 Ab4:.25 Ab4:.25 Ab4:.5 Ab4:.25 ' +
          'Ab4:.25 Ab4:.5 Ab4:.25 Ab4:.25 Ab4:.5 C#5:.5 Ab4:.5 C#5:.5 Ab4:.5 C#5:.5 Ab4:.5 F#4:.5 E4:.5 Eb4:.5 C#4:.5 Ab4:.25 Ab4:.25 Ab4:.5 Ab4:.25 Ab4:.25 ' +
          'Ab4:.5 Ab4:.25 Ab4:.25 Ab4:.5 C#5:.5 Ab4:.5 C#5:.5 Ab4:.5 C#5:.5 B4:.5 Bb4:.5 B4:1.5 F#4:.25 F#4:.25 F#4:.5 F#4:.25 F#4:.25 F#4:.5 Ab4:.5 A4:.5 F#4:1 ' +
          'A4:.5 Ab4:.5 E4:1 Ab4:.5 F#4:.5 F#4:.5 F#4:.5 F#4:.25 F#4:.25 F#4:.5 F#4:.25 F#4:.25 F#4:.5 Ab4:.5 A4:.5 F#4:1 A4:.5 Ab4:.5 E4:1 Ab4:.5 F#4:1.5 B4:.25 ' +
          'B4:.25 B4:.5 B4:.25 B4:.25 B4:.5 B4:.25 B4:.25 E5:.5 F#5:.5 Ab5:.5 B4:.25 B4:.25 B4:.5 B4:.25 B4:.25 E5:.5 Ab5:.25 Ab5:.25 F#5:.5 Eb5:.5 B4:.5 B4:.25 ' +
          'B4:.25 B4:.5 B4:.25 B4:.25 B4:.5 B4:.25 B4:.25 E5:.5 F#5:.5 Ab5:.5 E5:.25 Ab5:.25 B5:1.25 A5:.25 Ab5:.25 F#5:.25 E5:.5 Ab5:.5 E5:.5 B4:.25 B4:.25',
        chords: 'E E E E B E E B E E E E B E E B E C#m C#m C#m C#m C#m C#m F# B C#m C#m C#m C#m C#m C#m F# B B B E B B B E B E E E B E E B E' },
      // In the Hall of the Mountain King (Edvard Grieg, 1875), over its own bare fifths
      boss: { bpm: 172, bar: 4, drums: 'stomp', shaker: true, voice: 'reed',
        lead: 'B3:.5 C#4:.5 D4:.5 E4:.5 F#4:.5 D4:.5 F#4:1 F4:.5 C#4:.5 F4:1 E4:.5 C4:.5 E4:1 B3:.5 C#4:.5 D4:.5 E4:.5 F#4:.5 D4:.5 F#4:.5 B4:.5 A4:.5 F#4:.5 D4:.5 ' +
          'F#4:.5 A4:2 B3:.5 C#4:.5 D4:.5 E4:.5 F#4:.5 D4:.5 F#4:1 F4:.5 C#4:.5 F4:1 E4:.5 C4:.5 E4:1 B3:.5 C#4:.5 D4:.5 E4:.5 F#4:.5 D4:.5 F#4:.5 B4:.5 A4:.5 ' +
          'F#4:.5 D4:.5 F#4:.5 A4:2 F#4:.5 Ab4:.5 Bb4:.5 B4:.5 C#5:.5 Bb4:.5 C#5:1 D5:.5 Bb4:.5 D5:1 C#5:.5 Bb4:.5 C#5:1 F#4:.5 Ab4:.5 Bb4:.5 B4:.5 C#5:.5 Bb4:.5 ' +
          'C#5:1 D5:.5 Bb4:.5 D5:1 C#5:1 r:1 F#4:.5 Ab4:.5 Bb4:.5 B4:.5 C#5:.5 Bb4:.5 C#5:1 D5:.5 Bb4:.5 D5:1 C#5:.5 Bb4:.5 C#5:1 F#4:.5 Ab4:.5 Bb4:.5 B4:.5 ' +
          'C#5:.5 Bb4:.5 C#5:1 D5:.5 Bb4:.5 D5:1 C#5:1 r:1 B4:.5 C#5:.5 D5:.5 E5:.5 F#5:.5 D5:.5 F#5:1 F5:.5 C#5:.5 F5:1 E5:.5 C5:.5 E5:1 B4:.5 C#5:.5 D5:.5 ' +
          'E5:.5 F#5:.5 D5:.5 F#5:.5 B5:.5 A5:.5 F#5:.5 D5:.5 F#5:.5 A5:2 B4:.5 C#5:.5 D5:.5 E5:.5 F#5:.5 D5:.5 F#5:1 F5:.5 C#5:.5 F5:1 E5:.5 C5:.5 E5:1 B4:.5 ' +
          'C#5:.5 D5:.5 E5:.5 F#5:.5 D5:.5 F#5:.5 B5:.5 A5:.5 F#5:.5 D5:.5 F#5:.5 A5:2',
        chords: 'B5 B5 B5 D5 B5 B5 B5 D5 F#5 F#5 F#5 F#5 F#5 F#5 F#5 F#5 B5 B5 B5 D5 B5 B5 B5 D5' },
      // Libiamo ne' lieti calici, the toast from La traviata (Giuseppe Verdi, 1853). Beats are quavers.
      won: { bpm: 204, bar: 3, drums: 'waltz', shaker: true, voice: 'accordion', once: true,
        lead: 'r:2 F4:1 D5:4 F4:1 D5:1 D5:1 F4:1 D5:1 D5:.5 Eb5:.25 D5:.25 C#5:1 D5:1 F5:4 Eb5:1 D5:1 C5:.75 D5:.25 C5:.5 B4:.5 C5:.5 D5:.5 C5:.75 D5:.25 C5:.5 B4:.5 ' +
          'C5:.5 D5:.5 C5:2 Bb4:1 F4:2 F4:1 D5:4 F4:1 D5:1 D5:1 F4:1 D5:1 D5:.5 Eb5:.25 D5:.25 C#5:1 D5:1 F5:4 Eb5:1 D5:1 C5:.75 D5:.25 C5:.5 B4:.5 C5:.5 D5:.5 ' +
          'C5:.75 D5:.25 C5:.5 B4:.5 C5:.5 D5:.5 Bb4:2 r:3 Bb4:1 Eb5:2 Eb5:1 Eb5:.75 F5:.25 Eb5:.5 D5:.5 Eb5:.5 F5:.5 Eb5:2 D5:1 D5:2 F4:1 C5:2 C5:1 C5:.75 ' +
          'D5:.25 C5:.5 B4:.5 C5:.5 D5:.5 C5:3 Bb4:2 Bb4:1 Eb5:2 Eb5:1 Eb5:.75 F5:.25 Eb5:.5 D5:.5 Eb5:.5 F5:.5 Eb5:3 D5:2 F5:1 A4:2 A4:1 A4:.75 Bb4:.25 A4:.5 ' +
          'Ab4:.5 A4:.5 Bb4:.5 A4:4 C5:1 F4:1 D5:4 F4:1 D5:1 D5:1 F4:1 D5:1 D5:.5 Eb5:.25 D5:.25 C#5:1 D5:1 G5:4 F5:1 Eb5:1 D5:.75 Eb5:.25 D5:.5 C#5:.5 D5:.5 ' +
          'Eb5:.5 C5:.75 D5:.25 C5:.5 B4:.5 C5:.5 D5:.5 Bb4:1 D5:3 F5:1 Eb5:1 D5:1 D5:.5 C#5:.5 D5:.5 Eb5:.5 C5:1 C5:.5 B4:.5 C5:.5 D5:.5 Bb4:1 D5:3 F5:1 Eb5:1 ' +
          'D5:.75 Eb5:.25 D5:.5 C#5:.5 D5:.5 Eb5:.5 C5:.75 D5:.25 C5:.5 B4:.5 C5:.5 D5:.5 Bb4:3',
        chords: 'Bb Bb Bb Bb Bb Bb Bb F F F F Bb Bb Bb Bb Bb Bb F F Bb Bb Eb Eb Bb Bb F F F Bb Eb Eb Eb Bb F F F F Bb Bb Bb Bb Eb Bb Bb F Bb Bb Bb F Bb Bb Bb F Bb' },
      // Chopin's funeral march (1839), on a music box
      lost: { bpm: 54, bar: 4, drums: 'none', voice: 'box', transpose: 12, soft: true,
        lead: 'Bb3:1 Bb3:.75 Bb3:.25 Bb3:2 Db4:1 C4:.75 C4:.25 Bb3:1 Bb3:.75 A3:.25 Bb3:4 ' +
          'Bb3:1 Bb3:.75 Bb3:.25 Bb3:2 Db4:1 C4:.75 C4:.25 Bb3:1 Bb3:.75 A3:.25 Bb3:4',
        chords: 'Bbm Bbm Bbm Bbm Bbm Bbm' },
    },

    christmas: {
      // Deck the Halls
      lobby: { bpm: 126, bar: 4, drums: 'rock', bells: true, transpose: 0,
        lead: 'C5:1.5 Bb4:.5 A4:1 G4:1 F4:1 G4:1 A4:1 F4:1 G4:.5 A4:.5 Bb4:.5 G4:.5 A4:1.5 G4:.5 F4:1 E4:1 F4:2 ' +
          'C5:1.5 Bb4:.5 A4:1 G4:1 F4:1 G4:1 A4:1 F4:1 G4:.5 A4:.5 Bb4:.5 G4:.5 A4:1.5 G4:.5 F4:1 E4:1 F4:2 ' +
          'G4:1.5 A4:.5 Bb4:1 G4:1 A4:1.5 Bb4:.5 C5:1 G4:1 A4:.5 B4:.5 C5:1 D5:.5 E5:.5 F5:1 E5:1 D5:1 C5:2 ' +
          'C5:1.5 Bb4:.5 A4:1 G4:1 F4:1 G4:1 A4:1 F4:1 D5:.5 D5:.5 D5:.5 D5:.5 C5:1.5 Bb4:.5 A4:1 G4:1 F4:2',
        chords: 'F F C F F F C F C F C C F F Bb F' },
      // Jingle Bells
      stage0: { bpm: 152, bar: 4, drums: 'rock', bells: true, transpose: 0,
        lead: 'B4:1 B4:1 B4:2 B4:1 B4:1 B4:2 B4:1 D5:1 G4:1.5 A4:.5 B4:4 C5:1 C5:1 C5:1.5 C5:.5 C5:1 B4:1 B4:1 B4:.5 B4:.5 B4:1 A4:1 A4:1 B4:1 A4:2 D5:2 ' +
          'B4:1 B4:1 B4:2 B4:1 B4:1 B4:2 B4:1 D5:1 G4:1.5 A4:.5 B4:4 C5:1 C5:1 C5:1.5 C5:.5 C5:1 B4:1 B4:1 B4:.5 B4:.5 D5:1 D5:1 C5:1 A4:1 G4:4',
        chords: 'G G G G C G A D G G G G C G D G' },
      // We Wish You a Merry Christmas
      stage1: { bpm: 176, bar: 3, drums: 'waltz', bells: true, transpose: 0,
        lead: 'r:2 D4:1 G4:1 G4:.5 A4:.5 G4:.5 F#4:.5 E4:1 E4:1 E4:1 A4:1 A4:.5 B4:.5 A4:.5 G4:.5 F#4:1 D4:1 D4:1 B4:1 B4:.5 C5:.5 B4:.5 A4:.5 G4:1 E4:1 D4:.5 D4:.5 E4:1 A4:1 F#4:1 G4:2 D4:1 ' +
          'G4:1 G4:.5 A4:.5 G4:.5 F#4:.5 E4:1 E4:1 E4:1 A4:1 A4:.5 B4:.5 A4:.5 G4:.5 F#4:1 D4:1 D4:1 B4:1 B4:.5 C5:.5 B4:.5 A4:.5 G4:1 E4:1 D4:.5 D4:.5 E4:1 A4:1 F#4:1 G4:3',
        chords: 'D G C A D B Em C G G C A D B Em C G', loopFrom: 3 },
      // God Rest Ye Merry Gentlemen
      stage2: { bpm: 158, bar: 4, drums: 'rock', bells: true, transpose: 0,
        lead: 'E4:1 B4:1 B4:1 A4:1 G4:1 F#4:1 E4:1 D4:1 E4:1 F#4:1 G4:1 A4:1 B4:3 E4:1 E4:1 B4:1 B4:1 A4:1 G4:1 F#4:1 E4:1 D4:1 E4:1 F#4:1 G4:1 A4:1 B4:3 B4:1 ' +
          'C5:1 A4:1 B4:1 C5:1 D5:1 E5:1 B4:1 A4:1 G4:1 E4:1 F#4:1 G4:1 A4:2 G4:1 A4:1 B4:2 C5:1 B4:1 B4:1 A4:1 G4:1 F#4:1 E4:2 G4:.5 F#4:.5 E4:1 A4:2 G4:1 A4:1 B4:1 C5:1 D5:1 E5:1 B4:1 A4:1 G4:1 F#4:1 E4:4',
        chords: 'Em Em Em B Em Em Em B C Em Em D G B Em Am Em B Em' },
      // Carol of the Bells (Shchedryk)
      boss: { bpm: 200, bar: 3, drums: 'boss', bells: true, transpose: 0,
        lead: 'Bb4:1 A4:.5 Bb4:.5 G4:1 Bb4:1 A4:.5 Bb4:.5 G4:1 Bb4:1 A4:.5 Bb4:.5 G4:1 Bb4:1 A4:.5 Bb4:.5 G4:1 ' +
          'D5:1 C5:.5 D5:.5 Bb4:1 D5:1 C5:.5 D5:.5 Bb4:1 D5:1 C5:.5 D5:.5 Bb4:1 D5:1 C5:.5 D5:.5 Bb4:1 ' +
          'G5:.5 G5:.5 G5:.5 F5:.5 Eb5:.5 D5:.5 C5:.5 C5:.5 C5:.5 Bb4:.5 A4:.5 G4:.5 Bb4:.5 Bb4:.5 Bb4:.5 A4:.5 G4:.5 F4:.5 D4:.5 E4:.5 F#4:.5 G4:.5 A4:.5 Bb4:.5 ' +
          'Bb4:1 A4:.5 Bb4:.5 G4:1 Bb4:1 A4:.5 Bb4:.5 G4:1 Bb4:1 A4:.5 Bb4:.5 G4:1 Bb4:1 A4:.5 Bb4:.5 G4:1',
        chords: 'Gm F Eb D Gm F Eb D Eb Cm Gm D Gm F Eb D' },
      // Joy to the World, then a bright tag
      won: { bpm: 112, bar: 4, drums: 'rock', bells: true, transpose: 0, once: true,
        lead: 'D5:1 C#5:.75 B4:.25 A4:1.5 G4:.5 F#4:1 E4:1 D4:1.5 A4:.5 B4:1.5 B4:.5 C#5:1.5 C#5:.5 D5:3 r:1 ' +
          'D5:.5 D5:.5 C#5:.5 B4:.5 A4:.5 A4:.75 G4:.25 F#4:.5 D5:.5 D5:.5 C#5:.5 B4:.5 A4:.5 A4:.75 G4:.25 F#4:.5 F#4:.5 F#4:.5 F#4:.5 F#4:.25 G4:.25 A4:1.5 G4:.25 F#4:.25 E4:.5 E4:.5 E4:.5 E4:.25 F#4:.25 G4:1.5 F#4:.25 E4:.25 ' +
          'D4:.5 D5:1 B4:.5 A4:.75 G4:.25 F#4:.5 G4:.5 F#4:1 E4:1 D4:4',
        chords: 'D G D A D D D D D A D G D A D' },
      // Chopin's funeral march, on a music box
      lost: { bpm: 54, bar: 4, drums: 'none', bells: false, voice: 'box', transpose: 12,
        lead: 'Bb3:1 Bb3:.75 Bb3:.25 Bb3:2 Db4:1 C4:.75 C4:.25 Bb3:1 Bb3:.75 A3:.25 Bb3:4 ' +
          'Bb3:1 Bb3:.75 Bb3:.25 Bb3:2 Db4:1 C4:.75 C4:.25 Bb3:1 Bb3:.75 A3:.25 Bb3:4',
        chords: 'Bbm Bbm Bbm Bbm Bbm Bbm', soft: true },
    },
  };
  window.SG_SONGS = SONGS;
})();
