// Hat Trick: everything the two themes say and draw differently, for the TV, the phone and the tests.
// Colours live in style.css under [data-theme], sounds in sound.js and pictures in deck/.
// Both themes must have the same keys; the rules never depend on the theme.
(() => {
  const THEMES = {
    classic: {
      icons: ['★', '◆', '●', '▲'], // one per answer, on the TV and the phones
      hat: `<svg viewBox="0 0 120 120" width="120" height="120"><g transform="rotate(-8 60 60)" stroke="#1B1026" stroke-width="5" stroke-linejoin="round">
        <path d="M32 84 L26 22 C44 12 78 12 96 22 L88 84 Z" fill="#5B2BD6"/><path d="M31 66 C48 74 72 74 90 66 L88 86 C70 92 50 92 33 86 Z" fill="#E5127D"/>
        <ellipse cx="60" cy="90" rx="53" ry="14" fill="#5B2BD6"/><path d="M33 84 C50 94 70 94 88 84" fill="none"/>
        <path d="M61 30 l4.6 9.6 10.4 1.4 -7.6 7.4 1.9 10.6 -9.3 -5 -9.3 5 1.9 -10.6 -7.6 -7.4 10.4 -1.4 Z" fill="#FFD23F" stroke-width="3.5"/></g></svg>`,
      phoneMark: '🎩',
      themeColor: '#FFC21A',
      tagline: 'Spot the anime under the hat',
      phoneIntro: 'Spot the anime under the hat. Type your name to join.',
      howCrop: 'A tiny crop of a famous hat appears',
      howZoom: 'It slowly zooms out to show who is wearing it',
      crowd: (n) => (n === 1 ? 'player' : 'players'),
      nobody: 'Nobody got it! Hats off to that one',
      backdrop: () => '<div class="burst"></div><div class="dots"></div>',
    },
    christmas: {
      icons: ['★', '❄', '🔔', '🎁'],
      hat: '<svg viewBox="0 0 120 120" width="120" height="120"><path d="M18 92 C30 50 58 18 92 22 C104 24 108 40 100 52 C92 40 80 38 72 48 C64 60 70 80 78 92 Z" fill="#E0242F"/><rect x="10" y="86" width="84" height="20" rx="10" fill="#fff"/><circle cx="102" cy="56" r="12" fill="#fff"/></svg>',
      phoneMark: '🎅',
      themeColor: '#0E1A2B',
      tagline: 'Spot the anime under the Santa hat',
      phoneIntro: 'Spot the anime under the Santa hat. Type your name to join.',
      howCrop: 'A tiny crop of a Santa hat appears',
      howZoom: 'It slowly zooms out to show the whole scene',
      crowd: (n) => (n === 1 ? 'elf' : 'elfs'),
      nobody: 'Nobody got it! 🎅',
      // Falling snow behind everything
      backdrop: () => Array.from({ length: 60 }, () => {
        const size = 3 + Math.random() * 7;
        return `<i style="left:${Math.random() * 100}%;width:${size}px;height:${size}px;animation-duration:${8 + Math.random() * 12}s;animation-delay:${-Math.random() * 20}s;opacity:${0.3 + Math.random() * 0.6}"></i>`;
      }).join(''),
    },
  };
  if (typeof module !== 'undefined') module.exports = THEMES;
  else window.THEMES = THEMES;
})();
