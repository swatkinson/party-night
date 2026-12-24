// Frostbite Fort: every number the rules use. The map is in TV stage units (1600×900).
// After changing a number, run `node games/frostbite/design/simulate.js` to see how pretend teams fare.

const MAX_PLAYERS = 10;
const NAME_MAX = 14;
const TICK = 0.05; // seconds of game time per simulation step

// The penguins' trail: from the ice holes in the sea on the left to the igloo on the right
const PATH = [
  [-40, 560], [270, 560], [270, 230], [630, 230], [630, 720], [980, 720], [980, 270], [1290, 270], [1290, 560], [1440, 560],
];
const IGLOO = { x: 1488, y: 560, r: 84 };

// Build pads. The number on each pad is its index + 1, on the TV and on the phones.
const SLOTS = [
  [150, 440], [160, 690], [450, 120], [450, 360], [450, 520], [450, 680],
  [805, 190], [805, 385], [805, 565], [805, 812], [1135, 150], [1135, 410],
  [1135, 590], [1135, 780], [1440, 400], [1440, 740],
];

// Towers: each level is [cost, stats]. Level 1's cost is the build price; later ones are upgrade prices.
const TOWERS = {
  snowballer: {
    name: 'Snowballer', blurb: 'Lobs snowballs at the lead penguin. Cheap and cheerful.', icon: '⚪',
    levels: [
      { cost: 60, dmg: 12, every: 0.9, range: 200 },
      { cost: 70, dmg: 22, every: 0.75, range: 220 },
      { cost: 130, dmg: 40, every: 0.55, range: 250 },
    ],
  },
  frost: {
    name: 'Frost Fan', blurb: 'Blasts freezing wind. Slows every penguin in range.', icon: '🌀',
    levels: [
      { cost: 80, dmg: 4, every: 0.5, range: 150, slow: 0.4 },
      { cost: 90, dmg: 8, every: 0.5, range: 170, slow: 0.55 },
      { cost: 150, dmg: 14, every: 0.5, range: 195, slow: 0.68 },
    ],
  },
  mortar: {
    name: 'Snow Mortar', blurb: 'Huge slow snowbombs that splat whole crowds.', icon: '💣',
    levels: [
      { cost: 110, dmg: 30, every: 2.2, range: 300, splash: 75 },
      { cost: 120, dmg: 55, every: 2.0, range: 330, splash: 90 },
      { cost: 210, dmg: 100, every: 1.7, range: 360, splash: 105 },
    ],
  },
  aurora: {
    name: 'Aurora Lamp', blurb: 'A northern-lights beam that melts big penguins. Ignores armour.', icon: '🌈',
    levels: [
      { cost: 150, dps: 34, range: 210 },
      { cost: 160, dps: 64, range: 235 },
      { cost: 270, dps: 120, range: 265 },
    ],
  },
};
const SELL_BACK = 0.6; // share of everything spent on a tower that the builder gets back

// Zombie penguins. hp is scaled by the wave, the team size and the difficulty.
const ENEMIES = {
  shambler: { name: 'Shambler', hp: 42, speed: 70, bounty: 4, bite: 1, r: 20, blurb: 'Slow, hungry, endless.' },
  slider: { name: 'Belly Slider', hp: 26, speed: 135, bounty: 4, bite: 1, r: 18, blurb: 'Zooms along on its belly.' },
  puffling: { name: 'Puffling', hp: 13, speed: 88, bounty: 1, bite: 1, r: 12, blurb: 'Tiny, fluffy, arrives in swarms.' },
  brute: { name: 'Emperor Brute', hp: 260, speed: 42, bounty: 15, bite: 3, r: 30, armour: 5, blurb: 'Huge and armoured. Snowballs barely dent it.' },
  king: { name: 'The Thawed King', hp: 3600, speed: 26, bounty: 150, bite: 20, r: 46, armour: 8, blurb: 'Back from the deep freeze. Do not let him in.' },
};

