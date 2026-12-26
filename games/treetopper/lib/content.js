// Words and filler, per theme. Prompts feed the phone's "Need an idea?" button; labels and drawings
// fill a hand when the room didn't make enough, credited to the house (the Kitchen Staff or the
// Elves). Both themes have the same number of each. All original.
const CLASSIC_PROMPTS = {
  ornament: [
    'A flag for a cake nobody asked for',
    'What this cake is celebrating',
    'A warning for whoever cuts the first slice',
    'Something your uncle says after his third slice',
    'A note from the cat who licked the icing',
    'A message from Grandma, slightly passive-aggressive',
    'The name of a very fancy cake shop',
    'An apology, written in icing',
    'To your future self, from your past self',
    'A cake for a boss nobody likes',
    'What the cake whispers when the oven door opens',
    'A secret only the bottom tier knows',
    'Congratulations on something very small',
    'An excuse from the baker who dropped this',
    'A thank-you note to the smoke alarm',
    'To the neighbour who borrowed the whisk in 2009',
    'A flag written in a panic two minutes before the judging',
    'A message for whoever finds this cake in 50 years',
    "A cake for the world's grumpiest wedding",
    'A compliment for a cake that is leaning',
    'The worst thing you could find in a sponge',
    'A birthday message from the dog',
    'A cake for a divorce, but make it cheerful',
    'What the top tier thinks of the other tiers',
    'A flag on a cake that is clearly shop-bought',
    'To the person who ate the last slice',
    'The family motto, but about pudding',
    'A tiny poem in five words or fewer',
  ],
  sweater: [
    'Something your uncle says at the barbecue',
    'A slogan for a gym run by bakers',
    'What the dough would write on a protest sign',
    'An apron for someone who only makes toast',
    'The loudest thing you could wear in a quiet kitchen',
    "A motto for the dishwashers' union",
    'What Grandma stitched, and what she really meant',
    'Words to wear while the smoke alarm is going',
    'A pun about bread',
    'A warning to whoever opens the oven early',
    "A pastry chef's personal catchphrase",
    'A slogan for a very aggressive cake shop',
    'What a rolling pin would have tattooed on it',
    'An apron for a very competitive jam maker',
    'What everybody says when the cake sinks',
    'An apron for a cat who wants to be left alone',
    'Your plan for tonight in four words',
    'A boast nobody should ever make in a kitchen',
    'A slogan for a family that fights over the big spoon',
    'What the tourist board of a very boring village would print',
    'A relationship status, but with butter',
    'The name of a heavy metal band made of bakers',
    'An apron that is also a cry for help',
    'Something you would shout over a loud mixer',
    'An excuse for eating all the biscuits',
    'Advice from a very tired chef',
    'The honest truth about raisins',
  ],
  cookie: [
    'A fancy name for a very plain cookie',
    'A cookie only sold at midnight',
    'What a pirate calls his favourite cookie',
    'A cookie named after a weather forecast',
    'A special for people who hate sweets',
    'The cookie that came last and is fine about it',
    'A cookie with a dramatic backstory',
    'A name that makes a cookie sound expensive',
    'A cookie the health inspector took away',
    'What a goose would order at a bakery',
    'A cookie for a very small wizard',
    'The flavour of the year, according to nobody',
    'A cookie named after your street',
    'A cookie that is legally not a cookie',
    'The cookie Grandma will never share the recipe for',
    'A cookie that is mostly sprinkles',
    'A name that sounds like a dance move',
    'A cookie for someone who just got dumped',
    'A cookie that comes with a warning',
    'A limited edition cookie for a terrible Monday',
    'What you would call a cookie that bites back',
    'A cookie named after a noise',
    'A cookie for breakfast, technically',
    'A cookie sold at a haunted bakery',
    'A cookie that tastes like a memory',
    'A name with far too many adjectives',
    'The cookie the dog is not sorry about',
  ],
};

const CLASSIC_LABELS = {
  ornament: ['Sorry about the fire', 'Do not lick', 'Mostly structural', 'For the cat, again', 'Best side facing you', 'Happy Tuesday', 'Fragile, like my ego', 'Contains one raisin', 'It was taller this morning', 'Eat me last'],
  sweater: ['Whisk Taker', 'Nice Buns', 'I Came Here To Knead', 'Employee Of The Crumb', 'I Paused My Game For This', 'Batter Days Ahead', 'Flour Power', 'It Is Meant To Be Black', 'Professional Bowl Licker', 'Do Not Ask About The Oven'],
  cookie: ['The Crumbly Duke', 'Midnight Snackington', 'Butter Supreme', 'The Last Biscuit', 'Soggy Deluxe', "Nana's Mystery Crunch", 'Sir Sprinkles', 'The Big Chew', 'Lightly Regretted', 'Snap, Crumble And Cry'],
};

