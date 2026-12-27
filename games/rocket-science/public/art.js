// Drawings shared by the TV and the phones: rockets, relics, planets and the board. All original SVG,
// returned as strings. Colours live here so both screens always agree.
window.Art = (() => {
  const SLOTS = ['#ef4b56', '#ff8f2e', '#f7cf2f', '#3fbf6b', '#3f8bf5', '#a45cf0'];
  const SLOT_NAMES = ['Red', 'Orange', 'Yellow', 'Green', 'Blue', 'Purple'];
  const INK = '#120c2e';
  // Each rocket has its own colour, fins and badge, so colour is never the only cue
  const ROCKETS = [
    { name: 'Bubblegum', c: '#ff6fb1', d: '#c43c80', badge: '♥' },
    { name: 'Icicle', c: '#45dbe8', d: '#1b9aa8', badge: '✦' },
    { name: 'Lime', c: '#b9ec3b', d: '#7ba51a', badge: '▲' },
    { name: 'Ghost', c: '#f3f3fb', d: '#a9abc9', badge: '●' },
    { name: 'Tangerine', c: '#ff9d4d', d: '#c9641b', badge: '■' },
    { name: 'Grape', c: '#9d83ff', d: '#6247cf', badge: '★' },
    { name: 'Tomato', c: '#ff6257', d: '#b8322b', badge: '✚' },
    { name: 'Custard', c: '#ffe169', d: '#c9a11f', badge: '◆' },
  ];
  const FINS = [
    'M-17 18C-36 22-36 44-30 52-26 42-20 40-14 40zM17 18C36 22 36 44 30 52 26 42 20 40 14 40z',
    'M-16 12L-38 46-14 40zM16 12L38 46 14 40z',
    'M-17 22L-36 22-30 50-14 40zM17 22L36 22 30 50 14 40z',
    'M-17 20a17 17 0 1 0 4 24zM17 20a17 17 0 1 1-4 24z',
    'M-17 16H-34V50H-24V40H-14zM17 16H34V50H24V40H14z',
    'M-17 14L-40 30-28 34-34 52-14 40zM17 14L40 30 28 34 34 52 14 40z',
    'M-17 20L-34 10-34 44-14 40zM17 20L34 10 34 44 14 40z',
    'M-17 24C-30 16-44 26-36 38-44 46-30 56-14 42zM17 24C30 16 44 26 36 38 44 46 30 56 14 42z',
  ];
  const SPOTS = [[-25, -8, -18], [25, 2, 16], [-24, 24, 10], [24, 30, -12], [15, -30, 22], [-13, -38, -24]]; // where relics get bolted on

  // A rocket pointing up, about 100 × 120 around (0, 0). relics: file names; lit: launch lights that are on
  function rocket(color, { relics = [], flame = false, badge = true } = {}) {
    const r = ROCKETS[color] || ROCKETS[3];
    return `<g stroke="${INK}" stroke-width="3.5" stroke-linejoin="round">
      ${flame ? '<path class="flame" d="M-11 42C-15 58-4 62 0 78 4 62 15 58 11 42z" fill="#ffb02e"/><path class="flame" d="M-6 42C-8 52-2 54 0 64 2 54 8 52 6 42z" fill="#fff3b0" stroke="none"/>' : ''}
      <path d="${FINS[color] || FINS[3]}" fill="${r.d}"/>
      <path d="M-10 38h20l3 9h-26z" fill="#6d7391"/>
      <path d="M0-56C17-42 22-20 20 6 19 20 16 31 12 40h-24C-16 31-19 20-20 6-22-20-17-42 0-56z" fill="${r.c}"/>
      <path d="M0-56C8-49 13-41 16-31h-32C-13-41-8-49 0-56z" fill="${r.d}"/>
      <circle cx="0" cy="-8" r="10.5" fill="#fff"/><circle cx="0" cy="-8" r="7" fill="#8fe0ff" stroke-width="2.5"/>
      <path d="M-13 0C-13 14-10 28-7 35" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="4" stroke-linecap="round"/>
      ${badge ? `<text x="1" y="29" font-size="19" text-anchor="middle" fill="${INK}" stroke="none" font-family="system-ui, sans-serif">${r.badge}</text>` : ''}
      ${relics.map((f, i) => `<g class="bolted" transform="translate(${SPOTS[i][0]} ${SPOTS[i][1]}) rotate(${SPOTS[i][2]})"><image href="relics/${f}" x="-15" y="-15" width="30" height="30"/><circle cx="0" cy="13" r="2" fill="#d8dcec" stroke-width="1.5"/></g>`).join('')}
    </g>`;
  }
  const ship = (color, opts = {}) => `<svg class="ship" viewBox="-50 -64 100 ${opts.flame ? 146 : 124}" aria-hidden="true">${rocket(color, opts)}</svg>`;

  const shade = (hex, by) => '#' + [1, 3, 5].map((i) => Math.max(0, Math.min(255, Math.round(parseInt(hex.slice(i, i + 2), 16) * by))).toString(16).padStart(2, '0')).join('');
  // Six different planets: rings, craters, stripes, storms…
  const MARKS = [
    (c) => `<g fill="${shade(c, 0.75)}"><circle cx="-12" cy="-10" r="8"/><circle cx="13" cy="8" r="10"/><circle cx="-6" cy="19" r="5"/></g>`,
    (c) => `<g fill="none" stroke="${shade(c, 0.78)}" stroke-width="7"><path d="M-40-12q40 12 80 0M-40 12q40 12 80 0"/></g>`,
    (c) => `<path d="M-34-4c14-14 22 8 34-2s20-10 32 0v14c-14-8-20 6-32 6s-20-12-34-4z" fill="${shade(c, 0.8)}"/>`,
    (c) => `<g fill="${shade(c, 0.72)}"><path d="M-30-12l14-14 16 6-4 14-16 6zM4 8l18-6 10 8-8 16-16 2z"/></g>`,
    (c) => `<g fill="none" stroke="#fff" stroke-opacity=".45" stroke-width="5" stroke-linecap="round"><path d="M-28-10h30M-6 2h34M-24 14h26"/></g>`,
    (c) => `<g fill="none" stroke="${shade(c, 0.72)}" stroke-width="6"><circle cx="4" cy="2" r="9"/><circle cx="4" cy="2" r="20"/></g>`,
  ];
  function planet(slot, r = 38) {
    const c = SLOTS[slot];
    const id = `pl${slot}-${r}`;
    return `<g><defs><clipPath id="${id}"><circle r="${r}"/></clipPath><radialGradient id="g${id}" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#fff" stop-opacity=".38"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".45"/></radialGradient></defs>
      <circle r="${r + 9}" fill="${c}" opacity=".16"/><circle r="${r}" fill="${c}"/>
      <g clip-path="url(#${id})"><g transform="scale(${r / 38})">${MARKS[slot](c)}</g></g><circle r="${r}" fill="url(#g${id})" stroke="${INK}" stroke-width="3"/>
      ${slot % 3 === 0 ? `<ellipse rx="${r * 1.45}" ry="${r * 0.32}" fill="none" stroke="${shade(c, 1.3)}" stroke-width="5" transform="rotate(-18)" stroke-dasharray="${r * 2.95} ${r * 1.9}" stroke-dashoffset="${r * -0.12}"/>` : ''}</g>`;
  }

  const HUB = `<g class="hub"><circle r="66" fill="#2a2157" stroke="#5a4aa8" stroke-width="5"/><circle r="56" fill="none" stroke="#ffcf3f" stroke-width="4" stroke-dasharray="9 9"/>
    <g stroke="${INK}" stroke-width="3" stroke-linejoin="round"><path d="M-34 18h68v10h-68z" fill="#5c6388"/><path d="M-26-8h6v26h-6zM20-8h6v26h-6z" fill="#aab2d0"/><path d="M-40-20h80l-5 13h-70z" fill="#ef4b56"/><path d="M-9 0h18v18H-9z" fill="#ffcf3f"/><path d="M-5 4h10v6H-5z" fill="#dff3ff"/><path d="M9 6q8 0 7 8" fill="none"/></g>
    <text y="-27" text-anchor="middle" font-size="19" font-weight="900" fill="#fff" class="disp">SHOP</text><text y="45" text-anchor="middle" font-size="12" font-weight="800" fill="#b9b0ee">FUEL &amp; JUNK</text></g>`;
  const PAD = '<g class="pad"><circle r="74" fill="none" stroke="#fff" stroke-width="6" stroke-dasharray="22 12"/><circle r="88" fill="none" stroke="#ffcf3f" stroke-width="4" opacity=".7"/></g>';
  const HOLE = '<g class="hole"><circle r="27" fill="#000"/><circle class="swirl" r="24" fill="none" stroke="#c58bff" stroke-width="5" stroke-dasharray="26 12"/><circle class="swirl rev" r="15" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="3" stroke-dasharray="12 10"/><circle r="8" fill="#000"/></g>';

  // The board as SVG layers. state: { packs, holes, pad }. Tiles carry data-t for taps and highlights.
  function board({ packs, holes = [], pad = false }) {
    const T = Board.tiles;
    const lines = T.flatMap((t) => t.near.filter((n) => n > t.id && !(t.ring && T[n].ring)).map((n) => `<path d="M${t.x} ${t.y}L${T[n].x} ${T[n].y}"/>`)).join('');
    const icon = (slot, s) => (packs?.[slot] ? `<image href="icons/${packs[slot].icon}.svg" x="${-s / 2}" y="${-s / 2}" width="${s}" height="${s}"/>` : '');
    const tile = (t) => {
      let inside = '';
      if (t.type === 'color') inside = `<rect x="-21" y="-21" width="42" height="42" rx="11" fill="${SLOTS[t.slot]}" stroke="${INK}" stroke-width="3" transform="rotate(${t.angle})"/><g opacity=".92" class="tint">${icon(t.slot, 25)}</g>`;
      else if (t.type === 'rainbow') inside = `<g transform="rotate(${t.angle})"><g clip-path="url(#tileclip)">${SLOTS.map((c, i) => `<rect x="${-24 + i * 8}" y="-24" width="8.5" height="48" fill="${c}"/>`).join('')}</g><rect x="-23" y="-23" width="46" height="46" rx="12" fill="none" stroke="#fff" stroke-width="3.5"/></g>`;
      else if (t.type === 'event') inside = `<rect x="-23" y="-23" width="46" height="46" rx="12" fill="#2a2157" stroke="#ffcf3f" stroke-width="3.5" transform="rotate(${t.angle})"/><text y="11" text-anchor="middle" font-size="31" font-weight="900" fill="#ffcf3f" class="disp">?</text>`;
      else if (t.type === 'planet') inside = `${planet(t.slot)}${icon(t.slot, 34)}`;
      else inside = (pad ? PAD : '') + HUB;
      return `<g class="tile ${t.type}" data-t="${t.id}" transform="translate(${t.x} ${t.y})">${inside}</g>`;
    };
    return `<defs><clipPath id="tileclip"><rect x="-23" y="-23" width="46" height="46" rx="12"/></clipPath></defs>
      <g fill="none" stroke="#4a3f8c" stroke-width="13" stroke-linecap="round"><circle r="250"/>${lines}</g>
      <g fill="none" stroke="#8f82dd" stroke-opacity=".5" stroke-width="2.5" stroke-dasharray="3 11" stroke-linecap="round"><circle r="250"/>${lines}</g>
      ${T.map(tile).join('')}
      <g class="holes">${holes.map((h) => `<g transform="translate(${T[h.tile].x} ${T[h.tile].y})">${HOLE}</g>`).join('')}</g>`;
  }
  // Where each ship on a shared tile sits, as an offset from the tile's centre
  function spread(i, n, tile) {
    if (n === 1) return { x: 0, y: tile.type === 'hub' ? -4 : -10 };
    const r = tile.type === 'hub' ? 42 : Math.min(30, 13 + n * 3);
    const a = (i / n) * Math.PI * 2 - Math.PI / 2;
    return { x: Math.cos(a) * r, y: Math.sin(a) * r * 0.8 - 8 };
  }
  // Power-ups, drawn on a 48 grid
  const POWER = {
    half: ['#8ee34a', '<circle cx="24" cy="24" r="15" fill="none" stroke-width="4"/><path d="M24 9a15 15 0 0 1 0 30z" fill="currentColor" stroke="none"/><path d="M15 24h5" stroke-width="4"/>'],
    reroute: ['#45dbe8', '<path d="M8 16h9l14 17h8M8 33h9l4-5M27 21l4-5h8" stroke-width="4.5" fill="none"/><path d="M36 9l8 7-8 7zM36 26l8 7-8 7z" fill="currentColor" stroke="none"/>'],
    tank: ['#7db8ff', '<rect x="14" y="14" width="20" height="28" rx="9" fill="currentColor" stroke="none"/><path d="M20 13V7h8v6M28 8h8" stroke-width="4" fill="none"/><path d="M19 28h10M24 23v10" stroke="#120c2e" stroke-width="3.5"/>'],
    double: ['#ff9d4d', '<rect x="6" y="17" width="19" height="19" rx="5" fill="currentColor" stroke="none"/><rect x="24" y="8" width="18" height="18" rx="5" fill="none" stroke-width="3.5"/><g fill="#120c2e" stroke="none"><circle cx="12" cy="23" r="2.2"/><circle cx="19" cy="30" r="2.2"/></g><circle cx="33" cy="17" r="2.4" fill="currentColor" stroke="none"/><path d="M30 34q3 4 0 8M37 32q3 4 0 8" stroke-width="3" fill="none"/>'],
    hole: ['#c58bff', '<circle cx="24" cy="24" r="8" fill="#000" stroke="none"/><path d="M24 7a17 17 0 0 1 17 17M24 41A17 17 0 0 1 7 24M24 13a11 11 0 0 0-11 11M24 35a11 11 0 0 0 11-11" stroke-width="4" fill="none"/>'],
    wormhole: ['#ff6fb1', '<path d="M12 8q12 16 0 32M36 8q-12 16 0 32" stroke-width="4.5" fill="none"/><path d="M12 24h24M31 19l6 5-6 5M17 19l-6 5 6 5" stroke-width="3.5" fill="none"/>'],
  };
  const power = (k) => `<svg class="pw" viewBox="0 0 48 48" style="color:${POWER[k][0]}" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><rect x="1.5" y="1.5" width="45" height="45" rx="12" fill="#241b52" stroke-width="2.5"/>${POWER[k][1]}</svg>`;
  // The six relic sockets as a little row of icons
  const sockets = (packs, relics) => packs.map((k, s) => `<span class="socket ${relics.includes(s) ? 'got' : ''}" style="--c:${SLOTS[s]}"><img src="${relics.includes(s) ? `relics/${k.relic.art}` : `icons/${k.icon}.svg`}" alt="${relics.includes(s) ? k.relic.name : k.title}"></span>`).join('');
  const relicFiles = (packs, relics) => relics.map((s) => packs[s].relic.art);
  return { SLOTS, SLOT_NAMES, ROCKETS, rocket, ship, planet, board, spread, sockets, power, relicFiles, shade };
})();
