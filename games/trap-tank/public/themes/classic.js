// The regular theme: a warm summer night, the family away on vacation, two burglars in shorts.
// Same keys as christmas.js (a test checks). The art is plain SVG strings.
(globalThis.THEMES ||= {}).classic = (() => {
  const at = (x, y, k, body) => `<g transform="translate(${x} ${y}) scale(${k})">${body}</g>`;

  // ---------- the burglars, dressed for the weather (230×300, feet at y 292) ----------
  const LOOT = {
    bag: `<path d="M172 128 C140 150 142 212 184 214 C228 216 236 160 204 128 Z" fill="#C79A5B"/><path d="M172 128 C140 150 142 212 184 214 C160 196 160 150 184 128 Z" fill="#A67C42"/>
      <path d="M166 112 L212 110 L204 130 L172 130 Z" fill="#C79A5B"/><rect x="168" y="124" width="40" height="9" rx="4" fill="#6E4A22"/><text x="180" y="186" font-size="38" font-family="Lucky, sans-serif" fill="#6E4A22">$</text>`,
    tv: `<path d="M172 122 L158 96 M184 122 L204 92" stroke="#2A2540" stroke-width="5" stroke-linecap="round"/><rect x="124" y="120" width="104" height="82" rx="12" fill="#2A2540"/><rect x="134" y="130" width="66" height="60" rx="10" fill="#7FE3E0"/>
      <path d="M142 176 L170 138" stroke="#fff" stroke-width="7" stroke-linecap="round" opacity=".6"/><circle cx="213" cy="144" r="5" fill="#FFD43B"/><circle cx="213" cy="162" r="5" fill="#FF5A7E"/>`,
  };
  // Rocco: short, round, moustached, backwards cap, socks with sandals
  const rocco = (carry) => `<svg viewBox="0 0 230 300" width="230" height="300">
    <ellipse cx="112" cy="292" rx="78" ry="8" fill="rgba(0,0,0,.35)"/>
    <path d="M84 238 V276 M138 238 V276" stroke="#E9AE82" stroke-width="22"/>
    <path d="M84 258 V280 M138 258 V280" stroke="#F7F3FF" stroke-width="24"/><path d="M72 262 H96 M126 262 H150" stroke="#2FC4B2" stroke-width="5"/>
    <rect x="66" y="278" width="42" height="14" rx="7" fill="#7A4B2A"/><rect x="122" y="278" width="42" height="14" rx="7" fill="#7A4B2A"/><path d="M80 279 L96 272 M136 279 L152 272" stroke="#7A4B2A" stroke-width="7"/>
    <path d="M56 206 H168 L172 254 H118 L112 236 L106 254 H52 Z" fill="#5B6B3A"/><path d="M60 230 h20 v16 h-20z M144 230 h20 v16 h-20z" fill="#49572D"/>
    <clipPath id="rc"><path d="M66 126 C40 150 40 214 60 224 H164 C184 214 184 150 158 126 Z"/></clipPath>
    <g clip-path="url(#rc)"><rect x="30" y="120" width="170" height="110" fill="#FFF1D6"/><path d="M30 138 H200 M30 170 H200 M30 202 H200" stroke="#FF8A3D" stroke-width="16"/><path d="M34 120 C46 160 44 200 58 230 H30 Z" fill="#000" opacity=".1"/></g>
    <path d="M62 142 C36 158 34 182 52 196" stroke="#E9AE82" stroke-width="18" fill="none" stroke-linecap="round"/><path d="M66 134 L46 156" stroke="#FF8A3D" stroke-width="26" stroke-linecap="round"/>
    ${LOOT[carry]}
    <path d="M160 142 C180 148 184 160 176 170" stroke="#E9AE82" stroke-width="18" fill="none" stroke-linecap="round"/><path d="M156 134 L170 146" stroke="#FF8A3D" stroke-width="26" stroke-linecap="round"/>
    <circle cx="67" cy="96" r="10" fill="#E9AE82"/><ellipse cx="112" cy="92" rx="47" ry="44" fill="#F6C39B"/>
    <path d="M64 78 H160 V94 C152 106 132 106 124 97 H102 C94 106 74 106 64 95 Z" fill="#17123A"/>
    <circle cx="92" cy="89" r="8" fill="#fff"/><circle cx="136" cy="89" r="8" fill="#fff"/><circle cx="95" cy="90" r="4" fill="#17123A"/><circle cx="139" cy="90" r="4" fill="#17123A"/>
    <ellipse cx="116" cy="104" rx="11" ry="9" fill="#FF7A6B"/>
    <path d="M116 112 C104 108 92 112 86 122 C98 128 110 126 116 119 C122 126 136 128 146 122 C140 112 128 108 116 112 Z" fill="#4A2A1C"/>
    <path d="M104 128 q12 6 24 0" stroke="#7A3B2A" stroke-width="4" fill="none" stroke-linecap="round"/>
    <path d="M62 76 C62 26 162 26 162 76 Z" fill="#3E7BFA"/><path d="M112 39 C96 46 92 62 92 76 M112 39 C128 46 134 62 134 76" stroke="#2B5FD0" stroke-width="3" fill="none"/>
    <path d="M66 68 C40 66 26 74 22 84 C40 86 56 84 70 78 Z" fill="#2B5FD0"/><rect x="60" y="68" width="104" height="11" rx="5" fill="#2B5FD0"/><circle cx="112" cy="38" r="5" fill="#2B5FD0"/>
  </svg>`;
  // Dwayne: tall, thin, bucket hat, sun cream on his nose, flip-flops
  const dwayne = (carry) => `<svg viewBox="0 0 230 300" width="230" height="300">
    <ellipse cx="112" cy="292" rx="66" ry="8" fill="rgba(0,0,0,.35)"/>
    <path d="M94 226 V284 M132 226 V284" stroke="#C98B62" stroke-width="15"/>
    <rect x="74" y="284" width="38" height="8" rx="4" fill="#FF5A7E"/><rect x="118" y="284" width="38" height="8" rx="4" fill="#FF5A7E"/><path d="M92 276 L106 285 M130 276 L146 285" stroke="#FFD43B" stroke-width="5" stroke-linecap="round"/>
    <path d="M78 196 H148 L152 250 H118 L113 226 L108 250 H74 Z" fill="#8E5CF0"/><path d="M84 214 l5 5 5 -5 M130 232 l5 5 5 -5 M88 238 l5 5 5 -5 M128 210 l5 5 5 -5" stroke="#FFD43B" stroke-width="4" fill="none"/>
    <clipPath id="dw"><path d="M84 122 C74 150 76 186 78 206 H148 C150 186 152 150 142 122 Z"/></clipPath>
    <g clip-path="url(#dw)"><rect x="60" y="110" width="110" height="100" fill="#FFF1D6"/><path d="M60 132 H170 M60 156 H170 M60 180 H170 M60 204 H170" stroke="#17A89A" stroke-width="12"/></g>
    <path d="M84 134 C58 156 56 180 70 200" stroke="#D99A6E" stroke-width="14" fill="none" stroke-linecap="round"/>
    ${LOOT[carry]}
    <path d="M142 134 C162 142 168 154 162 166" stroke="#D99A6E" stroke-width="14" fill="none" stroke-linecap="round"/>
    <rect x="102" y="106" width="22" height="26" fill="#C98B62"/>
    <circle cx="77" cy="82" r="9" fill="#C98B62"/><rect x="76" y="38" width="74" height="82" rx="34" fill="#E3A87C"/>
    <path d="M74 66 H152 V80 C146 91 130 92 121 83 H107 C98 92 82 91 74 80 Z" fill="#17123A"/>
    <circle cx="97" cy="76" r="7" fill="#fff"/><circle cx="133" cy="76" r="7" fill="#fff"/><circle cx="99" cy="78" r="3.5" fill="#17123A"/><circle cx="135" cy="78" r="3.5" fill="#17123A"/>
    <path d="M116 80 C126 86 128 96 118 97 C110 97 108 92 110 86 Z" fill="#fff"/>
    <path d="M100 107 q8 -6 16 0 t16 0" stroke="#7A3B2A" stroke-width="4" fill="none" stroke-linecap="round"/>
    <path d="M80 48 L88 14 C96 6 130 6 138 14 L146 48 Z" fill="#FFD43B"/><path d="M82 40 H144 L146 50 H79 Z" fill="#FF5A7E"/>
    <path d="M80 47 C62 54 56 62 54 68 C92 58 134 58 172 68 C170 62 164 54 146 47 C126 52 100 52 80 47 Z" fill="#F2B705"/>
  </svg>`;

  // ---------- the garden ----------
  const flamingo = `<path d="M56 98 L52 178 M72 98 L78 178" stroke="#B9B4D0" stroke-width="4" stroke-linecap="round"/>
    <path d="M34 84 C6 66 20 42 36 34 C52 26 52 6 36 5" stroke="#FF6F91" stroke-width="13" fill="none" stroke-linecap="round"/>
    <path d="M26 80 C26 54 58 46 86 60 C104 68 112 78 126 80 C110 98 86 106 62 104 C40 102 26 96 26 80 Z" fill="#FF6F91"/>
    <path d="M46 74 C62 62 88 68 104 84 C88 92 58 94 46 74 Z" fill="#FF4F7B"/><path d="M58 76 C70 72 82 76 92 84" stroke="#FFA6BA" stroke-width="4" fill="none" stroke-linecap="round"/>
    <circle cx="32" cy="12" r="11" fill="#FF6F91"/><path d="M24 6 C12 8 6 18 8 28 C14 26 20 22 26 20 Z" fill="#FFE3B8"/><path d="M8 28 C6 22 8 17 11 14 L17 22 C14 25 11 27 8 28 Z" fill="#17123A"/><circle cx="32" cy="10" r="2.6" fill="#17123A"/>`;
  const pool = `<ellipse cx="130" cy="74" rx="134" ry="12" fill="rgba(0,0,0,.3)"/><path d="M4 28 V60 C4 84 256 84 256 60 V28 Z" fill="#2FB8E6"/>
    <path d="M4 44 C40 66 220 66 256 44 V54 C220 76 40 76 4 54 Z" fill="#FFD43B"/><ellipse cx="130" cy="28" rx="128" ry="22" fill="#7FE3E0"/><ellipse cx="130" cy="31" rx="112" ry="15" fill="#1E86C4"/>
    <path d="M52 30 q12 -6 24 0 M150 36 q14 -6 28 0 M104 25 q10 -5 20 0" stroke="#A8F0F0" stroke-width="3" fill="none" stroke-linecap="round"/>
    <path d="M182 26 C176 12 190 6 196 12 C202 6 212 14 204 20 C214 22 212 32 200 32 H190 C184 32 182 30 182 26 Z" fill="#FFD43B"/><path d="M206 15 l12 3 l-12 4z" fill="#FF8A3D"/><circle cx="200" cy="14" r="2" fill="#17123A"/>`;
  const barbecue = `<path d="M34 82 L20 158 M86 82 L100 158 M60 88 V158" stroke="#4A4468" stroke-width="6" stroke-linecap="round"/><path d="M8 58 C8 104 112 104 112 58 Z" fill="#C93A56"/><path d="M20 78 C34 92 60 94 76 90" stroke="#FF8AA3" stroke-width="5" fill="none" stroke-linecap="round" opacity=".6"/>
    <rect x="2" y="50" width="116" height="10" rx="5" fill="#2A2540"/><path d="M20 46 q9 -14 18 0 M46 46 q9 -14 18 0 M72 46 q9 -14 18 0" stroke="#8A4526" stroke-width="9" fill="none" stroke-linecap="round"/><path d="M112 54 h22" stroke="#C79A5B" stroke-width="8" stroke-linecap="round"/>
    <g class="smoke" fill="#D9D2F5"><circle cx="44" cy="26" r="9"/><circle cx="62" cy="20" r="12"/><circle cx="78" cy="28" r="8"/></g>`;
  const sprinkler = `<g class="spray" fill="none" stroke="#A8F0F0" stroke-width="3.5" stroke-linecap="round" stroke-dasharray="3 12"><path d="M60 60 Q28 -14 -34 62"/><path d="M60 60 Q42 -34 0 62"/><path d="M60 60 Q78 -34 120 62"/><path d="M60 60 Q92 -14 154 62"/></g>
    <path d="M60 58 V72 M42 74 H78" stroke="#FFD43B" stroke-width="7" stroke-linecap="round"/><circle cx="60" cy="57" r="6" fill="#FF8A3D"/>`;
  const house = `<rect x="226" y="24" width="34" height="78" fill="#7C4FA8"/><rect x="220" y="16" width="46" height="13" rx="3" fill="#5C3787"/>
    <path d="M-10 130 L150 6 L310 130 Z" fill="#41307F"/><path d="M-10 130 L150 6 L310 130 H288 L150 24 L12 130 Z" fill="#6A50B4"/>
    <rect x="18" y="126" width="264" height="206" fill="#5B4AA0"/><path d="M18 150 H282 M18 176 H282 M18 202 H282 M18 228 H282 M18 254 H282 M18 280 H282 M18 306 H282" stroke="#4F4090" stroke-width="3"/>
    <circle cx="150" cy="82" r="21" fill="#FFD98A"/><path d="M150 61 V103 M129 82 H171" stroke="#41307F" stroke-width="5"/>
    <g stroke="#E9E2FF" stroke-width="6"><rect x="48" y="152" width="62" height="56" fill="#FFD98A"/><path d="M79 152 V208 M48 180 H110"/><rect x="190" y="152" width="62" height="56" fill="#2C2362"/><path d="M221 152 V208 M190 180 H252"/><rect x="190" y="242" width="62" height="56" fill="#FFD98A"/><path d="M221 242 V298 M190 270 H252"/></g>
    <path d="M30 236 H146 L156 252 H20 Z" fill="#FF6F91"/><path d="M30 252 V332 M146 252 V332" stroke="#E9E2FF" stroke-width="7"/><rect x="62" y="262" width="52" height="70" rx="4" fill="#17A89A"/><circle cx="104" cy="299" r="4" fill="#FFD43B"/>
    <rect x="18" y="330" width="146" height="10" fill="#8F80D8"/>`;
  const tree = '<path d="M-6 0 L-3 -70 H7 L10 0 Z" fill="#241A4E"/><path d="M-60 -76 C-78 -122 -30 -136 -26 -146 C-16 -182 40 -176 42 -142 C84 -136 80 -76 40 -72 C16 -56 -40 -56 -60 -76 Z" fill="#241A4E"/>';
  const fence = (x0, x1, y) => `<path d="M${x0} ${y + 18} H${x1} M${x0} ${y + 44} H${x1}" stroke="#3A2D70" stroke-width="8"/>${Array.from({ length: Math.ceil((x1 - x0) / 40) }, (_, i) => `<path d="M${x0 + i * 40} ${y + 62} V${y + 8} l11 -12 l11 12 V${y + 62} Z" fill="#45377F"/>`).join('')}`;
  const moon = (x, y, r) => `<circle class="halo" cx="${x}" cy="${y}" r="${r * 2.6}" fill="url(#halo)"/><circle cx="${x}" cy="${y}" r="${r}" fill="#FFF1C9"/><g fill="#F3DBA0"><circle cx="${x - r * 0.35}" cy="${y - r * 0.2}" r="${r * 0.2}"/><circle cx="${x + r * 0.3}" cy="${y + r * 0.35}" r="${r * 0.26}"/><circle cx="${x + r * 0.42}" cy="${y - r * 0.36}" r="${r * 0.12}"/><circle cx="${x - r * 0.2}" cy="${y + r * 0.52}" r="${r * 0.1}"/></g>`;
  // Random-looking but the same every time, so nothing jumps when the page reloads
  const rand = (n) => { const v = Math.sin(n * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); };
  const scatter = (n, w, h, y0, dot) => Array.from({ length: n }, (_, i) => dot(Math.round(rand(i * 2 + 1) * w), Math.round(y0 + rand(i * 2 + 2) * h), i)).join('');
  const stars = (n, w, h) => scatter(n, w, h, 0, (x, y, i) => `<circle cx="${x}" cy="${y}" r="${1.2 + i % 3 * 0.6}" fill="#FFF6DD" opacity="${0.35 + i % 4 * 0.15}"/>`);
  const fireflies = (n, w, h, y0) => scatter(n, w, h, y0, (x, y, i) => `<g class="firefly" style="animation-delay:-${(i * 1.7) % 9}s;animation-duration:${7 + i % 4}s"><circle cx="${x}" cy="${y}" r="13" fill="url(#fly)"/><circle cx="${x}" cy="${y}" r="3" fill="#F9FF9E"/></g>`);
  const defs = `<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#17123A"/><stop offset=".55" stop-color="#35246E"/><stop offset=".86" stop-color="#7A3B86"/><stop offset="1" stop-color="#C2567F"/></linearGradient>
    <linearGradient id="lawn" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1F6B66"/><stop offset="1" stop-color="#0E3A47"/></linearGradient>
    <radialGradient id="halo"><stop offset="0" stop-color="#FFE9A8" stop-opacity=".5"/><stop offset="1" stop-color="#FFE9A8" stop-opacity="0"/></radialGradient>
    <radialGradient id="fly"><stop offset="0" stop-color="#EFFF7A" stop-opacity=".75"/><stop offset="1" stop-color="#EFFF7A" stop-opacity="0"/></radialGradient></defs>`;

  // Groups fade by screen (see `.sc-…` in style.css): "yard" is the garden junk, "lobby" the full scene
  const tvScene = `<svg class="scenery" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMax slice">${defs}
    <rect width="1600" height="900" fill="url(#sky)"/>${stars(70, 1600, 560)}
    <g class="sc-lobby">${moon(1240, 250, 74)}</g>
    <path d="M0 770 C120 690 260 730 380 712 C520 690 640 744 800 726 C980 704 1080 738 1240 716 C1380 698 1500 726 1600 706 V900 H0 Z" fill="#2E2160"/>
    ${at(214, 790, 1.15, tree)}${at(705, 786, 0.9, tree)}${at(1010, 790, 1.05, tree)}
    ${fence(-10, 1620, 734)}
    <path d="M0 792 C300 770 620 802 900 786 C1180 772 1400 796 1600 780 V900 H0 Z" fill="url(#lawn)"/>
    ${scatter(60, 1600, 84, 806, (x, y) => `<path d="M${x} ${y} l-4 -11 M${x} ${y} l1 -14 M${x} ${y} l6 -10" stroke="#2F8A78" stroke-width="2.5" stroke-linecap="round" opacity=".7"/>`)}
    <g class="sc-lobby">${at(1262, 452, 1.04, house)}</g>
    <g class="sc-yard">${at(24, 704, 0.92, flamingo)}${at(196, 742, '-.72 .72', flamingo)}${at(238, 808, 0.92, pool)}${at(1448, 716, 1, barbecue)}</g>
    <g class="sc-lobby">${at(930, 800, 1, sprinkler)}${at(1050, 726, 0.52, dwayne('tv'))}${at(1150, 736, 0.5, rocco('bag'))}</g>
    ${fireflies(16, 1560, 380, 460)}</svg>`;
  const phoneScene = `<svg class="scenery" viewBox="0 0 390 844" preserveAspectRatio="xMidYMax slice">${defs}
    <rect width="390" height="844" fill="url(#sky)"/>${stars(34, 390, 520)}
    <path d="M0 716 C60 680 130 708 200 694 C270 682 330 706 390 690 V844 H0 Z" fill="#2E2160"/>${at(330, 716, 0.8, tree)}${fence(-10, 400, 690)}
    <path d="M0 746 C120 732 260 754 390 738 V844 H0 Z" fill="url(#lawn)"/>
    <g class="sc-lobby">${at(18, 656, 0.86, flamingo)}${at(136, 768, 0.88, pool)}</g>
    ${fireflies(9, 370, 300, 420)}</svg>`;

  return {
    chrome: '#17123A',
    words: {
      premise: "It's a warm summer night, the family is away on vacation, and two burglars hit the house at midnight. Draw a trap for your room, pitch it to the Den, and pray they build yours.",
      roundsIcon: '🌙',
      finalTag: 'THE MORNING AFTER',
      savedIcon: '🌅',
      saved: 'The house is saved',
    },
    burst: { fill: '#FFD43B', ink: '#FF3D6E' },
    burglars: { sneak: rocco('bag'), loot: [dwayne('tv'), rocco('bag')] },
    backdrop: { tv: tvScene, phone: phoneScene },
    sounds: { brief: 'tiptoe', ambience: 'crickets' },
  };
})();