const CHRISTMAS_PROMPTS = {
  ornament: [
    'A gift tag for someone who has everything',
    'Who would hang this on their tree?',
    'A warning label for a fragile family heirloom',
    'Something your uncle says after dinner',
    'A note from the cat who knocked it off the tree',
    'A gift tag from Grandma, slightly passive-aggressive',
    'The name of a very fancy ornament shop',
    "A present for a reindeer who's having a bad year",
    'To your future self, from your past self',
    'A tag on a present nobody asked for',
    'What the tree whispers at night',
    'A secret only the ornaments know',
    "A gift tag for a snowman who's melting",
    'An apology from the elf who made this',
    "A thank-you note to Santa's sleigh mechanic",
    'To the neighbour with far too many lights',
    'A tag written in a panic on Christmas Eve',
    'A message for whoever finds this in the attic in 50 years',
    "A gift for the world's grumpiest penguin",
    'A compliment for the fairy on top of the tree',
    'The worst thing you could find in a stocking',
    'A gift tag from the dog',
    'A reminder for Santa on a sticky note',
    'Something you would whisper to a snowflake',
    'A tag on a present that is clearly socks',
    'To the person who ate the last mince pie',
    'The family motto, but festive',
    'A tiny poem in five words or fewer',
  ],
  sweater: [
    'Something your uncle says after dinner',
    "A slogan for a reindeer's gym",
    'What the turkey would write on a protest sign',
    'A sweater for someone who hates Christmas',
    'The loudest thing you could wear to a quiet party',
    "A motto for the elves' union",
    'What Grandma knitted, and what she really meant',
    'Words to wear while losing at board games',
    'A pun about snow',
    'A warning to whoever sits next to you',
    "Santa's personal catchphrase",
    'A slogan for a gingerbread fitness brand',
    'What a snowman would tattoo on its chest',
    'A sweater for a very competitive carol singer',
    'What everybody says when they open socks',
    'A sweater for a cat who wants to be left alone',
    'Your Christmas Eve plan in four words',
    'A boast nobody should ever make',
    'A slogan for a family that fights about the lights',
    'What the North Pole tourist board would print',
    'A relationship status, but festive',
    'The name of a heavy metal Christmas band',
    'A sweater that is also a cry for help',
    'Something you would shout from a sleigh',
    'An excuse for eating all the cookies',
    'Advice from a very tired parent',
    'The honest truth about fruitcake',
  ],
  cookie: [
    'A fancy name for a very plain cookie',
    'A cookie only sold at midnight',
    "What Santa calls his favourite cookie",
    'A cookie named after a weather forecast',
    'A bakery special for people who hate sweets',
    'The cookie that won a gold medal',
    'A cookie with a dramatic backstory',
    'A name that makes a cookie sound expensive',
    "A cookie the elves aren't allowed to eat",
    'What a reindeer would order at a bakery',
    'A cookie for a very small wizard',
    'The flavour of the year, according to nobody',
    'A cookie named after your street',
    'A cookie that is legally not a cookie',
    'The cookie Grandma will never share the recipe for',
    'A cookie that is mostly sprinkles',
    'A name that sounds like a dance move',
    'A cookie for someone who just got dumped',
    'A cookie that comes with a warning',
    'A limited edition cookie for a terrible holiday',
    'What you would call a cookie that bites back',
    'A cookie named after a noise',
    'A cookie for breakfast, technically',
    'A cookie sold at a haunted bakery',
    'A cookie that tastes like a memory',
    'A name with far too many adjectives',
    'The cookie a snowman would never eat',
  ],
};

const CHRISTMAS_LABELS = {
  ornament: ['To: Everyone. From: The Tree', 'Do not lick', 'Handle with mittens', 'For the cat, again', 'Shiny side out', 'Return to the North Pole if found', 'Fragile, like my ego', 'Hang me higher', 'To Grandpa, from the attic', 'Open before Christmas, no regrets'],
  sweater: ['Sleigh All Day', 'Nice-ish', 'Hot Cocoa Club', 'Elf of the Month', 'I Paused My Game For This', 'Rated Naughty', 'Snow Problem', 'Merry Everything', 'Professional Cookie Taster', 'Jingle All The Way Home'],
  cookie: ['The Crumbly Duke', 'Midnight Snackington', 'Ginger Supreme', 'The Last Biscuit', 'Frosty Deluxe', "Nana's Mystery Crunch", 'Sir Sprinkles', 'The Big Chew', 'Spiced Regret', 'Jingle Crumb'],
};

