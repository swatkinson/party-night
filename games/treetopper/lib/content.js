// Words and filler. PROMPTS feed the phone's "Need an idea?" button; HOUSE_LABELS and house
// drawings fill a hand when the room didn't make enough, credited to the Elves. All original.
const PROMPTS = {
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

const HOUSE_LABELS = {
  ornament: ['To: Everyone. From: The Tree', 'Do not lick', 'Handle with mittens', 'For the cat, again', 'Shiny side out', 'Return to the North Pole if found', 'Fragile, like my ego', 'Hang me higher', 'To Grandpa, from the attic', 'Open before Christmas, no regrets'],
  sweater: ['Sleigh All Day', 'Nice-ish', 'Hot Cocoa Club', 'Elf of the Month', 'I Paused My Game For This', 'Rated Naughty', 'Snow Problem', 'Merry Everything', 'Professional Cookie Taster', 'Jingle All The Way Home'],
  cookie: ['The Crumbly Duke', 'Midnight Snackington', 'Ginger Supreme', 'The Last Biscuit', 'Frosty Deluxe', "Nana's Mystery Crunch", 'Sir Sprinkles', 'The Big Chew', 'Spiced Regret', 'Jingle Crumb'],
};

// Simple drawings the Elves made earlier, for a hand that would otherwise be short
const ring = (cx, cy, r, n = 28) => { const p = []; for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2; p.push(Math.round(cx + r * Math.cos(a)), Math.round(cy + r * Math.sin(a))); } return p; };
const zig = (x1, x2, y, h, n) => { const p = []; for (let i = 0; i <= n; i++) p.push(Math.round(x1 + (x2 - x1) * i / n), y + (i % 2 ? h : -h)); return p; };
function houseDrawing(kind, k) {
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

module.exports = { PROMPTS, HOUSE_LABELS, houseDrawing };
