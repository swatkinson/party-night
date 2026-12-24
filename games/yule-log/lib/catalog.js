// The Krampus & Daughters catalog: everything a player can buy and burn, and the combos.
// The TV and phone draw each item by its id (public/items.js), so an id added here needs a drawing there.
//
// cost and reward are in coal. Burning always pays back more than the item cost, so nobody goes broke
// just by playing; combos are where the real coal is. ship is how long the reindeer take, in seconds.
// burn is how long the item sits in the fire on the TV, in seconds. fx names the TV's special effect.
// lines are ticker quips: {p} is the player's name.

const ITEMS = [
  // ---------- Tier 1: the basics ----------
  {
    id: 'fruitcake', name: 'Fruitcake', tier: 1, cost: 4, reward: 7, ship: 4, burn: 22, fx: 'stubborn',
    blurb: 'Dense enough to have its own weather. Has been regifted since 1987.',
    lines: ['{p} burned a fruitcake. It is still mostly there.', 'The fruitcake has been in the fire for a while now. It does not care.', '{p} tried to burn a fruitcake. The fruitcake is winning.'],
  },
  {
    id: 'sweater', name: 'Ugly Sweater', tier: 1, cost: 3, reward: 5, ship: 3, burn: 9, fx: 'wool',
    blurb: 'Hand-knitted by an aunt with a grudge. Features a reindeer with too many legs.',
    lines: ['{p} burned an ugly sweater. Aunt Carol must never know.', 'The reindeer on {p}\'s sweater is finally at peace.', '{p} burned a sweater. It smells like a wet sheep on fire, because it is.'],
  },
  {
    id: 'candycane', name: 'Candy Cane', tier: 1, cost: 1, reward: 2, ship: 2, burn: 5, fx: 'peppermint',
    blurb: 'Minty. Sticky. Somehow already on the couch before you opened it.',
    lines: ['{p} burned a candy cane. The fireplace smells like toothpaste.', 'A candy cane melts. The fire is now minty fresh.', '{p} threw a candy cane. Somewhere a dentist smiles.'],
  },
  {
    id: 'coal', name: 'Lump of Coal', tier: 1, cost: 2, reward: 2, ship: 2, burn: 30, fx: 'coal',
    blurb: 'Returned by a very naughty child. Pays for itself, which is more than the child does.',
    lines: ['{p} threw coal into the fire. Bold. Useless, but bold.', '{p} is fuelling the fire the old-fashioned way.', 'The coal glows smugly. It has been here before.'],
  },
  {
    id: 'chestnuts', name: 'Bag of Chestnuts', tier: 1, cost: 2, reward: 4, ship: 3, burn: 8, fx: 'pop',
    blurb: 'For roasting. Do not stand directly in front of the fireplace.',
    lines: ['{p}\'s chestnuts are roasting on an open fire. As advertised.', 'POP. POP. {p} has started a chestnut war.', 'A chestnut leaves the fireplace at high speed. {p} denies everything.'],
  },
  {
    id: 'tinsel', name: 'Tinsel', tier: 1, cost: 2, reward: 3, ship: 2, burn: 4, fx: 'sparkle',
    blurb: 'Gets everywhere. You will be finding this in June. Unless.',
    lines: ['{p} burned tinsel. The fire is now fabulous.', 'The fire sparkles like a disco ball that made bad choices.', '{p} burned tinsel. There is still some in the carpet. There always will be.'],
  },
  {
    id: 'receipt', name: 'Gift Receipt', tier: 1, cost: 1, reward: 3, ship: 1, burn: 3, fx: 'paper',
    blurb: 'Your only way out. Burning it means you are keeping the gift forever.',
    lines: ['{p} burned a gift receipt. There is no going back now.', '{p} has made a commitment. To a gift. Forever.', 'A gift receipt curls up and dies. So does all hope of a refund.'],
  },
  {
    id: 'mistletoe', name: 'Mistletoe', tier: 1, cost: 2, reward: 4, ship: 3, burn: 5, fx: 'leafy',
    blurb: 'Burn it before Gary from accounting finds it.',
    lines: ['{p} burned the mistletoe. Gary from accounting is devastated.', 'Mistletoe goes up in smoke. Everyone relaxes a little.', '{p} burned the mistletoe. Nobody is kissing anybody tonight.'],
  },
  {
    id: 'letter', name: 'Letter to Santa', tier: 1, cost: 1, reward: 3, ship: 0, burn: 6, fx: 'letter', custom: 'text',
    blurb: 'Write anything. Your wishes, your grievances, your neighbour\'s Wi-Fi password. Then burn it.',
    lines: ['{p} sent a letter to Santa. By fire. That\'s how it works now.', '{p}\'s letter is on its way to the North Pole, in the form of smoke.', 'Santa has received {p}\'s letter. He has some notes.'],
  },
  {
    id: 'doodle', name: 'Doodle', tier: 1, cost: 2, reward: 4, ship: 0, burn: 7, fx: 'paper', custom: 'drawing',
    blurb: 'Draw something that deserves to burn. We are not asking questions.',
    lines: ['{p} drew something and set it on fire. Art is like that.', 'An original {p}. Priceless. Well, it was.', '{p}\'s masterpiece is now a cautionary tale.'],
  },

  // ---------- Tier 2: unlocked by finding combos or burning enough stuff ----------
  {
    id: 'gingerbread', name: 'Gingerbread Man', tier: 2, cost: 4, reward: 7, ship: 5, burn: 8, fx: 'scream',
    blurb: 'Fresh from the oven. Has opinions about going back in.',
    lines: ['{p} burned a gingerbread man. He was not quiet about it.', '"NOT THE GUMDROP BUTTONS" — a gingerbread man, moments ago', 'Run, run, as fast as you... no, he\'s in the fire. {p} did that.'],
  },
  {
    id: 'snowglobe', name: 'Snow Globe', tier: 2, cost: 5, reward: 8, ship: 6, burn: 6, fx: 'steam',
    blurb: 'A tiny village, trapped in a tiny blizzard, forever. Set them free.',
    lines: ['{p} threw a snow globe on the fire. The tiny village has been evacuated.', 'HSSSSSS. {p}\'s snow globe is fighting back.', 'The tiny village in the snow globe is having a very different winter now.'],
  },
  {
    id: 'santa', name: 'Tiny Santa Figurine', tier: 2, cost: 5, reward: 9, ship: 6, burn: 9, fx: 'hoho',
    blurb: 'Hand-painted ceramic. Watches you from the shelf. Ho ho ho.',
    lines: ['{p} burned a tiny Santa. Ho ho nooooo.', 'Tiny Santa is coming down the chimney. The wrong way. {p} is responsible.', '{p} put Santa in the fire. Bold move, five days before... oh. Today. Bold.'],
  },
  {
    id: 'reindeer', name: 'Singing Reindeer Toy', tier: 2, cost: 6, reward: 10, ship: 7, burn: 10, fx: 'sing',
    blurb: 'Battery-powered. Sings one song. Will not stop singing that song.',
    lines: ['{p} burned the singing reindeer. It sang until the very end.', 'The singing reindeer is slowing down. Thank you, {p}.', 'The reindeer\'s song is getting... lower... and... lower...'],
  },
  {
    id: 'photo', name: 'Office Party Photo', tier: 2, cost: 3, reward: 6, ship: 4, burn: 5, fx: 'paper',
    blurb: 'The only evidence of what happened by the photocopier. Destroy it.',
    lines: ['{p} burned the office party photo. HR thanks you for your discretion.', 'The evidence is gone. {p} was never by the photocopier.', 'What happens at the office party stays in the fireplace.'],
  },
  {
    id: 'lights', name: 'Tangled Lights', tier: 2, cost: 4, reward: 7, ship: 5, burn: 7, fx: 'lights',
    blurb: 'One bulb is broken, so none of them work. Nobody knows which bulb.',
    lines: ['{p} burned the tangled lights. Finally, they all light up.', 'The lights are working! Briefly! On fire!', '{p} solved the tangled lights problem permanently.'],
  },

  // ---------- Tier 3: the big stuff ----------
  {
    id: 'eggnog', name: 'Extra-Strong Eggnog', tier: 3, cost: 6, reward: 11, ship: 8, burn: 5, fx: 'whoosh',
    blurb: 'Uncle Rick\'s recipe. Mostly not egg. Mostly not nog. Highly flammable.',
    lines: ['{p} threw Uncle Rick\'s eggnog into the fire. WHOOSH.', 'Eyebrows are optional. {p} burned the eggnog.', 'The eggnog was 80 percent rum. The fire is now 80 percent fire.'],
  },
  {
    id: 'fireworks', name: 'Crate of Fireworks', tier: 3, cost: 8, reward: 14, ship: 9, burn: 4, fx: 'boom',
    blurb: 'Labelled "DO NOT PUT IN FIRE" in eleven languages. We only read one.',
    lines: ['{p} put fireworks in the fire. Happy New Year, a week early.', 'BOOM. {p} would like everyone to know it was worth it.', '{p}\'s fireworks went off. The cat has left the building.'],
  },
  {
    id: 'snowman', name: 'Snowman', tier: 3, cost: 6, reward: 10, ship: 8, burn: 8, fx: 'melt',
    blurb: 'Comes with a carrot nose and a deep sense of dread.',
    lines: ['{p} put a snowman in the fireplace. He knew. He always knew.', 'The snowman is melting. His last words: "worth it".', 'A carrot and two lumps of coal are all that remain. {p} did this.'],
  },
  {
    id: 'elf', name: 'Surveillance Elf', tier: 3, cost: 7, reward: 12, ship: 8, burn: 9, fx: 'watch',
    blurb: 'He sees you when you\'re sleeping. He knows when you\'re awake. Not for much longer.',
    lines: ['{p} burned the surveillance elf. He saw it coming. He sees everything.', 'The elf is still watching. From inside the fire. Staring.', 'The surveillance elf has filed his final report. {p} is on the naughty list.'],
  },
  {
    id: 'inflatable', name: 'Neighbour\'s Inflatable Snowman', tier: 3, cost: 7, reward: 13, ship: 9, burn: 6, fx: 'inflate',
    blurb: 'Twelve feet tall. Hums all night. The neighbour will assume it blew away.',
    lines: ['{p} burned the neighbour\'s inflatable snowman. It blew away. In the wind. Yes.', 'The inflatable snowman got bigger, and bigger, and then {p} had a problem.', 'POP. The neighbour\'s lawn is quiet for the first time since November.'],
  },
  {
    id: 'tree', name: 'Christmas Tree', tier: 3, cost: 10, reward: 18, ship: 12, burn: 14, fx: 'tree',
    blurb: 'The whole thing. Ornaments, star and all. You were going to take it down in March anyway.',
    lines: ['{p} put the entire Christmas tree in the fireplace. Someone had to.', 'The tree is in the fire. The ornaments are in the fire. The star is in the fire. {p} is a legend.', 'O Christmas tree, O Christmas tree, how brightly burn thy branches.'],
  },
];

