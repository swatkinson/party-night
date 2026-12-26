// Christmas mode: the game's original look and words. Same keys as classic.js (a test checks).
(globalThis.THEMES ||= {}).christmas = (() => {
  // Beanie, eye mask, striped jumper, swag bag
  const burglar = (hat = '#2B2B3A', top = '#E63946', carry = 'bag') => `<svg viewBox="0 0 230 300" width="230" height="300">
    <ellipse cx="115" cy="292" rx="70" ry="8" fill="rgba(0,0,0,.35)"/>
    <rect x="72" y="228" width="30" height="62" rx="10" fill="#2E3B55"/><rect x="128" y="228" width="30" height="62" rx="10" fill="#2E3B55"/>
    <rect x="64" y="280" width="42" height="16" rx="8" fill="#1A1A22"/><rect x="124" y="280" width="42" height="16" rx="8" fill="#1A1A22"/>
    <rect x="56" y="128" width="118" height="112" rx="40" fill="${top}"/>
    <rect x="56" y="150" width="118" height="14" fill="#fff" opacity=".9"/><rect x="56" y="186" width="118" height="14" fill="#fff" opacity=".9"/>
    ${carry === 'tv' ? '<rect x="120" y="120" width="104" height="80" rx="10" fill="#333"/><rect x="130" y="130" width="84" height="56" rx="6" fill="#6FA8DC"/><rect x="160" y="200" width="24" height="12" fill="#333"/>'
      : '<ellipse cx="190" cy="150" rx="40" ry="48" fill="#A8834F"/><path d="M175 104 q15 -14 30 0" stroke="#7A5A30" stroke-width="8" fill="none"/><text x="176" y="164" font-size="34" font-family="Lucky, sans-serif" fill="#5A3F1E">$</text>'}
    <circle cx="115" cy="92" r="46" fill="#F2C9A0"/>
    <rect x="68" y="78" width="94" height="22" rx="10" fill="#111"/>
    <circle cx="96" cy="89" r="6" fill="#fff"/><circle cx="134" cy="89" r="6" fill="#fff"/>
    <circle cx="97" cy="89" r="3" fill="#111"/><circle cx="135" cy="89" r="3" fill="#111"/>
    <path d="M98 116 q17 10 34 0" stroke="#7A3B2A" stroke-width="5" fill="none" stroke-linecap="round"/>
    <circle cx="146" cy="110" r="3" fill="#7A3B2A" opacity=".5"/><circle cx="152" cy="104" r="2.5" fill="#7A3B2A" opacity=".5"/>
    <path d="M66 74 q49 -58 98 0 z" fill="${hat}"/><rect x="62" y="66" width="106" height="16" rx="8" fill="${hat}" opacity=".85"/>
    <circle cx="115" cy="26" r="13" fill="#fff"/>
  </svg>`;
  const snow = '<div class="snow"></div>';

  return {
    chrome: '#101A33', // the phone browser's own bar
    words: {
      premise: "It's Christmas Eve, you're home alone, and two burglars hit the house at midnight. Draw a trap for your room, pitch it to the Den, and pray they build yours.",
      roundsIcon: '🎄',
      finalTag: 'CHRISTMAS MORNING',
      savedIcon: '🎄',
      saved: 'Christmas is saved',
    },
    burst: { fill: '#FFC93C', ink: '#E63946' },
    burglars: {
      sneak: burglar(), // walks into the winning trap
      loot: [burglar('#2B2B3A', '#3FA34D', 'tv'), burglar('#5A1D22', '#2F7FD1', 'bag')], // when nothing gets built
    },
    backdrop: { tv: snow, phone: snow },
    sounds: { brief: 'jingle', ambience: null },
  };
})();
