// Christmas mode: Santa's Sweatshop, the game as it was first made. See classic.js for what each list is
// for; both files must export the same keys. The Christmas toys are the main list in lib/content.js.
const SHIFTS = ['December 1st', 'Mid-December', 'Christmas Eve'];
// Said by the rules, to phones
const SAY = {
  full: 'The workshop is full (8 elves)',
  open: 'The workshop is already open',
  few: (n) => `You need at least ${n} elves`,
  left: (kid) => `${kid} gave up waiting and left! That one's coal.`,
};

const ASK = ['I wanted {a toy}!', 'All I asked for was {a toy}!', "Dear Santa, I want {a toy}. That's it. That's the letter.", "I've been good ALL year for {a toy}!", 'One thing. I asked for ONE thing. {A toy}!', 'Where is my toy? I ordered {a toy}!', 'My brother got a puppy. I just want {a toy}!'];
const DELIVER = ['Well of course! Here is your {tag}!', 'Coming right up! One {tag}!', 'Fresh off the line, your very own {tag}!', "Merry Christmas! It's {a tag}!", 'We worked very hard on this. One {tag}!', 'Exactly what you asked for! {A tag}!', 'Ta-da! {A tag}! No refunds!'];
// {!} marks the word the drawing pops out on, when there's no caption to do it on
const DELIVER_BLANK = ["Here is your... uh... {!}thing!", "Merry Christmas! It's... {!}honestly, nobody knows!", 'One {!}mystery object, as requested!'];

// text: what's shown and said. act: a stage direction, shown in the bubble but not said aloud
const REACT = {
  great: ["Holy shit, it's PERFECT.", 'Santa, I love you.', { act: 'cries happy tears' }, 'This is the best day of my entire life.', "I'm never letting go of this. I will be buried with it.", 'The elves are REAL and they are GENIUSES.', "Oh my god. Oh my GOD. OH MY GOD.", "I'm gonna need a minute. This is beautiful.", 'Suck it, Brayden! Look what I got!', 'I take back everything I said about elves.', "It's exactly how I drew it in my dreams.", "I'm naming my firstborn after whoever made this."],
  okay: ["...I mean, it's close?", "My mum's gonna say it's the thought that counts.", "I'll take it, I guess.", 'Is this... the knockoff version?', "Hm. I'll grow into it.", 'Not what I asked for, but I respect the hustle.', 'Did you guys run out of time, or...?', 'Close enough. I have low standards.', "I'll tell people it's art.", "Sure. Fine. It's Christmas. Whatever.", "It's giving... clearance bin.", 'I can fix him.'],
  bad: ['What the fuck is this?', 'I asked for {a toy}, not a crime scene.', "I'm telling my therapist about this.", { act: 'throws it into the fireplace' }, "Santa's lost his fucking mind.", "I'm switching to the Easter Bunny.", 'Is this a threat?', 'I would have preferred the coal.', 'Did a raccoon make this?', "Put it back. Put it BACK.", 'Who hurt you?', "I'm calling the police.", 'My dog has made better things on the carpet.', 'Wow. I hate it. Thank you.', 'What the hell did I ever do to you?'],
};
const COAL = ['Coal? I was GOOD this year.', 'Merry fucking Christmas, I guess.', "I'm calling my lawyer.", '...Cool. Cool cool cool.', 'I waited by the fireplace ALL NIGHT.', "Next year I'm writing to Krampus.", 'I left you COOKIES, you prick.', 'This is going on the internet.', 'So this is how villains are made.', 'I hope your reindeer unionize.', 'I shaved my hamster for this?', "It's fine. I'm fine. *sob*", 'Can I at least burn it?', 'One star. Would not believe again.', 'Tell the elves I said get bent.', 'My stocking had more hope in it.', 'Even my dad remembered. MY DAD.', 'Great. A rock. A dirty rock.'];

// Said at the counter during a shift. Never a hint about the toy: the painter and wrapper are watching.
const GRUMPY = ['Hellooo?!', 'Ahem.', 'Is anyone working?', 'Any day now.', "I'm aging here.", 'My mum is parked outside!', 'Tick tock, elves.', 'Do you work here?', 'I can SEE you, you know.', "I've got a bedtime!", 'Excuse me??', 'This is ridiculous.'];
const FURIOUS = ['Hurry the fuck up!', 'WHERE IS IT?!', "I'm gonna lose my shit!", 'I WANT TO SPEAK TO SANTA!', "I'M LITERALLY DYING!", 'MOVE YOUR TINY LEGS!', "THAT'S IT, I'M LEAVING!", 'WORST. CHRISTMAS. EVER.', "I'M TELLING MY MUM!", 'ARE YOU SHITTING ME?!', 'I WILL SCREAM!', 'YOU HAD ALL YEAR!'];
const HAPPY_EXIT = ['Finally!', 'Woo!', 'Yesss!', 'About time!', 'Gimme gimme!'];
const COAL_EXIT = ['Screw this!', "I'm out!", 'Unbelievable!', 'You suck!', 'Bah!'];

const BOSS = {
  none: ['Ho ho ho! Not one lump of coal! Beautiful work, elves!', "Now THAT'S a workshop! Somebody get these elves a cookie."],
  few: ['Ho ho... hmm. A few kids are crying, but only a few.', "Not bad, elves. I've already forgotten the sad ones.", 'Good hustle. Some coal went out, but coal builds character.'],
  some: ["I've seen better work from the reindeer.", 'Ho. Ho. Hmm. I had to buy more coal.', "That's a lot of angry letters, elves."],
  junk: ['Everyone got a toy. Have you SEEN the toys?', "No, no, it's fine. We'll just tell them it's modern art.", 'I checked it twice. It was still garbage.', "Quick work, elves. Now let's talk about the word 'quality'."],
  lots: ["We'll talk about this at your performance review.", '...Ho. Ho. Ho.', "The coal mine sent me a thank-you card. That's not good."],
};
const GRADES = [
  [.85, 'Employees of the Century', "I'm retiring. The workshop is yours. Don't touch my chair."],
  [.7, 'Certified Toy Geniuses', "I'd give you a raise, but I don't pay you."],
  [.55, 'Pretty Damn Good Elves', 'Most of the children are happy. Legally, that counts.'],
  [.4, 'Adequate Elves', "You did a job. It was... a job."],
  [.25, 'Interns', "I'm putting you all on gift-wrap duty until Easter."],
  [.1, 'Workplace Hazards', 'I got a call from the UN about this.'],
  [0, 'A Cry for Help', "I'm not angry. I'm just calling your parents."],
  [-Infinity, 'You Ruined Christmas', 'Get out. Leave the hats.'],
];

module.exports = { SHIFTS, SAY, ASK, DELIVER, DELIVER_BLANK, REACT, COAL, GRUMPY, FURIOUS, HAPPY_EXIT, COAL_EXIT, BOSS, GRADES };
