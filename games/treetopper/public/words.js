// What the pages say, per theme. Words about one craft (its name, its label) live with the palettes
// in kinds.js; prompts and the house's own labels are in lib/content.js. Both themes have the same keys.
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make();
  else root.Words = make();
})(typeof self !== 'undefined' ? self : this, () => ({
  classic: {
    title: 'Bake Off',
    tagline: 'Questionable cakes. Fierce competition.',
    sound: '🔊 Click or press Space for sound',
    chrome: '#1B4A66', // the browser bar on phones
    makers: { one: 'baker', many: 'bakers', heading: 'BAKERS', who: "Who's baking?" },
    about: "Three rounds: cake toppers, ugly aprons, cookies. Draw things, write labels, mix them with everyone else's, then vote. The best topper goes on top of the cake.",
    how: {
      ornament: ['Draw two cake toppers, any shape you like. They turn into icing on a stick.', 'Write three little flags for the cake. What is the occasion?'],
      sweater: ['Draw a little picture. It gets stitched all over an apron.', 'Write three slogans to stitch across the bib.'],
      cookie: ['You get two freshly baked cookies. Pipe icing and sprinkles on them.', 'Name the cookies for the bake stall.'],
    },
    samples: {
      ornament: ['Sorry about the fire', 'Mostly structural', 'Happy Tuesday'],
      sweater: ['Whisk Taker', 'Nice Buns', 'Flour Power'],
      cookie: ['The Crumbly Duke', 'Sir Sprinkles', 'Midnight Snackington'],
    },
    send: { ornament: 'Stick it in the cake!', sweater: 'Stitch it!', cookie: 'Onto the stall!' },
    praise: ['Lovely!', 'Delicious!', 'A masterpiece. Probably.', 'Straight to the judging table!'],
    paperHint: ['Draw a cake topper, any shape.', 'The stick goes on at the bottom.'],
    worn: 'On the apron:',
    pickColour: 'APRON COLOUR',
    emoji: { cake: '🎂', cookie: '🍪', heart: '❤️', laugh: '😂' },
    tie: { tv: "Grandma's casting vote...", phone: "A tie! Grandma's casting vote decides." },
    finale: {
      champion: 'Champion of the Kitchen',
      tray: ['Round 3: Cookies', 'The last tray, fresh out of the oven…'],
      cookie: 'The tastiest cookie',
      wear: 'The winning apron',
      losers: ['Round 1: Cake Toppers', 'Every topper found a bit of icing…'],
      top: 'THE TOP OF THE CAKE',
      end: 'Well baked, everyone!',
    },
  },
  christmas: {
    title: 'Tree Topper',
    tagline: 'Christmas crafts. Fierce competition.',
    sound: '🔔 Click or press Space for sound',
    chrome: '#13261F',
    makers: { one: 'crafter', many: 'crafters', heading: 'CRAFTERS', who: "Who's crafting?" },
    about: "Three rounds: ornaments, ugly sweaters, gingerbread. Draw things, write labels, mix them with everyone else's, then vote. The best one tops the tree.",
    how: {
      ornament: ['Draw two baubles, any shape you like. They get a gold cap and a hook.', 'Write three gift tags. Who is it for? What does it say?'],
      sweater: ['Draw a little picture. It gets knitted into a repeating pattern.', 'Write three slogans to knit across the chest.'],
      cookie: ['You get two gingerbread cookies. Pipe icing and sprinkles on them.', 'Name the cookies for the bakery window.'],
    },
    samples: {
      ornament: ['To Grandma, from the cat', 'Do not lick', 'Hang me higher'],
      sweater: ['Sleigh All Day', 'Nice-ish', 'Snow Problem'],
      cookie: ['The Crumbly Duke', 'Sir Sprinkles', 'Midnight Snackington'],
    },
    send: { ornament: 'Hang it on the tree!', sweater: 'Knit it!', cookie: 'Into the oven!' },
    praise: ['Lovely!', 'Gorgeous!', 'A masterpiece. Probably.', 'Into the box it goes!'],
    paperHint: ['Draw a bauble any shape you like.', 'The cap and hook go on the top.'],
    worn: 'On the sweater:',
    pickColour: 'SWEATER COLOUR',
    emoji: { snow: '❄️', cookie: '🍪', heart: '❤️', laugh: '😂' },
    tie: { tv: "Santa's casting vote...", phone: "A tie! Santa's casting vote decides." },
    finale: {
      champion: 'Champion of Christmas',
      tray: ['Round 3: Gingerbread Cookies', 'The bakery tray, fresh out of the oven…'],
      cookie: 'The tastiest cookie',
      wear: 'The winning sweater',
      losers: ['Round 1: Ornaments', 'All the baubles found a branch…'],
      top: 'THE TREE TOPPER',
      end: 'Merry Christmas!',
    },
  },
}));
