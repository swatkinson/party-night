// Pictures as SVG, drawn on a 64×64 grid: one per gadget (its id), plus the things gadgets throw.
// They're used on cards and phones as <img>, and in the fight on the canvas.
window.DU_SPRITES = (() => {
  const K = '#2b1d2e';
  const svg = (body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="128" height="128"><g fill="none" stroke="${K}" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round">${body}</g></svg>`;
  const S = {
    popcorn: '<path fill="#fff3d6" d="M14 27c-6-3-5-12 2-13 1-8 12-10 16-4 5-6 16-3 16 5 7 1 8 10 2 13z"/><path fill="#e8574b" d="M12 27h40l-6 31H18z"/><path fill="#fff3d6" stroke="none" d="M22 29h7l1 27h-5zM36 29h7l-4 27h-4z"/><path d="M12 27h40l-6 31H18z"/>',
    scissors: '<path fill="#dfe7ee" d="M61 32 28 24l-4 6 6 5zM61 32 28 40l-4-6 6-5z"/><circle cx="16" cy="20" r="9" stroke-width="7" /><circle cx="16" cy="44" r="9" stroke-width="7"/><circle cx="16" cy="20" r="9" stroke="#e8574b" stroke-width="4"/><circle cx="16" cy="44" r="9" stroke="#e8574b" stroke-width="4"/><circle cx="31" cy="32" r="2" fill="#2b1d2e"/>',
    dryer: '<path fill="#5bb8a6" d="M10 14h30c12 0 12 24 0 24H10c-5-6-5-18 0-24z"/><path fill="#3f8f84" d="m20 38 4 20h12l-3-20z"/><circle cx="37" cy="26" r="6" fill="#fff3d6"/><path d="M53 18h7M54 26h8M53 34h7"/>',
    band: '<path d="M12 40C4 22 22 8 36 14s24 20 14 32-30 8-38-6z" stroke-width="11"/><path d="M12 40C4 22 22 8 36 14s24 20 14 32-30 8-38-6z" stroke="#f2a65a" stroke-width="6"/><path d="M20 24c5-6 11-6 16-4" stroke="#ffe0b0" stroke-width="3"/>',
    umbrella: '<path d="M32 30v22c0 7 10 7 10 0"/><path fill="#8d6cc9" d="M6 32C8 4 56 4 58 32c-5-5-12-5-17 0-5-5-13-5-18 0-5-5-12-5-17 0z"/><path d="M23 32c1-12 5-18 9-21 4 3 8 9 9 21"/>',
    spring: '<path fill="#8a5a44" d="M8 52h48v7H8z"/><path d="M16 50c0-7 32-5 32-12s-32-4-32-11 32-4 32-10" stroke-width="8"/><path d="M16 50c0-7 32-5 32-12s-32-4-32-11 32-4 32-10" stroke="#c9d3dc" stroke-width="4"/><path fill="#e8574b" d="M12 8h40v8H12z"/>',
    static: '<path fill="#ffd84d" d="M36 4 14 36h14l-6 24 28-34H35l9-22z"/>',
    balloon: '<path d="M32 46c-6 6 6 8 0 15"/><path fill="#e8574b" d="M32 4c26 0 20 34 0 42C12 38 6 4 32 4z"/><path fill="#e8574b" d="m28 50 4-5 4 5z"/><path d="M22 14c-4 3-5 8-4 12" stroke="#ffd9d0"/>',
    marble: '<circle cx="32" cy="32" r="25" fill="#7cc7e8"/><path fill="#e8574b" stroke="none" d="M16 42c4-22 26-4 32-24 6 24-20 14-32 24z"/><path fill="#ffd84d" stroke="none" d="M20 48c8-12 24-4 30-18 0 16-16 14-30 18z"/><path d="M17 24c2-5 6-8 11-9" stroke="#fff"/>',
    plane: '<path fill="#fdf6e8" d="M4 14 60 32 4 50l8-18z"/><path fill="#d9cfe8" d="M12 32h48L4 50z"/><path d="M12 32h48"/>',
    bubble: '<path d="M30 40 12 60" stroke-width="8"/><path d="M30 40 12 60" stroke="#f28ab2" stroke-width="4"/><circle cx="39" cy="26" r="20" fill="#bfeaf5" fill-opacity=".75"/><path d="M28 24c1-6 5-9 10-9" stroke="#fff"/><circle cx="12" cy="20" r="6" fill="#bfeaf5"/>',
    sock: '<path fill="#8fbf5a" d="M22 5h22v28c0 5-3 8-7 11L25 55c-10 8-22-3-14-12l11-11z"/><path fill="#fdf6e8" d="M22 5h22v9H22z"/><path d="M23 21h20M22 28h21" stroke="#fdf6e8"/><path fill="#fdf6e8" d="M10 45c-5 8 7 17 15 10l3-3c-8 1-13-4-12-12z"/>',
    iron: '<path d="M20 26c0-14 26-12 28 2" stroke-width="8"/><path d="M20 26c0-14 26-12 28 2" stroke="#e8574b" stroke-width="4"/><path fill="#6f8fd0" d="M4 48c4-16 18-22 30-22h20l5 22z"/><path fill="#dfe7ee" d="M4 48h55v7H4z"/>',
    // thrown things
    kernel: '<path fill="#f2b632" d="M32 8c16 8 22 40 0 48-22-8-16-40 0-48z"/><path fill="#fff3d6" stroke="none" d="M32 40c9 0 9 13 0 14-9-1-9-14 0-14z"/>',
    toast: '<path fill="#c98a4b" d="M12 24C4 8 60 8 52 24v32H12z"/><path fill="#5b3a2c" stroke="none" d="M19 26c-3-9 29-9 26 0v23H19z"/>',
    nozzle: '<path d="M44 6c14 2 14 18 2 20L34 32" stroke-width="13"/><path d="M44 6c14 2 14 18 2 20L34 32" stroke="#8a8fa3" stroke-width="7"/><path fill="#c23b3b" d="M26 26h16l14 24H10z"/><path fill="#1a0f1f" d="M8 50h50v8H8z"/><path d="M16 58v4M26 58v4M36 58v4M46 58v4" stroke="#e9d9c0"/>',
    hook: '<circle cx="32" cy="32" r="16" stroke-width="12"/><circle cx="32" cy="32" r="16" stroke="#f2a65a" stroke-width="6"/>',
  };
  const out = {};
  for (const k in S) out[k] = 'data:image/svg+xml,' + encodeURIComponent(svg(S[k]));
  return out;
})();