// A combo happens when every item in it is in the fire at once, from anyone in the room. The names are
// the only hint the phones get until a combo is found.
const COMBOS = [
  { id: 'unwanted', name: 'The Two Least Wanted Gifts', items: ['fruitcake', 'coal'], bonus: 12,
    line: 'Fruitcake and coal, together at last. Nobody wanted either of you.' },
  { id: 'naughty', name: 'Naughty List', items: ['coal', 'letter'], bonus: 10,
    line: 'A letter to Santa, answered instantly. The answer is coal.' },
  { id: 'nocredit', name: 'Store Credit Denied', items: ['receipt', 'sweater'], bonus: 10,
    line: 'No receipt, no sweater, no regrets.' },
  { id: 'kiss', name: 'Kiss and Tell', items: ['mistletoe', 'letter'], bonus: 12,
    line: 'A love letter and the mistletoe. Somebody\'s secret crush just went up in smoke.' },
  { id: 'rainbow', name: 'Candy-Striped Disco', items: ['candycane', 'tinsel'], bonus: 8,
    line: 'Peppermint and sparkle. The fire has never been this festive.' },
  { id: 'roast', name: 'An Open Fire', items: ['chestnuts', 'sweater'], bonus: 10,
    line: 'Chestnuts roasting, Aunt Carol\'s sweater toasting.' },
  { id: 'witness', name: 'Witness Protection', items: ['gingerbread', 'photo'], bonus: 15,
    line: 'The gingerbread man saw what happened at the office party. Not any more.' },
  { id: 'silent', name: 'Silent Night', items: ['reindeer', 'snowglobe'], bonus: 16,
    line: 'The singing reindeer is finally, gloriously quiet.' },
  { id: 'sender', name: 'Return to Sender', items: ['santa', 'letter'], bonus: 14,
    line: 'Tiny Santa delivered the letter personally. Into the flames.' },
  { id: 'cozy', name: 'Sweater Weather', items: ['sweater', 'snowman'], bonus: 18,
    line: 'The snowman finally got a sweater. He is now very, very warm.' },
  { id: 'bark', name: 'Peppermint Bark', items: ['candycane', 'tree'], bonus: 20,
    line: 'Candy cane plus tree bark. The fireplace has become a confectionery.' },
  { id: 'deck', name: 'Deck the Halls', items: ['tinsel', 'lights', 'tree'], bonus: 30,
    line: 'Fully decorated. Fully on fire. Fa la la la la.' },
  { id: 'liftoff', name: 'Santa Achieves Orbit', items: ['santa', 'fireworks'], bonus: 24,
    line: 'Tiny Santa has left the atmosphere. Houston, we have presents.' },
  { id: 'nogsplosion', name: 'The Nogsplosion', items: ['eggnog', 'fireworks'], bonus: 26,
    line: 'Uncle Rick\'s eggnog met a crate of fireworks. The ceiling is now a skylight.' },
  { id: 'meltdown', name: 'Total Meltdown', items: ['inflatable', 'snowman'], bonus: 22,
    line: 'Two snowmen. One fire. Zero survivors.' },
  { id: 'nowatch', name: 'Nobody Is Watching', items: ['elf', 'photo'], bonus: 20,
    line: 'The surveillance elf and the evidence, gone together. The perfect crime.' },
  { id: 'cancelled', name: 'Christmas Is Cancelled', items: ['tree', 'santa', 'letter'], bonus: 40,
    line: 'The tree, Santa and the wish list. That\'s it. Christmas is over. Everyone go home.' },
  { id: 'fruitcakebomb', name: 'The Indestructible Fruitcake', items: ['fruitcake', 'fireworks'], bonus: 25,
    line: 'A crate of fireworks went off right under the fruitcake. The fruitcake is fine.' },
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
