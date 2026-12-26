// The catalog's numbers: everything a player can buy and burn, and the combos. The rules read only this,
// so they are the same in every theme. The names, blurbs and jokes are in lib/themes/, and the TV and
// phone draw each item by its id (public/items-*.js): an id added here needs both, in every theme.
//
// Ids are stable and shared by the themes, so switching the theme turns each item into its twin
// (id 'fruitcake' is a fruitcake at Christmas and a Mystery Casserole in the classic theme).
//
// cost and reward are in the currency (coal or charcoal). Burning always pays back more than the item
// cost, so nobody goes broke just by playing; combos are where the real money is. ship is the delivery
// time in seconds. burn is how long the item sits in the fire on the TV, in seconds. fx names the TV's
// special effect.

const ITEMS = [
  // ---------- Tier 1: the basics ----------
  { id: 'fruitcake', tier: 1, cost: 4, reward: 7, ship: 4, burn: 22, fx: 'stubborn' },
  { id: 'sweater', tier: 1, cost: 3, reward: 5, ship: 3, burn: 9, fx: 'wool' },
  { id: 'candycane', tier: 1, cost: 1, reward: 2, ship: 2, burn: 5, fx: 'peppermint' },
  { id: 'coal', tier: 1, cost: 2, reward: 2, ship: 2, burn: 30, fx: 'coal' },
  { id: 'chestnuts', tier: 1, cost: 2, reward: 4, ship: 3, burn: 8, fx: 'pop' },
  { id: 'tinsel', tier: 1, cost: 2, reward: 3, ship: 2, burn: 4, fx: 'sparkle' },
  { id: 'receipt', tier: 1, cost: 1, reward: 3, ship: 1, burn: 3, fx: 'paper' },
  { id: 'mistletoe', tier: 1, cost: 2, reward: 4, ship: 3, burn: 5, fx: 'leafy' },
  { id: 'letter', tier: 1, cost: 1, reward: 3, ship: 0, burn: 6, fx: 'letter', custom: 'text' },
  { id: 'doodle', tier: 1, cost: 2, reward: 4, ship: 0, burn: 7, fx: 'paper', custom: 'drawing' },
  // ---------- Tier 2: unlocked by finding combos or burning enough stuff ----------
  { id: 'gingerbread', tier: 2, cost: 4, reward: 7, ship: 5, burn: 8, fx: 'scream' },
  { id: 'snowglobe', tier: 2, cost: 5, reward: 8, ship: 6, burn: 6, fx: 'steam' },
  { id: 'santa', tier: 2, cost: 5, reward: 9, ship: 6, burn: 9, fx: 'hoho' },
  { id: 'reindeer', tier: 2, cost: 6, reward: 10, ship: 7, burn: 10, fx: 'sing' },
  { id: 'photo', tier: 2, cost: 3, reward: 6, ship: 4, burn: 5, fx: 'paper' },
  { id: 'lights', tier: 2, cost: 4, reward: 7, ship: 5, burn: 7, fx: 'lights' },
  // ---------- Tier 3: the big stuff ----------
  { id: 'eggnog', tier: 3, cost: 6, reward: 11, ship: 8, burn: 5, fx: 'whoosh' },
  { id: 'fireworks', tier: 3, cost: 8, reward: 14, ship: 9, burn: 4, fx: 'boom' },
  { id: 'snowman', tier: 3, cost: 6, reward: 10, ship: 8, burn: 8, fx: 'melt' },
  { id: 'elf', tier: 3, cost: 7, reward: 12, ship: 8, burn: 9, fx: 'watch' },
  { id: 'inflatable', tier: 3, cost: 7, reward: 13, ship: 9, burn: 6, fx: 'inflate' },
  { id: 'tree', tier: 3, cost: 10, reward: 18, ship: 12, burn: 14, fx: 'tree' },
];

// A combo happens when every item in it is in the fire at once, from anyone in the room. The names (in
// lib/themes/) are the only hint the phones get until a combo is found.
const COMBOS = [
  { id: 'unwanted', items: ['fruitcake', 'coal'], bonus: 12 },
  { id: 'naughty', items: ['coal', 'letter'], bonus: 10 },
  { id: 'nocredit', items: ['receipt', 'sweater'], bonus: 10 },
  { id: 'kiss', items: ['mistletoe', 'letter'], bonus: 12 },
  { id: 'rainbow', items: ['candycane', 'tinsel'], bonus: 8 },
  { id: 'roast', items: ['chestnuts', 'sweater'], bonus: 10 },
  { id: 'witness', items: ['gingerbread', 'photo'], bonus: 15 },
  { id: 'silent', items: ['reindeer', 'snowglobe'], bonus: 16 },
  { id: 'sender', items: ['santa', 'letter'], bonus: 14 },
  { id: 'cozy', items: ['sweater', 'snowman'], bonus: 18 },
  { id: 'bark', items: ['candycane', 'tree'], bonus: 20 },
  { id: 'deck', items: ['tinsel', 'lights', 'tree'], bonus: 30 },
  { id: 'liftoff', items: ['santa', 'fireworks'], bonus: 24 },
  { id: 'nogsplosion', items: ['eggnog', 'fireworks'], bonus: 26 },
  { id: 'meltdown', items: ['inflatable', 'snowman'], bonus: 22 },
  { id: 'nowatch', items: ['elf', 'photo'], bonus: 20 },
  { id: 'cancelled', items: ['tree', 'santa', 'letter'], bonus: 40 },
  { id: 'fruitcakebomb', items: ['fruitcake', 'fireworks'], bonus: 25 },
];

// The room unlocks a tier when it has found enough combos, or burned enough things, whichever comes first
const TIERS = [
  null,
  { tier: 1, combos: 0, burned: 0 },
  { tier: 2, combos: 2, burned: 12 },
  { tier: 3, combos: 5, burned: 30 },
];

const START_COAL = 25;
const MAILBOX_MAX = 8; // items a player can hold (bought, shipping or arrived) at once
const REPEAT_BONUS = 3; // coal each for doing a combo the room has already found
const STOKE_COOLDOWN = 6; // seconds between stokes, per player

module.exports = { ITEMS, COMBOS, TIERS, START_COAL, MAILBOX_MAX, REPEAT_BONUS, STOKE_COOLDOWN };
