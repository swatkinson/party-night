// Sticky Fingers: tool names and descriptions, shared by the TV and the phones.
window.SF_WORDS = {
  guard: {
    beam: { name: 'Big Beam', short: 'Longer light', text: 'A longer, narrower light. Spot them, and speed up, from further away.', use: null },
    taser: { name: 'Taser', short: 'Zap from afar', text: 'Catches the burglar from four tiles away. Also zaps any friend standing in between.', use: 'Zap' },
    dog: { name: 'Dog', short: 'Follows a trail', text: 'Cross the burglar’s fresh trail and it pulls the way they went.', use: null },
    sensor: { name: 'Motion Sensor', short: 'Beeps when passed', text: 'Put it down. It beeps when the burglar passes. Stand on it and press again to pick it up.', use: 'Place' },
    keys: { name: 'Keys', short: 'Locks a door', text: 'Lock the nearest door for 15 seconds. Nobody gets through, not even you.', use: 'Lock' },
  },
  burglar: {
    smoke: { name: 'Smoke Bomb', short: '2 uses', text: 'A cloud that blocks their light for 5 seconds.', use: 'Smoke' },
    decoy: { name: 'Decoy', short: '3 uses', text: 'Fake footsteps that run off the way you push the stick.', use: 'Decoy' },
    statue: { name: 'Statue', short: 'Any empty plinth', text: 'Pose on an empty plinth. Even in a light, you look like any other statue.', use: 'Pose' },
  },
  end: { escaped: 'Got away!', caught: 'Caught!', time: 'Out of time!' },
};
// Drawn, not emoji: those look different on every TV, and are missing on some
(() => {
  const svg = (body) => `<svg class="ico" viewBox="0 0 32 32" aria-hidden="true">${body}</svg>`;
  window.SF_ICONS = {
    beam: svg('<path d="M3 13h9l5-4v14l-5-4H3z" fill="#A9B3E3"/><path d="M17 9l13-6v26l-13-6z" fill="#FFD95E"/>'),
    taser: svg('<path d="M18 2L6 18h8l-3 12 15-18h-9z" fill="#5CE1FF"/>'),
    dog: svg('<path d="M4 11l6-6 5 3h7l7 5-1 5h-6l-1 9H9L8 17l-4 2z" fill="#D08A4C"/><path d="M4 11l6-6 1 9-6 6z" fill="#7E4B23"/><circle cx="20" cy="12" r="1.7" fill="#141A2E"/><circle cx="28.5" cy="13.5" r="1.8" fill="#141A2E"/>'),
    sensor: svg('<circle cx="16" cy="21" r="6" fill="#4CFF9A"/><path d="M6 15a13 13 0 0 1 20 0M2 9.5a20 20 0 0 1 28 0" fill="none" stroke="#FF6B86" stroke-width="3" stroke-linecap="round"/>'),
    keys: svg('<circle cx="10" cy="11" r="6" fill="none" stroke="#FFC531" stroke-width="4"/><path d="M14 15l12 12m-5-5l4-4m0 8l3-3" stroke="#FFC531" stroke-width="4" stroke-linecap="round"/>'),
    smoke: svg('<g fill="#D7DDF2"><circle cx="11" cy="18" r="7"/><circle cx="20" cy="13" r="8"/><circle cx="22" cy="21" r="6"/><circle cx="14" cy="23" r="6"/></g>'),
    decoy: svg('<path d="M4 9h8l5 7 9 3c3 1 3 5 3 5H4z" fill="#FF9A3D"/><path d="M3 24h27v3H3z" fill="#fff"/><path d="M12 14l3-2m0 5l3-2" stroke="#fff" stroke-width="2"/>'),
    statue: svg('<circle cx="16" cy="8" r="5.5" fill="#F4F2EC"/><path d="M7 24c0-7 4-10 9-10s9 3 9 10z" fill="#DAD6CC"/><path d="M5 25h22v5H5z" fill="#A6A298"/>'),
    sack: svg('<path d="M12 9c-7 5-9 12-7 17 2 4 20 4 22 0 2-5 0-12-7-17z" fill="#D9A95F"/><path d="M11 3l5 3 5-3-1 6h-8z" fill="#A87A38"/>'),
    life: svg('<path d="M2 11c5-4 23-4 28 0 0 8-5 12-9 12-3 0-3-4-5-4s-2 4-5 4c-4 0-9-4-9-12z" fill="#FFC94D"/><ellipse cx="9.5" cy="14.5" rx="3.3" ry="2.3" fill="#141A2E"/><ellipse cx="22.5" cy="14.5" rx="3.3" ry="2.3" fill="#141A2E"/>'),
  };
  for (const kind of ['guard', 'burglar']) for (const [id, w] of Object.entries(window.SF_WORDS[kind])) w.icon = window.SF_ICONS[id];
})();