// Simple drawings the house made earlier, for a hand that would otherwise be short
const ring = (cx, cy, r, n = 28) => { const p = []; for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2; p.push(Math.round(cx + r * Math.cos(a)), Math.round(cy + r * Math.sin(a))); } return p; };
const zig = (x1, x2, y, h, n) => { const p = []; for (let i = 0; i <= n; i++) p.push(Math.round(x1 + (x2 - x1) * i / n), y + (i % 2 ? h : -h)); return p; };
function classicDrawing(kind, k) {
  if (kind === 'ornament') {
    const v = k % 4;
    // A round, pleased face; a wobbly heart; a daisy; a number one
    if (v === 0) return [{ k: 's', c: 2, w: 28, p: ring(300, 320, 200) }, { k: 'f', c: 2, x: 300, y: 320 }, { k: 's', c: 11, w: 60, p: [230, 270, 231, 271] }, { k: 's', c: 11, w: 60, p: [370, 270, 371, 271] }, { k: 's', c: 0, w: 28, p: [200, 370, 240, 420, 300, 440, 360, 420, 400, 370] }];
    if (v === 1) return [{ k: 's', c: 0, w: 60, p: [300, 520, 150, 340, 130, 220, 210, 150, 300, 240, 390, 150, 470, 220, 450, 340, 300, 520] }, { k: 'f', c: 0, x: 300, y: 350 }, { k: 's', c: 10, w: 28, p: [190, 250, 215, 215] }];
    if (v === 2) return [0, 1, 2, 3, 4, 5].map((i) => { const a = i * Math.PI / 3; return { k: 's', c: 10, w: 90, p: [Math.round(300 + 60 * Math.cos(a)), Math.round(300 + 60 * Math.sin(a)), Math.round(300 + 150 * Math.cos(a)), Math.round(300 + 150 * Math.sin(a))] }; }).concat({ k: 's', c: 2, w: 90, p: [290, 300, 310, 300] });
    return [{ k: 's', c: 5, w: 80, p: [210, 200, 310, 110, 310, 500] }, { k: 's', c: 5, w: 80, p: [200, 500, 420, 500] }, { k: 's', c: 10, w: 12, p: zig(205, 415, 500, 12, 8) }];
  }
  if (kind === 'sweater') {
    const v = k % 3;
    // A fried egg, a cupcake, a cherry pair
    if (v === 0) return [{ k: 's', c: 0, w: 120, p: [130, 200, 200, 130, 280, 190, 240, 280, 150, 250, 130, 200] }, { k: 'f', c: 0, x: 200, y: 200 }, { k: 's', c: 3, w: 120, p: [205, 205, 206, 206] }];
    if (v === 1) return [{ k: 's', c: 6, w: 120, p: [110, 180, 200, 100, 290, 180, 110, 180] }, { k: 's', c: 7, w: 72, p: [140, 280, 260, 280, 250, 340, 150, 340] }, { k: 's', c: 1, w: 72, p: [200, 40, 201, 41] }];
    return [{ k: 's', c: 2, w: 40, p: [120, 280, 210, 60, 290, 270] }, { k: 's', c: 1, w: 120, p: [110, 300, 111, 301] }, { k: 's', c: 1, w: 120, p: [290, 290, 291, 291] }];
  }
  return [{ k: 's', c: 1, w: 20, p: zig(90, 410, 250, 26, 10) }, { k: 'k', w: 40, p: [120, 360, 250, 380, 380, 360] }, { k: 's', c: 6, w: 34, p: [200, 170, 201, 171] }, { k: 's', c: 6, w: 34, p: [300, 170, 301, 171] }];
}
function christmasDrawing(kind, k) {
  if (kind === 'ornament') {
    const c = [0, 6, 8, 4][k % 4], band = [10, 2, 3, 10][k % 4];
    return [{ k: 's', c, w: 28, p: ring(300, 320, 210) }, { k: 'f', c, x: 300, y: 320 }, { k: 's', c: band, w: 28, p: zig(120, 480, 320, 34, 8) }, { k: 's', c: band, w: 12, p: zig(140, 460, 200, 18, 8) }, { k: 's', c: band, w: 12, p: zig(140, 460, 440, 18, 8) }];
  }
  if (kind === 'sweater') {
    const v = k % 3;
    if (v === 0) return [{ k: 's', c: 2, w: 72, p: [200, 60, 90, 300, 310, 300, 200, 60] }, { k: 'f', c: 2, x: 200, y: 220 }, { k: 's', c: 7, w: 72, p: [200, 300, 200, 360] }, { k: 's', c: 3, w: 72, p: [200, 50, 201, 51] }];
    if (v === 1) return [0, 1, 2].map((i) => { const a = i * Math.PI / 3; return { k: 's', c: 0, w: 40, p: [Math.round(200 - 160 * Math.cos(a)), Math.round(200 - 160 * Math.sin(a)), Math.round(200 + 160 * Math.cos(a)), Math.round(200 + 160 * Math.sin(a))] }; });
    return [{ k: 's', c: 6, w: 72, p: [200, 340, 70, 200, 110, 90, 200, 150, 290, 90, 330, 200, 200, 340] }, { k: 'f', c: 6, x: 200, y: 220 }];
  }
  return [{ k: 's', c: 0, w: 20, p: zig(90, 410, 250, 26, 10) }, { k: 'k', w: 40, p: [120, 360, 250, 380, 380, 360] }, { k: 's', c: 2, w: 34, p: [200, 170, 201, 171] }, { k: 's', c: 2, w: 34, p: [300, 170, 301, 171] }];
}

const CONTENT = {
  classic: { house: 'the Kitchen Staff', prompts: CLASSIC_PROMPTS, labels: CLASSIC_LABELS, drawing: classicDrawing },
  christmas: { house: 'the Elves', prompts: CHRISTMAS_PROMPTS, labels: CHRISTMAS_LABELS, drawing: christmasDrawing },
};

module.exports = { CONTENT };