// Waves: groups of [type, count, gap between spawns (s), start time (s)]
const WAVES = [
  { name: 'Something stirs in the ice', groups: [['shambler', 10, 1.6, 0]] },
  { name: 'Here come the sliders', groups: [['shambler', 12, 1.3, 0], ['slider', 5, 1.4, 8]] },
  { name: 'Puffling swarm!', groups: [['shambler', 10, 1.4, 0], ['puffling', 14, 0.25, 6], ['slider', 6, 1.0, 14]] },
  { name: 'The Emperor Brutes', groups: [['shambler', 14, 1.1, 0], ['brute', 2, 6, 6], ['slider', 8, 0.8, 16]] },
  { name: 'The Long Waddle', groups: [['brute', 4, 4, 0], ['puffling', 24, 0.2, 5], ['shambler', 16, 0.8, 10], ['puffling', 16, 0.2, 22]] },
  { name: 'Slider rush', groups: [['slider', 26, 0.45, 0], ['shambler', 12, 0.9, 6], ['brute', 2, 3, 14]] },
  { name: 'Brute force', groups: [['brute', 6, 2.6, 0], ['shambler', 18, 0.7, 4], ['puffling', 20, 0.18, 12], ['slider', 10, 0.5, 18]] },
  { name: 'Whiteout', groups: [['puffling', 40, 0.15, 0], ['slider', 22, 0.4, 6], ['brute', 7, 2.2, 10], ['shambler', 20, 0.6, 14]] },
  { name: 'Everything, all at once', groups: [['shambler', 26, 0.5, 0], ['brute', 9, 1.8, 4], ['slider', 24, 0.35, 10], ['puffling', 30, 0.15, 16], ['brute', 4, 1.5, 22]] },
  { name: 'The Thawed King', groups: [['shambler', 16, 0.6, 0], ['king', 1, 1, 6], ['brute', 8, 2, 8], ['slider', 20, 0.4, 14], ['puffling', 30, 0.15, 20]] },
];

const DIFFICULTY = {
  cozy: { label: 'Cozy', hp: 0.7 },
  normal: { label: 'Normal', hp: 1 },
  blizzard: { label: 'Blizzard', hp: 1.35 },
};

const RULES = {
  iglooHp: 30,
  startFish: 150, // each player's starting fish
  lateFish: (wave) => 150 + 45 * wave, // fish for someone who joins mid-game
  waveBonus: (wave) => 20 + 6 * wave, // fish for every player when a wave is cleared
  firstBreak: 22, // seconds to build before wave 1
  breakTime: 12, // seconds between waves
  hpPerWave: 0.38, // penguin health grows this much per wave
  // and by team size: more players means more fish and more arms, but the 16 pads run out for big teams
  teamHp: [0.85, 1.85, 2.7, 3.55, 4.1, 4.65, 5.2, 5.75, 6.3, 6.85],
  // Thrown snowballs: every player has one hand, upgraded from the Fort menu
  throw: {
    cooldown: 0.9, flight: 0.45,
    levels: [{ dmg: 10, splash: 48 }, { cost: 60, dmg: 22, splash: 58 }, { cost: 130, dmg: 40, splash: 72 }],
  },
  repair: { cost: 50, hp: 5 },
  // Cocoa Rush: anyone buys it during a wave and every tower works faster for a while (it stacks)
  cocoa: { cost: 120, secs: 12, boost: 1.4, max: 36 },
  // The avalanche: kills fill the meter; then most of the team holds their buttons together
  avalanche: { kills: 70, hold: 1.5, share: 0.75, dmg: 260, freeze: 3 },
};

module.exports = { MAX_PLAYERS, NAME_MAX, TICK, PATH, IGLOO, SLOTS, TOWERS, SELL_BACK, ENEMIES, WAVES, DIFFICULTY, RULES };
