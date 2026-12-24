// Trap Tank content: the rooms of the house, the junk in the garage, the round twists and the secret
// pitch cards. All written for this game.

// Every room needs at least as many entries as MAX_PLAYERS, with room to avoid repeats across rounds.
const ROOMS = [
  { name: 'Front Porch', icon: '🎄' },
  { name: 'Front Door', icon: '🚪' },
  { name: 'Grand Staircase', icon: '🪜' },
  { name: 'Kitchen', icon: '🍳' },
  { name: 'Basement Stairs', icon: '🕯️' },
  { name: 'Attic', icon: '📦' },
  { name: 'Chimney', icon: '🧱' },
  { name: 'Upstairs Bathroom', icon: '🛁' },
  { name: 'Garage', icon: '🔧' },
  { name: 'Living Room Tree', icon: '🎁' },
  { name: 'Back Yard', icon: '⛄' },
  { name: 'Laundry Room', icon: '🧺' },
  { name: 'Doggy Door', icon: '🐾' },
  { name: 'Treehouse', icon: '🌲' },
  { name: 'Upstairs Hallway', icon: '🖼️' },
  { name: 'Pantry', icon: '🥫' },
];

const ITEMS = [
  'a bowling ball', 'a bag of marbles', 'a tangle of Christmas lights', 'a hair dryer', 'a garden hose',
  'a waffle iron', 'a tub of hair gel', 'a dozen eggs', 'a leaf blower', 'a trampoline', 'a pogo stick',
  'a tuba', 'far too much glitter', "Grandma's fruitcake", 'a robot vacuum', 'a shop mannequin',
  'a rope swing', 'the family cat', 'a disco ball', 'a snow blower', 'a fire extinguisher',
  'an inflatable reindeer', 'a karaoke machine', 'a frozen turkey', 'a jar of honey', 'a sack of feathers',
  'a box fan', 'an ironing board', 'a roll of bubble wrap', 'a tennis ball launcher', 'a hockey stick',
  'a toboggan', 'a ceiling fan', 'a pool noodle', 'a bag of flour', 'a bottle of maple syrup',
  'a hamster wheel', 'a cuckoo clock', 'a bucket of toy bricks', 'a whoopee cushion', 'a nutcracker',
  'a garden gnome', 'a gingerbread house', 'a slingshot', 'a rubber chicken', 'a skateboard',
  'a giant magnet', 'a fog machine', 'a confetti cannon', 'a bathtub of jelly', 'a piñata',
  'a punching bag', 'a stack of encyclopedias', 'an upright piano', 'a mounted moose head', 'a hockey net',
  'a trombone', "the neighbour's goose", 'a wind chime', 'a rocking chair', 'a toaster', 'a mop',
  'a can of whipped cream', 'a roll of duct tape', 'a pile of snow', 'a lawn sprinkler', 'a bunk bed',
  'a fishing rod', 'a garage door opener', 'a bag of ice', 'an exercise ball', 'a pair of stilts',
  'a box of mousetraps', 'a laundry chute', 'a wheelbarrow', 'a pillow fort', 'a jack-in-the-box',
];

// One per round, shown on the TV: the whole Den has to design around it.
const TWISTS = [
  'The burglars are wearing roller skates.',
  'One burglar is terrified of birds.',
  'They brought a very good dog. Do NOT hurt the dog.',
  'The power is out. Everything happens in the dark.',
  'The burglars are wearing hockey pads from head to toe.',
  "It's sleeting. Everything outside is wet and slippery.",
  'One burglar was an Olympic gymnast.',
  'Mum and Dad land in three hours, so it has to clean up fast.',
  'The burglars are allergic to glitter.',
  'Budget cuts: every trap must be reusable.',
  'The burglars are carrying a giant ham, for reasons.',
  'The burglars are moving in slow motion. Very, very slowly.',
  'The neighbours are watching. Make it look festive.',
  'The burglars have read the instructions to every trap last year.',
  'One burglar is extremely ticklish.',
  'The burglars only move by doing cartwheels.',
];

// Secret, one per pitcher per round, shown only on their phone. They should slip it into the pitch.
const PITCH_CARDS = [
  'Name a price, then haggle yourself down.',
  'Mention a celebrity who already owns one.',
  'Do the sound effect it makes. More than once.',
  'Describe one "minor" safety issue.',
  'Insist it is eco-friendly.',
  'Offer a Den member a free trial on themselves.',
  'Explain how it resets for the second burglar.',
  'Reveal it was tested on your uncle.',
  'End on a catchy slogan.',
  'Admit one flaw and sell it as a feature.',
  'Say "patent pending" at least twice.',
  'Point at a Den member and say they inspired it.',
  'Announce a deluxe model that costs extra.',
  'Claim it won an award. Name the award.',
  'Pitch it as a fun activity for the whole family.',
  'Get emotional about why you invented it.',
  'Ask for a ridiculous investment. Do not back down.',
  'Describe the burglar\'s face at the exact moment it triggers.',
];

// The two burglars, our own creations: shown on the TV and in the reveal.
const BURGLARS = ['Rocco', 'Dwayne'];

module.exports = { ROOMS, ITEMS, TWISTS, PITCH_CARDS, BURGLARS };
